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

//! provider/detectorLoadFailure.ts: why the widget had no detector to run, sent with an empty
//! token and stored on the session.

use crate::wire_enum::wire_enum;
use prosopo_api_route::schema::{array, object, string, Schema};
use serde::{Deserialize, Serialize};

wire_enum! {
    /// Where the widget's detector failed to start.
    pub enum DetectorLoadStage {
        /// The assign request failed or timed out.
        Assign: "assign" = "assign",
        /// The provider answered without a bundle.
        NoBundle: "noBundle" = "noBundle",
        /// The bundle arrived but the page would not run it.
        Import: "import" = "import",
    }
}

pub const DETECTOR_LOAD_ERROR_MAX_LENGTH: usize = 160;
pub const DETECTOR_LOAD_MAX_CSP_DIRECTIVES: usize = 4;
const CSP_DIRECTIVE_MAX_LENGTH: usize = 32;

/// `DetectorLoadFailureSchema`.
pub fn detector_load_failure_schema() -> Schema {
    object(vec![
        ("stage", DetectorLoadStage::schema()),
        ("error", string().max(DETECTOR_LOAD_ERROR_MAX_LENGTH as f64).optional()),
        (
            "cspDirectives",
            array(string().max(CSP_DIRECTIVE_MAX_LENGTH as f64))
                .max(DETECTOR_LOAD_MAX_CSP_DIRECTIVES as f64)
                .optional(),
        ),
    ])
}

/// `DetectorLoadFailure`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DetectorLoadFailure {
    pub stage: DetectorLoadStage,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub csp_directives: Option<Vec<String>>,
}
