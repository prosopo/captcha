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

//! tasks/imgCaptcha/servedCaptchaIds.ts: every id an image challenge shows the widget is minted
//! for that challenge, and a submission is mapped back to the dataset's ids before grading.

use bson::{Bson, Document};
use prosopo_database::records::{ServedImageCaptcha, ServedImageCaptchaItem};
use prosopo_types::api_types::CaptchaSolution;
use prosopo_util_crypto::random::random_as_hex;
use std::collections::{HashMap, HashSet};

const SERVED_ID_BYTES: usize = 32;

/// `mintServedId`.
pub fn mint_served_id() -> String {
    random_as_hex(SERVED_ID_BYTES)
}

/// `ServedImageChallenge`: the captchas as the widget sees them, and what each id stands for.
pub struct ServedImageChallenge {
    pub captchas: Vec<Document>,
    pub served_captchas: Vec<ServedImageCaptcha>,
}

fn text(document: &Document, key: &str) -> String {
    document.get_str(key).unwrap_or_default().to_string()
}

/// `serveUnderFreshIds`: fresh captcha, content and item ids per captcha, and one fresh
/// dataset id across the challenge (the widget needs one present but never sends it back).
pub fn serve_under_fresh_ids(captchas: &[Document], mint: &mut dyn FnMut() -> String) -> ServedImageChallenge {
    let served_dataset_id: String = mint();
    let mut served_captchas: Vec<ServedImageCaptcha> = Vec::with_capacity(captchas.len());
    let mut served: Vec<Document> = Vec::with_capacity(captchas.len());
    for captcha in captchas {
        let mut items: Vec<Bson> = Vec::new();
        let mut mapping: Vec<ServedImageCaptchaItem> = Vec::new();
        for item in captcha.get_array("items").map(Vec::as_slice).unwrap_or_default() {
            let Bson::Document(item) = item else {
                continue;
            };
            let served_hash: String = mint();
            mapping.push(ServedImageCaptchaItem { served_hash: served_hash.clone(), hash: text(item, "hash") });
            let mut shown: Document = Document::new();
            shown.insert("hash", served_hash);
            for key in ["data", "type"] {
                if let Some(value) = item.get(key) {
                    shown.insert(key, value.clone());
                }
            }
            items.push(Bson::Document(shown));
        }
        let entry: ServedImageCaptcha = ServedImageCaptcha {
            served_captcha_id: mint(),
            served_captcha_content_id: mint(),
            captcha_id: text(captcha, "captchaId"),
            captcha_content_id: text(captcha, "captchaContentId"),
            items: mapping,
        };
        let mut shown: Document = captcha.clone();
        shown.remove("datasetContentId");
        shown.insert("captchaId", entry.served_captcha_id.clone());
        shown.insert("captchaContentId", entry.served_captcha_content_id.clone());
        shown.insert("datasetId", served_dataset_id.clone());
        shown.insert("items", items);
        served.push(shown);
        served_captchas.push(entry);
    }
    ServedImageChallenge { captchas: served, served_captchas }
}

/// `toDatasetIds`: the submission under the dataset's ids, in submitted order; nothing when it
/// names anything this challenge did not serve, answers a captcha twice or leaves one out.
pub fn to_dataset_ids(submitted: &[CaptchaSolution], served_captchas: &[ServedImageCaptcha]) -> Option<Vec<CaptchaSolution>> {
    if submitted.len() != served_captchas.len() {
        return None;
    }
    let by_served_id: HashMap<&str, &ServedImageCaptcha> = served_captchas.iter().map(|entry| (entry.served_captcha_id.as_str(), entry)).collect();
    let mut answered: HashSet<&str> = HashSet::new();
    let mut mapped: Vec<CaptchaSolution> = Vec::with_capacity(submitted.len());
    for solution in submitted {
        let entry: &ServedImageCaptcha = by_served_id.get(solution.captcha_id.as_str())?;
        if !answered.insert(solution.captcha_id.as_str()) || entry.served_captcha_content_id != solution.captcha_content_id {
            return None;
        }
        let hashes: HashMap<&str, &str> = entry.items.iter().map(|item| (item.served_hash.as_str(), item.hash.as_str())).collect();
        let mut selected: Vec<String> = solution.solution.iter().map(|served| hashes.get(served.as_str()).map(|hash| hash.to_string())).collect::<Option<_>>()?;
        selected.sort();
        mapped.push(CaptchaSolution {
            captcha_id: entry.captcha_id.clone(),
            captcha_content_id: entry.captcha_content_id.clone(),
            solution: selected,
            salt: solution.salt.clone(),
            input_methods: solution.input_methods.clone(),
        });
    }
    Some(mapped)
}

#[cfg(test)]
mod tests {
    //! tests/unit/tasks/imgCaptcha/servedCaptchaIds.unit.test.ts.
    use super::*;
    use bson::doc;

    fn dataset_captcha(n: u8) -> Document {
        let items: Vec<Bson> = (1..=3)
            .map(|i| Bson::Document(doc! { "hash": format!("0xitem{n}{i}"), "data": format!("https://images.example/{n}{i}.webp"), "type": "image" }))
            .collect();
        doc! {
            "datasetId": "0xdataset",
            "datasetContentId": "0xdatasetcontent",
            "captchaId": format!("0xcaptcha{n}"),
            "captchaContentId": format!("0xcontent{n}"),
            "items": items,
            "target": "dog",
        }
    }

