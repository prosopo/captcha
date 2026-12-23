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
//! Fields are read as JS reads numbers from them: anything not a number is NaN, so it matches
//! no time window. A mark that is not an object matches nothing.

use crate::input_batch::POINTER_KIND_SCROLL;
use serde_json::{Map, Value};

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

fn num(value: Option<&Value>) -> f64 {
    match value {
        Some(Value::Number(n)) => n.as_f64().unwrap_or(f64::NAN),
        _ => f64::NAN,
    }
}

fn field<'a>(record: &'a Value, key: &str) -> Option<&'a Value> {
    record.as_object().and_then(|record| record.get(key))
}

fn text<'a>(record: &'a Value, key: &str) -> Option<&'a str> {
    field(record, key).and_then(Value::as_str)
}

fn items<'a>(batch: &'a Value, key: &str) -> &'a [Value] {
    match field(batch, key) {
        Some(Value::Array(items)) => items,
        _ => &[],
    }
}

/// `[x, y]` read off a mark.
fn pair(value: Option<&Value>) -> Option<[f64; 2]> {
    match value {
        Some(Value::Array(items)) => Some([num(items.first()), num(items.get(1))]),
        _ => None,
    }
}

/// `BoardRect`.
#[derive(Debug, Clone, Copy)]
struct Rect {
    x: f64,
    y: f64,
    w: f64,
    h: f64,
}

fn rect(value: Option<&Value>) -> Option<Rect> {
    let value: &Value = value.filter(|value| value.is_object())?;
    Some(Rect { x: num(field(value, "x")), y: num(field(value, "y")), w: num(field(value, "w")), h: num(field(value, "h")) })
}

/// `cid` compared as `===` compares it: only a string matches a string.
fn same_cid(mark: &Value, cid: &Value) -> bool {
    field(mark, "cid") == Some(cid)
}

fn is(mark: &Value, event: &str) -> bool {
    text(mark, "e") == Some(event)
}

fn time(mark: &Value) -> f64 {
    num(field(mark, "t"))
}

/// `decodePath`: a path's points, each step added to the one before.
fn decode_path(path: &Value) -> Vec<TrailPoint> {
    let mut points: Vec<TrailPoint> = vec![TrailPoint { x: num(field(path, "x")), y: num(field(path, "y")), t: num(field(path, "t")) }];
    let (dx, dy, dt) = (items(path, "dx"), items(path, "dy"), items(path, "dt"));
    for i in 0..dx.len().min(dy.len()).min(dt.len()) {
        let previous: TrailPoint = points[points.len() - 1];
        points.push(TrailPoint { x: previous.x + num(dx.get(i)), y: previous.y + num(dy.get(i)), t: previous.t + num(dt.get(i)) });
    }
    points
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
fn pointer_points(batch: &Value) -> Vec<TrailPoint> {
    let mut points: Vec<TrailPoint> = items(batch, "movements")
        .iter()
        .filter(|path| num(field(path, "pk")) != POINTER_KIND_SCROLL)
        .flat_map(decode_path)
        .collect();
    sort_by_time(&mut points);
    points
}

/// `Math.min(Math.max(value, 0), max)`.
fn clamp(value: f64, max: f64) -> f64 {
    if value.is_nan() || max.is_nan() {
        return f64::NAN;
    }
    value.max(0.0).min(max)
}

fn to_board(point: TrailPoint, rect: Rect, [w, h]: [f64; 2]) -> TrailPoint {
    TrailPoint { x: (point.x - rect.x) / rect.w * w, y: (point.y - rect.y) / rect.h * h, t: point.t }
}

/// `Window`: the challenge's id, its last opening, and when its answer was sent (or never).
struct Window<'a> {
    cid: &'a Value,
    open: &'a Value,
    end: f64,
}

/// `challengeWindow`: the challenge `cid` names, or the latest one of kind `ck` that was
/// answered, from its last opening to its answer.
fn challenge_window<'a>(marks: &'a [Value], ck: &str, cid: Option<&'a Value>) -> Option<Window<'a>> {
    let opens: Vec<&Value> = marks.iter().filter(|mark| is(mark, "open") && text(mark, "ck") == Some(ck)).collect();
    let id: &Value = match cid {
        Some(cid) => cid,
        None => {
            let kind_ids: Vec<&Value> = opens.iter().filter_map(|mark| field(mark, "cid")).collect();
            let submit: &Value = marks.iter().rev().find(|mark| is(mark, "submit") && field(mark, "cid").is_some_and(|cid| kind_ids.contains(&cid)))?;
            field(submit, "cid")?
        }
    };
    let end: f64 = match marks.iter().rev().find(|mark| is(mark, "submit") && same_cid(mark, id)) {
        Some(submit) => match field(submit, "t") {
            None | Some(Value::Null) => f64::INFINITY,
            Some(_) => time(submit),
        },
        None => f64::INFINITY,
    };
    let open: &Value = opens.iter().rev().find(|mark| same_cid(mark, id) && time(mark) <= end)?;
    Some(Window { cid: id, open, end })
}

