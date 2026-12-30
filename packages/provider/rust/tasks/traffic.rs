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

//! tasks/spam/checkTrafficFilter.ts: which of a site's traffic categories (VPN, proxy, Tor,
//! abuser, datacenter, mobile, satellite, crawler) an IP falls in, the first match deciding,
//! and what the matches ask for.

use prosopo_captcha_severity::{harshest_policy, is_stricter_captcha_type, CaptchaPolicySeverityInput};
use prosopo_types::decision_machine::TrafficCategoryPolicies;
use prosopo_types::ipapi::{IpInfoResponse, IpInfoResult, ProviderType};
use prosopo_types::settings_types::{AudioSettings, IconOrderSettings, PuzzleSettings, TrafficCategoryException, TrafficCategoryPolicy};
use prosopo_types::reasons::ResultReason;
use prosopo_types::settings::{TrafficFilterAction, TRAFFIC_FILTER_REPUTATION_SCORE_THRESHOLD_DEFAULT};
use prosopo_types::{CaptchaType, JsNumber};
use serde::Deserialize;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum TrafficCategory {
    Vpn,
    Proxy,
    Tor,
    Abuser,
    Datacenter,
    Mobile,
    Satellite,
    Crawler,
}

impl TrafficCategory {
    pub const ALL: [TrafficCategory; 8] = [
        TrafficCategory::Vpn,
        TrafficCategory::Proxy,
        TrafficCategory::Tor,
        TrafficCategory::Abuser,
        TrafficCategory::Datacenter,
        TrafficCategory::Mobile,
        TrafficCategory::Satellite,
        TrafficCategory::Crawler,
    ];

    pub fn as_str(self) -> &'static str {
        match self {
            TrafficCategory::Vpn => "vpn",
            TrafficCategory::Proxy => "proxy",
            TrafficCategory::Tor => "tor",
            TrafficCategory::Abuser => "abuser",
            TrafficCategory::Datacenter => "datacenter",
            TrafficCategory::Mobile => "mobile",
            TrafficCategory::Satellite => "satellite",
            TrafficCategory::Crawler => "crawler",
        }
    }

    /// `categoryToReason`.
    pub fn reason(self) -> ResultReason {
        match self {
            TrafficCategory::Vpn => ResultReason::VpnBlocked,
            TrafficCategory::Proxy => ResultReason::ProxyBlocked,
            TrafficCategory::Tor => ResultReason::TorBlocked,
            TrafficCategory::Abuser => ResultReason::AbuserBlocked,
            TrafficCategory::Datacenter => ResultReason::DatacenterBlocked,
            TrafficCategory::Mobile => ResultReason::MobileBlocked,
            TrafficCategory::Satellite => ResultReason::SatelliteBlocked,
            TrafficCategory::Crawler => ResultReason::CrawlerBlocked,
        }
    }
}

/// A site's `trafficFilter` as the checks read it: any field may be absent.
#[derive(Debug, Clone, Default, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TrafficFilterView {
    #[serde(default)]
    pub vpn: Option<TrafficCategoryPolicy>,
    #[serde(default)]
    pub proxy: Option<TrafficCategoryPolicy>,
    #[serde(default)]
    pub tor: Option<TrafficCategoryPolicy>,
    #[serde(default)]
    pub abuser: Option<TrafficCategoryPolicy>,
    #[serde(default)]
    pub reputation_score_threshold: Option<f64>,
    #[serde(default)]
    pub datacenter: Option<TrafficCategoryPolicy>,
    #[serde(default)]
    pub datacenter_name_allowlist: Option<Vec<String>>,
    #[serde(default)]
    pub datacenter_name_denylist: Option<Vec<String>>,
    #[serde(default)]
    pub skip_extras_on_valid_dns_path: Option<bool>,
    #[serde(default)]
    pub market_countries: Option<Vec<String>>,
    #[serde(default)]
    pub mobile: Option<TrafficCategoryPolicy>,
    #[serde(default)]
    pub satellite: Option<TrafficCategoryPolicy>,
    #[serde(default)]
    pub crawler: Option<TrafficCategoryPolicy>,
}

