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

//! `captcha/frictionless` (captcha/getFrictionlessCaptchaChallenge/*): the session a widget's
//! first request is given, decided from its detector payload, the site's settings, access
//! rules, traffic filter and the score ladder. With frictionlessTasks.ts's FrictionlessManager
//! (`sendCaptcha`, `registerBlockedSession`, `createAuthenticatedSession`, `decryptPayload`,
//! the score increments) as [`Manager`].

use crate::api::challenge::{ip_info_literal, logger_of, request_headers_document, ChallengeState};
use crate::api::express::{header, send_json, Requested};
use crate::api::pipeline::RequestSignals;
use crate::composite_ip::get_composite_ip_address;
use crate::tasks::captcha_type_selection::{coerce_to_enabled_captcha_type, resolve_site_allowed_captcha_types, switch_type_after_refreshes, switch_type_on_user_request, allowed_types_json};
use crate::tasks::detection::{get_bot_score, resolve_bundle_by_id, DecodedDetectorPayload, DetectionServices, DetectorBundlePool, PoolBundleDecrypt};
use crate::tasks::decision::{RoutingBaseline, RoutingContext};
use crate::tasks::decision_machine::output::RoutingOutput;
use crate::tasks::frictionless::{js_truthy, stringified_json, tag_fresh_address, check_lang_rules, lean_json, rounds_from_triggered_detectors, timestamp_decay_function, LangScore, SessionStores};
use crate::tasks::post_solve_routing::{connection_signals, ip_info_json};
use crate::tasks::traffic::derive_traffic_policies_json;
use crate::tasks::usage_counters::build_all_window_increments;
use crate::tasks::verify::VerifyServices;
use axum::extract::Request;
use axum::response::Response;
use bson::{doc, Bson, DateTime, Document};
use http::StatusCode;
use prosopo_api_router::RequestBody;
use prosopo_captcha_severity::{resolve_max_escalation_level, severity_to_puzzle_difficulty, MAX_STALE_PAYLOAD_LEVEL};
use prosopo_common::coded::{ErrorCode, ErrorRecord, ErrorSite, JsError, ProsopoError as CodedError, Thrown};
use prosopo_database::session::Session;
use prosopo_logger::{LogRecord, Logger};
use prosopo_types::captcha_type::CaptchaType;
use prosopo_types::config::FrictionlessPenalties;
use prosopo_types::decision_machine::{CounterCaptchaType, CounterKind};
use prosopo_types::ipapi::IpInfoResponse;
use prosopo_types::matched_access_rule::AccessPolicyType;
use prosopo_types::provider_api::get_frictionless_captcha_challenge_request_body;
use prosopo_types::reasons::{FrictionlessReason, NO_MEASUREMENT_REASONS};
use prosopo_types::settings::{clamp_image_rounds, resolve_frictionless_threshold, resolve_image_rounds_bounds, AllowedTypes};
use prosopo_user_access_policy::AccessRule;
use serde_json::{json, Map, Value};
use std::sync::Arc;

/// What the frictionless route reads of the provider's config.
pub struct FrictionlessConfig {
    pub penalties: FrictionlessPenalties,
    /// `config.lRules`.
    pub l_rules: Option<Map<String, Value>>,
    pub host: String,
    pub phrase_bank: crate::honeypot::PhraseBank,
    /// `config.stunProbe`: the node's STUN probe, whose URL widgets are handed and whose
    /// socket the WebRTC report is checked against.
    pub stun_probe: Option<prosopo_types::config::StunProbeConfig>,
}

/// The session fields `setSessionParams` holds and each send overlays, a key absent where the
/// TS leaves it undefined. A string score stands for the string a poisoned language penalty
/// leaves: the session write refuses it, as mongoose's cast does.
#[derive(Clone, Default)]
struct SessionParams(Document);

impl SessionParams {
    fn put(&mut self, key: &str, value: Option<Bson>) {
        match value {
            Some(value) => {
                self.0.insert(key, value);
            }
            None => {
                self.0.remove(key);
            }
        }
    }

    fn overlaid(&self, over: &[(&str, Option<Bson>)]) -> SessionParams {
        let mut out: SessionParams = self.clone();
        for (key, value) in over {
            out.put(key, value.clone());
        }
        out
    }

    fn number(&self, key: &str) -> Option<f64> {
        match self.0.get(key)? {
            Bson::Double(value) => Some(*value),
            Bson::Int32(value) => Some(f64::from(*value)),
            Bson::Int64(value) => Some(*value as f64),
            _ => None,
        }
    }

    fn text(&self, key: &str) -> Option<&str> {
        self.0.get(key).and_then(Bson::as_str)
    }
}

/// A bot score: a number, or the string the TS has once a poisoned language penalty is added,
/// which compares as `NaN`.
#[derive(Clone, Copy, Debug, PartialEq)]
struct Score {
    value: f64,
    poisoned: bool,
}

impl Score {
    fn add(self, penalty: f64) -> Score {
        Score { value: if self.poisoned { f64::NAN } else { self.value + penalty }, poisoned: self.poisoned }
    }

    /// `Number(botScore)`.
    fn number(self) -> f64 {
        if self.poisoned { f64::NAN } else { self.value }
    }

    fn bson(self) -> Bson {
        if self.poisoned { Bson::String("poisoned language penalty".to_string()) } else { Bson::Double(self.value) }
    }
}

/// `isConcreteCaptchaType`: a type a session can be minted as.
fn is_concrete(captcha_type: CaptchaType) -> bool {
    matches!(captcha_type, CaptchaType::Pow | CaptchaType::Image | CaptchaType::Puzzle | CaptchaType::IconOrder)
}

/// A score as a log line writes it.
fn score_json(score: Score) -> Value {
    if score.poisoned {
        json!("poisoned language penalty")
    } else if score.value.is_finite() {
        json!(score.value)
    } else {
        Value::Null
    }
}

