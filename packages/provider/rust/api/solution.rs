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

//! The solution routes ported so far: `pow/solution` (captcha/submitPoWCaptchaSolution.ts), and
//! `puzzle/solution`, `audio/solution` and `icon-order/solution` (interactiveCaptchaSolution.ts),
//! and the image route's `solution` (submitImageCaptchaSolution.ts).

use crate::api::always_pass::{force_always_pass, AlwaysPassStage};
use crate::api::body_summary::summarise_request_body;
use crate::api::challenge::{logger_of, zod_cause, ChallengeState};
use crate::api::express::{header, send_json, Requested};
use crate::api::pipeline::{handle_errors_with, validate_addr, validate_site_key, RequestSignals};
use crate::tasks::detection::{DetectionServices, DetectorBundlePool};
use crate::tasks::image::{ImageSolutionServices, ImageSubmission};
use crate::tasks::interactive::{Answer, InteractiveServices, InteractiveSubmission};
use crate::api::challenge::request_headers_document;
use crate::tasks::post_solve_routing::{build_post_solve_routing_context, connection_signals, FingerprintProofSignals, PostSolveRoutingContext};
use crate::tasks::pow::{EscalationServices, PowSolutionServices, PowSubmission, PowVerified, SiteConstraints};
use crate::tasks::request::settings_json;
use axum::extract::Request;
use axum::response::Response;
use http::StatusCode;
use prosopo_api_route::schema::Schema;
use prosopo_locale::I18nLookup;
use prosopo_api_router::RequestBody;
use prosopo_common::coded::{is_severe_error, ErrorCode, ErrorRecord, ErrorSite, JsError, ProsopoError as CodedError, Thrown};
use prosopo_logger::{LogRecord, Logger};
use prosopo_types::api_types::ClientMetaData;
use prosopo_types::captcha_type::CaptchaType;
use prosopo_types::client::{get_test_site_key_mode, TestSiteKeyMode};
use prosopo_types::provider_api::{captcha_solution_body, submit_audio_captcha_solution_body, submit_icon_order_captcha_solution_body, submit_pow_captcha_solution_body, submit_puzzle_captcha_solution_body};
use prosopo_types::settings::{resolve_allowed_captcha_types_for_tier, resolve_solution_timeout};
use serde_json::{json, Map, Value};
use std::sync::Arc;

fn verdict(requested: &Requested, verified: bool) -> Response {
    send_json(requested, StatusCode::OK, Vec::new(), &json!({ "status": "ok", "verified": verified }))
}

/// The image route's short answers, which also carry an empty `captchas`.
fn image_verdict(requested: &Requested, verified: bool) -> Response {
    send_json(requested, StatusCode::OK, Vec::new(), &json!({ "status": "ok", "captchas": [], "verified": verified }))
}

/// What `PowChallengeIdSchema`'s check throws for a body whose `challenge` is not a string: it
/// calls `val.split` unguarded, so the parse fails with V8's `TypeError` rather than an issue.
pub(crate) fn challenge_type_error(raw: Option<&Value>) -> Option<String> {
    match raw?.as_object()?.get("challenge") {
        Some(Value::String(_)) => None,
        None => Some("Cannot read properties of undefined (reading 'split')".to_string()),
        Some(Value::Null) => Some("Cannot read properties of null (reading 'split')".to_string()),
        Some(_) => Some("val.split is not a function".to_string()),
    }
}

/// A route's error sites: the parse, the unregistered site, the catch-all, and a challenge
/// issued to another site key for the routes whose challenge names one.
#[derive(Clone, Copy)]
struct RouteSites {
    parse: &'static str,
    not_registered: &'static str,
    unexpected: &'static str,
    other_site_challenge: Option<&'static str>,
}

const POW_SITES: RouteSites = RouteSites { parse: "PROV-27", not_registered: "PROV-28", unexpected: "PROV-29", other_site_challenge: Some("PROV-106") };
const INTERACTIVE_SITES: RouteSites = RouteSites { parse: "PROV-21", not_registered: "PROV-22", unexpected: "PROV-23", other_site_challenge: Some("PROV-107") };
const IMAGE_SITES: RouteSites = RouteSites { parse: "PROV-24", not_registered: "PROV-25", unexpected: "PROV-26", other_site_challenge: None };

