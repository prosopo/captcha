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

//! procaptcha/inputBatch.ts and inputBatchLegacy.ts: one session's input as a batch, and the
//! c1–c4 streams rebuilt from it for code that still reads them.
//!
//! A stored batch is checked only for its version and its two arrays of records, never point
//! by point, so the batch is handled as JSON: a field the TS copies is copied as stored, and
//! a field it leaves out when `undefined` is left out when absent.

use serde_json::{Map, Value};
use std::collections::HashMap;

pub const INPUT_BATCH_VERSION: u8 = 2;

pub const POINTER_KIND_MOUSE: f64 = 0.0;
pub const POINTER_KIND_TOUCH: f64 = 1.0;
pub const POINTER_KIND_SCROLL: f64 = 2.0;
/// `pt` of a pen. Mouse and touch share the pointer-kind numbers.
pub const POINTER_TYPE_PEN: f64 = 3.0;

pub const MODIFIER_ALT: i32 = 1;
pub const MODIFIER_CTRL: i32 = 2;
pub const MODIFIER_META: i32 = 4;
pub const MODIFIER_SHIFT: i32 = 8;

/// `LEGACY_LIMITS`: the old trackers' buffer sizes.
pub struct LegacyLimits;

impl LegacyLimits {
    pub const MOVES: usize = 1000;
    pub const TOUCHES: usize = 500;
    pub const PRESSES: usize = 200;
    pub const SCROLLS: usize = 500;
}

fn is_record_array(value: Option<&Value>) -> bool {
    match value {
        Some(Value::Array(items)) => items
            .iter()
            .all(|item| matches!(item, Value::Object(_) | Value::Array(_))),
        _ => false,
    }
}

/// `isInputBatch`: the version and the two arrays of records.
pub fn is_input_batch(value: &Value) -> bool {
    match value {
        Value::Object(batch) => {
            batch.get("v").and_then(Value::as_f64) == Some(f64::from(INPUT_BATCH_VERSION))
                && is_record_array(batch.get("movements"))
                && is_record_array(batch.get("events"))
        }
        _ => false,
    }
}

/// A JS number as `JSON.stringify` writes it: NaN and the infinities as `null`, `-0` as `0`.
fn number(value: f64) -> Value {
    if !value.is_finite() {
        return Value::Null;
    }
    if value == value.trunc() && value.abs() < 9_007_199_254_740_992.0 {
        return Value::from(value as i64);
    }
    serde_json::Number::from_f64(value).map_or(Value::Null, Value::Number)
}

/// A field read as a JS number would be in arithmetic. Only numbers are expected; anything
/// else gives NaN rather than JS's coercion.
fn numeric(value: Option<&Value>) -> f64 {
    match value {
        Some(Value::Number(n)) => n.as_f64().unwrap_or(f64::NAN),
        Some(Value::Null) => 0.0,
        Some(Value::Bool(flag)) => f64::from(u8::from(*flag)),
        _ => f64::NAN,
    }
}

/// `ToInt32`.
fn to_int32(value: f64) -> i32 {
    if !value.is_finite() {
        return 0;
    }
    let wrapped: f64 = value.trunc().rem_euclid(4_294_967_296.0);
    (if wrapped >= 2_147_483_648.0 { wrapped - 4_294_967_296.0 } else { wrapped }) as i32
}

/// A point of a decoded path: the first as stored, the rest worked out from it.
#[derive(Debug, Clone)]
struct PathPoint {
    x: Option<Value>,
    y: Option<Value>,
    t: Option<Value>,
}

impl PathPoint {
    fn time(&self) -> f64 {
        numeric(self.t.as_ref())
    }
}

fn deltas<'a>(path: &'a Map<String, Value>, key: &str) -> &'a [Value] {
    match path.get(key) {
        Some(Value::Array(values)) => values,
        _ => &[],
    }
}

