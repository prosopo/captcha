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

//! provider/challengeParams.ts: the per-challenge tuning a session was created with, keyed on
//! the type it was minted as. Written alongside the session's flat fields.

use crate::captcha_type::CaptchaType;
use crate::number::JsNumber;
use crate::schema_ext::discriminated_union;
use prosopo_api_route::schema::{literal, number, object, Schema};
use serde::{Deserialize, Serialize};
use serde_json::Value;

/// `ChallengeParams`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(tag = "type")]
pub enum ChallengeParams {
    #[serde(rename = "image", rename_all = "camelCase")]
    Image {
        #[serde(default, skip_serializing_if = "Option::is_none")]
        solved_images_count: Option<JsNumber>,
    },
    #[serde(rename = "pow", rename_all = "camelCase")]
    Pow {
        #[serde(default, skip_serializing_if = "Option::is_none")]
        pow_difficulty: Option<JsNumber>,
    },
    #[serde(rename = "puzzle")]
    Puzzle {
        #[serde(default, skip_serializing_if = "Option::is_none")]
        tolerance: Option<JsNumber>,
    },
    #[serde(rename = "iconOrder")]
    IconOrder {
        #[serde(default, skip_serializing_if = "Option::is_none")]
        tolerance: Option<JsNumber>,
    },
}

/// `ChallengeParamsSchema`.
pub fn challenge_params_schema() -> Schema {
    let option = |captcha_type: CaptchaType, field: &'static str| {
        (
            Value::from(captcha_type.as_str()),
            object(vec![
                ("type", literal(captcha_type.as_str())),
                (field, number().optional()),
            ]),
        )
    };
    discriminated_union(
        "type",
        vec![
            option(CaptchaType::Image, "solvedImagesCount"),
            option(CaptchaType::Pow, "powDifficulty"),
            option(CaptchaType::Puzzle, "tolerance"),
            option(CaptchaType::IconOrder, "tolerance"),
        ],
    )
}

/// The values `deriveChallengeParams` picks from.
#[derive(Debug, Clone, Copy, Default, PartialEq)]
pub struct ChallengeParamsSource {
    pub solved_images_count: Option<f64>,
    pub pow_difficulty: Option<f64>,
    pub puzzle_tolerance: Option<f64>,
    pub icon_order_tolerance: Option<f64>,
}

/// `deriveChallengeParams`. `None` for a type a session cannot be minted as, which the TS's
/// `ConcreteCaptchaType` parameter rules out.
pub fn derive_challenge_params(
    captcha_type: CaptchaType,
    source: &ChallengeParamsSource,
) -> Option<ChallengeParams> {
    let number = |value: Option<f64>| value.map(JsNumber::from);
    match captcha_type {
        CaptchaType::Image => Some(ChallengeParams::Image {
            solved_images_count: number(source.solved_images_count),
        }),
        CaptchaType::Pow => Some(ChallengeParams::Pow {
            pow_difficulty: number(source.pow_difficulty),
        }),
        CaptchaType::Puzzle => Some(ChallengeParams::Puzzle {
            tolerance: number(source.puzzle_tolerance),
        }),
        CaptchaType::IconOrder => Some(ChallengeParams::IconOrder {
            tolerance: number(source.icon_order_tolerance),
        }),
        _ => None,
    }
}
