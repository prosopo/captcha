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

//! `new RegExp(pattern, "l")` as V8 13.6 (Node 24) runs it with
//! `--enable-experimental-regexp-engine`: a pattern compiles only where V8's linear-time engine
//! accepts it (no backreferences, no lookahead, no captures inside a lookbehind, no
//! case-insensitive modifier, and quantifiers that replicate their body at most 16 times
//! however deeply they nest), and it is matched by simulating every thread at once, so no
//! input can make it backtrack. Matching is over UTF-16 code units, as V8 matches without `u`.

use crate::js_regex::is_valid_js_regex;

/// V8's `kMaxReplicationFactor`.
const MAX_REPLICATION_FACTOR: u64 = 16;

const LINE_TERMINATORS: [(u16, u16); 4] = [(0x0A, 0x0A), (0x0D, 0x0D), (0x2028, 0x2028), (0x2029, 0x2029)];
const DIGITS: [(u16, u16); 1] = [(0x30, 0x39)];
const WORD: [(u16, u16); 4] = [(0x30, 0x39), (0x41, 0x5A), (0x5F, 0x5F), (0x61, 0x7A)];
/// ECMAScript `WhiteSpace` and `LineTerminator`.
const SPACE: [(u16, u16); 12] = [
    (0x09, 0x0D),
    (0x20, 0x20),
    (0xA0, 0xA0),
    (0x1680, 0x1680),
    (0x2000, 0x200A),
    (0x2028, 0x2029),
    (0x202F, 0x202F),
    (0x205F, 0x205F),
    (0x3000, 0x3000),
    (0xFEFF, 0xFEFF),
    (0x0A, 0x0A),
    (0x0D, 0x0D),
];

fn unit(c: char) -> u16 {
    c as u16
}

/// A set of code units, as sorted, merged inclusive ranges.
#[derive(Debug, Clone, PartialEq, Eq)]
struct UnitSet(Vec<(u16, u16)>);

impl UnitSet {
    fn of(ranges: &[(u16, u16)]) -> UnitSet {
        let mut ranges: Vec<(u16, u16)> = ranges.to_vec();
        ranges.sort_unstable();
        let mut merged: Vec<(u16, u16)> = Vec::with_capacity(ranges.len());
        for (from, to) in ranges {
            match merged.last_mut() {
                Some(last) if u32::from(from) <= u32::from(last.1) + 1 => last.1 = last.1.max(to),
                _ => merged.push((from, to)),
            }
        }
        UnitSet(merged)
    }

    fn single(value: u16) -> UnitSet {
        UnitSet(vec![(value, value)])
    }

    fn complement(&self) -> UnitSet {
        let mut out: Vec<(u16, u16)> = Vec::new();
        let mut next: u32 = 0;
        for &(from, to) in &self.0 {
            if u32::from(from) > next {
                out.push((next as u16, from - 1));
            }
            next = u32::from(to) + 1;
        }
        if next <= 0xFFFF {
            out.push((next as u16, 0xFFFF));
        }
        UnitSet(out)
    }

    fn contains(&self, value: u16) -> bool {
        self.0.iter().any(|&(from, to)| from <= value && value <= to)
    }
}

fn is_word(value: u16) -> bool {
    WORD.iter().any(|&(from, to)| from <= value && value <= to)
}

