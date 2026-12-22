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

//! Ports of the TS test files, one module each. In the token tests
//! `ProcaptchaOutputSchema.safeParse` is serde deserialisation.

use crate::scale::Writer;
use crate::{
    decode_procaptcha_output, encode_procaptcha_output, is_procaptcha_token,
    procaptcha_token_codec_v1_enc, CaptchaType, OutputSignatures, ProcaptchaOutput, SignatureTypes,
    TokenDecodeError,
};
use prosopo_util_crypto::u8a::u8a_to_hex;
use serde_json::{json, Value};

fn minimal() -> ProcaptchaOutput {
    ProcaptchaOutput {
        commitment_id: None,
        provider_url: None,
        dapp: "5C7bfXYwachNuvmasEFtWi9BMS41uBvo6KpYHVSQmad4nWzw".to_string(),
        user: "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY".to_string(),
        challenge: None,
        nonce: None,
        timestamp: "1700000000000".to_string(),
        signature: OutputSignatures::default(),
        captcha_type: None,
    }
}

fn signature_types(
    challenge: Option<&str>,
    request_hash: Option<&str>,
    timestamp: Option<&str>,
) -> SignatureTypes {
    SignatureTypes {
        challenge: challenge.map(str::to_string),
        request_hash: request_hash.map(str::to_string),
        timestamp: timestamp.map(str::to_string),
    }
}

fn full() -> ProcaptchaOutput {
    ProcaptchaOutput {
        commitment_id: Some("0xcommitment".to_string()),
        provider_url: Some("https://provider.example".to_string()),
        challenge: Some("a___b___c".to_string()),
        nonce: Some(42),
        captcha_type: Some(CaptchaType::Pow),
        signature: OutputSignatures {
            provider: signature_types(Some("pc"), Some("pr"), None),
            user: signature_types(None, Some("ur"), Some("ut")),
        },
        ..minimal()
    }
}

fn round_trip(output: &ProcaptchaOutput) -> ProcaptchaOutput {
    decode_procaptcha_output(&encode_procaptcha_output(output)).expect("decodes")
}

mod procaptcha_token_spec {
    use super::*;

    #[test]
    fn accepts_a_hex_string() {
        assert!(is_procaptcha_token("0xabc"));
    }

    #[test]
    fn rejects_a_string_with_no_hex_prefix() {
        assert!(!is_procaptcha_token("abc"));
    }

    #[test]
    fn rejects_an_empty_string() {
        assert!(!is_procaptcha_token(""));
    }
}

mod encode {
    use super::*;

    #[test]
    fn produces_a_hex_token() {
        let token: String = encode_procaptcha_output(&minimal());
        assert!(token.starts_with("0x"));
        assert!(token[2..]
            .bytes()
            .all(|b| matches!(b, b'0'..=b'9' | b'a'..=b'f')));
        assert!(token.len() > 2);
    }

    #[test]
    fn is_deterministic() {
        assert_eq!(
            encode_procaptcha_output(&full()),
            encode_procaptcha_output(&full())
        );
    }

    #[test]
    fn produces_different_tokens_for_different_outputs() {
        assert_ne!(
            encode_procaptcha_output(&minimal()),
            encode_procaptcha_output(&full())
        );
    }

    #[test]
    fn encodes_an_absent_optional_field_as_none_not_as_an_empty_string() {
        let with_empty: ProcaptchaOutput = ProcaptchaOutput {
            signature: OutputSignatures {
                provider: signature_types(Some(""), None, None),
                user: SignatureTypes::default(),
            },
            ..minimal()
        };
        assert_eq!(
            encode_procaptcha_output(&with_empty),
            encode_procaptcha_output(&minimal())
        );
    }

    #[test]
    fn drops_fields_the_codec_does_not_model() {
        let mut with_extra: Value = serde_json::to_value(minimal()).expect("serialises");
        with_extra["extra"] = json!("ignored");
        let parsed: ProcaptchaOutput = serde_json::from_value(with_extra).expect("parses");
        assert_eq!(round_trip(&parsed), minimal());
    }
}

mod decode {
    use super::*;

    #[test]
    fn round_trips_a_minimal_output() {
        assert_eq!(round_trip(&minimal()), minimal());
    }

    #[test]
    fn round_trips_every_optional_field() {
        assert_eq!(round_trip(&full()), full());
    }

    #[test]
    fn round_trips_a_zero_nonce() {
        let output: ProcaptchaOutput = ProcaptchaOutput {
            nonce: Some(0),
            ..minimal()
        };
        assert_eq!(round_trip(&output), output);
    }

    #[test]
    fn round_trips_each_captcha_type() {
        for captcha_type in CaptchaType::ALL {
            let output: ProcaptchaOutput = ProcaptchaOutput {
                captcha_type: Some(captcha_type),
                ..minimal()
            };
            assert_eq!(round_trip(&output).captcha_type, Some(captcha_type));
        }
    }

    #[test]
    fn round_trips_unicode_in_a_string_field() {
        let output: ProcaptchaOutput = ProcaptchaOutput {
            challenge: Some("日本語 ✅".to_string()),
            ..minimal()
        };
        assert_eq!(round_trip(&output), output);
    }

    #[test]
    fn falls_back_to_the_v1_layout_for_a_legacy_token() {
        assert_eq!(
            decode_procaptcha_output(&procaptcha_token_codec_v1_enc(&minimal())),
            Ok(minimal())
        );
    }

    #[test]
    fn leaves_captcha_type_undefined_on_a_legacy_token() {
        let legacy: ProcaptchaOutput = ProcaptchaOutput {
            commitment_id: Some("c".to_string()),
            provider_url: Some("u".to_string()),
            challenge: Some("ch".to_string()),
            nonce: Some(1),
            signature: OutputSignatures {
                provider: signature_types(Some("pc"), Some("pr"), None),
                user: signature_types(None, Some("ur"), Some("ut")),
            },
            ..minimal()
        };
        let decoded: ProcaptchaOutput =
            decode_procaptcha_output(&procaptcha_token_codec_v1_enc(&legacy)).expect("decodes");
        assert_eq!(decoded.captcha_type, None);
    }

    #[test]
    fn throws_for_a_token_that_decodes_under_neither_layout() {
        assert_eq!(
            decode_procaptcha_output("0x00"),
            Err(TokenDecodeError::Malformed)
        );
    }

    #[test]
    fn throws_for_an_empty_token() {
        assert_eq!(
            decode_procaptcha_output("0x"),
            Err(TokenDecodeError::Malformed)
        );
    }

    #[test]
    fn surfaces_a_schema_failure_rather_than_silently_falling_back() {
        let mut writer: Writer = Writer::default();
        writer.option(None::<&str>, Writer::str);
        writer.option(None::<&str>, Writer::str);
        writer.str(&minimal().dapp);
        writer.str(&minimal().user);
        writer.option(None::<&str>, Writer::str);
        writer.option(None::<u32>, Writer::u32);
        writer.str(&minimal().timestamp);
        for _ in 0..4 {
            writer.option(None::<&str>, Writer::str);
        }
        writer.option(Some("not-a-captcha-type"), Writer::str);
        let token: String = u8a_to_hex(&writer.into_bytes());
        assert!(matches!(
            decode_procaptcha_output(&token),
            Err(TokenDecodeError::UnknownCaptchaType(_))
        ));
    }
}

mod procaptcha_output_schema {
    use super::*;

    fn parses(value: Value) -> bool {
        serde_json::from_value::<ProcaptchaOutput>(value).is_ok()
    }

    fn minimal_json() -> Value {
        serde_json::to_value(minimal()).expect("serialises")
    }

    fn without(field: &str) -> Value {
        let mut value: Value = minimal_json();
        value.as_object_mut().expect("object").remove(field);
        value
    }

    fn with(field: &str, field_value: Value) -> Value {
        let mut value: Value = minimal_json();
        value[field] = field_value;
        value
    }

    #[test]
    fn accepts_the_minimal_shape() {
        assert!(parses(minimal_json()));
    }

    #[test]
    fn requires_the_dapp_account() {
        assert!(!parses(without("dapp")));
    }