/// challengeSiteKey.ts's `challengeIssuedToSiteKey`: whether a provider-minted challenge
/// (`timestamp___user___siteKey___nonce`) names this site key. Only the challenge's site key is
/// covered by the provider signature, so the body's must agree with it before the body's is used
/// to load the site's settings.
pub(crate) fn challenge_issued_to_site_key(challenge: &str, site_key: &str) -> bool {
    challenge.split(prosopo_types::datasets::POW_SEPARATOR).nth(2) == Some(site_key)
}

/// A submission past the checks every solution route shares.
struct Admitted<'a> {
    parsed: Value,
    services: &'a Arc<crate::tasks::verify::VerifyServices>,
    settings: Option<Value>,
    provider_address: String,
    client: prosopo_database::clients::ClientRecord,
    /// The image route's `timestamp`, read as `parseInteger(…, { min: 0 })`.
    timestamp: Option<f64>,
}

/// What a failed submission's log line and error carry.
struct Failure<'a> {
    raw: Option<&'a Value>,
    content_length: Option<&'a str>,
    label: &'a str,
    /// The image route answers its short verdicts with an empty `captchas` too, and reads its
    /// own `timestamp`.
    image: bool,
    sites: RouteSites,
}

impl Failure<'_> {
    fn summary(&self) -> Value {
        summarise_request_body(self.raw, self.content_length)
    }

    /// The handler's catch: a Prosopo error that is not severe is passed on as it is; anything
    /// else is logged with the body's summary and passed on as UNEXPECTED.
    fn answer(&self, requested: &Requested, logger: &Logger, error: Thrown) -> Response {
        if let Thrown::Prosopo(coded) = &error {
            if !is_severe_error(coded) {
                return handle_errors_with(requested, error, Some(logger));
            }
        }
        logger.error(|| LogRecord::msg(format!("Error in {} captcha solution submission", self.label)).with_err(error.to_log_err()));
        let site_key: Value = self.raw.and_then(|body| body.get("dapp")).cloned().unwrap_or(Value::Null);
        let wrapped: CodedError = CodedError::new(ErrorCode::Unexpected, ErrorSite::new(self.sites.unexpected))
            .with_message("BadRequest")
            .with_cause(error)
            .with_context(ErrorRecord::new().with("siteKey", site_key));
        handle_errors_with(requested, wrapped, Some(logger))
    }

    fn parse_error(&self, cause: JsError) -> CodedError {
        CodedError::new(ErrorCode::InvalidRequest, ErrorSite::new(self.sites.parse))
            .with_message("Error parsing captcha")
            .with_cause(cause)
            .with_context(ErrorRecord::new().with("body", self.summary()))
    }
}

