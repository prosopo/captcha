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

//! procaptcha/challengeMarks.ts: a challenge's input read back out of the page's input batch.
//! A widget marks each challenge it shows (`InputBatch.marks`): when it opened, where its board
//! was, when a puzzle piece was picked up, stepped and let go, and when the answer was sent.
//! The pointer path between those marks is the challenge's trail, so the trail is not sent or
//! stored a second time.
//!
//! The batch is the client's, so a read the TS would make of `null` or `undefined`, a call of
//! a method a value does not have, or a destructuring of a value that cannot be iterated
//! fails here as it throws there, with V8's `TypeError` message, at the same step. Anything
//! else read as a number that is not one is NaN.

use crate::input_batch::POINTER_KIND_SCROLL;
use serde_json::{Map, Value};

/// A `TypeError` the TS throws, by its message.
pub type TypeErrorMessage = String;

type Js<T> = Result<T, TypeErrorMessage>;

/// A trail point: board pixels and epoch (or board-relative) ms.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct TrailPoint {
    pub x: f64,
    pub y: f64,
    pub t: f64,
}

impl TrailPoint {
    /// `{ x, y, t }`, as `JSON.stringify` writes the numbers.
    pub fn to_json(self) -> Value {
        let mut out: Map<String, Value> = Map::new();
        out.insert("x".to_string(), json_number(self.x));
        out.insert("y".to_string(), json_number(self.y));
        out.insert("t".to_string(), json_number(self.t));
        Value::Object(out)
    }
}

fn json_number(value: f64) -> Value {
    if !value.is_finite() {
        return Value::Null;
    }
    if value == value.trunc() && value.abs() < 9_007_199_254_740_992.0 {
        return Value::from(value as i64);
    }
    serde_json::Number::from_f64(value).map_or(Value::Null, Value::Number)
}

/// A property read: `undefined` (an absent key) and `null` throw; an array index or a
/// string's character is read as JS reads it; anything else has no own properties here.
fn read<'a>(value: Option<&'a Value>, key: &str) -> Js<Option<Property<'a>>> {
    match value {
        None => Err(format!("Cannot read properties of undefined (reading '{key}')")),
        Some(Value::Null) => Err(format!("Cannot read properties of null (reading '{key}')")),
        Some(Value::Object(fields)) => Ok(fields.get(key).map(Property::Value)),
        Some(Value::Array(items)) => Ok(match key {
            "length" => Some(Property::Number(items.len() as f64)),
            _ => key.parse::<usize>().ok().and_then(|index| items.get(index)).map(Property::Value),
        }),
        Some(Value::String(text)) => Ok(match key {
            "length" => Some(Property::Number(text.encode_utf16().count() as f64)),
            _ => key.parse::<usize>().ok().and_then(|index| text.chars().nth(index)).map(Property::Char),
        }),
        Some(_) => Ok(None),
    }
}

/// What a read gave: a value of the batch, or a number or character JS made of one.
#[derive(Clone, Copy)]
enum Property<'a> {
    Value(&'a Value),
    Number(f64),
    Char(char),
}

impl<'a> Property<'a> {
    fn value(self) -> Option<&'a Value> {
        match self {
            Property::Value(value) => Some(value),
            _ => None,
        }
    }

    fn number(self) -> f64 {
        match self {
            Property::Value(Value::Number(n)) => n.as_f64().unwrap_or(f64::NAN),
            Property::Value(Value::Null) => 0.0,
            Property::Value(Value::Bool(flag)) => f64::from(u8::from(*flag)),
            Property::Number(n) => n,
            Property::Char(c) => c.to_digit(10).map_or(f64::NAN, f64::from),
            _ => f64::NAN,
        }
    }
}

/// A field of a value that cannot be null or undefined, read as a number.
fn num(value: &Value, key: &str) -> f64 {
    read(Some(value), key).ok().flatten().map_or(f64::NAN, Property::number)
}

fn field<'a>(value: &'a Value, key: &str) -> Option<&'a Value> {
    read(Some(value), key).ok().flatten().and_then(Property::value)
}

fn text<'a>(value: &'a Value, key: &str) -> Option<&'a str> {
    field(value, key).and_then(Value::as_str)
}

/// JS truthiness.
fn truthy(value: Option<&Value>) -> bool {
    match value {
        None | Some(Value::Null) => false,
        Some(Value::Bool(flag)) => *flag,
        Some(Value::Number(n)) => n.as_f64().is_some_and(|n| n != 0.0 && !n.is_nan()),
        Some(Value::String(text)) => !text.is_empty(),
        Some(_) => true,
    }
}

/// `batch.<key>` as an array of records (`isInputBatch` has checked it is one).
fn records<'a>(batch: &'a Value, key: &str) -> &'a [Value] {
    match field(batch, key) {
        Some(Value::Array(items)) => items,
        _ => &[],
    }
}

