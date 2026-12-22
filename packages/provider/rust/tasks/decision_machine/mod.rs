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
//! their own compiled machines, as the TS's two `worker_threads` do.
//!
//! A job's time limit covers queueing and running. A job still running at its limit is stopped
//! (wasmtime's epoch deadline) and its worker starts again empty, as the TS terminates and
//! replaces the worker.

pub mod output;
pub mod wasm;

use output::Cloned;
use std::collections::{HashMap, VecDeque};
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::{Arc, Condvar, Mutex, OnceLock};
use std::time::{Duration, Instant};
use wasm::{CompiledMachine, WasmMachineRef};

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

/// A loaded `wasm` machine.
#[derive(Clone, Debug)]
pub enum MachineCode {
    Wasm(WasmMachineRef),
}

/// `DecisionMachineRun`.
pub struct Run {
    pub code: MachineCode,
    pub export_names: Vec<String>,
    /// The input as `JSON.stringify` writes it.
    pub input_json: String,
    pub timeout: Duration,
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

/// One worker's state: what `WORKER_SOURCE` keeps between messages.
struct Worker {
    wasm_machines: HashMap<String, Arc<CompiledMachine>>,
    clears_seen: u64,
    shared: Arc<Shared>,
}

impl Worker {
    fn new(shared: Arc<Shared>) -> Worker {
        Worker { wasm_machines: HashMap::new(), clears_seen: shared.clears.load(Ordering::SeqCst), shared }
    }

    /// The worker terminated and replaced: everything it held is gone.
    fn restart(&mut self) {
        *self = Worker::new(self.shared.clone());
    }

    fn run(&mut self, run: &Run, deadline: Deadline) -> Result<RunOutcome, RunError> {
        let clears: u64 = self.shared.clears.load(Ordering::SeqCst);
        if clears != self.clears_seen {
            self.clears_seen = clears;
            self.wasm_machines.clear();
        }
        match &run.code {
            MachineCode::Wasm(machine) => self.run_wasm(machine, run, deadline),
        }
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
