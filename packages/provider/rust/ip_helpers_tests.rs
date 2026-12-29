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

//! The cases main's TS unit tests added for the IP helpers: services/ipComparison.unit.test.ts,
//! util.evaluateIpValidationRules.unit.test.ts, util.deepValidateIpAddress.rules.unit.test.ts,
//! util.unit.test.ts, utils/hashUserIp.unit.test.ts and rules/lang.unit.test.ts.

use crate::hashing::hash_user_ip;
use crate::ip_comparison::{compare_ips, IpInfoLookup, LookupFuture};
use crate::ip_validation::{deep_validate_ip_address, encode_string_address, evaluate_ip_validation_rules, get_ip_address, IpCheck};
use crate::tasks::frictionless::{check_lang_rules, LangScore};
use prosopo_logger::{get_logger, LogLevel, Logger};
use prosopo_types::ipapi::{IpComparisonResponse, IpComparisonResult, IpInfoResponse};
use prosopo_types::settings::IPValidationAction;
use prosopo_types::settings_types::IPValidationRules;
use serde_json::{json, Value};
use std::collections::HashMap;
use std::sync::atomic::{AtomicUsize, Ordering};

fn quiet() -> Logger {
    get_logger(LogLevel::Error, "test")
}

struct Infos {
    infos: HashMap<String, IpInfoResponse>,
    lookups: AtomicUsize,
}

impl IpInfoLookup for Infos {
    fn lookup<'a>(&'a self, ip: &'a str) -> LookupFuture<'a> {
        self.lookups.fetch_add(1, Ordering::SeqCst);
        let response: IpInfoResponse = self.infos.get(ip).cloned().unwrap_or_else(|| IpInfoResponse::error("unknown", ip));
        Box::pin(async move { response })
    }
}

fn info(fields: Value) -> IpInfoResponse {
    let mut base: Value = json!({ "isValid": true, "isVPN": false, "isProxy": false, "isTor": false, "country": "United Kingdom", "countryCode": "GB" });
    if let (Some(base), Some(fields)) = (base.as_object_mut(), fields.as_object()) {
        base.extend(fields.clone());
    }
    serde_json::from_value(base).expect("an IP info response")
}

fn service(infos: Vec<IpInfoResponse>) -> Infos {
    Infos {
        infos: infos
            .into_iter()
            .map(|info| {
                let ip: String = match &info {
                    IpInfoResponse::Valid(result) => result.ip.clone().unwrap_or_default(),
                    IpInfoResponse::Invalid(error) => error.ip.clone(),
                };
                (ip, info)
            })
            .collect(),
        lookups: AtomicUsize::new(0),
    }
}

fn with_ip(ip: &str, fields: Value) -> Value {
    let mut fields: Value = fields;
    if let Some(object) = fields.as_object_mut() {
        object.insert("ip".to_string(), json!(ip));
    }
    fields
}

async fn different_providers(ip1: &str, ip2: &str, first: Value, second: Value) -> bool {
    let infos: Infos = service(vec![info(with_ip(ip1, first)), info(with_ip(ip2, second))]);
    match compare_ips(ip1, ip2, &infos).await {
        IpComparisonResponse::Result(result) => result.comparison.expect("a comparison").different_providers,
        IpComparisonResponse::Error(error) => panic!("{}", error.error),
    }
}

#[tokio::test]
async fn treats_a_shared_asn_as_the_same_provider_when_the_names_differ() {
    let v6: &str = "240b:12:a381:3a10:19f7:6f28:b80f:4de1";
    let differ: bool = different_providers(
        "14.8.163.129",
        v6,
        json!({ "providerName": "KDDI CORPORATION", "asnNumber": 2516, "asnOrganization": "KDDI CORPORATION" }),
        json!({ "providerName": "Japan Internet Xing Co., Ltd.", "asnNumber": 2516, "asnOrganization": "KDDI CORPORATION" }),
    )
    .await;
    assert!(!differ);
}

#[tokio::test]
async fn treats_a_shared_name_as_the_same_provider_when_the_asns_differ() {
    let differ: bool =
        different_providers("74.125.0.1", "2600:1700::1", json!({ "providerName": "AT&T Services, Inc.", "asnNumber": 6389 }), json!({ "providerName": "AT&T Services, Inc.", "asnNumber": 7018 })).await;
    assert!(!differ);
}

