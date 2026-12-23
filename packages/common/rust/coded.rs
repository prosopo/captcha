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

//! `error.ts` since #3554: an error is a fixed code (what failed) thrown at a fixed site (where).
//! Its `errorId` is `<CODE>:<SITE>`, what a user quotes and what we grep for. It neither logs
//! nor translates itself. An edge answers with [`to_public_error`]: a public error shows its
//! code, message and data, any other only `BACKEND_ERROR:<SITE>` or `FRONTEND_ERROR:<SITE>`.
//!
//! A thrown value is modelled as JS sees it ([`Thrown`]), because what `toProsopoError` and
//! `describeError` do depends on its name, its own properties and whether it is an `Error`.

pub use crate::context::MAX_REPORTED_ISSUES;
pub use crate::error_codes::{is_error_code, ErrorCode, ErrorCodeDefinition};

use crate::context::array_index;
use serde::Serialize;
use serde_json::{Map, Value};
use std::backtrace::Backtrace;
use std::borrow::Cow;
use std::fmt;
use std::sync::Arc;

/// A throw site, `<PREFIX>-<N>`, e.g. `PROV-12`: one prefix per package, never reused or
/// renumbered. The TS declares each package's sites in its `src/errorSites.ts`; the Rust
/// must use the same ones (checked by `error_sites_tests.rs`).
#[derive(Debug, Clone, PartialEq, Eq, Hash)]
pub struct ErrorSite(Cow<'static, str>);

impl ErrorSite {
    /// Panics on a malformed site, at compile time when used in a `const`.
    pub const fn new(site: &'static str) -> ErrorSite {
        assert!(is_site(site.as_bytes()), "an error site is PREFIX-N");
        ErrorSite(Cow::Borrowed(site))
    }

    pub fn parse(site: &str) -> Option<ErrorSite> {
        is_site(site.as_bytes()).then(|| ErrorSite(Cow::Owned(site.to_string())))
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

impl fmt::Display for ErrorSite {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.0)
    }
}

/// `^[A-Z0-9]+-[1-9][0-9]*$`
pub(crate) const fn is_site(bytes: &[u8]) -> bool {
    let mut i: usize = 0;
    while i < bytes.len() && (bytes[i].is_ascii_uppercase() || bytes[i].is_ascii_digit()) {
        i += 1;
    }
    if i == 0 || i + 1 >= bytes.len() || bytes[i] != b'-' {
        return false;
    }
    i += 1;
    if !(bytes[i] >= b'1' && bytes[i] <= b'9') {
        return false;
    }
    i += 1;
    while i < bytes.len() {
        if !bytes[i].is_ascii_digit() {
            return false;
        }
        i += 1;
    }
    true
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub enum ErrorOrigin {
    Backend,
    Frontend,
}

impl ErrorOrigin {
    pub const fn as_str(self) -> &'static str {
        match self {
            ErrorOrigin::Backend => "BACKEND_ERROR",
            ErrorOrigin::Frontend => "FRONTEND_ERROR",
        }
    }
}

/// Anything thrown: one of ours, another `Error`, or a value that is not an `Error` at all.
#[derive(Debug, Clone, PartialEq)]
pub enum Thrown {
    Prosopo(Box<ProsopoError>),
    Error(Box<JsError>),
    Value(Value),
}

impl From<ProsopoError> for Thrown {
    fn from(error: ProsopoError) -> Thrown {
        Thrown::Prosopo(Box::new(error))
    }
}

impl From<JsError> for Thrown {
    fn from(error: JsError) -> Thrown {
        Thrown::Error(Box::new(error))
    }
}

impl From<Value> for Thrown {
    fn from(value: Value) -> Thrown {
        Thrown::Value(value)
    }
}

impl Thrown {
    /// `JSON.stringify(value)`: an `Error` shows only its enumerable own properties.
    pub fn to_json(&self) -> Value {
        match self {
            Thrown::Prosopo(error) => error.to_json(),
            Thrown::Error(error) => error.props.to_json(),
            Thrown::Value(value) => value.clone(),
        }
    }

    /// What the logger's reflection sees: an `Error` keeps its name and message, which
    /// `JSON.stringify` would drop.
    pub fn to_log_err(&self) -> prosopo_logger::LogErr {
        match self {
            Thrown::Error(error) => {
                let base = prosopo_logger::ErrorObject::new(error.name(), error.message());
                let base = match error.stack() {
                    Some(stack) => base.with_stack(stack),
                    None => base,
                };
                error
                    .props()
                    .entries()
                    .fold(base, |object, (key, value)| object.with_prop(key, value.to_log_err()))
                    .into()
            }
            Thrown::Prosopo(_) | Thrown::Value(_) => self.to_json().into(),
        }
    }

    fn prop(&self, key: &str) -> Option<&Value> {
        match self {
            Thrown::Prosopo(_) => None,
            Thrown::Error(error) => match error.props.get(key) {
                Some(Thrown::Value(value)) => Some(value),
                _ => None,
            },
            Thrown::Value(Value::Object(object)) => object.get(key),
            Thrown::Value(_) => None,
        }
    }
}

/// An `Error` other than ours, e.g. a zod error, a JSON `SyntaxError` or an http-error.
#[derive(Debug, Clone, PartialEq)]
pub struct JsError {
    name: String,
    message: String,
    syntax_error: bool,
    stack: Option<String>,
    props: ErrorRecord,
}

impl JsError {
    pub fn new(message: impl Into<String>) -> JsError {
        JsError {
            name: "Error".to_string(),
            message: message.into(),
            syntax_error: false,
            stack: None,
            props: ErrorRecord::new(),
        }
    }

    /// What a failed `JSON.parse` throws.
    pub fn syntax(message: impl Into<String>) -> JsError {
        JsError {
            name: "SyntaxError".to_string(),
            syntax_error: true,
            ..JsError::new(message)
        }
    }

    /// A built-in error such as a `TypeError`, whose name comes from its prototype and so is
    /// not one of its own properties.
    pub fn builtin(name: impl Into<String>, message: impl Into<String>) -> JsError {
        JsError {
            name: name.into(),
            ..JsError::new(message)
        }
    }

    pub fn from_std(error: &dyn std::error::Error) -> JsError {
        JsError::new(error.to_string())
    }

    /// Sets an enumerable own property, as `Object.assign` does; `name` and `message` also
    /// replace what the error reports as its name and message.
    pub fn with_prop(mut self, key: impl Into<String>, value: impl Into<Thrown>) -> JsError {
        let key: String = key.into();
        let value: Thrown = value.into();
        if let Thrown::Value(Value::String(text)) = &value {
            match key.as_str() {
                "name" => self.name = text.clone(),
                "message" => self.message = text.clone(),
                _ => {}
            }
        }
        self.props.set(key, value);
        self
    }

    pub fn with_name(self, name: impl Into<String>) -> JsError {
        self.with_prop("name", Value::String(name.into()))
    }

    pub fn with_cause(self, cause: impl Into<Thrown>) -> JsError {
        self.with_prop("cause", cause)
    }

    pub fn with_stack(mut self, stack: Option<String>) -> JsError {
        self.stack = stack;
        self
    }

    pub fn name(&self) -> &str {
        &self.name
    }

    pub fn message(&self) -> &str {
        &self.message
    }

    pub fn is_syntax_error(&self) -> bool {
        self.syntax_error
    }

    pub fn stack(&self) -> Option<&str> {
        self.stack.as_deref()
    }

    pub fn props(&self) -> &ErrorRecord {
        &self.props
    }
}

/// A plain object of values that may be errors, with JS key order: array-index keys first,
/// ascending, then the rest in insertion order; setting an existing key keeps its place.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct ErrorRecord {
    entries: Vec<(String, Thrown)>,
}

