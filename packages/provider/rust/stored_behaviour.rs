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

//! utils/storedBehaviour.ts.

use prosopo_types::input_batch_legacy::{legacy_collectors, LegacyCollectors, LegacyReadings};
use serde_json::{Map, Value};

/// `readingOf`: a detector reading, if it is a number.
fn reading_of(detector: Option<&Value>, key: &str) -> Option<f64> {
    detector.and_then(|detector| detector.get(key)).and_then(Value::as_f64)
}

fn truthy(value: Option<&Value>) -> bool {
    match value {
        None | Some(Value::Null) => false,
        Some(Value::Bool(flag)) => *flag,
        Some(Value::Number(number)) => number.as_f64().is_some_and(|number| number != 0.0 && !number.is_nan()),
        Some(Value::String(text)) => !text.is_empty(),
        Some(Value::Array(_) | Value::Object(_)) => true,
    }
}

/// `storedBehaviour`: a stored solve's c1–c4 (from its record, as JSON). A solve that sent an
/// input batch stores only the batch, so its c1–c4 are worked out from it, with the readings its
/// detector sent at submit.
pub fn stored_behaviour(record: &Map<String, Value>, session: Option<&Map<String, Value>>) -> Option<Value> {
    let packed: Option<&Value> = record.get("behavioralDataPacked");
    let input: Option<&Value> = record.get("input");
    if truthy(packed) || !truthy(input) {
        return packed.cloned();
    }
    let reading = |key: &str| reading_of(session.and_then(|session| session.get("dSubmit")), key).or_else(|| reading_of(session.and_then(|session| session.get("d")), key));
    let collectors: LegacyCollectors = legacy_collectors(input.unwrap_or(&Value::Null), LegacyReadings { p: reading("ci"), n: reading("pf") });
    let points = |points: Vec<Map<String, Value>>| Value::Array(points.into_iter().map(Value::Object).collect());
    let mut out: Map<String, Value> = Map::new();
    out.insert("c1".to_string(), points(collectors.collector1));
    out.insert("c2".to_string(), points(collectors.collector2));
    out.insert("c3".to_string(), points(collectors.collector3));
    out.insert("c4".to_string(), points(collectors.collector4));
    let device: Value = record.get("deviceCapability").filter(|device| !device.is_null()).cloned().unwrap_or_else(|| Value::from("unknown"));
    out.insert("d".to_string(), device);
    Some(Value::Object(out))
}

/// storedBehaviour.unit.test.ts.
#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn batch() -> Value {
        json!({
            "v": 2,
            "movements": [{ "x": 10, "y": 20, "t": 100, "dx": [5], "dy": [5], "dt": [16], "pk": 0, "sr": 0 }],
            "events": [
                { "x": 15, "y": 25, "t": 120, "e": "touchstart", "tc": 1, "pt": 1 },
                { "x": 15, "y": 25, "t": 130, "e": "mousedown0", "b": 0 },
                { "x": 15, "y": 25, "t": 180, "e": "mouseup0", "b": 0 },
            ],
        })
    }

    fn object(value: Value) -> Map<String, Value> {
        value.as_object().cloned().expect("an object")
    }

    #[test]
    fn returns_stored_c1_c4_as_they_are() {
        let stored: Value = json!({ "c1": [], "c2": [], "c3": [], "d": "desktop" });
        let record: Map<String, Value> = object(json!({ "behavioralDataPacked": stored, "input": batch() }));
        assert_eq!(stored_behaviour(&record, None), Some(stored));
    }

    #[test]
    fn works_c1_c4_out_from_a_stored_batch_with_the_readings_sent_at_submit() {
        let record: Map<String, Value> = object(json!({ "input": batch(), "deviceCapability": "mobile" }));
        let session: Map<String, Value> = object(json!({ "d": { "ci": 1 }, "dSubmit": { "ci": 7 } }));
        let behaviour: Value = stored_behaviour(&record, Some(&session)).expect("behaviour");
        assert_eq!(behaviour["d"], json!("mobile"));
        assert_eq!(behaviour["c1"].as_array().map(Vec::len), Some(2));
        assert_eq!(behaviour["c2"].as_array().map(Vec::len), Some(1));
        assert_eq!(behaviour["c3"][0]["eventType"], json!("mousedown"));
        assert_eq!(behaviour["c3"][0]["timestamp"], json!(130));
        assert_eq!(behaviour["c3"][1]["eventType"], json!("mouseup"));
        assert_eq!(behaviour["c3"][1]["timestamp"], json!(180));
        assert_eq!(behaviour["c3"][1]["p"], json!(7));
    }

    #[test]
    fn has_nothing_for_a_solve_that_stored_neither() {
        assert_eq!(stored_behaviour(&Map::new(), None), None);
    }
}