impl TrafficFilterView {
    pub fn policy(&self, category: TrafficCategory) -> Option<&TrafficCategoryPolicy> {
        match category {
            TrafficCategory::Vpn => self.vpn.as_ref(),
            TrafficCategory::Proxy => self.proxy.as_ref(),
            TrafficCategory::Tor => self.tor.as_ref(),
            TrafficCategory::Abuser => self.abuser.as_ref(),
            TrafficCategory::Datacenter => self.datacenter.as_ref(),
            TrafficCategory::Mobile => self.mobile.as_ref(),
            TrafficCategory::Satellite => self.satellite.as_ref(),
            TrafficCategory::Crawler => self.crawler.as_ref(),
        }
    }

    /// `reputationScoreThreshold ?? trafficFilterReputationScoreThresholdDefault`.
    pub fn reputation_threshold(&self) -> f64 {
        self.reputation_score_threshold.unwrap_or(TRAFFIC_FILTER_REPUTATION_SCORE_THRESHOLD_DEFAULT)
    }

    /// `nameAllowlist`: the category's own list, and for datacenter the older top-level one.
    fn name_allowlist(&self, category: TrafficCategory) -> Vec<String> {
        let mut list: Vec<String> = self.policy(category).and_then(|policy| policy.name_allowlist.clone()).unwrap_or_default();
        if category == TrafficCategory::Datacenter {
            list.extend(self.datacenter_name_allowlist.clone().unwrap_or_default());
        }
        list
    }

    fn name_denylist(&self, category: TrafficCategory) -> Vec<String> {
        let mut list: Vec<String> = self.policy(category).and_then(|policy| policy.name_denylist.clone()).unwrap_or_default();
        if category == TrafficCategory::Datacenter {
            list.extend(self.datacenter_name_denylist.clone().unwrap_or_default());
        }
        list
    }
}

#[derive(Debug, Clone, PartialEq)]
pub struct TrafficFilterMatch {
    pub category: TrafficCategory,
    pub policy: TrafficCategoryPolicy,
}

#[derive(Debug, Clone, PartialEq)]
pub struct TrafficCheckResult {
    /// The first `block` match's reason, when there is one.
    pub blocked: Option<ResultReason>,
    pub matches: Vec<TrafficFilterMatch>,
}

/// `matchesNameList`: the datacenter, provider or ASN organisation name on the list, compared
/// with `normaliseForMatching` so punctuation, spacing, case and accents do not matter.
fn matches_name_list(ip_info: &IpInfoResult, list: &[String]) -> bool {
    if list.is_empty() {
        return false;
    }
    let candidates: Vec<String> = [&ip_info.datacenter_name, &ip_info.provider_name, &ip_info.asn_organization]
        .into_iter()
        .filter_map(|value| value.as_deref())
        .map(prosopo_util::normalise_for_matching)
        .filter(|value| !value.is_empty())
        .collect();
    if candidates.is_empty() {
        return false;
    }
    let normalised: Vec<String> = list.iter().map(|entry| prosopo_util::normalise_for_matching(entry)).collect();
    candidates.iter().any(|candidate| normalised.contains(candidate))
}

/// `isPrivateRelay`: iCloud Private Relay egress.
pub fn is_private_relay(ip_info: &IpInfoResult) -> bool {
    matches_name_list(ip_info, &["iCloud Private Relay".to_string()])
}

pub fn is_name_allowlisted(ip_info: &IpInfoResult, filter: &TrafficFilterView, category: TrafficCategory) -> bool {
    matches_name_list(ip_info, &filter.name_allowlist(category))
}

pub fn is_name_denylisted(ip_info: &IpInfoResult, filter: &TrafficFilterView, category: TrafficCategory) -> bool {
    matches_name_list(ip_info, &filter.name_denylist(category))
}

