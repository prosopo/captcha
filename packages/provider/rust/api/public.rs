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

//! public.ts and assetDocument.ts: `/healthz`, the provider details, and the asset document
//! page any other GET with `?m=n&u=<url>` gets. What none of them takes falls through to
//! express's 404.

use crate::api::express::{client_ip, hostname, send, send_json, Requested};
use crate::api::healthz_geo::{HealthzGeoDecision, HealthzGeoRouter};
use crate::api::metrics::{metrics_response, route_label, ProviderMetrics};
use crate::api::query::query_string;
use axum::extract::{ConnectInfo, Request, State};
use axum::response::Response;
use http::header::{HeaderName, HeaderValue, CACHE_CONTROL, CONTENT_TYPE};
use http::{Method, StatusCode};
use crate::api::pipeline::handle_errors_with;
use prosopo_common::coded::{self, ErrorCode, ErrorSite};
use prosopo_common::{ErrorClass, ErrorOptions, ErrorSource, ProsopoError};
use prosopo_database::provider::ProviderDatabase;
use prosopo_logger::{LogRecord, Logger};
use serde_json::{json, Map, Value};
use std::net::SocketAddr;
use std::sync::Arc;
use std::future::Future;
use std::pin::Pin;
use std::time::Instant;
use prosopo_types::client::{ScheduledTaskNames, ScheduledTaskStatus};

pub const HEALTHZ: &str = "/healthz";
pub const PROVIDER_DETAILS: &str = "/v1/prosopo/provider/public/details";
pub const METRICS: &str = "/metrics";

/// A Redis connection's readiness and how long it has been connecting, in milliseconds.
pub type RedisStatus = (bool, i64);

/// What the details route reports about the provider's two Redis connections.
pub trait RedisStatuses: Send + Sync {
    /// The general connection, then the access rules one; an error when there is no database
    /// or no connection.
    fn redis_statuses(&self) -> Result<[RedisStatus; 2], ProsopoError>;
}

/// The statuses of the environment's database, which may not be set up.
pub struct DatabaseRedisStatuses(pub Option<Arc<ProviderDatabase>>);

impl RedisStatuses for DatabaseRedisStatuses {
    fn redis_statuses(&self) -> Result<[RedisStatus; 2], ProsopoError> {
        let db: &Arc<ProviderDatabase> = self.0.as_ref().ok_or_else(|| {
            ProsopoError::new(ErrorClass::Env, ErrorSource::message("db not setup! Please call isReady() first"), ErrorOptions::default())
        })?;
        let general = db.get_redis_connection().map_err(crate::legacy_bridge::legacy)?;
        let access_rules = db.get_redis_access_rules_connection().map_err(crate::legacy_bridge::legacy)?;
        Ok([(general.is_ready(), general.get_awaiting_time_ms()), (access_rules.is_ready(), access_rules.get_awaiting_time_ms())])
    }
}

/// When this node last finished sending its records to the central database.
pub trait ExternalStoreStatus: Send + Sync {
    /// The last completed `StoreCommitmentsExternal` run's `updated`, else its `datetime`, in
    /// epoch milliseconds; `None` when no run has completed.
    fn last_completed_ms(&self) -> Pin<Box<dyn Future<Output = Result<Option<i64>, String>> + Send + '_>>;
}

impl ExternalStoreStatus for DatabaseRedisStatuses {
    fn last_completed_ms(&self) -> Pin<Box<dyn Future<Output = Result<Option<i64>, String>> + Send + '_>> {
        Box::pin(async move {
            let db: &Arc<ProviderDatabase> = self.0.as_ref().ok_or_else(|| "db not setup! Please call isReady() first".to_string())?;
            let record = db
                .get_last_scheduled_task_status(ScheduledTaskNames::StoreCommitmentsExternal, Some(ScheduledTaskStatus::Completed))
                .await
                .map_err(|error| crate::legacy_bridge::message(&error))?;
            Ok(record.map(|record| record.updated.unwrap_or(record.datetime).timestamp_millis()))
        })
    }
}

/// How long a read of the external store status is served again: the details route is public
/// and not rate limited.
pub const EXTERNAL_STORE_STATUS_CACHE_MS: u128 = 60 * 1000;

