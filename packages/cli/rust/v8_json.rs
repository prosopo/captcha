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

//! The `SyntaxError` message V8's `JSON.parse` throws (json-parser.cc), for text it refuses:
//! the same scan, the same error positions in UTF-16 code units, and the same templates.

/// Errors name their position with this much of the source either side when it is long.
const MAX_CONTEXT_CHARACTERS: usize = 10;
const MIN_ORIGINAL_SOURCE_LENGTH_FOR_CONTEXT: usize = MAX_CONTEXT_CHARACTERS * 2 + 1;

/// The templates V8 names with a position.
#[derive(Clone, Copy)]
enum Expected {
    PropNameOrRBrace,
    DoubleQuotedPropertyName,
    ColonAfterPropertyName,
    CommaOrRBrace,
    CommaOrRBrack,
    NonWhiteSpaceAfterJson,
    UnterminatedString,
    BadControlCharacter,
    BadUnicodeEscape,
    BadEscapedCharacter,
    NoNumberAfterMinusSign,
    ExponentPartMissingNumber,
    UnterminatedFractionalNumber,
}

impl Expected {
    fn template(self) -> &'static str {
        match self {
            Expected::PropNameOrRBrace => "Expected property name or '}' in JSON",
            Expected::DoubleQuotedPropertyName => "Expected double-quoted property name in JSON",
            Expected::ColonAfterPropertyName => "Expected ':' after property name in JSON",
            Expected::CommaOrRBrace => "Expected ',' or '}' after property value in JSON",
            Expected::CommaOrRBrack => "Expected ',' or ']' after array element in JSON",
            Expected::NonWhiteSpaceAfterJson => "Unexpected non-whitespace character after JSON",
            Expected::UnterminatedString => "Unterminated string in JSON",
            Expected::BadControlCharacter => "Bad control character in string literal in JSON",
            Expected::BadUnicodeEscape => "Bad Unicode escape in JSON",
            Expected::BadEscapedCharacter => "Bad escaped character in JSON",
            Expected::NoNumberAfterMinusSign => "No number after minus sign in JSON",
            Expected::ExponentPartMissingNumber => "Exponent part is missing a number in JSON",
            Expected::UnterminatedFractionalNumber => "Unterminated fractional number in JSON",
        }
    }
}

enum Failure {
    /// A named template at the cursor.
    Expected(Expected, usize),
    /// `ReportUnexpectedToken` with no template: the message picked by the token at the cursor.
    Unexpected(usize),
}

struct Parser<'a> {
    source: &'a [u16],
    cursor: usize,
}

fn is_whitespace(unit: u16) -> bool {
    matches!(unit, 0x20 | 0x09 | 0x0A | 0x0D)
}

fn is_digit(unit: u16) -> bool {
    (u16::from(b'0')..=u16::from(b'9')).contains(&unit)
}

fn is_hex(unit: u16) -> bool {
    is_digit(unit) || (u16::from(b'a')..=u16::from(b'f')).contains(&unit) || (u16::from(b'A')..=u16::from(b'F')).contains(&unit)
}