fn is_line_terminator(value: u16) -> bool {
    LINE_TERMINATORS.iter().any(|&(from, _)| from == value)
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct Flags {
    multiline: bool,
    dot_all: bool,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Assertion {
    Start { multiline: bool },
    End { multiline: bool },
    WordBoundary { negated: bool },
}

#[derive(Debug, Clone, PartialEq, Eq)]
enum Node {
    Empty,
    Units(UnitSet),
    Assert(Assertion),
    Concat(Vec<Node>),
    Alternation(Vec<Node>),
    Group { body: Box<Node>, capture: bool },
    Repeat { body: Box<Node>, min: u64, max: Option<u64> },
    LookBehind { body: Box<Node>, negated: bool },
    /// What the linear engine refuses: a lookahead, a backreference, or a modifier that turns
    /// on case-insensitive matching, with the longest it can match, since one that can only
    /// match the empty string is dropped by a quantifier allowing no repetition.
    Unsupported { max_match: Count },
}

/// A count with `None` as V8's `kInfinity`.
type Count = Option<u64>;

impl Node {
    fn min_match(&self) -> u64 {
        match self {
            Node::Empty | Node::Assert(_) | Node::LookBehind { .. } | Node::Unsupported { .. } => 0,
            Node::Units(_) => 1,
            Node::Concat(nodes) => nodes.iter().fold(0, |sum, node| sum.saturating_add(node.min_match())),
            Node::Alternation(nodes) => nodes.iter().map(Node::min_match).min().unwrap_or(0),
            Node::Group { body, .. } => body.min_match(),
            Node::Repeat { body, min, .. } => body.min_match().saturating_mul(*min),
        }
    }

    fn max_match(&self) -> Count {
        match self {
            Node::Empty | Node::Assert(_) | Node::LookBehind { .. } => Some(0),
            Node::Unsupported { max_match } => *max_match,
            Node::Units(_) => Some(1),
            Node::Concat(nodes) => nodes.iter().try_fold(0, |sum: u64, node| node.max_match().map(|max| sum.saturating_add(max))),
            Node::Alternation(nodes) => nodes.iter().try_fold(0, |most, node| node.max_match().map(|max| most.max(max))),
            Node::Group { body, .. } => body.max_match(),
            Node::Repeat { body, max, .. } => match (body.max_match(), max) {
                (_, Some(0)) | (Some(0), _) => Some(0),
                (Some(body), Some(max)) => Some(body.saturating_mul(*max)),
                _ => None,
            },
        }
    }

    /// V8's `CanBeHandledVisitor`.
    fn can_be_handled(&self, replication: u64, in_lookbehind: bool) -> bool {
        match self {
            Node::Empty | Node::Units(_) | Node::Assert(_) => true,
            Node::Unsupported { .. } => false,
            Node::Concat(nodes) | Node::Alternation(nodes) => nodes.iter().all(|node| node.can_be_handled(replication, in_lookbehind)),
            Node::Group { body, capture } => !(*capture && in_lookbehind) && body.can_be_handled(replication, in_lookbehind),
            Node::LookBehind { body, .. } => body.can_be_handled(replication, true),
            Node::Repeat { body, min, max } => {
                if *min > MAX_REPLICATION_FACTOR || max.is_some_and(|max| max > MAX_REPLICATION_FACTOR) {
                    return false;
                }
                let local: u64 = match max {
                    None if *min > 0 && body.min_match() > 0 => (*min).max(1),
                    None => min + 1,
                    Some(max) => *max,
                };
                let replication: u64 = replication.saturating_mul(local);
                replication <= MAX_REPLICATION_FACTOR && body.can_be_handled(replication, in_lookbehind)
            }
        }
    }
}

/// Builds the tree of a pattern `is_valid_js_regex` accepted, read as V8 reads it without `u`.
struct Parser<'a> {
    units: &'a [u16],
    at: usize,
    /// `[+NamedCaptureGroups]`.
    named: bool,
    captures: usize,
}

impl Parser<'_> {
    fn peek(&self) -> Option<u16> {
        self.units.get(self.at).copied()
    }

    fn peek_at(&self, offset: usize) -> Option<u16> {
        self.units.get(self.at + offset).copied()
    }

    fn eat(&mut self, expected: char) -> bool {
        if self.peek() == Some(unit(expected)) {
            self.at += 1;
            true
        } else {
            false
        }
    }

    fn starts_with(&self, text: &str) -> bool {
        text.encode_utf16().enumerate().all(|(offset, expected)| self.peek_at(offset) == Some(expected))
    }

    fn disjunction(&mut self, flags: Flags) -> Node {
        let mut alternatives: Vec<Node> = vec![self.alternative(flags)];
        while self.eat('|') {
            alternatives.push(self.alternative(flags));
        }
        if alternatives.len() == 1 {
            alternatives.remove(0)
        } else {
            Node::Alternation(alternatives)
        }
    }

    fn alternative(&mut self, flags: Flags) -> Node {
        let mut terms: Vec<Node> = Vec::new();
        while let Some(next) = self.peek() {
            if next == unit('|') || next == unit(')') {
                break;
            }
            terms.push(self.term(flags));
        }
        match terms.len() {
            0 => Node::Empty,
            1 => terms.remove(0),
            _ => Node::Concat(terms),
        }
    }

    fn group_body(&mut self, flags: Flags) -> Node {
        let body: Node = self.disjunction(flags);
        self.eat(')');
        body
    }

    /// The name of `(?<name>`, skipped: names only matter for `\k`, which is refused.
    fn skip_group_name(&mut self) {
        while let Some(next) = self.peek() {
            self.at += 1;
            if next == unit('>') {
                return;
            }
        }
    }

    /// `(?ims-ims:`, after the `(?`: the flags inside, or none when it turns on `i`.
    fn modifiers(&mut self, flags: Flags) -> Option<Flags> {
        let mut inner: Flags = flags;
        let mut adds_ignore_case: bool = false;
        let mut adding: bool = true;
        while let Some(next) = self.peek() {
            self.at += 1;
            match char::from_u32(u32::from(next)).unwrap_or('\0') {
                ':' => break,
                '-' => adding = false,
                'i' => adds_ignore_case |= adding,
                'm' => inner.multiline = adding,
                's' => inner.dot_all = adding,
                _ => {}
            }
        }
        (!adds_ignore_case).then_some(inner)
    }

    fn term(&mut self, flags: Flags) -> Node {
        if self.eat('^') {
            return Node::Assert(Assertion::Start { multiline: flags.multiline });
        }
        if self.eat('$') {
            return Node::Assert(Assertion::End { multiline: flags.multiline });
        }
        if self.starts_with("\\b") || self.starts_with("\\B") {
            let negated: bool = self.peek_at(1) == Some(unit('B'));
            self.at += 2;
            return Node::Assert(Assertion::WordBoundary { negated });
        }
        if self.starts_with("(?<=") || self.starts_with("(?<!") {
            let negated: bool = self.peek_at(3) == Some(unit('!'));
            self.at += 4;
            let body: Node = self.group_body(flags);
            return Node::LookBehind { body: Box::new(body), negated };
        }
        if self.starts_with("(?=") || self.starts_with("(?!") {
            self.at += 3;
            self.group_body(flags);
            return self.quantifier(Node::Unsupported { max_match: Some(0) });
        }
        if self.starts_with("(?:") {
            self.at += 3;
            let body: Node = self.group_body(flags);
            return self.quantifier(Node::Group { body: Box::new(body), capture: false });
        }
        if self.starts_with("(?<") {
            self.at += 3;
            self.skip_group_name();
            let body: Node = self.group_body(flags);
            return self.quantifier(Node::Group { body: Box::new(body), capture: true });
        }
        if self.starts_with("(?") {
            self.at += 2;
            let atom: Node = match self.modifiers(flags) {
                Some(inner) => Node::Group { body: Box::new(self.group_body(inner)), capture: false },
                None => Node::Unsupported { max_match: self.group_body(flags).max_match() },
            };
            return self.quantifier(atom);
        }
        if self.eat('(') {
            let body: Node = self.group_body(flags);
            return self.quantifier(Node::Group { body: Box::new(body), capture: true });
        }
        let atom: Node = match self.peek() {
            Some(open) if open == unit('[') => Node::Units(self.class()),
            Some(backslash) if backslash == unit('\\') => {
                self.at += 1;
                self.atom_escape()
            }
            Some(dot) if dot == unit('.') => {
                self.at += 1;
                if flags.dot_all {
                    Node::Units(UnitSet(vec![(0, 0xFFFF)]))
                } else {
                    Node::Units(UnitSet::of(&LINE_TERMINATORS).complement())
                }
            }
            Some(other) => {
                self.at += 1;
                Node::Units(UnitSet::single(other))
            }
            None => Node::Empty,
        };
        self.quantifier(atom)
    }

    /// A braced quantifier starting here, its length and bounds, or none when the `{` is a
    /// literal. Counts past any limit saturate, which the replication check refuses.
    fn braced_quantifier(&self) -> Option<(usize, u64, Count)> {
        if self.peek() != Some(unit('{')) {
            return None;
        }
        let digits = |offset: &mut usize| -> Option<u64> {
            let start: usize = *offset;
            let mut value: u64 = 0;
            while let Some(digit) = self.peek_at(*offset).filter(|unit| (0x30..=0x39).contains(unit)) {
                value = value.saturating_mul(10).saturating_add(u64::from(digit - 0x30));
                *offset += 1;
            }
            (*offset > start).then_some(value)
        };
        let mut offset: usize = 1;
        let min: u64 = digits(&mut offset)?;
        let max: Count = match self.peek_at(offset) {
            Some(close) if close == unit('}') => Some(min),
            Some(comma) if comma == unit(',') => {
                offset += 1;
                if self.peek_at(offset) == Some(unit('}')) {
                    None
                } else {
                    let max: u64 = digits(&mut offset)?;
                    if self.peek_at(offset) != Some(unit('}')) {
                        return None;
                    }
                    Some(max)
                }
            }
            _ => return None,
        };
        Some((offset + 1, min, max))
    }

    /// `RegExpBuilder::AddQuantifierToAtom`: a quantifier on an atom that can only match the
    /// empty string is dropped, and so is the atom when the quantifier allows no repetition.
    fn quantifier(&mut self, atom: Node) -> Node {
        let (min, max): (u64, Count) = if self.eat('*') {
            (0, None)
        } else if self.eat('+') {
            (1, None)
        } else if self.eat('?') {
            (0, Some(1))
        } else if let Some((length, min, max)) = self.braced_quantifier() {
            self.at += length;
            (min, max)
        } else {
            return atom;
        };
        self.eat('?');
        if atom.max_match() == Some(0) {
            return if min == 0 { Node::Empty } else { atom };
        }
        Node::Repeat { body: Box::new(atom), min, max }
    }

    fn hex(&self, offset: usize, count: usize) -> Option<u16> {
        let digits: Vec<u16> = (0..count).map_while(|index| self.peek_at(offset + index)).collect();
        if digits.len() != count {
            return None;
        }
        digits.iter().try_fold(0u16, |value, digit| char::from_u32(u32::from(*digit)).and_then(|c| c.to_digit(16)).map(|d| value * 16 + d as u16))
    }

    /// A legacy octal escape from here: at most three digits, the value at most 0o377.
    fn octal(&mut self) -> u16 {
        let digit = |parser: &Parser<'_>| parser.peek().filter(|unit| (0x30..=0x37).contains(unit)).map(|unit| unit - 0x30);
        let mut value: u16 = digit(self).unwrap_or(0);
        self.at += 1;
        if let Some(next) = digit(self) {
            value = value * 8 + next;
            self.at += 1;
            if value < 32 {
                if let Some(next) = digit(self) {
                    value = value * 8 + next;
                    self.at += 1;
                }
            }
        }
        value
    }

    /// After the backslash of an escape outside a class.
    fn atom_escape(&mut self) -> Node {
        let Some(next) = self.peek() else {
            return Node::Units(UnitSet::single(unit('\\')));
        };
        let c: char = char::from_u32(u32::from(next)).unwrap_or('\u{FFFD}');
        if let Some(set) = class_escape(c) {
            self.at += 1;
            return Node::Units(set);
        }
        match c {
            'k' if self.named => {
                self.at += 1;
                self.skip_group_name();
                Node::Unsupported { max_match: None }
            }
            'c' => match self.peek_at(1).filter(|letter| char::from_u32(u32::from(*letter)).is_some_and(|c| c.is_ascii_alphabetic())) {
                Some(letter) => {
                    self.at += 2;
                    Node::Units(UnitSet::single(letter % 32))
                }
                None => Node::Units(UnitSet::single(unit('\\'))),
            },
            '1'..='9' => {
                let start: usize = self.at;
                let mut value: u64 = 0;
                while let Some(digit) = self.peek().filter(|unit| (0x30..=0x39).contains(unit)) {
                    value = value.saturating_mul(10).saturating_add(u64::from(digit - 0x30));
                    self.at += 1;
                }
                if value as usize <= self.captures {
                    return Node::Unsupported { max_match: None };
                }
                self.at = start;
                if c == '8' || c == '9' {
                    self.at += 1;
                    return Node::Units(UnitSet::single(next));
                }
                Node::Units(UnitSet::single(self.octal()))
            }
            '0' => Node::Units(UnitSet::single(self.octal())),
            _ => {
                self.at += 1;
                Node::Units(UnitSet::single(self.control_escape(c).unwrap_or(next)))
            }
        }
    }

    /// `\f \n \r \t \v`, and `\xhh` and `\uhhhh` with the digits they need; `x` and `u` alone
    /// otherwise. The escape's letter has been consumed.
    fn control_escape(&mut self, c: char) -> Option<u16> {
        match c {
            'f' => Some(0x0C),
            'n' => Some(0x0A),
            'r' => Some(0x0D),
            't' => Some(0x09),
            'v' => Some(0x0B),
            'x' => {
                let value: u16 = self.hex(0, 2)?;
                self.at += 2;
                Some(value)
            }
            'u' => {
                let value: u16 = self.hex(0, 4)?;
                self.at += 4;
                Some(value)
            }
            _ => None,
        }
    }

    fn class(&mut self) -> UnitSet {
        self.at += 1;
        let negated: bool = self.eat('^');
        let mut ranges: Vec<(u16, u16)> = Vec::new();
        loop {
            match self.peek() {
                None => break,
                Some(close) if close == unit(']') => {
                    self.at += 1;
                    break;
                }
                Some(_) => {}
            }
            let from: ClassAtom = self.class_atom();
            let is_range: bool = self.peek() == Some(unit('-')) && self.peek_at(1).is_some_and(|after| after != unit(']'));
            if !is_range {
                from.add_to(&mut ranges);
                continue;
            }
            self.at += 1;
            let to: ClassAtom = self.class_atom();
            match (&from, &to) {
                (ClassAtom::Unit(from), ClassAtom::Unit(to)) => ranges.push((*from, *to)),
                _ => {
                    from.add_to(&mut ranges);
                    ranges.push((unit('-'), unit('-')));
                    to.add_to(&mut ranges);
                }
            }
        }
        let set: UnitSet = UnitSet::of(&ranges);
        if negated {
            set.complement()
        } else {
            set
        }
    }

    fn class_atom(&mut self) -> ClassAtom {
        let Some(first) = self.peek() else {
            return ClassAtom::Set(UnitSet(Vec::new()));
        };
        self.at += 1;
        if first != unit('\\') {
            return ClassAtom::Unit(first);
        }
        let Some(next) = self.peek() else {
            return ClassAtom::Unit(unit('\\'));
        };
        let c: char = char::from_u32(u32::from(next)).unwrap_or('\u{FFFD}');
        if let Some(set) = class_escape(c) {
            self.at += 1;
            return ClassAtom::Set(set);
        }
        match c {
            'b' => {
                self.at += 1;
                ClassAtom::Unit(0x08)
            }
            'c' => match self.peek_at(1).filter(|control| char::from_u32(u32::from(*control)).is_some_and(|c| c.is_ascii_alphanumeric() || c == '_')) {
                Some(control) => {
                    self.at += 2;
                    ClassAtom::Unit(control % 32)
                }
                None => ClassAtom::Unit(unit('\\')),
            },
            '0'..='7' => ClassAtom::Unit(self.octal()),
            _ => {
                self.at += 1;
                ClassAtom::Unit(self.control_escape(c).unwrap_or(next))
            }
        }
    }
}

