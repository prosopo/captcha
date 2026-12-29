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

//! The CLI's commands (argv.ts, commands/*.ts): their command lines read as the yargs set-up
//! reads them, its checks (demanded arguments, positional count, choices) and the site-key
//! middleware in its order, each handler's own argument parsing, and the handlers.

use crate::start::version;
use prosopo_api::{ClientOptions, ProviderApi};
use prosopo_api_route::schema::{array, coerce_number, number, object, string, Schema};
use prosopo_api_route::ValidationError;
use prosopo_api_route::Validate;
use prosopo_common::coded::{ErrorCode, ErrorSite, ProsopoError as CodedError, Thrown};
use prosopo_common::ProsopoError;
use prosopo_database::captcha::CaptchaDatabase;
use prosopo_database::clients::{ClientRecord, HandAddedSpamEmailDomainKind};
use prosopo_database::provider::ProviderDatabase;
use prosopo_database::{MongoConnectionTimeouts, MongoDatabase};
use prosopo_env::ProviderEnvironment;
use prosopo_logger::{get_logger, ErrorObject, LogLevel, LogRecord, Logger};
use prosopo_provider::ip_validation::encode_string_address;
use prosopo_database::errors::thrown_message;
use prosopo_provider::tasks::schedulers::{store_commitments_external, update_spam_email_domains};
use prosopo_provider::tasks::detection::{filter_pool_bundles, is_open_detector_format_enabled, persist_detector_bundle_pool, PoolBundle, DEFAULT_DETECTOR_POOL_DIR};
use prosopo_provider::tasks::spam_sync::UpdateSpamEmailDomainsOptions;
use prosopo_types::api_types::ReplaceDetectorPoolBody;
use prosopo_types::captcha_type::selectable_captcha_type_schema;
use prosopo_types::client::Tier;
use prosopo_types::settings::{
    frictionless_types_default, FRICTIONLESS_IMAGE_THRESHOLD_DEFAULT, ICON_ORDER_TOLERANCE_DEFAULT, IMAGE_MAX_ROUNDS_DEFAULT, IMAGE_MIN_ROUNDS_DEFAULT,
    IP_DETECTOR_RISK_WEIGHT_DEFAULT, PUZZLE_MAX_DIFFICULTY_DEFAULT, PUZZLE_TOLERANCE_DEFAULT,
};
use serde_json::{json, Map, Value};
use std::collections::{BTreeSet, HashMap};
use std::future::Future;
use std::path::Path;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
enum Kind {
    Boolean,
    String,
    Number,
    Array,
}

/// An option a command declares, and the type yargs reads it as.
fn option_kind(command: &str, name: &str) -> Option<Kind> {
    let registration: bool = matches!(command, "site_key_register" | "site_key_register_api");
    match name {
        "api" | "adminApi" | "help" | "version" => Some(Kind::Boolean),
        "file" if command == "provider_set_data_set" => Some(Kind::String),
        "dryRun" if command == "update_spam_email_domains" => Some(Kind::Boolean),
        "domain" if command == "spam_email_domain_set" => Some(Kind::String),
        "url" if command == "site_key_register_api" => Some(Kind::String),
        "tier" | "captcha_type" if registration => Some(Kind::String),
        "domains" if registration => Some(Kind::Array),
        "frictionless_threshold" | "frictionless_image_threshold" | "pow_difficulty" | "image_threshold" | "image_max_rounds" | "image_min_rounds"
            if registration =>
        {
            Some(Kind::Number)
        }
        _ => None,
    }
}

/// yargs' camel-case expansion of a hyphenated name.
fn camel(name: &str) -> String {
    let mut out: String = String::new();
    let mut upper: bool = false;
    for c in name.chars() {
        if c == '-' {
            upper = true;
        } else if upper {
            out.extend(c.to_uppercase());
            upper = false;
        } else {
            out.push(c);
        }
    }
    out
}

/// `Number(text)` for a command-line value.
fn js_number(text: &str) -> f64 {
    prosopo_api_route::schema::string_to_number(text)
}

fn looks_like_number(text: &str) -> bool {
    !text.trim().is_empty() && !js_number(text).is_nan()
}

/// A value yargs read: a JSON value, or NaN (`Number("x")`).
#[derive(Debug, Clone, PartialEq)]
enum Arg {
    Value(Value),
    NaN,
}

fn number_arg(text: &str) -> Arg {
    let number: f64 = js_number(text);
    if number.is_nan() {
        Arg::NaN
    } else {
        Arg::Value(json!(number))
    }
}

/// What yargs-parser makes of a command line, for the options the commands declare.
#[derive(Debug, Default)]
struct Parsed {
    positionals: Vec<String>,
    options: Map<String, Value>,
    nan: BTreeSet<String>,
}

impl Parsed {
    fn set(&mut self, name: &str, value: Arg, kind: Option<Kind>) {
        let key: String = camel(name);
        if key != name && !name.contains('_') {
            self.set_one(&key, value.clone(), kind);
        }
        self.set_one(name, value, kind);
    }

    /// A repeated option collects its values, as `duplicate-arguments-array` does.
    fn set_one(&mut self, name: &str, value: Arg, kind: Option<Kind>) {
        let value: Value = match value {
            Arg::NaN => {
                self.nan.insert(name.to_string());
                Value::Null
            }
            Arg::Value(value) => value,
        };
        match (self.options.get_mut(name), kind) {
            (Some(Value::Array(items)), Some(Kind::Array)) => match value {
                Value::Array(more) => items.extend(more),
                other => items.push(other),
            },
            (Some(existing), _) if kind != Some(Kind::Array) => {
                let previous: Value = existing.take();
                *existing = match previous {
                    Value::Array(mut items) => {
                        items.push(value);
                        Value::Array(items)
                    }
                    previous => json!([previous, value]),
                };
            }
            _ => {
                self.options.insert(name.to_string(), value);
            }
        }
    }
}

fn is_flag(token: &str) -> bool {
    token.starts_with('-') && token.len() > 1 && !looks_like_number(token)
}

