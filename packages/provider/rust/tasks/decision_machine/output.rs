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

//! What a machine returns, as the TS's runner sees it after the worker's structured clone, and
//! the schemas the runner checks it against (`DecisionMachineOutputSchema`,
//! `RoutingMachineOutputSchema`, `z.array(CounterSpecSchema)` and `z.boolean()`).
//!
//! A clone keeps what JSON loses: `undefined`, `NaN` and the infinities. zod's `z.number()`
//! takes an infinity, so a deny with `score: Infinity` stands where JSON would turn it into
//! `null` and fail the deny. The top-level fields are therefore checked here on the cloned
//! value; nested settings objects, whose every number has bounds that refuse a non-finite one,
//! go through the shared zod port.

use prosopo_api_route::schema::Schema;
use prosopo_types::captcha_type::CaptchaType;
use prosopo_types::decision_machine::{counter_spec_schema, CounterCaptchaType, CounterDimension, CounterKind, CounterSpec, CounterWindow, DecisionMachineDecision};
use prosopo_types::settings::{icon_order_settings_schema, puzzle_settings_schema};
use serde_json::{Map, Number, Value};
use std::str::FromStr;

/// A structured-cloned JavaScript value.
#[derive(Debug, Clone, PartialEq)]
pub enum Cloned {
    Undefined,
    Null,
    Bool(bool),
    Number(f64),
    BigInt,
    String(String),
    Array(Vec<Cloned>),
    Object(Vec<(String, Cloned)>),
    /// A `Date`, `Map` or `Set`, each its own type to zod.
    Date,
    Map,
    Set,
}

impl Cloned {
    /// `JSON.parse`'s result, which a wasm machine's output is.
    pub fn from_json(value: &Value) -> Cloned {
        match value {
            Value::Null => Cloned::Null,
            Value::Bool(flag) => Cloned::Bool(*flag),
            Value::Number(number) => Cloned::Number(number.as_f64().unwrap_or(f64::NAN)),
            Value::String(text) => Cloned::String(text.clone()),
            Value::Array(items) => Cloned::Array(items.iter().map(Cloned::from_json).collect()),
            Value::Object(fields) => Cloned::Object(fields.iter().map(|(key, value)| (key.clone(), Cloned::from_json(value))).collect()),
        }
    }

    /// The value as zod's JSON port reads it: `undefined` fields left out, and what JSON cannot
    /// hold as `null`, which every bounded number schema refuses as the TS refuses it.
    pub fn to_json(&self) -> Option<Value> {
        match self {
            Cloned::Undefined => None,
            Cloned::Null | Cloned::BigInt | Cloned::Date | Cloned::Map | Cloned::Set => Some(Value::Null),
            Cloned::Bool(flag) => Some(Value::Bool(*flag)),
            Cloned::Number(number) => Some(json_number(*number)),
            Cloned::String(text) => Some(Value::String(text.clone())),
            Cloned::Array(items) => Some(Value::Array(items.iter().map(|item| item.to_json().unwrap_or(Value::Null)).collect())),
            Cloned::Object(fields) => {
                Some(Value::Object(fields.iter().filter_map(|(key, value)| value.to_json().map(|value| (key.clone(), value))).collect::<Map<String, Value>>()))
            }
        }
    }

    fn field(&self, key: &str) -> &Cloned {
        match self {
            Cloned::Object(fields) => fields.iter().rev().find(|(name, _)| name == key).map_or(&Cloned::Undefined, |(_, value)| value),
            _ => &Cloned::Undefined,
        }
    }
}

/// A number as `JSON.stringify` writes it: a non-finite one is `null`.
pub fn json_number(number: f64) -> Value {
    if number.fract() == 0.0 && number.abs() < 9_007_199_254_740_992.0 {
        return Value::Number(Number::from(number as i64));
    }
    Number::from_f64(number).map_or(Value::Null, Value::Number)
}

/// zod's `nan`, `object`, `date`, ... parsed types collapse to this check for an object.
fn is_object(value: &Cloned) -> bool {
    matches!(value, Cloned::Object(_))
}

