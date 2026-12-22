// Copyright 2021-2026 Prosopo (UK) Ltd.
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//     http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

//! The worker's `load` and `find` and the call, for `node` machines, on QuickJS.
//!
//! Each machine gets its own context, as `vm.createContext` gives it one: the JavaScript
//! built-ins, and as globals only `module`, `exports` and `callModule`, plus what a vm context
//! has that QuickJS does not (`console`, whose calls do nothing, and the slice of `Intl` the
//! machines use) and without what QuickJS has that a vm context does not (`performance`,
//! `queueMicrotask`, `atob`, `btoa`, `DOMException`, `InternalError`). There is no `require`,
//! `process`, `Buffer`, timer or `WebAssembly`. The script runs as sloppy global code.

use super::output::Cloned;
use super::{Deadline, RunError};
use chrono::{Offset, TimeZone};
use rquickjs::function::{Opt, Rest, This};
use rquickjs::FromJs;
use rquickjs::{qjs, CatchResultExt, CaughtError, Context, Ctx, Function, Object, Persistent, Promise, Runtime, Value};
use std::cell::Cell;
use std::rc::Rc;
use std::str::FromStr;
use std::time::Instant;

const PRELUDE: &str = include_str!("sandbox_prelude.js");

/// `WORKER_HEAP_LIMIT_MB`.
const HEAP_LIMIT_BYTES: usize = 256 * 1024 * 1024;
/// Deep enough for the recursion V8 allows a machine; the worker threads are sized to hold it.
const MAX_STACK_BYTES: usize = 4 * 1024 * 1024;
/// How deep a result is cloned before the clone gives up, as V8's serializer does.
const MAX_CLONE_DEPTH: usize = 2000;

/// `callModule(name, input, minVersion)`, served by the worker: the name when it is a string
/// (a `Map` lookup by anything else never matches), `String(name)` for the report, the input
/// when it is a string, and the minimum version when it is a number.
pub(crate) type CallModule = Rc<dyn Fn(Option<&str>, &str, Option<String>, Option<f64>) -> Option<String>>;

/// What stopped the code running: the load's own limit, or the job's.
#[derive(Clone, Copy)]
struct Limits {
    load: Option<Instant>,
    job: Instant,
}

/// One worker's QuickJS: a runtime whose interrupt handler enforces the current limits.
pub(crate) struct JsRuntime {
    limits: Rc<Cell<Option<Limits>>>,
    /// The worker's own realm, where the TS's worker makes the input, the `{ name, fn }` pair
    /// `this` is and the `callModule` bridge: a machine sees them as another realm's objects.
    host: Context,
    runtime: Runtime,
}

/// A loaded machine: its context, `module.exports`, and the object `find` reads.
pub(crate) struct LoadedMachine {
    exported: Persistent<Value<'static>>,
    exports_obj: Persistent<Value<'static>>,
    awaiter: Persistent<Function<'static>>,
    to_string: Persistent<Function<'static>>,
    context: Context,
}

/// The export `find` picked: its name, and the function.
pub(crate) struct Found {
    name: String,
    function: Persistent<Function<'static>>,
}

impl Found {
    pub(crate) fn name(&self) -> &str {
        &self.name
    }
}

impl JsRuntime {
    pub(crate) fn new() -> Result<JsRuntime, String> {
        let runtime: Runtime = Runtime::new().map_err(|error| error.to_string())?;
        runtime.set_memory_limit(HEAP_LIMIT_BYTES);
        runtime.set_max_stack_size(MAX_STACK_BYTES);
        let limits: Rc<Cell<Option<Limits>>> = Rc::new(Cell::new(None));
        let watched: Rc<Cell<Option<Limits>>> = limits.clone();
        runtime.set_interrupt_handler(Some(Box::new(move || {
            watched.get().is_some_and(|limits| {
                let now: Instant = Instant::now();
                now >= limits.job || limits.load.is_some_and(|load| now >= load)
            })
        })));
        let host: Context = Context::full(&runtime).map_err(|error| error.to_string())?;
        Ok(JsRuntime { limits, host, runtime })
    }

