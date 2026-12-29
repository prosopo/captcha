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

//! The IP helpers of util.ts: reading an address, checking a request's address against the one
//! a challenge was issued to, and the configurable rules for addresses that differ.

use crate::ip_comparison::{compare_ips, IpInfoLookup};
use prosopo_common::coded::{ErrorCode, ErrorRecord, ErrorSite, ProsopoError};
use prosopo_logger::{LogObject, LogRecord, Logger};
use prosopo_types::ipapi::{IpComparisonResponse, IpComparisonResult, IpConnectionType, IpDetails};
use prosopo_types::settings::{IPValidationAction, IP_VALIDATION_REPUTATION_SCORE_THRESHOLD_DEFAULT};
use prosopo_types::settings_types::{IPValidationActions, IPValidationRules};
use prosopo_util::{number_to_string, to_fixed, Address4, Address6, IpAddress};
use prosopo_util_crypto::address::{decode_address, encode_address};
use prosopo_util_crypto::u8a::{hex_to_u8a, is_hex, U8aLike};
use serde::Serialize;
use serde_json::json;

/// The ss58 prefix `encodeAddress` uses by default.
const SUBSTRATE_PREFIX: i32 = 42;

/// `encodeStringAddress`: an address, or its hex public key, in ss58 form.
pub fn encode_string_address(address: &str) -> Result<String, ProsopoError> {
    let key: Result<Vec<u8>, _> = if is_hex(address) {
        Ok(hex_to_u8a(address))
    } else {
        decode_address(Some(U8aLike::Str(address)), false, None)
    };
    key.and_then(|key| encode_address(U8aLike::Bytes(&key), SUBSTRATE_PREFIX)).map_err(|_| {
        ProsopoError::new(ErrorCode::InvalidData, ErrorSite::new("PROV-77"))
            .with_message("Failed to encode invalid address")
            .with_context(ErrorRecord::new().with("address", address))
    })
}

/// `getIPAddress`: the text as a v4 address, or else a v6 one.
pub fn get_ip_address(address: &str) -> Result<IpAddress, ProsopoError> {
    if let Ok(v4) = Address4::new(address) {
        return Ok(IpAddress::V4(v4));
    }
    Address6::new(address).map(IpAddress::V6).map_err(|_| ProsopoError::new(ErrorCode::InvalidIp, ErrorSite::new("PROV-78")))
}

/// `getIPAddressFromBigInt`: a number above 4228250626 is read as a v6 address.
pub fn get_ip_address_from_big_int(value: u128) -> Result<IpAddress, ProsopoError> {
    if value > 4_228_250_626 {
        return Ok(IpAddress::V6(Address6::from_big_int(value)));
    }
    Address4::from_big_int(value).map(IpAddress::V4).map_err(|_| ProsopoError::new(ErrorCode::InvalidIp, ErrorSite::new("PROV-79")))
}

/// `getIpFamily`: 4 or 6, an IPv4-mapped v6 address counting as 4; `None` when it does not
/// parse.
pub fn get_ip_family(ip: &str) -> Option<u8> {
    get_ip_address(ip).ok().map(|address| if as_v4_where_embedded(address).is_v4() { 4 } else { 6 })
}

/// Prefix lengths inside which two addresses are one subscriber's network: an IPv6 host
/// rotates its privacy addresses inside its /64, and carrier NAT pools hand a user
/// neighbouring IPv4 addresses from one /24.
const SAME_NETWORK_PREFIX_V4: usize = 24;
const SAME_NETWORK_PREFIX_V6: usize = 64;

/// ip-address's `mask(prefix)`: the address's first `prefix` bits, as binary digits.
fn mask(address: &IpAddress, prefix: usize) -> String {
    let bits: String = match address {
        IpAddress::V4(_) => format!("{:032b}", address.big_int()),
        IpAddress::V6(_) => format!("{:0128b}", address.big_int()),
    };
    bits[..prefix.min(bits.len())].to_string()
}

/// `isSameSubscriberNetwork`: both in one family and sharing a /24 (IPv4) or /64 (IPv6), so
/// one user on one network rather than a relayed token.
pub fn is_same_subscriber_network(first: &IpAddress, second: &IpAddress) -> bool {
    let a: IpAddress = as_v4_where_embedded(first.clone());
    let b: IpAddress = as_v4_where_embedded(second.clone());
    if a.is_v4() != b.is_v4() {
        return false;
    }
    let prefix: usize = if a.is_v4() { SAME_NETWORK_PREFIX_V4 } else { SAME_NETWORK_PREFIX_V6 };
    mask(&a, prefix) == mask(&b, prefix)
}