impl Parser<'_> {
    fn peek(&self) -> Option<u16> {
        self.source.get(self.cursor).copied()
    }

    fn is(&self, ascii: u8) -> bool {
        self.peek() == Some(u16::from(ascii))
    }

    fn skip_whitespace(&mut self) {
        while self.peek().is_some_and(is_whitespace) {
            self.cursor += 1;
        }
    }

    fn value(&mut self) -> Result<(), Failure> {
        self.skip_whitespace();
        let Some(unit) = self.peek() else {
            return Err(Failure::Unexpected(self.cursor));
        };
        match u8::try_from(unit).unwrap_or(0) {
            b'{' => self.object(),
            b'[' => self.array(),
            b'"' => self.string(),
            b'-' | b'0'..=b'9' => self.number(),
            b't' => self.literal("true"),
            b'f' => self.literal("false"),
            b'n' => self.literal("null"),
            _ => Err(Failure::Unexpected(self.cursor)),
        }
    }

    fn property_name(&mut self, expected: Expected) -> Result<(), Failure> {
        self.skip_whitespace();
        if !self.is(b'"') {
            return Err(Failure::Expected(expected, self.cursor));
        }
        self.string()?;
        self.skip_whitespace();
        if !self.is(b':') {
            return Err(Failure::Expected(Expected::ColonAfterPropertyName, self.cursor));
        }
        self.cursor += 1;
        self.value()
    }

    fn object(&mut self) -> Result<(), Failure> {
        self.cursor += 1;
        self.skip_whitespace();
        if self.is(b'}') {
            self.cursor += 1;
            return Ok(());
        }
        self.property_name(Expected::PropNameOrRBrace)?;
        loop {
            self.skip_whitespace();
            if self.is(b',') {
                self.cursor += 1;
                self.property_name(Expected::DoubleQuotedPropertyName)?;
            } else if self.is(b'}') {
                self.cursor += 1;
                return Ok(());
            } else {
                return Err(Failure::Expected(Expected::CommaOrRBrace, self.cursor));
            }
        }
    }

    fn array(&mut self) -> Result<(), Failure> {
        self.cursor += 1;
        self.skip_whitespace();
        if self.is(b']') {
            self.cursor += 1;
            return Ok(());
        }
        self.value()?;
        loop {
            self.skip_whitespace();
            if self.is(b',') {
                self.cursor += 1;
                self.value()?;
            } else if self.is(b']') {
                self.cursor += 1;
                return Ok(());
            } else {
                return Err(Failure::Expected(Expected::CommaOrRBrack, self.cursor));
            }
        }
    }

    /// `ScanLiteral`: a mismatch is reported at the first character that differs, a short
    /// input at its end.
    fn literal(&mut self, word: &str) -> Result<(), Failure> {
        let word: Vec<u16> = word.encode_utf16().collect();
        if self.source[self.cursor..].starts_with(&word) {
            self.cursor += word.len();
            return Ok(());
        }
        self.cursor += 1;
        for expected in &word[1..] {
            match self.peek() {
                None => return Err(Failure::Unexpected(self.cursor)),
                Some(unit) if unit != *expected => return Err(Failure::Unexpected(self.cursor)),
                Some(_) => self.cursor += 1,
            }
        }
        Err(Failure::Unexpected(self.cursor))
    }

    fn string(&mut self) -> Result<(), Failure> {
        self.cursor += 1;
        loop {
            let Some(unit) = self.peek() else {
                return Err(Failure::Expected(Expected::UnterminatedString, self.cursor));
            };
            if unit == u16::from(b'"') {
                self.cursor += 1;
                return Ok(());
            }
            if unit < 0x20 {
                return Err(Failure::Expected(Expected::BadControlCharacter, self.cursor));
            }
            if unit != u16::from(b'\\') {
                self.cursor += 1;
                continue;
            }
            self.cursor += 1;
            let Some(escape) = self.peek() else {
                return Err(Failure::Unexpected(self.cursor));
            };
            match u8::try_from(escape).unwrap_or(0) {
                b'"' | b'\\' | b'/' | b'b' | b'f' | b'n' | b'r' | b't' => self.cursor += 1,
                b'u' => {
                    self.cursor += 1;
                    for _ in 0..4 {
                        match self.peek() {
                            Some(digit) if is_hex(digit) => self.cursor += 1,
                            _ => return Err(Failure::Expected(Expected::BadUnicodeEscape, self.cursor)),
                        }
                    }
                }
                _ => return Err(Failure::Expected(Expected::BadEscapedCharacter, self.cursor)),
            }
        }
    }

    fn digits(&mut self) {
        while self.peek().is_some_and(is_digit) {
            self.cursor += 1;
        }
    }

    fn number(&mut self) -> Result<(), Failure> {
        if self.is(b'-') {
            self.cursor += 1;
            if !self.peek().is_some_and(is_digit) {
                return Err(Failure::Expected(Expected::NoNumberAfterMinusSign, self.cursor));
            }
        }
        if self.is(b'0') {
            self.cursor += 1;
            if self.peek().is_some_and(is_digit) {
                return Err(Failure::Unexpected(self.cursor));
            }
        } else {
            self.digits();
        }
        if self.is(b'.') {
            self.cursor += 1;
            if !self.peek().is_some_and(is_digit) {
                return Err(Failure::Expected(Expected::UnterminatedFractionalNumber, self.cursor));
            }
            self.digits();
        }
        if self.is(b'e') || self.is(b'E') {
            self.cursor += 1;
            if self.is(b'+') || self.is(b'-') {
                self.cursor += 1;
            }
            if !self.peek().is_some_and(is_digit) {
                return Err(Failure::Expected(Expected::ExponentPartMissingNumber, self.cursor));
            }
            self.digits();
        }
        Ok(())
    }
}

