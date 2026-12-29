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

// Ported from src/tests/publicOnlyFetch.test.ts

use std::io;
use std::net::IpAddr;
use std::sync::{Arc, Mutex};

use crate::jwks_resolver::{JwksFetch, JwksFetchError, ReqwestJwksFetch};
use crate::public_only_dns::{is_public_address, Lookup, PublicOnlyResolver};

fn ip(address: &str) -> IpAddr {
    address.parse().expect("an IP address")
}

#[test]
fn refuses_every_non_public_range() {
    let non_public: [&str; 38] = [
        "0.0.0.0",
        "0.255.255.255",
        "10.1.2.3",
        "100.64.0.1",
        "100.127.255.255",
        "127.0.0.1",
        "127.255.255.254",
        "169.254.169.254",
        "172.16.0.1",
        "172.31.255.255",
        "192.0.0.8",
        "192.0.2.1",
        "192.168.1.1",
        "198.18.0.1",
        "198.19.255.255",
        "198.51.100.7",
        "203.0.113.9",
        "224.0.0.1",
        "239.255.255.250",
        "240.0.0.1",
        "255.255.255.255",
        "::",
        "::1",
        "::ffff:127.0.0.1",
        "::ffff:10.0.0.1",
        "::ffff:169.254.169.254",
        "64:ff9b::7f00:1",
        "64:ff9b:1::1",
        "100::1",
        "2001:db8::1",
        "2002:7f00:1::",
        "fd00::1",
        "fe80::1",
        "fec0::1",
        "feff::1",
        "2001::1",
        "2001:0:4136:e378:8000:63bf:3fff:fdd2",
        "ff02::1",
    ];
    for address in non_public {
        assert!(!is_public_address(ip(address)), "{address} is not public");
    }
}

#[test]
fn allows_public_addresses_next_to_the_ranges() {
    let public: [&str; 14] = [
        "1.1.1.1",
        "8.8.8.8",
        "11.0.0.1",
        "100.63.255.255",
        "100.128.0.0",
        "172.15.255.255",
        "172.32.0.0",
        "192.0.1.1",
        "198.20.0.0",
        "223.255.255.255",
        "::ffff:8.8.8.8",
        "2606:4700:4700::1111",
        "2001:4860:4860::8888",
        "64:ff9b:2::1",
    ];
    for address in public {
        assert!(is_public_address(ip(address)), "{address} is public");
    }
}

fn answering(addresses: &[&str]) -> (Lookup, Arc<Mutex<Vec<String>>>) {
    let answer: Vec<IpAddr> = addresses.iter().map(|address: &&str| ip(address)).collect();
    let asked: Arc<Mutex<Vec<String>>> = Arc::new(Mutex::new(Vec::new()));
    let recorded: Arc<Mutex<Vec<String>>> = Arc::clone(&asked);
    let lookup: Lookup = Arc::new(move |host: String| {
        recorded.lock().expect("unpoisoned").push(host);
        let answer: Vec<IpAddr> = answer.clone();
        Box::pin(async move { Ok(answer) })
    });
    (lookup, asked)
}

async fn resolve(addresses: &[&str]) -> io::Result<Vec<IpAddr>> {
    let (lookup, _): (Lookup, _) = answering(addresses);
    PublicOnlyResolver::with_lookup(lookup)
        .resolve_public("signer.example.com")
        .await
}

#[tokio::test]
async fn passes_a_name_with_only_public_addresses() {
    let addresses: Vec<IpAddr> =
        resolve(&["93.184.215.14", "2606:2800:21f:cb07:6820:80da:af6b:8b2c"])
            .await
            .expect("public addresses");
    assert_eq!(addresses.len(), 2);
}

#[tokio::test]
async fn refuses_a_name_resolving_to_loopback() {
    let error: io::Error = resolve(&["127.0.0.1"]).await.expect_err("refused");
    assert_eq!(error.kind(), io::ErrorKind::PermissionDenied);
    assert!(error.to_string().contains("non-public"), "{error}");
}

#[tokio::test]
async fn refuses_a_name_with_one_public_and_one_private_address() {
    let error: io::Error = resolve(&["93.184.215.14", "10.0.0.5"])
        .await
        .expect_err("refused");
    assert_eq!(error.kind(), io::ErrorKind::PermissionDenied);
}

#[tokio::test]
async fn refuses_a_name_with_no_addresses() {
    resolve(&[]).await.expect_err("refused");
}

#[tokio::test]
async fn passes_a_lookup_failure_through() {
    let lookup: Lookup = Arc::new(|_host: String| {
        Box::pin(async { Err(io::Error::new(io::ErrorKind::NotFound, "no such host")) })
    });
    let error: io::Error = PublicOnlyResolver::with_lookup(lookup)
        .resolve_public("missing.example.com")
        .await
        .expect_err("lookup failed");
    assert_eq!(error.kind(), io::ErrorKind::NotFound);
}

#[tokio::test]
async fn the_public_only_fetcher_never_connects_to_a_name_resolving_to_loopback() {
    let (lookup, asked): (Lookup, Arc<Mutex<Vec<String>>>) = answering(&["127.0.0.1"]);
    let fetch: ReqwestJwksFetch =
        ReqwestJwksFetch::public_only(PublicOnlyResolver::with_lookup(lookup)).expect("a client");
    let error: JwksFetchError = match fetch
        .fetch("https://signer.example.com/.well-known/http-message-signatures-directory")
        .await
    {
        Ok(response) => panic!("fetched with status {}", response.status),
        Err(error) => error,
    };
    assert!(error.0.contains("non-public"), "{error}");
    assert_eq!(
        *asked.lock().expect("unpoisoned"),
        vec!["signer.example.com".to_string()]
    );
}

#[tokio::test]
async fn the_public_only_fetcher_refuses_a_private_ip_literal() {
    let (lookup, asked): (Lookup, Arc<Mutex<Vec<String>>>) = answering(&["93.184.215.14"]);
    let fetch: ReqwestJwksFetch =
        ReqwestJwksFetch::public_only(PublicOnlyResolver::with_lookup(lookup)).expect("a client");
    for url in ["https://127.0.0.1/", "https://[::ffff:10.0.0.1]/"] {
        let error: Option<JwksFetchError> = fetch.fetch(url).await.err();
        let message: String = error
            .map(|error: JwksFetchError| error.0)
            .unwrap_or_default();
        assert!(message.contains("non-public"), "{url}: {message}");
    }
    assert!(asked.lock().expect("unpoisoned").is_empty());
}
