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

//! wasmMachine.ts: `wasm` decision machines, and the WebAssembly the pool runs for them and for
//! `callModule`.
//!
//! ABI. An artefact's `source` is a base64 WebAssembly module that imports nothing and exports
//! `memory`, its only linear memory (32-bit, not shared); `dm_alloc(len: i32) -> i32`, a buffer of
//! `len` bytes for the host to fill; and entry points `(ptr: i32, len: i32) -> i64` named after
//! the JS machine exports they stand in for: `decide`, `route`, `requiredCounters`, ... The host
//! writes the input as UTF-8 JSON into a `dm_alloc` buffer and calls an entry point with it; the
//! result packs the output's pointer into the high 32 bits and its length into the low 32, and
//! the output is UTF-8 JSON in the shape the same-named JS export returns.
//!
//! Each call runs in a fresh instance. The memory is capped before the module is compiled, so
//! growing past the cap fails inside the module. The pool's time limit is an epoch deadline.
//!
//! The pool calls the exports as the TS calls them from JavaScript, so arguments and results go
//! through the conversions a JS call applies (`ToInt32` for an i32 parameter, a `TypeError` for
//! an i64 one given a Number, `BigInt(result)`, `>>> 0`), and a module whose signatures differ
//! from the ABI fails or succeeds where the TS's does.

use super::output::{parse_json, Cloned};
use super::{parse_integer, Deadline, RunError};
use num_traits::FromPrimitive;
use prosopo_types::decision_machine::DecisionMachineKind;
use sha2::{Digest, Sha256};
use std::collections::HashSet;
use std::sync::{Arc, OnceLock};
use std::time::{Duration, Instant};
use wasmtime::{Config, Engine, ExternType, Func, Instance, Memory, Module, Store, Val, ValType};

const WASM_PAGES_PER_MB: u32 = 16;

/// `WASM_MACHINE_MEMORY_LIMIT_PAGES`: `DECISION_MACHINE_WASM_MEMORY_MB` (at least 1, default 64)
/// in 64 KiB pages.
pub fn memory_limit_pages(env: Option<&str>) -> u32 {
    let mb: f64 = env.and_then(|value| parse_integer(value, 1.0)).unwrap_or(64.0);
    (mb * f64::from(WASM_PAGES_PER_MB)).min(f64::from(u32::MAX)) as u32
}

/// `WASM_MACHINE_ENTRY_POINTS`.
pub fn entry_point(kind: DecisionMachineKind) -> &'static str {
    match kind {
        DecisionMachineKind::Decision => "decide",
        DecisionMachineKind::Routing => "route",
    }
}

const MAGIC_AND_VERSION: [u8; 8] = [0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00];
const IMPORT_SECTION: u8 = 2;
const MEMORY_SECTION: u8 = 5;
const LIMITS_MIN: u8 = 0x00;
const LIMITS_MIN_MAX: u8 = 0x01;

struct Reader<'a> {
    bytes: &'a [u8],
    offset: usize,
}

impl Reader<'_> {
    fn byte(&mut self) -> Result<u8, String> {
        let value: u8 = *self.bytes.get(self.offset).ok_or("module is truncated")?;
        self.offset += 1;
        Ok(value)
    }

    fn u32(&mut self) -> Result<u64, String> {
        let mut result: u64 = 0;
        let mut shift: u32 = 0;
        while shift < 35 {
            let byte: u8 = self.byte()?;
            result += u64::from(byte & 0x7f) << shift;
            if byte & 0x80 == 0 {
                if result > 0xffff_ffff {
                    break;
                }
                return Ok(result);
            }
            shift += 7;
        }
        Err("module has a malformed integer".to_string())
    }
}

fn leb(value: u64) -> Vec<u8> {
    let mut out: Vec<u8> = Vec::new();
    let mut rest: u64 = value;
    loop {
        let byte: u8 = (rest & 0x7f) as u8;
        rest >>= 7;
        out.push(if rest == 0 { byte } else { byte | 0x80 });
        if rest == 0 {
            return out;
        }
    }
}