/// The handlers' shared opening: maintenance, the parse, the addresses, the image route's
/// timestamp, the test keys and the site's record. `Err` is the answer already given.
async fn admit<'a>(state: &'a ChallengeState, requested: &Requested, schema: Schema, failure: &Failure<'_>, logger: &Logger) -> Result<Admitted<'a>, Response> {
    let requested: Requested = requested.clone();
    let short = if failure.image { image_verdict } else { verdict };
    if state.maintenance.get() {
        let message: &str = if failure.image { "Maintenance mode active - returning verified for image captcha" } else { "Maintenance mode active - returning verified" };
        logger.info(|| LogRecord::msg(message));
        return Err(short(&requested, true));
    }
    if let Some(message) = challenge_type_error(failure.raw).filter(|_| !failure.image) {
        return Err(handle_errors_with(&requested, failure.parse_error(JsError::builtin("TypeError", message)), Some(logger)));
    }
    let parsed: Value = match schema.validate(Some(failure.raw.unwrap_or(&json!({})))) {
        Ok(parsed) => parsed,
        Err(issues) => return Err(handle_errors_with(&requested, failure.parse_error(zod_cause(&issues)), Some(logger))),
    };
    let text = |key: &str| parsed.get(key).and_then(Value::as_str).unwrap_or_default();
    let (dapp, user) = (text("dapp"), text("user"));
    if let Err(error) = validate_site_key(dapp).and_then(|()| validate_addr(user, ErrorCode::InvalidRequest)) {
        return Err(handle_errors_with(&requested, error, Some(logger)));
    }
    let timestamp: Option<f64> = if failure.image {
        match prosopo_util::parse_integer(prosopo_util::NumericInput::Str(text("timestamp")), prosopo_util::ParseIntegerOptions::min(0.0)) {
            Ok(timestamp) => Some(timestamp),
            Err(error) => {
                let invalid: CodedError = CodedError::new(ErrorCode::InvalidRequest, ErrorSite::new("PROV-95"))
                    .with_message("Invalid timestamp")
                    .with_cause(JsError::builtin("ParseError", error.message()).with_prop("kind", Value::from(error.kind().as_str())).with_prop("input", Value::from(error.input())))
                    .with_context(ErrorRecord::new().with("body", failure.summary()));
                return Err(handle_errors_with(&requested, invalid, Some(logger)));
            }
        }
    } else {
        None
    };
    if let Some(mode) = get_test_site_key_mode(dapp) {
        logger.warn(|| LogRecord::msg("Reserved TEST site key - forcing deterministic captcha verdict").with_data(json!({ "siteKey": dapp, "mode": mode.as_str() })));
        return Err(short(&requested, mode == TestSiteKeyMode::Pass));
    }
    if let Some(site) = failure.sites.other_site_challenge {
        if !challenge_issued_to_site_key(text("challenge"), dapp) {
            let refused: CodedError = CodedError::new(ErrorCode::SolutionNotFound, ErrorSite::new(site))
                .with_message("Challenge was not issued to this site key")
                .with_context(ErrorRecord::new().with("siteKey", dapp));
            return Err(handle_errors_with(&requested, refused, Some(logger)));
        }
    }
    let Some(services) = state.services.as_ref() else {
        return Err(failure.answer(&requested, logger, Thrown::from(JsError::new("db not setup! Please call isReady() first"))));
    };
    let client = match services.db.get_client_record(dapp).await {
        Ok(Some(client)) => client,
        Ok(None) => {
            let unregistered: CodedError = CodedError::new(ErrorCode::SiteKeyNotRegistered, ErrorSite::new(failure.sites.not_registered)).with_context(ErrorRecord::new().with("siteKey", dapp));
            return Err(handle_errors_with(&requested, unregistered, Some(logger)));
        }
        Err(error) => return Err(failure.answer(&requested, logger, error)),
    };
    let Some(provider_address) = state.pair.as_ref().and_then(|pair| pair.address().ok()) else {
        return Err(failure.answer(&requested, logger, Thrown::from(JsError::new("no provider pair"))));
    };
    let settings: Option<Value> = settings_json(&client);
    Ok(Admitted { parsed, services, settings, provider_address, client, timestamp })
}

/// A number setting, unless absent or null.
fn setting(settings: Option<&Value>, key: &str) -> Option<f64> {
    settings.and_then(|settings| settings.get(key)).filter(|value| !value.is_null()).and_then(Value::as_f64)
}

/// `resolveSolutionTimeout(settings, type) ?? DEFAULT_POW_CAPTCHA_SOLUTION_TIMEOUT`.
fn submit_window(settings: Option<&Value>, captcha_type: CaptchaType) -> f64 {
    settings
        .and_then(|settings| resolve_solution_timeout(settings, captcha_type))
        .unwrap_or(prosopo_types::timeouts::DEFAULT_POW_CAPTCHA_SOLUTION_TIMEOUT as f64)
}

/// `escalationSiteConstraints`.
fn site_constraints(settings: Option<&Value>, client: &prosopo_database::clients::ClientRecord) -> SiteConstraints {
    SiteConstraints {
        allowed: resolve_allowed_captcha_types_for_tier(settings, Some(client.tier)),
        image_max_rounds: setting(settings, "imageMaxRounds"),
        puzzle_max_difficulty: setting(settings, "puzzleMaxDifficulty"),
    }
}