enum ClassAtom {
    Unit(u16),
    Set(UnitSet),
}

impl ClassAtom {
    fn add_to(&self, ranges: &mut Vec<(u16, u16)>) {
        match self {
            ClassAtom::Unit(value) => ranges.push((*value, *value)),
            ClassAtom::Set(set) => ranges.extend(set.0.iter().copied()),
        }
    }
}

/// `\d \D \s \S \w \W`.
fn class_escape(c: char) -> Option<UnitSet> {
    let set: UnitSet = match c.to_ascii_lowercase() {
        'd' => UnitSet::of(&DIGITS),
        's' => UnitSet::of(&SPACE),
        'w' => UnitSet::of(&WORD),
        _ => return None,
    };
    Some(if c.is_ascii_uppercase() { set.complement() } else { set })
}

/// V8 decides `[+NamedCaptureGroups]` and counts captures by scanning the whole pattern, so
/// `\1` before its group is still a backreference.
fn scan(units: &[u16]) -> (bool, usize) {
    let mut named: bool = false;
    let mut captures: usize = 0;
    let mut at: usize = 0;
    let mut in_class: bool = false;
    while at < units.len() {
        let current: u16 = units[at];
        if current == unit('\\') {
            at += 2;
            continue;
        }
        if current == unit('[') {
            in_class = true;
        } else if current == unit(']') {
            in_class = false;
        } else if current == unit('(') && !in_class {
            if units.get(at + 1) != Some(&unit('?')) {
                captures += 1;
            } else if units.get(at + 2) == Some(&unit('<')) && !matches!(units.get(at + 3), Some(next) if *next == unit('=') || *next == unit('!')) {
                captures += 1;
                named = true;
            }
        }
        at += 1;
    }
    (named, captures)
}