/// The tokens after the binary, read as yargs-parser reads them for `command`'s options.
fn parse_tokens(tokens: &[String]) -> Parsed {
    let command: &str = tokens.iter().find(|token| !token.starts_with('-')).map_or("", String::as_str);
    let mut parsed: Parsed = Parsed::default();
    let mut at: usize = 0;
    while at < tokens.len() {
        let token: &str = &tokens[at];
        at += 1;
        // yargs leaves what follows `--` out of the command's positionals and options.
        if token == "--" {
            break;
        }
        if !is_flag(token) {
            parsed.positionals.push(token.to_string());
            continue;
        }
        let name: &str = token.trim_start_matches('-');
        if let Some((name, value)) = name.split_once('=') {
            let kind: Option<Kind> = option_kind(command, &camel(name)).or_else(|| option_kind(command, name));
            let arg: Arg = match kind {
                Some(Kind::Boolean) => Arg::Value(json!(value != "false")),
                Some(Kind::Number) => number_arg(value),
                Some(Kind::Array) => Arg::Value(json!([value])),
                _ => Arg::Value(json!(value)),
            };
            parsed.set(name, arg, kind);
            continue;
        }
        if let Some(negated) = name.strip_prefix("no-") {
            parsed.set(negated, Arg::Value(json!(false)), option_kind(command, &camel(negated)));
            continue;
        }
        let kind: Option<Kind> = option_kind(command, &camel(name)).or_else(|| option_kind(command, name));
        match kind {
            Some(Kind::Boolean) => match tokens.get(at).map(String::as_str) {
                Some(value @ ("true" | "false")) => {
                    at += 1;
                    parsed.set(name, Arg::Value(json!(value == "true")), kind);
                }
                _ => parsed.set(name, Arg::Value(json!(true)), kind),
            },
            Some(Kind::Array) => {
                let mut values: Vec<Value> = Vec::new();
                while let Some(value) = tokens.get(at).filter(|value| !is_flag(value)) {
                    values.push(json!(value));
                    at += 1;
                }
                parsed.set(name, Arg::Value(Value::Array(values)), kind);
            }
            _ => match tokens.get(at).filter(|value| !is_flag(value)) {
                Some(value) => {
                    at += 1;
                    let arg: Arg = if kind == Some(Kind::Number) { number_arg(value) } else { Arg::Value(json!(value)) };
                    parsed.set(name, arg, kind);
                }
                None => parsed.set(name, Arg::Value(if kind.is_some() { Value::String(String::new()) } else { json!(true) }), kind),
            },
        }
    }
    parsed
}

/// How yargs ends a command line it refuses: its help (for the command when the line named one)
/// and the message; a value a handler threw printed where the message would be; or, for a
/// middleware that throws, the process crashing on the uncaught error.
#[derive(Debug, Clone, PartialEq)]
pub struct Refusal {
    pub message: String,
    command: Option<String>,
    thrown: Option<String>,
    crash: bool,
}

impl Refusal {
    fn usage(command: Option<&str>, message: impl Into<String>) -> Refusal {
        Refusal { message: message.into(), command: command.map(str::to_string), thrown: None, crash: false }
    }

    fn thrown(command: &str, error: HandlerError) -> Refusal {
        Refusal { message: error.message, command: Some(command.to_string()), thrown: Some(error.name), crash: false }
    }

    fn crash(name: &str, message: impl Into<String>) -> Refusal {
        Refusal { message: message.into(), command: None, thrown: Some(name.to_string()), crash: true }
    }

    /// What yargs writes to stderr, the program named `script`, wrapped to the terminal; none for
    /// a crash, whose report is Node's own.
    pub fn output(&self, script: &str) -> Option<String> {
        self.output_wrapped(script, crate::usage::wrap_width())
    }

    /// [`Refusal::output`] wrapped to `wrap` columns.
    pub fn output_wrapped(&self, script: &str, wrap: usize) -> Option<String> {
        if self.crash {
            return None;
        }
        let message: String = match &self.thrown {
            Some(name) => format!("{name}: {}", self.message),
            None => self.message.clone(),
        };
        Some(crate::usage::refusal_wrapped(script, self.command.as_deref(), &message, wrap))
    }

    /// The line naming the error in Node's report of an uncaught one.
    pub fn crash_line(&self) -> String {
        format!("{}: {}", self.thrown.as_deref().unwrap_or("Error"), self.message)
    }
}

/// A value a handler throws: its `name` and `message`, as Node's inspection of it starts.
#[derive(Debug, Clone, PartialEq)]
pub struct HandlerError {
    pub name: String,
    pub message: String,
}

impl From<String> for HandlerError {
    fn from(message: String) -> HandlerError {
        HandlerError { name: "Error".to_string(), message }
    }
}

impl From<&str> for HandlerError {
    fn from(message: &str) -> HandlerError {
        HandlerError::from(message.to_string())
    }
}

impl From<&Thrown> for HandlerError {
    fn from(error: &Thrown) -> HandlerError {
        let name: String = match error {
            Thrown::Prosopo(_) => CodedError::NAME.to_string(),
            Thrown::Error(error) => error.name().to_string(),
            Thrown::Value(_) => "Error".to_string(),
        };
        HandlerError { name, message: thrown_message(error) }
    }
}

/// What a command line asks for: a command and its arguments, after yargs' checks.
#[derive(Debug, Clone, PartialEq)]
pub enum Invocation {
    /// A check or the middleware refused the line.
    Refused(Refusal),
    /// `--help`: the help, for the command when the line names one.
    Help(Option<String>),
    /// `--version`.
    ShowVersion,
    /// No command (the API, or nothing).
    None,
    Version,
    EnsureIndexes,
    EnsureExternalIndexes,
    StoreCaptchas,
    UpdateSpamEmailDomains { dry_run: bool },
    DetectorPoolSet,
    /// The domain as the handler reads it, valid or not, and the kind.
    SpamEmailDomainSet { domain: String, kind: HandAddedSpamEmailDomainKind },
    /// The handler's own parse: its output, or the issues it logs.
    ProviderSetDataSet(Result<String, Value>),
    SiteKeyRegister(Result<Value, Value>),
    SiteKeyRegisterApi(Result<Value, Value>),
}

fn issues(error: &ValidationError) -> Value {
    Value::Array(error.issues.iter().filter_map(|issue| serde_json::to_value(issue).ok()).collect())
}

/// A number field of `SiteKeyRegisterCommandArgsSpec`, coercing where yargs read NaN so its
/// issue is zod's `received: "nan"`.
fn number_field(nan: bool) -> Schema {
    if nan {
        coerce_number()
    } else {
        number()
    }
}