impl ErrorRecord {
    pub fn new() -> ErrorRecord {
        ErrorRecord::default()
    }

    pub fn with(mut self, key: impl Into<String>, value: impl Into<Value>) -> ErrorRecord {
        self.set(key, Thrown::Value(value.into()));
        self
    }

    pub fn with_thrown(mut self, key: impl Into<String>, value: impl Into<Thrown>) -> ErrorRecord {
        self.set(key, value.into());
        self
    }

    pub fn set(&mut self, key: impl Into<String>, value: Thrown) {
        let key: String = key.into();
        match self.entries.iter_mut().find(|(name, _)| *name == key) {
            Some(entry) => entry.1 = value,
            None => {
                let position: usize = match array_index(&key) {
                    Some(index) => self
                        .entries
                        .iter()
                        .position(|(name, _)| array_index(name).is_none_or(|other| other > index))
                        .unwrap_or(self.entries.len()),
                    None => self.entries.len(),
                };
                self.entries.insert(position, (key, value));
            }
        }
    }

    pub fn get(&self, key: &str) -> Option<&Thrown> {
        self.entries
            .iter()
            .find(|(name, _)| name == key)
            .map(|(_, value)| value)
    }

    pub fn is_empty(&self) -> bool {
        self.entries.is_empty()
    }

