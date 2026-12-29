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

//! verify.ts, the dapp servers' verify router: image, PoW, puzzle, audio, icon-order and
//! authenticated sessions. With
//! forwardVerify.ts (a token another provider issued is verified there) and testSiteKey.ts.

use crate::api::always_pass::{force_always_pass, AlwaysPassStage};
use crate::api::body_summary::summarise_request_body;
use crate::api::challenge::zod_cause;
use crate::api::express::{header, send_json, Requested};
use crate::api::maintenance::MaintenanceMode;
use crate::api::metrics::{ProviderMetrics, VerifySource};
use crate::api::pipeline::handle_errors_with;
use crate::api::public::route_matches;
use crate::api::siteverify::{siteverify, SiteverifyForwardBudget, SITEVERIFY_PATH};
use crate::tasks::email::SpamFilterView;
use crate::tasks::request::settings_json;
use crate::tasks::traffic::TrafficFilterView;
use crate::tasks::verify::{
    get_verification_response, server_verify_interactive_captcha_solution, server_verify_pow_captcha_solution, siteverify_policy, verify_authenticated_session,
    verify_image_captcha_solution, AuthenticatedOutcome, ImageVerifyOutcome, ImageVerifyRequest, ServerVerifyRequest, VerifyOutcome, VerifyServices,
};
use axum::extract::{Request, State};
use axum::middleware::Next;
use axum::response::Response;
use http::{Method, StatusCode};
use prosopo_api::{ClientOptions, ProviderApi, VERIFY_FORWARDED_HEADER};
use prosopo_api_router::{verify_signature, RequestBody, RequestI18n, RequestLog};
use prosopo_common::coded::{ErrorCode, ErrorRecord, ErrorSite, JsError, ProsopoError as CodedError, Thrown};
use prosopo_database::challenges::Interactive;
use prosopo_keyring::{FromAddress, Keyring, KeyringPair};
use prosopo_load_balancer::ProviderDirectory;
use prosopo_locale::I18nLookup;
use prosopo_logger::{LogRecord, Logger};
use prosopo_types::captcha_type::CaptchaType;
use prosopo_types::client::get_test_site_key_mode;
use prosopo_types::config::EnvironmentTypes;
use prosopo_types::keyring::KeyringOptions;
use prosopo_types::provider_api::{server_captcha_verify_request_body, verify_solution_body, ClientApiPaths};
use prosopo_types::settings::resolve_verified_timeout;
use prosopo_types::api_types::timed_out_verification_response;
use prosopo_types::siteverify::{SiteverifyPolicyCache, SiteverifyTimeoutAction};
use prosopo_types::timeouts::DEFAULT_POW_CAPTCHA_VERIFIED_TIMEOUT;
use prosopo_types::{decode_procaptcha_output, ProcaptchaOutput};
use prosopo_util_crypto::u8a::U8aLike;
use crate::tasks::frictionless::stringified_json;
use serde_json::{json, Map, Value};
use std::sync::{Arc, Mutex};

/// `MAINTENANCE_VERIFY_SCORE`.
const MAINTENANCE_VERIFY_SCORE: f64 = 0.0;

pub struct VerifyState {
    /// Absent before the database is set up, when only maintenance mode and the test keys are
    /// answered.
    pub services: Option<Arc<VerifyServices>>,
    pub maintenance: Arc<MaintenanceMode>,
    pub metrics: Option<Arc<ProviderMetrics>>,
    pub providers: Arc<ProviderDirectory>,
    /// `env.defaultEnvironment`.
    pub default_environment: String,
    /// `env.pair.address`.
    pub address: Option<String>,
    /// `env.config.host`.
    pub host: String,
    /// `isSiteverifyEnabled()`, read when the router is made.
    pub siteverify_enabled: bool,
    /// siteverify.ts's `policies`.
    pub siteverify_policies: Mutex<SiteverifyPolicyCache>,
}

pub(crate) fn logger_of(request: &Request) -> Logger {
    request
        .extensions()
        .get::<RequestLog>()
        .map_or_else(|| prosopo_logger::get_logger(prosopo_logger::LogLevel::Info, "provider"), |log| log.logger.clone())
}

fn translate(i18n: Option<&RequestI18n>, key: &str) -> String {
    match i18n {
        Some(i18n) => i18n.lookup().t(key),
        None => key.to_string(),
    }
}

/// `buildMaintenanceVerificationResponse`.
fn maintenance_response(i18n: Option<&RequestI18n>) -> Value {
    json!({ "status": translate(i18n, "API.USER_VERIFIED"), "verified": true, "score": MAINTENANCE_VERIFY_SCORE })
}

/// `deriveVerifySource`: the label a verify's metric carries.
fn verify_source(maintenance: &MaintenanceMode, always_pass: bool, body: Option<&Value>) -> VerifySource {
    if maintenance.get() {
        return VerifySource::Maintenance;
    }
    if always_pass {
        return VerifySource::AlwaysPass;
    }
    let token: Option<&str> = body.and_then(|body| body.get("token")).and_then(Value::as_str).filter(|token| !token.is_empty());
    let reserved: bool = token.and_then(|token| decode_procaptcha_output(token).ok()).is_some_and(|output| get_test_site_key_mode(&output.dapp).is_some());
    if reserved {
        VerifySource::TestKey
    } else {
        VerifySource::Real
    }
}

