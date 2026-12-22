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

//! submitDetectorData.ts: the detector data a solve submits, kept apart from what the session's
//! own detector reported.

use bson::{Bson, Document};

/// `mergeSubmitDetectorData`: `submitted` over `detected`, one level deep: a key both hold as
/// objects is merged, anything else is replaced.
pub fn merge_submit_detector_data(detected: Option<&Bson>, submitted: &Document) -> Document {
    let mut merged: Document = match detected {
        Some(Bson::Document(detected)) => detected.clone(),
        _ => Document::new(),
    };
    for (key, value) in submitted {
        let combined: Bson = match (merged.get(key), value) {
            (Some(Bson::Document(current)), Bson::Document(value)) => {
                let mut current: Document = current.clone();
                current.extend(value.clone());
                Bson::Document(current)
            }
            _ => value.clone(),
        };
        merged.insert(key.clone(), combined);
    }
    merged
}

/// submitDetectorData.unit.test.ts, `mergeSubmitDetectorData`.
#[cfg(test)]
mod tests {
    use super::*;
    use bson::doc;

    #[test]
    fn merges_objects_one_level_deep_and_replaces_everything_else() {
        let detected: Bson = Bson::Document(doc! { "b": { "first": ["x"] }, "k": 1, "n": 2 });
        let merged: Document = merge_submit_detector_data(Some(&detected), &doc! { "b": { "second": ["y"] }, "n": 3 });
        assert_eq!(merged, doc! { "b": { "first": ["x"], "second": ["y"] }, "k": 1, "n": 3 });
    }

    #[test]
    fn works_when_detection_reported_nothing() {
        assert_eq!(merge_submit_detector_data(None, &doc! { "b": { "x": ["1"] } }), doc! { "b": { "x": ["1"] } });
    }

    #[test]
    fn does_not_change_the_bag_it_was_given() {
        let detected: Bson = Bson::Document(doc! { "b": { "first": ["x"] } });
        merge_submit_detector_data(Some(&detected), &doc! { "b": { "second": ["y"] } });
        assert_eq!(detected, Bson::Document(doc! { "b": { "first": ["x"] } }));
    }
}
