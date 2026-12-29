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

//! `detector/assign` (captcha/assignDetectorBundle.ts) with tasks/detection/assignSecret.ts:
//! a detector bundle from the pool, chosen by a keyed hash of the caller's address.

use crate::api::challenge::{logger_of, ChallengeState};
use crate::api::express::{send_json, Requested};
use crate::api::pipeline::RequestSignals;
use crate::composite_ip::{get_unmapped_composite_ip_address, is_same_ip_origin};
use crate::tasks::detection::DetectorBundlePool;
use axum::extract::Request;
use axum::response::Response;
use hmac::{Hmac, Mac};
use http::StatusCode;
use prosopo_api_router::RequestBody;
use prosopo_database::redis_cache::DetectorBundleBinding;
use prosopo_logger::{LogRecord, Logger};
use prosopo_types::provider_api::assign_detector_bundle_request_body;
use rand_core::{OsRng, RngCore};
use serde_json::{json, Map, Value};
use sha2::Sha256;
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

pub const SECRET_BYTES: usize = 32;

/// Dot-prefixed so a pool replace, which only touches `.js` and `.json`, leaves it alone.
const SECRET_FILENAME: &str = ".assign-secret";

/// `getAssignSecret`'s process cache: the secret, by the path it was read from or written to.
#[derive(Default)]
pub struct AssignSecret(Mutex<Option<(PathBuf, Vec<u8>)>>);

impl AssignSecret {
    /// `getAssignSecret`: the pool volume's secret, made on first use and kept across restarts.
    pub fn get(&self, pool_dir: &Path, logger: &Logger) -> std::io::Result<Vec<u8>> {
        let path: PathBuf = pool_dir.join(SECRET_FILENAME);
        let mut cached = self.0.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
        if let Some((cached_path, secret)) = cached.as_ref().filter(|(cached_path, _)| *cached_path == path) {
            let _ = cached_path;
            return Ok(secret.clone());
        }
        if let Ok(existing) = std::fs::read(&path) {
            if existing.len() == SECRET_BYTES {
                *cached = Some((path, existing.clone()));
                return Ok(existing);
            }
            logger.warn(|| LogRecord::msg("assign secret has unexpected length, regenerating").with_data(json!({ "bytes": existing.len() })));
        }
        let secret: Vec<u8> = random_secret();
        write_assign_secret(pool_dir, &secret)?;
        logger.info(|| LogRecord::msg("generated a new assign secret").with_data(json!({ "path": path.display().to_string() })));
        *cached = Some((path, secret.clone()));
        Ok(secret)
    }

    /// `rotateAssignSecret`: switch to the secret a pool push carried, or a random one when it
    /// carried none. It takes effect in this process even when it cannot be written; the error
    /// comes back so the caller can report that a restart would bring back the previous one.
    pub fn rotate(&self, pool_dir: &Path, pushed: Option<Vec<u8>>) -> Rotated {
        let generated: bool = pushed.is_none();
        let secret: Vec<u8> = pushed.unwrap_or_else(random_secret);
        let mut cached = self.0.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
        *cached = Some((pool_dir.join(SECRET_FILENAME), secret.clone()));
        Rotated { generated, persist_error: write_assign_secret(pool_dir, &secret).err() }
    }
}

/// What `rotateAssignSecret` did.
pub struct Rotated {
    pub generated: bool,
    pub persist_error: Option<std::io::Error>,
}

/// The secret a push carried, as `Buffer.from(assignSecret, "hex")`; the schema has already
/// held it to 64 hex characters.
pub fn pushed_assign_secret(pushed: Option<&str>) -> Option<Vec<u8>> {
    pushed.and_then(|secret| hex::decode(secret).ok())
}

pub fn random_secret() -> Vec<u8> {
    let mut secret: Vec<u8> = vec![0; SECRET_BYTES];
    OsRng.fill_bytes(&mut secret);
    secret
}

