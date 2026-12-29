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

//! Server-side verification: captchaManager.ts's verify-side methods and powTasks.ts's
//! `serverVerifyPowCaptchaSolution`.

use crate::api::block::{
    get_prioritised_access_rule, get_request_user_scope, normalize_stored_headers, HardBlockVerdictCache, PrioritisedRuleOptions, ScopeSignals,
};
use crate::api::pipeline::IpInfoLookup;
use crate::client_meta_data::is_client_session_mismatch;
use prosopo_database::session::Session;
use prosopo_types::timeouts::DEFAULT_AUTHENTICATED_SESSION_VERIFIED_TIMEOUT;
use crate::composite_ip::{get_composite_ip_address, get_ip_address_from_composite};
use crate::ip_comparison::LookupFuture;
use crate::ip_validation::{deep_validate_ip_address, IpCheck};
use crate::tasks::decision::{DecisionMachineRunner, DecisionRequirements};
use crate::tasks::decision_input::{
    decision_machine_input, interactive_event_fields, merge_origin_session, needs_origin, with_submit_detector_data, DecisionInputSources, VerifySession,
};
use crate::tasks::decision_machine::output::DecisionOutput;
use crate::tasks::frictionless::stringified_json;
use crate::tasks::shadow_rules::merge_shadow_rules;
use crate::tasks::dns_event::{compute_dns_asymmetry, enrich_dns_event, extra_ip_infos_from_enriched_dns_event, get_ip_info_asn, DnsEventAddresses};
use crate::tasks::email::{evaluate_email_spam_rules, normalise_email_for_matching, SpamFilterView};
use crate::tasks::frictionless::compute_frictionless_score;
use crate::tasks::spam::check_spam_email;
use crate::tasks::traffic::{check_traffic_filter, TrafficCheckResult, TrafficFilterView};
use crate::tasks::usage_counters::{build_all_window_increments, CounterIncrement, UsageCounters};
use prosopo_types::decision_machine::{CounterCaptchaType, CounterDimension, CounterKind, DecisionMachineDecision};
use bson::{doc, Bson, Document};
use prosopo_common::coded::{ErrorCode, ErrorRecord, ErrorSite, JsError, ProsopoError as CodedError, Thrown};
use prosopo_database::challenges::{is_blocking, Interactive};
use prosopo_database::provider::ProviderDatabase;
use prosopo_database::records::{ChallengeRecord, CommitmentRecord, CompositeIpAddress, StoredResult};
use prosopo_database::redis_cache::RedisWriteQueue;
use prosopo_logger::{LogObject, LogRecord, Logger};
use prosopo_types::captcha_type::CaptchaType;
use prosopo_types::client::Tier;
use prosopo_types::datasets::CaptchaStatus;
use prosopo_types::decision_machine::EnrichedDnsEvent;
use prosopo_types::ipapi::{AccountSighting, IpInfoResponse};
use prosopo_types::matched_access_rule::{AccessPolicyType, MatchedAccessRule};
use prosopo_types::reasons::ResultReason;
use prosopo_types::settings::TrafficFilterAction;
use prosopo_types::settings_types::{IPValidationRules, TrafficCategoryPolicy};
use prosopo_types::siteverify::{resolve_siteverify_policy, SiteverifySettings};
use prosopo_user_access_policy::{describe_matched_rule, AccessRule};
use serde_json::{json, Map, Value};
use std::sync::{Arc, OnceLock};

/// What verification uses beyond the request: the stores, the IP service, the access rules'
/// verdict cache, the DNS servers for the spam check and the decision machines.
pub struct VerifyServices {
    pub db: Arc<ProviderDatabase>,
    /// Made once Redis is there, as `initWriteQueue` makes the TS's.
    pub write_queue: OnceLock<RedisWriteQueue>,
    /// Made once Redis is there, as `initUsageCounters` makes the TS's.
    pub usage_counters: OnceLock<Arc<UsageCounters>>,
    pub logger: Logger,
    pub ip_info: Option<Arc<dyn IpInfoLookup>>,
    pub verdict_cache: Arc<HardBlockVerdictCache>,
    pub dns_servers: Option<Vec<String>>,
    pub decisions: Arc<DecisionMachineRunner>,
}

/// The request's IP service as IP validation asks it; without one every lookup fails.
struct ValidationLookup<'a>(Option<&'a dyn IpInfoLookup>);

impl crate::ip_comparison::IpInfoLookup for ValidationLookup<'_> {
    fn lookup<'a>(&'a self, ip: &'a str) -> LookupFuture<'a> {
        Box::pin(lookup_ip(self.0, ip))
    }
}

async fn lookup_ip(service: Option<&dyn IpInfoLookup>, ip: &str) -> IpInfoResponse {
    match service {
        Some(service) => service.lookup(ip).await,
        None => IpInfoResponse::error("IP info service not configured", ip),
    }
}

struct NoLookup;

impl IpInfoLookup for NoLookup {
    fn is_available(&self) -> bool {
        false
    }

    fn lookup<'a>(&'a self, ip: &'a str) -> std::pin::Pin<Box<dyn std::future::Future<Output = IpInfoResponse> + Send + 'a>> {
        Box::pin(lookup_ip(None, ip))
    }

    fn account_sighting<'a>(&'a self, _site_key: &'a str, _account: &'a str) -> std::pin::Pin<Box<dyn std::future::Future<Output = Option<AccountSighting>> + Send + 'a>> {
        Box::pin(async { None })
    }
}

/// `HardBlockRecordView`: what `checkForHardBlock` reads of a captcha record.
pub struct HardBlockRecordView<'a> {
    pub dapp_account: &'a str,
    pub user_account: &'a str,
    pub ip_address: &'a CompositeIpAddress,
    pub ja4: Option<&'a str>,
    pub session_id: Option<&'a str>,
    pub headers: Option<&'a Bson>,
    pub coords: Option<&'a [Vec<Vec<f64>>]>,
}

impl<'a> From<&'a ChallengeRecord> for HardBlockRecordView<'a> {
    fn from(record: &'a ChallengeRecord) -> HardBlockRecordView<'a> {
        HardBlockRecordView {
            dapp_account: &record.dapp_account,
            user_account: &record.user_account,
            ip_address: &record.ip_address,
            ja4: record.ja4.as_deref(),
            session_id: record.session_id.as_deref(),
            headers: record.headers.as_ref(),
            coords: record.coords.as_deref(),
        }
    }
}

impl<'a> From<&'a CommitmentRecord> for HardBlockRecordView<'a> {
    fn from(record: &'a CommitmentRecord) -> HardBlockRecordView<'a> {
        HardBlockRecordView {
            dapp_account: &record.dapp_account,
            user_account: &record.user_account,
            ip_address: &record.ip_address,
            ja4: record.ja4.as_deref(),
            session_id: record.session_id.as_deref(),
            headers: record.headers.as_ref(),
            coords: record.coords.as_deref(),
        }
    }
}

/// A BSON value as the JS reads it out of a lean document.
pub fn bson_json(value: &Bson) -> Value {
    value.clone().into_relaxed_extjson()
}

/// A stored record's `ipInfo`, when it reads as one.
pub fn record_ip_info(ip_info: Option<&Bson>) -> Option<IpInfoResponse> {
    ip_info.and_then(|info| serde_json::from_value(bson_json(info)).ok())
}

/// `JSON.stringify` of stored click coordinates.
fn coords_json(coords: &[Vec<Vec<f64>>]) -> String {
    let join = |items: Vec<String>| format!("[{}]", items.join(","));
    join(coords
        .iter()
        .map(|path| join(path.iter().map(|point| join(point.iter().map(|n| if n.is_finite() { prosopo_util::number_to_string(*n) } else { "null".to_string() }).collect())).collect()))
        .collect())
}

/// `findHardBlockPolicy`: a deferred rule, or a Block without a captcha type.
fn find_hard_block_policy(rules: Vec<AccessRule>) -> Option<AccessRule> {
    rules.into_iter().find(|rule| rule.policy.defer_to_verify == Some(true) || (rule.policy.kind == AccessPolicyType::Block && rule.policy.captcha_type.is_none()))
}

/// `{ abuser: { action: "block" }, ...trafficFilter }`: abusers are blocked unless the site
/// set its own abuser policy.
fn effective_traffic_filter(filter: Option<&TrafficFilterView>) -> TrafficFilterView {
    let mut effective: TrafficFilterView = filter.cloned().unwrap_or_default();
    if effective.abuser.is_none() {
        effective.abuser = Some(TrafficCategoryPolicy {
            action: TrafficFilterAction::Block,
            captcha_type: None,
            pow_difficulty: None,
            solved_images_count: None,
            puzzle_tolerance: None,
            pad_bytes: None,
            puzzle: None,
            audio: None,
            icon_order_tolerance: None,
            icon_order: None,
            exceptions: None,
            name_allowlist: None,
            name_denylist: None,
        });
    }
    effective
}

impl VerifyServices {
    pub fn write_queue(&self) -> Option<&RedisWriteQueue> {
        if let Some(queue) = self.write_queue.get() {
            return Some(queue);
        }
        let connection = self.db.get_redis_connection().ok()?;
        Some(self.write_queue.get_or_init(|| RedisWriteQueue::new(connection, self.logger.clone(), self.db.shared_source())))
    }

    pub fn usage_counters(&self) -> Option<&Arc<UsageCounters>> {
        if let Some(counters) = self.usage_counters.get() {
            return Some(counters);
        }
        let connection = self.db.get_redis_connection().ok()?;
        Some(self.usage_counters.get_or_init(|| Arc::new(UsageCounters::new(connection, self.logger.clone()))))
    }

    pub fn ip_info(&self) -> &dyn IpInfoLookup {
        self.ip_info.as_deref().unwrap_or(&NoLookup)
    }

    /// `updateSessionRecordWithCache`: the cached session patched now, the stored one in the
    /// background.
    pub async fn update_session_record_with_cache(&self, session_id: &str, updates: (Map<String, Value>, Document), stream_to_central: bool, logger: &Logger) {
        let (cached, stored) = updates;
        if let Some(queue) = self.write_queue() {
            queue.patch_cached_session(session_id, &cached, None).await;
        }
        self.schedule_mongo_session_update(session_id, stored, stream_to_central, logger);
    }

    /// `scheduleMongoSessionUpdate`: the stored session updated in the background, a failure
    /// only logged.
    pub fn schedule_mongo_session_update(&self, session_id: &str, stored: Document, stream_to_central: bool, logger: &Logger) {
        let db: Arc<ProviderDatabase> = self.db.clone();
        let session_id: String = session_id.to_string();
        let logger: Logger = logger.clone();
        tokio::spawn(async move {
            if let Err(error) = db.update_session_record(&session_id, &stored, stream_to_central).await {
                logger.warn(|| LogRecord::msg("Background Mongo session update failed").with_err(crate::legacy_bridge::message(&error)).with_data(json!({ "sessionId": session_id })));
            }
        });
    }

    /// `getSessionRecordWithOriginFallback`: an escalation lacking SIMD readings, a DNS event,
    /// detector data or a fingerprint summary takes them from the session it escalated, and the
    /// detector data sent at submit is merged over the session's own.
    pub async fn get_session_record_with_origin_fallback(&self, session_id: &str) -> Result<Option<VerifySession>, Thrown> {
        let Some(session) = self.db.get_session_document_for_verify(session_id).await? else {
            return Ok(None);
        };
        let origin_id: Option<String> = session.get_str("originSessionId").ok().filter(|id| !id.is_empty()).map(str::to_string);
        let merged: Document = match origin_id.filter(|_| needs_origin(&session)) {
            Some(origin_id) => match self.db.get_session_document_for_verify(&origin_id).await? {
                Some(origin) => merge_origin_session(session, &origin),
                None => session,
            },
            None => session,
        };
        Ok(VerifySession::from_document(with_submit_detector_data(merged)))
    }

