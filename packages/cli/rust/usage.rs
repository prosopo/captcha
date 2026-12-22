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

//! The help text yargs 18 prints for the provider CLI (usage.js's `help`, laid out by cliui 9
//! with wrap-ansi 9), for `--help` and above the message of a refused command line. The texts
//! are argv.ts's and the commands' definitions.

/// yargs' widest wrap, and its wrap when stdout is not a terminal, as in the provider container.
const MAX_WRAP: usize = 80;

/// `windowWidth()`: stdout's terminal width (`process.stdout.columns`), at most 80; 80 when
/// stdout is not a terminal.
pub fn wrap_width() -> usize {
    terminal_columns().filter(|columns| *columns > 0).map_or(MAX_WRAP, |columns| columns.min(MAX_WRAP))
}

#[cfg(unix)]
fn terminal_columns() -> Option<usize> {
    use std::io::IsTerminal;
    if !std::io::stdout().is_terminal() {
        return None;
    }
    let mut size: libc::winsize = libc::winsize { ws_row: 0, ws_col: 0, ws_xpixel: 0, ws_ypixel: 0 };
    // SAFETY: TIOCGWINSZ writes a `winsize` into the one it is given, which lives for the call.
    let read: libc::c_int = unsafe { libc::ioctl(libc::STDOUT_FILENO, libc::TIOCGWINSZ, &mut size) };
    (read == 0).then_some(usize::from(size.ws_col))
}

#[cfg(not(unix))]
fn terminal_columns() -> Option<usize> {
    None
}

const TOP_USAGE: &str = "Usage: $0 [global options] <command> [options]";

/// A switch in a help group, and what yargs shows after it.
struct Entry {
    name: &'static str,
    positional: bool,
    describe: &'static str,
    kind: Option<&'static str>,
    required: bool,
    choices: &'static [&'static str],
    default: Option<&'static str>,
}

impl Entry {
    const fn option(name: &'static str, describe: &'static str, kind: Option<&'static str>) -> Entry {
        Entry { name, positional: false, describe, kind, required: false, choices: &[], default: None }
    }

    const fn required(self) -> Entry {
        Entry { required: true, ..self }
    }

    const fn choices(self, choices: &'static [&'static str]) -> Entry {
        Entry { choices, ..self }
    }

    const fn default(self, default: &'static str) -> Entry {
        Entry { default: Some(default), ..self }
    }

    const fn positional(self) -> Entry {
        Entry { positional: true, ..self }
    }

    fn switch(&self) -> String {
        if self.positional {
            self.name.to_string()
        } else {
            format!("--{}", self.name)
        }
    }

    /// The bracketed type, `[required]`, choices and default, in yargs' order.
    fn extra(&self) -> String {
        let mut parts: Vec<String> = Vec::new();
        if let Some(kind) = self.kind {
            parts.push(format!("[{kind}]"));
        }
        if self.required {
            parts.push("[required]".to_string());
        }
        if !self.choices.is_empty() {
            let choices: Vec<String> = self.choices.iter().map(|choice| format!("\"{choice}\"")).collect();
            parts.push(format!("[choices: {}]", choices.join(", ")));
        }
        if let Some(default) = self.default {
            parts.push(format!("[default: {default}]"));
        }
        parts.join(" ")
    }
}

/// The options every context shows: yargs' own, then argv.ts's globals.
const GLOBAL_OPTIONS: [Entry; 4] = [
    Entry::option("help", "Show help", Some("boolean")),
    Entry::option("version", "Show version number", Some("boolean")),
    Entry::option("api", "", Some("boolean")).default("false"),
    Entry::option("adminApi", "", Some("boolean")).default("false"),
];

const TIERS: &[&str] = &["free", "professional", "enterprise"];
const SITE_KEY_DESCRIBE: &str = "The AccountId of the application to register the Site Key with";
const FRICTIONLESS_THRESHOLD: &str = "Score above which a puzzle is served (lower rung of the ladder)";
const FRICTIONLESS_IMAGE_THRESHOLD: &str = "Score at or above which an image captcha is served (upper rung of the ladder)";

/// A command as argv.ts registers it: its command string, description, and the positionals and
/// options its builder describes.
struct Command {
    command: &'static str,
    describe: &'static str,
    positionals: &'static [Entry],
    options: &'static [Entry],
}