    pub fn len(&self) -> usize {
        self.entries.len()
    }

    pub fn entries(&self) -> impl Iterator<Item = (&str, &Thrown)> {
        self.entries
            .iter()
            .map(|(key, value)| (key.as_str(), value))
    }

    pub fn to_json(&self) -> Value {
        self.map_json(Thrown::to_json)
    }

    fn map_json(&self, to_json: impl Fn(&Thrown) -> Value) -> Value {
        Value::Object(
            self.entries
                .iter()
                .map(|(key, value)| (key.clone(), to_json(value)))
                .collect(),
        )
    }
}

impl From<BoundedIssues> for ErrorRecord {
    fn from(bounded: BoundedIssues) -> ErrorRecord {
        ErrorRecord::new()
            .with("issueCount", bounded.issue_count)
            .with("issues", bounded.issues)
    }
}

const DEFAULT_STATUS: u16 = 500;

/// An immutable snapshot of a failure. Only whoever catches it decides whether to log it, and
/// only a frontend translates it, by `code`.
#[derive(Debug, Clone)]
pub struct ProsopoError {
    code: ErrorCode,
    error_site: ErrorSite,
    message: String,
    status: u16,
    is_public: bool,
    context: ErrorRecord,
    data: ErrorRecord,
    cause: Option<Box<Thrown>>,
    backtrace: Arc<Backtrace>,
}

impl PartialEq for ProsopoError {
    fn eq(&self, other: &ProsopoError) -> bool {
        self.code == other.code
            && self.error_site == other.error_site
            && self.message == other.message
            && self.status == other.status
            && self.is_public == other.is_public
            && self.context == other.context
            && self.data == other.data
            && self.cause == other.cause
    }
}

impl ProsopoError {
    pub const NAME: &'static str = "ProsopoError";

    /// Message, status and visibility come from the code until overridden.
    pub fn new(code: ErrorCode, error_site: ErrorSite) -> ProsopoError {
        let definition: ErrorCodeDefinition = code.definition();
        ProsopoError {
            code,
            error_site,
            message: definition.message.to_string(),
            status: definition.status.unwrap_or(DEFAULT_STATUS),
            is_public: definition.public.unwrap_or(false),
            context: ErrorRecord::new(),
            data: ErrorRecord::new(),
            cause: None,
            backtrace: Arc::new(Backtrace::capture()),
        }
    }

    pub fn with_message(mut self, message: impl Into<String>) -> ProsopoError {
        self.message = message.into();
        self
    }

    pub fn with_status(mut self, status: u16) -> ProsopoError {
        self.status = status;
        self
    }

    pub fn with_public(mut self, public: bool) -> ProsopoError {
        self.is_public = public;
        self
    }

    pub fn with_cause(mut self, cause: impl Into<Thrown>) -> ProsopoError {
        self.cause = Some(Box::new(cause.into()));
        self
    }

    /// For logs only, never sent to a client.
    pub fn with_context(mut self, context: ErrorRecord) -> ProsopoError {
        self.context = context;
        self
    }

    /// Sent to a client when the error is public.
    pub fn with_data(mut self, data: ErrorRecord) -> ProsopoError {
        self.data = data;
        self
    }

    pub fn code(&self) -> ErrorCode {
        self.code
    }

    pub fn error_site(&self) -> &ErrorSite {
        &self.error_site
    }

    pub fn error_id(&self) -> String {
        format!("{}:{}", self.code.as_str(), self.error_site)
    }

