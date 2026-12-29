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

//! imageDataset.ts: which image dataset a challenge draws from.

use prosopo_common::coded::{is_prosopo_error, ErrorCode};
use prosopo_common::ProsopoError;
use prosopo_logger::{LogRecord, Logger};
use prosopo_util_crypto::u8a::is_hex;
use serde_json::{json, Value};
use std::future::Future;


/// What `isStoredDataset` asks of the database: `Ok(true)` for a stored dataset, `Ok(false)`
/// for one it does not hold, `Err` for a lookup that failed.
pub trait DatasetLookup {
    fn dataset_exists(&self, dataset_id: &str) -> impl Future<Output = Result<bool, ProsopoError>> + Send;
}

impl DatasetLookup for prosopo_database::provider::ProviderDatabase {
    async fn dataset_exists(&self, dataset_id: &str) -> Result<bool, ProsopoError> {
        match self.get_dataset_details(dataset_id).await {
            Ok(_) => Ok(true),
            Err(error) if is_prosopo_error(&error, &[ErrorCode::RecordNotFound]) => Ok(false),
            Err(error) => Err(crate::legacy_bridge::legacy(error)),
        }
    }
}

/// `isStoredDataset`: a datasetId that is not a stored dataset (a byte array, text that is not
/// hex, or a hash nothing is stored under) is a normal outcome; any other lookup failure is
/// passed on, so it still surfaces as a 500.
pub async fn is_stored_dataset(db: &impl DatasetLookup, dataset_id: &Value) -> Result<bool, ProsopoError> {
    match dataset_id {
        Value::String(id) if is_hex(id) => db.dataset_exists(id).await,
        _ => Ok(false),
    }
}

/// `resolveSiteDatasetId`: the site key's own dataset when this provider holds it, else the
/// default, so a dataset can be rolled out a node at a time.
pub async fn resolve_site_dataset_id(db: &impl DatasetLookup, site_dataset_id: Option<&str>, default_dataset_id: &Value, site_key: &str, logger: &Logger) -> Result<Value, ProsopoError> {
    let Some(site_dataset_id) = site_dataset_id.filter(|id| !id.is_empty() && default_dataset_id.as_str() != Some(id)) else {
        return Ok(default_dataset_id.clone());
    };
    let site_dataset: Value = json!(site_dataset_id);
    if is_stored_dataset(db, &site_dataset).await? {
        return Ok(site_dataset);
    }
    logger.warn(|| {
        LogRecord::msg("Site key dataset is not stored on this provider, serving the default")
            .with_data(json!({ "siteKey": site_key, "siteDatasetId": site_dataset_id, "defaultDatasetId": default_dataset_id }))
    });
    Ok(default_dataset_id.clone())
}

/// `pickRotationDatasetId`: one of the provider's rotation datasets, so images are not all
/// served from one dataset, or the default when it has no rotation.
pub fn pick_rotation_dataset_id(rotation: &[String], default_dataset_id: Option<&str>, random: impl FnOnce() -> f64) -> Option<String> {
    if rotation.is_empty() {
        return default_dataset_id.map(str::to_string);
    }
    let index: usize = ((random() * rotation.len() as f64).floor() as usize).min(rotation.len() - 1);
    rotation.get(index).cloned().or_else(|| default_dataset_id.map(str::to_string))
}

#[cfg(test)]
mod tests {
    //! tests/unit/api/captcha/imageDataset.unit.test.ts
    use super::*;
    use prosopo_common::{ErrorClass, ErrorOptions, ErrorSource};
    use prosopo_logger::{get_logger, LogLevel};
    use std::sync::Mutex;

    fn dataset(byte: &str) -> String {
        format!("0x{}", byte.repeat(32))
    }

    #[derive(Default)]
    struct Datasets {
        calls: Mutex<Vec<String>>,
        fault: bool,
    }

    impl DatasetLookup for Datasets {
        async fn dataset_exists(&self, dataset_id: &str) -> Result<bool, ProsopoError> {
            self.calls.lock().expect("unpoisoned").push(dataset_id.to_string());
            if self.fault {
                return Err(ProsopoError::new(ErrorClass::Db, ErrorSource::message("connection reset"), ErrorOptions::default()));
            }
            Ok(dataset_id == dataset("aa") || dataset_id == dataset("bb"))
        }
    }