/// `subscriberNetwork`: the network `is_same_subscriber_network` groups an address into.
pub fn subscriber_network(address: &IpAddress) -> String {
    let a: IpAddress = as_v4_where_embedded(address.clone());
    if a.is_v4() {
        format!("4:{}", mask(&a, SAME_NETWORK_PREFIX_V4))
    } else {
        format!("6:{}", mask(&a, SAME_NETWORK_PREFIX_V6))
    }
}

/// `rateLimitIpKey`: the address a per-IP rate limit counts against. An IPv6 subscriber is
/// normally handed a whole /64 and can pick any address in it, so IPv6 addresses share their
/// /64's bucket. IPv4-mapped addresses count as the IPv4 address they carry.
pub fn rate_limit_ip_key(ip: &str) -> String {
    if ip.is_empty() {
        return "unknown".to_string();
    }
    let Ok(address) = get_ip_address(ip) else {
        return ip.to_string();
    };
    match as_v4_where_embedded(address) {
        IpAddress::V4(v4) => v4.correct_form(),
        IpAddress::V6(v6) => {
            let host_bits: u32 = 128 - SAME_NETWORK_PREFIX_V6 as u32;
            let start: u128 = (v6.big_int() >> host_bits) << host_bits;
            format!("{}/{SAME_NETWORK_PREFIX_V6}", prosopo_util::Address6::from_big_int(start).correct_form())
        }
    }
}

/// `unmapIpv4`: an address, as its embedded v4 address when it has one.
pub(crate) fn as_v4_where_embedded(address: IpAddress) -> IpAddress {
    match &address {
        IpAddress::V6(v6) => match v6.address4() {
            Some(v4) => IpAddress::V4(v4.clone()),
            None => address,
        },
        IpAddress::V4(_) => address,
    }
}

/// `Math.max` of two numbers: NaN if either is.
fn js_max(a: f64, b: f64) -> f64 {
    if a.is_nan() || b.is_nan() {
        f64::NAN
    } else {
        a.max(b)
    }
}

/// The outcome of a check, as the TS returns it.
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct IpCheck {
    pub is_valid: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error_message: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub distance_km: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub should_flag: Option<bool>,
}

impl IpCheck {
    fn valid() -> IpCheck {
        IpCheck {
            is_valid: true,
            ..IpCheck::default()
        }
    }

    fn invalid(message: String) -> IpCheck {
        IpCheck {
            is_valid: false,
            error_message: Some(message),
            ..IpCheck::default()
        }
    }
}

/// `validateIpAddress`: whether the address a request came from is the one the challenge was
/// issued to. None given passes: the check is optional.
pub fn validate_ip_address(ip: Option<&str>, challenge: &IpAddress, logger: &Logger) -> IpCheck {
    let Some(ip) = ip.filter(|ip| !ip.is_empty()) else {
        return IpCheck::valid();
    };
    let Ok(given) = get_ip_address(ip) else {
        let message: String = format!("Invalid IP address: {ip}");
        logger.info(|| LogRecord::msg(message.clone()));
        return IpCheck::invalid(message);
    };
    logger.info(|| LogRecord::default().with_data(json!({ "ipV4orV6Address": given.address() })));
    let given: IpAddress = as_v4_where_embedded(given);
    let mut challenge: IpAddress = as_v4_where_embedded(challenge.clone());
    if let (true, IpAddress::V6(v6)) = (given.is_v4(), &challenge) {
        if let Ok(v4) = Address4::new(&v6.to4().correct_form()) {
            challenge = IpAddress::V4(v4);
        }
    }
    if challenge.big_int() != given.big_int() {
        let message: String = format!("IP address mismatch: {} !== {}", challenge.address(), given.address());
        logger.info(|| {
            LogRecord::msg(message.clone())
                .with_data(json!({ "challengeIp": challenge.address(), "providedIp": given.address() }))
        });
        return IpCheck::invalid(message);
    }
    IpCheck::valid()
}

/// The rules' verdict on two addresses that differ.
#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RuleEvaluation {
    pub action: IPValidationAction,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error_message: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub should_flag: Option<bool>,
}