/// The memory section's content with its maximum lowered to `max_pages`.
fn capped_memory_section(content: &mut Reader<'_>, max_pages: u64) -> Result<Vec<u8>, String> {
    if content.u32()? != 1 {
        return Err("module must define one memory".to_string());
    }
    let flags: u8 = content.byte()?;
    if flags != LIMITS_MIN && flags != LIMITS_MIN_MAX {
        return Err("module memory must be 32-bit and not shared".to_string());
    }
    let initial: u64 = content.u32()?;
    let declared_max: u64 = if flags == LIMITS_MIN_MAX { content.u32()? } else { max_pages };
    if initial > max_pages {
        return Err(format!("module memory starts at {initial} pages, over the {max_pages} page limit"));
    }
    let mut section: Vec<u8> = vec![1, LIMITS_MIN_MAX];
    section.extend(leb(initial));
    section.extend(leb(declared_max.min(max_pages)));
    Ok(section)
}

/// `capWasmMemory`: the module with its memory capped at `max_pages`. Fails on a module that
/// imports anything, has no memory of its own, or whose memory cannot be capped.
pub fn cap_wasm_memory(bytes: &[u8], max_pages: u32) -> Result<Vec<u8>, String> {
    if bytes.len() < MAGIC_AND_VERSION.len() || bytes[..MAGIC_AND_VERSION.len()] != MAGIC_AND_VERSION {
        return Err("not a WebAssembly module".to_string());
    }
    let mut reader: Reader<'_> = Reader { bytes, offset: MAGIC_AND_VERSION.len() };
    let mut capped: Option<Vec<u8>> = None;
    while reader.offset < bytes.len() {
        let start: usize = reader.offset;
        let id: u8 = reader.byte()?;
        let size: u64 = reader.u32()?;
        let content_start: usize = reader.offset;
        let end: u64 = content_start as u64 + size;
        if end > bytes.len() as u64 {
            return Err("module is truncated".to_string());
        }
        let end: usize = end as usize;
        if id == IMPORT_SECTION && (Reader { bytes, offset: content_start }).u32()? > 0 {
            return Err("module must not import anything".to_string());
        }
        if id == MEMORY_SECTION {
            if capped.is_some() {
                return Err("module has two memory sections".to_string());
            }
            let mut content: Reader<'_> = Reader { bytes, offset: content_start };
            let section: Vec<u8> = capped_memory_section(&mut content, u64::from(max_pages))?;
            if content.offset != end {
                return Err("module memory section is malformed".to_string());
            }
            let mut out: Vec<u8> = Vec::with_capacity(bytes.len() + 8);
            out.extend_from_slice(&bytes[..start]);
            out.push(MEMORY_SECTION);
            out.extend(leb(section.len() as u64));
            out.extend(section);
            out.extend_from_slice(&bytes[end..]);
            capped = Some(out);
        }
        reader.offset = end;
    }
    capped.ok_or_else(|| "module must define one memory".to_string())
}

/// The one engine every machine and module is compiled and run on, with a thread that advances
/// its epoch so a deadline can interrupt a call.
pub(crate) fn engine() -> &'static Engine {
    static ENGINE: OnceLock<Engine> = OnceLock::new();
    ENGINE.get_or_init(|| {
        let mut config: Config = Config::new();
        config.epoch_interruption(true);
        let engine: Engine = Engine::new(&config).expect("the wasm engine's configuration is valid");
        let ticking: Engine = engine.clone();
        std::thread::Builder::new()
            .name("decision-machine-epoch".to_string())
            .spawn(move || loop {
                std::thread::sleep(EPOCH_TICK);
                ticking.increment_epoch();
            })
            .expect("the epoch thread starts");
        engine
    })
}

const EPOCH_TICK: Duration = Duration::from_millis(2);

/// Epoch ticks until `deadline`, at least one so a call always starts.
pub(crate) fn ticks_until(deadline: Instant) -> u64 {
    let remaining: Duration = deadline.saturating_duration_since(Instant::now());
    (remaining.as_micros() / EPOCH_TICK.as_micros()).max(1) as u64 + 1
}

fn has_export(module: &Module, name: &str, memory: bool) -> bool {
    module.exports().any(|export| {
        export.name() == name
            && match export.ty() {
                ExternType::Memory(_) => memory,
                ExternType::Func(_) => !memory,
                _ => false,
            }
    })
}