    /// Whether the runtime has come near its heap limit, as a V8 worker that dies of it would.
    pub(crate) fn out_of_memory(&self) -> bool {
        self.runtime.memory_usage().malloc_size as usize >= HEAP_LIMIT_BYTES - HEAP_LIMIT_BYTES / 64
    }

    /// The error a stopped run reports: the job's limit is the pool's timeout, the load's is
    /// vm's own.
    fn stopped(&self, load_timeout_ms: u64) -> Option<RunError> {
        let limits: Limits = self.limits.get()?;
        let now: Instant = Instant::now();
        if now >= limits.job {
            return Some(RunError::Timeout);
        }
        limits.load.filter(|load| now >= *load).map(|_| RunError::Failed(format!("Script execution timed out after {load_timeout_ms}ms")))
    }

    /// The `callModule` the TS's worker hands every machine, made in the host realm. A name that
    /// is not a string never names a loaded module, as a `Map` lookup by it never matches.
    fn bridge(&self, call_module: CallModule) -> Result<Persistent<Function<'static>>, RunError> {
        self.host.with(|ctx: Ctx<'_>| -> rquickjs::Result<Persistent<Function<'static>>> {
            let bridge: Function<'_> = make_bridge(ctx.clone(), call_module)?;
            Ok(Persistent::save(&ctx, bridge))
        })
        .map_err(|error| RunError::Failed(error.to_string()))
    }

    /// The input, parsed in the host realm as the worker's structured clone makes it there.
    fn host_input(&self, input_json: &str) -> Result<Persistent<Value<'static>>, RunError> {
        self.host.with(|ctx: Ctx<'_>| -> rquickjs::Result<Persistent<Value<'static>>> {
            let input: Value<'_> = ctx.json_parse(input_json.as_bytes().to_vec())?;
            Ok(Persistent::save(&ctx, input))
        })
        .map_err(|error| RunError::Failed(format!("SyntaxError: {error}")))
    }

    /// The `{ name, fn }` pair the TS calls the export on, made in the host realm.
    fn host_pair(&self, name: &str) -> Result<Persistent<Object<'static>>, RunError> {
        self.host.with(|ctx: Ctx<'_>| -> rquickjs::Result<Persistent<Object<'static>>> {
            let pair: Object<'_> = Object::new(ctx.clone())?;
            pair.set("name", name)?;
            Ok(Persistent::save(&ctx, pair))
        })
        .map_err(|error| RunError::Failed(error.to_string()))
    }

    fn guard(&self, limits: Limits) -> LimitsGuard<'_> {
        self.limits.set(Some(limits));
        LimitsGuard(&self.limits)
    }

    /// `load`: the source run in a fresh context, and its `module.exports`.
    pub(crate) fn load(&self, source: &str, call_module: CallModule, load_timeout_ms: u64, deadline: Deadline) -> Result<LoadedMachine, RunError> {
        let context: Context = Context::full(&self.runtime).map_err(|error| RunError::Failed(error.to_string()))?;
        let limits: Limits = Limits { load: Some(Instant::now() + std::time::Duration::from_millis(load_timeout_ms)), job: deadline.at };
        let _guard: LimitsGuard<'_> = self.guard(limits);
        let bridge: Persistent<Function<'static>> = self.bridge(call_module)?;
        let loaded: Result<LoadedMachine, RunError> = context.with(|ctx: Ctx<'_>| -> Result<LoadedMachine, RunError> {
            load_in(self, &ctx, &context, source, bridge, load_timeout_ms)
        });
        loaded
    }
}

