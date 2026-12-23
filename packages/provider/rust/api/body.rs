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

//! `express.json({ limit: "1mb" })` (body-parser 1.20): a JSON body read into `req.body`, and
//! the request refused when the body cannot be read, with the JSON error the app-level
//! `handleErrors` gives body-parser's exposed 4xx (`INVALID_REQUEST` at its status).
//!
//! What it refuses that the TS reads: a body in a `utf-*` charset other than UTF-8 and
//! UTF-16LE/BE, and JSON that `JSON.parse` accepts but a JSON value cannot hold (a lone
//! surrogate escape, a number beyond the double range) or that nests 128 or more deep, a
//! bound kept so that a 1 MB body cannot exhaust the stack.

use crate::api::express::{header, Requested};
use crate::api::pipeline::handle_errors_with;
use axum::body::Body;
use axum::extract::Request;
use axum::middleware::Next;
use axum::response::Response;
use bytes::Bytes;
use flate2::read::{MultiGzDecoder, ZlibDecoder};
use http::{HeaderMap, StatusCode};
use prosopo_api_router::RequestBody;
use serde_json::{json, Value};
use std::io::Read;

pub const JSON_LIMIT: usize = 1024 * 1024;

/// `DETECTOR_POOL_BODY_LIMIT`, 128 MB, for a detector pool push carrying a valid admin token.
pub const DETECTOR_POOL_LIMIT: usize = 128 * 1024 * 1024;

/// The keys whose admin token earns a pool push the larger limit: the provider's pair and the
/// admin account.
pub type PoolPushKeys = std::sync::Arc<Vec<std::sync::Arc<dyn prosopo_api_router::AdminKey>>>;

/// `verifiedAdminSubject(...) !== undefined`: a bearer token either key verifies, carrying a
/// subject.
fn has_valid_admin_jwt(headers: &HeaderMap, keys: &PoolPushKeys) -> bool {
    matches!(crate::api::pipeline::verified_admin_subject(headers, keys), Some(Some(_)))
}

fn is_token_byte(byte: u8) -> bool {
    byte.is_ascii_alphanumeric() || b"!#$%&'*+-.^_`|~".contains(&byte)
}

fn is_media_type(text: &str) -> bool {
    match text.split_once('/') {
        Some((kind, subtype)) => !kind.is_empty() && !subtype.is_empty() && kind.bytes().chain(subtype.bytes()).all(is_token_byte),
        None => false,
    }
}

/// What a quoted parameter value may hold, which differs between the two packages.
struct Grammar {
    quoted: fn(char) -> bool,
    escaped: fn(char) -> bool,
}

fn quoted_text(c: char) -> bool {
    c == ' ' || c == '!' || ('\u{23}'..='\u{5b}').contains(&c) || ('\u{5d}'..='\u{7e}').contains(&c) || ('\u{80}'..='\u{ff}').contains(&c)
}

/// media-typer 0.3, which type-is uses.
const MEDIA_TYPER: Grammar = Grammar {
    quoted: quoted_text,
    escaped: |c: char| (' '..='\u{7e}').contains(&c),
};

/// content-type 1.0, which body-parser reads the charset with.
const CONTENT_TYPE: Grammar = Grammar {
    quoted: |c: char| c == '\u{b}' || quoted_text(c),
    escaped: |c: char| c == '\u{b}' || (' '..='\u{ff}').contains(&c),
};

/// One `; key=value` of a media type at `from`, as the packages' parameter pattern matches it:
/// the key, the raw value and where the match ends.
fn parameter(text: &str, from: usize, grammar: &Grammar) -> Option<(String, String, usize)> {
    let chars: Vec<(usize, char)> = text[from..].char_indices().map(|(offset, c)| (from + offset, c)).collect();
    let mut index: usize = 0;
    let at = |index: usize| chars.get(index).map(|&(_, c)| c);
    if at(index) != Some(';') {
        return None;
    }
    index += 1;
    while at(index) == Some(' ') {
        index += 1;
    }
    let key_start: usize = index;
    while at(index).is_some_and(|c| c.is_ascii() && is_token_byte(c as u8)) {
        index += 1;
    }
    if index == key_start {
        return None;
    }
    let key: String = chars[key_start..index].iter().map(|&(_, c)| c).collect();
    while at(index) == Some(' ') {
        index += 1;
    }
    if at(index) != Some('=') {
        return None;
    }
    index += 1;
    while at(index) == Some(' ') {
        index += 1;
    }
    let value_start: usize = index;
    if at(index) == Some('"') {
        index += 1;
        loop {
            match at(index) {
                Some('"') => {
                    index += 1;
                    break;
                }
                Some('\\') if at(index + 1).is_some_and(grammar.escaped) => index += 2,
                Some(c) if (grammar.quoted)(c) => index += 1,
                _ => return None,
            }
        }
    } else {
        while at(index).is_some_and(|c| c.is_ascii() && is_token_byte(c as u8)) {
            index += 1;
        }
        if index == value_start {
            return None;
        }
    }
    let value: String = chars[value_start..index].iter().map(|&(_, c)| c).collect();
    while at(index) == Some(' ') {
        index += 1;
    }
    let end: usize = chars.get(index).map_or(text.len(), |&(offset, _)| offset);
    Some((key, value, end))
}

