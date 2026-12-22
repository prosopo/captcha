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

//! What the database methods throw (src/errorSites.ts): a `ProsopoError` with its code and its
//! `DBSE-` site, or, where the TS lets one through, the driver's or mongoose's own error.

pub use prosopo_common::coded::{ErrorCode, ErrorRecord, ErrorSite, JsError, ProsopoError, Thrown};
use prosopo_types_database::document::ValidationError;
use prosopo_types_database::schema::Schema;
use prosopo_types_database::update::CastError;

/// The site `DBSE-<number>`.
pub(crate) fn site(number: u32) -> ErrorSite {
    ErrorSite::parse(&format!("DBSE-{number}")).expect("a database error site")
}

pub(crate) fn db_error(code: ErrorCode, number: u32, message: &str) -> ProsopoError {
    ProsopoError::new(code, site(number)).with_message(message)
}

/// An error the TS does not wrap, such as a driver error, thrown as it is.
pub(crate) fn raw(error: impl std::fmt::Display) -> Thrown {
    Thrown::from(JsError::new(error.to_string()))
}

/// A mongoose `CastError`.
pub(crate) fn cast_error(message: impl Into<String>) -> Thrown {
    Thrown::from(JsError::builtin("CastError", message).with_name("CastError"))
}

/// A thrown value's message, as `String(err.message)` reads it.
pub fn thrown_message(error: &Thrown) -> String {
    match error {
        Thrown::Prosopo(error) => error.message().to_string(),
        Thrown::Error(error) => error.message().to_string(),
        Thrown::Value(value) => value.to_string(),
    }
}

/// The mongoose model a schema is registered as, which its errors name.
pub(crate) fn model_name(schema: &Schema) -> &'static str {
    use prosopo_types_database::captcha::STORED_SESSION_RECORD;
    use prosopo_types_database::client::ACCOUNT;
    const MODELS: [&str; 16] = [
        "Captcha",
        "PowCaptcha",
        "PuzzleCaptcha",
        "AudioCaptcha",
        "IconOrderCaptcha",
        "Dataset",
        "Solution",
        "UserCommitment",
        "UserSolution",
        "Scheduler",
        "SchedulerLease",
        "Client",
        "Session",
        "DecisionMachine",
        "DecisionMachineModule",
        "SpamEmailDomain",
    ];
    let provider = crate::provider::provider_tables();
    if let Some(index) = provider.iter().position(|(_, table)| std::ptr::eq(*table, schema)) {
        return MODELS[index];
    }
    if std::ptr::eq(schema, &*STORED_SESSION_RECORD) {
        return "Session";
    }
    if std::ptr::eq(schema, &*ACCOUNT) {
        return "Account";
    }
    crate::captcha::StoredKind::ALL
        .into_iter()
        .find(|kind| std::ptr::eq(kind.schema(), schema))
        .map(|kind| model_name(provider[kind_table(kind)].1))
        .unwrap_or("Model")
}

fn kind_table(kind: crate::captcha::StoredKind) -> usize {
    use crate::captcha::StoredKind;
    match kind {
        StoredKind::Pow => 1,
        StoredKind::Puzzle => 2,
        StoredKind::Audio => 3,
        StoredKind::IconOrder => 4,
        StoredKind::Commitment => 7,
        StoredKind::Session => 12,
    }
}

/// A mongoose engine error worded as mongoose words it for the schema's model.
pub(crate) trait MongooseMessage {
    fn mongoose_message(&self, schema: &Schema) -> String;
}

impl MongooseMessage for CastError {
    fn mongoose_message(&self, schema: &Schema) -> String {
        self.message_for_model(model_name(schema))
    }
}

impl MongooseMessage for ValidationError {
    fn mongoose_message(&self, schema: &Schema) -> String {
        self.message_for_model(model_name(schema))
    }
}

/// A mongoose engine error thrown as mongoose throws it.
pub(crate) fn mongoose(error: impl MongooseMessage, schema: &Schema) -> Thrown {
    raw(error.mongoose_message(schema))
}