/// `normalizeProviderUrl`: without an `ipv4.` or `ipv6.` label or a trailing slash.
fn normalize_provider_url(url: &str) -> String {
    match url::Url::parse(url) {
        Ok(mut parsed) => {
            if let Some(host) = parsed.host_str().map(str::to_string) {
                let stripped: &str = host.strip_prefix("ipv4.").or_else(|| host.strip_prefix("ipv6.")).unwrap_or(&host);
                if stripped != host {
                    let stripped: String = stripped.to_string();
                    let _ = parsed.set_host(Some(&stripped));
                }
            }
            let text: String = parsed.to_string();
            text.trim_end_matches('/').to_string()
        }
        Err(_) => url.trim_end_matches('/').to_string(),
    }
}

/// `isOwnProviderUrl`: whether the token's issuer is this node's own host.
fn is_own_provider_url(provider_url: &str, own_host: &str) -> bool {
    if own_host.is_empty() {
        return false;
    }
    url::Url::parse(&normalize_provider_url(provider_url)).ok().and_then(|parsed| parsed.host_str().map(str::to_string)).is_some_and(|host| host == own_host.to_lowercase())
}

/// `forwardVerifyIfNotIssuer`: the issuing provider's answer, when another known provider
/// issued the token; none when this node verifies.
async fn forward_verify_if_not_issuer(
    state: &VerifyState,
    logger: &Logger,
    path: ClientApiPaths,
    token: &ProcaptchaOutput,
    body: &Value,
    already_forwarded: bool,
    siteverify_budget: Option<&SiteverifyForwardBudget>,
) -> Result<Option<Value>, Thrown> {
    if already_forwarded {
        return Ok(None);
    }
    let Some(provider_url) = token.provider_url.as_deref().filter(|url| !url.is_empty()) else {
        return Ok(None);
    };
    if is_own_provider_url(provider_url, &state.host) {
        return Ok(None);
    }
    let providers = match state.default_environment.parse::<EnvironmentTypes>() {
        Ok(environment) => state.providers.get_providers(environment, None).await.map_err(|error| error.to_string()),
        Err(error) => Err(error.to_string()),
    };
    let providers = match providers {
        Ok(providers) => providers,
        Err(error) => {
            logger.warn(|| LogRecord::msg("Failed to load provider list; verifying locally").with_err(error).with_data(json!({ "providerUrl": provider_url })));
            return Ok(None);
        }
    };
    let normalized: String = normalize_provider_url(provider_url);
    let Some(issuer) = providers.iter().find(|provider| normalize_provider_url(&provider.url) == normalized) else {
        logger.warn(|| LogRecord::msg("Token providerUrl is not a known provider; verifying locally").with_data(json!({ "providerUrl": provider_url })));
        return Ok(None);
    };
    if state.address.as_deref().is_some_and(|address| !address.is_empty() && address == issuer.address) {
        return Ok(None);
    }
    logger.info(|| {
        LogRecord::msg("Forwarding verify request to issuing provider").with_data(json!({ "providerUrl": provider_url, "path": path.as_str(), "dapp": token.dapp }))
    });
    let api: ProviderApi = ProviderApi::new(&issuer.url, &token.dapp, ClientOptions::default());
    let forwarded = api.forward_verify(path, body, &token.user);
    let Some(budget) = siteverify_budget else {
        return forwarded.await.map(Some).map_err(|error| Thrown::from(JsError::new(error.to_string())));
    };
    budget.mark_forwarding();
    match tokio::time::timeout(budget.forward_time_left(), forwarded).await {
        Ok(answered) => answered.map(Some).map_err(|error| Thrown::from(JsError::new(error.to_string()))),
        Err(_) => {
            logger.warn(|| {
                LogRecord::msg("Forwarded verify ran out of siteverify budget; answering not verified")
                    .with_data(json!({ "providerUrl": provider_url, "path": path.as_str(), "dapp": token.dapp }))
            });
            Ok(Some(serde_json::to_value(timed_out_verification_response(SiteverifyTimeoutAction::Reject)).unwrap_or(Value::Null)))
        }
    }
}

/// `validateAddress(address, false, 42)` from util-crypto, which throws a plain error.
fn validate_address(address: &str) -> Result<(), Thrown> {
    prosopo_util_crypto::validate_address(Some(address), false, Some(42)).map(|_| ()).map_err(|error| Thrown::from(JsError::new(error.to_string())))
}

/// `env.keyring.addFromAddress(dapp)`.
fn pair_from_address(address: &str) -> Result<KeyringPair, Thrown> {
    let mut keyring: Keyring = Keyring::new(KeyringOptions { ss58_format: None, kind: None }).map_err(|error| Thrown::from(JsError::new(error.to_string())))?;
    keyring.add_from_address(U8aLike::Str(address), FromAddress::default()).map_err(|error| Thrown::from(JsError::new(error.to_string())))
}

/// The verify routes.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum VerifyRoute {
    Authenticated,
    Image,
    Pow,
    Interactive(Interactive),
}

/// A route's error sites: the parse, the unregistered site and the catch-all.
struct RouteSites {
    parse: &'static str,
    not_registered: &'static str,
    unexpected: &'static str,
}

impl VerifyRoute {
    const ALL: [VerifyRoute; 6] = [
        VerifyRoute::Authenticated,
        VerifyRoute::Image,
        VerifyRoute::Pow,
        VerifyRoute::Interactive(Interactive::Puzzle),
        VerifyRoute::Interactive(Interactive::Audio),
        VerifyRoute::Interactive(Interactive::IconOrder),
    ];

    pub fn path(self) -> ClientApiPaths {
        match self {
            VerifyRoute::Authenticated => ClientApiPaths::VerifyAuthenticatedSession,
            VerifyRoute::Image => ClientApiPaths::VerifyImageCaptchaSolutionDapp,
            VerifyRoute::Pow => ClientApiPaths::VerifyPowCaptchaSolution,
            VerifyRoute::Interactive(Interactive::Puzzle) => ClientApiPaths::VerifyPuzzleCaptchaSolution,
            VerifyRoute::Interactive(Interactive::Audio) => ClientApiPaths::VerifyAudioCaptchaSolution,
            VerifyRoute::Interactive(Interactive::IconOrder) => ClientApiPaths::VerifyIconOrderCaptchaSolution,
        }
    }