const COMMANDS: [Command; 10] = [
    Command { command: "ensure_indexes", describe: "Ensure indexes for internal database", positionals: &[], options: &[] },
    Command { command: "ensure_external_indexes", describe: "Ensure indexes for external database", positionals: &[], options: &[] },
    Command {
        command: "provider_set_data_set",
        describe: "Add a dataset as a Provider",
        positionals: &[],
        options: &[Entry::option("file", "The file path of a JSON dataset file", Some("string")).required()],
    },
    Command {
        command: "detector_pool_set",
        describe: "Replace the detector pool with one read from stdin. Restart the provider to load it.",
        positionals: &[],
        options: &[],
    },
    Command { command: "store_captchas", describe: "Store captcha records externally for billing purposes", positionals: &[], options: &[] },
    Command {
        command: "update_spam_email_domains",
        describe: "Update spam email domains from configured URLs",
        positionals: &[],
        options: &[Entry::option("dryRun", "Report the before/after domain counts without writing", Some("boolean")).default("false")],
    },
    Command {
        command: "spam_email_domain_set",
        describe: "Hand-add a spam email domain the list sync never expires (block) or never flags (allow)",
        positionals: &[],
        options: &[
            Entry::option("domain", "The email domain", Some("string")).required(),
            Entry::option("kind", "block: always flag it; allow: never flag it", None).required().choices(&["block", "allow"]),
        ],
    },
    Command {
        command: "site_key_register <sitekey> <tier>",
        describe: "Register a Site Key",
        positionals: &[Entry::option("sitekey", SITE_KEY_DESCRIBE, Some("string")).required().positional()],
        options: &[
            Entry::option("tier", SITE_KEY_DESCRIBE, Some("string")),
            Entry::option("captcha_type", "Captcha type for settings", Some("string")),
            Entry::option("domains", "Domains for settings", Some("array")),
            Entry::option("frictionless_threshold", FRICTIONLESS_THRESHOLD, Some("number")),
            Entry::option("frictionless_image_threshold", FRICTIONLESS_IMAGE_THRESHOLD, Some("number")),
            Entry::option("pow_difficulty", "POW difficulty for settings", Some("number")),
            Entry::option("image_threshold", "Image threshold for settings", Some("number")),
            Entry::option("image_max_rounds", "Image max rounds for settings", Some("number")),
            Entry::option("image_min_rounds", "Image min rounds for settings", Some("number")),
        ],
    },
    Command {
        command: "site_key_register_api <sitekey> <url>",
        describe: "Register a Site Key",
        positionals: &[
            Entry::option("sitekey", SITE_KEY_DESCRIBE, Some("string")).required().positional(),
            Entry::option("tier", "The tier of the account", None).choices(TIERS).positional(),
        ],
        options: &[
            Entry::option("url", "Provider URL to register the Site Key with", Some("string")).required(),
            Entry::option("captcha_type", "Captcha type for settings", Some("string")),
            Entry::option("frictionless_threshold", FRICTIONLESS_THRESHOLD, Some("number")),
            Entry::option("frictionless_image_threshold", FRICTIONLESS_IMAGE_THRESHOLD, Some("number")),
            Entry::option("domains", "URLs for settings", Some("array")),
            Entry::option("pow_difficulty", "POW difficulty for settings", Some("number")),
            Entry::option("image_threshold", "Image threshold for settings", Some("number")),
            Entry::option("image_max_rounds", "Max image rounds", Some("number")),
            Entry::option("image_min_rounds", "Min image rounds", Some("number")),
        ],
    },
    Command { command: "version", describe: "Return the version of the software", positionals: &[], options: &[] },
];

fn command_name(command: &Command) -> &'static str {
    command.command.split(' ').next().unwrap_or_default()
}

/// `path.basename($0)`: the name yargs shows for the program, from how it was invoked.
pub fn script_name(argv0: &str) -> String {
    argv0.trim_end_matches('/').rsplit('/').next().unwrap_or_default().to_string()
}