struct Condition {
    action: IPValidationAction,
    message: String,
}

/// `${value}` of an optional string.
fn shown(value: &Option<String>) -> String {
    value.clone().unwrap_or_else(|| "undefined".to_string())
}

fn action_list(actions: &IPValidationActions) -> [IPValidationAction; 5] {
    [
        actions.country_change_action,
        actions.city_change_action,
        actions.isp_change_action,
        actions.distance_exceed_action,
        actions.abuse_score_exceed_action,
    ]
}

/// `evaluateIpValidationRules`: each rule the change breaks becomes a condition with the
/// action the site configured (a country override taking precedence); then either every
/// rejecting rule must be broken to reject, or the first rejecting one rejects.
pub fn evaluate_ip_validation_rules(comparison: &IpComparisonResult, rules: &IPValidationRules, logger: &Logger) -> RuleEvaluation {
    let comparison_ips: (String, String) = (comparison.ip1.clone(), comparison.ip2.clone());
    let Some(comparison) = &comparison.comparison else {
        return RuleEvaluation {
            action: IPValidationAction::Allow,
            error_message: None,
            should_flag: None,
        };
    };
    let reject_actions: usize = action_list(&rules.actions).iter().filter(|action| **action == IPValidationAction::Reject).count();
    let (ip1, ip2) = (&comparison.ip1_details, &comparison.ip2_details);
    let override_for = |code: &Option<String>| {
        code.as_ref().and_then(|code| rules.country_overrides.as_ref().and_then(|overrides| overrides.get(code)))
    };
    let country_override = override_for(&ip2.country_code).or_else(|| override_for(&ip1.country_code));
    let mut actions: IPValidationActions = rules.actions.clone();
    let mut distance_threshold_km: f64 = rules.distance_threshold_km.get();
    let mut reputation_score_threshold: Option<f64> = Some(rules.reputation_score_threshold.get());
    let mut require_all_conditions: bool = rules.require_all_conditions;
    if let Some(country_override) = country_override {
        let overrides = &country_override.actions;
        actions.country_change_action = overrides.country_change_action.unwrap_or(actions.country_change_action);
        actions.city_change_action = overrides.city_change_action.unwrap_or(actions.city_change_action);
        actions.isp_change_action = overrides.isp_change_action.unwrap_or(actions.isp_change_action);
        actions.distance_exceed_action = overrides.distance_exceed_action.unwrap_or(actions.distance_exceed_action);
        actions.abuse_score_exceed_action = overrides.abuse_score_exceed_action.unwrap_or(actions.abuse_score_exceed_action);
        distance_threshold_km = country_override.distance_threshold_km.map_or(distance_threshold_km, |value| value.get());
        reputation_score_threshold = country_override.reputation_score_threshold.map(|value| value.get()).or(reputation_score_threshold);
        require_all_conditions = country_override.require_all_conditions.unwrap_or(require_all_conditions);
    }
    let mut conditions: Vec<Condition> = Vec::new();
    if ip1.country != ip2.country {
        conditions.push(Condition {
            action: actions.country_change_action,
            message: format!("Country changed from {} to {}", shown(&ip1.country), shown(&ip2.country)),
        });
    }
    let unknown: bool = ip1.provider.as_deref().is_none_or(|provider| provider.is_empty() || provider == "Unknown");
    let datacenter = |details: &IpDetails| details.connection_type == IpConnectionType::Datacenter;
    let same_trusted_provider: bool =
        !comparison.different_providers && !unknown && ip1.country_code == ip2.country_code && !datacenter(ip1) && !datacenter(ip2);
    if same_trusted_provider {
        logger.info(|| {
            LogRecord::msg("Skipping city and distance IP validation rules for same trusted provider")
                .with_data(json!({ "provider": ip1.provider, "countryCode": ip1.country_code }))
        });
    }
    let ip1_family: Option<u8> = get_ip_family(&comparison_ips.0);
    let ip2_family: Option<u8> = get_ip_family(&comparison_ips.1);
    // A browser can solve over one family while the site's server sees the other, and the two
    // legs of one home connection can be run by different operators on different ASNs, each
    // geolocating to its own POP. Inside one country, with neither side a datacenter, VPN or
    // proxy, such a pair says nothing about a relayed token.
    let dual_stack_same_country: bool = ip1_family.is_some()
        && ip2_family.is_some()
        && ip1_family != ip2_family
        && ip1.country_code.as_deref().is_some_and(|code| !code.is_empty())
        && ip1.country_code == ip2.country_code
        && !datacenter(ip1)
        && !datacenter(ip2)
        && comparison.any_vpn_or_proxy != Some(true);
    if dual_stack_same_country {
        logger.info(|| {
            LogRecord::msg("Skipping ISP, city and distance IP validation rules for dual-stack address pair")
                .with_data(json!({ "ip1Provider": ip1.provider, "ip2Provider": ip2.provider, "countryCode": ip1.country_code }))
        });
    }
    let skip_geo_drift: bool = same_trusted_provider || dual_stack_same_country;
    if !skip_geo_drift && ip1.city != ip2.city {
        conditions.push(Condition {
            action: actions.city_change_action,
            message: format!("City changed from {} to {}", shown(&ip1.city), shown(&ip2.city)),
        });
    }
    if !dual_stack_same_country && comparison.different_providers {
        conditions.push(Condition {
            action: actions.isp_change_action,
            message: format!("ISP changed from {} to {}", shown(&ip1.provider), shown(&ip2.provider)),
        });
    }
    if let Some(distance_km) = comparison.distance_km.map(|distance| distance.get()).filter(|distance| !skip_geo_drift && *distance > distance_threshold_km) {
        conditions.push(Condition {
            action: actions.distance_exceed_action,
            message: format!(
                "IP addresses are {}km apart (>{}km limit)",
                to_fixed(distance_km, 2),
                number_to_string(distance_threshold_km)
            ),
        });
    }
    // Both addresses count, as one rule: one condition at most, or it would count twice
    // against the rejecting rules when all conditions are required.
    let worst_reputation_score: Option<f64> = [ip2.reputation_score, ip1.reputation_score]
        .into_iter()
        .flatten()
        .map(|score| score.get())
        .fold(None, |worst, score| Some(worst.map_or(score, |worst: f64| js_max(worst, score))));
    let reputation_score_threshold: f64 = reputation_score_threshold.unwrap_or(IP_VALIDATION_REPUTATION_SCORE_THRESHOLD_DEFAULT);
    if let Some(worst) = worst_reputation_score.filter(|worst| *worst >= reputation_score_threshold) {
        conditions.push(Condition {
            action: actions.abuse_score_exceed_action,
            message: format!(
                "Reputation score {} is at or above threshold {}",
                to_fixed(worst, 4),
                number_to_string(reputation_score_threshold)
            ),
        });
    }
    if conditions.is_empty() {
        return RuleEvaluation {
            action: IPValidationAction::Allow,
            error_message: None,
            should_flag: None,
        };
    }
    let mut messages: Vec<String> = Vec::new();
    let mut final_action: IPValidationAction = IPValidationAction::Allow;
    let mut should_flag: bool = false;
    if require_all_conditions {
        let rejecting: usize = conditions.iter().filter(|condition| condition.action == IPValidationAction::Reject).count();
        if rejecting > 0 && rejecting >= reject_actions {
            final_action = IPValidationAction::Reject;
        }
        messages.extend(
            conditions
                .iter()
                .filter(|condition| matches!(condition.action, IPValidationAction::Reject | IPValidationAction::Flag))
                .map(|condition| condition.message.clone()),
        );
    } else {
        for condition in &conditions {
            if condition.action == IPValidationAction::Reject {
                final_action = IPValidationAction::Reject;
                messages.push(condition.message.clone());
                break;
            }
            if condition.action == IPValidationAction::Flag {
                final_action = IPValidationAction::Flag;
                should_flag = true;
            }
            messages.push(condition.message.clone());
        }
    }
    logger.info(|| {
        LogRecord::msg(format!("IP validation rules evaluated: {}", final_action.as_str())).with_data(json!({
            "conditions": conditions.iter().map(|condition| json!({ "met": true, "action": condition.action.as_str(), "message": condition.message })).collect::<Vec<_>>(),
            "finalAction": final_action.as_str(),
            "requireAllConditions": require_all_conditions,
        }))
    });
    RuleEvaluation {
        action: final_action,
        error_message: (!messages.is_empty()).then(|| messages.join("; ")),
        should_flag: Some(should_flag),
    }
}

