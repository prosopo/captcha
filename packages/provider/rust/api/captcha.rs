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

//! captcha.ts, the client routes' router, for the routes ported so far, and the spam email check
//! (captcha/checkSpamEmail.ts), which main mounts on the verify router instead.

use crate::api::challenge::{challenge_route, image_challenge_route, ChallengeRoute, ChallengeState};
use crate::api::solution::InteractiveRoute;
use crate::api::express::{send_json, Requested};
use crate::api::maintenance::MaintenanceMode;
use crate::api::metrics::ProviderMetrics;
use crate::api::challenge::zod_cause;
use crate::api::pipeline::handle_errors_with;
use crate::api::site_secret::pair_for_site_key;
use crate::api::public::route_matches;
use crate::tasks::spam::check_spam_email;
use axum::extract::{Request, State};
use axum::middleware::Next;
use axum::response::Response;
use http::{Method, StatusCode};
use prosopo_api_route::schema::{object, Schema};
use prosopo_api_router::{RequestBody, RequestLog};
use prosopo_database::provider::ProviderDatabase;
use prosopo_logger::{LogRecord, Logger};
use prosopo_types::provider_api::ClientApiPaths;
use prosopo_types::sanitise::{bounded_string, safe_line, InputLimits};
use prosopo_api_route::{PathSegment, ValidationError, ValidationIssue};
use prosopo_common::coded::{ErrorCode, ErrorRecord, ErrorSite, JsError, ProsopoError as CodedError, Thrown};
use serde_json::{json, Value};
use std::sync::Arc;

pub struct CaptchaState {
    pub challenge: Arc<ChallengeState>,
    pub db: Option<Arc<ProviderDatabase>>,
    pub maintenance: Arc<MaintenanceMode>,
    pub metrics: Option<Arc<ProviderMetrics>>,
    /// `config.dnsServers`.
    pub dns_servers: Option<Vec<String>>,
}

/// `CheckSpamEmailRequestBody`'s object, before its refinement and transform.
fn check_spam_email_body() -> Schema {
    object(vec![
        ("email", safe_line(InputLimits::EMAIL)),
        ("siteKey", safe_line(InputLimits::ID).optional()),
        ("dapp", safe_line(InputLimits::ID).optional()),
        ("secret", bounded_string(InputLimits::TEXT).optional()),
    ])
}

/// What a valid spam check names.
struct SpamCheck {
    email: String,
    site_key: String,
    secret: Option<String>,
}

/// `CheckSpamEmailRequestBody.parse`: `siteKey` and `dapp` must agree, and one is required.
fn parse_spam_check(raw: &Value) -> Result<SpamCheck, JsError> {
    let parsed: Value = check_spam_email_body().validate(Some(raw)).map_err(|issues| zod_cause(&issues))?;
    let text = |key: &str| parsed.get(key).and_then(Value::as_str).map(str::to_string);
    let (site_key, dapp) = (text("siteKey"), text("dapp"));
    let issue = |path: &str, message: &str| zod_cause(&ValidationError::new(vec![ValidationIssue::custom(vec![PathSegment::from(path)], message)]));
    if let (Some(site_key), Some(dapp)) = (&site_key, &dapp) {
        if site_key != dapp {
            return Err(issue("dapp", "siteKey and dapp differ"));
        }
    }
    let Some(site_key) = site_key.or(dapp) else {
        return Err(issue("siteKey", "siteKey is required"));
    };
    Ok(SpamCheck { email: text("email").unwrap_or_default(), site_key, secret: text("secret") })
}

/// What the spam check decides, before it is answered.
enum SpamOutcome {
    Checked { is_spam: bool, email_domain: Option<String> },
    Maintenance { email_domain: Option<String> },
    Refused(CodedError),
    Failed(Thrown),
}