fn optional_string(value: &Cloned) -> Result<Option<String>, ()> {
    match value {
        Cloned::Undefined => Ok(None),
        Cloned::String(text) => Ok(Some(text.clone())),
        _ => Err(()),
    }
}

fn optional_number(value: &Cloned, check: impl Fn(f64) -> bool) -> Result<Option<f64>, ()> {
    match value {
        Cloned::Undefined => Ok(None),
        Cloned::Number(number) if !number.is_nan() && check(*number) => Ok(Some(*number)),
        _ => Err(()),
    }
}

/// `z.array(item).max(max)` with `.optional()`.
fn optional_strings(value: &Cloned, max_items: Option<usize>, max_length: Option<usize>) -> Result<Option<Vec<String>>, ()> {
    match value {
        Cloned::Undefined => Ok(None),
        Cloned::Array(items) => {
            let strings: Vec<String> = items
                .iter()
                .map(|item| match item {
                    Cloned::String(text) if max_length.is_none_or(|max| text.encode_utf16().count() <= max) => Ok(text.clone()),
                    _ => Err(()),
                })
                .collect::<Result<_, _>>()?;
            if max_items.is_some_and(|max| strings.len() > max) {
                return Err(());
            }
            Ok(Some(strings))
        }
        _ => Err(()),
    }
}

fn optional_schema(value: &Cloned, schema: &Schema) -> Result<Option<Value>, ()> {
    match value {
        Cloned::Undefined => Ok(None),
        other => match schema.safe_parse(other.to_json().as_ref()) {
            Ok(parsed) => Ok(parsed),
            Err(_) => Err(()),
        },
    }
}

fn is_integer(number: f64) -> bool {
    number.is_finite() && number.fract() == 0.0
}

/// `DecisionMachineOutput`.
#[derive(Debug, Clone, PartialEq)]
pub struct DecisionOutput {
    pub decision: DecisionMachineDecision,
    pub reason: Option<String>,
    pub score: Option<f64>,
    pub tags: Option<Vec<String>>,
    /// Ids of rules that matched while the site had them on `shadow`.
    pub shadow_rules: Option<Vec<String>>,
}

impl DecisionOutput {
    /// `DEFAULT_DECISION`.
    pub fn allow() -> DecisionOutput {
        DecisionOutput { decision: DecisionMachineDecision::Allow, reason: None, score: None, tags: None, shadow_rules: None }
    }

    /// `DecisionMachineOutputSchema.safeParse(value).data`.
    pub fn parse(value: &Cloned) -> Result<DecisionOutput, ()> {
        if !is_object(value) {
            return Err(());
        }
        let decision: DecisionMachineDecision = match value.field("decision") {
            Cloned::String(text) => DecisionMachineDecision::from_str(text).map_err(|_| ())?,
            _ => return Err(()),
        };
        Ok(DecisionOutput {
            decision,
            reason: optional_string(value.field("reason"))?,
            score: optional_number(value.field("score"), |_| true)?,
            tags: optional_strings(value.field("tags"), None, None)?,
            shadow_rules: optional_strings(value.field("shadowRules"), Some(64), Some(128))?,
        })
    }

    /// The output as `JSON.stringify` writes it.
    pub fn to_json(&self) -> Value {
        let mut out: Map<String, Value> = Map::new();
        out.insert("decision".to_string(), Value::String(self.decision.as_str().to_string()));
        if let Some(reason) = &self.reason {
            out.insert("reason".to_string(), Value::String(reason.clone()));
        }
        if let Some(score) = self.score {
            out.insert("score".to_string(), json_number(score));
        }
        if let Some(tags) = &self.tags {
            out.insert("tags".to_string(), Value::from(tags.clone()));
        }
        if let Some(shadow_rules) = &self.shadow_rules {
            out.insert("shadowRules".to_string(), Value::from(shadow_rules.clone()));
        }
        Value::Object(out)
    }
}

/// `RoutingMachineOutput`.
#[derive(Debug, Clone, PartialEq)]
pub struct RoutingOutput {
    pub captcha_type: CaptchaType,
    pub solved_images_count: Option<f64>,
    pub pow_difficulty: Option<f64>,
    pub reason: Option<String>,
    pub puzzle_tolerance: Option<f64>,
    /// `IPuzzleSettings`, as parsed.
    pub puzzle: Option<Value>,
    pub icon_order_tolerance: Option<f64>,
    /// `IIconOrderSettings`, as parsed.
    pub icon_order: Option<Value>,
}