/// `SiteKeyRegisterCommandArgsSpec`, and its `url` extension.
fn site_key_register_spec(nan: &BTreeSet<String>, with_url: bool) -> Schema {
    let field = |name: &str| number_field(nan.contains(name));
    let mut shape: Vec<(&str, Schema)> = vec![
        ("sitekey", string()),
        ("tier", Tier::schema()),
        ("captcha_type", selectable_captcha_type_schema()),
        ("frictionless_threshold", field("frictionless_threshold").max(1.0).min(0.0)),
        ("frictionless_image_threshold", field("frictionless_image_threshold").min(0.0).optional()),
        ("pow_difficulty", field("pow_difficulty")),
        ("domains", array(string())),
        ("image_threshold", field("image_threshold").max(1.0).min(0.0)),
        ("image_max_rounds", field("image_max_rounds").int().positive().optional().default(IMAGE_MAX_ROUNDS_DEFAULT)),
        ("image_min_rounds", field("image_min_rounds").int().positive().optional().default(IMAGE_MIN_ROUNDS_DEFAULT)),
    ];
    if with_url {
        shape.push(("url", string()));
    }
    object(shape)
}

/// The arguments object a handler is given, NaN values left as the text that made them, for
/// the coercing field to turn back into NaN.
fn argv(parsed: &Parsed, positionals: &[(&str, Option<&String>)]) -> Value {
    let mut out: Map<String, Value> = parsed.options.clone();
    for (name, value) in positionals {
        if let Some(value) = value {
            out.insert(name.to_string(), json!(value));
        }
    }
    for name in &parsed.nan {
        out.insert(name.clone(), json!("NaN"));
    }
    Value::Object(out)
}

fn missing(names: &[&str]) -> Option<String> {
    match names {
        [] => None,
        [name] => Some(format!("Missing required argument: {name}")),
        names => Some(format!("Missing required arguments: {}", names.join(", "))),
    }
}

/// `processArgs`: the command line read, checked and handed to its command's parse.
pub fn invocation(tokens: &[String]) -> Invocation {
    let parsed: Parsed = parse_tokens(tokens);
    let command: Option<String> = parsed.positionals.first().cloned();
    let known: Option<String> = command.clone().filter(|command| positional_count(command).is_some());
    if parsed.options.get("help") == Some(&json!(true)) {
        return Invocation::Help(known);
    }
    if parsed.options.get("version") == Some(&json!(true)) {
        return Invocation::ShowVersion;
    }
    let Some(command) = command else {
        return Invocation::None;
    };
    let rest: Vec<String> = parsed.positionals[1..].to_vec();
    let Some(count) = positional_count(&command) else {
        return Invocation::Refused(Refusal::usage(None, unknown_commands(&parsed.positionals).unwrap_or_default()));
    };
    // yargs' order within a command: the positional count, the demanded options, then the
    // undeclared positionals (`strictCommands`), then the choices, then the middleware.
    let strict: Option<Refusal> = unknown_commands(rest.get(count..).unwrap_or_default()).map(|message| Refusal::usage(Some(&command), message));
    let refused_or = |invocation: Invocation| match &strict {
        Some(refusal) => Invocation::Refused(refusal.clone()),
        None => invocation,
    };
    match command.as_str() {
        "version" => refused_or(Invocation::Version),
        "ensure_indexes" => refused_or(Invocation::EnsureIndexes),
        "ensure_external_indexes" => refused_or(Invocation::EnsureExternalIndexes),
        "store_captchas" => refused_or(Invocation::StoreCaptchas),
        "update_spam_email_domains" => refused_or(Invocation::UpdateSpamEmailDomains { dry_run: parsed.options.get("dryRun").is_some_and(|value| value == &json!(true)) }),
        "detector_pool_set" => refused_or(Invocation::DetectorPoolSet),
        "spam_email_domain_set" => spam_email_domain_set(&parsed, strict),
        "provider_set_data_set" => {
            if !parsed.options.contains_key("file") {
                return Invocation::Refused(Refusal::usage(Some("provider_set_data_set"), missing(&["file"]).unwrap_or_default()));
            }
            if let Some(refusal) = strict {
                return Invocation::Refused(refusal);
            }
            let spec: Schema = object(vec![("file", string())]);
            Invocation::ProviderSetDataSet(
                spec.validate(Some(&argv(&parsed, &[])))
                    .map(|args| args["file"].as_str().unwrap_or_default().to_string())
                    .map_err(|error| issues(&error)),
            )
        }
        "site_key_register" | "site_key_register_api" => {
            let api: bool = command == "site_key_register_api";
            let second: &str = if api { "url" } else { "tier" };
            let sitekey: Option<&String> = rest.first();
            let positional: Option<&String> = rest.get(1);
            let mut absent: Vec<&str> = Vec::new();
            if sitekey.is_none() {
                absent.push("sitekey");
            }
            if api && positional.is_none() && !parsed.options.contains_key("url") {
                absent.push("url");
            }
            if rest.len() < 2 {
                return Invocation::Refused(Refusal::usage(Some(&command), format!("Not enough non-option arguments: got {}, need at least 2", rest.len())));
            }
            if let Some(message) = missing(&absent) {
                return Invocation::Refused(Refusal::usage(Some(&command), message));
            }
            if let Some(refusal) = strict {
                return Invocation::Refused(refusal);
            }
            if let Some(tier) = parsed.options.get("tier").filter(|_| api) {
                let given: String = tier.as_str().map_or_else(|| tier.to_string(), str::to_string);
                if Tier::ALL.iter().all(|choice| choice.as_str() != given) {
                    let choices: Vec<String> = Tier::ALL.iter().map(|choice| format!("\"{}\"", choice.as_str())).collect();
                    return Invocation::Refused(Refusal::usage(Some(&command), format!("Invalid values:\n  Argument: tier, Given: \"{given}\", Choices: {}", choices.join(", "))));
                }
            }
            let encoded: String = match encode_string_address(sitekey.map_or("", String::as_str)) {
                Ok(encoded) => encoded,
                Err(error) => return Invocation::Refused(Refusal::crash(CodedError::NAME, error.message())),
            };
            let args: Value = argv(&parsed, &[("sitekey", Some(&encoded)), (second, positional)]);
            let parsed_args = site_key_register_spec(&parsed.nan, api).validate(Some(&args)).map_err(|error| issues(&error));
            if api {
                Invocation::SiteKeyRegisterApi(parsed_args)
            } else {
                Invocation::SiteKeyRegister(parsed_args)
            }
        }
        _ => Invocation::None,
    }
}