async fn spam_outcome(state: &CaptchaState, check: &SpamCheck, path: &str, logger: &Logger) -> SpamOutcome {
    let email_domain: Option<String> = prosopo_util::extract_domain_from_email(&check.email);
    logger.info(|| LogRecord::msg("Check spam email handler entry").with_data(json!({ "emailDomain": email_domain, "path": path, "method": "POST" })));
    if state.maintenance.get() {
        logger.info(|| LogRecord::msg("Maintenance mode active - returning isSpam=false").with_data(json!({ "emailDomain": email_domain })));
        return SpamOutcome::Maintenance { email_domain };
    }
    let Some(db) = &state.db else {
        return SpamOutcome::Failed(Thrown::from(JsError::new("db not setup! Please call isReady() first")));
    };
    let record = match db.get_client_record(&check.site_key).await {
        Ok(record) => record,
        Err(error) => return SpamOutcome::Failed(error),
    };
    let site: ErrorRecord = ErrorRecord::new().with("siteKey", check.site_key.as_str());
    let Some(record) = record else {
        return SpamOutcome::Refused(CodedError::new(ErrorCode::SiteKeyNotRegistered, ErrorSite::new("PROV-2")).with_context(site));
    };
    let enabled: bool = record.settings.as_ref().and_then(|settings| settings.get_bool("spamEmailDomainCheckEnabled").ok()).unwrap_or(false);
    if !enabled {
        return SpamOutcome::Refused(CodedError::new(ErrorCode::InvalidRequest, ErrorSite::new("PROV-3")).with_message("BadRequest").with_context(site));
    }
    let is_spam: bool = check_spam_email(&check.email, db, state.dns_servers.as_deref(), logger).await;
    logger.info(|| LogRecord::msg("Spam email check result").with_data(json!({ "emailDomain": email_domain, "isSpam": is_spam })));
    if let Some(metrics) = &state.metrics {
        metrics.record_spam_email(if is_spam { "spam" } else { "ham" });
    }
    SpamOutcome::Checked { is_spam, email_domain }
}

/// `{ isSpam, emailDomain }`; `extractDomainFromEmail` gives `null`, not `undefined`, when there
/// is no domain, so the field is always there.
fn spam_body(is_spam: bool, email_domain: Option<String>) -> Value {
    json!({ "isSpam": is_spam, "emailDomain": email_domain })
}

async fn check_spam_email_route(state: &CaptchaState, request: Request) -> Response {
    let logger: Logger = request
        .extensions()
        .get::<RequestLog>()
        .map_or_else(|| prosopo_logger::get_logger(prosopo_logger::LogLevel::Info, "provider"), |log| log.logger.clone());
    let requested: Requested = Requested::of(&request);
    let body: Value = request.extensions().get::<RequestBody>().map_or_else(|| json!({}), |body| body.0.clone());
    let check: SpamCheck = match parse_spam_check(&body) {
        Ok(check) => check,
        Err(cause) => {
            let error: CodedError = CodedError::new(ErrorCode::InvalidRequest, ErrorSite::new("PROV-1")).with_message("Error parsing captcha").with_cause(cause);
            return handle_errors_with(&requested, error, Some(&logger));
        }
    };
    match check.secret.as_deref() {
        None => logger.warn(|| LogRecord::msg("Spam email check called without a secret key").with_data(json!({ "siteKey": check.site_key }))),
        Some(secret) if pair_for_site_key(secret, &check.site_key).is_none() => {
            let error: CodedError = CodedError::new(ErrorCode::SiteKeyInvalid, ErrorSite::new("PROV-103"))
                .with_message("Secret does not belong to the site key")
                .with_context(ErrorRecord::new().with("siteKey", check.site_key.as_str()));
            return handle_errors_with(&requested, error, Some(&logger));
        }
        Some(_) => {}
    }
    match spam_outcome(state, &check, request.uri().path(), &logger).await {
        SpamOutcome::Checked { is_spam, email_domain } => send_json(&requested, StatusCode::OK, Vec::new(), &spam_body(is_spam, email_domain)),
        SpamOutcome::Maintenance { email_domain } => send_json(&requested, StatusCode::OK, Vec::new(), &spam_body(false, email_domain)),
        SpamOutcome::Refused(error) => handle_errors_with(&requested, error, Some(&logger)),
        SpamOutcome::Failed(error) => {
            logger.error(|| LogRecord::msg("Error in check spam email handler").with_data(json!({ "error": error.to_json() })));
            let error: CodedError = CodedError::new(ErrorCode::Unexpected, ErrorSite::new("PROV-4")).with_message("Internal server error");
            handle_errors_with(&requested, error, Some(&logger))
        }
    }
}

/// The spam email check, which main mounts on the verify router, ahead of the admin gate, the
/// block and the domain check.
pub async fn spam_route(State(state): State<Arc<CaptchaState>>, request: Request, next: Next) -> Response {
    if request.method() == Method::POST && route_matches(request.uri().path(), ClientApiPaths::CheckSpamEmail.as_str()) {
        return check_spam_email_route(&state, request).await;
    }
    next.run(request).await
}