/// `--version`: the `version` of the nearest package.json up from the working directory, where
/// the bundled CLI's yargs looks, or `unknown`. The provider image's package.json has none.
pub fn guessed_version() -> String {
    let mut dir: Option<std::path::PathBuf> = std::env::current_dir().ok();
    while let Some(current) = dir {
        let manifest: std::path::PathBuf = current.join("package.json");
        if manifest.is_file() {
            return std::fs::read_to_string(&manifest)
                .ok()
                .and_then(|text| serde_json::from_str::<serde_json::Value>(&text).ok())
                .and_then(|package| package.get("version").and_then(serde_json::Value::as_str).map(str::to_string))
                .unwrap_or_else(|| "unknown".to_string());
        }
        dir = current.parent().map(std::path::Path::to_path_buf);
    }
    "unknown".to_string()
}

/// The help yargs prints: the top-level help, or a command's when `command` names one, wrapped
/// to the terminal as yargs wraps it.
pub fn help(script: &str, command: Option<&str>) -> String {
    help_wrapped(script, command, wrap_width())
}

fn help_wrapped(script: &str, command: Option<&str>, wrap: usize) -> String {
    let mut ui: Ui = Ui::new(wrap);
    let found: Option<&Command> = command.and_then(|name| COMMANDS.iter().find(|candidate| command_name(candidate) == name));
    match found {
        None => {
            ui.div(vec![Col::text(TOP_USAGE.replace("$0", script))]);
            ui.div(vec![Col::from_string("")]);
            ui.div(vec![Col::from_string("Commands:")]);
            let width: usize = COMMANDS.iter().map(|command| width_of(&format!("{script} {}", command.command))).max().unwrap_or(0).min(wrap / 2) + 4;
            for command in &COMMANDS {
                ui.span(vec![Col::text(format!("{script} {}", command.command)).padding([0, 2, 0, 2]).width(width), Col::text(command.describe.to_string())]);
                ui.div(vec![Col::from_string("")]);
            }
            ui.div(vec![Col::from_string("")]);
            group(&mut ui, wrap, "Options:", &GLOBAL_OPTIONS.iter().collect::<Vec<&Entry>>());
        }
        Some(command) => {
            ui.div(vec![Col::text(format!("{script} {}", command.command))]);
            ui.div(vec![Col::text(command.describe.to_string()).padding([1, 0, 0, 0])]);
            ui.div(vec![Col::from_string("")]);
            group(&mut ui, wrap, "Positionals:", &command.positionals.iter().collect::<Vec<&Entry>>());
            group(&mut ui, wrap, "Options:", &GLOBAL_OPTIONS.iter().chain(command.options).collect::<Vec<&Entry>>());
        }
    }
    trim_end_whitespace(&ui.render())
}

fn group(ui: &mut Ui, wrap: usize, name: &str, entries: &[&Entry]) {
    if entries.is_empty() {
        return;
    }
    ui.div(vec![Col::from_string(name)]);
    let width: usize = entries.iter().map(|entry| width_of(&entry.switch())).max().unwrap_or(0).min(wrap / 2) + 4;
    for entry in entries {
        ui.span(vec![Col::text(entry.switch()).padding([0, 2, 0, 2]).width(width), Col::from_string(entry.describe)]);
        let extra: String = entry.extra();
        if extra.is_empty() {
            ui.div(vec![Col::from_string("")]);
        } else {
            ui.div(vec![Col::text(extra).padding([0, 0, 0, 2]).align_right()]);
        }
    }
    ui.div(vec![Col::from_string("")]);
}

/// What yargs writes to stderr for a refused command line: the help, a blank line, the message.
pub(crate) fn refusal_wrapped(script: &str, command: Option<&str>, message: &str, wrap: usize) -> String {
    format!("{}\n\n{message}\n", help_wrapped(script, command, wrap))
}

/// `.replace(/\s*$/, "")`.
fn trim_end_whitespace(text: &str) -> String {
    text.trim_end_matches(|c: char| c.is_whitespace()).to_string()
}

/// `string-width` for the help's text, which is ASCII.
fn width_of(text: &str) -> usize {
    text.chars().count()
}

const TOP: usize = 0;
const RIGHT: usize = 1;
const BOTTOM: usize = 2;
const LEFT: usize = 3;

/// A cliui column.
#[derive(Clone)]
struct Col {
    text: String,
    padding: [usize; 4],
    width: Option<usize>,
    align_right: bool,
}

