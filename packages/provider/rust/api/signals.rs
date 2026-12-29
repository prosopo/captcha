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

//! What ja4Middleware, handshakeTimingMiddleware and rawTlsSignalsMiddleware read off the
//! headers the TLS-terminating Caddy plugin adds: the JA4 fingerprint of the ClientHello, two
//! handshake timings, and the client SYN's fields from the tcp-probe sidecar.

use crate::api::express::header;
use http::HeaderMap;
use num_bigint::BigUint;
use num_traits::ToPrimitive;
use prosopo_types::tcp_probe::tcp_probe_record_schema;
use prosopo_util::{parse_integer, NumberBounds, NumericInput, ParseIntegerOptions};
use serde::Serialize;
use serde_json::{json, Map, Value};

pub const DEFAULT_JA4: &str = "ja4";

/// `Buffer.from(text, "base64")`: either alphabet, characters outside it skipped, stopping at
/// the first `=`.
pub fn node_base64_decode(text: &str) -> Vec<u8> {
    let mut out: Vec<u8> = Vec::with_capacity(text.len() * 3 / 4);
    let mut accumulator: u32 = 0;
    let mut bits: u32 = 0;
    for byte in text.bytes() {
        let value: u32 = match byte {
            b'A'..=b'Z' => u32::from(byte - b'A'),
            b'a'..=b'z' => u32::from(byte - b'a') + 26,
            b'0'..=b'9' => u32::from(byte - b'0') + 52,
            b'+' | b'-' => 62,
            b'/' | b'_' => 63,
            b'=' => break,
            _ => continue,
        };
        accumulator = (accumulator << 6) | value;
        bits += 6;
        if bits >= 8 {
            bits -= 8;
            out.push((accumulator >> bits) as u8);
            accumulator &= (1 << bits) - 1;
        }
    }
    out
}

/// `getJA4`: the JA4 of the ClientHello in `x-tls-clienthello`, or `ja4` when there is none
/// or it does not parse. In development it is `ja4` and four random hex digits.
pub fn get_ja4(headers: &HeaderMap, node_env: Option<&str>) -> String {
    if node_env == Some("development") {
        let random: String = prosopo_util_crypto::random_as_hex(32);
        return format!("{DEFAULT_JA4}{}", random.get(28..32).unwrap_or_default());
    }
    let encoded: String = header(headers, "x-tls-clienthello").unwrap_or_default();
    // Repeated headers are joined with ", ", which base64 never contains, so a comma means
    // more than one ClientHello was sent.
    if encoded.contains(',') {
        return DEFAULT_JA4.to_string();
    }
    let client_hello: Vec<u8> = node_base64_decode(&encoded);
    if client_hello.get(5) != Some(&0x01) {
        return DEFAULT_JA4.to_string();
    }
    prosopo_ja4::Ja4::from_client_hello(&client_hello).map_or_else(|_| DEFAULT_JA4.to_string(), |parsed| parsed.ja4)
}

/// `parseInteger(value, { min: 0, max })` of a header: wholly a safe integer from 0 to `max`,
/// so `12abc` is malformed rather than 12.
fn int_header(headers: &HeaderMap, name: &str, max: Option<f64>) -> Option<f64> {
    let value: String = header(headers, name)?;
    let options: ParseIntegerOptions = ParseIntegerOptions { bounds: NumberBounds { min: Some(0.0), max }, ..ParseIntegerOptions::default() };
    parse_integer(NumericInput::Str(&value), options).ok()
}

/// `getHandshakeTiming`, in microseconds.
#[derive(Debug, Clone, Copy, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct HandshakeTiming {
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tcp_to_chello_us: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub chello_to_handshake_us: Option<f64>,
}

pub fn get_handshake_timing(headers: &HeaderMap) -> HandshakeTiming {
    HandshakeTiming {
        tcp_to_chello_us: int_header(headers, "x-tls-tcp-to-chello-us", None),
        chello_to_handshake_us: int_header(headers, "x-tls-chello-to-handshake-us", None),
    }
}

