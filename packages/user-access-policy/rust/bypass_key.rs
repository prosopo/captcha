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

//! Site bypass keys (src/bypassKey.ts). Only a site's developers hold the raw key; rules
//! carry its hash, which the provider computes from the key the widget sends.

use sha2::{Digest, Sha256};

/// `BYPASS_KEY_HASH_PATTERN`, as the JS source of the regex.
pub const BYPASS_KEY_HASH_PATTERN: &str = "^[0-9a-f]{64}$";

/// Whether `text` matches [`BYPASS_KEY_HASH_PATTERN`]: 64 lowercase hex digits.
pub fn is_bypass_key_hash(text: &str) -> bool {
    text.len() == 64
        && text
            .bytes()
            .all(|byte: u8| byte.is_ascii_digit() || (b'a'..=b'f').contains(&byte))
}

/// `hashBypassKey`: the lowercase hex SHA-256 of the key's UTF-8 bytes.
pub fn hash_bypass_key(bypass_key: &str) -> String {
    hex::encode(Sha256::digest(bypass_key.as_bytes()))
}