fn load_in<'js>(runtime: &JsRuntime, ctx: &Ctx<'js>, context: &Context, source: &str, bridge: Persistent<Function<'static>>, load_timeout_ms: u64) -> Result<LoadedMachine, RunError> {
    let failed = |error: CaughtError<'js>| runtime.stopped(load_timeout_ms).unwrap_or_else(|| RunError::Failed(describe(ctx, None, error)));
    let fault = |error: rquickjs::Error| RunError::Failed(error.to_string());
    let to_string: Function<'js> = ctx.globals().get("String").map_err(fault)?;
    let awaiter: Function<'js> = ctx.eval("(async (value) => value)").map_err(fault)?;
    let bridge: Function<'js> = restore(ctx, &bridge)?;
    install(ctx, bridge).catch(ctx).map_err(failed)?;
    let mut options = rquickjs::context::EvalOptions::default();
    options.global = true;
    options.strict = false;
    options.filename = Some("decision-machine.js".to_string());
    ctx.eval_with_options::<Value<'js>, _>(source.as_bytes().to_vec(), options).catch(ctx).map_err(failed)?;
    let module: Value<'js> = ctx.globals().get("module").catch(ctx).map_err(failed)?;
    let exported: Value<'js> = match module.as_object() {
        Some(module) => module.get("exports").catch(ctx).map_err(failed)?,
        None => {
            return Err(RunError::Failed(format!(
                "TypeError: Cannot read properties of {} (reading 'exports')",
                if module.is_null() { "null" } else { "undefined" }
            )))
        }
    };
    let exports_obj: Value<'js> = if exported.is_function() {
        let wrapper: Object<'js> = Object::new(ctx.clone()).map_err(fault)?;
        wrapper.set("default", exported.clone()).map_err(fault)?;
        wrapper.into_value()
    } else if exported.is_object() {
        exported.clone()
    } else {
        Object::new(ctx.clone()).map_err(fault)?.into_value()
    };
    Ok(LoadedMachine {
        exported: Persistent::save(ctx, exported),
        exports_obj: Persistent::save(ctx, exports_obj),
        awaiter: Persistent::save(ctx, awaiter),
        to_string: Persistent::save(ctx, to_string),
        context: context.clone(),
    })
}

impl JsRuntime {
    /// `find`: the export the names pick, `module.exports` itself when it is a function and a
    /// decide is wanted.
    pub(crate) fn find(&self, machine: &LoadedMachine, names: &[String], deadline: Deadline) -> Result<Option<Found>, RunError> {
        let _guard: LimitsGuard<'_> = self.guard(Limits { load: None, job: deadline.at });
        machine.context.with(|ctx| -> Result<Option<Found>, RunError> {
            let exported: Value<'_> = restore(&ctx, &machine.exported)?;
            if exported.is_function() && names.iter().any(|name| name == "default" || name == "decide") {
                let function: Function<'_> = exported.into_function().ok_or_else(|| RunError::Failed("not a function".to_string()))?;
                return Ok(Some(Found { name: "default".to_string(), function: Persistent::save(&ctx, function) }));
            }
            let exports_obj: Value<'_> = restore(&ctx, &machine.exports_obj)?;
            let Some(exports_obj) = exports_obj.as_object() else { return Ok(None) };
            for name in names {
                let value: Value<'_> = exports_obj.get(name.as_str()).catch(&ctx).map_err(|error| self.failure(&ctx, machine, error))?;
                if let Some(function) = value.into_function() {
                    return Ok(Some(Found { name: name.clone(), function: Persistent::save(&ctx, function) }));
                }
            }
            Ok(None)
        })
    }

    fn failure<'js>(&self, ctx: &Ctx<'js>, machine: &LoadedMachine, error: CaughtError<'js>) -> RunError {
        self.stopped(0).unwrap_or_else(|| RunError::Failed(describe(ctx, Some(machine), error)))
    }

    /// `await named.fn(input)`, called as the TS calls it (`this` is the `{ name, fn }` pair),
    /// and the result cloned out.
    pub(crate) fn call(&self, machine: &LoadedMachine, found: &Found, input_json: &str, deadline: Deadline) -> Result<Cloned, RunError> {
        let _guard: LimitsGuard<'_> = self.guard(Limits { load: None, job: deadline.at });
        let input: Persistent<Value<'static>> = self.host_input(input_json)?;
        let pair: Persistent<Object<'static>> = self.host_pair(&found.name)?;
        machine.context.with(|ctx: Ctx<'_>| call_in(self, &ctx, machine, found, input, pair))
    }
}

