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

//! startProviderApi.ts after the public router, in its order: the rate limits, the robots
//! headers, the non-API 404, the request logger and language, the request signals (JA4,
//! handshake timing, raw TLS signals, IP information), the header check and the referer
//! redaction on the client routes, the verify router (with the spam check), the admin JWT gate,
//! the access-policy block, and the client routes' domain check. Routes the Rust provider does
//! not serve yet end in express's 404.

use crate::api::block::BlockState;
use crate::api::captcha::CaptchaState;
use crate::api::domain::DomainState;
use crate::api::express::{self, client_ip, header, send, send_json, Requested};
use crate::api::maintenance::MaintenanceMode;
use crate::api::signals::{get_handshake_timing, get_ja4, get_raw_tls_signals, HandshakeTiming, RawTlsSignals};
use axum::extract::{ConnectInfo, Request, State};
use axum::middleware::{from_fn, from_fn_with_state, Next};
use axum::response::Response;
use axum::Router;
use http::header::{HeaderValue, CONTENT_TYPE};
use http::{HeaderMap, StatusCode};
use prosopo_api_router::{auth_middleware, i18n_middleware, request_logger_middleware, AdminKey, AuthState, RequestBody, RequestI18n, RequestLog};
use prosopo_common::coded::{self, describe_error, is_severe_error, to_api_error, to_public_error, ErrorCode, ErrorOrigin, ErrorRecord, ErrorSite, Thrown};
use prosopo_common::{unwrap_error, ErrorClass, ErrorContext, ErrorOptions, ErrorSource, ProsopoError, ThrownError, UnwrappedError};
use prosopo_database::provider::ProviderDatabase;
use prosopo_util_crypto::js::JsonValue;
use prosopo_types::ipapi::{AccountSighting, IpInfoResponse};
use prosopo_locale::{I18n, I18nLookup};
use prosopo_logger::{LogObject, LogRecord, Logger};
use prosopo_types::provider_api::{AdminApiPaths, ClientApiPaths, API_PREFIX};
use serde_json::{json, Value};
use std::collections::HashSet;
use std::future::Future;
use std::net::SocketAddr;
use std::pin::Pin;
use std::sync::Arc;
use crate::api::rate_limit_store::{RateLimitInfo, RedisRateLimitStore, RedisSource};
use std::time::{SystemTime, UNIX_EPOCH};

pub const ADMIN_PREFIX: &str = "/v1/prosopo/provider/admin";

/// `app.use(mount, …)`: the path is the mount path, or under it, in any case.
pub fn mounted(path: &str, mount: &str) -> bool {
    let Some(head) = path.get(..mount.len()) else {
        return false;
    };
    head.eq_ignore_ascii_case(mount) && (path.len() == mount.len() || path.as_bytes()[mount.len()] == b'/')
}

/// `getClientApiPathsExpectingProsopoHeaders`: the client routes but verify, spam and detector
/// assignment.
pub fn client_paths_expecting_headers() -> Vec<&'static str> {
    ClientApiPaths::ALL
        .iter()
        .map(|path| path.as_str())
        .filter(|path| !path.contains("verify") && !path.contains("spam") && !path.contains("detector/assign"))
        .collect()
}

/// `getServerVerifyPaths`: the client routes a site's backend calls to verify a token.
pub fn server_verify_paths() -> Vec<&'static str> {
    ClientApiPaths::ALL.iter().map(|path| path.as_str()).filter(|path| path.ends_with("/verify")).collect()
}

pub use crate::api::siteverify::SITEVERIFY_PATH;

fn now_ms() -> f64 {
    SystemTime::now().duration_since(UNIX_EPOCH).map_or(0.0, |elapsed| elapsed.as_millis() as f64)
}

/// How a limiter tells callers apart.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum RateLimitKey {
    /// `req.ip`.
    Ip,
    /// `adminRateLimitKey`: the subject of an admin token one of the provider's keys signed,
    /// else the IP, so a forged `sub` cannot mint fresh counters.
    Admin,
    /// `verifyRateLimitKey`: the site whose dapp signature over the token checks out, else the
    /// IP, so naming another site's key cannot use up its allowance.
    Verify,
    /// siteverify.ts's key: the token's site once the secret proves the caller holds it, else
    /// the IP.
    Siteverify,
}

/// One `rateLimit({ windowMs, limit, handler, keyGenerator, store })`.
pub struct RateLimiter {
    pub path: String,
    pub window_ms: f64,
    pub limit: f64,
    pub key: RateLimitKey,
    store: RedisRateLimitStore,
}