/// argv.ts's global `--api` and `--adminApi`, as yargs reads them.
pub fn global_flags(tokens: &[String]) -> (bool, bool) {
    let parsed: Parsed = parse_tokens(tokens);
    let set = |name: &str| parsed.options.get(name) == Some(&json!(true));
    (set("api"), set("adminApi"))
}

/// The positionals each command declares; none for a command this release does not have.
fn positional_count(command: &str) -> Option<usize> {
    match command {
        "version" | "ensure_indexes" | "ensure_external_indexes" | "store_captchas" | "update_spam_email_domains" | "detector_pool_set" | "spam_email_domain_set"
        | "provider_set_data_set" => Some(0),
        "site_key_register" | "site_key_register_api" => Some(2),
        _ => None,
    }
}

/// `strictCommands`: a command this release does not have, or a positional its command does
/// not declare, refuses the line so it does not exit 0 having done nothing.
fn unknown_commands(unknown: &[String]) -> Option<String> {
    match unknown {
        [] => None,
        [command] => Some(format!("Unknown command: {command}")),
        commands => Some(format!("Unknown commands: {}", commands.join(", "))),
    }
}

const HAND_ADDED_KINDS: [&str; 2] = ["block", "allow"];

/// A value as yargs shows it in `Invalid values`: a numeric string as the number yargs read.
fn shown_value(value: &Value) -> String {
    match value {
        Value::String(text) if looks_like_number(text) => prosopo_util::number_to_string(js_number(text)),
        Value::String(text) => format!("\"{text}\""),
        other => other.to_string(),
    }
}

/// `String(value)`.
fn js_string(value: &Value) -> String {
    match value {
        Value::String(text) => text.clone(),
        Value::Array(items) => items.iter().map(|item| if item.is_null() { String::new() } else { js_string(item) }).collect::<Vec<String>>().join(","),
        Value::Number(number) => prosopo_util::number_to_string(number.as_f64().unwrap_or(f64::NAN)),
        other => other.to_string(),
    }
}

/// `spam_email_domain_set`'s demanded options and `kind`'s choices, then the domain trimmed and
/// lower-cased as the handler reads it.
fn spam_email_domain_set(parsed: &Parsed, strict: Option<Refusal>) -> Invocation {
    let absent: Vec<&str> = ["domain", "kind"].into_iter().filter(|name| !parsed.options.contains_key(*name)).collect();
    if let Some(message) = missing(&absent) {
        return Invocation::Refused(Refusal::usage(Some("spam_email_domain_set"), message));
    }
    if let Some(refusal) = strict {
        return Invocation::Refused(refusal);
    }
    let kind: &Value = &parsed.options["kind"];
    let given: Vec<&Value> = match kind {
        Value::Array(items) => items.iter().collect(),
        one => vec![one],
    };
    let invalid: Vec<String> = given.into_iter().filter(|value| value.as_str().is_none_or(|text| !HAND_ADDED_KINDS.contains(&text))).map(shown_value).collect();
    if !invalid.is_empty() {
        let choices: Vec<String> = HAND_ADDED_KINDS.iter().map(|choice| format!("\"{choice}\"")).collect();
        return Invocation::Refused(Refusal::usage(Some("spam_email_domain_set"), format!("Invalid values:\n  Argument: kind, Given: {}, Choices: {}", invalid.join(", "), choices.join(", "))));
    }
    let domain: String = prosopo_util::js_trim(&js_string(&parsed.options["domain"])).to_lowercase();
    let kind: HandAddedSpamEmailDomainKind = if kind == &json!("allow") { HandAddedSpamEmailDomainKind::Allow } else { HandAddedSpamEmailDomainKind::Block };
    Invocation::SpamEmailDomainSet { domain, kind }
}

/// A value with each whole number written as an integer, as `JSON.stringify` writes `4` where
/// serde writes `4.0`.
fn as_js_numbers(value: Value) -> Value {
    const MAX_SAFE_INTEGER: f64 = 9_007_199_254_740_991.0;
    match value {
        Value::Number(number) => match number.as_f64() {
            Some(float) if number.is_f64() && float.fract() == 0.0 && float.abs() <= MAX_SAFE_INTEGER => json!(float as i64),
            _ => Value::Number(number),
        },
        Value::Array(items) => Value::Array(items.into_iter().map(as_js_numbers).collect()),
        Value::Object(fields) => Value::Object(fields.into_iter().map(|(name, value)| (name, as_js_numbers(value))).collect()),
        other => other,
    }
}

/// The settings `site_key_register` gives a site, from its parsed arguments.
fn registration_settings(args: &Value) -> Value {
    as_js_numbers(json!({
        "captchaType": args["captcha_type"],
        "frictionlessThreshold": {
            "frictionlessPuzzleThreshold": args["frictionless_threshold"],
            "frictionlessImageThreshold": args.get("frictionless_image_threshold").cloned().unwrap_or(json!(FRICTIONLESS_IMAGE_THRESHOLD_DEFAULT)),
        },
        "frictionlessTypes": frictionless_types_default(),
        "domains": args.get("domains").cloned().unwrap_or(json!([])),
        "powDifficulty": args["pow_difficulty"],
        "imageThreshold": args["image_threshold"],
        "imageMaxRounds": args["image_max_rounds"],
        "imageMinRounds": args["image_min_rounds"],
        "puzzleTolerance": PUZZLE_TOLERANCE_DEFAULT,
        "iconOrderTolerance": ICON_ORDER_TOLERANCE_DEFAULT,
        "puzzleMaxDifficulty": PUZZLE_MAX_DIFFICULTY_DEFAULT,
        "ipDetectorRiskWeight": IP_DETECTOR_RISK_WEIGHT_DEFAULT,
        "disallowWebView": false,
        "verifiedTimeout": 60000,
        "solutionTimeout": 60000,
    }))
}

fn tier_of(args: &Value) -> Option<Tier> {
    args["tier"].as_str().and_then(|tier| tier.parse::<Tier>().ok())
}

fn database(env: &ProviderEnvironment) -> Result<std::sync::Arc<ProviderDatabase>, String> {
    env.db.clone().ok_or_else(|| "db not setup! Please call isReady() first".to_string())
}