    #[test]
    fn requires_the_user_account() {
        assert!(!parses(without("user")));
    }

    #[test]
    fn requires_the_timestamp() {
        assert!(!parses(without("timestamp")));
    }

    #[test]
    fn requires_the_signature_envelope() {
        assert!(!parses(without("signature")));
    }

    #[test]
    fn requires_the_timestamp_to_be_a_string_not_a_number() {
        assert!(!parses(with("timestamp", json!(1))));
    }

    #[test]
    fn requires_the_nonce_to_be_a_number_not_a_string() {
        assert!(!parses(with("nonce", json!("1"))));
    }

    #[test]
    fn rejects_an_unknown_captcha_type() {
        assert!(!parses(with("captchaType", json!("nope"))));
    }
}

/// Port of src/api/sanitise.test.ts.
mod sanitise {
    use crate::{bounded_array, bounded_string, safe_line, safe_text, InputLimits};
    use prosopo_api_route::schema::{number, Data};
    use serde_json::{json, Map, Value};

    fn accepts(schema: &prosopo_api_route::schema::Schema, value: Value) -> bool {
        schema.safe_parse(Some(&value)).is_ok()
    }

    fn issues(schema: &prosopo_api_route::schema::Schema, value: Value) -> Vec<Map<String, Value>> {
        schema.safe_parse(Some(&value)).expect_err("rejected")
    }

    #[test]
    fn orders_the_limits_from_identifier_sized_up_to_token_sized() {
        const {
            assert!(InputLimits::ID < InputLimits::EMAIL);
            assert!(InputLimits::EMAIL < InputLimits::URL);
            assert!(InputLimits::URL < InputLimits::TEXT);
            assert!(InputLimits::TEXT < InputLimits::LONG_TEXT);
            assert!(InputLimits::LONG_TEXT < InputLimits::TOKEN);
        }
    }

    #[test]
    fn keeps_every_limit_positive() {
        for (_, limit) in InputLimits::ENTRIES {
            assert!(limit > 0);
        }
    }

    #[test]
    fn bounded_string_accepts_an_empty_string() {
        assert!(accepts(&bounded_string(InputLimits::TEXT), json!("")));
    }

    #[test]
    fn bounded_string_accepts_a_string_at_the_limit() {
        assert!(accepts(&bounded_string(4), json!("abcd")));
    }

    #[test]
    fn bounded_string_rejects_a_string_one_over_the_limit() {
        assert!(!accepts(&bounded_string(4), json!("abcde")));
    }

    #[test]
    fn bounded_string_defaults_to_the_text_limit() {
        let schema = bounded_string(InputLimits::TEXT);
        assert!(accepts(&schema, json!("a".repeat(InputLimits::TEXT))));
        assert!(!accepts(&schema, json!("a".repeat(InputLimits::TEXT + 1))));
    }

    #[test]
    fn bounded_string_does_not_police_the_character_set() {
        assert!(accepts(
            &bounded_string(InputLimits::TEXT),
            json!("a\u{0}b")
        ));
    }

    #[test]
    fn bounded_string_rejects_a_non_string() {
        let schema = bounded_string(InputLimits::TEXT);
        assert!(!accepts(&schema, json!(1)));
        assert!(!accepts(&schema, json!({ "$gt": "" })));
    }

    #[test]
    fn bounded_string_stays_chainable() {
        assert!(!accepts(&bounded_string(4).min(2.0), json!("a")));
    }

    #[test]
    fn safe_text_accepts_ordinary_text() {
        assert!(accepts(&safe_text(InputLimits::TEXT), json!("hello world")));
    }

    #[test]
    fn safe_text_accepts_tabs_and_line_breaks() {
        assert!(accepts(
            &safe_text(InputLimits::TEXT),
            json!("a\tb\nc\r\nd")
        ));
    }

    #[test]
    fn safe_text_rejects_control_characters() {
        for value in [
            "a\u{0}b", "a\u{8}b", "a\u{b}b", "a\u{c}b", "a\u{e}b", "a\u{1b}b", "a\u{7f}b",
        ] {
            assert!(
                !accepts(&safe_text(InputLimits::TEXT), json!(value)),
                "{value:?}"
            );
        }
    }

    #[test]
    fn safe_text_accepts_c1_characters() {
        assert!(accepts(&safe_text(InputLimits::TEXT), json!("a\u{85}b")));
    }

    #[test]
    fn safe_text_accepts_non_latin_text_and_emoji() {
        assert!(accepts(
            &safe_text(InputLimits::TEXT),
            json!("日本語 — ok ✅")
        ));
    }

    #[test]
    fn safe_text_enforces_its_length_limit() {
        assert!(!accepts(&safe_text(3), json!("abcd")));
    }

    #[test]
    fn safe_text_reports_a_control_character_with_a_readable_message() {
        let issues = issues(&safe_text(InputLimits::TEXT), json!("a\u{0}b"));
        assert_eq!(issues[0]["message"], "must not contain control characters");
    }

    #[test]
    fn safe_line_accepts_a_single_line() {
        assert!(accepts(&safe_line(InputLimits::NAME), json!("A Name")));
    }

    #[test]
    fn safe_line_rejects_what_could_inject_a_header() {
        for value in ["a\nb", "a\rb", "a\tb", "a\u{0}b"] {
            assert!(
                !accepts(&safe_line(InputLimits::NAME), json!(value)),
                "{value:?}"
            );
        }
    }

    #[test]
    fn safe_line_defaults_to_the_name_limit() {
        let schema = safe_line(InputLimits::NAME);
        assert!(accepts(&schema, json!("a".repeat(InputLimits::NAME))));
        assert!(!accepts(&schema, json!("a".repeat(InputLimits::NAME + 1))));
    }

    #[test]
    fn safe_line_accepts_an_empty_string() {
        assert!(accepts(&safe_line(InputLimits::NAME), json!("")));
    }

    #[test]
    fn safe_line_reports_a_line_break_with_a_readable_message() {
        let issues = issues(&safe_line(InputLimits::NAME), json!("a\nb"));
        assert_eq!(
            issues[0]["message"],
            "must not contain control characters or line breaks"
        );
    }

    #[test]
    fn bounded_array_accepts_arrays_up_to_the_cap() {
        let schema = bounded_array(number(), 3);
        let parse = |value: Value| -> Data { schema.safe_parse(Some(&value)).expect("valid") };
        assert_eq!(parse(json!([1, 2, 3])), Some(json!([1, 2, 3])));
        assert_eq!(parse(json!([])), Some(json!([])));
    }

    #[test]
    fn bounded_array_rejects_an_over_long_array_with_a_single_issue() {
        let issues = issues(
            &bounded_array(number(), 3),
            json!(["a", "b", "c", "d", "e"]),
        );
        assert_eq!(issues.len(), 1);
        assert_eq!(
            issues[0]["message"],
            "Array must contain at most 3 element(s)"
        );
    }

    #[test]
    fn bounded_array_reports_element_issues_within_the_cap() {
        let issues = issues(&bounded_array(number(), 3), json!([1, "b"]));
        assert_eq!(issues[0]["path"], json!([1]));
    }

    #[test]
    fn bounded_array_reports_a_non_array_as_a_type_error() {
        let issues = issues(&bounded_array(number(), 3), json!("nope"));
        assert_eq!(issues[0]["code"], "invalid_type");
    }
}

/// Port of src/client/testSiteKeys.test.ts.
mod test_site_keys {
    use crate::{
        get_test_site_key_mode, TestSiteKeyMode, ALWAYS_FAIL_SITE_KEY, ALWAYS_PASS_SITE_KEY,
    };

    #[test]
    fn are_distinct() {
        assert_ne!(ALWAYS_PASS_SITE_KEY, ALWAYS_FAIL_SITE_KEY);
    }

    #[test]
    fn are_48_character_ss58_addresses() {
        assert_eq!(ALWAYS_PASS_SITE_KEY.len(), 48);
        assert_eq!(ALWAYS_FAIL_SITE_KEY.len(), 48);
    }

    #[test]
    fn forces_a_pass_for_the_always_pass_key() {
        assert_eq!(
            get_test_site_key_mode(ALWAYS_PASS_SITE_KEY),
            Some(TestSiteKeyMode::Pass)
        );
    }

