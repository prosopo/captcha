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

//! The `DecisionMachineInput` the server-side verify paths build (powTasks.ts,
//! interactiveCaptchaManager.ts, imgCaptchaTasks.ts). A machine reads `JSON.stringify` of it, so
//! keys follow the TS object literal, a value the TS leaves `undefined` is left out, and stored
//! values are passed on as a lean read gives them to the TS.

use crate::api::signals::raw_tls_signals_from_record;
use crate::stored_behaviour::stored_behaviour;
use crate::tasks::decision_machine::output::json_number;
use crate::tasks::frictionless::{js_truthy, stringified_json};
use crate::tasks::traffic::derive_traffic_policies_json;
use bson::{Bson, Document};
use prosopo_database::challenges::Interactive;
use prosopo_database::session::Session;
use prosopo_database::submit_detector_data::merge_submit_detector_data;
use prosopo_types::captcha_type::CaptchaType;
use prosopo_types::decision_machine::EnrichedDnsEvent;
use prosopo_types::challenge_marks::{icon_order_trail, puzzle_trail, trail_in_batch, trail_json, TrailPoint};
use serde_json::{json, Map, Value};

/// A session as verification reads it, after `getSessionRecordWithOriginFallback`: the typed
/// record the checks read, and the stored document as JSON for the decision machine.
#[derive(Debug, Clone)]
pub struct VerifySession {
    pub record: Session,
    pub stored: Map<String, Value>,
}

impl VerifySession {
    /// The session from its (merged) stored document; `None` when the document does not read as
    /// a session, as the typed read gives none.
    pub fn from_document(document: Document) -> Option<VerifySession> {
        let record: Session = bson::deserialize_from_document(document.clone()).ok()?;
        let stored: Map<String, Value> = match stringified_json(&Bson::Document(document)) {
            Value::Object(stored) => stored,
            _ => Map::new(),
        };
        Some(VerifySession { record, stored })
    }

    /// `sessionRecord.scoreComponents = { ...sessionRecord.scoreComponents, dnsAsymmetry }`, on
    /// both views.
    pub fn set_dns_asymmetry(&mut self, dns_asymmetry: f64) {
        self.record.score_components.dns_asymmetry = Some(dns_asymmetry);
        let mut components: Map<String, Value> = match self.stored.get("scoreComponents") {
            Some(Value::Object(components)) => components.clone(),
            _ => Map::new(),
        };
        components.insert("dnsAsymmetry".to_string(), json_number(dns_asymmetry));
        self.stored.insert("scoreComponents".to_string(), Value::Object(components));
    }
}

fn absent(document: &Document, key: &str) -> bool {
    matches!(document.get(key), None | Some(Bson::Undefined))
}

fn nullish(document: &Document, key: &str) -> bool {
    matches!(document.get(key), None | Some(Bson::Undefined) | Some(Bson::Null))
}

fn bson_truthy(value: Option<&Bson>) -> bool {
    value.is_some_and(|value| js_truthy(&stringified_json(value)))
}

/// captchaManager.ts's `withSubmitDetectorData`: the detector data sent at submit merged over
/// the session's own.
pub fn with_submit_detector_data(mut session: Document) -> Document {
    if let Some(Bson::Document(submitted)) = session.get("dSubmit").filter(|submitted| bson_truthy(Some(submitted))).cloned() {
        let merged: Document = merge_submit_detector_data(session.get("d"), &submitted);
        session.insert("d", merged);
    }
    session
}

