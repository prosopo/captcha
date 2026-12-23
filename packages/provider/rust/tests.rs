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
//! util.unit.test.ts: the cases the vectors do not cover; ipMatch.unit.test.ts.
//! util.unit.test.ts: the cases the vectors do not cover.

mod shuffle_array {
    use crate::util::shuffle_array;

    fn draws(values: Vec<f64>) -> impl FnMut() -> f64 {
        let mut values = values.into_iter().cycle();
        move || values.next().expect("a draw")
    }

    #[test]
    fn keeps_the_length_and_the_elements() {
        let mut items: Vec<i32> = vec![1, 2, 3, 4, 5, 2];
        shuffle_array(&mut items, &mut draws(vec![0.1, 0.9, 0.5, 0.3]));
        let mut sorted: Vec<i32> = items.clone();
        sorted.sort();
        assert_eq!(sorted, vec![1, 2, 2, 3, 4, 5]);
    }

    #[test]
    fn handles_an_empty_and_a_single_element_array() {
        let mut empty: Vec<i32> = Vec::new();
        shuffle_array(&mut empty, &mut draws(vec![0.5]));
        assert!(empty.is_empty());
        let mut single: Vec<i32> = vec![7];
        shuffle_array(&mut single, &mut draws(vec![0.5]));
        assert_eq!(single, vec![7]);
    }

    #[test]
    fn swaps_as_math_random_directs_in_place() {
        let mut items: Vec<char> = vec!['a', 'b', 'c'];
        shuffle_array(&mut items, &mut draws(vec![0.0, 0.0]));
        assert_eq!(items, vec!['b', 'c', 'a']);
    }
}


/// solvedOnHostname.unit.test.ts.
mod solved_on_hostname {
    use crate::tasks::verify::solved_on_hostname;
    use bson::{doc, Bson};

    fn origin(origin: &str) -> Bson {
        Bson::Document(doc! { "origin": origin })
    }

    #[test]
    fn prefers_the_page_the_widget_reported_over_the_requests_origin() {
        assert_eq!(solved_on_hostname(Some("https://shop.example.com/login"), Some(&origin("https://protect.example.com"))), Some("shop.example.com".to_string()));
    }

    #[test]
    fn falls_back_to_the_origin_of_the_challenge_request() {
        assert_eq!(solved_on_hostname(None, Some(&origin("https://shop.example.com"))), Some("shop.example.com".to_string()));
    }

    #[test]
    fn is_none_when_neither_names_a_host() {
        assert_eq!(solved_on_hostname(None, Some(&origin("null"))), None);
        assert_eq!(solved_on_hostname(None, None), None);
    }
}

/// challenge-marks-vectors.json (generate-challenge-marks.ts): challengeMarks.ts's trails and
/// trimBatch, and trailInBatch, as the TS gave them or the TypeError it threw.
mod challenge_marks {
    use crate::tasks::decoded::{trim_batch, DecodedValue};
    use prosopo_types::challenge_marks::{icon_order_trail, puzzle_trail, trail_in_batch, trail_json, TrailPoint};
    use serde_json::{json, Value};

    fn cases() -> Vec<Value> {
        let vectors: Value = serde_json::from_str(include_str!("equivalence/challenge-marks-vectors.json")).expect("challenge-marks-vectors.json parses");
        vectors["cases"].as_array().expect("cases").clone()
    }

    fn outcome(result: Result<Value, String>) -> Value {
        match result {
            Ok(value) => json!({ "value": value }),
            Err(message) => json!({ "throws": format!("TypeError: {message}") }),
        }
    }

    fn trail(points: Result<Vec<TrailPoint>, String>) -> Value {
        outcome(points.map(|points| trail_json(&points)))
    }

    fn in_batch(points: Result<Option<Vec<TrailPoint>>, String>) -> Value {
        outcome(points.map(|points| points.map_or(Value::Null, |points| trail_json(&points))))
    }

    #[test]
    fn reads_trails_and_trims_batches_as_the_ts_does() {
        let cases: Vec<Value> = cases();
        assert!(cases.len() >= 3000);
        let mut thrown: usize = 0;
        for (index, case) in cases.iter().enumerate() {
            let batch: &Value = &case["batch"];
            let cid: Option<&str> = case["cid"].as_str();
            let at = format!("case {index} ({})", case["malformation"]);
            assert_eq!(trail(puzzle_trail(batch, cid)), case["puzzleTrail"], "puzzle trail, {at}");
            assert_eq!(trail(icon_order_trail(batch, cid)), case["iconOrderTrail"], "icon-order trail, {at}");
            let challenge: &str = cid.unwrap_or("c-1");
            assert_eq!(in_batch(trail_in_batch(Some(batch), challenge, puzzle_trail)), case["puzzleInBatch"], "puzzle in batch, {at}");
            assert_eq!(in_batch(trail_in_batch(Some(batch), challenge, icon_order_trail)), case["iconOrderInBatch"], "icon-order in batch, {at}");
            let trimmed: Value = outcome(trim_batch(&DecodedValue::from_json(batch)).map(|trimmed| trimmed.to_json()));
            assert_eq!(trimmed.to_string(), case["trimmed"].to_string(), "trimmed, {at}");
            thrown += usize::from(case["puzzleTrail"].get("throws").is_some());
        }
        assert!(thrown > 100, "only {thrown} cases throw");
    }
}