/// `const [w, h] = board`: an array's or a string's first two items, or V8's `TypeError` for a
/// value that cannot be iterated.
fn destructure_pair(board: &Value) -> Js<[f64; 2]> {
    match board {
        Value::Array(items) => Ok([items.first().map_or(f64::NAN, |item| Property::Value(item).number()), items.get(1).map_or(f64::NAN, |item| Property::Value(item).number())]),
        Value::String(text) => {
            let mut chars = text.chars();
            let mut next = || chars.next().map_or(f64::NAN, |c| Property::Char(c).number());
            Ok([next(), next()])
        }
        Value::Number(n) => Err(format!("number {} is not iterable (cannot read property Symbol(Symbol.iterator))", js_number_text(n.as_f64().unwrap_or(f64::NAN)))),
        Value::Bool(flag) => Err(format!("boolean {flag} is not iterable (cannot read property Symbol(Symbol.iterator))")),
        Value::Null => Err("object null is not iterable (cannot read property Symbol(Symbol.iterator))".to_string()),
        Value::Object(_) => Err("object is not iterable (cannot read property Symbol(Symbol.iterator))".to_string()),
    }
}

fn js_number_text(value: f64) -> String {
    if value == value.trunc() && value.abs() < 1e21 {
        format!("{}", value as i64)
    } else {
        format!("{value}")
    }
}

/// `x[i]` of a value read off a mark, which must not be null or undefined.
fn index(value: Option<&Value>, at: usize) -> Js<f64> {
    Ok(read(value, &at.to_string())?.map_or(f64::NAN, Property::number))
}

/// `decodePath`: a path's points, each step added to the one before. Reads `dx.length`,
/// `dy.length` and `dt.length` in that order, so a missing one throws.
pub fn decode_path(path: &Value) -> Js<Vec<TrailPoint>> {
    let mut points: Vec<TrailPoint> = vec![TrailPoint { x: num(path, "x"), y: num(path, "y"), t: num(path, "t") }];
    let length = |key: &str| -> Js<f64> {
        let deltas: Option<&Value> = field(path, key);
        Ok(read(deltas, "length")?.map_or(f64::NAN, Property::number))
    };
    let lengths: [f64; 3] = [length("dx")?, length("dy")?, length("dt")?];
    let steps: f64 = if lengths.iter().any(|length| length.is_nan()) { f64::NAN } else { lengths.iter().copied().fold(f64::INFINITY, f64::min) };
    let (dx, dy, dt) = (field(path, "dx"), field(path, "dy"), field(path, "dt"));
    let delta = |deltas: Option<&Value>, i: usize| read(deltas, &i.to_string()).ok().flatten().map_or(f64::NAN, Property::number);
    let mut i: usize = 0;
    while (i as f64) < steps {
        let previous: TrailPoint = points[points.len() - 1];
        points.push(TrailPoint { x: previous.x + delta(dx, i), y: previous.y + delta(dy, i), t: previous.t + delta(dt, i) });
        i += 1;
    }
    Ok(points)
}

/// JS's comparator sort by time: stable, a NaN difference reads as equal.
fn sort_by_time(points: &mut [TrailPoint]) {
    points.sort_by(|a, b| {
        let difference: f64 = a.t - b.t;
        if difference < 0.0 {
            std::cmp::Ordering::Less
        } else if difference > 0.0 {
            std::cmp::Ordering::Greater
        } else {
            std::cmp::Ordering::Equal
        }
    });
}

/// `pointerPoints`: every pointer position the page recorded, in time order.
fn pointer_points(batch: &Value) -> Js<Vec<TrailPoint>> {
    let mut points: Vec<TrailPoint> = Vec::new();
    for path in records(batch, "movements").iter().filter(|path| num(path, "pk") != POINTER_KIND_SCROLL) {
        points.extend(decode_path(path)?);
    }
    sort_by_time(&mut points);
    Ok(points)
}

/// `Math.min(Math.max(value, 0), max)`.
fn clamp(value: f64, max: f64) -> f64 {
    if value.is_nan() || max.is_nan() {
        return f64::NAN;
    }
    value.max(0.0).min(max)
}

/// `BoardRect`, read off a value that must not be null or undefined.
#[derive(Debug, Clone, Copy)]
struct Rect {
    x: f64,
    y: f64,
    w: f64,
    h: f64,
}

/// `toBoard(p, rect, [w, h])`: the board is destructured as the call is made, then `rect.x`
/// is read.
fn to_board(point: TrailPoint, rect: Option<&Value>, board: &Value) -> Js<TrailPoint> {
    let [w, h] = destructure_pair(board)?;
    read(rect, "x")?;
    let rect: &Value = rect.unwrap_or(&Value::Null);
    Ok(TrailPoint { x: (point.x - num(rect, "x")) / num(rect, "w") * w, y: (point.y - num(rect, "y")) / num(rect, "h") * h, t: point.t })
}