    /// `VERIFY_PATH_TYPE`: the type a route's verify metric is counted under, if it is.
    fn counted_type(self) -> Option<CaptchaType> {
        match self {
            VerifyRoute::Authenticated => None,
            VerifyRoute::Image => Some(CaptchaType::Image),
            VerifyRoute::Pow => Some(CaptchaType::Pow),
            VerifyRoute::Interactive(Interactive::Puzzle) => Some(CaptchaType::Puzzle),
            VerifyRoute::Interactive(Interactive::Audio) => Some(CaptchaType::Audio),
            VerifyRoute::Interactive(Interactive::IconOrder) => Some(CaptchaType::IconOrder),
        }
    }

    /// The routes whose body is `VerifySolutionBody`, whose catch-all names the body's site and
    /// user rather than the cause.
    fn is_dapp_solution(self) -> bool {
        matches!(self, VerifyRoute::Authenticated | VerifyRoute::Image)
    }

    fn sites(self) -> RouteSites {
        match self {
            VerifyRoute::Interactive(_) => RouteSites { parse: "PROV-39", not_registered: "PROV-40", unexpected: "PROV-41" },
            VerifyRoute::Image => RouteSites { parse: "PROV-42", not_registered: "PROV-43", unexpected: "PROV-44" },
            VerifyRoute::Pow => RouteSites { parse: "PROV-45", not_registered: "PROV-46", unexpected: "PROV-47" },
            VerifyRoute::Authenticated => RouteSites { parse: "PROV-48", not_registered: "PROV-49", unexpected: "PROV-50" },
        }
    }

    /// The handler's name, as its error log gives it.
    fn handler_name(self) -> &'static str {
        match self {
            VerifyRoute::Authenticated => "verifyAuthenticatedSession",
            VerifyRoute::Image => "verifyImageCaptchaSolution",
            VerifyRoute::Pow => "verifyPowCaptchaSolution",
            VerifyRoute::Interactive(Interactive::Puzzle) => "verifyPuzzleCaptchaSolution",
            VerifyRoute::Interactive(Interactive::Audio) => "verifyAudioCaptchaSolution",
            VerifyRoute::Interactive(Interactive::IconOrder) => "verifyIconOrderCaptchaSolution",
        }
    }
}

/// The client settings verification reads.
struct VerifySettings {
    spam_email_domain_check_enabled: bool,
    spam_filter: Option<SpamFilterView>,
    traffic_filter: Option<TrafficFilterView>,
    store_metadata: bool,
    disallow_web_view: Option<bool>,
}

fn verify_settings(settings: Option<&Value>) -> Result<VerifySettings, Thrown> {
    let settings: &Value = settings.ok_or_else(|| Thrown::from(JsError::builtin("TypeError", "Cannot read properties of undefined (reading 'verifiedTimeout')")))?;
    let flag = |key: &str| settings.get(key).and_then(Value::as_bool) == Some(true);
    fn view<T: serde::de::DeserializeOwned>(settings: &Value, key: &str) -> Option<T> {
        settings.get(key).filter(|value| value.is_object()).and_then(|value| serde_json::from_value(value.clone()).ok())
    }
    Ok(VerifySettings {
        spam_email_domain_check_enabled: flag("spamEmailDomainCheckEnabled"),
        spam_filter: view(settings, "spamFilter"),
        traffic_filter: view(settings, "trafficFilter"),
        store_metadata: flag("storeMetadata"),
        disallow_web_view: settings.get("disallowWebView").and_then(Value::as_bool),
    })
}

/// What a verify answers, short of an error passed on.
enum Answer {
    Json(Value),
    /// A verdict alwaysPass forced, which the metric labels apart.
    AlwaysPass(Value),
    Error(CodedError),
}

/// What the verify reads of the request besides its body.
struct Asked {
    i18n: Option<RequestI18n>,
    already_forwarded: bool,
    /// Set when the request came through self-hosted siteverify.
    siteverify_budget: Option<SiteverifyForwardBudget>,
}

fn not_registered(route: VerifyRoute, token: &ProcaptchaOutput) -> CodedError {
    let mut context: ErrorRecord = ErrorRecord::new().with("siteKey", token.dapp.as_str());
    if route.is_dapp_solution() {
        context = context.with("user", token.user.as_str());
    }
    CodedError::new(ErrorCode::SiteKeyNotRegistered, ErrorSite::new(route.sites().not_registered)).with_context(context)
}

/// `dappSignatureError`: a signature that is not hex, the wrong length or not the site's.
fn dapp_signature_error(signature: &str, message: &str, pair: &KeyringPair) -> Option<CodedError> {
    if verify_signature(signature, message, pair).is_ok() {
        return None;
    }
    let site_key: String = pair.address().unwrap_or_default();
    Some(
        CodedError::new(ErrorCode::Unauthorized, ErrorSite::new("PROV-38"))
            .with_message("Invalid signature")
            .with_status(400)
            .with_context(ErrorRecord::new().with("siteKey", site_key)),
    )
}

