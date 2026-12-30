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

//! getFrictionlessCaptchaChallenge/webrtcSignal.ts with services/stunProbe.ts: whether the
//! browser's WebRTC server-reflexive address is the address its HTTP request came from, judged
//! against what the stun-probe sidecar saw arrive over UDP.

use crate::honeypot::is_js_whitespace;
use crate::api::pipeline::IpInfoLookup;
use prosopo_api_route::schema::string_to_number;
use prosopo_logger::{LogRecord, Logger};
use prosopo_types::ipapi::IpInfoResponse;
use prosopo_util::Address6;
use serde_json::{json, Map, Value};
use std::time::Duration;
use tokio::io::{AsyncReadExt, AsyncWriteExt};

const MAGIC: &[u8; 4] = b"SPv1";
const REQUEST_LEN: usize = 22;
const LOOKUP_TIMEOUT: Duration = Duration::from_millis(100);
const MAX_RESPONSE_LEN: usize = 4096;

#[derive(Debug, Clone, PartialEq)]
pub struct Candidate {
    pub kind: String,
    pub protocol: String,
    pub address: String,
    pub port: u16,
}

/// `parseCandidate`: an ICE candidate line, or `None` when it is not one.
pub fn parse_candidate(line: &str) -> Option<Candidate> {
    let line: &str = line.strip_prefix("a=").unwrap_or(line);
    let line: &str = line.strip_prefix("candidate:").unwrap_or(line);
    let parts: Vec<&str> = line.trim_matches(is_js_whitespace).split(is_js_whitespace).filter(|part| !part.is_empty()).collect();
    let parts: Vec<&str> = if parts.is_empty() { vec![""] } else { parts };
    let field = |index: usize| parts.get(index).copied().filter(|part| !part.is_empty());
    let (protocol, address, typ, kind) = (field(2), field(4), parts.get(6).copied(), field(7));
    let port: f64 = parts.get(5).map_or(f64::NAN, |port| string_to_number(port));
    if typ != Some("typ") {
        return None;
    }
    let (protocol, address, kind) = (protocol?, address?, kind?);
    if !(port.is_finite() && port.fract() == 0.0 && (0.0..=65535.0).contains(&port)) {
        return None;
    }
    let address: &str = address.strip_prefix('[').unwrap_or(address);
    let address: &str = address.strip_suffix(']').unwrap_or(address);
    Some(Candidate { kind: kind.to_string(), protocol: protocol.to_lowercase(), address: address.to_string(), port: port as u16 })
}

/// `net.isIP`: 4, 6, or 0.
fn ip_family(value: &str) -> u8 {
    match (prosopo_ipinfo::is_ip(value), value.contains(':')) {
        (false, _) => 0,
        (true, false) => 4,
        (true, true) => 6,
    }
}

fn strip_mapped(ip: &str) -> &str {
    if ip.len() >= 7 && ip[..7].eq_ignore_ascii_case("::ffff:") {
        &ip[7..]
    } else {
        ip
    }
}

/// `sameHost`: the same IPv4 address, or the same IPv6 /64. The TS throws for an address
/// `ip-address` cannot read.
fn same_host(a: &str, b: &str) -> Result<bool, String> {
    if ip_family(a) == 4 || ip_family(b) == 4 {
        return Ok(a == b);
    }
    let prefix = |ip: &str| Address6::new(&format!("{ip}/64")).map(|address| address.start_address_big_int()).map_err(|error| error.to_string());
    Ok(prefix(a)? == prefix(b)?)
}

/// `encodeLookupRequest`: the magic, the address as 16 bytes (IPv4 mapped into IPv6) and the
/// port.
pub fn encode_lookup_request(ip: &str, port: u16) -> Result<[u8; REQUEST_LEN], String> {
    let value: u128 = if ip_family(ip) == 4 {
        let v4: u128 = prosopo_util::Address4::new(ip).map_err(|error| error.to_string())?.big_int();
        (0xffff_u128 << 32) | v4
    } else {
        Address6::new(ip).map_err(|error| error.to_string())?.big_int()
    };
    let mut out: [u8; REQUEST_LEN] = [0; REQUEST_LEN];
    out[..4].copy_from_slice(MAGIC);
    out[4..20].copy_from_slice(&value.to_be_bytes());
    out[20..22].copy_from_slice(&port.to_be_bytes());
    Ok(out)
}