/// The score components as the TS object grows them, in insertion order.
#[derive(Clone, Default)]
struct Components(Vec<(&'static str, Bson)>);

impl Components {
    fn set(&mut self, key: &'static str, value: Bson) {
        match self.0.iter_mut().find(|(existing, _)| *existing == key) {
            Some(entry) => entry.1 = value,
            None => self.0.push((key, value)),
        }
    }

    fn bson(&self) -> Bson {
        Bson::Document(self.0.iter().map(|(key, value)| (key.to_string(), value.clone())).collect())
    }
}

/// `RoutingContext`: what the router reads, and the site's bounds on what it may mint.
struct Routing {
    context: RoutingContext,
    image_max_rounds: Option<f64>,
    image_min_rounds: Option<f64>,
    base_image_rounds: f64,
    puzzle_max_difficulty: Option<f64>,
}

impl Routing {
    fn is_mobile(&self) -> bool {
        self.context.platform.get("isMobile").and_then(Value::as_bool) == Some(true)
    }
}

/// `{ ...base, ...over }` of two settings objects; a key `base` has keeps its place.
fn spread(base: Option<&Value>, over: Option<&Value>) -> Value {
    let mut out: Map<String, Value> = base.and_then(Value::as_object).cloned().unwrap_or_default();
    for (key, value) in over.and_then(Value::as_object).into_iter().flatten() {
        out.insert(key.clone(), value.clone());
    }
    Value::Object(out)
}

/// The site's setting `key` as the TS reads it off a lean client record, unless falsy.
fn site_setting(settings: Option<&Document>, key: &str) -> Option<Value> {
    settings.and_then(|settings| settings.get(key)).map(stringified_json).filter(js_truthy)
}

/// The request's half of a routing machine's `raw`: its headers, user agent, JA4, the
/// connection's signals and a lookup that succeeded.
fn request_raw(headers: &Document, user_agent: &str, signals: Option<&RequestSignals>, webrtc: Option<&Value>) -> Map<String, Value> {
    let mut raw: Map<String, Value> = Map::new();
    raw.insert("headers".to_string(), lean_json(&Bson::Document(headers.clone())));
    raw.insert("userAgent".to_string(), json!(user_agent));
    if let Some(ja4) = signals.map(|signals| signals.ja4.as_str()).filter(|ja4| !ja4.is_empty()) {
        raw.insert("ja4".to_string(), json!(ja4));
    }
    raw.extend(connection_signals(signals));
    if let Some(webrtc) = webrtc {
        raw.insert("webrtc".to_string(), webrtc.clone());
    }
    if let Some(info) = ip_info_json(signals.and_then(|signals| signals.ip_info.as_ref())) {
        raw.insert("ipInfo".to_string(), info);
    }
    raw
}

/// `currentUrl` and `iframeUrl`, then the site's `trafficPolicies` and `detectionRuleActions`.
fn page_and_site_raw(raw: &mut Map<String, Value>, current_url: Option<&str>, iframe_url: Option<&str>, settings: Option<&Document>) {
    for (key, url) in [("currentUrl", current_url), ("iframeUrl", iframe_url)] {
        if let Some(url) = url.filter(|url| !url.is_empty()) {
            raw.insert(key.to_string(), json!(url));
        }
    }
    if let Some(policies) = derive_traffic_policies_json(site_setting(settings, "trafficFilter").as_ref()) {
        raw.insert("trafficPolicies".to_string(), policies);
    }
    if let Some(actions) = site_setting(settings, "detectionRuleActions") {
        raw.insert("detectionRuleActions".to_string(), actions);
    }
}

/// The site's widget `mode` as `siteMode`, then its `siteProfile`.
fn site_mode_and_profile(raw: &mut Map<String, Value>, settings: Option<&Document>) {
    if let Some(mode) = site_setting(settings, "mode") {
        raw.insert("siteMode".to_string(), mode);
    }
    if let Some(profile) = site_setting(settings, "siteProfile") {
        raw.insert("siteProfile".to_string(), profile);
    }
}

/// `GetFrictionlessCaptchaResponse`.
fn session_answer(captcha_type: CaptchaType, session_id: &str, env: &dyn Fn(&str) -> Option<String>, audio_alternative: bool) -> Value {
    let mut out: Map<String, Value> = Map::new();
    out.insert("captchaType".to_string(), json!(captcha_type.as_str()));
    out.insert("sessionId".to_string(), json!(session_id));
    out.insert("status".to_string(), json!("ok"));
    out.extend(crate::api::dns_event_url::dns_beacon_urls(session_id, env));
    if crate::tasks::audio_alternative::offers_audio_alternative(Some(captcha_type), audio_alternative) {
        out.insert("audioAlternativeAvailable".to_string(), json!(true));
    }
    Value::Object(out)
}

/// What ends a request: an answer, or a refusal answered with its coded error.
enum Outcome {
    Json(Value),
    Refused(CodedError),
}

fn refused(code: ErrorCode, site: &'static str) -> Outcome {
    Outcome::Refused(CodedError::new(code, ErrorSite::new(site)))
}

struct Manager<'a> {
    state: &'a ChallengeState,
    services: &'a VerifyServices,
    config: &'a FrictionlessConfig,
    logger: &'a Logger,
    params: Option<SessionParams>,
    routing: Option<Routing>,
    allowed: Option<AllowedTypes>,
    audio_alternative: bool,
    image_switch: bool,
    refresh_limit_switch: bool,
    now: DateTime,
    /// The detector session's binding as this request consumed it: several parts of the one
    /// request need the bundle, and the binding can be read only once.
    detector_bundle: tokio::sync::OnceCell<(String, Option<(String, PoolBundleDecrypt)>)>,
}

impl Manager<'_> {
    fn env(&self, name: &str) -> Option<String> {
        (self.state.env)(name)
    }

    fn update_score(&mut self, score: Score, components: &Components) {
        if let Some(params) = self.params.as_mut() {
            params.put("score", Some(score.bson()));
            params.put("scoreComponents", Some(components.bson()));
        }
    }

    /// `addShadowRule`: a rule that would have fired, kept on the session it leads to.
    fn add_shadow_rule(&mut self, rule_id: &str) {
        if let Some(params) = self.params.as_mut() {
            let mut rules: Vec<Bson> = match params.0.get("shadowRules") {
                Some(Bson::Array(rules)) => rules.clone(),
                _ => Vec::new(),
            };
            rules.push(Bson::String(rule_id.to_string()));
            params.put("shadowRules", Some(Bson::Array(rules)));
        }
    }

    fn set_matched_rule(&mut self, rule: &AccessRule) {
        if let Some(params) = self.params.as_mut() {
            let matched = prosopo_user_access_policy::describe_matched_rule(rule);
            params.put("matchedRule", bson::serialize_to_bson(&matched).ok());
        }
    }

    async fn create_session(&self, fields: &Document) -> Result<Session, String> {
        let session_id: String = format!("{}-{}", self.state.session_id_prefix, uuid::Uuid::new_v4());
        let stores: SessionStores<'_> = SessionStores { db: &self.services.db, write_queue: self.services.write_queue() };
        stores.create_session(session_id, self.now, fields, true).await
    }

    /// `sendCaptcha`, and with `route` false `sendAccessRuleCaptcha`, which leaves the type the
    /// rule named to the router.
    async fn send_captcha_routed(&self, captcha_type: CaptchaType, over: &[(&str, Option<Bson>)], route: bool) -> Result<Value, String> {
        let effective: SessionParams = self.params.clone().unwrap_or_default().overlaid(over);
        let present = |key: &str| effective.0.get(key).is_some();
        if effective.text("token").is_none_or(str::is_empty) || !present("score") || !present("threshold") || !present("scoreComponents") || !present("ipAddress") || !present("siteKey") {
            return Err(format!("Session parameters must be set before sending a {} captcha", captcha_type.as_str()));
        }
        let baseline: RoutingBaseline = RoutingBaseline {
            captcha_type,
            solved_images_count: if captcha_type == CaptchaType::Image { effective.number("solvedImagesCount") } else { None },
            pow_difficulty: if captcha_type == CaptchaType::Pow { effective.number("powDifficulty") } else { None },
        };
        let routed: RoutingOutput = match self.routing.as_ref().filter(|_| route) {
            Some(routing) => {
                let counters = self.services.usage_counters().map(|counters| counters.as_ref());
                self.services.decisions.apply_router(counters, &baseline, &routing.context, "route", self.logger).await
            }
            None => baseline.output(),
        };
        let allowed: Option<Value> = self.allowed.map(allowed_types_json);
        let enabled: CaptchaType = coerce_to_enabled_captcha_type(routed.captcha_type, self.allowed, Some(self.logger));
        let user_switched: CaptchaType = switch_type_on_user_request(enabled, self.image_switch, allowed.as_ref());
        let switched_by_user: bool = user_switched != enabled;
        let final_type: CaptchaType = if self.refresh_limit_switch { switch_type_after_refreshes(user_switched, effective.number("refreshCount"), allowed.as_ref()) } else { user_switched };
        let switched_by_refreshes: bool = final_type != user_switched;
        let requested_rounds: Option<f64> = routed.solved_images_count.or_else(|| effective.number("solvedImagesCount"));
        let final_rounds: Option<f64> = if final_type == CaptchaType::Image {
            requested_rounds.map(|rounds| match &self.routing {
                Some(routing) => clamp_image_rounds(rounds, routing.image_min_rounds, routing.image_max_rounds),
                None => clamp_image_rounds(rounds, None, None),
            })
        } else {
            None
        };
        let final_pow: Option<f64> = if final_type == CaptchaType::Pow { routed.pow_difficulty.or_else(|| effective.number("powDifficulty")) } else { None };
        let final_reason: Option<String> = if switched_by_user {
            Some(FrictionlessReason::PuzzleUserSwitch.as_str().to_string())
        } else if switched_by_refreshes {
            Some(FrictionlessReason::PuzzleRefreshLimit.as_str().to_string())
        } else {
            routed.reason.clone().or_else(|| effective.text("reason").map(str::to_string))
        };
        let mut puzzle_fields: Vec<(&str, Option<Bson>)> = vec![("puzzleTolerance", None), ("puzzle", None), ("puzzleLevel", None)];
        if final_type == CaptchaType::Puzzle {
            let max_level: f64 = resolve_max_escalation_level(
                Some(self.routing.as_ref().and_then(|routing| routing.puzzle_max_difficulty).unwrap_or(prosopo_types::settings::PUZZLE_MAX_DIFFICULTY_DEFAULT)),
                self.routing.as_ref().is_some_and(Routing::is_mobile),
            );
            let ceiling: f64 = if final_reason.as_deref() == Some(FrictionlessReason::OldTimestamp.as_str()) { max_level.min(MAX_STALE_PAYLOAD_LEVEL) } else { max_level };
            let no_measurement: bool = final_reason.as_deref().is_some_and(|reason| NO_MEASUREMENT_REASONS.iter().any(|known| known.as_str() == reason));
            let level: f64 = if no_measurement {
                0.0
            } else {
                let base: f64 = self.routing.as_ref().map_or(self.state.captcha_counts.solved.count.get(), |routing| routing.base_image_rounds);
                severity_to_puzzle_difficulty(requested_rounds, base, Some(ceiling))
            };
            let sampled = (level > 0.0).then(|| self.state.puzzle.difficulty.sample(level, prosopo_puzzle_assets::DEFAULT_RENDER_SETTINGS.hole_darken, Some(ceiling)));
            let tolerance: Option<f64> = routed.puzzle_tolerance.or(sampled.as_ref().map(|sampled| sampled.tolerance));
            let settings: Option<Value> = sampled.as_ref().map(|sampled| sampled.puzzle_settings());
            let puzzle: Option<Value> = (routed.puzzle.is_some() || sampled.is_some()).then(|| spread(settings.as_ref(), routed.puzzle.as_ref()));
            puzzle_fields = vec![
                ("puzzleTolerance", tolerance.map(Bson::Double)),
                ("puzzle", puzzle.as_ref().map(prosopo_types_database::number::json_to_bson)),
                ("puzzleLevel", sampled.as_ref().map(|sampled| Bson::Double(sampled.level))),
            ];
        }
        let icon_order_fields: Vec<(&str, Option<Bson>)> = if final_type == CaptchaType::IconOrder {
            vec![
                ("iconOrderTolerance", routed.icon_order_tolerance.map(Bson::Double)),
                ("iconOrder", routed.icon_order.as_ref().map(prosopo_types_database::number::json_to_bson)),
            ]
        } else {
            vec![("iconOrderTolerance", None), ("iconOrder", None)]
        };
        let blocked: Option<Bson> = if final_type == CaptchaType::Image { effective.0.get("blocked").cloned() } else { None };
        let mut fields: SessionParams = effective.overlaid(&[
            ("captchaType", Some(Bson::String(final_type.as_str().to_string()))),
            ("solvedImagesCount", final_rounds.map(Bson::Double)),
            ("powDifficulty", final_pow.map(Bson::Double)),
            ("reason", final_reason.map(Bson::String)),
            ("blocked", blocked),
            ("deleted", None),
            ("isEscalation", None),
            ("originSessionId", None),
            ("escalationDepth", None),
        ]);
        for (key, value) in puzzle_fields.into_iter().chain(icon_order_fields) {
            fields.put(key, value);
        }
        let session: Session = self.create_session(&fields.0).await?;
        if let (Some(routing), Some(counters)) = (&self.routing, self.services.usage_counters()) {
            let context: &RoutingContext = &routing.context;
            counters.incr_many_async(&context.dapp_account, build_all_window_increments(CounterKind::Served, CounterCaptchaType::Type(final_type), &context.ip, &context.user_account, None, None));
        }
        Ok(session_answer(final_type, &session.session_id, &|name: &str| self.env(name), self.audio_alternative))
    }

    /// `sendCaptcha`.
    async fn send_captcha(&self, captcha_type: CaptchaType, over: &[(&str, Option<Bson>)]) -> Result<Value, String> {
        self.send_captcha_routed(captcha_type, over, true).await
    }

    /// `registerBlockedSession`, recorded as the challenge the request would have been served.
    async fn register_blocked_session(&self, captcha_type: CaptchaType, over: &[(&str, Option<Bson>)]) -> Result<(), String> {
        let effective: SessionParams = self.params.clone().unwrap_or_default().overlaid(over);
        let present = |key: &str| effective.0.get(key).is_some();
        if effective.text("token").is_none_or(str::is_empty) || !present("score") || !present("threshold") || !present("scoreComponents") || !present("ipAddress") || !present("siteKey") {
            return Err("Session parameters must be set before calling registerBlockedSession".to_string());
        }
        let fields: SessionParams = effective.overlaid(&[
            ("captchaType", Some(Bson::String(captcha_type.as_str().to_string()))),
            ("powDifficulty", None),
            ("blocked", Some(Bson::Boolean(true))),
            ("deleted", Some(Bson::Boolean(true))),
            ("puzzleTolerance", None),
            ("puzzle", None),
            ("iconOrderTolerance", None),
            ("iconOrder", None),
            ("isEscalation", None),
            ("originSessionId", None),
            ("escalationDepth", None),
        ]);
        self.create_session(&fields.0).await.map(|_| ())
    }
}

/// What `decryptPayload` gives the route.
struct Decrypted {
    base_bot_score: f64,
    timestamp: f64,
    user_id: Option<String>,
    user_agent: Option<String>,
    web_view: bool,
    i_frame: bool,
    decrypted_head_hash: String,
    decryption_failed: bool,
    triggered_detectors: Option<Vec<f64>>,
    shadow_dom_penalty: Option<bool>,
    d: Option<Map<String, Value>>,
    bundle_id: Option<String>,
}

