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

//! provider/webrtc.ts: the widget's WebRTC report and the signal stored on the session.

use crate::number::JsNumber;
use crate::wire_enum::wire_enum;
use prosopo_api_route::schema::{array, boolean, number, object, string, Schema};
use serde::{Deserialize, Serialize};

wire_enum! {
    pub enum WebRtcClientStatus {
        Gathered: "gathered" = "gathered",
        Timeout: "timeout" = "timeout",
        Unsupported: "unsupported" = "unsupported",
        Error: "error" = "error",
    }
}

wire_enum! {
    /// How the browser's server-reflexive (srflx) candidates compare with what the
    /// provider's stun-probe sidecar saw and with the HTTP request's address.
    pub enum WebRtcOutcome {
        /// The STUN request arrived from the HTTP request's address.
        Match: "match" = "match",
        /// The STUN request arrived, from a different address than HTTP: the HTTP
        /// traffic went through a proxy that the UDP did not.
        Mismatch: "mismatch" = "mismatch",
        /// The client reported srflx candidates no STUN request matches.
        ClaimedNotSeen: "claimedNotSeen" = "claimed_not_seen",
        /// Only srflx candidates of the other IP family, so nothing to compare.
        OtherFamilyOnly: "otherFamilyOnly" = "other_family_only",
        NoSrflx: "noSrflx" = "no_srflx",
        Unsupported: "unsupported" = "unsupported",
        Error: "error" = "error",
        /// The provider could not ask its stun-probe.
        ProbeUnavailable: "probeUnavailable" = "probe_unavailable",
    }
}

pub const WEBRTC_MAX_CANDIDATES: usize = 32;
pub const WEBRTC_MAX_CANDIDATE_LENGTH: usize = 512;

fn gather_ms() -> Schema {
    number().int().min(0.0).max(60_000.0)
}

fn candidate_count() -> Schema {
    number().int().min(0.0).max(WEBRTC_MAX_CANDIDATES as f64)
}

/// `WebRtcProbeReportSchema`.
pub fn web_rtc_probe_report_schema() -> Schema {
    object(vec![
        ("status", WebRtcClientStatus::schema()),
        ("gatherMs", gather_ms()),
        (
            "candidates",
            array(string().max(WEBRTC_MAX_CANDIDATE_LENGTH as f64))
                .max(WEBRTC_MAX_CANDIDATES as f64),
        ),
    ])
}

/// `WebRtcSignalSchema`. A mismatch records the leaked address and its network.
pub fn web_rtc_signal_schema() -> Schema {
    object(vec![
        ("outcome", WebRtcOutcome::schema()),
        ("clientStatus", WebRtcClientStatus::schema()),
        ("gatherMs", gather_ms()),
        ("srflxCount", candidate_count()),
        ("hostMdnsCount", candidate_count()),
        ("hostRawCount", candidate_count()),
        ("requestIpSeen", boolean().optional()),
        (
            "seenIps",
            array(string().max(45.0)).max(WEBRTC_MAX_CANDIDATES as f64).optional(),
        ),
        (
            "leaked",
            object(vec![
                ("ip", string().max(45.0).optional()),
                ("asnNumber", number().int().optional()),
                ("asnOrganization", string().max(256.0).optional()),
                ("countryCode", string().max(8.0).optional()),
                ("isProxy", boolean().optional()),
                ("isVPN", boolean().optional()),
                ("isDatacenter", boolean().optional()),
            ])
            .optional(),
        ),
    ])
}

/// `WebRtcProbeReport`.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WebRtcProbeReport {
    pub status: WebRtcClientStatus,
    pub gather_ms: JsNumber,
    pub candidates: Vec<String>,
}

/// `WebRtcSignal["leaked"]`.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WebRtcLeak {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub ip: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub asn_number: Option<JsNumber>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub asn_organization: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub country_code: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub is_proxy: Option<bool>,
    #[serde(default, rename = "isVPN", skip_serializing_if = "Option::is_none")]
    pub is_vpn: Option<bool>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub is_datacenter: Option<bool>,
}

/// `WebRtcSignal`: stored on the session.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WebRtcSignal {
    pub outcome: WebRtcOutcome,
    pub client_status: WebRtcClientStatus,
    pub gather_ms: JsNumber,
    pub srflx_count: JsNumber,
    pub host_mdns_count: JsNumber,
    pub host_raw_count: JsNumber,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub request_ip_seen: Option<bool>,
    /// Every address the stun-probe saw a STUN request from, whatever the outcome.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub seen_ips: Option<Vec<String>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub leaked: Option<WebRtcLeak>,
}