fn flag(value: Option<bool>) -> bool {
    value == Some(true)
}

fn is_isp(ip_info: &IpInfoResult) -> bool {
    ip_info.provider_type == Some(ProviderType::Isp)
}

/// A relay egress IP is a CDN node many Apple users share, so its flags describe the node, not
/// the visitor; nothing about relay makes an IP a Tor exit, so Tor is never exempt.
fn is_private_relay_exempt(ip_info: &IpInfoResult, category: TrafficCategory) -> bool {
    category != TrafficCategory::Tor && flag(ip_info.is_datacenter) && is_private_relay(ip_info)
}

/// `categoryApplies`: the denylist keeps the IP in whatever else holds; otherwise the
/// category's qualifier must hold and the IP be neither allowlisted nor relay egress.
pub fn category_applies(ip_info: &IpInfoResult, filter: &TrafficFilterView, category: TrafficCategory, qualifies: bool) -> bool {
    if is_name_denylisted(ip_info, filter, category) {
        return true;
    }
    if !qualifies || is_private_relay_exempt(ip_info, category) {
        return false;
    }
    !is_name_allowlisted(ip_info, filter, category)
}

/// `isEffectivelyDatacenter`: the flag only qualifies on a provider that is not an ISP.
pub fn is_effectively_datacenter(ip_info: &IpInfoResult, filter: &TrafficFilterView) -> bool {
    flag(ip_info.is_datacenter) && category_applies(ip_info, filter, TrafficCategory::Datacenter, !is_isp(ip_info))
}

/// `meetsReputationThreshold`: an address without a score never meets one.
pub fn meets_reputation_threshold(ip_info: &IpInfoResult, threshold: f64) -> bool {
    ip_info.reputation_score.is_some_and(|score| score.get() >= threshold)
}

/// The higher of the two abuser scores, absent ones counting as 0; only an exception's
/// deprecated `minAbuserScore` reads it.
fn max_abuser_score(ip_info: &IpInfoResult) -> f64 {
    math_max(ip_info.abuser_score.map_or(0.0, JsNumber::get), ip_info.company_abuser_score.map_or(0.0, JsNumber::get))
}

fn exception_score_applies(exception: &TrafficCategoryException, ip_info: &IpInfoResult) -> bool {
    if let Some(minimum) = exception.min_reputation_score {
        return meets_reputation_threshold(ip_info, minimum.get());
    }
    if let Some(minimum) = exception.min_abuser_score {
        return max_abuser_score(ip_info) >= minimum.get();
    }
    true
}

fn is_on_access_network(ip_info: &IpInfoResult, filter: &TrafficFilterView) -> bool {
    !flag(ip_info.is_vpn) && is_isp(ip_info) && !is_name_denylisted(ip_info, filter, TrafficCategory::Datacenter)
}

fn exception_applies(exception: &TrafficCategoryException, ip_info: &IpInfoResult, filter: &TrafficFilterView) -> bool {
    let market: &[String] = filter.market_countries.as_deref().unwrap_or_default();
    let country: Option<String> = ip_info.country_code.as_deref().map(|code| prosopo_logger::js_trim(code).to_uppercase()).filter(|code| !code.is_empty());
    if let Some(countries) = &exception.countries {
        if !country.as_ref().is_some_and(|code| countries.contains(code)) {
            return false;
        }
    }
    if let Some(in_market) = exception.in_market {
        let Some(code) = country.as_ref().filter(|_| !market.is_empty()) else {
            return false;
        };
        if market.contains(code) != in_market {
            return false;
        }
    }
    if exception.mobile.is_some_and(|mobile| flag(ip_info.is_mobile) != mobile) {
        return false;
    }
    if exception.isp.is_some_and(|isp| is_on_access_network(ip_info, filter) != isp) {
        return false;
    }
    exception_score_applies(exception, ip_info)
}