/// submitPoWCaptchaSolution.ts's handler.
pub async fn pow_solution_route(state: &ChallengeState, request: Request) -> Response {
    let logger: Logger = logger_of(&request);
    let requested: Requested = Requested::of(&request);
    let raw: Option<Value> = request.extensions().get::<RequestBody>().map(|body| body.0.clone());
    let content_length: Option<String> = header(request.headers(), "content-length");
    let failure: Failure<'_> = Failure { raw: raw.as_ref(), content_length: content_length.as_deref(), label: "PoW", image: false, sites: POW_SITES };
    let admitted: Admitted<'_> = match admit(state, &requested, submit_pow_captcha_solution_body(), &failure, &logger).await {
        Ok(admitted) => admitted,
        Err(answer) => return answer,
    };
    let Admitted { parsed, services, settings, provider_address, client, .. } = admitted;
    let failed = |error: Thrown| failure.answer(&requested, &logger, error);
    let text = |key: &str| parsed.get(key).and_then(Value::as_str);
    let pointer = |path: &str| parsed.pointer(path).and_then(Value::as_str).unwrap_or_default();
    let challenge: &str = text("challenge").unwrap_or_default();
    let fingerprint_proof: Option<&str> = text("fingerprintProof");
    let fingerprint_summary: Option<Map<String, Value>> = match crate::fingerprint_summary::summarise_fingerprint_proof(fingerprint_proof) {
        Ok(summary) => summary,
        Err(thrown) => return failed(Thrown::from(JsError::builtin("TypeError", thrown.0))),
    };
    logger.info(|| {
        LogRecord::msg(if fingerprint_proof.is_some() { "fingerprintProof detected" } else { "no fingerprintProof on PoW submission" }).with_data(json!({
            "fingerprintProofPresent": fingerprint_proof.is_some(),
            "fingerprintProofBytes": fingerprint_proof.map_or(0, |proof| proof.encode_utf16().count()),
            "fingerprintSummarised": fingerprint_summary.is_some(),
            "challenge": challenge,
        }))
    });
    let signals: Option<RequestSignals> = request.extensions().get::<RequestSignals>().cloned();
    let ip: String = signals.as_ref().map(|signals| signals.ip.clone()).unwrap_or_default();
    let client_meta_data: Option<ClientMetaData> = parsed.get("clientMetaData").and_then(|meta| serde_json::from_value(meta.clone()).ok());
    let pool: Arc<DetectorBundlePool> = state.pool.read().map_or_else(|poisoned| poisoned.into_inner().clone(), |pool| pool.clone());
    let now = services.db.source().now();
    let proof: FingerprintProofSignals<'_> = FingerprintProofSignals { encoded: fingerprint_proof, summary: fingerprint_summary.as_ref() };
    let routing: PostSolveRoutingContext =
        build_post_solve_routing_context(signals.as_ref(), &request_headers_document(request.headers()), &ip, Some(client.tier.as_str()), client.settings.as_ref(), &proof);
    let solution: PowSolutionServices<'_> = PowSolutionServices {
        services,
        detection: DetectionServices { db: &services.db, write_queue: services.write_queue(), pool: Some(&pool), decoder: state.decoder.as_deref(), logger: &logger },
        provider_address: &provider_address,
        now_ms: now.timestamp_millis() as f64,
        logger: &logger,
        routing: Some(&routing),
    };
    let submission: PowSubmission<'_> = PowSubmission {
        challenge,
        provider_signature: pointer("/signature/provider/challenge"),
        nonce: parsed.get("nonce").and_then(Value::as_f64).unwrap_or(f64::NAN),
        timeout: submit_window(settings.as_ref(), CaptchaType::Pow),
        user_signature: pointer("/signature/user/timestamp"),
        ip: &ip,
        behavioral_data: text("behavioralData"),
        salt: text("salt"),
        simd_readings: text("simdReadings"),
        client_meta_data: client_meta_data.as_ref(),
        fingerprint_summary: fingerprint_summary.as_ref(),
    };
    let verified: PowVerified = match solution.verify(&submission).await {
        Ok(verified) => verified,
        Err(error) => return failed(error.thrown()),
    };
    if let Some(routed) = &verified.routed {
        logger.info(|| {
            LogRecord::msg("post-PoW routing decision").with_data(json!({ "routedCaptchaType": routed.captcha_type.as_str(), "routingReason": routed.reason, "challenge": challenge }))
        });
    }
    if force_always_pass(&client, &logger, AlwaysPassStage::Submit, CaptchaType::Pow, verified.verified) {
        if verified.escalation_recorded {
            if let Err(error) = solution.stand_escalated_solve(challenge).await {
                return failed(error.thrown());
            }
        }
        return verdict(&requested, true);
    }
    let per_connection: Map<String, Value> = connection_signals(signals.as_ref());
    let site: SiteConstraints = site_constraints(settings.as_ref(), &client);
    let escalation_services: EscalationServices<'_> = EscalationServices {
        services,
        samplers: &state.puzzle.difficulty,
        session_id_prefix: &state.session_id_prefix,
        base_image_rounds: state.captcha_counts.solved.count.get(),
        now,
        logger: &logger,
    };
    let escalation = match escalation_services.build(&verified, challenge, &per_connection, &site).await {
        Ok(escalation) => escalation,
        Err(error) => return failed(error.thrown()),
    };
    if escalation.is_none() && verified.escalation_recorded {
        if let Err(error) = solution.stand_escalated_solve(challenge).await {
            return failed(error.thrown());
        }
    }
    let body: Value = match escalation {
        Some(escalation) => json!({ "status": "ok", "verified": false, "escalation": { "captchaType": escalation.captcha_type.as_str(), "sessionId": escalation.session_id } }),
        None => json!({ "status": "ok", "verified": verified.verified }),
    };
    send_json(&requested, StatusCode::OK, Vec::new(), &body)
}