/// `CalculateFileLocation`: the 1-based line and column of `position`, `\r\n` one line break.
fn location(source: &[u16], position: usize) -> (usize, usize) {
    let (cr, lf): (u16, u16) = (u16::from(b'\r'), u16::from(b'\n'));
    let mut line: usize = 1;
    let mut line_start: usize = 0;
    let mut at: usize = 0;
    while at < position {
        if source[at] == cr && at + 1 < position && source[at + 1] == lf {
            at += 1;
        }
        if source[at] == cr || source[at] == lf {
            line += 1;
            line_start = at + 1;
        }
        at += 1;
    }
    (line, 1 + at - line_start)
}

fn text(units: &[u16]) -> String {
    String::from_utf16_lossy(units)
}

fn positioned(template: &str, source: &[u16], position: usize) -> String {
    let (line, column) = location(source, position);
    format!("{template} at position {position} (line {line} column {column})")
}

fn unexpected(source: &[u16], position: usize) -> String {
    let Some(unit) = source.get(position).copied() else {
        return "Unexpected end of JSON input".to_string();
    };
    if unit == u16::from(b'-') || is_digit(unit) {
        return positioned("Unexpected number in JSON", source, position);
    }
    if unit == u16::from(b'"') {
        return positioned("Unexpected string in JSON", source, position);
    }
    let whole: String = text(source);
    if matches!(whole.as_str(), "NaN" | "Infinity" | "undefined" | "[object Object]") {
        return format!("\"{whole}\" is not valid JSON");
    }
    let token: String = text(&[unit]);
    let length: usize = source.len();
    if length < MIN_ORIGINAL_SOURCE_LENGTH_FOR_CONTEXT {
        return format!("Unexpected token '{token}', \"{whole}\" is not valid JSON");
    }
    if position < MAX_CONTEXT_CHARACTERS {
        let end: usize = (position + MAX_CONTEXT_CHARACTERS).min(length);
        format!("Unexpected token '{token}', \"{}\"... is not valid JSON", text(&source[..end]))
    } else if position < length - MAX_CONTEXT_CHARACTERS {
        let (start, end): (usize, usize) = (position - MAX_CONTEXT_CHARACTERS, position + MAX_CONTEXT_CHARACTERS);
        format!("Unexpected token '{token}', ...\"{}\"... is not valid JSON", text(&source[start..end]))
    } else {
        format!("Unexpected token '{token}', ...\"{}\" is not valid JSON", text(&source[position - MAX_CONTEXT_CHARACTERS..]))
    }
}

/// The message `JSON.parse(text)` throws, or none when it parses.
pub fn json_parse_error(text: &str) -> Option<String> {
    let source: Vec<u16> = text.encode_utf16().collect();
    let mut parser: Parser<'_> = Parser { source: &source, cursor: 0 };
    let parsed: Result<(), Failure> = parser.value().and_then(|()| {
        parser.skip_whitespace();
        match parser.peek() {
            None => Ok(()),
            Some(_) => Err(Failure::Expected(Expected::NonWhiteSpaceAfterJson, parser.cursor)),
        }
    });
    match parsed {
        Ok(()) => None,
        Err(Failure::Expected(expected, position)) => Some(positioned(expected.template(), &source, position)),
        Err(Failure::Unexpected(position)) => Some(unexpected(&source, position)),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::Value;

    const VECTORS: &str = include_str!("equivalence/json-parse-vectors.json");

    #[test]
    fn refuses_json_as_v8_refuses_it() {
        let vectors: Value = serde_json::from_str(VECTORS).expect("vectors");
        let cases: &Vec<Value> = vectors["cases"].as_array().expect("cases");
        let differing: Vec<String> = cases
            .iter()
            .filter_map(|case| {
                let input: &str = case["input"].as_str().expect("an input");
                let rust: Option<String> = json_parse_error(input);
                (rust.as_deref() != case["message"].as_str()).then(|| format!("{input:?}\n  rust {rust:?}\n  v8   {}", case["message"]))
            })
            .collect();
        assert!(differing.is_empty(), "{} differ:\n{}", differing.len(), differing.join("\n"));
        assert!(cases.len() > 100);
    }
}
