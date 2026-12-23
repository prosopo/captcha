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

//! Outbound HTTPS trusting what Node's would: the bundled roots and, as `NODE_EXTRA_CA_CERTS`
//! adds them for every TLS connection a Node process makes, the certificates in that file.

use std::sync::OnceLock;

/// The PEM bundle at `path`: every certificate in it, or none, with why, when the file cannot
/// be read or holds none (Node then warns and carries on without them).
pub fn read_extra_ca_certificates(path: &str) -> Result<Vec<reqwest::Certificate>, String> {
    let pem: Vec<u8> = std::fs::read(path).map_err(|error| format!("Ignoring extra certs from `{path}`, load failed: {error}"))?;
    let certificates: Vec<reqwest::Certificate> =
        reqwest::Certificate::from_pem_bundle(&pem).map_err(|error| format!("Ignoring extra certs from `{path}`, load failed: {error}"))?;
    if certificates.is_empty() {
        return Err(format!("Ignoring extra certs from `{path}`, load failed: no certificates"));
    }
    Ok(certificates)
}

/// `NODE_EXTRA_CA_CERTS`, read once for the process as Node reads it.
fn extra_ca_certificates() -> &'static [reqwest::Certificate] {
    static EXTRA: OnceLock<Vec<reqwest::Certificate>> = OnceLock::new();
    EXTRA.get_or_init(|| match std::env::var("NODE_EXTRA_CA_CERTS").ok().filter(|path| !path.is_empty()) {
        Some(path) => read_extra_ca_certificates(&path).unwrap_or_else(|warning| {
            eprintln!("Warning: {warning}");
            Vec::new()
        }),
        None => Vec::new(),
    })
}

/// A client builder trusting the extra certificates beside the bundled roots.
pub fn http_client_builder() -> reqwest::ClientBuilder {
    extra_ca_certificates().iter().cloned().fold(reqwest::Client::builder(), reqwest::ClientBuilder::add_root_certificate)
}

/// [`http_client_builder`]'s client with nothing else changed.
pub fn http_client() -> reqwest::Client {
    http_client_builder().build().unwrap_or_default()
}

#[cfg(test)]
mod tests {
    use super::*;

    /// A self-signed root, as a site's private CA would be.
    const CERTIFICATE: &str = "-----BEGIN CERTIFICATE-----
MIIBfjCCASWgAwIBAgIUUFhJV7QUy/eF4fF7F2sNKTUiQdcwCgYIKoZIzj0EAwIw
FTETMBEGA1UEAwwKZXh0cmEtcm9vdDAeFw0yNjEyMjMwMzA2MDhaFw0zNjEyMjAw
MzA2MDhaMBUxEzARBgNVBAMMCmV4dHJhLXJvb3QwWTATBgcqhkjOPQIBBggqhkjO
PQMBBwNCAATwFr2xM+NYtLi8UBg85ZMkUybj4spYMpxhJfOq0y7Klk0UHuJ9L7jU
+fs4wWUsvX4aFMtGex7zorzmEWVGSTexo1MwUTAdBgNVHQ4EFgQUDb0FYPsuQimA
zAQM49HGWpTnqkwwHwYDVR0jBBgwFoAUDb0FYPsuQimAzAQM49HGWpTnqkwwDwYD
VR0TAQH/BAUwAwEB/zAKBggqhkjOPQQDAgNHADBEAiBBjNEpDSFwAhX5gNzoMotk
ltm3vByvw/mWHRoSzFbKJQIgcboCUWqDZzLE0lFTV34ArW5ysoucxFnESYn4fIaZ
vJg=
-----END CERTIFICATE-----
";

    #[test]
    fn reports_a_missing_or_empty_bundle_and_keeps_going() {
        assert!(read_extra_ca_certificates("/nonexistent/ca.pem").unwrap_err().starts_with("Ignoring extra certs from `/nonexistent/ca.pem`"));
        let dir = tempfile::tempdir().expect("a dir");
        let empty = dir.path().join("empty.pem");
        std::fs::write(&empty, "").expect("writes");
        assert!(read_extra_ca_certificates(empty.to_str().expect("a path")).is_err());
    }

    #[test]
    fn reads_every_certificate_in_the_bundle() {
        let dir = tempfile::tempdir().expect("a dir");
        let bundle = dir.path().join("extra.pem");
        std::fs::write(&bundle, format!("{CERTIFICATE}{CERTIFICATE}")).expect("writes");
        let certificates: Vec<reqwest::Certificate> = read_extra_ca_certificates(bundle.to_str().expect("a path")).expect("reads");
        assert_eq!(certificates.len(), 2);
        let builder: reqwest::ClientBuilder = certificates.into_iter().fold(reqwest::Client::builder(), reqwest::ClientBuilder::add_root_certificate);
        assert!(builder.build().is_ok());
    }
}
