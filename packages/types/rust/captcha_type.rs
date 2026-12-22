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

use prosopo_api_route::schema::{native_enum, string_enum, Data, Schema};
use serde::{Deserialize, Serialize};
use serde_json::Value;
use std::fmt;
use std::str::FromStr;

/// The doc comment of `CaptchaType::Authenticated`, given to both rustdoc and the generated
/// TypeScript.
macro_rules! authenticated_doc {
    () => {
        " Web Bot Auth verified — no user-facing challenge. Issued only by the
 frictionless flow when the request carried a valid Ed25519 signature
 per RFC 9421 / draft-meunier-web-bot-auth AND no operator-authored
 Block/Restrict rule matched the verified Signature-Agent URL. The
 widget renders a \"Verified agent\" badge and auto-submits the token.
 The captcha record carries `webBotAuthAgent` + `clientIp` so the
 verify path can enforce IP binding.
"
    };
}

/// `CaptchaType`, serialised as its TS string value.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum CaptchaType {
    Image,
    Pow,
    Frictionless,
    Puzzle,
    Audio,
    IconOrder,
    #[doc = authenticated_doc!()]
    Authenticated,
}

impl CaptchaType {
    /// In TS declaration order, as `Object.values(CaptchaType)`.
    pub const ALL: [CaptchaType; 7] = [
        CaptchaType::Image,
        CaptchaType::Pow,
        CaptchaType::Frictionless,
        CaptchaType::Puzzle,
        CaptchaType::Audio,
        CaptchaType::IconOrder,
        CaptchaType::Authenticated,
    ];

    /// The TS member names, in declaration order.
    pub const TS_KEYS: [&'static str; 7] = [
        "image",
        "pow",
        "frictionless",
        "puzzle",
        "audio",
        "iconOrder",
        "authenticated",
    ];

    /// The enum's doc comment and each member's, for the generated TypeScript, as
    /// `wire_enum!` gives them.
    pub const TS_DOC: &'static str = "";
    pub const TS_DOCS: [&'static str; 7] = [
        "",
        "",
        "",
        "",
        "",
        "",
        authenticated_doc!(),
    ];

    pub fn as_str(self) -> &'static str {
        match self {
            CaptchaType::Image => "image",
            CaptchaType::Pow => "pow",
            CaptchaType::Frictionless => "frictionless",
            CaptchaType::Puzzle => "puzzle",
            CaptchaType::Audio => "audio",
            CaptchaType::IconOrder => "iconOrder",
            CaptchaType::Authenticated => "authenticated",
        }
    }

    /// `SelectableCaptchaTypeSchema`: audio is only served as an accessibility alternative.
    pub fn is_selectable(self) -> bool {
        self != CaptchaType::Audio
    }

    /// `isChallengeCaptchaType`: a challenge a user can be asked to solve, so one with a
    /// verify endpoint, a usage counter and a decision-machine input.
    pub fn is_challenge(self) -> bool {
        CHALLENGE_CAPTCHA_TYPES.contains(&self)
    }

    /// `isConcreteCaptchaType`: a challenge a session can be minted as. Audio is only ever the
    /// accessibility alternative on a session that already exists.
    pub fn is_concrete(self) -> bool {
        CONCRETE_CAPTCHA_TYPES.contains(&self)
    }

    /// `isInteractiveCaptchaType`: a visual challenge a PoW solve can escalate into.
    pub fn is_interactive(self) -> bool {
        INTERACTIVE_CAPTCHA_TYPES.contains(&self)
    }

    /// `DecisionMachineCaptchaTypeSchema`, now `ChallengeCaptchaTypeSchema`.
    pub fn is_decision_machine_type(self) -> bool {
        self.is_challenge()
    }
}

/// `CHALLENGE_CAPTCHA_TYPES`, in TS order.
pub const CHALLENGE_CAPTCHA_TYPES: [CaptchaType; 5] = [
    CaptchaType::Pow,
    CaptchaType::Image,
    CaptchaType::Puzzle,
    CaptchaType::IconOrder,
    CaptchaType::Audio,
];

/// `CONCRETE_CAPTCHA_TYPES`.
pub const CONCRETE_CAPTCHA_TYPES: [CaptchaType; 4] = [
    CaptchaType::Pow,
    CaptchaType::Image,
    CaptchaType::Puzzle,
    CaptchaType::IconOrder,
];

/// `INTERACTIVE_CAPTCHA_TYPES`.
pub const INTERACTIVE_CAPTCHA_TYPES: [CaptchaType; 3] =
    [CaptchaType::Image, CaptchaType::Puzzle, CaptchaType::IconOrder];

/// `ChallengeCaptchaTypeSchema`.
pub fn challenge_captcha_type_schema() -> Schema {
    string_enum(&CHALLENGE_CAPTCHA_TYPES.map(CaptchaType::as_str))
}

/// `ConcreteCaptchaTypeSchema`.
pub fn concrete_captcha_type_schema() -> Schema {
    string_enum(&CONCRETE_CAPTCHA_TYPES.map(CaptchaType::as_str))
}

/// `InteractiveCaptchaTypeSchema`.
pub fn interactive_captcha_type_schema() -> Schema {
    string_enum(&INTERACTIVE_CAPTCHA_TYPES.map(CaptchaType::as_str))
}

impl fmt::Display for CaptchaType {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(self.as_str())
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct UnknownCaptchaType(pub String);

impl fmt::Display for UnknownCaptchaType {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "unknown captcha type {:?}", self.0)
    }
}

impl std::error::Error for UnknownCaptchaType {}

impl FromStr for CaptchaType {
    type Err = UnknownCaptchaType;

    fn from_str(value: &str) -> Result<CaptchaType, UnknownCaptchaType> {
        CaptchaType::ALL
            .into_iter()
            .find(|captcha_type| captcha_type.as_str() == value)
            .ok_or_else(|| UnknownCaptchaType(value.to_string()))
    }
}

/// `CaptchaTypeSchema`.
pub fn captcha_type_schema() -> Schema {
    native_enum(&CaptchaType::ALL.map(CaptchaType::as_str))
}

/// `SelectableCaptchaTypeSchema`.
pub fn selectable_captcha_type_schema() -> Schema {
    captcha_type_schema().refine(
        |value: &Data| value.as_ref().and_then(Value::as_str) != Some(CaptchaType::Audio.as_str()),
        Some("audio is only served as an accessibility alternative".to_string()),
    )
}