impl RateLimiter {
    pub fn new(path: String, window_ms: f64, limit: f64, key: RateLimitKey, redis: RedisSource, logger: Logger) -> RateLimiter {
        let store: RedisRateLimitStore = RedisRateLimitStore::new(redis, logger, &path, window_ms);
        RateLimiter { path, window_ms, limit, key, store }
    }

    /// The hit counted: the hits in this window and when it resets, in epoch milliseconds.
    async fn increment(&self, key: &str, now: f64) -> (f64, f64) {
        let info: RateLimitInfo = self.store.increment(key, now).await;
        (info.total_hits, info.reset_time)
    }
}

/// A value as a JS template string shows it.
fn template(value: &JsonValue) -> String {
    match value {
        JsonValue::Null => "null".to_string(),
        JsonValue::Bool(flag) => flag.to_string(),
        JsonValue::Number(number) => prosopo_util::number_to_string(*number),
        JsonValue::String(text) => text.clone(),
        JsonValue::Array(items) => items.iter().map(|item| if matches!(item, JsonValue::Null) { String::new() } else { template(item) }).collect::<Vec<String>>().join(","),
        JsonValue::Object(_) => "[object Object]".to_string(),
    }
}

/// `verifiedAdminSubject`: the `sub` of the bearer token, as a template string shows it, once
/// the auth account or else the provider's pair verifies its signature; claim checks are the
/// auth middleware's. `Some(None)` is a verified token without a subject.
pub fn verified_admin_subject(headers: &HeaderMap, keys: &[Arc<dyn AdminKey>]) -> Option<Option<String>> {
    let authorization: String = header(headers, "authorization")?;
    let jwt: &str = authorization.strip_prefix("Bearer ")?;
    for key in keys {
        if let Ok(result) = key.jwt_verify(jwt, &prosopo_util_crypto::jwt::JwtVerifyOptions::default()) {
            if let (true, Some(JsonValue::Object(payload))) = (result.is_valid, &result.payload) {
                return Some(payload.iter().rev().find(|(key, _)| key == "sub").map(|(_, sub)| template(sub)));
            }
            if result.is_valid && result.payload.is_some() {
                return Some(None);
            }
        }
    }
    None
}

/// `adminRateLimitKey`.
pub fn admin_rate_limit_key(headers: &HeaderMap, keys: &[Arc<dyn AdminKey>], ip: &str) -> String {
    match verified_admin_subject(headers, keys) {
        Some(Some(subject)) => format!("admin:{subject}"),
        _ => format!("ip:{}", if ip.is_empty() { "unknown" } else { ip }),
    }
}

/// `isSignatureValid`: whether `address` signed `message`, a signature or address that does
/// not decode being as invalid as a wrong one.
pub fn is_signature_valid(message: &str, signature: &str, address: &str) -> bool {
    use prosopo_util_crypto::u8a::U8aLike;
    prosopo_util_crypto::signature::signature_verify(U8aLike::Bytes(message.as_bytes()), U8aLike::Str(signature), U8aLike::Str(address))
        .is_ok_and(|verification| verification.is_valid)
}

/// `verifyRateLimitKey`: `site:<dapp>` once the body's dapp signature over its token's
/// timestamp checks out, else `ip:<ip>`.
pub fn verify_rate_limit_key(body: &Value, ip: &str) -> String {
    let site: Option<String> = (|| {
        let token: &str = body.get("token")?.as_str()?;
        let signature: &str = body.get("dappSignature")?.as_str()?;
        let output = prosopo_types::token::decode_procaptcha_output(token).ok()?;
        is_signature_valid(&output.timestamp, signature, &output.dapp).then_some(output.dapp)
    })();
    site_or_ip_rate_limit_key(site.as_deref(), ip)
}

/// `siteOrIpRateLimitKey`.
pub fn site_or_ip_rate_limit_key(authenticated_site_key: Option<&str>, ip: &str) -> String {
    match authenticated_site_key.filter(|site| !site.is_empty()) {
        Some(site) => format!("site:{site}"),
        None => format!("ip:{}", if ip.is_empty() { "unknown" } else { ip }),
    }
}

/// The IP information lookup the request signals use.
pub trait IpInfoLookup: Send + Sync {
    fn is_available(&self) -> bool;
    fn lookup<'a>(&'a self, ip: &'a str) -> Pin<Box<dyn Future<Output = IpInfoResponse> + Send + 'a>>;
    /// `accountSighting`: the reputation DB's sighting of `account` on `site_key`, if any.
    fn account_sighting<'a>(&'a self, site_key: &'a str, account: &'a str) -> Pin<Box<dyn Future<Output = Option<AccountSighting>> + Send + 'a>>;
}

