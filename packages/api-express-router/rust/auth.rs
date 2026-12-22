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

//! `authMiddleware` and `verifySignature` (authMiddleware.ts): the admin routes take a JWT
//! signed by the auth account or the provider's own pair.

use crate::context::RequestLog;
use crate::errors::json_response;
use crate::replay::JwtReplayGuard;
use axum::extract::{Request, State};
use axum::middleware::Next;
use axum::response::Response;
use http::header::AUTHORIZATION;
use http::StatusCode;
use prosopo_common::coded::{to_public_error, ErrorCode, ErrorOrigin, ErrorRecord, ErrorSite, JsError, ProsopoError, Thrown};
use prosopo_keyring::KeyringPair;
use prosopo_logger::{get_logger, number_to_js_string, LogLevel, LogRecord, Logger};
use prosopo_util_crypto::js::JsonValue;
use prosopo_util_crypto::jwt::{JwtVerifyOptions, JwtVerifyResult, JWT_LIFETIME_EXCEEDED_ERROR};
use prosopo_util_crypto::u8a::hex_to_u8a;
use prosopo_util_crypto::u8a::U8aLike;
use serde_json::json;
use std::collections::HashSet;
use std::sync::{Arc, LazyLock, Mutex, PoisonError};

#[derive(Clone, Default)]
pub struct AuthMiddlewareOptions {
    /// Claim checks (audience, maximum lifetime) applied to every token.
    pub verify: JwtVerifyOptions,
    /// Makes a token that carries a `jti` single-use. Tokens without one are unaffected, so
    /// existing issuers keep working until they add one.
    pub replay_guard: Option<Arc<dyn JwtReplayGuard>>,
}

/// What the middleware and `verify_signature` use of a key pair.
pub trait AdminKey: Send + Sync {
    fn jwt_verify(&self, jwt: &str, options: &JwtVerifyOptions) -> Result<JwtVerifyResult, Thrown>;
    fn verify(&self, message: &str, signature: &[u8], public_key: &[u8]) -> bool;
    fn public_key(&self) -> Vec<u8>;
    fn address(&self) -> String;
}

impl AdminKey for KeyringPair {
    fn jwt_verify(&self, jwt: &str, options: &JwtVerifyOptions) -> Result<JwtVerifyResult, Thrown> {
        KeyringPair::jwt_verify(self, jwt, options).map_err(|error| Thrown::from(JsError::new(error.to_string())))
    }

    fn verify(&self, message: &str, signature: &[u8], public_key: &[u8]) -> bool {
        KeyringPair::verify(self, U8aLike::Str(message), U8aLike::Bytes(signature), U8aLike::Bytes(public_key)).unwrap_or(false)
    }

    fn public_key(&self) -> Vec<u8> {
        KeyringPair::public_key(self)
    }

    fn address(&self) -> String {
        KeyringPair::address(self).unwrap_or_default()
    }
}

/// The keys an admin token may be signed by, and the checks it must pass.
#[derive(Clone)]
pub struct AuthState {
    pub pair: Option<Arc<dyn AdminKey>>,
    pub auth_account: Option<Arc<dyn AdminKey>>,
    pub options: AuthMiddlewareOptions,
}

/// A key that rejected the token, and why.
struct Rejection {
    key: Arc<dyn AdminKey>,
    result: JwtVerifyResult,
}

/// The first of `keys` the token verifies against, and the ones that rejected it before.
fn verify_with(keys: [Option<&Arc<dyn AdminKey>>; 2], jwt: &str, options: &AuthMiddlewareOptions) -> Result<(Option<JwtVerifyResult>, Vec<Rejection>), Thrown> {
    let mut rejections: Vec<Rejection> = Vec::new();
    for key in keys.into_iter().flatten() {
        let result: JwtVerifyResult = key.jwt_verify(jwt, &options.verify)?;
        if result.is_valid {
            return Ok((Some(result), rejections));
        }
        rejections.push(Rejection { key: Arc::clone(key), result });
    }
    Ok((None, rejections))
}

/// The subjects already warned about, our own keys only, so the set is bounded.
static SUBJECTS_WARNED_FOR_LIFETIME: LazyLock<Mutex<HashSet<String>>> = LazyLock::new(|| Mutex::new(HashSet::new()));

/// A correctly signed token that outlives the lifetime cap can never pass, so it is a caller's
/// misconfiguration rather than a bad credential: warned about once per subject. The signature
/// is confirmed without the cap before anything from the token is logged.
fn warn_on_overlong_lifetime(logger: &Logger, jwt: &str, rejections: &[Rejection], verify: &JwtVerifyOptions) {
    let Some(max_lifetime_seconds) = verify.max_lifetime_seconds else {
        return;
    };
    let uncapped_options: JwtVerifyOptions = JwtVerifyOptions {
        max_lifetime_seconds: None,
        ..verify.clone()
    };
    for Rejection { key, result } in rejections {
        if result.error.as_deref() != Some(JWT_LIFETIME_EXCEEDED_ERROR) {
            continue;
        }
        let Ok(uncapped) = key.jwt_verify(jwt, &uncapped_options) else {
            continue;
        };
        let Some(payload) = uncapped.payload.as_ref().filter(|_| uncapped.is_valid) else {
            continue;
        };
        let sub: String = payload.get("sub").map(template).unwrap_or_else(|| "undefined".to_string());
        if !SUBJECTS_WARNED_FOR_LIFETIME.lock().unwrap_or_else(PoisonError::into_inner).insert(sub.clone()) {
            return;
        }
        let number = |key: &str| payload.get(key).and_then(JsonValue::as_f64).unwrap_or(f64::NAN);
        let lifetime_seconds: f64 = number("exp") - number("iat");
        logger.warn(|| {
            LogRecord::msg("Rejected a correctly signed token whose lifetime exceeds the maximum").with_data(json!({
                "sub": payload.get("sub").map(JsonValue::to_serde),
                "lifetimeSeconds": lifetime_seconds,
                "maxLifetimeSeconds": max_lifetime_seconds,
            }))
        });
        return;
    }
}