    #[test]
    fn forces_a_fail_for_the_always_fail_key() {
        assert_eq!(
            get_test_site_key_mode(ALWAYS_FAIL_SITE_KEY),
            Some(TestSiteKeyMode::Fail)
        );
    }

    #[test]
    fn returns_none_for_a_normal_site_key() {
        assert_eq!(
            get_test_site_key_mode("5C7bfXYwachNuvmasEFtWi9BMS41uBvo6KpYHVSQmad4nWzw"),
            None
        );
    }

    #[test]
    fn returns_none_for_an_empty_site_key() {
        assert_eq!(get_test_site_key_mode(""), None);
    }

    #[test]
    fn matches_exactly_not_by_prefix() {
        assert_eq!(get_test_site_key_mode(&ALWAYS_PASS_SITE_KEY[..47]), None);
        assert_eq!(
            get_test_site_key_mode(&format!("{ALWAYS_PASS_SITE_KEY}x")),
            None
        );
    }

    #[test]
    fn is_case_sensitive() {
        assert_eq!(
            get_test_site_key_mode(&ALWAYS_PASS_SITE_KEY.to_lowercase()),
            None
        );
    }
}

/// Port of the counter cases of src/decisionMachine/counters.test.ts; the
/// `RoutingMachineOutputSchema` cases land with the settings schemas.
mod counters {
    use crate::decision_machine::{
        counter_spec_schema, encode_counter_key, CounterCaptchaType, CounterDimension, CounterKind,
        CounterSpec, CounterWindow,
    };
    use crate::CaptchaType;
    use serde_json::{json, Value};
    use std::collections::HashSet;

    const SPEC: CounterSpec = CounterSpec {
        kind: CounterKind::Served,
        captcha_type: CounterCaptchaType::Type(CaptchaType::Pow),
        dimension: CounterDimension::Ip,
        window: CounterWindow::OneHour,
    };

    fn spec_json() -> Value {
        json!({ "kind": "served", "captchaType": "pow", "dimension": "ip", "window": "1h" })
    }

    fn accepts(value: Value) -> bool {
        counter_spec_schema().safe_parse(Some(&value)).is_ok()
    }

    #[test]
    fn has_a_duration_for_every_window() {
        for window in CounterWindow::ALL {
            assert!(window.seconds() > 0);
        }
    }

    #[test]
    fn orders_the_windows_from_shortest_to_longest() {
        let seconds: Vec<u64> = CounterWindow::ALL.map(CounterWindow::seconds).to_vec();
        let mut sorted: Vec<u64> = seconds.clone();
        sorted.sort_unstable();
        assert_eq!(seconds, sorted);
    }

    #[test]
    fn matches_the_durations_the_window_names_claim() {
        assert_eq!(CounterWindow::OneMinute.seconds(), 60);
        assert_eq!(CounterWindow::TenMinutes.seconds(), 10 * 60);
        assert_eq!(CounterWindow::OneHour.seconds(), 60 * 60);
        assert_eq!(CounterWindow::OneDay.seconds(), 24 * 60 * 60);
    }

    #[test]
    fn builds_a_colon_separated_redis_key() {
        assert_eq!(
            encode_counter_key("dapp", &SPEC, "1.2.3.4"),
            "cnt:dapp:served:pow:ip:1.2.3.4:1h"
        );
    }

    #[test]
    fn puts_the_window_last() {
        assert!(encode_counter_key("dapp", &SPEC, "v").ends_with(":1h"));
    }

    #[test]
    fn distinguishes_kinds_dimensions_and_dapps() {
        let base: String = encode_counter_key("d", &SPEC, "v");
        let solved = CounterSpec {
            kind: CounterKind::Solved,
            ..SPEC
        };
        let peer = CounterSpec {
            dimension: CounterDimension::PeerIp,
            ..SPEC
        };
        assert_ne!(base, encode_counter_key("d", &solved, "v"));
        assert_ne!(base, encode_counter_key("d", &peer, "v"));
        assert_ne!(
            encode_counter_key("a", &SPEC, "v"),
            encode_counter_key("b", &SPEC, "v")
        );
    }

    #[test]
    fn encodes_the_wildcard_captcha_type_verbatim() {
        let any = CounterSpec {
            captcha_type: CounterCaptchaType::Any,
            ..SPEC
        };
        assert_eq!(
            encode_counter_key("d", &any, "v"),
            "cnt:d:served:any:ip:v:1h"
        );
    }

    #[test]
    fn produces_a_distinct_key_for_every_window() {
        let keys: HashSet<String> = CounterWindow::ALL
            .iter()
            .map(|window| {
                encode_counter_key(
                    "d",
                    &CounterSpec {
                        window: *window,
                        ..SPEC
                    },
                    "v",
                )
            })
            .collect();
        assert_eq!(keys.len(), CounterWindow::ALL.len());
    }

    #[test]
    fn passes_an_empty_value_straight_through() {
        assert_eq!(
            encode_counter_key("d", &SPEC, ""),
            "cnt:d:served:pow:ip::1h"
        );
    }

    #[test]
    fn does_not_escape_colons_in_the_value() {
        assert_eq!(
            encode_counter_key("d", &SPEC, "::1"),
            "cnt:d:served:pow:ip:::1:1h"
        );
    }

    #[test]
    fn accepts_a_well_formed_spec() {
        assert!(accepts(spec_json()));
    }

    #[test]
    fn accepts_every_declared_kind_dimension_and_window() {
        for kind in CounterKind::ALL {
            for dimension in CounterDimension::ALL {
                for window in CounterWindow::ALL {
                    let mut value: Value = spec_json();
                    value["kind"] = json!(kind.as_str());
                    value["dimension"] = json!(dimension.as_str());
                    value["window"] = json!(window.as_str());
                    assert!(accepts(value));
                }
            }
        }
    }

    #[test]
    fn accepts_each_challengeable_captcha_type_and_the_wildcard() {
        for captcha_type in ["pow", "image", "puzzle", "any"] {
            let mut value: Value = spec_json();
            value["captchaType"] = json!(captcha_type);
            assert!(accepts(value), "{captcha_type}");
        }
    }

    #[test]
    fn rejects_the_frictionless_type() {
        let mut value: Value = spec_json();
        value["captchaType"] = json!("frictionless");
        assert!(!accepts(value));
    }

    #[test]
    fn rejects_an_unknown_window() {
        let mut value: Value = spec_json();
        value["window"] = json!("2h");
        assert!(!accepts(value));
    }

    #[test]
    fn rejects_a_missing_field() {
        let mut value: Value = spec_json();
        value.as_object_mut().expect("object").remove("kind");
        assert!(!accepts(value));
    }
}

/// The `RoutingMachineOutputSchema` cases of src/decisionMachine/counters.test.ts.
mod routing_machine_output {
    use crate::decision_machine::routing_machine_output_schema;
    use serde_json::{json, Value};

    fn accepts(value: Value) -> bool {
        routing_machine_output_schema()
            .safe_parse(Some(&value))
            .is_ok()
    }

    #[test]
    fn accepts_a_bare_captcha_type() {
        assert!(accepts(json!({ "captchaType": "image" })));
    }

    #[test]
    fn rejects_frictionless_which_is_not_a_routable_outcome() {
        assert!(!accepts(json!({ "captchaType": "frictionless" })));
    }

    #[test]
    fn requires_a_positive_integer_image_count() {
        assert!(!accepts(
            json!({ "captchaType": "image", "solvedImagesCount": 0 })
        ));
        assert!(!accepts(
            json!({ "captchaType": "image", "solvedImagesCount": 1.5 })
        ));
        assert!(accepts(
            json!({ "captchaType": "image", "solvedImagesCount": 3 })
        ));
    }

    #[test]
    fn requires_a_positive_pow_difficulty_but_allows_a_fractional_one() {
        assert!(!accepts(
            json!({ "captchaType": "pow", "powDifficulty": 0 })
        ));
        assert!(accepts(
            json!({ "captchaType": "pow", "powDifficulty": 4.5 })
        ));
    }