/// An interactive solution route: its type, and the label its log lines use.
#[derive(Clone, Copy, PartialEq, Eq)]
pub enum InteractiveRoute {
    Puzzle,
    Audio,
    IconOrder,
}

impl InteractiveRoute {
    fn label(self) -> &'static str {
        match self {
            InteractiveRoute::Puzzle => "puzzle",
            InteractiveRoute::Audio => "audio",
            InteractiveRoute::IconOrder => "icon-order",
        }
    }

    fn schema(self) -> Schema {
        match self {
            InteractiveRoute::Puzzle => submit_puzzle_captcha_solution_body(),
            InteractiveRoute::Audio => submit_audio_captcha_solution_body(),
            InteractiveRoute::IconOrder => submit_icon_order_captcha_solution_body(),
        }
    }
}

/// The routing parts every solution route hands its manager (`postSolveRequest`).
struct PostSolveParts {
    routing: PostSolveRoutingContext,
    per_connection: Map<String, Value>,
    site: SiteConstraints,
}

impl PostSolveParts {
    fn of(request: &Request, signals: Option<&RequestSignals>, ip: &str, settings: Option<&Value>, client: &prosopo_database::clients::ClientRecord) -> PostSolveParts {
        PostSolveParts {
            routing: build_post_solve_routing_context(signals, &request_headers_document(request.headers()), ip, Some(client.tier.as_str()), client.settings.as_ref(), &FingerprintProofSignals::default()),
            per_connection: connection_signals(signals),
            site: site_constraints(settings, client),
        }
    }

    fn post_solve<'a>(&'a self, state: &'a ChallengeState, services: &'a crate::tasks::verify::VerifyServices, logger: &'a Logger) -> crate::tasks::escalation::PostSolve<'a> {
        crate::tasks::escalation::PostSolve {
            routing: &self.routing,
            per_connection: &self.per_connection,
            site: &self.site,
            escalation: EscalationServices {
                services,
                samplers: &state.puzzle.difficulty,
                session_id_prefix: &state.session_id_prefix,
                base_image_rounds: state.captcha_counts.solved.count.get(),
                now: services.db.source().now(),
                logger,
            },
        }
    }
}

fn escalation_json(escalation: &crate::tasks::escalation::Escalation) -> Value {
    json!({ "captchaType": escalation.captcha_type.as_str(), "sessionId": escalation.session_id })
}