impl Manager<'_> {
    fn detection<'b>(&'b self, pool: &'b DetectorBundlePool) -> DetectionServices<'b> {
        DetectionServices { db: &self.services.db, write_queue: self.services.write_queue(), pool: Some(pool), decoder: self.state.decoder.as_deref(), logger: self.logger }
    }

    /// `resolveBundleByDetectorSession`: the binding is consumed, so a detector session is good
    /// for one frictionless request, and only from the network it was assigned to.
    async fn resolve_bundle_by_detector_session(&self, pool: &DetectorBundlePool, detector_session_id: Option<&str>, request_ip: &str) -> Option<(String, PoolBundleDecrypt)> {
        let (Some(detector_session_id), Some(_)) = (detector_session_id.filter(|id| !id.is_empty()), self.services.write_queue()) else {
            self.unresolved_detector_bundle("noDetectorSession", None);
            return None;
        };
        let (consumed_for, resolved) = self
            .detector_bundle
            .get_or_init(|| async { (detector_session_id.to_string(), self.consume_detector_binding(pool, detector_session_id, request_ip).await) })
            .await;
        if consumed_for != detector_session_id {
            return self.consume_detector_binding(pool, detector_session_id, request_ip).await;
        }
        resolved.clone()
    }

    async fn consume_detector_binding(&self, pool: &DetectorBundlePool, detector_session_id: &str, request_ip: &str) -> Option<(String, PoolBundleDecrypt)> {
        let queue = self.services.write_queue()?;
        let Some(binding) = queue.consume_detector_bundle(detector_session_id).await else {
            self.unresolved_detector_bundle("noBinding", None);
            return None;
        };
        if !crate::api::detector::is_binding_for(&binding, request_ip) {
            self.unresolved_detector_bundle("ipMismatch", Some(&binding.bundle_id));
            return None;
        }
        let Some(decrypt) = resolve_bundle_by_id(Some(pool), Some(&binding.bundle_id)) else {
            self.unresolved_detector_bundle("bundleNotInPool", Some(&binding.bundle_id));
            return None;
        };
        Some((binding.bundle_id, decrypt))
    }

    /// `logUnresolvedDetectorBundle`.
    fn unresolved_detector_bundle(&self, reason: &str, bundle_id: Option<&str>) {
        self.logger.info(|| LogRecord::msg("Could not resolve the detector bundle for this session").with_data(json!({ "reason": reason, "bundleId": bundle_id })));
    }

    /// `decryptPayload`: the detector's verdict, or a score of 1 marked as a failed decrypt.
    async fn decrypt_payload(&self, pool: &DetectorBundlePool, token: &str, head_hash: &str, detector_session_id: Option<&str>, request_ip: &str) -> Decrypted {
        let resolved = self.resolve_bundle_by_detector_session(pool, detector_session_id, request_ip).await;
        let bundle_id: Option<String> = resolved.as_ref().map(|(id, _)| id.clone());
        let mut decrypted: Option<DecodedDetectorPayload> = None;
        if let (Some((_, bundle)), Some(decoder)) = (&resolved, self.state.decoder.as_deref()) {
            self.logger.info(|| LogRecord::msg("Attempting to decrypt score").with_data(json!({ "key": redact_key(&bundle.key) })));
            let decoded = if bundle.format.as_deref() == Some(prosopo_types::provider_api::OPEN_DETECTOR_FORMAT) {
                crate::tasks::detection::decode_open_payload(decoder, token, head_hash, &bundle.key).await
            } else {
                get_bot_score(decoder, token, head_hash, bundle).await
            };
            match decoded {
                Ok(result) => {
                    if let Some(count) = result.out_of_range_detector_ids.filter(|count| *count != 0.0 && !count.is_nan()) {
                        if let Some(metrics) = &self.state.metrics {
                            metrics.record_out_of_range_detector_ids(count);
                        }
                        self.logger.warn(|| LogRecord::msg("Dropped triggered-detector ids outside the catalogue").with_data(json!({ "count": count })));
                    }
                    decrypted = Some(result);
                }
                Err(_) => self.logger.warn(|| LogRecord::msg("Error decrypting score: no more keys to try")),
            }
        }
        let usable = decrypted.as_ref().filter(|result| !result.base_bot_score.is_nan() && !result.timestamp.is_nan());
        let failed: bool = usable.is_none();
        if failed {
            self.logger.error(|| LogRecord::msg("Error decrypting score: baseBotScore or timestamp is undefined"));
        }
        Decrypted {
            base_bot_score: usable.map_or(1.0, |result| result.base_bot_score),
            timestamp: usable.map_or(0.0, |result| result.timestamp),
            user_id: decrypted.as_ref().and_then(|result| result.user_id.clone()),
            user_agent: decrypted.as_ref().and_then(|result| result.user_agent.clone()),
            web_view: decrypted.as_ref().is_some_and(|result| result.is_web_view),
            i_frame: decrypted.as_ref().is_some_and(|result| result.is_iframe),
            decrypted_head_hash: usable.map_or(String::new(), |result| result.decrypted_head_hash.clone()),
            decryption_failed: failed,
            triggered_detectors: decrypted.as_ref().and_then(|result| result.triggered_detectors.clone()),
            shadow_dom_penalty: decrypted.as_ref().and_then(|result| result.shadow_dom_penalty),
            d: decrypted.and_then(|result| result.d),
            bundle_id,
        }
    }

    /// `createAuthenticatedSession`.
    #[allow(clippy::too_many_arguments)]
    async fn create_authenticated_session(&self, token: &str, ip_address: &Bson, agent: Option<&str>, site_key: &str, hash: &str, headers: &Document, ip_info: Option<Bson>, client_session_id: Option<&str>) -> Result<Session, String> {
        let session_id: String = format!("{}-{}", self.state.session_id_prefix, uuid::Uuid::new_v4());
        let mut record: Document = doc! {
            "sessionId": session_id.clone(),
            "createdAt": self.now,
            "token": token,
            "score": 0.0,
            "threshold": 0.0,
            "scoreComponents": { "baseScore": 0.0 },
            "ipAddress": ip_address.clone(),
            "captchaType": CaptchaType::Authenticated.as_str(),
            "userSitekeyIpHash": hash,
            "webView": false,
            "iFrame": false,
            "decryptedHeadHash": "",
            "siteKey": site_key,
            "serverChecked": false,
            "agent": agent.is_some(),
        };
        if let Some(agent) = agent {
            record.insert("webBotAuthAgent", agent);
        }
        if let Some(ip_info) = ip_info {
            record.insert("ipInfo", ip_info);
        }
        record.insert("headers", headers.clone());
        if let Some(id) = client_session_id {
            record.insert("clientMetaData", doc! { "clientSessionId": id });
        }
        let session: Session = bson::deserialize_from_document(record.clone()).map_err(|error| error.to_string())?;
        self.services.db.store_session_record(&session).await.map_err(|error| crate::legacy_bridge::message(&error))?;
        if let Some(queue) = self.services.write_queue() {
            let mut cached: Map<String, Value> = record.iter().map(|(key, value)| (key.clone(), lean_json(value))).collect();
            tag_fresh_address(&mut cached);
            queue.cache_session(&session_id, &cached, None).await;
            queue.cache_session_by_hash(hash, &session_id, None).await;
        }
        Ok(session)
    }
}

/// `redactKeyForLogging`.
fn redact_key(key: &str) -> String {
    let units: Vec<u16> = key.encode_utf16().collect();
    if units.is_empty() {
        return String::new();
    }
    let slice = |from: isize, to: isize| -> String {
        let length: isize = units.len() as isize;
        let clamp = |at: isize| -> usize { (if at < 0 { (length + at).max(0) } else { at.min(length) }) as usize };
        let (from, to) = (clamp(from), clamp(to));
        if from >= to { String::new() } else { String::from_utf16_lossy(&units[from..to]) }
    };
    let half: isize = (units.len() / 2) as isize;
    format!("{}...{}...{}", slice(0, 5), slice(half - 5, half + 5), slice(-5, units.len() as isize))
}

/// The request facts every send carries: the hash, the site key, the address's lookup and
/// the request's headers.
struct Common {
    hash: String,
    dapp: String,
    ip_info: Option<Bson>,
    headers: Document,
}

impl Common {
    fn with(&self, extra: Vec<(&'static str, Option<Bson>)>) -> Vec<(&'static str, Option<Bson>)> {
        let mut over: Vec<(&'static str, Option<Bson>)> = extra;
        over.push(("userSitekeyIpHash", Some(Bson::String(self.hash.clone()))));
        over.push(("siteKey", Some(Bson::String(self.dapp.clone()))));
        over.push(("ipInfo", self.ip_info.clone()));
        over.push(("headers", Some(Bson::Document(self.headers.clone()))));
        over
    }
}

fn reason(reason: FrictionlessReason) -> Option<Bson> {
    Some(Bson::String(reason.as_str().to_string()))
}

fn rounds(value: f64) -> Option<Bson> {
    Some(Bson::Double(value))
}

/// The site's image round bounds.
fn bounds(settings: Option<&Value>) -> (Option<f64>, Option<f64>) {
    let number = |key: &str| settings.and_then(|settings| settings.get(key)).filter(|value| !value.is_null()).and_then(Value::as_f64);
    (number("imageMinRounds"), number("imageMaxRounds"))
}

fn clamp(requested: f64, settings: Option<&Value>) -> f64 {
    let (min, max) = bounds(settings);
    clamp_image_rounds(requested, min, max)
}

fn max_rounds(settings: Option<&Value>) -> f64 {
    let (min, max) = bounds(settings);
    resolve_image_rounds_bounds(min, max).max
}

/// What the decision ladder reads.
struct Ladder<'a> {
    common: &'a Common,
    settings: Option<&'a Value>,
    token: &'a str,
    head_hash: &'a str,
    decrypted: &'a Decrypted,
    timestamp: f64,
    user_agent: Option<&'a str>,
    user_id: Option<&'a str>,
    request_user_agent: Option<String>,
    request_user: Option<String>,
    bot_threshold: f64,
    bot_image_threshold: f64,
    current_url: Option<&'a str>,
    now_ms: f64,
    referer: Option<String>,
    ip_info: Option<&'a IpInfoResponse>,
}

/// challengeReferer.ts's `isProtectChallengeReferer`: a Referer whose path is Protect's challenge
/// page.
pub fn is_protect_challenge_referer(referer: Option<&str>) -> bool {
    const PROTECT_CHALLENGE_PATH: &str = "/api/protect/challenge";
    let Some(pathname) = referer.filter(|referer| !referer.is_empty()).and_then(|referer| url::Url::parse(referer).ok()).map(|url| url.path().to_string()) else {
        return false;
    };
    pathname == PROTECT_CHALLENGE_PATH || pathname.starts_with(&format!("{PROTECT_CHALLENGE_PATH}/"))
}

/// ipDetectorRisk.ts's `applyIpDetectorRisk`: the lookup's detector risk, weighted, added to the
/// score up to 1, a score already above 1 left as it is. The risk read is the lookup's own,
/// `None` where it has none.
fn apply_ip_detector_risk(score: Score, components: &Components, ip_info: Option<&IpInfoResponse>, weight: f64) -> (Score, Components, Option<f64>) {
    let detector_risk: Option<f64> = match ip_info {
        Some(IpInfoResponse::Valid(info)) => info.detector_risk.map(|risk| risk.get()),
        _ => None,
    };
    let Some(risk) = detector_risk.filter(|_| weight > 0.0) else {
        return (score, components.clone(), detector_risk);
    };
    if score.poisoned {
        let mut components: Components = components.clone();
        components.set("ipDetectorRisk", Bson::Double(f64::NAN));
        return (Score { value: f64::NAN, poisoned: false }, components, detector_risk);
    }
    let effective: f64 = crate::util::js_max(score.value, crate::util::js_min(1.0, score.value + weight * risk));
    let added: f64 = effective - score.value;
    if added <= 0.0 {
        return (score, components.clone(), detector_risk);
    }
    let mut components: Components = components.clone();
    components.set("ipDetectorRisk", Bson::Double(added));
    (Score { value: effective, poisoned: false }, components, detector_risk)
}

impl Manager<'_> {
    fn decision(&self, decision: &str, data: Value) {
        self.logger.info(|| {
            let mut fields: Map<String, Value> = Map::new();
            fields.insert("decision".to_string(), json!(decision));
            if let Value::Object(more) = data {
                fields.extend(more);
            }
            LogRecord::msg("Frictionless decision").with_data(Value::Object(fields))
        });
        if let Some(metrics) = &self.state.metrics {
            metrics.record_frictionless_decision(decision);
        }
    }

    async fn image(&self, common: &Common, solved: f64, why: FrictionlessReason) -> Result<Outcome, String> {
        self.send_captcha(CaptchaType::Image, &common.with(vec![("solvedImagesCount", rounds(solved)), ("reason", reason(why))])).await.map(Outcome::Json)
    }

    /// `runProtectChallengeRefererCheck`: per site, and shadow by default, since some older
    /// browsers ignore the challenge page's Referrer-Policy and send its full URL.
    async fn protect_challenge_referer(&mut self, ladder: &Ladder<'_>) -> Result<Option<Outcome>, String> {
        use prosopo_types::settings::{DetectionRuleAction, DETECTION_RULE_ACTION_DEFAULT};
        let action: DetectionRuleAction = match ladder.settings.and_then(|settings| settings.get("detectionRuleActions")).and_then(|actions| actions.get("protectChallengeReferer")) {
            None | Some(Value::Null) => DETECTION_RULE_ACTION_DEFAULT,
            Some(action) => action.as_str().and_then(|action| action.parse::<DetectionRuleAction>().ok()).unwrap_or(DetectionRuleAction::Deny),
        };
        if action == DetectionRuleAction::Off || !is_protect_challenge_referer(ladder.referer.as_deref()) {
            return Ok(None);
        }
        self.logger.info(|| LogRecord::msg("Frictionless decision").with_data(json!({ "decision": "protect_challenge_referer", "action": action.as_str(), "referer": ladder.referer })));
        if action == DetectionRuleAction::Shadow {
            self.add_shadow_rule(FrictionlessReason::ProtectChallengeReferer.as_str());
            return Ok(None);
        }
        let common: &Common = ladder.common;
        let params = common.with(vec![("solvedImagesCount", rounds(max_rounds(ladder.settings))), ("reason", reason(FrictionlessReason::ProtectChallengeReferer))]);
        if action == DetectionRuleAction::Challenge {
            if let Some(metrics) = &self.state.metrics {
                metrics.record_frictionless_decision("protect_challenge_referer_challenge");
            }
            return self.send_captcha(CaptchaType::Image, &params).await.map(|answer| Some(Outcome::Json(answer)));
        }
        if let Some(metrics) = &self.state.metrics {
            metrics.record_frictionless_decision("protect_challenge_referer");
        }
        self.register_blocked_session(CaptchaType::Image, &params).await?;
        Ok(Some(refused(ErrorCode::Unauthorized, "PROV-102")))
    }

