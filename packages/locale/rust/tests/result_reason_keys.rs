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
// Ported from src/tests/resultReasonKeys.unit.test.ts

use std::collections::BTreeSet;
use std::fs;
use std::path::{Path, PathBuf};
use std::sync::LazyLock;

use regex::Regex;

use crate::translation_key::is_translation_key;

static REASON_KEY: LazyLock<Regex> =
    LazyLock::new(|| Regex::new(r#"=\s*"([A-Z][A-Z_]*\.[A-Z0-9_]+)""#).expect("valid regex"));

fn packages_directory() -> PathBuf {
    Path::new(env!("CARGO_MANIFEST_DIR"))
        .parent()
        .expect("packages directory")
        .to_path_buf()
}

fn uncatalogued_keys(files: &[PathBuf], pattern: &Regex) -> BTreeSet<String> {
    let mut missing: BTreeSet<String> = BTreeSet::new();
    for file in files {
        let text: String = fs::read_to_string(file).expect("source file");
        for captures in pattern.captures_iter(&text) {
            let key: &str = &captures[1];
            if !is_translation_key(key) {
                let relative = file.strip_prefix(packages_directory()).unwrap_or(file);
                missing.insert(format!("{key} ({})", relative.display()));
            }
        }
    }
    missing
}

#[test]
fn every_result_reason_is_in_the_catalogue() {
    let reasons: PathBuf = packages_directory().join("types/src/provider/reasons.ts");
    assert_eq!(uncatalogued_keys(&[reasons], &REASON_KEY), BTreeSet::new());
}