async fn verify(state: &VerifyState, route: VerifyRoute, asked: &Asked, body: &Value, token: &ProcaptchaOutput, logger: &Logger) -> Result<Answer, Thrown> {
    let i18n: Option<&RequestI18n> = asked.i18n.as_ref();
    if let Some(mode) = get_test_site_key_mode(&token.dapp) {
        logger.warn(|| {
            LogRecord::msg("Reserved TEST site key - forcing deterministic captcha verdict").with_data(json!({ "siteKey": token.dapp, "mode": mode.as_str() }))
        });
        let presents_site_credential: bool = body.get("dappSignature").and_then(Value::as_str).is_some_and(|signature| !signature.is_empty());
        let verified: bool = crate::api::maintenance::test_site_key_verify_verdict(mode, presents_site_credential, &token.dapp, logger);
        return Ok(Answer::Json(crate::api::maintenance::test_site_key_verification_response(verified)));
    }
    // Node-wide maintenance mode approves without a database, so the dapp signature is the only
    // check left: without it a forged token naming this node would verify for every site.
    if state.maintenance.get() {
        validate_address(&token.dapp)?;
        validate_address(&token.user)?;
        let pair: KeyringPair = pair_from_address(&token.dapp)?;
        let signature: &str = body.get("dappSignature").and_then(Value::as_str).unwrap_or_default();
        if let Some(error) = dapp_signature_error(signature, &token.timestamp, &pair) {
            return Ok(Answer::Error(error));
        }
        logger.info(|| LogRecord::msg("Maintenance mode active - returning verified").with_data(json!({ "siteKey": token.dapp })));
        return Ok(Answer::Json(maintenance_response(i18n)));
    }
    if let Some(forwarded) = forward_verify_if_not_issuer(state, logger, route.path(), token, body, asked.already_forwarded, asked.siteverify_budget.as_ref()).await? {
        return Ok(Answer::Json(forwarded));
    }
    let services: &Arc<VerifyServices> = state.services.as_ref().ok_or_else(|| Thrown::from(JsError::new("db not setup! Please call isReady() first")))?;
    validate_address(&token.dapp)?;
    validate_address(&token.user)?;
    let Some(client) = services.db.get_client_record(&token.dapp).await? else {
        return Ok(Answer::Error(not_registered(route, token)));
    };
    let challenge: &str = token.challenge.as_deref().unwrap_or_default();
    if matches!(route, VerifyRoute::Pow | VerifyRoute::Interactive(_)) && challenge.is_empty() {
        return Ok(Answer::Json(json!({ "status": translate(i18n, "API.USER_NOT_VERIFIED"), "verified": false })));
    }
    let pair: KeyringPair = pair_from_address(&token.dapp)?;
    let signature: &str = body.get("dappSignature").and_then(Value::as_str).unwrap_or_default();
    if let Some(error) = dapp_signature_error(signature, &token.timestamp, &pair) {
        return Ok(Answer::Error(error));
    }
    if state.maintenance.site_keys().iter().any(|key| key == &token.dapp) {
        logger.info(|| LogRecord::msg("Site key in maintenance mode - returning verified").with_data(json!({ "siteKey": token.dapp })));
        return Ok(Answer::Json(maintenance_response(i18n)));
    }
    let text = |key: &str| body.get(key).and_then(Value::as_str);
    let settings: Option<Value> = settings_json(&client);
    if route == VerifyRoute::Authenticated {
        let Some(session_id) = token.commitment_id.as_deref().filter(|id| !id.is_empty()) else {
            return Ok(Answer::Json(json!({ "status": "API.USER_NOT_VERIFIED_NO_SOLUTION", "verified": false })));
        };
        let rules: Option<&Value> = settings.as_ref().and_then(|settings| settings.get("ipValidationRules"));
        let outcome: AuthenticatedOutcome = verify_authenticated_session(services, session_id, &token.dapp, &token.user, text("ip"), text("clientSessionId"), rules, logger).await?;
        if !outcome.verified {
            logger.info(|| LogRecord::msg("Authenticated session not verified").with_data(json!({ "sessionId": session_id, "siteKey": token.dapp, "status": outcome.status })));
        }
        let mut answer: Map<String, Value> = Map::new();
        answer.insert("verified".to_string(), json!(outcome.verified));
        answer.insert("status".to_string(), json!(outcome.status));
        if let Some(hostname) = outcome.hostname {
            answer.insert("hostname".to_string(), json!(hostname));
        }
        answer.insert("siteverifyPolicy".to_string(), siteverify_policy(settings.as_ref()));
        return Ok(Answer::Json(Value::Object(answer)));
    }
    let site: VerifySettings = verify_settings(settings.as_ref())?;
    let stored_settings: Option<Map<String, Value>> = client.settings.as_ref().and_then(|settings| match stringified_json(&bson::Bson::Document(settings.clone())) {
        Value::Object(settings) => Some(settings),
        _ => None,
    });
    let captcha_type: CaptchaType = route.counted_type().unwrap_or(CaptchaType::Pow);
    let timeout: f64 = settings.as_ref().and_then(|settings| resolve_verified_timeout(settings, captcha_type)).unwrap_or(DEFAULT_POW_CAPTCHA_VERIFIED_TIMEOUT as f64);
    let verify_request: ServerVerifyRequest = ServerVerifyRequest {
        dapp: &token.dapp,
        challenge,
        timeout,
        ip: text("ip"),
        email: text("email"),
        spam_email_domain_check_enabled: site.spam_email_domain_check_enabled,
        spam_filter: site.spam_filter,
        traffic_filter: site.traffic_filter,
        store_metadata: site.store_metadata,
        client_session_id: text("clientSessionId"),
        ip_validation_rules: settings.as_ref().and_then(|settings| settings.get("ipValidationRules")),
        stored_settings: stored_settings.as_ref(),
    };
    let (outcome, commitment_id): (VerifyOutcome, Option<String>) = match route {
        VerifyRoute::Image => {
            let image: ImageVerifyRequest = ImageVerifyRequest {
                shared: verify_request,
                user: &token.user,
                commitment_id: token.commitment_id.as_deref(),
                max_verified_time: body.get("maxVerifiedTime").and_then(Value::as_f64),
                image_verified_timeout: settings.as_ref().and_then(|settings| settings.pointer("/captchaTimeouts/image/verifiedTimeout")).and_then(Value::as_f64),
                disallow_web_view: site.disallow_web_view,
            };
            let answer: ImageVerifyOutcome = verify_image_captcha_solution(services, &image, logger).await?;
            let outcome: VerifyOutcome = VerifyOutcome { reason: Some(answer.status), ..answer.outcome };
            (outcome, answer.commitment_id)
        }
        VerifyRoute::Pow => (server_verify_pow_captcha_solution(services, &verify_request, logger).await?, None),
        VerifyRoute::Authenticated => unreachable!("an authenticated session is answered before the settings are read"),
        VerifyRoute::Interactive(kind) => (server_verify_interactive_captcha_solution(services, kind, &verify_request, logger).await?, None),
    };
    let always_pass: bool = force_always_pass(&client, logger, AlwaysPassStage::Verify, captcha_type, outcome.verified);
    let shown: VerifyOutcome = if always_pass { VerifyOutcome { verified: true, score: None, reason: None, ..outcome } } else { outcome };
    let status: String = translate(i18n, if shown.verified { "API.USER_VERIFIED" } else { "API.USER_NOT_VERIFIED" });
    let mut answer: Value = get_verification_response(&shown, client.tier, status, settings.as_ref());
    if let (Some(commitment_id), Some(fields)) = (commitment_id.filter(|id| !id.is_empty()), answer.as_object_mut()) {
        fields.insert("commitmentId".to_string(), json!(commitment_id));
    }
    Ok(if always_pass { Answer::AlwaysPass(answer) } else { Answer::Json(answer) })
}

