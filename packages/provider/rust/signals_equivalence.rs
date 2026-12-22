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

//! Replays the header-reading parts of rust/equivalence/pipeline-vectors.json, written by
//! generate-pipeline.ts: Node's base64 decoding, the JA4 of a ClientHello header, the
//! handshake timings, the raw TLS signals (the tcp-probe record included), and the keys the
//! admin and verify rate limits count under.
//! The app's answers are replayed in the cli crate, which builds the app from a config.

use crate::api::pipeline::{admin_rate_limit_key, verify_rate_limit_key};
use crate::api::signals::{get_handshake_timing, get_ja4, get_raw_tls_signals, node_base64_decode};
use http::{HeaderMap, HeaderName, HeaderValue};
use prosopo_api_router::AdminKey;
use prosopo_keyring::{get_pair, Secret};
use serde_json::Value;
use std::sync::Arc;

const VECTORS: &str = include_str!("equivalence/pipeline-vectors.json");

fn vectors() -> Value {
    serde_json::from_str(VECTORS).expect("pipeline-vectors.json parses")
}

/// The headers as Node would have received them: each character one byte.
fn headers(value: &Value) -> HeaderMap {
    let mut map: HeaderMap = HeaderMap::new();
    for (name, value) in value.as_object().expect("headers") {
        let Some(text) = value.as_str() else {
            continue;
        };
        let bytes: Vec<u8> = text.chars().map(|c| c as u8).collect();
        map.insert(HeaderName::from_bytes(name.as_bytes()).expect("a name"), HeaderValue::from_bytes(&bytes).expect("a value"));
    }
    map
}

/// JSON equality with numbers compared as the JS numbers they are.
fn same(a: &Value, b: &Value) -> bool {
    match (a, b) {
        (Value::Number(a), Value::Number(b)) => a.as_f64() == b.as_f64(),
        (Value::Array(a), Value::Array(b)) => a.len() == b.len() && a.iter().zip(b).all(|(a, b)| same(a, b)),
        (Value::Object(a), Value::Object(b)) => a.len() == b.len() && a.iter().all(|(key, value)| b.get(key).is_some_and(|other| same(value, other))),
        (a, b) => a == b,
    }
}

/// `JSON.stringify` drops absent fields and writes a non-finite number as null.
fn as_json<T: serde::Serialize>(value: &T) -> Value {
    serde_json::to_value(value).expect("serialises")
}

#[test]
fn base64_is_decoded_as_node_decodes_it() {
    for case in vectors()["base64"].as_array().expect("base64") {
        let text: &str = case["text"].as_str().expect("text");
        assert_eq!(hex::encode(node_base64_decode(text)), case["hex"].as_str().expect("hex"), "{text:?}");
    }
}

#[test]
fn ja4_is_read_as_the_ts_reads_it() {
    for case in vectors()["ja4"].as_array().expect("ja4") {
        assert_eq!(get_ja4(&headers(&case["headers"]), Some("production")), case["ja4"].as_str().expect("a ja4"), "{case}");
    }
}

#[test]
fn handshake_timings_are_read_as_the_ts_reads_them() {
    for case in vectors()["timing"].as_array().expect("timing") {
        let actual: Value = as_json(&get_handshake_timing(&headers(&case["headers"])));
        assert!(same(&actual, &case["timing"]), "{case}: {actual}");
    }
}

#[test]
fn raw_tls_signals_are_read_as_the_ts_reads_them() {
    let cases: Vec<Value> = vectors()["rawTls"].as_array().expect("raw TLS").clone();
    assert!(cases.len() > 400);
    for case in cases {
        let actual: Value = get_raw_tls_signals(&headers(&case["headers"])).to_json();
        assert!(same(&actual, &case["signals"]), "{case}: {actual}");
    }
}

#[test]
fn the_admin_limit_keys_on_a_subject_only_once_an_admin_key_signed_it() {
    let vectors: Value = vectors();
    let pair = |secret: &str| Arc::new(get_pair(Some(Secret::Text(secret)), None, None, None).expect("a pair")) as Arc<dyn AdminKey>;
    let keys: Vec<Arc<dyn AdminKey>> = vec![pair("//Bob"), pair(vectors["mnemonic"].as_str().expect("a mnemonic"))];
    let cases: &Vec<Value> = vectors["adminKeys"].as_array().expect("admin keys");
    assert!(cases.iter().any(|case| case["key"].as_str().is_some_and(|key| key.starts_with("admin:"))));
    for case in cases {
        let mut map: HeaderMap = HeaderMap::new();
        if let Some(authorization) = case["authorization"].as_str() {
            map.insert("authorization", HeaderValue::from_str(authorization).expect("a header"));
        }
        assert_eq!(admin_rate_limit_key(&map, &keys, case["ip"].as_str().unwrap_or_default()), case["key"].as_str().expect("a key"), "{case}");
    }
}

#[test]
fn the_verify_limit_keys_on_a_site_only_once_its_signature_checks_out() {
    let vectors: Value = vectors();
    let cases: &Vec<Value> = vectors["verifyKeys"].as_array().expect("verify keys");
    assert!(cases.iter().any(|case| case["key"].as_str().is_some_and(|key| key.starts_with("site:"))));
    for case in cases {
        assert_eq!(verify_rate_limit_key(&case["body"], case["ip"].as_str().unwrap_or_default()), case["key"].as_str().expect("a key"), "{case}");
    }
}