fn is_replay(result: &JwtVerifyResult, options: &AuthMiddlewareOptions) -> bool {
    let (Some(guard), Some(payload)) = (&options.replay_guard, &result.payload) else {
        return false;
    };
    let Some(jti) = payload.get("jti").and_then(JsonValue::as_str) else {
        return false;
    };
    let sub: String = payload.get("sub").map(template).unwrap_or_else(|| "undefined".to_string());
    let exp: f64 = payload.get("exp").and_then(JsonValue::as_f64).unwrap_or(f64::NAN);
    !guard.claim(&format!("{sub}:{jti}"), exp)
}

/// A value in a JS template string.
fn template(value: &JsonValue) -> String {
    match value {
        JsonValue::Null => "null".to_string(),
        JsonValue::Bool(flag) => flag.to_string(),
        JsonValue::Number(number) => number_to_js_string(*number),
        JsonValue::String(text) => text.clone(),
        JsonValue::Array(items) => items
            .iter()
            .map(|item| match item {
                JsonValue::Null => String::new(),
                item => template(item),
            })
            .collect::<Vec<String>>()
            .join(","),
        JsonValue::Object(_) => "[object Object]".to_string(),
    }
}

fn unauthorized_error(site: &'static str, message: &str, context: ErrorRecord) -> ProsopoError {
    ProsopoError::new(ErrorCode::Unauthorized, ErrorSite::new(site)).with_message(message).with_context(context)
}

/// The token in the `Authorization` header, its first `"Bearer "` taken out.
fn extract_jwt(request: &Request) -> Result<String, ProsopoError> {
    let header: &str = request
        .headers()
        .get(AUTHORIZATION)
        .and_then(|value| value.to_str().ok())
        .filter(|value| !value.is_empty())
        .ok_or_else(|| unauthorized_error("APIX-3", "Missing authorization header", ErrorRecord::new().with("error", "Missing Authorization header")))?;
    let jwt: String = header.replacen("Bearer ", "", 1);
    if jwt.is_empty() {
        return Err(unauthorized_error("APIX-4", "Invalid JWT", ErrorRecord::new().with("error", "Missing JWT")));
    }
    Ok(jwt)
}

/// A 401 that says only `UNAUTHORIZED`: what a failure carries can include request context,
/// a stack or config, so anything but an `UNAUTHORIZED` error is reported as a fresh one.
fn unauthorized(cause: Option<Thrown>) -> Response {
    let error: ProsopoError = match cause {
        Some(Thrown::Prosopo(error)) if error.is(&[ErrorCode::Unauthorized]) => *error,
        cause => {
            let error: ProsopoError = ProsopoError::new(ErrorCode::Unauthorized, ErrorSite::new("APIX-8"));
            match cause {
                Some(cause) => error.with_cause(cause),
                None => error,
            }
        }
    };
    let reason: &str = StatusCode::from_u16(error.status()).ok().and_then(|status| status.canonical_reason()).unwrap_or_default();
    json_response(error.status(), reason, &json!({ "error": to_public_error(&error, ErrorOrigin::Backend) }))
}

/// `authMiddleware(pair, authAccount, options)` as an axum middleware: the request goes on when
/// the token verifies against the auth account, or else the provider's pair, and is not a
/// replay; anything else is a 401.
pub async fn auth_middleware(State(state): State<AuthState>, request: Request, next: Next) -> Response {
    let logger: Logger = request
        .extensions()
        .get::<RequestLog>()
        .map(|log| log.logger.clone())
        .unwrap_or_else(|| get_logger(LogLevel::Info, "api"));
    let jwt: Result<String, ProsopoError> = extract_jwt(&request);
    let outcome: Result<Option<JwtVerifyResult>, Thrown> = jwt.map_err(Thrown::from).and_then(|jwt: String| {
        let (verified, rejections) = verify_with([state.auth_account.as_ref(), state.pair.as_ref()], &jwt, &state.options)?;
        match verified {
            Some(result) if !is_replay(&result, &state.options) => Ok(Some(result)),
            _ => {
                warn_on_overlong_lifetime(&logger, &jwt, &rejections, &state.options.verify);
                Ok(None)
            }
        }
    });
    match outcome {
        Ok(Some(_)) => next.run(request).await,
        Ok(None) => unauthorized(None),
        Err(error) => {
            logger.debug(|| LogRecord::msg("Auth Middleware Error").with_err(prosopo_common::coded::describe_error(&error).to_json()));
            unauthorized(Some(error))
        }
    }
}

/// `verifySignature`: fails with a 401 when `pair` did not sign `message`.
pub fn verify_signature(signature: &str, message: &str, pair: &dyn AdminKey) -> Result<(), ProsopoError> {
    let signature_bytes: Vec<u8> = hex_to_u8a(signature);
    if pair.verify(message, &signature_bytes, &pair.public_key()) {
        return Ok(());
    }
    Err(unauthorized_error(
        "APIX-5",
        "Invalid signature",
        ErrorRecord::new()
            .with("error", "Signature verification failed")
            .with("account", pair.address())
            .with("message", message)
            .with("signature", signature),
    ))
}