    /// interactiveCaptchaManager.ts's `readDecisionMachineRequirements`: the counters and the
    /// account sighting the site's machine asks for, each left out when it cannot be read.
    /// `None` where the TS throws, which skips the machine.
    async fn read_decision_machine_requirements(
        &self,
        record: &ChallengeRecord,
        captcha_type: CaptchaType,
        logger: &Logger,
    ) -> Option<Map<String, Value>> {
        let query: Value = json!({ "dappAccount": record.dapp_account, "userAccount": record.user_account, "captchaType": captcha_type.as_str() });
        let requirements: DecisionRequirements = self.decisions.decision_requirements(&query, logger).await;
        let mut out: Map<String, Value> = Map::new();
        if let (false, Some(counters)) = (requirements.counters.is_empty(), self.usage_counters()) {
            let Ok(ip) = get_ip_address_from_composite(&record.ip_address) else {
                return None;
            };
            let reads: Vec<CounterIncrement> = requirements
                .counters
                .iter()
                .filter_map(|spec| match spec.dimension {
                    CounterDimension::Ip => Some(CounterIncrement { spec: *spec, value: ip.address().to_string() }),
                    CounterDimension::UserAccount => Some(CounterIncrement { spec: *spec, value: record.user_account.clone() }),
                    CounterDimension::PeerIp | CounterDimension::DeviceBucket => None,
                })
                .collect();
            if let Some(found) = counters.batch_get(&record.dapp_account, &reads).await {
                out.insert("counters".to_string(), Value::Object(found));
            }
        }
        if requirements.account_sighting {
            if let Some(sighting) = self.ip_info().account_sighting(&record.dapp_account, &record.user_account).await {
                out.insert("accountSighting".to_string(), serde_json::to_value(sighting).unwrap_or(Value::Null));
            }
        }
        Some(out)
    }

    /// `checkForHardBlock`: the deferred or type-less Block rule that applies to the record's
    /// user, if any.
    pub async fn check_for_hard_block(&self, record: &HardBlockRecordView<'_>, ip_info: Option<&IpInfoResponse>, head_hash: Option<&str>) -> Result<Option<AccessRule>, String> {
        let storage = self.db.get_user_access_rules_storage().map_err(|error| crate::legacy_bridge::message(&error))?;
        let coords: Option<String> = record.coords.map(coords_json);
        let address: String = get_ip_address_from_composite(record.ip_address).map_err(|error| error.to_string())?.address().to_string();
        let headers: Map<String, Value> = match record.headers.map(bson_json) {
            Some(Value::Object(headers)) => headers,
            _ => Map::new(),
        };
        let user_agent: Option<String> = headers.get("user-agent").filter(|agent| truthy_json(agent)).map(js_string);
        let (country_code, asn) = match ip_info {
            Some(IpInfoResponse::Valid(info)) => (info.country_code.clone(), info.asn_number.map(|asn| asn.get())),
            _ => (None, None),
        };
        let scope: Value = get_request_user_scope(ScopeSignals {
            user_agent: user_agent.as_deref(),
            ja4: record.ja4,
            ip: Some(&address),
            user: Some(record.user_account),
            head_hash,
            coords: coords.as_deref(),
            country_code: country_code.as_deref(),
            asn,
            web_bot_auth_agent: None,
            bypass_key_hash: None,
        });
        let options: PrioritisedRuleOptions = PrioritisedRuleOptions { block_only: true, include_deferred: true, ..PrioritisedRuleOptions::default() };
        let rules: Vec<AccessRule> =
            get_prioritised_access_rule(Arc::new(storage), &self.verdict_cache, &scope, Some(record.dapp_account), &normalize_stored_headers(&headers), options).await?;
        Ok(find_hard_block_policy(rules))
    }

    /// The dapp's server's IP looked up, when it gave one.
    pub async fn current_ip_info(&self, ip: Option<&str>) -> Option<IpInfoResponse> {
        match ip.filter(|ip| !ip.is_empty()) {
            Some(ip) => Some(self.ip_info().lookup(ip).await),
            None => None,
        }
    }

    /// `resolveTrafficFilterCheck`: the site's filter, abusers blocked unless it says otherwise,
    /// over the IP the dapp's server gave or else the one the record stored.
    pub fn resolve_traffic_filter_check(
        &self,
        record_ip_info: Option<&IpInfoResponse>,
        filter: Option<&TrafficFilterView>,
        current_ip_info: Option<&IpInfoResponse>,
        enriched: Option<&EnrichedDnsEvent>,
    ) -> TrafficCheckResult {
        let effective: TrafficFilterView = effective_traffic_filter(filter);
        check_traffic_filter(current_ip_info.or(record_ip_info), &effective, &extra_ip_infos_from_enriched_dns_event(enriched), enriched.and_then(|event| event.path_valid))
    }
}

fn truthy_json(value: &Value) -> bool {
    match value {
        Value::Null => false,
        Value::Bool(flag) => *flag,
        Value::Number(number) => number.as_f64().is_some_and(|n| n != 0.0 && !n.is_nan()),
        Value::String(text) => !text.is_empty(),
        Value::Array(_) | Value::Object(_) => true,
    }
}

/// `value.toString()`.
fn js_string(value: &Value) -> String {
    match value {
        Value::String(text) => text.clone(),
        Value::Number(number) => prosopo_util::number_to_string(number.as_f64().unwrap_or(f64::NAN)),
        Value::Array(items) => items.iter().map(|item| if item.is_null() { String::new() } else { js_string(item) }).collect::<Vec<String>>().join(","),
        Value::Object(_) => "[object Object]".to_string(),
        other => other.to_string(),
    }
}

/// What a server verification is asked, the site's settings included.
pub struct ServerVerifyRequest<'a> {
    pub dapp: &'a str,
    pub challenge: &'a str,
    pub timeout: f64,
    pub ip: Option<&'a str>,
    pub email: Option<&'a str>,
    pub spam_email_domain_check_enabled: bool,
    pub spam_filter: Option<SpamFilterView>,
    pub traffic_filter: Option<TrafficFilterView>,
    pub store_metadata: bool,
    pub client_session_id: Option<&'a str>,
    /// `settings.ipValidationRules`, which the PoW verify reads from the record the route read.
    pub ip_validation_rules: Option<&'a Value>,
    /// The site's settings as stored, for what the decision machines are given of them.
    pub stored_settings: Option<&'a Map<String, Value>>,
}

impl ServerVerifyRequest<'_> {
    fn stored_setting(&self, key: &str) -> Option<&Value> {
        self.stored_settings.and_then(|settings| settings.get(key))
    }
}

#[derive(Debug, Clone, PartialEq)]
pub struct VerifyOutcome {
    pub verified: bool,
    pub score: Option<f64>,
    pub reason: Option<String>,
    pub session_id: Option<String>,
    pub hostname: Option<String>,
}

fn not_verified(reason: &str, session_id: Option<&String>) -> VerifyOutcome {
    VerifyOutcome {
        verified: false,
        score: None,
        reason: Some(reason.to_string()),
        session_id: session_id.filter(|id| !id.is_empty()).cloned(),
        hostname: None,
    }
}

const FAILED_FUNC_NAME: &str = "serverVerifyPowCaptchaSolution";

/// `solvedOnHostname`: the page the widget reported, else the challenge request's Origin.
pub fn solved_on_hostname(current_url: Option<&str>, headers: Option<&Bson>) -> Option<String> {
    let origin: Option<String> = match headers.map(bson_json) {
        Some(Value::Object(headers)) => headers.get("origin").and_then(Value::as_str).map(str::to_string),
        _ => None,
    };
    prosopo_util::hostname_of_url(current_url).or_else(|| prosopo_util::hostname_of_url(origin.as_deref()))
}

/// The session's `currentUrl`, as the verify reads it.
fn session_current_url(session: Option<&VerifySession>) -> Option<&str> {
    session.and_then(|session| session.stored.get("currentUrl")).and_then(Value::as_str)
}

/// The session's `decryptedHeadHash`, for the hard-block check.
fn session_head_hash(session: Option<&VerifySession>) -> Option<&str> {
    session.and_then(|session| session.stored.get("decryptedHeadHash")).and_then(Value::as_str)
}

/// `Number.isFinite(score) && { score }`.
fn finite(score: Option<f64>) -> Option<f64> {
    score.filter(|score| score.is_finite())
}

/// The PoW and interactive verifies' "Dapp user solution not found".
fn solution_not_found(site: &'static str, failed_func_name: &str, dapp_account: &str, challenge_dapp_account: &str) -> Thrown {
    Thrown::from(
        CodedError::new(ErrorCode::SolutionNotFound, ErrorSite::new(site)).with_message("Dapp user solution not found").with_context(
            ErrorRecord::new().with("failedFuncName", failed_func_name).with("dappAccount", dapp_account).with("challengeDappAccount", challenge_dapp_account),
        ),
    )
}

/// The PoW verify's outcome writes, backgrounded up to a cap once the claim has made the token
/// single-use.
static VERIFY_OUTCOME_WRITES: std::sync::LazyLock<crate::tasks::background_writes::BackgroundWrites> = std::sync::LazyLock::new(|| crate::tasks::background_writes::BackgroundWrites::new(500));

/// A failed check: the stored result and the reason answered.
struct Failure {
    result: StoredResult,
    reason: String,
}

impl Failure {
    fn new(reason: ResultReason, answered: &str) -> Failure {
        Failure { result: StoredResult::new(CaptchaStatus::Disapproved, Some(reason.as_str())), reason: answered.to_string() }
    }
}

fn result_json(result: &StoredResult) -> Value {
    let mut out: Map<String, Value> = Map::new();
    out.insert("status".to_string(), json!(result.status.as_str()));
    if let Some(reason) = &result.reason {
        out.insert("reason".to_string(), json!(reason));
    }
    if let Some(error) = &result.error {
        out.insert("error".to_string(), json!(error));
    }
    Value::Object(out)
}

/// The session's verified state, for the cache and for the database, in the TS's key order.
fn session_updates(captcha_type: CaptchaType, result: &StoredResult, matched_rule: Option<&MatchedAccessRule>, shadow_rules: Option<&[Value]>) -> (Map<String, Value>, Document) {
    let blocked: bool = is_blocking(captcha_type, result);
    let mut cached: Map<String, Value> = Map::new();
    let mut stored: Document = Document::new();
    cached.insert("serverChecked".to_string(), json!(true));
    stored.insert("serverChecked", true);
    cached.insert("result".to_string(), result_json(result));
    stored.insert("result", result.to_document());
    if blocked {
        cached.insert("blocked".to_string(), json!(true));
        stored.insert("blocked", true);
    }
    if let Some(rule) = matched_rule {
        cached.insert("matchedRule".to_string(), serde_json::to_value(rule).unwrap_or(Value::Null));
        stored.insert("matchedRule", bson::serialize_to_bson(rule).unwrap_or(Bson::Null));
    }
    if let Some(rules) = shadow_rules {
        cached.insert("shadowRules".to_string(), Value::Array(rules.to_vec()));
        stored.insert("shadowRules", Bson::Array(rules.iter().map(|rule| Bson::try_from(rule.clone()).unwrap_or(Bson::Null)).collect()));
    }
    (cached, stored)
}