/// `wasmMachineProblem`: why a module cannot run as a `kind` machine (either kind when there is
/// none), or `None` if it can.
pub fn wasm_machine_problem(bytes: &[u8], kind: Option<DecisionMachineKind>, max_pages: u32) -> Option<String> {
    let module: Module = match cap_wasm_memory(bytes, max_pages).and_then(|capped| Module::new(engine(), capped).map_err(|error| error.to_string())) {
        Ok(module) => module,
        Err(error) => return Some(error),
    };
    let mut missing: Vec<String> = Vec::new();
    if !has_export(&module, "memory", true) {
        missing.push("memory".to_string());
    }
    if !has_export(&module, "dm_alloc", false) {
        missing.push("dm_alloc".to_string());
    }
    let entry_points: Vec<&str> = match kind {
        Some(kind) => vec![entry_point(kind)],
        None => vec![entry_point(DecisionMachineKind::Decision), entry_point(DecisionMachineKind::Routing)],
    };
    if !entry_points.iter().any(|name| has_export(&module, name, false)) {
        missing.push(entry_points.join(" or "));
    }
    (!missing.is_empty()).then(|| format!("Missing exports: {}", missing.join(", ")))
}

/// `WasmMachineRef`: a stored artefact decoded and capped, keyed by the capped module's hash.
#[derive(Clone, Debug)]
pub struct WasmMachineRef {
    pub sha256: String,
    pub bytes: Arc<Vec<u8>>,
}

/// `loadWasmMachine`.
pub fn load_wasm_machine(source: &str, max_pages: u32) -> Result<WasmMachineRef, String> {
    let bytes: Vec<u8> = cap_wasm_memory(&crate::api::signals::node_base64_decode(source), max_pages)?;
    Ok(WasmMachineRef { sha256: hex::encode(Sha256::digest(&bytes)), bytes: Arc::new(bytes) })
}

/// A machine compiled once per hash, or the reason it could not be.
pub(crate) enum CompiledMachine {
    Ready { module: Module, entry_points: HashSet<String> },
    Failed(String),
}

/// `addWasmMachine`.
pub(crate) fn compile_machine(bytes: &[u8]) -> CompiledMachine {
    let module: Module = match Module::new(engine(), bytes) {
        Ok(module) => module,
        Err(error) => return CompiledMachine::Failed(error.to_string()),
    };
    if module.imports().len() > 0 {
        return CompiledMachine::Failed("wasm machine must not import anything".to_string());
    }
    let entry_points: HashSet<String> = module.exports().filter(|export| matches!(export.ty(), ExternType::Func(_))).map(|export| export.name().to_string()).collect();
    CompiledMachine::Ready { module, entry_points }
}

/// A value a wasm export hands to JavaScript.
#[derive(Debug, Clone, PartialEq)]
enum JsResult {
    Undefined,
    Number(f64),
    BigInt(i64),
    Reference { null: bool },
    Array,
}

fn type_error(message: impl Into<String>) -> RunError {
    RunError::Failed(format!("TypeError: {}", message.into()))
}

/// `ToInt32`.
fn to_int32(value: f64) -> i32 {
    if !value.is_finite() {
        return 0;
    }
    (value.trunc().rem_euclid(4_294_967_296.0) as u64) as u32 as i32
}

/// `ToUint32`.
fn to_uint32(value: f64) -> u32 {
    to_int32(value) as u32
}

/// A JS Number argument, as the JS-to-wasm call converts it for `ty`; `None` is a missing
/// argument, `undefined`.
fn argument(ty: &ValType, value: Option<f64>) -> Result<Val, RunError> {
    let number: f64 = value.unwrap_or(f64::NAN);
    match ty {
        ValType::I32 => Ok(Val::I32(to_int32(number))),
        ValType::I64 => Err(type_error(format!(
            "Cannot convert {} to a BigInt",
            value.map_or_else(|| "undefined".to_string(), prosopo_logger::number_to_js_string)
        ))),
        ValType::F32 => Ok(Val::F32((number as f32).to_bits())),
        ValType::F64 => Ok(Val::F64(number.to_bits())),
        ValType::V128 | ValType::Ref(_) => Err(type_error("type incompatibility when transforming from/to JS")),
    }
}

