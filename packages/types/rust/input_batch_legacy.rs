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

//! inputBatchLegacy.ts: the c1–c4 behavioural streams worked out from an input batch, for code
//! that reads c1–c4, since records that store a batch no longer store them. The batch is read as
//! stored, without validation, so a field it lacks is left out of the points as the TS leaves
//! out an `undefined` one.

use serde_json::{Map, Number, Value};
use std::collections::HashMap;

/// `LEGACY_LIMITS`: the old trackers' buffer sizes.
pub const LEGACY_MOVES: usize = 1000;
pub const LEGACY_TOUCHES: usize = 500;
pub const LEGACY_PRESSES: usize = 200;
pub const LEGACY_SCROLLS: usize = 500;

/// `POINTER_KIND_*`.
pub const POINTER_KIND_MOUSE: f64 = 0.0;
pub const POINTER_KIND_TOUCH: f64 = 1.0;
pub const POINTER_KIND_SCROLL: f64 = 2.0;

/// `MODIFIER_*`: the `m` bits.
pub const MODIFIER_ALT: i32 = 1;
pub const MODIFIER_CTRL: i32 = 2;
pub const MODIFIER_SHIFT: i32 = 8;

/// `LegacyReadings`: what the detector puts on the latest c1–c3 point.
#[derive(Debug, Clone, Copy, Default, PartialEq)]
pub struct LegacyReadings {
    /// On the latest press, else touch, else move.
    pub p: Option<f64>,
    /// On the latest press.
    pub n: Option<f64>,
}

/// `LegacyCollectors`.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct LegacyCollectors {
    pub collector1: Vec<Map<String, Value>>,
    pub collector2: Vec<Map<String, Value>>,
    pub collector3: Vec<Map<String, Value>>,
    pub collector4: Vec<Map<String, Value>>,
}

/// A computed number as `JSON.stringify` writes it: integral values without a fraction, a
/// non-finite one as `null`.
fn number(value: f64) -> Value {
    if value.fract() == 0.0 && value.abs() < 9_007_199_254_740_992.0 {
        return Value::Number(Number::from(value as i64));
    }
    Number::from_f64(value).map_or(Value::Null, Value::Number)
}

/// `a.b` as a number; anything else reads as `NaN`, as JS arithmetic reads it.
fn numeric(record: &Value, key: &str) -> f64 {
    record.get(key).and_then(Value::as_f64).unwrap_or(f64::NAN)
}

/// `{ [key]: record[key] }` with `undefined` left out.
fn copy(point: &mut Map<String, Value>, key: &str, record: &Value, from: &str) {
    if let Some(value) = record.get(from) {
        point.insert(key.to_string(), value.clone());
    }
}

/// `PathPoint`: a path's point, whole pixels and epoch ms.
#[derive(Debug, Clone)]
struct PathPoint {
    x: Option<Value>,
    y: Option<Value>,
    t: Option<Value>,
}

fn records(batch: &Value, key: &str) -> Vec<Value> {
    batch.get(key).and_then(Value::as_array).cloned().unwrap_or_default()
}

/// `decodePath`.
fn decode_path(path: &Value) -> Vec<PathPoint> {
    let field = |key: &str| path.get(key).cloned();
    let deltas = |key: &str| -> Vec<f64> { path.get(key).and_then(Value::as_array).map(|items| items.iter().map(|item| item.as_f64().unwrap_or(f64::NAN)).collect()).unwrap_or_default() };
    let (dx, dy, dt) = (deltas("dx"), deltas("dy"), deltas("dt"));
    let mut points: Vec<PathPoint> = vec![PathPoint { x: field("x"), y: field("y"), t: field("t") }];
    let (mut x, mut y, mut t) = (numeric(path, "x"), numeric(path, "y"), numeric(path, "t"));
    for i in 0..dx.len().min(dy.len()).min(dt.len()) {
        x += dx[i];
        y += dy[i];
        t += dt[i];
        points.push(PathPoint { x: Some(number(x)), y: Some(number(y)), t: Some(number(t)) });
    }
    points
}

fn time_of(value: Option<&Value>) -> f64 {
    value.and_then(Value::as_f64).unwrap_or(f64::NAN)
}

/// `a - b` as a comparator: `NaN` reads as equal, as `Array.prototype.sort` treats it.
fn by(a: f64, b: f64) -> std::cmp::Ordering {
    a.partial_cmp(&b).unwrap_or(std::cmp::Ordering::Equal)
}

/// `pathPoints`: the points of every path of a pointer kind, by time.
fn path_points(batch: &Value, pointer_kind: f64) -> Vec<PathPoint> {
    let mut points: Vec<PathPoint> = records(batch, "movements")
        .iter()
        .filter(|path| path.get("pk").and_then(Value::as_f64) == Some(pointer_kind))
        .flat_map(decode_path)
        .collect();
    points.sort_by(|a, b| by(time_of(a.t.as_ref()), time_of(b.t.as_ref())));
    points
}