    async fn resolve(db: &Datasets, site_dataset_id: Option<&str>) -> Result<Value, ProsopoError> {
        resolve_site_dataset_id(db, site_dataset_id, &json!(dataset("aa")), "site-key", &get_logger(LogLevel::Fatal, "imageDataset.test")).await
    }

    #[tokio::test]
    async fn serves_the_default_when_the_site_key_names_no_dataset() {
        let db: Datasets = Datasets::default();
        assert_eq!(resolve(&db, None).await.expect("resolves"), json!(dataset("aa")));
        assert!(db.calls.lock().expect("unpoisoned").is_empty());
    }

    #[tokio::test]
    async fn serves_the_default_when_the_site_keys_dataset_is_cleared() {
        let db: Datasets = Datasets::default();
        assert_eq!(resolve(&db, Some("")).await.expect("resolves"), json!(dataset("aa")));
        assert!(db.calls.lock().expect("unpoisoned").is_empty());
    }

    #[tokio::test]
    async fn does_not_look_up_a_site_dataset_that_is_the_default() {
        let db: Datasets = Datasets::default();
        assert_eq!(resolve(&db, Some(&dataset("aa"))).await.expect("resolves"), json!(dataset("aa")));
        assert!(db.calls.lock().expect("unpoisoned").is_empty());
    }

    #[tokio::test]
    async fn serves_the_site_keys_dataset_when_this_provider_holds_it() {
        let db: Datasets = Datasets::default();
        assert_eq!(resolve(&db, Some(&dataset("bb"))).await.expect("resolves"), json!(dataset("bb")));
        assert_eq!(*db.calls.lock().expect("unpoisoned"), [dataset("bb")]);
    }

    #[tokio::test]
    async fn falls_back_to_the_default_when_this_provider_lacks_the_site_keys_dataset() {
        assert_eq!(resolve(&Datasets::default(), Some(&dataset("cc"))).await.expect("resolves"), json!(dataset("aa")));
    }

    #[tokio::test]
    async fn still_surfaces_a_database_fault() {
        let db: Datasets = Datasets { fault: true, ..Datasets::default() };
        assert_eq!(resolve(&db, Some(&dataset("bb"))).await.expect_err("a fault").message(), "connection reset");
    }

    #[tokio::test]
    async fn treats_a_byte_array_or_text_that_is_not_hex_as_unknown_without_a_lookup() {
        let db: Datasets = Datasets::default();
        assert!(!is_stored_dataset(&db, &json!([1, 2, 3])).await.expect("checks"));
        assert!(!is_stored_dataset(&db, &json!("not-hex")).await.expect("checks"));
        assert!(db.calls.lock().expect("unpoisoned").is_empty());
    }

    #[test]
    fn serves_the_default_when_there_is_no_rotation() {
        assert_eq!(pick_rotation_dataset_id(&[], Some(&dataset("aa")), || 0.5), Some(dataset("aa")));
        assert_eq!(pick_rotation_dataset_id(&[], None, || 0.5), None);
    }

    #[test]
    fn picks_each_rotation_dataset_by_the_random_draw() {
        let rotation: Vec<String> = vec![dataset("bb"), dataset("cc"), dataset("dd")];
        assert_eq!(pick_rotation_dataset_id(&rotation, Some(&dataset("aa")), || 0.0), Some(dataset("bb")));
        assert_eq!(pick_rotation_dataset_id(&rotation, Some(&dataset("aa")), || 0.5), Some(dataset("cc")));
        assert_eq!(pick_rotation_dataset_id(&rotation, Some(&dataset("aa")), || 0.99), Some(dataset("dd")));
    }

    #[test]
    fn stays_in_the_rotation_for_a_draw_of_one() {
        let rotation: Vec<String> = vec![dataset("bb"), dataset("cc")];
        assert_eq!(pick_rotation_dataset_id(&rotation, None, || 1.0), Some(dataset("cc")));
    }

    #[test]
    fn never_picks_the_default_when_a_rotation_is_set() {
        let rotation: Vec<String> = vec![dataset("bb")];
        assert_eq!(pick_rotation_dataset_id(&rotation, Some(&dataset("aa")), || 0.3), Some(dataset("bb")));
    }
}