#[tokio::test]
async fn reports_different_providers_when_both_asn_and_name_differ() {
    let differ: bool =
        different_providers("14.8.163.129", "126.0.0.1", json!({ "providerName": "KDDI CORPORATION", "asnNumber": 2516 }), json!({ "providerName": "SoftBank Corp.", "asnNumber": 17676 })).await;
    assert!(differ);
}

#[tokio::test]
async fn does_not_treat_two_missing_asns_as_a_match() {
    let differ: bool = different_providers("8.8.8.8", "1.1.1.1", json!({ "providerName": "Provider A" }), json!({ "providerName": "Provider B" })).await;
    assert!(differ);
}

#[tokio::test]
async fn propagates_the_reputation_score_onto_both_ip_details() {
    let infos: Infos = service(vec![info(json!({ "ip": "8.8.8.8", "reputationScore": 0.12 })), info(json!({ "ip": "1.1.1.1" }))]);
    let IpComparisonResponse::Result(result) = compare_ips("8.8.8.8", "1.1.1.1", &infos).await else {
        panic!("a comparison");
    };
    let comparison = result.comparison.expect("a comparison");
    assert_eq!(comparison.ip1_details.reputation_score.map(|score| score.get()), Some(0.12));
    assert_eq!(comparison.ip2_details.reputation_score, None);
}

fn rules(extra: Value) -> IPValidationRules {
    let mut base: Value = json!({
        "enabled": true,
        "actions": {
            "countryChangeAction": "reject",
            "cityChangeAction": "flag",
            "ispChangeAction": "flag",
            "distanceExceedAction": "reject",
            "abuseScoreExceedAction": "reject",
        },
        "distanceThresholdKm": 1000,
        "requireAllConditions": false,
        "forceConsistentIp": false,
    });
    if let (Some(base), Some(extra)) = (base.as_object_mut(), extra.as_object()) {
        base.extend(extra.clone());
    }
    serde_json::from_value(base).expect("rules")
}

fn details(fields: Value) -> Value {
    let mut base: Value = json!({ "provider": "BT", "connectionType": "residential", "country": "Japan", "countryCode": "JP", "city": "Tokyo" });
    if let (Some(base), Some(fields)) = (base.as_object_mut(), fields.as_object()) {
        base.extend(fields.clone());
    }
    base
}

fn comparison(ip1: &str, ip2: &str, first: Value, second: Value, different_providers: bool, any_vpn_or_proxy: bool) -> IpComparisonResult {
    serde_json::from_value(json!({
        "ipsMatch": false,
        "ip1": ip1,
        "ip2": ip2,
        "comparison": {
            "differentProviders": different_providers,
            "differentConnectionTypes": false,
            "distanceKm": 1500,
            "anyVpnOrProxy": any_vpn_or_proxy,
            "ip1Details": details(first),
            "ip2Details": details(second),
        },
    }))
    .expect("a comparison")
}

fn dual_stack(ip2: &str, first: Value, second: Value, any_vpn_or_proxy: bool) -> IPValidationAction {
    let rules: IPValidationRules = rules(json!({ "actions": { "countryChangeAction": "reject", "cityChangeAction": "reject", "ispChangeAction": "reject", "distanceExceedAction": "reject", "abuseScoreExceedAction": "reject" } }));
    evaluate_ip_validation_rules(&comparison("203.0.113.7", ip2, first, second, true, any_vpn_or_proxy), &rules, &quiet()).action
}

#[test]
fn skips_isp_city_and_distance_rules_for_an_ipv4_ipv6_pair_in_one_country() {
    let action: IPValidationAction = dual_stack("2001:db8::7", json!({ "provider": "KDDI" }), json!({ "provider": "Xing", "city": "Osaka" }), false);
    assert_eq!(action, IPValidationAction::Allow);
}

#[test]
fn treats_an_ipv4_mapped_ipv6_address_as_ipv4() {
    let rules: IPValidationRules = rules(json!({ "actions": { "countryChangeAction": "reject", "cityChangeAction": "reject", "ispChangeAction": "reject", "distanceExceedAction": "reject", "abuseScoreExceedAction": "reject" } }));
    let pair: IpComparisonResult = comparison("::ffff:203.0.113.7", "198.51.100.9", json!({ "provider": "KDDI" }), json!({ "provider": "Xing" }), true, false);
    assert_eq!(evaluate_ip_validation_rules(&pair, &rules, &quiet()).action, IPValidationAction::Reject);
}

