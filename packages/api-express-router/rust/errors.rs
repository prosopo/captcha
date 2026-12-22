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

//! `handleErrors` (errorHandler.ts), and the responses express writes.

use axum::body::Body;
use base64::Engine;
use sha1::{Digest, Sha1};
use axum::response::Response;
use http::header::{CONTENT_TYPE, HeaderValue};
use http::StatusCode;
use hyper::ext::ReasonPhrase;
use prosopo_common::coded::{describe_error, is_severe_error, to_api_error, to_public_error, ErrorOrigin, ErrorSite, ProsopoError, Thrown};
use prosopo_logger::{json_stringify, LogRecord, Logger};
use serde_json::{json, Value};

/// The `etag` package's weak tag, which `res.send` puts on what it sends.
pub fn weak_etag(body: &[u8]) -> String {
    let hash: String = base64::engine::general_purpose::STANDARD.encode(Sha1::digest(body));
    format!("W/\"{:x}-{}\"", body.len(), &hash[..27])
}

/// `res.status(code).json(body)`, with `res.statusMessage` set to `reason`: the body written
/// as `JSON.stringify` writes it, with its ETag.
pub fn json_response(code: u16, reason: &str, body: &Value) -> Response {
    let status: StatusCode = StatusCode::from_u16(code).unwrap_or(StatusCode::INTERNAL_SERVER_ERROR);
    let text: String = json_stringify(body, 0);
    let etag: String = weak_etag(text.as_bytes());
    let mut response: Response = Response::new(Body::from(text));
    *response.status_mut() = status;
    response
        .headers_mut()
        .insert(CONTENT_TYPE, HeaderValue::from_static("application/json; charset=utf-8"));
    if let Ok(etag) = HeaderValue::from_str(&etag) {
        response.headers_mut().insert(http::header::ETAG, etag);
    }
    if status.canonical_reason() != Some(reason) {
        if let Ok(phrase) = ReasonPhrase::try_from(reason.as_bytes().to_vec()) {
            response.extensions_mut().insert(phrase);
        }
    }
    response
}

/// `res.status(status).json(body)`, under the status's own reason phrase.
fn status_json(status: u16, body: &Value) -> Response {
    let reason: &str = StatusCode::from_u16(status).ok().and_then(|status| status.canonical_reason()).unwrap_or_default();
    json_response(status, reason, body)
}

/// `sendProsopoError`: an error a handler raised on purpose, answered with its status and
/// public body. Not logged: the handler knows what happened and logs the decision itself.
pub fn send_prosopo_error(error: &ProsopoError) -> Response {
    status_json(error.status(), &json!({ "error": to_public_error(error, ErrorOrigin::Backend) }))
}

/// `logUnhandledError`: an error nobody handled, logged under its `errorId`. A fault (5xx) is
/// an error; a client's mistake (4xx) only debug, since logging every bad request is noise.
pub fn log_unhandled_error(logger: Option<&Logger>, error: &ProsopoError) {
    let Some(logger) = logger else {
        return;
    };
    let record = || {
        let description: Value = describe_error(&Thrown::from(error.clone())).to_json();
        LogRecord::msg(error.error_id()).with_data(json!({ "error": description }))
    };
    if is_severe_error(error) {
        logger.error(record);
    } else {
        logger.debug(record);
    }
}

/// `sendErrorResponse`: any thrown value as the public error `toApiError` makes of it, at
/// `fallback_site` when it is not a `ProsopoError`, logged as unhandled.
pub fn send_error_response(error: impl Into<Thrown>, fallback_site: ErrorSite, logger: Option<&Logger>) -> Response {
    let api_error = to_api_error(error, fallback_site);
    log_unhandled_error(logger, &api_error.error);
    status_json(api_error.status, &serde_json::to_value(&api_error.body).unwrap_or(Value::Null))
}

/// The site `handleErrors` gives a thrown value that is not a `ProsopoError`.
pub fn handle_errors_site() -> ErrorSite {
    ErrorSite::new("APIX-7")
}

/// `handleErrors`: express's error handler.
pub fn handle_errors(error: impl Into<Thrown>, logger: Option<&Logger>) -> Response {
    send_error_response(error, handle_errors_site(), logger)
}

/// What express's final handler answers a request no route took: `Cannot <METHOD> <path>` as
/// a small HTML page, with its two protective headers.
pub fn not_found(method: &str, path: &str) -> Response {
    final_handler_page(StatusCode::NOT_FOUND, &format!("Cannot {method} {}", encode_url(path)))
}

/// What express's final handler answers an error no handler took, under
/// `NODE_ENV=production`: the status text alone, where other environments show the stack.
pub fn error_page(status: StatusCode) -> Response {
    final_handler_page(status, status.canonical_reason().unwrap_or_default())
}

fn final_handler_page(status: StatusCode, message: &str) -> Response {
    let message: String = escape_html(message).replace('\n', "<br>").replace("  ", " &nbsp;");
    let document: String = format!(
        "<!DOCTYPE html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<title>Error</title>\n</head>\n<body>\n<pre>{message}</pre>\n</body>\n</html>\n"
    );
    let mut response: Response = Response::new(Body::from(document));
    *response.status_mut() = status;
    let headers = response.headers_mut();
    headers.insert("content-security-policy", HeaderValue::from_static("default-src 'none'"));
    headers.insert("x-content-type-options", HeaderValue::from_static("nosniff"));
    headers.insert(CONTENT_TYPE, HeaderValue::from_static("text/html; charset=utf-8"));
    response
}

/// `escape-html`.
fn escape_html(text: &str) -> String {
    text.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&quot;").replace('\'', "&#39;")
}

/// `encodeurl`: percent-encodes what is not already a valid URL character, leaving existing
/// escapes alone.
fn encode_url(path: &str) -> String {
    let bytes: &[u8] = path.as_bytes();
    let mut out: String = String::new();
    let mut index: usize = 0;
    while index < bytes.len() {
        let byte: u8 = bytes[index];
        let escaped: bool =
            byte == b'%' && bytes.get(index + 1).is_some_and(u8::is_ascii_hexdigit) && bytes.get(index + 2).is_some_and(u8::is_ascii_hexdigit);
        let allowed: bool = byte.is_ascii_alphanumeric() || b"!#$&'()*+,-./:;=?@[]_~".contains(&byte);
        if allowed || escaped {
            out.push(byte as char);
        } else {
            out.push_str(&format!("%{byte:02X}"));
        }
        index += 1;
    }
    out
}
