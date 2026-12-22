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

//! client/siteverify.ts: what siteverify answers when the provider gives no verdict within
//! the site's budget, and the cache of each site's last policy.

use crate::number::JsNumber;
use crate::wire_enum::wire_enum;
use indexmap::IndexMap;
use prosopo_api_route::schema::{number, object, Schema};
use serde::{Deserialize, Serialize};
use serde_json::Value;

wire_enum! {
    pub enum SiteverifyTimeoutAction {
        /// Verified, with a neutral score, so a Prosopo outage does not lock the
        /// site's users out.
        Approve: "Approve" = "approve",
        /// Not verified, so an overloaded provider cannot turn bot tokens into
        /// passes.
        Reject: "Reject" = "reject",
    }
}

pub const SITEVERIFY_TIMEOUT_ACTION_DEFAULT: SiteverifyTimeoutAction =
    SiteverifyTimeoutAction::Approve;
pub const SITEVERIFY_BUDGET_MS_DEFAULT: f64 = 5_000.0;
/// The hosted siteverify Lambda is killed at 10s, and needs ~1s for the provider list and its
/// own overhead below the budget.
pub const SITEVERIFY_BUDGET_MS_MIN: f64 = 2_000.0;
pub const SITEVERIFY_BUDGET_MS_MAX: f64 = 8_000.0;

pub fn siteverify_budget_ms_field_schema() -> Schema {
    number()
        .int()
        .min(SITEVERIFY_BUDGET_MS_MIN)
        .max(SITEVERIFY_BUDGET_MS_MAX)
}

/// `SiteverifySettingsSchema`.
pub fn siteverify_settings_schema() -> Schema {
    object(vec![
        ("onTimeout", SiteverifyTimeoutAction::schema().optional()),
        ("budgetMs", siteverify_budget_ms_field_schema().optional()),
    ])
}

/// `ISiteverifySettings`.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SiteverifySettings {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub on_timeout: Option<SiteverifyTimeoutAction>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub budget_ms: Option<JsNumber>,
}

/// `SiteverifyPolicy`: the settings with every field resolved.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SiteverifyPolicy {
    pub on_timeout: SiteverifyTimeoutAction,
    pub budget_ms: JsNumber,
}

/// `siteverifyPolicyDefault`.
pub const SITEVERIFY_POLICY_DEFAULT: SiteverifyPolicy = SiteverifyPolicy {
    on_timeout: SITEVERIFY_TIMEOUT_ACTION_DEFAULT,
    budget_ms: JsNumber(SITEVERIFY_BUDGET_MS_DEFAULT),
};

/// `resolveSiteverifyPolicy`.
pub fn resolve_siteverify_policy(settings: Option<&SiteverifySettings>) -> SiteverifyPolicy {
    SiteverifyPolicy {
        on_timeout: settings
            .and_then(|settings| settings.on_timeout)
            .unwrap_or(SITEVERIFY_POLICY_DEFAULT.on_timeout),
        budget_ms: settings
            .and_then(|settings| settings.budget_ms)
            .unwrap_or(SITEVERIFY_POLICY_DEFAULT.budget_ms),
    }
}

const SITEVERIFY_POLICY_CACHE_LIMIT: usize = 1_000;

/// `SiteverifyPolicyCache`: the last policy each site key's provider sent back, so siteverify
/// can apply it when the provider is the thing not answering. Bounded because siteverify is
/// public: the least recently stored key is evicted.
#[derive(Debug, Clone)]
pub struct SiteverifyPolicyCache {
    policies: IndexMap<String, SiteverifyPolicy>,
    limit: usize,
}

impl Default for SiteverifyPolicyCache {
    fn default() -> SiteverifyPolicyCache {
        SiteverifyPolicyCache::new(SITEVERIFY_POLICY_CACHE_LIMIT)
    }
}

impl SiteverifyPolicyCache {
    pub fn new(limit: usize) -> SiteverifyPolicyCache {
        SiteverifyPolicyCache {
            policies: IndexMap::new(),
            limit,
        }
    }

    pub fn get(&self, site_key: &str) -> SiteverifyPolicy {
        self.policies
            .get(site_key)
            .copied()
            .unwrap_or(SITEVERIFY_POLICY_DEFAULT)
    }

    /// `set`: the settings a verify response carried, as JSON. Anything the settings schema
    /// rejects is ignored.
    pub fn set(&mut self, site_key: &str, settings: Option<&Value>) {
        let Some(settings) = settings else {
            return;
        };
        let Ok(Some(parsed)) = siteverify_settings_schema().safe_parse(Some(settings)) else {
            return;
        };
        let Ok(parsed) = serde_json::from_value::<SiteverifySettings>(parsed) else {
            return;
        };
        self.policies.shift_remove(site_key);
        self.policies
            .insert(site_key.to_string(), resolve_siteverify_policy(Some(&parsed)));
        if self.policies.len() > self.limit {
            self.policies.shift_remove_index(0);
        }
    }

    pub fn len(&self) -> usize {
        self.policies.len()
    }

    pub fn is_empty(&self) -> bool {
        self.policies.is_empty()
    }
}