#[test]
fn does_not_skip_when_both_addresses_are_in_the_same_family() {
    assert_eq!(dual_stack("198.51.100.9", json!({ "provider": "KDDI" }), json!({ "provider": "Xing" }), false), IPValidationAction::Reject);
}

#[test]
fn does_not_skip_when_the_countries_differ() {
    assert_eq!(dual_stack("2001:db8::7", json!({}), json!({ "country": "Germany", "countryCode": "DE" }), false), IPValidationAction::Reject);
}

#[test]
fn does_not_skip_when_either_side_is_a_datacenter() {
    assert_eq!(dual_stack("2001:db8::7", json!({ "provider": "KDDI" }), json!({ "provider": "Xing", "connectionType": "datacenter" }), false), IPValidationAction::Reject);
}

#[test]
fn does_not_skip_when_either_side_is_a_vpn_or_proxy() {
    assert_eq!(dual_stack("2001:db8::7", json!({ "provider": "KDDI" }), json!({ "provider": "Xing" }), true), IPValidationAction::Reject);
}

#[test]
fn still_applies_the_reputation_rule_to_a_dual_stack_pair() {
    assert_eq!(dual_stack("2001:db8::7", json!({ "provider": "KDDI" }), json!({ "provider": "Xing", "reputationScore": 0.5 }), false), IPValidationAction::Reject);
}

#[test]
fn rejects_when_the_reputation_score_meets_the_threshold_and_ignores_abuser_scores() {
    let quiet: Logger = quiet();
    let same = |first: Value, second: Value| comparison("203.0.113.7", "203.0.113.200", first, second, false, false);
    let rules: IPValidationRules = rules(json!({ "reputationScoreThreshold": 0.26 }));
    let at_threshold = evaluate_ip_validation_rules(&same(json!({}), json!({ "reputationScore": 0.26 })), &rules, &quiet);
    assert_eq!(at_threshold.action, IPValidationAction::Reject);
    assert_eq!(at_threshold.error_message.as_deref(), Some("Reputation score 0.2600 is at or above threshold 0.26"));
    let challenge_side = evaluate_ip_validation_rules(&same(json!({ "reputationScore": 0.9 }), json!({})), &rules, &quiet);
    assert_eq!(challenge_side.action, IPValidationAction::Reject);
    assert_eq!(evaluate_ip_validation_rules(&same(json!({ "reputationScore": 0.1 }), json!({ "reputationScore": 0.25 })), &rules, &quiet).action, IPValidationAction::Allow);
    assert_eq!(evaluate_ip_validation_rules(&same(json!({}), json!({})), &rules, &quiet).action, IPValidationAction::Allow);
    assert_eq!(evaluate_ip_validation_rules(&same(json!({ "abuserScore": 1 }), json!({ "abuserScore": 1 })), &rules, &quiet).action, IPValidationAction::Allow);
}

async fn deep(ip: &str, challenge: &str) -> (IpCheck, usize) {
    let infos: Infos = service(vec![
        info(json!({ "ip": ip, "providerName": "A", "city": "Leeds", "reputationScore": 0.99 })),
        info(json!({ "ip": challenge, "providerName": "B", "city": "London" })),
    ]);
    let rules: IPValidationRules = rules(json!({}));
    let check: IpCheck = deep_validate_ip_address(ip, &get_ip_address(challenge).expect("an address"), &quiet(), &infos, Some(&rules), None).await;
    (check, infos.lookups.load(Ordering::SeqCst))
}

#[tokio::test]
async fn allows_a_rotated_ipv6_address_inside_the_same_64_without_consulting_ipinfo() {
    let (check, lookups) = deep("2001:db8:abcd:1234:9f3a:2b01:cc:77", "2001:db8:abcd:1234::1").await;
    assert!(check.is_valid && check.error_message.is_none());
    assert_eq!(lookups, 0);
}

#[tokio::test]
async fn allows_a_neighbouring_ipv4_address_inside_the_same_24_without_consulting_ipinfo() {
    let (check, lookups) = deep("203.0.113.109", "203.0.113.108").await;
    assert!(check.is_valid && check.error_message.is_none());
    assert_eq!(lookups, 0);
}

