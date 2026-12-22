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

//! tasks/puzzle/puzzleKey.ts: the key a widget unscrambles its puzzle piece's mask with, one
//! per subscriber network, drawn from the provider's key pair so every process serving one
//! provider identity hands out the same key.

use crate::ip_validation::{get_ip_address, subscriber_network};
use aes::cipher::{KeyIvInit, StreamCipher};
use base64::engine::general_purpose::STANDARD;
use base64::Engine;
use hmac::{Hmac, Mac};
use http::{HeaderName, HeaderValue};
use prosopo_keyring::KeyringPair;
use prosopo_types::provider_api::PUZZLE_KEY_HEADER;
use prosopo_util::IpAddress;
use sha2::{Digest, Sha256};

type HmacSha256 = Hmac<Sha256>;
type Aes128Ctr = ctr::Ctr128BE<aes::Aes128>;

fn hmac(key: &[u8], parts: &[&[u8]]) -> [u8; 32] {
    let mut mac: HmacSha256 = <HmacSha256 as Mac>::new_from_slice(key).expect("HMAC takes a key of any length");
    for part in parts {
        mac.update(part);
    }
    mac.finalize().into_bytes().into()
}

/// `puzzleKeySecret`: an HMAC of the pair's PKCS#8 encoding, so it is the same in every
/// process holding the pair.
pub fn puzzle_key_secret(pair: &KeyringPair) -> Result<[u8; 32], String> {
    let encoded: Vec<u8> = pair.encode_pkcs8(None).map_err(|error| error.to_string())?;
    Ok(hmac(&encoded, &[b"procaptcha-puzzle-key-secret"]))
}

/// `networkPuzzleKey`: the key for the subscriber network `address` belongs to.
pub fn network_puzzle_key(address: &IpAddress, secret: &[u8]) -> [u8; 32] {
    hmac(secret, &[b"procaptcha-puzzle-network\0", subscriber_network(address).as_bytes()])
}

/// `attachPuzzleKey`: the header handing the caller the key for its network, none for an
/// address that does not parse.
pub fn puzzle_key_header(ip: &str, secret: &[u8]) -> Option<(HeaderName, HeaderValue)> {
    let address: IpAddress = get_ip_address(ip).ok()?;
    let value: HeaderValue = HeaderValue::from_str(&hex::encode(network_puzzle_key(&address, secret))).ok()?;
    Some((HeaderName::from_static(PUZZLE_KEY_HEADER), value))
}

/// `ScrambledPieceMask`.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ScrambledPieceMask {
    /// Base64.
    pub mask: String,
    /// The first 8 bytes of the SHA-256 of the plain mask, hex.
    pub check: String,
}

/// `scramblePieceMask`: AES-128-CTR under a key drawn from `network_key` and the challenge
/// id. The counter's low 64 bits start at zero, so WebCrypto's 64-bit counter never wraps.
pub fn scramble_piece_mask(mask: &[u8], network_key: &[u8], challenge: &str) -> ScrambledPieceMask {
    let challenge_key: [u8; 32] = hmac(network_key, &[challenge.as_bytes()]);
    let mut counter: [u8; 16] = [0; 16];
    counter[..8].copy_from_slice(&challenge_key[16..24]);
    let mut cipher: Aes128Ctr = Aes128Ctr::new(challenge_key[..16].into(), &counter.into());
    let mut scrambled: Vec<u8> = mask.to_vec();
    cipher.apply_keystream(&mut scrambled);
    ScrambledPieceMask { mask: STANDARD.encode(scrambled), check: hex::encode(&Sha256::digest(mask)[..8]) }
}

#[cfg(test)]
mod tests {
    //! tests/unit/tasks/puzzle/puzzleKey.unit.test.ts
    use super::*;
    use prosopo_keyring::{get_pair, Secret};

    const SECRET: [u8; 32] = [7; 32];

    fn key_for(ip: &str) -> String {
        hex::encode(network_puzzle_key(&get_ip_address(ip).expect("an address"), &SECRET))
    }