/// The response, the JSON it carries when it answers the verify, and whether alwaysPass forced
/// it.
async fn verify_route(state: &VerifyState, route: VerifyRoute, request: Request) -> (Response, Option<Value>, bool) {
    let logger: Logger = logger_of(&request);
    let asked: Asked = Asked {
        i18n: request.extensions().get::<RequestI18n>().cloned(),
        already_forwarded: request.headers().contains_key(VERIFY_FORWARDED_HEADER),
        siteverify_budget: request.extensions().get::<SiteverifyForwardBudget>().cloned(),
    };
    let requested: Requested = Requested::of(&request);
    let answered = |answer: Value, always_pass: bool| (send_json(&requested, StatusCode::OK, Vec::new(), &answer), Some(answer), always_pass);
    let raw: Value = request.extensions().get::<RequestBody>().map_or_else(|| json!({}), |body| body.0.clone());
    let content_length: Option<String> = header(request.headers(), "content-length");
    let summary = || summarise_request_body(Some(&raw), content_length.as_deref());
    let failed = |error: CodedError| (handle_errors_with(&requested, error, Some(&logger)), None, false);
    let schema = if route.is_dapp_solution() { verify_solution_body() } else { server_captcha_verify_request_body() };
    let body: Value = match schema.validate(Some(&raw)) {
        Ok(body) => body,
        Err(issues) => {
            return failed(
                CodedError::new(ErrorCode::InvalidRequest, ErrorSite::new(route.sites().parse))
                    .with_message("Error parsing captcha")
                    .with_cause(zod_cause(&issues))
                    .with_context(ErrorRecord::new().with("body", summary())),
            )
        }
    };
    let token: &str = body.get("token").and_then(Value::as_str).unwrap_or_default();
    let decoded: ProcaptchaOutput = match decode_procaptcha_output(token) {
        Ok(decoded) => decoded,
        Err(error) => {
            return failed(
                CodedError::new(ErrorCode::InvalidRequest, ErrorSite::new("PROV-37")).with_message("Error parsing captcha").with_cause(JsError::new(error.to_string())),
            )
        }
    };
    match verify(state, route, &asked, &body, &decoded, &logger).await {
        Ok(Answer::Json(answer)) => answered(answer, false),
        Ok(Answer::AlwaysPass(answer)) => answered(answer, true),
        Ok(Answer::Error(error)) => failed(error),
        Err(error) => {
            logger.error(|| LogRecord::msg(format!("Error in {}", route.handler_name())).with_err(error.to_json()).with_data(json!({ "body": summary() })));
            let wrapped: CodedError = CodedError::new(ErrorCode::Unexpected, ErrorSite::new(route.sites().unexpected)).with_message("BadRequest");
            failed(if route.is_dapp_solution() { wrapped.with_context(ErrorRecord::new()) } else { wrapped.with_cause(error) })
        }
    }
}

/// A verify route's answer, counted by type, outcome and source when `counted`.
pub(crate) async fn answer_verify_route(state: &VerifyState, route: VerifyRoute, request: Request, counted: bool) -> (Response, Option<Value>) {
    let counted_type: Option<CaptchaType> = route.counted_type().filter(|_| counted && state.metrics.is_some());
    let body: Option<Value> = request.extensions().get::<RequestBody>().map(|body| body.0.clone());
    let (response, answer, always_pass) = verify_route(state, route, request).await;
    if let (Some(metrics), Some(captcha_type), Some(answer)) = (&state.metrics, counted_type, answer.as_ref()) {
        let source: VerifySource = verify_source(&state.maintenance, always_pass, body.as_ref());
        metrics.record_captcha_verify(captcha_type, answer.get("verified").is_some_and(truthy), source);
    }
    (response, answer)
}