/// What the request-signal middlewares put on `req`.
#[derive(Debug, Clone)]
pub struct RequestSignals {
    pub ip: String,
    pub ja4: String,
    pub timing: HandshakeTiming,
    pub raw_tls: RawTlsSignals,
    pub ip_info: Option<IpInfoResponse>,
}

/// `req.user` and `req.siteKey`, once the header check has passed them.
#[derive(Debug, Clone)]
pub struct RequestAccount {
    pub user: String,
    pub site_key: String,
}

pub struct PipelineState {
    /// Empty in development and test, where the TS mounts none.
    pub limiters: Vec<RateLimiter>,
    pub logger: Logger,
    pub node_env: Option<String>,
    pub ip_info: Option<Arc<dyn IpInfoLookup>>,
    /// The auth account, then the provider's pair: whose admin tokens key the admin limits.
    pub admin_keys: Vec<Arc<dyn AdminKey>>,
    /// Paths outside the API prefix the non-API 404 lets through (siteverify, when enabled).
    pub allowed_paths: HashSet<String>,
    /// Where the referer redaction reads a site's settings.
    pub db: Option<Arc<ProviderDatabase>>,
    pub maintenance: Arc<MaintenanceMode>,
}

/// The rate limits applying to the request, in mount order; the first exceeded answers 429.
async fn rate_limits(State(state): State<Arc<PipelineState>>, ConnectInfo(remote): ConnectInfo<SocketAddr>, request: Request, next: Next) -> Response {
    let path: String = request.uri().path().to_string();
    let siteverify_limited: bool = state.limiters.iter().any(|limiter| limiter.key == RateLimitKey::Siteverify && mounted(&path, &limiter.path));
    let request: Request = if siteverify_limited {
        match crate::api::body::read_urlencoded_body(request, crate::api::body::JSON_LIMIT).await {
            Ok(request) => request,
            Err(page) => return *page,
        }
    } else {
        request
    };
    let ip: String = client_ip(&remote, request.headers());
    let mut headers: Vec<(&'static str, String)> = Vec::new();
    for limiter in state.limiters.iter().filter(|limiter| mounted(&path, &limiter.path)) {
        let key: String = match limiter.key {
            RateLimitKey::Ip => ip.clone(),
            RateLimitKey::Admin => admin_rate_limit_key(request.headers(), &state.admin_keys, &ip),
            RateLimitKey::Verify => {
                let body: Value = request.extensions().get::<RequestBody>().map_or(Value::Null, |body| body.0.clone());
                verify_rate_limit_key(&body, &ip)
            }
            RateLimitKey::Siteverify => {
                let body: Value = request.extensions().get::<RequestBody>().map_or(Value::Null, |body| body.0.clone());
                site_or_ip_rate_limit_key(crate::api::siteverify::authenticated_site_key(&body).as_deref(), &ip)
            }
        };
        let now: f64 = now_ms();
        let (hits, reset) = limiter.increment(&key, now).await;
        let number = prosopo_util::number_to_string;
        headers.retain(|(name, _)| !name.starts_with("x-ratelimit-"));
        headers.push(("x-ratelimit-limit", number(limiter.limit)));
        headers.push(("x-ratelimit-remaining", number((limiter.limit - hits).max(0.0))));
        headers.push(("x-ratelimit-reset", number((reset / 1000.0).ceil())));
        if hits > limiter.limit {
            let retry_after: f64 = ((reset - now_ms()) / 1000.0).ceil().max(0.0);
            headers.push(("retry-after", number(retry_after)));
            state.logger.warn(|| {
                LogRecord::msg("Rate limit exceeded").with_data(json!({
                    "path": limiter.path,
                    "ip": ip,
                    "siteKey": header(request.headers(), "prosopo-site-key"),
                }))
            });
            let error: coded::ProsopoError = coded::ProsopoError::new(ErrorCode::RateLimited, ErrorSite::new("PROV-93")).with_status(429);
            let mut response: Response = send_prosopo_error(&Requested::of(&request), &error);
            apply_if_absent(response.headers_mut(), &headers);
            return response;
        }
    }
    let mut response: Response = next.run(request).await;
    apply_if_absent(response.headers_mut(), &headers);
    response
}

/// Headers a middleware set before `next()`: later stages win.
fn apply_if_absent(response: &mut HeaderMap, headers: &[(&'static str, String)]) {
    for (name, value) in headers {
        if !response.contains_key(*name) {
            if let Ok(value) = HeaderValue::from_str(value) {
                response.insert(*name, value);
            }
        }
    }
}

/// robotsMiddleware.
async fn robots(request: Request, next: Next) -> Response {
    let mut response: Response = next.run(request).await;
    let headers: [(&'static str, String); 4] = [
        ("strict-transport-security", "max-age=31536000;".to_string()),
        ("x-xss-protection", "1; mode=block".to_string()),
        ("x-frame-options", "DENY".to_string()),
        ("x-robots-tag", "none".to_string()),
    ];
    apply_if_absent(response.headers_mut(), &headers);
    response
}

/// ignoreMiddleware: a URL without the API prefix is not found, unless it names `/healthz`
/// anywhere or its path is one of the allowed paths.
async fn ignore(State(state): State<Arc<PipelineState>>, request: Request, next: Next) -> Response {
    let url: &str = request.uri().path_and_query().map_or("", |url| url.as_str());
    let path: &str = url.split('?').next().unwrap_or_default();
    if url.contains("/healthz") || state.allowed_paths.contains(path) || url.contains(API_PREFIX) {
        return next.run(request).await;
    }
    let html = vec![(CONTENT_TYPE, HeaderValue::from_static("text/html; charset=utf-8"))];
    send(&Requested::of(&request), StatusCode::NOT_FOUND, html, b"Not Found".to_vec())
}

fn rebind(request: &mut Request, bindings: Value, scope: &str) {
    let Some(log) = request.extensions().get::<RequestLog>().cloned() else {
        return;
    };
    let mut fields: LogObject = LogObject::new();
    if let Value::Object(map) = bindings {
        fields.extend(map.into_iter().filter(|(_, value)| !value.is_null()));
    }
    request.extensions_mut().insert(RequestLog {
        logger: log.logger.with(&fields, Some(scope)),
        request_id: log.request_id,
    });
}

/// ja4Middleware, handshakeTimingMiddleware, rawTlsSignalsMiddleware and ipInfoMiddleware.
async fn request_signals(State(state): State<Arc<PipelineState>>, ConnectInfo(remote): ConnectInfo<SocketAddr>, mut request: Request, next: Next) -> Response {
    let ja4: String = get_ja4(request.headers(), state.node_env.as_deref());
    rebind(&mut request, json!({ "ja4": ja4 }), "ja4");
    let timing: HandshakeTiming = get_handshake_timing(request.headers());
    if timing != HandshakeTiming::default() {
        rebind(&mut request, serde_json::to_value(timing).unwrap_or(Value::Null), "handshakeTiming");
    }
    let raw_tls: RawTlsSignals = get_raw_tls_signals(request.headers());
    if raw_tls != RawTlsSignals::default() {
        rebind(&mut request, serde_json::to_value(&raw_tls).unwrap_or(Value::Null), "rawTlsSignals");
    }
    let ip: String = client_ip(&remote, request.headers());
    // Verify calls come from the site's backend, and every verify handler reads its IP
    // information from the challenge record or the body, so a lookup of the caller is wasted.
    let path: &str = request.uri().path();
    let skipped: bool = path == SITEVERIFY_PATH || server_verify_paths().contains(&path);
    let ip_info: Option<IpInfoResponse> = match &state.ip_info {
        Some(lookup) if !skipped && !ip.is_empty() && lookup.is_available() => Some(lookup.lookup(&ip).await),
        _ => None,
    };
    request.extensions_mut().insert(RequestSignals { ip, ja4, timing, raw_tls, ip_info });
    next.run(request).await
}

/// `sendProsopoError`: an error a handler raised on purpose, answered with its public form.
/// Not logged: the handler logs its own decision.
pub fn send_prosopo_error(requested: &Requested, error: &coded::ProsopoError) -> Response {
    let status: StatusCode = StatusCode::from_u16(error.status()).unwrap_or(StatusCode::INTERNAL_SERVER_ERROR);
    let body: Value = json!({ "error": to_public_error(error, ErrorOrigin::Backend) });
    send_json(requested, status, Vec::new(), &body)
}

/// `logUnhandledError`: a fault as an error, a client's mistake only at debug.
pub fn log_unhandled_error(logger: Option<&Logger>, error: &coded::ProsopoError) {
    let Some(logger) = logger else {
        return;
    };
    let record = || LogRecord::msg(error.error_id()).with_data(json!({ "error": describe_error(&Thrown::from(error.clone())).to_json() }));
    if is_severe_error(error) {
        logger.error(record);
    } else {
        logger.debug(record);
    }
}

/// `handleErrors`: anything thrown, answered as `toApiError` makes it (a fallback site of
/// `APIX-7`) and logged with the request's logger, when it has one.
pub fn handle_errors_with(requested: &Requested, err: impl Into<Thrown>, logger: Option<&Logger>) -> Response {
    let api = to_api_error(err, prosopo_api_router::handle_errors_site());
    log_unhandled_error(logger, &api.error);
    let status: StatusCode = StatusCode::from_u16(api.status).unwrap_or(StatusCode::INTERNAL_SERVER_ERROR);
    send_json(requested, status, Vec::new(), &serde_json::to_value(&api.body).unwrap_or(Value::Null))
}

/// `handleErrors` on a request.
pub fn handle_errors(request: &Request, err: impl Into<Thrown>) -> Response {
    let logger: Option<Logger> = request.extensions().get::<RequestLog>().map(|log| log.logger.clone());
    handle_errors_with(&Requested::of(request), err, logger.as_ref())
}

/// The answer the routes not yet brought to main's error codes still give: a translated
/// `ProsopoApiError`, as the handler before #3554 wrote it.
pub fn handle_legacy_errors(request: &Request, error: &ThrownError) -> Response {
    let i18n: Option<&RequestI18n> = request.extensions().get::<RequestI18n>();
    let lookup = i18n.map(RequestI18n::lookup);
    let UnwrappedError { code, status_message, json_error } = unwrap_error(error, lookup.as_ref().map(|lookup| lookup as &dyn I18nLookup));
    let status: StatusCode = StatusCode::from_u16(code).unwrap_or(StatusCode::INTERNAL_SERVER_ERROR);
    let mut response: Response = send_json(&Requested::of(request), status, Vec::new(), &json!({ "error": json_error }));
    if status.canonical_reason() != Some(status_message) {
        if let Ok(phrase) = hyper::ext::ReasonPhrase::try_from(status_message.as_bytes().to_vec()) {
            response.extensions_mut().insert(phrase);
        }
    }
    response
}

/// The legacy `validateAddr` the routes not yet brought to main's error codes still use.
pub fn validate_address(address: &str, key: &str) -> Result<(), ProsopoError> {
    match prosopo_util_crypto::validate_address(Some(address), false, Some(42)) {
        Ok(true) => Ok(()),
        _ => Err(ProsopoError::new(
            ErrorClass::Api,
            ErrorSource::key(key),
            ErrorOptions {
                context: Some(ErrorContext::new().with("code", 400).with("siteKey", address)),
                ..ErrorOptions::default()
            },
        )),
    }
}

/// `validateAddr`: a polkadot address in prefix 42 form, else `code` at `PROV-35`.
pub fn validate_addr(address: &str, code: ErrorCode) -> Result<(), coded::ProsopoError> {
    let checked = prosopo_util_crypto::validate_address(Some(address), false, Some(42));
    if matches!(checked, Ok(true)) {
        return Ok(());
    }
    let mut error: coded::ProsopoError =
        coded::ProsopoError::new(code, ErrorSite::new("PROV-35")).with_context(ErrorRecord::new().with("siteKey", address));
    if let Err(cause) = checked {
        error = error.with_cause(coded::JsError::new(cause.to_string()));
    }
    Err(error)
}

/// `validateSiteKey`.
pub fn validate_site_key(site_key: &str) -> Result<(), coded::ProsopoError> {
    validate_addr(site_key, ErrorCode::SiteKeyInvalid)
}

/// headerCheckMiddleware on the client routes that expect `Prosopo-User` and
/// `Prosopo-Site-Key`.
async fn header_check(mut request: Request, next: Next) -> Response {
    let path: String = request.uri().path().to_string();
    if !client_paths_expecting_headers().iter().any(|mount| mounted(&path, mount)) {
        return next.run(request).await;
    }
    let user: Option<String> = header(request.headers(), "prosopo-user").filter(|user| !user.is_empty());
    let site_key: Option<String> = header(request.headers(), "prosopo-site-key").filter(|key| !key.is_empty());
    let Some(user) = user else {
        let error = coded::ProsopoError::new(ErrorCode::Unauthorized, ErrorSite::new("PROV-86")).with_message("Missing prosopo-user header");
        return send_prosopo_error(&Requested::of(&request), &error);
    };
    let Some(site_key) = site_key else {
        let error = coded::ProsopoError::new(ErrorCode::Unauthorized, ErrorSite::new("PROV-87")).with_message("Missing prosopo-site-key header");
        return send_prosopo_error(&Requested::of(&request), &error);
    };
    if let Err(error) = validate_site_key(&site_key).and_then(|()| validate_addr(&user, ErrorCode::InvalidRequest)) {
        return handle_errors(&request, error);
    }
    rebind(&mut request, json!({ "user": user, "siteKey": site_key }), "header-check");
    request.extensions_mut().insert(RequestAccount { user, site_key });
    next.run(request).await
}

/// redactUrlParametersMiddleware on the client routes that expect the Prosopo headers: the
/// values of the site's `redactedUrlParameters` taken out of the referer once, before any
/// handler stores the request's headers.
async fn redact_url_parameters(State(state): State<Arc<PipelineState>>, mut request: Request, next: Next) -> Response {
    let path: String = request.uri().path().to_string();
    if !client_paths_expecting_headers().iter().any(|mount| mounted(&path, mount)) || state.maintenance.get() {
        return next.run(request).await;
    }
    let (Some(referer), Some(site_key)) = (header(request.headers(), "referer"), header(request.headers(), "prosopo-site-key")) else {
        return next.run(request).await;
    };
    let names: Result<Vec<String>, String> = match &state.db {
        None => Err("db not setup! Please call isReady() first".to_string()),
        Some(db) => db.get_client_record(&site_key).await.map_err(|error| crate::legacy_bridge::message(&error)).map(|record| {
            record
                .and_then(|record| record.settings)
                .and_then(|settings| settings.get_array("redactedUrlParameters").ok().cloned())
                .map(|names| names.iter().filter_map(|name| name.as_str().map(str::to_string)).collect())
                .unwrap_or_default()
        }),
    };
    match names {
        Ok(names) if !names.is_empty() => {
            let names: Vec<&str> = names.iter().map(String::as_str).collect();
            if let Ok(value) = HeaderValue::from_str(&prosopo_util::strip_url_param_values(&referer, Some(&names))) {
                request.headers_mut().insert(http::header::REFERER, value);
            }
        }
        Ok(_) => {}
        Err(error) => {
            if let Some(log) = request.extensions().get::<RequestLog>() {
                log.logger.warn(|| LogRecord::msg("Could not load client settings to redact the referer").with_err(error));
            }
        }
    }
    next.run(request).await
}

/// The admin gate's state: the JWT check, and whether the access-rule routes it also guards
/// are mounted.
#[derive(Clone)]
pub struct AdminGate {
    pub auth: AuthState,
    pub rules: Arc<crate::api::rules::RuleRoutesState>,
}

/// The admin JWT gate on everything under the admin prefix, and on the access-rule routes
/// when they are mounted.
async fn admin_auth(State(gate): State<AdminGate>, request: Request, next: Next) -> Response {
    let path: &str = request.uri().path();
    let guarded: bool = mounted(path, ADMIN_PREFIX) || (crate::api::rules::is_rule_path(path) && gate.rules.mounted());
    if !guarded {
        return next.run(request).await;
    }
    auth_middleware(State(gate.auth), request, next).await
}

/// What the final handler takes off a page, after the stages inside this one set it.
async fn final_handler_headers(request: Request, next: Next) -> Response {
    let mut response: Response = next.run(request).await;
    if response.extensions().get::<express::FinalHandlerPage>().is_some() {
        for name in ["content-language", "content-encoding", "content-range"] {
            response.headers_mut().remove(name);
        }
    }
    response
}

/// express's 404 for what nothing above answered.
async fn not_found(request: Request) -> Response {
    express::not_found(&request)
}

/// The stages after the public router, ending in express's 404.
#[allow(clippy::too_many_arguments)]
pub fn pipeline(
    state: Arc<PipelineState>,
    request_logger: Logger,
    i18n: Arc<I18n>,
    auth: AdminGate,
    admin: Arc<crate::api::admin::AdminState>,
    verify: Arc<crate::api::verify::VerifyState>,
    block: Arc<BlockState>,
    domain: Arc<DomainState>,
    captcha: Arc<CaptchaState>,
) -> Router {
    let captcha_for_spam: Arc<CaptchaState> = captcha.clone();
    Router::new()
        .fallback(not_found)
        .layer(from_fn_with_state(captcha, crate::api::captcha::captcha_routes))
        .layer(from_fn_with_state(domain, crate::api::domain::domain))
        .layer(from_fn_with_state(block, crate::api::block::block))
        .layer(from_fn_with_state(admin, crate::api::admin::admin_routes))
        .layer(from_fn_with_state(auth.rules.clone(), crate::api::rules::rule_routes))
        .layer(from_fn_with_state(auth, admin_auth))
        .layer(from_fn_with_state(captcha_for_spam, crate::api::captcha::spam_route))
        .layer(from_fn_with_state(verify, crate::api::verify::verify_routes))
        .layer(from_fn_with_state(state.clone(), redact_url_parameters))
        .layer(from_fn(header_check))
        .layer(from_fn_with_state(state.clone(), request_signals))
        .layer(from_fn_with_state(i18n, i18n_middleware))
        .layer(from_fn(final_handler_headers))
        .layer(from_fn_with_state(request_logger, request_logger_middleware))
        .layer(from_fn_with_state(state.clone(), ignore))
        .layer(from_fn(robots))
        .layer(from_fn_with_state(state, rate_limits))
}

/// The limiters startProviderApi mounts: each configured route's, then each access-rule
/// route's, keyed by the verified admin on admin routes and by the signing site on verify
/// routes, all counted in the node's shared Redis.
pub fn rate_limiters(routes: impl IntoIterator<Item = (String, f64, f64)>, redis: RedisSource, logger: &Logger) -> Vec<RateLimiter> {
    routes
        .into_iter()
        .map(|(path, window_ms, limit)| {
            let key: RateLimitKey = if AdminApiPaths::ALL.iter().any(|admin| admin.as_str() == path) {
                RateLimitKey::Admin
            } else if server_verify_paths().contains(&path.as_str()) {
                RateLimitKey::Verify
            } else {
                RateLimitKey::Ip
            };
            RateLimiter::new(path, window_ms, limit, key, redis.clone(), logger.clone())
        })
        .collect()
}

const SITEVERIFY_DEFAULT_WINDOW_MS: f64 = 60_000.0;
const SITEVERIFY_DEFAULT_LIMIT: f64 = 15_000.0;

/// `positiveIntegerFromEnv`.
fn positive_integer_from_env(env: &dyn Fn(&str) -> Option<String>, name: &str, fallback: f64) -> f64 {
    let value: Option<String> = env(name);
    let input: prosopo_util::NumericInput<'_> = value.as_deref().map_or(prosopo_util::NumericInput::Undefined, prosopo_util::NumericInput::Str);
    prosopo_util::parse_integer(input, prosopo_util::ParseIntegerOptions::min(1.0)).unwrap_or(fallback)
}

/// `siteverifyRateLimit`: per authenticated site key, else per caller IP, in this process's
/// memory.
pub fn siteverify_rate_limiter(env: &dyn Fn(&str) -> Option<String>, logger: &Logger) -> RateLimiter {
    RateLimiter::new(
        SITEVERIFY_PATH.to_string(),
        positive_integer_from_env(env, "PROSOPO_SITE_VERIFY_WINDOW", SITEVERIFY_DEFAULT_WINDOW_MS),
        positive_integer_from_env(env, "PROSOPO_SITE_VERIFY_LIMIT", SITEVERIFY_DEFAULT_LIMIT),
        RateLimitKey::Siteverify,
        crate::api::rate_limit_store::no_redis(),
        logger.clone(),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn mounts_as_express_does() {
        assert!(mounted("/v1/prosopo/provider/admin", ADMIN_PREFIX));
        assert!(mounted("/V1/prosopo/provider/ADMIN/x", ADMIN_PREFIX));
        assert!(!mounted("/v1/prosopo/provider/administrator", ADMIN_PREFIX));
        assert!(!mounted("/v1/prosopo", ADMIN_PREFIX));
    }

    // providerCors.unit.test.ts
    #[test]
    fn allows_the_widgets_bundle_and_integration_headers() {
        for header in ["X-Prosopo-Bundle-Version", "X-Prosopo-Bundle-Origin", "x-prosopo-integration"] {
            assert!(crate::api::express::ALLOWED_HEADERS.split(',').any(|allowed| allowed == header), "{header}");
        }
    }

    #[test]
    fn the_server_verify_paths_are_every_client_route_ending_in_verify() {
        let paths: Vec<&str> = server_verify_paths();
        assert!(paths.contains(&ClientApiPaths::VerifyAuthenticatedSession.as_str()));
        assert!(paths.contains(&ClientApiPaths::VerifyPuzzleCaptchaSolution.as_str()));
        assert!(paths.iter().all(|path| path.ends_with("/verify")));
        assert_eq!(paths.len(), 6);
    }

    // verifyRateLimitKey.unit.test.ts: a body that does not prove its site counts against the IP
    #[test]
    fn an_unsigned_verify_body_is_keyed_on_the_ip() {
        assert_eq!(verify_rate_limit_key(&json!({}), "203.0.113.9"), "ip:203.0.113.9");
        assert_eq!(verify_rate_limit_key(&json!({ "token": "0x00", "dappSignature": "0x00" }), ""), "ip:unknown");
    }

    // verifyRateLimitKey.unit.test.ts: the site key counts once its signature proves it
    #[test]
    fn keys_a_correctly_signed_request_on_its_site_key_and_anything_else_on_the_ip() {
        use prosopo_keyring::{get_pair, KeyringPair, Secret};
        let pair = |uri: &str| -> KeyringPair { get_pair(Some(Secret::Text(uri)), None, None, None).expect("a pair") };
        let (site, attacker, user) = (pair("//Alice"), pair("//Charlie"), pair("//Bob"));
        let sign = |pair: &KeyringPair| prosopo_util::u8a_to_hex(&pair.sign(prosopo_util_crypto::u8a::U8aLike::Str("1700000000000"), false).expect("signs"));
        let site_key: String = site.address().expect("an address");
        let token: String = prosopo_types::token::encode_procaptcha_output(
            &serde_json::from_value(json!({
                "dapp": site_key,
                "user": user.address().expect("an address"),
                "timestamp": "1700000000000",
                "commitmentId": "0x01",
                "challenge": "challenge",
                "signature": { "provider": {}, "user": {} },
            }))
            .expect("an output"),
        );
        assert_eq!(verify_rate_limit_key(&json!({ "token": token, "dappSignature": sign(&site) }), "203.0.113.7"), format!("site:{site_key}"));
        for body in [
            Value::Null,
            json!({ "token": token }),
            json!({ "token": token, "dappSignature": sign(&attacker) }),
            json!({ "token": "0xzz", "dappSignature": sign(&site) }),
            json!({ "token": token, "dappSignature": "zz" }),
            json!({ "token": 1, "dappSignature": 2 }),
        ] {
            assert_eq!(verify_rate_limit_key(&body, "203.0.113.7"), "ip:203.0.113.7", "{body}");
        }
    }

    // adminRateLimitKey.unit.test.ts: a token no admin key signed counts against the IP
    #[test]
    fn an_unverified_admin_token_is_keyed_on_the_ip() {
        let mut headers: HeaderMap = HeaderMap::new();
        headers.insert("authorization", HeaderValue::from_static("Bearer x.eyJzdWIiOiJhbGljZSJ9.y"));
        assert_eq!(admin_rate_limit_key(&headers, &[], "203.0.113.9"), "ip:203.0.113.9");
    }

    #[tokio::test]
    async fn counts_hits_in_a_window_from_the_first() {
        let logger: Logger = prosopo_logger::get_logger(prosopo_logger::LogLevel::Fatal, "pipeline.test");
        let limiter: RateLimiter = RateLimiter::new("/x".to_string(), 1000.0, 2.0, RateLimitKey::Ip, crate::api::rate_limit_store::no_redis(), logger);
        assert_eq!(limiter.increment("a", 0.0).await, (1.0, 1000.0));
        assert_eq!(limiter.increment("a", 500.0).await, (2.0, 1000.0));
        assert_eq!(limiter.increment("b", 600.0).await, (1.0, 1600.0));
        assert_eq!(limiter.increment("a", 1000.0).await, (1.0, 2000.0));
    }

    #[test]
    fn keys_siteverify_by_its_authenticated_site_or_else_the_ip() {
        let site: String = prosopo_keyring::get_pair(Some(prosopo_keyring::Secret::Text("//Alice")), None, None, None).expect("a pair").address().expect("an address");
        let token: String = prosopo_types::token::encode_procaptcha_output(&serde_json::from_value(json!({
            "dapp": site,
            "user": site,
            "timestamp": "1",
            "signature": { "provider": {}, "user": {} },
        })).expect("an output"));
        let key = |body: Value| site_or_ip_rate_limit_key(crate::api::siteverify::authenticated_site_key(&body).as_deref(), "203.0.113.9");
        assert_eq!(key(json!({ "token": token, "secret": "//Alice" })), format!("site:{site}"));
        assert_eq!(key(json!({ "token": token, "secret": "//Charlie" })), "ip:203.0.113.9");
        assert_eq!(key(json!({ "token": token })), "ip:203.0.113.9");
    }

    #[test]
    fn reads_the_siteverify_limit_from_the_environment() {
        let logger: Logger = prosopo_logger::get_logger(prosopo_logger::LogLevel::Fatal, "pipeline.test");
        let limiter: RateLimiter = siteverify_rate_limiter(&|name: &str| (name == "PROSOPO_SITE_VERIFY_LIMIT").then(|| "1".to_string()), &logger);
        assert_eq!((limiter.window_ms, limiter.limit, limiter.key), (60_000.0, 1.0, RateLimitKey::Siteverify));
        let defaults: RateLimiter = siteverify_rate_limiter(&|_: &str| Some("0".to_string()), &logger);
        assert_eq!((defaults.window_ms, defaults.limit), (60_000.0, 15_000.0));
    }
}