/// `writeAssignSecret`: `secret` as `pool_dir`'s assign secret, 0600, replacing any other.
pub fn write_assign_secret(pool_dir: &Path, secret: &[u8]) -> std::io::Result<()> {
    let path: PathBuf = pool_dir.join(SECRET_FILENAME);
    if let Some(parent) = path.parent() {
        std::fs::create_dir_all(parent)?;
    }
    let temp: PathBuf = PathBuf::from(format!("{}.tmp", path.display()));
    write_private(&temp, secret)?;
    std::fs::rename(&temp, &path)
}

fn write_private(path: &Path, contents: &[u8]) -> std::io::Result<()> {
    use std::io::Write;
    let mut options = std::fs::OpenOptions::new();
    options.write(true).create(true).truncate(true);
    #[cfg(unix)]
    std::os::unix::fs::OpenOptionsExt::mode(&mut options, 0o600);
    options.open(path)?.write_all(contents)?;
    #[cfg(unix)]
    std::fs::set_permissions(path, std::os::unix::fs::PermissionsExt::from_mode(0o600))?;
    Ok(())
}

/// Whether a binding may be used from `request_ip`: the network it was assigned to, by
/// `isSameIpOrigin` on both addresses unmapped. A binding the previous release wrote has no
/// address and is accepted.
pub fn is_binding_for(binding: &DetectorBundleBinding, request_ip: &str) -> bool {
    binding.ip.as_deref().is_none_or(|assigned_ip| is_same_ip_origin(&get_unmapped_composite_ip_address(assigned_ip), &get_unmapped_composite_ip_address(request_ip)))
}

/// `clientIndex`: the first six bytes of HMAC-SHA256(secret, ip), big-endian.
pub fn client_index(ip: &str, secret: &[u8]) -> usize {
    let mut mac = Hmac::<Sha256>::new_from_slice(secret).expect("HMAC takes a key of any length");
    mac.update(ip.as_bytes());
    let digest = mac.finalize().into_bytes();
    digest[..6].iter().fold(0usize, |index, byte| (index << 8) | usize::from(*byte))
}

fn timing_allow_origin() -> Vec<(http::HeaderName, http::HeaderValue)> {
    vec![(http::HeaderName::from_static("timing-allow-origin"), http::HeaderValue::from_static("*"))]
}

/// `{ stunUrl }` when the node runs a STUN probe.
fn stun(state: &ChallengeState) -> Map<String, Value> {
    state.frictionless.stun_probe.iter().map(|probe| ("stunUrl".to_string(), json!(probe.url))).collect()
}

fn no_bundle(state: &ChallengeState, requested: &Requested) -> Response {
    let mut answer: Map<String, Value> = Map::new();
    answer.insert("useProviderBundle".to_string(), json!(false));
    answer.extend(stun(state));
    answer.insert("status".to_string(), json!("ok"));
    send_json(requested, StatusCode::OK, timing_allow_origin(), &Value::Object(answer))
}

/// `siteConfig`: the site's `clientUrl` and `assetOrigin`, when it has both.
async fn site_config(state: &ChallengeState, body: Option<&Value>, logger: &Logger) -> Map<String, Value> {
    let mut out: Map<String, Value> = Map::new();
    let Ok(parsed) = assign_detector_bundle_request_body().validate(Some(body.unwrap_or(&Value::Null))) else {
        return out;
    };
    let Some(services) = state.services.as_ref() else {
        return out;
    };
    let dapp: &str = parsed.get("dapp").and_then(Value::as_str).unwrap_or_default();
    match services.db.get_client_record(dapp).await {
        Ok(client) => {
            let settings: Option<Value> = client.as_ref().and_then(crate::tasks::request::settings_json);
            let text = |key: &str| settings.as_ref().and_then(|settings| settings.get(key)).and_then(Value::as_str).filter(|value| !value.is_empty()).map(str::to_string);
            if let (Some(client_url), Some(asset_origin)) = (text("clientUrl"), text("assetOrigin")) {
                out.insert("clientUrl".to_string(), json!(client_url));
                out.insert("assetOrigin".to_string(), json!(asset_origin));
            }
        }
        Err(error) => logger.warn(|| LogRecord::msg("assignDetectorBundle site config failed").with_err(crate::legacy_bridge::message(&error))),
    }
    out
}

