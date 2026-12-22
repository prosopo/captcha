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

//! decisionMachinePool.ts: machines run off the request path, on worker threads that each keep
//! their own compiled machines and `callModule` modules, as the TS's two `worker_threads` do.
//!
//! A job's time limit covers queueing and running. A job still running at its limit is stopped
//! (QuickJS's interrupt handler, wasmtime's epoch deadline) and its worker starts again empty, as
//! the TS terminates and replaces the worker; so does a worker that reaches its heap limit.

mod fdlibm;
mod js;
pub mod output;
pub mod wasm;

use js::{CallModule, JsRuntime, LoadedMachine};
use output::Cloned;
use prosopo_logger::{get_logger, LogLevel, LogRecord, Logger};
use serde_json::json;
use sha2::{Digest, Sha256};
use std::cell::RefCell;
use std::collections::{HashMap, HashSet, VecDeque};
use std::rc::Rc;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Condvar, Mutex, OnceLock};
use std::time::{Duration, Instant};
use wasm::{CompiledMachine, LoadedModule, WasmMachineRef};

const WORKERS: usize = 2;
const DEFAULT_MAX_QUEUE: usize = 1000;
const WORKER_STACK_BYTES: usize = 16 * 1024 * 1024;

/// When a job must be done by.
#[derive(Clone, Copy, Debug)]
pub struct Deadline {
    pub at: Instant,
}

impl Deadline {
    pub fn passed(&self) -> bool {
        Instant::now() >= self.at
    }
}

/// Why a run failed, with the message the TS's pool rejects with.
#[derive(Clone, Debug, PartialEq)]
pub enum RunError {
    Timeout,
    QueueFull,
    Failed(String),
}

impl RunError {
    pub fn message(&self) -> String {
        match self {
            RunError::Timeout => "Decision machine timeout".to_string(),
            RunError::QueueFull => "Decision machine queue full".to_string(),
            RunError::Failed(message) => message.clone(),
        }
    }
}

impl std::fmt::Display for RunError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.message())
    }
}

/// util's `parseInteger(text, { min })`: the whole trimmed string a safe base-10 integer.
pub fn parse_integer(text: &str, min: f64) -> Option<f64> {
    let trimmed: &str = prosopo_util::js_trim(text);
    let digits: &str = trimmed.strip_prefix(['+', '-']).unwrap_or(trimmed);
    if digits.is_empty() || !digits.bytes().all(|byte| byte.is_ascii_digit()) {
        return None;
    }
    let magnitude: f64 = prosopo_util::parse_int(digits, 10);
    let value: f64 = if trimmed.starts_with('-') { -magnitude } else { magnitude };
    let value: f64 = if value == 0.0 { 0.0 } else { value };
    (value.abs() <= 9_007_199_254_740_991.0 && value >= min).then_some(value)
}

/// A module machines reach through `callModule`.
#[derive(Clone, Debug)]
pub struct ModuleRef {
    pub name: String,
    pub sha256: String,
    pub wasm: Arc<Vec<u8>>,
}

/// A JS machine's source, or a loaded `wasm` machine.
#[derive(Clone, Debug)]
pub enum MachineCode {
    Js(Arc<str>),
    Wasm(WasmMachineRef),
}

/// `DecisionMachineRun`.
pub struct Run {
    pub code: MachineCode,
    pub export_names: Vec<String>,
    /// The input as `JSON.stringify` writes it.
    pub input_json: String,
    pub timeout: Duration,
    pub load_timeout_ms: u64,
    pub modules: Arc<Vec<ModuleRef>>,
}

/// `DecisionMachineRunResult`.
#[derive(Debug, Clone, PartialEq)]
pub enum RunOutcome {
    NotFound,
    Found { name: String, result: Cloned, run_ms: f64 },
}

struct Job {
    run: Run,
    deadline: Deadline,
    cancelled: Arc<AtomicBool>,
    reply: tokio::sync::oneshot::Sender<Result<RunOutcome, RunError>>,
}

struct Shared {
    queue: Mutex<VecDeque<Job>>,
    ready: Condvar,
    clears: AtomicU64,
    logged_module_errors: Mutex<HashSet<String>>,
    logger: Logger,
}

/// The process's pool, started on first use.
pub struct DecisionMachinePool {
    shared: Arc<Shared>,
}

