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

//! requestPath.ts: express matches routes case-insensitively against the path alone, so any
//! gate that decides whether a request reaches a route must do the same.

use crate::api::public::HEALTHZ;
use prosopo_types::provider_api::API_PREFIX;

/// `routingPath`: the URL up to its query or fragment, lower-cased.
pub fn routing_path(url: &str) -> String {
    let end: usize = url.find(['?', '#']).unwrap_or(url.len());
    url[..end].to_lowercase()
}

fn without_trailing_slash(path: &str) -> &str {
    if path.len() > 1 {
        path.strip_suffix('/').unwrap_or(path)
    } else {
        path
    }
}

/// `isRoute`.
pub fn is_route(url: &str, route: &str) -> bool {
    without_trailing_slash(&routing_path(url)) == route.to_lowercase()
}

/// `isApiRoute`: the API prefix itself or a path under it.
pub fn is_api_route(url: &str) -> bool {
    let path: String = routing_path(url);
    path == API_PREFIX || path.starts_with(&format!("{API_PREFIX}/"))
}

/// `isHealthzRoute`.
pub fn is_healthz_route(url: &str) -> bool {
    is_route(url, HEALTHZ)
}

#[cfg(test)]
mod tests {
    //! ignoreMiddleware.unit.test.ts and blacklistRequestInspector.unit.test.ts's path cases.
    use super::*;

    #[test]
    fn healthz_is_matched_on_the_path_alone_and_case_insensitively() {
        for url in ["/healthz", "/HEALTHZ", "/healthz/", "/healthz?probe=1", "/Healthz#x"] {
            assert!(is_healthz_route(url), "{url}");
        }
        for url in ["/healthz/x", "/x/healthz", "/x?a=/healthz", "/healthzx", "/x#/healthz"] {
            assert!(!is_healthz_route(url), "{url}");
        }
    }

    #[test]
    fn the_api_prefix_is_matched_on_the_path_alone_and_case_insensitively() {
        for url in ["/v1/prosopo", "/v1/prosopo/provider/client/captcha/pow", "/V1/PROSOPO/unknown", "/v1/prosopo/x?y=1"] {
            assert!(is_api_route(url), "{url}");
        }
        for url in ["/v1/prosopox", "/x?q=/v1/prosopo", "/x/v1/prosopo/y", "/", "/x#/v1/prosopo/"] {
            assert!(!is_api_route(url), "{url}");
        }
    }

    #[test]
    fn routing_path_drops_the_query_and_fragment() {
        assert_eq!(routing_path("/A/b?C=d#e"), "/a/b");
        assert_eq!(routing_path("/A#b?c"), "/a");
    }
}
