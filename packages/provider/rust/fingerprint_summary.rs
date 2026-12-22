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

//! `summariseFingerprintProof` (@prosopo/fingerprint summary.ts, with proof.ts's
//! `verifyFingerprintProofStructure` and merkle.ts's `verifyMerkleProof`): the fields of a
//! widget's fingerprint proof worth storing on its session. The proof is the client's JSON, so
//! the JavaScript semantics it is read with are kept: `indexOf` on an array or a string,
//! `at`'s wrapping index, `Array#join` in the pair hash and `JSON.stringify` in the leaves.

use prosopo_util_crypto::js::{json_parse, json_stringify, JoinValue, JsonValue};
use prosopo_util_crypto::{hex_hash, hex_hash_array};
use serde_json::{Map, Value};

const FINGERPRINT_PROOF_VERSION: f64 = 1.0;

const GROUP_KEYS: [&str; 6] = ["cookiesEnabled", "sessionStorage", "localStorage", "timezone", "languages", "architecture"];

/// A TypeError the TS would throw out of `summariseFingerprintProof`.
#[derive(Debug, Clone, PartialEq)]
pub struct Thrown(pub String);

fn utf16_len(text: &str) -> usize {
    text.encode_utf16().count()
}

fn container_len(value: &JsonValue) -> Option<usize> {
    match value {
        JsonValue::Array(items) => Some(items.len()),
        JsonValue::String(text) => Some(utf16_len(text)),
        _ => None,
    }
}

/// `at(items, index)` from @prosopo/util: an index past the end wraps; an empty or non-indexable
/// value throws.
fn at(items: &JsonValue, index: usize) -> Option<JsonValue> {
    let length: usize = container_len(items).filter(|length| *length > 0)?;
    let index: usize = index % length;
    match items {
        JsonValue::Array(values) => values.get(index).cloned(),
        JsonValue::String(text) => text.encode_utf16().nth(index).map(|unit| JsonValue::String(String::from_utf16_lossy(&[unit]))),
        _ => None,
    }
}

/// `container.indexOf(needle) !== -1`; `None` where the TS would throw.
fn contains(container: &JsonValue, needle: &str) -> Option<bool> {
    match container {
        JsonValue::Array(values) => Some(values.iter().any(|value| value.as_str() == Some(needle))),
        JsonValue::String(text) => Some(text.contains(needle)),
        _ => None,
    }
}

fn join_value(value: &JsonValue) -> JoinValue {
    match value {
        JsonValue::Null => JoinValue::Nullish,
        JsonValue::Bool(flag) => JoinValue::Bool(*flag),
        JsonValue::Number(number) => JoinValue::Number(*number),
        JsonValue::String(text) => JoinValue::String(text.clone()),
        JsonValue::Array(items) => JoinValue::Array(items.iter().map(join_value).collect()),
        JsonValue::Object(_) => JoinValue::String("[object Object]".to_string()),
    }
}

fn hash_merkle_pair(left: &JsonValue, right: &JsonValue) -> Option<String> {
    hex_hash_array(&[join_value(left), join_value(right)]).ok()
}

/// `verifyMerkleProof`, whose `try` turns every throw into `false`.
fn verify_merkle_proof(leaf_hash: &str, proof: Option<&JsonValue>) -> bool {
    let check = || -> Option<bool> {
        let JsonValue::Array(layers) = proof? else {
            return Some(false);
        };
        let Some(first) = layers.first() else {
            return Some(false);
        };
        if !contains(first, leaf_hash)? {
            return Some(false);
        }
        if layers.len() == 1 {
            return Some(at(first, 0)?.as_str() == Some(leaf_hash));
        }
        let root: JsonValue = at(&at(proof?, layers.len() - 1)?, 0)?;
        let mut hash: String = leaf_hash.to_string();
        for index in 0..layers.len() - 1 {
            let layer: &JsonValue = &layers[index];
            if !contains(layer, &hash)? {
                return Some(false);
            }
            hash = hash_merkle_pair(&at(layer, 0)?, &at(layer, 1)?)?;
            if !contains(&layers[index + 1], &hash)? {
                return Some(false);
            }
        }
        Some(root.as_str() == Some(hash.as_str()))
    };
    check().unwrap_or(false)
}

