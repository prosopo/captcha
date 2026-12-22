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
//! `wasm` machines run here. A `node` machine is operator JavaScript this provider cannot run
//! yet, so where one applies the request fails rather than skip it: allowing what the machine
//! might deny, or serving the baseline where it might escalate, would let through what the TS
//! stops.

use crate::api::metrics::{ProviderMetrics, SyncSpan};
use crate::tasks::decision_machine::output::{counter_spec_json, parse_boolean, parse_counter_specs, Cloned, DecisionOutput, RoutingOutput};
use crate::tasks::decision_machine::wasm::{load_wasm_machine, memory_limit_pages, WasmMachineRef};
use crate::tasks::decision_machine::{parse_integer, DecisionMachinePool, MachineCode, Run, RunOutcome};
use crate::tasks::dns_sidecar_health::is_dns_sidecar_healthy;
use crate::tasks::usage_counters::{CounterIncrement, UsageCounters};
use prosopo_database::clients::DecisionMachineArtifact;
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
pub const SUPPORTED_DECISION_MACHINE_RUNTIMES: &[DecisionMachineRuntime] = &[DecisionMachineRuntime::Wasm];

/// A machine applies that this provider cannot run.
#[derive(Debug, Clone, PartialEq)]
pub struct UnsupportedDecisionMachine {
    pub scope: DecisionMachineScope,
    pub kind: DecisionMachineKind,
}

impl std::fmt::Display for UnsupportedDecisionMachine {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        write!(f, "a {} {} machine applies, and the Rust provider cannot run one", self.scope.as_str(), self.kind.as_str())
    }
}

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
            cache_ttl: millis("DECISION_MACHINE_ARTIFACT_CACHE_TTL_MS", 300_000.0),
            wasm_max_pages: memory_limit_pages(env("DECISION_MACHINE_WASM_MEMORY_MB").as_deref()),
        }
    }
}