/// The parameters after the type, or `None` when they do not parse to the end.
fn parameters(text: &str, grammar: &Grammar) -> Option<Vec<(String, String)>> {
    let Some(mut index) = text.find(';') else {
        return Some(Vec::new());
    };
    let mut found: Vec<(String, String)> = Vec::new();
    while let Some((key, value, end)) = parameter(text, index, grammar) {
        found.push((key, value));
        index = end;
    }
    (index == text.len()).then_some(found)
}

/// type-is over media-typer 0.3: whether the request's type is `application/json`.
fn is_json(content_type: &str) -> bool {
    let kind: &str = content_type.split(';').next().unwrap_or_default();
    is_media_type(kind) && parameters(content_type, &MEDIA_TYPER).is_some() && kind.to_lowercase() == "application/json"
}

/// The `content-type` package's charset parameter, lower-cased; `None` when the header does
/// not parse.
fn charset(content_type: &str) -> Option<String> {
    let kind: &str = content_type.split(';').next().unwrap_or_default().trim();
    if !is_media_type(kind) {
        return None;
    }
    let parameters: Vec<(String, String)> = parameters(content_type, &CONTENT_TYPE)?;
    let (_, value) = parameters.into_iter().rev().find(|(key, _)| key.to_lowercase() == "charset")?;
    let value: String = match value.strip_prefix('"').and_then(|inner| inner.strip_suffix('"')) {
        Some(inner) => {
            let mut unescaped: String = String::new();
            let mut chars = inner.chars();
            while let Some(c) = chars.next() {
                unescaped.push(if c == '\\' { chars.next().unwrap_or(c) } else { c });
            }
            unescaped
        }
        None => value,
    };
    Some(value.to_lowercase())
}

/// `typeis.hasBody`: a transfer encoding, or a content length JS reads as a number.
fn has_body(headers: &HeaderMap) -> bool {
    headers.contains_key(http::header::TRANSFER_ENCODING)
        || header(headers, "content-length").is_some_and(|length| {
            let trimmed: &str = length.trim();
            trimmed.is_empty() || trimmed.parse::<f64>().is_ok()
        })
}

enum Refusal {
    Status(StatusCode),
}

fn decode(bytes: &[u8], charset: &str) -> Result<String, Refusal> {
    let text: String = match charset {
        "utf-8" => String::from_utf8_lossy(bytes).into_owned(),
        "utf-16le" | "utf-16be" => {
            let units: Vec<u16> = bytes
                .chunks(2)
                .map(|pair| {
                    let pair: [u8; 2] = [pair[0], pair.get(1).copied().unwrap_or(0)];
                    if charset == "utf-16le" { u16::from_le_bytes(pair) } else { u16::from_be_bytes(pair) }
                })
                .collect();
            char::decode_utf16(units).map(|unit| unit.unwrap_or(char::REPLACEMENT_CHARACTER)).collect()
        }
        _ => return Err(Refusal::Status(StatusCode::UNSUPPORTED_MEDIA_TYPE)),
    };
    Ok(text.strip_prefix('\u{feff}').map(str::to_string).unwrap_or(text))
}

fn inflate(raw: &[u8], encoding: &str, limit: usize) -> Result<Vec<u8>, Refusal> {
    let reader: Box<dyn Read + '_> = match encoding {
        "gzip" => Box::new(MultiGzDecoder::new(raw)),
        "deflate" => Box::new(ZlibDecoder::new(raw)),
        _ => return Ok(raw.to_vec()),
    };
    let mut inflated: Vec<u8> = Vec::new();
    reader
        .take(limit as u64 + 1)
        .read_to_end(&mut inflated)
        .map_err(|_| Refusal::Status(StatusCode::BAD_REQUEST))?;
    if inflated.len() > limit {
        return Err(Refusal::Status(StatusCode::PAYLOAD_TOO_LARGE));
    }
    Ok(inflated)
}

