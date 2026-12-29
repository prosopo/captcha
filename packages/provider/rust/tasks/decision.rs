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

//! decisionMachineRunner.ts and routingMachine.ts's `applyRouter`: which machine applies (the
//! site's, else the global one, per kind and captcha type), running its exports in the pool, and
//! the runner's fallbacks: a decision allows, a router keeps the baseline, requirements are none.
//!
//! The artifacts are cached for the process, as the TS caches them per database, for
//! `DECISION_MACHINE_ARTIFACT_CACHE_TTL_MS` (default 5 minutes); an admin change to the machines
//! flushes the cache.
//!
//! Both runtimes run here: `node` machines on QuickJS, `wasm` machines on wasmtime (see
//! `decision_machine`). The `callModule` modules are read once per cache period, as the TS reads
//! them, and a failed read gives none.

use crate::api::metrics::{ProviderMetrics, SyncSpan};
use crate::tasks::decision_machine::output::{counter_spec_json, parse_boolean, parse_counter_specs, Cloned, DecisionOutput, RoutingOutput};
use crate::tasks::decision_machine::wasm::{load_wasm_machine, memory_limit_pages, WasmMachineRef};
use crate::tasks::decision_machine::{parse_integer, DecisionMachinePool, MachineCode, ModuleRef, Run, RunOutcome};
use crate::tasks::dns_sidecar_health::is_dns_sidecar_healthy;
use crate::tasks::usage_counters::{CounterIncrement, UsageCounters};
use prosopo_database::clients::{DecisionMachineArtifact, DecisionMachineModule};
use prosopo_database::provider::ProviderDatabase;
use prosopo_logger::{LogRecord, Logger};
use prosopo_types::captcha_type::CaptchaType;
use prosopo_types::decision_machine::{CounterDimension, CounterSpec, DecisionMachineKind, DecisionMachineRuntime, DecisionMachineScope};
use serde_json::{json, Map, Value};
use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::time::{Duration, Instant};

/// `SUPPORTED_DECISION_MACHINE_RUNTIMES`: what this provider reports in its public details.
pub const SUPPORTED_DECISION_MACHINE_RUNTIMES: &[DecisionMachineRuntime] = &[DecisionMachineRuntime::Node, DecisionMachineRuntime::Wasm];

/// Bumped by [`invalidate_all_decision_machine_artifact_caches`]; a cache filled under an
/// older generation is dropped.
static ARTIFACT_CACHE_GENERATION: AtomicU64 = AtomicU64::new(0);

/// `invalidateAllDecisionMachineArtifactCaches`.
pub fn invalidate_all_decision_machine_artifact_caches() {
    ARTIFACT_CACHE_GENERATION.fetch_add(1, Ordering::SeqCst);
}

/// `invalidateDecisionMachineScriptCache`.
pub fn invalidate_decision_machine_script_cache() {
    DecisionMachinePool::global().clear();
}

/// The runner's limits, read from the environment as the TS reads them at load.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct RunnerLimits {
    /// `DECISION_MACHINE_EXEC_TIMEOUT_MS`, default 2000.
    pub exec_timeout: Duration,
    /// `DECISION_MACHINE_LOAD_TIMEOUT_MS`, default 1000: how long a `node` machine's script may
    /// take to run when it is loaded.
    pub load_timeout_ms: u64,
    /// `DECISION_MACHINE_ARTIFACT_CACHE_TTL_MS`, default 5 minutes.
    pub cache_ttl: Duration,
    /// `DECISION_MACHINE_WASM_MEMORY_MB` in pages, default 64 MB.
    pub wasm_max_pages: u32,
}

impl RunnerLimits {
    pub fn from_env(env: &dyn Fn(&str) -> Option<String>) -> RunnerLimits {
        let millis = |name: &str, default: f64| Duration::from_millis(env(name).and_then(|value| parse_integer(&value, 1.0)).unwrap_or(default) as u64);
        RunnerLimits {
            exec_timeout: millis("DECISION_MACHINE_EXEC_TIMEOUT_MS", 2000.0),
            load_timeout_ms: millis("DECISION_MACHINE_LOAD_TIMEOUT_MS", 1000.0).as_millis() as u64,
            cache_ttl: millis("DECISION_MACHINE_ARTIFACT_CACHE_TTL_MS", 300_000.0),
            wasm_max_pages: memory_limit_pages(env("DECISION_MACHINE_WASM_MEMORY_MB").as_deref()),
        }
    }
}

