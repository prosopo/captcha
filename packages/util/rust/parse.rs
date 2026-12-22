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

//! parse.ts: parsers for untrusted text that return a `Result` rather than
//! JS's NaN, Invalid Date or a thrown error. `parseJson` and `stringifyJson`
//! are not here: Rust reads and writes JSON through serde_json, which has no
//! bigints, cycles or `undefined` to guard against.

use std::fmt;

use num_bigint::BigInt;
use num_traits::FromPrimitive;

use crate::js::{is_integer, is_safe_integer, is_whitespace, number_to_string, parse_int, trim};

const INPUT_PREVIEW_LENGTH: usize = 100;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum ParseErrorKind {
    Json,
    Stringify,
    Number,
    Integer,
    BigInt,
    Date,
}

impl ParseErrorKind {
    pub fn as_str(self) -> &'static str {
        match self {
            Self::Json => "json",
            Self::Stringify => "stringify",
            Self::Number => "number",
            Self::Integer => "integer",
            Self::BigInt => "bigint",
            Self::Date => "date",
        }
    }
}

/// `ParseError`: why a value could not be parsed. `input` is the offending
/// input as `String(input)`, cut to 100 UTF-16 code units and an ellipsis.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ParseError {
    kind: ParseErrorKind,
    input: String,
    message: String,
}

fn preview(text: &str) -> String {
    let units: Vec<u16> = text.encode_utf16().collect();
    if units.len() > INPUT_PREVIEW_LENGTH {
        format!(
            "{}…",
            String::from_utf16_lossy(&units[..INPUT_PREVIEW_LENGTH])
        )
    } else {
        text.to_string()
    }
}

impl ParseError {
    pub fn new(kind: ParseErrorKind, input: &str, reason: &str) -> Self {
        let shown = preview(input);
        Self {
            message: format!("cannot parse {} from \"{shown}\": {reason}", kind.as_str()),
            kind,
            input: shown,
        }
    }

    pub fn kind(&self) -> ParseErrorKind {
        self.kind
    }

    pub fn input(&self) -> &str {
        &self.input
    }

    pub fn message(&self) -> &str {
        &self.message
    }
}

impl fmt::Display for ParseError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(&self.message)
    }
}

impl std::error::Error for ParseError {}

/// `NumericInput`: `string | number | null | undefined`.
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum NumericInput<'a> {
    Null,
    Undefined,
    Number(f64),
    Str(&'a str),
}

impl<'a> From<&'a str> for NumericInput<'a> {
    fn from(text: &'a str) -> Self {
        Self::Str(text)
    }
}

impl From<f64> for NumericInput<'_> {
    fn from(n: f64) -> Self {
        Self::Number(n)
    }
}

impl NumericInput<'_> {
    fn shown(&self) -> String {
        match self {
            Self::Null => "null".to_string(),
            Self::Undefined => "undefined".to_string(),
            Self::Number(n) => number_to_string(*n),
            Self::Str(s) => (*s).to_string(),
        }
    }
}

/// Inclusive bounds.
#[derive(Debug, Clone, Copy, Default, PartialEq)]
pub struct NumberBounds {
    pub min: Option<f64>,
    pub max: Option<f64>,
}

fn check_bounds(
    kind: ParseErrorKind,
    shown: &str,
    value: f64,
    bounds: NumberBounds,
) -> Result<f64, ParseError> {
    if let Some(min) = bounds.min {
        if value < min {
            return Err(ParseError::new(
                kind,
                shown,
                &format!("below minimum {}", number_to_string(min)),
            ));
        }
    }
    if let Some(max) = bounds.max {
        if value > max {
            return Err(ParseError::new(
                kind,
                shown,
                &format!("above maximum {}", number_to_string(max)),
            ));
        }
    }
    Ok(value)
}

fn all_digits(text: &str, radix: u32) -> bool {
    !text.is_empty() && text.chars().all(|c| c.is_ascii() && c.is_digit(radix))
}