impl Col {
    fn text(text: impl Into<String>) -> Col {
        Col { text: text.into(), padding: [0; 4], width: None, align_right: false }
    }

    /// `colFromString`: the text's own leading and trailing whitespace as its padding.
    fn from_string(text: &str) -> Col {
        let trailing: usize = text.len() - text.trim_end().len();
        let leading: usize = text.len() - text.trim_start().len();
        Col { text: text.to_string(), padding: [0, trailing, 0, leading], width: None, align_right: false }
    }

    fn padding(self, padding: [usize; 4]) -> Col {
        Col { padding, ..self }
    }

    fn width(self, width: usize) -> Col {
        Col { width: Some(width), ..self }
    }

    fn align_right(self) -> Col {
        Col { align_right: true, ..self }
    }

    /// `negatePadding`.
    fn inner_width(&self) -> usize {
        self.width.unwrap_or(0).saturating_sub(self.padding[LEFT] + self.padding[RIGHT])
    }
}

struct Row {
    cols: Vec<Col>,
    span: bool,
}

struct Line {
    text: String,
    span: bool,
    hidden: bool,
}

/// cliui's `UI`, wrapping on.
struct Ui {
    width: usize,
    rows: Vec<Row>,
}

impl Ui {
    fn new(width: usize) -> Ui {
        Ui { width, rows: Vec::new() }
    }

    fn div(&mut self, cols: Vec<Col>) {
        self.rows.push(Row { cols, span: false });
    }

    fn span(&mut self, cols: Vec<Col>) {
        self.rows.push(Row { cols, span: true });
    }

    fn render(&mut self) -> String {
        let mut lines: Vec<Line> = Vec::new();
        let width: usize = self.width;
        for row in &mut self.rows {
            row_to_string(width, row, &mut lines);
        }
        lines.into_iter().filter(|line| !line.hidden).map(|line| line.text).collect::<Vec<String>>().join("\n")
    }
}

fn row_to_string(ui_width: usize, row: &mut Row, lines: &mut Vec<Line>) {
    for (r, rrow) in rasterize(ui_width, row).into_iter().enumerate() {
        let mut out: String = String::new();
        for (c, cell) in rrow.iter().enumerate() {
            let col: &Col = &row.cols[c];
            let wrap_width: usize = col.inner_width();
            let mut ts: String = cell.clone();
            if wrap_width > width_of(&ts) {
                ts.push_str(&" ".repeat(wrap_width - width_of(&ts)));
            }
            if col.align_right {
                ts = align_right(&ts, wrap_width);
                if width_of(&ts) < wrap_width {
                    ts.push_str(&" ".repeat(col.width.unwrap_or(0) - width_of(&ts) - 1));
                }
            }
            out.push_str(&" ".repeat(col.padding[LEFT]));
            out.push_str(&ts);
            out.push_str(&" ".repeat(col.padding[RIGHT]));
            if r == 0 {
                if let Some(previous) = lines.last_mut() {
                    out = render_inline(out, previous);
                }
            }
        }
        lines.push(Line { text: out.trim_end_matches(' ').to_string(), span: row.span, hidden: false });
    }
}

/// `renderInline`: a row that fits after the span above it shares its line.
fn render_inline(source: String, previous: &mut Line) -> String {
    let leading: usize = source.len() - source.trim_start_matches(' ').len();
    let target_width: usize = width_of(previous.text.trim_end());
    if !previous.span || leading < target_width {
        return source;
    }
    previous.hidden = true;
    format!("{}{}{}", previous.text.trim_end(), " ".repeat(leading - target_width), source.trim_start())
}

fn align_right(text: &str, width: usize) -> String {
    let trimmed: &str = text.trim();
    let text_width: usize = width_of(trimmed);
    if text_width < width {
        format!("{}{trimmed}", " ".repeat(width - text_width))
    } else {
        trimmed.to_string()
    }
}