    pub fn message(&self) -> &str {
        &self.message
    }

    pub fn status(&self) -> u16 {
        self.status
    }

    pub fn is_public(&self) -> bool {
        self.is_public
    }

    pub fn context(&self) -> &ErrorRecord {
        &self.context
    }

    pub fn data(&self) -> &ErrorRecord {
        &self.data
    }

    pub fn cause(&self) -> Option<&Thrown> {
        self.cause.as_deref()
    }

    /// `isProsopoError(err, ...codes)`: no codes matches any.
    pub fn is(&self, codes: &[ErrorCode]) -> bool {
        codes.is_empty() || codes.contains(&self.code)
    }

    pub fn stack(&self) -> String {
        format!(
            "{}: {}\n{}",
            ProsopoError::NAME,
            self.message,
            self.backtrace
        )
    }

    /// `JSON.stringify(error)`: its enumerable own properties, in the order the constructor
    /// defines them; `message` and `stack` are not among them.
    pub fn to_json(&self) -> Value {
        let mut object: Map<String, Value> = Map::new();
        object.insert("name".to_string(), Value::from(ProsopoError::NAME));
        object.insert("code".to_string(), Value::from(self.code.as_str()));
        if let Some(cause) = &self.cause {
            object.insert("cause".to_string(), cause.to_json());
        }
        object.insert(
            "errorSite".to_string(),
            Value::from(self.error_site.as_str()),
        );
        object.insert("errorId".to_string(), Value::from(self.error_id()));
        object.insert("status".to_string(), Value::from(self.status));
        object.insert("isPublic".to_string(), Value::from(self.is_public));
        object.insert("context".to_string(), self.context.to_json());
        object.insert("data".to_string(), self.data.to_json());
        Value::Object(object)
    }
}

impl fmt::Display for ProsopoError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.message)
    }
}

impl std::error::Error for ProsopoError {}

/// `isProsopoError(err, ...codes)`. The TS also matches a ProsopoError from a second copy of
/// the package (a bundled widget beside a host page's copy); a Rust binary links one copy.
pub fn is_prosopo_error(err: &Thrown, codes: &[ErrorCode]) -> bool {
    match err {
        Thrown::Prosopo(error) => error.is(codes),
        _ => false,
    }
}