/// The ECMAScript `StrUnsignedDecimalLiteral` without `Infinity`:
/// `digits [. [digits]] [exponent]` or `. digits [exponent]`.
fn is_unsigned_decimal_literal(text: &str) -> bool {
    let (mantissa, exponent) = match text.find(['e', 'E']) {
        Some(at) => (&text[..at], Some(&text[at + 1..])),
        None => (text, None),
    };
    let mantissa_ok = match mantissa.split_once('.') {
        Some((whole, fraction)) => {
            (whole.is_empty() || all_digits(whole, 10))
                && (fraction.is_empty() || all_digits(fraction, 10))
                && !(whole.is_empty() && fraction.is_empty())
        }
        None => all_digits(mantissa, 10),
    };
    let exponent_ok = exponent.is_none_or(|e| {
        let digits = e.strip_prefix(['+', '-']).unwrap_or(e);
        all_digits(digits, 10)
    });
    mantissa_ok && exponent_ok
}

fn non_decimal_radix(text: &str) -> Option<(u32, &str)> {
    let bytes = text.as_bytes();
    if bytes.len() < 2 || bytes[0] != b'0' {
        return None;
    }
    let radix = match bytes[1] {
        b'x' | b'X' => 16,
        b'o' | b'O' => 8,
        b'b' | b'B' => 2,
        _ => return None,
    };
    Some((radix, &text[2..]))
}

/// `Number(string)`: the `StringToNumber` grammar, NaN where it does not match.
pub(crate) fn string_to_number(text: &str) -> f64 {
    let text = trim(text);
    if text.is_empty() {
        return 0.0;
    }
    if let Some((radix, digits)) = non_decimal_radix(text) {
        if !all_digits(digits, radix) {
            return f64::NAN;
        }
        return parse_int(digits, radix);
    }
    let (negative, unsigned) = match text.as_bytes()[0] {
        b'-' => (true, &text[1..]),
        b'+' => (false, &text[1..]),
        _ => (false, text),
    };
    let magnitude = if unsigned == "Infinity" {
        f64::INFINITY
    } else if is_unsigned_decimal_literal(unsigned) {
        unsigned.parse::<f64>().unwrap_or(f64::NAN)
    } else {
        return f64::NAN;
    };
    if negative {
        -magnitude
    } else {
        magnitude
    }
}

/// `parseNumber`: a finite number. Unlike `Number()`, the empty or
/// whitespace-only string is an error rather than 0, and NaN and the
/// infinities are errors.
pub fn parse_number(input: NumericInput<'_>, bounds: NumberBounds) -> Result<f64, ParseError> {
    let kind = ParseErrorKind::Number;
    let shown = input.shown();
    let value = match input {
        NumericInput::Null | NumericInput::Undefined => {
            return Err(ParseError::new(kind, &shown, "missing"));
        }
        NumericInput::Str(text) if trim(text).is_empty() => {
            return Err(ParseError::new(kind, &shown, "empty"));
        }
        NumericInput::Str(text) => string_to_number(text),
        NumericInput::Number(n) => n,
    };
    if !value.is_finite() {
        return Err(ParseError::new(kind, &shown, "not a finite number"));
    }
    check_bounds(kind, &shown, value, bounds)
}

#[derive(Debug, Clone, Copy, Default, PartialEq, Eq)]
pub enum IntegerRadix {
    #[default]
    Decimal,
    /// Hex input may carry a `0x` prefix.
    Hex,
}

#[derive(Debug, Clone, Copy, Default, PartialEq)]
pub struct ParseIntegerOptions {
    pub radix: IntegerRadix,
    pub bounds: NumberBounds,
}

impl ParseIntegerOptions {
    pub fn min(min: f64) -> Self {
        Self {
            bounds: NumberBounds {
                min: Some(min),
                max: None,
            },
            ..Self::default()
        }
    }
}

/// `/^[+-]?\d+$/` or, for hex, `/^[+-]?(0x)?[0-9a-f]+$/i`. Returns the
/// sign and the digits without the prefix.
fn match_integer(text: &str, radix: IntegerRadix) -> Option<(bool, &str)> {
    let (negative, unsigned) = match text.as_bytes().first() {
        Some(b'-') => (true, &text[1..]),
        Some(b'+') => (false, &text[1..]),
        _ => (false, text),
    };
    let digits = match radix {
        IntegerRadix::Decimal => unsigned,
        IntegerRadix::Hex => unsigned
            .strip_prefix("0x")
            .or_else(|| unsigned.strip_prefix("0X"))
            .filter(|rest| all_digits(rest, 16))
            .unwrap_or(unsigned),
    };
    let base = match radix {
        IntegerRadix::Decimal => 10,
        IntegerRadix::Hex => 16,
    };
    all_digits(digits, base).then_some((negative, digits))
}