/// `createExternalStoreCompletedAtReader`: the status as an ISO string, or null, cached for a
/// minute; a failed read is not cached.
pub struct ExternalStoreCompletedAtReader {
    source: Arc<dyn ExternalStoreStatus>,
    cached: std::sync::Mutex<Option<(Instant, Value)>>,
}

impl ExternalStoreCompletedAtReader {
    pub fn new(source: Arc<dyn ExternalStoreStatus>) -> ExternalStoreCompletedAtReader {
        ExternalStoreCompletedAtReader { source, cached: std::sync::Mutex::new(None) }
    }

    fn fresh(&self) -> Option<Value> {
        let cached = self.cached.lock().ok()?;
        cached.as_ref().filter(|(read_at, _)| read_at.elapsed().as_millis() < EXTERNAL_STORE_STATUS_CACHE_MS).map(|(_, value)| value.clone())
    }

    fn keep(&self, value: &Value) {
        if let Ok(mut cached) = self.cached.lock() {
            *cached = Some((Instant::now(), value.clone()));
        }
    }

    pub async fn read(&self) -> Result<Value, String> {
        if let Some(value) = self.fresh() {
            return Ok(value);
        }
        let value: Value = match self.source.last_completed_ms().await? {
            Some(ms) => Value::String(prosopo_logger::iso_timestamp(ms)),
            None => Value::Null,
        };
        self.keep(&value);
        Ok(value)
    }
}

/// The environment variables a route reads per request, as `process.env` gives them.
pub type EnvReader = Arc<dyn Fn(&str) -> Option<String> + Send + Sync>;

pub struct PublicState {
    /// `config.host`.
    pub host: String,
    /// `version` from util: the build's `PROSOPO_PACKAGE_VERSION`, else `dev`.
    pub version: String,
    pub geo: Arc<HealthzGeoRouter>,
    pub redis: Arc<dyn RedisStatuses>,
    pub logger: Logger,
    /// `None` when `PROSOPO_METRICS_ENABLED=false`: no `/metrics` and nothing recorded.
    pub metrics: Option<Arc<ProviderMetrics>>,
    pub env: EnvReader,
    /// What follows the public router.
    pub rest: axum::Router,
    /// The keys whose admin token earns a detector pool push the larger body limit.
    pub pool_push_keys: crate::api::body::PoolPushKeys,
    /// The decision machine runtimes this build runs, which the details route reports.
    pub decision_machine_runtimes: Vec<String>,
    /// Set when `config.mongoCaptchaUri` is: the details then report the last external store.
    pub external_store: Option<Arc<ExternalStoreCompletedAtReader>>,
}

/// The decision machine runtimes the Rust provider runs, and that it passes host readings, as
/// the details route reports them.
pub fn supported_decision_machine_runtimes() -> Vec<String> {
    crate::tasks::decision::SUPPORTED_DECISION_MACHINE_RUNTIMES
        .iter()
        .map(|runtime| runtime.as_str().to_string())
        .chain(std::iter::once(DECISION_MACHINE_HOST_READINGS.to_string()))
        .collect()
}

/// `DECISION_MACHINE_HOST_READINGS`: listed beside the runtimes, as every routing machine call is
/// given the provider's clock and a random draw (`now` and `random` on the input).
pub const DECISION_MACHINE_HOST_READINGS: &str = "wasm-host-readings";

impl PublicState {
    /// The node's own name, or the request's host when none is configured.
    fn own_host(&self, request: &Request) -> Option<String> {
        if self.host.is_empty() {
            hostname(request.headers())
        } else {
            Some(self.host.clone())
        }
    }
}

/// An express route path matching as path-to-regexp 0.1 makes it: any case, one optional
/// trailing slash.
pub fn route_matches(path: &str, route: &str) -> bool {
    let path: &str = path.strip_suffix('/').filter(|stripped| stripped.len() == route.len()).unwrap_or(path);
    path.eq_ignore_ascii_case(route)
}

fn healthz_body(host: Option<String>) -> Value {
    let mut body: Map<String, Value> = Map::new();
    body.insert("ok".to_string(), Value::Bool(true));
    if let Some(host) = host {
        body.insert("host".to_string(), Value::String(host));
    }
    Value::Object(body)
}