/// An artifact as cached, with its `wasm` module decoded once.
struct Selected {
    artifact: DecisionMachineArtifact,
    source: Arc<str>,
    wasm: OnceLock<Result<WasmMachineRef, String>>,
}

struct CachedArtifact {
    artifact: Option<Arc<Selected>>,
    cached_at: Instant,
}

#[derive(Default)]
struct ArtifactCache {
    generation: u64,
    entries: HashMap<String, CachedArtifact>,
}

/// `DecisionMachineRequirements`.
#[derive(Debug, Clone, PartialEq, Default)]
pub struct DecisionRequirements {
    pub counters: Vec<CounterSpec>,
    pub account_sighting: bool,
}

/// The modules read for one cache period.
struct CachedModules {
    generation: u64,
    read_at: Instant,
    modules: Arc<Vec<ModuleRef>>,
}

/// `DecisionMachineRunner`.
pub struct DecisionMachineRunner {
    db: Arc<ProviderDatabase>,
    metrics: Option<Arc<ProviderMetrics>>,
    limits: RunnerLimits,
    cache: Mutex<ArtifactCache>,
    modules: tokio::sync::Mutex<Option<CachedModules>>,
    generation: &'static AtomicU64,
}

impl DecisionMachineRunner {
    pub fn new(db: Arc<ProviderDatabase>, metrics: Option<Arc<ProviderMetrics>>, limits: RunnerLimits) -> DecisionMachineRunner {
        DecisionMachineRunner { db, metrics, limits, cache: Mutex::new(ArtifactCache::default()), modules: tokio::sync::Mutex::new(None), generation: &ARTIFACT_CACHE_GENERATION }
    }

    /// `invalidateArtifactCache`.
    pub fn invalidate_artifact_cache(&self) {
        self.cache.lock().unwrap_or_else(std::sync::PoisonError::into_inner).entries.clear();
    }

    fn cache_key(scope: DecisionMachineScope, kind: DecisionMachineKind, dapp: Option<&str>) -> String {
        format!("{}:{}:{}", scope.as_str(), kind.as_str(), dapp.unwrap_or_default())
    }

    /// `getCachedArtifact`: `None` on a miss or an expired entry, `Some(None)` for a cached
    /// absence.
    fn cached(&self, key: &str) -> Option<Option<Arc<Selected>>> {
        let mut cache = self.cache.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
        let generation: u64 = self.generation.load(Ordering::SeqCst);
        if cache.generation != generation {
            *cache = ArtifactCache { generation, entries: HashMap::new() };
        }
        let entry: &CachedArtifact = cache.entries.get(key)?;
        if entry.cached_at.elapsed() > self.limits.cache_ttl {
            cache.entries.remove(key);
            return None;
        }
        Some(entry.artifact.clone())
    }

    fn store(&self, key: String, artifact: Option<Arc<Selected>>) {
        let mut cache = self.cache.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
        let generation: u64 = self.generation.load(Ordering::SeqCst);
        if cache.generation != generation {
            *cache = ArtifactCache { generation, entries: HashMap::new() };
        }
        cache.entries.insert(key, CachedArtifact { artifact, cached_at: Instant::now() });
    }

    async fn fetch(&self, scope: DecisionMachineScope, dapp: Option<&str>, kind: DecisionMachineKind) -> Result<Option<Arc<Selected>>, String> {
        let key: String = Self::cache_key(scope, kind, dapp);
        if let Some(cached) = self.cached(&key) {
            return Ok(cached);
        }
        let artifact: Option<Arc<Selected>> = self
            .db
            .get_decision_machine_artifact(scope, dapp, Some(kind))
            .await
            .map_err(|error| crate::legacy_bridge::message(&error))?
            .map(|artifact| Arc::new(Selected { source: Arc::from(artifact.source.as_str()), artifact, wasm: OnceLock::new() }));
        self.store(key, artifact.clone());
        Ok(artifact)
    }

    /// `selectArtifact`: the site's machine, else the global one, each only if it covers the
    /// captcha type. A machine limited to a type never covers a lookup for no type.
    async fn select(&self, dapp: &str, kind: DecisionMachineKind, captcha_type: Option<CaptchaType>) -> Result<Option<Arc<Selected>>, String> {
        let (site, global) = futures_util::join!(self.fetch(DecisionMachineScope::Dapp, Some(dapp), kind), self.fetch(DecisionMachineScope::Global, None, kind));
        let covers = |selected: &Arc<Selected>| selected.artifact.captcha_type.is_none() || selected.artifact.captcha_type == captcha_type;
        let (site, global) = (site?, global?);
        Ok(site.filter(covers).or(global.filter(covers)))
    }

