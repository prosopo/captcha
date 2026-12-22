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

//! Port of src/tests/error.unit.test.ts (main since #3554), one test per TS case. Not ported:
//! "narrows the code", a compile-time check that `ErrorCode` makes moot, and "matches a
//! ProsopoError from another copy of the package", which cannot happen in one Rust binary.
//! The immutability case becomes ownership: `with_context` takes the record by value.

use crate::coded::{
    bounded_issues, describe_error, is_error_code, is_prosopo_error, is_severe_error, is_zod_error,
    to_api_error, to_prosopo_error, to_public_error, BoundedIssues, DescribedError, ErrorCode,
    ErrorDescription, ErrorOrigin, ErrorRecord, ErrorSite, JsError, ProsopoError, PublicError,
    Thrown, MAX_REPORTED_ISSUES,
};
use serde_json::{json, Map, Value};

const TEST_1: ErrorSite = ErrorSite::new("TEST-1");
const TEST_2: ErrorSite = ErrorSite::new("TEST-2");

fn issues(count: usize) -> Vec<Value> {
    (0..count).map(|i| json!({ "path": [i] })).collect()
}

fn zod_error(count: usize) -> Thrown {
    Thrown::Value(json!({ "name": "ZodError", "message": "[]", "issues": issues(count) }))
}

fn as_description(value: ErrorDescription) -> DescribedError {
    match value {
        ErrorDescription::Error(described) => *described,
        ErrorDescription::Text(text) => panic!("not described: {text}"),
    }
}

mod prosopo_error {
    use super::*;

    #[test]
    fn takes_status_visibility_and_message_from_the_code() {
        let err: ProsopoError = ProsopoError::new(ErrorCode::NoSessionFound, TEST_1);
        assert_eq!(err.message(), "No session found");
        assert_eq!(err.status(), 400);
        assert!(err.is_public());
        assert_eq!(err.error_id(), "NO_SESSION_FOUND:TEST-1");
        assert_eq!(ProsopoError::NAME, "ProsopoError");
        let _: &dyn std::error::Error = &err;
    }

    #[test]
    fn defaults_to_500_and_not_public() {
        let err: ProsopoError = ProsopoError::new(ErrorCode::Unexpected, TEST_1);
        assert_eq!(err.status(), 500);
        assert!(!err.is_public());
    }

    #[test]
    fn lets_the_throw_override_message_status_and_visibility() {
        let err: ProsopoError = ProsopoError::new(ErrorCode::DbQueryFailed, TEST_2)
            .with_message("Failed to get captcha")
            .with_status(502)
            .with_public(true);
        assert_eq!(err.message(), "Failed to get captcha");
        assert_eq!(err.status(), 502);
        assert!(err.is_public());
    }

    #[test]
    fn keeps_the_cause() {
        let cause: JsError = JsError::new("boom");
        let err: ProsopoError =
            ProsopoError::new(ErrorCode::Unexpected, TEST_1).with_cause(cause.clone());
        assert_eq!(err.cause(), Some(&Thrown::from(cause)));
    }

    #[test]
    fn is_an_immutable_snapshot_of_its_context_and_data() {
        let mut context: ErrorRecord = ErrorRecord::new().with("siteKey", "a");
        let err: ProsopoError = ProsopoError::new(ErrorCode::Unexpected, TEST_1)
            .with_context(context.clone())
            .with_data(ErrorRecord::new().with("n", 1));
        context.set("siteKey", Thrown::Value(json!("b")));
        assert_eq!(
            err.context().get("siteKey"),
            Some(&Thrown::Value(json!("a")))
        );
    }
}

mod is_prosopo_error_cases {
    use super::*;

    fn err() -> Thrown {
        ProsopoError::new(ErrorCode::NoSessionFound, TEST_1).into()
    }

    #[test]
    fn matches_any_prosopo_error_without_codes() {
        assert!(is_prosopo_error(&err(), &[]));
        assert!(!is_prosopo_error(&JsError::new("x").into(), &[]));
        assert!(!is_prosopo_error(&Thrown::Value(json!("x")), &[]));
    }

    #[test]
    fn matches_only_the_given_codes() {
        assert!(is_prosopo_error(&err(), &[ErrorCode::NoSessionFound]));
        assert!(is_prosopo_error(
            &err(),
            &[ErrorCode::Unexpected, ErrorCode::NoSessionFound]
        ));
        assert!(!is_prosopo_error(&err(), &[ErrorCode::Unexpected]));
    }
}

mod is_error_code_cases {
    use super::*;

    #[test]
    fn accepts_only_registered_codes() {
        assert!(is_error_code("NO_SESSION_FOUND"));
        assert!(!is_error_code("toString"));
        assert!(!is_error_code("CAPTCHA.NO_SESSION_FOUND"));
    }

