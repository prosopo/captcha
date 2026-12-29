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

//! siteverify.ts and tokenRecency.ts: `POST /siteverify` with `{token, secret, ip?, email?,
//! clientSessionId?}`, answered as the hosted siteverify API answers it. The secret is the site
//! key's private key: it is checked against the token's site key, signs the token's timestamp,
//! and the request then goes to the verify route for the token's type, so every check those
//! routes make still applies, forwarding to the issuing provider included.

use crate::api::body::{read_urlencoded_body, JSON_LIMIT};
use crate::api::body_summary::summarise_request_body;
use crate::api::challenge::zod_cause;
use crate::api::express::{header, send_json, Requested};
use crate::api::pipeline::handle_errors_with;
use crate::api::site_secret::{is_key_secret, pair_for_site_key};
use crate::api::verify::{answer_verify_route, logger_of, VerifyRoute, VerifyState};
use axum::extract::Request;
use axum::response::Response;
use http::StatusCode;
use prosopo_api_route::schema::{number, object, Schema};
use prosopo_api_router::RequestBody;
use prosopo_common::coded::{ErrorCode, ErrorRecord, ErrorSite, ProsopoError as CodedError};
use prosopo_database::challenges::Interactive;
use prosopo_keyring::KeyringPair;
use prosopo_logger::{LogRecord, Logger};
use prosopo_types::captcha_type::CaptchaType;
use prosopo_types::client::get_test_site_key_mode;
use prosopo_types::sanitise::{bounded_string, InputLimits};
use prosopo_types::siteverify::{SiteverifyPolicy, SiteverifyTimeoutAction};
use prosopo_types::timeouts::{
    DEFAULT_AUDIO_CAPTCHA_CACHED_TIMEOUT, DEFAULT_ICON_ORDER_CAPTCHA_CACHED_TIMEOUT, DEFAULT_IMAGE_MAX_VERIFIED_TIME_CACHED, DEFAULT_POW_CAPTCHA_CACHED_TIMEOUT,
    DEFAULT_PUZZLE_CAPTCHA_CACHED_TIMEOUT,
};
use prosopo_types::{decode_procaptcha_output, ProcaptchaOutput};
use prosopo_util::{parse_integer, NumericInput, ParseIntegerOptions};
use serde_json::{json, Map, Value};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::Duration;

pub const SITEVERIFY_PATH: &str = "/siteverify";

/// Kept back from the siteverify budget so a forward that is cut off can still answer before the
/// deadline does.
pub const SITEVERIFY_FORWARD_MARGIN: Duration = Duration::from_millis(250);

/// `SiteverifyForwardBudget`: set on a verify request that arrived through self-hosted
/// siteverify, which answers by `deadline_at` whatever happens. `mark_forwarding` tells it the
/// request has been handed to another provider, so running out of time is answered as not
/// verified rather than with the site's timeout action.
#[derive(Debug, Clone)]
pub struct SiteverifyForwardBudget {
    deadline_at: tokio::time::Instant,
    forwarding: Arc<AtomicBool>,
}

impl SiteverifyForwardBudget {
    pub fn new(budget: Duration) -> SiteverifyForwardBudget {
        SiteverifyForwardBudget { deadline_at: tokio::time::Instant::now() + budget, forwarding: Arc::new(AtomicBool::new(false)) }
    }

    pub fn mark_forwarding(&self) {
        self.forwarding.store(true, Ordering::SeqCst);
    }

    pub fn is_forwarding(&self) -> bool {
        self.forwarding.load(Ordering::SeqCst)
    }

    /// How long a forward may take and still leave the margin before the deadline.
    pub fn forward_time_left(&self) -> Duration {
        self.deadline_at.saturating_duration_since(tokio::time::Instant::now()).saturating_sub(SITEVERIFY_FORWARD_MARGIN)
    }
}