fn result_of(values: &[Val]) -> JsResult {
    match values {
        [] => JsResult::Undefined,
        [value] => match value {
            Val::I32(value) => JsResult::Number(f64::from(*value)),
            Val::I64(value) => JsResult::BigInt(*value),
            Val::F32(bits) => JsResult::Number(f64::from(f32::from_bits(*bits))),
            Val::F64(bits) => JsResult::Number(f64::from_bits(*bits)),
            other => JsResult::Reference { null: other.ref_().is_some_and(|reference| reference.is_null()) },
        },
        _ => JsResult::Array,
    }
}

/// Call `func` with JS Numbers, as `exports.name(...args)` does.
fn call(store: &mut Store<()>, func: &Func, args: &[f64], deadline: Deadline) -> Result<JsResult, RunError> {
    let ty = func.ty(&*store);
    let params: Vec<Val> = ty.params().enumerate().map(|(at, param)| argument(&param, args.get(at).copied())).collect::<Result<_, _>>()?;
    if ty.results().any(|result| matches!(result, ValType::V128)) {
        return Err(type_error("type incompatibility when transforming from/to JS"));
    }
    let mut results: Vec<Val> = ty.results().map(|result| Val::default_for_ty(&result).unwrap_or(Val::I32(0))).collect();
    store.set_epoch_deadline(ticks_until(deadline.at));
    match func.call(&mut *store, &params, &mut results) {
        Ok(()) => Ok(result_of(&results)),
        Err(_) if deadline.passed() => Err(RunError::Timeout),
        Err(error) => Err(RunError::Failed(trap_message(&error))),
    }
}

fn trap_message(error: &wasmtime::Error) -> String {
    match error.downcast_ref::<wasmtime::Trap>() {
        Some(trap) => format!("RuntimeError: {trap}"),
        None => error.to_string(),
    }
}

/// `value >>> 0`.
fn unsigned_shift(value: &JsResult) -> Result<u32, RunError> {
    match value {
        JsResult::Number(number) => Ok(to_uint32(*number)),
        JsResult::BigInt(_) => Err(type_error("Cannot mix BigInt and other types, use explicit conversions")),
        JsResult::Undefined | JsResult::Array | JsResult::Reference { .. } => Ok(0),
    }
}

/// `BigInt(value)`, wrapped to 64 bits.
fn big_int_u64(value: &JsResult) -> Result<u64, RunError> {
    match value {
        JsResult::BigInt(value) => Ok(*value as u64),
        JsResult::Number(number) if number.is_finite() && number.fract() == 0.0 => Ok(wrap_integer(*number)),
        JsResult::Number(number) => Err(RunError::Failed(format!(
            "RangeError: The number {} cannot be converted to a BigInt because it is not an integer",
            prosopo_logger::number_to_js_string(*number)
        ))),
        JsResult::Undefined => Err(type_error("Cannot convert undefined to a BigInt")),
        JsResult::Reference { null: true } => Err(type_error("Cannot convert null to a BigInt")),
        JsResult::Reference { null: false } | JsResult::Array => Err(RunError::Failed("SyntaxError: Cannot convert to a BigInt".to_string())),
    }
}

/// An integral f64 modulo 2^64.
fn wrap_integer(number: f64) -> u64 {
    match num_bigint::BigInt::from_f64(number) {
        Some(integer) => {
            let modulus: num_bigint::BigInt = num_bigint::BigInt::from(1u8) << 64;
            let wrapped: num_bigint::BigInt = ((integer % &modulus) + &modulus) % &modulus;
            num_traits::ToPrimitive::to_u64(&wrapped).unwrap_or(0)
        }
        None => 0,
    }
}

fn memory_of(store: &mut Store<()>, instance: &Instance) -> Option<Memory> {
    instance.get_memory(&mut *store, "memory")
}

fn range_error(offset: u64, length: u64) -> RunError {
    RunError::Failed(format!("RangeError: Start offset {offset} or length {length} is outside the bounds of the buffer"))
}

