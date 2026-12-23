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

//! Decision machines run through the Rust runner as generate-decision-machines.ts ran them
//! through decisionMachineRunner.ts: the same outputs, fallbacks and log lines.
//!
//! The test machines are WebAssembly text in `equivalence/decision-machine-wasm/`, compiled here
//! into `decision-machine-wasm-modules.json`, which the generator reads.

use base64::Engine as _;
use serde_json::{Map, Value};
use sha2::Digest;
use std::path::{Path, PathBuf};

fn equivalence_dir() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("rust/equivalence")
}

/// Every `.wat` file in `dir` compiled, keyed by its file stem.
fn compiled(dir: &str) -> Map<String, Value> {
    let dir: PathBuf = equivalence_dir().join(dir);
    let mut names: Vec<PathBuf> = std::fs::read_dir(&dir).expect("lists the test machines").flatten().map(|entry| entry.path()).filter(|path| path.extension().is_some_and(|ext| ext == "wat")).collect();
    names.sort();
    names
        .into_iter()
        .map(|path| {
            let stem: String = path.file_stem().expect("a stem").to_string_lossy().into_owned();
            let bytes: Vec<u8> = wat::parse_file(&path).unwrap_or_else(|error| panic!("{stem} compiles: {error}"));
            (stem, Value::String(base64::engine::general_purpose::STANDARD.encode(bytes)))
        })
        .collect()
}

/// The test machines (`decision-machine-wasm/`) and the `callModule` modules
/// (`decision-machine-modules/`), as the generators read them.
#[test]
fn test_machine_modules_match_their_sources() {
    for (dir, file) in [("decision-machine-wasm", "decision-machine-wasm-modules.json"), ("decision-machine-modules", "decision-machine-modules.json")] {
        let path: PathBuf = equivalence_dir().join(file);
        let compiled: Value = Value::Object(compiled(dir));
        if std::env::var("PROSOPO_WRITE_DM_WASM").is_ok_and(|value| value == "1") {
            std::fs::write(&path, format!("{}\n", serde_json::to_string_pretty(&compiled).expect("serialises"))).expect("writes the modules");
        }
        let committed: Value = serde_json::from_str(&std::fs::read_to_string(&path).unwrap_or_else(|_| panic!("{file} exists"))).expect("parses");
        assert_eq!(committed, compiled, "a .wat in {dir} changed: rerun with PROSOPO_WRITE_DM_WASM=1, then the generators");
    }
}

use crate::tasks::decision::{counter_specs_json, DecisionMachineRunner, DecisionRequirements, RunnerLimits};
use crate::tasks::decision_machine::wasm::{cap_wasm_memory, load_wasm_machine, wasm_machine_problem};
use bson::{doc, Document};
use prosopo_database::operation::{Executor, Operation, Reply, ReplyFuture};
use prosopo_database::provider::ProviderDatabase;
use prosopo_database::source::SystemSource;
use prosopo_logger::{get_logger, ConsoleMethod, LogLevel, LogRuntime, Logger, Sink};
use prosopo_types::decision_machine::DecisionMachineKind;
use std::sync::{Arc, Mutex};
use std::time::Duration;

const CAP_PAGES: u32 = 1024;

fn vectors() -> Value {
    serde_json::from_str(&std::fs::read_to_string(equivalence_dir().join("decision-machine-vectors.json")).expect("decision-machine-vectors.json exists")).expect("parses")
}

fn modules() -> Map<String, Value> {
    serde_json::from_str(&std::fs::read_to_string(equivalence_dir().join("decision-machine-wasm-modules.json")).expect("modules exist")).expect("parses")
}

/// The decision machine and module collections, holding a case's artifacts (the documents
/// with a scope) and modules; a failing database refuses every query.
pub(crate) struct StoredArtifacts {
    pub(crate) stored: Vec<Document>,
    pub(crate) down: bool,
}