    #[test]
    fn carries_a_free_form_reason() {
        assert!(accepts(
            json!({ "captchaType": "pow", "reason": "escalated on ip rate" })
        ));
    }

    #[test]
    fn rejects_a_non_string_reason() {
        assert!(!accepts(json!({ "captchaType": "pow", "reason": 1 })));
    }

    #[test]
    fn requires_a_captcha_type() {
        assert!(!accepts(json!({})));
    }
}

/// Port of src/provider/api.test.ts.
mod provider_api_cases {
    use crate::provider_api::{captcha_solution_body, provider_details_schema};
    use serde_json::{json, Value};

    fn redis() -> Value {
        json!([{ "actor": "General", "isReady": true, "awaitingTimeSeconds": 0 }])
    }

    #[test]
    fn provider_details_accept_a_host() {
        let parsed: Value = provider_details_schema()
            .safe_parse(Some(&json!({
                "version": "1.0.0",
                "message": "Provider online",
                "host": "provider.example.com",
                "redis": redis(),
            })))
            .expect("valid")
            .expect("defined");
        assert_eq!(parsed["host"], "provider.example.com");
    }

    #[test]
    fn provider_details_accept_a_payload_without_a_host() {
        let parsed: Value = provider_details_schema()
            .safe_parse(Some(
                &json!({ "version": "1.0.0", "message": "Provider online", "redis": redis() }),
            ))
            .expect("valid")
            .expect("defined");
        assert!(parsed.get("host").is_none());
    }

    #[test]
    fn provider_details_reject_a_non_string_host() {
        assert!(provider_details_schema()
            .safe_parse(Some(&json!({
                "version": "1.0.0",
                "message": "Provider online",
                "host": 1,
                "redis": redis(),
            })))
            .is_err());
    }

    fn body(input_methods: Option<Value>) -> Value {
        let mut captcha: Value = json!({
            "captchaId": "id",
            "captchaContentId": "cid",
            "solution": ["0xa"],
            "salt": "0x00",
        });
        if let Some(input_methods) = input_methods {
            captcha["inputMethods"] = input_methods;
        }
        json!({
            "user": "user",
            "dapp": "dapp",
            "captchas": [captcha],
            "requestHash": "hash",
            "timestamp": "1",
            "signature": { "user": { "timestamp": "sig" }, "provider": { "requestHash": "sig" } },
        })
    }

    #[test]
    fn accepts_a_submission_without_input_methods() {
        assert!(captcha_solution_body()
            .safe_parse(Some(&body(None)))
            .is_ok());
    }

    #[test]
    fn keeps_the_input_methods_the_widget_sends() {
        let parsed: Value = captcha_solution_body()
            .safe_parse(Some(&body(Some(json!(["pointer", "keyboard"])))))
            .expect("valid")
            .expect("defined");
        assert_eq!(
            parsed["captchas"][0]["inputMethods"],
            json!(["pointer", "keyboard"])
        );
    }

    #[test]
    fn rejects_an_unknown_input_method() {
        assert!(captcha_solution_body()
            .safe_parse(Some(&body(Some(json!(["stylus"])))))
            .is_err());
    }

    #[test]
    fn bounds_how_many_input_methods_one_captcha_may_carry() {
        let too_many: Value = json!(vec!["pointer"; 10_000]);
        assert!(captcha_solution_body()
            .safe_parse(Some(&body(Some(too_many))))
            .is_err());
    }
}

/// Port of src/provider/requestArrayLimits.test.ts.
mod request_array_limits {
    use crate::provider_api::{
        captcha_request_body, captcha_solution_body, submit_audio_captcha_solution_body,
        submit_icon_order_captcha_solution_body, submit_puzzle_captcha_solution_body,
        MAX_ICON_CLICKS,
    };
    use prosopo_api_route::schema::Schema;
    use serde_json::{json, Map, Value};

    const USER: &str = "5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty";
    const DAPP: &str = "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY";

    fn challenge() -> String {
        format!("1700000000000___{USER}___{DAPP}___1")
    }

    fn signature() -> Value {
        json!({ "user": { "timestamp": "0x01" }, "provider": { "challenge": "0x02" } })
    }

    fn puzzle_body(events: Value) -> Value {
        json!({
            "challenge": challenge(), "finalX": 1, "finalY": 1, "puzzleEvents": events,
            "signature": signature(), "user": USER, "dapp": DAPP,
        })
    }

    fn icon_order_body(clicks: Value, events: Value) -> Value {
        json!({
            "challenge": challenge(), "clicks": clicks, "iconOrderEvents": events,
            "signature": signature(), "user": USER, "dapp": DAPP,
        })
    }

    fn audio_body(events: Value) -> Value {
        json!({
            "challenge": challenge(), "answer": "12345", "audioEvents": events,
            "signature": signature(), "user": USER, "dapp": DAPP,
        })
    }

    fn captcha(solution: Vec<String>) -> Value {
        json!({ "captchaId": "0x01", "captchaContentId": "0x02", "solution": solution, "salt": "0x03" })
    }

    fn solution_body(captchas: Vec<Value>) -> Value {
        json!({
            "user": USER, "dapp": DAPP, "captchas": captchas, "requestHash": "0x04",
            "timestamp": "1700000000000",
            "signature": { "user": { "timestamp": "0x01" }, "provider": { "requestHash": "0x02" } },
        })
    }

    fn events(count: usize) -> Value {
        Value::Array(
            (0..count)
                .map(|i| json!({ "x": i, "y": i, "t": 1_700_000_000_000_u64 + i as u64 }))
                .collect(),
        )
    }

    fn issues(schema: &Schema, value: &Value) -> Vec<Map<String, Value>> {
        schema.safe_parse(Some(value)).err().unwrap_or_default()
    }

    #[test]
    fn caps_puzzle_events_at_10000() {
        let schema: Schema = submit_puzzle_captcha_solution_body();
        assert!(schema
            .safe_parse(Some(&puzzle_body(events(10_000))))
            .is_ok());
        let issues = issues(&schema, &puzzle_body(events(10_001)));
        assert_eq!(issues[0]["path"], json!(["puzzleEvents"]));
    }

    #[test]
    fn rejects_a_huge_array_of_invalid_puzzle_events_with_one_issue() {
        let schema: Schema = submit_puzzle_captcha_solution_body();
        assert_eq!(
            issues(&schema, &puzzle_body(json!(vec![Value::Null; 150_000]))).len(),
            1
        );
    }

    #[test]
    fn caps_icon_order_events_at_10000() {
        let schema: Schema = submit_icon_order_captcha_solution_body();
        assert!(schema
            .safe_parse(Some(&icon_order_body(json!([]), events(10_000))))
            .is_ok());
        let issues = issues(&schema, &icon_order_body(json!([]), events(10_001)));
        assert_eq!(issues[0]["path"], json!(["iconOrderEvents"]));
    }

    #[test]
    fn caps_audio_events_at_512() {
        let schema: Schema = submit_audio_captcha_solution_body();
        let event: Value = json!({ "kind": "key", "t": 1 });
        assert!(schema
            .safe_parse(Some(&audio_body(json!(vec![event.clone(); 512]))))
            .is_ok());
        let issues = issues(&schema, &audio_body(json!(vec![event; 513])));
        assert_eq!(issues[0]["path"], json!(["audioEvents"]));
    }

    #[test]
    fn rejects_a_huge_array_of_invalid_audio_events_with_one_issue() {
        let schema: Schema = submit_audio_captcha_solution_body();
        assert_eq!(
            issues(&schema, &audio_body(json!(vec![Value::Null; 150_000]))).len(),
            1
        );
    }

    #[test]
    fn caps_icon_order_clicks() {
        let schema: Schema = submit_icon_order_captcha_solution_body();
        let click: Value = json!({ "x": 1, "y": 1 });
        assert!(schema
            .safe_parse(Some(&icon_order_body(
                json!(vec![click.clone(); MAX_ICON_CLICKS]),
                json!([])
            )))
            .is_ok());
        let issues = issues(
            &schema,
            &icon_order_body(json!(vec![click; MAX_ICON_CLICKS + 1]), json!([])),
        );
        assert_eq!(issues[0]["path"], json!(["clicks"]));
    }