/// `decodePath`: a path's points, whole pixels and epoch ms.
fn decode_path(path: &Map<String, Value>) -> Vec<PathPoint> {
    let mut points: Vec<PathPoint> = vec![PathPoint {
        x: path.get("x").cloned(),
        y: path.get("y").cloned(),
        t: path.get("t").cloned(),
    }];
    let (dx, dy, dt) = (deltas(path, "dx"), deltas(path, "dy"), deltas(path, "dt"));
    let steps: usize = dx.len().min(dy.len()).min(dt.len());
    for i in 0..steps {
        let previous: &PathPoint = &points[points.len() - 1];
        let next: PathPoint = PathPoint {
            x: Some(number(numeric(previous.x.as_ref()) + numeric(dx.get(i)))),
            y: Some(number(numeric(previous.y.as_ref()) + numeric(dy.get(i)))),
            t: Some(number(previous.time() + numeric(dt.get(i)))),
        };
        points.push(next);
    }
    points
}

/// `decodePath` for callers: each point as `{ x, y, t }`.
pub fn decode_path_json(path: &Map<String, Value>) -> Vec<Value> {
    decode_path(path)
        .into_iter()
        .map(|point| {
            let mut out: Map<String, Value> = Map::new();
            put(&mut out, "x", point.x);
            put(&mut out, "y", point.y);
            put(&mut out, "t", point.t);
            Value::Object(out)
        })
        .collect()
}

fn put(out: &mut Map<String, Value>, key: &str, value: Option<Value>) {
    if let Some(value) = value {
        out.insert(key.to_string(), value);
    }
}

fn records<'a>(batch: &'a Value, key: &str) -> Vec<&'a Map<String, Value>> {
    match batch.get(key) {
        Some(Value::Array(items)) => items.iter().filter_map(Value::as_object).collect(),
        _ => Vec::new(),
    }
}

/// JS's comparator sort: stable, with a NaN difference read as equal.
fn sort_by_time<T>(items: &mut [T], time: impl Fn(&T) -> f64) {
    items.sort_by(|a, b| {
        let difference: f64 = time(a) - time(b);
        if difference < 0.0 {
            std::cmp::Ordering::Less
        } else if difference > 0.0 {
            std::cmp::Ordering::Greater
        } else {
            std::cmp::Ordering::Equal
        }
    });
}

fn path_points(batch: &Value, pointer_kind: f64) -> Vec<PathPoint> {
    let mut points: Vec<PathPoint> = records(batch, "movements")
        .into_iter()
        .filter(|path| path.get("pk").and_then(Value::as_f64) == Some(pointer_kind))
        .flat_map(decode_path)
        .collect();
    sort_by_time(&mut points, PathPoint::time);
    points
}

fn latest<T>(mut points: Vec<T>, limit: usize) -> Vec<T> {
    if points.len() > limit {
        points.drain(..points.len() - limit);
    }
    points
}

/// What looking a name up in one of the TS's object literals gives when the name is not one
/// of its own keys but an `Object.prototype` member: a function, which JSON leaves out, or,
/// for `__proto__`, the prototype itself, which it writes as `{}`.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Lookup {
    Own(&'static str),
    Inherited(Option<()>),
}

const PROTOTYPE_FUNCTIONS: [&str; 11] = [
    "constructor",
    "__defineGetter__",
    "__defineSetter__",
    "hasOwnProperty",
    "__lookupGetter__",
    "__lookupSetter__",
    "isPrototypeOf",
    "propertyIsEnumerable",
    "toString",
    "valueOf",
    "toLocaleString",
];