/// The record's stored document as the TS reads it.
fn stored_json(document: &Document) -> Map<String, Value> {
    match stringified_json(&Bson::Document(document.clone())) {
        Value::Object(stored) => stored,
        _ => Map::new(),
    }
}

/// `decision.reason || ResultReason.CAPTCHA_DECISION_MACHINE_DENIED`.
fn denied_reason(decision: &DecisionOutput) -> String {
    decision.reason.clone().filter(|reason| !reason.is_empty()).unwrap_or_else(|| ResultReason::CaptchaDecisionMachineDenied.as_str().to_string())
}

fn decision_log_data(decision: &DecisionOutput) -> Map<String, Value> {
    let mut data: Map<String, Value> = Map::new();
    data.insert("reason".to_string(), json!(decision.reason));
    data.insert("score".to_string(), json!(decision.score));
    data.insert("tags".to_string(), json!(decision.tags));
    data
}

fn dns_addresses(session: &VerifySession) -> Option<DnsEventAddresses> {
    session.record.dns_event.as_ref().map(|event| DnsEventAddresses {
        peer_ip: event.peer_ip.clone(),
        resolver_ip: event.resolver_ip.clone(),
        path_valid: event.path_valid,
    })
}

/// `serverVerifyPowCaptchaSolution`: whether the dapp's token stands for a solved, unused PoW
/// challenge that passes the site's checks. The record is claimed first, so a token verifies
/// once.
pub async fn server_verify_pow_captcha_solution(services: &Arc<VerifyServices>, request: &ServerVerifyRequest<'_>, logger: &Logger) -> Result<VerifyOutcome, Thrown> {
    let mut bindings: LogObject = LogObject::new();
    bindings.insert("challenge".to_string(), json!(request.challenge));
    bindings.insert("dappAccount".to_string(), json!(request.dapp));
    let logger: Logger = logger.with(&bindings, None);
    let db: &ProviderDatabase = &services.db;

    let Some((record, record_document)) = db.get_pow_captcha_record_for_verify(request.challenge).await? else {
        logger.debug(|| LogRecord::msg(format!("No record of this challenge: {}", request.challenge)));
        return Ok(not_verified("CAPTCHA.DAPP_USER_SOLUTION_NOT_FOUND", None));
    };
    if record.result.status != CaptchaStatus::Approved {
        return Ok(not_verified("CAPTCHA.INVALID_SOLUTION", record.session_id.as_ref()));
    }
    if record.server_checked == Some(true) {
        return Ok(not_verified("API.USER_ALREADY_VERIFIED", record.session_id.as_ref()));
    }
    if request.dapp != record.dapp_account {
        return Err(solution_not_found("PROV-74", FAILED_FUNC_NAME, request.dapp, &record.dapp_account));
    }
    if db.mark_dapp_user_pow_commitments_checked(std::slice::from_ref(&record.challenge)).await? == 0 {
        return Ok(not_verified("API.USER_ALREADY_VERIFIED", record.session_id.as_ref()));
    }

    let mut updates: Document = Document::new();
    let mut failure: Option<Failure> = None;
    let mut matched_rule: Option<MatchedAccessRule> = None;
    let record_ip_info: Option<IpInfoResponse> = record_ip_info(record.ip_info.as_ref());

    let submit_to_verify_ms: f64 = record
        .submitted_at_timestamp
        .map_or(f64::INFINITY, |submitted| (db.source().now().timestamp_millis() - submitted.timestamp_millis()) as f64);
    if submit_to_verify_ms > request.timeout {
        failure = Some(Failure::new(ResultReason::TimestampTooOld, "API.TIMESTAMP_TOO_OLD"));
    }

    let recorded_session: Option<&str> = record.client_meta_data.as_ref().and_then(|meta| meta.client_session_id.as_deref());
    if failure.is_none() && is_client_session_mismatch(request.client_session_id, recorded_session) {
        logger.info(|| {
            LogRecord::msg("Client session mismatch in server PoW verification").with_data(json!({ "hasRecordedClientSessionId": recorded_session.is_some_and(|id| !id.is_empty()) }))
        });
        failure = Some(Failure::new(ResultReason::ClientSessionMismatch, "API.CLIENT_SESSION_MISMATCH"));
    }

    let ip: Option<&str> = request.ip;
    let mut session: Option<VerifySession> = match record.session_id.as_deref().filter(|id| !id.is_empty()) {
        Some(session_id) => services.get_session_record_with_origin_fallback(session_id).await?,
        None => None,
    };
    let current_ip_info: Option<IpInfoResponse> = if failure.is_none() { services.current_ip_info(ip).await } else { None };

    if failure.is_none() && db.get_user_access_rules_storage().is_ok() {
        match services.check_for_hard_block(&HardBlockRecordView::from(&record), record_ip_info.as_ref(), session_head_hash(session.as_ref())).await {
            Ok(Some(rule)) => {
                logger.info(|| {
                    LogRecord::msg("User blocked by access policy in server PoW verification")
                        .with_data(json!({ "userAccount": record.user_account, "policy": serde_json::to_value(&rule).unwrap_or(Value::Null) }))
                });
                failure = Some(Failure::new(ResultReason::AccessPolicyBlock, "API.ACCESS_POLICY_BLOCK"));
                matched_rule = Some(describe_matched_rule(&rule));
            }
            Ok(None) => {}
            Err(error) => logger.warn(|| LogRecord::msg("Failed to check user access policies in server PoW verification").with_data(json!({ "error": error }))),
        }
    }

    let email: Option<&str> = request.email.filter(|email| !email.is_empty());
    if let (None, Some(email), true) = (&failure, email, request.spam_email_domain_check_enabled) {
        if check_spam_email(email, db, services.dns_servers.as_deref(), &logger).await {
            let email_domain: &str = email.split('@').nth(1).filter(|domain| !domain.is_empty()).unwrap_or("unknown");
            logger.info(|| LogRecord::msg("Spam email domain detected in server PoW verification").with_data(json!({ "emailDomain": email_domain })));
            failure = Some(Failure::new(ResultReason::SpamEmailDomain, "API.SPAM_EMAIL_DOMAIN"));
        }
    }

    let email_rules = request.spam_filter.as_ref().and_then(SpamFilterView::active_email_rules);
    if let (None, Some(rules), Some(email)) = (&failure, email_rules, email) {
        if let Some(spam) = evaluate_email_spam_rules(Some(email), Some(rules), Some(&logger)) {
            logger.info(|| LogRecord::msg("Spam filter rejected email in PoW verification").with_data(json!({ "reason": spam.reason.as_str() })));
            failure = Some(Failure::new(ResultReason::SpamEmailRule, "API.SPAM_EMAIL_RULE"));
        }
    }

    let max_email_submission_count: Option<f64> = email_rules.and_then(|rules| rules.max_email_submission_count).map(|count| count.get());
    let mut email_normalised: Option<String> = None;
    if let (None, Some(max), Some(email), true) = (&failure, max_email_submission_count, email, request.store_metadata) {
        let normalised: String = normalise_email_for_matching(email);
        if !normalised.is_empty() {
            match db.count_commitments_by_normalised_email(request.dapp, &normalised).await {
                Ok(prior) if prior as f64 >= max => {
                    logger.info(|| {
                        LogRecord::msg("Email submission count exceeded in PoW verification").with_data(json!({ "priorCount": prior, "maxEmailSubmissionCount": max }))
                    });
                    failure = Some(Failure::new(ResultReason::SpamEmailCountExceeded, "API.SPAM_EMAIL_COUNT_EXCEEDED"));
                }
                Ok(_) => {}
                Err(error) => {
                    logger.warn(|| LogRecord::msg("Failed to check email submission count in PoW verification").with_data(json!({ "error": crate::legacy_bridge::message(&error) })))
                }
            }
        }
        email_normalised = Some(normalised);
    }

    let primary_ip: Option<String> = ip.map(str::to_string).or_else(|| record_ip_info.as_ref().map(ip_of));
    let dns_event: Option<DnsEventAddresses> = session.as_ref().and_then(dns_addresses);
    let enriched: Option<EnrichedDnsEvent> = enrich_dns_event(dns_event.as_ref(), services.ip_info(), primary_ip.as_deref()).await;

    if failure.is_none() {
        let check: TrafficCheckResult = services.resolve_traffic_filter_check(record_ip_info.as_ref(), request.traffic_filter.as_ref(), current_ip_info.as_ref(), enriched.as_ref());
        if let Some(reason) = check.blocked {
            logger.info(|| {
                LogRecord::msg("Traffic filter rejected request in PoW verification").with_data(json!({
                    "ip": ip,
                    "reason": reason.as_str(),
                    "dnsPeerIp": enriched.as_ref().and_then(|event| event.peer_ip.clone()),
                    "dnsResolverIp": enriched.as_ref().and_then(|event| event.resolver_ip.clone()),
                    "dnsPeerAsn": get_ip_info_asn(enriched.as_ref().and_then(|event| event.peer_ip_info.as_ref())),
                    "dnsResolverAsn": get_ip_info_asn(enriched.as_ref().and_then(|event| event.resolver_ip_info.as_ref())),
                    "dnsPathValid": enriched.as_ref().and_then(|event| event.path_valid),
                }))
            });
            failure = Some(Failure { result: StoredResult::new(CaptchaStatus::Disapproved, Some(reason.as_str())), reason: reason.as_str().to_string() });
        }
    }

    if let (true, Some(email)) = (request.store_metadata, email) {
        let normalised: String = email_normalised.clone().unwrap_or_else(|| normalise_email_for_matching(email));
        updates.insert("metadata", doc! { "email": email, "emailNormalised": normalised });
    }

    if let (None, Some(ip)) = (&failure, ip.filter(|ip| !ip.is_empty())) {
        let challenge_ip = get_ip_address_from_composite(&record.ip_address).map_err(|error| Thrown::from(JsError::new(error.to_string())))?;
        updates.insert("providedIp", get_composite_ip_address(ip).to_document());
        if request.ip_validation_rules.and_then(|rules| rules.get("enabled")) == Some(&json!(true)) {
            let rules: Option<IPValidationRules> = request.ip_validation_rules.and_then(|rules| serde_json::from_value(rules.clone()).ok());
            let peer_ip: Option<&str> = enriched.as_ref().and_then(|event| event.peer_ip.as_deref());
            let lookup: ValidationLookup = ValidationLookup(services.ip_info.as_deref());
            let validation: IpCheck = deep_validate_ip_address(ip, &challenge_ip, &logger, &lookup, rules.as_ref(), peer_ip).await;
            if !validation.is_valid {
                logger.error(|| {
                    LogRecord::msg("IP validation failed for PoW captcha").with_data(json!({
                        "ip": ip,
                        "challengeIp": challenge_ip.address(),
                        "error": validation.error_message,
                        "distanceKm": validation.distance_km,
                    }))
                });
                failure = Some(Failure::new(ResultReason::FailedIpValidation, "API.FAILED_IP_VALIDATION"));
            }
        }
    }

    let mut score: Option<f64> = None;
    if let Some(session) = session.as_mut() {
        let dns_asymmetry: f64 = compute_dns_asymmetry(enriched.as_ref(), record_ip_info.as_ref(), request.traffic_filter.as_ref());
        if dns_asymmetry > 0.0 {
            session.set_dns_asymmetry(dns_asymmetry);
        }
        let computed: f64 = compute_frictionless_score(&session.record.score_components);
        logger.info(|| {
            LogRecord::default().with_data(json!({
                "scoreComponents": serde_json::to_value(&session.record.score_components).unwrap_or(Value::Null),
                "score": computed,
                "dnsPeerAsn": get_ip_info_asn(enriched.as_ref().and_then(|event| event.peer_ip_info.as_ref())),
                "dnsResolverAsn": get_ip_info_asn(enriched.as_ref().and_then(|event| event.resolver_ip_info.as_ref())),
            }))
        });
        score = Some(computed);
    }

    let mut shadow_rules: Option<Vec<Value>> = None;
    if failure.is_none() {
        let stored_record: Map<String, Value> = stored_json(&record_document);
        let input: Map<String, Value> = decision_machine_input(&DecisionInputSources {
            record: &stored_record,
            session: session.as_ref().map(|session| &session.stored),
            captcha_type: CaptchaType::Pow,
            dns_event: enriched.as_ref(),
            score,
            event_fields: Map::new(),
            traffic_filter: request.stored_setting("trafficFilter"),
            site_profile: request.stored_setting("siteProfile"),
            detection_rule_actions: request.stored_setting("detectionRuleActions"),
        });
        let decision: DecisionOutput = services.decisions.decide(input, &logger).await;
        shadow_rules = merge_shadow_rules(session.as_ref().and_then(|session| session.stored.get("shadowRules")), decision.shadow_rules.as_deref());
        if decision.decision == DecisionMachineDecision::Deny {
            logger.info(|| {
                let mut data: Map<String, Value> = decision_log_data(&decision);
                data.shift_insert(0, "userAccount".to_string(), json!(record.user_account));
                LogRecord::msg("Decision machine denied PoW captcha in server verification").with_data(Value::Object(data))
            });
            let reason: String = denied_reason(&decision);
            failure = Some(Failure { result: StoredResult::new(CaptchaStatus::Disapproved, Some(&reason)), reason });
        } else {
            logger.debug(|| LogRecord::msg("Decision machine allowed PoW captcha").with_data(Value::Object(decision_log_data(&decision))));
        }
    }

    let final_result: StoredResult = failure.as_ref().map_or_else(|| StoredResult::new(CaptchaStatus::Approved, None), |failure| failure.result.clone());
    if let Some(failure) = &failure {
        updates.insert("result", failure.result.to_document());
        updates.insert("blocked", is_blocking(CaptchaType::Pow, &failure.result));
    }
    let writer: Arc<VerifyServices> = services.clone();
    let challenge: String = record.challenge.clone();
    let session_id: Option<String> = record.session_id.clone().filter(|id| !id.is_empty());
    let session_update = session_updates(CaptchaType::Pow, &final_result, matched_rule.as_ref(), shadow_rules.as_deref());
    let write_logger: Logger = logger.clone();
    let writes = async move {
        let record_write = async {
            if updates.is_empty() {
                return Ok(());
            }
            writer.db.update_pow_captcha_record(&challenge, &updates).await
        };
        let session_write = async {
            if let Some(session_id) = session_id.as_deref() {
                writer.update_session_record_with_cache(session_id, session_update, true, &write_logger).await;
            }
        };
        let (written, ()) = futures_util::join!(record_write, session_write);
        written
    };
    let error_logger: Logger = logger.clone();
    VERIFY_OUTCOME_WRITES
        .add(writes, move |error: Thrown| error_logger.error(|| LogRecord::msg("Failed to record the outcome of a PoW verification").with_err(error.to_json())))
        .await;

    if let Some(failure) = failure {
        return Ok(not_verified(&failure.reason, record.session_id.as_ref()));
    }
    let hostname: Option<String> = solved_on_hostname(session_current_url(session.as_ref()), record.headers.as_ref());
    Ok(VerifyOutcome {
        verified: true,
        score: finite(score),
        reason: None,
        session_id: record.session_id.filter(|id| !id.is_empty()),
        hostname,
    })
}