fn position(point: PathPoint) -> Map<String, Value> {
    [("x", point.x), ("y", point.y), ("timestamp", point.t)].into_iter().filter_map(|(key, value)| value.map(|value| (key.to_string(), value))).collect()
}

/// `splitButton`: `mousedown0` → (`mousedown`, `0`).
fn split_button(name: &str) -> (&str, &str) {
    let end: usize = name.trim_end_matches(|c: char| c.is_ascii_digit()).len();
    (&name[..end], &name[end..])
}

/// `PRESS_TYPES[splitButton(name)[0]]`.
fn press_type(name: &str) -> Option<&'static str> {
    match split_button(name).0 {
        "mousedown" => Some("mousedown"),
        "mouseup" => Some("mouseup"),
        "click" => Some("click"),
        "dblclick" => Some("dblclick"),
        "contextmenu" => Some("contextmenu"),
        _ => None,
    }
}

/// `TOUCH_TYPES[name]`.
fn touch_type(name: &str) -> Option<&'static str> {
    match name {
        "touchstart" => Some("touchstart"),
        "touchend" => Some("touchend"),
        "touchcancel" => Some("touchcancel"),
        _ => None,
    }
}

/// JS `ToInt32` of a number, for the modifier bits.
fn to_int32(value: f64) -> i32 {
    if !value.is_finite() {
        return 0;
    }
    (value.trunc().rem_euclid(4_294_967_296.0) as u32) as i32
}

fn truthy_string(value: Option<&Value>) -> Option<String> {
    value.and_then(Value::as_str).filter(|text| !text.is_empty()).map(str::to_string)
}

/// `pressesOf`: presses by time, each with how long the pointer hovered its target first.
fn presses_of(events: &[Value]) -> Vec<Map<String, Value>> {
    let mut sorted: Vec<&Value> = events.iter().collect();
    sorted.sort_by(|a, b| by(numeric(a, "t"), numeric(b, "t")));
    let mut entered_at: HashMap<String, f64> = HashMap::new();
    let mut presses: Vec<Map<String, Value>> = Vec::new();
    for event in sorted {
        let name: &str = event.get("e").and_then(Value::as_str).unwrap_or_default();
        let target: Option<String> = truthy_string(event.get("tgt"));
        if name == "mouseenter" {
            if let Some(target) = &target {
                entered_at.insert(target.clone(), numeric(event, "t"));
                continue;
            }
        }
        if name == "mouseleave" {
            if let Some(target) = &target {
                entered_at.remove(target);
                continue;
            }
        }
        let Some(event_type) = press_type(name) else {
            continue;
        };
        let modifiers: i32 = match event.get("m") {
            Some(Value::Null) | None => 0,
            Some(m) => to_int32(m.as_f64().unwrap_or(f64::NAN)),
        };
        let entered: Option<f64> = target.as_ref().and_then(|target| entered_at.remove(target));
        let mut press: Map<String, Value> = Map::new();
        copy(&mut press, "x", event, "x");
        copy(&mut press, "y", event, "y");
        copy(&mut press, "timestamp", event, "t");
        press.insert("eventType".to_string(), Value::from(event_type));
        let button: Value = match event.get("b") {
            Some(Value::Null) | None => {
                let digits: &str = split_button(name).1;
                number(if digits.is_empty() { 0.0 } else { digits.parse::<f64>().unwrap_or(f64::NAN) })
            }
            Some(button) => button.clone(),
        };
        press.insert("button".to_string(), button);
        copy(&mut press, "targetElement", event, "tgt");
        press.insert("ctrlKey".to_string(), Value::Bool(modifiers & MODIFIER_CTRL != 0));
        press.insert("shiftKey".to_string(), Value::Bool(modifiers & MODIFIER_SHIFT != 0));
        press.insert("altKey".to_string(), Value::Bool(modifiers & MODIFIER_ALT != 0));
        if let Some(entered) = entered {
            press.insert("hoverDuration".to_string(), number(numeric(event, "t") - entered));
        }
        presses.push(press);
    }
    presses
}