    /// `runDecisionMachine`, the ladder after the access rules and traffic filter.
    async fn run_decision_machine(&mut self, ladder: &Ladder<'_>, mut score: Score, mut components: Components) -> Result<Outcome, String> {
        let common: &Common = ladder.common;
        let settings: Option<&Value> = ladder.settings;
        let image_type = json!({ "captchaType": CaptchaType::Image.as_str() });
        if let Some(outcome) = self.protect_challenge_referer(ladder).await? {
            return Ok(outcome);
        }
        if ladder.token.is_empty() {
            self.decision("missing_token", image_type);
            return self.image(common, clamp(crate::api::frictionless::MISSING_TOKEN_IMAGE_ROUNDS, settings), FrictionlessReason::MissingToken).await;
        }
        if ladder.head_hash.is_empty() {
            self.decision("missing_head_hash", image_type);
            return self.image(common, clamp(MISSING_HEAD_HASH_IMAGE_ROUNDS, settings), FrictionlessReason::MissingHeadHash).await;
        }
        if ladder.decrypted.decryption_failed {
            self.decision("decryption_failed", image_type);
            return self.image(common, clamp(DECRYPTION_FAILED_IMAGE_ROUNDS, settings), FrictionlessReason::DecryptionFailed).await;
        }
        let hashed: String = ladder.request_user_agent.as_deref().filter(|agent| !agent.is_empty()).map(crate::hashing::hash_user_agent).unwrap_or_default();
        if Some(hashed.as_str()) != ladder.user_agent || ladder.request_user.as_deref() != ladder.user_id {
            self.logger.info(|| {
                LogRecord::msg("User agent or user id does not match").with_data(json!({
                    "headersUserAgent": ladder.request_user_agent,
                    "hashedHeadersUserAgent": hashed,
                    "userAgent": ladder.user_agent,
                    "headersProsopoUser": ladder.request_user,
                    "userId": ladder.user_id,
                }))
            });
            self.decision("user_agent_mismatch", image_type);
            let image_max: f64 = settings.and_then(|settings| settings.get("imageMaxRounds")).and_then(Value::as_f64).unwrap_or(f64::NAN);
            return self.image(common, clamp(timestamp_decay_function(ladder.timestamp, image_max, ladder.now_ms), settings), FrictionlessReason::UserAgentMismatch).await;
        }
        let flag = |key: &str| settings.and_then(|settings| settings.get(key)).and_then(Value::as_bool);
        let web_view_tripped: bool = flag("disallowWebView") == Some(true) && ladder.decrypted.web_view;
        if web_view_tripped {
            self.logger.info(|| LogRecord::msg("WebView detected"));
            let penalty: f64 = self.config.penalties.PENALTY_WEBVIEW.get();
            score = score.add(penalty);
            components.set("webView", Bson::Double(penalty));
            self.update_score(score, &components);
        }
        let timestamp_tripped: bool = crate::tasks::detection::timestamp_too_old(ladder.now_ms, ladder.timestamp);
        if timestamp_tripped {
            self.logger.info(|| LogRecord::msg("Timestamp is older than 10 minutes").with_data(json!({ "timestamp": prosopo_logger::iso_timestamp(ladder.timestamp as i64) })));
            let penalty: f64 = self.config.penalties.PENALTY_OLD_TIMESTAMP.get();
            score = score.add(penalty);
            components.set("timeout", Bson::Double(penalty));
            self.update_score(score, &components);
        }
        if let Some(threshold) = settings.and_then(|settings| settings.get("autoBanScoreThreshold")).filter(|value| !value.is_null()).and_then(Value::as_f64) {
            if score.number() >= threshold {
                self.decision("auto_ban_score", json!({ "botScore": score.number(), "autoBanThreshold": threshold, "token": ladder.token }));
                self.register_blocked_session(CaptchaType::Image, &common.with(vec![("solvedImagesCount", rounds(max_rounds(settings))), ("reason", reason(FrictionlessReason::AutoBanScore))])).await?;
                return Ok(refused(ErrorCode::Unauthorized, "PROV-88"));
            }
        }
        let base_rounds: f64 = self.state.captcha_counts.solved.count.get();
        if web_view_tripped {
            self.decision("webview_detected", image_type);
            return self.image(common, clamp(base_rounds * 2.0, settings), FrictionlessReason::WebviewDetected).await;
        }
        if timestamp_tripped {
            self.decision("timestamp_too_old", image_type);
            let image_max: f64 = settings.and_then(|settings| settings.get("imageMaxRounds")).and_then(Value::as_f64).unwrap_or(f64::NAN);
            return self.image(common, clamp(timestamp_decay_function(ladder.timestamp, image_max, ladder.now_ms), settings), FrictionlessReason::OldTimestamp).await;
        }
        let weight: f64 = settings
            .and_then(|settings| settings.get("ipDetectorRiskWeight"))
            .and_then(Value::as_f64)
            .unwrap_or(prosopo_types::settings::IP_DETECTOR_RISK_WEIGHT_DEFAULT);
        let raw_bot_score: Value = score_json(score);
        let (risked, risked_components, detector_risk) = apply_ip_detector_risk(score, &components, ladder.ip_info, weight);
        if risked != score && !(risked.value.is_nan() && score.value.is_nan() && risked.poisoned == score.poisoned) {
            score = risked;
            components = risked_components;
            self.update_score(score, &components);
        }
        let audit = |mut data: Value| {
            if let Value::Object(fields) = &mut data {
                fields.insert("rawBotScore".to_string(), raw_bot_score.clone());
                fields.insert("effectiveBotScore".to_string(), score_json(score));
                fields.insert("ipDetectorRisk".to_string(), detector_risk.map_or(Value::Null, |risk| json!(risk)));
                fields.insert("ipDetectorRiskWeight".to_string(), json!(weight));
            }
            data
        };
        let scored_rounds: f64 = clamp(rounds_from_triggered_detectors(base_rounds, ladder.decrypted.triggered_detectors.as_deref()), settings);
        if ladder.bot_image_threshold > ladder.bot_threshold && score.number() > ladder.bot_threshold && score.number() < ladder.bot_image_threshold {
            self.decision(
                "bot_score_puzzle_band",
                audit(json!({ "captchaType": CaptchaType::Puzzle.as_str(), "botScore": score.number(), "botThreshold": ladder.bot_threshold, "botImageThreshold": ladder.bot_image_threshold, "token": ladder.token })),
            );
            return self
                .send_captcha(CaptchaType::Puzzle, &common.with(vec![("solvedImagesCount", rounds(scored_rounds)), ("reason", reason(FrictionlessReason::BotScorePuzzleBand))]))
                .await
                .map(Outcome::Json);
        }
        if score.number() > ladder.bot_threshold {
            self.logger.info(|| LogRecord::msg("Bot score is greater than threshold").with_data(json!({ "botScore": score.number(), "botThreshold": ladder.bot_threshold, "token": ladder.token })));
            self.decision(
                "bot_score_above_threshold",
                audit(json!({ "captchaType": CaptchaType::Image.as_str(), "solvedImagesCount": scored_rounds, "triggeredDetectorCount": ladder.decrypted.triggered_detectors.as_ref().map_or(0, Vec::len) })),
            );
            return self.image(common, scored_rounds, FrictionlessReason::BotScoreAboveThreshold).await;
        }
        if ladder.current_url.is_none() {
            self.decision("missing_current_url", audit(json!({ "captchaType": CaptchaType::Image.as_str(), "token": ladder.token })));
            return self.image(common, clamp(base_rounds, settings), FrictionlessReason::MissingCurrentUrl).await;
        }
        self.decision("default_pow", audit(json!({ "captchaType": CaptchaType::Pow.as_str() })));

        self.send_captcha(CaptchaType::Pow, &common.with(Vec::new())).await.map(Outcome::Json)
    }