/// body-parser's `parse`: nothing is `{}`, and strict mode wants an object or an array.
fn parse(text: &str) -> Result<Value, Refusal> {
    if text.is_empty() {
        return Ok(json!({}));
    }
    let first: Option<char> = text.chars().find(|c| !matches!(c, ' ' | '\t' | '\n' | '\r'));
    if !matches!(first, Some('{') | Some('[')) {
        return Err(Refusal::Status(StatusCode::BAD_REQUEST));
    }
    serde_json::from_str(text).map_err(|_| Refusal::Status(StatusCode::BAD_REQUEST))
}

async fn read(request: Request, content_type: &str, limit: usize) -> Result<(http::request::Parts, Value), Refusal> {
    let (parts, text) = read_text(request, content_type, limit, |charset| charset.starts_with("utf-")).await?;
    Ok((parts, parse(&text)?))
}

async fn read_text(request: Request, content_type: &str, limit: usize, supported: fn(&str) -> bool) -> Result<(http::request::Parts, String), Refusal> {
    let charset: String = charset(content_type).unwrap_or_else(|| "utf-8".to_string());
    if !supported(&charset) {
        return Err(Refusal::Status(StatusCode::UNSUPPORTED_MEDIA_TYPE));
    }
    let encoding: String = header(request.headers(), "content-encoding").unwrap_or_else(|| "identity".to_string()).to_lowercase();
    if !matches!(encoding.as_str(), "identity" | "gzip" | "deflate") {
        return Err(Refusal::Status(StatusCode::UNSUPPORTED_MEDIA_TYPE));
    }
    let declared: Option<f64> = (encoding == "identity")
        .then(|| header(request.headers(), "content-length"))
        .flatten()
        .map(|length| prosopo_util::parse_int(&length, 10))
        .filter(|length| !length.is_nan());
    if declared.is_some_and(|length| length > limit as f64) {
        drain(request.into_body()).await;
        return Err(Refusal::Status(StatusCode::PAYLOAD_TOO_LARGE));
    }
    let raw_limit: usize = if encoding == "identity" { limit + 1 } else { 2 * limit + 64 };
    let (parts, body) = request.into_parts();
    let raw: Bytes = read_capped(body, raw_limit).await.ok_or(Refusal::Status(StatusCode::PAYLOAD_TOO_LARGE))?;
    if encoding == "identity" && raw.len() > limit {
        return Err(Refusal::Status(StatusCode::PAYLOAD_TOO_LARGE));
    }
    if declared.is_some_and(|length| length != raw.len() as f64) {
        return Err(Refusal::Status(StatusCode::BAD_REQUEST));
    }
    let inflated: Vec<u8> = inflate(&raw, &encoding, limit)?;
    let text: String = decode(&inflated, &charset)?;
    Ok((parts, text))
}

/// The body, unless it runs past `cap`, when the rest is read and thrown away: raw-body
/// refusing a body still reads it to the end, so the answer reaches a client that is still
/// sending rather than meeting a closed connection.
async fn read_capped(body: Body, cap: usize) -> Option<Bytes> {
    use futures_util::StreamExt;
    let mut stream = body.into_data_stream();
    let mut read: Vec<u8> = Vec::new();
    while let Some(chunk) = stream.next().await {
        let chunk: Bytes = chunk.ok()?;
        if read.len() + chunk.len() > cap {
            while let Some(Ok(_)) = stream.next().await {}
            return None;
        }
        read.extend_from_slice(&chunk);
    }
    Some(Bytes::from(read))
}

/// Every byte of a body a refusal did not need, read and dropped.
async fn drain(body: Body) {
    use futures_util::StreamExt;
    let mut stream = body.into_data_stream();
    while let Some(Ok(_)) = stream.next().await {}
}

/// body-parser's urlencoded `parameterLimit`.
const URLENCODED_PARAMETER_LIMIT: usize = 1000;

/// `querystring.unescape`: `decodeURIComponent`, or, where that throws, each valid `%XX`
/// decoded and the rest left as it is.
fn unescape(text: &str) -> String {
    let bytes: &[u8] = text.as_bytes();
    let mut out: Vec<u8> = Vec::with_capacity(bytes.len());
    let mut index: usize = 0;
    while index < bytes.len() {
        let hex = |at: usize| bytes.get(at).and_then(|byte| (*byte as char).to_digit(16));
        match (bytes[index], hex(index + 1), hex(index + 2)) {
            (b'%', Some(high), Some(low)) => {
                out.push((high * 16 + low) as u8);
                index += 3;
            }
            (byte, _, _) => {
                out.push(byte);
                index += 1;
            }
        }
    }
    String::from_utf8_lossy(&out).into_owned()
}