/// `puzzleTrail`: the puzzle piece's trail for one answer, as the widget used to send it:
/// piece positions in board pixels, epoch ms. A drag gives the piece's position at each pointer
/// move from the last pick-up until it was let go; key presses give each position they stepped
/// the piece to.
pub fn puzzle_trail(batch: &Value, cid: Option<&str>) -> Vec<TrailPoint> {
    let cid: Option<Value> = cid.map(Value::from);
    let marks: &[Value] = items(batch, "marks");
    let Some(window) = challenge_window(marks, "puzzle", cid.as_ref()) else {
        return Vec::new();
    };
    let Some(board) = pair(field(window.open, "board")) else {
        return Vec::new();
    };
    let open_t: f64 = time(window.open);
    let within = |mark: &Value| same_cid(mark, window.cid) && time(mark) >= open_t && time(mark) <= window.end;
    let grab: Option<&Value> = marks.iter().rev().find(|mark| is(mark, "grab") && within(mark));
    let steps: Vec<TrailPoint> = marks
        .iter()
        .filter(|mark| is(mark, "step") && within(mark) && grab.is_none_or(|grab| time(mark) > time(grab)))
        .map(|mark| {
            let [x, y] = pair(field(mark, "piece")).unwrap_or([f64::NAN, f64::NAN]);
            TrailPoint { x, y, t: time(mark) }
        })
        .collect();
    if !steps.is_empty() {
        return steps;
    }
    let Some(grab) = grab else {
        return Vec::new();
    };
    let grab_t: f64 = time(grab);
    let release: f64 = match marks.iter().find(|mark| is(mark, "release") && within(mark) && time(mark) >= grab_t) {
        Some(release) => match field(release, "t") {
            None | Some(Value::Null) => window.end,
            Some(_) => time(release),
        },
        None => window.end,
    };
    let (Some(grab_rect), offset) = (rect(field(grab, "rect")), pair(field(grab, "offset")).unwrap_or([f64::NAN, f64::NAN])) else {
        return Vec::new();
    };
    pointer_points(batch)
        .into_iter()
        .filter(|point| point.t > grab_t && point.t <= release)
        .map(|point| {
            let at: TrailPoint = to_board(point, grab_rect, board);
            TrailPoint { x: clamp(at.x - offset[0], board[0]), y: clamp(at.y - offset[1], board[1]), t: point.t }
        })
        .collect()
}

/// `isRelease`.
fn is_release(event: &Value) -> bool {
    text(event, "e").is_some_and(|name| name.starts_with("mouseup") || name == "touchend")
}

/// `iconOrderTrail`: the icon-order board's trail for one answer, as the widget used to send
/// it: every pointer move and release over the board, in board pixels, timed from when the
/// board last opened or was cleared. A board beside the widget scrolls with the page, so its
/// rect at each point is the open rect moved as far as the panel has moved since.
pub fn icon_order_trail(batch: &Value, cid: Option<&str>) -> Vec<TrailPoint> {
    let cid: Option<Value> = cid.map(Value::from);
    let Some(window) = challenge_window(items(batch, "marks"), "iconOrder", cid.as_ref()) else {
        return Vec::new();
    };
    let (Some(opened), Some(board)) = (rect(field(window.open, "rect")), pair(field(window.open, "board"))) else {
        return Vec::new();
    };
    let events: &[Value] = items(batch, "events");
    let mut moves: Vec<TrailPoint> = events
        .iter()
        .filter(|event| is(event, "layout") && text(event, "tgt") == Some("panel"))
        .map(|event| TrailPoint { x: num(field(event, "x")), y: num(field(event, "y")), t: time(event) })
        .collect();
    sort_by_time(&mut moves);
    let panel_at = |t: f64| moves.iter().rev().find(|panel| panel.t <= t).copied();
    let open_t: f64 = time(window.open);
    let base: Option<TrailPoint> = panel_at(open_t);
    let rect_at = |t: f64| match (base, panel_at(t)) {
        (Some(base), Some(now)) => Rect { x: opened.x + now.x - base.x, y: opened.y + now.y - base.y, ..opened },
        _ => opened,
    };
    let releases = events.iter().filter(|event| is_release(event)).map(|event| TrailPoint { x: num(field(event, "x")), y: num(field(event, "y")), t: time(event) });
    let mut trail: Vec<TrailPoint> = pointer_points(batch)
        .into_iter()
        .chain(releases)
        .filter(|point| point.t >= open_t && point.t <= window.end)
        .filter_map(|point| {
            let rect: Rect = rect_at(point.t);
            let over: bool = point.x >= rect.x && point.x <= rect.x + rect.w && point.y >= rect.y && point.y <= rect.y + rect.h;
            over.then(|| {
                let at: TrailPoint = to_board(point, rect, board);
                TrailPoint { t: point.t - open_t, ..at }
            })
        })
        .collect();
    sort_by_time(&mut trail);
    trail
}

/// interactiveCaptchaManager.ts's `trailInBatch`: the challenge's trail from the batch, or
/// none when the batch does not carry it (a widget or detector from before challenges were
/// marked in the batch).
pub fn trail_in_batch(input: Option<&Value>, challenge: &str, read: fn(&Value, Option<&str>) -> Vec<TrailPoint>) -> Option<Vec<TrailPoint>> {
    let trail: Vec<TrailPoint> = input.map(|input| read(input, Some(challenge))).unwrap_or_default();
    (!trail.is_empty()).then_some(trail)
}

/// A trail as the records and the machines hold it.
pub fn trail_json(trail: &[TrailPoint]) -> Value {
    Value::Array(trail.iter().map(|point| point.to_json()).collect())
}