/// An artifact as cached, with its `wasm` module decoded once.
struct Selected {
    artifact: DecisionMachineArtifact,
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

/// Why a run gave no output: the TS's thrown error, or a machine this provider cannot run.
enum Failure {
    Error(String),
    Unsupported(UnsupportedDecisionMachine),
}

impl From<String> for Failure {
    fn from(message: String) -> Failure {
        Failure::Error(message)
    }
}

/// `DecisionMachineRunner`.
pub struct DecisionMachineRunner {
    db: Arc<ProviderDatabase>,
    metrics: Option<Arc<ProviderMetrics>>,
    limits: RunnerLimits,
    cache: Mutex<ArtifactCache>,
    generation: &'static AtomicU64,
}

impl DecisionMachineRunner {
    pub fn new(db: Arc<ProviderDatabase>, metrics: Option<Arc<ProviderMetrics>>, limits: RunnerLimits) -> DecisionMachineRunner {
        DecisionMachineRunner { db, metrics, limits, cache: Mutex::new(ArtifactCache::default()), generation: &ARTIFACT_CACHE_GENERATION }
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
            .map_err(|error| error.message().to_string())?
            .map(|artifact| Arc::new(Selected { artifact, wasm: OnceLock::new() }));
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

    /// `runArtifactExport`: the first export of `names` the machine has, run on `input` and
    /// checked by `parse`. `Ok(None)` when it has none and the export is optional.
    async fn run_export<T>(&self, selected: &Selected, names: &[&str], input: &Value, optional: bool, parse: impl Fn(&Cloned) -> Result<T, ()>) -> Result<Option<T>, Failure> {
        let code: MachineCode = match selected.artifact.runtime {
            DecisionMachineRuntime::Wasm => {
                let machine = selected.wasm.get_or_init(|| load_wasm_machine(&selected.artifact.source, self.limits.wasm_max_pages));
                MachineCode::Wasm(machine.clone().map_err(Failure::Error)?)
            }
            DecisionMachineRuntime::Node => {
                return Err(Failure::Unsupported(UnsupportedDecisionMachine {
                    scope: selected.artifact.scope,
                    kind: selected.artifact.kind.unwrap_or(DecisionMachineKind::Decision),
                }))
            }
        };
        let run: Run = Run {
            code,
            export_names: names.iter().map(|name| name.to_string()).collect(),
            input_json: prosopo_logger::json_stringify(input, 0),
            timeout: self.limits.exec_timeout,
        };
        let outcome: RunOutcome = DecisionMachinePool::global().run(run).await.map_err(|error| Failure::Error(error.message()))?;
        let RunOutcome::Found { name, result, run_ms } = outcome else {
            if optional {
                return Ok(None);
            }
            return Err(Failure::Error(format!("Decision machine must export one of: {}", names.join(", "))));
        };
        if let Some(metrics) = &self.metrics {
            metrics.record_sync_span(SyncSpan::DecisionMachineDecide, run_ms / 1000.0);
        }
        parse(&result).map(Some).map_err(|()| Failure::Error(format!("Decision machine '{name}' output failed validation")))
    }

    /// `decide` for the verify phase: allowed when no machine applies, or the one that does
    /// fails, times out or answers out of shape.
    pub async fn decide(&self, mut input: Map<String, Value>, logger: &Logger) -> Result<DecisionOutput, UnsupportedDecisionMachine> {
        let dapp: String = input.get("dappAccount").and_then(Value::as_str).unwrap_or_default().to_string();
        let captcha_type: Option<CaptchaType> = input.get("captchaType").and_then(Value::as_str).and_then(|text| text.parse().ok());
        let failed = |error: String| {
            logger.error(|| LogRecord::msg("Decision machine failed, defaulting to allow").with_err(error).with_data(json!({ "dappAccount": dapp })));
            Ok(DecisionOutput::allow())
        };
        let selected: Arc<Selected> = match self.select(&dapp, DecisionMachineKind::Decision, captcha_type).await {
            Ok(Some(selected)) => selected,
            Ok(None) => return Ok(DecisionOutput::allow()),
            Err(error) => return failed(error),
        };
        if input.get("phase").is_none_or(Value::is_null) {
            input.insert("phase".to_string(), json!("verify"));
        }
        if input.get("dnsSidecarHealthy").is_none_or(Value::is_null) {
            input.insert("dnsSidecarHealthy".to_string(), json!(is_dns_sidecar_healthy()));
        }
        match self.run_export(&selected, &["decide", "default"], &Value::Object(input), false, DecisionOutput::parse).await {
            Ok(output) => Ok(output.unwrap_or_else(DecisionOutput::allow)),
            Err(Failure::Error(error)) => failed(error),
            Err(Failure::Unsupported(unsupported)) => {
                logger.error(|| {
                    LogRecord::msg("Decision machine cannot run in the Rust provider, failing verification")
                        .with_data(json!({ "dappAccount": dapp, "scope": unsupported.scope.as_str() }))
                });
                Err(unsupported)
            }
        }
    }

    /// `getDecisionRequirements`: the counters (`requiredDecideCounters()`) and account sighting
    /// (`requiresAccountSighting()`) the decision machine asks for; none when it has neither.
    pub async fn decision_requirements(&self, input: &Value, logger: &Logger) -> Result<DecisionRequirements, UnsupportedDecisionMachine> {
        let dapp: String = input.get("dappAccount").and_then(Value::as_str).unwrap_or_default().to_string();
        let captcha_type: Option<CaptchaType> = input.get("captchaType").and_then(Value::as_str).and_then(|text| text.parse().ok());
        let outcome: Result<DecisionRequirements, Failure> = async {
            let Some(selected) = self.select(&dapp, DecisionMachineKind::Decision, captcha_type).await? else {
                return Ok(DecisionRequirements::default());
            };
            let counters: Option<Vec<CounterSpec>> = self.run_export(&selected, &["requiredDecideCounters"], input, true, parse_counter_specs).await?;
            let account_sighting: Option<bool> = self.run_export(&selected, &["requiresAccountSighting"], input, true, parse_boolean).await?;
            Ok(DecisionRequirements { counters: counters.unwrap_or_default(), account_sighting: account_sighting.unwrap_or(false) })
        }
        .await;
        match outcome {
            Ok(requirements) => Ok(requirements),
            Err(Failure::Error(error)) => {
                logger.warn(|| LogRecord::msg("Decision machine requirements failed, proceeding with none").with_err(error).with_data(json!({ "dappAccount": dapp })));
                Ok(DecisionRequirements::default())
            }
            Err(Failure::Unsupported(unsupported)) => Err(self.unsupported_routing_or_decision(unsupported, &dapp, logger)),
        }
    }

    fn unsupported_routing_or_decision(&self, unsupported: UnsupportedDecisionMachine, dapp: &str, logger: &Logger) -> UnsupportedDecisionMachine {
        let msg: &str = match unsupported.kind {
            DecisionMachineKind::Decision => "Decision machine cannot run in the Rust provider, failing verification",
            DecisionMachineKind::Routing => "Routing machine cannot run in the Rust provider, failing the request",
        };
        logger.error(|| LogRecord::msg(msg).with_data(json!({ "dappAccount": dapp, "scope": unsupported.scope.as_str() })));
        unsupported
    }

    /// `route`: the routing machine's choice, or `None` (the caller's baseline) when no machine
    /// applies, it has no `route`, or it fails, times out or answers out of shape.
    pub async fn route(&self, input: &Value, logger: &Logger) -> Result<Option<RoutingOutput>, UnsupportedDecisionMachine> {
        let dapp: String = input.get("dappAccount").and_then(Value::as_str).unwrap_or_default().to_string();
        let outcome: Result<Option<RoutingOutput>, Failure> = async {
            let Some(selected) = self.select(&dapp, DecisionMachineKind::Routing, None).await? else {
                return Ok(None);
            };
            self.run_export(&selected, &["route"], input, true, RoutingOutput::parse).await
        }
        .await;
        match outcome {
            Ok(output) => Ok(output),
            Err(Failure::Error(error)) => {
                logger.error(|| LogRecord::msg("Routing machine failed, falling back to baseline").with_err(error).with_data(json!({ "dappAccount": dapp })));
                Ok(None)
            }
            Err(Failure::Unsupported(unsupported)) => Err(self.unsupported_routing_or_decision(unsupported, &dapp, logger)),
        }
    }

    /// `getRequiredCounters`: the counters the routing machine wants read before `route`.
    pub async fn required_counters(&self, input: &Value, logger: &Logger) -> Result<Vec<CounterSpec>, UnsupportedDecisionMachine> {
        let dapp: String = input.get("dappAccount").and_then(Value::as_str).unwrap_or_default().to_string();
        let outcome: Result<Option<Vec<CounterSpec>>, Failure> = async {
            let Some(selected) = self.select(&dapp, DecisionMachineKind::Routing, None).await? else {
                return Ok(None);
            };
            self.run_export(&selected, &["requiredCounters"], input, true, parse_counter_specs).await
        }
        .await;
        match outcome {
            Ok(specs) => Ok(specs.unwrap_or_default()),
            Err(Failure::Error(error)) => {
                logger.warn(|| LogRecord::msg("requiredCounters() failed, proceeding with no counters").with_err(error).with_data(json!({ "dappAccount": dapp })));
                Ok(Vec::new())
            }
            Err(Failure::Unsupported(unsupported)) => Err(self.unsupported_routing_or_decision(unsupported, &dapp, logger)),
        }
    }

    /// routingMachine.ts's `applyRouter`: the counters the machine declares read, then its
    /// route; the baseline on any failure.
    pub async fn apply_router(&self, counters: Option<&UsageCounters>, baseline: &RoutingBaseline, context: &RoutingContext, phase: &str, logger: &Logger) -> Result<RoutingOutput, UnsupportedDecisionMachine> {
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
        let partial: Value = Value::Object(input.clone());
        let specs: Vec<CounterSpec> = self.required_counters(&partial, logger).await?;
        let mut counter_map: Map<String, Value> = Map::new();
        if !specs.is_empty() {
            let Some(counters) = counters else {
                logger.warn(|| {
                    LogRecord::msg("Routing machine requires counters but UsageCounters is unavailable; falling back to baseline")
                        .with_data(json!({ "dappAccount": context.dapp_account }))
                });
                return Ok(baseline.output());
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
                    return Ok(baseline.output());
                }
            }
        }
        input.insert("counters".to_string(), Value::Object(counter_map));
        Ok(self.route(&Value::Object(input), logger).await?.unwrap_or_else(|| baseline.output()))
    }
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