/// `RawTlsSignals`: each field the client's SYN carried, as JS numbers, since that is how the
/// session record stores them. Serialised as the logger binds them: all but the tcp-probe
/// record.
#[derive(Debug, Clone, Default, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RawTlsSignals {
    /// The whole tcp-probe v2 record, as `TcpProbeRecordSchema` parses it. Unlike the fields
    /// below it covers IPv6 and the packets after the ClientHello.
    #[serde(skip)]
    pub tcp_probe: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub syn_ns: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub synack_ns: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ack_ns: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub observed_ttl: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tcp_mss: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tcp_wscale: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tcp_window: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tcp_opts_kinds: Option<Vec<u8>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tcp_opts_present: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tcp_opts_count: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tcp_tsval: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tcp_tsecr: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tcp_flags: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tcp_data_offset_resv: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tcp_urg_ptr: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ip_ident: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ip_total_len: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ip_frag_flags: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub ip_tos: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tcp_opts_flags: Option<f64>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tcp_opts_order: Option<f64>,
    /// Microseconds from the server's TLS flight to the client's reply: a round trip to what
    /// terminates TLS, where `synackNs` to `ackNs` is one to what opened the TCP connection.
    #[serde(skip_serializing_if = "Option::is_none")]
    pub tls_handshake_rtt_us: Option<f64>,
}

impl RawTlsSignals {
    /// `getRawTlsSignals`'s object as JSON shows it: the tcp-probe record first.
    pub fn to_json(&self) -> Value {
        let mut object: Map<String, Value> = Map::new();
        if let Some(probe) = &self.tcp_probe {
            object.insert("tcpProbe".to_string(), probe.clone());
        }
        if let Ok(Value::Object(scalars)) = serde_json::to_value(self) {
            object.extend(scalars);
        }
        Value::Object(object)
    }

    /// `rawTlsSignalsFromRecord`: the defined fields in `RAW_TLS_SIGNAL_KEYS` order, the
    /// tcp-probe record and the TLS round trip last.
    pub fn record_entries(&self) -> Vec<(String, Value)> {
        let mut entries: Vec<(String, Value)> = Vec::new();
        if let Ok(Value::Object(scalars)) = serde_json::to_value(self) {
            entries.extend(scalars.into_iter().filter(|(key, _)| key != "tlsHandshakeRttUs"));
        }
        if let Some(probe) = &self.tcp_probe {
            entries.push(("tcpProbe".to_string(), probe.clone()));
        }
        if let Some(rtt) = self.tls_handshake_rtt_us {
            entries.push(("tlsHandshakeRttUs".to_string(), json!(rtt)));
        }
        entries
    }
}

/// A full record is about 3 KB of base64url; anything far larger is not chaddy's.
const MAX_TCP_PROBE_HEADER_CHARS: usize = 8192;

/// `parseTcpProbeHeader`: the base64url JSON record in `x-tcp-probe`, when it has the shape
/// `TcpProbeRecordSchema` takes.
pub fn parse_tcp_probe_header(headers: &HeaderMap) -> Option<Value> {
    let value: String = header(headers, "x-tcp-probe")?;
    if value.encode_utf16().count() > MAX_TCP_PROBE_HEADER_CHARS {
        return None;
    }
    let decoded: Value = serde_json::from_str(&String::from_utf8_lossy(&node_base64_decode(&value))).ok()?;
    tcp_probe_record_schema().validate(Some(&decoded)).ok()
}

const MAX_NS: Option<f64> = Some(9_223_372_036_854_775_808.0);
const MAX_U8: Option<f64> = Some(255.0);
const MAX_U16: Option<f64> = Some(65_535.0);
const MAX_U32: Option<f64> = Some(4_294_967_295.0);

/// The packed option kinds: a decimal u64, its bytes least significant first, up to the first
/// zero. Absent when not a plain decimal, beyond u64, or zero.
fn opts_kinds(headers: &HeaderMap) -> Option<Vec<u8>> {
    let value: String = header(headers, "x-tls-tcp-opts-kinds")?;
    if value.is_empty() || !value.bytes().all(|byte| byte.is_ascii_digit()) {
        return None;
    }
    let packed: u64 = value.parse::<BigUint>().ok()?.to_u64()?;
    let kinds: Vec<u8> = packed.to_le_bytes().into_iter().take_while(|kind| *kind != 0).collect();
    (!kinds.is_empty()).then_some(kinds)
}