fn rasterize(ui_width: usize, row: &mut Row) -> Vec<Vec<String>> {
    let widths: Vec<usize> = column_widths(ui_width, &row.cols);
    let mut rrows: Vec<Vec<String>> = Vec::new();
    for (c, col) in row.cols.iter_mut().enumerate() {
        col.width = Some(widths[c]);
        let mut wrapped: Vec<String> = wrap_ansi(&col.text, col.inner_width()).split('\n').map(str::to_string).collect();
        let mut padded: Vec<String> = vec![String::new(); col.padding[TOP]];
        padded.append(&mut wrapped);
        padded.extend(std::iter::repeat_n(String::new(), col.padding[BOTTOM]));
        for (r, line) in padded.into_iter().enumerate() {
            if rrows.len() <= r {
                rrows.push(Vec::new());
            }
            let rrow: &mut Vec<String> = &mut rrows[r];
            while rrow.len() < c {
                rrow.push(String::new());
            }
            rrow.push(line);
        }
    }
    rrows
}

/// `columnWidths`: set widths kept, the rest share what is left.
fn column_widths(ui_width: usize, cols: &[Col]) -> Vec<usize> {
    let set: usize = cols.iter().filter_map(|col| col.width).sum();
    let unset: usize = cols.iter().filter(|col| col.width.is_none()).count();
    let remaining: i64 = ui_width as i64 - set as i64;
    let unset_width: i64 = if unset > 0 { remaining.div_euclid(unset as i64) } else { 0 };
    cols.iter()
        .map(|col| match col.width {
            Some(width) => width,
            None => {
                let min_width: usize = 1 + col.padding[LEFT] + col.padding[RIGHT];
                (unset_width.max(0) as usize).max(min_width)
            }
        })
        .collect()
}

/// wrap-ansi 9 with `{ hard: true }`, for text without escape codes.
fn wrap_ansi(text: &str, columns: usize) -> String {
    text.replace("\r\n", "\n").split('\n').map(|line| wrap_line(line, columns)).collect::<Vec<String>>().join("\n")
}

fn wrap_line(text: &str, columns: usize) -> String {
    if text.trim().is_empty() {
        return String::new();
    }
    let words: Vec<&str> = text.split(' ').collect();
    let mut rows: Vec<String> = vec![String::new()];
    for (index, word) in words.iter().enumerate() {
        let last: &mut String = rows.last_mut().expect("a row");
        *last = last.trim_start().to_string();
        let mut row_length: usize = width_of(rows.last().expect("a row"));
        if index != 0 && row_length > 0 {
            rows.last_mut().expect("a row").push(' ');
            row_length += 1;
        }
        let length: usize = width_of(word);
        if length > columns {
            let remaining: i64 = columns as i64 - row_length as i64;
            let starting_this_line: i64 = 1 + (length as i64 - remaining - 1).div_euclid(columns as i64);
            let starting_next_line: i64 = (length as i64 - 1).div_euclid(columns as i64);
            if starting_next_line < starting_this_line {
                rows.push(String::new());
            }
            wrap_word(&mut rows, word, columns);
            continue;
        }
        if row_length + length > columns && row_length > 0 && length > 0 {
            rows.push(String::new());
        }
        rows.last_mut().expect("a row").push_str(word);
    }
    rows.iter().map(|row| trim_spaces_right(row)).collect::<Vec<String>>().join("\n")
}

/// `wrapWord`: a word longer than the columns broken across rows.
fn wrap_word(rows: &mut Vec<String>, word: &str, columns: usize) {
    let characters: Vec<char> = word.chars().collect();
    let mut visible: usize = width_of(rows.last().expect("a row"));
    for (index, character) in characters.iter().enumerate() {
        if visible + 1 <= columns {
            rows.last_mut().expect("a row").push(*character);
        } else {
            rows.push(character.to_string());
            visible = 0;
        }
        visible += 1;
        if visible == columns && index < characters.len() - 1 {
            rows.push(String::new());
            visible = 0;
        }
    }
    if visible == 0 && !rows.last().expect("a row").is_empty() && rows.len() > 1 {
        let tail: String = rows.pop().expect("a row");
        rows.last_mut().expect("a row").push_str(&tail);
    }
}