/// `isSiteverifyEnabled`: self-hosted nodes have no hosted siteverify API in front of them, so
/// they can opt in to answering it themselves.
pub fn is_siteverify_enabled(env: &dyn Fn(&str) -> Option<String>) -> bool {
    env("PROSOPO_SITEVERIFY_ENABLED").as_deref() == Some("1")
}

/// `CAPTCHA_TOKEN_FUTURE_SKEW_MS`.
pub const CAPTCHA_TOKEN_FUTURE_SKEW_MS: f64 = 30_000.0;

/// `isRecent`: within the timeout, and not further in the future than the clock skew allows.
pub fn is_recent(timestamp: f64, timeout_ms: f64, now_ms: f64) -> bool {
    let age: f64 = now_ms - timestamp;
    age >= -CAPTCHA_TOKEN_FUTURE_SKEW_MS && age < timeout_ms
}

/// `SiteverifyBody`.
fn siteverify_body() -> Schema {
    object(vec![
        ("token", bounded_string(InputLimits::TOKEN)),
        ("secret", bounded_string(InputLimits::TEXT).optional()),
        ("ip", bounded_string(InputLimits::ID).nullable().optional()),
        ("email", bounded_string(InputLimits::EMAIL).optional()),
        ("clientSessionId", bounded_string(InputLimits::ID).optional()),
        ("timeouts", object(vec![("image", object(vec![("cachedTimeout", number().positive().optional())]).optional())]).optional()),
    ])
}

/// `resolveVerifyTarget`: the verify route for the token's type, and how long its token is good
/// for (`CaptchaTimeoutSchema.parse(undefined)`). A token that names no type is PoW when it
/// carries a challenge, else image.
pub fn resolve_verify_target(decoded: &ProcaptchaOutput) -> (VerifyRoute, f64) {
    let pow: (VerifyRoute, f64) = (VerifyRoute::Pow, DEFAULT_POW_CAPTCHA_CACHED_TIMEOUT as f64);
    let image: (VerifyRoute, f64) = (VerifyRoute::Image, DEFAULT_IMAGE_MAX_VERIFIED_TIME_CACHED as f64);
    match decoded.captcha_type {
        Some(CaptchaType::Image) => image,
        Some(CaptchaType::Pow) => pow,
        Some(CaptchaType::Puzzle) => (VerifyRoute::Interactive(Interactive::Puzzle), DEFAULT_PUZZLE_CAPTCHA_CACHED_TIMEOUT as f64),
        Some(CaptchaType::Audio) => (VerifyRoute::Interactive(Interactive::Audio), DEFAULT_AUDIO_CAPTCHA_CACHED_TIMEOUT as f64),
        Some(CaptchaType::IconOrder) => (VerifyRoute::Interactive(Interactive::IconOrder), DEFAULT_ICON_ORDER_CAPTCHA_CACHED_TIMEOUT as f64),
        Some(CaptchaType::Authenticated) => (VerifyRoute::Authenticated, DEFAULT_POW_CAPTCHA_CACHED_TIMEOUT as f64),
        _ if decoded.challenge.as_deref().is_some_and(|challenge| !challenge.is_empty()) => pow,
        _ => image,
    }
}

/// The rate limit's `authenticatedSiteKey`: the token's site, once the secret is its key.
pub fn authenticated_site_key(body: &Value) -> Option<String> {
    let parsed: Value = siteverify_body().validate(Some(body)).ok()?;
    let secret: &str = parsed.get("secret").and_then(Value::as_str).filter(|secret| !secret.is_empty())?;
    let decoded: ProcaptchaOutput = decode_procaptcha_output(parsed.get("token").and_then(Value::as_str)?).ok()?;
    pair_for_site_key(secret, &decoded.dapp).map(|_| decoded.dapp)
}

fn answer(verified: bool) -> Value {
    json!({ "status": "ok", "verified": verified })
}

