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

//! Replays rust/equivalence/input-vectors.json, written by generate-input.ts on Node 24: the
//! input batch checks, path decoding, the c1–c4 streams rebuilt from a batch, and the widget
//! header normalisers.

use crate::bundle_headers::{
    integration_headers, normalise_bundle_origin, normalise_bundle_version,
    normalise_integration,
};
use crate::input_batch::{decode_path_json, is_input_batch, legacy_collectors, LegacyReadings};
use serde::Deserialize;
use serde_json::{json, Map, Value};

const VECTORS: &str = include_str!("equivalence/input-vectors.json");

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
struct Vectors {
    is_input_batch: Vec<IsBatchCase>,
    paths: Vec<PathCase>,
    legacy: Vec<LegacyCase>,
    bundle_versions: Vec<TextCase>,
    bundle_origins: Vec<TextCase>,
    integrations: Vec<IntegrationCase>,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct IsBatchCase {
    value: Value,
    result: bool,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct PathCase {
    path: Map<String, Value>,
    points: Vec<Value>,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct LegacyCase {
    batch: Value,
    readings: Map<String, Value>,
    collectors: Value,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct TextCase {
    value: Option<String>,
    result: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(deny_unknown_fields)]
struct IntegrationCase {
    value: Option<String>,
    result: Option<String>,
    headers: Map<String, Value>,
}

fn vectors() -> Vectors {
    serde_json::from_str(VECTORS).expect("input-vectors.json parses")
}

/// JSON equality with key order checked and numbers compared by value.
fn same_json(a: &Value, b: &Value) -> bool {
    match (a, b) {
        (Value::Number(a), Value::Number(b)) => a.as_f64() == b.as_f64(),
        (Value::Array(a), Value::Array(b)) => {
            a.len() == b.len() && a.iter().zip(b).all(|(a, b)| same_json(a, b))
        }
        (Value::Object(a), Value::Object(b)) => {
            a.len() == b.len()
                && a.iter()
                    .zip(b.iter())
                    .all(|((ka, va), (kb, vb))| ka == kb && same_json(va, vb))
        }
        (a, b) => a == b,
    }
}

#[test]
fn input_batches_are_recognised_as_the_ts_recognises_them() {
    for case in vectors().is_input_batch {
        assert_eq!(is_input_batch(&case.value), case.result, "{}", case.value);
    }
}

#[test]
fn paths_decode_as_the_ts_decodes_them() {
    let vectors: Vectors = vectors();
    assert!(vectors.paths.len() >= 50);
    for case in &vectors.paths {
        let points: Value = Value::Array(decode_path_json(&case.path));
        assert!(same_json(&points, &Value::Array(case.points.clone())), "{case:?}");
    }
}

#[test]
fn legacy_collectors_match_the_ts() {
    let vectors: Vectors = vectors();
    assert!(vectors.legacy.len() > 150);
    let mut failures: Vec<String> = Vec::new();
    for (index, case) in vectors.legacy.iter().enumerate() {
        let readings: LegacyReadings = LegacyReadings {
            p: case.readings.get("p").and_then(Value::as_f64),
            n: case.readings.get("n").and_then(Value::as_f64),
        };
        let collectors = legacy_collectors(&case.batch, readings);
        let actual: Value = json!({
            "collector1": collectors.collector1,
            "collector2": collectors.collector2,
            "collector3": collectors.collector3,
            "collector4": collectors.collector4,
        });
        if !same_json(&actual, &case.collectors) {
            failures.push(format!("case {index}: got {actual}\nTS gave {}", case.collectors));
        }
    }
    assert!(failures.is_empty(), "{} differ:\n{}", failures.len(), failures.join("\n"));
}

#[test]
fn widget_headers_normalise_as_the_ts_normalises_them() {
    let vectors: Vectors = vectors();
    for case in &vectors.bundle_versions {
        assert_eq!(normalise_bundle_version(case.value.as_deref()), case.result, "{case:?}");
    }
    for case in &vectors.bundle_origins {
        assert_eq!(normalise_bundle_origin(case.value.as_deref()), case.result, "{case:?}");
    }
    for case in &vectors.integrations {
        assert_eq!(normalise_integration(case.value.as_deref()), case.result, "{case:?}");
        let headers: Map<String, Value> = integration_headers(case.value.as_deref())
            .into_iter()
            .map(|(name, value)| (name.to_string(), Value::from(value)))
            .collect();
        assert_eq!(headers, case.headers, "{case:?}");
    }
}