/// The verify router: `POST /siteverify` when enabled, then each answered verify counted by
/// type, outcome and source; anything else goes on.
pub async fn verify_routes(State(state): State<Arc<VerifyState>>, request: Request, next: Next) -> Response {
    let path: String = request.uri().path().to_string();
    if state.siteverify_enabled && request.method() == Method::POST && route_matches(&path, SITEVERIFY_PATH) {
        return siteverify(state, request).await;
    }
    let Some(route) = VerifyRoute::ALL.into_iter().find(|route| request.method() == Method::POST && route_matches(&path, route.path().as_str())) else {
        return next.run(request).await;
    };
    let counted: bool = path == route.path().as_str();
    answer_verify_route(&state, route, request, counted).await.0
}

fn truthy(value: &Value) -> bool {
    match value {
        Value::Null => false,
        Value::Bool(flag) => *flag,
        Value::Number(number) => number.as_f64().is_some_and(|n| n != 0.0 && !n.is_nan()),
        Value::String(text) => !text.is_empty(),
        Value::Array(_) | Value::Object(_) => true,
    }
}

/// forwardVerify.unit.test.ts.
#[cfg(test)]
mod tests {
    use super::*;
    use prosopo_load_balancer::{HardcodedProvider, IpMode, LoadBalancerError, LoadFuture, LoadProviders};
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::time::Duration;

    /// `getProviders`, counting its calls: the list, or a failure to load it.
    struct Providers {
        list: Option<Vec<HardcodedProvider>>,
        loads: AtomicUsize,
    }

    impl LoadProviders for Providers {
        fn load(&self, _environment: EnvironmentTypes, _ip_mode: Option<IpMode>, _timeout_ms: Option<u64>) -> LoadFuture {
            self.loads.fetch_add(1, Ordering::SeqCst);
            let list: Option<Vec<HardcodedProvider>> = self.list.clone();
            Box::pin(async move { list.ok_or_else(|| LoadBalancerError::Message("list endpoint down".to_string())) })
        }
    }

    fn provider(address: &str, url: &str) -> HardcodedProvider {
        HardcodedProvider { address: address.to_string(), url: url.to_string(), dataset_id: "0x01".to_string(), weight: 1, region: None }
    }

    const SELF_URL: &str = "https://self.provider";

    fn state(host: &str, providers: &Arc<Providers>, address: Option<&str>) -> VerifyState {
        VerifyState {
            services: None,
            maintenance: Arc::new(MaintenanceMode::from_env(None)),
            metrics: None,
            providers: Arc::new(ProviderDirectory::new(providers.clone())),
            default_environment: "development".to_string(),
            address: address.map(str::to_string),
            host: host.to_string(),
            siteverify_enabled: false,
            siteverify_policies: Mutex::new(SiteverifyPolicyCache::default()),
        }
    }

    fn listed(other_url: &str) -> Arc<Providers> {
        Arc::new(Providers { list: Some(vec![provider("self", SELF_URL), provider("other", other_url)]), loads: AtomicUsize::new(0) })
    }

    fn failing() -> Arc<Providers> {
        Arc::new(Providers { list: None, loads: AtomicUsize::new(0) })
    }

    fn token(provider_url: Option<&str>) -> ProcaptchaOutput {
        serde_json::from_value(json!({ "dapp": "dapp", "user": "user", "timestamp": "1", "signature": { "provider": {}, "user": {} }, "providerUrl": provider_url })).expect("a token")
    }

    fn logger() -> Logger {
        prosopo_logger::get_logger(prosopo_logger::LogLevel::Fatal, "forwardVerify.test")
    }

    async fn forward(state: &VerifyState, provider_url: Option<&str>, already_forwarded: bool) -> Option<Value> {
        forward_verify_if_not_issuer(state, &logger(), ClientApiPaths::VerifyPowCaptchaSolution, &token(provider_url), &json!({ "token": "0xabc", "dappSignature": "0xsig" }), already_forwarded, None)
            .await
            .expect("forwards or not")
    }

    /// The issuing provider: what it was sent, and a fixed answer.
    async fn issuer() -> (String, Arc<Mutex<Vec<Value>>>) {
        let received: Arc<Mutex<Vec<Value>>> = Arc::new(Mutex::new(Vec::new()));
        let kept = received.clone();
        let app = axum::Router::new().fallback(move |request: Request| {
            let kept = kept.clone();
            async move {
                let path: String = request.uri().path().to_string();
                let user: Option<String> = request.headers().get("prosopo-user").and_then(|value| value.to_str().ok()).map(str::to_string);
                let bytes = axum::body::to_bytes(request.into_body(), usize::MAX).await.expect("a body");
                kept.lock().expect("received").push(json!({ "path": path, "user": user, "body": serde_json::from_slice::<Value>(&bytes).expect("JSON") }));
                axum::Json(json!({ "status": "ok", "verified": true }))
            }
        });
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.expect("binds");
        let url: String = format!("http://127.0.0.1:{}", listener.local_addr().expect("an address").port());
        tokio::spawn(async move { axum::serve(listener, app).await.expect("serves") });
        (url, received)
    }

    #[tokio::test]
    async fn returns_none_when_the_token_has_no_provider_url() {
        let providers: Arc<Providers> = listed("https://other.provider");
        assert_eq!(forward(&state("", &providers, Some("self")), None, false).await, None);
        assert_eq!(providers.loads.load(Ordering::SeqCst), 0);
    }

    #[tokio::test]
    async fn returns_none_when_this_node_is_the_issuing_provider() {
        let providers: Arc<Providers> = listed("https://other.provider");
        assert_eq!(forward(&state("", &providers, Some("self")), Some(SELF_URL), false).await, None);
    }