fn call_in<'js>(runtime: &JsRuntime, ctx: &Ctx<'js>, machine: &LoadedMachine, found: &Found, input: Persistent<Value<'static>>, pair: Persistent<Object<'static>>) -> Result<Cloned, RunError> {
    let fail = |error: CaughtError<'js>| runtime.failure(ctx, machine, error);
    let fault = |error: rquickjs::Error| RunError::Failed(error.to_string());
    let function: Function<'js> = restore(ctx, &found.function)?;
    let input: Value<'js> = restore(ctx, &input)?;
    let named: Object<'js> = restore(ctx, &pair)?;
    named.set("fn", function.clone()).map_err(fault)?;
    let returned: Value<'js> = function.call((This(named), input)).catch(ctx).map_err(fail)?;
    let awaiter: Function<'js> = restore(ctx, &machine.awaiter)?;
    let promise: Promise<'js> = awaiter.call((returned,)).catch(ctx).map_err(fail)?;
    let settled: Value<'js> = settle(ctx, &promise).map_err(|error| match error {
        Settle::Pending | Settle::Stopped => runtime.stopped(0).unwrap_or(RunError::Timeout),
        Settle::Rejected(reason) => runtime.stopped(0).unwrap_or_else(|| RunError::Failed(js_string(ctx, machine, reason))),
    })?;
    clone_value(ctx, &settled, &mut Vec::new()).map_err(|error| runtime.stopped(0).unwrap_or(RunError::Failed(error)))
}

/// Clears the limits when the code it guards is done.
struct LimitsGuard<'a>(&'a Cell<Option<Limits>>);

impl Drop for LimitsGuard<'_> {
    fn drop(&mut self) {
        self.0.set(None);
    }
}

fn restore<'js, T>(ctx: &Ctx<'js>, persistent: &Persistent<T>) -> Result<T::Changed<'js>, RunError>
where
    T: rquickjs::JsLifetime<'static> + Clone,
{
    persistent.clone().restore(ctx).map_err(|error| RunError::Failed(error.to_string()))
}

enum Settle<'js> {
    Pending,
    Rejected(Value<'js>),
    Stopped,
}

/// The microtasks run until the promise settles; one that never can is the pool's timeout.
fn settle<'js>(ctx: &Ctx<'js>, promise: &Promise<'js>) -> Result<Value<'js>, Settle<'js>> {
    loop {
        match promise.state() {
            rquickjs::promise::PromiseState::Resolved => return promise.result::<Value<'js>>().and_then(Result::ok).ok_or(Settle::Stopped),
            rquickjs::promise::PromiseState::Rejected => {
                let reason: Value<'js> = match promise.result::<Value<'js>>() {
                    Some(Err(rquickjs::Error::Exception)) => ctx.catch(),
                    _ => Value::new_undefined(ctx.clone()),
                };
                return Err(Settle::Rejected(reason));
            }
            rquickjs::promise::PromiseState::Pending => {
                if !ctx.runtime_has_jobs() {
                    return Err(Settle::Pending);
                }
                if ctx.drain_jobs().is_err() && matches!(promise.state(), rquickjs::promise::PromiseState::Pending) {
                    return Err(Settle::Stopped);
                }
            }
        }
    }
}

trait PendingJobs {
    fn runtime_has_jobs(&self) -> bool;
}

impl PendingJobs for Ctx<'_> {
    fn runtime_has_jobs(&self) -> bool {
        // SAFETY: the context is live inside `with`, so its runtime is too.
        unsafe { qjs::JS_IsJobPending(qjs::JS_GetRuntime(self.as_raw().as_ptr())) }
    }
}

/// `String(err)`, as the worker reports a machine's error, with the context's own `String`.
fn js_string<'js>(ctx: &Ctx<'js>, machine: &LoadedMachine, value: Value<'js>) -> String {
    let converted: Option<String> = restore(ctx, &machine.to_string).ok().and_then(|to_string| to_string.call::<_, rquickjs::String<'js>>((value,)).ok()).and_then(|text| text.to_string().ok());
    converted.unwrap_or_else(|| "Error".to_string())
}

