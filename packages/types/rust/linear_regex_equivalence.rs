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

//! Replays linear-regex-vectors.json, written by generate-linear-regex.ts from V8's linear-time
//! engine under Node 24: which patterns compile, what each matches, the case folding, and what
//! the email rules schema says of each pattern.

use crate::linear_regex::{compile_linear_email_pattern, fold_regex_pattern_case, LinearRegex};
use crate::settings::email_spam_rules_schema;
use serde::Deserialize;
use serde_json::{json, Value};

const VECTORS: &str = include_str!("equivalence/linear-regex-vectors.json");

#[derive(Deserialize)]
struct Case {
    pattern: String,
    folded: String,
    linear: Option<String>,
    email: Option<String>,
}

#[derive(Deserialize)]
struct SchemaCase {
    pattern: String,
    issues: Option<Value>,
}

#[derive(Deserialize)]
struct Vectors {
    subjects: Vec<String>,
    patterns: Vec<Case>,
    fuzz: Vec<Case>,
    schema: Vec<SchemaCase>,
}

fn vectors() -> Vectors {
    serde_json::from_str(VECTORS).expect("linear-regex-vectors.json parses")
}

fn matches(regex: Option<LinearRegex>, subjects: &[String]) -> Option<String> {
    regex.map(|regex| subjects.iter().map(|subject| if regex.test(subject) { '1' } else { '0' }).collect())
}

fn differences(cases: &[Case], subjects: &[String]) -> Vec<String> {
    cases
        .iter()
        .flat_map(|case| {
            let mut out: Vec<String> = Vec::new();
            let folded: String = fold_regex_pattern_case(&case.pattern);
            if folded != case.folded {
                out.push(format!("{:?} folds to {folded:?}, TS {:?}", case.pattern, case.folded));
            }
            let linear: Option<String> = matches(LinearRegex::new(&case.pattern), subjects);
            if linear != case.linear {
                out.push(format!("{:?} on the linear engine: got {linear:?}, V8 {:?}", case.pattern, case.linear));
            }
            let email: Option<String> = matches(compile_linear_email_pattern(&case.pattern), subjects);
            if email != case.email {
                out.push(format!("{:?} as an email pattern: got {email:?}, TS {:?}", case.pattern, case.email));
            }
            out
        })
        .collect()
}

#[test]
fn compiles_and_matches_the_corpus_as_v8s_linear_engine_does() {
    let vectors: Vectors = vectors();
    let differ: Vec<String> = differences(&vectors.patterns, &vectors.subjects);
    assert!(differ.is_empty(), "{} differ:\n{}", differ.len(), differ.join("\n"));
}

#[test]
fn compiles_and_matches_random_patterns_as_v8s_linear_engine_does() {
    let vectors: Vectors = vectors();
    let differ: Vec<String> = differences(&vectors.fuzz, &vectors.subjects);
    assert!(differ.is_empty(), "{} of {} differ:\n{}", differ.len(), vectors.fuzz.len(), differ.iter().take(40).cloned().collect::<Vec<String>>().join("\n"));
}

#[test]
fn the_email_rules_schema_refuses_what_the_ts_refuses() {
    let vectors: Vectors = vectors();
    let schema = email_spam_rules_schema();
    let differ: Vec<String> = vectors
        .schema
        .iter()
        .filter_map(|case| {
            let issues: Option<Value> = schema.safe_parse(Some(&json!({ "enabled": true, "customRegexBlocklist": [case.pattern] }))).err().map(|issues| serde_json::to_value(issues).expect("JSON"));
            (issues != case.issues).then(|| format!("{:?}: got {issues:?}, TS {:?}", case.pattern, case.issues))
        })
        .collect();
    assert!(differ.is_empty(), "{} differ:\n{}", differ.len(), differ.join("\n"));
}

#[test]
fn a_pattern_that_backtracks_on_v8s_default_engine_answers_at_once() {
    let regex: LinearRegex = compile_linear_email_pattern("(a+)+$").expect("compiles");
    let started: std::time::Instant = std::time::Instant::now();
    assert!(!regex.test(&format!("{}!", "a".repeat(5000))));
    assert!(started.elapsed() < std::time::Duration::from_secs(1));
}