#[tokio::test]
async fn still_checks_addresses_outside_the_challenge_network() {
    let (v6, v6_lookups) = deep("2001:db8:abcd:5678::1", "2001:db8:abcd:1234::1").await;
    assert!(!v6.is_valid);
    assert_eq!(v6_lookups, 2);
    let (v4, v4_lookups) = deep("203.0.114.7", "203.0.113.7").await;
    assert!(!v4.is_valid);
    assert_eq!(v4_lookups, 2);
}

#[test]
fn throws_coded_errors_for_an_invalid_address_or_ip() {
    assert_eq!(encode_string_address("not an address").expect_err("invalid").error_id(), "INVALID_DATA:PROV-77");
    assert_eq!(get_ip_address("not an ip").expect_err("invalid").error_id(), "INVALID_IP:PROV-78");
}

#[test]
fn keeps_the_first_widget_slot_on_the_original_hash_and_gives_later_slots_their_own() {
    assert_eq!(hash_user_ip("user", "1.2.3.4", "site", Some(0.0)), hash_user_ip("user", "1.2.3.4", "site", None));
    let hashes: std::collections::HashSet<String> = [0.0, 1.0, 2.0, 15.0].into_iter().map(|slot| hash_user_ip("user", "1.2.3.4", "site", Some(slot))).collect();
    assert_eq!(hashes.len(), 4);
}

#[test]
fn scores_a_language_that_names_an_inherited_object_property_as_unknown() {
    let rules: serde_json::Map<String, Value> = json!({ "en": 10 }).as_object().expect("rules").clone();
    for (header, expected) in [("constructor", 0.0), ("toString,en", 10.0), ("__proto__", 0.0), ("hasOwnProperty;q=0.5", 0.0)] {
        assert_eq!(check_lang_rules(Some(&rules), header), LangScore::Number(expected), "{header}");
    }
}

mod rate_limit_ip_key {
    //! rateLimitIpKey.unit.test.ts.
    use crate::api::pipeline::{admin_rate_limit_key, site_or_ip_rate_limit_key};
    use crate::ip_validation::rate_limit_ip_key;
    use http::HeaderMap;

    #[test]
    fn keeps_an_ipv4_address_as_it_is() {
        assert_eq!(rate_limit_ip_key("203.0.113.7"), "203.0.113.7");
    }

    #[test]
    fn counts_an_ipv4_mapped_ipv6_address_as_the_ipv4_address() {
        assert_eq!(rate_limit_ip_key("::ffff:203.0.113.7"), "203.0.113.7");
    }

    #[test]
    fn puts_every_address_in_one_ipv6_64_in_the_same_bucket() {
        let first: String = rate_limit_ip_key("2001:db8:1:2:aaaa:bbbb:cccc:dddd");
        assert_eq!(first, "2001:db8:1:2::/64");
        assert_eq!(rate_limit_ip_key("2001:db8:1:2::1"), first);
    }

    #[test]
    fn keeps_different_ipv6_64s_apart() {
        assert_ne!(rate_limit_ip_key("2001:db8:1:2::1"), rate_limit_ip_key("2001:db8:1:3::1"));
    }

    #[test]
    fn treats_different_spellings_of_one_ipv6_address_alike() {
        assert_eq!(rate_limit_ip_key("2001:0DB8:0001:0002:0000:0000:0000:0001"), "2001:db8:1:2::/64");
    }

    #[test]
    fn handles_a_missing_or_unparseable_address() {
        assert_eq!(rate_limit_ip_key(""), "unknown");
        assert_eq!(rate_limit_ip_key("not-an-ip"), "not-an-ip");
    }

    #[test]
    fn per_ip_rate_limit_keys_use_the_64_for_ipv6() {
        assert_eq!(rate_limit_ip_key("2001:db8:1:2::abcd"), "2001:db8:1:2::/64");
        assert_eq!(site_or_ip_rate_limit_key(None, "2001:db8:1:2::abcd"), "ip:2001:db8:1:2::/64");
        assert_eq!(admin_rate_limit_key(&HeaderMap::new(), &[], "2001:db8:1:2::abcd"), "ip:2001:db8:1:2::/64");
    }
}
