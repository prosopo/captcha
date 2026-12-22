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

use std::collections::HashSet;

use url::Url;

use crate::error::UtilError;
use crate::js::{is_whitespace, trim, utf16_len};

fn strip_http_scheme(url: &str) -> Option<&str> {
    let bytes = url.as_bytes();
    let rest = if bytes.len() >= 4 && bytes[..4].eq_ignore_ascii_case(b"http") {
        &url[4..]
    } else {
        return None;
    };
    let rest = match rest.as_bytes().first() {
        Some(b's' | b'S') => &rest[1..],
        _ => rest,
    };
    rest.strip_prefix("://")
}

/// `prependProtocolToUrl`: the trimmed URL, with `https://` in front when it
/// has no http(s) scheme in any case. Empty input stays empty.
pub fn prepend_protocol_to_url(url: &str) -> String {
    let trimmed = trim(url);
    if trimmed.is_empty() || strip_http_scheme(trimmed).is_some() {
        return trimmed.to_string();
    }
    format!("https://{trimmed}")
}

/// `stripTrailingSlashes`: every trailing `/` removed, except that a bare
/// scheme such as `https://` is left whole.
pub fn strip_trailing_slashes(url: &str) -> &str {
    if url.ends_with("://") {
        return url;
    }
    url.trim_end_matches('/')
}

/// `joinUrl`: `path` appended to `base` with the slashes where they meet
/// collapsed, keeping any path on `base`.
pub fn join_url(base: &str, path: &str) -> Result<String, UtilError> {
    let invalid = |_| UtilError::new("Invalid URL");
    let base = Url::parse(&format!("{}/", strip_trailing_slashes(base))).map_err(invalid)?;
    let path = path.trim_start_matches('/');
    // The url crate reads a leading `\` as `/` for every scheme; WHATWG does
    // that only for special schemes, and `./` keeps it a path segment.
    let special = matches!(
        base.scheme(),
        "http" | "https" | "ws" | "wss" | "ftp" | "file"
    );
    let joined = if !special && path.starts_with('\\') {
        base.join(&format!("./{path}"))
    } else {
        base.join(path)
    }
    .map_err(invalid)?;
    Ok(joined.to_string())
}

/// `parseUrl`: the domain as an `https://` URL, trimmed and lower-cased,
/// with any `http(s)://` and `www.` prefix dropped. Email addresses are
/// rejected.
pub fn parse_url(domain: &str) -> Result<Url, UtilError> {
    if domain.contains('@') {
        return Err(UtilError::new("Invalid domain"));
    }
    let lower = trim(domain).to_lowercase();
    let without_protocol = strip_http_scheme(&lower).unwrap_or(&lower);
    let without_www = without_protocol
        .strip_prefix("www.")
        .unwrap_or(without_protocol);
    Url::parse(&format!("https://{without_www}")).map_err(|_| UtilError::new("Invalid URL"))
}

fn is_domain_char(c: char) -> bool {
    c.is_ascii_alphanumeric() || matches!(c, '_' | '.' | '-')
}

/// The conditions the validateDomain regex's lookarounds put on one
/// comma-separated domain. `domain` is a maximal run of `[\w.-]` characters.
fn domain_run_is_valid(domain: &str) -> bool {
    let bytes = domain.as_bytes();
    if !bytes[0].is_ascii_alphanumeric() || domain.contains('_') || !domain.contains('.') {
        return false;
    }
    let first_label_end = bytes
        .iter()
        .position(|b| !b.is_ascii_alphanumeric())
        .unwrap_or(bytes.len());
    let next = bytes.get(first_label_end).copied();
    let after_next = bytes.get(first_label_end + 1).copied();
    if next == Some(b'.') && after_next == Some(b'-') {
        return false;
    }
    if next == Some(b'-') && after_next == Some(b'.') && first_label_end + 2 < bytes.len() {
        return false;
    }
    if bytes.len() >= 254 {
        return false;
    }
    let labels: Vec<&str> = domain.split('.').collect();
    let (last, rest) = labels.split_last().expect("split always yields one label");
    if rest.iter().any(|label| label.len() >= 64) {
        return false;
    }
    let last_is_numeric = !last.is_empty() && last.bytes().all(|b| b.is_ascii_digit());
    !last_is_numeric && last.len() >= 2 && last.len() < 25
}