/// `deepValidateIpAddress`: `validateIpAddress`, and for an address that merely differs, how
/// far apart and how different the two are, judged by the site's rules (or, without any, a
/// 1000 km limit).
pub async fn deep_validate_ip_address(
    ip: &str,
    challenge: &IpAddress,
    logger: &Logger,
    service: &dyn IpInfoLookup,
    rules: Option<&IPValidationRules>,
    dns_peer_ip: Option<&str>,
) -> IpCheck {
    let mut bindings: LogObject = LogObject::new();
    bindings.insert("challengeIp".to_string(), json!(challenge.address()));
    bindings.insert("providedIp".to_string(), json!(ip));
    let log: Logger = logger.with(&bindings, None);
    let force_consistent_ip: bool = rules.is_some_and(|rules| rules.force_consistent_ip);
    if let Some(peer) = dns_peer_ip.filter(|peer| force_consistent_ip && !peer.is_empty() && *peer != ip) {
        logger.info(|| {
            LogRecord::msg("IP validation failed - dnsEvent.peerIp does not match client IP")
                .with_data(json!({ "clientIp": ip, "dnsPeerIp": peer }))
        });
        return IpCheck::invalid(format!("Client IP {ip} does not match dnsEvent.peerIp {peer}"));
    }
    let standard: IpCheck = validate_ip_address(Some(ip), challenge, logger);
    if standard.is_valid {
        return IpCheck::valid();
    }
    if standard.error_message.as_deref().is_some_and(|message| message.contains("Invalid IP address")) {
        return standard;
    }
    if force_consistent_ip {
        log.info(|| LogRecord::msg("IP validation failed - forceConsistentIp is true"));
        return IpCheck {
            is_valid: false,
            error_message: standard.error_message,
            ..IpCheck::default()
        };
    }
    // A neighbouring address on the same network is the same user (IPv6 privacy rotation,
    // carrier NAT pools), whatever its reputation.
    if get_ip_address(ip).is_ok_and(|given| is_same_subscriber_network(&given, challenge)) {
        log.info(|| LogRecord::msg("IP addresses differ but share a subscriber network prefix"));
        return IpCheck::valid();
    }
    let comparison: IpComparisonResult = match compare_ips(challenge.address(), ip, service).await {
        IpComparisonResponse::Error(error) => {
            log.error(|| {
                LogRecord::msg("Failed to get IP distance comparison")
                    .with_data(json!({ "error": error.error, "ip1Error": error.ip1_error, "ip2Error": error.ip2_error }))
            });
            return IpCheck {
                is_valid: true,
                error_message: Some("Could not determine IP distance".to_string()),
                ..IpCheck::default()
            };
        }
        IpComparisonResponse::Result(result) => *result,
    };
    if comparison.ips_match {
        return IpCheck::valid();
    }
    let distance_km: Option<f64> = comparison.comparison.as_ref().and_then(|comparison| comparison.distance_km).map(|distance| distance.get());
    let Some(rules) = rules else {
        log.info(|| LogRecord::msg("No IP validation rules provided, using legacy logic").with_data(json!({ "distanceKm": distance_km })));
        if let Some(distance) = distance_km.filter(|distance| *distance > 1000.0) {
            log.info(|| {
                LogRecord::msg("IP validation failed - distance too great")
                    .with_data(json!({ "distanceKm": distance, "comparison": comparison.comparison }))
            });
            return IpCheck {
                is_valid: false,
                error_message: Some(format!("IP addresses are too far apart: {}km (>1000km limit)", to_fixed(distance, 2))),
                distance_km,
                should_flag: None,
            };
        }
        log.info(|| {
            LogRecord::msg("IP addresses differ but within acceptable distance")
                .with_data(json!({ "distanceKm": distance_km, "comparison": comparison.comparison }))
        });
        return IpCheck {
            is_valid: true,
            error_message: None,
            distance_km,
            should_flag: Some(true),
        };
    };
    let evaluation: RuleEvaluation = evaluate_ip_validation_rules(&comparison, rules, logger);
    match evaluation.action {
        IPValidationAction::Reject => IpCheck {
            is_valid: false,
            error_message: evaluation.error_message,
            distance_km,
            should_flag: None,
        },
        IPValidationAction::Flag => IpCheck {
            is_valid: true,
            error_message: evaluation.error_message,
            distance_km,
            should_flag: Some(true),
        },
        IPValidationAction::Allow => IpCheck {
            is_valid: true,
            error_message: None,
            distance_km,
            should_flag: None,
        },
    }
}
