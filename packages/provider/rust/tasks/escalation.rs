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

//! api/captcha/escalation.ts's `mintEscalation`: after a solve the routing machine sends to
//! another interactive type, a fresh session of that type carrying the originating session's
//! risk profile, at most two escalations deep.

use crate::device_platform::{derive_device, DeviceInputs, Platform, SolveDeviceSignals};
use crate::tasks::captcha_type_selection::coerce_to_enabled_captcha_type;
use crate::tasks::decision_machine::output::RoutingOutput;
use crate::tasks::frictionless::{lean_json, SessionStores};
use crate::tasks::pow::is_interactive_captcha_type;
use crate::tasks::puzzle::PuzzleDifficultySamplers;
use crate::tasks::verify::VerifyServices;
use bson::{Bson, DateTime, Document};
use prosopo_captcha_severity::{resolve_max_escalation_level, severity_to_puzzle_difficulty};
use prosopo_database::session::Session;
use prosopo_logger::Logger;
use prosopo_types::captcha_type::CaptchaType;
use prosopo_types::settings::{AllowedTypes, IMAGE_MAX_ROUNDS_DEFAULT};
use prosopo_types_database::number::json_to_bson;
use serde_json::{Map, Value};

/// `MAX_ESCALATION_DEPTH`.
pub const MAX_ESCALATION_DEPTH: f64 = 2.0;

/// `EscalationSiteConstraints`: what a site allows an escalation to serve.
pub struct SiteConstraints {
    pub allowed: AllowedTypes,
    pub image_max_rounds: Option<f64>,
    pub puzzle_max_difficulty: Option<f64>,
}

/// `CaptchaSolutionEscalation`.
#[derive(Debug, Clone, PartialEq)]
pub struct Escalation {
    pub captcha_type: CaptchaType,
    pub session_id: String,
}

/// `EscalationOrigin`: the solve an escalation follows.
pub struct EscalationOrigin {
    pub session_id: String,
    pub dapp_account: String,
    pub captcha_type: CaptchaType,
    /// The solve's behavioural data, as `storedBehaviour` gives it (`c1`-`c4`, `d`).
    pub behaviour: Option<Value>,
    pub fingerprint_summary: Option<Bson>,
}

/// What minting needs of the provider.
pub struct EscalationServices<'a> {
    pub services: &'a VerifyServices,
    pub samplers: &'a PuzzleDifficultySamplers,
    pub session_id_prefix: &'a str,
    pub base_image_rounds: f64,
    pub now: DateTime,
    pub logger: &'a Logger,
}

/// The origin session's fields an escalation carries, in `createSession`'s argument names.
const CARRIED: [&str; 22] = [
    "token", "score", "threshold", "scoreComponents", "ipAddress", "userSitekeyIpHash", "webView", "iFrame", "decryptedHeadHash", "ipInfo", "headers", "mode",
    "simdReadings", "d", "bundleId", "currentUrl", "iframeUrl", "webrtc", "webBotAuthAgent", "matchedRule", "clientMetaData", "fingerprintSummary",
];

/// `solveDeviceSignals` over the solve's behavioural data.
pub fn solve_device_of(behaviour: Option<&Value>) -> Option<SolveDeviceSignals> {
    let behaviour: &Value = behaviour?;
    Some(SolveDeviceSignals {
        device_capability: behaviour.get("d").and_then(Value::as_str).map(str::to_string),
        touch_event_count: behaviour.get("c2").and_then(Value::as_array).map(|events| events.len() as f64),
    })
}

/// The stored `solveDevice`: only the readings the behavioural data has.
fn solve_device_document(behaviour: &Value) -> Document {
    let mut out: Document = Document::new();
    if let Some(device) = behaviour.get("d").filter(|device| !device.is_null()) {
        out.insert("deviceCapability", json_to_bson(device));
    }
    if let Some(events) = behaviour.get("c2").and_then(Value::as_array) {
        out.insert("touchEventCount", prosopo_types_database::number::js_number(events.len() as f64));
    }
    out
}

/// `deriveDevice` over the origin session, with the solve's readings.
fn origin_device(origin: &Session, solve: Option<SolveDeviceSignals>) -> Platform {
    let user_agent: &str = origin.headers.as_ref().and_then(|headers| headers.get_str("user-agent").ok()).unwrap_or_default();
    let ip_info: Option<Value> = origin.ip_info.as_ref().map(crate::tasks::verify::bson_json);
    let lookup: Option<(bool, Option<bool>)> =
        ip_info.as_ref().map(|info| (info.get("isValid").and_then(Value::as_bool) == Some(true), info.get("isMobile").and_then(Value::as_bool)));
    derive_device(&DeviceInputs { user_agent, headers: origin.headers.as_ref(), ip_info: lookup, tcp_mss: origin.tcp_mss, web_view: origin.web_view, solve }).platform
}

