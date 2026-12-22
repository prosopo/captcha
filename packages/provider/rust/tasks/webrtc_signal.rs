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

//! getFrictionlessCaptchaChallenge/webrtcSignal.ts: the browser's server-reflexive candidates
//! against what the node's stun-probe saw and the HTTP request's address.

use crate::api::pipeline::IpInfoLookup;
use crate::tasks::stun_probe::{ip_family, with_stun_probe, StunProbeConnection};
use prosopo_logger::{LogRecord, Logger};
use prosopo_types::ipapi::IpInfoResponse;
use prosopo_types::webrtc::{WebRtcClientStatus, WebRtcOutcome};
use serde_json::{json, Map, Value};
use std::net::Ipv6Addr;

/// A parsed ICE candidate line.
#[derive(Debug, Clone, PartialEq)]
pub struct Candidate {
    pub kind: String,
    pub protocol: String,
    pub address: String,
    pub port: u16,
}

/// `parseCandidate` (RFC 8839 §5.1): `candidate:<foundation> <component> <transport>
/// <priority> <address> <port> typ <type> ...`.
pub fn parse_candidate(line: &str) -> Option<Candidate> {
    let line: &str = line.strip_prefix("a=").unwrap_or(line);
    let line: &str = line.strip_prefix("candidate:").unwrap_or(line);
    let parts: Vec<&str> = split_js_whitespace(trim_js(line));
    let part = |index: usize| parts.get(index).copied().filter(|part| !part.is_empty());
    let (protocol, address, kind) = (part(2)?, part(4)?, part(7)?);
    if parts.get(6).copied() != Some("typ") {
        return None;
    }
    let port: f64 = js_number(parts.get(5).copied());
    if port.fract() != 0.0 || !(0.0..=65535.0).contains(&port) {
        return None;
    }
    let address: &str = address.strip_prefix('[').unwrap_or(address);
    let address: &str = address.strip_suffix(']').unwrap_or(address);
    Some(Candidate { kind: kind.to_string(), protocol: protocol.to_lowercase(), address: address.to_string(), port: port as u16 })
}

fn is_js_whitespace(c: char) -> bool {
    c.is_whitespace() || c == '\u{feff}'
}

fn trim_js(text: &str) -> &str {
    text.trim_matches(is_js_whitespace)
}

/// `.split(/\s+/)` of a trimmed string: an empty one is `[""]`.
fn split_js_whitespace(text: &str) -> Vec<&str> {
    if text.is_empty() {
        return vec![""];
    }
    text.split(is_js_whitespace).filter(|part| !part.is_empty()).collect()
}

/// `Number(port)`: undefined is NaN, blank text 0, anything else as a JS numeric literal.
fn js_number(text: Option<&str>) -> f64 {
    let Some(text) = text else {
        return f64::NAN;
    };
    let text: &str = trim_js(text);
    if text.is_empty() {
        return 0.0;
    }
    let radix = |digits: &str, base: u32| u64::from_str_radix(digits, base).map_or(f64::NAN, |value| value as f64);
    match text.get(..2).map(str::to_ascii_lowercase).as_deref() {
        Some("0x") => return radix(&text[2..], 16),
        Some("0o") => return radix(&text[2..], 8),
        Some("0b") => return radix(&text[2..], 2),
        _ => {}
    }
    match text.trim_start_matches(['+', '-']) {
        "Infinity" => return if text.starts_with('-') { f64::NEG_INFINITY } else { f64::INFINITY },
        rest if rest.chars().any(|c| c.is_ascii_alphabetic() && c != 'e' && c != 'E') => return f64::NAN,
        _ => {}
    }
    text.parse::<f64>().unwrap_or(f64::NAN)
}

fn strip_mapped(ip: &str) -> &str {
    if ip.len() >= 7 && ip[..7].eq_ignore_ascii_case("::ffff:") {
        &ip[7..]
    } else {
        ip
    }
}

/// The /64 an IPv6 address sits in.
fn prefix64(ip: &str) -> Option<[u8; 8]> {
    let address: Ipv6Addr = ip.split('%').next().unwrap_or_default().parse().ok()?;
    let octets: [u8; 16] = address.octets();
    let mut prefix: [u8; 8] = [0; 8];
    prefix.copy_from_slice(&octets[..8]);
    Some(prefix)
}