impl Executor for StoredArtifacts {
    fn run(&self, operation: Operation) -> ReplyFuture<'_> {
        if self.down {
            return Box::pin(async { Err(prosopo_database::mongo::MongoError::Unavailable("connection refused".into())) });
        }
        let found: Vec<Document> = match operation {
            Operation::Find { collection, .. } if collection == "decisionmachinemodules" => self.stored.iter().filter(|document| !document.contains_key("scope")).cloned().collect(),
            Operation::Find { filter, .. } => self
                .stored
                .iter()
                .filter(|artifact| {
                    artifact.contains_key("scope")
                        && artifact.get_str("scope").ok() == filter.get_str("scope").ok()
                        && artifact.get_str("kind").ok() == filter.get_str("kind").ok()
                        && artifact.get_str("dappAccount").ok() == filter.get_str("dappAccount").ok()
                })
                .take(1)
                .cloned()
                .collect(),
            _ => Vec::new(),
        };
        Box::pin(async move { Ok(Reply::Documents(found)) })
    }
}

pub(crate) fn artifact_document(spec: &Value, runtime: &str, source: &str) -> Document {
    let now: bson::DateTime = bson::DateTime::from_millis(0);
    let mut artifact: Document = doc! {
        "scope": spec["scope"].as_str().expect("a scope"),
        "kind": spec["kind"].as_str().expect("a kind"),
        "runtime": runtime,
        "source": source,
        "createdAt": now,
        "updatedAt": now,
    };
    if let Some(dapp) = spec.get("dappAccount").and_then(Value::as_str) {
        artifact.insert("dappAccount", dapp);
    }
    if let Some(captcha_type) = spec.get("captchaType").and_then(Value::as_str) {
        artifact.insert("captchaType", captcha_type);
    }
    artifact
}

#[derive(Default)]
pub(crate) struct Lines(Mutex<Vec<String>>);

impl Sink for Lines {
    fn write(&self, _method: ConsoleMethod, line: &str) {
        self.0.lock().expect("unpoisoned").push(line.to_string());
    }
}

impl Lines {
    /// Every line as the JSON record it is.
    pub(crate) fn records(&self) -> Vec<Value> {
        self.0.lock().expect("unpoisoned").iter().map(|line| serde_json::from_str(line).expect("a JSON log line")).collect()
    }

    /// Each line's level and message, as the TS's recording logger keeps them.
    pub(crate) fn logged(&self) -> Value {
        Value::Array(
            self.0
                .lock()
                .expect("unpoisoned")
                .iter()
                .map(|line| {
                    let record: Value = serde_json::from_str(line).expect("a JSON log line");
                    serde_json::json!({ "level": record["level"], "msg": record.get("msg").cloned().unwrap_or(Value::String(String::new())) })
                })
                .collect(),
        )
    }
}

pub(crate) fn recording_logger() -> (Logger, Arc<Lines>) {
    let lines: Arc<Lines> = Arc::new(Lines::default());
    let logger: Logger = Logger::with_runtime("equivalence", LogRuntime { sink: lines.clone(), ..LogRuntime::default() });
    logger.set_log_level(LogLevel::Trace);
    (logger, lines)
}

/// A time limit for runs that are meant to finish.
const UNREACHED_EXEC_TIMEOUT_MS: u64 = 60_000;

pub(crate) fn runner(stored: Vec<Document>, down: bool, exec_timeout_ms: u64) -> DecisionMachineRunner {
    limited_runner(stored, down, exec_timeout_ms, 1000)
}

fn limited_runner(stored: Vec<Document>, down: bool, exec_timeout_ms: u64, load_timeout_ms: u64) -> DecisionMachineRunner {
    let db: ProviderDatabase = ProviderDatabase::new(Arc::new(StoredArtifacts { stored, down }), Arc::new(SystemSource), get_logger(LogLevel::Error, "equivalence"));
    DecisionMachineRunner::new(
        Arc::new(db),
        None,
        RunnerLimits { exec_timeout: Duration::from_millis(exec_timeout_ms), load_timeout_ms, cache_ttl: Duration::from_secs(300), wasm_max_pages: CAP_PAGES },
    )
}

