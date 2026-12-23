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

//! What a detector payload decodes to, as the JS value the TS holds: numbers keep NaN,
//! ±Infinity and -0, which a JSON value would turn into null, and objects keep their key order.

use bson::Bson;
use indexmap::IndexMap;
use prosopo_types_database::number::js_number;
use serde_json::{Map, Value};

/// A decoded JS object, its keys in insertion order.
pub type DecodedObject = IndexMap<String, DecodedValue>;

/// A decoded JS value. `undefined` is an absent key, as the TS's object spread leaves it.
#[derive(Debug, Clone)]
pub enum DecodedValue {
    Null,
    Bool(bool),
    Number(f64),
    String(String),
    Array(Vec<DecodedValue>),
    Object(DecodedObject),
}

/// `Object.is`: NaN is NaN, and 0 is not -0.
fn same_number(a: f64, b: f64) -> bool {
    (a.is_nan() && b.is_nan()) || a.to_bits() == b.to_bits()
}

impl PartialEq for DecodedValue {
    fn eq(&self, other: &Self) -> bool {
        match (self, other) {
            (DecodedValue::Null, DecodedValue::Null) => true,
            (DecodedValue::Bool(a), DecodedValue::Bool(b)) => a == b,
            (DecodedValue::Number(a), DecodedValue::Number(b)) => same_number(*a, *b),
            (DecodedValue::String(a), DecodedValue::String(b)) => a == b,
            (DecodedValue::Array(a), DecodedValue::Array(b)) => a == b,
            (DecodedValue::Object(a), DecodedValue::Object(b)) => a.len() == b.len() && a.iter().zip(b.iter()).all(|(left, right)| left == right),
            _ => false,
        }
    }
}

impl DecodedValue {
    pub fn get(&self, key: &str) -> Option<&DecodedValue> {
        match self {
            DecodedValue::Object(fields) => fields.get(key),
            _ => None,
        }
    }

    pub fn is_null(&self) -> bool {
        matches!(self, DecodedValue::Null)
    }

    /// The number, NaN and ±Infinity included; `None` for anything that is not a number.
    pub fn as_f64(&self) -> Option<f64> {
        match self {
            DecodedValue::Number(number) => Some(*number),
            _ => None,
        }
    }

    pub fn as_str(&self) -> Option<&str> {
        match self {
            DecodedValue::String(text) => Some(text),
            _ => None,
        }
    }

    pub fn as_bool(&self) -> Option<bool> {
        match self {
            DecodedValue::Bool(flag) => Some(*flag),
            _ => None,
        }
    }

    pub fn as_array(&self) -> Option<&Vec<DecodedValue>> {
        match self {
            DecodedValue::Array(items) => Some(items),
            _ => None,
        }
    }

    pub fn as_object(&self) -> Option<&DecodedObject> {
        match self {
            DecodedValue::Object(fields) => Some(fields),
            _ => None,
        }
    }

    /// JS `ToNumber`, as `Date.now() - value` applies it: null is 0, a boolean 0 or 1, text as
    /// `Number(text)` reads it, an array through its joined text, an object NaN.
    pub fn to_js_number(&self) -> f64 {
        match self {
            DecodedValue::Null => 0.0,
            DecodedValue::Bool(flag) => f64::from(u8::from(*flag)),
            DecodedValue::Number(number) => *number,
            DecodedValue::String(text) => prosopo_api_route::schema::string_to_number(text),
            DecodedValue::Array(items) => prosopo_api_route::schema::string_to_number(&items.iter().map(DecodedValue::to_js_string).collect::<Vec<String>>().join(",")),
            DecodedValue::Object(_) => f64::NAN,
        }
    }