/// What an interactive verification refuses with: the stored reason, and the session's
/// part (none for the spam checks, which leave the session as it is).
struct Refusal {
    reason: String,
    session: Option<Option<MatchedAccessRule>>,
}

impl Refusal {
    fn new(reason: ResultReason) -> Refusal {
        Refusal { reason: reason.as_str().to_string(), session: Some(None) }
    }
}

/// What an interactive verification has once its checks pass: the score, and what the decision
/// machine is given of the session and its DNS event.
struct Checked {
    score: Option<f64>,
    session: Option<VerifySession>,
    enriched: Option<EnrichedDnsEvent>,
}

fn captcha_type_of(kind: Interactive) -> CaptchaType {
    match kind {
        Interactive::Puzzle => CaptchaType::Puzzle,
        Interactive::IconOrder => CaptchaType::IconOrder,
        Interactive::Audio => CaptchaType::Audio,
    }
}

fn log_label(kind: Interactive) -> &'static str {
    match kind {
        Interactive::Puzzle => "puzzle",
        Interactive::IconOrder => "icon-order",
        Interactive::Audio => "audio",
    }
}

const INTERACTIVE_FUNC_NAME: &str = "serverVerifyInteractiveCaptchaSolution";

impl VerifyServices {
    /// `disapproveVerification`: the result on the record and, unless the refusal leaves it
    /// out, on the session.
    async fn disapprove_verification(&self, kind: Interactive, record: &ChallengeRecord, refusal: Refusal, logger: &Logger) -> Result<(), Thrown> {
        let captcha_type: CaptchaType = captcha_type_of(kind);
        let result: StoredResult = StoredResult::new(CaptchaStatus::Disapproved, Some(&refusal.reason));
        let mut updates: Document = doc! { "result": result.to_document() };
        if is_blocking(captcha_type, &result) {
            updates.insert("blocked", true);
        }
        self.db.update_interactive_captcha_record(kind, &record.challenge, &updates).await?;
        if let (Some(matched_rule), Some(session_id)) = (refusal.session, record.session_id.as_deref().filter(|id| !id.is_empty())) {
            self.update_session_record_with_cache(session_id, session_updates(captcha_type, &result, matched_rule.as_ref(), None), false, logger).await;
        }
        Ok(())
    }

    /// The checks of `serverVerifyInteractiveCaptchaSolution` after the record is claimed, up
    /// to the score: the first that refuses, or the score.
    async fn interactive_checks(
        &self,
        kind: Interactive,
        record: &ChallengeRecord,
        request: &ServerVerifyRequest<'_>,
        logger: &Logger,
    ) -> Result<Result<Checked, Refusal>, Thrown> {
        let db: &ProviderDatabase = &self.db;
        let label: &str = log_label(kind);
        let submit_to_verify_ms: f64 =
            record.submitted_at_timestamp.map_or(f64::INFINITY, |submitted| (db.source().now().timestamp_millis() - submitted.timestamp_millis()) as f64);
        if submit_to_verify_ms > request.timeout {
            return Ok(Err(Refusal::new(ResultReason::TimestampTooOld)));
        }
        let recorded_session: Option<&str> = record.client_meta_data.as_ref().and_then(|meta| meta.client_session_id.as_deref());
        if is_client_session_mismatch(request.client_session_id, recorded_session) {
            logger.info(|| {
                LogRecord::msg(format!("Client session mismatch in server {label} verification"))
                    .with_data(json!({ "hasRecordedClientSessionId": recorded_session.is_some_and(|id| !id.is_empty()) }))
            });
            return Ok(Err(Refusal::new(ResultReason::ClientSessionMismatch)));
        }
        let record_ip_info: Option<IpInfoResponse> = record_ip_info(record.ip_info.as_ref());
        let mut session: Option<VerifySession> = match record.session_id.as_deref().filter(|id| !id.is_empty()) {
            Some(session_id) => self.get_session_record_with_origin_fallback(session_id).await?,
            None => None,
        };
        if db.get_user_access_rules_storage().is_ok() {
            match self.check_for_hard_block(&HardBlockRecordView::from(record), record_ip_info.as_ref(), session_head_hash(session.as_ref())).await {
                Ok(Some(rule)) => {
                    logger.info(|| {
                        LogRecord::msg(format!("User blocked by access policy in server {label} verification"))
                            .with_data(json!({ "userAccount": record.user_account, "policy": serde_json::to_value(&rule).unwrap_or(Value::Null) }))
                    });
                    return Ok(Err(Refusal { reason: ResultReason::AccessPolicyBlock.as_str().to_string(), session: Some(Some(describe_matched_rule(&rule))) }));
                }
                Ok(None) => {}
                Err(error) => logger.warn(|| LogRecord::msg(format!("Failed to check user access policies in server {label} verification")).with_data(json!({ "error": error }))),
            }
        }
        let email: Option<&str> = request.email.filter(|email| !email.is_empty());
        if let (Some(email), true) = (email, request.spam_email_domain_check_enabled) {
            if check_spam_email(email, db, self.dns_servers.as_deref(), logger).await {
                let email_domain: &str = email.split('@').nth(1).filter(|domain| !domain.is_empty()).unwrap_or("unknown");
                logger.info(|| LogRecord::msg(format!("Spam email domain detected in server {label} verification")).with_data(json!({ "emailDomain": email_domain })));
                return Ok(Err(Refusal { reason: ResultReason::SpamEmailDomain.as_str().to_string(), session: None }));
            }
        }
        let email_rules = request.spam_filter.as_ref().and_then(SpamFilterView::active_email_rules);
        let max_email_submission_count: Option<f64> = email_rules.and_then(|rules| rules.max_email_submission_count).map(|count| count.get());
        let mut email_normalised: Option<String> = None;
        if let (Some(max), Some(email), true) = (max_email_submission_count, email, request.store_metadata) {
            let normalised: String = normalise_email_for_matching(email);
            if !normalised.is_empty() {
                match db.count_commitments_by_normalised_email(request.dapp, &normalised).await {
                    Ok(prior) if prior as f64 >= max => {
                        logger.info(|| {
                            LogRecord::msg(format!("Email submission count exceeded in server {label} verification"))
                                .with_data(json!({ "priorCount": prior, "maxEmailSubmissionCount": max }))
                        });
                        return Ok(Err(Refusal { reason: ResultReason::SpamEmailCountExceeded.as_str().to_string(), session: None }));
                    }
                    Ok(_) => {}
                    Err(error) => logger.warn(|| {
                        LogRecord::msg(format!("Failed to check email submission count in server {label} verification")).with_data(json!({ "error": crate::legacy_bridge::message(&error) }))
                    }),
                }
            }
            email_normalised = Some(normalised);
        }
        let ip: Option<&str> = request.ip;
        let primary_ip: Option<String> = ip.map(str::to_string).or_else(|| record_ip_info.as_ref().map(ip_of));
        let dns_event: Option<DnsEventAddresses> = session.as_ref().and_then(dns_addresses);
        let enriched: Option<EnrichedDnsEvent> = enrich_dns_event(dns_event.as_ref(), self.ip_info(), primary_ip.as_deref()).await;
        let current_ip_info: Option<IpInfoResponse> = self.current_ip_info(ip).await;
        let check: TrafficCheckResult = self.resolve_traffic_filter_check(record_ip_info.as_ref(), request.traffic_filter.as_ref(), current_ip_info.as_ref(), enriched.as_ref());
        if let Some(reason) = check.blocked {
            logger.info(|| {
                LogRecord::msg(format!("Traffic filter rejected request in {label} verification")).with_data(json!({
                    "ip": ip,
                    "reason": reason.as_str(),
                    "dnsPeerIp": enriched.as_ref().and_then(|event| event.peer_ip.clone()),
                    "dnsResolverIp": enriched.as_ref().and_then(|event| event.resolver_ip.clone()),
                    "dnsPeerAsn": get_ip_info_asn(enriched.as_ref().and_then(|event| event.peer_ip_info.as_ref())),
                    "dnsResolverAsn": get_ip_info_asn(enriched.as_ref().and_then(|event| event.resolver_ip_info.as_ref())),
                    "dnsPathValid": enriched.as_ref().and_then(|event| event.path_valid),
                }))
            });
            return Ok(Err(Refusal::new(reason)));
        }
        if let (true, Some(email)) = (request.store_metadata, email) {
            let normalised: String = email_normalised.unwrap_or_else(|| normalise_email_for_matching(email));
            db.update_interactive_captcha_record(kind, &record.challenge, &doc! { "metadata": { "email": email, "emailNormalised": normalised } }).await?;
        }
        if let Some(ip) = ip.filter(|ip| !ip.is_empty()) {
            let challenge_ip = get_ip_address_from_composite(&record.ip_address).map_err(|error| Thrown::from(JsError::new(error.to_string())))?;
            let client = db.get_client_record(request.dapp).await?;
            let rules: Option<Value> = client.as_ref().and_then(|client| client.settings.as_ref()).and_then(|settings| settings.get("ipValidationRules")).map(bson_json);
            db.update_interactive_captcha_record(kind, &record.challenge, &doc! { "providedIp": get_composite_ip_address(ip).to_document() }).await?;
            if rules.as_ref().and_then(|rules| rules.get("enabled")) == Some(&json!(true)) {
                let rules: Option<IPValidationRules> = rules.and_then(|rules| serde_json::from_value(rules).ok());
                let peer_ip: Option<&str> = enriched.as_ref().and_then(|event| event.peer_ip.as_deref());
                let lookup: ValidationLookup = ValidationLookup(self.ip_info.as_deref());
                let validation: IpCheck = deep_validate_ip_address(ip, &challenge_ip, logger, &lookup, rules.as_ref(), peer_ip).await;
                if !validation.is_valid {
                    logger.error(|| {
                        LogRecord::msg(format!("IP validation failed for {label} captcha")).with_data(json!({
                            "ip": ip,
                            "challengeIp": challenge_ip.address(),
                            "error": validation.error_message,
                            "distanceKm": validation.distance_km,
                        }))
                    });
                    return Ok(Err(Refusal::new(ResultReason::FailedIpValidation)));
                }
            }
        }
        let Some(verify_session) = session.as_mut() else {
            return Ok(Ok(Checked { score: None, session, enriched }));
        };
        let dns_asymmetry: f64 = compute_dns_asymmetry(enriched.as_ref(), record_ip_info.as_ref(), request.traffic_filter.as_ref());
        if dns_asymmetry > 0.0 {
            verify_session.set_dns_asymmetry(dns_asymmetry);
        }
        let score: f64 = compute_frictionless_score(&verify_session.record.score_components);
        logger.info(|| {
            LogRecord::default().with_data(json!({
                "scoreComponents": serde_json::to_value(&verify_session.record.score_components).unwrap_or(Value::Null),
                "score": score,
                "dnsPeerAsn": get_ip_info_asn(enriched.as_ref().and_then(|event| event.peer_ip_info.as_ref())),
                "dnsResolverAsn": get_ip_info_asn(enriched.as_ref().and_then(|event| event.resolver_ip_info.as_ref())),
            }))
        });
        Ok(Ok(Checked { score: Some(score), session, enriched }))
    }
}