fn healthz(state: &PublicState, remote: &SocketAddr, request: &Request) -> Response {
    let requested: Requested = Requested::of(request);
    let own_host: Option<String> = state.own_host(request);
    if !state.geo.enabled {
        return send_json(&requested, StatusCode::OK, Vec::new(), &healthz_body(own_host));
    }
    let ip: String = client_ip(remote, request.headers());
    let decision: HealthzGeoDecision = state.geo.resolve_host(Some(&ip), own_host.as_deref());
    if let Some(metrics) = &state.metrics {
        metrics.record_healthz_geo_outcome(decision.outcome);
    }
    let headers: Vec<(HeaderName, HeaderValue)> = vec![(CACHE_CONTROL, HeaderValue::from_static("no-store, private"))];
    send_json(&requested, StatusCode::OK, headers, &healthz_body(decision.host))
}

/// `Math.ceil(ms / 1000)`.
fn seconds(ms: i64) -> Value {
    let seconds: f64 = (ms as f64 / 1000.0).ceil();
    serde_json::Number::from_f64(if seconds == 0.0 { 0.0 } else { seconds }).map_or(Value::Null, Value::Number)
}

async fn details(state: &PublicState, requested: Requested, own_host: Option<String>) -> Response {
    let statuses: Result<[RedisStatus; 2], String> = state.redis.redis_statuses().map_err(|error| error.to_string());
    let external: Result<Option<Value>, String> = match (&statuses, &state.external_store) {
        (Ok(_), Some(reader)) => reader.read().await.map(Some),
        _ => Ok(None),
    };
    match statuses.and_then(|statuses| external.map(|external| (statuses, external))) {
        Ok(([(general_ready, general_ms), (uap_ready, uap_ms)], external)) => {
            let mut body: Map<String, Value> = Map::new();
            body.insert("version".to_string(), json!(state.version));
            body.insert("message".to_string(), json!("Provider online"));
            if let Some(host) = own_host {
                body.insert("host".to_string(), json!(host));
            }
            body.insert(
                "redis".to_string(),
                json!([
                    { "actor": "General", "isReady": general_ready, "awaitingTimeSeconds": seconds(general_ms) },
                    { "actor": "UAP", "isReady": uap_ready, "awaitingTimeSeconds": seconds(uap_ms) },
                ]),
            );
            body.insert("decisionMachineRuntimes".to_string(), json!(state.decision_machine_runtimes));
            if let Some(external) = external {
                body.insert("externalStoreCompletedAt".to_string(), external);
            }
            send_json(&requested, StatusCode::OK, Vec::new(), &Value::Object(body))
        }
        Err(error) => {
            state.logger.error(|| {
                LogRecord::msg("Error getting provider details").with_err(error.clone()).with_data(json!({ "reqParams": {} }))
            });
            let error = coded::ProsopoError::new(ErrorCode::Unexpected, ErrorSite::new("PROV-34")).with_message("BadRequest");
            handle_errors_with(&requested, error, None)
        }
    }
}

/// `JSON.stringify` of a string, with `<` and `>` escaped for a script element.
fn script_literal(value: &str) -> String {
    prosopo_logger::json_stringify(&Value::String(value.to_string()), 0).replace('<', "\\u003c").replace('>', "\\u003e")
}

/// The page that frames `inner` and tells the top window when it has loaded.
fn page(inner: &str, id: &str) -> String {
    format!(
        "<!doctype html>\n<meta charset=\"utf-8\">\n<body><script>\nvar f=document.createElement('iframe');\nf.src={};\nf.onload=function(){{window.top.postMessage({{p:'n',i:{}}},'*')}};\ndocument.body.appendChild(f);\n</script></body>",
        script_literal(inner),
        script_literal(id)
    )
}

/// An http(s) URL, as `new URL(raw).href` writes it.
fn inner_url(raw: &str) -> Option<String> {
    let url: url::Url = url::Url::parse(raw).ok()?;
    matches!(url.scheme(), "http" | "https").then(|| url.to_string())
}