/// The regex in validateDomain (https://stackoverflow.com/a/57129472/1178971)
/// relies on variable-length lookbehind, which Rust's regex engines lack. This
/// is the language it accepts: whitespace-padded, comma-separated domains,
/// each checked by [`domain_run_is_valid`], with no whitespace at the end.
fn matches_domain_list(input: &str) -> bool {
    let chars: Vec<(usize, char)> = input.char_indices().collect();
    let mut i = 0;
    let skip_whitespace = |mut i: usize| {
        while i < chars.len() && is_whitespace(chars[i].1) {
            i += 1;
        }
        i
    };
    i = skip_whitespace(i);
    loop {
        let start = i;
        while i < chars.len() && is_domain_char(chars[i].1) {
            i += 1;
        }
        if i == start {
            return false;
        }
        let end = chars.get(i).map_or(input.len(), |(offset, _)| *offset);
        if !domain_run_is_valid(&input[chars[start].0..end]) {
            return false;
        }
        if i == chars.len() {
            return true;
        }
        i = skip_whitespace(i);
        if i == chars.len() || chars[i].1 != ',' {
            return false;
        }
        i = skip_whitespace(i + 1);
    }
}

pub fn validate_domain(domain: &str) -> bool {
    if utf16_len(domain) > 253 {
        return false;
    }
    if domain.contains("..") || domain.starts_with('.') || domain.ends_with('.') {
        return false;
    }
    if !matches_domain_list(domain) {
        return false;
    }
    parse_url(domain).is_ok()
}

/// Decodes a Google Translate proxy host (`my--site-com.translate.goog`)
/// back to the original (`my-site.com`). `None` for any other host.
pub fn decode_google_translate_host(hostname: &str) -> Option<String> {
    const SUFFIX: &str = ".translate.goog";
    let lower = hostname.to_lowercase();
    let host = lower.strip_suffix('.').unwrap_or(&lower);
    let encoded = host.strip_suffix(SUFFIX)?;
    if encoded.is_empty() {
        return None;
    }
    // A NUL already in the input is decoded to `-`, as the TS placeholder does.
    let placeholder = "\u{0}";
    Some(
        encoded
            .replace("--", placeholder)
            .replace('-', ".")
            .replace(placeholder, "-"),
    )
}

/// Every suffix of `domain` from the full name down to (excluding) the TLD,
/// after trimming, lowercasing and dropping a trailing dot. Empty for a
/// domain with empty labels.
pub fn build_domain_suffix_candidates(domain: &str) -> Vec<String> {
    let lower = trim(domain).to_lowercase();
    let normalized = lower.strip_suffix('.').unwrap_or(&lower);
    if normalized.is_empty() || normalized.contains("..") || normalized.starts_with('.') {
        return Vec::new();
    }
    let mut candidates: Vec<String> = Vec::new();
    let mut current = normalized;
    while let Some(dot) = current.find('.') {
        candidates.push(current.to_string());
        current = &current[dot + 1..];
    }
    candidates
}

/// Scheme, host, port and path of an http(s) URL, dropping the query,
/// fragment and credentials. `None` for anything else.
pub fn sanitise_page_url(raw: Option<&str>) -> Option<String> {
    let raw = raw.filter(|raw| !raw.is_empty())?;
    let mut url = Url::parse(raw).ok()?;
    if url.scheme() != "http" && url.scheme() != "https" {
        return None;
    }
    url.set_query(None);
    url.set_fragment(None);
    url.set_username("").ok()?;
    url.set_password(None).ok()?;
    Some(url.to_string())
}

fn hostname(raw: &str) -> Option<String> {
    let url = Url::parse(raw).ok()?;
    Some(url.host_str().unwrap_or("").to_lowercase())
}