    /// JS `String(value)` for what an array's `join` shows of each item.
    fn to_js_string(&self) -> String {
        match self {
            DecodedValue::Null => String::new(),
            DecodedValue::Bool(flag) => flag.to_string(),
            DecodedValue::Number(number) => prosopo_util::number_to_string(*number),
            DecodedValue::String(text) => text.clone(),
            DecodedValue::Array(items) => items.iter().map(DecodedValue::to_js_string).collect::<Vec<String>>().join(","),
            DecodedValue::Object(_) => "[object Object]".to_string(),
        }
    }

    /// As js-bson writes the value: each number as `js_number` stores it, NaN and ±Infinity as
    /// doubles, which is what mongoose stores.
    pub fn to_bson(&self) -> Bson {
        match self {
            DecodedValue::Null => Bson::Null,
            DecodedValue::Bool(flag) => Bson::Boolean(*flag),
            DecodedValue::Number(number) => js_number(*number),
            DecodedValue::String(text) => Bson::String(text.clone()),
            DecodedValue::Array(items) => Bson::Array(items.iter().map(DecodedValue::to_bson).collect()),
            DecodedValue::Object(fields) => Bson::Document(fields.iter().map(|(key, value)| (key.clone(), value.to_bson())).collect()),
        }
    }

    /// As `JSON.stringify` writes the value: NaN and ±Infinity as null, -0 as 0.
    pub fn to_json(&self) -> Value {
        match self {
            DecodedValue::Null => Value::Null,
            DecodedValue::Bool(flag) => Value::Bool(*flag),
            DecodedValue::Number(number) => json_number(*number),
            DecodedValue::String(text) => Value::String(text.clone()),
            DecodedValue::Array(items) => Value::Array(items.iter().map(DecodedValue::to_json).collect()),
            DecodedValue::Object(fields) => Value::Object(object_to_json(fields)),
        }
    }

    /// A JSON value, which holds no NaN or Infinity, as decoded.
    pub fn from_json(value: &Value) -> DecodedValue {
        match value {
            Value::Null => DecodedValue::Null,
            Value::Bool(flag) => DecodedValue::Bool(*flag),
            Value::Number(number) => DecodedValue::Number(number.as_f64().unwrap_or(f64::NAN)),
            Value::String(text) => DecodedValue::String(text.clone()),
            Value::Array(items) => DecodedValue::Array(items.iter().map(DecodedValue::from_json).collect()),
            Value::Object(fields) => DecodedValue::Object(object_from_json(fields)),
        }
    }
}

/// `Object.entries`' order of an object's keys: array indices ascending, then the rest as
/// they were added.
pub fn js_keys(fields: &DecodedObject) -> Vec<&String> {
    let is_index = |key: &str| {
        !key.is_empty() && !(key.len() > 1 && key.starts_with('0')) && key.bytes().all(|b| b.is_ascii_digit()) && key.parse::<u64>().is_ok_and(|n| n < u64::from(u32::MAX))
    };
    let mut indices: Vec<(u64, &String)> = fields.keys().filter(|key| is_index(key)).map(|key| (key.parse::<u64>().unwrap_or(0), key)).collect();
    indices.sort_by_key(|(index, _)| *index);
    indices.into_iter().map(|(_, key)| key).chain(fields.keys().filter(|key| !is_index(key))).collect()
}

/// The largest integer a double holds exactly, past which a whole number stays a double.
const MAX_SAFE_INTEGER: f64 = 9_007_199_254_740_991.0;

/// A number as JSON holds it: a whole one as an integer, as JSON text written by JS reads back;
/// a non-finite one as null.
fn json_number(number: f64) -> Value {
    if number.fract() == 0.0 && number.abs() <= MAX_SAFE_INTEGER {
        return Value::Number(serde_json::Number::from(number as i64));
    }
    serde_json::Number::from_f64(number).map_or(Value::Null, Value::Number)
}

/// [`DecodedValue::to_json`] of an object.
pub fn object_to_json(fields: &DecodedObject) -> Map<String, Value> {
    fields.iter().map(|(key, value)| (key.clone(), value.to_json())).collect()
}