/// `TextDecoder().decode`: UTF-8, invalid sequences replaced, a leading BOM dropped.
pub(crate) fn decode_utf8(bytes: &[u8]) -> String {
    let text: String = String::from_utf8_lossy(bytes).into_owned();
    match text.strip_prefix('\u{feff}') {
        Some(rest) => rest.to_string(),
        None => text,
    }
}

/// `runWasm`: the first of `names` the machine exports as a function, run on `input` in a fresh
/// instance, and its output parsed. `None` when it exports none of them.
pub(crate) fn run_machine(machine: &CompiledMachine, names: &[String], input_json: &str, deadline: Deadline) -> Result<Option<(String, Cloned)>, RunError> {
    let (module, entry_points) = match machine {
        CompiledMachine::Ready { module, entry_points } => (module, entry_points),
        CompiledMachine::Failed(error) => return Err(RunError::Failed(error.clone())),
    };
    let Some(name) = names.iter().find(|name| entry_points.contains(name.as_str())) else {
        return Ok(None);
    };
    let mut store: Store<()> = Store::new(engine(), ());
    store.set_epoch_deadline(ticks_until(deadline.at));
    let instance: Instance = match Instance::new(&mut store, module, &[]) {
        Ok(instance) => instance,
        Err(_) if deadline.passed() => return Err(RunError::Timeout),
        Err(error) => return Err(RunError::Failed(trap_message(&error))),
    };
    let bytes: &[u8] = input_json.as_bytes();
    let alloc: Func = instance.get_func(&mut store, "dm_alloc").ok_or_else(|| type_error("exports.dm_alloc is not a function"))?;
    let in_ptr: u32 = unsigned_shift(&call(&mut store, &alloc, &[bytes.len() as f64], deadline)?)?;
    let memory: Memory = memory_of(&mut store, &instance).ok_or_else(|| type_error("Cannot read properties of undefined (reading 'buffer')"))?;
    let start: usize = in_ptr as usize;
    if start + bytes.len() > memory.data_size(&store) {
        return Err(range_error(u64::from(in_ptr), bytes.len() as u64));
    }
    memory.data_mut(&mut store)[start..start + bytes.len()].copy_from_slice(bytes);
    let entry: Func = instance.get_func(&mut store, name).ok_or_else(|| type_error(format!("exports.{name} is not a function")))?;
    let packed: u64 = big_int_u64(&call(&mut store, &entry, &[f64::from(in_ptr), bytes.len() as f64], deadline)?)?;
    let out_ptr: u64 = packed >> 32;
    let out_len: u64 = packed & 0xffff_ffff;
    let size: u64 = memory.data_size(&store) as u64;
    if out_ptr + out_len > size {
        return Err(range_error(out_ptr, out_len));
    }
    let output: String = decode_utf8(&memory.data(&store)[out_ptr as usize..(out_ptr + out_len) as usize]);
    let value: Cloned = parse_json(&output).map_err(RunError::Failed)?;
    Ok(Some((name.clone(), value)))
}

/// A `callModule` module as one worker holds it: compiled once, instantiated, and rebuilt after a
/// call fails.
pub(crate) struct LoadedModule {
    pub sha256: String,
    module: Option<Module>,
    instance: Option<(Store<()>, Instance)>,
    pub version: u32,
}

impl LoadedModule {
    /// `addModule`: compiled and instantiated, each failure reported through `report`.
    pub(crate) fn new(sha256: &str, wasm: &[u8], deadline: Deadline, report: &mut dyn FnMut(&str)) -> LoadedModule {
        let module: Option<Module> = match Module::new(engine(), wasm) {
            Ok(module) => Some(module),
            Err(error) => {
                report(&format!("WebAssembly.Module(): {error}"));
                None
            }
        };
        let mut loaded: LoadedModule = LoadedModule { sha256: sha256.to_string(), module, instance: None, version: 0 };
        loaded.instantiate(deadline, report);
        loaded
    }