fn js_runner(stored: Vec<Document>, exec_timeout_ms: u64, load_timeout_ms: u64) -> DecisionMachineRunner {
    limited_runner(stored, false, exec_timeout_ms, load_timeout_ms)
}

fn requirements_json(requirements: &DecisionRequirements) -> Value {
    serde_json::json!({ "counters": counter_specs_json(&requirements.counters), "accountSighting": requirements.account_sighting })
}

/// One runner method on one input, as `JSON.parse(JSON.stringify(result))` writes its answer.
pub(crate) async fn run_method(runner: &DecisionMachineRunner, method: &str, input: &Value, logger: &Logger) -> Value {
    match method {
        "decide" => runner.decide(input.as_object().cloned().unwrap_or_default(), logger).await.to_json(),
        "getDecisionRequirements" => requirements_json(&runner.decision_requirements(input, logger).await),
        "route" => runner.route(input, logger).await.map_or(Value::Null, |output| output.to_json()),
        "getRequiredCounters" => counter_specs_json(&runner.required_counters(input, logger).await),
        other => panic!("unknown method {other}"),
    }
}

#[tokio::test(flavor = "multi_thread")]
async fn wasm_machines_run_as_the_ts_runner_runs_them() {
    let vectors: Value = vectors();
    let modules: Map<String, Value> = modules();
    let exec_timeout_ms: u64 = vectors["execTimeoutMs"].as_u64().expect("a timeout");
    let cases: &Vec<Value> = vectors["cases"].as_array().expect("cases");
    assert!(cases.len() > 90);
    for case in cases {
        let name: &str = case["name"].as_str().expect("a name");
        let stored: Vec<Document> = case["artifacts"]
            .as_array()
            .expect("artifacts")
            .iter()
            .map(|spec| artifact_document(spec, "wasm", modules[spec["machine"].as_str().expect("a machine")].as_str().expect("base64")))
            .collect();
        // Only the spinning machine is meant to hit the time limit, and it spins whatever the
        // limit; every other machine gets a limit no loaded machine reaches, so a slow run is
        // not mistaken for one that never returns.
        let spins: bool = case["artifacts"].as_array().expect("artifacts").iter().any(|spec| spec["machine"] == "spin");
        let timeout_ms: u64 = if spins { exec_timeout_ms } else { UNREACHED_EXEC_TIMEOUT_MS };
        let runner: DecisionMachineRunner = runner(stored, case["lookupFails"].as_bool().expect("a flag"), timeout_ms);
        let (logger, lines) = recording_logger();
        let output: Value = run_method(&runner, case["method"].as_str().expect("a method"), &case["input"], &logger).await;
        assert!(case["outputs"].as_array().expect("outputs").contains(&output), "{name}: {output}\nexpected one of {}", case["outputs"]);
        assert!(case["logs"].as_array().expect("logs").contains(&lines.logged()), "{name}: logged {}\nexpected one of {}", lines.logged(), case["logs"]);
    }
}

#[test]
fn wasm_machine_problems_are_the_ts_ones() {
    let vectors: Value = vectors();
    let modules: Map<String, Value> = modules();
    for case in vectors["problems"].as_array().expect("problems") {
        let machine: &str = case["machine"].as_str().expect("a machine");
        let bytes: Vec<u8> = crate::api::signals::node_base64_decode(modules[machine].as_str().expect("base64"));
        let kind: Option<DecisionMachineKind> = case["kind"].as_str().map(|kind| kind.parse().expect("a kind"));
        let problem: Option<String> = wasm_machine_problem(&bytes, kind, CAP_PAGES);
        match case["problem"].as_str() {
            Some(expected) if expected.starts_with("WebAssembly.Module()") => assert!(problem.is_some(), "{machine} {kind:?}: V8 refused to compile it, wasmtime compiled it"),
            expected => assert_eq!(problem.as_deref(), expected, "{machine} {kind:?}"),
        }
    }
    for case in vectors["loads"].as_array().expect("loads") {
        let machine: &str = case["machine"].as_str().expect("a machine");
        let loaded = load_wasm_machine(modules[machine].as_str().expect("base64"), CAP_PAGES);
        match (case.get("sha256").and_then(Value::as_str), loaded) {
            (Some(sha256), Ok(loaded)) => assert_eq!(loaded.sha256, sha256, "{machine}: the capped module differs"),
            (None, Err(error)) => assert_eq!(Some(error.as_str()), case["error"].as_str(), "{machine}"),
            (expected, got) => panic!("{machine}: expected {expected:?}, got {got:?}"),
        }
    }
    for case in vectors["caps"].as_array().expect("caps") {
        let name: &str = case["name"].as_str().expect("a name");
        let bytes: Vec<u8> = hex::decode(case["hex"].as_str().expect("hex")).expect("hex");
        match cap_wasm_memory(&bytes, CAP_PAGES) {
            Ok(capped) => assert_eq!(Some(hex::encode(capped).as_str()), case["capped"].as_str(), "{name}"),
            Err(error) => assert_eq!(Some(error.as_str()), case["error"].as_str(), "{name}"),
        }
    }
}