    #[tokio::test]
    async fn verifies_a_token_this_node_minted_without_loading_the_provider_list() {
        let providers: Arc<Providers> = failing();
        for provider_url in [SELF_URL, "https://ipv4.self.provider", "https://SELF.provider/"] {
            assert_eq!(forward(&state("self.provider", &providers, Some("self")), Some(provider_url), false).await, None, "{provider_url}");
        }
        assert_eq!(providers.loads.load(Ordering::SeqCst), 0);
    }

    #[tokio::test]
    async fn still_forwards_another_providers_token_when_this_nodes_host_is_known() {
        let (other_url, _) = issuer().await;
        let providers: Arc<Providers> = listed(&other_url);
        assert_eq!(forward(&state("self.provider", &providers, Some("self")), Some(&other_url), false).await, Some(json!({ "status": "ok", "verified": true })));
        assert_eq!(providers.loads.load(Ordering::SeqCst), 1);
    }

    #[tokio::test]
    async fn returns_none_when_the_provider_url_is_not_a_known_provider() {
        let providers: Arc<Providers> = listed("https://other.provider");
        assert_eq!(forward(&state("", &providers, Some("self")), Some("https://evil.example"), false).await, None);
    }

    #[tokio::test]
    async fn returns_none_when_the_provider_list_fails_to_load() {
        let providers: Arc<Providers> = failing();
        assert_eq!(forward(&state("", &providers, Some("self")), Some("https://other.provider"), false).await, None);
        assert_eq!(providers.loads.load(Ordering::SeqCst), 1);
    }

    #[tokio::test]
    async fn forwards_to_the_issuing_provider_and_returns_its_response() {
        let (other_url, received) = issuer().await;
        let providers: Arc<Providers> = listed(&other_url);
        assert_eq!(forward(&state("", &providers, Some("self")), Some(&other_url), false).await, Some(json!({ "status": "ok", "verified": true })));
        assert_eq!(
            *received.lock().expect("received"),
            vec![json!({ "path": ClientApiPaths::VerifyPowCaptchaSolution.as_str(), "user": "user", "body": { "token": "0xabc", "dappSignature": "0xsig" } })]
        );
    }

    #[tokio::test]
    async fn matches_a_single_stack_issuer_url_to_its_dual_stack_provider_entry() {
        let (other_url, received) = issuer().await;
        let other_url: String = other_url.replace("127.0.0.1", "localhost");
        let providers: Arc<Providers> = listed(&other_url);
        let single_stack: String = other_url.replace("http://", "http://ipv4.");
        assert_eq!(forward(&state("", &providers, Some("self")), Some(&single_stack), false).await, Some(json!({ "status": "ok", "verified": true })));
        assert_eq!(received.lock().expect("received").len(), 1);
    }

    #[tokio::test]
    async fn treats_a_single_stack_url_for_this_node_as_self() {
        let providers: Arc<Providers> = listed("https://other.provider");
        assert_eq!(forward(&state("", &providers, Some("self")), Some("https://ipv6.self.provider"), false).await, None);
    }

    #[tokio::test]
    async fn does_not_forward_an_already_forwarded_request() {
        let providers: Arc<Providers> = listed("https://other.provider");
        assert_eq!(forward(&state("", &providers, None), Some("https://other.provider"), true).await, None);
        assert_eq!(providers.loads.load(Ordering::SeqCst), 0);
    }

    /// An issuing provider that answers after `delay`, or not at all when it refuses connections.
    async fn slow_issuer(delay: Duration) -> String {
        let app = axum::Router::new().fallback(move || async move {
            tokio::time::sleep(delay).await;
            axum::Json(json!({ "status": "ok", "verified": true }))
        });
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.expect("binds");
        let url: String = format!("http://127.0.0.1:{}", listener.local_addr().expect("an address").port());
        tokio::spawn(async move { axum::serve(listener, app).await.expect("serves") });
        url
    }

    async fn forward_in_budget(other_url: &str, budget: &SiteverifyForwardBudget) -> Result<Option<Value>, Thrown> {
        let providers: Arc<Providers> = listed(other_url);
        let state: VerifyState = state("", &providers, Some("self"));
        forward_verify_if_not_issuer(&state, &logger(), ClientApiPaths::VerifyPowCaptchaSolution, &token(Some(other_url)), &json!({ "token": "0xabc", "dappSignature": "0xsig" }), false, Some(budget)).await
    }

    fn rejected() -> Value {
        serde_json::to_value(timed_out_verification_response(SiteverifyTimeoutAction::Reject)).expect("JSON")
    }

    // forwardVerify.unit.test.ts, "inside a siteverify budget".
    #[tokio::test]
    async fn marks_the_request_as_forwarded_and_answers_inside_the_budget() {
        let other_url: String = slow_issuer(Duration::ZERO).await;
        let budget: SiteverifyForwardBudget = SiteverifyForwardBudget::new(Duration::from_secs(5));
        assert_eq!(forward_in_budget(&other_url, &budget).await.expect("answers"), Some(json!({ "status": "ok", "verified": true })));
        assert!(budget.is_forwarding());
    }

    #[tokio::test]
    async fn answers_not_verified_when_the_issuer_does_not_answer_before_the_deadline() {
        let other_url: String = slow_issuer(Duration::from_secs(5)).await;
        let budget: SiteverifyForwardBudget = SiteverifyForwardBudget::new(Duration::from_millis(600));
        let started: std::time::Instant = std::time::Instant::now();
        assert_eq!(forward_in_budget(&other_url, &budget).await.expect("answers"), Some(rejected()));
        assert!(started.elapsed() < Duration::from_millis(600));
    }

