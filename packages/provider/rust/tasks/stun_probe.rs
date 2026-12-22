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

//! services/stunProbe.ts: lookups against the node's stun-probe sidecar, which records the
//! addresses STUN requests arrived from. Wire format: protect/tcp-probe/stun-probe/src/lookup.rs.

use serde_json::Value;
use std::future::Future;
use std::net::{IpAddr, Ipv4Addr, Ipv6Addr};
use std::time::Duration;
use tokio::io::{AsyncReadExt, AsyncWriteExt};

const MAGIC: &[u8; 4] = b"SPv1";
const REQUEST_LEN: usize = 22;
pub const LOOKUP_TIMEOUT: Duration = Duration::from_millis(100);
const MAX_RESPONSE_LEN: u32 = 4096;

/// `StunProbeResponse`: whether a STUN request arrived from the address, and when.
#[derive(Debug, Clone, PartialEq)]
pub enum StunProbeResponse {
    Hit { count: f64, first_ms: f64, last_ms: f64 },
    Miss { reason: String },
}

impl StunProbeResponse {
    pub fn hit(&self) -> bool {
        matches!(self, StunProbeResponse::Hit { .. })
    }
}

/// `StunProbeResponseSchema`: `v` 1, and `hit` deciding the rest.
fn parse_response(body: &str) -> Result<StunProbeResponse, String> {
    let value: Value = serde_json::from_str(body).map_err(|error| error.to_string())?;
    if value.get("v").and_then(Value::as_f64) != Some(1.0) {
        return Err("stun-probe response has no v: 1".to_string());
    }
    let count = |key: &str| value.get(key).and_then(Value::as_f64).filter(|number| *number >= 0.0 && number.fract() == 0.0);
    match value.get("hit").and_then(Value::as_bool) {
        Some(true) => match (count("count"), count("first_ms"), count("last_ms")) {
            (Some(count), Some(first_ms), Some(last_ms)) => Ok(StunProbeResponse::Hit { count, first_ms, last_ms }),
            _ => Err("stun-probe hit is malformed".to_string()),
        },
        Some(false) => match value.get("reason").and_then(Value::as_str) {
            Some(reason) => Ok(StunProbeResponse::Miss { reason: reason.to_string() }),
            None => Err("stun-probe miss has no reason".to_string()),
        },
        None => Err("stun-probe response has no hit".to_string()),
    }
}

/// `addressBytes`: the address as 16 bytes, an IPv4 one as `::ffff:a.b.c.d`.
fn address_bytes(ip: &str) -> Result<[u8; 16], String> {
    if let Ok(v4) = ip.parse::<Ipv4Addr>() {
        return Ok(v4.to_ipv6_mapped().octets());
    }
    let unscoped: &str = ip.split('%').next().unwrap_or_default();
    unscoped.parse::<Ipv6Addr>().map(|v6| v6.octets()).map_err(|_| format!("Invalid IPv6 address: {ip}"))
}

/// `encodeLookupRequest`: `SPv1`, the address, the port big-endian.
pub fn encode_lookup_request(ip: &str, port: u16) -> Result<[u8; REQUEST_LEN], String> {
    let mut out: [u8; REQUEST_LEN] = [0; REQUEST_LEN];
    out[..4].copy_from_slice(MAGIC);
    out[4..20].copy_from_slice(&address_bytes(ip)?);
    out[20..].copy_from_slice(&port.to_be_bytes());
    Ok(out)
}

/// One connection per batch of lookups: the probe answers requests on a reused connection in
/// the order they were asked.
pub struct StunProbeConnection {
    stream: tokio::net::UnixStream,
}

