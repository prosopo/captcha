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
use crate::errors::send_prosopo_error;
use crate::replay::JwtReplayGuard;
use axum::extract::{Request, State};
use axum::middleware::Next;
use axum::response::Response;
use http::header::AUTHORIZATION;
use prosopo_common::coded::{self, ErrorCode, ErrorRecord, ErrorSite};
use prosopo_common::{ErrorClass, ErrorOptions, ErrorSource, ProsopoError};
use prosopo_keyring::KeyringPair;
use prosopo_logger::{get_logger, number_to_js_string, LogLevel, LogRecord, Logger};
use prosopo_util_crypto::js::JsonValue;
use prosopo_util_crypto::jwt::{JwtVerifyOptions, JwtVerifyResult, JWT_LIFETIME_EXCEEDED_ERROR};
use prosopo_util_crypto::u8a::hex_to_u8a;
use prosopo_util_crypto::u8a::U8aLike;
use serde_json::json;
use std::sync::Arc;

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
    fn jwt_verify(&self, jwt: &str, options: &JwtVerifyOptions) -> Result<JwtVerifyResult, ProsopoError>;
    fn verify(&self, message: &str, signature: &[u8], public_key: &[u8]) -> bool;
    fn public_key(&self) -> Vec<u8>;
    fn address(&self) -> String;
}

impl AdminKey for KeyringPair {
    fn jwt_verify(&self, jwt: &str, options: &JwtVerifyOptions) -> Result<JwtVerifyResult, ProsopoError> {
        KeyringPair::jwt_verify(self, jwt, options).map_err(|error| {
            ProsopoError::new(ErrorClass::Prosopo, ErrorSource::message(error.to_string()), ErrorOptions { silent: true, ..ErrorOptions::default() })
        })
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

type Verification<'a> = (&'a Arc<dyn AdminKey>, JwtVerifyResult);

/// `verifyWith`: the first key that accepts the token, else every key's refusal; a key that
/// throws ends the check.
fn verify_with<'a>(keys: [Option<&'a Arc<dyn AdminKey>>; 2], jwt: &str, options: &AuthMiddlewareOptions) -> Result<(Option<JwtVerifyResult>, Vec<Verification<'a>>), ProsopoError> {
    let mut rejections: Vec<Verification<'a>> = Vec::new();
    for key in keys.into_iter().flatten() {
        let result: JwtVerifyResult = key.jwt_verify(jwt, &options.verify)?;
        if result.is_valid {
            return Ok((Some(result), rejections));
        }
        rejections.push((key, result));
    }
    Ok((None, rejections))
}

/// The subjects already warned about, so a misconfigured caller is reported once.
static SUBJECTS_WARNED_FOR_LIFETIME: std::sync::LazyLock<std::sync::Mutex<std::collections::HashSet<String>>> =
    std::sync::LazyLock::new(|| std::sync::Mutex::new(std::collections::HashSet::new()));

