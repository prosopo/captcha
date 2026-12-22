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

//! The TS `redactSecrets` replacer that `NativeLogger` passes to `JSON.stringify`.

use regex::{Captures, Regex};
use serde_json::Value;
use std::sync::LazyLock;

pub const REDACTED: &str = "[redacted]";

// The TS regexes carry the `i` flag without `u`, so case folding is ASCII only: the Kelvin
// sign does not match `k`, nor long s `s`. `(?i-u)` reproduces that.
static SECRET_KEY: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(
        r"(?i-u)pass(word|phrase)|secret|mnemonic|private_?key|api_?key|access_?key|keystore|authorization|cookie",
    )
    .expect("SECRET_KEY compiles")
});

// JS `\s` (WhiteSpace plus LineTerminator) and JS's ASCII-only `\b`, spelt out because Rust's
// Unicode `\s` includes U+0085 and excludes U+FEFF.
const JS_SPACE: &str = r"\t\n\x0B\x0C\r \x{A0}\x{1680}\x{2000}-\x{200A}\x{2028}\x{2029}\x{202F}\x{205F}\x{3000}\x{FEFF}";

static URL_CREDENTIALS: LazyLock<Regex> = LazyLock::new(|| {
    Regex::new(&format!(
        r"((?-u:\b)[a-zA-Z][a-zA-Z0-9+.-]*://[^{JS_SPACE}/:@]*:)[^{JS_SPACE}/@]+@"
    ))
    .expect("URL_CREDENTIALS compiles")
});

/// The TS `redactSecrets(key, value)`: a non-empty value under a credential-named key becomes
/// `[redacted]`, and a string has the password of any connection string in it masked.
pub fn redact_secrets(key: &str, value: Value) -> Value {
    let empty = matches!(&value, Value::Null) || matches!(&value, Value::String(s) if s.is_empty());
    if !empty && SECRET_KEY.is_match(key) {
        return Value::String(REDACTED.to_string());
    }
    match value {
        Value::String(s) => Value::String(mask_url_credentials(&s)),
        other => other,
    }
}

fn mask_url_credentials(s: &str) -> String {
    URL_CREDENTIALS
        .replace_all(s, |caps: &Captures<'_>| format!("{}{REDACTED}@", &caps[1]))
        .into_owned()
}

/// What `JSON.stringify(value, redactSecrets)` writes: the replacer runs on a holder's value
/// before its children, so a redacted object's contents are never visited. Array elements are
/// keyed by their index, as in JS.
pub fn redact_tree(key: &str, value: Value) -> Value {
    match redact_secrets(key, value) {
        Value::Object(map) => Value::Object(
            map.into_iter()
                .map(|(k, v)| {
                    let redacted = redact_tree(&k, v);
                    (k, redacted)
                })
                .collect(),
        ),
        Value::Array(items) => Value::Array(
            items
                .into_iter()
                .enumerate()
                .map(|(i, v)| redact_tree(&i.to_string(), v))
                .collect(),
        ),
        other => other,
    }
}