/// `StunProbeResponseSchema`: whether the sidecar saw a STUN request from the address.
fn parse_response(body: &[u8]) -> Result<bool, String> {
    let value: Value = serde_json::from_slice(body).map_err(|error| error.to_string())?;
    let field = |key: &str| value.get(key);
    let count = |key: &str| field(key).and_then(Value::as_f64).is_some_and(|number| number.fract() == 0.0 && number >= 0.0);
    if field("v").and_then(Value::as_f64) != Some(1.0) {
        return Err("invalid stun-probe response".to_string());
    }
    match field("hit") {
        Some(Value::Bool(true)) if count("count") && count("first_ms") && count("last_ms") => Ok(true),
        Some(Value::Bool(false)) if field("reason").is_some_and(Value::is_string) => Ok(false),
        _ => Err("invalid stun-probe response".to_string()),
    }
}

#[cfg(unix)]
async fn lookup(stream: &mut tokio::net::UnixStream, ip: &str, port: u16) -> Result<bool, String> {
    stream.write_all(&encode_lookup_request(ip, port)?).await.map_err(|error| error.to_string())?;
    let mut length: [u8; 4] = [0; 4];
    stream.read_exact(&mut length).await.map_err(|_| "stun-probe closed".to_string())?;
    let length: usize = u32::from_be_bytes(length) as usize;
    if length > MAX_RESPONSE_LEN {
        return Err("stun-probe response too large".to_string());
    }
    let mut body: Vec<u8> = vec![0; length];
    stream.read_exact(&mut body).await.map_err(|_| "stun-probe closed".to_string())?;
    parse_response(&body)
}

/// `withStunProbe` over `lookupAll`: whether the request's address was seen, then which srflx
/// candidates were, all within the probe's time limit.
#[cfg(unix)]
async fn lookup_all(socket_path: &str, request_ip: &str, srflx: &[Candidate]) -> Result<(bool, Vec<Candidate>), String> {
    let work = async {
        let mut stream: tokio::net::UnixStream = tokio::net::UnixStream::connect(socket_path).await.map_err(|error| error.to_string())?;
        let request_ip_seen: bool = lookup(&mut stream, request_ip, 0).await?;
        let mut seen: Vec<Candidate> = Vec::new();
        for candidate in srflx {
            if lookup(&mut stream, &candidate.address, candidate.port).await? {
                seen.push(candidate.clone());
            }
        }
        Ok((request_ip_seen, seen))
    };
    tokio::time::timeout(LOOKUP_TIMEOUT, work).await.map_err(|_| "stun-probe lookup timed out".to_string())?
}

#[cfg(not(unix))]
async fn lookup_all(_socket_path: &str, _request_ip: &str, _srflx: &[Candidate]) -> Result<(bool, Vec<Candidate>), String> {
    Err("stun-probe needs a Unix socket".to_string())
}

/// `leakedNetwork`.
async fn leaked_network(ip: &str, ip_info: Option<&dyn IpInfoLookup>) -> Map<String, Value> {
    let mut out: Map<String, Value> = Map::new();
    let Some(ip_info) = ip_info.filter(|ip_info| ip_info.is_available()) else {
        return out;
    };
    let IpInfoResponse::Valid(info) = ip_info.lookup(ip).await else {
        return out;
    };
    if let Some(asn) = info.asn_number {
        out.insert("asnNumber".to_string(), json!(asn));
    }
    if let Some(organization) = info.asn_organization.filter(|organization| !organization.is_empty()) {
        out.insert("asnOrganization".to_string(), json!(organization));
    }
    if let Some(country) = info.country_code.filter(|country| !country.is_empty()) {
        out.insert("countryCode".to_string(), json!(country));
    }
    for (key, value) in [("isProxy", info.is_proxy), ("isVPN", info.is_vpn), ("isDatacenter", info.is_datacenter)] {
        if let Some(value) = value {
            out.insert(key.to_string(), json!(value));
        }
    }
    out
}