/// JavaScript truthiness of a parsed JSON value.
fn truthy(value: Option<&JsonValue>) -> bool {
    match value {
        None | Some(JsonValue::Null) => false,
        Some(JsonValue::Bool(flag)) => *flag,
        Some(JsonValue::Number(number)) => *number != 0.0 && !number.is_nan(),
        Some(JsonValue::String(text)) => !text.is_empty(),
        Some(JsonValue::Array(_)) | Some(JsonValue::Object(_)) => true,
    }
}

fn property<'a>(value: &'a JsonValue, key: &str) -> Option<&'a JsonValue> {
    value.get(key)
}

fn escape_key(key: &str) -> String {
    let mut out: String = String::with_capacity(key.len());
    for character in key.chars() {
        if matches!(character, ':' | '|' | '\\') {
            out.push('\\');
        }
        out.push(character);
    }
    out
}

/// `disclosureLeafContent`, which throws for a disclosure that is `null` or has no string key.
fn disclosure_leaf_content(disclosure: &JsonValue) -> Result<String, Thrown> {
    if matches!(disclosure, JsonValue::Null) {
        return Err(Thrown("Cannot read properties of null (reading 'error')".to_string()));
    }
    let serialized: String = if truthy(property(disclosure, "error")) {
        "error".to_string()
    } else {
        property(disclosure, "value").map_or_else(|| "undefined".to_string(), json_stringify)
    };
    match property(disclosure, "key") {
        Some(JsonValue::String(key)) => Ok(format!("{}:{serialized}", escape_key(key))),
        _ => Err(Thrown("key.replace is not a function".to_string())),
    }
}

/// `verifyFingerprintProofStructure`.
fn verify_fingerprint_proof_structure(proof: &JsonValue, root: &str, disclosures: &[JsonValue]) -> Result<bool, Thrown> {
    if property(proof, "v").and_then(JsonValue::as_f64) != Some(FINGERPRINT_PROOF_VERSION) || disclosures.is_empty() {
        return Ok(false);
    }
    for disclosure in disclosures {
        let content: String = disclosure_leaf_content(disclosure)?;
        let leaf_hash: String = hex_hash(content.as_str(), None).map_err(|error| Thrown(error.to_string()))?;
        let merkle_proof: Option<&JsonValue> = property(disclosure, "proof");
        if !verify_merkle_proof(&leaf_hash, merkle_proof) {
            return Ok(false);
        }
        let root_layer: Option<JsonValue> = merkle_proof.and_then(|merkle_proof| match merkle_proof {
            JsonValue::Array(layers) => layers.last().cloned(),
            _ => None,
        });
        let first: Option<JsonValue> = root_layer.as_ref().and_then(|layer| match layer {
            JsonValue::Array(values) => values.first().cloned(),
            JsonValue::String(text) => text.encode_utf16().next().map(|unit| JsonValue::String(String::from_utf16_lossy(&[unit]))),
            _ => None,
        });
        if first.as_ref().and_then(JsonValue::as_str) != Some(root) {
            return Ok(false);
        }
    }
    Ok(true)
}

fn finite(value: Option<&JsonValue>) -> Option<f64> {
    value.and_then(JsonValue::as_f64).filter(|number| number.is_finite())
}

fn number_json(number: f64) -> Value {
    if number.fract() == 0.0 && number.abs() < 9_007_199_254_740_992.0 && !(number == 0.0 && number.is_sign_negative()) {
        Value::from(number as i64)
    } else {
        serde_json::Number::from_f64(number).map_or(Value::Null, Value::Number)
    }
}