/// interactiveCaptchaSolution.ts's `interactiveSolutionHandler`, for the puzzle, audio and
/// icon-order solution routes.
pub async fn interactive_solution_route(state: &ChallengeState, route: InteractiveRoute, request: Request) -> Response {
    let logger: Logger = logger_of(&request);
    let requested: Requested = Requested::of(&request);
    let raw: Option<Value> = request.extensions().get::<RequestBody>().map(|body| body.0.clone());
    let content_length: Option<String> = header(request.headers(), "content-length");
    let failure: Failure<'_> = Failure { raw: raw.as_ref(), content_length: content_length.as_deref(), label: route.label(), image: false, sites: INTERACTIVE_SITES };
    let admitted: Admitted<'_> = match admit(state, &requested, route.schema(), &failure, &logger).await {
        Ok(admitted) => admitted,
        Err(answer) => return answer,
    };
    let Admitted { parsed, services, settings, provider_address, client, .. } = admitted;
    let text = |key: &str| parsed.get(key).and_then(Value::as_str);
    let pointer = |path: &str| parsed.pointer(path).and_then(Value::as_str).unwrap_or_default();
    let number = |key: &str| parsed.get(key).and_then(Value::as_f64);
    let empty: Value = json!([]);
    let answer: Answer<'_> = match route {
        InteractiveRoute::Puzzle => Answer::Puzzle {
            final_x: number("finalX").unwrap_or(f64::NAN),
            final_y: number("finalY").unwrap_or(f64::NAN),
            puzzle_events: parsed.get("puzzleEvents").unwrap_or(&empty),
        },
        InteractiveRoute::Audio => Answer::Audio {
            answer: text("answer").unwrap_or_default(),
            replays: number("replays").unwrap_or(0.0),
            audio_events: parsed.get("audioEvents").cloned().unwrap_or_else(|| json!([])),
        },
        InteractiveRoute::IconOrder => Answer::IconOrder {
            clicks: parsed.get("clicks").unwrap_or(&empty),
            icon_order_events: parsed.get("iconOrderEvents").unwrap_or(&empty),
        },
    };
    let captcha_type: CaptchaType = match route {
        InteractiveRoute::Puzzle => CaptchaType::Puzzle,
        InteractiveRoute::Audio => CaptchaType::Audio,
        InteractiveRoute::IconOrder => CaptchaType::IconOrder,
    };
    let signals: Option<RequestSignals> = request.extensions().get::<RequestSignals>().cloned();
    let ip: String = signals.as_ref().map(|signals| signals.ip.clone()).unwrap_or_default();
    let client_meta_data: Option<ClientMetaData> = parsed.get("clientMetaData").and_then(|meta| serde_json::from_value(meta.clone()).ok());
    let pool: Arc<DetectorBundlePool> = state.pool.read().map_or_else(|poisoned| poisoned.into_inner().clone(), |pool| pool.clone());
    let interactive: InteractiveServices<'_> = InteractiveServices {
        services,
        detection: DetectionServices { db: &services.db, write_queue: services.write_queue(), pool: Some(&pool), decoder: state.decoder.as_deref(), logger: &logger },
        provider_address: &provider_address,
        now_ms: services.db.source().now().timestamp_millis() as f64,
        logger: &logger,
    };
    let submission: InteractiveSubmission<'_> = InteractiveSubmission {
        challenge: text("challenge").unwrap_or_default(),
        provider_signature: pointer("/signature/provider/challenge"),
        timeout: submit_window(settings.as_ref(), captcha_type),
        user_signature: pointer("/signature/user/timestamp"),
        ip: &ip,
        behavioral_data: text("behavioralData"),
        salt: text("salt"),
        simd_readings: text("simdReadings"),
        client_meta_data: client_meta_data.as_ref(),
        answer,
    };
    let parts: PostSolveParts = PostSolveParts::of(&request, signals.as_ref(), &ip, settings.as_ref(), &client);
    let post_solve = parts.post_solve(state, services, &logger);
    let (verified, escalation) = match interactive.submit(&submission, Some(&post_solve)).await {
        Ok(outcome) => outcome,
        Err(error) => return failure.answer(&requested, &logger, error.thrown()),
    };
    if force_always_pass(&client, &logger, AlwaysPassStage::Submit, captcha_type, verified) {
        return verdict(&requested, true);
    }
    let mut body: Map<String, Value> = Map::new();
    body.insert("status".to_string(), json!("ok"));
    body.insert("verified".to_string(), json!(verified));
    if let Some(escalation) = &escalation {
        body.insert("escalation".to_string(), escalation_json(escalation));
    }
    send_json(&requested, StatusCode::OK, Vec::new(), &Value::Object(body))
}

