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

//! api/dnsEventUrl.ts: the beacon URL a session's DNS lookup is observed through.

use hmac::{Hmac, Mac};
use sha2::Sha256;

const EXTENSIONS: [&str; 3] = ["gif", "png", "webp"];

/// `derivePath`: `/<first 8 bytes of HMAC-SHA256(secret, sessionId) as hex>.<extension>`.
pub fn derive_path(session_id: &str, secret: &str) -> String {
    let mut mac = Hmac::<Sha256>::new_from_slice(secret.as_bytes()).expect("HMAC takes a key of any length");
    mac.update(session_id.as_bytes());
    let digest = mac.finalize().into_bytes();
    format!("/{}.{}", hex::encode(&digest[..8]), EXTENSIONS[usize::from(digest[8]) % EXTENSIONS.len()])
}

/// `beaconUrl`: none unless `DNS_EVENT_SUBZONE` and `DNS_EVENT_HMAC_SECRET` are set; the
/// path is derived from `path_key`, the host and `sid` from the session.
fn beacon_url(session_id: &str, path_key: &str, env: &dyn Fn(&str) -> Option<String>) -> Option<String> {
    let subzone: String = env("DNS_EVENT_SUBZONE").filter(|value| !value.is_empty())?;
    let secret: String = env("DNS_EVENT_HMAC_SECRET").filter(|value| !value.is_empty())?;
    let path: String = derive_path(path_key, &secret);
    let host: String = match env("DNS_EVENT_PORT").filter(|value| !value.is_empty()) {
        Some(port) => format!("{session_id}.{subzone}:{port}"),
        None => format!("{session_id}.{subzone}"),
    };
    Some(format!("https://{host}{path}?sid={session_id}"))
}

/// The asset URL shares the session's host but not its path, so the sidecar reports it with
/// `path_valid: false` and the ingest recognises it by `is_dns_asset_path`.
fn asset_path_key(session_id: &str) -> String {
    format!("{session_id}:a")
}

/// `buildDnsEventUrl`.
pub fn build_dns_event_url(session_id: &str, env: &dyn Fn(&str) -> Option<String>) -> Option<String> {
    beacon_url(session_id, session_id, env)
}

/// `buildDnsAssetUrl`.
pub fn build_dns_asset_url(session_id: &str, env: &dyn Fn(&str) -> Option<String>) -> Option<String> {
    beacon_url(session_id, &asset_path_key(session_id), env)
}

/// `dnsBeaconUrls`: `dns_url` and `dns_asset_url`, each only when the sidecar is configured.
pub fn dns_beacon_urls(session_id: &str, env: &dyn Fn(&str) -> Option<String>) -> serde_json::Map<String, serde_json::Value> {
    let mut out: serde_json::Map<String, serde_json::Value> = serde_json::Map::new();
    if let Some(url) = build_dns_event_url(session_id, env) {
        out.insert("dns_url".to_string(), serde_json::Value::String(url));
    }
    if let Some(url) = build_dns_asset_url(session_id, env) {
        out.insert("dns_asset_url".to_string(), serde_json::Value::String(url));
    }
    out
}

/// `isDnsAssetPath`: whether `path` is the session's asset path.
pub fn is_dns_asset_path(session_id: &str, path: &str, env: &dyn Fn(&str) -> Option<String>) -> bool {
    env("DNS_EVENT_HMAC_SECRET").filter(|secret| !secret.is_empty()).is_some_and(|secret| derive_path(&asset_path_key(session_id), &secret) == path)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn env(name: &str) -> Option<String> {
        match name {
            "DNS_EVENT_SUBZONE" => Some("d.example".to_string()),
            "DNS_EVENT_HMAC_SECRET" => Some("secret".to_string()),
            _ => None,
        }
    }

    #[test]
    fn the_asset_url_shares_the_host_but_not_the_path() {
        let event: String = build_dns_event_url("s1", &env).expect("an event url");
        let asset: String = build_dns_asset_url("s1", &env).expect("an asset url");
        assert!(asset.starts_with("https://s1.d.example/") && asset.ends_with("?sid=s1"));
        assert_ne!(event, asset);
        let asset_path: &str = asset.trim_start_matches("https://s1.d.example").split('?').next().expect("a path");
        assert!(is_dns_asset_path("s1", asset_path, &env));
        assert!(!is_dns_asset_path("s2", asset_path, &env));
        assert!(!is_dns_asset_path("s1", asset_path, &|_: &str| None));
    }

    // apiDnsEventEndpoint.unit.test.ts, dnsBeaconUrls.
    #[test]
    fn puts_both_urls_on_the_sessions_host_on_different_paths() {
        let urls = dns_beacon_urls("session-1", &env);
        let host_and_path = |key: &str| -> (String, String) {
            let url: &str = urls[key].as_str().expect("a url").trim_start_matches("https://");
            let (host, rest) = url.split_once('/').expect("a path");
            (host.to_string(), format!("/{}", rest.split('?').next().unwrap_or_default()))
        };
        let (main_host, main_path) = host_and_path("dns_url");
        let (asset_host, asset_path) = host_and_path("dns_asset_url");
        assert_eq!(asset_host, "session-1.d.example");
        assert_eq!(asset_host, main_host);
        assert_ne!(asset_path, main_path);
        let name: &str = asset_path.trim_start_matches('/');
        let (digest, extension) = name.split_once('.').expect("an extension");
        assert!(digest.len() == 16 && digest.bytes().all(|byte| byte.is_ascii_hexdigit() && !byte.is_ascii_uppercase()));
        assert!(["gif", "png", "webp"].contains(&extension));
    }

    #[test]
    fn omits_both_when_the_sidecar_is_not_configured() {
        assert!(dns_beacon_urls("session-1", &|_: &str| Some(String::new())).is_empty());
    }
}