/// `serverVerifyInteractiveCaptchaSolution`, for puzzle, icon-order and audio: as the PoW
/// verify, but each refusal is written as it is found, the site's email rules are not
/// applied, and the answer names no reason.
pub async fn server_verify_interactive_captcha_solution(
    services: &VerifyServices,
    kind: Interactive,
    request: &ServerVerifyRequest<'_>,
    logger: &Logger,
) -> Result<VerifyOutcome, Thrown> {
    let mut bindings: LogObject = LogObject::new();
    bindings.insert("challenge".to_string(), json!(request.challenge));
    bindings.insert("dappAccount".to_string(), json!(request.dapp));
    let logger: Logger = logger.with(&bindings, None);
    let db: &ProviderDatabase = &services.db;
    let Some((record, record_document)) = db.get_interactive_captcha_record_for_verify(kind, request.challenge).await? else {
        logger.debug(|| LogRecord::msg(format!("No record of this challenge: {}", request.challenge)));
        return Ok(VerifyOutcome { verified: false, score: None, reason: None, session_id: None, hostname: None });
    };
    let not_verified: VerifyOutcome = VerifyOutcome { verified: false, score: None, reason: None, session_id: record.session_id.clone(), hostname: None };
    if record.result.status != CaptchaStatus::Approved || record.server_checked == Some(true) {
        return Ok(not_verified);
    }
    if request.dapp != record.dapp_account {
        return Err(solution_not_found("PROV-72", INTERACTIVE_FUNC_NAME, request.dapp, &record.dapp_account));
    }
    if !db.mark_interactive_captcha_record_checked(kind, &record.challenge).await? {
        return Ok(not_verified);
    }
    let checked: Checked = match services.interactive_checks(kind, &record, request, &logger).await? {
        Ok(checked) => checked,
        Err(refusal) => {
            services.disapprove_verification(kind, &record, refusal, &logger).await?;
            return Ok(not_verified);
        }
    };
    let score: Option<f64> = checked.score;
    let captcha_type: CaptchaType = captcha_type_of(kind);
    let label: &str = log_label(kind);
    let session_stored: Option<&Map<String, Value>> = checked.session.as_ref().map(|session| &session.stored);
    let stored_record: Map<String, Value> = stored_json(&record_document);
    let mut shadow_rules: Option<Vec<Value>> = None;
    match interactive_event_fields(kind, &stored_record) {
        Err(message) => logger.error(|| {
            LogRecord::msg(format!("Failed to run decision machine in server {label} verification")).with_err(prosopo_logger::ErrorObject::new("TypeError", message))
        }),
        Ok(event_fields) => {
            let mut input: Map<String, Value> = decision_machine_input(&DecisionInputSources {
                record: &stored_record,
                session: session_stored,
                captcha_type,
                dns_event: checked.enriched.as_ref(),
                score,
                event_fields,
                traffic_filter: request.stored_setting("trafficFilter"),
                site_profile: request.stored_setting("siteProfile"),
                detection_rule_actions: request.stored_setting("detectionRuleActions"),
            });
            match services.read_decision_machine_requirements(&record, captcha_type, &logger).await {
                Some(requirements) => {
                    input.extend(requirements);
                    let decision: DecisionOutput = services.decisions.decide(input, &logger).await;
                    shadow_rules = merge_shadow_rules(session_stored.and_then(|session| session.get("shadowRules")), decision.shadow_rules.as_deref());
                    if decision.decision == DecisionMachineDecision::Deny {
                        logger.info(|| {
                            let mut data: Map<String, Value> = decision_log_data(&decision);
                            data.shift_insert(0, "userAccount".to_string(), json!(record.user_account));
                            LogRecord::msg(format!("Decision machine denied {label} captcha in server verification")).with_data(Value::Object(data))
                        });
                        let refusal: Refusal = Refusal { reason: denied_reason(&decision), session: Some(None) };
                        services.disapprove_verification(kind, &record, refusal, &logger).await?;
                        return Ok(not_verified);
                    }
                    logger.debug(|| LogRecord::msg(format!("Decision machine allowed {label} captcha")).with_data(Value::Object(decision_log_data(&decision))));
                }
                None => logger.error(|| {
                    LogRecord::msg(format!("Failed to run decision machine in server {label} verification")).with_err("the record's IP address does not read as one")
                }),
            }
        }
    }
    if let Some(session_id) = record.session_id.as_deref().filter(|id| !id.is_empty()) {
        let approved: StoredResult = StoredResult::new(CaptchaStatus::Approved, None);
        services.update_session_record_with_cache(session_id, session_updates(captcha_type, &approved, None, shadow_rules.as_deref()), false, &logger).await;
    }
    let hostname: Option<String> = solved_on_hostname(session_current_url(checked.session.as_ref()), record.headers.as_ref());
    Ok(VerifyOutcome {
        verified: true,
        score: finite(score),
        reason: None,
        session_id: record.session_id.filter(|id| !id.is_empty()),
        hostname,
    })
}

/// What `verifyImageCaptchaSolution` answers: the outcome, its status (a translation key, or
/// the stored reason), and the commitment it was about.
#[derive(Debug, Clone, PartialEq)]
pub struct ImageVerifyOutcome {
    pub outcome: VerifyOutcome,
    pub status: String,
    pub commitment_id: Option<String>,
}

/// What image verification is asked beyond the shared request.
pub struct ImageVerifyRequest<'a> {
    pub shared: ServerVerifyRequest<'a>,
    /// The token's user, which the commitment must belong to as well as the site.
    pub user: &'a str,
    pub commitment_id: Option<&'a str>,
    pub max_verified_time: Option<f64>,
    /// `captchaTimeouts.image.verifiedTimeout`, which caps the site server's window.
    pub image_verified_timeout: Option<f64>,
    pub disallow_web_view: Option<bool>,
}

fn image_not_verified(status: &str, session_id: Option<&String>) -> ImageVerifyOutcome {
    ImageVerifyOutcome {
        outcome: VerifyOutcome { verified: false, score: None, reason: None, session_id: session_id.filter(|id| !id.is_empty()).cloned(), hostname: None },
        status: status.to_string(),
        commitment_id: None,
    }
}