fn truthy(value: Option<&Value>) -> bool {
    match value {
        None | Some(Value::Null) => false,
        Some(Value::Bool(flag)) => *flag,
        Some(Value::Number(number)) => number.as_f64().is_some_and(|n| n != 0.0 && !n.is_nan()),
        Some(Value::String(text)) => !text.is_empty(),
        Some(_) => true,
    }
}

/// `publicVerificationResponse`: what the hosted API answers of the verify route's reply.
pub fn public_verification_response(response: &Value) -> Value {
    let mut out: Map<String, Value> = match answer(truthy(response.get("verified"))) {
        Value::Object(out) => out,
        _ => Map::new(),
    };
    if let Some(score) = response.get("score") {
        out.insert("score".to_string(), score.clone());
    }
    for key in ["reason", "hostname"] {
        if truthy(response.get(key)) {
            out.insert(key.to_string(), response[key].clone());
        }
    }
    if truthy(response.get("testKey")) {
        out.insert("testKey".to_string(), json!(true));
    }
    Value::Object(out)
}

fn reply(requested: &Requested, body: &Value) -> Response {
    send_json(requested, StatusCode::OK, Vec::new(), body)
}

fn now_ms(state: &VerifyState) -> f64 {
    match &state.services {
        Some(services) => services.db.source().now().timestamp_millis() as f64,
        None => std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0.0, |elapsed| elapsed.as_millis() as f64),
    }
}

/// What the verify route is handed in place of the siteverify request.
struct Dispatch {
    route: VerifyRoute,
    body: Value,
    dapp: String,
}

/// The checks before the verify route: `Err` is the answer already given.
fn admit(state: &VerifyState, request: &Request, requested: &Requested, logger: &Logger) -> Result<Dispatch, Response> {
    let raw: Option<&Value> = request.extensions().get::<RequestBody>().map(|body| &body.0);
    let parsed: Value = match siteverify_body().validate(Some(raw.unwrap_or(&json!({})))) {
        Ok(parsed) => parsed,
        Err(issues) => {
            let content_length: Option<String> = header(request.headers(), "content-length");
            let error: CodedError = CodedError::new(ErrorCode::InvalidRequest, ErrorSite::new("PROV-99"))
                .with_message("Error parsing siteverify request")
                .with_cause(zod_cause(&issues))
                .with_context(ErrorRecord::new().with("body", summarise_request_body(raw, content_length.as_deref())));
            return Err(handle_errors_with(requested, error, Some(logger)));
        }
    };
    let text = |key: &str| parsed.get(key).and_then(Value::as_str);
    let token: &str = text("token").unwrap_or_default();
    let Ok(decoded) = decode_procaptcha_output(token) else {
        return Err(reply(requested, &answer(false)));
    };
    if let Some(mode) = get_test_site_key_mode(&decoded.dapp) {
        logger.warn(|| LogRecord::msg("Reserved TEST site key - forcing deterministic captcha verdict").with_data(json!({ "siteKey": decoded.dapp, "mode": mode.as_str() })));
        let presents_site_credential: bool = text("secret").is_some_and(|secret| !secret.is_empty() && is_key_secret(secret));
        let verified: bool = crate::api::maintenance::test_site_key_verify_verdict(mode, presents_site_credential, &decoded.dapp, logger);
        return Err(reply(requested, &crate::api::maintenance::test_site_key_verification_response(verified)));
    }
    let Some(secret) = text("secret").filter(|secret| !secret.is_empty()) else {
        let error: CodedError = CodedError::new(ErrorCode::InvalidRequest, ErrorSite::new("PROV-100"))
            .with_message("Missing secret key")
            .with_context(ErrorRecord::new().with("siteKey", decoded.dapp.as_str()));
        return Err(handle_errors_with(requested, error, Some(logger)));
    };
    let Some(pair) = pair_for_site_key(secret, &decoded.dapp) else {
        let error: CodedError = CodedError::new(ErrorCode::SiteKeyInvalid, ErrorSite::new("PROV-101"))
            .with_message("Secret does not belong to the token's site key")
            .with_context(ErrorRecord::new().with("siteKey", decoded.dapp.as_str()));
        return Err(handle_errors_with(requested, error, Some(logger)));
    };
    let Ok(timestamp) = parse_integer(NumericInput::Str(&decoded.timestamp), ParseIntegerOptions::min(0.0)) else {
        return Err(reply(requested, &answer(false)));
    };
    let (route, default_cached) = resolve_verify_target(&decoded);
    let cached_timeout: f64 = if route == VerifyRoute::Image {
        parsed.pointer("/timeouts/image/cachedTimeout").and_then(Value::as_f64).unwrap_or(default_cached)
    } else {
        default_cached
    };
    if !is_recent(timestamp, cached_timeout, now_ms(state)) {
        return Err(reply(requested, &answer(false)));
    }
    let signature: String = sign(&pair, &decoded.timestamp);
    let mut body: Map<String, Value> = Map::new();
    body.insert("token".to_string(), json!(token));
    body.insert("dappSignature".to_string(), json!(signature));
    for key in ["ip", "email", "clientSessionId"] {
        if let Some(value) = parsed.get(key).filter(|value| !value.is_null()) {
            body.insert(key.to_string(), value.clone());
        }
    }
    if route == VerifyRoute::Image {
        body.insert("maxVerifiedTime".to_string(), json!(cached_timeout));
    }
    Ok(Dispatch { route, body: Value::Object(body), dapp: decoded.dapp })
}