    /// `handleAccessPolicy`: `None` when the rule leaves the decision to what follows, with
    /// the score it raised.
    async fn handle_access_policy(&mut self, rule: Option<&AccessRule>, common: &Common, settings: Option<&Value>, score: Score, components: Components, scope: &Value) -> Result<Result<Outcome, (Score, Components)>, String> {
        let Some(rule) = rule else {
            return Ok(Err((score, components)));
        };
        self.set_matched_rule(rule);
        self.logger.info(|| {
            LogRecord::msg("User access policy matched").with_data(json!({
                "policy": serde_json::to_value(rule).unwrap_or(Value::Null),
                "captchaType": rule.policy.captcha_type.map(CaptchaType::as_str),
                "userScope": scope,
            }))
        });
        let penalty: f64 = rule.policy.frictionless_score.map(|score| score.get()).filter(|score| *score != 0.0 && !score.is_nan()).unwrap_or(self.config.penalties.PENALTY_ACCESS_RULE.get());
        let score: Score = score.add(penalty);
        let mut components: Components = components;
        components.set("accessPolicy", Bson::Double(penalty));
        self.update_score(score, &components);
        if rule.policy.kind == AccessPolicyType::Block {
            self.decision("block", json!({ "captchaType": CaptchaType::Image.as_str() }));
            self.register_blocked_session(CaptchaType::Image, &common.with(vec![("solvedImagesCount", rounds(max_rounds(settings))), ("reason", reason(FrictionlessReason::AccessPolicyBlock))])).await?;
            return Ok(Ok(Outcome::Refused(CodedError::new(ErrorCode::AccessPolicyBlock, ErrorSite::new("PROV-89")).with_status(401))));
        }
        if let Some(threshold) = settings.and_then(|settings| settings.get("autoBanScoreThreshold")).filter(|value| !value.is_null()).and_then(Value::as_f64) {
            if score.number() >= threshold {
                self.decision("auto_ban_score", json!({ "botScore": score.number(), "autoBanThreshold": threshold, "captchaType": rule.policy.captcha_type.map(CaptchaType::as_str) }));
                let blocked_type: CaptchaType = rule.policy.captcha_type.filter(|captcha_type| is_concrete(*captcha_type)).unwrap_or(CaptchaType::Image);
                self.register_blocked_session(blocked_type, &common.with(vec![("solvedImagesCount", rounds(max_rounds(settings))), ("reason", reason(FrictionlessReason::AutoBanScore))])).await?;
                return Ok(Ok(refused(ErrorCode::Unauthorized, "PROV-90")));
            }
        }
        let Some(captcha_type) = rule.policy.captcha_type.filter(|captcha_type| is_concrete(*captcha_type)) else {
            return Ok(Err((score, components)));
        };
        self.decision("user_access_policy", json!({ "captchaType": captcha_type.as_str() }));
        let solved: Option<f64> = rule.policy.solved_images_count().map(|count| count.get());
        let rounds_for_type: Option<f64> = match captcha_type {
            CaptchaType::Image => Some(match solved.filter(|count| *count != 0.0 && !count.is_nan()) {
                Some(count) => clamp(count, settings),
                None => max_rounds(settings),
            }),
            CaptchaType::Puzzle => rule.policy.severity.map(|severity| severity.get()).or(solved),
            _ => None,
        };
        let mut over: Vec<(&'static str, Option<Bson>)> = Vec::new();
        if let Some(count) = rounds_for_type {
            over.push(("solvedImagesCount", rounds(count)));
        }
        over.push(("reason", reason(FrictionlessReason::UserAccessPolicy)));
        self.send_captcha_routed(captcha_type, &common.with(over), false).await.map(|answer| Ok(Outcome::Json(answer)))
    }

    /// `handleFrictionlessTrafficFilter`.
    async fn handle_traffic_filter(&self, ip_info: Option<&IpInfoResponse>, settings: Option<&Value>, common: &Common) -> Result<Option<Outcome>, String> {
        let Some(filter) = settings.and_then(|settings| settings.get("trafficFilter")).filter(|filter| filter.is_object()) else {
            return Ok(None);
        };
        let filter: crate::tasks::traffic::TrafficFilterView = serde_json::from_value(filter.clone()).unwrap_or_default();
        let result = crate::tasks::traffic::check_traffic_filter(ip_info, &filter, &[], None);
        let Some(resolved) = crate::tasks::traffic::resolve_challenge_policy(&result.matches) else {
            return Ok(None);
        };
        self.logger.info(|| {
            LogRecord::msg("Traffic filter applied challenge overrides").with_data(json!({
                "categories": resolved.source_categories.iter().map(|category| category.as_str()).collect::<Vec<&str>>(),
                "captchaType": resolved.captcha_type.map(CaptchaType::as_str),
                "powDifficulty": resolved.pow_difficulty,
                "solvedImagesCount": resolved.solved_images_count,
                "puzzleTolerance": resolved.puzzle_tolerance,
            }))
        });
        let categories: Vec<&str> = resolved.source_categories.iter().map(|category| category.as_str()).collect();
        let dispatch = |captcha_type: CaptchaType| self.decision("traffic_filter", json!({ "captchaType": captcha_type.as_str(), "categories": categories }));
        let answer: Option<Value> = match resolved.captcha_type {
            Some(CaptchaType::Image) => {
                dispatch(CaptchaType::Image);
                let count: f64 = match resolved.solved_images_count.filter(|count| *count != 0.0 && !count.is_nan()) {
                    Some(count) => clamp(count, settings),
                    None => max_rounds(settings),
                };
                Some(self.send_captcha(CaptchaType::Image, &common.with(vec![("solvedImagesCount", rounds(count))])).await?)
            }
            Some(CaptchaType::Pow) => {
                dispatch(CaptchaType::Pow);
                let extra = resolved.pow_difficulty.map(|difficulty| vec![("powDifficulty", Some(Bson::Double(difficulty)))]).unwrap_or_default();
                Some(self.send_captcha(CaptchaType::Pow, &common.with(extra)).await?)
            }
            Some(CaptchaType::Puzzle) => {
                dispatch(CaptchaType::Puzzle);
                Some(self.send_captcha(CaptchaType::Puzzle, &common.with(Vec::new())).await?)
            }
            Some(CaptchaType::IconOrder) => {
                dispatch(CaptchaType::IconOrder);
                Some(self.send_captcha(CaptchaType::IconOrder, &common.with(Vec::new())).await?)
            }
            _ => None,
        };
        Ok(answer.map(Outcome::Json))
    }
}

/// `MISSING_TOKEN_IMAGE_ROUNDS`.
pub const MISSING_TOKEN_IMAGE_ROUNDS: f64 = 3.0;
/// `MISSING_HEAD_HASH_IMAGE_ROUNDS`.
pub const MISSING_HEAD_HASH_IMAGE_ROUNDS: f64 = 2.0;
/// `DECRYPTION_FAILED_IMAGE_ROUNDS`.
pub const DECRYPTION_FAILED_IMAGE_ROUNDS: f64 = 3.0;

/// `buildFrictionlessMaintenanceResponse`: a PoW session id that no record backs.
fn maintenance_answer(prefix: &str) -> Value {
    json!({ "captchaType": CaptchaType::Pow.as_str(), "sessionId": format!("{prefix}-{}", uuid::Uuid::new_v4()), "status": "ok" })
}

/// What a frictionless request ends with: JSON with the honeypot header when the site has one,
/// a refusal sent as it is, or an error passed on to the error handler.
enum Answer {
    Json(Value, Option<String>),
    Refused(CodedError),
    Error(CodedError),
}

/// getFrictionlessCaptchaChallenge/handler.ts.
pub async fn frictionless_route(state: &ChallengeState, request: Request) -> Response {
    let logger: Logger = logger_of(&request);
    let requested: Requested = Requested::of(&request);
    let path: String = request.uri().path().to_string();
    let method: String = request.method().to_string();
    let (parts, _) = request.into_parts();
    let mut puzzle_key: Option<(http::HeaderName, http::HeaderValue)> = None;
    let answer: Answer = match frictionless(state, &parts, &logger, &mut puzzle_key).await {
        Ok(answer) => answer,
        Err(error) => {
            logger.error(|| LogRecord::msg("Error in frictionless captcha challenge").with_err(error.to_json()));
            Answer::Error(CodedError::new(ErrorCode::InvalidRequest, ErrorSite::new("PROV-7")).with_message("BadRequest").with_cause(error))
        }
    };
    let mut response: Response = match answer {
        Answer::Json(body, honeypot) => {
            let headers = honeypot
                .and_then(|value| http::HeaderValue::from_str(&value).ok())
                .map(|value| (http::HeaderName::from_static(crate::honeypot::HONEYPOT_HEADER), value))
                .into_iter()
                .collect();
            send_json(&requested, StatusCode::OK, headers, &body)
        }
        Answer::Refused(error) => crate::api::pipeline::send_prosopo_error(&requested, &error),
        Answer::Error(error) => crate::api::pipeline::handle_errors_with(&requested, error, Some(&logger)),
    };
    if let Some((name, value)) = puzzle_key {
        response.headers_mut().insert(name, value);
    }
    let status: u16 = response.status().as_u16();
    logger.info(|| LogRecord::msg("Frictionless response finished").with_data(json!({ "status": status, "path": path, "method": method })));
    response
}

fn thrown(message: impl Into<String>) -> Thrown {
    Thrown::from(JsError::new(message))
}

/// `resolveRefreshLineage`'s answer: the lineage the new session carries and what it replaced.
struct Refresh {
    refresh_of: String,
    count: f64,
    after_ms: f64,
    replaced_type: CaptchaType,
    replaced_reason: Option<String>,
}

/// refreshLineage.ts's `resolveRefreshLineage`: only a session of the same site, user and
/// address can be refreshed.
async fn resolve_refresh_lineage(services: &VerifyServices, refresh_of: Option<&str>, site_key: &str, hash: &str, now: DateTime) -> Result<Option<Refresh>, Thrown> {
    let Some(refresh_of) = refresh_of.filter(|id| !id.is_empty()) else {
        return Ok(None);
    };
    let Some(replaced) = services.db.get_session_record_by_session_id(refresh_of).await? else {
        return Ok(None);
    };
    if replaced.site_key.as_deref() != Some(site_key) || replaced.user_sitekey_ip_hash.as_deref() != Some(hash) {
        return Ok(None);
    }
    Ok(Some(Refresh {
        refresh_of: refresh_of.to_string(),
        count: replaced.refresh_count.unwrap_or(0.0) + 1.0,
        after_ms: crate::util::js_max(0.0, (now.timestamp_millis() - replaced.created_at.timestamp_millis()) as f64),
        replaced_type: replaced.captcha_type,
        replaced_reason: replaced.reason.clone(),
    }))
}

/// refreshLineage.ts's `isUserImageChoiceActive`: a puzzle's switch to image, or an image the
/// user chose staying an image until they ask for the puzzle back. `replaced` is the refreshed
/// session's type and reason.
pub(crate) fn user_image_choice_active(switch_to_image: bool, switch_to_puzzle: bool, replaced: Option<(CaptchaType, Option<&str>)>, switch_enabled: bool) -> bool {
    let Some((replaced_type, replaced_reason)) = replaced.filter(|_| switch_enabled) else {
        return false;
    };
    match replaced_type {
        CaptchaType::Puzzle => switch_to_image,
        CaptchaType::Image => replaced_reason == Some(FrictionlessReason::PuzzleUserSwitch.as_str()) && !switch_to_puzzle,
        _ => false,
    }
}

/// constants.ts's `isRefreshLimitSwitchEnabled`: a site pinned to puzzle only gets the image
/// after enough refreshes when it offers the switch.
pub(crate) fn refresh_limit_switch_enabled(settings: Option<&Value>) -> bool {
    settings.and_then(|settings| settings.get("captchaType")).and_then(Value::as_str) != Some(CaptchaType::Puzzle.as_str()) || crate::tasks::puzzle::is_puzzle_image_switch_available(settings)
}

/// The number of touch events in a packed `c2`, after its three header fields.
const PACKED_TOUCH_HEADER_LENGTH: usize = 3;

/// decryptSolveDevice.ts's `incomingSolveDeviceSignals`: packed (`d`, `c2`) or named
/// (`deviceCapability`, `collector2`) behavioural data, as solve readings. A device reading
/// that is not a string is kept as it came.
fn incoming_solve_device(behaviour: &crate::tasks::decoded::DecodedObject) -> Document {
    use crate::tasks::decoded::DecodedValue;
    let mut out: Document = Document::new();
    let packed_touches = behaviour.get("c2").and_then(DecodedValue::as_array);
    if packed_touches.is_some() || behaviour.get("d").and_then(DecodedValue::as_str).is_some() {
        if let Some(device) = behaviour.get("d") {
            out.insert("deviceCapability", device.to_bson());
        }
        if let Some(touches) = packed_touches {
            out.insert("touchEventCount", prosopo_types_database::number::js_number(touches.len().saturating_sub(PACKED_TOUCH_HEADER_LENGTH) as f64));
        }
        return out;
    }
    if let Some(device) = behaviour.get("deviceCapability") {
        out.insert("deviceCapability", device.to_bson());
    }
    let length: Option<f64> = match behaviour.get("collector2") {
        Some(DecodedValue::Array(items)) => Some(items.len() as f64),
        Some(DecodedValue::String(text)) => Some(text.encode_utf16().count() as f64),
        _ => None,
    };
    if let Some(length) = length {
        out.insert("touchEventCount", prosopo_types_database::number::js_number(length));
    }
    out
}

/// retrySolveDevice.ts's `isSameAddress`: both composite addresses read, of one family, the same
/// and not zero.
fn is_same_address(a: Option<&Bson>, b: &Bson) -> bool {
    let (Some(Bson::Document(a)), Bson::Document(b)) = (a, b) else {
        return false;
    };
    let read = |document: &Document| -> Option<(String, u128)> {
        let composite: prosopo_database::records::CompositeIpAddress = bson::deserialize_from_document(document.clone()).ok()?;
        let address = crate::composite_ip::get_ip_address_from_composite(&composite).ok()?;
        Some((document.get_str("type").ok()?.to_string(), address.big_int()))
    };
    match (read(a), read(b)) {
        (Some((left_type, left)), Some((right_type, right))) => left_type == right_type && left != 0 && left == right,
        _ => false,
    }
}

/// retrySolveDevice.ts's `resolveRetrySolveDevice`: a retry of a failed puzzle, from the same
/// site, user, JA4, user agent and address, carries that puzzle's solve readings, once.
async fn resolve_retry_solve_device(services: &VerifyServices, retry_of: Option<&str>, site_key: &str, user: &str, ip_address: &Bson, user_agent: &str, ja4: Option<&str>) -> Result<Option<(String, Document)>, Thrown> {
    let (Some(retry_of), Some(ja4)) = (retry_of.filter(|id| !id.is_empty()), ja4.filter(|ja4| !ja4.is_empty())) else {
        return Ok(None);
    };
    let Some((_, record)) = services.db.get_interactive_captcha_record_for_verify(prosopo_database::challenges::Interactive::Puzzle, retry_of).await? else {
        return Ok(None);
    };
    let text = |key: &str| record.get_str(key).ok();
    let disapproved: bool = record.get_document("result").ok().and_then(|result| result.get_str("status").ok()) == Some("Disapproved");
    let agent: Option<&str> = record.get_document("headers").ok().and_then(|headers| headers.get_str("user-agent").ok());
    if record.get_bool("userSubmitted").ok() != Some(true)
        || !disapproved
        || text("dappAccount") != Some(site_key)
        || text("userAccount") != Some(user)
        || text("ja4") != Some(ja4)
        || agent != Some(user_agent)
        || !is_same_address(record.get("ipAddress"), ip_address)
    {
        return Ok(None);
    }
    let lean: Map<String, Value> = match lean_json(&Bson::Document(record.clone())) {
        Value::Object(fields) => fields,
        _ => Map::new(),
    };
    let Some(behaviour) = crate::stored_behaviour::stored_behaviour(&lean, None) else {
        return Ok(None);
    };
    let mut device: Document = Document::new();
    if let Some(capability) = behaviour.get("d") {
        device.insert("deviceCapability", prosopo_types_database::number::json_to_bson(capability));
    }
    if let Some(touches) = behaviour.get("c2").and_then(Value::as_array) {
        device.insert("touchEventCount", prosopo_types_database::number::js_number(touches.len() as f64));
    }
    let challenge: &str = text("challenge").unwrap_or(retry_of);
    if !services.db.claim_puzzle_captcha_retry(challenge).await? {
        return Ok(None);
    }
    Ok(Some((retry_of.to_string(), device)))
}

async fn frictionless(state: &ChallengeState, request: &http::request::Parts, logger: &Logger, puzzle_key: &mut Option<(http::HeaderName, http::HeaderValue)>) -> Result<Answer, Thrown> {
    let raw: Value = request.extensions.get::<RequestBody>().map_or_else(|| json!({}), |body| body.0.clone());
    let parsed: Value = get_frictionless_captcha_challenge_request_body().validate(Some(&raw)).map_err(|issues| Thrown::from(crate::api::challenge::zod_cause(&issues)))?;
    let text = |key: &str| parsed.get(key).and_then(Value::as_str);
    let token: &str = text("token").unwrap_or_default();
    let head_hash: &str = text("headHash").unwrap_or_default();
    let dapp: &str = text("dapp").unwrap_or_default();
    let user: &str = text("user").unwrap_or_default();
    let detector_session_id: Option<&str> = text("detectorSessionId");
    let client_session_id: Option<&str> = text("clientSessionId").filter(|id| !id.is_empty());
    let behavioural_data: Option<&str> = text("behavioralData").filter(|data| !data.is_empty());
    let switch_to_image: bool = parsed.get("switchToImage").and_then(Value::as_bool) == Some(true);
    let switch_to_puzzle: bool = parsed.get("switchToPuzzle").and_then(Value::as_bool) == Some(true);
    let widget_slot: Option<f64> = parsed.get("widgetSlot").and_then(Value::as_f64);
    let bypass_key_hash: Option<String> = text("bypassKey").filter(|key| !key.is_empty()).map(prosopo_user_access_policy::hash_bypass_key);
    let webrtc_report: Option<&Value> = parsed.get("webrtc").filter(|report| !report.is_null());
    let fingerprint_summary: Option<Map<String, Value>> =
        crate::fingerprint_summary::summarise_fingerprint_proof(text("fingerprintProof")).map_err(|thrown| Thrown::from(JsError::builtin("TypeError", thrown.0)))?;
    let current_url: Option<String> = prosopo_util::sanitise_page_url(text("currentUrl"));
    let iframe_url: Option<String> = prosopo_util::sanitise_page_url(text("iframeUrl"));
    let is_protect: bool = prosopo_util::is_protect_deployment(current_url.as_deref(), iframe_url.as_deref());
    let session_token: String = if token.is_empty() { format!("notoken-{}", uuid::Uuid::new_v4()) } else { token.to_string() };
    let signals: Option<RequestSignals> = request.extensions.get::<RequestSignals>().cloned();
    let normalized_ip: String = signals.as_ref().map(|signals| signals.ip.clone()).unwrap_or_default();
    if let Some(secret) = state.pair.as_ref().and_then(|pair| crate::tasks::puzzle_key::puzzle_key_secret(pair).ok()) {
        *puzzle_key = crate::tasks::puzzle_key::puzzle_key_header(&normalized_ip, &secret);
    }
    let mode: &str = if text("mode") == Some("invisible") { "invisible" } else { "visible" };
    logger.info(|| {
        LogRecord::msg("Frictionless handler entry").with_data(json!({
            "token": token, "user": user, "dapp": dapp, "normalizedIp": normalized_ip,
            "ja4": signals.as_ref().map(|signals| signals.ja4.clone()), "path": request.uri.path(), "method": request.method.as_str(), "mode": mode,
        }))
    });
    if state.maintenance.get() {
        logger.info(|| LogRecord::msg("Maintenance mode active - returning dummy PoW captcha session").with_data(json!({ "dapp": dapp, "user": user })));
        return Ok(Answer::Json(maintenance_answer(&state.session_id_prefix), None));
    }
    if prosopo_types::client::get_test_site_key_mode(dapp).is_some() {
        logger.warn(|| LogRecord::msg("Reserved TEST site key - returning invisible PoW session").with_data(json!({ "dapp": dapp, "user": user })));
        return Ok(Answer::Json(maintenance_answer(&state.session_id_prefix), None));
    }
    let services: &Arc<VerifyServices> = state.services.as_ref().ok_or_else(|| thrown("db not setup! Please call isReady() first"))?;
    let config: &FrictionlessConfig = &state.frictionless;
    let hash: String = crate::hashing::hash_user_ip(user, &normalized_ip, dapp, widget_slot);
    let pool: Arc<DetectorBundlePool> = state.pool.read().map_or_else(|poisoned| poisoned.into_inner().clone(), |pool| pool.clone());
    let now: DateTime = services.db.source().now();
    let mut manager: Manager<'_> = Manager {
        state,
        services,
        config,
        logger,
        params: None,
        routing: None,
        allowed: None,
        audio_alternative: false,
        image_switch: false,
        refresh_limit_switch: true,
        now,
        detector_bundle: tokio::sync::OnceCell::new(),
    };
    let simd_readings = async {
        let encrypted: &str = text("simdReadings").filter(|readings| !readings.is_empty())?;
        let bundle = manager.resolve_bundle_by_detector_session(&pool, detector_session_id, &normalized_ip).await.map(|(_, bundle)| bundle);
        manager.detection(&pool).decrypt_simd_readings_for_attach(encrypted, bundle.as_ref()).await
    };
    let solve_device = async {
        let encrypted: &str = behavioural_data?;
        let bundle = manager.resolve_bundle_by_detector_session(&pool, detector_session_id, &normalized_ip).await.map(|(_, bundle)| bundle);
        let decrypted = manager.detection(&pool).decrypt_behavioral_data(encrypted, bundle.as_ref()).await?;
        Some(incoming_solve_device(&decrypted))
    };
    let dedup = async {
        let existing = services.db.get_session_record_by_token(token).await?;
        let session = services.db.get_session_by_user_sitekey_ip_hash(&hash).await?;
        if session.is_none() {
            if let Some(queue) = services.write_queue() {
                if let Some(stale) = queue.get_cached_session_by_hash(&hash).await {
                    logger.warn(|| LogRecord::msg("Evicting stale Redis dedup pointer").with_data(json!({ "userSitekeyIpHash": hash, "staleSessionId": stale })));
                    futures_util::join!(queue.invalidate_cached_session_by_hash(&hash), queue.invalidate_cached_session(&stale));
                }
            }
        }
        Ok::<_, Thrown>((existing, session))
    };
    let stun_socket: Option<&str> = config.stun_probe.as_ref().map(|probe| probe.socket_path.as_str());
    let webrtc = crate::webrtc_signal::evaluate_web_rtc(webrtc_report, &normalized_ip, stun_socket, services.ip_info.as_deref(), logger);
    let (decoded_simd, frictionless_solve_device, dedup, client, webrtc) = futures_util::join!(simd_readings, solve_device, dedup, services.db.get_client_record(dapp), webrtc);
    let (existing_token, dedup) = dedup?;
    let client = client?;
    let webrtc: Option<Value> = webrtc.map_err(thrown)?;
    if let Some(existing) = &existing_token {
        logger.info(|| LogRecord::msg("Token has already been used").with_data(json!({ "token": existing.token })));
        return Ok(Answer::Error(
            CodedError::new(ErrorCode::InvalidRequest, ErrorSite::new("PROV-5")).with_message("BadRequest").with_context(ErrorRecord::new().with("siteKey", dapp).with("user", user)),
        ));
    }
    let Some(client) = client else {
        return Ok(Answer::Error(CodedError::new(ErrorCode::SiteKeyNotRegistered, ErrorSite::new("PROV-6")).with_context(ErrorRecord::new().with("siteKey", dapp))));
    };
    let settings: Option<Value> = crate::tasks::request::settings_json(&client);
    manager.audio_alternative = crate::tasks::audio_alternative::is_audio_alternative_enabled(settings.as_ref());
    let allowed: AllowedTypes = resolve_site_allowed_captcha_types(settings.as_ref(), Some(client.tier));
    manager.allowed = Some(allowed);
    let honeypot: Option<String> = crate::honeypot::honeypot_header(settings.as_ref(), &config.phrase_bank, (state.env)("PROSOPO_HONEYPOT_PHRASE_BANK_PATH").as_deref(), services.db.source().random(), logger);
    let json_answer = |body: Value| Answer::Json(body, honeypot.clone());