/// `verifyImageCaptchaSolution`: whether the token's commitment is a solved, unused image
/// challenge that passes the site's checks. Unlike the other types the commitment's own result
/// decides, a refusal found after the IP check is written to the session only, and the answer's
/// status is the reason.
pub async fn verify_image_captcha_solution(services: &VerifyServices, request: &ImageVerifyRequest<'_>, logger: &Logger) -> Result<ImageVerifyOutcome, Thrown> {
    let shared: &ServerVerifyRequest = &request.shared;
    let mut bindings: LogObject = LogObject::new();
    bindings.insert("commitmentId".to_string(), json!(request.commitment_id));
    bindings.insert("dapp".to_string(), json!(shared.dapp));
    let logger: Logger = logger.with(&bindings, None);
    let db: &ProviderDatabase = &services.db;
    let Some(commitment_id) = request.commitment_id.filter(|id| !id.is_empty()) else {
        logger.debug(|| LogRecord::msg("Not verified - token carried no commitmentId"));
        return Ok(image_not_verified("API.USER_NOT_VERIFIED_NO_SOLUTION", None));
    };
    let Some((solution, solution_document)) = db.get_dapp_user_commitment_for_verify(commitment_id).await? else {
        logger.debug(|| LogRecord::msg("Not verified - no solution found"));
        return Ok(image_not_verified("API.USER_NOT_VERIFIED_NO_SOLUTION", None));
    };
    let belongs_to_caller: bool = solution.dapp_account == shared.dapp && solution.user_account == request.user;
    let already_verified = || {
        if belongs_to_caller {
            image_not_verified("API.USER_ALREADY_VERIFIED", solution.session_id.as_ref())
        } else {
            image_not_verified("API.USER_NOT_VERIFIED_NO_SOLUTION", None)
        }
    };
    if solution.server_checked == Some(true) || db.mark_dapp_user_commitments_checked(std::slice::from_ref(&solution.id)).await? == 0 {
        return Ok(already_verified());
    }
    if !belongs_to_caller {
        logger.debug(|| {
            LogRecord::msg("Not verified - commitment belongs to another site or user").with_data(json!({
                "commitmentDapp": solution.dapp_account,
                "commitmentUser": solution.user_account,
                "user": request.user,
            }))
        });
        return Ok(image_not_verified("API.USER_NOT_VERIFIED_NO_SOLUTION", None));
    }
    if solution.result.status == CaptchaStatus::Disapproved {
        let status: &str = solution.result.reason.as_deref().filter(|reason| !reason.is_empty()).unwrap_or("API.USER_NOT_VERIFIED");
        return Ok(image_not_verified(status, solution.session_id.as_ref()));
    }
    let max_verified_time: f64 =
        crate::util::js_min(request.max_verified_time.filter(|time| *time != 0.0 && !time.is_nan()).unwrap_or(60_000.0), request.image_verified_timeout.unwrap_or(f64::INFINITY));
    let since_completion: f64 =
        solution.submitted_at_timestamp.map_or(f64::INFINITY, |submitted| (db.source().now().timestamp_millis() - submitted.timestamp_millis()) as f64);
    if since_completion > max_verified_time {
        logger.debug(|| LogRecord::msg("Not verified - timed out"));
        return Ok(image_not_verified("API.USER_NOT_VERIFIED_TIME_EXPIRED", solution.session_id.as_ref()));
    }

    let mut result_update: Option<StoredResult> = None;
    let mut fail_status: Option<String> = None;
    let mut matched_rule: Option<MatchedAccessRule> = None;
    let fail = |reason: &str, result: &mut Option<StoredResult>| {
        *result = Some(StoredResult::new(CaptchaStatus::Disapproved, Some(reason)));
        Some(reason.to_string())
    };

    let recorded_session: Option<&str> = solution.client_meta_data.as_ref().and_then(|meta| meta.client_session_id.as_deref());
    if is_client_session_mismatch(shared.client_session_id, recorded_session) {
        logger.info(|| {
            LogRecord::msg("Client session mismatch in server image verification")
                .with_data(json!({ "hasRecordedClientSessionId": recorded_session.is_some_and(|id| !id.is_empty()) }))
        });
        fail_status = fail(ResultReason::ClientSessionMismatch.as_str(), &mut result_update);
    }
    let record_ip_info: Option<IpInfoResponse> = record_ip_info(solution.ip_info.as_ref());
    let mut session: Option<VerifySession> = match solution.session_id.as_deref().filter(|id| !id.is_empty()) {
        Some(session_id) => services.get_session_record_with_origin_fallback(session_id).await?,
        None => None,
    };
    if fail_status.is_none() && db.get_user_access_rules_storage().is_ok() {
        match services.check_for_hard_block(&HardBlockRecordView::from(&solution), record_ip_info.as_ref(), session_head_hash(session.as_ref())).await {
            Ok(Some(rule)) => {
                logger.info(|| {
                    LogRecord::msg("User blocked by access policy in server image verification").with_data(json!({
                        "userAccount": solution.user_account,
                        "dappAccount": solution.dapp_account,
                        "policy": serde_json::to_value(&rule).unwrap_or(Value::Null),
                    }))
                });
                fail_status = fail(ResultReason::AccessPolicyBlock.as_str(), &mut result_update);
                matched_rule = Some(describe_matched_rule(&rule));
            }
            Ok(None) => {}
            Err(error) => logger.warn(|| LogRecord::msg("Failed to check user access policies in server image verification").with_data(json!({ "error": error }))),
        }
    }
    let email: Option<&str> = shared.email.filter(|email| !email.is_empty());
    if let (None, Some(email), true) = (&fail_status, email, shared.spam_email_domain_check_enabled) {
        if check_spam_email(email, db, services.dns_servers.as_deref(), &logger).await {
            let email_domain: &str = email.split('@').nth(1).filter(|domain| !domain.is_empty()).unwrap_or("unknown");
            logger.info(|| LogRecord::msg("Spam email domain detected in server image verification").with_data(json!({ "emailDomain": email_domain })));
            fail_status = fail(ResultReason::SpamEmailDomain.as_str(), &mut result_update);
        }
    }
    let email_rules = shared.spam_filter.as_ref().and_then(SpamFilterView::active_email_rules);
    if let (None, Some(rules), Some(email)) = (&fail_status, email_rules, email) {
        if let Some(spam) = evaluate_email_spam_rules(Some(email), Some(rules), Some(&logger)) {
            logger.info(|| LogRecord::msg("Spam filter rejected email in image verification").with_data(json!({ "reason": spam.reason.as_str() })));
            fail_status = fail(ResultReason::SpamEmailRule.as_str(), &mut result_update);
        }
    }
    let max_email_submission_count: Option<f64> = email_rules.and_then(|rules| rules.max_email_submission_count).map(|count| count.get());
    let mut email_normalised: Option<String> = None;
    if let (None, Some(max), Some(email), true) = (&fail_status, max_email_submission_count, email, shared.store_metadata) {
        let normalised: String = normalise_email_for_matching(email);
        if !normalised.is_empty() {
            match db.count_commitments_by_normalised_email(shared.dapp, &normalised).await {
                Ok(prior) if prior as f64 >= max => {
                    logger.info(|| {
                        LogRecord::msg("Email submission count exceeded in image verification").with_data(json!({ "priorCount": prior, "maxEmailSubmissionCount": max }))
                    });
                    fail_status = fail(ResultReason::SpamEmailCountExceeded.as_str(), &mut result_update);
                }
                Ok(_) => {}
                Err(error) => {
                    logger.warn(|| LogRecord::msg("Failed to check email submission count in image verification").with_data(json!({ "error": crate::legacy_bridge::message(&error) })))
                }
            }
        }
        email_normalised = Some(normalised);
    }

    let ip: Option<&str> = shared.ip;
    let primary_ip: Option<String> = ip.map(str::to_string).or_else(|| record_ip_info.as_ref().map(ip_of));
    let dns_event: Option<DnsEventAddresses> = session.as_ref().and_then(dns_addresses);
    let enriched: Option<EnrichedDnsEvent> = enrich_dns_event(dns_event.as_ref(), services.ip_info(), primary_ip.as_deref()).await;
    if fail_status.is_none() {
        let current_ip_info: Option<IpInfoResponse> = services.current_ip_info(ip).await;
        let check: TrafficCheckResult = services.resolve_traffic_filter_check(record_ip_info.as_ref(), shared.traffic_filter.as_ref(), current_ip_info.as_ref(), enriched.as_ref());
        if let Some(reason) = check.blocked {
            logger.info(|| {
                LogRecord::msg("Traffic filter rejected request").with_data(json!({
                    "ip": ip,
                    "reason": reason.as_str(),
                    "dnsPeerIp": enriched.as_ref().and_then(|event| event.peer_ip.clone()),
                    "dnsResolverIp": enriched.as_ref().and_then(|event| event.resolver_ip.clone()),
                    "dnsPeerAsn": get_ip_info_asn(enriched.as_ref().and_then(|event| event.peer_ip_info.as_ref())),
                    "dnsResolverAsn": get_ip_info_asn(enriched.as_ref().and_then(|event| event.resolver_ip_info.as_ref())),
                    "dnsPathValid": enriched.as_ref().and_then(|event| event.path_valid),
                }))
            });
            fail_status = fail(reason.as_str(), &mut result_update);
        }
    }

    let metadata: Option<Document> = match (shared.store_metadata, email) {
        (true, Some(email)) => Some(doc! { "email": email, "emailNormalised": email_normalised.unwrap_or_else(|| normalise_email_for_matching(email)) }),
        _ => None,
    };
    let mut provided_ip: Option<Document> = None;
    if let Some(ip) = ip.filter(|ip| !ip.is_empty()) {
        let solution_ip = get_ip_address_from_composite(&solution.ip_address).map_err(|error| Thrown::from(JsError::new(error.to_string())))?;
        let client = db.get_client_record(shared.dapp).await?;
        let rules: Option<Value> = client.as_ref().and_then(|client| client.settings.as_ref()).and_then(|settings| settings.get("ipValidationRules")).map(bson_json);
        provided_ip = Some(get_composite_ip_address(ip).to_document());
        if fail_status.is_none() && rules.as_ref().and_then(|rules| rules.get("enabled")) == Some(&json!(true)) {
            let rules: Option<IPValidationRules> = rules.and_then(|rules| serde_json::from_value(rules).ok());
            let peer_ip: Option<&str> = enriched.as_ref().and_then(|event| event.peer_ip.as_deref());
            let lookup: ValidationLookup = ValidationLookup(services.ip_info.as_deref());
            let validation: IpCheck = deep_validate_ip_address(ip, &solution_ip, &logger, &lookup, rules.as_ref(), peer_ip).await;
            if !validation.is_valid {
                logger.error(|| {
                    LogRecord::msg("IP validation failed for image captcha").with_data(json!({
                        "ip": ip,
                        "solutionIp": solution_ip.address(),
                        "error": validation.error_message,
                        "distanceKm": validation.distance_km,
                    }))
                });
                fail_status = Some(ResultReason::FailedIpValidation.as_str().to_string());
            }
        }
    }

    let approved_solution: bool = solution.result.status == CaptchaStatus::Approved;
    let mut is_approved: bool = fail_status.is_none() && approved_solution;
    let mut failure_status: String = fail_status.clone().unwrap_or_else(|| ResultReason::UserNotVerified.as_str().to_string());
    if let (None, true, Some(counters)) = (&fail_status, approved_solution, services.usage_counters()) {
        let increments = build_all_window_increments(
            CounterKind::Solved,
            CounterCaptchaType::Type(CaptchaType::Image),
            ip.unwrap_or_default(),
            &solution.user_account,
            enriched.as_ref().and_then(|event| event.peer_ip.as_deref()),
            None,
        );
        counters.incr_many_async(&solution.dapp_account, increments);
    }

    let mut score: Option<f64> = None;
    if let Some(session) = session.as_mut() {
        let dns_asymmetry: f64 = compute_dns_asymmetry(enriched.as_ref(), record_ip_info.as_ref(), shared.traffic_filter.as_ref());
        if dns_asymmetry > 0.0 {
            session.set_dns_asymmetry(dns_asymmetry);
        }
        let computed: f64 = compute_frictionless_score(&session.record.score_components);
        logger.info(|| {
            LogRecord::default().with_data(json!({
                "scoreComponents": serde_json::to_value(&session.record.score_components).unwrap_or(Value::Null),
                "score": computed,
                "dnsPeerAsn": get_ip_info_asn(enriched.as_ref().and_then(|event| event.peer_ip_info.as_ref())),
                "dnsResolverAsn": get_ip_info_asn(enriched.as_ref().and_then(|event| event.resolver_ip_info.as_ref())),
            }))
        });
        score = Some(computed);
        let web_view: bool = session.record.web_view || session.record.score_components.web_view.unwrap_or(0.0) > 0.0;
        if fail_status.is_none() && request.disallow_web_view == Some(true) && web_view {
            logger.info(|| LogRecord::msg("Disallowing webview access - user not verified"));
            result_update = Some(StoredResult::new(CaptchaStatus::Disapproved, Some(ResultReason::DisallowedWebview.as_str())));
            is_approved = false;
            failure_status = ResultReason::DisallowedWebview.as_str().to_string();
        }
    }
    let mut shadow_rules: Option<Vec<Value>> = None;
    if is_approved {
        let stored_solution: Map<String, Value> = stored_json(&solution_document);
        let input: Map<String, Value> = decision_machine_input(&DecisionInputSources {
            record: &stored_solution,
            session: session.as_ref().map(|session| &session.stored),
            captcha_type: CaptchaType::Image,
            dns_event: enriched.as_ref(),
            score,
            event_fields: Map::new(),
            traffic_filter: shared.stored_setting("trafficFilter"),
            site_profile: None,
            detection_rule_actions: shared.stored_setting("detectionRuleActions"),
        });
        let decision: DecisionOutput = services.decisions.decide(input, &logger).await;
        shadow_rules = merge_shadow_rules(session.as_ref().and_then(|session| session.stored.get("shadowRules")), decision.shadow_rules.as_deref());
        if decision.decision == DecisionMachineDecision::Deny {
            let reason: String = denied_reason(&decision);
            logger.info(|| LogRecord::msg("Decision machine denied user verification").with_data(json!({ "reason": decision.reason })));
            result_update = Some(StoredResult::new(CaptchaStatus::Disapproved, Some(&reason)));
            is_approved = false;
            failure_status = reason;
        }
    }

    let mut side_updates: Document = Document::new();
    if let Some(provided_ip) = provided_ip {
        side_updates.insert("providedIp", provided_ip);
    }
    if let Some(metadata) = metadata {
        side_updates.insert("metadata", metadata);
    }
    let final_result: StoredResult = if is_approved {
        StoredResult::new(CaptchaStatus::Approved, None)
    } else {
        result_update.clone().unwrap_or_else(|| StoredResult::new(CaptchaStatus::Disapproved, Some(&failure_status)))
    };
    let session_write = async {
        if let Some(session_id) = solution.session_id.as_deref().filter(|id| !id.is_empty()) {
            services
                .update_session_record_with_cache(session_id, session_updates(CaptchaType::Image, &final_result, matched_rule.as_ref(), shadow_rules.as_deref()), true, &logger)
                .await;
        }
    };
    let verdict: Option<ImageVerdict<'_>> = if is_approved { Some(ImageVerdict::Approve) } else { result_update.as_ref().map(|result| ImageVerdict::Disapprove(result.reason.as_deref())) };
    let commitment_writes = write_image_verdict(db, &solution.id, commitment_id, &side_updates, verdict);
    let (commitment, ()) = futures_util::join!(commitment_writes, session_write);
    commitment?;

    let hostname: Option<String> = if is_approved { solved_on_hostname(session_current_url(session.as_ref()), solution.headers.as_ref()) } else { None };
    Ok(ImageVerifyOutcome {
        outcome: VerifyOutcome {
            verified: is_approved,
            score: finite(score),
            reason: None,
            session_id: solution.session_id.clone().filter(|id| !id.is_empty()),
            hostname,
        },
        status: if is_approved { ResultReason::UserVerified.as_str().to_string() } else { failure_status },
        commitment_id: Some(solution.id.clone()),
    })
}