/// `sameHost`: IPv6 hosts take a fresh temporary address per connection, so a browser's UDP
/// and HTTP sockets share only the /64.
fn same_host(a: &str, b: &str) -> bool {
    if ip_family(a) == 4 || ip_family(b) == 4 {
        return a == b;
    }
    match (prefix64(a), prefix64(b)) {
        (Some(a), Some(b)) => a == b,
        _ => false,
    }
}

struct Lookups {
    request_ip_seen: bool,
    seen: Vec<Candidate>,
}

async fn lookup_all(mut connection: StunProbeConnection, request_ip: &str, srflx: &[Candidate]) -> Result<Lookups, String> {
    let request_ip_seen: bool = connection.lookup(request_ip, 0).await?.hit();
    let mut seen: Vec<Candidate> = Vec::new();
    for candidate in srflx {
        if connection.lookup(&candidate.address, candidate.port).await?.hit() {
            seen.push(candidate.clone());
        }
    }
    Ok(Lookups { request_ip_seen, seen })
}

/// `leakedNetwork`: what the IP service knows of the leaked address.
async fn leaked_network(ip: &str, ip_info: &dyn IpInfoLookup) -> Map<String, Value> {
    let mut out: Map<String, Value> = Map::new();
    if !ip_info.is_available() {
        return out;
    }
    let IpInfoResponse::Valid(info) = ip_info.lookup(ip).await else {
        return out;
    };
    if let Some(asn) = info.asn_number {
        out.insert("asnNumber".to_string(), json!(asn.get()));
    }
    if let Some(organization) = info.asn_organization.filter(|organization| !organization.is_empty()) {
        out.insert("asnOrganization".to_string(), json!(organization));
    }
    if let Some(country) = info.country_code.filter(|country| !country.is_empty()) {
        out.insert("countryCode".to_string(), json!(country));
    }
    for (key, flag) in [("isProxy", info.is_proxy), ("isVPN", info.is_vpn), ("isDatacenter", info.is_datacenter)] {
        if let Some(flag) = flag {
            out.insert(key.to_string(), json!(flag));
        }
    }
    out
}

/// What `evaluateWebRtc` reads of the request.
pub struct EvaluateWebRtcInput<'a> {
    /// The parsed `webrtc` field of the body.
    pub report: Option<&'a Value>,
    pub request_ip: &'a str,
    pub socket_path: Option<&'a str>,
    pub ip_info: &'a dyn IpInfoLookup,
    pub logger: &'a Logger,
}

fn with_outcome(mut signal: Map<String, Value>, outcome: WebRtcOutcome) -> Value {
    signal.insert("outcome".to_string(), json!(outcome.as_str()));
    Value::Object(signal)
}