/// [`DecodedValue::from_json`] of an object.
pub fn object_from_json(fields: &Map<String, Value>) -> DecodedObject {
    fields.iter().map(|(key, value)| (key.clone(), DecodedValue::from_json(value))).collect()
}

/// A value a generator recorded of what a decoder gave: JSON, but for a number JSON cannot
/// hold (NaN, ±Infinity, -0), which it writes as `{"$number": "<String(n)>"}`.
pub fn from_recorded_json(value: &Value) -> DecodedValue {
    if let Some(Value::String(number)) = value.as_object().filter(|fields| fields.len() == 1).and_then(|fields| fields.get("$number")) {
        return DecodedValue::Number(match number.as_str() {
            "NaN" => f64::NAN,
            "Infinity" => f64::INFINITY,
            "-Infinity" => f64::NEG_INFINITY,
            "-0" => -0.0,
            other => prosopo_api_route::schema::string_to_number(other),
        });
    }
    match value {
        Value::Array(items) => DecodedValue::Array(items.iter().map(from_recorded_json).collect()),
        Value::Object(fields) => DecodedValue::Object(fields.iter().map(|(key, entry)| (key.clone(), from_recorded_json(entry))).collect()),
        other => DecodedValue::from_json(other),
    }
}

/// [`DecodedValue::to_bson`] of an object.
pub fn object_to_bson(fields: &DecodedObject) -> Bson {
    Bson::Document(fields.iter().map(|(key, value)| (key.clone(), value.to_bson())).collect())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn numbers() -> DecodedValue {
        DecodedValue::Array(vec![
            DecodedValue::Number(f64::NAN),
            DecodedValue::Number(f64::INFINITY),
            DecodedValue::Number(f64::NEG_INFINITY),
            DecodedValue::Number(-0.0),
            DecodedValue::Number(3.0),
            DecodedValue::Number(2.5),
        ])
    }

    #[test]
    fn stores_each_number_as_js_bson_writes_it() {
        let stored: Bson = numbers().to_bson();
        let Bson::Array(items) = stored else { panic!("an array") };
        assert!(matches!(items[0], Bson::Double(value) if value.is_nan()));
        assert_eq!(items[1], Bson::Double(f64::INFINITY));
        assert_eq!(items[2], Bson::Double(f64::NEG_INFINITY));
        assert!(matches!(items[3], Bson::Double(value) if value == 0.0 && value.is_sign_negative()));
        assert_eq!(items[4], Bson::Int32(3));
        assert_eq!(items[5], Bson::Double(2.5));
    }

    #[test]
    fn writes_non_finite_numbers_as_null_as_json_stringify_does() {
        assert_eq!(numbers().to_json(), json!([null, null, null, 0, 3, 2.5]));
    }

    #[test]
    fn compares_numbers_as_object_is_does() {
        assert_eq!(DecodedValue::Number(f64::NAN), DecodedValue::Number(f64::NAN));
        assert_ne!(DecodedValue::Number(0.0), DecodedValue::Number(-0.0));
    }

    #[test]
    fn reads_a_timestamp_as_subtraction_coerces_it() {
        assert_eq!(DecodedValue::Null.to_js_number(), 0.0);
        assert_eq!(DecodedValue::String("100".into()).to_js_number(), 100.0);
        assert!(DecodedValue::String("soon".into()).to_js_number().is_nan());
        assert_eq!(DecodedValue::Array(vec![DecodedValue::Number(7.0)]).to_js_number(), 7.0);
        assert_eq!(DecodedValue::Array(Vec::new()).to_js_number(), 0.0);
        assert!(DecodedValue::Object(DecodedObject::new()).to_js_number().is_nan());
        assert_eq!(DecodedValue::Number(f64::NEG_INFINITY).to_js_number(), f64::NEG_INFINITY);
    }

    /// rust/equivalence/decoded-vectors.json, written by generate-decoded.ts: what js-bson
    /// stores and `JSON.stringify` writes of decoded behavioural points and SIMD readings, and
    /// `timestampTooOld` of every kind of token timestamp.
    #[test]
    fn equivalence_stores_writes_and_ages_decoded_numbers_as_the_ts_does() {
        use base64::Engine;
        let vectors: Value = serde_json::from_str(include_str!("../equivalence/decoded-vectors.json")).expect("vectors parse");
        for case in vectors["stored"].as_array().expect("stored") {
            let name: &str = case["name"].as_str().expect("a name");
            let value: DecodedValue = from_recorded_json(&case["value"]);
            let mut document: bson::Document = bson::Document::new();
            document.insert(name, value.to_bson());
            let bytes: Vec<u8> = bson::serialize_to_vec(&document).expect("serialises");
            assert_eq!(base64::engine::general_purpose::STANDARD.encode(bytes), case["bson"].as_str().expect("bson"), "{name}");
            assert_eq!(prosopo_logger::json_stringify(&value.to_json(), 0), case["json"].as_str().expect("json"), "{name}");
        }
        let now: f64 = vectors["now"].as_f64().expect("a time");
        let cases: &Vec<Value> = vectors["freshness"].as_array().expect("freshness");
        assert!(cases.len() >= 20);
        for case in cases {
            let timestamp: f64 = from_recorded_json(&case["timestamp"]).to_js_number();
            assert_eq!(crate::tasks::detection::timestamp_too_old(now, timestamp), case["tooOld"].as_bool().expect("a verdict"), "{case}");
        }
    }

    #[test]
    fn keeps_the_key_order_it_was_given() {
        let decoded: DecodedValue = DecodedValue::from_json(&json!({ "z": 1, "a": 2 }));
        assert_eq!(decoded.as_object().map(|fields| fields.keys().cloned().collect::<Vec<String>>()), Some(vec!["z".to_string(), "a".to_string()]));
    }
}

