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

//! provider/tcpProbe.ts: a tcp-probe record as the sidecar emits it and the session stores
//! it. Field names stay as tcp-probe writes them; bounds mirror its capture limits.

use crate::schema_ext::discriminated_union;
use prosopo_api_route::schema::{
    array, boolean, literal, number, object, record_with_keys, string, Schema,
};
use serde_json::Value;

fn u8() -> Schema {
    number().int().min(0.0).max(255.0)
}

fn u16() -> Schema {
    number().int().min(0.0).max(65_535.0)
}

fn u32() -> Schema {
    number().int().min(0.0).max(4_294_967_295.0)
}

/// Kernel counters are u64 on the wire; past 2^53 JSON.parse rounds them, so they are not
/// held to safe integers.
fn u64() -> Schema {
    number().min(0.0).max(18_446_744_073_709_551_616.0)
}

fn hex() -> Schema {
    string()
        .max(512.0)
        .regex(|value: &str| value.bytes().all(|b| matches!(b, b'0'..=b'9' | b'a'..=b'f')))
}

fn ip() -> Schema {
    string().max(45.0)
}

fn syn_schema() -> Schema {
    object(vec![
        ("ttl", u8()),
        ("tos", u8()),
        ("total_len", u16()),
        ("ip_id", u32()),
        ("frag_flags", u16()),
        ("flow_label", u32()),
        ("ip_options", boolean()),
        ("seq", u32()),
        ("data_offset_resv", u8()),
        ("tcp_flags", u8()),
        ("window", u16()),
        ("urg_ptr", u16()),
        (
            "opts",
            array(object(vec![("kind", u8()), ("data", hex())])).max(40.0),
        ),
        ("opts_malformed", boolean()),
        ("raw", hex()),
    ])
}

/// `TcpProbeHitSchema`.
pub fn tcp_probe_hit_schema() -> Schema {
    object(vec![
        ("v", literal(2)),
        ("hit", literal(true)),
        ("flags", u16()),
        ("remote_ip", ip()),
        ("remote_port", u16()),
        ("local_ip", ip()),
        ("local_port", u16()),
        ("is_v6", boolean()),
        ("syn_ns", u64()),
        ("est_ns", u64()),
        ("est_srtt_us", u32()),
        ("est_mss", u32()),
        ("ack_window", u32()),
        ("ack_tsval", u32()),
        ("ack_tsecr", u32()),
        ("retrans", u32()),
        ("last_state", u32()),
        ("rtt_us", array(u32()).max(8.0)),
        (
            "pkts",
            array(object(vec![
                ("ns", u64()),
                ("tsval", u32()),
                ("len", u32()),
                ("window", u32()),
                ("flags", u32()),
            ]))
            .max(16.0),
        ),
        ("syn", syn_schema().optional()),
        (
            "tcp_info",
            record_with_keys(string().max(32.0), u64()).optional(),
        ),
    ])
}

/// `TcpProbeMissSchema`.
pub fn tcp_probe_miss_schema() -> Schema {
    object(vec![
        ("v", literal(2)),
        ("hit", literal(false)),
        ("reason", string().max(32.0)),
    ])
}

/// `TcpProbeRecordSchema`: a hit or a miss, told apart by `hit`. The parsed record is kept as
/// JSON, which is how the session stores it.
pub fn tcp_probe_record_schema() -> Schema {
    discriminated_union(
        "hit",
        vec![
            (Value::Bool(true), tcp_probe_hit_schema()),
            (Value::Bool(false), tcp_probe_miss_schema()),
        ],
    )
}