/// `parseInteger`: a safe integer, the whole string being the integer.
/// "12abc", "1.5", "1e3" and "" are errors, as are values past ±(2^53 - 1).
/// `-0` comes back as `0`.
pub fn parse_integer(
    input: NumericInput<'_>,
    options: ParseIntegerOptions,
) -> Result<f64, ParseError> {
    let kind = ParseErrorKind::Integer;
    let shown = input.shown();
    let value = match input {
        NumericInput::Null | NumericInput::Undefined => {
            return Err(ParseError::new(kind, &shown, "missing"));
        }
        NumericInput::Number(n) => n,
        NumericInput::Str(text) => {
            let base = match options.radix {
                IntegerRadix::Decimal => 10,
                IntegerRadix::Hex => 16,
            };
            let Some((negative, digits)) = match_integer(trim(text), options.radix) else {
                return Err(ParseError::new(
                    kind,
                    &shown,
                    &format!("not a base-{base} integer"),
                ));
            };
            let magnitude = parse_int(digits, base);
            if negative {
                -magnitude
            } else {
                magnitude
            }
        }
    };
    if !is_safe_integer(value) {
        let reason = if is_integer(value) {
            "outside the safe integer range"
        } else {
            "not an integer"
        };
        return Err(ParseError::new(kind, &shown, reason));
    }
    let value = if value == 0.0 { 0.0 } else { value };
    check_bounds(kind, &shown, value, options.bounds)
}

/// `string | number | bigint | null | undefined`.
#[derive(Debug, Clone, PartialEq)]
pub enum BigIntInput<'a> {
    Null,
    Undefined,
    Number(f64),
    Str(&'a str),
    BigInt(BigInt),
}

impl<'a> From<&'a str> for BigIntInput<'a> {
    fn from(text: &'a str) -> Self {
        Self::Str(text)
    }
}

/// `BigInt(string)`: the `StringToBigInt` grammar, `None` where it does not match.
fn string_to_big_int(text: &str) -> Option<BigInt> {
    let text = text.trim_matches(is_whitespace);
    if text.is_empty() {
        return Some(BigInt::from(0u8));
    }
    if let Some((radix, digits)) = non_decimal_radix(text) {
        return all_digits(digits, radix)
            .then(|| BigInt::parse_bytes(digits.as_bytes(), radix))
            .flatten();
    }
    let (negative, digits) = match text.as_bytes()[0] {
        b'-' => (true, &text[1..]),
        b'+' => (false, &text[1..]),
        _ => (false, text),
    };
    if !all_digits(digits, 10) {
        return None;
    }
    let magnitude = BigInt::parse_bytes(digits.as_bytes(), 10)?;
    Some(if negative { -magnitude } else { magnitude })
}

/// `parseBigInt`: never throws. Non-integers, NaN and non-numeric strings
/// are errors; `0x`/`0o`/`0b` prefixes and surrounding whitespace are
/// accepted, as `BigInt()` accepts them; the empty string is an error.
pub fn parse_big_int(input: BigIntInput<'_>) -> Result<BigInt, ParseError> {
    let kind = ParseErrorKind::BigInt;
    match input {
        BigIntInput::Null => Err(ParseError::new(kind, "null", "missing")),
        BigIntInput::Undefined => Err(ParseError::new(kind, "undefined", "missing")),
        BigIntInput::BigInt(value) => Ok(value),
        BigIntInput::Str(text) if trim(text).is_empty() => {
            Err(ParseError::new(kind, text, "empty"))
        }
        BigIntInput::Str(text) => string_to_big_int(text).ok_or_else(|| {
            ParseError::new(kind, text, &format!("Cannot convert {text} to a BigInt"))
        }),
        BigIntInput::Number(n) => match BigInt::from_f64(n).filter(|_| is_integer(n)) {
            Some(value) => Ok(value),
            None => Err(ParseError::new(
                kind,
                &number_to_string(n),
                "not an integer",
            )),
        },
    }
}