    /// `instantiate`.
    fn instantiate(&mut self, deadline: Deadline, report: &mut dyn FnMut(&str)) {
        self.instance = None;
        let Some(module) = &self.module else { return };
        let mut store: Store<()> = Store::new(engine(), ());
        store.set_epoch_deadline(ticks_until(deadline.at));
        let instance: Instance = match Instance::new(&mut store, module, &[]) {
            Ok(instance) => instance,
            Err(error) => {
                report(&trap_message(&error));
                return;
            }
        };
        let version: Result<u32, RunError> = match instance.get_func(&mut store, "dm_version") {
            Some(func) => call(&mut store, &func, &[], deadline).and_then(|result| unsigned_shift(&result)),
            None => Ok(0),
        };
        match version {
            Ok(version) => {
                self.version = version;
                self.instance = Some((store, instance));
            }
            Err(error) => report(&error.message()),
        }
    }

    pub(crate) fn is_instantiated(&self) -> bool {
        self.instance.is_some()
    }

    /// The ABI call `callModule` makes: `None` when it fails, which is reported and rebuilds
    /// the instance. A call cut off by the deadline is `Err`.
    pub(crate) fn evaluate(&mut self, input: &str, deadline: Deadline, report: &mut dyn FnMut(&str)) -> Result<Option<String>, ()> {
        let Some((store, instance)) = self.instance.as_mut() else { return Ok(None) };
        match evaluate(store, instance, input, deadline) {
            Ok(output) => Ok(Some(output)),
            Err(RunError::Timeout) => Err(()),
            Err(error) => {
                report(&error.message());
                self.instantiate(deadline, report);
                Ok(None)
            }
        }
    }
}

fn function(store: &mut Store<()>, instance: &Instance, name: &str) -> Result<Func, RunError> {
    instance.get_func(&mut *store, name).ok_or_else(|| type_error(format!("{name} is not a function")))
}

/// A JS Number as `new Uint8Array(buffer, offset, length)` takes its offset.
fn offset_of(value: &JsResult) -> Result<u64, RunError> {
    match value {
        JsResult::Number(number) if *number >= 0.0 && number.fract() == 0.0 => Ok(*number as u64),
        JsResult::Undefined => Ok(0),
        JsResult::BigInt(_) => Err(type_error("Cannot convert a BigInt value to a number")),
        _ => Err(RunError::Failed("RangeError: Start offset is outside the bounds of the buffer".to_string())),
    }
}

fn number_arg(value: &JsResult) -> f64 {
    match value {
        JsResult::Number(number) => *number,
        _ => f64::NAN,
    }
}

fn evaluate(store: &mut Store<()>, instance: &Instance, input: &str, deadline: Deadline) -> Result<String, RunError> {
    let memory: Option<Memory> = memory_of(store, instance);
    let alloc: Func = function(store, instance, "dm_alloc")?;
    let evaluate: Func = function(store, instance, "dm_evaluate")?;
    let free: Func = function(store, instance, "dm_free")?;
    let bytes: &[u8] = input.as_bytes();
    let in_ptr: JsResult = call(store, &alloc, &[bytes.len() as f64], deadline)?;
    let memory: Memory = memory.ok_or_else(|| type_error("Cannot read properties of undefined (reading 'buffer')"))?;
    let start: u64 = offset_of(&in_ptr)?;
    if start + bytes.len() as u64 > memory.data_size(&*store) as u64 {
        return Err(range_error(start, bytes.len() as u64));
    }
    memory.data_mut(&mut *store)[start as usize..start as usize + bytes.len()].copy_from_slice(bytes);
    let packed: JsResult = call(store, &evaluate, &[number_arg(&in_ptr), bytes.len() as f64], deadline)?;
    let packed: i128 = match packed {
        JsResult::BigInt(value) => i128::from(value),
        JsResult::Number(number) if number.is_finite() && number.fract() == 0.0 => number as i128,
        other => {
            big_int_u64(&other)?;
            0
        }
    };
    call(store, &free, &[number_arg(&in_ptr), bytes.len() as f64], deadline)?;
    let out_ptr: i128 = packed >> 32;
    let out_len: i128 = packed & 0xffff_ffff;
    let size: i128 = memory.data_size(&*store) as i128;
    if out_ptr < 0 || out_ptr + out_len > size {
        return Err(range_error(out_ptr.max(0) as u64, out_len as u64));
    }
    let output: String = decode_utf8(&memory.data(&*store)[out_ptr as usize..(out_ptr + out_len) as usize]);
    call(store, &free, &[out_ptr as f64, out_len as f64], deadline)?;
    Ok(output)
}