/// The merge `getSessionRecordWithOriginFallback` makes of an escalation and the session it
/// escalated: SIMD readings, the DNS event and the fingerprint summary the escalation lacks are
/// the origin's, and detector data is merged key by key with the escalation's winning.
pub fn merge_origin_session(mut session: Document, origin: &Document) -> Document {
    let needs_simd: bool = nullish(&session, "simdReadings");
    let needs_dns: bool = nullish(&session, "dnsEvent");
    let needs_data: bool = absent(&session, "d");
    let needs_fingerprint: bool = absent(&session, "fingerprintSummary");
    let escalation_data: Document = match session.get("d") {
        Some(Bson::Document(data)) => data.clone(),
        _ => Document::new(),
    };
    let merged_data: Option<Bson> = if absent(origin, "d") {
        session.get("d").filter(|_| !needs_data).cloned()
    } else {
        let mut merged: Document = match origin.get("d") {
            Some(Bson::Document(data)) => data.clone(),
            _ => Document::new(),
        };
        merged.extend(escalation_data);
        Some(Bson::Document(merged))
    };
    for (needed, key) in [(needs_simd, "simdReadings"), (needs_dns, "dnsEvent")] {
        if let (true, Some(value)) = (needed, origin.get(key).filter(|value| bson_truthy(Some(value)))) {
            session.insert(key, value.clone());
        }
    }
    if let Some(data) = merged_data {
        session.insert("d", data);
    }
    if let (true, Some(summary)) = (needs_fingerprint, origin.get("fingerprintSummary").filter(|value| bson_truthy(Some(value)))) {
        session.insert("fingerprintSummary", summary.clone());
    }
    session
}

/// Whether `getSessionRecordWithOriginFallback` walks to the origin of this escalation.
pub fn needs_origin(session: &Document) -> bool {
    nullish(session, "simdReadings") || nullish(session, "dnsEvent") || absent(session, "d") || absent(session, "fingerprintSummary")
}

/// `decisionMachineEventFields`: what each interactive type adds of its record.
/// `record.<trail>?.length ? record.<trail> : trailInBatch(record.input, record.challenge,
/// read) ?? record.<trail>`.
fn stored_or_batch_trail(record: &Map<String, Value>, key: &str, read: fn(&Value, Option<&str>) -> Result<Vec<TrailPoint>, String>) -> Result<Option<Value>, String> {
    let stored: Option<&Value> = record.get(key);
    let has_length: bool = match stored {
        Some(Value::Array(items)) => !items.is_empty(),
        Some(Value::String(text)) => !text.is_empty(),
        _ => false,
    };
    if has_length {
        return Ok(stored.cloned());
    }
    let challenge: &str = record.get("challenge").and_then(Value::as_str).unwrap_or_default();
    Ok(match trail_in_batch(record.get("input").filter(|input| js_truthy(input)), challenge, read)? {
        Some(trail) => Some(trail_json(&trail)),
        None => stored.cloned(),
    })
}

pub fn interactive_event_fields(kind: Interactive, record: &Map<String, Value>) -> Result<Map<String, Value>, String> {
    let mut out: Map<String, Value> = Map::new();
    let copy = |out: &mut Map<String, Value>, to: &str, from: &str| {
        if let Some(value) = record.get(from) {
            out.insert(to.to_string(), value.clone());
        }
    };
    match kind {
        Interactive::Puzzle => {
            if let Some(trail) = stored_or_batch_trail(record, "puzzleEvents", puzzle_trail)? {
                out.insert("puzzleEvents".to_string(), trail);
            }
            for (to, x, y) in [("puzzleOrigin", "originX", "originY"), ("puzzleTarget", "targetX", "targetY")] {
                let mut point: Map<String, Value> = Map::new();
                copy(&mut point, "x", x);
                copy(&mut point, "y", y);
                out.insert(to.to_string(), Value::Object(point));
            }
            copy(&mut out, "puzzleTolerance", "tolerance");
        }
        Interactive::IconOrder => {
            if let Some(trail) = stored_or_batch_trail(record, "iconOrderEvents", icon_order_trail)? {
                out.insert("iconOrderEvents".to_string(), trail);
            }
            copy(&mut out, "iconOrderClicks", "clicks");
        }
        Interactive::Audio => {
            copy(&mut out, "audioEvents", "audioEvents");
            copy(&mut out, "audioReplays", "replays");
        }
    }
    Ok(out)
}

