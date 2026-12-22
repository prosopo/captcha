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

//! The Rust side of src/tests/errorSites.unit.test.ts. That test checks the TS declarations
//! (format, one prefix per package, each declared and used once). This one checks that every
//! site a crate throws at is well formed, is declared in its package's src/errorSites.ts, and
//! is used once in the crate, so an errorId names the same throw in both implementations.

use crate::coded::is_site;
use std::collections::BTreeMap;
use std::fs;
use std::path::{Path, PathBuf};

const SITE_CALL: &str = "ErrorSite::new(\"";

fn packages_dir() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR")).join("..")
}

fn is_test_source(path: &Path) -> bool {
    let name: String = path.file_name().unwrap().to_string_lossy().into_owned();
    name.contains("test") || name.contains("equivalence")
}

fn rust_sources(dir: &Path) -> Vec<PathBuf> {
    let Ok(entries) = fs::read_dir(dir) else {
        return Vec::new();
    };
    entries
        .flatten()
        .flat_map(|entry| {
            let path: PathBuf = entry.path();
            if path.is_dir() {
                if is_test_source(&path) {
                    Vec::new()
                } else {
                    rust_sources(&path)
                }
            } else if path.extension().is_some_and(|ext| ext == "rs") && !is_test_source(&path) {
                vec![path]
            } else {
                Vec::new()
            }
        })
        .collect()
}

fn sites_used(source: &str) -> Vec<String> {
    source
        .match_indices(SITE_CALL)
        .filter_map(|(start, _)| {
            let rest: &str = &source[start + SITE_CALL.len()..];
            rest.find('"').map(|end| rest[..end].to_string())
        })
        .collect()
}

/// `"PREFIX-N": true` lines, as the TS test's `DECLARED` pattern reads them.
fn sites_declared(source: &str) -> Vec<String> {
    source
        .lines()
        .filter_map(|line| {
            let line: &str = line.trim().strip_prefix('"')?;
            let (site, rest) = line.split_once('"')?;
            rest.trim_start()
                .strip_prefix(':')?
                .trim_start()
                .starts_with("true")
                .then(|| site.to_string())
        })
        .collect()
}

#[test]
fn every_rust_throw_site_is_declared_and_used_once() {
    let mut problems: Vec<String> = Vec::new();
    for package in fs::read_dir(packages_dir()).unwrap().flatten() {
        let dir: PathBuf = package.path();
        let mut uses: BTreeMap<String, usize> = BTreeMap::new();
        for file in rust_sources(&dir.join("rust")) {
            for site in sites_used(&fs::read_to_string(&file).unwrap()) {
                *uses.entry(site).or_default() += 1;
            }
        }
        if uses.is_empty() {
            continue;
        }
        let name: String = dir.file_name().unwrap().to_string_lossy().into_owned();
        let declared: Vec<String> = fs::read_to_string(dir.join("src/errorSites.ts"))
            .map(|source| sites_declared(&source))
            .unwrap_or_default();
        for (site, count) in uses {
            if !is_site(site.as_bytes()) {
                problems.push(format!("{name}: {site} is not PREFIX-N"));
            }
            if !declared.contains(&site) {
                problems.push(format!("{name}: {site} is not in src/errorSites.ts"));
            }
            if count != 1 {
                problems.push(format!("{name}: {site} used {count}x"));
            }
        }
    }
    assert!(problems.is_empty(), "{problems:#?}");
}

#[test]
fn reads_declarations_as_the_ts_test_does() {
    let source: &str = "declare module \"@prosopo/common\" {\n\tinterface ErrorSites {\n\t\t\"KEYR-1\": true;\n\t\t\"KEYR-2\":true;\n\t}\n}\n";
    assert_eq!(sites_declared(source), ["KEYR-1", "KEYR-2"]);
    assert_eq!(
        sites_used("a(ErrorSite::new(\"KEYR-1\")); ErrorSite::new(\"X-2\")"),
        ["KEYR-1", "X-2"]
    );
}