/// `loadJSONFile`.
fn load_json_file(file: &str) -> Result<Value, String> {
    let failed = || CodedError::new(ErrorCode::FileError, ErrorSite::new("CLI-3")).with_message("Failed to load JSON file").message().to_string();
    let text: String = std::fs::read_to_string(file).map_err(|_| failed())?;
    serde_json::from_str(&text).map_err(|_| failed())
}

/// A thrown error's message, then each of its causes', which the TS logs with it.
fn message_with_causes(error: &Thrown) -> String {
    let cause: Option<&Thrown> = match error {
        Thrown::Prosopo(prosopo) => prosopo.cause(),
        Thrown::Error(error) => error.props().get("cause"),
        Thrown::Value(_) => None,
    };
    match cause {
        Some(cause) => format!("{}: {}", thrown_message(error), message_with_causes(cause)),
        None => thrown_message(error),
    }
}

/// The message a command's handler logs its failure with, if any.
fn failure_message(invocation: &Invocation) -> Option<&'static str> {
    match invocation {
        Invocation::ProviderSetDataSet(_) => Some("Error loading JSON"),
        Invocation::SiteKeyRegister(_) | Invocation::SiteKeyRegisterApi(_) => Some("Error registering Site Key"),
        Invocation::UpdateSpamEmailDomains { .. } => Some("Failed to update spam email domains"),
        _ => None,
    }
}

/// How a command that ran leaves the process: `process.exitCode` set to 1 or not.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum CommandExit {
    Success,
    Failure,
}

/// The command's handler, with the environment made ready. Its failures are logged under the
/// `cli` scope, as argv.ts hands every command that logger. The spam domain update passes its
/// failure on, after logging it; the hand-added spam domain passes its failure on unlogged, as
/// its handler does not catch.
pub async fn run(invocation: Invocation, mut env: ProviderEnvironment) -> Result<CommandExit, Refusal> {
    let logger: Logger = get_logger(LogLevel::Info, "cli");
    if let Some(refusal) = thrown_before_ready(&invocation) {
        return Err(refusal);
    }
    match invocation {
        Invocation::Refused(refusal) => Err(refusal),
        Invocation::None | Invocation::Help(_) | Invocation::ShowVersion => Ok(CommandExit::Success),
        Invocation::Version => {
            logger.info(|| LogRecord::default().with_data(json!({ "version": version() })));
            Ok(CommandExit::Success)
        }
        Invocation::DetectorPoolSet => {
            let mut input: Vec<u8> = Vec::new();
            let read: Result<usize, std::io::Error> = tokio::io::AsyncReadExt::read_to_end(&mut tokio::io::stdin(), &mut input).await;
            let dir: String = std::env::var("PROSOPO_DETECTOR_POOL_DIR").unwrap_or_else(|_| DEFAULT_DETECTOR_POOL_DIR.to_string());
            let written: Result<usize, ErrorObject> = match read {
                Ok(_) => detector_pool_set(&String::from_utf8_lossy(&input), Path::new(&dir), &logger),
                Err(error) => Err(ErrorObject::new("Error", error.to_string())),
            };
            Ok(detector_pool_set_exit(written, &logger))
        }
        invocation @ Invocation::SpamEmailDomainSet { .. } => {
            handle(invocation, &mut env, &logger).await.map(|()| CommandExit::Success).map_err(|error| Refusal::thrown("spam_email_domain_set", error))
        }
        invocation => {
            let message: Option<&str> = failure_message(&invocation);
            let passes_on: bool = matches!(invocation, Invocation::UpdateSpamEmailDomains { .. });
            let fails_the_exit: bool = matches!(invocation, Invocation::ProviderSetDataSet(_));
            let Err(error) = handle(invocation, &mut env, &logger).await else {
                return Ok(CommandExit::Success);
            };
            logger.error(|| {
                let record: LogRecord = LogRecord::default().with_err(error.message.clone());
                match message {
                    Some(message) => record.with_msg(message),
                    None => record,
                }
            });
            if passes_on {
                Err(Refusal::thrown("update_spam_email_domains", error))
            } else if fails_the_exit {
                Ok(CommandExit::Failure)
            } else {
                Ok(CommandExit::Success)
            }
        }
    }
}

/// What a handler throws before it touches the environment: `spam_email_domain_set`'s refusal
/// of a domain that is not valid.
pub fn thrown_before_ready(invocation: &Invocation) -> Option<Refusal> {
    match invocation {
        Invocation::SpamEmailDomainSet { domain, .. } if !prosopo_util::validate_domain(domain) => {
            Some(Refusal::thrown("spam_email_domain_set", HandlerError::from(format!("Not a valid domain: {domain}"))))
        }
        _ => None,
    }
}

/// The end of `detector_pool_set`: a failure logged with the error it threw, and the exit code.
pub fn detector_pool_set_exit(written: Result<usize, ErrorObject>, logger: &Logger) -> CommandExit {
    match written {
        Ok(_) => CommandExit::Success,
        Err(error) => {
            logger.error(|| LogRecord::msg("Error writing detector pool").with_err(error));
            CommandExit::Failure
        }
    }
}

/// zod's `ZodError`: own `issues` and `name`, and `message` a getter on its class.
fn zod_error(error: &ValidationError) -> ErrorObject {
    ErrorObject::without_message("ZodError")
        .with_getter("message", json!(error.message()))
        .with_prop("issues", issues(error))
        .with_prop("name", json!("ZodError"))
}