/// assignDetectorBundle.ts's handler.
pub async fn assign_detector_bundle_route(state: &ChallengeState, request: Request) -> Response {
    let logger: Logger = logger_of(&request);
    let requested: Requested = Requested::of(&request);
    let pool: Arc<DetectorBundlePool> = state.pool.read().map_or_else(|poisoned| poisoned.into_inner().clone(), |pool| pool.clone());
    if pool.size() == 0 {
        return no_bundle(state, &requested);
    }
    let ip: String = request.extensions().get::<RequestSignals>().map(|signals| signals.ip.clone()).unwrap_or_default();
    let body: Option<Value> = request.extensions().get::<RequestBody>().map(|body| body.0.clone());
    let fallback = |error: String| {
        logger.warn(|| LogRecord::msg("assignDetectorBundle failed; falling back to bundled detector").with_err(error));
        no_bundle(state, &requested)
    };
    let secret: Vec<u8> = match state.assign_secret.get(Path::new(&state.pool_dir), &logger) {
        Ok(secret) => secret,
        Err(error) => return fallback(error.to_string()),
    };
    let (bundle_id, bundle) = match pool.at(client_index(&ip, &secret)) {
        Ok(found) => found,
        Err(error) => return fallback(error),
    };
    let detector_session_id: String = format!("det-{}", uuid::Uuid::new_v4());
    let Some(services) = state.services.as_ref() else {
        return fallback("db not setup! Please call isReady() first".to_string());
    };
    let Some(queue) = services.write_queue() else {
        return no_bundle(state, &requested);
    };
    let binding: DetectorBundleBinding = DetectorBundleBinding { bundle_id: bundle_id.to_string(), ip: Some(ip.clone()) };
    if !queue.cache_detector_bundle(&detector_session_id, &binding, None).await {
        return no_bundle(state, &requested);
    }
    logger.info(|| LogRecord::msg("Detector bundle assigned").with_data(json!({ "bundleId": bundle_id, "release": bundle.release, "detectorSessionId": detector_session_id })));
    let mut answer: Map<String, Value> = Map::new();
    answer.insert("useProviderBundle".to_string(), json!(true));
    answer.insert("detectorSessionId".to_string(), json!(detector_session_id));
    answer.insert("detectorScript".to_string(), json!(bundle.js));
    answer.extend(site_config(state, body.as_ref(), &logger).await);
    answer.extend(stun(state));
    answer.insert("status".to_string(), json!("ok"));
    send_json(&requested, StatusCode::OK, timing_allow_origin(), &Value::Object(answer))
}

#[cfg(test)]
mod tests {
    use super::*;
    use prosopo_logger::{get_logger, LogLevel};

    #[test]
    fn keeps_the_secret_on_the_pool_volume_across_restarts() {
        let dir = tempfile::TempDir::new().expect("a dir");
        let logger: Logger = get_logger(LogLevel::Error, "test");
        let first: Vec<u8> = AssignSecret::default().get(dir.path(), &logger).expect("made");
        assert_eq!(first.len(), SECRET_BYTES);
        assert_eq!(AssignSecret::default().get(dir.path(), &logger).expect("read"), first);
        std::fs::write(dir.path().join(SECRET_FILENAME), b"short").expect("writes");
        let regenerated: Vec<u8> = AssignSecret::default().get(dir.path(), &logger).expect("remade");
        assert_eq!(regenerated.len(), SECRET_BYTES);
        assert_ne!(regenerated, first);
    }