/// `hostnameOfUrl`: the lower-cased host of `url`, `None` when it is
/// missing, unparseable or has no host.
pub fn hostname_of_url(url: Option<&str>) -> Option<String> {
    let url = url.filter(|url| !url.is_empty())?;
    hostname(url).filter(|host| !host.is_empty())
}

/// Whether the widget frame is served from `protect.<tenant>` and the top
/// frame is the tenant or one of its subdomains.
pub fn is_protect_deployment(current_url: Option<&str>, iframe_url: Option<&str>) -> bool {
    let (Some(current_url), Some(iframe_url)) = (
        current_url.filter(|u| !u.is_empty()),
        iframe_url.filter(|u| !u.is_empty()),
    ) else {
        return false;
    };
    let (Some(current_host), Some(iframe_host)) = (hostname(current_url), hostname(iframe_url))
    else {
        return false;
    };
    if current_host.is_empty() || iframe_host.is_empty() {
        return false;
    }
    let Some(tail) = iframe_host.strip_prefix("protect.") else {
        return false;
    };
    if tail.is_empty() || !tail.contains('.') {
        return false;
    }
    current_host == tail || current_host.ends_with(&format!(".{tail}"))
}

fn hex_value(byte: u8) -> Option<u8> {
    (byte as char).to_digit(16).map(|d| d as u8)
}

/// `decodeURIComponent`, `None` where it throws a URIError: a `%` without
/// two hex digits after it, or escapes that are not well-formed UTF-8.
fn decode_uri_component(text: &str) -> Option<String> {
    let bytes = text.as_bytes();
    let escaped = |i: usize| -> Option<u8> {
        if bytes.get(i) != Some(&b'%') {
            return None;
        }
        Some(hex_value(*bytes.get(i + 1)?)? << 4 | hex_value(*bytes.get(i + 2)?)?)
    };
    let mut out: Vec<u8> = Vec::with_capacity(bytes.len());
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] != b'%' {
            out.push(bytes[i]);
            i += 1;
            continue;
        }
        let lead = escaped(i)?;
        i += 3;
        let length = match lead {
            0x00..=0x7f => 1,
            0xc0..=0xdf => 2,
            0xe0..=0xef => 3,
            0xf0..=0xf7 => 4,
            _ => return None,
        };
        let mut sequence = vec![lead];
        for _ in 1..length {
            let continuation = escaped(i).filter(|b| b & 0xc0 == 0x80)?;
            sequence.push(continuation);
            i += 3;
        }
        std::str::from_utf8(&sequence).ok()?;
        out.extend(sequence);
    }
    String::from_utf8(out).ok()
}

fn decode_param_name(raw: &str) -> String {
    let spaced = raw.replace('+', " ");
    decode_uri_component(&spaced)
        .unwrap_or(spaced)
        .to_lowercase()
}

fn empty_param_values(query: &str, names: &HashSet<String>) -> String {
    query
        .split('&')
        .map(|pair| match pair.find('=') {
            Some(eq) if names.contains(&decode_param_name(&pair[..eq])) => {
                format!("{}=", &pair[..eq])
            }
            _ => pair.to_string(),
        })
        .collect::<Vec<String>>()
        .join("&")
}

fn empty_query_values(part: &str, names: &HashSet<String>, bare_is_query: bool) -> String {
    match part.find('?') {
        Some(q) => format!(
            "{}{}",
            &part[..=q],
            empty_param_values(&part[q + 1..], names)
        ),
        None if bare_is_query => empty_param_values(part, names),
        None => part.to_string(),
    }
}

/// `stripUrlParamValues`: the values of the named query parameters emptied,
/// each name kept (`accountId=`). Names match case-insensitively and after
/// percent-decoding. The fragment is treated the same way, whether it holds a
/// query (`#/route?a=1`) or is one (`#a=1`). The rest of the URL is unchanged.
pub fn strip_url_param_values(url: &str, param_names: Option<&[&str]>) -> String {
    let Some(param_names) = param_names.filter(|names| !names.is_empty()) else {
        return url.to_string();
    };
    let names: HashSet<String> = param_names.iter().map(|name| name.to_lowercase()).collect();
    match url.find('#') {
        None => empty_query_values(url, &names, false),
        Some(hash) => format!(
            "{}#{}",
            empty_query_values(&url[..hash], &names, false),
            empty_query_values(&url[hash + 1..], &names, true)
        ),
    }
}