    #[test]
    fn caps_captchas_at_256() {
        let schema: Schema = captcha_solution_body();
        let within: Vec<Value> = vec![captcha(vec!["0x05".to_string()]); 256];
        assert!(schema
            .safe_parse(Some(&solution_body(within.clone())))
            .is_ok());
        let mut over: Vec<Value> = within;
        over.push(captcha(vec!["0x05".to_string()]));
        assert_eq!(issues(&schema, &solution_body(over)).len(), 1);
    }

    #[test]
    fn caps_each_captchas_solution_at_64_tiles() {
        let schema: Schema = captcha_solution_body();
        let tiles = |n: usize| (0..n).map(|i| format!("0x{i}")).collect::<Vec<String>>();
        assert!(schema
            .safe_parse(Some(&solution_body(vec![captcha(tiles(64))])))
            .is_ok());
        let issues = issues(&schema, &solution_body(vec![captcha(tiles(65))]));
        assert_eq!(issues[0]["path"], json!(["captchas", 0, "solution"]));
    }

    #[test]
    fn caps_a_byte_array_dataset_id_at_64_and_still_accepts_a_string() {
        let schema: Schema = captcha_request_body();
        let body =
            |dataset_id: Value| json!({ "user": USER, "dapp": DAPP, "datasetId": dataset_id });
        assert!(schema.safe_parse(Some(&body(json!(vec![1; 32])))).is_ok());
        assert!(schema.safe_parse(Some(&body(json!("0xabc")))).is_ok());
        assert!(schema.safe_parse(Some(&body(json!(vec![1; 65])))).is_err());
        let huge = issues(&schema, &body(json!(vec!["x"; 150_000])));
        assert!(!huge.is_empty());
        assert!(serde_json::to_string(&huge).expect("serialises").len() < 2_000);
    }
}

/// Port of src/datasets/captcha.test.ts.
mod datasets_captcha {
    use crate::datasets::*;
    use prosopo_api_route::schema::Schema;
    use serde_json::{json, Map, Value};

    const SALT: &str = "0x0123456789abcdef0123456789abcdef01";

    fn challenge(parts: &[&str]) -> Value {
        json!(parts.join(POW_SEPARATOR))
    }

    fn accepts(schema: &Schema, value: Value) -> bool {
        schema.safe_parse(Some(&value)).is_ok()
    }

    fn parse(schema: &Schema, value: Value) -> Value {
        schema
            .safe_parse(Some(&value))
            .expect("valid")
            .expect("defined")
    }

    fn with(mut value: Value, key: &str, field: Value) -> Value {
        value[key] = field;
        value
    }

    fn without(mut value: Value, key: &str) -> Value {
        value.as_object_mut().expect("object").remove(key);
        value
    }

    #[test]
    fn the_separator_is_a_triple_underscore() {
        assert_eq!(POW_SEPARATOR, "___");
    }

    #[test]
    fn accepts_a_four_part_challenge() {
        assert!(accepts(
            &pow_challenge_id_schema(),
            challenge(&["1700000000000", "user", "dapp", "7"])
        ));
    }

    #[test]
    fn rejects_a_three_part_challenge() {
        assert!(!accepts(
            &pow_challenge_id_schema(),
            challenge(&["1700000000000", "u", "d"])
        ));
    }

    #[test]
    fn rejects_a_five_part_challenge() {
        assert!(!accepts(
            &pow_challenge_id_schema(),
            challenge(&["1", "u", "d", "0", "extra"])
        ));
    }

    #[test]
    fn rejects_a_challenge_with_no_separators() {
        assert!(!accepts(&pow_challenge_id_schema(), json!("1700000000000")));
    }

    #[test]
    fn rejects_an_empty_challenge() {
        assert!(!accepts(&pow_challenge_id_schema(), json!("")));
    }

    #[test]
    fn rejects_a_non_integer_timestamp() {
        for timestamp in ["notanumber", "12abc", "-1", "1.5", ""] {
            assert!(
                !accepts(
                    &pow_challenge_id_schema(),
                    challenge(&[timestamp, "u", "d", "0"])
                ),
                "{timestamp}"
            );
        }
    }

    #[test]
    fn accepts_empty_segments_after_the_timestamp() {
        assert!(accepts(
            &pow_challenge_id_schema(),
            challenge(&["1", "", "", ""])
        ));
    }

    #[test]
    fn reports_a_validation_issue_rather_than_throwing_for_a_non_string() {
        for value in [
            Some(json!(5)),
            Some(json!(null)),
            None,
            Some(json!({})),
            Some(json!(["1", "u", "d", "0"])),
        ] {
            let issues = pow_challenge_id_schema()
                .safe_parse(value.as_ref())
                .expect_err("rejected");
            assert_eq!(issues[0]["code"], "custom", "{value:?}");
        }
    }

    #[test]
    fn treats_a_single_underscore_as_ordinary_content() {
        assert!(accepts(
            &pow_challenge_id_schema(),
            challenge(&["1", "a_b", "c_d", "0"])
        ));
    }

    #[test]
    fn accepts_an_unsolved_captcha() {
        assert!(accepts(&captcha_schema(), json!({ "salt": SALT })));
    }

    #[test]
    fn requires_a_salt_of_at_least_34_characters() {
        assert!(!accepts(&captcha_schema(), json!({ "salt": "0x01" })));
        assert!(accepts(
            &captcha_schema(),
            json!({ "salt": "a".repeat(34) })
        ));
        assert!(!accepts(
            &captcha_schema(),
            json!({ "salt": "a".repeat(33) })
        ));
    }

    #[test]
    fn lets_the_id_fields_be_omitted() {
        assert!(accepts(&captcha_schema(), json!({ "salt": SALT })));
    }

    #[test]
    fn takes_a_numeric_solution_index_array() {
        assert!(accepts(
            &captcha_schema(),
            json!({
                "captchaId": "id", "captchaContentId": "cid", "salt": SALT,
                "solution": [0, 2], "unlabelled": [], "timeLimit": 30000,
            })
        ));
    }

    #[test]
    fn rejects_a_string_solution_on_the_numeric_schema() {
        assert!(!accepts(
            &captcha_schema(),
            json!({ "captchaId": "id", "captchaContentId": "cid", "salt": SALT, "solution": ["a"] })
        ));
    }

    fn base() -> Value {
        json!({
            "captchaId": "id", "captchaContentId": "cid", "salt": SALT, "target": "bus",
            "items": [{ "hash": "0x1", "data": "data:image/png;base64,", "type": "image" }],
        })
    }

    #[test]
    fn requires_a_target_and_items() {
        assert!(accepts(&select_all_captcha_schema_raw(), base()));
        assert!(!accepts(
            &select_all_captcha_schema_raw(),
            without(base(), "target")
        ));
    }

    #[test]
    fn accepts_an_empty_item_list() {
        assert!(accepts(
            &select_all_captcha_schema_raw(),
            with(base(), "items", json!([]))
        ));
    }

    #[test]
    fn rejects_an_unknown_item_type() {
        let video: Value = json!([{ "hash": "0x1", "data": "d", "type": "video" }]);
        assert!(!accepts(
            &select_all_captcha_schema_raw(),
            with(base(), "items", video)
        ));
    }

    #[test]
    fn takes_hashed_string_solutions_on_the_non_raw_variant() {
        assert!(accepts(
            &select_all_captcha_schema(),
            with(base(), "solution", json!(["0xabc"]))
        ));
    }

    #[test]
    fn validates_a_list_of_captchas() {
        assert!(accepts(&captchas_schema(), json!([base(), base()])));
        assert!(accepts(&captchas_schema(), json!([])));
        assert!(!accepts(&captchas_schema(), json!([{}])));
    }

    fn solution() -> Value {
        json!({ "captchaId": "id", "captchaContentId": "cid", "solution": ["0xa", "0xb"], "salt": "s" })
    }

    #[test]
    fn accepts_a_solution() {
        assert!(accepts(&captcha_solution_schema(), solution()));
    }

    #[test]
    fn accepts_an_empty_solution() {
        assert!(accepts(
            &captcha_solution_schema(),
            with(solution(), "solution", json!([]))
        ));
    }