    #[test]
    fn names_every_code_in_screaming_snake_case() {
        for code in ErrorCode::ALL {
            let name: &str = code.as_str();
            assert!(name.starts_with(|c: char| c.is_ascii_uppercase()), "{name}");
            assert!(
                name.chars()
                    .all(|c| c.is_ascii_uppercase() || c.is_ascii_digit() || c == '_'),
                "{name}"
            );
        }
    }

    #[test]
    fn is_the_only_thing_the_widget_translates_errors_by() {
        let widget: Value =
            serde_json::from_str(include_str!("../../locale/src/locales/en/widget.json"))
                .expect("widget.json parses");
        let errors: &Map<String, Value> = widget["ERRORS"].as_object().expect("ERRORS");
        let unknown: Vec<&String> = errors.keys().filter(|code| !is_error_code(code)).collect();
        assert!(unknown.is_empty(), "{unknown:?}");
    }
}

mod is_zod_error_and_bounded_issues {
    use super::*;

    #[test]
    fn recognises_zod_errors_by_name() {
        assert!(is_zod_error(&zod_error(1)));
        assert!(!is_zod_error(&JsError::new("x").into()));
        assert!(!is_zod_error(&Thrown::Value(Value::Null)));
    }

    #[test]
    fn caps_reported_issues() {
        let bounded: BoundedIssues =
            bounded_issues(&zod_error(MAX_REPORTED_ISSUES + 5)).expect("zod");
        assert_eq!(bounded.issue_count, MAX_REPORTED_ISSUES + 5);
        assert_eq!(bounded.issues.len(), MAX_REPORTED_ISSUES);
    }

    #[test]
    fn falls_back_to_the_message_when_there_is_no_issue_list() {
        let parsed = bounded_issues(&Thrown::Value(
            json!({ "name": "ZodError", "message": "[{\"a\":1}]" }),
        ));
        assert_eq!(
            parsed,
            Some(BoundedIssues {
                issue_count: 1,
                issues: vec![json!({ "a": 1 })]
            })
        );
        let text = bounded_issues(&Thrown::Value(
            json!({ "name": "ZodError", "message": "oops" }),
        ));
        assert_eq!(
            text,
            Some(BoundedIssues {
                issue_count: 1,
                issues: vec![json!("oops")]
            })
        );
    }
}

mod to_prosopo_error_cases {
    use super::*;

    #[test]
    fn returns_a_prosopo_error_unchanged() {
        let err: ProsopoError = ProsopoError::new(ErrorCode::Forbidden, TEST_1);
        assert_eq!(to_prosopo_error(err.clone(), TEST_2), err);
    }

    #[test]
    fn turns_a_zod_error_into_invalid_request_with_bounded_issues() {
        let err: ProsopoError = to_prosopo_error(zod_error(20), TEST_2);
        assert_eq!(err.code(), ErrorCode::InvalidRequest);
        assert_eq!(err.error_site(), &TEST_2);
        assert_eq!(
            err.data().get("issueCount"),
            Some(&Thrown::Value(json!(20)))
        );
    }

    #[test]
    fn turns_a_syntax_error_into_invalid_request() {
        let err: ProsopoError = to_prosopo_error(JsError::syntax("bad json"), TEST_2);
        assert_eq!(err.code(), ErrorCode::InvalidRequest);
        assert_eq!(err.status(), 400);
    }

    #[test]
    fn keeps_the_status_of_an_exposed_4xx_http_error() {
        let too_large: JsError = JsError::new("too large")
            .with_prop("status", json!(413))
            .with_prop("expose", json!(true));
        let err: ProsopoError = to_prosopo_error(too_large, TEST_2);
        assert_eq!(err.code(), ErrorCode::InvalidRequest);
        assert_eq!(err.status(), 413);
    }

    #[test]
    fn treats_anything_else_as_unexpected() {
        let unexposed: JsError = JsError::new("x").with_prop("status", json!(404));
        assert_eq!(
            to_prosopo_error(unexposed, TEST_2).code(),
            ErrorCode::Unexpected
        );
        assert_eq!(
            to_prosopo_error(json!("x"), TEST_2).code(),
            ErrorCode::Unexpected
        );
        assert_eq!(to_prosopo_error(JsError::new("x"), TEST_2).status(), 500);
    }
}

mod to_public_error_and_to_api_error {
    use super::*;

    #[test]
    fn sends_a_public_errors_code_message_and_data() {
        let err: ProsopoError = ProsopoError::new(ErrorCode::DomainLimitReached, TEST_1)
            .with_context(ErrorRecord::new().with("secret", "s"))
            .with_data(ErrorRecord::new().with("limit", 3));
        assert_eq!(
            to_public_error(&err, ErrorOrigin::Backend),
            PublicError {
                code: "DOMAIN_LIMIT_REACHED".to_string(),
                error_id: "DOMAIN_LIMIT_REACHED:TEST-1".to_string(),
                status: 400,
                message: Some("Domain limit reached".to_string()),
                data: Some(json!({ "limit": 3 })),
            }
        );
    }