#[cfg(test)]
mod tests {
    // Ported from src/tests/url.unit.test.ts
    use super::*;

    #[test]
    fn validates_valid_domains() {
        for domain in [
            "google.com",
            "www.google.com",
            "www.google.co.uk",
            "www.google.co",
            "google.co",
            "google.co.uk",
            "www.google.com.au",
            "prosopo.io",
            "averylongdomainnamethatnobodywouldeverremember.com",
        ] {
            assert!(validate_domain(domain), "{domain}");
        }
    }

    #[test]
    fn does_not_validate_an_email_address() {
        assert!(!validate_domain("blah@gmail.com"));
    }

    #[test]
    fn does_not_validate_a_domain_ending_in_a_dot() {
        assert!(!validate_domain("google."));
    }

    #[test]
    fn does_not_validate_a_domain_containing_an_at() {
        assert!(!validate_domain("goo@gle"));
    }

    #[test]
    fn does_not_validate_a_domain_with_a_leading_dot() {
        assert!(!validate_domain(".google.com"));
    }

    #[test]
    fn validates_a_very_long_domain_name() {
        let domain = format!(
            "{}.{}.{}.{}.co",
            "a".repeat(62),
            "a".repeat(62),
            "a".repeat(62),
            "a".repeat(61)
        );
        assert!(validate_domain(&domain));
    }

    #[test]
    fn does_not_validate_a_domain_name_that_is_too_long() {
        let domain = format!(
            "{}.{}.{}.{}.co",
            "a".repeat(62),
            "a".repeat(62),
            "a".repeat(62),
            "a".repeat(62)
        );
        assert!(!validate_domain(&domain));
    }

    #[test]
    fn does_not_validate_a_domain_containing_consecutive_dots() {
        assert!(!validate_domain("google..com"));
    }

    #[test]
    fn does_not_validate_a_domain_with_a_trailing_dot() {
        assert!(!validate_domain("google.com."));
    }

    fn candidates(domain: &str) -> Vec<String> {
        build_domain_suffix_candidates(domain)
    }

    #[test]
    fn suffix_candidates_for_a_multi_level_domain_exclude_the_tld() {
        assert_eq!(
            candidates("mail.fakemail.app"),
            ["mail.fakemail.app", "fakemail.app"]
        );
    }

    #[test]
    fn suffix_candidates_for_a_two_level_domain() {
        assert_eq!(candidates("fakemail.app"), ["fakemail.app"]);
    }

    #[test]
    fn suffix_candidates_empty_for_a_tld_only() {
        assert!(candidates("localhost").is_empty());
    }

    #[test]
    fn suffix_candidates_empty_for_an_empty_string() {
        assert!(candidates("").is_empty());
    }

    #[test]
    fn suffix_candidates_for_deep_subdomains() {
        assert_eq!(
            candidates("a.b.c.d.example.com"),
            [
                "a.b.c.d.example.com",
                "b.c.d.example.com",
                "c.d.example.com",
                "d.example.com",
                "example.com",
            ]
        );
    }

    #[test]
    fn suffix_candidates_empty_for_consecutive_dots() {
        assert!(candidates("test..domain").is_empty());
    }

    #[test]
    fn suffix_candidates_strip_a_trailing_dot() {
        assert_eq!(candidates("example.com."), ["example.com"]);
    }

    #[test]
    fn suffix_candidates_empty_for_a_leading_dot() {
        assert!(candidates(".example.com").is_empty());
    }

    #[test]
    fn suffix_candidates_normalize_to_lowercase() {
        assert_eq!(
            candidates("Mail.FakeMail.App"),
            ["mail.fakemail.app", "fakemail.app"]
        );
    }