    #[test]
    fn requires_every_field() {
        for key in ["captchaId", "captchaContentId", "solution", "salt"] {
            let partial: Map<String, Value> = without(solution(), key)
                .as_object()
                .expect("object")
                .clone();
            assert!(
                !accepts(&captcha_solution_schema(), Value::Object(partial)),
                "{key}"
            );
        }
    }

    #[test]
    fn does_not_bound_the_salt_length() {
        assert!(accepts(
            &captcha_solution_schema(),
            with(solution(), "salt", json!(""))
        ));
    }

    #[test]
    fn accepts_how_each_selection_was_made() {
        let declared: Value = with(solution(), "inputMethods", json!(["keyboard", "pointer"]));
        assert_eq!(
            parse(&captcha_solution_schema(), declared)["inputMethods"],
            json!(["keyboard", "pointer"])
        );
    }

    #[test]
    fn rejects_an_input_method_it_does_not_know() {
        assert!(!accepts(
            &captcha_solution_schema(),
            with(solution(), "inputMethods", json!(["voice"]))
        ));
    }

    #[test]
    fn leaves_the_input_methods_out_when_the_widget_does_not_send_them() {
        assert!(parse(&captcha_solution_schema(), solution())
            .get("inputMethods")
            .is_none());
    }

    #[test]
    fn validates_an_array_of_solutions() {
        assert!(accepts(&captcha_solution_array_schema(), json!([])));
        assert!(accepts(
            &captcha_solution_array_schema(),
            json!([solution()])
        ));
        assert!(!accepts(&captcha_solution_array_schema(), solution()));
    }

    fn item() -> Value {
        json!({ "hash": "0x1", "data": "d", "type": "image" })
    }

    #[test]
    fn allows_an_unlabelled_item_in_the_general_data_schema() {
        assert!(accepts(&data_schema(), json!({ "items": [item()] })));
    }

    #[test]
    fn requires_a_label_in_the_labelled_data_schema() {
        assert!(!accepts(
            &labelled_data_schema(),
            json!({ "items": [item()] })
        ));
        assert!(accepts(
            &labelled_data_schema(),
            json!({ "items": [with(item(), "label", json!("bus"))] })
        ));
    }

    #[test]
    fn accepts_an_empty_dataset() {
        assert!(accepts(&data_schema(), json!({ "items": [] })));
    }

    #[test]
    fn names_the_captcha_item_types_it_can_render() {
        assert!(CaptchaItemTypes::ALL.contains(&CaptchaItemTypes::Image));
    }

    #[test]
    fn names_the_captcha_states() {
        assert!(!CaptchaStates::ALL.is_empty());
    }

    /// Rust-only: `CaptchaResponseBody` has no TS schema to replay.
    #[test]
    fn an_image_challenge_response_round_trips() {
        let body: Value = json!({
            "status": "ok",
            "captchas": [{
                "salt": SALT,
                "items": [{ "hash": "0x1", "data": "d", "type": "image" }],
                "target": "Eule",
                "captchaId": "id",
                "captchaContentId": "cid",
                "assetURI": "/img/1.png",
                "datasetId": "0xd",
                "targetKey": "owl",
                "targetEn": "owl",
            }],
            "language": "de",
            "requestHash": "0xh",
            "timestamp": "1700000000000",
            "signature": { "provider": { "requestHash": "0xs" } },
        });
        let parsed: crate::api_types::CaptchaResponseBody =
            serde_json::from_value(body.clone()).expect("parses");
        assert_eq!(parsed.captchas[0].target_key.as_deref(), Some("owl"));
        assert_eq!(serde_json::to_value(&parsed).expect("serialises"), body);
    }
}

/// Port of src/client/captchaType/captchaType.test.ts.
mod captcha_type_sets {
    use crate::captcha_type::{
        challenge_captcha_type_schema, CHALLENGE_CAPTCHA_TYPES, CONCRETE_CAPTCHA_TYPES,
        INTERACTIVE_CAPTCHA_TYPES,
    };
    use crate::decision_machine::decision_machine_captcha_type_schema;
    use crate::CaptchaType;
    use serde_json::json;
    use std::collections::HashSet;

    #[test]
    fn covers_every_enum_member_except_frictionless_and_authenticated() {
        let expected: HashSet<CaptchaType> = CaptchaType::ALL
            .into_iter()
            .filter(|t| !matches!(t, CaptchaType::Frictionless | CaptchaType::Authenticated))
            .collect();
        assert_eq!(HashSet::from(CHALLENGE_CAPTCHA_TYPES), expected);
    }

    #[test]
    fn rejects_frictionless_and_authenticated() {
        for captcha_type in [CaptchaType::Frictionless, CaptchaType::Authenticated] {
            assert!(!captcha_type.is_challenge());
            assert!(!captcha_type.is_concrete());
            assert!(!captcha_type.is_interactive());
        }
    }

    #[test]
    fn keeps_decision_machine_captcha_type_schema_as_an_alias() {
        for value in CaptchaType::ALL.map(CaptchaType::as_str) {
            assert_eq!(
                decision_machine_captcha_type_schema().safe_parse(Some(&json!(value))),
                challenge_captcha_type_schema().safe_parse(Some(&json!(value)))
            );
        }
    }

    #[test]
    fn concrete_is_every_challenge_except_audio() {
        let expected: HashSet<CaptchaType> = CHALLENGE_CAPTCHA_TYPES
            .into_iter()
            .filter(|t| *t != CaptchaType::Audio)
            .collect();
        assert_eq!(HashSet::from(CONCRETE_CAPTCHA_TYPES), expected);
        assert!(!CaptchaType::Audio.is_concrete());
    }

    #[test]
    fn interactive_is_every_concrete_type_except_pow() {
        let expected: HashSet<CaptchaType> = CONCRETE_CAPTCHA_TYPES
            .into_iter()
            .filter(|t| *t != CaptchaType::Pow)
            .collect();
        assert_eq!(HashSet::from(INTERACTIVE_CAPTCHA_TYPES), expected);
        assert!(!CaptchaType::Pow.is_interactive());
    }

    #[test]
    fn accepts_each_interactive_member() {
        for captcha_type in INTERACTIVE_CAPTCHA_TYPES {
            assert!(captcha_type.is_interactive());
            assert!(captcha_type.is_concrete());
            assert!(captcha_type.is_challenge());
        }
    }
}

/// Port of src/provider/api.test.ts's main additions.
mod provider_api_main_cases {
    use crate::api_params::ApiParams;
    use crate::decision_machine::{DecisionMachineRuntime, DecisionMachineScope};
    use crate::provider_api::{
        provider_details_schema, replace_detector_pool_body, update_decision_machine_body,
    };
    use crate::sanitise::InputLimits;
    use serde_json::{json, Value};

    #[test]
    fn rejects_an_empty_bundle_set_which_would_wipe_the_pool() {
        assert!(replace_detector_pool_body()
            .safe_parse(Some(&json!({ "bundles": {} })))
            .is_err());
    }

    #[test]
    fn accepts_a_pool_with_at_least_one_bundle() {
        assert!(replace_detector_pool_body()
            .safe_parse(Some(&json!({
                "bundles": { "bundle-0": { "js": "export {}", "privateKey": "0xkey" } }
            })))
            .is_ok());
    }

    fn body(runtime: DecisionMachineRuntime, source: &str) -> Value {
        json!({
            ApiParams::DECISION_MACHINE_SCOPE: DecisionMachineScope::Global.as_str(),
            ApiParams::DECISION_MACHINE_RUNTIME: runtime.as_str(),
            ApiParams::DECISION_MACHINE_SOURCE: source,
        })
    }

    fn accepts(runtime: DecisionMachineRuntime, source: &str) -> bool {
        update_decision_machine_body()
            .safe_parse(Some(&body(runtime, source)))
            .is_ok()
    }

    #[test]
    fn holds_javascript_source_to_the_decision_machine_source_limit() {
        let at_limit: String = "x".repeat(InputLimits::DECISION_MACHINE_SOURCE);
        assert!(accepts(DecisionMachineRuntime::Node, &at_limit));
        assert!(!accepts(DecisionMachineRuntime::Node, &format!("{at_limit}x")));
    }