    let flat_headers: Document = request_headers_document(&request.headers);
    let header_map: std::collections::HashMap<String, String> = flat_headers.iter().filter_map(|(key, value)| value.as_str().map(|text| (key.clone(), text.to_string()))).collect();
    let node_env: Option<String> = (state.env)("NODE_ENV");
    let web_bot_auth = prosopo_web_bot_auth::verify_web_bot_auth(
        &prosopo_web_bot_auth::VerifiableRequest {
            method: request.method.to_string(),
            url: format!("https://{}{}", header(&request.headers, "host").unwrap_or_default(), request.uri),
            headers: header_map.clone(),
        },
        &prosopo_web_bot_auth::JwksResolverOptions { allow_local_signers: matches!(node_env.as_deref(), Some("test") | Some("development")), ..Default::default() },
    )
    .await
    .map_err(|error| thrown(format!("{error:?}")))?;
    let signer_url: Option<String> = match &web_bot_auth {
        prosopo_web_bot_auth::VerifyResult::Verified { signer_url, .. } => Some(signer_url.clone()),
        prosopo_web_bot_auth::VerifyResult::Failed(reason) => {
            if reason.as_str() != "no-signature-headers" {
                logger.info(|| LogRecord::msg("Web Bot Auth signature rejected").with_data(json!({ "reason": reason.as_str(), "signatureAgent": header(&request.headers, "signature-agent") })));
            }
            None
        }
    };
    let ip_info: Option<&IpInfoResponse> = signals.as_ref().and_then(|signals| signals.ip_info.as_ref());
    let valid_info = match ip_info {
        Some(IpInfoResponse::Valid(info)) => Some(info),
        _ => None,
    };
    let country_code: Option<String> = valid_info.and_then(|info| info.country_code.clone());
    let asn: Option<f64> = valid_info.and_then(|info| info.asn_number.map(|asn| asn.get()));
    let user_agent_header: String = header(&request.headers, "user-agent").unwrap_or_default();
    let ja4: Option<String> = signals.as_ref().map(|signals| signals.ja4.clone()).filter(|ja4| !ja4.is_empty());
    let tcp_mss: Option<f64> = signals.as_ref().and_then(|signals| signals.raw_tls.tcp_mss);
    let scope: Value = crate::api::block::get_request_user_scope(crate::api::block::ScopeSignals {
        user_agent: Some(user_agent_header.as_str()),
        ja4: ja4.as_deref(),
        ip: Some(normalized_ip.as_str()),
        user: Some(user),
        head_hash: None,
        coords: None,
        country_code: country_code.as_deref(),
        asn,
        web_bot_auth_agent: signer_url.as_deref(),
        bypass_key_hash: bypass_key_hash.as_deref(),
    });
    let lookup = || async {
        let storage = services.db.get_user_access_rules_storage().map_err(|error| thrown(crate::legacy_bridge::message(&error)))?;
        crate::api::block::get_prioritised_access_rule(
            Arc::new(storage),
            &services.verdict_cache,
            &scope,
            Some(dapp),
            &crate::api::block::normalize_headers_for_matching(&request.headers),
            crate::api::block::PrioritisedRuleOptions::default(),
        )
        .await
        .map_err(thrown)
    };
    let stored_ip_info: Option<Bson> = ip_info.map(ip_info_literal).transpose().map_err(thrown)?;
    let device = |web_view: bool| {
        crate::device_platform::derive_device(&crate::device_platform::DeviceInputs {
            user_agent: &user_agent_header,
            headers: Some(&flat_headers),
            ip_info: ip_info.map(|info| (matches!(info, IpInfoResponse::Valid(_)), valid_info.and_then(|info| info.is_mobile))),
            tcp_mss,
            web_view,
            solve: None,
        })
    };