fn lookup(table: &[&'static str], name: &str) -> Option<Lookup> {
    if let Some(own) = table.iter().find(|entry| **entry == name) {
        return Some(Lookup::Own(own));
    }
    if name == "__proto__" {
        return Some(Lookup::Inherited(Some(())));
    }
    PROTOTYPE_FUNCTIONS
        .contains(&name)
        .then_some(Lookup::Inherited(None))
}

fn event_type_value(found: Lookup) -> Option<Value> {
    match found {
        Lookup::Own(name) => Some(Value::from(name)),
        Lookup::Inherited(Some(())) => Some(Value::Object(Map::new())),
        Lookup::Inherited(None) => None,
    }
}

const PRESS_TYPES: [&str; 5] = ["mousedown", "mouseup", "click", "dblclick", "contextmenu"];
const TOUCH_TYPES: [&str; 3] = ["touchstart", "touchend", "touchcancel"];

/// `splitButton`: `mousedown0` is `("mousedown", "0")`.
fn split_button(name: &str) -> (&str, &str) {
    let units: Vec<u16> = name.encode_utf16().collect();
    let mut end: usize = units.len();
    while end > 0 && (48..=57).contains(&units[end - 1]) {
        end -= 1;
    }
    let digits: usize = units.len() - end;
    name.split_at(name.len() - digits)
}

fn text<'a>(event: &'a Map<String, Value>, key: &str) -> Option<&'a str> {
    event.get(key).and_then(Value::as_str)
}

/// JS truthiness of a stored `tgt`.
fn truthy(value: Option<&Value>) -> bool {
    match value {
        None | Some(Value::Null) => false,
        Some(Value::Bool(flag)) => *flag,
        Some(Value::Number(n)) => n.as_f64().is_some_and(|n| n != 0.0 && !n.is_nan()),
        Some(Value::String(s)) => !s.is_empty(),
        Some(_) => true,
    }
}

/// A key a `Map` can hold the way JS's `Map` does for the strings and numbers a target is.
fn target_key(value: &Value) -> String {
    match value {
        Value::String(s) => format!("s{s}"),
        other => format!("v{other}"),
    }
}

/// `value ?? fallback`.
fn present(value: Option<&Value>) -> Option<&Value> {
    value.filter(|value| !value.is_null())
}

fn presses_of(events: &[&Map<String, Value>]) -> Vec<Map<String, Value>> {
    let mut sorted: Vec<&Map<String, Value>> = events.to_vec();
    sort_by_time(&mut sorted, |event| numeric(event.get("t")));
    let mut entered_at: HashMap<String, f64> = HashMap::new();
    let mut presses: Vec<Map<String, Value>> = Vec::new();
    for event in sorted {
        let name: &str = text(event, "e").unwrap_or("");
        let target: Option<&Value> = event.get("tgt");
        if name == "mouseenter" && truthy(target) {
            entered_at.insert(target_key(target.expect("truthy")), numeric(event.get("t")));
            continue;
        }
        if name == "mouseleave" && truthy(target) {
            entered_at.remove(&target_key(target.expect("truthy")));
            continue;
        }
        let Some(found) = lookup(&PRESS_TYPES, split_button(name).0) else {
            continue;
        };
        let modifiers: i32 = to_int32(present(event.get("m")).map_or(0.0, |m| numeric(Some(m))));
        let entered: Option<f64> = if truthy(target) {
            let key: String = target_key(target.expect("truthy"));
            let entered: Option<f64> = entered_at.get(&key).copied();
            entered_at.remove(&key);
            entered
        } else {
            None
        };
        let mut press: Map<String, Value> = Map::new();
        put(&mut press, "x", event.get("x").cloned());
        put(&mut press, "y", event.get("y").cloned());
        put(&mut press, "timestamp", event.get("t").cloned());
        put(&mut press, "eventType", event_type_value(found));
        let button: Value = match present(event.get("b")) {
            Some(b) => b.clone(),
            None => {
                let digits: &str = split_button(name).1;
                number(if digits.is_empty() { 0.0 } else { digits.parse::<f64>().unwrap_or(f64::NAN) })
            }
        };
        press.insert("button".to_string(), button);
        put(&mut press, "targetElement", target.cloned());
        press.insert("ctrlKey".to_string(), Value::Bool(modifiers & MODIFIER_CTRL != 0));
        press.insert("shiftKey".to_string(), Value::Bool(modifiers & MODIFIER_SHIFT != 0));
        press.insert("altKey".to_string(), Value::Bool(modifiers & MODIFIER_ALT != 0));
        if let Some(entered) = entered {
            press.insert(
                "hoverDuration".to_string(),
                number(numeric(event.get("t")) - entered),
            );
        }
        presses.push(press);
    }
    presses
}