    #[test]
    fn allows_a_wasm_module_up_to_the_module_limit_base64_only() {
        let large: String = "A".repeat(InputLimits::WASM_MODULE);
        assert!(accepts(DecisionMachineRuntime::Wasm, &large));
        assert!(!accepts(DecisionMachineRuntime::Wasm, &format!("{large}A")));
        assert!(!accepts(DecisionMachineRuntime::Wasm, ""));
        assert!(!accepts(DecisionMachineRuntime::Wasm, "module.exports = 1"));
    }

    #[test]
    fn reports_the_source_field_as_the_problem() {
        let issues = update_decision_machine_body()
            .safe_parse(Some(&body(DecisionMachineRuntime::Wasm, "not base64!")))
            .expect_err("rejected");
        assert_eq!(issues[0]["path"], json!([ApiParams::DECISION_MACHINE_SOURCE]));
    }

    #[test]
    fn provider_details_keep_a_runtime_this_version_does_not_know() {
        let parsed: Value = provider_details_schema()
            .safe_parse(Some(&json!({
                "version": "1.0.0",
                "message": "Provider online",
                "redis": [],
                "decisionMachineRuntimes": ["node", "wasm", "future"],
            })))
            .expect("valid")
            .expect("defined");
        assert_eq!(parsed["decisionMachineRuntimes"], json!(["node", "wasm", "future"]));
    }
}

/// Port of the behavioural data cap in src/provider/requestArrayLimits.test.ts.
mod behavioural_data_cap {
    use crate::provider_api::{
        captcha_solution_body, submit_audio_captcha_solution_body,
        submit_icon_order_captcha_solution_body, submit_pow_captcha_solution_body,
        submit_puzzle_captcha_solution_body,
    };
    use crate::sanitise::InputLimits;
    use prosopo_api_route::schema::Schema;
    use serde_json::{json, Value};

    const USER: &str = "5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty";
    const DAPP: &str = "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY";

    fn bodies() -> Vec<(&'static str, Schema, Value)> {
        let challenge: String = format!("1700000000000___{USER}___{DAPP}___1");
        let signature: Value =
            json!({ "user": { "timestamp": "0x01" }, "provider": { "challenge": "0x02" } });
        vec![
            (
                "image",
                captcha_solution_body(),
                json!({
                    "user": USER, "dapp": DAPP,
                    "captchas": [{ "captchaId": "0x01", "captchaContentId": "0x02", "solution": ["0x05"], "salt": "0x03" }],
                    "requestHash": "0x04", "timestamp": "1700000000000",
                    "signature": { "user": { "timestamp": "0x01" }, "provider": { "requestHash": "0x02" } },
                }),
            ),
            (
                "pow",
                submit_pow_captcha_solution_body(),
                json!({ "challenge": challenge, "difficulty": 4, "signature": signature, "user": USER, "dapp": DAPP, "nonce": 1 }),
            ),
            (
                "puzzle",
                submit_puzzle_captcha_solution_body(),
                json!({ "challenge": challenge, "finalX": 1, "finalY": 1, "puzzleEvents": [], "signature": signature, "user": USER, "dapp": DAPP }),
            ),
            (
                "icon-order",
                submit_icon_order_captcha_solution_body(),
                json!({ "challenge": challenge, "clicks": [], "iconOrderEvents": [], "signature": signature, "user": USER, "dapp": DAPP }),
            ),
            (
                "audio",
                submit_audio_captcha_solution_body(),
                json!({ "challenge": challenge, "answer": "12345", "audioEvents": [], "signature": signature, "user": USER, "dapp": DAPP }),
            ),
        ]
    }

    #[test]
    fn accepts_a_full_behavioural_buffer() {
        for (name, schema, mut body) in bodies() {
            body["behavioralData"] = json!("x".repeat(340_000));
            assert!(schema.safe_parse(Some(&body)).is_ok(), "{name}");
        }
    }

    #[test]
    fn rejects_behavioural_data_over_the_cap() {
        for (name, schema, mut body) in bodies() {
            body["behavioralData"] = json!("x".repeat(InputLimits::BEHAVIOURAL_DATA + 1));
            let issues = schema.safe_parse(Some(&body)).expect_err(name);
            assert_eq!(issues[0]["path"], json!(["behavioralData"]), "{name}");
        }
    }
}

/// Port of src/client/siteverify.test.ts.
mod siteverify_cases {
    use crate::api_types::timed_out_verification_response;
    use crate::provider_api::TIMED_OUT_VERIFY_SCORE;
    use crate::settings::client_settings_schema;
    use crate::siteverify::*;
    use crate::JsNumber;
    use serde_json::{json, Value};

    fn reject() -> SiteverifyPolicy {
        SiteverifyPolicy {
            on_timeout: SiteverifyTimeoutAction::Reject,
            budget_ms: JsNumber(3_000.0),
        }
    }

    fn reject_json() -> Value {
        json!({ "onTimeout": "reject", "budgetMs": 3000 })
    }

    #[test]
    fn defaults_to_approving_after_5_seconds() {
        assert_eq!(
            SITEVERIFY_POLICY_DEFAULT,
            SiteverifyPolicy {
                on_timeout: SiteverifyTimeoutAction::Approve,
                budget_ms: JsNumber(5_000.0)
            }
        );
        assert_eq!(resolve_siteverify_policy(None), SITEVERIFY_POLICY_DEFAULT);
        assert_eq!(
            resolve_siteverify_policy(Some(&SiteverifySettings {
                on_timeout: Some(SiteverifyTimeoutAction::Reject),
                budget_ms: None
            })),
            SiteverifyPolicy {
                on_timeout: SiteverifyTimeoutAction::Reject,
                budget_ms: JsNumber(5_000.0)
            }
        );
    }

    #[test]
    fn bounds_the_budget_to_what_the_hosted_lambda_can_wait() {
        let schema = siteverify_settings_schema();
        assert!(schema
            .safe_parse(Some(&json!({ "budgetMs": SITEVERIFY_BUDGET_MS_MIN - 1.0 })))
            .is_err());
        assert!(schema
            .safe_parse(Some(&json!({ "budgetMs": SITEVERIFY_BUDGET_MS_MAX + 1.0 })))
            .is_err());
        assert!(schema.safe_parse(Some(&json!({ "onTimeout": "maybe" }))).is_err());
    }

    #[test]
    fn is_carried_on_the_client_settings() {
        let parsed: Value = client_settings_schema()
            .safe_parse(Some(&json!({
                "domains": ["example.com"],
                "siteverify": { "onTimeout": "reject", "budgetMs": 3_000 },
            })))
            .expect("valid")
            .expect("defined");
        assert_eq!(parsed["siteverify"], reject_json());
    }

    #[test]
    fn timed_out_approves_with_a_neutral_score() {
        assert_eq!(
            serde_json::to_value(timed_out_verification_response(SiteverifyTimeoutAction::Approve))
                .expect("json"),
            json!({ "status": "ok", "verified": true, "score": TIMED_OUT_VERIFY_SCORE, "timedOut": true })
        );
    }

    #[test]
    fn timed_out_rejects_with_a_zero_score() {
        assert_eq!(
            serde_json::to_value(timed_out_verification_response(SiteverifyTimeoutAction::Reject))
                .expect("json"),
            json!({ "status": "ok", "verified": false, "score": 0, "timedOut": true })
        );
    }

    #[test]
    fn answers_the_default_for_a_site_key_it_has_not_seen() {
        assert_eq!(SiteverifyPolicyCache::default().get("site"), SITEVERIFY_POLICY_DEFAULT);
    }

    #[test]
    fn keeps_the_last_policy_stored_for_a_site_key() {
        let mut cache = SiteverifyPolicyCache::default();
        cache.set("site", Some(&reject_json()));
        assert_eq!(cache.get("site"), reject());
        cache.set("site", Some(&json!({ "onTimeout": "approve" })));
        assert_eq!(
            cache.get("site"),
            SiteverifyPolicy {
                on_timeout: SiteverifyTimeoutAction::Approve,
                budget_ms: JsNumber(5_000.0)
            }
        );
    }