    /// `loadModules`: every stored module, read once per cache period and after an admin
    /// change. A failed read gives none: a machine must never fail because a module is missing.
    async fn load_modules(&self) -> Arc<Vec<ModuleRef>> {
        let mut cached = self.modules.lock().await;
        let generation: u64 = self.generation.load(Ordering::SeqCst);
        if let Some(fresh) = cached.as_ref().filter(|cached| cached.generation == generation && cached.read_at.elapsed() <= self.limits.cache_ttl) {
            return fresh.modules.clone();
        }
        let modules: Vec<ModuleRef> = match self.db.get_all_decision_machine_modules().await {
            Ok(stored) => stored.into_iter().map(|DecisionMachineModule { name, sha256, wasm, .. }| ModuleRef { name, sha256, wasm: Arc::new(wasm) }).collect(),
            Err(error) => {
                modules_logger().warn(|| LogRecord::msg("Decision machine modules could not be read").with_err(crate::legacy_bridge::message(&error)));
                Vec::new()
            }
        };
        let modules: Arc<Vec<ModuleRef>> = Arc::new(modules);
        *cached = Some(CachedModules { generation, read_at: Instant::now(), modules: modules.clone() });
        modules
    }

    /// `runArtifactExport`: the first export of `names` the machine has, run on `input` and
    /// checked by `parse`. `Ok(None)` when it has none and the export is optional.
    async fn run_export<T>(&self, selected: &Selected, names: &[&str], input: &Value, optional: bool, parse: impl Fn(&Cloned) -> Result<T, ()>) -> Result<Option<T>, String> {
        let code: MachineCode = match selected.artifact.runtime {
            DecisionMachineRuntime::Wasm => {
                let machine = selected.wasm.get_or_init(|| load_wasm_machine(&selected.artifact.source, self.limits.wasm_max_pages));
                MachineCode::Wasm(machine.clone()?)
            }
            DecisionMachineRuntime::Node => MachineCode::Js(selected.source.clone()),
        };
        #[cfg(test)]
        tests::record_run(input, matches!(code, MachineCode::Wasm(_)));
        let run: Run = Run {
            code,
            export_names: names.iter().map(|name| name.to_string()).collect(),
            input_json: prosopo_logger::json_stringify(input, 0),
            timeout: self.limits.exec_timeout,
            load_timeout_ms: self.limits.load_timeout_ms,
            modules: self.load_modules().await,
        };
        let outcome: RunOutcome = DecisionMachinePool::global().run(run).await.map_err(|error| error.message())?;
        let RunOutcome::Found { name, result, run_ms } = outcome else {
            if optional {
                return Ok(None);
            }
            return Err(format!("Decision machine must export one of: {}", names.join(", ")));
        };
        if let Some(metrics) = &self.metrics {
            metrics.record_sync_span(SyncSpan::DecisionMachineDecide, run_ms / 1000.0);
        }
        parse(&result).map(Some).map_err(|()| format!("Decision machine '{name}' output failed validation"))
    }

    /// `decide` for the verify phase: allowed when no machine applies, or the one that does
    /// fails, times out or answers out of shape.
    pub async fn decide(&self, mut input: Map<String, Value>, logger: &Logger) -> DecisionOutput {
        let dapp: String = input.get("dappAccount").and_then(Value::as_str).unwrap_or_default().to_string();
        let captcha_type: Option<CaptchaType> = input.get("captchaType").and_then(Value::as_str).and_then(|text| text.parse().ok());
        let outcome: Result<Option<DecisionOutput>, String> = async {
            let Some(selected) = self.select(&dapp, DecisionMachineKind::Decision, captcha_type).await? else {
                return Ok(None);
            };
            if input.get("phase").is_none_or(Value::is_null) {
                input.insert("phase".to_string(), json!("verify"));
            }
            if input.get("dnsSidecarHealthy").is_none_or(Value::is_null) {
                input.insert("dnsSidecarHealthy".to_string(), json!(is_dns_sidecar_healthy()));
            }
            self.run_export(&selected, &["decide", "default"], &Value::Object(input), false, DecisionOutput::parse).await
        }
        .await;
        match outcome {
            Ok(output) => output.unwrap_or_else(DecisionOutput::allow),
            Err(error) => {
                logger.error(|| LogRecord::msg("Decision machine failed, defaulting to allow").with_err(error).with_data(json!({ "dappAccount": dapp })));
                DecisionOutput::allow()
            }
        }
    }

