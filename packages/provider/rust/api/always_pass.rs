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

//! api/alwaysPass.ts: a site key whose settings say `alwaysPass` has every submission and every
//! verify approved, whatever the real verdict, which is logged beside it.

use prosopo_database::clients::ClientRecord;
use prosopo_logger::{LogRecord, Logger};
use prosopo_types::captcha_type::CaptchaType;
use serde_json::json;

/// Where the approval is forced.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum AlwaysPassStage {
    Submit,
    Verify,
}

impl AlwaysPassStage {
    pub fn as_str(self) -> &'static str {
        match self {
            AlwaysPassStage::Submit => "submit",
            AlwaysPassStage::Verify => "verify",
        }
    }
}

/// `forceAlwaysPass`: whether the site forces approval, logged with the verdict it overrides.
pub fn force_always_pass(client: &ClientRecord, logger: &Logger, stage: AlwaysPassStage, captcha_type: CaptchaType, real_verdict: bool) -> bool {
    if client.settings.as_ref().and_then(|settings| settings.get_bool("alwaysPass").ok()) != Some(true) {
        return false;
    }
    logger.info(|| {
        LogRecord::msg("alwaysPass site key - forcing approval").with_data(json!({
            "siteKey": client.account,
            "stage": stage.as_str(),
            "captchaType": captcha_type.as_str(),
            "realVerdict": real_verdict,
        }))
    });
    true
}