/// `stringVisibleTrimSpacesRight`.
fn trim_spaces_right(row: &str) -> String {
    let words: Vec<&str> = row.split(' ').collect();
    let mut last: usize = words.len();
    while last > 0 && words[last - 1].is_empty() {
        last -= 1;
    }
    if last == words.len() {
        return row.to_string();
    }
    format!("{}{}", words[..last].join(" "), words[last..].concat())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::Value;

    const VECTORS: &str = include_str!("equivalence/usage-vectors.json");

    /// The Node stderr up to its stack frames, which name the TS sources and have no Rust
    /// counterpart.
    fn without_stack(stderr: &str) -> String {
        stderr.lines().filter(|line| !line.starts_with("    at ")).map(|line| format!("{line}\n")).collect()
    }

    #[test]
    fn refusals_print_what_yargs_prints() {
        let vectors: Value = serde_json::from_str(VECTORS).expect("vectors");
        let script: &str = vectors["scriptName"].as_str().expect("a script name");
        let mut checked: usize = 0;
        for case in vectors["outcomes"].as_array().expect("outcomes") {
            let line: Vec<String> = serde_json::from_value(case["line"].clone()).expect("a line");
            let expected: String = without_stack(case["stderr"].as_str().expect("stderr"));
            let refused = crate::commands::invocation(&line);
            let refusal: crate::commands::Refusal = match &refused {
                crate::commands::Invocation::Refused(refusal) => refusal.clone(),
                other => crate::commands::thrown_before_ready(other).unwrap_or_else(|| panic!("{line:?} is not refused: {refused:?}")),
            };
            assert_eq!(case["exit"], serde_json::json!(1), "{line:?}");
            match refusal.output_wrapped(script, MAX_WRAP) {
                Some(output) => assert_eq!(output, expected, "{line:?}"),
                None => assert!(expected.lines().any(|text| text == refusal.crash_line()), "{line:?}: {expected}"),
            }
            checked += 1;
        }
        assert!(checked > 40);
    }

    #[test]
    fn the_help_flag_prints_what_yargs_prints() {
        let vectors: Value = serde_json::from_str(VECTORS).expect("vectors");
        let script: &str = vectors["scriptName"].as_str().expect("a script name");
        for case in vectors["help"].as_array().expect("help") {
            let line: Vec<String> = serde_json::from_value(case["line"].clone()).expect("a line");
            let crate::commands::Invocation::Help(command) = crate::commands::invocation(&line) else {
                panic!("{line:?} does not ask for help");
            };
            assert_eq!(format!("{}\n", help_wrapped(script, command.as_deref(), MAX_WRAP)), case["stdout"].as_str().expect("stdout"), "{line:?}");
            assert_eq!(case["exit"], serde_json::json!(0));
        }
    }

    #[test]
    fn wraps_to_a_narrow_terminal_as_yargs_does() {
        let vectors: Value = serde_json::from_str(VECTORS).expect("vectors");
        let script: &str = vectors["scriptName"].as_str().expect("a script name");
        let cases: &Vec<Value> = vectors["narrow"].as_array().expect("narrow");
        for case in cases {
            let columns: usize = usize::try_from(case["columns"].as_u64().expect("columns")).expect("columns");
            let line: Vec<String> = serde_json::from_value(case["line"].clone()).expect("a line");
            match crate::commands::invocation(&line) {
                crate::commands::Invocation::Help(command) => {
                    assert_eq!(format!("{}\n", help_wrapped(script, command.as_deref(), columns)), case["stdout"].as_str().expect("stdout"), "{columns} {line:?}");
                    assert_eq!(case["exit"], serde_json::json!(0));
                }
                crate::commands::Invocation::Refused(refusal) => {
                    assert_eq!(refusal.output_wrapped(script, columns).as_deref(), case["stderr"].as_str(), "{columns} {line:?}");
                    assert_eq!(case["exit"], serde_json::json!(1));
                }
                other => panic!("{line:?}: {other:?}"),
            }
        }
        assert_eq!(cases.len(), 16);
    }

    #[test]
    fn wraps_as_wrap_ansi_does() {
        assert_eq!(wrap_line("Replace the detector pool with one read from stdin.", 30), "Replace the detector pool with\none read from stdin.");
        assert_eq!(wrap_line("abcdefghij", 4), "abcd\nefgh\nij");
        assert_eq!(wrap_line("  ", 10), "");
    }

    #[test]
    fn names_the_program_by_its_file() {
        assert_eq!(script_name("/usr/src/app/provider.cli.bundle.js"), "provider.cli.bundle.js");
        assert_eq!(script_name("prosopo-provider"), "prosopo-provider");
    }
}