    /// `getDecisionRequirements`: the counters (`requiredDecideCounters()`) and account sighting
    /// (`requiresAccountSighting()`) the decision machine asks for; none when it has neither.
    pub async fn decision_requirements(&self, input: &Value, logger: &Logger) -> DecisionRequirements {
        let dapp: String = input.get("dappAccount").and_then(Value::as_str).unwrap_or_default().to_string();
        let captcha_type: Option<CaptchaType> = input.get("captchaType").and_then(Value::as_str).and_then(|text| text.parse().ok());
        let outcome: Result<DecisionRequirements, String> = async {
            let Some(selected) = self.select(&dapp, DecisionMachineKind::Decision, captcha_type).await? else {
                return Ok(DecisionRequirements::default());
            };
            let counters: Option<Vec<CounterSpec>> = self.run_export(&selected, &["requiredDecideCounters"], input, true, parse_counter_specs).await?;
            let account_sighting: Option<bool> = self.run_export(&selected, &["requiresAccountSighting"], input, true, parse_boolean).await?;
            Ok(DecisionRequirements { counters: counters.unwrap_or_default(), account_sighting: account_sighting.unwrap_or(false) })
        }
        .await;
        outcome.unwrap_or_else(|error| {
            logger.warn(|| LogRecord::msg("Decision machine requirements failed, proceeding with none").with_err(error).with_data(json!({ "dappAccount": dapp })));
            DecisionRequirements::default()
        })
    }

    /// `route`: the routing machine's choice, or `None` (the caller's baseline) when no machine
    /// applies, it has no `route`, or it fails, times out or answers out of shape.
    pub async fn route(&self, input: &Value, logger: &Logger) -> Option<RoutingOutput> {
        let dapp: String = input.get("dappAccount").and_then(Value::as_str).unwrap_or_default().to_string();
        let outcome: Result<Option<RoutingOutput>, String> = async {
            let Some(selected) = self.select(&dapp, DecisionMachineKind::Routing, None).await? else {
                return Ok(None);
            };
            self.run_export(&selected, &["route"], input, true, RoutingOutput::parse).await
        }
        .await;
        outcome.unwrap_or_else(|error| {
            logger.error(|| LogRecord::msg("Routing machine failed, falling back to baseline").with_err(error).with_data(json!({ "dappAccount": dapp })));
            None
        })
    }

    /// `getRequiredCounters`: the counters the routing machine wants read before `route`.
    pub async fn required_counters(&self, input: &Value, logger: &Logger) -> Vec<CounterSpec> {
        let dapp: String = input.get("dappAccount").and_then(Value::as_str).unwrap_or_default().to_string();
        let outcome: Result<Option<Vec<CounterSpec>>, String> = async {
            let Some(selected) = self.select(&dapp, DecisionMachineKind::Routing, None).await? else {
                return Ok(None);
            };
            self.run_export(&selected, &["requiredCounters"], input, true, parse_counter_specs).await
        }
        .await;
        match outcome {
            Ok(specs) => specs.unwrap_or_default(),
            Err(error) => {
                logger.warn(|| LogRecord::msg("requiredCounters() failed, proceeding with no counters").with_err(error).with_data(json!({ "dappAccount": dapp })));
                Vec::new()
            }
        }
    }