/// `string | number | Date | null | undefined`. A `Date` is its time value
/// (epoch milliseconds, NaN for an Invalid Date).
#[derive(Debug, Clone, Copy, PartialEq)]
pub enum DateInput<'a> {
    Null,
    Undefined,
    Millis(f64),
    Str(&'a str),
    Date(f64),
}

impl<'a> From<&'a str> for DateInput<'a> {
    fn from(text: &'a str) -> Self {
        Self::Str(text)
    }
}

const MS_PER_DAY: f64 = 86_400_000.0;
const MAX_TIME: f64 = 8.64e15;

/// ECMAScript `TimeClip`.
fn time_clip(time: f64) -> f64 {
    if !time.is_finite() || time.abs() > MAX_TIME {
        return f64::NAN;
    }
    time.trunc() + 0.0
}

/// Days from 1970-01-01 to the first of `month` (1-based) in `year`.
fn days_from_civil(year: i64, month: i64) -> i64 {
    let y = if month <= 2 { year - 1 } else { year };
    let era = y.div_euclid(400);
    let yoe = y - era * 400;
    let mp = (month + 9) % 12;
    let doy = (153 * mp + 2) / 5;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146_097 + doe - 719_468
}

struct DateCursor<'a> {
    bytes: &'a [u8],
    at: usize,
}

impl DateCursor<'_> {
    fn digits(&mut self) -> &[u8] {
        let start = self.at;
        while self.at < self.bytes.len() && self.bytes[self.at].is_ascii_digit() {
            self.at += 1;
        }
        &self.bytes[start..self.at]
    }

    fn fixed(&mut self, length: usize) -> Option<i64> {
        let digits = self.digits();
        (digits.len() == length).then(|| value_of(digits))
    }

    fn skip(&mut self, symbol: u8) -> bool {
        if self.bytes.get(self.at) == Some(&symbol) {
            self.at += 1;
            true
        } else {
            false
        }
    }

    fn peek(&self) -> Option<u8> {
        self.bytes.get(self.at).copied()
    }

    fn at_end(&self) -> bool {
        self.at == self.bytes.len()
    }
}

fn value_of(digits: &[u8]) -> i64 {
    digits.iter().fold(0, |n, d| n * 10 + i64::from(d - b'0'))
}

/// The date-time string format as V8's ES5 path reads it: `YYYY[-MM[-DD]]`
/// or `±YYYYYY[-MM[-DD]]`, then optionally `T` and `HH:mm[:ss[.fff…]]` with
/// `Z`, `±HH:mm` or `±HHmm`. Day 29 to 31 of a shorter month rolls over, as
/// MakeDay does; 24:00 is the next midnight. A date-time with no offset is
/// local time, which here is UTC. Strings V8 hands to its legacy parser
/// (anything else) are `None`.
fn parse_iso_date(text: &str) -> Option<f64> {
    let mut cursor = DateCursor {
        bytes: text.as_bytes(),
        at: 0,
    };
    let year = match cursor.peek()? {
        sign @ (b'+' | b'-') => {
            cursor.at += 1;
            let year = cursor.fixed(6)?;
            if sign == b'-' && year == 0 {
                return None;
            }
            if sign == b'-' {
                -year
            } else {
                year
            }
        }
        _ => cursor.fixed(4)?,
    };
    let mut month = 1;
    let mut day = 1;
    if cursor.skip(b'-') {
        month = cursor.fixed(2).filter(|m| (1..=12).contains(m))?;
        if cursor.skip(b'-') {
            day = cursor.fixed(2).filter(|d| (1..=31).contains(d))?;
        }
    }
    let days = (days_from_civil(year, month) + day - 1) as f64;
    if cursor.at_end() {
        return Some(time_clip(days * MS_PER_DAY));
    }
    if !matches!(cursor.peek(), Some(b'T' | b't'))
        || !cursor
            .bytes
            .get(cursor.at + 1)
            .is_some_and(u8::is_ascii_digit)
    {
        return None;
    }
    cursor.at += 1;
    Some(parse_iso_time(&mut cursor).map_or(f64::NAN, |time| time_clip(days * MS_PER_DAY + time)))
}