#[derive(Debug, Clone)]
enum Inst {
    Units(UnitSet),
    Split(usize, usize),
    Jump(usize),
    Assert(Assertion),
    LookBehind { id: usize, negated: bool },
    Match,
}

#[derive(Debug, Clone)]
struct Program(Vec<Inst>);

struct Compiler {
    /// Each lookbehind's body, inner ones first, so a body's own lookbehinds are known before
    /// it runs.
    lookbehinds: Vec<Program>,
}

impl Compiler {
    fn program(&mut self, node: &Node) -> Program {
        let mut insts: Vec<Inst> = Vec::new();
        self.emit(node, &mut insts);
        insts.push(Inst::Match);
        Program(insts)
    }

    fn emit(&mut self, node: &Node, insts: &mut Vec<Inst>) {
        match node {
            Node::Empty | Node::Unsupported { .. } => {}
            Node::Units(set) => insts.push(Inst::Units(set.clone())),
            Node::Assert(assertion) => insts.push(Inst::Assert(*assertion)),
            Node::Concat(nodes) => nodes.iter().for_each(|node| self.emit(node, insts)),
            Node::Group { body, .. } => self.emit(body, insts),
            Node::Alternation(nodes) => {
                let mut jumps: Vec<usize> = Vec::new();
                for (index, node) in nodes.iter().enumerate() {
                    if index + 1 < nodes.len() {
                        let split: usize = insts.len();
                        insts.push(Inst::Split(split + 1, 0));
                        self.emit(node, insts);
                        jumps.push(insts.len());
                        insts.push(Inst::Jump(0));
                        let next: usize = insts.len();
                        insts[split] = Inst::Split(split + 1, next);
                    } else {
                        self.emit(node, insts);
                    }
                }
                let end: usize = insts.len();
                for jump in jumps {
                    insts[jump] = Inst::Jump(end);
                }
            }
            Node::Repeat { body, min, max } => {
                for _ in 0..*min {
                    self.emit(body, insts);
                }
                match max {
                    None => {
                        let split: usize = insts.len();
                        insts.push(Inst::Split(split + 1, 0));
                        self.emit(body, insts);
                        insts.push(Inst::Jump(split));
                        let end: usize = insts.len();
                        insts[split] = Inst::Split(split + 1, end);
                    }
                    Some(max) => {
                        let mut splits: Vec<usize> = Vec::new();
                        for _ in *min..*max {
                            splits.push(insts.len());
                            insts.push(Inst::Split(insts.len() + 1, 0));
                            self.emit(body, insts);
                        }
                        let end: usize = insts.len();
                        for split in splits {
                            insts[split] = Inst::Split(split + 1, end);
                        }
                    }
                }
            }
            Node::LookBehind { body, negated } => {
                let program: Program = self.program(body);
                self.lookbehinds.push(program);
                insts.push(Inst::LookBehind { id: self.lookbehinds.len() - 1, negated: *negated });
            }
        }
    }
}