const CONCRETE_CAPTCHA_TYPES: [CaptchaType; 4] = [CaptchaType::Pow, CaptchaType::Image, CaptchaType::Puzzle, CaptchaType::IconOrder];

impl RoutingOutput {
    /// The baseline a router falls back to.
    pub fn baseline(captcha_type: CaptchaType, solved_images_count: Option<f64>, pow_difficulty: Option<f64>) -> RoutingOutput {
        RoutingOutput { captcha_type, solved_images_count, pow_difficulty, reason: None, puzzle_tolerance: None, puzzle: None, icon_order_tolerance: None, icon_order: None }
    }

    /// `RoutingMachineOutputSchema.safeParse(value).data`.
    pub fn parse(value: &Cloned) -> Result<RoutingOutput, ()> {
        if !is_object(value) {
            return Err(());
        }
        let captcha_type: CaptchaType = match value.field("captchaType") {
            Cloned::String(text) => CONCRETE_CAPTCHA_TYPES.into_iter().find(|captcha_type| captcha_type.as_str() == text).ok_or(())?,
            _ => return Err(()),
        };
        Ok(RoutingOutput {
            captcha_type,
            solved_images_count: optional_number(value.field("solvedImagesCount"), |number| is_integer(number) && number > 0.0)?,
            pow_difficulty: optional_number(value.field("powDifficulty"), |number| number > 0.0)?,
            reason: optional_string(value.field("reason"))?,
            puzzle_tolerance: optional_number(value.field("puzzleTolerance"), |number| is_integer(number) && (6.0..=1000.0).contains(&number))?,
            puzzle: optional_schema(value.field("puzzle"), &puzzle_settings_schema())?,
            icon_order_tolerance: optional_number(value.field("iconOrderTolerance"), |number| (0.1..=12.0).contains(&number))?,
            icon_order: optional_schema(value.field("iconOrder"), &icon_order_settings_schema())?,
        })
    }

    /// The output as `JSON.stringify` writes it.
    pub fn to_json(&self) -> Value {
        let mut out: Map<String, Value> = Map::new();
        out.insert("captchaType".to_string(), Value::String(self.captcha_type.as_str().to_string()));
        let numbers = [("solvedImagesCount", self.solved_images_count), ("powDifficulty", self.pow_difficulty)];
        for (key, value) in numbers {
            if let Some(value) = value {
                out.insert(key.to_string(), json_number(value));
            }
        }
        if let Some(reason) = &self.reason {
            out.insert("reason".to_string(), Value::String(reason.clone()));
        }
        if let Some(tolerance) = self.puzzle_tolerance {
            out.insert("puzzleTolerance".to_string(), json_number(tolerance));
        }
        if let Some(puzzle) = &self.puzzle {
            out.insert("puzzle".to_string(), puzzle.clone());
        }
        if let Some(tolerance) = self.icon_order_tolerance {
            out.insert("iconOrderTolerance".to_string(), json_number(tolerance));
        }
        if let Some(icon_order) = &self.icon_order {
            out.insert("iconOrder".to_string(), icon_order.clone());
        }
        Value::Object(out)
    }
}

/// `z.array(CounterSpecSchema).safeParse(value).data`.
pub fn parse_counter_specs(value: &Cloned) -> Result<Vec<CounterSpec>, ()> {
    let Cloned::Array(items) = value else { return Err(()) };
    let schema: Schema = counter_spec_schema();
    items
        .iter()
        .map(|item| {
            let parsed: Value = schema.safe_parse(item.to_json().as_ref()).map_err(|_| ())?.ok_or(())?;
            let text = |key: &str| parsed.get(key).and_then(Value::as_str).ok_or(());
            Ok(CounterSpec {
                kind: CounterKind::from_str(text("kind")?).map_err(|_| ())?,
                captcha_type: match text("captchaType")? {
                    prosopo_types::decision_machine::COUNTER_CAPTCHA_ANY => CounterCaptchaType::Any,
                    other => CounterCaptchaType::Type(CaptchaType::from_str(other).map_err(|_| ())?),
                },
                dimension: CounterDimension::from_str(text("dimension")?).map_err(|_| ())?,
                window: CounterWindow::from_str(text("window")?).map_err(|_| ())?,
            })
        })
        .collect()
}