    #[test]
    fn suffix_candidates_trim_surrounding_whitespace() {
        assert_eq!(candidates("  example.com  "), ["example.com"]);
    }

    #[test]
    fn suffix_candidates_go_from_most_to_least_specific() {
        let result = candidates("sub.domain.tld");
        assert_eq!(result.first().map(String::as_str), Some("sub.domain.tld"));
        assert_eq!(result.last().map(String::as_str), Some("domain.tld"));
    }

    fn decoded(host: &str) -> Option<String> {
        decode_google_translate_host(host)
    }

    #[test]
    fn translate_decodes_a_simple_two_label_domain() {
        assert_eq!(
            decoded("prosopo-io.translate.goog").as_deref(),
            Some("prosopo.io")
        );
    }

    #[test]
    fn translate_decodes_a_domain_with_subdomains() {
        assert_eq!(
            decoded("www-example-com.translate.goog").as_deref(),
            Some("www.example.com")
        );
    }

    #[test]
    fn translate_decodes_a_domain_containing_a_dash() {
        assert_eq!(
            decoded("my--site-com.translate.goog").as_deref(),
            Some("my-site.com")
        );
    }

    #[test]
    fn translate_decodes_mixed_dashes_and_subdomains() {
        assert_eq!(
            decoded("foo-my--site-co-uk.translate.goog").as_deref(),
            Some("foo.my-site.co.uk")
        );
    }

    #[test]
    fn translate_is_case_insensitive_on_the_suffix() {
        assert_eq!(
            decoded("Prosopo-IO.Translate.Goog").as_deref(),
            Some("prosopo.io")
        );
    }

    #[test]
    fn translate_ignores_a_trailing_dot() {
        assert_eq!(
            decoded("prosopo-io.translate.goog.").as_deref(),
            Some("prosopo.io")
        );
    }

    #[test]
    fn translate_returns_none_for_non_translate_goog_hosts() {
        assert_eq!(decoded("prosopo.io"), None);
        assert_eq!(decoded("translate.google.com"), None);
        assert_eq!(decoded("translate.goog"), None);
    }

    #[test]
    fn translate_returns_none_for_an_empty_encoded_subdomain() {
        assert_eq!(decoded(".translate.goog"), None);
    }

    fn sanitised(raw: Option<&str>) -> Option<String> {
        sanitise_page_url(raw)
    }

    #[test]
    fn sanitise_keeps_scheme_host_port_and_path() {
        assert_eq!(
            sanitised(Some("https://example.com/checkout/step-2")).as_deref(),
            Some("https://example.com/checkout/step-2")
        );
        assert_eq!(
            sanitised(Some("http://example.com:8080/a/b")).as_deref(),
            Some("http://example.com:8080/a/b")
        );
    }

    #[test]
    fn sanitise_strips_the_query_string_and_fragment() {
        assert_eq!(
            sanitised(Some("https://example.com/reset?token=secret#section")).as_deref(),
            Some("https://example.com/reset")
        );
    }

    #[test]
    fn sanitise_strips_embedded_credentials() {
        assert_eq!(
            sanitised(Some("https://user:pass@example.com/account")).as_deref(),
            Some("https://example.com/account")
        );
    }

    #[test]
    fn sanitise_rejects_non_http_schemes() {
        assert_eq!(sanitised(Some("javascript:alert(1)")), None);
        assert_eq!(sanitised(Some("data:text/html,<h1>x</h1>")), None);
        assert_eq!(sanitised(Some("ftp://example.com/file")), None);
    }

    #[test]
    fn sanitise_returns_none_for_missing_or_malformed_input() {
        assert_eq!(sanitised(None), None);
        assert_eq!(sanitised(Some("")), None);
        assert_eq!(sanitised(Some("not a url")), None);
        assert_eq!(sanitised(Some("/relative/path")), None);
    }

    #[test]
    fn protect_true_when_the_top_frame_is_on_the_tenant() {
        assert!(is_protect_deployment(
            Some("https://client.com/"),
            Some("https://protect.client.com/widget")
        ));
    }