/// `u8aToHex(pair.sign(timestamp))`.
fn sign(pair: &KeyringPair, message: &str) -> String {
    let signature: Vec<u8> = pair.sign(prosopo_util_crypto::u8a::U8aLike::Str(message), false).unwrap_or_default();
    prosopo_util::u8a_to_hex(&signature)
}

/// The site key's last policy, applied when the verify outlasts it.
fn policy_for(state: &VerifyState, dapp: &str) -> SiteverifyPolicy {
    state.siteverify_policies.lock().unwrap_or_else(std::sync::PoisonError::into_inner).get(dapp)
}

/// `siteverifyHandler`: the request handed to the verify route for the token's type, which runs
/// to the end whatever the deadline does; its reply's policy is kept for the site key, and the
/// public part of the reply is the answer unless the site's budget ran out first.
pub async fn siteverify(state: Arc<VerifyState>, request: Request) -> Response {
    let request: Request = match read_urlencoded_body(request, JSON_LIMIT).await {
        Ok(request) => request,
        Err(page) => return *page,
    };
    let logger: Logger = logger_of(&request);
    let requested: Requested = Requested::of(&request);
    let dispatch: Dispatch = match admit(&state, &request, &requested, &logger) {
        Ok(dispatch) => dispatch,
        Err(answered) => return answered,
    };
    let (mut parts, _) = request.into_parts();
    if let Ok(uri) = dispatch.route.path().as_str().parse::<http::Uri>() {
        parts.uri = uri;
    }
    parts.extensions.insert(RequestBody(dispatch.body));
    let policy: SiteverifyPolicy = policy_for(&state, &dispatch.dapp);
    let budget: Duration = Duration::from_millis(policy.budget_ms.get().max(0.0) as u64);
    let forward_budget: SiteverifyForwardBudget = SiteverifyForwardBudget::new(budget);
    parts.extensions.insert(forward_budget.clone());
    let inner: Request = Request::from_parts(parts, axum::body::Body::empty());
    let verifying: Arc<VerifyState> = state.clone();
    let dapp: String = dispatch.dapp.clone();
    let route: VerifyRoute = dispatch.route;
    let verify = tokio::spawn(async move {
        let (response, answered) = answer_verify_route(&verifying, route, inner, true).await;
        match answered.filter(|_| response.status().as_u16() < 300) {
            Some(answer) => {
                verifying.siteverify_policies.lock().unwrap_or_else(std::sync::PoisonError::into_inner).set(&dapp, answer.get("siteverifyPolicy"));
                Err(answer)
            }
            None => Ok(response),
        }
    });
    // Approving on timeout covers this node being slow. Once the token is with another provider,
    // the hold-up is somewhere a caller can stall on purpose, so it is never approved.
    let on_timeout = || if forward_budget.is_forwarding() { SiteverifyTimeoutAction::Reject } else { policy.on_timeout };
    match tokio::time::timeout(budget, verify).await {
        Ok(Ok(Ok(response))) => response,
        Ok(Ok(Err(answer))) => reply(&requested, &public_verification_response(&answer)),
        Ok(Err(joined)) => {
            logger.error(|| LogRecord::msg("siteverify failed").with_err(joined.to_string()));
            reply(&requested, &serde_json::to_value(prosopo_types::api_types::timed_out_verification_response(policy.on_timeout)).unwrap_or(Value::Null))
        }
        Err(_) => {
            let forwarding: bool = forward_budget.is_forwarding();
            logger.error(|| LogRecord::msg("siteverify timed out").with_data(json!({ "siteKey": dispatch.dapp, "policy": policy, "forwarding": forwarding })));
            reply(&requested, &serde_json::to_value(prosopo_types::api_types::timed_out_verification_response(on_timeout())).unwrap_or(Value::Null))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_a_timestamp_just_inside_the_future_skew() {
        let now: f64 = 1_700_000_000_000.0;
        assert!(is_recent(now + CAPTCHA_TOKEN_FUTURE_SKEW_MS - 5_000.0, 60_000.0, now));
    }

    #[test]
    fn rejects_a_timestamp_just_outside_the_future_skew() {
        let now: f64 = 1_700_000_000_000.0;
        assert!(!is_recent(now + CAPTCHA_TOKEN_FUTURE_SKEW_MS + 5_000.0, 60_000.0, now));
    }

    #[test]
    fn rejects_a_timestamp_older_than_the_timeout() {
        let now: f64 = 1_700_000_000_000.0;
        assert!(!is_recent(now - 60_000.0 - 5_000.0, 60_000.0, now));
    }

    fn output(captcha_type: Option<CaptchaType>, challenge: Option<&str>) -> ProcaptchaOutput {
        serde_json::from_value(json!({
            "dapp": "d",
            "user": "u",
            "timestamp": "1",
            "signature": { "provider": {}, "user": {} },
            "challenge": challenge,
            "captchaType": captcha_type,
        }))
        .expect("an output")
    }

    #[test]
    fn dispatches_each_type_to_its_verify_route() {
        assert_eq!(resolve_verify_target(&output(Some(CaptchaType::Puzzle), None)), (VerifyRoute::Interactive(Interactive::Puzzle), 180_000.0));
        assert_eq!(resolve_verify_target(&output(Some(CaptchaType::Image), Some("c"))), (VerifyRoute::Image, 900_000.0));
        assert_eq!(resolve_verify_target(&output(Some(CaptchaType::Authenticated), None)), (VerifyRoute::Authenticated, 180_000.0));
        assert_eq!(resolve_verify_target(&output(None, Some("c"))), (VerifyRoute::Pow, 180_000.0));
        assert_eq!(resolve_verify_target(&output(None, None)), (VerifyRoute::Image, 900_000.0));
    }

    #[test]
    fn answers_with_the_hosted_response_fields_only() {
        let internal: Value = json!({
            "status": "User verified",
            "verified": true,
            "score": 0.9,
            "sessionId": "provider-session",
            "hostname": "shop.example.com",
            "siteverifyPolicy": { "onTimeout": "approve", "budgetMs": 5000 },
        });
        assert_eq!(public_verification_response(&internal), json!({ "status": "ok", "verified": true, "score": 0.9, "hostname": "shop.example.com" }));
        assert_eq!(public_verification_response(&json!({ "verified": false, "reason": "" })), json!({ "status": "ok", "verified": false }));
    }
}