impl Program {
    /// For each position, whether some stretch of the text ending there matches: every start
    /// position's threads run together, so the work is the text's length times the program's.
    fn ends(&self, text: &[u16], lookbehinds: &[Vec<bool>], stop_at_first: bool) -> Vec<bool> {
        let mut ends: Vec<bool> = vec![false; text.len() + 1];
        let mut current: Vec<usize> = Vec::new();
        let mut seen: Vec<usize> = vec![usize::MAX; self.0.len()];
        for position in 0..=text.len() {
            let mut threads: Vec<usize> = Vec::new();
            let mut stack: Vec<usize> = current.clone();
            stack.push(0);
            while let Some(pc) = stack.pop() {
                if seen[pc] == position {
                    continue;
                }
                seen[pc] = position;
                match &self.0[pc] {
                    Inst::Units(_) => threads.push(pc),
                    Inst::Match => ends[position] = true,
                    Inst::Jump(target) => stack.push(*target),
                    Inst::Split(first, second) => {
                        stack.push(*second);
                        stack.push(*first);
                    }
                    Inst::Assert(assertion) => {
                        if holds(*assertion, text, position) {
                            stack.push(pc + 1);
                        }
                    }
                    Inst::LookBehind { id, negated } => {
                        if lookbehinds[*id][position] != *negated {
                            stack.push(pc + 1);
                        }
                    }
                }
            }
            if stop_at_first && ends[position] {
                return ends;
            }
            current.clear();
            if let Some(&value) = text.get(position) {
                for pc in threads {
                    if let Inst::Units(set) = &self.0[pc] {
                        if set.contains(value) {
                            current.push(pc + 1);
                        }
                    }
                }
            }
        }
        ends
    }
}