impl EscalationServices<'_> {
    /// `mintEscalation`. `per_connection` is the submit request's handshake and TCP signals,
    /// by their session keys.
    pub async fn mint(&self, routed: &RoutingOutput, origin: &EscalationOrigin, device: Option<&Platform>, per_connection: &Map<String, Value>, site: &SiteConstraints) -> Result<Option<Escalation>, String> {
        if !is_interactive_captcha_type(routed.captcha_type) {
            return Ok(None);
        }
        let db = &self.services.db;
        let Some(session) = db.get_session_record_by_session_id(&origin.session_id).await.map_err(|error| crate::legacy_bridge::message(&error))? else {
            return Ok(None);
        };
        let depth: f64 = session.escalation_depth.unwrap_or(0.0) + 1.0;
        if depth > MAX_ESCALATION_DEPTH {
            return Ok(None);
        }
        let solve: Option<SolveDeviceSignals> = solve_device_of(origin.behaviour.as_ref());
        let device: Platform = device.copied().unwrap_or_else(|| origin_device(&session, solve.clone()));
        let escalated: CaptchaType = coerce_to_enabled_captcha_type(routed.captcha_type, Some(site.allowed), None);
        if escalated == CaptchaType::Pow || escalated == origin.captcha_type {
            return Ok(None);
        }
        let image_max_rounds: f64 = site.image_max_rounds.unwrap_or(IMAGE_MAX_ROUNDS_DEFAULT);
        let puzzle = if escalated == CaptchaType::Puzzle {
            let level: f64 = severity_to_puzzle_difficulty(
                routed.solved_images_count.or(session.solved_images_count),
                self.base_image_rounds,
                Some(resolve_max_escalation_level(site.puzzle_max_difficulty, device.is_mobile)),
            );
            (level != 0.0).then(|| self.samplers.sample(level, prosopo_puzzle_assets::DEFAULT_RENDER_SETTINGS.hole_darken, None))
        } else {
            None
        };
        let session_document: Document = bson::serialize_to_document(&session).map_err(|error| error.to_string())?;
        let mut fields: Document = Document::new();
        for key in CARRIED {
            if let Some(value) = session_document.get(key).filter(|value| !matches!(value, Bson::Null)) {
                fields.insert(key, value.clone());
            }
        }
        if let Some(summary) = origin.fingerprint_summary.clone().filter(|summary| !matches!(summary, Bson::Null)) {
            fields.insert("fingerprintSummary", summary);
        }
        fields.insert("captchaType", escalated.as_str());
        fields.insert("siteKey", session.site_key.clone().unwrap_or_else(|| origin.dapp_account.clone()));
        if escalated == CaptchaType::Image {
            let requested: f64 = routed.solved_images_count.or(session.solved_images_count).unwrap_or(self.base_image_rounds);
            fields.insert("solvedImagesCount", prosopo_types_database::number::js_number(crate::util::js_min(requested, image_max_rounds)));
        }
        if let Some(reason) = routed.reason.clone().or_else(|| session.reason.clone()) {
            fields.insert("reason", reason);
        }
        if session.is_protect == Some(true) {
            fields.insert("isProtect", true);
        }
        fields.insert("isEscalation", true);
        fields.insert("escalationDepth", prosopo_types_database::number::js_number(depth));
        fields.insert("originSessionId", session.session_id.clone());
        if let Some(behaviour) = &origin.behaviour {
            fields.insert("solveDevice", solve_device_document(behaviour));
        }
        for (key, value) in per_connection {
            fields.insert(key.clone(), json_to_bson(value));
        }
        if let Some(sampled) = &puzzle {
            fields.insert("puzzleTolerance", sampled.tolerance);
            fields.insert("puzzle", json_to_bson(&sampled.puzzle_settings()));
            fields.insert("puzzleLevel", prosopo_types_database::number::js_number(sampled.level));
        }
        let session_id: String = format!("{}-{}", self.session_id_prefix, uuid::Uuid::new_v4());
        let stores: SessionStores<'_> = SessionStores { db, write_queue: self.services.write_queue() };
        let minted: Session = stores.create_session(session_id, self.now, &fields, false).await?;
        if let Some(queue) = self.services.write_queue() {
            queue.cache_session_escalation(&origin.session_id, &minted.session_id, None).await;
        }
        Ok(Some(Escalation { captcha_type: escalated, session_id: minted.session_id }))
    }
}

/// `storedBehaviour` of a stored captcha record: its packed behavioural data, or the collectors
/// rebuilt from its input batch.
pub fn record_behaviour(record: &Document, session: Option<&Map<String, Value>>) -> Option<Value> {
    let lean: Map<String, Value> = match lean_json(&Bson::Document(record.clone())) {
        Value::Object(fields) => fields,
        _ => Map::new(),
    };
    crate::stored_behaviour::stored_behaviour(&lean, session)
}