fn describe<'js>(ctx: &Ctx<'js>, machine: Option<&LoadedMachine>, error: CaughtError<'js>) -> String {
    match error {
        CaughtError::Exception(exception) => {
            let value: Value<'js> = exception.into_value();
            match machine {
                Some(machine) => js_string(ctx, machine, value),
                None => {
                    let to_string: Option<Function<'js>> = ctx.globals().get("String").ok();
                    to_string.and_then(|to_string| to_string.call::<_, String>((value,)).ok()).unwrap_or_else(|| "Error".to_string())
                }
            }
        }
        CaughtError::Value(value) => machine.map_or_else(|| "Error".to_string(), |machine| js_string(ctx, machine, value)),
        CaughtError::Error(error) => error.to_string(),
    }
}

fn make_bridge<'js>(ctx: Ctx<'js>, call_module: CallModule) -> rquickjs::Result<Function<'js>> {
    Function::new(ctx, move |ctx: Ctx<'js>, name: Opt<Value<'js>>, input: Opt<Value<'js>>, min_version: Opt<Value<'js>>| -> rquickjs::Result<Value<'js>> {
        let name: Value<'js> = name.0.unwrap_or_else(|| Value::new_undefined(ctx.clone()));
        let min_version: Option<f64> = min_version.0.and_then(|value| value.as_number());
        let input: Option<String> = match input.0.and_then(|value| value.as_string().cloned()) {
            Some(text) => Some(text.to_string()?),
            None => None,
        };
        let text: Option<String> = match name.as_string() {
            Some(name) => Some(name.to_string()?),
            None => None,
        };
        let shown: String = match &text {
            Some(text) => text.clone(),
            None => rquickjs::Coerced::<String>::from_js(&ctx, name).map(|coerced| coerced.0).unwrap_or_default(),
        };
        let output: Option<String> = call_module(text.as_deref(), &shown, input, min_version);
        match output {
            Some(output) => Ok(rquickjs::String::from_str(ctx, &output)?.into_value()),
            None => Ok(Value::new_undefined(ctx)),
        }
    })?
    .with_name("callModule")
}

/// The sandbox's globals: the prelude's fixes, then what `vm.createContext(sandbox)` adds.
fn install<'js>(ctx: &Ctx<'js>, bridge: Function<'js>) -> rquickjs::Result<()> {
    let prelude: Function<'js> = ctx.eval(PRELUDE)?;
    let zone_offset: Function<'js> = Function::new(ctx.clone(), |ctx: Ctx<'js>, zone: Opt<String>, at: f64| -> rquickjs::Result<Value<'js>> {
        match zone_offset(zone.0.as_deref(), at) {
            Some((name, seconds)) => {
                let pair: rquickjs::Array<'js> = rquickjs::Array::new(ctx.clone())?;
                pair.set(0, name)?;
                pair.set(1, seconds)?;
                Ok(pair.into_value())
            }
            None => Ok(Value::new_undefined(ctx)),
        }
    })?;
    let fdlibm: Object<'js> = Object::new(ctx.clone())?;
    for (name, unary) in FDLIBM_UNARY {
        fdlibm.set(*name, Function::new(ctx.clone(), move |ctx: Ctx<'js>, x: Opt<Value<'js>>| -> rquickjs::Result<f64> { Ok(unary(to_number(&ctx, x.0)?)) })?)?;
    }
    for (name, binary) in FDLIBM_BINARY {
        fdlibm.set(*name, Function::new(ctx.clone(), move |ctx: Ctx<'js>, x: Opt<Value<'js>>, y: Opt<Value<'js>>| -> rquickjs::Result<f64> {
            let x: f64 = to_number(&ctx, x.0)?;
            Ok(binary(x, to_number(&ctx, y.0)?))
        })?)?;
    }
    fdlibm.set(
        "hypot",
        Function::new(ctx.clone(), |ctx: Ctx<'js>, values: Rest<Value<'js>>| -> rquickjs::Result<f64> {
            let numbers: Vec<f64> = values.0.into_iter().map(|value| to_number(&ctx, Some(value))).collect::<rquickjs::Result<_>>()?;
            Ok(v8_hypot(&numbers))
        })?,
    )?;
    prelude.call::<_, ()>((zone_offset, fdlibm))?;
    let globals: Object<'js> = ctx.globals();
    let module: Object<'js> = Object::new(ctx.clone())?;
    module.set("exports", Object::new(ctx.clone())?)?;
    globals.set("module", module)?;
    globals.set("exports", Object::new(ctx.clone())?)?;
    globals.set("callModule", bridge)?;
    Ok(())
}