/// The verdict a server verification writes to an image commitment.
#[derive(Debug, Clone, Copy)]
pub enum ImageVerdict<'a> {
    Approve,
    Disapprove(Option<&'a str>),
}

/// serverVerifyImage's commitment writes: the side fields (`providedIp`, `metadata`), then the
/// verdict. The side update lands before
/// the verdict, whose write streams the record to mongo1 as it reads once applied, so that copy
/// carries the side fields; the TS issues the side update first.
pub async fn write_image_verdict(db: &ProviderDatabase, solution_id: &str, commitment_id: &str, side_updates: &Document, verdict: Option<ImageVerdict<'_>>) -> Result<(), Thrown> {
    let side: Result<(), Thrown> = if side_updates.is_empty() { Ok(()) } else { db.update_dapp_user_commitment(solution_id, side_updates).await };
    let result: Result<(), Thrown> = match verdict {
        Some(ImageVerdict::Approve) => db.approve_dapp_user_commitment(commitment_id, None).await,
        Some(ImageVerdict::Disapprove(reason)) => db.disapprove_dapp_user_commitment(commitment_id, reason, None).await,
        None => Ok(()),
    };
    side.and(result)
}

/// What `verifyAuthenticatedSession` answers: the verdict, its status (a translation key, sent
/// untranslated) and, when verified, the solving page's host.
#[derive(Debug, Clone, PartialEq)]
pub struct AuthenticatedOutcome {
    pub verified: bool,
    pub status: &'static str,
    pub hostname: Option<String>,
}

fn authenticated_refusal(status: &'static str) -> AuthenticatedOutcome {
    AuthenticatedOutcome { verified: false, status, hostname: None }
}

/// `verifyAuthenticatedSession`: a Web Bot Auth session verifies once, for the site it was
/// issued to, and, when the site validates IPs, from the IP it was issued to.
#[allow(clippy::too_many_arguments)]
pub async fn verify_authenticated_session(
    services: &VerifyServices,
    session_id: &str,
    site_key: &str,
    user_account: &str,
    ip: Option<&str>,
    client_session_id: Option<&str>,
    ip_validation_rules: Option<&Value>,
    logger: &Logger,
) -> Result<AuthenticatedOutcome, Thrown> {
    let Some(session) = services.db.get_session_record_by_session_id(session_id).await? else {
        return Ok(authenticated_refusal("API.USER_NOT_VERIFIED_NO_SOLUTION"));
    };
    if session.captcha_type != CaptchaType::Authenticated {
        return Ok(authenticated_refusal("API.INCORRECT_CAPTCHA_TYPE"));
    }
    // An Allow rule on one site mints these sessions, so honouring one for another site would
    // let any customer pass every other customer's check.
    if session.site_key.as_deref() != Some(site_key) {
        logger.warn(|| {
            let mut data: Map<String, Value> = Map::new();
            data.insert("sessionId".to_string(), json!(session_id));
            data.insert("siteKey".to_string(), json!(site_key));
            if let Some(session_site_key) = session.site_key.as_deref() {
                data.insert("sessionSiteKey".to_string(), json!(session_site_key));
            }
            LogRecord::msg("Authenticated session was issued for a different site key").with_data(Value::Object(data))
        });
        services.db.record_rejected_verify_site_key(session_id, site_key).await?;
        return Ok(authenticated_refusal("API.USER_NOT_VERIFIED_NO_SOLUTION"));
    }
    if session.server_checked == Some(true) {
        return Ok(authenticated_refusal("API.USER_ALREADY_VERIFIED"));
    }
    // The token's own timestamp is not signed by the provider, so age is measured from when this
    // provider minted the session.
    let session_age_ms: i64 = services.db.source().now().timestamp_millis() - session.created_at.timestamp_millis();
    if !(0..=DEFAULT_AUTHENTICATED_SESSION_VERIFIED_TIMEOUT as i64).contains(&session_age_ms) {
        logger.info(|| LogRecord::msg("Authenticated session too old to verify").with_data(json!({ "sessionId": session_id, "sessionAgeMs": session_age_ms })));
        return Ok(authenticated_refusal("API.TIMESTAMP_TOO_OLD"));
    }
    if let (Some(ip), true) = (ip.filter(|ip| !ip.is_empty()), ip_validation_rules.and_then(|rules| rules.get("enabled")) == Some(&json!(true))) {
        let challenge_ip = get_ip_address_from_composite(&session.ip_address).map_err(|error| Thrown::from(JsError::new(error.to_string())))?;
        let rules: Option<IPValidationRules> = ip_validation_rules.and_then(|rules| serde_json::from_value(rules.clone()).ok());
        let lookup: ValidationLookup = ValidationLookup(services.ip_info.as_deref());
        let validation: IpCheck = deep_validate_ip_address(ip, &challenge_ip, &services.logger, &lookup, rules.as_ref(), None).await;
        if !validation.is_valid {
            logger.info(|| {
                LogRecord::msg("IP validation failed for authenticated session").with_data(json!({ "sessionId": session_id, "ip": ip, "error": validation.error_message }))
            });
            return Ok(authenticated_refusal("API.FAILED_IP_VALIDATION"));
        }
    }
    let recorded: Option<&str> = session.client_meta_data.as_ref().and_then(|meta| meta.client_session_id.as_deref());
    if is_client_session_mismatch(client_session_id, recorded) {
        return Ok(authenticated_refusal("API.CLIENT_SESSION_MISMATCH"));
    }
    if !services.db.claim_session_server_check(session_id, site_key).await? {
        return Ok(authenticated_refusal("API.USER_ALREADY_VERIFIED"));
    }
    if services.db.get_user_access_rules_storage().is_ok() && authenticated_session_blocked_at_verify(services, &session, site_key, user_account, logger).await {
        return Ok(authenticated_refusal("API.ACCESS_POLICY_BLOCK"));
    }
    let headers: Option<Bson> = session.headers.clone().map(Bson::Document);
    let hostname: Option<String> = solved_on_hostname(session.current_url.as_deref(), headers.as_ref());
    Ok(AuthenticatedOutcome { verified: true, status: "API.USER_VERIFIED", hostname })
}

/// `blockedAtVerify`: the block-at-verify (`deferToVerify`) rules the other token types run in
/// their server verify. An authenticated session stores no JA4, so rules scoped to one cannot
/// match here. A failed rule lookup lets the session through, as it does for the other types.
async fn authenticated_session_blocked_at_verify(services: &VerifyServices, session: &Session, site_key: &str, user_account: &str, logger: &Logger) -> bool {
    let headers: Bson = Bson::Document(session.headers.clone().unwrap_or_default());
    let record: HardBlockRecordView<'_> = HardBlockRecordView {
        dapp_account: site_key,
        user_account,
        ip_address: &session.ip_address,
        ja4: Some(""),
        session_id: Some(&session.session_id),
        headers: Some(&headers),
        coords: None,
    };
    let ip_info: Option<IpInfoResponse> = record_ip_info(session.ip_info.as_ref());
    let rule: AccessRule = match services.check_for_hard_block(&record, ip_info.as_ref(), Some(&session.decrypted_head_hash)).await {
        Ok(Some(rule)) => rule,
        Ok(None) => return false,
        Err(error) => {
            logger.warn(|| LogRecord::msg("Failed to check user access policies in authenticated session verification").with_data(json!({ "error": error })));
            return false;
        }
    };
    logger.info(|| {
        LogRecord::msg("Authenticated session blocked by access policy at verify")
            .with_data(json!({ "sessionId": session.session_id, "policy": serde_json::to_value(&rule).unwrap_or(Value::Null) }))
    });
    record_authenticated_access_policy_block(services, &session.session_id, &rule, logger).await;
    true
}

/// The block on the session: disapproved, blocked, and the rule that matched.
async fn record_authenticated_access_policy_block(services: &VerifyServices, session_id: &str, rule: &AccessRule, logger: &Logger) {
    let result: StoredResult = StoredResult::new(CaptchaStatus::Disapproved, Some(ResultReason::AccessPolicyBlock.as_str()));
    let matched: MatchedAccessRule = describe_matched_rule(rule);
    let mut cached: Map<String, Value> = Map::new();
    let mut stored: Document = Document::new();
    cached.insert("result".to_string(), result_json(&result));
    stored.insert("result", result.to_document());
    cached.insert("blocked".to_string(), json!(true));
    stored.insert("blocked", true);
    cached.insert("matchedRule".to_string(), serde_json::to_value(&matched).unwrap_or(Value::Null));
    stored.insert("matchedRule", bson::serialize_to_bson(&matched).unwrap_or(Bson::Null));
    services.update_session_record_with_cache(session_id, (cached, stored), false, logger).await;
}