    /// routingMachine.ts's `applyRouter`: the counters the machine declares read, then its
    /// route; the baseline on any failure.
    pub async fn apply_router(&self, counters: Option<&UsageCounters>, baseline: &RoutingBaseline, context: &RoutingContext, phase: &str, logger: &Logger) -> RoutingOutput {
        let mut input: Map<String, Value> = Map::new();
        input.insert("phase".to_string(), json!(phase));
        input.insert("dappAccount".to_string(), json!(context.dapp_account));
        input.insert("userAccount".to_string(), json!(context.user_account));
        if let Some(tier) = &context.tier {
            input.insert("tier".to_string(), json!(tier));
        }
        input.insert("ip".to_string(), json!(context.ip));
        if let Some(country_code) = &context.country_code {
            input.insert("countryCode".to_string(), json!(country_code));
        }
        input.insert("baseline".to_string(), baseline.to_json());
        input.insert("score".to_string(), crate::tasks::decision_machine::output::json_number(context.score));
        input.insert("platform".to_string(), context.platform.clone());
        input.insert("raw".to_string(), Value::Object(context.raw.clone()));
        if let Some(d) = &context.d {
            input.insert("d".to_string(), d.clone());
        }
        if let Some(refresh) = &context.refresh {
            input.insert("refresh".to_string(), refresh.clone());
        }
        input.insert("now".to_string(), json!(self.db.source().now().timestamp_millis()));
        input.insert("random".to_string(), crate::tasks::decision_machine::output::json_number(self.db.source().random()));
        let partial: Value = Value::Object(input.clone());
        let specs: Vec<CounterSpec> = self.required_counters(&partial, logger).await;
        let mut counter_map: Map<String, Value> = Map::new();
        if !specs.is_empty() {
            let Some(counters) = counters else {
                logger.warn(|| {
                    LogRecord::msg("Routing machine requires counters but UsageCounters is unavailable; falling back to baseline")
                        .with_data(json!({ "dappAccount": context.dapp_account }))
                });
                return baseline.output();
            };
            let reads: Vec<CounterIncrement> = specs
                .iter()
                .filter_map(|spec| {
                    let value: Option<&str> = match spec.dimension {
                        CounterDimension::Ip => Some(context.ip.as_str()),
                        CounterDimension::UserAccount => Some(context.user_account.as_str()),
                        CounterDimension::DeviceBucket => context.raw.get("fingerprintSummary").and_then(|summary| summary.get("bucketId")).and_then(Value::as_str),
                        CounterDimension::PeerIp => None,
                    };
                    value.filter(|value| !value.is_empty()).map(|value| CounterIncrement { spec: *spec, value: value.to_string() })
                })
                .collect();
            match counters.batch_get(&context.dapp_account, &reads).await {
                Some(fetched) => counter_map = fetched,
                None => {
                    logger.warn(|| LogRecord::msg("Counter batch fetch failed; falling back to baseline").with_data(json!({ "dappAccount": context.dapp_account })));
                    return baseline.output();
                }
            }
        }
        input.insert("counters".to_string(), Value::Object(counter_map));
        self.route(&Value::Object(input), logger).await.unwrap_or_else(|| baseline.output())
    }
}

fn modules_logger() -> &'static Logger {
    static LOGGER: OnceLock<Logger> = OnceLock::new();
    LOGGER.get_or_init(|| prosopo_logger::get_logger(prosopo_logger::LogLevel::Info, "provider:decision-machine-modules"))
}

/// `RoutingMachineBaseline`.
#[derive(Debug, Clone, PartialEq)]
pub struct RoutingBaseline {
    pub captcha_type: CaptchaType,
    pub solved_images_count: Option<f64>,
    pub pow_difficulty: Option<f64>,
}

impl RoutingBaseline {
    fn to_json(&self) -> Value {
        let mut out: Map<String, Value> = Map::new();
        out.insert("captchaType".to_string(), json!(self.captcha_type.as_str()));
        if let Some(count) = self.solved_images_count {
            out.insert("solvedImagesCount".to_string(), crate::tasks::decision_machine::output::json_number(count));
        }
        if let Some(difficulty) = self.pow_difficulty {
            out.insert("powDifficulty".to_string(), crate::tasks::decision_machine::output::json_number(difficulty));
        }
        Value::Object(out)
    }

    /// The baseline as the router's answer.
    pub fn output(&self) -> RoutingOutput {
        RoutingOutput::baseline(self.captcha_type, self.solved_images_count, self.pow_difficulty)
    }
}

/// `RoutingContext`: what `applyRouter` builds the machine's input from. `platform`, `raw`, `d`
/// and `refresh` are the JSON objects the TS passes, built by the caller key for key.
#[derive(Debug, Clone, Default)]
pub struct RoutingContext {
    pub dapp_account: String,
    pub user_account: String,
    pub tier: Option<String>,
    pub ip: String,
    pub country_code: Option<String>,
    pub score: f64,
    pub platform: Value,
    pub raw: Map<String, Value>,
    pub d: Option<Value>,
    pub refresh: Option<Value>,
}

/// The counters a spec list reads, as a machine sees them: for tests and vectors.
pub fn counter_specs_json(specs: &[CounterSpec]) -> Value {
    Value::Array(specs.iter().map(counter_spec_json).collect())
}

#[cfg(test)]
mod tests {
    use super::*;
    use bson::{doc, Document};
    use prosopo_database::operation::{Executor, Operation, Reply, ReplyFuture};
    use prosopo_database::source::SystemSource;
    use prosopo_logger::{get_logger, LogLevel};
    use std::sync::atomic::AtomicUsize;