/// What a verify path builds the machine's input from.
pub struct DecisionInputSources<'a> {
    /// The captcha record (or image commitment) as stored.
    pub record: &'a Map<String, Value>,
    pub session: Option<&'a Map<String, Value>>,
    pub captcha_type: CaptchaType,
    pub dns_event: Option<&'a EnrichedDnsEvent>,
    pub score: Option<f64>,
    /// `decisionMachineEventFields(record)`, empty but for the interactive types.
    pub event_fields: Map<String, Value>,
    /// The site's settings as stored: `trafficFilter`, `siteProfile` (not read by the image
    /// path) and `detectionRuleActions`.
    pub traffic_filter: Option<&'a Value>,
    pub site_profile: Option<&'a Value>,
    pub detection_rule_actions: Option<&'a Value>,
}

/// The `DecisionMachineInput` literal the verify paths pass to `decide`.
pub fn decision_machine_input(sources: &DecisionInputSources<'_>) -> Map<String, Value> {
    let record: &Map<String, Value> = sources.record;
    let session: Option<&Map<String, Value>> = sources.session;
    let mut input: Map<String, Value> = Map::new();
    let put = |input: &mut Map<String, Value>, key: &str, value: Option<&Value>| {
        if let Some(value) = value {
            input.insert(key.to_string(), value.clone());
        }
    };
    let from_session = |key: &str| session.and_then(|session| session.get(key));
    put(&mut input, "userAccount", record.get("userAccount"));
    put(&mut input, "dappAccount", record.get("dappAccount"));
    input.insert("captchaResult".to_string(), json!("passed"));
    put(&mut input, "headers", record.get("headers"));
    input.insert("captchaType".to_string(), json!(sources.captcha_type.as_str()));
    put(&mut input, "behavioralDataPacked", stored_behaviour(record, session).as_ref());
    put(&mut input, "input", record.get("input").filter(|batch| js_truthy(batch)));
    put(&mut input, "deviceCapability", record.get("deviceCapability"));
    let ip_info: Option<&Value> = record.get("ipInfo");
    let valid: bool = ip_info.and_then(|info| info.get("isValid")).is_some_and(js_truthy);
    put(&mut input, "countryCode", ip_info.filter(|_| valid).and_then(|info| info.get("countryCode")));
    put(&mut input, "ipInfo", ip_info);
    put(&mut input, "dnsEvent", sources.dns_event.and_then(|event| serde_json::to_value(event).ok()).as_ref());
    put(&mut input, "score", sources.score.map(json_number).as_ref());
    put(&mut input, "threshold", from_session("threshold"));
    put(&mut input, "scoreComponents", from_session("scoreComponents"));
    put(&mut input, "decryptedHeadHash", from_session("decryptedHeadHash"));
    put(&mut input, "userSitekeyIpHash", from_session("userSitekeyIpHash"));
    put(&mut input, "simdReadings", from_session("simdReadings"));
    put(&mut input, "d", from_session("d"));
    put(&mut input, "frictionlessReason", from_session("reason"));
    put(&mut input, "ruleType", from_session("ruleType"));
    put(&mut input, "webView", from_session("webView"));
    put(&mut input, "iFrame", from_session("iFrame"));
    put(&mut input, "currentUrl", from_session("currentUrl"));
    put(&mut input, "iframeUrl", from_session("iframeUrl"));
    put(&mut input, "coords", record.get("coords"));
    input.extend(sources.event_fields.clone());
    input.extend(raw_tls_signals_from_record(session));
    put(&mut input, "webrtc", from_session("webrtc"));
    put(&mut input, "webBotAuthAgent", from_session("webBotAuthAgent"));
    put(&mut input, "matchedRule", from_session("matchedRule"));
    put(&mut input, "trafficPolicies", derive_traffic_policies_json(sources.traffic_filter.filter(|filter| js_truthy(filter))).as_ref());
    put(&mut input, "siteProfile", sources.site_profile);
    put(&mut input, "detectionRuleActions", sources.detection_rule_actions);
    input
}