/// `Math` functions where QuickJS's C library and V8 round differently in the last place. V8
/// uses fdlibm 5.3; these are fdlibm ports (`log`, `log10`) or fdlibm-derived (the `libm` crate),
/// which on 4,000 random inputs give V8's bits on every one for `acos`, `asin`, `atan`, `atan2`,
/// `exp`, `expm1`, `log`, `log10`, `log2` and `tan`, and on all but under 1.2% for the rest.
/// `pow` (and `**`) and `log1p` stay QuickJS's, which give V8's bits; so do `tanh` and `cbrt`,
/// which differ on 0.6% and 8% of inputs either way. No production machine calls any of them.
const FDLIBM_UNARY: &[(&str, fn(f64) -> f64)] = &[
    ("acos", libm::acos),
    ("acosh", libm::acosh),
    ("asin", libm::asin),
    ("asinh", libm::asinh),
    ("atan", libm::atan),
    ("atanh", libm::atanh),
    ("cos", libm::cos),
    ("cosh", libm::cosh),
    ("exp", v8_exp),
    ("expm1", libm::expm1),
    ("log", super::fdlibm::log),
    ("log10", super::fdlibm::log10),
    ("log2", libm::log2),
    ("sin", libm::sin),
    ("sinh", libm::sinh),
    ("tan", libm::tan),
];

const FDLIBM_BINARY: &[(&str, fn(f64, f64) -> f64)] = &[("atan2", libm::atan2)];

/// V8's `exp`, which answers `Math.E` for 1 where fdlibm is a unit high.
fn v8_exp(x: f64) -> f64 {
    if x == 1.0 {
        return std::f64::consts::E;
    }
    libm::exp(x)
}

/// V8's `Math.hypot` (math.tq): scaled by the largest magnitude and summed with Kahan
/// compensation; QuickJS's differs in the last place.
fn v8_hypot(values: &[f64]) -> f64 {
    if values.is_empty() {
        return 0.0;
    }
    let max: f64 = values.iter().filter(|value| !value.is_nan()).fold(0.0, |max, value| if value.abs() > max { value.abs() } else { max });
    if max == f64::INFINITY {
        return f64::INFINITY;
    }
    if values.iter().any(|value| value.is_nan()) {
        return f64::NAN;
    }
    if max == 0.0 {
        return 0.0;
    }
    let (mut sum, mut compensation): (f64, f64) = (0.0, 0.0);
    for value in values {
        let n: f64 = value.abs() / max;
        let summand: f64 = n * n - compensation;
        let preliminary: f64 = sum + summand;
        compensation = (preliminary - sum) - summand;
        sum = preliminary;
    }
    sum.sqrt() * max
}

/// `ToNumber`, with a missing argument `undefined`.
fn to_number<'js>(ctx: &Ctx<'js>, value: Option<Value<'js>>) -> rquickjs::Result<f64> {
    match value {
        None => Ok(f64::NAN),
        Some(value) => rquickjs::Coerced::<f64>::from_js(ctx, value).map(|coerced| coerced.0),
    }
}

/// `[canonical zone, offset from UTC in seconds at `at` ms]`, or `None` for a zone the IANA
/// database does not know. No zone is the process's own, `TZ` or else UTC.
fn zone_offset(zone: Option<&str>, at: f64) -> Option<(String, i32)> {
    let name: String = match zone {
        Some(zone) => zone.to_string(),
        None => std::env::var("TZ").ok().filter(|tz| !tz.is_empty()).unwrap_or_else(|| "UTC".to_string()),
    };
    let tz: chrono_tz::Tz = chrono_tz::Tz::from_str_insensitive(&name).or_else(|_| chrono_tz::Tz::from_str(&name)).ok()?;
    let at: chrono::DateTime<chrono::Utc> = chrono::DateTime::from_timestamp_millis(at as i64)?;
    let seconds: i32 = tz.offset_from_utc_datetime(&at.naive_utc()).fix().local_minus_utc();
    Some((tz.name().to_string(), seconds))
}