/// The time part after `T`, as milliseconds from midnight UTC. `None` is
/// V8's `DateToken::Invalid`: the whole date is NaN.
fn parse_iso_time(cursor: &mut DateCursor<'_>) -> Option<f64> {
    let hour = cursor.fixed(2).filter(|h| (0..=24).contains(h))?;
    let hour_is_24 = hour == 24;
    let allowed = |n: i64| !hour_is_24 || n == 0;
    if !cursor.skip(b':') {
        return None;
    }
    let minute = cursor
        .fixed(2)
        .filter(|m| (0..=59).contains(m) && allowed(*m))?;
    let mut second = 0;
    let mut millisecond = 0;
    if cursor.skip(b':') {
        second = cursor
            .fixed(2)
            .filter(|s| (0..=59).contains(s) && allowed(*s))?;
        if cursor.skip(b'.') {
            let digits = cursor.digits();
            if digits.is_empty() {
                return None;
            }
            let fraction = read_unsigned_numeral(digits);
            if !allowed(fraction) {
                return None;
            }
            millisecond = read_milliseconds(fraction, digits.len());
        }
    }
    let mut offset_minutes = 0;
    match cursor.peek() {
        Some(b'Z' | b'z') => cursor.at += 1,
        Some(sign @ (b'+' | b'-')) => {
            cursor.at += 1;
            let digits = cursor.digits();
            let (hours, minutes) = match digits.len() {
                4 => (value_of(&digits[..2]), value_of(&digits[2..])),
                2 => {
                    let hours = value_of(digits);
                    if !(0..=23).contains(&hours) || !cursor.skip(b':') {
                        return None;
                    }
                    (hours, cursor.fixed(2)?)
                }
                _ => return None,
            };
            if !(0..=23).contains(&hours) || !(0..=59).contains(&minutes) {
                return None;
            }
            let magnitude = hours * 60 + minutes;
            offset_minutes = if sign == b'+' { magnitude } else { -magnitude };
        }
        _ => {}
    }
    if !cursor.at_end() {
        return None;
    }
    let time = ((hour * 60 + minute - offset_minutes) * 60 + second) * 1000 + millisecond;
    Some(time as f64)
}

/// V8's `ReadUnsignedNumeral`: the value of the first nine digits after
/// any leading zeros.
fn read_unsigned_numeral(digits: &[u8]) -> i64 {
    let start = digits
        .iter()
        .position(|d| *d != b'0')
        .unwrap_or(digits.len());
    let significant = &digits[start..];
    value_of(&significant[..significant.len().min(9)])
}

/// V8's `ReadMilliseconds`: the numeral scaled by its digit count (leading
/// zeros included, at most nine) to three digits. With leading zeros and
/// more than nine digits this is not the fraction's first three digits.
fn read_milliseconds(number: i64, length: usize) -> i64 {
    match length {
        1 => number * 100,
        2 => number * 10,
        3 => number,
        _ => number / 10_i64.pow(length.min(9) as u32 - 3),
    }
}

/// `/^-?\d+$/`
fn is_integer_literal(text: &str) -> bool {
    all_digits(text.strip_prefix('-').unwrap_or(text), 10)
}

/// `parseDate`: the time value of a valid date, from a Date, epoch
/// milliseconds or a date string. A numeric string is epoch milliseconds.
/// Unparseable input is an error, never NaN.
pub fn parse_date(input: DateInput<'_>) -> Result<f64, ParseError> {
    let kind = ParseErrorKind::Date;
    let (time, shown) = match input {
        DateInput::Null => return Err(ParseError::new(kind, "null", "missing")),
        DateInput::Undefined => return Err(ParseError::new(kind, "undefined", "missing")),
        DateInput::Str(text) if trim(text).is_empty() => {
            return Err(ParseError::new(kind, text, "empty"));
        }
        DateInput::Date(time) => (time_clip(time), "Invalid Date".to_string()),
        DateInput::Millis(n) => (time_clip(n), number_to_string(n)),
        DateInput::Str(text) if is_integer_literal(trim(text)) => {
            (time_clip(string_to_number(trim(text))), text.to_string())
        }
        DateInput::Str(text) => (parse_iso_date(text).unwrap_or(f64::NAN), text.to_string()),
    };
    if time.is_nan() {
        return Err(ParseError::new(kind, &shown, "invalid date"));
    }
    Ok(time)
}

#[cfg(test)]
mod tests {
    // Ported from src/tests/parse.unit.test.ts. The parseJson and
    // stringifyJson cases are not: see the module documentation.
    use super::*;

