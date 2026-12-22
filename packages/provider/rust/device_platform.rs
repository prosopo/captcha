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

//! utils/devicePlatform.ts: the one place the provider decides what device a visitor is on,
//! so routing, decision machines and challenge sizing cannot disagree about one visitor.

use crate::mobile_signals::{contains_ascii_insensitive, derive_mobile_verdict, MobileSignals, MobileVerdict};
use bson::Document;

/// `APPLE_UA_REGEX`. Covers desktop macOS as well as iOS.
const APPLE_UA: [&str; 5] = ["iphone", "ipad", "ipod", "macintosh", "mac os x"];

/// `RoutingMachinePlatform`.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Platform {
    pub is_apple: bool,
    pub is_web_view: bool,
    pub is_mobile: bool,
}

impl Platform {
    /// The platform as a machine's input carries it.
    pub fn to_json(&self) -> serde_json::Value {
        serde_json::json!({ "isApple": self.is_apple, "isWebView": self.is_web_view, "isMobile": self.is_mobile })
    }
}

/// `derivePlatform`: `web_view` comes from the encrypted detector payload, so the caller
/// supplies it; `signals` are whatever else it has, their own user agent and web view ignored.
pub fn derive_platform(user_agent: &str, web_view: bool, signals: MobileSignals<'_>) -> Platform {
    Platform {
        is_apple: contains_ascii_insensitive(user_agent, &APPLE_UA),
        is_web_view: web_view,
        is_mobile: derive_mobile_verdict(&MobileSignals { user_agent: Some(user_agent), web_view: Some(web_view), ..signals }).is_mobile,
    }
}

/// `SolveDeviceSignals`: what a solve's behavioural data says of the device.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct SolveDeviceSignals {
    /// The client's own touch-support reading: "mobile" or "desktop".
    pub device_capability: Option<String>,
    pub touch_event_count: Option<f64>,
}

/// `solveDeviceSignals`: the device capability (`d`) and the touch event count (`c2`'s
/// length) of a solve's behavioural data, when there is any.
pub fn solve_device_signals(d: Option<&str>, c2: Option<usize>, has_behavioural_data: bool) -> Option<SolveDeviceSignals> {
    has_behavioural_data.then(|| SolveDeviceSignals {
        device_capability: d.map(str::to_string),
        touch_event_count: c2.map(|count| count as f64),
    })
}

/// `DeviceInputs`: every caller supplies the same set; only `solve` can be missing, as
/// nothing has been solved before the frictionless entry.
#[derive(Debug, Clone, Default)]
pub struct DeviceInputs<'a> {
    pub user_agent: &'a str,
    pub headers: Option<&'a Document>,
    /// The IP lookup of the connection judged: whether it is valid, and its `isMobile`.
    pub ip_info: Option<(bool, Option<bool>)>,
    pub tcp_mss: Option<f64>,
    /// Only the encrypted detector payload says this, so it rides on the session.
    pub web_view: bool,
    pub solve: Option<SolveDeviceSignals>,
}

/// `DeviceVerdict`.
#[derive(Debug, Clone, PartialEq)]
pub struct DeviceVerdict {
    pub platform: Platform,
    pub mobile: MobileVerdict,
}

/// `deriveDevice`.
pub fn derive_device(inputs: &DeviceInputs<'_>) -> DeviceVerdict {
    let carrier_network: Option<bool> = inputs.ip_info.and_then(|(valid, is_mobile)| if valid { is_mobile } else { None });
    let solve: SolveDeviceSignals = inputs.solve.clone().unwrap_or_default();
    let mobile: MobileVerdict = derive_mobile_verdict(&MobileSignals {
        user_agent: Some(inputs.user_agent),
        headers: inputs.headers,
        carrier_network,
        tcp_mss: inputs.tcp_mss,
        web_view: Some(inputs.web_view),
        device_capability: solve.device_capability.as_deref(),
        touch_event_count: solve.touch_event_count,
    });
    DeviceVerdict {
        platform: Platform {
            is_apple: contains_ascii_insensitive(inputs.user_agent, &APPLE_UA),
            is_web_view: inputs.web_view,
            is_mobile: mobile.is_mobile,
        },
        mobile,
    }
}