/// Recognised by name, which survives a realm boundary or a second copy of zod.
pub fn is_zod_error(err: &Thrown) -> bool {
    match err {
        Thrown::Prosopo(_) => false,
        Thrown::Error(error) => error.name == "ZodError",
        Thrown::Value(Value::Object(object)) => {
            object.get("name").and_then(Value::as_str) == Some("ZodError")
        }
        Thrown::Value(_) => false,
    }
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct BoundedIssues {
    pub issue_count: usize,
    pub issues: Vec<Value>,
}

impl BoundedIssues {
    pub fn to_json(&self) -> Value {
        serde_json::to_value(self).expect("bounded issues serialise")
    }
}

/// `boundedIssues`: a 1MB body can fail with one issue per array element, so only the first
/// [`MAX_REPORTED_ISSUES`] are reported. `None` unless `err` is a zod error.
pub fn bounded_issues(err: &Thrown) -> Option<BoundedIssues> {
    if !is_zod_error(err) {
        return None;
    }
    let message: Option<Value> = match err {
        Thrown::Error(error) => Some(Value::String(error.message.clone())),
        _ => err.prop("message").cloned(),
    };
    Some(bound(message, err.prop("issues")))
}

/// Prefers `issues`, because zod builds `message` by serialising every issue.
fn bound(message: Option<Value>, issues: Option<&Value>) -> BoundedIssues {
    let all: Value = match issues {
        Some(Value::Array(issues)) => Value::Array(issues.clone()),
        _ => parse_issues(message),
    };
    match all {
        Value::Array(all) => BoundedIssues {
            issue_count: all.len(),
            issues: all.into_iter().take(MAX_REPORTED_ISSUES).collect(),
        },
        other => BoundedIssues {
            issue_count: 1,
            issues: vec![other],
        },
    }
}

/// `JSON.parse(message)`, else the message itself. A missing message fails to parse and so
/// comes back missing, which JSON shows as null.
fn parse_issues(message: Option<Value>) -> Value {
    match message {
        None => Value::Null,
        Some(message) => serde_json::from_str::<Value>(&js_string(&message)).unwrap_or(message),
    }
}

const MIN_CLIENT_ERROR: u16 = 400;
const MAX_CLIENT_ERROR: u16 = 499;

/// body-parser and other http-errors raise a 4xx with `expose: true` for a malformed request.
/// A status is an integer; the TS would also pass on a fractional one, which no http-error
/// carries and no response can have.
fn client_http_error_status(err: &Thrown) -> Option<u16> {
    let status: u16 = err
        .prop("status")
        .and_then(Value::as_f64)
        .filter(|status| status.fract() == 0.0)
        .filter(|status| {
            (f64::from(MIN_CLIENT_ERROR)..=f64::from(MAX_CLIENT_ERROR)).contains(status)
        })? as u16;
    (err.prop("expose") == Some(&Value::Bool(true))).then_some(status)
}

/// `toProsopoError`: a ProsopoError is returned as is, a zod error, a JSON `SyntaxError` or an
/// exposed 4xx http-error becomes `INVALID_REQUEST`, anything else `UNEXPECTED` at
/// `fallback_site`.
pub fn to_prosopo_error(err: impl Into<Thrown>, fallback_site: ErrorSite) -> ProsopoError {
    let err: Thrown = err.into();
    if let Thrown::Prosopo(error) = err {
        return *error;
    }
    if let Some(bounded) = bounded_issues(&err) {
        return ProsopoError::new(ErrorCode::InvalidRequest, fallback_site)
            .with_data(bounded.into())
            .with_cause(err);
    }
    let client_status: Option<u16> = client_http_error_status(&err);
    let syntax_error: bool = matches!(&err, Thrown::Error(error) if error.syntax_error);
    if client_status.is_some() || syntax_error {
        let error: ProsopoError =
            ProsopoError::new(ErrorCode::InvalidRequest, fallback_site).with_cause(err);
        return match client_status {
            Some(status) => error.with_status(status),
            None => error,
        };
    }
    ProsopoError::new(ErrorCode::Unexpected, fallback_site).with_cause(err)
}

/// `ApiJsonError` as main's `@prosopo/types` defines it since #3554, keys in the TS's order.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PublicError {
    pub code: String,
    pub error_id: String,
    pub status: u16,
    /// English, for public errors only.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub message: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub data: Option<Value>,
}

/// What a client may see: a public error's code, message and data, otherwise only the origin
/// and the site, enough for a user to quote and for us to find the throw.
pub fn to_public_error(err: &ProsopoError, origin: ErrorOrigin) -> PublicError {
    if err.is_public {
        return PublicError {
            code: err.code.as_str().to_string(),
            error_id: err.error_id(),
            status: err.status,
            message: Some(err.message.clone()),
            data: (!err.data.is_empty()).then(|| err.data.to_json()),
        };
    }
    PublicError {
        code: origin.as_str().to_string(),
        error_id: format!("{}:{}", origin.as_str(), err.error_site),
        status: err.status,
        message: None,
        data: None,
    }
}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct ApiErrorBody {
    pub error: PublicError,
}

#[derive(Debug, Clone, PartialEq)]
pub struct ApiError {
    pub error: ProsopoError,
    pub status: u16,
    pub body: ApiErrorBody,
}

pub fn to_api_error(err: impl Into<Thrown>, fallback_site: ErrorSite) -> ApiError {
    let error: ProsopoError = to_prosopo_error(err, fallback_site);
    let body: ApiErrorBody = ApiErrorBody {
        error: to_public_error(&error, ErrorOrigin::Backend),
    };
    ApiError {
        status: error.status,
        error,
        body,
    }
}

const MAX_CAUSE_DEPTH: usize = 5;

/// `describeError`'s result: a non-`Error` is described by its string form.
#[derive(Debug, Clone, PartialEq)]
pub enum ErrorDescription {
    Text(String),
    Error(Box<DescribedError>),
}

#[derive(Debug, Clone, PartialEq)]
pub struct DescribedProsopo {
    pub code: ErrorCode,
    pub error_id: String,
    pub status: u16,
    pub context: Option<Value>,
    pub data: Option<Value>,
}