/// `detector_pool_set`'s handler on the pool it read: the bundles this node can load written to
/// `dir`, for the provider to load when it restarts. It throws what the TS throws: `JSON.parse`'s
/// `SyntaxError`, `ReplaceDetectorPoolBody.parse`'s `ZodError`, or an `Error`.
pub fn detector_pool_set(input: &str, dir: &Path, logger: &Logger) -> Result<usize, ErrorObject> {
    if let Some(message) = crate::v8_json::json_parse_error(input) {
        return Err(ErrorObject::new("SyntaxError", message));
    }
    let json: Value = serde_json::from_str(input).map_err(|error| ErrorObject::new("SyntaxError", error.to_string()))?;
    let parsed: Value = ReplaceDetectorPoolBody::validate(Some(&json)).map_err(|error| zod_error(&error))?;
    let body: ReplaceDetectorPoolBody = serde_json::from_value(parsed).map_err(|error| ErrorObject::new("Error", error.to_string()))?;
    let bundles = body.bundles.into_iter().map(|(id, bundle)| {
        let pool_bundle: PoolBundle = PoolBundle {
            js: bundle.js,
            private_key: bundle.private_key,
            inner_config: bundle.inner_config,
            format: bundle.format,
            release: bundle.release,
            payload_layout: bundle.payload_layout,
            key_map: bundle.key_map,
        };
        (id, pool_bundle)
    });
    let bundles: HashMap<String, PoolBundle> = filter_pool_bundles(bundles, is_open_detector_format_enabled(), logger);
    if bundles.is_empty() {
        return Err(ErrorObject::new("Error", "none of the bundles can be loaded on this node"));
    }
    persist_detector_bundle_pool(&bundles, dir).map_err(|error| ErrorObject::new("Error", error.to_string()))?;
    let secret: Vec<u8> = prosopo_provider::api::detector::pushed_assign_secret(body.assign_secret.as_deref()).unwrap_or_else(prosopo_provider::api::detector::random_secret);
    prosopo_provider::api::detector::write_assign_secret(dir, &secret).map_err(|error| ErrorObject::new("Error", error.to_string()))?;
    let count: usize = bundles.len();
    logger.info(|| LogRecord::msg("Detector pool written. Restart the provider to load it.").with_data(json!({ "count": count, "dir": dir.display().to_string() })));
    Ok(count)
}

/// The central database as `ensure_external_indexes` uses it.
pub trait CentralIndexes {
    fn connect(&self) -> impl Future<Output = Result<(), Thrown>> + Send;
    fn ensure_indexes(&self) -> impl Future<Output = Result<(), Thrown>> + Send;
    fn close(&self) -> impl Future<Output = ()> + Send;
}

impl CentralIndexes for CaptchaDatabase {
    async fn connect(&self) -> Result<(), Thrown> {
        CaptchaDatabase::connect(self).await
    }

    async fn ensure_indexes(&self) -> Result<(), Thrown> {
        CaptchaDatabase::ensure_indexes(self).await;
        Ok(())
    }

    async fn close(&self) {
        CaptchaDatabase::close(self).await;
    }
}

/// The central database connected, indexed and closed, closed whatever failed.
pub async fn ensure_central_indexes(db: &impl CentralIndexes, logger: &Logger) {
    let indexed: Result<(), Thrown> = async {
        db.connect().await?;
        db.ensure_indexes().await
    }
    .await;
    if let Err(error) = indexed {
        logger.error(|| LogRecord::default().with_err(thrown_message(&error)));
    }
    db.close().await;
}

async fn handle(invocation: Invocation, env: &mut ProviderEnvironment, logger: &Logger) -> Result<(), HandlerError> {
    env.is_ready().await.map_err(|error| HandlerError { name: CodedError::NAME.to_string(), message: error.to_string() })?;
    let config = env.config.clone();
    match invocation {
        Invocation::EnsureIndexes => {
            database(env)?.ensure_indexes().await;
            Ok(())
        }
        Invocation::EnsureExternalIndexes => {
            let uri: String = config.mongo_captcha_uri.clone().filter(|uri| !uri.is_empty()).ok_or("mongoCaptchaUri not set in config")?;
            let db = database(env)?;
            let mongo: MongoDatabase = MongoDatabase::new(&uri, None, None, Some(env.logger.clone()), MongoConnectionTimeouts::default()).map_err(|error| error.to_string())?;
            ensure_central_indexes(&CaptchaDatabase::new(mongo, db.shared_source(), env.logger.clone()), &env.logger).await;
            Ok(())
        }
        Invocation::DetectorPoolSet => Ok(()),
        Invocation::SpamEmailDomainSet { domain, kind } => {
            database(env)?.set_hand_added_spam_email_domain(&domain, kind).await.map_err(|error| HandlerError::from(&error))?;
            let kind: &str = match kind {
                HandAddedSpamEmailDomainKind::Block => "block",
                HandAddedSpamEmailDomainKind::Allow => "allow",
            };
            logger.info(|| LogRecord::msg("Hand-added spam email domain").with_data(json!({ "domain": domain, "kind": kind })));
            Ok(())
        }
        Invocation::StoreCaptchas => {
            let db = database(env)?;
            if let Err(error) = store_commitments_external(&db, config.mongo_captcha_uri.as_deref(), &env.logger, None).await {
                env.logger.error(|| LogRecord::default().with_err(error.message().to_string()));
            }
            Ok(())
        }
        Invocation::UpdateSpamEmailDomains { dry_run } => {
            let urls: Vec<String> = config.spam_email_domains_urls.clone().unwrap_or_default();
            if urls.is_empty() {
                logger.warn(|| LogRecord::msg("No spam email domains URLs configured. Set SPAM_EMAIL_DOMAINS_URLS in environment."));
                return Ok(());
            }
            logger.info(|| LogRecord::msg("Starting spam email domains update").with_data(json!({ "urlCount": urls.len() })));
            let db = database(env)?;
            let options: UpdateSpamEmailDomainsOptions = UpdateSpamEmailDomainsOptions {
                blocklist_urls: urls,
                allowlist_urls: config.spam_email_domains_allowlist_urls.clone(),
                expiry_days: config.spam_email_domains_expiry_days.get(),
                dry_run,
                cache_dir: UpdateSpamEmailDomainsOptions::DEFAULT_CACHE_DIR.to_string(),
                now: None,
            };
            update_spam_email_domains(&db, &env.logger, &options).await.map_err(|error| {
                env.logger.error(|| LogRecord::msg("Error updating spam email domains").with_err(error.message().to_string()));
                error.message().to_string()
            })?;
            logger.info(|| LogRecord::msg("Spam email domains update completed successfully"));
            Ok(())
        }
        Invocation::ProviderSetDataSet(file) => {
            let file: String = file.map_err(|issues| issues.to_string())?;
            let json: Value = load_json_file(&file)?;
            logger.info(|| LogRecord::msg("Loading JSON").with_data(json!({ "file": file })));
            let db = database(env)?;
            let dataset: Value = crate::dataset::provider_dataset(&json, &config.captchas)?;
            db.store_dataset(&dataset).await.map_err(|error| message_with_causes(&error))?;
            logger.info(|| LogRecord::msg("Loaded JSON").with_data(json!({ "file": file })));
            Ok(())
        }
        Invocation::SiteKeyRegister(args) => {
            let args: Value = args.map_err(|issues| issues.to_string())?;
            let tier: Tier = tier_of(&args).ok_or("a tier")?;
            let site_key: &str = args["sitekey"].as_str().unwrap_or_default();
            validate(site_key)?;
            let settings = bson::serialize_to_document(&registration_settings(&args)).map_err(|error| error.to_string())?;
            let record: ClientRecord = ClientRecord { account: Some(site_key.to_string()), settings: Some(settings), tier };
            database(env)?.update_client_records(&[record]).await.map_err(|error| thrown_message(&error))?;
            logger.info(|| LogRecord::msg("Site Key registered").with_data(json!({ "sitekey": site_key })));
            Ok(())
        }
        Invocation::SiteKeyRegisterApi(args) => {
            let args: Value = args.map_err(|issues| issues.to_string())?;
            let tier: Tier = tier_of(&args).ok_or("a tier")?;
            let site_key: &str = args["sitekey"].as_str().unwrap_or_default();
            let pair = env.pair.clone().ok_or("pair not setup! Please call isReady() first")?;
            let address: String = pair.address().map_err(|error| error.to_string())?;
            let jwt: String = pair.jwt_issue(&Default::default(), &[]).map_err(|error| error.to_string())?;
            let api: ProviderApi = ProviderApi::new(args["url"].as_str().unwrap_or_default(), &address, ClientOptions::default());
            api.register_site_key_settings(site_key, tier, &registration_settings(&args), &jwt).await.map_err(|error| error.to_string())?;
            logger.info(|| LogRecord::msg("Site Key registered").with_data(json!({ "sitekey": site_key })));
            Ok(())
        }
        Invocation::Refused(_) | Invocation::None | Invocation::Version | Invocation::Help(_) | Invocation::ShowVersion => Ok(()),
    }
}

