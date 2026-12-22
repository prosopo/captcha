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

// Ported from src/tests/signatureBase.test.ts

use crate::signature_base::{build_signature_base, SignatureBaseInput};
use crate::structured_fields::{parse_signature_input, CoveredComponent};

fn covered_by(params: &str) -> Vec<CoveredComponent> {
    parse_signature_input(&format!("sig1={params}"))
        .map(|entry| entry.covered_components)
        .unwrap_or_default()
}

fn values() -> SignatureBaseInput {
    SignatureBaseInput {
        authority: "example.com".into(),
        method: "POST".into(),
        target_uri: "https://example.com/v1/thing".into(),
        path: "/v1/thing".into(),
        signature_agent: "\"https://chatgpt.com\"".into(),
    }
}

#[test]
fn builds_the_rfc_9421_base_for_authority_and_signature_agent() {
    let params: &str = "(\"@authority\" \"signature-agent\");created=1735689600;expires=1735693200;keyid=\"abc\";alg=\"ed25519\";tag=\"web-bot-auth\"";
    let base: String = build_signature_base(&covered_by(params), &values(), params).expect("base");
    assert_eq!(
        base,
        [
            "\"@authority\": example.com".to_string(),
            "\"signature-agent\": \"https://chatgpt.com\"".to_string(),
            format!("\"@signature-params\": {params}"),
        ]
        .join("\n")
    );
}

#[test]
fn includes_method_target_uri_and_path() {
    let params: &str = "(\"@target-uri\" \"@method\" \"@path\");keyid=\"k\"";
    let base: String = build_signature_base(&covered_by(params), &values(), params).expect("base");
    assert_eq!(
        base,
        [
            "\"@target-uri\": https://example.com/v1/thing".to_string(),
            "\"@method\": POST".to_string(),
            "\"@path\": /v1/thing".to_string(),
            format!("\"@signature-params\": {params}"),
        ]
        .join("\n")
    );
}

#[test]
fn preserves_the_covered_component_order_the_signer_chose() {
    let params: &str = "(\"signature-agent\" \"@authority\");keyid=\"k\"";
    let base: String = build_signature_base(
        &covered_by(params),
        &SignatureBaseInput {
            signature_agent: "g=\"https://agent.bot.goog\"".into(),
            ..values()
        },
        params,
    )
    .expect("base");
    assert_eq!(
        base.split('\n').next(),
        Some("\"signature-agent\": g=\"https://agent.bot.goog\"")
    );
}

#[test]
fn covers_only_the_keyed_member_of_a_dictionary_signature_agent() {
    let params: &str = "(\"signature-agent\";key=\"g\");keyid=\"k\"";
    let base: String = build_signature_base(
        &covered_by(params),
        &SignatureBaseInput {
            signature_agent: "a=\"https://other.example\", g=\"https://agent.bot.goog\"".into(),
            ..values()
        },
        params,
    )
    .expect("base");
    assert_eq!(
        base.split('\n').next(),
        Some("\"signature-agent\";key=\"g\": \"https://agent.bot.goog\"")
    );
}

#[test]
fn errors_when_the_keyed_member_is_missing() {
    let params: &str = "(\"signature-agent\";key=\"x\");keyid=\"k\"";
    let err = build_signature_base(&covered_by(params), &values(), params).expect_err("missing");
    assert!(err.to_string().contains("no member \"x\""));
}

#[test]
fn errors_on_an_unsupported_covered_component() {
    let params: &str = "(\"@query\");keyid=\"k\"";
    let err =
        build_signature_base(&covered_by(params), &values(), params).expect_err("unsupported");
    assert!(err.to_string().contains("unsupported covered component"));
}