/// An exception as the policy it puts in the category's place: its conditions dropped.
fn exception_policy(exception: &TrafficCategoryException) -> TrafficCategoryPolicy {
    TrafficCategoryPolicy {
        action: exception.action,
        captcha_type: exception.captcha_type,
        pow_difficulty: exception.pow_difficulty,
        solved_images_count: exception.solved_images_count,
        puzzle_tolerance: exception.puzzle_tolerance,
        pad_bytes: exception.pad_bytes,
        puzzle: exception.puzzle.clone(),
        audio: exception.audio.clone(),
        icon_order_tolerance: exception.icon_order_tolerance,
        icon_order: exception.icon_order.clone(),
        exceptions: None,
        name_allowlist: None,
        name_denylist: None,
    }
}

/// `policyForIp`: the harshest exception the IP meets replaces the category's policy, a
/// `pass` one only when no other applies.
fn policy_for_ip(policy: &TrafficCategoryPolicy, ip_info: &IpInfoResult, filter: &TrafficFilterView) -> TrafficCategoryPolicy {
    let applicable: Vec<&TrafficCategoryException> =
        policy.exceptions.iter().flatten().filter(|exception| exception_applies(exception, ip_info, filter)).collect();
    let acting: Vec<&TrafficCategoryException> = applicable.iter().copied().filter(|exception| exception.action != TrafficFilterAction::Pass).collect();
    let chosen: Option<&TrafficCategoryException> = harshest_policy(
        &acting,
        |exception| CaptchaPolicySeverityInput {
            captcha_type: exception.captcha_type.map(CaptchaType::as_str),
            solved_images_count: exception.solved_images_count.map(JsNumber::get),
            severity: None,
            pow_difficulty: exception.pow_difficulty.map(JsNumber::get),
        },
        |exception| exception.action == TrafficFilterAction::Block,
    )
    .copied()
    .or_else(|| applicable.iter().copied().find(|exception| exception.action == TrafficFilterAction::Pass));
    chosen.map_or_else(|| policy.clone(), exception_policy)
}

/// `softenMobileProxyBlock`: carrier addresses are shared by many users, so a proxy block on one
/// is a challenge unless an applying exception conditioned on `mobile: true` blocks it.
fn soften_mobile_proxy_block(
    category: TrafficCategory,
    policy: &TrafficCategoryPolicy,
    resolved: TrafficCategoryPolicy,
    ip_info: &IpInfoResult,
    filter: &TrafficFilterView,
) -> TrafficCategoryPolicy {
    if category != TrafficCategory::Proxy || !flag(ip_info.is_mobile) || resolved.action != TrafficFilterAction::Block {
        return resolved;
    }
    let blocks_mobile_explicitly: bool = policy.exceptions.iter().flatten().any(|exception| {
        exception.mobile == Some(true) && exception.action == TrafficFilterAction::Block && exception_applies(exception, ip_info, filter)
    });
    if blocks_mobile_explicitly {
        return resolved;
    }
    TrafficCategoryPolicy { action: TrafficFilterAction::Challenge, ..resolved }
}