fn touches_of(batch: &Value) -> Vec<Map<String, Value>> {
    let mut touches: Vec<Map<String, Value>> = Vec::new();
    for event in records(batch, "events") {
        let Some(found) = lookup(&TOUCH_TYPES, text(event, "e").unwrap_or("")) else {
            continue;
        };
        let mut contact: Map<String, Value> = Map::new();
        put(&mut contact, "x", event.get("x").cloned());
        put(&mut contact, "y", event.get("y").cloned());
        put(&mut contact, "timestamp", event.get("t").cloned());
        put(&mut contact, "eventType", event_type_value(found));
        let count: Value = present(event.get("tc")).cloned().unwrap_or(Value::from(0));
        contact.insert("touchCount".to_string(), count);
        for (from, to) in [
            ("f", "force"),
            ("tid", "touchId"),
            ("rx", "radiusX"),
            ("ry", "radiusY"),
            ("rot", "rotationAngle"),
        ] {
            put(&mut contact, to, event.get(from).cloned());
        }
        touches.push(contact);
    }
    for point in path_points(batch, POINTER_KIND_TOUCH) {
        let mut moved: Map<String, Value> = Map::new();
        put(&mut moved, "x", point.x);
        put(&mut moved, "y", point.y);
        put(&mut moved, "timestamp", point.t);
        moved.insert("eventType".to_string(), Value::from("touchmove"));
        moved.insert("touchCount".to_string(), Value::from(1));
        touches.push(moved);
    }
    sort_by_time(&mut touches, |point| numeric(point.get("timestamp")));
    touches
}

fn positions(points: Vec<PathPoint>) -> Vec<Map<String, Value>> {
    points
        .into_iter()
        .map(|point| {
            let mut out: Map<String, Value> = Map::new();
            put(&mut out, "x", point.x);
            put(&mut out, "y", point.y);
            put(&mut out, "timestamp", point.t);
            out
        })
        .collect()
}

/// `withReading`: the reading on the latest point, when there is one and it is truthy.
fn with_reading(
    mut points: Vec<Map<String, Value>>,
    key: &str,
    reading: Option<f64>,
) -> Vec<Map<String, Value>> {
    let Some(reading) = reading.filter(|reading| *reading != 0.0 && !reading.is_nan()) else {
        return points;
    };
    if let Some(last) = points.last_mut() {
        last.insert(key.to_string(), number(reading));
    }
    points
}

/// `LegacyReadings`: the detector's readings for the latest c1–c3 point.
#[derive(Debug, Clone, Copy, Default, PartialEq)]
pub struct LegacyReadings {
    pub p: Option<f64>,
    pub n: Option<f64>,
}

/// `LegacyCollectors`, each point as the TS builds it.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct LegacyCollectors {
    pub collector1: Vec<Map<String, Value>>,
    pub collector2: Vec<Map<String, Value>>,
    pub collector3: Vec<Map<String, Value>>,
    pub collector4: Vec<Map<String, Value>>,
}

/// `legacyCollectors`.
pub fn legacy_collectors(batch: &Value, readings: LegacyReadings) -> LegacyCollectors {
    let moves = latest(
        positions(path_points(batch, POINTER_KIND_MOUSE)),
        LegacyLimits::MOVES,
    );
    let touches = latest(touches_of(batch), LegacyLimits::TOUCHES);
    let presses = latest(presses_of(&records(batch, "events")), LegacyLimits::PRESSES);
    let scrolls = latest(
        positions(path_points(batch, POINTER_KIND_SCROLL)),
        LegacyLimits::SCROLLS,
    );
    let p: Option<f64> = readings.p;
    let pressed: bool = !presses.is_empty();
    LegacyCollectors {
        collector1: if pressed || !touches.is_empty() {
            moves
        } else {
            with_reading(moves, "p", p)
        },
        collector2: if pressed {
            touches
        } else {
            with_reading(touches, "p", p)
        },
        collector3: with_reading(with_reading(presses, "p", p), "n", readings.n),
        collector4: scrolls,
    }
}