/// A counter spec as `JSON.stringify` writes the parsed one.
pub fn counter_spec_json(spec: &CounterSpec) -> Value {
    serde_json::json!({
        "kind": spec.kind.as_str(),
        "captchaType": spec.captcha_type.as_str(),
        "dimension": spec.dimension.as_str(),
        "window": spec.window.as_str(),
    })
}

/// `z.boolean().safeParse(value).data`.
pub fn parse_boolean(value: &Cloned) -> Result<bool, ()> {
    match value {
        Cloned::Bool(flag) => Ok(*flag),
        _ => Err(()),
    }
}

/// How deep `JSON.parse` input may nest here; V8 has no such limit, but nothing a schema
/// accepts comes near it.
const MAX_JSON_DEPTH: usize = 5000;

/// `JSON.parse`, which keeps what serde_json refuses: a number too large for an f64 is an
/// infinity, and a lone surrogate escape is kept (here as U+FFFD).
pub fn parse_json(text: &str) -> Result<Cloned, String> {
    let mut parser: JsonParser<'_> = JsonParser { bytes: text.as_bytes(), at: 0 };
    parser.whitespace();
    let value: Cloned = parser.value(0)?;
    parser.whitespace();
    if parser.at != parser.bytes.len() {
        return Err(parser.unexpected());
    }
    Ok(value)
}

struct JsonParser<'a> {
    bytes: &'a [u8],
    at: usize,
}