    fn bound_to(ip: Option<&str>) -> DetectorBundleBinding {
        DetectorBundleBinding { bundle_id: "bundle-1".to_string(), ip: ip.map(str::to_string) }
    }

    // captchaManager.unit.test.ts, resolveBundleByDetectorSession.
    #[test]
    fn a_binding_is_good_on_the_network_it_was_assigned_to() {
        for (assigned, requesting) in [
            ("203.0.113.7", "203.0.113.7"),
            ("203.0.113.7", "203.0.113.250"),
            ("2001:db8:1:2::1", "2001:db8:1:2:abcd:ef01:2345:6789"),
            ("203.0.113.7", "::ffff:203.0.113.7"),
            ("::ffff:203.0.113.7", "203.0.113.9"),
        ] {
            assert!(is_binding_for(&bound_to(Some(assigned)), requesting), "{assigned} from {requesting}");
        }
    }

    #[test]
    fn a_binding_is_refused_from_another_network() {
        for (assigned, requesting) in [("203.0.113.7", "198.51.100.7"), ("2001:db8:1:2::1", "2001:db8:1:3::1"), ("2001:db8:1:2::1", "203.0.113.7")] {
            assert!(!is_binding_for(&bound_to(Some(assigned)), requesting), "{assigned} from {requesting}");
        }
    }

    #[test]
    fn a_binding_the_previous_release_wrote_is_accepted_from_anywhere() {
        assert!(is_binding_for(&bound_to(None), "198.51.100.7"));
    }

    // assignDetectorBundle.unit.test.ts, "after a pool push".
    #[test]
    fn a_rotation_replaces_the_secret_on_disk_and_in_the_process() {
        let dir = tempfile::TempDir::new().expect("a dir");
        let logger: Logger = get_logger(LogLevel::Error, "test");
        let secret: AssignSecret = AssignSecret::default();
        let first: Vec<u8> = secret.get(dir.path(), &logger).expect("made");

        let rotated: Rotated = secret.rotate(dir.path(), None);
        assert!(rotated.generated && rotated.persist_error.is_none());
        let second: Vec<u8> = secret.get(dir.path(), &logger).expect("read");
        assert_ne!(second, first);
        assert_eq!(AssignSecret::default().get(dir.path(), &logger).expect("after a restart"), second);
        #[cfg(unix)]
        assert_eq!(std::os::unix::fs::PermissionsExt::mode(&std::fs::metadata(dir.path().join(SECRET_FILENAME)).expect("stat").permissions()) & 0o777, 0o600);

        let pushed: Vec<u8> = vec![7; SECRET_BYTES];
        let rotated: Rotated = secret.rotate(dir.path(), Some(pushed.clone()));
        assert!(!rotated.generated);
        assert_eq!(secret.get(dir.path(), &logger).expect("read"), pushed);
        assert_eq!(std::fs::read(dir.path().join(SECRET_FILENAME)).expect("reads"), pushed);
    }

    #[test]
    fn a_rotation_moves_callers_onto_other_bundles() {
        let callers: Vec<String> = (1..=40).map(|i| format!("198.51.100.{i}")).collect();
        let mapping = |secret: &[u8]| -> Vec<usize> { callers.iter().map(|ip| client_index(ip, secret) % 50).collect() };
        let before: Vec<usize> = mapping(&[1; SECRET_BYTES]);
        let after: Vec<usize> = mapping(&[2; SECRET_BYTES]);
        assert!(before.iter().zip(&after).filter(|(a, b)| a != b).count() > callers.len() / 2);
        assert_eq!(mapping(&[2; SECRET_BYTES]), after);
    }

    #[test]
    fn indexes_by_the_first_six_bytes_of_the_keyed_hash() {
        // HMAC-SHA256("key", "The quick brown fox jumps over the lazy dog") starts f7bc83f430538424.
        assert_eq!(client_index("The quick brown fox jumps over the lazy dog", b"key"), 0xf7bc_83f4_3053);
    }
}