fn holds(assertion: Assertion, text: &[u16], position: usize) -> bool {
    let before: Option<u16> = position.checked_sub(1).and_then(|index| text.get(index)).copied();
    let after: Option<u16> = text.get(position).copied();
    match assertion {
        Assertion::Start { multiline } => before.is_none() || (multiline && before.is_some_and(is_line_terminator)),
        Assertion::End { multiline } => after.is_none() || (multiline && after.is_some_and(is_line_terminator)),
        Assertion::WordBoundary { negated } => (before.is_some_and(is_word) != after.is_some_and(is_word)) != negated,
    }
}

/// A pattern V8's linear-time engine accepts, ready to match.
#[derive(Debug, Clone)]
pub struct LinearRegex {
    program: Program,
    lookbehinds: Vec<Program>,
}

impl LinearRegex {
    /// `new RegExp(pattern, "l")`, or none where V8 throws.
    pub fn new(pattern: &str) -> Option<LinearRegex> {
        if !is_valid_js_regex(pattern) {
            return None;
        }
        let units: Vec<u16> = pattern.encode_utf16().collect();
        let (named, captures) = scan(&units);
        let mut parser: Parser<'_> = Parser { units: &units, at: 0, named, captures };
        let tree: Node = parser.disjunction(Flags { multiline: false, dot_all: false });
        if parser.at != units.len() || !tree.can_be_handled(1, false) {
            return None;
        }
        let mut compiler: Compiler = Compiler { lookbehinds: Vec::new() };
        let program: Program = compiler.program(&tree);
        Some(LinearRegex { program, lookbehinds: compiler.lookbehinds })
    }

