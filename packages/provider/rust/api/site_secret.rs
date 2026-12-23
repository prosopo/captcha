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

//! siteSecret.ts: the pair a site's secret key stands for, when it is the site key's.

use indexmap::IndexMap;
use prosopo_keyring::{get_pair, KeyringPair, Secret};
use std::sync::{Mutex, OnceLock};

const MAX_CACHED_PAIRS: usize = 256;
const LEGACY_DERIVATION_SUFFIX: &str = "//1";

fn pairs_by_secret() -> &'static Mutex<IndexMap<String, KeyringPair>> {
    static PAIRS: OnceLock<Mutex<IndexMap<String, KeyringPair>>> = OnceLock::new();
    PAIRS.get_or_init(|| Mutex::new(IndexMap::new()))
}

/// `pairForSecret`: deriving a pair is slow, so the least recently used are kept.
fn pair_for_secret(secret: &str) -> Option<KeyringPair> {
    let mut pairs = pairs_by_secret().lock().unwrap_or_else(std::sync::PoisonError::into_inner);
    if let Some(cached) = pairs.shift_remove(secret) {
        pairs.insert(secret.to_string(), cached.clone());
        return Some(cached);
    }
    let pair: KeyringPair = get_pair(Some(Secret::Text(secret)), None, None, None).ok()?;
    pairs.insert(secret.to_string(), pair.clone());
    if pairs.len() > MAX_CACHED_PAIRS {
        pairs.shift_remove_index(0);
    }
    Some(pair)
}

fn address(pair: &KeyringPair) -> Option<String> {
    pair.address().ok()
}

/// `pairForSiteKey`: the secret's pair when its address is the site key, or, for a secret
/// ending `//1`, the root's pair when that is.
pub fn is_key_secret(secret: &str) -> bool {
    pair_for_secret(secret).is_some()
}

pub fn pair_for_site_key(secret: &str, site_key: &str) -> Option<KeyringPair> {
    let pair: KeyringPair = pair_for_secret(secret)?;
    if address(&pair).as_deref() == Some(site_key) {
        return Some(pair);
    }
    let root: &str = secret.strip_suffix(LEGACY_DERIVATION_SUFFIX)?;
    let root_pair: KeyringPair = pair_for_secret(root)?;
    (address(&root_pair).as_deref() == Some(site_key)).then_some(root_pair)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn site_key(secret: &str) -> String {
        get_pair(Some(Secret::Text(secret)), None, None, None).expect("a pair").address().expect("an address")
    }

    #[test]
    fn the_sites_own_secret_gives_its_pair() {
        let key: String = site_key("//Alice");
        assert_eq!(pair_for_site_key("//Alice", &key).and_then(|pair| pair.address().ok()), Some(key));
    }

    #[test]
    fn the_legacy_derivation_gives_the_roots_pair() {
        let key: String = site_key("//Alice");
        assert_eq!(pair_for_site_key("//Alice//1", &key).and_then(|pair| pair.address().ok()), Some(key));
    }

    #[test]
    fn another_sites_secret_or_no_key_gives_none() {
        let key: String = site_key("//Alice");
        assert!(pair_for_site_key("//Charlie", &key).is_none());
        assert!(pair_for_site_key("not a secret", &key).is_none());
    }

    #[test]
    fn only_a_key_is_a_key_secret() {
        assert!(is_key_secret("//Alice"));
        assert!(!is_key_secret("test"));
    }
}