/// A path point of `decodePath`, as numbers.
#[derive(Clone, Copy)]
struct Point {
    x: f64,
    y: f64,
    t: f64,
}

fn number_field(value: &DecodedValue, key: &str) -> f64 {
    value.get(key).map_or(f64::NAN, DecodedValue::to_js_number)
}

/// `x.length`: an array's or a string's, NaN for anything else, and V8's `TypeError` for
/// `undefined` or `null`.
fn length(value: Option<&DecodedValue>) -> Result<f64, String> {
    match value {
        None => Err("Cannot read properties of undefined (reading 'length')".to_string()),
        Some(DecodedValue::Null) => Err("Cannot read properties of null (reading 'length')".to_string()),
        Some(DecodedValue::Array(items)) => Ok(items.len() as f64),
        Some(DecodedValue::String(text)) => Ok(text.encode_utf16().count() as f64),
        Some(_) => Ok(f64::NAN),
    }
}

/// `decodePath`: `dx.length`, `dy.length` and `dt.length` read in that order, so a missing one
/// throws, then each step added to the point before.
fn decode_path(path: &DecodedValue) -> Result<Vec<Point>, String> {
    let lengths: [f64; 3] = [length(path.get("dx"))?, length(path.get("dy"))?, length(path.get("dt"))?];
    let steps: f64 = if lengths.iter().any(|length| length.is_nan()) { f64::NAN } else { lengths.iter().copied().fold(f64::INFINITY, f64::min) };
    let delta = |key: &str, i: usize| path.get(key).and_then(DecodedValue::as_array).and_then(|items| items.get(i)).map_or(f64::NAN, DecodedValue::to_js_number);
    let mut points: Vec<Point> = vec![Point { x: number_field(path, "x"), y: number_field(path, "y"), t: number_field(path, "t") }];
    let mut i: usize = 0;
    while (i as f64) < steps {
        let previous: Point = points[points.len() - 1];
        points.push(Point { x: previous.x + delta("dx", i), y: previous.y + delta("dy", i), t: previous.t + delta("dt", i) });
        i += 1;
    }
    Ok(points)
}