/// `summariseFingerprintProof`: the stored summary, `None` when the proof is absent, unparseable
/// or fails verification, and the TS's throw for a proof it cannot read.
pub fn summarise_fingerprint_proof(encoded: Option<&str>) -> Result<Option<Map<String, Value>>, Thrown> {
    let Some(encoded) = encoded.filter(|encoded| !encoded.is_empty()) else {
        return Ok(None);
    };
    let Ok(proof) = json_parse(encoded) else {
        return Ok(None);
    };
    if !matches!(proof, JsonValue::Object(_) | JsonValue::Array(_)) {
        return Ok(None);
    }
    let Some(JsonValue::String(root)) = property(&proof, "root") else {
        return Ok(None);
    };
    let Some(JsonValue::Array(disclosures)) = property(&proof, "disclosures") else {
        return Ok(None);
    };
    if !verify_fingerprint_proof_structure(&proof, root, disclosures)? {
        return Ok(None);
    }

    let mut by_key: Vec<(String, Option<JsonValue>)> = Vec::new();
    for disclosure in disclosures {
        if truthy(property(disclosure, "error")) {
            continue;
        }
        let Some(JsonValue::String(key)) = property(disclosure, "key") else {
            continue;
        };
        let value: Option<JsonValue> = property(disclosure, "value").cloned();
        match by_key.iter_mut().find(|(known, _)| known == key) {
            Some(entry) => entry.1 = value,
            None => by_key.push((key.clone(), value)),
        }
    }
    let get = |key: &str| -> Option<&JsonValue> { by_key.iter().find(|(known, _)| known == key).and_then(|(_, value)| value.as_ref()) };

    let group_input: String = GROUP_KEYS
        .iter()
        .map(|key| format!("{key}:{}", get(key).map_or_else(|| "null".to_string(), json_stringify)))
        .collect::<Vec<String>>()
        .join("|");

    let mut disclosed: Map<String, Value> = Map::new();
    if let Some(JsonValue::String(timezone)) = get("timezone") {
        disclosed.insert("timezone".to_string(), Value::String(timezone.clone()));
    }
    if let Some(languages) = get("languages") {
        disclosed.insert("languages".to_string(), Value::String(json_stringify(languages)));
    }
    if let Some(architecture) = finite(get("architecture")) {
        disclosed.insert("architecture".to_string(), number_json(architecture));
    }
    for key in ["cookiesEnabled", "sessionStorage", "localStorage"] {
        if let Some(JsonValue::Bool(flag)) = get(key) {
            disclosed.insert(key.to_string(), Value::Bool(*flag));
        }
    }

    let mut summary: Map<String, Value> = Map::new();
    summary.insert("root".to_string(), Value::String(root.clone()));
    summary.insert("groupHash".to_string(), Value::String(hex_hash(group_input.as_str(), None).map_err(|error| Thrown(error.to_string()))?));
    if let Some(JsonValue::String(bucket)) = get("deviceBucket").filter(|bucket| bucket.as_str().is_some_and(|bucket| !bucket.is_empty())) {
        summary.insert("bucketId".to_string(), Value::String(bucket.clone()));
    }
    if let Some(color_depth) = finite(get("colorDepth")) {
        summary.insert("colorDepth".to_string(), number_json(color_depth));
    }
    if let Some(concurrency) = finite(get("hardwareConcurrency")) {
        summary.insert("hardwareConcurrency".to_string(), number_json(concurrency));
    }
    if !disclosed.is_empty() {
        summary.insert("disclosed".to_string(), Value::Object(disclosed));
    }
    Ok(Some(summary))
}

/// fingerprint summary.test.ts, and generate-fingerprint-summary.ts's proofs.
#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn equivalence_summarises_proofs_as_the_ts_does() {
        let vectors: Value = serde_json::from_str(include_str!("equivalence/fingerprint-summary-vectors.json")).expect("parses");
        let cases: &Vec<Value> = vectors["cases"].as_array().expect("cases");
        let mut failures: Vec<String> = Vec::new();
        for (index, case) in cases.iter().enumerate() {
            let encoded: Option<&str> = case["encoded"].as_str();
            let actual: Value = match summarise_fingerprint_proof(encoded) {
                Ok(Some(summary)) => serde_json::json!({ "summary": summary }),
                Ok(None) => serde_json::json!({ "none": true }),
                Err(_) => serde_json::json!({ "throws": "TypeError" }),
            };
            let mut expected: Map<String, Value> = case.as_object().expect("a case").clone();
            expected.remove("encoded");
            if actual != Value::Object(expected.clone()) {
                failures.push(format!("case {index}: expected {} got {}", Value::Object(expected), actual));
            }
        }
        assert!(failures.is_empty(), "{} of {} differ:\n{}", failures.len(), cases.len(), failures.iter().take(5).map(|f| f.chars().take(600).collect::<String>()).collect::<Vec<_>>().join("\n"));
    }

    #[test]
    fn absent_and_unparseable_proofs_store_nothing() {
        assert_eq!(summarise_fingerprint_proof(None), Ok(None));
        assert_eq!(summarise_fingerprint_proof(Some("")), Ok(None));
        assert_eq!(summarise_fingerprint_proof(Some("{")), Ok(None));
    }
}