    #[test]
    fn omits_empty_data() {
        let err: ProsopoError = ProsopoError::new(ErrorCode::Forbidden, TEST_1);
        let body: Value =
            serde_json::to_value(to_public_error(&err, ErrorOrigin::Backend)).unwrap();
        assert!(body.get("data").is_none());
    }

    #[test]
    fn reduces_a_non_public_error_to_its_origin_and_site() {
        let err: ProsopoError = ProsopoError::new(ErrorCode::DbUnavailable, TEST_1)
            .with_data(ErrorRecord::new().with("host", "h"));
        assert_eq!(
            serde_json::to_value(to_public_error(&err, ErrorOrigin::Frontend)).unwrap(),
            json!({ "code": "FRONTEND_ERROR", "errorId": "FRONTEND_ERROR:TEST-1", "status": 503 })
        );
    }

    #[test]
    fn wraps_the_public_error_in_the_response_envelope() {
        let result = to_api_error(JsError::new("x"), TEST_2);
        assert_eq!(result.status, 500);
        assert_eq!(result.error.code(), ErrorCode::Unexpected);
        assert_eq!(
            serde_json::to_value(&result.body).unwrap(),
            json!({ "error": { "code": "BACKEND_ERROR", "errorId": "BACKEND_ERROR:TEST-2", "status": 500 } })
        );
    }
}

mod describe_error_cases {
    use super::*;

    #[test]
    fn describes_a_prosopo_error_and_its_cause_chain() {
        let err: ProsopoError = ProsopoError::new(ErrorCode::DbQueryFailed, TEST_1)
            .with_cause(JsError::new("socket closed"))
            .with_context(
                ErrorRecord::new()
                    .with("siteKey", "a")
                    .with_thrown("error", zod_error(20)),
            );
        let described: DescribedError = as_description(describe_error(&err.into()));
        let prosopo = described.prosopo.expect("a ProsopoError");
        assert_eq!(prosopo.code, ErrorCode::DbQueryFailed);
        assert_eq!(prosopo.error_id, "DB_QUERY_FAILED:TEST-1");
        assert_eq!(prosopo.data, None);
        let context: Value = prosopo.context.expect("context");
        assert_eq!(context["siteKey"], json!("a"));
        assert_eq!(
            context["error"],
            bounded_issues(&zod_error(20)).unwrap().to_json()
        );
        let cause: DescribedError = as_description(described.cause.expect("a cause"));
        assert_eq!(cause.message, "socket closed");
    }

    #[test]
    fn bounds_a_zod_errors_issues() {
        let zod: JsError = JsError::new("[huge]")
            .with_name("ZodError")
            .with_prop("message", json!("[]"))
            .with_prop("issues", Value::Array(issues(50)));
        let described: DescribedError = as_description(describe_error(&zod.into()));
        assert_eq!(described.message, "Validation failed");
        assert_eq!(
            described.issues.expect("issues").issues.len(),
            MAX_REPORTED_ISSUES
        );
    }

    #[test]
    fn stringifies_a_non_error() {
        assert_eq!(
            describe_error(&Thrown::Value(json!(42))),
            ErrorDescription::Text("42".to_string())
        );
    }

    #[test]
    fn stops_following_causes_at_a_fixed_depth() {
        let mut err: JsError = JsError::new("root");
        for i in 0..20 {
            err = JsError::new(format!("level {i}")).with_cause(err);
        }
        let mut described: ErrorDescription = describe_error(&err.into());
        let mut depth: usize = 0;
        while let ErrorDescription::Error(error) = described {
            match error.cause {
                Some(cause) => {
                    described = cause;
                    depth += 1;
                }
                None => break,
            }
        }
        assert_eq!(depth, 5);
    }
}

mod is_severe_error_cases {
    use super::*;

    #[test]
    fn is_true_for_5xx_only() {
        assert!(is_severe_error(&ProsopoError::new(
            ErrorCode::Unexpected,
            TEST_1
        )));
        assert!(!is_severe_error(&ProsopoError::new(
            ErrorCode::Forbidden,
            TEST_1
        )));
    }
}

mod error_site {
    use super::*;

    #[test]
    fn accepts_only_prefix_dash_n() {
        for good in ["PROV-1", "KEYR-2", "A1-10", "9-9"] {
            assert!(ErrorSite::parse(good).is_some(), "{good}");
        }
        for bad in [
            "", "PROV", "PROV-", "PROV-0", "PROV-01", "prov-1", "PROV-1a", "-1", "PR OV-1",
        ] {
            assert!(ErrorSite::parse(bad).is_none(), "{bad}");
        }
    }
}
