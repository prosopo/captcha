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

//! The stores (database, env, router) throw main's coded `Thrown`; the provider paths not yet
//! moved to it still carry the legacy error. These carry a coded failure onto such a path: a
//! `ProsopoError` as itself where the path can hold one, otherwise its message, as the TS's
//! `String(err.message)` reads it.

use prosopo_common::coded::{JsError, ProsopoError as CodedError, Thrown};
use prosopo_common::{ErrorClass, ErrorOptions, ErrorSource, ProsopoError, ThrownError};
use prosopo_database::errors::thrown_message;
use prosopo_logger::ErrorObject;
use std::fmt;

/// `String(err.message)`.
pub fn message(error: &Thrown) -> String {
    thrown_message(error)
}

/// The failure as the legacy error, by its message.
pub fn legacy(error: Thrown) -> ProsopoError {
    ProsopoError::new(
        ErrorClass::Prosopo,
        ErrorSource::message(thrown_message(&error)),
        ErrorOptions {
            silent: true,
            ..ErrorOptions::default()
        },
    )
}

/// The failure as the legacy thrown value, by its name and message.
pub fn legacy_thrown(error: Thrown) -> ThrownError {
    let name: String = match &error {
        Thrown::Prosopo(_) => CodedError::NAME.to_string(),
        Thrown::Error(error) => error.name().to_string(),
        Thrown::Value(_) => "Error".to_string(),
    };
    ThrownError::from(ErrorObject::new(&name, thrown_message(&error)))
}

/// A non-`ProsopoError` thrown value as a `std::error::Error`, so it can be boxed.
#[derive(Debug)]
pub struct ThrownValue(pub Thrown);

impl fmt::Display for ThrownValue {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&thrown_message(&self.0))
    }
}

impl std::error::Error for ThrownValue {}

/// The failure boxed for an endpoint: a `ProsopoError` as itself, so the router answers with
/// it, anything else as the error it is.
pub fn boxed(error: Thrown) -> Box<dyn std::error::Error + Send + Sync> {
    match error {
        Thrown::Prosopo(error) => error,
        other => Box::new(ThrownValue(other)),
    }
}

/// A legacy failure as a thrown `Error`, for a store that takes one.
pub fn from_legacy(error: &ProsopoError) -> Thrown {
    Thrown::from(JsError::new(error.message().to_string()))
}