/// `querystring.parse`, as `express.urlencoded({ extended: false })` reads a body: `+` is a
/// space, a repeated key collects its values into an array, and an empty piece is skipped.
pub fn parse_urlencoded(text: &str) -> Value {
    let mut out: serde_json::Map<String, Value> = serde_json::Map::new();
    for piece in text.split('&').filter(|piece| !piece.is_empty()).take(URLENCODED_PARAMETER_LIMIT) {
        let (key, value) = piece.split_once('=').unwrap_or((piece, ""));
        let key: String = unescape(&key.replace('+', " "));
        let value: Value = Value::String(unescape(&value.replace('+', " ")));
        match out.get_mut(&key) {
            Some(Value::Array(values)) => values.push(value),
            Some(existing) => *existing = Value::Array(vec![existing.take(), value]),
            None => {
                out.insert(key, value);
            }
        }
    }
    Value::Object(out)
}

/// body-parser's `req._body`: the form was read, so a later parser leaves it.
#[derive(Clone, Copy)]
struct UrlencodedRead;

/// type-is: whether the request's type is `application/x-www-form-urlencoded`.
fn is_urlencoded(content_type: &str) -> bool {
    let kind: &str = content_type.split(';').next().unwrap_or_default();
    is_media_type(kind) && parameters(content_type, &MEDIA_TYPER).is_some() && kind.to_lowercase() == "application/x-www-form-urlencoded"
}

/// `express.urlencoded({ extended: false, limit })` after `express.json`: a form body replaces
/// the `{}` the JSON parser left; any other request is as it came.
pub async fn read_urlencoded_body(request: Request, limit: usize) -> Result<Request, Box<Response>> {
    let content_type: Option<String> = header(request.headers(), "content-type");
    let read_already: bool = request.extensions().get::<UrlencodedRead>().is_some();
    if read_already || !(has_body(request.headers()) && content_type.as_deref().is_some_and(is_urlencoded)) {
        return Ok(request);
    }
    let requested: Requested = Requested::of(&request);
    let refused = |status: StatusCode| {
        let error = prosopo_common::coded::JsError::new(status.canonical_reason().unwrap_or_default())
            .with_prop("status", json!(status.as_u16()))
            .with_prop("expose", json!(true));
        Box::new(handle_errors_with(&requested, error, None))
    };
    match read_text(request, content_type.as_deref().unwrap_or_default(), limit, |charset| charset == "utf-8").await {
        Ok((parts, text)) => {
            if text.matches('&').count() + 1 > URLENCODED_PARAMETER_LIMIT {
                return Err(refused(StatusCode::PAYLOAD_TOO_LARGE));
            }
            let mut request: Request = Request::from_parts(parts, Body::empty());
            request.extensions_mut().insert(RequestBody(parse_urlencoded(&text)));
            request.extensions_mut().insert(UrlencodedRead);
            Ok(request)
        }
        Err(Refusal::Status(status)) => Err(refused(status)),
    }
}

/// The middleware: `RequestBody` holds the parsed body, or `{}` when there was none to parse.
/// A detector pool push with a valid admin token is read with the larger limit, as
/// `detectorPoolBodyParser` reads it ahead of `express.json`.
pub async fn json_body(axum::extract::State(keys): axum::extract::State<PoolPushKeys>, request: Request, next: Next) -> Response {
    let pool_push: bool = crate::api::pipeline::mounted(request.uri().path(), prosopo_types::provider_api::AdminApiPaths::ReplaceDetectorPool.as_str())
        && has_valid_admin_jwt(request.headers(), &keys);
    let limit: usize = if pool_push { DETECTOR_POOL_LIMIT } else { JSON_LIMIT };
    match json_body_within(request, limit).await {
        Ok(request) => next.run(request).await,
        Err(page) => *page,
    }
}