fn board_to(point: TrailPoint, rect: Rect, board: &Value) -> Js<TrailPoint> {
    let [w, h] = destructure_pair(board)?;
    Ok(TrailPoint { x: (point.x - rect.x) / rect.w * w, y: (point.y - rect.y) / rect.h * h, t: point.t })
}

/// `cid` compared as `===` compares it.
fn same_cid(mark: &Value, cid: &Value) -> bool {
    field(mark, "cid") == Some(cid)
}

fn is(mark: &Value, event: &str) -> bool {
    text(mark, "e") == Some(event)
}

fn time(mark: &Value) -> f64 {
    num(mark, "t")
}

/// `?.t ?? fallback`.
fn time_or(mark: Option<&Value>, fallback: f64) -> f64 {
    match mark.and_then(|mark| field(mark, "t")) {
        None | Some(Value::Null) => fallback,
        Some(_) => mark.map_or(fallback, time),
    }
}

/// `batch.marks ?? []` as `challengeWindow` filters it: an array, or nothing to filter.
fn marks_of(batch: &Value) -> Js<&[Value]> {
    match field(batch, "marks") {
        None | Some(Value::Null) => Ok(&[]),
        Some(Value::Array(items)) => Ok(items),
        Some(_) => Err("marks.filter is not a function".to_string()),
    }
}

/// `Window`: the challenge's id, its last opening, and when its answer was sent (or never).
struct Window<'a> {
    cid: &'a Value,
    open: &'a Value,
    end: f64,
}

/// `challengeWindow`: the challenge `cid` names, or the latest one of kind `ck` that was
/// answered, from its last opening to its answer. Its first filter reads `m.e` of every mark.
fn challenge_window<'a>(marks: &'a [Value], ck: &str, cid: Option<&'a Value>) -> Js<Option<Window<'a>>> {
    for mark in marks {
        read(Some(mark), "e")?;
    }
    let opens: Vec<&Value> = marks.iter().filter(|mark| is(mark, "open") && text(mark, "ck") == Some(ck)).collect();
    let id: &Value = match cid {
        Some(cid) => cid,
        None => {
            let kind_ids: Vec<Option<&Value>> = opens.iter().map(|mark| field(mark, "cid")).collect();
            let Some(submit) = marks.iter().rev().find(|mark| is(mark, "submit") && kind_ids.contains(&field(mark, "cid"))) else {
                return Ok(None);
            };
            match field(submit, "cid") {
                Some(cid) => cid,
                None => return Ok(None),
            }
        }
    };
    let end: f64 = time_or(marks.iter().rev().find(|mark| is(mark, "submit") && same_cid(mark, id)), f64::INFINITY);
    Ok(opens.iter().rev().find(|mark| same_cid(mark, id) && time(mark) <= end).map(|open| Window { cid: id, open, end }))
}

/// `puzzleTrail`: the puzzle piece's trail for one answer, as the widget used to send it:
/// piece positions in board pixels, epoch ms. A drag gives the piece's position at each pointer
/// move from the last pick-up until it was let go; key presses give each position they stepped
/// the piece to.
pub fn puzzle_trail(batch: &Value, cid: Option<&str>) -> Js<Vec<TrailPoint>> {
    let cid: Option<Value> = cid.map(Value::from);
    let marks: &[Value] = marks_of(batch)?;
    let Some(window) = challenge_window(marks, "puzzle", cid.as_ref())? else {
        return Ok(Vec::new());
    };
    let board: Option<&Value> = field(window.open, "board");
    let Some(board) = board.filter(|board| truthy(Some(board))) else {
        return Ok(Vec::new());
    };
    let open_t: f64 = time(window.open);
    let within = |mark: &Value| same_cid(mark, window.cid) && time(mark) >= open_t && time(mark) <= window.end;
    let grab: Option<&Value> = marks.iter().rev().find(|mark| is(mark, "grab") && within(mark));
    let mut steps: Vec<TrailPoint> = Vec::new();
    for mark in marks.iter().filter(|mark| is(mark, "step") && within(mark) && grab.is_none_or(|grab| time(mark) > time(grab))) {
        let piece: Option<&Value> = field(mark, "piece");
        let x: f64 = index(piece, 0)?;
        let y: f64 = index(piece, 1)?;
        steps.push(TrailPoint { x, y, t: time(mark) });
    }
    if !steps.is_empty() {
        return Ok(steps);
    }
    let Some(grab) = grab else {
        return Ok(Vec::new());
    };
    let grab_t: f64 = time(grab);
    let release: f64 = time_or(marks.iter().find(|mark| is(mark, "release") && within(mark) && time(mark) >= grab_t), window.end);
    let mut trail: Vec<TrailPoint> = Vec::new();
    for point in pointer_points(batch)?.into_iter().filter(|point| point.t > grab_t && point.t <= release) {
        let at: TrailPoint = to_board(point, field(grab, "rect"), board)?;
        let offset: Option<&Value> = field(grab, "offset");
        let x: f64 = clamp(at.x - index(offset, 0)?, index(Some(board), 0)?);
        let y: f64 = clamp(at.y - index(offset, 1)?, index(Some(board), 1)?);
        trail.push(TrailPoint { x, y, t: point.t });
    }
    Ok(trail)
}