/// `touchesOf`: contacts and touch paths, by time.
fn touches_of(batch: &Value) -> Vec<Map<String, Value>> {
    let mut touches: Vec<Map<String, Value>> = Vec::new();
    for event in records(batch, "events") {
        let Some(event_type) = event.get("e").and_then(Value::as_str).and_then(touch_type) else {
            continue;
        };
        let mut contact: Map<String, Value> = Map::new();
        copy(&mut contact, "x", &event, "x");
        copy(&mut contact, "y", &event, "y");
        copy(&mut contact, "timestamp", &event, "t");
        contact.insert("eventType".to_string(), Value::from(event_type));
        contact.insert("touchCount".to_string(), event.get("tc").filter(|count| !count.is_null()).cloned().unwrap_or_else(|| number(0.0)));
        for (key, from) in [("force", "f"), ("touchId", "tid"), ("radiusX", "rx"), ("radiusY", "ry"), ("rotationAngle", "rot")] {
            copy(&mut contact, key, &event, from);
        }
        touches.push(contact);
    }
    for point in path_points(batch, POINTER_KIND_TOUCH) {
        let mut moved: Map<String, Value> = position(point);
        moved.insert("eventType".to_string(), Value::from("touchmove"));
        moved.insert("touchCount".to_string(), number(1.0));
        touches.push(moved);
    }
    touches.sort_by(|a, b| by(time_of(a.get("timestamp")), time_of(b.get("timestamp"))));
    touches
}

/// `latest`: no more than the last `limit`.
fn latest(mut points: Vec<Map<String, Value>>, limit: usize) -> Vec<Map<String, Value>> {
    if points.len() > limit {
        points.drain(..points.len() - limit);
    }
    points
}

/// `withReading`: the reading on the latest point, when there is one and the reading is set.
fn with_reading(mut points: Vec<Map<String, Value>>, key: &str, reading: Option<f64>) -> Vec<Map<String, Value>> {
    let Some(reading) = reading.filter(|reading| *reading != 0.0 && !reading.is_nan()) else {
        return points;
    };
    if let Some(last) = points.last_mut() {
        last.insert(key.to_string(), number(reading));
    }
    points
}

/// `legacyCollectors`.
pub fn legacy_collectors(batch: &Value, readings: LegacyReadings) -> LegacyCollectors {
    let moves: Vec<Map<String, Value>> = latest(path_points(batch, POINTER_KIND_MOUSE).into_iter().map(position).collect(), LEGACY_MOVES);
    let touches: Vec<Map<String, Value>> = latest(touches_of(batch), LEGACY_TOUCHES);
    let presses: Vec<Map<String, Value>> = latest(presses_of(&records(batch, "events")), LEGACY_PRESSES);
    let scrolls: Vec<Map<String, Value>> = latest(path_points(batch, POINTER_KIND_SCROLL).into_iter().map(position).collect(), LEGACY_SCROLLS);
    let pressed: bool = !presses.is_empty();
    let touched: bool = !touches.is_empty();
    LegacyCollectors {
        collector1: if pressed || touched { moves } else { with_reading(moves, "p", readings.p) },
        collector2: if pressed { touches } else { with_reading(touches, "p", readings.p) },
        collector3: with_reading(with_reading(presses, "p", readings.p), "n", readings.n),
        collector4: scrolls,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    /// inputBatchLegacy.test.ts: "puts the challenge-input reading on the latest press and the
    /// panel field beside it".
    #[test]
    fn puts_the_challenge_input_reading_on_the_latest_press_and_the_panel_field_beside_it() {
        let batch: Value = json!({
            "v": 2,
            "movements": [{ "x": 1, "y": 1, "t": 1, "dx": [1], "dy": [1], "dt": [5], "pk": 0, "sr": 0 }],
            "events": [{ "x": 2, "y": 2, "t": 10, "e": "mousedown0", "b": 0 }, { "x": 2, "y": 2, "t": 20, "e": "mouseup0", "b": 0 }],
        });
        let collectors: LegacyCollectors = legacy_collectors(&batch, LegacyReadings { p: Some(7.0), n: Some(3.0) });
        assert!(collectors.collector1.iter().all(|point| !point.contains_key("p")));
        assert_eq!(collectors.collector3[1].get("p"), Some(&json!(7)));
        assert_eq!(collectors.collector3[1].get("n"), Some(&json!(3)));
        assert_eq!(collectors.collector3[1].get("eventType"), Some(&json!("mouseup")));
        assert!(!collectors.collector3[0].contains_key("p"));
    }

    /// inputBatchLegacy.test.ts: "keeps no more than the old trackers kept".
    #[test]
    fn keeps_no_more_than_the_old_trackers_kept() {
        let dx: Vec<i32> = vec![1; 128];
        let movements: Vec<Value> = (0..10).map(|i| json!({ "x": 0, "y": 0, "t": i * 1000, "dx": dx, "dy": dx, "dt": dx, "pk": 0, "sr": 0 })).collect();
        let batch: Value = json!({ "v": 2, "movements": movements, "events": [] });
        assert_eq!(legacy_collectors(&batch, LegacyReadings::default()).collector1.len(), 1000);
    }
}