impl DecisionMachinePool {
    pub fn global() -> &'static DecisionMachinePool {
        static POOL: OnceLock<DecisionMachinePool> = OnceLock::new();
        POOL.get_or_init(|| {
            let shared: Arc<Shared> = Arc::new(Shared {
                queue: Mutex::new(VecDeque::new()),
                ready: Condvar::new(),
                clears: AtomicU64::new(0),
                logged_module_errors: Mutex::new(HashSet::new()),
                logger: get_logger(LogLevel::Info, "provider:decision-machine-pool"),
            });
            for index in 0..WORKERS {
                let shared: Arc<Shared> = shared.clone();
                std::thread::Builder::new()
                    .name(format!("decision-machine-{index}"))
                    .stack_size(WORKER_STACK_BYTES)
                    .spawn(move || worker_loop(&shared))
                    .expect("a decision machine worker starts");
            }
            DecisionMachinePool { shared }
        })
    }

    /// `runDecisionMachine`.
    pub async fn run(&self, run: Run) -> Result<RunOutcome, RunError> {
        let max_queue: usize = std::env::var("PROSOPO_DECISION_MACHINE_MAX_QUEUE")
            .ok()
            .map(|value| prosopo_util::parse_int(&value, 10))
            .filter(|parsed| parsed.fract() == 0.0 && *parsed >= 0.0)
            .map_or(DEFAULT_MAX_QUEUE, |parsed| parsed as usize);
        let deadline: Deadline = Deadline { at: Instant::now() + run.timeout };
        let cancelled: Arc<AtomicBool> = Arc::new(AtomicBool::new(false));
        let (reply, answer) = tokio::sync::oneshot::channel();
        {
            let mut queue = self.shared.queue.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
            if queue.len() >= max_queue {
                return Err(RunError::QueueFull);
            }
            queue.push_back(Job { run, deadline, cancelled: cancelled.clone(), reply });
        }
        self.shared.ready.notify_one();
        match tokio::time::timeout_at(tokio::time::Instant::from_std(deadline.at), answer).await {
            Ok(Ok(outcome)) => outcome,
            Ok(Err(_)) => Err(RunError::Failed("Decision machine worker exited".to_string())),
            Err(_) => {
                cancelled.store(true, Ordering::SeqCst);
                Err(RunError::Timeout)
            }
        }
    }

    /// `clearDecisionMachineWorkers`: every worker drops its compiled machines before its next
    /// job.
    pub fn clear(&self) {
        self.shared.clears.fetch_add(1, Ordering::SeqCst);
    }
}

fn worker_loop(shared: &Arc<Shared>) {
    let mut worker: Worker = Worker::new(shared.clone());
    loop {
        let job: Job = {
            let mut queue = shared.queue.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
            loop {
                match queue.pop_front() {
                    Some(job) => break job,
                    None => queue = shared.ready.wait(queue).unwrap_or_else(std::sync::PoisonError::into_inner),
                }
            }
        };
        if job.cancelled.load(Ordering::SeqCst) || job.deadline.passed() {
            continue;
        }
        let deadline: Deadline = job.deadline;
        let outcome = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| worker.run(&job.run, deadline)));
        let outcome: Result<RunOutcome, RunError> = match outcome {
            Ok(outcome) => outcome,
            Err(_) => {
                worker = Worker::new(shared.clone());
                Err(RunError::Failed("Decision machine worker exited".to_string()))
            }
        };
        if matches!(outcome, Err(RunError::Timeout)) {
            worker.restart();
        }
        let _ = job.reply.send(outcome);
    }
}

/// The modules a worker holds, and which of them the current job may call.
struct Modules {
    loaded: HashMap<String, LoadedModule>,
    available: HashSet<String>,
    deadline: Deadline,
}

/// `report`: a module problem, logged once per process.
struct Reporter {
    shared: Arc<Shared>,
    reported: RefCell<HashSet<String>>,
}

impl Reporter {
    fn report(&self, name: &str, sha256: &str, message: &str) {
        let key: String = format!("{name}:{sha256}:{message}");
        if !self.reported.borrow_mut().insert(key.clone()) {
            return;
        }
        let first: bool = self.shared.logged_module_errors.lock().unwrap_or_else(std::sync::PoisonError::into_inner).insert(key);
        if first {
            self.shared
                .logger
                .warn(|| LogRecord::msg("Decision machine module unavailable").with_data(json!({ "name": name, "sha256": sha256, "message": message })));
        }
    }
}

/// One worker's state: what `WORKER_SOURCE` keeps between messages. The machines are dropped
/// before the runtime they live in.
struct Worker {
    machines: HashMap<String, Rc<LoadedMachine>>,
    wasm_machines: HashMap<String, Arc<CompiledMachine>>,
    modules: Rc<RefCell<Modules>>,
    reporter: Rc<Reporter>,
    clears_seen: u64,
    shared: Arc<Shared>,
    js: Option<JsRuntime>,
}

impl Worker {
    fn new(shared: Arc<Shared>) -> Worker {
        Worker {
            machines: HashMap::new(),
            wasm_machines: HashMap::new(),
            modules: Rc::new(RefCell::new(Modules { loaded: HashMap::new(), available: HashSet::new(), deadline: Deadline { at: Instant::now() } })),
            reporter: Rc::new(Reporter { shared: shared.clone(), reported: RefCell::new(HashSet::new()) }),
            clears_seen: shared.clears.load(Ordering::SeqCst),
            shared,
            js: None,
        }
    }

    /// The worker terminated and replaced: everything it held is gone.
    fn restart(&mut self) {
        self.machines.clear();
        self.js = None;
        *self = Worker::new(self.shared.clone());
    }

    fn js(&mut self) -> Result<&JsRuntime, RunError> {
        if self.js.is_none() {
            self.js = Some(JsRuntime::new().map_err(RunError::Failed)?);
        }
        self.js.as_ref().ok_or_else(|| RunError::Failed("no runtime".to_string()))
    }

