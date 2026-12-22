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
// Ported from src/tests/errorMessage.unit.test.ts

use std::fs;

use serde_json::{Map, Value};

use crate::catalogue::default_locales_directory;
use crate::error_message::{
    localise_error, to_callback_error, CallbackError, DisplayedError, FALLBACK_ERROR_TEXT,
};
use crate::tests::files_i18n;
use crate::translator::FixedT;

fn german() -> FixedT<'static> {
    files_i18n().fixed_t("de")
}

fn error(code: &str, error_id: &str, message: Option<&str>) -> DisplayedError {
    DisplayedError {
        code: code.to_owned(),
        error_id: error_id.to_owned(),
        message: message.map(str::to_owned),
    }
}

#[test]
fn translates_the_code_into_the_widget_language() {
    assert_eq!(
        localise_error(
            Some(&german()),
            &error(
                "SITE_KEY_INVALID",
                "SITE_KEY_INVALID:PROV-31",
                Some("Invalid site key")
            )
        ),
        "Ungültiger Site-Schlüssel (SITE_KEY_INVALID:PROV-31)"
    );
}

#[test]
fn translates_the_origin_of_a_hidden_error_and_keeps_its_error_id() {
    assert_eq!(
        localise_error(
            Some(&german()),
            &error("BACKEND_ERROR", "BACKEND_ERROR:PROV-12", None)
        ),
        "Interner Serverfehler (BACKEND_ERROR:PROV-12)"
    );
}

#[test]
fn keeps_the_provider_message_for_a_code_the_catalogue_lacks() {
    assert_eq!(
        localise_error(
            Some(&german()),
            &error(
                "DOMAIN_LIMIT_REACHED",
                "DOMAIN_LIMIT_REACHED:PORT-3",
                Some("Domain limit reached")
            )
        ),
        "Domain limit reached (DOMAIN_LIMIT_REACHED:PORT-3)"
    );
}

#[test]
fn falls_back_to_generic_text_when_there_is_no_message() {
    assert_eq!(
        localise_error(Some(&german()), &error("NOPE", "NOPE:X-1", None)),
        format!("{FALLBACK_ERROR_TEXT} (NOPE:X-1)")
    );
}

// An uninitialised instance has no Rust counterpart: an instance only exists
// once its catalogues are loaded, so "not initialised" is `None`.
#[test]
fn keeps_the_provider_message_until_i18n_is_initialised() {
    assert_eq!(
        localise_error::<FixedT<'_>>(
            None,
            &error(
                "SITE_KEY_INVALID",
                "SITE_KEY_INVALID:PROV-31",
                Some("Invalid site key")
            )
        ),
        "Invalid site key (SITE_KEY_INVALID:PROV-31)"
    );
}

fn error_codes(locale: &str) -> Vec<String> {
    let path = default_locales_directory().join(locale).join("widget.json");
    let text: String = fs::read_to_string(&path).expect("widget.json");
    let catalogue: Map<String, Value> = serde_json::from_str(&text).expect("a JSON object");
    let mut codes: Vec<String> = catalogue
        .get("ERRORS")
        .and_then(Value::as_object)
        .map(|errors| errors.keys().cloned().collect())
        .unwrap_or_default();
    codes.sort();
    codes
}

#[test]
fn every_locale_translates_every_error_the_english_catalogue_has() {
    let codes: Vec<String> = error_codes("en");
    assert!(!codes.is_empty());
    for entry in fs::read_dir(default_locales_directory()).expect("locales directory") {
        let locale: String = entry
            .expect("entry")
            .file_name()
            .to_string_lossy()
            .into_owned();
        assert_eq!(error_codes(&locale), codes, "{locale}");
    }
}

#[test]
fn to_callback_error_carries_the_code_and_error_id() {
    let callback: CallbackError = to_callback_error::<FixedT<'_>>(
        None,
        &error(
            "SITE_KEY_INVALID",
            "SITE_KEY_INVALID:PROV-12",
            Some("Invalid site key"),
        ),
    );
    assert_eq!(callback.code, "SITE_KEY_INVALID");
    assert_eq!(callback.error_id, "SITE_KEY_INVALID:PROV-12");
    assert_eq!(
        callback.message,
        "Invalid site key (SITE_KEY_INVALID:PROV-12)"
    );
}