fn ip_of(info: &IpInfoResponse) -> String {
    match info {
        IpInfoResponse::Valid(info) => info.ip.clone().unwrap_or_default(),
        IpInfoResponse::Invalid(error) => error.ip.clone(),
    }
}

/// `canClientSeeScore`.
pub fn can_client_see_score(tier: Tier, score: Option<f64>) -> bool {
    score.is_some() && tier != Tier::Free
}

/// `resolveSiteverifyPolicy(settings?.siteverify)`, as the verify answer carries it.
pub fn siteverify_policy(settings: Option<&Value>) -> Value {
    let stored: Option<SiteverifySettings> = settings.and_then(|settings| settings.get("siteverify")).filter(|value| value.is_object()).and_then(|value| serde_json::from_value(value.clone()).ok());
    serde_json::to_value(resolve_siteverify_policy(stored.as_ref())).unwrap_or(Value::Null)
}

/// `getVerificationResponse`: the localised status, the verdict, the score and the failure
/// reason where the tier allows, the session id, the solving page's host when verified, and the
/// site's siteverify policy.
pub fn get_verification_response(outcome: &VerifyOutcome, tier: Tier, status: String, settings: Option<&Value>) -> Value {
    let mut out: Map<String, Value> = Map::new();
    out.insert("status".to_string(), json!(status));
    out.insert("verified".to_string(), json!(outcome.verified));
    if let (true, Some(score)) = (can_client_see_score(tier, outcome.score), outcome.score) {
        out.insert("score".to_string(), json!(score));
    }
    if let (false, true, Some(reason)) = (outcome.verified, tier != Tier::Free, outcome.reason.as_ref().filter(|reason| !reason.is_empty())) {
        out.insert("reason".to_string(), json!(reason));
    }
    if let Some(session_id) = outcome.session_id.as_ref().filter(|id| !id.is_empty()) {
        out.insert("sessionId".to_string(), json!(session_id));
    }
    if let (true, Some(hostname)) = (outcome.verified, outcome.hostname.as_ref().filter(|hostname| !hostname.is_empty())) {
        out.insert("hostname".to_string(), json!(hostname));
    }
    out.insert("siteverifyPolicy".to_string(), siteverify_policy(settings));
    Value::Object(out)
}

#[cfg(test)]
mod tests {
    //! `verifyAuthenticatedSession`'s site key check, from frictionlessTasks.unit.test.ts, over
    //! an in-memory session collection that records the updates sent to it.
    use super::*;
    use crate::api::block::HardBlockVerdictCache;
    use crate::tasks::decision::RunnerLimits;
    use bson::DateTime;
    use prosopo_database::operation::{Executor, Operation, Reply, ReplyFuture};
    use prosopo_database::source::SystemSource;
    use prosopo_logger::{get_logger, LogLevel};
    use std::sync::Mutex;
    use std::time::Duration;

    const SITE_KEY: &str = "5C7bfXYwachNuvmasEFtWi9BMS41uBvo6KpYHVSQmad4nWzw";
    const OTHER_SITE_KEY: &str = "5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty";

    struct Sessions {
        stored: Document,
        updates: Mutex<Vec<Document>>,
    }

    /// What the updates sent wrote: the site that claimed the session, and the sites refused.
    #[derive(Debug, PartialEq)]
    struct Written {
        server_checked_site_key: Option<String>,
        rejected_verify_site_keys: Vec<String>,
    }

    fn written(updates: &[Document]) -> Written {
        let operator = |update: &Document, operator: &str, key: &str| -> Option<String> {
            update.get_document(operator).ok().and_then(|fields| fields.get_str(key).ok()).map(str::to_string)
        };
        Written {
            server_checked_site_key: updates.iter().find_map(|update| operator(update, "$set", "serverCheckedSiteKey")),
            rejected_verify_site_keys: updates.iter().filter_map(|update| operator(update, "$addToSet", "rejectedVerifySiteKeys")).collect(),
        }
    }

    impl Executor for Sessions {
        fn send(&self, operation: Operation) -> ReplyFuture<'_> {
            let reply: Reply = match operation {
                Operation::Find { .. } => Reply::Documents(vec![self.stored.clone()]),
                Operation::Update { statements, .. } => {
                    let sent = statements.into_iter().map(|statement| statement.u.as_document().cloned().expect("an update document"));
                    self.updates.lock().expect("unpoisoned").extend(sent);
                    Reply::Update { matched: 1, modified: 1, upserted: 0 }
                }
                _ => Reply::Documents(Vec::new()),
            };
            Box::pin(async move { Ok(reply) })
        }
    }

    fn authenticated_session(site_key: Option<&str>, age_ms: i64) -> Document {
        let mut stored: Document = doc! {
            "sessionId": "session",
            "createdAt": DateTime::from_millis(DateTime::now().timestamp_millis() - age_ms),
            "token": "token",
            "score": 0.0,
            "threshold": 0.5,
            "scoreComponents": { "baseScore": 0.0 },
            "ipAddress": { "lower": 2_130_706_433_i64, "type": "v4" },
            "captchaType": CaptchaType::Authenticated.as_str(),
            "webView": false,
            "iFrame": false,
            "decryptedHeadHash": "",
        };
        if let Some(site_key) = site_key {
            stored.insert("siteKey", site_key);
        }
        stored
    }

    fn services(sessions: Arc<Sessions>) -> VerifyServices {
        let logger: Logger = get_logger(LogLevel::Error, "test");
        let db: Arc<ProviderDatabase> = Arc::new(ProviderDatabase::new(sessions, Arc::new(SystemSource), logger.clone()));
        let limits: RunnerLimits = RunnerLimits { exec_timeout: Duration::from_secs(2), load_timeout_ms: 1000, cache_ttl: Duration::from_secs(300), wasm_max_pages: 1024 };
        VerifyServices {
            decisions: Arc::new(DecisionMachineRunner::new(db.clone(), None, limits)),
            db,
            write_queue: OnceLock::new(),
            usage_counters: OnceLock::new(),
            logger,
            ip_info: None,
            verdict_cache: Arc::new(HardBlockVerdictCache::new(1000.0, 10)),
            dns_servers: None,
        }
    }

    const USER: &str = "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY";

    async fn verify_aged(session_site_key: Option<&str>, site_key: &str, age_ms: i64) -> (AuthenticatedOutcome, Written) {
        let sessions: Arc<Sessions> = Arc::new(Sessions { stored: authenticated_session(session_site_key, age_ms), updates: Mutex::new(Vec::new()) });
        let services: VerifyServices = services(sessions.clone());
        let logger: Logger = services.logger.clone();
        let outcome: AuthenticatedOutcome = verify_authenticated_session(&services, "session", site_key, USER, None, None, None, &logger).await.expect("no database error");
        let written: Written = written(&sessions.updates.lock().expect("unpoisoned"));
        (outcome, written)
    }

    async fn verify(session_site_key: Option<&str>, site_key: &str) -> (AuthenticatedOutcome, Written) {
        verify_aged(session_site_key, site_key, 5_000).await
    }

    const NOT_WRITTEN: Written = Written { server_checked_site_key: None, rejected_verify_site_keys: Vec::new() };

    #[tokio::test]
    async fn refuses_a_session_older_than_the_authenticated_verify_window_without_claiming_it() {
        let (outcome, written): (AuthenticatedOutcome, Written) = verify_aged(Some(SITE_KEY), SITE_KEY, DEFAULT_AUTHENTICATED_SESSION_VERIFIED_TIMEOUT as i64 + 60_000).await;
        assert_eq!(outcome, authenticated_refusal("API.TIMESTAMP_TOO_OLD"));
        assert_eq!(written, NOT_WRITTEN);
    }

    #[tokio::test]
    async fn refuses_a_session_minted_in_the_future() {
        let (outcome, written): (AuthenticatedOutcome, Written) = verify_aged(Some(SITE_KEY), SITE_KEY, -60_000).await;
        assert_eq!(outcome, authenticated_refusal("API.TIMESTAMP_TOO_OLD"));
        assert_eq!(written, NOT_WRITTEN);
    }

    #[tokio::test]
    async fn verifies_a_session_inside_the_authenticated_verify_window() {
        let (outcome, _): (AuthenticatedOutcome, Written) = verify_aged(Some(SITE_KEY), SITE_KEY, DEFAULT_AUTHENTICATED_SESSION_VERIFIED_TIMEOUT as i64 - 60_000).await;
        assert!(outcome.verified);
    }

    #[tokio::test]
    async fn records_an_access_policy_block_on_the_session_and_names_the_rule() {
        let sessions: Arc<Sessions> = Arc::new(Sessions { stored: authenticated_session(Some(SITE_KEY), 5_000), updates: Mutex::new(Vec::new()) });
        let services: VerifyServices = services(sessions.clone());
        let rule: AccessRule = serde_json::from_value(json!({ "type": "block", "userId": USER, "clientId": SITE_KEY, "deferToVerify": true, "description": "a deferred user block" })).expect("a rule");
        record_authenticated_access_policy_block(&services, "session", &rule, &services.logger).await;
        tokio::time::sleep(Duration::from_millis(50)).await;
        let updates: Vec<Document> = sessions.updates.lock().expect("unpoisoned").clone();
        let set: &Document = updates.iter().find_map(|update| update.get_document("$set").ok()).expect("a $set");
        assert_eq!(set.get_document("result").expect("a result"), &doc! { "status": "Disapproved", "reason": "API.ACCESS_POLICY_BLOCK" });
        assert!(set.get_bool("blocked").expect("blocked"));
        let matched: &Document = set.get_document("matchedRule").expect("the matched rule");
        assert_eq!(matched.get_str("description").expect("a description"), "a deferred user block");
    }

    #[tokio::test]
    async fn verifies_a_session_issued_for_the_verifying_site_and_records_it_as_the_redeemer() {
        let (outcome, written): (AuthenticatedOutcome, Written) = verify(Some(SITE_KEY), SITE_KEY).await;
        assert_eq!(outcome, AuthenticatedOutcome { verified: true, status: "API.USER_VERIFIED", hostname: None });
        assert_eq!(written, Written { server_checked_site_key: Some(SITE_KEY.to_string()), rejected_verify_site_keys: Vec::new() });
    }

    #[tokio::test]
    async fn refuses_a_session_issued_for_another_site_without_marking_it_checked_and_records_the_refused_site() {
        let (outcome, written): (AuthenticatedOutcome, Written) = verify(Some(OTHER_SITE_KEY), SITE_KEY).await;
        assert_eq!(outcome, authenticated_refusal("API.USER_NOT_VERIFIED_NO_SOLUTION"));
        assert_eq!(written, Written { server_checked_site_key: None, rejected_verify_site_keys: vec![SITE_KEY.to_string()] });
    }

    #[tokio::test]
    async fn refuses_a_session_without_a_site_key_without_marking_it_checked_and_records_the_refused_site() {
        let (outcome, written): (AuthenticatedOutcome, Written) = verify(None, SITE_KEY).await;
        assert_eq!(outcome, authenticated_refusal("API.USER_NOT_VERIFIED_NO_SOLUTION"));
        assert_eq!(written, Written { server_checked_site_key: None, rejected_verify_site_keys: vec![SITE_KEY.to_string()] });
    }
}