/// `isRelease`: `event.e.startsWith("mouseup") || RELEASES.has(event.e)`.
fn is_release(event: &Value) -> Js<bool> {
    match read(Some(event), "e")?.map(Property::value) {
        None => Err("Cannot read properties of undefined (reading 'startsWith')".to_string()),
        Some(None) => Err("event.e.startsWith is not a function".to_string()),
        Some(Some(Value::Null)) => Err("Cannot read properties of null (reading 'startsWith')".to_string()),
        Some(Some(Value::String(name))) => Ok(name.starts_with("mouseup") || name == "touchend"),
        Some(Some(_)) => Err("event.e.startsWith is not a function".to_string()),
    }
}

/// `iconOrderTrail`: the icon-order board's trail for one answer, as the widget used to send
/// it: every pointer move and release over the board, in board pixels, timed from when the
/// board last opened or was cleared. A board beside the widget scrolls with the page, so its
/// rect at each point is the open rect moved as far as the panel has moved since.
pub fn icon_order_trail(batch: &Value, cid: Option<&str>) -> Js<Vec<TrailPoint>> {
    let cid: Option<Value> = cid.map(Value::from);
    let Some(window) = challenge_window(marks_of(batch)?, "iconOrder", cid.as_ref())? else {
        return Ok(Vec::new());
    };
    let (opened, board) = (field(window.open, "rect"), field(window.open, "board"));
    let (Some(opened), Some(board)) = (opened.filter(|rect| truthy(Some(rect))), board.filter(|board| truthy(Some(board)))) else {
        return Ok(Vec::new());
    };
    let opened: Rect = Rect { x: num(opened, "x"), y: num(opened, "y"), w: num(opened, "w"), h: num(opened, "h") };
    let events: &[Value] = records(batch, "events");
    let mut moves: Vec<TrailPoint> = events
        .iter()
        .filter(|event| is(event, "layout") && text(event, "tgt") == Some("panel"))
        .map(|event| TrailPoint { x: num(event, "x"), y: num(event, "y"), t: time(event) })
        .collect();
    sort_by_time(&mut moves);
    let panel_at = |t: f64| moves.iter().rev().find(|panel| panel.t <= t).copied();
    let open_t: f64 = time(window.open);
    let base: Option<TrailPoint> = panel_at(open_t);
    let rect_at = |t: f64| match (base, panel_at(t)) {
        (Some(base), Some(now)) => Rect { x: opened.x + now.x - base.x, y: opened.y + now.y - base.y, ..opened },
        _ => opened,
    };
    let mut releases: Vec<TrailPoint> = Vec::new();
    for event in events {
        if is_release(event)? {
            releases.push(TrailPoint { x: num(event, "x"), y: num(event, "y"), t: time(event) });
        }
    }
    let mut trail: Vec<TrailPoint> = Vec::new();
    for point in pointer_points(batch)?.into_iter().chain(releases).filter(|point| point.t >= open_t && point.t <= window.end) {
        let rect: Rect = rect_at(point.t);
        let over: bool = point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
        if over {
            let at: TrailPoint = board_to(point, rect, board)?;
            trail.push(TrailPoint { t: point.t - open_t, ..at });
        }
    }
    sort_by_time(&mut trail);
    Ok(trail)
}

/// interactiveCaptchaManager.ts's `trailInBatch`: the challenge's trail from the batch, or
/// none when the batch does not carry it (a widget or detector from before challenges were
/// marked in the batch).
pub fn trail_in_batch(input: Option<&Value>, challenge: &str, read: fn(&Value, Option<&str>) -> Js<Vec<TrailPoint>>) -> Js<Option<Vec<TrailPoint>>> {
    let trail: Vec<TrailPoint> = match input {
        Some(input) => read(input, Some(challenge))?,
        None => Vec::new(),
    };
    Ok((!trail.is_empty()).then_some(trail))
}

/// A trail as the records and the machines hold it.
pub fn trail_json(trail: &[TrailPoint]) -> Value {
    Value::Array(trail.iter().map(|point| point.to_json()).collect())
}
