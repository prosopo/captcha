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

//! What a routing pass after a solve reads: the submit request's half
//! (api/captcha/postSolveRoutingContext.ts's `buildPostSolveRoutingContext`) and the originating
//! session's (postSolveRouting.ts's `sessionRoutingSignals`).

use crate::api::pipeline::RequestSignals;
use crate::device_platform::{derive_platform, Platform};
use crate::mobile_signals::MobileSignals;
use crate::tasks::frictionless::{js_truthy, lean_json, stringified_json};
use crate::tasks::traffic::derive_traffic_policies_json;
use bson::{Bson, Document};
use prosopo_database::session::Session;
use prosopo_types::ipapi::IpInfoResponse;
use serde_json::{json, Map, Value};

/// `PostPowRoutingContext`: the submit request's signals.
#[derive(Debug, Clone, Default)]
pub struct PostSolveRoutingContext {
    pub tier: Option<String>,
    pub ip: String,
    pub country_code: Option<String>,
    pub user_agent: String,
    pub headers: Document,
    /// `ipInfo.isMobile` of a lookup that succeeded.
    pub carrier_network: Option<bool>,
    pub tcp_mss: Option<f64>,
    pub raw: Map<String, Value>,
}

impl PostSolveRoutingContext {
    /// `deriveDevice` over the request's half, the session's web view and the solve's
    /// behaviour.
    pub fn device(&self, web_view: bool, behaviour: Option<&Value>) -> Platform {
        let device_capability: Option<&str> = behaviour.and_then(|packed| packed.get("d")).and_then(Value::as_str);
        let touch_event_count: Option<f64> = behaviour.and_then(|packed| packed.get("c2")).and_then(Value::as_array).map(|events| events.len() as f64);
        derive_platform(
            &self.user_agent,
            web_view,
            MobileSignals { headers: Some(&self.headers), carrier_network: self.carrier_network, tcp_mss: self.tcp_mss, device_capability, touch_event_count, ..MobileSignals::default() },
        )
    }
}

/// A successful lookup as `req.ipInfo` holds it.
pub fn ip_info_json(info: Option<&IpInfoResponse>) -> Option<Value> {
    match info {
        Some(IpInfoResponse::Valid(result)) => Some(Value::Object(result.entries().into_iter().filter_map(|(key, value)| value.map(|value| (key.to_string(), value))).collect())),
        _ => None,
    }
}

/// The request's handshake timings and raw TCP signals, keyed as the session stores them, in
/// `rawTlsSignalsForSession`'s order after the two timings.
pub fn connection_signals(signals: Option<&RequestSignals>) -> Map<String, Value> {
    let mut out: Map<String, Value> = Map::new();
    if let Some(signals) = signals {
        if let Ok(Value::Object(fields)) = serde_json::to_value(signals.timing) {
            out.extend(fields);
        }
        out.extend(signals.raw_tls.record_entries());
    }
    out
}

/// `buildPostSolveRoutingContext`. `ip` is `req.ip`; `settings` the site's stored settings.
pub fn build_post_solve_routing_context(signals: Option<&RequestSignals>, headers: &Document, ip: &str, tier: Option<&str>, settings: Option<&Document>, proof: &FingerprintProofSignals<'_>) -> PostSolveRoutingContext {
    let ip_info: Option<Value> = ip_info_json(signals.and_then(|signals| signals.ip_info.as_ref()));
    let setting = |key: &str| settings.and_then(|settings| settings.get(key)).map(stringified_json).filter(js_truthy);
    let user_agent: String = headers.get_str("user-agent").unwrap_or_default().to_string();
    let mut raw: Map<String, Value> = Map::new();
    raw.insert("headers".to_string(), lean_json(&bson::Bson::Document(headers.clone())));
    raw.insert("userAgent".to_string(), json!(user_agent));
    if let Some(ja4) = signals.map(|signals| signals.ja4.as_str()).filter(|ja4| !ja4.is_empty()) {
        raw.insert("ja4".to_string(), json!(ja4));
    }
    if let Some(encoded) = proof.encoded.filter(|encoded| !encoded.is_empty()) {
        raw.insert("fingerprintProof".to_string(), json!(encoded));
    }
    if let Some(summary) = proof.summary {
        raw.insert("fingerprintSummary".to_string(), Value::Object(summary.clone()));
    }
    raw.extend(connection_signals(signals));
    if let Some(ip_info) = &ip_info {
        raw.insert("ipInfo".to_string(), ip_info.clone());
    }
    if let Some(policies) = derive_traffic_policies_json(setting("trafficFilter").as_ref()) {
        raw.insert("trafficPolicies".to_string(), policies);
    }
    if let Some(profile) = setting("siteProfile") {
        raw.insert("siteProfile".to_string(), profile);
    }
    PostSolveRoutingContext {
        tier: tier.map(str::to_string),
        ip: ip.to_string(),
        country_code: ip_info.as_ref().and_then(|info| info.get("countryCode")).and_then(Value::as_str).map(str::to_string),
        user_agent,
        headers: headers.clone(),
        carrier_network: ip_info.as_ref().and_then(|info| info.get("isMobile")).and_then(Value::as_bool),
        tcp_mss: signals.and_then(|signals| signals.raw_tls.tcp_mss),
        raw,
    }
}

/// A PoW submission's fingerprint proof and its summary, which the post-PoW context carries.
#[derive(Default)]
pub struct FingerprintProofSignals<'a> {
    pub encoded: Option<&'a str>,
    pub summary: Option<&'a Map<String, Value>>,
}

/// The session's detector data as routing reads it: what came with a submission (`dSubmit`)
/// merged over the frictionless payload's (`d`).
pub fn detector_data(session: &Session) -> Option<Value> {
    match session.d_submit.as_ref() {
        Some(Bson::Document(submitted)) => {
            Some(stringified_json(&Bson::Document(prosopo_database::submit_detector_data::merge_submit_detector_data(session.d.as_ref(), submitted))))
        }
        _ => session.d.as_ref().map(stringified_json),
    }
}

/// `sessionRoutingSignals`.
pub fn session_routing_signals(session: &Session) -> Map<String, Value> {
    let mut out: Map<String, Value> = Map::new();
    if let Some(mode) = session.mode {
        out.insert("mode".to_string(), json!(mode.as_str()));
    }
    if let Some(readings) = session.simd_readings.as_ref().map(stringified_json).filter(js_truthy) {
        out.insert("simd".to_string(), readings);
    }
    if let Some(url) = session.current_url.as_deref().filter(|url| !url.is_empty()) {
        out.insert("currentUrl".to_string(), json!(url));
    }
    if let Some(url) = session.iframe_url.as_deref().filter(|url| !url.is_empty()) {
        out.insert("iframeUrl".to_string(), json!(url));
    }
    out.insert("iFrame".to_string(), json!(session.i_frame));
    if let Some(webrtc) = session.webrtc.as_ref().map(stringified_json).filter(js_truthy) {
        out.insert("webrtc".to_string(), webrtc);
    }
    if let Some(triggered) = session.score_components.triggered_detectors.as_ref().filter(|triggered| !triggered.is_empty()) {
        out.insert("triggeredDetectors".to_string(), json!(triggered));
    }
    out
}