impl StunProbeConnection {
    pub async fn lookup(&mut self, ip: &str, port: u16) -> Result<StunProbeResponse, String> {
        let request: [u8; REQUEST_LEN] = encode_lookup_request(ip, port)?;
        self.stream.write_all(&request).await.map_err(|error| error.to_string())?;
        let mut length: [u8; 4] = [0; 4];
        self.stream.read_exact(&mut length).await.map_err(|_| "stun-probe closed".to_string())?;
        let length: u32 = u32::from_be_bytes(length);
        if length > MAX_RESPONSE_LEN {
            return Err("stun-probe response too large".to_string());
        }
        let mut body: Vec<u8> = vec![0; length as usize];
        self.stream.read_exact(&mut body).await.map_err(|_| "stun-probe closed".to_string())?;
        parse_response(&String::from_utf8_lossy(&body))
    }
}

/// `withStunProbe`: `work` with a lookup bound to one connection, the whole of it, connecting
/// included, bounded by `LOOKUP_TIMEOUT`. Fails when the probe cannot be reached.
pub async fn with_stun_probe<T, F, Fut>(socket_path: &str, work: F) -> Result<T, String>
where
    F: FnOnce(StunProbeConnection) -> Fut,
    Fut: Future<Output = Result<T, String>>,
{
    tokio::time::timeout(LOOKUP_TIMEOUT, async {
        let stream = tokio::net::UnixStream::connect(socket_path).await.map_err(|error| error.to_string())?;
        work(StunProbeConnection { stream }).await
    })
    .await
    .map_err(|_| "stun-probe lookup timed out".to_string())?
}

/// The family `net.isIP` gives an address: 4, 6, or 0 for neither.
pub fn ip_family(ip: &str) -> u8 {
    if ip.parse::<Ipv4Addr>().is_ok() {
        return 4;
    }
    let unscoped: &str = ip.split_once('%').map_or(ip, |(address, zone)| if zone.is_empty() { "" } else { address });
    match unscoped.parse::<IpAddr>() {
        Ok(IpAddr::V6(_)) => 6,
        _ => 0,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn encodes_an_ipv4_address_as_mapped_ipv6_and_the_port_big_endian() {
        let request = encode_lookup_request("203.0.113.7", 3478).expect("encodes");
        assert_eq!(&request[..4], b"SPv1");
        assert_eq!(&request[4..20], &[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0xff, 0xff, 203, 0, 113, 7]);
        assert_eq!(&request[20..], &[0x0d, 0x96]);
    }

    #[test]
    fn pads_an_ipv6_address_with_leading_zero_bytes() {
        let request = encode_lookup_request("::1", 0).expect("encodes");
        assert_eq!(&request[4..20], &[0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1]);
        assert!(encode_lookup_request("not an ip", 0).is_err());
    }

    #[test]
    fn parses_hits_and_misses_and_refuses_anything_else() {
        assert_eq!(parse_response(r#"{"v":1,"hit":true,"count":2,"first_ms":1,"last_ms":3}"#), Ok(StunProbeResponse::Hit { count: 2.0, first_ms: 1.0, last_ms: 3.0 }));
        assert_eq!(parse_response(r#"{"v":1,"hit":false,"reason":"unseen"}"#), Ok(StunProbeResponse::Miss { reason: "unseen".to_string() }));
        for bad in [r#"{"v":2,"hit":false,"reason":"x"}"#, r#"{"v":1,"hit":true,"count":-1,"first_ms":1,"last_ms":3}"#, r#"{"v":1,"hit":false}"#, "nope"] {
            assert!(parse_response(bad).is_err(), "{bad}");
        }
    }

    #[test]
    fn families_as_net_is_ip_gives_them() {
        assert_eq!(ip_family("192.0.2.1"), 4);
        assert_eq!(ip_family("2001:db8::1"), 6);
        assert_eq!(ip_family("::ffff:192.0.2.1"), 6);
        assert_eq!(ip_family("fe80::1%eth0"), 6);
        assert_eq!(ip_family("abcd.local"), 0);
        assert_eq!(ip_family("01.2.3.4"), 0);
        assert_eq!(ip_family(""), 0);
    }
}