/// `evaluateIpInfo`: the first flag, in precedence order, whose category applies owns the IP;
/// only its policy is consulted, and a `pass` decides nothing.
fn evaluate(ip_info: Option<&IpInfoResponse>, filter: &TrafficFilterView, dns_extra: bool) -> Vec<TrafficFilterMatch> {
    let Some(IpInfoResponse::Valid(info)) = ip_info else {
        return Vec::new();
    };
    let flags: [(TrafficCategory, bool, bool); 8] = [
        (TrafficCategory::Tor, flag(info.is_tor), true),
        (TrafficCategory::Vpn, flag(info.is_vpn), true),
        (TrafficCategory::Proxy, flag(info.is_proxy), true),
        (TrafficCategory::Datacenter, flag(info.is_datacenter), !is_isp(info)),
        (TrafficCategory::Abuser, info.reputation_score.is_some(), meets_reputation_threshold(info, filter.reputation_threshold())),
        (TrafficCategory::Crawler, flag(info.is_crawler), !dns_extra),
        (TrafficCategory::Satellite, flag(info.is_satellite), true),
        (TrafficCategory::Mobile, flag(info.is_mobile), true),
    ];
    let Some((category, _, _)) = flags.into_iter().find(|(category, flagged, qualifies)| *flagged && category_applies(info, filter, *category, *qualifies)) else {
        return Vec::new();
    };
    let Some(policy) = filter.policy(category) else {
        return Vec::new();
    };
    let resolved: TrafficCategoryPolicy = soften_mobile_proxy_block(category, policy, policy_for_ip(policy, info, filter), info, filter);
    if resolved.action == TrafficFilterAction::Pass {
        return Vec::new();
    }
    vec![TrafficFilterMatch { category, policy: resolved }]
}

/// `checkTrafficFilter`: the client IP's match, then the DNS path's (unless the path checked
/// out and the site skips them); blocked by the first `block` match.
pub fn check_traffic_filter(ip_info: Option<&IpInfoResponse>, filter: &TrafficFilterView, extra_ip_infos: &[IpInfoResponse], dns_path_valid: Option<bool>) -> TrafficCheckResult {
    let mut matches: Vec<TrafficFilterMatch> = evaluate(ip_info, filter, false);
    let skip_extras: bool = filter.skip_extras_on_valid_dns_path == Some(true) && dns_path_valid == Some(true);
    if !skip_extras {
        for extra in extra_ip_infos {
            matches.extend(evaluate(Some(extra), filter, true));
        }
    }
    let blocked: Option<ResultReason> = matches.iter().find(|found| found.policy.action == TrafficFilterAction::Block).map(|found| found.category.reason());
    TrafficCheckResult { blocked, matches }
}

/// What the `challenge` matches ask a challenge to be: the strictest type, the highest
/// difficulty and round count, the tightest tolerances, the settings merged in order.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct ResolvedChallengePolicy {
    pub captcha_type: Option<CaptchaType>,
    pub pow_difficulty: Option<f64>,
    pub solved_images_count: Option<f64>,
    pub puzzle_tolerance: Option<f64>,
    pub puzzle_settings: Option<serde_json::Map<String, serde_json::Value>>,
    pub audio_settings: Option<serde_json::Map<String, serde_json::Value>>,
    pub icon_order_tolerance: Option<f64>,
    pub icon_order_settings: Option<serde_json::Map<String, serde_json::Value>>,
    pub source_categories: Vec<TrafficCategory>,
}

/// `Math.max` of two: NaN if either is.
fn math_max(a: f64, b: f64) -> f64 {
    if a.is_nan() || b.is_nan() {
        f64::NAN
    } else {
        a.max(b)
    }
}

fn math_min(a: f64, b: f64) -> f64 {
    if a.is_nan() || b.is_nan() {
        f64::NAN
    } else {
        a.min(b)
    }
}

fn highest(current: Option<f64>, next: Option<f64>) -> Option<f64> {
    match (current, next) {
        (current, None) => current,
        (None, next) => next,
        (Some(current), Some(next)) => Some(math_max(current, next)),
    }
}

fn tightest(current: Option<f64>, next: Option<f64>) -> Option<f64> {
    match (current, next) {
        (current, None) => current,
        (None, next) => next,
        (Some(current), Some(next)) => Some(math_min(current, next)),
    }
}

/// `{ ...(merged ?? {}), ...next }`.
fn merge_settings<T: serde::Serialize>(merged: Option<serde_json::Map<String, serde_json::Value>>, next: Option<&T>) -> Option<serde_json::Map<String, serde_json::Value>> {
    let Some(next) = next.and_then(|next| serde_json::to_value(next).ok()) else {
        return merged;
    };
    let mut out: serde_json::Map<String, serde_json::Value> = merged.unwrap_or_default();
    if let serde_json::Value::Object(fields) = next {
        for (key, value) in fields {
            out.insert(key, value);
        }
    }
    Some(out)
}