fn js_vectors() -> Value {
    serde_json::from_str(&std::fs::read_to_string(equivalence_dir().join("decision-machine-js-vectors.json")).expect("decision-machine-js-vectors.json exists")).expect("parses")
}

/// The modules collection: each `callModule` module, as `getAllDecisionMachineModules` reads it.
fn module_documents(modules: &Map<String, Value>) -> Vec<Document> {
    modules
        .iter()
        .map(|(name, wasm)| {
            let bytes: Vec<u8> = crate::api::signals::node_base64_decode(wasm.as_str().expect("base64"));
            doc! {
                "name": name,
                "version": "equivalence",
                "sha256": hex::encode(sha2::Sha256::digest(&bytes)),
                "wasm": bson::Binary { subtype: bson::spec::BinarySubtype::Generic, bytes },
                "createdAt": bson::DateTime::from_millis(0),
                "updatedAt": bson::DateTime::from_millis(0),
            }
        })
        .collect()
}

/// What QuickJS gives where the TS's `node:vm` sandbox is not a boundary: a machine reaching the
/// host realm's `Function` through `this` or `callModule` gets V8's `process`; here there is no
/// host realm with a `process` to reach.
const SANDBOX_ESCAPES: &[(&str, &str)] = &[("escape decide", r#"{"decision":"deny","reason":"threw,threw"}"#)];

#[tokio::test(flavor = "multi_thread")]
async fn javascript_machines_run_as_the_ts_runner_runs_them() {
    let vectors: Value = js_vectors();
    let modules: Map<String, Value> = serde_json::from_str(&std::fs::read_to_string(equivalence_dir().join("decision-machine-modules.json")).expect("modules exist")).expect("parses");
    let exec_timeout_ms: u64 = vectors["execTimeoutMs"].as_u64().expect("a timeout");
    let load_timeout_ms: u64 = vectors["loadTimeoutMs"].as_u64().expect("a timeout");
    let cases: &Vec<Value> = vectors["cases"].as_array().expect("cases");
    assert!(cases.len() > 100);
    let mut failures: Vec<String> = Vec::new();
    for case in cases {
        let name: &str = case["name"].as_str().expect("a name");
        let method: &str = case["method"].as_str().expect("a method");
        let kind: &str = if matches!(method, "decide" | "getDecisionRequirements") { "decision" } else { "routing" };
        let mut stored: Vec<Document> = vec![artifact_document(&serde_json::json!({ "scope": "global", "kind": kind }), "node", case["source"].as_str().expect("a source"))];
        if !case["modules"].as_array().expect("modules").is_empty() {
            stored.extend(module_documents(&modules));
        }
        let runner: DecisionMachineRunner = js_runner(stored, exec_timeout_ms, load_timeout_ms);
        let (logger, lines) = recording_logger();
        let output: Value = run_method(&runner, method, &case["input"], &logger).await;
        let expected: Vec<Value> = match SANDBOX_ESCAPES.iter().find(|(escape, _)| *escape == name) {
            Some((_, rust)) => vec![serde_json::from_str(rust).expect("parses")],
            None => case["outputs"].as_array().expect("outputs").clone(),
        };
        if !expected.contains(&output) {
            failures.push(format!("{name}: {output}\n    expected one of {}", Value::Array(expected)));
        }
        if !case["logs"].as_array().expect("logs").contains(&lines.logged()) {
            failures.push(format!("{name}: logged {}\n    expected one of {}", lines.logged(), case["logs"]));
        }
    }
    assert!(failures.is_empty(), "{} differ:\n{}", failures.len(), failures.join("\n"));
}

const PRIVATE_FIXTURES: &str = "fixtures/decision-machines";

/// One routing rule samples `Math.random`, so a case the TS answered only one way in its six
/// runs may be answered the other way here; it agrees when one of this many runs gives one of
/// the TS's answers.
const RANDOM_RETRIES: usize = 20;

/// The production machines, built from captcha-private by build-private-decision-machines.ts
/// into a gitignored fixture directory, on the inputs captcha-private's own tests give them.
/// Without the fixtures (a checkout with no access to captcha-private) there is nothing to run.
#[tokio::test(flavor = "multi_thread")]
async fn production_machines_run_as_the_ts_runner_runs_them() {
    let dir: PathBuf = Path::new(env!("CARGO_MANIFEST_DIR")).join(PRIVATE_FIXTURES);
    let Ok(text) = std::fs::read_to_string(dir.join("vectors.json")) else {
        assert!(std::env::var("PROSOPO_REQUIRE_PRIVATE_MACHINES").is_err(), "{} has no vectors.json", dir.display());
        eprintln!("skipped: no {}; see build-private-decision-machines.ts", dir.join("vectors.json").display());
        return;
    };
    let vectors: Value = serde_json::from_str(&text).expect("vectors.json parses");
    let mut modules: Map<String, Value> = Map::new();
    if let Ok(entries) = std::fs::read_dir(dir.join("modules")) {
        for entry in entries.flatten() {
            let path: PathBuf = entry.path();
            if path.extension().is_some_and(|ext| ext == "wasm") {
                let stem: String = path.file_stem().expect("a stem").to_string_lossy().into_owned();
                modules.insert(stem, Value::String(base64::engine::general_purpose::STANDARD.encode(std::fs::read(&path).expect("reads"))));
            }
        }
    }
    let mut sources: std::collections::HashMap<String, String> = std::collections::HashMap::new();
    let mut failures: Vec<String> = Vec::new();
    let mut compared: usize = 0;
    for case in vectors["cases"].as_array().expect("cases") {
        let machine: &str = case["machine"].as_str().expect("a machine");
        let source: &String = sources.entry(machine.to_string()).or_insert_with(|| std::fs::read_to_string(dir.join("machines").join(format!("{machine}.cjs"))).expect("the machine is built"));
        let mut stored: Vec<Document> = vec![artifact_document(&serde_json::json!({ "scope": "global", "kind": case["kind"] }), "node", source)];
        if case["withModules"].as_bool().expect("a flag") {
            stored.extend(module_documents(&modules));
        }
        let runner: DecisionMachineRunner = js_runner(stored, 2000, 1000);
        compared += 1;
        let mut last: (Value, Value) = (Value::Null, Value::Null);
        let mut agreed: bool = false;
        for _ in 0..RANDOM_RETRIES {
            let (logger, lines) = recording_logger();
            let output: Value = run_method(&runner, case["method"].as_str().expect("a method"), &case["input"], &logger).await;
            agreed = case["outputs"].as_array().expect("outputs").contains(&output) && case["logs"].as_array().expect("logs").contains(&lines.logged());
            last = (output, lines.logged());
            if agreed {
                break;
            }
        }
        if !agreed {
            failures.push(format!("{machine} {}: {} logged {}", case["method"], last.0, last.1));
        }
    }
    assert!(compared > 1000, "only {compared} cases");
    assert!(failures.is_empty(), "{} of {compared} differ:\n{}", failures.len(), failures.iter().take(10).cloned().collect::<Vec<String>>().join("\n"));
}