pub fn get_raw_tls_signals(headers: &HeaderMap) -> RawTlsSignals {
    RawTlsSignals {
        tcp_probe: parse_tcp_probe_header(headers),
        syn_ns: int_header(headers, "x-tls-syn-ns", MAX_NS),
        synack_ns: int_header(headers, "x-tls-synack-ns", MAX_NS),
        ack_ns: int_header(headers, "x-tls-ack-ns", MAX_NS),
        observed_ttl: int_header(headers, "x-tls-observed-ttl", MAX_U8),
        tcp_mss: int_header(headers, "x-tls-tcp-mss", MAX_U16),
        tcp_wscale: int_header(headers, "x-tls-tcp-wscale", MAX_U8),
        tcp_window: int_header(headers, "x-tls-tcp-window", MAX_U16),
        tcp_opts_kinds: opts_kinds(headers),
        tcp_opts_present: int_header(headers, "x-tls-tcp-opts-present", MAX_U16),
        tcp_opts_count: int_header(headers, "x-tls-tcp-opts-count", MAX_U8),
        tcp_tsval: int_header(headers, "x-tls-tcp-tsval", MAX_U32),
        tcp_tsecr: int_header(headers, "x-tls-tcp-tsecr", MAX_U32),
        tcp_flags: int_header(headers, "x-tls-tcp-flags", MAX_U8),
        tcp_data_offset_resv: int_header(headers, "x-tls-tcp-data-offset-resv", MAX_U8),
        tcp_urg_ptr: int_header(headers, "x-tls-tcp-urg-ptr", MAX_U16),
        ip_ident: int_header(headers, "x-tls-ip-ident", MAX_U16),
        ip_total_len: int_header(headers, "x-tls-ip-total-len", MAX_U16),
        ip_frag_flags: int_header(headers, "x-tls-ip-frag-flags", MAX_U16),
        ip_tos: int_header(headers, "x-tls-ip-tos", MAX_U8),
        tcp_opts_flags: int_header(headers, "x-tls-tcp-opts-flags", MAX_U8),
        tcp_opts_order: int_header(headers, "x-tls-tcp-opts-order", MAX_U32),
        tls_handshake_rtt_us: int_header(headers, "x-tls-handshake-rtt-us", MAX_U32),
    }
}

/// `RAW_TLS_SIGNAL_KEYS`: every raw TLS signal a session record can carry, in the order the TS
/// lists them.
pub const RAW_TLS_SIGNAL_KEYS: [&str; 23] = [
    "synNs",
    "synackNs",
    "ackNs",
    "observedTtl",
    "tcpMss",
    "tcpWscale",
    "tcpWindow",
    "tcpOptsKinds",
    "tcpOptsPresent",
    "tcpOptsCount",
    "tcpTsval",
    "tcpTsecr",
    "tcpFlags",
    "tcpDataOffsetResv",
    "tcpUrgPtr",
    "ipIdent",
    "ipTotalLen",
    "ipFragFlags",
    "ipTos",
    "tcpOptsFlags",
    "tcpOptsOrder",
    "tcpProbe",
    "tlsHandshakeRttUs",
];

/// `rawTlsSignalsFromRecord`: the raw TLS signals a stored session (as JSON) carries, in
/// `RAW_TLS_SIGNAL_KEYS` order, the ones it lacks left out.
pub fn raw_tls_signals_from_record(record: Option<&serde_json::Map<String, serde_json::Value>>) -> serde_json::Map<String, serde_json::Value> {
    let Some(record) = record else {
        return serde_json::Map::new();
    };
    RAW_TLS_SIGNAL_KEYS.iter().filter_map(|key| record.get(*key).map(|value| (key.to_string(), value.clone()))).collect()
}
