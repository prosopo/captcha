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

//! `DatasetManager.providerSetDatasetFromFile` (datasetTasks.ts, datasetTasksUtils.ts): a
//! dataset file checked against the configured captcha counts and built with its ids and trees.

use prosopo_common::coded::{ErrorCode, ErrorRecord, ErrorSite, ProsopoError};
use prosopo_datasets::{build_dataset, parse_captcha_dataset};
use prosopo_types::api_types::CaptchaCountConfig;
use prosopo_types::datasets::{DatasetRaw, DatasetWithIds};
use serde_json::Value;

const FEWER_CAPTCHAS: &str = "Number of captchas in dataset is less than configured number of captchas";

fn invalid(site: &'static str, message: &str) -> ProsopoError {
    ProsopoError::new(ErrorCode::DatasetInvalid, ErrorSite::new(site))
        .with_message(message)
        .with_context(ErrorRecord::new().with("failedFuncName", "providerValidateDataset"))
}

/// `providerValidateDataset`'s counts: enough captchas in all, enough solved and enough
/// unsolved. A captcha with an empty solution counts as unsolved. A dataset with no solved
/// captchas at all is an unlabelled one, never graded, only mixed in as ungraded rounds.
fn validate_counts(raw: &DatasetRaw<String>, solved: f64, unsolved: f64) -> Result<(), ProsopoError> {
    let total: f64 = raw.captchas.len() as f64;
    if total < solved + unsolved {
        return Err(invalid("PROV-55", FEWER_CAPTCHAS));
    }
    let solutions: f64 = raw.captchas.iter().filter(|captcha| captcha.solution.as_ref().is_some_and(|solution| !solution.is_empty())).count() as f64;
    let unlabelled: bool = solutions == 0.0;
    if !unlabelled && solutions < solved {
        return Err(invalid("PROV-56", "Number of solutions in dataset is less than configured number of solutions"));
    }
    if total - solutions < unsolved {
        return Err(invalid("PROV-57", FEWER_CAPTCHAS));
    }
    Ok(())
}

/// `providerValidateDataset`'s last check, on the built dataset.
fn validate_ids(dataset: &DatasetWithIds) -> Result<(), ProsopoError> {
    if dataset.dataset_id.is_empty() || dataset.dataset_content_id.as_deref().is_none_or(str::is_empty) {
        return Err(invalid("PROV-58", "Dataset id undefined")
            .with_context(ErrorRecord::new().with("failedFuncName", "providerValidateDataset").with("datasetId", dataset.dataset_id.as_str()).with("datasetContentId", dataset.dataset_content_id.clone())));
    }
    Ok(())
}

/// The dataset a file holds, as `storeDataset` is given it.
pub fn provider_dataset(file: &Value, counts: &CaptchaCountConfig) -> Result<Value, String> {
    let raw: DatasetRaw<String> = parse_captcha_dataset(file).map_err(|error| error.to_string())?;
    validate_counts(&raw, counts.solved.count.get(), counts.unsolved.count.get()).map_err(|error| error.message().to_string())?;
    let dataset: DatasetWithIds = build_dataset(&raw).map_err(|error| error.to_string())?;
    validate_ids(&dataset).map_err(|error| error.message().to_string())?;
    serde_json::to_value(dataset).map_err(|error| error.to_string())
}

#[cfg(test)]
mod tests {
    //! tests/unit/tasks/dataset/datasetTasksUtils.unit.test.ts, the checks before and after
    //! `buildDataset`.
    use super::*;
    use prosopo_types::datasets::{CaptchaTypes, SelectAllCaptcha};

    fn captcha(solution: Option<Vec<&str>>) -> SelectAllCaptcha<String> {
        SelectAllCaptcha {
            captcha_id: None,
            captcha_content_id: None,
            salt: "salt".to_string(),
            solution: solution.map(|solution| solution.into_iter().map(str::to_string).collect()),
            unlabelled: None,
            time_limit: None,
            items: Vec::new(),
            target: "dog".to_string(),
        }
    }

    fn raw(solutions: Vec<Option<Vec<&str>>>) -> DatasetRaw<String> {
        DatasetRaw { dataset_id: None, dataset_content_id: None, captchas: solutions.into_iter().map(captcha).collect(), format: CaptchaTypes::SelectAll, solution_tree: None, content_tree: None, time_limit: None }
    }

    fn error_id(result: Result<(), ProsopoError>) -> String {
        result.expect_err("refused").error_id()
    }

    #[test]
    fn refuses_fewer_captchas_than_configured() {
        let refused: ProsopoError = validate_counts(&raw(vec![]), 5.0, 5.0).expect_err("refused");
        assert_eq!(refused.error_id(), "DATASET_INVALID:PROV-55");
        assert_eq!(refused.message(), FEWER_CAPTCHAS);
    }

    #[test]
    fn refuses_fewer_solved_captchas_than_configured() {
        let refused: ProsopoError = validate_counts(&raw(vec![Some(vec!["a"]), None, None]), 2.0, 1.0).expect_err("refused");
        assert_eq!(refused.error_id(), "DATASET_INVALID:PROV-56");
        assert_eq!(refused.message(), "Number of solutions in dataset is less than configured number of solutions");
    }

    #[test]
    fn refuses_fewer_captchas_in_all_than_solved_and_unsolved_need() {
        assert_eq!(error_id(validate_counts(&raw(vec![Some(vec!["sol1"]), Some(vec!["sol2"])]), 1.0, 2.0)), "DATASET_INVALID:PROV-55");
    }

    #[test]
    fn refuses_when_every_captcha_is_solved_but_unsolved_captchas_are_required() {
        let all_solved = raw(vec![Some(vec!["sol1"]), Some(vec!["sol2"]), Some(vec!["sol3"])]);
        assert_eq!(error_id(validate_counts(&all_solved, 1.0, 1.0)), "DATASET_INVALID:PROV-57");
    }

    #[test]
    fn does_not_count_an_empty_solution_as_solved() {
        assert_eq!(error_id(validate_counts(&raw(vec![Some(vec!["a"]), Some(vec![]), Some(vec![])]), 2.0, 0.0)), "DATASET_INVALID:PROV-56");
    }

    #[test]
    fn accepts_a_dataset_of_only_unsolved_captchas_as_an_unlabelled_one() {
        assert!(validate_counts(&raw(vec![Some(vec![]), None, Some(vec![])]), 2.0, 0.0).is_ok());
    }

    #[test]
    fn counts_captchas_with_an_empty_solution_as_unsolved() {
        assert!(validate_counts(&raw(vec![Some(vec!["a"]), Some(vec!["b"]), Some(vec![]), Some(vec![])]), 2.0, 2.0).is_ok());
    }

    #[test]
    fn refuses_a_built_dataset_without_its_ids() {
        let built: DatasetWithIds = DatasetWithIds { dataset_id: String::new(), dataset_content_id: None, captchas: Vec::new(), format: CaptchaTypes::SelectAll, solution_tree: None, content_tree: None };
        let refused: ProsopoError = validate_ids(&built).expect_err("refused");
        assert_eq!(refused.error_id(), "DATASET_INVALID:PROV-58");
        assert_eq!(refused.message(), "Dataset id undefined");
    }

    #[test]
    fn passes_a_built_dataset_with_its_ids() {
        let built: DatasetWithIds =
            DatasetWithIds { dataset_id: "datasetId".to_string(), dataset_content_id: Some("datasetContentId".to_string()), captchas: Vec::new(), format: CaptchaTypes::SelectAll, solution_tree: None, content_tree: None };
        assert!(validate_ids(&built).is_ok());
    }
}
