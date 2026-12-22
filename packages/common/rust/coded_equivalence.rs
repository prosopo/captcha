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

//! Replays rust/equivalence/vectors.json, written by generate.ts from the TS error model. Each
//! thrown value is described as JSON; the Rust builds the same value and must classify,
//! convert, publish and describe it byte for byte as the TS did. A ProsopoError's stack is
//! only checked to be there, since the TS one cannot be pinned.

use crate::coded::{
    bounded_issues, describe_error, is_error_code, is_prosopo_error, is_severe_error, is_zod_error,
    to_api_error, to_prosopo_error, to_public_error, ErrorCode, ErrorOrigin, ErrorRecord,
    ErrorSite, JsError, ProsopoError, Thrown,
};
use serde::Deserialize;
use serde_json::{Map, Value};

const VECTORS: &str = include_str!("equivalence/vectors.json");

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Vectors {
    prosopo_stack: String,
    code_filters: Vec<Vec<String>>,
    codes: Vec<CodeVector>,
    error_codes: Vec<ErrorCodeVector>,
    bounded: Vec<BoundedVector>,
    thrown: Vec<ThrownVector>,
}

#[derive(Deserialize)]
struct CodeVector {
    code: String,
    message: String,
    status: Option<u16>,
    public: Option<bool>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ErrorCodeVector {
    value: Value,
    is_error_code: bool,
}

#[derive(Deserialize)]
struct BoundedInput {
    message: String,
    issues: Option<Value>,
}

#[derive(Deserialize)]
struct BoundedVector {
    input: BoundedInput,
    output: Value,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
enum ThrownSpec {
    Prosopo(ErrorSpec),
    Error(JsErrorSpec),
    Value(Value),
}

#[derive(Deserialize)]
struct ErrorSpec {
    code: String,
    site: String,
    message: Option<String>,
    status: Option<u16>,
    public: Option<bool>,
    cause: Option<Box<ThrownSpec>>,
    context: Option<Vec<(String, ThrownSpec)>>,
    data: Option<Vec<(String, ThrownSpec)>>,
}

#[derive(Deserialize)]
struct JsErrorSpec {
    syntax: Option<bool>,
    name: Option<String>,
    message: String,
    stack: Option<String>,
    props: Option<Vec<(String, Value)>>,
    cause: Option<Box<ThrownSpec>>,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ThrownVector {
    label: String,
    thrown: ThrownSpec,
    is_prosopo_error: bool,
    is_prosopo_error_of: Vec<bool>,
    is_zod_error: bool,
    converted: Vec<ConvertedVector>,
    described: Value,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct ConvertedVector {
    site: String,
    same_object: bool,
    error: Snapshot,
    severe: bool,
    backend: String,
    frontend: String,
    api: ApiVector,
}

#[derive(Deserialize)]
struct ApiVector {
    status: u16,
    body: String,
}

#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct Snapshot {
    name: String,
    code: String,
    error_site: String,
    error_id: String,
    message: String,
    status: u16,
    is_public: bool,
    context: String,
    data: String,
    has_cause: bool,
    own_keys: Vec<String>,
    json: String,
}

/// The enumerable own properties `ProsopoError::to_json` writes, in its order.
const OWN_KEYS: [&str; 9] = [
    "name",
    "code",
    "cause",
    "errorSite",
    "errorId",
    "status",
    "isPublic",
    "context",
    "data",
];

fn vectors() -> Vectors {
    serde_json::from_str(VECTORS).expect("vectors.json parses")
}

fn code(name: &str) -> ErrorCode {
    ErrorCode::parse(name).unwrap_or_else(|| panic!("{name} is a code"))
}

fn site(name: &str) -> ErrorSite {
    ErrorSite::parse(name).unwrap_or_else(|| panic!("{name} is a site"))
}

fn record(entries: &Option<Vec<(String, ThrownSpec)>>) -> ErrorRecord {
    entries
        .iter()
        .flatten()
        .fold(ErrorRecord::new(), |record, (key, value)| {
            record.with_thrown(key.clone(), build(value))
        })
}

fn build(spec: &ThrownSpec) -> Thrown {
    match spec {
        ThrownSpec::Prosopo(spec) => {
            let mut error: ProsopoError = ProsopoError::new(code(&spec.code), site(&spec.site));
            if let Some(message) = &spec.message {
                error = error.with_message(message.clone());
            }
            if let Some(status) = spec.status {
                error = error.with_status(status);
            }
            if let Some(public) = spec.public {
                error = error.with_public(public);
            }
            if let Some(cause) = &spec.cause {
                error = error.with_cause(build(cause));
            }
            if spec.context.is_some() {
                error = error.with_context(record(&spec.context));
            }
            if spec.data.is_some() {
                error = error.with_data(record(&spec.data));
            }
            error.into()
        }
        ThrownSpec::Error(spec) => {
            let mut error: JsError = if spec.syntax == Some(true) {
                JsError::syntax(spec.message.clone())
            } else {
                JsError::new(spec.message.clone())
            };
            if let Some(name) = &spec.name {
                error = error.with_name(name.clone());
            }
            error = error.with_stack(spec.stack.clone());
            for (key, value) in spec.props.iter().flatten() {
                error = error.with_prop(key.clone(), value.clone());
            }
            if let Some(cause) = &spec.cause {
                error = error.with_cause(build(cause));
            }
            error.into()
        }
        ThrownSpec::Value(value) => value.clone().into(),
    }
}

fn pin_prosopo_stacks(described: Value, placeholder: &str) -> Value {
    let Value::Object(mut object) = described else {
        return described;
    };
    if object.contains_key("code") {
        let stack: &Value = object.get("stack").expect("a ProsopoError has a stack");
        assert!(stack
            .as_str()
            .is_some_and(|stack| stack.starts_with("ProsopoError: ")));
        object.insert("stack".to_string(), Value::from(placeholder));
    }
    if let Some(cause) = object.remove("cause") {
        object.insert("cause".to_string(), pin_prosopo_stacks(cause, placeholder));
    }
    Value::Object(object)
}

fn text(value: &Value) -> String {
    serde_json::to_string(value).expect("serialises")
}

fn assert_snapshot(label: &str, error: &ProsopoError, expected: &Snapshot) {
    assert_eq!(ProsopoError::NAME, expected.name, "{label}");
    assert_eq!(error.code().as_str(), expected.code, "{label}");
    assert_eq!(error.error_site().as_str(), expected.error_site, "{label}");
    assert_eq!(error.error_id(), expected.error_id, "{label}");
    assert_eq!(error.message(), expected.message, "{label}");
    assert_eq!(error.status(), expected.status, "{label}");
    assert_eq!(error.is_public(), expected.is_public, "{label}");
    assert_eq!(
        text(&error.context().to_json()),
        expected.context,
        "{label}"
    );
    assert_eq!(text(&error.data().to_json()), expected.data, "{label}");
    assert_eq!(error.cause().is_some(), expected.has_cause, "{label}");
    assert_eq!(expected.own_keys, OWN_KEYS, "{label}");
    assert_eq!(text(&error.to_json()), expected.json, "{label}");
}

#[test]
fn equivalence_code_table_matches_the_ts() {
    let vectors: Vectors = vectors();
    let table: Vec<String> = ErrorCode::ALL
        .iter()
        .map(|code| code.as_str().to_string())
        .collect();
    let expected: Vec<String> = vectors.codes.iter().map(|code| code.code.clone()).collect();
    assert_eq!(table, expected);
    for vector in &vectors.codes {
        let definition = code(&vector.code).definition();
        assert_eq!(definition.message, vector.message, "{}", vector.code);
        assert_eq!(definition.status, vector.status, "{}", vector.code);
        assert_eq!(definition.public, vector.public, "{}", vector.code);
    }
    for vector in &vectors.error_codes {
        let actual: bool = vector.value.as_str().is_some_and(is_error_code);
        assert_eq!(actual, vector.is_error_code, "{}", vector.value);
    }
}

#[test]
fn equivalence_bounded_issues_match_the_ts() {
    for vector in vectors().bounded {
        let mut zod: Map<String, Value> = Map::new();
        zod.insert("name".to_string(), Value::from("ZodError"));
        zod.insert(
            "message".to_string(),
            Value::from(vector.input.message.clone()),
        );
        if let Some(issues) = &vector.input.issues {
            zod.insert("issues".to_string(), issues.clone());
        }
        let bounded = bounded_issues(&Thrown::Value(Value::Object(zod))).expect("a zod error");
        assert_eq!(
            text(&bounded.to_json()),
            text(&vector.output),
            "{}",
            vector.input.message
        );
    }
}

#[test]
fn equivalence_thrown_values_match_the_ts() {
    let vectors: Vectors = vectors();
    let filters: Vec<Vec<ErrorCode>> = vectors
        .code_filters
        .iter()
        .map(|codes| codes.iter().map(|name| code(name)).collect())
        .collect();
    for vector in &vectors.thrown {
        let label: &str = &vector.label;
        let thrown: Thrown = build(&vector.thrown);
        assert_eq!(
            is_prosopo_error(&thrown, &[]),
            vector.is_prosopo_error,
            "{label}"
        );
        let of: Vec<bool> = filters
            .iter()
            .map(|codes| is_prosopo_error(&thrown, codes))
            .collect();
        assert_eq!(of, vector.is_prosopo_error_of, "{label}");
        assert_eq!(is_zod_error(&thrown), vector.is_zod_error, "{label}");
        for converted in &vector.converted {
            let label: String = format!("{label} at {}", converted.site);
            let error: ProsopoError = to_prosopo_error(thrown.clone(), site(&converted.site));
            match &thrown {
                Thrown::Prosopo(original) => {
                    assert!(converted.same_object, "{label}");
                    assert_eq!(&error, original.as_ref(), "{label}");
                }
                _ => assert!(!converted.same_object, "{label}"),
            }
            assert_snapshot(&label, &error, &converted.error);
            assert_eq!(is_severe_error(&error), converted.severe, "{label}");
            let backend = to_public_error(&error, ErrorOrigin::Backend);
            let frontend = to_public_error(&error, ErrorOrigin::Frontend);
            assert_eq!(
                serde_json::to_string(&backend).unwrap(),
                converted.backend,
                "{label}"
            );
            assert_eq!(
                serde_json::to_string(&frontend).unwrap(),
                converted.frontend,
                "{label}"
            );
            let api = to_api_error(thrown.clone(), site(&converted.site));
            assert_eq!(api.status, converted.api.status, "{label}");
            assert_eq!(api.error, error, "{label}");
            assert_eq!(
                serde_json::to_string(&api.body).unwrap(),
                converted.api.body,
                "{label}"
            );
        }
        let described: Value =
            pin_prosopo_stacks(describe_error(&thrown).to_json(), &vectors.prosopo_stack);
        assert_eq!(text(&described), text(&vector.described), "{label}");
    }
}

#[test]
fn equivalence_cases_cover_what_matters() {
    let vectors: Vectors = vectors();
    assert_eq!(vectors.codes.len(), ErrorCode::ALL.len());
    assert!(vectors.thrown.len() > ErrorCode::ALL.len());
    let labels: Vec<&str> = vectors.thrown.iter().map(|v| v.label.as_str()).collect();
    for needed in [
        "zod error 20",
        "syntax error",
        "exposed 413",
        "unexposed 404",
        "cause chain 20",
        "errors in context and data",
        "integer-like keys",
        "array",
    ] {
        assert!(labels.contains(&needed), "{needed}");
    }
    assert!(vectors.error_codes.iter().any(|v| !v.is_error_code));
}