fn probe_id(raw: Option<String>) -> String {
    raw.filter(|id| (1..=64).contains(&id.len()) && id.bytes().all(|byte| byte.is_ascii_alphanumeric())).unwrap_or_default()
}

fn asset_document(request: &Request) -> Option<Response> {
    let query: &str = request.uri().query().unwrap_or_default();
    if query_string(query, "m").as_deref() != Some("n") {
        return None;
    }
    let inner: String = query_string(query, "u").filter(|raw| !raw.is_empty()).and_then(|raw| inner_url(&raw))?;
    let id: String = probe_id(query_string(query, "i"));
    let headers: Vec<(HeaderName, HeaderValue)> = vec![
        (CONTENT_TYPE, HeaderValue::from_static("text/html; charset=utf-8")),
        (CACHE_CONTROL, HeaderValue::from_static("no-store")),
        (HeaderName::from_static("content-security-policy"), HeaderValue::from_static("frame-ancestors *")),
    ];
    Some(send(&Requested::of(request), StatusCode::OK, headers, page(&inner, &id).into_bytes()))
}

/// The public router, then the request counter around what follows it (so far, express's 404).
pub async fn public_routes(State(state): State<Arc<PublicState>>, ConnectInfo(remote): ConnectInfo<SocketAddr>, request: Request) -> Response {
    let get: bool = request.method() == Method::GET || request.method() == Method::HEAD;
    let path: &str = request.uri().path();
    if get && route_matches(path, HEALTHZ) {
        return healthz(&state, &remote, &request);
    }
    if get && route_matches(path, METRICS) {
        if let Some(metrics) = &state.metrics {
            return metrics_response(metrics, state.redis.as_ref(), state.env.as_ref(), &remote, &request);
        }
    }
    if get && route_matches(path, PROVIDER_DETAILS) {
        let own_host: Option<String> = state.own_host(&request);
        return details(&state, Requested::of(&request), own_host).await;
    }
    if get {
        if let Some(response) = asset_document(&request) {
            return response;
        }
    }
    let path: String = path.to_string();
    let method: String = request.method().as_str().to_string();
    let started: Instant = Instant::now();
    let response: Response = match tower::ServiceExt::oneshot(state.rest.clone(), request).await {
        Ok(response) => response,
        Err(never) => match never {},
    };
    if let Some(metrics) = &state.metrics {
        metrics.record_request(route_label(&path, &response), &method, response.status().as_u16(), started.elapsed().as_secs_f64());
    }
    response
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};

    struct Counted(AtomicUsize, Option<i64>);

    impl ExternalStoreStatus for Counted {
        fn last_completed_ms(&self) -> Pin<Box<dyn Future<Output = Result<Option<i64>, String>> + Send + '_>> {
            self.0.fetch_add(1, Ordering::SeqCst);
            let value: Option<i64> = self.1;
            Box::pin(async move { Ok(value) })
        }
    }

    // externalStoreStatus.unit.test.ts
    #[tokio::test]
    async fn reads_the_last_completed_run_once_a_minute() {
        let source: Arc<Counted> = Arc::new(Counted(AtomicUsize::new(0), Some(1_764_583_200_123)));
        let reader: ExternalStoreCompletedAtReader = ExternalStoreCompletedAtReader::new(source.clone());
        assert_eq!(reader.read().await, Ok(json!("2025-12-01T10:00:00.123Z")));
        assert_eq!(reader.read().await, Ok(json!("2025-12-01T10:00:00.123Z")));
        assert_eq!(source.0.load(Ordering::SeqCst), 1);
        let never: ExternalStoreCompletedAtReader = ExternalStoreCompletedAtReader::new(Arc::new(Counted(AtomicUsize::new(0), None)));
        assert_eq!(never.read().await, Ok(Value::Null));
    }

    #[test]
    fn matches_routes_as_express_does() {
        assert!(route_matches("/healthz", HEALTHZ));
        assert!(route_matches("/HEALTHZ/", HEALTHZ));
        assert!(!route_matches("//healthz", HEALTHZ));
        assert!(!route_matches("/healthz//", HEALTHZ));
        assert!(!route_matches("/healthzz", HEALTHZ));
    }
}