    if let Some(dedup) = dedup {
        let rules: Vec<AccessRule> = lookup().await?;
        let policy: Option<&AccessRule> = rules.iter().find(|rule| rule.policy.defer_to_verify != Some(true));
        let cached_type: CaptchaType = dedup.captcha_type;
        let conflicts_with_policy: bool = policy.is_some_and(|rule| {
            matches!(rule.policy.kind, AccessPolicyType::Block | AccessPolicyType::Allow) || rule.policy.captcha_type.is_some_and(|captcha_type| captcha_type != cached_type)
        });
        let routed_type: CaptchaType = if normalized_ip.is_empty() {
            cached_type
        } else {
            let baseline: RoutingBaseline = RoutingBaseline { captcha_type: cached_type, solved_images_count: dedup.solved_images_count, pow_difficulty: dedup.pow_difficulty };
            let replay_webrtc: Option<Value> = webrtc.clone().or_else(|| dedup.webrtc.as_ref().map(stringified_json).filter(|webrtc| !webrtc.is_null()));
            let mut raw: Map<String, Value> = request_raw(&flat_headers, &user_agent_header, signals.as_ref(), replay_webrtc.as_ref());
            page_and_site_raw(&mut raw, dedup.current_url.as_deref(), dedup.iframe_url.as_deref(), client.settings.as_ref());
            raw.insert("mode".to_string(), json!(dedup.mode.map_or(mode, |mode| mode.as_str())));
            site_mode_and_profile(&mut raw, client.settings.as_ref());
            if let Some(triggered) = dedup.score_components.triggered_detectors.as_ref().filter(|triggered| !triggered.is_empty()) {
                raw.insert("triggeredDetectors".to_string(), json!(triggered));
            }
            let context: RoutingContext = RoutingContext {
                dapp_account: dapp.to_string(),
                user_account: user.to_string(),
                tier: None,
                ip: normalized_ip.clone(),
                country_code: country_code.clone().filter(|code| !code.is_empty()),
                score: dedup.score,
                platform: device(dedup.web_view).platform.to_json(),
                raw,
                d: dedup.d.as_ref().map(stringified_json),
                refresh: None,
            };
            let counters = services.usage_counters().map(|counters| counters.as_ref());
            services.decisions.apply_router(counters, &baseline, &context, "route", logger).await.captcha_type
        };
        let policy_names_type: bool = policy.and_then(|rule| rule.policy.captcha_type).is_some_and(is_concrete);
        let conflicts_with_routing: bool = !policy_names_type && coerce_to_enabled_captcha_type(routed_type, Some(allowed), None) != cached_type;
        let conflicts_with_allowed: bool = coerce_to_enabled_captcha_type(cached_type, Some(allowed), None) != cached_type;
        let mut bundle_conflict: Option<String> = None;
        if let (Some(_), Some(cached_bundle)) = (detector_session_id.filter(|id| !id.is_empty()), dedup.bundle_id.as_deref()) {
            if let Some((incoming, _)) = manager.resolve_bundle_by_detector_session(&pool, detector_session_id, &normalized_ip).await {
                if incoming != cached_bundle {
                    bundle_conflict = Some(incoming);
                }
            }
        }
        if conflicts_with_policy || conflicts_with_routing || conflicts_with_allowed {
            logger.info(|| {
                let mut data: Map<String, Value> = Map::new();
                data.insert("userSitekeyIpHash".to_string(), json!(hash));
                data.insert("sessionId".to_string(), json!(dedup.session_id));
                data.insert("cachedCaptchaType".to_string(), json!(cached_type.as_str()));
                if conflicts_with_policy {
                    data.insert("policyType".to_string(), json!(policy.map(|rule| rule.policy.kind.as_str())));
                    data.insert("policyCaptchaType".to_string(), json!(policy.and_then(|rule| rule.policy.captcha_type).map(CaptchaType::as_str)));
                }
                if conflicts_with_routing {
                    data.insert("routedCaptchaType".to_string(), json!(routed_type.as_str()));
                }
                if conflicts_with_allowed {
                    data.insert("allowedCaptchaTypes".to_string(), allowed_types_json(allowed));
                }
                LogRecord::msg("Evicting reused session: cached captchaType conflicts with access policy, routing machine or allowed types").with_data(Value::Object(data))
            });
            services.db.check_and_remove_session(&dedup.session_id).await?;
            if let Some(queue) = services.write_queue() {
                futures_util::join!(queue.invalidate_cached_session(&dedup.session_id), queue.invalidate_cached_session_by_hash(&hash));
            }
        } else {
            if let Some(incoming) = &bundle_conflict {
                logger.info(|| {
                    LogRecord::msg("Rebinding reused session bundleId to match incoming detector").with_data(json!({
                        "userSitekeyIpHash": hash, "sessionId": dedup.session_id, "cachedBundleId": dedup.bundle_id, "incomingBundleId": incoming,
                    }))
                });
                let mut cached: Map<String, Value> = Map::new();
                cached.insert("bundleId".to_string(), json!(incoming));
                services.update_session_record_with_cache(&dedup.session_id, (cached, doc! { "bundleId": incoming }), false, logger).await;
            }
            logger.info(|| LogRecord::msg("Reusing existing session for user-IP-sitekey combination").with_data(json!({ "userSitekeyIpHash": hash, "sessionId": dedup.session_id, "captchaType": cached_type.as_str() })));
            manager.decision("reuse_session", json!({ "captchaType": cached_type.as_str(), "sessionId": dedup.session_id }));
            return Ok(json_answer(session_answer(cached_type, &dedup.session_id, &|name: &str| (state.env)(name), manager.audio_alternative)));
        }
    }

    let ip_address: Bson = Bson::Document(get_composite_ip_address(&normalized_ip).to_document());
    let mut tls: Vec<(String, Option<Bson>)> = Vec::new();
    if let Some(signals) = &signals {
        if let Ok(Value::Object(fields)) = serde_json::to_value(signals.timing) {
            tls.extend(fields.into_iter().map(|(key, value)| (key, Some(prosopo_types_database::number::json_to_bson(&value)))));
        }
        tls.extend(signals.raw_tls.record_entries().into_iter().map(|(key, value)| (key, Some(prosopo_types_database::number::json_to_bson(&value)))));
    }
    let common: Common = Common { hash: hash.clone(), dapp: dapp.to_string(), ip_info: stored_ip_info.clone(), headers: flat_headers.clone() };