/// `resolveChallengePolicy`.
pub fn resolve_challenge_policy(matches: &[TrafficFilterMatch]) -> Option<ResolvedChallengePolicy> {
    let challenges: Vec<&TrafficFilterMatch> = matches.iter().filter(|found| found.policy.action == TrafficFilterAction::Challenge).collect();
    if challenges.is_empty() {
        return None;
    }
    let mut resolved: ResolvedChallengePolicy = ResolvedChallengePolicy::default();
    for found in &challenges {
        if is_stricter_captcha_type(found.policy.captcha_type.map(CaptchaType::as_str), resolved.captcha_type.map(CaptchaType::as_str)) {
            resolved.captcha_type = found.policy.captcha_type;
        }
    }
    let number = |value: &Option<JsNumber>| value.map(|value| value.get());
    for found in &challenges {
        let policy: &TrafficCategoryPolicy = &found.policy;
        resolved.pow_difficulty = highest(resolved.pow_difficulty, number(&policy.pow_difficulty));
        resolved.solved_images_count = highest(resolved.solved_images_count, number(&policy.solved_images_count));
        resolved.puzzle_tolerance = tightest(resolved.puzzle_tolerance, number(&policy.puzzle_tolerance));
        resolved.puzzle_settings = merge_settings::<PuzzleSettings>(resolved.puzzle_settings.take(), policy.puzzle.as_ref());
        resolved.audio_settings = merge_settings::<AudioSettings>(resolved.audio_settings.take(), policy.audio.as_ref());
        resolved.icon_order_tolerance = tightest(resolved.icon_order_tolerance, number(&policy.icon_order_tolerance));
        resolved.icon_order_settings = merge_settings::<IconOrderSettings>(resolved.icon_order_settings.take(), policy.icon_order.as_ref());
    }
    resolved.source_categories = challenges.iter().map(|found| found.category).collect();
    Some(resolved)
}

/// `resolvePadBytes`: the largest padding any match asks for.
pub fn resolve_pad_bytes(matches: &[TrafficFilterMatch]) -> Option<f64> {
    matches.iter().fold(None, |pad, found| highest(pad, found.policy.pad_bytes.map(|bytes| bytes.get())))
}

/// `TRAFFIC_FILTER_CATEGORIES`.
const TRAFFIC_FILTER_CATEGORIES: [&str; 8] = ["vpn", "proxy", "tor", "datacenter", "abuser", "mobile", "satellite", "crawler"];

/// `deriveTrafficPolicies` over the site's stored `trafficFilter`, as a machine's input carries
/// it: each configured category's policy as stored, or none when there are none.
pub fn derive_traffic_policies_json(filter: Option<&serde_json::Value>) -> Option<serde_json::Value> {
    let filter: &serde_json::Map<String, serde_json::Value> = filter?.as_object()?;
    let policies: serde_json::Map<String, serde_json::Value> = TRAFFIC_FILTER_CATEGORIES
        .iter()
        .filter_map(|category| filter.get(*category).filter(|policy| crate::tasks::frictionless::js_truthy(policy)).map(|policy| (category.to_string(), policy.clone())))
        .collect();
    (!policies.is_empty()).then_some(serde_json::Value::Object(policies))
}

/// `deriveTrafficPolicies`: the configured category policies, or none when there are none.
pub fn derive_traffic_policies(filter: Option<&TrafficFilterView>) -> Option<TrafficCategoryPolicies> {
    let filter: &TrafficFilterView = filter?;
    let policies: TrafficCategoryPolicies = TrafficCategoryPolicies {
        vpn: filter.vpn.clone(),
        proxy: filter.proxy.clone(),
        tor: filter.tor.clone(),
        datacenter: filter.datacenter.clone(),
        abuser: filter.abuser.clone(),
        mobile: filter.mobile.clone(),
        satellite: filter.satellite.clone(),
        crawler: filter.crawler.clone(),
    };
    (policies != TrafficCategoryPolicies::default()).then_some(policies)
}