    #[tokio::test]
    async fn still_surfaces_a_forward_that_failed_for_another_reason() {
        let listener = std::net::TcpListener::bind("127.0.0.1:0").expect("binds");
        let closed: String = format!("http://127.0.0.1:{}", listener.local_addr().expect("an address").port());
        drop(listener);
        let budget: SiteverifyForwardBudget = SiteverifyForwardBudget::new(Duration::from_secs(5));
        assert!(forward_in_budget(&closed, &budget).await.is_err());
    }

    // siteverify.unit.test.ts, "POST /siteverify forwarding to the issuing provider".
    #[tokio::test]
    async fn siteverify_never_approves_a_forward_that_runs_out_of_time() {
        let other_url: String = slow_issuer(Duration::from_secs(5)).await;
        let providers: Arc<Providers> = listed(&other_url);
        let site: KeyringPair = prosopo_keyring::get_pair(Some(prosopo_keyring::Secret::Text("//Alice")), None, None, None).expect("a pair");
        let dapp: String = site.address().expect("an address");
        let mut verifying: VerifyState = state("", &providers, Some("self"));
        verifying.siteverify_enabled = true;
        verifying.siteverify_policies.lock().expect("unpoisoned").set(&dapp, Some(&json!({ "onTimeout": "approve", "budgetMs": 2000 })));
        let now: String = std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).expect("after 1970").as_millis().to_string();
        let output: ProcaptchaOutput = serde_json::from_value(json!({
            "dapp": dapp, "user": BOB, "timestamp": now, "challenge": "x", "captchaType": "pow", "providerUrl": other_url,
            "signature": { "provider": { "challenge": "0xprovider" }, "user": { "timestamp": "0xuser" } },
        }))
        .expect("a token");
        let mut request: Request = Request::builder().method(Method::POST).uri(SITEVERIFY_PATH).body(axum::body::Body::empty()).expect("a request");
        request.extensions_mut().insert(RequestBody(json!({ "token": prosopo_types::encode_procaptcha_output(&output), "secret": "//Alice" })));
        let started: std::time::Instant = std::time::Instant::now();
        let response: Response = siteverify(Arc::new(verifying), request).await;
        assert!(started.elapsed() < Duration::from_millis(2000));
        let bytes = axum::body::to_bytes(response.into_body(), usize::MAX).await.expect("a body");
        let body: Value = serde_json::from_slice(&bytes).expect("JSON");
        assert_eq!(body.get("verified"), Some(&json!(false)));
    }

    const BOB: &str = "5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty";

    fn maintenance_state() -> VerifyState {
        let verifying: VerifyState = state("", &failing(), Some("self"));
        verifying.maintenance.set(true);
        verifying
    }

    async fn verify_in_maintenance(route: VerifyRoute, body: Value) -> (StatusCode, Value) {
        let mut request: Request = Request::builder().method(Method::POST).uri(route.path().as_str()).body(axum::body::Body::empty()).expect("a request");
        request.extensions_mut().insert(RequestBody(body));
        let (response, _) = answer_verify_route(&maintenance_state(), route, request, false).await;
        let status: StatusCode = response.status();
        let bytes = axum::body::to_bytes(response.into_body(), usize::MAX).await.expect("a body");
        (status, serde_json::from_slice(&bytes).expect("JSON"))
    }

    fn site_token(signer: &str) -> (String, String) {
        let site: KeyringPair = prosopo_keyring::get_pair(Some(prosopo_keyring::Secret::Text("//Alice")), None, None, None).expect("a pair");
        let output: ProcaptchaOutput = serde_json::from_value(json!({
            "dapp": site.address().expect("an address"), "user": BOB, "timestamp": "1700000000000", "challenge": "x", "commitmentId": "session",
            "signature": { "provider": { "challenge": "0xprovider" }, "user": { "timestamp": "0xuser" } },
        }))
        .expect("a token");
        let signing: KeyringPair = prosopo_keyring::get_pair(Some(prosopo_keyring::Secret::Text(signer)), None, None, None).expect("a pair");
        let signature: Vec<u8> = signing.sign(U8aLike::Str("1700000000000"), false).expect("signs");
        (prosopo_types::encode_procaptcha_output(&output), prosopo_util::u8a_to_hex(&signature))
    }

    // verifyMaintenanceMode.unit.test.ts.
    #[tokio::test]
    async fn maintenance_mode_answers_a_site_signed_request_as_a_real_verify_would() {
        for route in VerifyRoute::ALL {
            let (token, signature) = site_token("//Alice");
            let (status, body) = verify_in_maintenance(route, json!({ "token": token, "dappSignature": signature })).await;
            assert_eq!(status, StatusCode::OK, "{route:?}");
            assert_eq!(body, json!({ "status": "API.USER_VERIFIED", "verified": true, "score": 0 }), "{route:?}");
        }
    }

    #[tokio::test]
    async fn maintenance_mode_refuses_a_token_not_signed_by_its_site_key() {
        for route in VerifyRoute::ALL {
            let (token, signature) = site_token("//Bob");
            let (status, body) = verify_in_maintenance(route, json!({ "token": token, "dappSignature": signature })).await;
            assert_eq!(status, StatusCode::BAD_REQUEST, "{route:?}");
            assert_ne!(body.get("verified"), Some(&json!(true)), "{route:?}");
        }
    }

    #[tokio::test]
    async fn maintenance_mode_refuses_a_request_with_no_token() {
        for route in VerifyRoute::ALL {
            let (status, body) = verify_in_maintenance(route, json!({ "dappSignature": "0x00" })).await;
            assert_eq!(status, StatusCode::BAD_REQUEST, "{route:?}");
            assert_ne!(body.get("verified"), Some(&json!(true)), "{route:?}");
        }
    }
}