    let refresh: Option<Refresh> = resolve_refresh_lineage(services, text("refreshOf"), dapp, &hash, now).await?;
    let retry: Option<(String, Document)> = match resolve_retry_solve_device(services, text("retryOf"), dapp, user, &ip_address, &user_agent_header, ja4.as_deref()).await {
        Ok(retry) => retry,
        Err(error) => {
            logger.warn(|| LogRecord::msg("Failed to resolve the puzzle a retry replaces").with_err(error.to_json()));
            None
        }
    };
    let solve_device: Option<Document> = retry.as_ref().map(|(_, device)| device.clone()).or(frictionless_solve_device);
    manager.image_switch = user_image_choice_active(
        switch_to_image,
        switch_to_puzzle,
        refresh.as_ref().map(|refresh| (refresh.replaced_type, refresh.replaced_reason.as_deref())),
        crate::tasks::puzzle::is_puzzle_image_switch_available(settings.as_ref()),
    );
    manager.refresh_limit_switch = refresh_limit_switch_enabled(settings.as_ref());
    let lineage: Vec<(&'static str, Option<Bson>)> = refresh.as_ref().map_or_else(Vec::new, |refresh| {
        vec![
            ("refreshOf", Some(Bson::String(refresh.refresh_of.clone()))),
            ("refreshCount", Some(prosopo_types_database::number::js_number(refresh.count))),
            ("refreshedAfterMs", Some(prosopo_types_database::number::js_number(refresh.after_ms))),
        ]
    });
    let retry_fields: Vec<(&'static str, Option<Bson>)> =
        retry.as_ref().map_or_else(Vec::new, |(retry_of, device)| vec![("retryOf", Some(Bson::String(retry_of.clone()))), ("solveDevice", Some(Bson::Document(device.clone())))]);
    let webrtc_bson: Option<Bson> = webrtc.as_ref().map(prosopo_types_database::number::json_to_bson);
    let fingerprint_bson: Option<Bson> = fingerprint_summary.map(|summary| prosopo_types_database::number::json_to_bson(&Value::Object(summary)));

    let allow_inputs: AllowInputs<'_> = AllowInputs {
        token: &session_token,
        ip_address: &ip_address,
        signer_url: signer_url.as_deref(),
        dapp,
        hash: &hash,
        headers: &flat_headers,
        ip_info: stored_ip_info.clone().filter(|_| valid_info.is_some()),
        client_session_id,
    };

    let signer_rules: Option<Vec<AccessRule>> = if signer_url.is_some() { Some(lookup().await?) } else { None };
    if let Some(rules) = &signer_rules {
        if let Some(block) = rules.iter().find(|rule| rule.policy.defer_to_verify != Some(true) && rule.policy.kind == AccessPolicyType::Block) {
            let mut params: SessionParams = SessionParams::default();
            params.put("token", Some(Bson::String(session_token.clone())));
            params.put("score", Some(Bson::Double(0.0)));
            params.put("threshold", Some(Bson::Double(0.0)));
            params.put("scoreComponents", Some(Bson::Document(doc! { "baseScore": 0.0 })));
            params.put("ipAddress", Some(ip_address.clone()));
            params.put("webView", Some(Bson::Boolean(false)));
            params.put("iFrame", Some(Bson::Boolean(false)));
            params.put("decryptedHeadHash", Some(Bson::String(String::new())));
            params.put("siteKey", Some(Bson::String(dapp.to_string())));
            params.put("ipInfo", stored_ip_info.clone());
            params.put("headers", Some(Bson::Document(flat_headers.clone())));
            params.put("mode", Some(Bson::String(mode.to_string())));
            params.put("webBotAuthAgent", signer_url.clone().map(Bson::String));
            manager.params = Some(params);
            let mut components: Components = Components::default();
            components.set("baseScore", Bson::Double(0.0));
            let zero: Score = Score { value: 0.0, poisoned: false };
            if let Ok(outcome) = manager.handle_access_policy(Some(block), &common, settings.as_ref(), zero, components, &scope).await.map_err(thrown)? {
                return Ok(finish(outcome, &json_answer));
            }
        }
        if let Some(rule) = allowing(rules) {
            return Ok(json_answer(manager.allow(&allow_inputs, &rule).await.map_err(thrown)?));
        }
    }

    let configured: Option<&str> = settings.as_ref().and_then(|settings| settings.get("captchaType")).and_then(Value::as_str).filter(|value| !value.is_empty());
    let bypass = || async {
        let bundle_id: Option<String> = match detector_session_id.filter(|id| !id.is_empty()) {
            Some(_) => manager.resolve_bundle_by_detector_session(&pool, detector_session_id, &normalized_ip).await.map(|(id, _)| id),
            None => None,
        };
        let threshold: f64 = resolve_frictionless_threshold(settings.as_ref().and_then(|settings| settings.get("frictionlessThreshold"))).puzzle;
        let mut over: Vec<(String, Option<Bson>)> = [
            ("token", Some(Bson::String(if token.is_empty() { format!("nodetector-{}", uuid::Uuid::new_v4()) } else { token.to_string() }))),
            ("score", Some(Bson::Double(0.0))),
            ("threshold", Some(Bson::Double(threshold))),
            ("scoreComponents", Some(Bson::Document(doc! { "baseScore": 0.0 }))),
            ("ipAddress", Some(ip_address.clone())),
            ("webView", Some(Bson::Boolean(false))),
            ("iFrame", Some(Bson::Boolean(false))),
            ("decryptedHeadHash", Some(Bson::String(String::new()))),
            ("siteKey", Some(Bson::String(dapp.to_string()))),
            ("ipInfo", stored_ip_info.clone()),
            ("headers", Some(Bson::Document(flat_headers.clone()))),
            ("mode", Some(Bson::String(mode.to_string()))),
            ("userSitekeyIpHash", Some(Bson::String(hash.clone()))),
            ("bundleId", bundle_id.map(Bson::String)),
        ]
        .into_iter()
        .chain(lineage.iter().cloned())
        .chain(retry_fields.iter().cloned())
        .chain([
            ("solveDevice", solve_device.clone().map(Bson::Document)),
            ("webrtc", webrtc_bson.clone()),
            ("webBotAuthAgent", signer_url.clone().map(Bson::String)),
        ])
        .map(|(key, value)| (key.to_string(), value))
        .collect();
        over.extend(tls.iter().cloned());
        over
    };
    if let Some(configured) = configured.filter(|configured| *configured != CaptchaType::Frictionless.as_str()) {
        let over = bypass().await;
        let over: Vec<(&str, Option<Bson>)> = over.iter().map(|(key, value)| (key.as_str(), value.clone())).collect();
        manager.decision("configured_captcha_type", json!({ "captchaType": configured }));
        let captcha_type: CaptchaType = configured
            .parse::<CaptchaType>()
            .ok()
            .filter(|captcha_type| is_concrete(*captcha_type))
            .ok_or_else(|| thrown(format!("Unhandled configured captchaType in /frictionless short-circuit: {configured}")))?;
        let mut over = over;
        if captcha_type == CaptchaType::Image {
            over.push(("solvedImagesCount", rounds(clamp(state.captcha_counts.solved.count.get(), settings.as_ref()))));
        }
        let body: Value = manager.send_captcha(captcha_type, &over).await.map_err(thrown)?;
        return Ok(json_answer(body));
    }
    if pool.size() == 0 {
        let over = bypass().await;
        let over: Vec<(&str, Option<Bson>)> = over.iter().map(|(key, value)| (key.as_str(), value.clone())).collect();
        logger.warn(|| LogRecord::msg("Frictionless decision").with_data(json!({ "requestId": request.extensions.get::<prosopo_api_router::RequestLog>().map(|log| log.request_id.clone()), "decision": "empty_detector_pool_pow_fallback", "captchaType": CaptchaType::Pow.as_str() })));
        if let Some(metrics) = &state.metrics {
            metrics.record_frictionless_decision("empty_detector_pool_pow_fallback");
        }
        return Ok(json_answer(manager.send_captcha(CaptchaType::Pow, &over).await.map_err(thrown)?));
    }

    let lang: LangScore = check_lang_rules(config.l_rules.as_ref(), &header(&request.headers, "accept-language").unwrap_or_default());
    let stores = crate::tasks::request::RequestStores { db: &services.db, write_queue: services.write_queue(), logger };
    let rules_future = async {
        match &signer_rules {
            Some(rules) => Ok(rules.clone()),
            None => lookup().await,
        }
    };
    let (decrypted, validation, rules) = futures_util::join!(manager.decrypt_payload(&pool, token, head_hash, detector_session_id, &normalized_ip), stores.is_valid_request(&client, CaptchaType::Frictionless, None, None), rules_future);
    let rules: Vec<AccessRule> = rules?;
    if let Some(rule) = allowing(&rules) {
        return Ok(json_answer(manager.allow(&allow_inputs, &rule).await.map_err(thrown)?));
    }
    let override_detector: bool = (state.env)("PROSOPO_TEST_FRICTIONLESS_DETECTOR_OVERRIDE").as_deref() == Some("1");
    let base_bot_score: f64 = if override_detector { 0.0 } else { decrypted.base_bot_score };
    let timestamp: f64 = if override_detector { now.timestamp_millis() as f64 } else { decrypted.timestamp };
    let user_id: Option<String> = if override_detector { header(&request.headers, "prosopo-user") } else { decrypted.user_id.clone() };
    let user_agent: Option<String> = if override_detector { Some(crate::hashing::hash_user_agent(&user_agent_header)) } else { decrypted.user_agent.clone() };
    let decryption_failed: bool = !override_detector && decrypted.decryption_failed;
    let decrypted: Decrypted = Decrypted { decryption_failed, ..decrypted };
    let (l_score, poisoned): (f64, bool) = match lang {
        LangScore::Number(score) => (score, false),
        LangScore::Poisoned => (f64::NAN, true),
    };
    let score: Score = Score { value: base_bot_score + if poisoned { 0.0 } else { l_score }, poisoned };
    match validation.map_err(|error| crate::legacy_bridge::from_legacy(&error))? {
        crate::tasks::request::Validation::Valid { .. } => {}
        crate::tasks::request::Validation::Invalid(reason) => {
            return Ok(Answer::Error(
                CodedError::new(crate::api::error_code_for_reason::error_code_for_reason(Some(reason.as_str()), ErrorCode::InvalidRequest), ErrorSite::new("PROV-80"))
                    .with_context(ErrorRecord::new().with("siteKey", dapp).with("user", user)),
            ));
        }
    }
    if let Some(metrics) = state.metrics.as_ref().filter(|_| !poisoned) {
        metrics.record_bot_score(score.value);
        if let Some(triggered) = decrypted.triggered_detectors.as_ref().filter(|triggered| !triggered.is_empty()) {
            metrics.record_detector_triggered(&triggered.iter().map(|detector| prosopo_util::number_to_string(*detector)).collect::<Vec<String>>());
        }
    }
    let ladder = resolve_frictionless_threshold(settings.as_ref().and_then(|settings| settings.get("frictionlessThreshold")));
    let mut components: Components = Components::default();
    components.set("baseScore", Bson::Double(base_bot_score));
    if poisoned {
        components.set("lScore", Bson::String("poisoned language penalty".to_string()));
    } else if l_score != 0.0 && !l_score.is_nan() {
        components.set("lScore", Bson::Double(l_score));
    }
    if let Some(triggered) = decrypted.triggered_detectors.as_ref().filter(|triggered| !triggered.is_empty()) {
        components.set("triggeredDetectors", Bson::Array(triggered.iter().map(|detector| Bson::Double(*detector)).collect()));
    }
    if let Some(penalty) = decrypted.shadow_dom_penalty {
        components.set("shadowDomPenalty", Bson::Boolean(penalty));
    }
    let mut params: SessionParams = SessionParams::default();
    params.put("token", Some(Bson::String(session_token.clone())));
    params.put("score", Some(score.bson()));
    params.put("threshold", Some(Bson::Double(ladder.puzzle)));
    params.put("scoreComponents", Some(components.bson()));
    params.put("ipAddress", Some(ip_address.clone()));
    params.put("webView", Some(Bson::Boolean(decrypted.web_view)));
    params.put("iFrame", Some(Bson::Boolean(decrypted.i_frame)));
    params.put("decryptedHeadHash", Some(Bson::String(decrypted.decrypted_head_hash.clone())));
    params.put("siteKey", Some(Bson::String(dapp.to_string())));
    params.put("currentUrl", current_url.clone().map(Bson::String));
    params.put("iframeUrl", iframe_url.clone().map(Bson::String));
    params.put("isProtect", is_protect.then_some(Bson::Boolean(true)));
    params.put("ipInfo", stored_ip_info.clone());
    params.put("headers", Some(Bson::Document(flat_headers.clone())));
    params.put("mode", Some(Bson::String(mode.to_string())));
    params.put("bundleId", decrypted.bundle_id.clone().map(Bson::String));
    params.put("simdReadings", decoded_simd.map(|readings| crate::tasks::decoded::object_to_bson(&readings)));
    params.put("d", decrypted.d.clone().map(|d| prosopo_types_database::number::json_to_bson(&Value::Object(d))));
    params.put("clientMetaData", client_session_id.map(|id| Bson::Document(doc! { "clientSessionId": id })));
    params.put("fingerprintSummary", fingerprint_bson);
    params.put("webrtc", webrtc_bson.clone());
    for (key, value) in lineage.iter().chain(retry_fields.iter()) {
        params.put(key, value.clone());
    }
    params.put("solveDevice", solve_device.clone().map(Bson::Document));
    for (key, value) in &tls {
        params.put(key, value.clone());
    }
    params.put("webBotAuthAgent", signer_url.clone().map(Bson::String));
    manager.params = Some(params);
    let (image_min, image_max) = bounds(settings.as_ref());
    let mut raw: Map<String, Value> = request_raw(&flat_headers, &user_agent_header, signals.as_ref(), webrtc.as_ref());
    page_and_site_raw(&mut raw, current_url.as_deref(), iframe_url.as_deref(), client.settings.as_ref());
    if let Some(triggered) = decrypted.triggered_detectors.as_ref().filter(|triggered| !triggered.is_empty()) {
        raw.insert("triggeredDetectors".to_string(), json!(triggered));
    }
    raw.insert("mode".to_string(), json!(mode));
    site_mode_and_profile(&mut raw, client.settings.as_ref());
    manager.routing = Some(Routing {
        context: RoutingContext {
            dapp_account: dapp.to_string(),
            user_account: user.to_string(),
            tier: Some(client.tier.as_str().to_string()),
            ip: normalized_ip.clone(),
            country_code: country_code.clone(),
            score: score.number(),
            platform: device(decrypted.web_view).platform.to_json(),
            raw,
            d: decrypted.d.clone().map(Value::Object),
            refresh: refresh.as_ref().map(|refresh| json!({ "count": refresh.count, "afterMs": refresh.after_ms })),
        },
        image_max_rounds: image_max,
        image_min_rounds: image_min,
        base_image_rounds: state.captcha_counts.solved.count.get(),
        puzzle_max_difficulty: settings.as_ref().and_then(|settings| settings.get("puzzleMaxDifficulty")).and_then(Value::as_f64),
    });
    let policy: Option<&AccessRule> = rules.iter().find(|rule| !(rule.policy.defer_to_verify == Some(true) && rule.policy.kind == AccessPolicyType::Block));
    let (score, components) = match manager.handle_access_policy(policy, &common, settings.as_ref(), score, components, &scope).await.map_err(thrown)? {
        Ok(outcome) => return Ok(finish(outcome, &json_answer)),
        Err(raised) => raised,
    };
    if let Some(outcome) = manager.handle_traffic_filter(ip_info, settings.as_ref(), &common).await.map_err(thrown)? {
        return Ok(finish(outcome, &json_answer));
    }
    let request_user: Option<String> = header(&request.headers, "prosopo-user");
    let ladder_input: Ladder<'_> = Ladder {
        common: &common,
        settings: settings.as_ref(),
        token,
        head_hash,
        decrypted: &decrypted,
        timestamp,
        user_agent: user_agent.as_deref(),
        user_id: user_id.as_deref(),
        request_user_agent: header(&request.headers, "user-agent"),
        request_user,
        bot_threshold: ladder.puzzle,
        bot_image_threshold: ladder.image,
        current_url: current_url.as_deref(),
        now_ms: now.timestamp_millis() as f64,
        referer: header(&request.headers, "referer"),
        ip_info,
    };
    let outcome: Outcome = manager.run_decision_machine(&ladder_input, score, components).await.map_err(thrown)?;
    Ok(finish(outcome, &json_answer))
}

fn finish(outcome: Outcome, json_answer: &dyn Fn(Value) -> Answer) -> Answer {
    match outcome {
        Outcome::Json(body) => json_answer(body),
        Outcome::Refused(error) => Answer::Refused(error),
    }
}

/// `respondIfAllowed`'s rule: an Allow that applies, unless a Block or Restrict also does.
fn allowing(rules: &[AccessRule]) -> Option<AccessRule> {
    if rules.iter().any(|rule| rule.policy.defer_to_verify != Some(true) && matches!(rule.policy.kind, AccessPolicyType::Block | AccessPolicyType::Restrict)) {
        return None;
    }
    rules.iter().find(|rule| rule.policy.defer_to_verify != Some(true) && rule.policy.kind == AccessPolicyType::Allow).cloned()
}

/// What an authenticated session is minted from.
struct AllowInputs<'a> {
    token: &'a str,
    ip_address: &'a Bson,
    signer_url: Option<&'a str>,
    dapp: &'a str,
    hash: &'a str,
    headers: &'a Document,
    ip_info: Option<Bson>,
    client_session_id: Option<&'a str>,
}

impl Manager<'_> {
    /// `respondIfAllowed`'s answer: an authenticated session.
    async fn allow(&self, inputs: &AllowInputs<'_>, rule: &AccessRule) -> Result<Value, String> {
        let session: Session = self
            .create_authenticated_session(inputs.token, inputs.ip_address, inputs.signer_url, inputs.dapp, inputs.hash, inputs.headers, inputs.ip_info.clone(), inputs.client_session_id)
            .await?;
        self.decision(
            "authenticated_allow_rule",
            json!({ "captchaType": CaptchaType::Authenticated.as_str(), "sessionId": session.session_id, "webBotAuthAgent": inputs.signer_url, "ruleType": rule.policy.description }),
        );
        let mut body: Map<String, Value> = match session_answer(CaptchaType::Authenticated, &session.session_id, &|name: &str| self.env(name), false) {
            Value::Object(body) => body,
            _ => Map::new(),
        };
        if let Some(agent) = inputs.signer_url {
            body.insert("agent".to_string(), json!(agent));
        }
        Ok(Value::Object(body))
    }
}

/// challengeReferer.unit.test.ts.
#[cfg(test)]
mod challenge_referer_tests {
    use super::is_protect_challenge_referer;

    #[test]
    fn recognises_the_protect_challenge_page_and_nothing_else() {
        let cases: [(&str, Option<&str>, bool); 10] = [
            ("challenge URL with jti", Some("https://protect.example.com/api/protect/challenge?jti=bumblebee-1"), true),
            ("challenge URL without query", Some("https://protect.example.com/api/protect/challenge"), true),
            ("challenge sub-path", Some("https://protect.example.com/api/protect/challenge/verify"), true),
            ("origin only", Some("https://protect.example.com/"), false),
            ("site page", Some("https://www.example.com/app/catalog/browse"), false),
            ("similar but different path", Some("https://protect.example.com/api/protect/challenges"), false),
            ("path only in the query", Some("https://example.com/?next=/api/protect/challenge"), false),
            ("not a URL", Some("api/protect/challenge"), false),
            ("empty", Some(""), false),
            ("absent", None, false),
        ];
        for (label, referer, expected) in cases {
            assert_eq!(is_protect_challenge_referer(referer), expected, "{label}");
        }
    }
}