    fn dataset() -> Vec<Document> {
        vec![dataset_captcha(1), dataset_captcha(2)]
    }

    fn serve() -> ServedImageChallenge {
        serve_under_fresh_ids(&dataset(), &mut mint_served_id)
    }

    fn answer(captcha: &Document, pick: impl Fn(&str) -> bool) -> CaptchaSolution {
        CaptchaSolution {
            captcha_id: text(captcha, "captchaId"),
            captcha_content_id: text(captcha, "captchaContentId"),
            solution: captcha
                .get_array("items")
                .expect("items")
                .iter()
                .filter_map(|item| item.as_document().map(|item| text(item, "hash")))
                .filter(|hash| pick(hash))
                .collect(),
            salt: "0x00".to_string(),
            input_methods: None,
        }
    }

    fn item_hash(captcha: &Document, index: usize) -> String {
        text(captcha.get_array("items").expect("items")[index].as_document().expect("an item"), "hash")
    }

    #[test]
    fn shows_the_widget_none_of_the_datasets_ids() {
        let served: String = serde_json::to_string(&serve().captchas).expect("serialises");
        for captcha in dataset() {
            assert!(!served.contains(&text(&captcha, "captchaId")));
            assert!(!served.contains(&text(&captcha, "captchaContentId")));
            for index in 0..3 {
                assert!(!served.contains(&item_hash(&captcha, index)));
            }
        }
        assert!(!served.contains("0xdataset"));
    }

    #[test]
    fn keeps_what_the_widget_draws_in_the_order_it_was_stored() {
        let challenge: ServedImageChallenge = serve();
        let first: &Document = &challenge.captchas[0];
        assert_eq!(first.keys().collect::<Vec<&String>>(), ["datasetId", "captchaId", "captchaContentId", "items", "target"]);
        assert_eq!(text(first, "target"), "dog");
        let item: &Document = first.get_array("items").expect("items")[0].as_document().expect("an item");
        assert_eq!(item.keys().collect::<Vec<&String>>(), ["hash", "data", "type"]);
        assert_eq!(text(item, "data"), "https://images.example/11.webp");
        let dataset_id: String = text(first, "datasetId");
        assert!(dataset_id.len() == 66 && dataset_id.starts_with("0x"));
        assert_eq!(text(&challenge.captchas[1], "datasetId"), dataset_id);
    }

    #[test]
    fn mints_different_ids_for_the_same_captcha_in_two_challenges() {
        let (first, second) = (serve(), serve());
        assert_ne!(text(&first.captchas[0], "captchaId"), text(&second.captchas[0], "captchaId"));
        assert_ne!(item_hash(&first.captchas[0], 0), item_hash(&second.captchas[0], 0));
    }

    #[test]
    fn round_trips_a_submission_to_the_dataset_ids_in_submitted_order() {
        let challenge: ServedImageChallenge = serve();
        let first_hash: String = item_hash(&challenge.captchas[0], 0);
        let submitted: Vec<CaptchaSolution> = vec![answer(&challenge.captchas[1], |_| true), answer(&challenge.captchas[0], |hash| hash == first_hash)];
        let mapped: Vec<CaptchaSolution> = to_dataset_ids(&submitted, &challenge.served_captchas).expect("maps");
        assert_eq!(
            mapped.iter().map(|c| (c.captcha_id.as_str(), c.captcha_content_id.as_str(), c.solution.clone())).collect::<Vec<_>>(),
            vec![
                ("0xcaptcha2", "0xcontent2", vec!["0xitem21".to_string(), "0xitem22".to_string(), "0xitem23".to_string()]),
                ("0xcaptcha1", "0xcontent1", vec!["0xitem11".to_string()]),
            ]
        );
    }

    #[test]
    fn refuses_anything_this_challenge_did_not_serve() {
        let challenge: ServedImageChallenge = serve();
        let other: ServedImageChallenge = serve();
        let ours = |index: usize| answer(&challenge.captchas[index], |_| true);
        let mut foreign_item: CaptchaSolution = answer(&challenge.captchas[0], |_| false);
        foreign_item.solution = vec![item_hash(&other.captchas[0], 0)];
        let mut swapped_content: CaptchaSolution = ours(0);
        swapped_content.captcha_content_id = text(&challenge.captchas[1], "captchaContentId");
        let refusals: Vec<(&str, Vec<CaptchaSolution>)> = vec![
            ("the dataset's own ids", dataset().iter().map(|c| answer(c, |_| true)).collect()),
            ("ids served in another challenge", other.captchas.iter().map(|c| answer(c, |_| true)).collect()),
            ("an item hash served in another challenge", vec![foreign_item, ours(1)]),
            ("a content id of another captcha", vec![swapped_content, ours(1)]),
            ("one captcha answered twice", vec![ours(0), ours(0)]),
            ("a captcha left out", vec![ours(0)]),
        ];
        for (name, submission) in refusals {
            assert!(to_dataset_ids(&submission, &challenge.served_captchas).is_none(), "{name}");
        }
    }
}