    fn integer(input: NumericInput<'_>) -> Result<f64, ParseError> {
        parse_integer(input, ParseIntegerOptions::default())
    }

    fn hex(text: &str) -> Result<f64, ParseError> {
        parse_integer(
            text.into(),
            ParseIntegerOptions {
                radix: IntegerRadix::Hex,
                ..ParseIntegerOptions::default()
            },
        )
    }

    fn bounded(min: Option<f64>, max: Option<f64>) -> NumberBounds {
        NumberBounds { min, max }
    }

    #[test]
    fn parse_error_carries_kind_and_input() {
        let error = ParseError::new(ParseErrorKind::Json, "{", "bad");
        assert_eq!(error.kind(), ParseErrorKind::Json);
        assert_eq!(error.input(), "{");
        assert_eq!(error.message(), "cannot parse json from \"{\": bad");
    }

    #[test]
    fn parse_error_truncates_long_input() {
        let error = ParseError::new(ParseErrorKind::Json, &"x".repeat(500), "bad");
        assert_eq!(error.input(), format!("{}…", "x".repeat(100)));
    }

    #[test]
    fn parse_number_parses() {
        let cases: [(NumericInput<'_>, f64); 5] = [
            ("42".into(), 42.0),
            (" 4.5 ".into(), 4.5),
            ("-1e3".into(), -1000.0),
            ("0x10".into(), 16.0),
            (7.0.into(), 7.0),
        ];
        for (input, expected) in cases {
            assert_eq!(
                parse_number(input, NumberBounds::default()).unwrap(),
                expected,
                "{input:?}"
            );
        }
    }

    #[test]
    fn parse_number_rejects() {
        let cases: [(NumericInput<'_>, &str); 8] = [
            (NumericInput::Undefined, "missing"),
            (NumericInput::Null, "missing"),
            ("".into(), "empty"),
            ("   ".into(), "empty"),
            ("abc".into(), "not a finite number"),
            ("12abc".into(), "not a finite number"),
            ("Infinity".into(), "not a finite number"),
            (f64::NAN.into(), "not a finite number"),
        ];
        for (input, reason) in cases {
            let error = parse_number(input, NumberBounds::default()).unwrap_err();
            assert_eq!(error.kind(), ParseErrorKind::Number);
            assert!(
                error.message().contains(reason),
                "{input:?}: {}",
                error.message()
            );
        }
    }

    #[test]
    fn parse_number_enforces_bounds() {
        assert_eq!(
            parse_number("5".into(), bounded(Some(0.0), Some(10.0))).unwrap(),
            5.0
        );
        assert!(parse_number("-1".into(), bounded(Some(0.0), None))
            .unwrap_err()
            .message()
            .contains("below minimum 0"));
        assert!(parse_number("11".into(), bounded(None, Some(10.0)))
            .unwrap_err()
            .message()
            .contains("above maximum 10"));
    }

    #[test]
    fn parse_integer_parses() {
        let cases: [(NumericInput<'_>, f64); 6] = [
            ("42".into(), 42.0),
            (" -7 ".into(), -7.0),
            ("+3".into(), 3.0),
            ("-0".into(), 0.0),
            (12.0.into(), 12.0),
            ("9007199254740991".into(), 9_007_199_254_740_991.0),
        ];
        for (input, expected) in cases {
            assert_eq!(integer(input).unwrap(), expected, "{input:?}");
        }
    }

    #[test]
    fn parse_integer_normalises_negative_zero() {
        assert!(integer("-0".into()).unwrap().is_sign_positive());
    }

    #[test]
    fn parse_integer_rejects() {
        let cases: [(NumericInput<'_>, &str); 11] = [
            (NumericInput::Undefined, "missing"),
            (NumericInput::Null, "missing"),
            ("".into(), "not a base-10 integer"),
            ("12abc".into(), "not a base-10 integer"),
            ("1.5".into(), "not a base-10 integer"),
            ("1e3".into(), "not a base-10 integer"),
            ("0x10".into(), "not a base-10 integer"),
            (1.5.into(), "not an integer"),
            (f64::NAN.into(), "not an integer"),
            ("9007199254740993".into(), "outside the safe integer range"),
            (2f64.powi(60).into(), "outside the safe integer range"),
        ];
        for (input, reason) in cases {
            let error = integer(input).unwrap_err();
            assert_eq!(error.kind(), ParseErrorKind::Integer);
            assert!(
                error.message().contains(reason),
                "{input:?}: {}",
                error.message()
            );
        }
    }

    #[test]
    fn parse_integer_parses_hex_with_or_without_prefix() {
        assert_eq!(hex("ff").unwrap(), 255.0);
        assert_eq!(hex("0xFF").unwrap(), 255.0);
        assert_eq!(hex("-0x10").unwrap(), -16.0);
        assert!(hex("fg").is_err());
    }

    #[test]
    fn parse_integer_enforces_bounds() {
        let with = |min: Option<f64>, max: Option<f64>| ParseIntegerOptions {
            bounds: bounded(min, max),
            ..ParseIntegerOptions::default()
        };
        assert_eq!(
            parse_integer("3".into(), with(Some(1.0), Some(5.0))).unwrap(),
            3.0
        );
        assert!(parse_integer("0".into(), with(Some(1.0), None)).is_err());
        assert!(parse_integer("6".into(), with(None, Some(5.0))).is_err());
    }

    #[test]
    fn parse_integer_supports_a_genuine_default() {
        assert_eq!(integer(NumericInput::Undefined).unwrap_or(10.0), 10.0);
    }

    #[test]
    fn parse_big_int_parses() {
        let big = |text: &str| text.parse::<BigInt>().unwrap();
        let cases: [(BigIntInput<'_>, BigInt); 5] = [
            ("12345678901234567890".into(), big("12345678901234567890")),
            (" 42 ".into(), big("42")),
            ("0x10".into(), big("16")),
            (BigIntInput::Number(-3.0), big("-3")),
            (BigIntInput::BigInt(big("5")), big("5")),
        ];
        for (input, expected) in cases {
            assert_eq!(parse_big_int(input.clone()).unwrap(), expected, "{input:?}");
        }
    }

    #[test]
    fn parse_big_int_rejects() {
        let cases: [(BigIntInput<'_>, &str); 7] = [
            (BigIntInput::Undefined, "missing"),
            (BigIntInput::Null, "missing"),
            ("".into(), "empty"),
            ("1.5".into(), "Cannot convert 1.5 to a BigInt"),
            ("abc".into(), "Cannot convert abc to a BigInt"),
            (BigIntInput::Number(1.5), "not an integer"),
            (BigIntInput::Number(f64::NAN), "not an integer"),
        ];
        for (input, reason) in cases {
            let error = parse_big_int(input.clone()).unwrap_err();
            assert_eq!(error.kind(), ParseErrorKind::BigInt);
            assert!(
                error.message().contains(reason),
                "{input:?}: {}",
                error.message()
            );
        }
    }

    #[test]
    fn parse_date_parses_iso_strings() {
        assert_eq!(
            parse_date("2026-10-28T08:00:00.000Z".into()).unwrap(),
            1_793_174_400_000.0
        );
    }

    #[test]
    fn parse_date_parses_epoch_milliseconds_as_number_or_numeric_string() {
        assert_eq!(parse_date(DateInput::Millis(0.0)).unwrap(), 0.0);
        assert_eq!(
            parse_date("1700000000000".into()).unwrap(),
            1_700_000_000_000.0
        );
    }

    #[test]
    fn parse_date_copies_a_date() {
        assert_eq!(parse_date(DateInput::Date(5.0)).unwrap(), 5.0);
    }

    #[test]
    fn parse_date_rejects() {
        let cases: [(DateInput<'_>, &str); 7] = [
            (DateInput::Undefined, "missing"),
            (DateInput::Null, "missing"),
            ("".into(), "empty"),
            ("not a date".into(), "invalid date"),
            (DateInput::Millis(f64::NAN), "invalid date"),
            (DateInput::Date(f64::NAN), "invalid date"),
            (DateInput::Millis(8.64e15 + 1.0), "invalid date"),
        ];
        for (input, reason) in cases {
            let error = parse_date(input).unwrap_err();
            assert_eq!(error.kind(), ParseErrorKind::Date);
            assert!(
                error.message().contains(reason),
                "{input:?}: {}",
                error.message()
            );
        }
    }
}