    #[test]
    fn protect_true_when_the_top_frame_is_a_subdomain_of_the_tenant() {
        assert!(is_protect_deployment(
            Some("https://www.client.com/"),
            Some("https://protect.client.com/widget")
        ));
        assert!(is_protect_deployment(
            Some("https://foo.client.com/"),
            Some("https://protect.client.com/widget")
        ));
    }

    #[test]
    fn protect_is_case_insensitive_on_host() {
        assert!(is_protect_deployment(
            Some("https://CLIENT.com/"),
            Some("https://Protect.Client.COM/widget")
        ));
    }

    #[test]
    fn protect_rejects_hosts_that_share_a_suffix_without_a_dot_boundary() {
        assert!(!is_protect_deployment(
            Some("https://attackerclient.com/"),
            Some("https://protect.client.com/widget")
        ));
    }

    #[test]
    fn protect_rejects_mismatched_tenants() {
        assert!(!is_protect_deployment(
            Some("https://client.com/"),
            Some("https://protect.other.com/widget")
        ));
    }

    #[test]
    fn protect_rejects_iframes_not_served_from_protect() {
        assert!(!is_protect_deployment(
            Some("https://client.com/"),
            Some("https://widget.client.com/")
        ));
        assert!(!is_protect_deployment(
            Some("https://client.com/"),
            Some("https://client.com/widget")
        ));
    }

    #[test]
    fn protect_rejects_a_bare_protect_prefix_with_no_tail() {
        assert!(!is_protect_deployment(
            Some("https://client.com/"),
            Some("https://protect./widget")
        ));
    }

    #[test]
    fn protect_false_when_either_url_is_missing_or_unparseable() {
        assert!(!is_protect_deployment(
            None,
            Some("https://protect.client.com/")
        ));
        assert!(!is_protect_deployment(Some("https://client.com/"), None));
        assert!(!is_protect_deployment(None, None));
        assert!(!is_protect_deployment(
            Some("not a url"),
            Some("https://protect.client.com/")
        ));
    }

    #[test]
    fn prepend_protocol_to_url_cases() {
        for (input, expected) in [
            ("domain.com", "https://domain.com"),
            ("www.domain.com", "https://www.domain.com"),
            ("https://domain.com", "https://domain.com"),
            ("http://www.domain.com/", "http://www.domain.com/"),
            ("HTTPS://WWW.Domain.COM", "HTTPS://WWW.Domain.COM"),
            ("  domain.com  ", "https://domain.com"),
            ("httpbin.org", "https://httpbin.org"),
            ("", ""),
            ("   ", ""),
        ] {
            assert_eq!(prepend_protocol_to_url(input), expected, "{input:?}");
        }
    }

    #[test]
    fn parse_url_reads_each_form_as_domain_com() {
        for input in [
            "domain.com",
            "www.domain.com",
            "https://domain.com",
            "http://www.domain.com/",
            "https://domain.com/some/path",
            "Domain.COM",
            "HTTPS://WWW.Domain.COM",
            "  domain.com  ",
            "\thttps://www.domain.com/\n",
        ] {
            assert_eq!(
                parse_url(input).unwrap().host_str(),
                Some("domain.com"),
                "{input:?}"
            );
        }
    }

    #[test]
    fn parse_url_keeps_a_subdomain_other_than_www() {
        assert_eq!(
            parse_url("https://App.Domain.com/login")
                .unwrap()
                .host_str(),
            Some("app.domain.com")
        );
    }

    #[test]
    fn parse_url_reads_a_host_that_begins_with_http() {
        assert_eq!(
            parse_url("httpbin.org").unwrap().host_str(),
            Some("httpbin.org")
        );
    }

    #[test]
    fn parse_url_rejects_an_email_address() {
        assert!(parse_url("someone@domain.com").is_err());
    }

    #[test]
    fn hostname_of_url_returns_the_lower_cased_host() {
        assert_eq!(
            hostname_of_url(Some("https://Shop.Example.com:8443/checkout")).as_deref(),
            Some("shop.example.com")
        );
    }