/// submitImageCaptchaSolution.ts's handler.
pub async fn image_solution_route(state: &ChallengeState, request: Request) -> Response {
    let logger: Logger = logger_of(&request);
    let requested: Requested = Requested::of(&request);
    let raw: Option<Value> = request.extensions().get::<RequestBody>().map(|body| body.0.clone());
    let content_length: Option<String> = header(request.headers(), "content-length");
    let failure: Failure<'_> = Failure { raw: raw.as_ref(), content_length: content_length.as_deref(), label: "image", image: true, sites: IMAGE_SITES };
    let admitted: Admitted<'_> = match admit(state, &requested, captcha_solution_body(), &failure, &logger).await {
        Ok(admitted) => admitted,
        Err(answer) => return answer,
    };
    let Admitted { parsed, services, settings, provider_address, client, timestamp } = admitted;
    let text = |key: &str| parsed.get(key).and_then(Value::as_str);
    let pointer = |path: &str| parsed.pointer(path).and_then(Value::as_str).unwrap_or_default();
    let signals: Option<RequestSignals> = request.extensions().get::<RequestSignals>().cloned();
    let ip: String = signals.as_ref().map(|signals| signals.ip.clone()).unwrap_or_default();
    if let Err(error) = crate::ip_validation::get_ip_address(&ip) {
        return failure.answer(&requested, &logger, Thrown::from(error));
    }
    let ip_info = match signals.as_ref().and_then(|signals| signals.ip_info.as_ref()).map(crate::api::challenge::ip_info_literal).transpose() {
        Ok(ip_info) => ip_info,
        Err(error) => return failure.answer(&requested, &logger, Thrown::from(JsError::new(error))),
    };
    let client_meta_data: Option<ClientMetaData> = parsed.get("clientMetaData").and_then(|meta| serde_json::from_value(meta.clone()).ok());
    let pool: Arc<DetectorBundlePool> = state.pool.read().map_or_else(|poisoned| poisoned.into_inner().clone(), |pool| pool.clone());
    let image: ImageSolutionServices<'_> = ImageSolutionServices {
        services,
        detection: DetectionServices { db: &services.db, write_queue: services.write_queue(), pool: Some(&pool), decoder: state.decoder.as_deref(), logger: &logger },
        provider_address: &provider_address,
        now: services.db.source().now(),
        logger: &logger,
        node_env_test: (state.env)("NODE_ENV").as_deref() == Some("test"),
    };
    let empty: Value = json!([]);
    let submission: ImageSubmission<'_> = ImageSubmission {
        user: text("user").unwrap_or_default(),
        dapp: text("dapp").unwrap_or_default(),
        request_hash: text("requestHash").unwrap_or_default(),
        captchas: parsed.get("captchas").unwrap_or(&empty),
        user_signature: pointer("/signature/user/timestamp"),
        timestamp: timestamp.unwrap_or(f64::NAN),
        provider_signature: pointer("/signature/provider/requestHash"),
        ip: &ip,
        headers: crate::api::challenge::request_headers_document(request.headers()),
        ja4: signals.as_ref().map(|signals| signals.ja4.clone()).unwrap_or_default(),
        behavioral_data: text("behavioralData"),
        ip_info,
        simd_readings: text("simdReadings"),
        client_meta_data: client_meta_data.as_ref(),
    };
    let parts: PostSolveParts = PostSolveParts::of(&request, signals.as_ref(), &ip, settings.as_ref(), &client);
    let post_solve = parts.post_solve(state, services, &logger);
    let outcome = match image.dapp_user_solution(&submission, Some(&post_solve)).await {
        Ok(outcome) => outcome,
        Err(error) => return failure.answer(&requested, &logger, error.thrown()),
    };
    let i18n = |key: &str| request.extensions().get::<prosopo_api_router::RequestI18n>().map_or_else(|| key.to_string(), |i18n| i18n.lookup().t(key));
    if force_always_pass(&client, &logger, AlwaysPassStage::Submit, CaptchaType::Image, outcome.verdict.verified) {
        let captchas: Vec<Value> = outcome.verdict.captchas.iter().map(|(id, _)| json!({ "captchaId": id, "proof": [[]] })).collect();
        return send_json(&requested, StatusCode::OK, Vec::new(), &json!({ "status": i18n("API.CAPTCHA_PASSED"), "captchas": captchas, "verified": true }));
    }
    let key: &str = if outcome.verdict.verified { "API.CAPTCHA_PASSED" } else { "API.CAPTCHA_FAILED" };
    let captchas: Vec<Value> = outcome.verdict.captchas.iter().map(|(id, proof)| json!({ "captchaId": id, "proof": proof })).collect();
    let mut body: Map<String, Value> = Map::new();
    body.insert("status".to_string(), json!(i18n(key)));
    body.insert("captchas".to_string(), Value::Array(captchas));
    body.insert("verified".to_string(), json!(outcome.verdict.verified));
    if let Some(escalation) = &outcome.escalation {
        body.insert("escalation".to_string(), escalation_json(escalation));
    }
    send_json(&requested, StatusCode::OK, Vec::new(), &Value::Object(body))
}
