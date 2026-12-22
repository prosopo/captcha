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

//! provider/tcpProbe.ts: the tcp-probe v2 record chaddy forwards. Field names stay as
//! tcp-probe emits them, so a stored record reads the same as the wire format; the bounds
//! mirror the capture limits in tcp-probe-common.

use prosopo_api_route::schema::{array, boolean, literal, number, object, record_with_keys, string, union, Schema};

fn u8_schema() -> Schema {
    number().int().min(0.0).max(255.0)
}

fn u16_schema() -> Schema {
    number().int().min(0.0).max(65_535.0)
}

fn u32_schema() -> Schema {
    number().int().min(0.0).max(4_294_967_295.0)
}

/// Kernel counters are u64 on the wire; past 2^53 `JSON.parse` rounds them, which only costs
/// nanoseconds, so no safe-integer check applies.
fn u64_schema() -> Schema {
    number().min(0.0).max(18_446_744_073_709_551_616.0)
}

fn hex_schema() -> Schema {
    string().max(512.0).regex(|text: &str| text.bytes().all(|byte| byte.is_ascii_digit() || (b'a'..=b'f').contains(&byte)))
}

fn ip_schema() -> Schema {
    string().max(45.0)
}

fn syn_schema() -> Schema {
    object(vec![
        ("ttl", u8_schema()),
        ("tos", u8_schema()),
        ("total_len", u16_schema()),
        ("ip_id", u32_schema()),
        ("frag_flags", u16_schema()),
        ("flow_label", u32_schema()),
        ("ip_options", boolean()),
        ("seq", u32_schema()),
        ("data_offset_resv", u8_schema()),
        ("tcp_flags", u8_schema()),
        ("window", u16_schema()),
        ("urg_ptr", u16_schema()),
        ("opts", array(object(vec![("kind", u8_schema()), ("data", hex_schema())])).max(40.0)),
        ("opts_malformed", boolean()),
        ("raw", hex_schema()),
    ])
}

/// `TcpProbeHitSchema`.
pub fn tcp_probe_hit_schema() -> Schema {
    object(vec![
        ("v", literal(2)),
        ("hit", literal(true)),
        ("flags", u16_schema()),
        ("remote_ip", ip_schema()),
        ("remote_port", u16_schema()),
        ("local_ip", ip_schema()),
        ("local_port", u16_schema()),
        ("is_v6", boolean()),
        ("syn_ns", u64_schema()),
        ("est_ns", u64_schema()),
        ("est_srtt_us", u32_schema()),
        ("est_mss", u32_schema()),
        ("ack_window", u32_schema()),
        ("ack_tsval", u32_schema()),
        ("ack_tsecr", u32_schema()),
        ("retrans", u32_schema()),
        ("last_state", u32_schema()),
        ("rtt_us", array(u32_schema()).max(8.0)),
        (
            "pkts",
            array(object(vec![
                ("ns", u64_schema()),
                ("tsval", u32_schema()),
                ("len", u32_schema()),
                ("window", u32_schema()),
                ("flags", u32_schema()),
            ]))
            .max(16.0),
        ),
        ("syn", syn_schema().optional()),
        ("tcp_info", record_with_keys(string().max(32.0), u64_schema()).optional()),
    ])
}

/// `TcpProbeMissSchema`.
pub fn tcp_probe_miss_schema() -> Schema {
    object(vec![("v", literal(2)), ("hit", literal(false)), ("reason", string().max(32.0))])
}

/// `TcpProbeRecordSchema`, discriminated on `hit`: a value passes exactly when one option does,
/// and comes out as that option parses it.
pub fn tcp_probe_record_schema() -> Schema {
    union(vec![tcp_probe_hit_schema(), tcp_probe_miss_schema()])
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn keeps_a_miss_and_strips_what_it_does_not_know() {
        let parsed = tcp_probe_record_schema().validate(Some(&json!({ "v": 2, "hit": false, "reason": "no_entry", "extra": 1 }))).expect("parses");
        assert_eq!(parsed, json!({ "v": 2, "hit": false, "reason": "no_entry" }));
    }

    #[test]
    fn refuses_another_version_and_an_out_of_range_field() {
        assert!(tcp_probe_record_schema().validate(Some(&json!({ "v": 1, "hit": false, "reason": "x" }))).is_err());
        assert!(tcp_probe_record_schema().validate(Some(&json!({ "v": 2, "hit": false, "reason": "x".repeat(33) }))).is_err());
    }
}