/// `warnOnOverlongLifetime`: a correctly signed token that outlives the lifetime cap can never
/// pass, so it is a caller's misconfiguration. Re-verifying without the cap confirms the
/// signature before anything from the token is logged.
fn warn_on_overlong_lifetime(logger: &Logger, jwt: &str, rejections: &[Verification<'_>], options: &AuthMiddlewareOptions) {
    let Some(max_lifetime_seconds) = options.verify.max_lifetime_seconds else {
        return;
    };
    for (key, result) in rejections {
        if result.error.as_deref() != Some(JWT_LIFETIME_EXCEEDED_ERROR) {
            continue;
        }
        let uncapped_options: JwtVerifyOptions = JwtVerifyOptions { max_lifetime_seconds: None, ..options.verify.clone() };
        let Ok(uncapped) = key.jwt_verify(jwt, &uncapped_options) else {
            continue;
        };
        let (true, Some(JsonValue::Object(payload))) = (uncapped.is_valid, &uncapped.payload) else {
            continue;
        };
        let claim = |name: &str| payload.iter().rev().find(|(key, _)| key == name).map(|(_, value)| value);
        let sub: String = claim("sub").map_or_else(|| "undefined".to_string(), template);
        let number = |name: &str| match claim(name) {
            Some(JsonValue::Number(value)) => *value,
            _ => f64::NAN,
        };
        let first: bool = SUBJECTS_WARNED_FOR_LIFETIME.lock().map(|mut warned| warned.insert(sub.clone())).unwrap_or(false);
        if first {
            logger.warn(|| {
                LogRecord::msg("Rejected a correctly signed token whose lifetime exceeds the maximum").with_data(json!({
                    "sub": sub,
                    "lifetimeSeconds": number("exp") - number("iat"),
                    "maxLifetimeSeconds": max_lifetime_seconds,
                }))
            });
        }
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

/// The token in the `Authorization` header, its first `"Bearer "` taken out.
fn extract_jwt(request: &Request) -> Result<String, coded::ProsopoError> {
    let header: &str = request
        .headers()
        .get(AUTHORIZATION)
        .and_then(|value| value.to_str().ok())
        .filter(|value| !value.is_empty())
        .ok_or_else(|| {
            coded::ProsopoError::new(ErrorCode::Unauthorized, ErrorSite::new("APIX-3"))
                .with_message("Missing authorization header")
                .with_context(ErrorRecord::new().with("error", "Missing Authorization header"))
        })?;
    let jwt: String = header.replacen("Bearer ", "", 1);
    if jwt.is_empty() {
        return Err(coded::ProsopoError::new(ErrorCode::Unauthorized, ErrorSite::new("APIX-4"))
            .with_message("Invalid JWT")
            .with_context(ErrorRecord::new().with("error", "Missing JWT")));
    }
    Ok(jwt)
}

/// The 401: an `UNAUTHORIZED` error as it is, anything else as a plain `UNAUTHORIZED` at
/// `APIX-8`, since what was thrown can carry request context, a stack or config.
fn unauthorized(error: Option<coded::ProsopoError>) -> Response {
    let error: coded::ProsopoError = match error {
        Some(error) if error.code() == ErrorCode::Unauthorized => error,
        Some(error) => coded::ProsopoError::new(ErrorCode::Unauthorized, ErrorSite::new("APIX-8")).with_cause(error),
        None => coded::ProsopoError::new(ErrorCode::Unauthorized, ErrorSite::new("APIX-8")),
    };
    send_prosopo_error(&error)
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
    let jwt: String = match extract_jwt(&request) {
        Ok(jwt) => jwt,
        Err(error) => {
            logger.debug(|| LogRecord::msg("Auth Middleware Error").with_err(error.message().to_string()));
            return unauthorized(Some(error));
        }
    };
    match verify_with([state.auth_account.as_ref(), state.pair.as_ref()], &jwt, &state.options) {
        Ok((Some(result), _)) if !is_replay(&result, &state.options) => next.run(request).await,
        Ok((_, rejections)) => {
            warn_on_overlong_lifetime(&logger, &jwt, &rejections, &state.options);
            unauthorized(None)
        }
        Err(error) => {
            logger.debug(|| LogRecord::msg("Auth Middleware Error").with_err(error.message().to_string()));
            unauthorized(Some(coded::ProsopoError::new(ErrorCode::Unexpected, ErrorSite::new("APIX-8")).with_cause(coded::JsError::new(error.message().to_string()))))
        }
    }
}

/// `verifySignature`: fails with a 401 when `pair` did not sign `message`.
pub fn verify_signature(signature: &str, message: &str, pair: &dyn AdminKey) -> Result<(), coded::ProsopoError> {
    let signature_bytes: Vec<u8> = hex_to_u8a(signature);
    if pair.verify(message, &signature_bytes, &pair.public_key()) {
        return Ok(());
    }
    Err(coded::ProsopoError::new(ErrorCode::Unauthorized, ErrorSite::new("APIX-5")).with_message("Invalid signature").with_context(
        ErrorRecord::new()
            .with("error", "Signature verification failed")
            .with("account", pair.address())
            .with("message", message)
            .with("signature", signature),
    ))
}