/// checkTrafficFilter.unit.test.ts, "a proxy block on a mobile network".
#[cfg(test)]
mod mobile_proxy_tests {
    use super::*;
    use serde_json::json;

    fn proxy(mobile: bool) -> IpInfoResponse {
        IpInfoResponse::Valid(Box::new(IpInfoResult { is_proxy: Some(true), is_mobile: mobile.then_some(true), ..Default::default() }))
    }

    fn filter(value: serde_json::Value) -> TrafficFilterView {
        serde_json::from_value(value).expect("a filter")
    }

    fn policy(value: serde_json::Value) -> TrafficCategoryPolicy {
        serde_json::from_value(value).expect("a policy")
    }

    fn proxy_blocked(skip_extras: Option<bool>) -> TrafficFilterView {
        TrafficFilterView { skip_extras_on_valid_dns_path: skip_extras, ..filter(json!({ "proxy": { "action": "block", "padBytes": 1024 } })) }
    }

    fn challenged() -> Vec<TrafficFilterMatch> {
        vec![TrafficFilterMatch { category: TrafficCategory::Proxy, policy: policy(json!({ "action": "challenge", "padBytes": 1024 })) }]
    }

    #[test]
    fn challenges_a_mobile_proxy_instead_of_blocking_it() {
        let result: TrafficCheckResult = check_traffic_filter(Some(&proxy(true)), &proxy_blocked(None), &[], None);
        assert_eq!(result, TrafficCheckResult { blocked: None, matches: challenged() });
    }

    #[test]
    fn still_blocks_a_proxy_that_is_not_on_a_mobile_network() {
        let result: TrafficCheckResult = check_traffic_filter(Some(&proxy(false)), &proxy_blocked(None), &[], None);
        assert_eq!(result.blocked, Some(ResultReason::ProxyBlocked));
    }

    #[test]
    fn leaves_a_proxy_challenge_policy_unchanged_on_a_mobile_network() {
        let challenge: TrafficCategoryPolicy = policy(json!({ "action": "challenge", "captchaType": "image" }));
        let view: TrafficFilterView = TrafficFilterView { proxy: Some(challenge.clone()), ..Default::default() };
        let result: TrafficCheckResult = check_traffic_filter(Some(&proxy(true)), &view, &[], None);
        assert_eq!(result, TrafficCheckResult { blocked: None, matches: vec![TrafficFilterMatch { category: TrafficCategory::Proxy, policy: challenge }] });
    }

    #[test]
    fn blocks_a_mobile_proxy_when_a_mobile_exception_blocks_it() {
        let view: TrafficFilterView = filter(json!({ "proxy": { "action": "challenge", "exceptions": [{ "mobile": true, "action": "block" }] } }));
        let result: TrafficCheckResult = check_traffic_filter(Some(&proxy(true)), &view, &[], None);
        assert_eq!(result.blocked, Some(ResultReason::ProxyBlocked));
    }

    #[test]
    fn challenges_a_mobile_proxy_on_a_dns_peer_or_resolver_address() {
        let result: TrafficCheckResult = check_traffic_filter(None, &proxy_blocked(Some(false)), &[proxy(true)], None);
        assert_eq!(result, TrafficCheckResult { blocked: None, matches: challenged() });
    }

    #[test]
    fn still_blocks_a_non_mobile_proxy_on_a_dns_peer_or_resolver_address() {
        let result: TrafficCheckResult = check_traffic_filter(None, &proxy_blocked(Some(false)), &[proxy(false)], None);
        assert_eq!(result.blocked, Some(ResultReason::ProxyBlocked));
    }
}