    #[test]
    fn hostname_of_url_returns_none_for_missing_or_bad_input() {
        for url in [None, Some(""), Some("not a url")] {
            assert_eq!(hostname_of_url(url), None, "{url:?}");
        }
    }

    #[test]
    fn strip_trailing_slashes_cases() {
        for (input, expected) in [
            ("https://a.io/", "https://a.io"),
            ("https://a.io///", "https://a.io"),
            ("https://a.io/x", "https://a.io/x"),
            ("https://", "https://"),
            ("", ""),
        ] {
            assert_eq!(strip_trailing_slashes(input), expected, "{input:?}");
        }
    }

    #[test]
    fn strip_trailing_slashes_handles_a_long_run_in_linear_time() {
        let input = format!("a{}b{}", "/".repeat(100_000), "/".repeat(100_000));
        let start = std::time::Instant::now();
        assert_eq!(
            strip_trailing_slashes(&input),
            format!("a{}b", "/".repeat(100_000))
        );
        assert!(start.elapsed() < std::time::Duration::from_millis(100));
    }

    #[test]
    fn join_url_cases() {
        for (base, path, expected) in [
            ("https://a.io", "x", "https://a.io/x"),
            ("https://a.io/", "/x", "https://a.io/x"),
            ("https://a.io//", "//x", "https://a.io/x"),
            ("https://a.io/dev/", "/x/y/", "https://a.io/dev/x/y/"),
            ("https://a.io/dev", "x?q=1", "https://a.io/dev/x?q=1"),
            ("https://a.io", "", "https://a.io/"),
        ] {
            assert_eq!(join_url(base, path).unwrap(), expected, "{base} + {path}");
        }
    }

    #[test]
    fn join_url_throws_on_a_base_that_is_not_absolute() {
        assert!(join_url("a.io", "x").is_err());
    }

    const NAMES: [&str; 2] = ["accountId", "email"];

    #[test]
    fn strip_url_param_values_cases() {
        for (input, expected) in [
            (
                "https://example.com/a?accountId=123&page=2",
                "https://example.com/a?accountId=&page=2",
            ),
            (
                "https://example.com/a?ACCOUNTID=123&Email=x%40y.com",
                "https://example.com/a?ACCOUNTID=&Email=",
            ),
            (
                "https://example.com/a?accountId=1&accountId=2&q=a+b",
                "https://example.com/a?accountId=&accountId=&q=a+b",
            ),
            (
                "https://example.com/a?account%49d=123&e%6Dail=z",
                "https://example.com/a?account%49d=&e%6Dail=",
            ),
            (
                "https://example.com/a?page=1#/route?email=x%40y.com&tab=2",
                "https://example.com/a?page=1#/route?email=&tab=2",
            ),
            (
                "https://example.com/a#accountId=123&tab=2",
                "https://example.com/a#accountId=&tab=2",
            ),
            (
                "https://example.com/a#section",
                "https://example.com/a#section",
            ),
            (
                "https://example.com/a?accountIdx=1&xaccountId=2&accountId",
                "https://example.com/a?accountIdx=1&xaccountId=2&accountId",
            ),
            (
                "https://example.com/a?bad=%E0%A4%A&accountId=%E0%A4%A",
                "https://example.com/a?bad=%E0%A4%A&accountId=",
            ),
            ("https://example.com/a", "https://example.com/a"),
        ] {
            assert_eq!(
                strip_url_param_values(input, Some(&NAMES)),
                expected,
                "{input}"
            );
        }
    }

    #[test]
    fn strip_url_param_values_leaves_the_url_alone_without_names() {
        let url = "https://example.com/a?accountId=123#email=x";
        assert_eq!(strip_url_param_values(url, Some(&[])), url);
        assert_eq!(strip_url_param_values(url, None), url);
    }

    #[test]
    fn strip_url_param_values_matches_configured_names_case_insensitively() {
        assert_eq!(
            strip_url_param_values("https://example.com/?accountid=1", Some(&["AccountID"])),
            "https://example.com/?accountid="
        );
    }
}