    #[test]
    fn ignores_a_reply_with_no_policy_or_an_invalid_one() {
        let mut cache = SiteverifyPolicyCache::default();
        cache.set("site", Some(&reject_json()));
        cache.set("site", None);
        cache.set("site", Some(&json!({ "budgetMs": 1 })));
        assert_eq!(cache.get("site"), reject());
    }

    #[test]
    fn evicts_the_least_recently_stored_site_key_past_its_limit() {
        let mut cache = SiteverifyPolicyCache::new(2);
        for key in ["a", "b", "a", "c"] {
            cache.set(key, Some(&reject_json()));
        }
        assert_eq!(cache.len(), 2);
        assert_eq!(cache.get("b"), SITEVERIFY_POLICY_DEFAULT);
        assert_eq!(cache.get("a"), reject());
        assert_eq!(cache.get("c"), reject());
    }
}

/// Port of src/procaptcha-bundle/headers.test.ts and integration.test.ts.
mod bundle_headers_cases {
    use crate::bundle_headers::*;

    #[test]
    fn keeps_release_numbers_and_dev() {
        assert_eq!(normalise_bundle_version(Some("3.9.6")).as_deref(), Some("3.9.6"));
        assert_eq!(
            normalise_bundle_version(Some(" 3.9.6-rc.1 ")).as_deref(),
            Some("3.9.6-rc.1")
        );
        assert_eq!(normalise_bundle_version(Some("dev")).as_deref(), Some("dev"));
    }

    #[test]
    fn drops_any_other_version() {
        for value in [None, Some(""), Some("latest"), Some("3.9"), Some("3.9.6\r\nx: 1")] {
            assert_eq!(normalise_bundle_version(value), None, "{value:?}");
        }
    }

    #[test]
    fn reduces_a_url_to_its_http_origin() {
        assert_eq!(
            normalise_bundle_origin(Some("https://js.prosopo.io")).as_deref(),
            Some("https://js.prosopo.io")
        );
        assert_eq!(
            normalise_bundle_origin(Some("https://example.com/assets/x.js?a=1")).as_deref(),
            Some("https://example.com")
        );
    }

    #[test]
    fn drops_non_http_malformed_and_oversized_origins() {
        let long: String = format!("https://{}.com", "a".repeat(300));
        for value in [None, Some("not a url"), Some("file:///tmp/x.js"), Some(long.as_str())] {
            assert_eq!(normalise_bundle_origin(value), None, "{value:?}");
        }
    }

    #[test]
    fn lowercases_and_trims_an_integration_slug() {
        assert_eq!(normalise_integration(Some(" MC4WP ")).as_deref(), Some("mc4wp"));
        assert_eq!(
            normalise_integration(Some("gravity-forms")).as_deref(),
            Some("gravity-forms")
        );
    }

    #[test]
    fn rejects_empty_long_and_non_slug_integrations() {
        let long: String = "a".repeat(33);
        for value in [
            None,
            Some(""),
            Some(long.as_str()),
            Some("mc4wp\r\nx-evil: 1"),
            Some("-leading-dash"),
        ] {
            assert_eq!(normalise_integration(value), None, "{value:?}");
        }
    }

    #[test]
    fn sends_the_integration_header_only_for_a_valid_name() {
        assert_eq!(
            integration_headers(Some("mc4wp")),
            vec![(INTEGRATION_HEADER, "mc4wp".to_string())]
        );
        assert!(integration_headers(None).is_empty());
        assert!(integration_headers(Some("not valid")).is_empty());
    }
}

/// Port of src/procaptcha/inputBatchLegacy.test.ts.
mod input_batch_legacy_cases {
    use crate::input_batch::{legacy_collectors, LegacyReadings};
    use serde_json::{json, Value};

    #[test]
    fn puts_the_challenge_input_reading_on_the_latest_press_and_the_panel_field_beside_it() {
        let collectors = legacy_collectors(
            &json!({
                "v": 2,
                "movements": [{ "x": 1, "y": 1, "t": 1, "dx": [1], "dy": [1], "dt": [5], "pk": 0, "sr": 0 }],
                "events": [
                    { "x": 2, "y": 2, "t": 10, "e": "mousedown0", "b": 0 },
                    { "x": 2, "y": 2, "t": 20, "e": "mouseup0", "b": 0 },
                ],
            }),
            LegacyReadings { p: Some(7.0), n: Some(3.0) },
        );
        assert!(collectors.collector1.iter().all(|point| !point.contains_key("p")));
        let latest = &collectors.collector3[1];
        assert_eq!(latest["p"], 7);
        assert_eq!(latest["n"], 3);
        assert_eq!(latest["eventType"], "mouseup");
        assert!(!collectors.collector3[0].contains_key("p"));
    }

    #[test]
    fn keeps_no_more_than_the_old_trackers_kept() {
        let dx: Vec<i32> = vec![1; 128];
        let movements: Vec<Value> = (0..10)
            .map(|i| json!({ "x": 0, "y": 0, "t": i * 1000, "dx": dx, "dy": dx, "dt": dx, "pk": 0, "sr": 0 }))
            .collect();
        let collectors = legacy_collectors(
            &json!({ "v": 2, "movements": movements, "events": [] }),
            LegacyReadings::default(),
        );
        assert_eq!(collectors.collector1.len(), 1000);
    }
}

/// Port of src/provider/challengeParams.test.ts.
mod challenge_params_cases {
    use crate::captcha_type::CONCRETE_CAPTCHA_TYPES;
    use crate::challenge_params::*;
    use crate::CaptchaType;
    use serde_json::{json, Value};

    const ALL_KNOBS: ChallengeParamsSource = ChallengeParamsSource {
        solved_images_count: Some(6.0),
        pow_difficulty: Some(4.0),
        puzzle_tolerance: Some(20.0),
        icon_order_tolerance: Some(30.0),
    };

    fn derived(captcha_type: CaptchaType, source: &ChallengeParamsSource) -> Value {
        serde_json::to_value(derive_challenge_params(captcha_type, source).expect("concrete"))
            .expect("json")
    }

    #[test]
    fn keeps_only_the_knobs_that_belong_to_the_minted_type() {
        assert_eq!(derived(CaptchaType::Image, &ALL_KNOBS), json!({ "type": "image", "solvedImagesCount": 6 }));
        assert_eq!(derived(CaptchaType::Pow, &ALL_KNOBS), json!({ "type": "pow", "powDifficulty": 4 }));
        assert_eq!(derived(CaptchaType::Puzzle, &ALL_KNOBS), json!({ "type": "puzzle", "tolerance": 20 }));
        assert_eq!(derived(CaptchaType::IconOrder, &ALL_KNOBS), json!({ "type": "iconOrder", "tolerance": 30 }));
    }

    #[test]
    fn omits_absent_knobs_rather_than_writing_undefined() {
        for captcha_type in CONCRETE_CAPTCHA_TYPES {
            assert_eq!(
                derived(captcha_type, &ChallengeParamsSource::default()),
                json!({ "type": captcha_type.as_str() })
            );
        }
    }

    #[test]
    fn produces_output_the_schema_accepts_for_every_concrete_type() {
        for captcha_type in CONCRETE_CAPTCHA_TYPES {
            assert!(challenge_params_schema()
                .safe_parse(Some(&derived(captcha_type, &ALL_KNOBS)))
                .is_ok());
        }
    }

    #[test]
    fn strips_a_knob_that_belongs_to_another_type() {
        assert_eq!(
            challenge_params_schema()
                .safe_parse(Some(&json!({ "type": "pow", "solvedImagesCount": 6 })))
                .expect("valid"),
            Some(json!({ "type": "pow" }))
        );
    }

    #[test]
    fn rejects_types_a_session_is_never_minted_as() {
        for captcha_type in [CaptchaType::Frictionless, CaptchaType::Audio] {
            assert!(challenge_params_schema()
                .safe_parse(Some(&json!({ "type": captcha_type.as_str() })))
                .is_err());
            assert!(derive_challenge_params(captcha_type, &ALL_KNOBS).is_none());
        }
    }
}