/// `repath`: the kept points as a path again, its fields replaced where it has them.
fn repath(points: &[Point], path: &DecodedObject) -> DecodedValue {
    let origin: Point = points[0];
    let scroll: bool = matches!(path.get("pk"), Some(DecodedValue::Number(kind)) if *kind == prosopo_types::input_batch::POINTER_KIND_SCROLL);
    let anchor: Point = if scroll { origin } else { Point { x: 0.0, y: 0.0, t: origin.t } };
    let anchored: Vec<Point> = points.iter().map(|point| Point { x: point.x - anchor.x, y: point.y - anchor.y, t: point.t }).collect();
    let steps = |of: fn(&Point) -> f64| DecodedValue::Array(anchored.windows(2).map(|pair| DecodedValue::Number(of(&pair[1]) - of(&pair[0]))).collect());
    let mut out: DecodedObject = path.clone();
    out.insert("x".to_string(), DecodedValue::Number(anchored[0].x));
    out.insert("y".to_string(), DecodedValue::Number(anchored[0].y));
    out.insert("t".to_string(), DecodedValue::Number(anchored[0].t));
    out.insert("dx".to_string(), steps(|point| point.x));
    out.insert("dy".to_string(), steps(|point| point.y));
    out.insert("dt".to_string(), steps(|point| point.t));
    DecodedValue::Object(out)
}

/// JS truthiness.
fn truthy(value: &DecodedValue) -> bool {
    match value {
        DecodedValue::Null => false,
        DecodedValue::Bool(flag) => *flag,
        DecodedValue::Number(number) => *number != 0.0 && !number.is_nan(),
        DecodedValue::String(text) => !text.is_empty(),
        DecodedValue::Array(_) | DecodedValue::Object(_) => true,
    }
}

/// challengeMarks.ts's `trimBatch`: the part of a batch an earlier submit from the same page
/// did not already send, everything after `from`. A path that crosses `from` keeps its later
/// points; every record kept is the one decoded, untouched. Fails with V8's `TypeError`
/// message where the TS throws: a path without its deltas, `marks` that is not an array, or a
/// mark that is null.
pub fn trim_batch(batch: &DecodedValue) -> Result<DecodedValue, String> {
    let (DecodedValue::Object(fields), Some(from)) = (batch, batch.get("from")) else {
        return Ok(batch.clone());
    };
    let from: f64 = from.to_js_number();
    let records = |key: &str| batch.get(key).and_then(DecodedValue::as_array).cloned().unwrap_or_default();
    let mut movements: Vec<DecodedValue> = Vec::new();
    for path in records("movements") {
        let points: Vec<Point> = decode_path(&path)?;
        let kept: Vec<Point> = points.iter().copied().filter(|point| point.t > from).collect();
        if kept.len() == points.len() {
            movements.push(path);
        } else if !kept.is_empty() {
            match &path {
                DecodedValue::Object(object) => movements.push(repath(&kept, object)),
                _ => movements.push(path),
            }
        }
    }
    let after = |record: &DecodedValue| number_field(record, "t") > from;
    let mut out: DecodedObject = fields.clone();
    out.insert("movements".to_string(), DecodedValue::Array(movements));
    out.insert("events".to_string(), DecodedValue::Array(records("events").into_iter().filter(after).collect()));
    match batch.get("marks") {
        Some(DecodedValue::Array(marks)) => {
            if marks.iter().any(|mark| matches!(mark, DecodedValue::Null)) {
                return Err("Cannot read properties of null (reading 't')".to_string());
            }
            out.insert("marks".to_string(), DecodedValue::Array(marks.iter().filter(|mark| after(mark)).cloned().collect()));
        }
        Some(marks) if truthy(marks) => return Err("batch.marks.filter is not a function".to_string()),
        _ => {}
    }
    Ok(DecodedValue::Object(out))
}