/// `evaluateWebRtc`: the session's `webrtc` signal, with its keys in the TS's order. `Err` is a
/// throw the TS would let out of the route.
pub async fn evaluate_web_rtc(report: Option<&Value>, raw_request_ip: &str, socket_path: Option<&str>, ip_info: Option<&dyn IpInfoLookup>, logger: &Logger) -> Result<Option<Value>, String> {
    let Some(report) = report.filter(|report| report.is_object()) else {
        return Ok(None);
    };
    let request_ip: &str = strip_mapped(raw_request_ip);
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
    let status: Value = report.get("status").cloned().unwrap_or(Value::Null);
    let mut signal: Map<String, Value> = Map::new();
    signal.insert("clientStatus".to_string(), status.clone());
    signal.insert("gatherMs".to_string(), report.get("gatherMs").cloned().unwrap_or(Value::Null));
    signal.insert("srflxCount".to_string(), json!(srflx.len()));
    signal.insert("hostMdnsCount".to_string(), json!(host.iter().filter(|candidate| candidate.address.ends_with(".local")).count()));
    signal.insert("hostRawCount".to_string(), json!(host.iter().filter(|candidate| ip_family(&candidate.address) != 0).count()));
    let finish = |mut signal: Map<String, Value>, outcome: &str| {
        signal.insert("outcome".to_string(), json!(outcome));
        Ok(Some(Value::Object(signal)))
    };
    match status.as_str() {
        Some("unsupported") => return finish(signal, "unsupported"),
        Some("error") => return finish(signal, "error"),
        _ => {}
    }
    let Some(socket_path) = socket_path.filter(|path| !path.is_empty()) else {
        return finish(signal, "probe_unavailable");
    };
    let (request_ip_seen, seen) = match lookup_all(socket_path, request_ip, &srflx).await {
        Ok(lookups) => lookups,
        Err(error) => {
            logger.debug(|| LogRecord::msg("stun-probe lookup failed").with_err(json!({ "message": error })));
            return finish(signal, "probe_unavailable");
        }
    };
    signal.insert("requestIpSeen".to_string(), json!(request_ip_seen));
    let mut seen_ips: Vec<&str> = Vec::new();
    for candidate in &seen {
        if !seen_ips.contains(&candidate.address.as_str()) {
            seen_ips.push(&candidate.address);
        }
    }
    if !seen_ips.is_empty() {
        signal.insert("seenIps".to_string(), json!(seen_ips));
    }
    if srflx.is_empty() {
        return finish(signal, "no_srflx");
    }
    if seen.is_empty() {
        return finish(signal, "claimed_not_seen");
    }
    let comparable: Vec<&Candidate> = seen.iter().filter(|candidate| ip_family(&candidate.address) == ip_family(request_ip)).collect();
    if comparable.is_empty() {
        return finish(signal, "other_family_only");
    }
    for candidate in &comparable {
        if same_host(&candidate.address, request_ip)? {
            return finish(signal, "match");
        }
    }
    let leaked_ip: &str = &comparable[0].address;
    signal.insert("outcome".to_string(), json!("mismatch"));
    if !leaked_ip.is_empty() {
        let mut leaked: Map<String, Value> = Map::new();
        leaked.insert("ip".to_string(), json!(leaked_ip));
        leaked.extend(leaked_network(leaked_ip, ip_info).await);
        signal.insert("leaked".to_string(), Value::Object(leaked));
    }
    Ok(Some(Value::Object(signal)))
}

/// webrtcSignal.unit.test.ts, through generate-webrtc.ts's scenarios.
#[cfg(all(test, unix))]
mod tests {
    use super::*;
    use prosopo_types::ipapi::AccountSighting;
    use std::future::Future;
    use std::pin::Pin;
    use std::sync::{Arc, Mutex};

    fn vectors() -> Value {
        serde_json::from_str(include_str!("equivalence/webrtc-vectors.json")).expect("webrtc-vectors.json parses")
    }

    #[test]
    fn equivalence_parses_candidates_as_the_ts_does() {
        for case in vectors()["candidates"].as_array().expect("candidates") {
            let line: &str = case["line"].as_str().expect("a line");
            let actual: Value = parse_candidate(line).map_or(Value::Null, |candidate| {
                json!({ "type": candidate.kind, "protocol": candidate.protocol, "address": candidate.address, "port": candidate.port })
            });
            assert_eq!(actual, case["candidate"], "{line:?}");
        }
    }

    struct Table(Value);

    impl IpInfoLookup for Table {
        fn is_available(&self) -> bool {
            true
        }

