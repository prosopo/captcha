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

//! domainMiddleware.ts: a client route is served only to an origin the site key's settings
//! allow, a Google Translate proxy of one included.

use crate::api::metrics::answered_inside_mount;
use crate::api::express::{header, hostname, Requested};
use crate::api::maintenance::MaintenanceMode;
use crate::api::metrics::ProviderMetrics;
use crate::api::pipeline::{handle_errors, mounted, send_prosopo_error};
use crate::tasks::client::domain_pattern_matcher;
use axum::extract::{Request, State};
use axum::middleware::Next;
use axum::response::Response;
use bson::Bson;
use http::HeaderMap;
use prosopo_api_router::{RequestBody, RequestLog};
use prosopo_common::coded::{ErrorCode, ErrorRecord, ErrorSite, JsError, ProsopoError};
use prosopo_database::provider::ProviderDatabase;
use prosopo_logger::{LogRecord, Logger};
use serde_json::Value;
use std::sync::Arc;

pub const CLIENT_PREFIX: &str = "/v1/prosopo/provider/client";

pub struct DomainState {
    pub db: Option<Arc<ProviderDatabase>>,
    pub maintenance: Arc<MaintenanceMode>,
    pub metrics: Option<Arc<ProviderMetrics>>,
}

/// Why a request was refused: one of ours, answered as such, or anything else, which may
/// carry connection details and is answered as a bare `UNAUTHORIZED`.
enum Refusal {
    Coded(ProsopoError),
    Other(String),
}

fn site_key_not_registered(dapp: &str) -> Refusal {
    Refusal::Coded(ProsopoError::new(ErrorCode::SiteKeyNotRegistered, ErrorSite::new("PROV-30")).with_context(ErrorRecord::new().with("siteKey", dapp)))
}

fn invalid_site_key(site_key: &str) -> Refusal {
    Refusal::Coded(ProsopoError::new(ErrorCode::SiteKeyInvalid, ErrorSite::new("PROV-31")).with_context(ErrorRecord::new().with("siteKey", site_key)))
}

fn unauthorized_origin(origin: Option<&str>) -> Refusal {
    let context: ErrorRecord = match origin {
        Some(origin) => ErrorRecord::new().with("origin", origin),
        None => ErrorRecord::new(),
    };
    Refusal::Coded(ProsopoError::new(ErrorCode::OriginNotAllowed, ErrorSite::new("PROV-32")).with_context(context))
}

fn site_key_invalid_domain(dapp: &str, domain: &str) -> Refusal {
    let context: ErrorRecord = ErrorRecord::new()
        .with("message", "No domains are allowed for this site key. Please fix in the Procaptcha Portal")
        .with("siteKey", dapp)
        .with("domain", domain);
    Refusal::Coded(ProsopoError::new(ErrorCode::OriginNotAllowed, ErrorSite::new("PROV-33")).with_context(context))
}

/// The origins a site's domains are matched against: the origin, and the site a Google
/// Translate proxy host stands for.
fn candidate_origins(origin: &str) -> Vec<String> {
    let mut candidates: Vec<String> = vec![origin.to_string()];
    if let Ok(url) = prosopo_util::parse_url(origin) {
        if let Some(decoded) = url.host_str().and_then(prosopo_util::decode_google_translate_host) {
            candidates.push(format!("{}://{decoded}", url.scheme()));
        }
    }
    candidates
}

async fn check(state: &DomainState, headers: &HeaderMap, body: Option<&Value>) -> Result<&'static str, Refusal> {
    let db: &Arc<ProviderDatabase> = state.db.as_ref().ok_or_else(|| Refusal::Other("db not setup! Please call isReady() first".to_string()))?;
    let Some(site_key) = header(headers, "prosopo-site-key").filter(|key| !key.is_empty()) else {
        return Err(site_key_not_registered("No sitekey provided"));
    };
    if !matches!(prosopo_util_crypto::validate_address(Some(&site_key), false, Some(42)), Ok(true)) {
        return Err(invalid_site_key(&site_key));
    }
    // Handlers act on the body's site key, so it must be the one whose origins are checked
    // here, or a request could pass as the caller's own site while acting for another.
    if let Some(dapp) = body.and_then(|body| body.as_object()).and_then(|body| body.get("dapp")) {
        if dapp.as_str() != Some(site_key.as_str()) {
            return Err(invalid_site_key(&site_key));
        }
    }
    if prosopo_types::client::get_test_site_key_mode(&site_key).is_some() {
        return Ok("test_key");
    }
    let record = db.get_client_record(&site_key).await.map_err(|error| Refusal::Other(crate::legacy_bridge::message(&error)))?;
    let Some(record) = record else {
        return Err(site_key_not_registered(&site_key));
    };
    let domains: Option<Vec<String>> = match record.settings.as_ref().and_then(|settings| settings.get("domains")) {
        Some(Bson::Array(domains)) => Some(domains.iter().filter_map(|domain| domain.as_str().map(str::to_string)).collect()),
        _ => None,
    };
    let Some(domains) = domains else {
        return Err(site_key_invalid_domain(&site_key, &hostname(headers).unwrap_or_default()));
    };
    let Some(origin) = header(headers, "origin").filter(|origin| !origin.is_empty()) else {
        return Err(unauthorized_origin(None));
    };
    let logger: Logger = prosopo_logger::get_logger(prosopo_logger::LogLevel::Info, "provider:client");
    let allowed: bool = candidate_origins(&origin).iter().any(|candidate| domains.iter().any(|domain| domain_pattern_matcher(candidate, domain, &logger)));
    if allowed {
        Ok("allowed")
    } else {
        Err(unauthorized_origin(Some(&origin)))
    }
}

/// domainMiddleware, on the client routes.
pub async fn domain(State(state): State<Arc<DomainState>>, request: Request, next: Next) -> Response {
    if !mounted(request.uri().path(), CLIENT_PREFIX) {
        return next.run(request).await;
    }
    let logger: Logger = request
        .extensions()
        .get::<RequestLog>()
        .map_or_else(|| prosopo_logger::get_logger(prosopo_logger::LogLevel::Info, "provider"), |log| log.logger.clone());
    if state.maintenance.get() {
        logger.info(|| LogRecord::msg("Maintenance mode active - skipping domain validation"));
        return next.run(request).await;
    }
    let body: Option<Value> = request.extensions().get::<RequestBody>().map(|body| body.0.clone());
    let outcome: Result<&'static str, Refusal> = check(&state, request.headers(), body.as_ref()).await;
    let result: &str = outcome.as_ref().map_or("rejected", |result| result);
    if let Some(metrics) = &state.metrics {
        metrics.record_domain_validation(result);
    }
    match outcome {
        Ok(_) => next.run(request).await,
        Err(Refusal::Coded(error)) => answered_inside_mount(handle_errors(&request, error)),
        Err(Refusal::Other(error)) => {
            logger.error(|| LogRecord::msg("Domain middleware error").with_err(error.clone()));
            let error: ProsopoError = ProsopoError::new(ErrorCode::Unauthorized, ErrorSite::new("PROV-85")).with_cause(JsError::new(error));
            answered_inside_mount(send_prosopo_error(&Requested::of(&request), &error))
        }
    }
}