    const DENY: &str = r#"module.exports = { decide: () => ({ decision: "deny", reason: "javascript" }), route: () => ({ captchaType: "image" }) };"#;

    /// The decision machine collection, counting its reads.
    #[derive(Default)]
    struct Artifacts {
        stored: Mutex<Vec<Document>>,
        reads: AtomicUsize,
    }

    impl Artifacts {
        fn store(&self, scope: &str, dapp: Option<&str>, kind: &str) {
            let now: bson::DateTime = bson::DateTime::from_millis(1_700_000_000_000);
            let mut artifact: Document = doc! { "scope": scope, "kind": kind, "runtime": "node", "source": DENY, "createdAt": now, "updatedAt": now };
            if let Some(dapp) = dapp {
                artifact.insert("dappAccount", dapp);
            }
            self.stored.lock().expect("unpoisoned").push(artifact);
        }
    }

    impl Executor for Artifacts {
        fn send(&self, operation: Operation) -> ReplyFuture<'_> {
            let found: Vec<Document> = match operation {
                Operation::Find { collection, filter, .. } if collection == "decisionmachines" => {
                    self.reads.fetch_add(1, Ordering::SeqCst);
                    self.stored
                        .lock()
                        .expect("unpoisoned")
                        .iter()
                        .filter(|artifact| {
                            artifact.get_str("scope").ok() == filter.get_str("scope").ok()
                                && artifact.get_str("kind").ok() == filter.get_str("kind").ok()
                                && artifact.get_str("dappAccount").ok() == filter.get_str("dappAccount").ok()
                        })
                        .cloned()
                        .collect()
                }
                _ => Vec::new(),
            };
            Box::pin(async move { Ok(Reply::Documents(found)) })
        }
    }

    /// A runner whose cache only this test flushes.
    fn runner(artifacts: Arc<Artifacts>, cache_ttl: Duration) -> DecisionMachineRunner {
        let db: ProviderDatabase = ProviderDatabase::new(artifacts, Arc::new(SystemSource), get_logger(LogLevel::Error, "test"));
        let mut runner: DecisionMachineRunner =
            DecisionMachineRunner::new(Arc::new(db), None, RunnerLimits { exec_timeout: Duration::from_secs(2), load_timeout_ms: 1000, cache_ttl, wasm_max_pages: 1024 });
        runner.generation = Box::leak(Box::new(AtomicU64::new(0)));
        runner
    }

    fn input(dapp: &str) -> Map<String, Value> {
        let mut input: Map<String, Value> = Map::new();
        input.insert("dappAccount".to_string(), json!(dapp));
        input.insert("captchaType".to_string(), json!("pow"));
        input
    }

    fn logger() -> Logger {
        get_logger(LogLevel::Error, "test")
    }

    fn denied() -> DecisionOutput {
        DecisionOutput { reason: Some("javascript".to_string()), ..DecisionOutput { decision: prosopo_types::decision_machine::DecisionMachineDecision::Deny, ..DecisionOutput::allow() } }
    }

    thread_local! {
        /// The machine runs a test asked to see: each input and whether it was wasm.
        static RUNS: std::cell::RefCell<Option<Vec<(Value, bool)>>> = const { std::cell::RefCell::new(None) };
    }

    /// The TS test's `runDecisionMachine` spy.
    pub(super) fn record_run(input: &Value, wasm: bool) {
        RUNS.with(|runs| {
            if let Some(runs) = runs.borrow_mut().as_mut() {
                runs.push((input.clone(), wasm));
            }
        });
    }

    fn recording_runs() {
        RUNS.with(|runs| *runs.borrow_mut() = Some(Vec::new()));
    }

    fn recorded_runs() -> Vec<(Value, bool)> {
        RUNS.with(|runs| runs.borrow().clone().unwrap_or_default())
    }

    fn readings(input: &Value) -> (Value, Value) {
        (input.get("now").cloned().unwrap_or(Value::Null), input.get("random").cloned().unwrap_or(Value::Null))
    }

    /// routingHostReadings.unit.test.ts: a routing machine that names the readings it was given.
    const READINGS: &str = r#"module.exports.route = (input) => ({ captchaType: "image", reason: `${input.now}:${input.random}` });"#;

    /// The test machine that routes to an image whatever it is given.
    fn wasm_router() -> String {
        let modules: Value = serde_json::from_str(include_str!("../equivalence/decision-machine-wasm-modules.json")).expect("the test machines");
        modules["route-image"].as_str().expect("route-image").to_string()
    }

    struct PinnedSource(i64, Option<f64>);

    impl prosopo_database::source::Source for PinnedSource {
        fn now(&self) -> bson::DateTime {
            bson::DateTime::from_millis(self.0)
        }

        fn random(&self) -> f64 {
            self.1.unwrap_or_else(|| SystemSource.random())
        }

        fn object_id(&self) -> bson::oid::ObjectId {
            SystemSource.object_id()
        }
    }

    fn routing_context() -> RoutingContext {
        RoutingContext {
            dapp_account: "dapp".to_string(),
            user_account: "user".to_string(),
            tier: None,
            ip: "1.2.3.4".to_string(),
            country_code: None,
            score: 0.3,
            platform: json!({ "isApple": false, "isWebView": false, "isMobile": false }),
            raw: json!({ "headers": {}, "userAgent": "Mozilla/5.0" }).as_object().cloned().unwrap_or_default(),
            d: None,
            refresh: None,
        }
    }

    async fn routed_reason(runner: &DecisionMachineRunner) -> String {
        let baseline: RoutingBaseline = RoutingBaseline { captcha_type: CaptchaType::Pow, solved_images_count: None, pow_difficulty: Some(1000.0) };
        runner.apply_router(None, &baseline, &routing_context(), "route", &logger()).await.reason.unwrap_or_default()
    }

    fn store_router(artifacts: &Artifacts, runtime: &str, source: &str) {
        let at: bson::DateTime = bson::DateTime::from_millis(0);
        let mut stored = artifacts.stored.lock().expect("unpoisoned");
        stored.clear();
        stored.push(doc! { "scope": "global", "kind": "routing", "runtime": runtime, "source": source, "createdAt": at, "updatedAt": at });
    }

    fn readings_runner(now: i64) -> DecisionMachineRunner {
        let artifacts: Arc<Artifacts> = Arc::new(Artifacts::default());
        store_router(&artifacts, "node", READINGS);
        readings_runner_over(artifacts, now, None)
    }

    fn readings_runner_over(artifacts: Arc<Artifacts>, now: i64, random: Option<f64>) -> DecisionMachineRunner {
        let db: ProviderDatabase = ProviderDatabase::new(artifacts, Arc::new(PinnedSource(now, random)), get_logger(LogLevel::Error, "test"));
        let mut runner: DecisionMachineRunner =
            DecisionMachineRunner::new(Arc::new(db), None, RunnerLimits { exec_timeout: Duration::from_secs(2), load_timeout_ms: 1000, cache_ttl: Duration::from_secs(300), wasm_max_pages: 1024 });
        runner.generation = Box::leak(Box::new(AtomicU64::new(0)));
        runner
    }

    #[tokio::test]
    async fn gives_required_counters_and_route_the_same_readings() {
        let runner: DecisionMachineRunner = readings_runner(1_800_000_000_000);
        recording_runs();
        let reason: String = routed_reason(&runner).await;
        let runs: Vec<(Value, bool)> = recorded_runs();
        assert_eq!(runs.len(), 2);
        let (counters, routed) = (readings(&runs[0].0), readings(&runs[1].0));
        assert_eq!(counters, routed);
        assert_eq!(reason, format!("{}:{}", routed.0, routed.1));
    }

    #[tokio::test]
    async fn hands_a_wasm_machine_the_same_readings_as_a_js_one() {
        let artifacts: Arc<Artifacts> = Arc::new(Artifacts::default());
        store_router(&artifacts, "node", READINGS);
        let runner: DecisionMachineRunner = readings_runner_over(artifacts.clone(), 1_800_000_000_000, Some(0.25));
        recording_runs();
        routed_reason(&runner).await;
        runner.invalidate_artifact_cache();
        store_router(&artifacts, "wasm", &wasm_router());
        assert_eq!(routed_reason(&runner).await, "post solve image");
        let runs: Vec<(Value, bool)> = recorded_runs();
        assert_eq!(runs.iter().filter(|(_, wasm)| !wasm).count(), 2);
        assert_eq!(runs.iter().filter(|(_, wasm)| *wasm).count(), 2);
        for (input, _) in &runs {
            assert_eq!(readings(input), (json!(1_800_000_000_000_i64), json!(0.25)));
        }
    }

    #[tokio::test]
    async fn gives_the_routing_machine_the_providers_clock_and_a_draw() {
        let runner: DecisionMachineRunner = readings_runner(1_800_000_000_000);
        let reason: String = routed_reason(&runner).await;
        let (now, random) = reason.split_once(':').expect("now:random");
        assert_eq!(now, "1800000000000");
        let random: f64 = random.parse().expect("a number");
        assert!((0.0..1.0).contains(&random), "{random}");
    }

    #[tokio::test]
    async fn takes_fresh_readings_on_each_call() {
        let runner: DecisionMachineRunner = readings_runner(1_800_000_000_000);
        recording_runs();
        routed_reason(&runner).await;
        routed_reason(&runner).await;
        let routes: Vec<(Value, Value)> = recorded_runs().iter().skip(1).step_by(2).map(|(input, _)| readings(input)).collect();
        assert!(routes[0].0.is_number());
        assert_ne!(routes[0].1, routes[1].1);
    }

    #[tokio::test]
    async fn runs_a_javascript_machine() {
        let artifacts: Arc<Artifacts> = Arc::new(Artifacts::default());
        artifacts.store("global", None, "decision");
        artifacts.store("dapp", Some("site"), "routing");
        let runner: DecisionMachineRunner = runner(artifacts, Duration::from_secs(300));
        assert_eq!(runner.decide(input("site"), &logger()).await, denied());
        let routing: Value = json!({ "dappAccount": "site" });
        assert_eq!(runner.route(&routing, &logger()).await.map(|output| output.captcha_type), Some(CaptchaType::Image));
        assert_eq!(runner.required_counters(&routing, &logger()).await, Vec::new());
    }

    #[tokio::test]
    async fn caches_each_lookup_until_its_time_runs_out() {
        let artifacts: Arc<Artifacts> = Arc::new(Artifacts::default());
        let runner: DecisionMachineRunner = runner(artifacts.clone(), Duration::from_secs(300));
        assert_eq!(runner.decide(input("site"), &logger()).await, DecisionOutput::allow());
        assert_eq!(artifacts.reads.load(Ordering::SeqCst), 2);
        artifacts.store("global", None, "decision");
        assert_eq!(runner.decide(input("site"), &logger()).await, DecisionOutput::allow(), "the cached absence stands");
        assert_eq!(artifacts.reads.load(Ordering::SeqCst), 2);
        runner.invalidate_artifact_cache();
        assert_eq!(runner.decide(input("site"), &logger()).await, denied());
        assert_eq!(artifacts.reads.load(Ordering::SeqCst), 4);

        let expiring: Arc<Artifacts> = Arc::new(Artifacts::default());
        let runner: DecisionMachineRunner = self::runner(expiring.clone(), Duration::from_millis(0));
        assert_eq!(runner.decide(input("site"), &logger()).await, DecisionOutput::allow());
        std::thread::sleep(Duration::from_millis(2));
        expiring.store("global", None, "decision");
        assert_eq!(runner.decide(input("site"), &logger()).await, denied());
    }

    #[tokio::test]
    async fn an_admin_change_flushes_every_runners_cache() {
        let artifacts: Arc<Artifacts> = Arc::new(Artifacts::default());
        let db: ProviderDatabase = ProviderDatabase::new(artifacts.clone(), Arc::new(SystemSource), get_logger(LogLevel::Error, "test"));
        let runner: DecisionMachineRunner =
            DecisionMachineRunner::new(Arc::new(db), None, RunnerLimits { exec_timeout: Duration::from_secs(2), load_timeout_ms: 1000, cache_ttl: Duration::from_secs(300), wasm_max_pages: 1024 });
        assert_eq!(runner.decide(input("other-site"), &logger()).await, DecisionOutput::allow());
        artifacts.store("dapp", Some("other-site"), "decision");
        invalidate_all_decision_machine_artifact_caches();
        assert_eq!(runner.decide(input("other-site"), &logger()).await, denied());
    }

    #[tokio::test]
    async fn routing_with_no_machine_keeps_the_baseline_and_reads_no_counters() {
        let runner: DecisionMachineRunner = runner(Arc::new(Artifacts::default()), Duration::from_secs(300));
        let baseline: RoutingBaseline = RoutingBaseline { captcha_type: CaptchaType::Image, solved_images_count: Some(2.0), pow_difficulty: None };
        let context: RoutingContext = RoutingContext { dapp_account: "site".to_string(), user_account: "user".to_string(), ip: "203.0.113.1".to_string(), ..RoutingContext::default() };
        assert_eq!(runner.apply_router(None, &baseline, &context, "route", &logger()).await, baseline.output());
    }
}