/// postSolveRouting.ts's `PostSolveSubject`: the solve the routing machine is asked about.
pub struct PostSolveSubject<'a> {
    pub challenge: &'a str,
    pub session_id: Option<&'a str>,
    pub dapp_account: &'a str,
    pub user_account: &'a str,
    pub solved_type: CaptchaType,
    /// The solve's behavioural data in its packed form (`c1`-`c4`, `d`).
    pub behaviour: Option<Value>,
    pub input: Option<Value>,
}

/// `PostSolveRequest` with the parts the route adds: the submit request's routing context,
/// its connection signals, the site's constraints and the minting services.
pub struct PostSolve<'a> {
    pub routing: &'a crate::tasks::post_solve_routing::PostSolveRoutingContext,
    pub per_connection: &'a Map<String, Value>,
    pub site: &'a SiteConstraints,
    pub escalation: EscalationServices<'a>,
}

impl PostSolve<'_> {
    /// `runPostSolveRouting`: the routing machine at `phase` over the solve's session, and the
    /// escalation it asks for when it routes to another interactive type. Failures are logged
    /// and leave the solve's own verdict.
    pub async fn run(&self, phase: &str, label: &str, baseline_for: impl Fn(&Session) -> Option<crate::tasks::decision::RoutingBaseline>, raw: Map<String, Value>, subject: PostSolveSubject<'_>) -> Option<Escalation> {
        let session_id: &str = subject.session_id.filter(|id| !id.is_empty())?;
        let logger: &Logger = self.escalation.logger;
        let failed = |error: String| {
            logger.error(|| {
                prosopo_logger::LogRecord::msg(format!("Post-solve routing failed for a {label} solve")).with_err(serde_json::json!({ "message": error })).with_data(serde_json::json!({ "challenge": subject.challenge }))
            });
        };
        let services = self.escalation.services;
        let session: Session = match services.db.get_session_record_by_session_id(session_id).await {
            Ok(Some(session)) => session,
            Ok(None) => return None,
            Err(error) => {
                failed(crate::legacy_bridge::message(&error));
                return None;
            }
        };
        let baseline = baseline_for(&session)?;
        let device: Platform = self.routing.device(session.web_view, subject.behaviour.as_ref());
        let mut routed_raw: Map<String, Value> = self.routing.raw.clone();
        routed_raw.extend(crate::tasks::post_solve_routing::session_routing_signals(&session));
        routed_raw.extend(raw);
        if let Some(behaviour) = &subject.behaviour {
            routed_raw.insert("behavioralDataPacked".to_string(), behaviour.clone());
        }
        if let Some(input) = &subject.input {
            routed_raw.insert("input".to_string(), input.clone());
        }
        if let Some(device_capability) = subject.behaviour.as_ref().and_then(|behaviour| behaviour.get("d")).filter(|device| crate::tasks::frictionless::js_truthy(device)) {
            routed_raw.insert("deviceCapability".to_string(), device_capability.clone());
        }
        let context = crate::tasks::decision::RoutingContext {
            dapp_account: subject.dapp_account.to_string(),
            user_account: subject.user_account.to_string(),
            tier: self.routing.tier.clone(),
            ip: self.routing.ip.clone(),
            country_code: self.routing.country_code.clone(),
            score: crate::tasks::frictionless::compute_frictionless_score(&session.score_components),
            platform: device.to_json(),
            raw: routed_raw,
            d: session.d.as_ref().map(crate::tasks::frictionless::stringified_json),
            refresh: None,
        };
        let counters = services.usage_counters().map(|counters| counters.as_ref());
        let routed: RoutingOutput = services.decisions.apply_router(counters, &baseline, &context, phase, logger).await;
        if !is_interactive_captcha_type(routed.captcha_type) || routed.captcha_type == baseline.captcha_type {
            return None;
        }
        logger.info(|| {
            prosopo_logger::LogRecord::msg(format!("Routing machine escalated a {label} solve")).with_data(serde_json::json!({
                "challenge": subject.challenge,
                "routedCaptchaType": routed.captcha_type.as_str(),
                "routingReason": routed.reason,
            }))
        });
        let origin: EscalationOrigin = EscalationOrigin {
            session_id: session_id.to_string(),
            dapp_account: subject.dapp_account.to_string(),
            captcha_type: subject.solved_type,
            behaviour: subject.behaviour.clone(),
            fingerprint_summary: None,
        };
        match self.escalation.mint(&routed, &origin, Some(&device), self.per_connection, self.site).await {
            Ok(escalation) => escalation,
            Err(error) => {
                failed(error);
                None
            }
        }
    }
}
