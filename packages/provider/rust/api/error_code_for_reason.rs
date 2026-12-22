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

//! errorCodeForReason.ts: a request validation outcome (a `ResultReason` or another
//! translation key) as the error code the widget branches on.

use prosopo_common::coded::ErrorCode;

/// Reasons whose code is not the key without its namespace.
const RENAMED: [(&str, ErrorCode); 3] = [
    ("API.INVALID_SITE_KEY", ErrorCode::SiteKeyInvalid),
    ("API.UNAUTHORIZED_ORIGIN_URL", ErrorCode::OriginNotAllowed),
    ("API.BAD_REQUEST", ErrorCode::InvalidRequest),
];

/// `errorCodeForReason`: the key without its namespace (`API.VPN_BLOCKED` is `VPN_BLOCKED`),
/// or `fallback` for a reason with no code of its own.
pub fn error_code_for_reason(reason: Option<&str>, fallback: ErrorCode) -> ErrorCode {
    let Some(reason) = reason else {
        return fallback;
    };
    if let Some((_, code)) = RENAMED.iter().find(|(renamed, _)| *renamed == reason) {
        return *code;
    }
    let unprefixed: &str = reason.split_once('.').map_or(reason, |(_, rest)| rest);
    ErrorCode::parse(unprefixed).unwrap_or(fallback)
}

#[cfg(test)]
mod tests {
    //! tests/unit/api/errorCodeForReason.unit.test.ts
    use super::*;

    const DEFAULT: ErrorCode = ErrorCode::InvalidRequest;

    #[test]
    fn strips_the_namespace_from_a_reason_that_names_a_code() {
        assert_eq!(error_code_for_reason(Some("API.VPN_BLOCKED"), DEFAULT).as_str(), "VPN_BLOCKED");
        assert_eq!(error_code_for_reason(Some("CAPTCHA.NO_SESSION_FOUND"), DEFAULT).as_str(), "NO_SESSION_FOUND");
    }

    #[test]
    fn maps_a_renamed_reason_to_its_code() {
        assert_eq!(error_code_for_reason(Some("API.INVALID_SITE_KEY"), DEFAULT), ErrorCode::SiteKeyInvalid);
        assert_eq!(error_code_for_reason(Some("API.UNAUTHORIZED_ORIGIN_URL"), DEFAULT), ErrorCode::OriginNotAllowed);
        assert_eq!(error_code_for_reason(Some("API.BAD_REQUEST"), DEFAULT), ErrorCode::InvalidRequest);
    }

    #[test]
    fn accepts_a_bare_code() {
        assert_eq!(error_code_for_reason(Some("TOR_BLOCKED"), DEFAULT).as_str(), "TOR_BLOCKED");
    }

    #[test]
    fn falls_back_for_a_missing_or_unknown_reason() {
        assert_eq!(error_code_for_reason(None, DEFAULT), ErrorCode::InvalidRequest);
        assert_eq!(error_code_for_reason(Some("API.SOMETHING_ELSE"), DEFAULT), ErrorCode::InvalidRequest);
        assert_eq!(error_code_for_reason(Some("API.SOMETHING_ELSE"), ErrorCode::Forbidden), ErrorCode::Forbidden);
        assert_eq!(error_code_for_reason(Some("API.toString"), DEFAULT), ErrorCode::InvalidRequest);
    }
}