        fn account_sighting<'a>(&'a self, _site_key: &'a str, _account: &'a str) -> Pin<Box<dyn Future<Output = Option<AccountSighting>> + Send + 'a>> {
            Box::pin(async { None })
        }

        fn lookup<'a>(&'a self, ip: &'a str) -> Pin<Box<dyn Future<Output = IpInfoResponse> + Send + 'a>> {
            let found: Value = self.0.get(ip).cloned().unwrap_or_else(|| json!({ "isValid": false, "error": "unknown" }));
            Box::pin(async move {
                if found["isValid"].as_bool() == Some(true) {
                    IpInfoResponse::Valid(Box::new(serde_json::from_value(found).expect("an ipapi answer")))
                } else {
                    IpInfoResponse::error(found["error"].as_str().unwrap_or_default(), ip)
                }
            })
        }
    }

    fn frame(body: &[u8], declared: Option<u32>) -> Vec<u8> {
        let mut out: Vec<u8> = declared.unwrap_or(body.len() as u32).to_be_bytes().to_vec();
        out.extend_from_slice(body);
        out
    }

    async fn serve(path: std::path::PathBuf, sidecar: Value, received: Arc<Mutex<Vec<String>>>) {
        let listener = tokio::net::UnixListener::bind(&path).expect("binds");
        let hits: Vec<String> = sidecar["hits"]
            .as_array()
            .expect("hits")
            .iter()
            .map(|hit| encode_lookup_request(hit[0].as_str().expect("an ip"), hit[1].as_u64().expect("a port") as u16).expect("encodes").iter().map(|byte| format!("{byte:02x}")).collect())
            .collect();
        let reply: Option<String> = sidecar["reply"].as_str().map(str::to_string);
        tokio::spawn(async move {
            while let Ok((mut socket, _)) = listener.accept().await {
                let (hits, reply, received) = (hits.clone(), reply.clone(), received.clone());
                tokio::spawn(async move {
                    let mut request: [u8; REQUEST_LEN] = [0; REQUEST_LEN];
                    while socket.read_exact(&mut request).await.is_ok() {
                        let key: String = request.iter().map(|byte| format!("{byte:02x}")).collect();
                        received.lock().expect("a lock").push(key.clone());
                        let answer: Vec<u8> = match reply.as_deref() {
                            Some("malformed") => frame(b"{", None),
                            Some("oversized") => frame(b"x", Some(5000)),
                            Some("slow") => continue,
                            Some("close") => return,
                            Some("wrongVersion") => frame(br#"{"v":2,"hit":false,"reason":"x"}"#, None),
                            Some("badCount") => frame(br#"{"v":1,"hit":true,"count":-1,"first_ms":0,"last_ms":0}"#, None),
                            _ if hits.contains(&key) => frame(br#"{"v":1,"hit":true,"count":3,"first_ms":10,"last_ms":20}"#, None),
                            _ => frame(br#"{"v":1,"hit":false,"reason":"not_seen"}"#, None),
                        };
                        if socket.write_all(&answer).await.is_err() {
                            return;
                        }
                    }
                });
            }
        });
    }

    #[tokio::test(flavor = "multi_thread")]
    async fn equivalence_evaluates_web_rtc_as_the_ts_does() {
        let vectors: Value = vectors();
        let logger: Logger = prosopo_logger::get_logger(prosopo_logger::LogLevel::Error, "webrtc");
        let dir = tempfile::tempdir().expect("a dir");
        let mut failures: Vec<String> = Vec::new();
        let scenarios: &Vec<Value> = vectors["scenarios"].as_array().expect("scenarios");
        for (index, scenario) in scenarios.iter().enumerate() {
            let path = dir.path().join(format!("probe-{index}.sock"));
            let received: Arc<Mutex<Vec<String>>> = Arc::new(Mutex::new(Vec::new()));
            let mode: &str = scenario["sidecar"]["mode"].as_str().expect("a mode");
            if mode == "table" {
                serve(path.clone(), scenario["sidecar"].clone(), received.clone()).await;
            }
            let table = Table(vectors["ipapi"].clone());
            let ip_info: Option<&dyn IpInfoLookup> = if scenario["ipapiAvailable"].as_bool() == Some(true) { Some(&table) } else { None };
            let socket: Option<String> = (mode != "none").then(|| path.to_string_lossy().into_owned());
            let report: Option<&Value> = Some(&scenario["report"]).filter(|report| !report.is_null());
            let actual: Value = match evaluate_web_rtc(report, scenario["requestIp"].as_str().expect("an ip"), socket.as_deref(), ip_info, &logger).await {
                Ok(signal) => json!({ "signal": signal }),
                Err(_) => json!({ "throws": scenario.get("throws").cloned().unwrap_or(Value::Null) }),
            };
            let expected: Value = match scenario.get("signal") {
                Some(signal) => json!({ "signal": signal }),
                None => json!({ "throws": scenario["throws"] }),
            };
            if actual != expected {
                failures.push(format!("scenario {index}: expected {expected} got {actual}"));
            }
            let sent: Vec<String> = received.lock().expect("a lock").clone();
            let recorded: Vec<String> = serde_json::from_value(scenario["received"].clone()).expect("received");
            if sent != recorded {
                failures.push(format!("scenario {index}: the sidecar got {sent:?}, the TS sent {recorded:?}"));
            }
        }
        assert!(failures.is_empty(), "{} of {} differ:\n{}", failures.len(), scenarios.len(), failures.iter().take(6).map(|f| f.chars().take(500).collect::<String>()).collect::<Vec<_>>().join("\n"));
    }
}