    const ALLOW: &str = "AGFzbQEAAAA";

    /// The decision machine collection, counting its reads.
    #[derive(Default)]
    struct Artifacts {
        stored: Mutex<Vec<Document>>,
        reads: AtomicUsize,
    }

    impl Artifacts {
        fn store(&self, scope: &str, dapp: Option<&str>, kind: &str, runtime: &str) {
            let now: bson::DateTime = bson::DateTime::from_millis(1_700_000_000_000);
            let mut artifact: Document = doc! { "scope": scope, "kind": kind, "runtime": runtime, "source": ALLOW, "createdAt": now, "updatedAt": now };
            if let Some(dapp) = dapp {
                artifact.insert("dappAccount", dapp);
            }
            self.stored.lock().expect("unpoisoned").push(artifact);
        }
    }

    impl Executor for Artifacts {
        fn run(&self, operation: Operation) -> ReplyFuture<'_> {
            self.reads.fetch_add(1, Ordering::SeqCst);
            let found: Vec<Document> = match operation {
                Operation::Find { filter, .. } => self
                    .stored
                    .lock()
                    .expect("unpoisoned")
                    .iter()
                    .filter(|artifact| {
                        artifact.get_str("scope").ok() == filter.get_str("scope").ok()
                            && artifact.get_str("kind").ok() == filter.get_str("kind").ok()
                            && artifact.get_str("dappAccount").ok() == filter.get_str("dappAccount").ok()
                    })
                    .cloned()
                    .collect(),
                _ => Vec::new(),
            };
            Box::pin(async move { Ok(Reply::Documents(found)) })
        }
    }