impl JsonParser<'_> {
    fn unexpected(&self) -> String {
        match self.bytes.get(self.at) {
            Some(_) => format!("SyntaxError: Unexpected token in JSON at position {}", self.at),
            None => "SyntaxError: Unexpected end of JSON input".to_string(),
        }
    }

    fn whitespace(&mut self) {
        while matches!(self.bytes.get(self.at), Some(b' ' | b'\t' | b'\n' | b'\r')) {
            self.at += 1;
        }
    }

    fn literal(&mut self, word: &str, value: Cloned) -> Result<Cloned, String> {
        if self.bytes[self.at..].starts_with(word.as_bytes()) {
            self.at += word.len();
            Ok(value)
        } else {
            Err(self.unexpected())
        }
    }

    fn value(&mut self, depth: usize) -> Result<Cloned, String> {
        if depth > MAX_JSON_DEPTH {
            return Err("RangeError: Maximum call stack size exceeded".to_string());
        }
        match self.bytes.get(self.at) {
            Some(b'{') => self.object(depth),
            Some(b'[') => self.array(depth),
            Some(b'"') => self.string().map(Cloned::String),
            Some(b't') => self.literal("true", Cloned::Bool(true)),
            Some(b'f') => self.literal("false", Cloned::Bool(false)),
            Some(b'n') => self.literal("null", Cloned::Null),
            Some(b'-' | b'0'..=b'9') => self.number(),
            _ => Err(self.unexpected()),
        }
    }

    fn digits(&mut self) -> usize {
        let start: usize = self.at;
        while matches!(self.bytes.get(self.at), Some(b'0'..=b'9')) {
            self.at += 1;
        }
        self.at - start
    }

    fn number(&mut self) -> Result<Cloned, String> {
        let start: usize = self.at;
        if self.bytes.get(self.at) == Some(&b'-') {
            self.at += 1;
        }
        match self.bytes.get(self.at) {
            Some(b'0') => self.at += 1,
            Some(b'1'..=b'9') => {
                self.digits();
            }
            _ => return Err(self.unexpected()),
        }
        if self.bytes.get(self.at) == Some(&b'.') {
            self.at += 1;
            if self.digits() == 0 {
                return Err(self.unexpected());
            }
        }
        if matches!(self.bytes.get(self.at), Some(b'e' | b'E')) {
            self.at += 1;
            if matches!(self.bytes.get(self.at), Some(b'+' | b'-')) {
                self.at += 1;
            }
            if self.digits() == 0 {
                return Err(self.unexpected());
            }
        }
        let literal: &str = std::str::from_utf8(&self.bytes[start..self.at]).map_err(|error| error.to_string())?;
        literal.parse::<f64>().map(Cloned::Number).map_err(|error| error.to_string())
    }

    fn hex4(&mut self) -> Result<u32, String> {
        let digits: &[u8] = self.bytes.get(self.at..self.at + 4).ok_or_else(|| self.unexpected())?;
        let text: &str = std::str::from_utf8(digits).map_err(|_| self.unexpected())?;
        let value: u32 = u32::from_str_radix(text, 16).map_err(|_| self.unexpected())?;
        if !text.bytes().all(|byte| byte.is_ascii_hexdigit()) {
            return Err(self.unexpected());
        }
        self.at += 4;
        Ok(value)
    }

    fn string(&mut self) -> Result<String, String> {
        self.at += 1;
        let mut units: Vec<u16> = Vec::new();
        loop {
            let start: usize = self.at;
            while let Some(&byte) = self.bytes.get(self.at) {
                if byte == b'"' || byte == b'\\' || byte < 0x20 {
                    break;
                }
                self.at += 1;
            }
            let run: &str = std::str::from_utf8(&self.bytes[start..self.at]).map_err(|error| error.to_string())?;
            units.extend(run.encode_utf16());
            match self.bytes.get(self.at) {
                Some(b'"') => {
                    self.at += 1;
                    return Ok(String::from_utf16_lossy(&units));
                }
                Some(b'\\') => {
                    self.at += 1;
                    let escaped: u8 = *self.bytes.get(self.at).ok_or_else(|| self.unexpected())?;
                    self.at += 1;
                    let unit: u16 = match escaped {
                        b'"' => 0x22,
                        b'\\' => 0x5c,
                        b'/' => 0x2f,
                        b'b' => 0x08,
                        b'f' => 0x0c,
                        b'n' => 0x0a,
                        b'r' => 0x0d,
                        b't' => 0x09,
                        b'u' => self.hex4()? as u16,
                        _ => {
                            self.at -= 1;
                            return Err(self.unexpected());
                        }
                    };
                    units.push(unit);
                }
                _ => return Err(self.unexpected()),
            }
        }
    }

    fn array(&mut self, depth: usize) -> Result<Cloned, String> {
        self.at += 1;
        let mut items: Vec<Cloned> = Vec::new();
        self.whitespace();
        if self.bytes.get(self.at) == Some(&b']') {
            self.at += 1;
            return Ok(Cloned::Array(items));
        }
        loop {
            self.whitespace();
            items.push(self.value(depth + 1)?);
            self.whitespace();
            match self.bytes.get(self.at) {
                Some(b',') => self.at += 1,
                Some(b']') => {
                    self.at += 1;
                    return Ok(Cloned::Array(items));
                }
                _ => return Err(self.unexpected()),
            }
        }
    }

    fn object(&mut self, depth: usize) -> Result<Cloned, String> {
        self.at += 1;
        let mut fields: Vec<(String, Cloned)> = Vec::new();
        self.whitespace();
        if self.bytes.get(self.at) == Some(&b'}') {
            self.at += 1;
            return Ok(Cloned::Object(fields));
        }
        loop {
            self.whitespace();
            if self.bytes.get(self.at) != Some(&b'"') {
                return Err(self.unexpected());
            }
            let key: String = self.string()?;
            self.whitespace();
            if self.bytes.get(self.at) != Some(&b':') {
                return Err(self.unexpected());
            }
            self.at += 1;
            self.whitespace();
            let value: Cloned = self.value(depth + 1)?;
            match fields.iter_mut().find(|(existing, _)| *existing == key) {
                Some(field) => field.1 = value,
                None => fields.push((key, value)),
            }
            self.whitespace();
            match self.bytes.get(self.at) {
                Some(b',') => self.at += 1,
                Some(b'}') => {
                    self.at += 1;
                    return Ok(Cloned::Object(fields));
                }
                _ => return Err(self.unexpected()),
            }
        }
    }
}
