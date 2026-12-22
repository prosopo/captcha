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
use crate::translation_key::is_widget_translation_key;
use crate::translator::{I18nLookup, TranslateOptions};

/// What the widget shows for a failure: a provider's error body, or its own
/// (`DisplayedError`).
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DisplayedError {
    pub code: String,
    pub error_id: String,
    pub message: Option<String>,
}

pub const FALLBACK_ERROR_TEXT: &str = "Something went wrong";

/// `localiseError`: `ERRORS.<code>` in the instance's language, else the
/// provider's message, else `FALLBACK_ERROR_TEXT`, followed by the errorId in
/// brackets. A missing (uninitialised) instance keeps the fallback.
pub fn localise_error<L: I18nLookup + ?Sized>(i18n: Option<&L>, error: &DisplayedError) -> String {
    let key: String = format!("ERRORS.{}", error.code);
    let fallback: String = error
        .message
        .clone()
        .unwrap_or_else(|| FALLBACK_ERROR_TEXT.to_owned());
    let text: String = match i18n {
        Some(i18n) if is_widget_translation_key(&key) => {
            i18n.t_with(&key, &TranslateOptions::new().default_value(fallback))
        }
        _ => fallback,
    };
    format!("{text} ({})", error.error_id)
}

/// What a site's error-callback receives (`CallbackError`): the translated
/// message, with the code and errorId to branch on.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct CallbackError {
    pub message: String,
    pub code: String,
    pub error_id: String,
}

pub fn to_callback_error<L: I18nLookup + ?Sized>(
    i18n: Option<&L>,
    error: &DisplayedError,
) -> CallbackError {
    CallbackError {
        message: localise_error(i18n, error),
        code: error.code.clone(),
        error_id: error.error_id.clone(),
    }
}