    #[test]
    fn gives_one_key_to_an_ipv4_24_and_another_to_the_next_24() {
        assert_eq!(key_for("203.0.113.5"), key_for("203.0.113.250"));
        assert_ne!(key_for("203.0.113.5"), key_for("203.0.114.5"));
    }

    #[test]
    fn gives_one_key_to_an_ipv6_64_and_another_to_the_next_64() {
        assert_eq!(key_for("2001:db8:1:2::1"), key_for("2001:db8:1:2:ffff::9"));
        assert_ne!(key_for("2001:db8:1:2::1"), key_for("2001:db8:1:3::1"));
    }

    #[test]
    fn treats_an_ipv4_mapped_ipv6_address_as_its_ipv4_network() {
        assert_eq!(key_for("::ffff:203.0.113.5"), key_for("203.0.113.9"));
    }

    #[test]
    fn depends_on_the_providers_secret() {
        let address: IpAddress = get_ip_address("203.0.113.5").expect("an address");
        assert_ne!(network_puzzle_key(&address, &SECRET), network_puzzle_key(&address, &[8; 32]));
    }

    fn pair(suri: &str) -> KeyringPair {
        get_pair(Some(Secret::Text(suri)), None, None, None).expect("a pair")
    }

    #[test]
    fn is_the_same_in_every_container_holding_the_providers_pair() {
        assert_eq!(puzzle_key_secret(&pair("//Alice")).expect("a secret"), puzzle_key_secret(&pair("//Alice")).expect("a secret"));
    }

    #[test]
    fn differs_between_providers() {
        assert_ne!(puzzle_key_secret(&pair("//Alice")).expect("a secret"), puzzle_key_secret(&pair("//Bob")).expect("a secret"));
    }

    fn mask() -> Vec<u8> {
        (0..100).collect()
    }

    #[test]
    fn matches_the_shared_test_vector() {
        assert_eq!(
            scramble_piece_mask(&mask(), &[0x11; 32], "1700000000000___user___dapp"),
            ScrambledPieceMask {
                mask: "ZJLQGNjoEVqPK46IKKyELIQD9RKvv6omH8OF5fVQzYZwyNzBAZGp6J7MdcUfu160HiCB+9UvCDtWTqCbJ2CGVInskIp3DMm0dTan3EY2YuKMjECsxrwPkU3YbiCwWJhIhV2KBg==".to_string(),
                check: "bce0aff19cf5aa6a".to_string(),
            }
        );
    }

    #[test]
    fn unscrambles_with_the_challenge_key_and_no_other() {
        let scrambled: Vec<u8> = STANDARD.decode(scramble_piece_mask(&mask(), &[0x11; 32], "1700000000000___user___dapp").mask).expect("base64");
        let unscramble = |challenge: &str| -> Vec<u8> {
            let key: [u8; 32] = hmac(&[0x11; 32], &[challenge.as_bytes()]);
            let mut counter: [u8; 16] = [0; 16];
            counter[..8].copy_from_slice(&key[16..24]);
            let mut plain: Vec<u8> = scrambled.clone();
            Aes128Ctr::new(key[..16].into(), &counter.into()).apply_keystream(&mut plain);
            plain
        };
        assert_eq!(unscramble("1700000000000___user___dapp"), mask());
        assert_ne!(unscramble("challenge-2"), mask());
    }

    #[test]
    fn scrambles_the_same_mask_differently_for_each_challenge() {
        assert_ne!(scramble_piece_mask(&mask(), &[0x11; 32], "a").mask, scramble_piece_mask(&mask(), &[0x11; 32], "b").mask);
    }

    #[test]
    fn sets_the_key_header_for_a_parseable_address() {
        let (name, value) = puzzle_key_header("203.0.113.5", &SECRET).expect("a header");
        assert_eq!(name.as_str(), PUZZLE_KEY_HEADER);
        let value: &str = value.to_str().expect("text");
        assert!(value.len() == 64 && value.bytes().all(|b| b.is_ascii_hexdigit() && !b.is_ascii_uppercase()), "{value}");
    }

    #[test]
    fn sets_nothing_for_an_address_that_does_not_parse() {
        assert!(puzzle_key_header("not-an-ip", &SECRET).is_none());
    }
}
