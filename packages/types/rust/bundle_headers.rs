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

//! procaptcha-bundle/headers.ts and integration.ts: the headers the widget sends with every
//! provider request, and how the provider reads them.

use prosopo_util::js_trim as trim;
use std::sync::LazyLock;

pub const BUNDLE_VERSION_HEADER: &str = "X-Prosopo-Bundle-Version";
pub const BUNDLE_ORIGIN_HEADER: &str = "X-Prosopo-Bundle-Origin";
/// Names the platform that embedded the widget (e.g. "mc4wp").
pub const INTEGRATION_HEADER: &str = "x-prosopo-integration";

const MAX_ORIGIN_LENGTH: usize = 255;

static BUNDLE_VERSION: LazyLock<regex::Regex> = LazyLock::new(|| {
    regex::Regex::new(r"^(?:[0-9]{1,4}\.[0-9]{1,4}\.[0-9]{1,4}(?:-[0-9A-Za-z.-]{1,32})?|dev)$")
        .expect("pattern compiles")
});

static INTEGRATION_NAME: LazyLock<regex::Regex> =
    LazyLock::new(|| regex::Regex::new(r"^[a-z0-9][a-z0-9_-]{0,31}$").expect("pattern compiles"));

/// `normaliseBundleVersion`: a release number ("3.9.6", "3.9.6-rc.1") or "dev".
pub fn normalise_bundle_version(value: Option<&str>) -> Option<String> {
    let version: &str = trim(value?);
    (!version.is_empty() && BUNDLE_VERSION.is_match(version)).then(|| version.to_string())
}

/// `normaliseBundleOrigin`: the http(s) origin of a URL-like value.
pub fn normalise_bundle_origin(value: Option<&str>) -> Option<String> {
    let value: &str = value.filter(|value| !value.is_empty())?;
    if value.encode_utf16().count() > MAX_ORIGIN_LENGTH {
        return None;
    }
    let url: url::Url = url::Url::parse(value).ok()?;
    matches!(url.scheme(), "https" | "http").then(|| url.origin().ascii_serialization())
}

/// `normaliseIntegration`: lowercased, and only a short slug.
pub fn normalise_integration(value: Option<&str>) -> Option<String> {
    let name: String = trim(value?).to_lowercase();
    (!name.is_empty() && INTEGRATION_NAME.is_match(&name)).then_some(name)
}

/// `integrationHeaders`.
pub fn integration_headers(integration: Option<&str>) -> Vec<(&'static str, String)> {
    normalise_integration(integration)
        .map(|name| vec![(INTEGRATION_HEADER, name)])
        .unwrap_or_default()
}