    /// `RegExp.prototype.test` from the start of the text.
    pub fn test(&self, text: &str) -> bool {
        let units: Vec<u16> = text.encode_utf16().collect();
        let mut tables: Vec<Vec<bool>> = Vec::with_capacity(self.lookbehinds.len());
        for lookbehind in &self.lookbehinds {
            let table: Vec<bool> = lookbehind.ends(&units, &tables, false);
            tables.push(table);
        }
        self.program.ends(&units, &tables, true).iter().any(|end| *end)
    }
}

/// `foldRegexPatternCase`: email rules are matched against a lower-cased address, so
/// lower-casing the pattern's own characters gives what the `i` flag would. An escaped
/// character keeps its case, because that changes its meaning (`\D` is not `\d`).
pub fn fold_regex_pattern_case(raw: &str) -> String {
    let units: Vec<u16> = raw.encode_utf16().collect();
    let mut folded: Vec<u16> = Vec::with_capacity(units.len());
    let mut at: usize = 0;
    while at < units.len() {
        let current: u16 = units[at];
        if current == unit('\\') && at + 1 < units.len() {
            folded.extend([current, units[at + 1]]);
            at += 2;
            continue;
        }
        match char::from_u32(u32::from(current)) {
            Some(c) => {
                let mut buffer: [u16; 2] = [0; 2];
                for lower in c.to_lowercase() {
                    folded.extend_from_slice(lower.encode_utf16(&mut buffer));
                }
            }
            None => folded.push(current),
        }
        at += 1;
    }
    String::from_utf16_lossy(&folded)
}

/// `compileLinearEmailPattern`: a customer's email pattern on the linear-time engine, so no
/// input can make it backtrack; none when it cannot run there.
pub fn compile_linear_email_pattern(raw: &str) -> Option<LinearRegex> {
    LinearRegex::new(&fold_regex_pattern_case(raw))
}