    /// `deliverModules` and `useModules`.
    fn use_modules(&mut self, refs: &[ModuleRef], deadline: Deadline) {
        let mut modules = self.modules.borrow_mut();
        modules.deadline = deadline;
        for module in refs {
            if modules.loaded.get(&module.name).is_some_and(|loaded| loaded.sha256 == module.sha256) {
                continue;
            }
            let reporter: &Reporter = &self.reporter;
            let loaded: LoadedModule = LoadedModule::new(&module.sha256, &module.wasm, deadline, &mut |message| reporter.report(&module.name, &module.sha256, message));
            modules.loaded.insert(module.name.clone(), loaded);
        }
        let wanted: HashMap<&str, &str> = refs.iter().map(|module| (module.name.as_str(), module.sha256.as_str())).collect();
        modules.loaded.retain(|name, _| wanted.contains_key(name.as_str()));
        modules.available = modules.loaded.iter().filter(|(name, loaded)| wanted.get(name.as_str()) == Some(&loaded.sha256.as_str())).map(|(name, _)| name.clone()).collect();
    }

    /// `callModule(name, input, minVersion)`: the module's output, or `undefined` when it is not
    /// loaded, is too old, has no instance, is given no string, or fails (and is rebuilt).
    fn call_module(&self) -> CallModule {
        let modules: Rc<RefCell<Modules>> = self.modules.clone();
        let reporter: Rc<Reporter> = self.reporter.clone();
        Rc::new(move |name: Option<&str>, shown: &str, input: Option<String>, min_version: Option<f64>| -> Option<String> {
            let mut modules = modules.borrow_mut();
            let deadline: Deadline = modules.deadline;
            let Some(name) = name.filter(|name| modules.available.contains(*name)) else {
                reporter.report(shown, "", "not loaded");
                return None;
            };
            let entry: &mut LoadedModule = modules.loaded.get_mut(name)?;
            let input: String = input.filter(|_| entry.is_instantiated())?;
            if let Some(min_version) = min_version {
                if f64::from(entry.version) < min_version {
                    reporter.report(name, &entry.sha256, &format!("version {} < {}", entry.version, prosopo_logger::number_to_js_string(min_version)));
                    return None;
                }
            }
            let sha256: String = entry.sha256.clone();
            entry.evaluate(&input, deadline, &mut |message| reporter.report(name, &sha256, message)).ok().flatten()
        })
    }

    fn run(&mut self, run: &Run, deadline: Deadline) -> Result<RunOutcome, RunError> {
        let clears: u64 = self.shared.clears.load(Ordering::SeqCst);
        if clears != self.clears_seen {
            self.clears_seen = clears;
            self.machines.clear();
            self.wasm_machines.clear();
        }
        self.use_modules(&run.modules, deadline);
        let outcome: Result<RunOutcome, RunError> = match &run.code {
            MachineCode::Js(source) => self.run_js(source, run, deadline),
            MachineCode::Wasm(machine) => self.run_wasm(machine, run, deadline),
        };
        if outcome.is_err() && self.js.as_ref().is_some_and(JsRuntime::out_of_memory) {
            self.restart();
            return Err(RunError::Failed("Worker terminated due to reaching memory limit: JS heap out of memory".to_string()));
        }
        outcome
    }

    /// `load`, `find` and the call, loading each source once per worker.
    fn run_js(&mut self, source: &str, run: &Run, deadline: Deadline) -> Result<RunOutcome, RunError> {
        let key: String = hex::encode(Sha256::digest(source.as_bytes()));
        let machine: Rc<LoadedMachine> = match self.machines.get(&key) {
            Some(machine) => machine.clone(),
            None => {
                let call_module: CallModule = self.call_module();
                let machine: Rc<LoadedMachine> = Rc::new(self.js()?.load(source, call_module, run.load_timeout_ms, deadline)?);
                self.machines.insert(key, machine.clone());
                machine
            }
        };
        let started: Instant = Instant::now();
        let js: &JsRuntime = self.js()?;
        let Some(found) = js.find(&machine, &run.export_names, deadline)? else {
            return Ok(RunOutcome::NotFound);
        };
        let result: Cloned = js.call(&machine, &found, &run.input_json, deadline)?;
        Ok(RunOutcome::Found { name: found.name().to_string(), result, run_ms: started.elapsed().as_secs_f64() * 1000.0 })
    }

    /// `runWasm`, compiling the machine once per worker.
    fn run_wasm(&mut self, machine: &WasmMachineRef, run: &Run, deadline: Deadline) -> Result<RunOutcome, RunError> {
        let compiled: Arc<CompiledMachine> = self.wasm_machines.entry(machine.sha256.clone()).or_insert_with(|| Arc::new(wasm::compile_machine(&machine.bytes))).clone();
        let started: Instant = Instant::now();
        match wasm::run_machine(&compiled, &run.export_names, &run.input_json, deadline)? {
            None => Ok(RunOutcome::NotFound),
            Some((name, result)) => Ok(RunOutcome::Found { name, result, run_ms: started.elapsed().as_secs_f64() * 1000.0 }),
        }
    }
}