/// `validateSiteKey` as `ClientTaskManager.registerSiteKey` applies it.
fn validate(site_key: &str) -> Result<(), String> {
    match prosopo_util_crypto::validate_address(Some(site_key), false, Some(42)) {
        Ok(true) => Ok(()),
        _ => Err(ProsopoError::new(
            prosopo_common::ErrorClass::Api,
            prosopo_common::ErrorSource::key("API.INVALID_SITE_KEY"),
            prosopo_common::ErrorOptions::default(),
        )
        .message()
        .to_string()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const VECTORS: &str = include_str!("equivalence/commands-vectors.json");

    /// Numbers compared as f64, so `4` and `4.0` agree.
    fn numeric(value: &Value) -> Value {
        match value {
            Value::Number(number) => json!(number.as_f64()),
            Value::Array(items) => Value::Array(items.iter().map(numeric).collect()),
            Value::Object(fields) => Value::Object(fields.iter().map(|(key, value)| (key.clone(), numeric(value))).collect()),
            other => other.clone(),
        }
    }

    fn outcome(invocation: &Invocation) -> (Value, Value) {
        let parse = |result: &Result<Value, Value>| match result {
            Ok(args) => json!({ "args": args }),
            Err(issues) => json!({ "issues": issues }),
        };
        match invocation {
            Invocation::Refused(refusal) => (Value::Null, json!(refusal.message)),
            Invocation::Help(_) | Invocation::ShowVersion => (Value::Null, Value::Null),
            Invocation::None => (Value::Null, Value::Null),
            Invocation::Version => (json!({ "command": "version" }), Value::Null),
            Invocation::EnsureIndexes => (json!({ "command": "ensure_indexes" }), Value::Null),
            Invocation::EnsureExternalIndexes => (json!({ "command": "ensure_external_indexes" }), Value::Null),
            Invocation::StoreCaptchas => (json!({ "command": "store_captchas" }), Value::Null),
            Invocation::UpdateSpamEmailDomains { dry_run } => (json!({ "command": "update_spam_email_domains", "args": { "dryRun": dry_run } }), Value::Null),
            Invocation::DetectorPoolSet => (json!({ "command": "detector_pool_set" }), Value::Null),
            Invocation::SpamEmailDomainSet { domain, kind } => {
                let kind: &str = if *kind == HandAddedSpamEmailDomainKind::Allow { "allow" } else { "block" };
                let valid: bool = prosopo_util::validate_domain(domain);
                (json!({ "command": "spam_email_domain_set", "args": { "domain": domain, "kind": kind, "valid": valid } }), Value::Null)
            }
            Invocation::ProviderSetDataSet(file) => {
                let mut recorded: Value = parse(&file.clone().map(|file| json!({ "file": file })));
                recorded["command"] = json!("provider_set_data_set");
                (recorded, Value::Null)
            }
            Invocation::SiteKeyRegister(args) => {
                let mut recorded: Value = parse(args);
                recorded["command"] = json!("site_key_register");
                (recorded, Value::Null)
            }
            Invocation::SiteKeyRegisterApi(args) => {
                let mut recorded: Value = parse(args);
                recorded["command"] = json!("site_key_register_api");
                (recorded, Value::Null)
            }
        }
    }

    #[test]
    fn a_failed_dataset_load_names_its_cause() {
        use prosopo_common::coded::JsError;
        let cause: JsError = JsError::new("object to insert too large");
        let error: Thrown = Thrown::from(JsError::new("Data set load failed").with_cause(cause));
        assert_eq!(message_with_causes(&error), "Data set load failed: object to insert too large");
    }

    #[test]
    fn command_lines_are_read_as_yargs_reads_them() {
        let vectors: Value = serde_json::from_str(VECTORS).expect("vectors");
        for case in vectors["outcomes"].as_array().expect("outcomes") {
            let line: Vec<String> = serde_json::from_value(case["line"].clone()).expect("a line");
            let (recorded, failure) = outcome(&invocation(&line));
            if !case["failure"].is_null() {
                assert_eq!(failure, case["failure"], "{line:?}");
                continue;
            }
            assert_eq!(failure, Value::Null, "{line:?}");
            assert_eq!(numeric(&recorded), numeric(&case["recorded"]), "{line:?}");
        }
    }

    /// ensureExternalIndexes.unit.test.ts: a central database that records its calls.
    struct RecordingCentral {
        calls: std::sync::Mutex<Vec<&'static str>>,
        ensure_fails: bool,
    }

    impl RecordingCentral {
        fn new(ensure_fails: bool) -> RecordingCentral {
            RecordingCentral { calls: std::sync::Mutex::new(Vec::new()), ensure_fails }
        }

        fn record(&self, call: &'static str) {
            self.calls.lock().expect("the calls").push(call);
        }

        fn calls(&self) -> Vec<&'static str> {
            self.calls.lock().expect("the calls").clone()
        }
    }

    impl CentralIndexes for RecordingCentral {
        async fn connect(&self) -> Result<(), Thrown> {
            self.record("connect");
            Ok(())
        }

        async fn ensure_indexes(&self) -> Result<(), Thrown> {
            self.record("ensureIndexes");
            if self.ensure_fails {
                return Err(Thrown::from(prosopo_common::coded::JsError::new("index failure")));
            }
            Ok(())
        }

        async fn close(&self) {
            self.record("close");
        }
    }

    fn quiet() -> Logger {
        get_logger(LogLevel::Error, "commands.test")
    }

    #[tokio::test]
    async fn connects_to_the_central_database_before_ensuring_its_indexes_then_closes_it() {
        let central: RecordingCentral = RecordingCentral::new(false);
        ensure_central_indexes(&central, &quiet()).await;
        assert_eq!(central.calls(), vec!["connect", "ensureIndexes", "close"]);
    }

    #[tokio::test]
    async fn closes_the_central_database_when_ensuring_indexes_fails() {
        let central: RecordingCentral = RecordingCentral::new(true);
        ensure_central_indexes(&central, &quiet()).await;
        assert_eq!(central.calls().iter().filter(|call| **call == "close").count(), 1);
    }

    fn pool(bundles: Value) -> String {
        json!({ "bundles": bundles }).to_string()
    }

    #[test]
    fn detector_pool_set_writes_the_loadable_bundles() {
        let dir: tempfile::TempDir = tempfile::tempdir().expect("a pool dir");
        let input: String = pool(json!({
            "sealed": { "js": "a()", "privateKey": "k", "innerConfig": "c" },
            "broken": { "js": "b()", "privateKey": "k" },
        }));
        assert_eq!(detector_pool_set(&input, dir.path(), &quiet()), Ok(1));
        assert_eq!(std::fs::read_to_string(dir.path().join("sealed.js")).expect("the bundle"), "a()");
        assert!(!dir.path().join("broken.js").exists());
    }

    #[test]
    fn detector_pool_set_refuses_a_pool_this_node_cannot_load() {
        let dir: tempfile::TempDir = tempfile::tempdir().expect("a pool dir");
        let input: String = pool(json!({ "broken": { "js": "b()", "privateKey": "k" } }));
        assert_eq!(detector_pool_set(&input, dir.path(), &quiet()), Err(ErrorObject::new("Error", "none of the bundles can be loaded on this node")));
        assert_eq!(std::fs::read_dir(dir.path()).expect("the dir").count(), 0);
    }

    /// A logger whose lines are kept by the stream Node's console writes them to.
    #[derive(Default)]
    struct Streams {
        stdout: std::sync::Mutex<Vec<String>>,
        stderr: std::sync::Mutex<Vec<String>>,
    }

    impl prosopo_logger::Sink for Streams {
        fn write(&self, method: prosopo_logger::ConsoleMethod, line: &str) {
            let stream = match method {
                prosopo_logger::ConsoleMethod::Warn | prosopo_logger::ConsoleMethod::Error | prosopo_logger::ConsoleMethod::Trace => &self.stderr,
                _ => &self.stdout,
            };
            stream.lock().expect("the stream").push(line.to_string());
        }
    }

    /// A log line as the vectors keep it: no time, the pool directory named by a placeholder.
    fn recorded(lines: &std::sync::Mutex<Vec<String>>) -> Value {
        Value::Array(
            lines
                .lock()
                .expect("the stream")
                .iter()
                .map(|line| {
                    let mut record: Value = serde_json::from_str(line).expect("a JSON log line");
                    record.as_object_mut().expect("a record").remove("ts");
                    if record["data"].get("dir").is_some() {
                        record["data"]["dir"] = json!("<pool dir>");
                    }
                    record
                })
                .collect(),
        )
    }

    #[test]
    fn detector_pool_set_logs_and_exits_as_the_node_cli_does() {
        let vectors: Value = serde_json::from_str(include_str!("equivalence/pool-set-vectors.json")).expect("vectors");
        for case in vectors["cases"].as_array().expect("cases") {
            let input: &str = case["input"].as_str().expect("an input");
            let streams: std::sync::Arc<Streams> = std::sync::Arc::new(Streams::default());
            let runtime: prosopo_logger::LogRuntime = prosopo_logger::LogRuntime { sink: streams.clone(), ..prosopo_logger::LogRuntime::default() };
            let logger: Logger = prosopo_logger::get_logger_with_runtime(LogLevel::Info, "cli", runtime);
            let dir: tempfile::TempDir = tempfile::tempdir().expect("a pool dir");
            let exit: CommandExit = detector_pool_set_exit(detector_pool_set(input, dir.path(), &logger), &logger);
            assert_eq!(json!(if exit == CommandExit::Success { 0 } else { 1 }), case["exit"], "{input:?}");
            assert_eq!(recorded(&streams.stdout), case["stdout"], "{input:?}");
            assert_eq!(recorded(&streams.stderr), case["stderr"], "{input:?}");
            let mut files: Vec<String> = std::fs::read_dir(dir.path()).expect("the dir").map(|entry| entry.expect("an entry").file_name().to_string_lossy().into_owned()).collect();
            files.sort();
            assert_eq!(json!(files), case["files"], "{input:?}");
        }
    }

    #[test]
    fn load_json_file_fails_with_a_file_error_for_invalid_json() {
        let dir: tempfile::TempDir = tempfile::tempdir().expect("a dir");
        let file: std::path::PathBuf = dir.path().join("bad.json");
        std::fs::write(&file, "{not json").expect("writes");
        assert_eq!(load_json_file(file.to_str().expect("a path")), Err("Failed to load JSON file".to_string()));
        assert_eq!(load_json_file(dir.path().join("missing.json").to_str().expect("a path")), Err("Failed to load JSON file".to_string()));
    }
}