/// `evaluateWebRtc`: the session's WebRTC signal, keys in the order the TS builds them. Never
/// fails: the signal is optional and must not hold up or fail the request.
pub async fn evaluate_web_rtc(input: EvaluateWebRtcInput<'_>) -> Option<Value> {
    let report: &Value = input.report?;
    let request_ip: &str = strip_mapped(input.request_ip);
    let candidates: Vec<Candidate> = report.get("candidates").and_then(Value::as_array).into_iter().flatten().filter_map(Value::as_str).filter_map(parse_candidate).collect();
    let host: Vec<&Candidate> = candidates.iter().filter(|candidate| candidate.kind == "host").collect();
    let srflx: Vec<Candidate> = candidates
        .iter()
        .enumerate()
        .filter(|(index, candidate)| {
            candidate.kind == "srflx"
                && candidate.protocol == "udp"
                && ip_family(&candidate.address) != 0
                && candidates.iter().position(|other| other.kind == "srflx" && other.address == candidate.address && other.port == candidate.port) == Some(*index)
        })
        .map(|(_, candidate)| candidate.clone())
        .collect();
    let status: &str = report.get("status").and_then(Value::as_str).unwrap_or_default();
    let mut base: Map<String, Value> = Map::new();
    base.insert("clientStatus".to_string(), json!(status));
    base.insert("gatherMs".to_string(), report.get("gatherMs").cloned().unwrap_or(Value::Null));
    base.insert("srflxCount".to_string(), json!(srflx.len()));
    base.insert("hostMdnsCount".to_string(), json!(host.iter().filter(|candidate| candidate.address.ends_with(".local")).count()));
    base.insert("hostRawCount".to_string(), json!(host.iter().filter(|candidate| ip_family(&candidate.address) != 0).count()));

    if status == WebRtcClientStatus::Unsupported.as_str() {
        return Some(with_outcome(base, WebRtcOutcome::Unsupported));
    }
    if status == WebRtcClientStatus::Error.as_str() {
        return Some(with_outcome(base, WebRtcOutcome::Error));
    }
    let Some(socket_path) = input.socket_path.filter(|path| !path.is_empty()) else {
        return Some(with_outcome(base, WebRtcOutcome::ProbeUnavailable));
    };
    let lookups: Lookups = match with_stun_probe(socket_path, |connection| lookup_all(connection, request_ip, &srflx)).await {
        Ok(lookups) => lookups,
        Err(error) => {
            input.logger.debug(|| LogRecord::msg("stun-probe lookup failed").with_err(error));
            return Some(with_outcome(base, WebRtcOutcome::ProbeUnavailable));
        }
    };
    let mut seen: Map<String, Value> = base;
    seen.insert("requestIpSeen".to_string(), json!(lookups.request_ip_seen));
    if srflx.is_empty() {
        return Some(with_outcome(seen, WebRtcOutcome::NoSrflx));
    }
    if lookups.seen.is_empty() {
        return Some(with_outcome(seen, WebRtcOutcome::ClaimedNotSeen));
    }
    let comparable: Vec<&Candidate> = lookups.seen.iter().filter(|candidate| ip_family(&candidate.address) == ip_family(request_ip)).collect();
    if comparable.is_empty() {
        return Some(with_outcome(seen, WebRtcOutcome::OtherFamilyOnly));
    }
    if comparable.iter().any(|candidate| same_host(&candidate.address, request_ip)) {
        return Some(with_outcome(seen, WebRtcOutcome::Match));
    }
    let leaked_ip: Option<&str> = comparable.first().map(|candidate| candidate.address.as_str()).filter(|ip| !ip.is_empty());
    let mut signal: Map<String, Value> = seen;
    signal.insert("outcome".to_string(), json!(WebRtcOutcome::Mismatch.as_str()));
    if let Some(ip) = leaked_ip {
        let mut leaked: Map<String, Value> = Map::new();
        leaked.insert("ip".to_string(), json!(ip));
        leaked.extend(leaked_network(ip, input.ip_info).await);
        signal.insert("leaked".to_string(), Value::Object(leaked));
    }
    Some(Value::Object(signal))
}

/// webrtcSignal.unit.test.ts's `parseCandidate` cases.
#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_a_server_reflexive_candidate() {
        assert_eq!(
            parse_candidate("candidate:842163049 1 udp 1677729535 203.0.113.7 54321 typ srflx raddr 0.0.0.0 rport 0 generation 0"),
            Some(Candidate { kind: "srflx".to_string(), protocol: "udp".to_string(), address: "203.0.113.7".to_string(), port: 54321 })
        );
    }

    #[test]
    fn accepts_the_sdp_attribute_prefix_brackets_and_upper_case_transport() {
        assert_eq!(
            parse_candidate("a=candidate:1 1 UDP 2122260223 [2001:db8::1] 0 typ host"),
            Some(Candidate { kind: "host".to_string(), protocol: "udp".to_string(), address: "2001:db8::1".to_string(), port: 0 })
        );
    }

    #[test]
    fn rejects_lines_without_typ_or_with_a_bad_port() {
        assert_eq!(parse_candidate("candidate:1 1 udp 1 203.0.113.7 54321 type srflx"), None);
        assert_eq!(parse_candidate("candidate:1 1 udp 1 203.0.113.7 70000 typ srflx"), None);
        assert_eq!(parse_candidate("candidate:1 1 udp 1 203.0.113.7 1.5 typ srflx"), None);
        assert_eq!(parse_candidate("candidate:1 1 udp 1 203.0.113.7 -1 typ srflx"), None);
        assert_eq!(parse_candidate("garbage"), None);
        assert_eq!(parse_candidate(""), None);
    }

    #[test]
    fn compares_ipv6_hosts_by_their_64() {
        assert!(same_host("2001:db8:1:2::aaaa", "2001:db8:1:2:ffff::1"));
        assert!(!same_host("2001:db8:1:3::1", "2001:db8:1:2::1"));
        assert!(same_host("203.0.113.7", "203.0.113.7"));
        assert!(!same_host("203.0.113.7", "203.0.113.8"));
    }
}