/// logRejectedSolution.ts: a refused captcha answer logged at info with why and a summary of
/// what was sent, since the shared handler logs a client's mistake only at debug and the widget
/// answers a refusal by quietly starting again. Faults are left to the error log.
async fn log_rejected_solution(request: Request, solve: impl std::future::Future<Output = Response>) -> Response {
    let body: Option<Value> = request.extensions().get::<RequestBody>().map(|body| body.0.clone());
    let content_length: Option<String> = crate::api::express::header(request.headers(), "content-length");
    let logger: Option<Logger> = request.extensions().get::<RequestLog>().map(|log| log.logger.clone());
    let response: Response = solve.await;
    if response.status().is_client_error() {
        if let Some(logger) = logger {
            let summary: Value = crate::api::body_summary::summarise_request_body(body.as_ref(), content_length.as_deref());
            let status: u16 = response.status().as_u16();
            logger.info(|| LogRecord::msg("Captcha solution rejected").with_data(json!({ "error": { "status": status }, "body": summary })));
        }
    }
    response
}

/// The client routes ported so far; anything else goes on.
pub async fn captcha_routes(State(state): State<Arc<CaptchaState>>, request: Request, next: Next) -> Response {
    let solution_paths = [
        ClientApiPaths::SubmitImageCaptchaSolution,
        ClientApiPaths::SubmitPowCaptchaSolution,
        ClientApiPaths::SubmitPuzzleCaptchaSolution,
        ClientApiPaths::SubmitAudioCaptchaSolution,
        ClientApiPaths::SubmitIconOrderCaptchaSolution,
    ];
    if request.method() == Method::POST && solution_paths.iter().any(|path| route_matches(request.uri().path(), path.as_str())) {
        let state: Arc<CaptchaState> = state.clone();
        return Box::pin(log_rejected_solution_route(state, request, next)).await;
    }
    route_captcha(state, request, next).await
}

async fn log_rejected_solution_route(state: Arc<CaptchaState>, request: Request, next: Next) -> Response {
    let (parts, body) = request.into_parts();
    let probe: Request = Request::from_parts(parts.clone(), axum::body::Body::empty());
    let request: Request = Request::from_parts(parts, body);
    log_rejected_solution(probe, route_captcha(state, request, next)).await
}

async fn route_captcha(state: Arc<CaptchaState>, request: Request, next: Next) -> Response {
    let challenges = [
        (ClientApiPaths::GetPowCaptchaChallenge, ChallengeRoute::Pow),
        (ClientApiPaths::GetIconOrderCaptchaChallenge, ChallengeRoute::IconOrder),
        (ClientApiPaths::GetAudioCaptchaChallenge, ChallengeRoute::Audio),
        (ClientApiPaths::GetPuzzleCaptchaChallenge, ChallengeRoute::Puzzle),
    ];
    if request.method() == Method::POST && route_matches(request.uri().path(), ClientApiPaths::SubmitPowCaptchaSolution.as_str()) {
        return crate::api::solution::pow_solution_route(&state.challenge, request).await;
    }
    if request.method() == Method::POST && route_matches(request.uri().path(), ClientApiPaths::GetFrictionlessCaptchaChallenge.as_str()) {
        return crate::api::frictionless::frictionless_route(&state.challenge, request).await;
    }
    if request.method() == Method::POST && route_matches(request.uri().path(), ClientApiPaths::AssignDetectorBundle.as_str()) {
        return crate::api::detector::assign_detector_bundle_route(&state.challenge, request).await;
    }
    if request.method() == Method::POST && route_matches(request.uri().path(), ClientApiPaths::SubmitImageCaptchaSolution.as_str()) {
        return crate::api::solution::image_solution_route(&state.challenge, request).await;
    }
    let solutions = [
        (ClientApiPaths::SubmitPuzzleCaptchaSolution, InteractiveRoute::Puzzle),
        (ClientApiPaths::SubmitAudioCaptchaSolution, InteractiveRoute::Audio),
        (ClientApiPaths::SubmitIconOrderCaptchaSolution, InteractiveRoute::IconOrder),
    ];
    for (path, route) in solutions {
        if request.method() == Method::POST && route_matches(request.uri().path(), path.as_str()) {
            return crate::api::solution::interactive_solution_route(&state.challenge, route, request).await;
        }
    }
    if request.method() == Method::POST && route_matches(request.uri().path(), ClientApiPaths::GetImageCaptchaChallenge.as_str()) {
        return image_challenge_route(&state.challenge, request).await;
    }
    for (path, route) in challenges {
        if request.method() == Method::POST && route_matches(request.uri().path(), path.as_str()) {
            return challenge_route(&state.challenge, route, request).await;
        }
    }
    next.run(request).await
}