/// `express.json({ limit })`: the request with `RequestBody` holding the parsed body, or `{}`
/// when there was none to parse; or, when the body cannot be read, the request as it came and
/// body-parser's status, for the app's error handler to answer.
pub async fn read_json_body(request: Request, limit: usize) -> Result<Request, (Requested, StatusCode)> {
    let content_type: Option<String> = header(request.headers(), "content-type");
    let parse_it: bool = has_body(request.headers()) && content_type.as_deref().is_some_and(is_json);
    if !parse_it {
        let mut request: Request = request;
        request.extensions_mut().insert(RequestBody(json!({})));
        return Ok(request);
    }
    let requested: Requested = Requested::of(&request);
    match read(request, content_type.as_deref().unwrap_or_default(), limit).await {
        Ok((parts, value)) => {
            let mut request: Request = Request::from_parts(parts, Body::empty());
            request.extensions_mut().insert(RequestBody(value));
            Ok(request)
        }
        Err(Refusal::Status(status)) => Err((requested, status)),
    }
}

/// [`read_json_body`] in the provider, whose `handleErrors` answers body-parser's exposed 4xx.
pub async fn json_body_within(request: Request, limit: usize) -> Result<Request, Box<Response>> {
    read_json_body(request, limit).await.map_err(|(requested, status)| {
        let error = prosopo_common::coded::JsError::new(status.canonical_reason().unwrap_or_default())
            .with_prop("status", json!(status.as_u16()))
            .with_prop("expose", json!(true));
        Box::new(handle_errors_with(&requested, error, None))
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A body over the limit, sent in pieces as a client streams it, still gets its 413: the
    /// refusal reads the body out rather than closing on a client that is still sending.
    #[tokio::test]
    async fn answers_a_streamed_body_over_the_limit_with_413() {
        use tokio::io::{AsyncReadExt, AsyncWriteExt};
        let keys: PoolPushKeys = std::sync::Arc::new(Vec::new());
        let app: axum::Router = axum::Router::new()
            .fallback(|| async { "reached" })
            .layer(axum::middleware::from_fn_with_state(keys, json_body));
        let listener = tokio::net::TcpListener::bind("127.0.0.1:0").await.expect("binds");
        let port: u16 = listener.local_addr().expect("an address").port();
        tokio::spawn(async move { axum::serve(listener, app).await.expect("serves") });
        let body: Vec<u8> = [b"{\"x\":\"".as_slice(), &vec![b'a'; 2_000_000], b"\"}"].concat();
        let mut socket = tokio::net::TcpStream::connect(("127.0.0.1", port)).await.expect("connects");
        let head: String = format!("POST /v1/prosopo/provider/admin/detector/pool/replace HTTP/1.1\r\nHost: h\r\nContent-Type: application/json\r\nContent-Length: {}\r\n\r\n", body.len());
        socket.write_all(head.as_bytes()).await.expect("writes the head");
        for chunk in body.chunks(65_536) {
            socket.write_all(chunk).await.expect("the server reads what is sent");
            tokio::task::yield_now().await;
        }
        let mut answer: Vec<u8> = vec![0; 4096];
        let read: usize = socket.read(&mut answer).await.expect("reads the answer");
        let answer: String = String::from_utf8_lossy(&answer[..read]).into_owned();
        assert!(answer.starts_with("HTTP/1.1 413"), "{answer}");
        assert!(answer.contains("application/json"), "{answer}");
    }

    #[test]
    fn parses_a_form_as_querystring_does() {
        assert_eq!(parse_urlencoded("a=1&b=x+y%20z&&c&=e&a=2&d=%zz&f=%E2%82%AC"), json!({ "a": ["1", "2"], "b": "x y z", "c": "", "": "e", "d": "%zz", "f": "\u{20ac}" }));
        assert_eq!(parse_urlencoded(""), json!({}));
    }

    #[test]
    fn checks_the_type_as_type_is_does() {
        assert!(is_json("application/json"));
        assert!(is_json("Application/JSON; charset=utf-8"));
        assert!(is_json("application/json; charset=\"utf-8\""));
        assert!(!is_json("application/json;"));
        assert!(!is_json("application/vnd.api+json"));
        assert!(!is_json("text/plain"));
        assert!(!is_json("application/json; =x"));
    }

    #[test]
    fn reads_the_charset_as_content_type_does() {
        assert_eq!(charset("application/json; charset=UTF-8").as_deref(), Some("utf-8"));
        assert_eq!(charset("application/json; charset=\"latin1\"").as_deref(), Some("latin1"));
        assert_eq!(charset("application/json").as_deref(), None);
        assert_eq!(charset("application/json;").as_deref(), None);
    }

    #[test]
    fn parses_strictly() {
        assert!(matches!(parse(""), Ok(Value::Object(_))));
        assert!(matches!(parse(" \n[1]"), Ok(Value::Array(_))));
        assert!(parse("   ").is_err());
        assert!(parse("1").is_err());
        assert!(parse("\"x\"").is_err());
    }
}