    /// A runner whose cache only this test flushes.
    fn runner(artifacts: Arc<Artifacts>, cache_ttl: Duration) -> DecisionMachineRunner {
        let db: ProviderDatabase = ProviderDatabase::new(artifacts, Arc::new(SystemSource), get_logger(LogLevel::Error, "test"));
        let mut runner: DecisionMachineRunner = DecisionMachineRunner::new(Arc::new(db), None, RunnerLimits { exec_timeout: Duration::from_secs(2), cache_ttl, wasm_max_pages: 1024 });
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

    #[tokio::test]
    async fn a_javascript_machine_fails_the_request_rather_than_be_skipped() {
        let artifacts: Arc<Artifacts> = Arc::new(Artifacts::default());
        artifacts.store("global", None, "decision", "node");
        artifacts.store("dapp", Some("site"), "routing", "node");
        let runner: DecisionMachineRunner = runner(artifacts, Duration::from_secs(300));
        assert_eq!(
            runner.decide(input("site"), &logger()).await,
            Err(UnsupportedDecisionMachine { scope: DecisionMachineScope::Global, kind: DecisionMachineKind::Decision })
        );
        let routing: Value = json!({ "dappAccount": "site" });
        assert_eq!(runner.route(&routing, &logger()).await, Err(UnsupportedDecisionMachine { scope: DecisionMachineScope::Dapp, kind: DecisionMachineKind::Routing }));
        assert_eq!(
            runner.required_counters(&routing, &logger()).await,
            Err(UnsupportedDecisionMachine { scope: DecisionMachineScope::Dapp, kind: DecisionMachineKind::Routing })
        );
    }

    #[tokio::test]
    async fn caches_each_lookup_until_its_time_runs_out() {
        let artifacts: Arc<Artifacts> = Arc::new(Artifacts::default());
        let runner: DecisionMachineRunner = runner(artifacts.clone(), Duration::from_secs(300));
        assert_eq!(runner.decide(input("site"), &logger()).await, Ok(DecisionOutput::allow()));
        assert_eq!(artifacts.reads.load(Ordering::SeqCst), 2);
        artifacts.store("global", None, "decision", "node");
        assert_eq!(runner.decide(input("site"), &logger()).await, Ok(DecisionOutput::allow()), "the cached absence stands");
        assert_eq!(artifacts.reads.load(Ordering::SeqCst), 2);
        runner.invalidate_artifact_cache();
        assert!(runner.decide(input("site"), &logger()).await.is_err());
        assert_eq!(artifacts.reads.load(Ordering::SeqCst), 4);

        let expiring: DecisionMachineRunner = self::runner(Arc::new(Artifacts::default()), Duration::from_millis(0));
        assert_eq!(expiring.decide(input("site"), &logger()).await, Ok(DecisionOutput::allow()));
        std::thread::sleep(Duration::from_millis(2));
        assert_eq!(expiring.decide(input("site"), &logger()).await, Ok(DecisionOutput::allow()));
    }

    #[tokio::test]
    async fn an_admin_change_flushes_every_runners_cache() {
        let artifacts: Arc<Artifacts> = Arc::new(Artifacts::default());
        let db: ProviderDatabase = ProviderDatabase::new(artifacts.clone(), Arc::new(SystemSource), get_logger(LogLevel::Error, "test"));
        let runner: DecisionMachineRunner = DecisionMachineRunner::new(Arc::new(db), None, RunnerLimits { exec_timeout: Duration::from_secs(2), cache_ttl: Duration::from_secs(300), wasm_max_pages: 1024 });
        assert_eq!(runner.decide(input("other-site"), &logger()).await, Ok(DecisionOutput::allow()));
        artifacts.store("dapp", Some("other-site"), "decision", "node");
        invalidate_all_decision_machine_artifact_caches();
        assert!(runner.decide(input("other-site"), &logger()).await.is_err());
    }

    #[tokio::test]
    async fn routing_with_no_machine_keeps_the_baseline_and_reads_no_counters() {
        let runner: DecisionMachineRunner = runner(Arc::new(Artifacts::default()), Duration::from_secs(300));
        let baseline: RoutingBaseline = RoutingBaseline { captcha_type: CaptchaType::Image, solved_images_count: Some(2.0), pow_difficulty: None };
        let context: RoutingContext = RoutingContext { dapp_account: "site".to_string(), user_account: "user".to_string(), ip: "203.0.113.1".to_string(), ..RoutingContext::default() };
        assert_eq!(runner.apply_router(None, &baseline, &context, "route", &logger()).await, Ok(baseline.output()));
    }
}