fn data_clone_error(what: &str) -> String {
    format!("DataCloneError: {what} could not be cloned.")
}

/// The structured clone the worker's `postMessage` makes of a result. A reference back to an
/// object being cloned, which the clone would keep as a cycle, is cut to an empty object: no
/// schema reads that deep.
fn clone_value(ctx: &Ctx<'_>, value: &Value<'_>, ancestors: &mut Vec<usize>) -> Result<Cloned, String> {
    if ancestors.len() > MAX_CLONE_DEPTH {
        return Err("RangeError: Maximum call stack size exceeded".to_string());
    }
    if value.is_undefined() {
        return Ok(Cloned::Undefined);
    }
    if value.is_null() {
        return Ok(Cloned::Null);
    }
    if let Some(flag) = value.as_bool() {
        return Ok(Cloned::Bool(flag));
    }
    if let Some(number) = value.as_number() {
        return Ok(Cloned::Number(number));
    }
    if value.is_big_int() {
        return Ok(Cloned::BigInt);
    }
    if let Some(text) = value.as_string() {
        return text.to_string().map(Cloned::String).map_err(|error| error.to_string());
    }
    if value.is_symbol() {
        return Err(data_clone_error("Symbol()"));
    }
    if value.is_function() {
        return Err(data_clone_error("function"));
    }
    let Some(object) = value.as_object() else { return Err(data_clone_error("value")) };
    let raw = value.as_raw();
    // SAFETY: `value` is a live object of this context.
    let (is_array, is_proxy, is_date, is_map, is_set, is_promise, is_weak) = unsafe {
        (
            qjs::JS_IsArray(raw),
            qjs::JS_IsProxy(raw),
            qjs::JS_IsDate(raw),
            qjs::JS_IsMap(raw),
            qjs::JS_IsSet(raw),
            qjs::JS_IsPromise(raw),
            qjs::JS_IsWeakMap(raw) || qjs::JS_IsWeakSet(raw) || qjs::JS_IsWeakRef(raw),
        )
    };
    // SAFETY: as above.
    let identity: usize = unsafe { qjs::JS_VALUE_GET_PTR(raw) } as usize;
    if ancestors.contains(&identity) {
        return Ok(Cloned::Object(Vec::new()));
    }
    if is_proxy || is_promise || is_weak {
        return Err(data_clone_error("#<Object>"));
    }
    if is_date {
        return Ok(Cloned::Date);
    }
    if is_map {
        return Ok(Cloned::Map);
    }
    if is_set {
        return Ok(Cloned::Set);
    }
    ancestors.push(identity);
    let cloned: Result<Cloned, String> = clone_object(ctx, object, is_array, ancestors);
    ancestors.pop();
    cloned
}

fn clone_object(ctx: &Ctx<'_>, object: &Object<'_>, is_array: bool, ancestors: &mut Vec<usize>) -> Result<Cloned, String> {
    if is_array {
        let length: f64 = object.get::<_, Value<'_>>("length").map_err(|error| error.to_string())?.as_number().unwrap_or(0.0);
        let mut items: Vec<Cloned> = Vec::with_capacity((length as usize).min(1 << 16));
        for at in 0..length as u32 {
            let item: Value<'_> = object.get(at).map_err(|_| exception(ctx))?;
            items.push(clone_value(ctx, &item, ancestors)?);
        }
        return Ok(Cloned::Array(items));
    }
    let mut fields: Vec<(String, Cloned)> = Vec::new();
    for key in object.keys::<String>() {
        let key: String = key.map_err(|_| exception(ctx))?;
        let item: Value<'_> = object.get(key.as_str()).map_err(|_| exception(ctx))?;
        fields.push((key, clone_value(ctx, &item, ancestors)?));
    }
    Ok(Cloned::Object(fields))
}

/// The pending exception, as text.
fn exception(ctx: &Ctx<'_>) -> String {
    let value: Value<'_> = ctx.catch();
    let to_string: Option<Function<'_>> = ctx.globals().get("String").ok();
    to_string.and_then(|to_string| to_string.call::<_, String>((value,)).ok()).unwrap_or_else(|| "Error".to_string())
}