#[derive(Debug, Clone, PartialEq)]
pub struct DescribedError {
    pub name: String,
    pub message: String,
    pub issues: Option<BoundedIssues>,
    pub prosopo: Option<DescribedProsopo>,
    pub stack: Option<String>,
    pub cause: Option<ErrorDescription>,
}

impl ErrorDescription {
    pub fn to_json(&self) -> Value {
        let described: &DescribedError = match self {
            ErrorDescription::Text(text) => return Value::String(text.clone()),
            ErrorDescription::Error(described) => described,
        };
        let mut object: Map<String, Value> = Map::new();
        object.insert("name".to_string(), Value::from(described.name.clone()));
        object.insert(
            "message".to_string(),
            Value::from(described.message.clone()),
        );
        if let Some(issues) = &described.issues {
            object.insert("issues".to_string(), issues.to_json());
        }
        if let Some(prosopo) = &described.prosopo {
            object.insert("code".to_string(), Value::from(prosopo.code.as_str()));
            object.insert("errorId".to_string(), Value::from(prosopo.error_id.clone()));
            object.insert("status".to_string(), Value::from(prosopo.status));
            if let Some(context) = &prosopo.context {
                object.insert("context".to_string(), context.clone());
            }
            if let Some(data) = &prosopo.data {
                object.insert("data".to_string(), data.clone());
            }
        }
        if let Some(stack) = &described.stack {
            object.insert("stack".to_string(), Value::from(stack.clone()));
        }
        if let Some(cause) = &described.cause {
            object.insert("cause".to_string(), cause.to_json());
        }
        Value::Object(object)
    }
}

fn describe_record(record: &ErrorRecord) -> Option<Value> {
    if record.is_empty() {
        return None;
    }
    Some(record.map_json(|value| match bounded_issues(value) {
        Some(bounded) => bounded.to_json(),
        None => value.to_json(),
    }))
}

/// A plain, bounded record of an error and its causes, for a log line.
pub fn describe_error(err: &Thrown) -> ErrorDescription {
    describe_at(err, 0)
}

fn describe_at(err: &Thrown, depth: usize) -> ErrorDescription {
    let (name, message, stack, cause): (String, String, Option<String>, Option<&Thrown>) = match err
    {
        Thrown::Value(value) => return ErrorDescription::Text(js_string(value)),
        Thrown::Prosopo(error) => (
            ProsopoError::NAME.to_string(),
            error.message.clone(),
            Some(error.stack()),
            error.cause(),
        ),
        Thrown::Error(error) => (
            error.name.clone(),
            error.message.clone(),
            error.stack.clone(),
            error.props.get("cause"),
        ),
    };
    let issues: Option<BoundedIssues> = bounded_issues(err);
    let prosopo: Option<DescribedProsopo> = match err {
        Thrown::Prosopo(error) => Some(DescribedProsopo {
            code: error.code,
            error_id: error.error_id(),
            status: error.status,
            context: describe_record(&error.context),
            data: describe_record(&error.data),
        }),
        _ => None,
    };
    ErrorDescription::Error(Box::new(DescribedError {
        name,
        message: if issues.is_some() {
            "Validation failed".to_string()
        } else {
            message
        },
        issues,
        prosopo,
        stack,
        cause: cause
            .filter(|_| depth < MAX_CAUSE_DEPTH)
            .map(|cause| describe_at(cause, depth + 1)),
    }))
}

/// `String(value)` for a JSON value.
pub(crate) fn js_string(value: &Value) -> String {
    match value {
        Value::Null => "null".to_string(),
        Value::Bool(flag) => flag.to_string(),
        Value::Number(number) => number.to_string(),
        Value::String(text) => text.clone(),
        Value::Array(items) => items
            .iter()
            .map(|item| match item {
                Value::Null => String::new(),
                item => js_string(item),
            })
            .collect::<Vec<String>>()
            .join(","),
        Value::Object(_) => "[object Object]".to_string(),
    }
}

/// Whether an edge should log this error: faults, not a client's mistakes.
pub fn is_severe_error(err: &ProsopoError) -> bool {
    err.status >= DEFAULT_STATUS
}
