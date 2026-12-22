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

//! What `Model.create(input)` does in mongoose 9.10, step for step, so a record the Rust
//! writes has the bytes mongoose would have written: the key order, the defaults, the
//! subdocument ids and the BSON number types.
//!
//! Building a document (the `Document` constructor, also used for every subdocument):
//! 1. an empty object for every nested path, in the order its first leaf is declared;
//! 2. defaults that apply before setters: plain values, a plain array's `[]`, `_id`;
//! 3. the given values, top-level keys in schema order. A given nested path is rebuilt from the
//!    given keys in schema order, then filled with every default under it;
//! 4. the top-level keys put back in schema order;
//! 5. defaults that apply after setters, appended: function defaults, a document array's `[]`.
//!
//! Saving it: validation, then the timestamps, then empty objects removed (`minimize`, not
//! inside arrays), then `__v: 0` appended. mongod then moves `_id` to the front.

use crate::number::{as_js_number, decimal128_from_integer, js_number};
use crate::schema::{join, number, DefaultTiming, Field, Ids, Kind, Node, Path, Schema};
use bson::oid::ObjectId;
use bson::{Bson, DateTime, Document};
use prosopo_api_route::schema::string_to_number;
use prosopo_logger::number_to_js_string;
use std::fmt;
use std::sync::LazyLock;

/// A validation failure, as mongoose names it in `ValidationError.errors`: the path and the
/// validator's kind (`required`, `enum`, `min`, `max`), or the type a cast failed for. Two
/// issues are the same issue when their path and kind are; the message is mongoose's wording.
#[derive(Debug, Clone)]
pub struct Issue {
    pub path: String,
    pub kind: String,
    pub message: String,
}

impl Issue {
    /// An issue with mongoose's message for its kind where it needs no value.
    pub fn new(path: impl Into<String>, kind: impl Into<String>) -> Issue {
        let (path, kind): (String, String) = (path.into(), kind.into());
        let message: String = match kind.as_str() {
            "required" => format!("Path `{path}` is required."),
            "strict" => format!("Path \"{path}\" is not in schema, strict mode is `true`, and upsert is `true`."),
            other => format!("Validator failed for path `{path}` ({other})"),
        };
        Issue { path, kind, message }
    }

    /// A failed cast of `value` to `kind`, worded as mongoose's `CastError`.
    pub fn cast(path: impl Into<String>, kind: impl Into<String>, value: &Bson) -> Issue {
        let (path, kind): (String, String) = (path.into(), kind.into());
        let message: String = format!("Cast to {kind} failed for value {} (type {}) at path \"{path}\"", cast_string_value(value), value_type(value));
        Issue { path, kind, message }
    }

    pub fn with_message(mut self, message: impl Into<String>) -> Issue {
        self.message = message.into();
        self
    }

    fn key(&self) -> (&str, &str) {
        (&self.path, &self.kind)
    }
}

impl PartialEq for Issue {
    fn eq(&self, other: &Issue) -> bool {
        self.key() == other.key()
    }
}

impl Eq for Issue {}

impl PartialOrd for Issue {
    fn partial_cmp(&self, other: &Issue) -> Option<std::cmp::Ordering> {
        Some(self.cmp(other))
    }
}

impl Ord for Issue {
    fn cmp(&self, other: &Issue) -> std::cmp::Ordering {
        self.key().cmp(&other.key())
    }
}

/// `util.inspect` as mongoose's `CastError` reads a value: strings single-quoted, objects as
/// `{ key: value }`.
pub fn inspect(value: &Bson) -> String {
    match value {
        Bson::String(text) => {
            if text.contains('\'') && !text.contains('"') {
                format!("\"{text}\"")
            } else {
                format!("'{}'", text.replace('\\', "\\\\").replace('\'', "\\'").replace('\n', "\\n"))
            }
        }
        Bson::Null => "null".to_string(),
        Bson::Undefined => "undefined".to_string(),
        Bson::Boolean(flag) => flag.to_string(),
        Bson::Int64(long) => long.to_string(),
        Bson::DateTime(date) => date.try_to_rfc3339_string().unwrap_or_else(|_| "Invalid Date".to_string()),
        Bson::ObjectId(id) => format!("new ObjectId('{id}')"),
        Bson::Array(items) if items.is_empty() => "[]".to_string(),
        Bson::Array(items) => format!("[ {} ]", items.iter().map(inspect).collect::<Vec<String>>().join(", ")),
        Bson::Document(fields) if fields.is_empty() => "{}".to_string(),
        Bson::Document(fields) => {
            let entries: Vec<String> = fields
                .iter()
                .map(|(key, value)| {
                    let identifier: bool = key.chars().next().is_some_and(|c| c.is_ascii_alphabetic() || c == '_' || c == '$')
                        && key.chars().all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '$');
                    let key: String = if identifier { key.clone() } else { inspect(&Bson::String(key.clone())) };
                    format!("{key}: {}", inspect(value))
                })
                .collect();
            format!("{{ {} }}", entries.join(", "))
        }
        number => as_js_number(number).map(number_to_js_string).unwrap_or_else(|| number.to_string()),
    }
}

/// mongoose's `getStringValue`: the inspected value, its single quotes made double, quoted if
/// it was not a string.
fn cast_string_value(value: &Bson) -> String {
    let inspected: String = inspect(value);
    let mut quoted: String = inspected.strip_prefix('\'').map(|rest| format!("\"{rest}")).unwrap_or(inspected);
    if quoted.ends_with('\'') {
        quoted.pop();
        quoted.push('"');
    }
    if quoted.starts_with('"') {
        quoted
    } else {
        format!("\"{quoted}\"")
    }
}

/// mongoose's `getValueType`.
fn value_type(value: &Bson) -> &'static str {
    match value {
        Bson::String(_) => "string",
        Bson::Null => "null",
        Bson::Undefined => "undefined",
        Bson::Boolean(_) => "boolean",
        Bson::Int32(_) | Bson::Double(_) => "number",
        Bson::Int64(_) => "bigint",
        Bson::Array(_) => "Array",
        Bson::DateTime(_) => "Date",
        Bson::ObjectId(_) => "ObjectId",
        Bson::Binary(_) => "Buffer",
        Bson::Decimal128(_) => "Decimal128",
        _ => "Object",
    }
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ValidationError {
    pub issues: Vec<Issue>,
}

impl ValidationError {
    /// The message mongoose gives `<model> validation failed: path: message, ...`.
    pub fn message_for_model(&self, model: &str) -> String {
        format!("{model} {self}")
    }
}

impl fmt::Display for ValidationError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let paths: Vec<String> = self.issues.iter().map(|issue| format!("{}: {}", issue.path, issue.message)).collect();
        write!(f, "validation failed: {}", paths.join(", "))
    }
}

impl std::error::Error for ValidationError {}

/// `new Model(input)` and `validateSync()`: the document as built, and every issue, sorted by
/// path.
pub fn build(schema: &Schema, input: &Document, ids: &mut dyn Ids) -> (Document, Vec<Issue>) {
    let mut issues: Vec<Issue> = Vec::new();
    let document: Document = construct_model(schema, input, ids, &mut issues);
    validate(schema, &document, "", &mut issues);
    issues.sort();
    (document, issues)
}

/// `Model.create(input)`: the document mongoose hands the driver, or why it refused.
pub fn create(schema: &Schema, input: &Document, ids: &mut dyn Ids) -> Result<Document, ValidationError> {
    let (mut document, issues): (Document, Vec<Issue>) = build(schema, input, ids);
    if !issues.is_empty() {
        return Err(ValidationError { issues });
    }
    if schema.timestamps {
        let created: Bson = match document.get("createdAt") {
            Some(Bson::DateTime(given)) => Bson::DateTime(*given),
            _ => Bson::DateTime(ids.now()),
        };
        document.insert("createdAt", created.clone());
        document.insert("updatedAt", created);
    }
    let mut sent: Document = minimize_schema(schema, document);
    if schema.version_key {
        sent.insert("__v", 0);
    }
    Ok(sent)
}

/// `toObject()` of a document as built: `minimize` applied, then the virtuals.
pub fn to_object(schema: &Schema, document: Document) -> Document {
    with_virtuals(schema, minimize_schema(schema, document))
}

/// `toObject()`'s virtuals on a top-level document: `id` on each document that applies them.
fn with_virtuals(schema: &Schema, mut document: Document) -> Document {
    apply_virtuals(schema, &mut document, None, false, false);
    document
}

/// A document applies virtuals when its schema's `toObject` option says so or, under a
/// subdocument, when the first schema from the top that sets the option does (`$toObject`'s
/// `parentOptions`, which only a subdocument passes down). The `id` virtual is the `_id` as a
/// string, added last, on a schema with an `_id` and no `id` path of its own.
fn apply_virtuals(schema: &Schema, document: &mut Document, inherited: Option<bool>, under_subdocument: bool, is_subdocument: bool) {
    let applies: bool = schema.to_object_virtuals.or(if under_subdocument { inherited } else { None }).unwrap_or(false);
    let passed: Option<bool> = inherited.or(schema.to_object_virtuals);
    for (path, leaf) in schema.paths() {
        let Some(value) = lookup_mut(document, &path) else {
            continue;
        };
        match (&leaf.kind, value) {
            (Kind::Subdocument(sub), Bson::Document(inner)) => apply_virtuals(sub, inner, passed, is_subdocument, true),
            (Kind::DocumentArray(sub), Bson::Array(items)) => {
                for item in items {
                    if let Bson::Document(inner) = item {
                        apply_virtuals(sub, inner, passed, is_subdocument, true);
                    }
                }
            }
            (Kind::Map(sub), Bson::Document(entries)) => {
                for (_, entry) in entries.iter_mut() {
                    if let Bson::Document(inner) = entry {
                        apply_virtuals(sub, inner, passed, is_subdocument, true);
                    }
                }
            }
            _ => {}
        }
    }
    if applies && schema.path("_id").is_some() && schema.path("id").is_none() && !document.contains_key("id") {
        let id: Bson = match document.get("_id") {
            Some(Bson::ObjectId(id)) => Bson::String(id.to_hex()),
            Some(Bson::String(text)) => Bson::String(text.clone()),
            Some(Bson::Null | Bson::Undefined) | None => Bson::Null,
            Some(other) => Bson::String(other.to_string()),
        };
        document.insert("id", id);
    }
}

fn lookup_mut<'a>(document: &'a mut Document, path: &str) -> Option<&'a mut Bson> {
    let mut cursor: &mut Document = document;
    let pieces: Vec<&str> = path.split('.').collect();
    for piece in &pieces[..pieces.len() - 1] {
        cursor = match cursor.get_mut(*piece) {
            Some(Bson::Document(inner)) => inner,
            _ => return None,
        };
    }
    cursor.get_mut(pieces[pieces.len() - 1])
}

/// The document as mongod stores an insert: `_id` moved to the front.
pub fn stored(mut document: Document) -> Document {
    match document.remove("_id") {
        Some(id) => {
            let mut out: Document = Document::new();
            out.insert("_id", id);
            out.extend(document);
            out
        }
        None => document,
    }
}

/// A stored document as a query without `lean` returns it, after `toObject()`: the model built
/// with `{ skipId: true }` (the nested objects, then the defaults that run before setters), each
/// stored field initialised in stored order (one that replaces a default moves to the end), the
/// remaining function defaults, then `minimize`. With a projection, only the selected paths get
/// their objects and defaults.
pub fn hydrate(schema: &Schema, stored: &Document, projection: Option<&Document>, ids: &mut dyn Ids) -> Document {
    let selection: Selection = Selection::of(projection);
    let mut issues: Vec<Issue> = Vec::new();
    let mut document: Document = selected_skeleton(&schema.fields, "", &selection);
    let selected = |path: &str| path != "_id" && selection.selects(path);
    apply_defaults_to(schema, &mut document, DefaultTiming::Before, "", selected, ids, &mut issues);
    init_fields(schema, stored, &mut document, "", ids, &mut issues);
    apply_defaults_to(schema, &mut document, DefaultTiming::After, "", selected, ids, &mut issues);
    with_virtuals(schema, minimize_schema(schema, document))
}

/// The paths a query's projection selects, as mongoose reads it: exclusive when every value
/// (but `_id`'s) is falsy.
struct Selection<'a> {
    fields: Option<&'a Document>,
    exclusive: bool,
}

impl<'a> Selection<'a> {
    fn of(projection: Option<&'a Document>) -> Selection<'a> {
        let fields: Option<&Document> = projection.filter(|fields| !fields.is_empty());
        let exclusive: bool = fields.is_some_and(|fields| {
            let mut values = fields.iter().filter(|(key, _)| key.as_str() != "_id").map(|(_, value)| value);
            let mut seen: bool = false;
            let all_falsy: bool = values.all(|value| {
                seen = true;
                !truthy(value)
            });
            if seen {
                all_falsy
            } else {
                fields.get("_id").is_some_and(|value| !truthy(value))
            }
        });
        Selection { fields, exclusive }
    }

    fn named(&self, path: &str) -> bool {
        let Some(fields) = self.fields else {
            return false;
        };
        let mut prefix: String = String::new();
        for piece in path.split('.') {
            prefix = join(&prefix, piece);
            if fields.contains_key(&prefix) {
                return true;
            }
        }
        false
    }

    fn selects(&self, path: &str) -> bool {
        match self.fields {
            None => true,
            Some(_) if self.exclusive => !self.named(path),
            Some(_) => self.named(path),
        }
    }

    /// A nested object is built if anything under it is selected.
    fn reaches(&self, path: &str) -> bool {
        match self.fields {
            None => true,
            Some(_) if self.exclusive => !self.named(path),
            Some(fields) => self.named(path) || fields.keys().any(|key| key.starts_with(&format!("{path}."))),
        }
    }
}

fn truthy(value: &Bson) -> bool {
    match value {
        Bson::Boolean(flag) => *flag,
        Bson::Null | Bson::Undefined => false,
        Bson::Int32(n) => *n != 0,
        Bson::Int64(n) => *n != 0,
        Bson::Double(n) => *n != 0.0 && !n.is_nan(),
        Bson::String(text) => !text.is_empty(),
        _ => true,
    }
}

fn selected_skeleton(fields: &[Field], prefix: &str, selection: &Selection) -> Document {
    let mut out: Document = Document::new();
    for field in fields {
        if let Node::Nested(children) = &field.node {
            let path: String = join(prefix, field.name);
            if selection.reaches(&path) {
                out.insert(field.name, selected_skeleton(children, &path, selection));
            }
        }
    }
    out
}

/// `init`: each stored key at `prefix`, cast by its path. A key the schema does not declare is
/// kept as stored, an object under it walked as a nested path.
fn init_fields(schema: &Schema, stored: &Document, document: &mut Document, prefix: &str, ids: &mut dyn Ids, issues: &mut Vec<Issue>) {
    for (key, value) in stored {
        let path: String = join(prefix, key);
        let leaf: Option<&Path> = if path == "__v" { Some(&VERSION_KEY) } else { schema.path(&path) };
        match (leaf, value) {
            (None, Bson::Document(inner)) => {
                if !matches!(document.get(key), Some(Bson::Document(_))) {
                    document.insert(key, Document::new());
                }
                if let Some(Bson::Document(target)) = document.get_mut(key) {
                    init_fields(schema, inner, target, &path, ids, issues);
                }
            }
            (None, other) => {
                document.insert(key, other.clone());
            }
            (Some(_), Bson::Undefined) => {}
            (Some(leaf), other) => {
                document.remove(key);
                let initialised: Option<Bson> = match other {
                    Bson::Null => Some(Bson::Null),
                    _ => init_value(&leaf.kind, other, &path, ids, issues),
                };
                if let Some(initialised) = initialised {
                    document.insert(key, initialised);
                }
            }
        }
    }
}

/// `schemaType.cast(value, doc, true)`: as a set casts, but a subdocument is initialised from
/// what was stored rather than built.
fn init_value(kind: &Kind, value: &Bson, path: &str, ids: &mut dyn Ids, issues: &mut Vec<Issue>) -> Option<Bson> {
    match (kind, value) {
        (Kind::Subdocument(sub), Bson::Document(stored)) => Some(Bson::Document(init_subdocument(sub, stored, ids, issues))),
        (Kind::Map(sub), Bson::Document(entries)) => Some(Bson::Document(
            entries
                .iter()
                .map(|(key, entry)| match entry {
                    Bson::Document(stored) => (key.clone(), Bson::Document(init_subdocument(sub, stored, ids, issues))),
                    other => (key.clone(), other.clone()),
                })
                .collect(),
        )),
        (Kind::DocumentArray(sub), Bson::Array(items)) => Some(Bson::Array(
            items
                .iter()
                .map(|item| match item {
                    Bson::Document(stored) => Bson::Document(init_array_element(sub, stored, ids, issues)),
                    other => other.clone(),
                })
                .collect(),
        )),
        (Kind::DocumentArray(sub), Bson::Document(stored)) => Some(Bson::Array(vec![Bson::Document(init_array_element(sub, stored, ids, issues))])),
        (Kind::Array(element), Bson::Array(items)) => {
            let mut out: Vec<Bson> = Vec::with_capacity(items.len());
            for (index, item) in items.iter().enumerate() {
                out.push(match item {
                    Bson::Null => Bson::Null,
                    _ => init_value(element, item, &join(path, &index.to_string()), ids, issues)?,
                });
            }
            Some(Bson::Array(out))
        }
        _ => cast(kind, value, path, ids, issues),
    }
}

/// A single nested subdocument: built with `{ defaults: false }`, initialised, given its function
/// defaults, then every other default.
fn init_subdocument(schema: &Schema, stored: &Document, ids: &mut dyn Ids, issues: &mut Vec<Issue>) -> Document {
    let mut document: Document = skeleton(&schema.fields);
    init_fields(schema, stored, &mut document, "", ids, issues);
    apply_defaults(schema, &mut document, DefaultTiming::After, "", ids, issues);
    apply_defaults(schema, &mut document, DefaultTiming::Before, "", ids, issues);
    document
}

/// A document array's element: built with `{ skipId: false }`, so its `_id` default runs (and
/// takes an id) before the stored one replaces it.
fn init_array_element(schema: &Schema, stored: &Document, ids: &mut dyn Ids, issues: &mut Vec<Issue>) -> Document {
    let mut document: Document = skeleton(&schema.fields);
    apply_defaults(schema, &mut document, DefaultTiming::Before, "", ids, issues);
    init_fields(schema, stored, &mut document, "", ids, issues);
    apply_defaults(schema, &mut document, DefaultTiming::After, "", ids, issues);
    document
}

/// A top-level document: a model's schema also has the version key, `__v`, as a Number path
/// after everything else, so a given `__v` takes that place (and `save` then overwrites it).
fn construct_model(schema: &Schema, input: &Document, ids: &mut dyn Ids, issues: &mut Vec<Issue>) -> Document {
    construct_with(schema, input, "", true, false, ids, issues)
}

/// The `Document` constructor for a subdocument: steps 1 to 5 of the module docs.
pub fn construct(schema: &Schema, input: &Document, prefix: &str, ids: &mut dyn Ids, issues: &mut Vec<Issue>) -> Document {
    construct_with(schema, input, prefix, false, false, ids, issues)
}

/// `findOneAndReplace`'s replacement: the model built with `{ skipId: true }`, validated, and sent
/// minimized without a version key.
pub fn replacement(schema: &Schema, input: &Document, ids: &mut dyn Ids) -> Result<Document, ValidationError> {
    let mut issues: Vec<Issue> = Vec::new();
    let document: Document = construct_with(schema, input, "", true, true, ids, &mut issues);
    validate(schema, &document, "", &mut issues);
    issues.sort();
    if !issues.is_empty() {
        return Err(ValidationError { issues });
    }
    Ok(minimize_schema(schema, document))
}

pub(crate) static VERSION_KEY: LazyLock<Path> = LazyLock::new(number);

fn construct_with(
    schema: &Schema,
    input: &Document,
    prefix: &str,
    model: bool,
    skip_id: bool,
    ids: &mut dyn Ids,
    issues: &mut Vec<Issue>,
) -> Document {
    let mut tree_keys: Vec<&str> = schema.tree_keys();
    let versioned: bool = model && schema.version_key;
    if versioned {
        tree_keys.push("__v");
    }
    let mut document: Document = skeleton(&schema.fields);
    apply_defaults_to(schema, &mut document, DefaultTiming::Before, prefix, |path| !(skip_id && path == "_id"), ids, issues);
    for key in keys_in_schema_order(&tree_keys, input) {
        let value: &Bson = &input[key];
        let full: String = join(prefix, key);
        let target: Option<TopLevel> = match key {
            "__v" if versioned => Some(TopLevel::Path(&VERSION_KEY)),
            _ => top_level(schema, key),
        };
        match target {
            Some(TopLevel::Nested(children)) => match value {
                Bson::Document(given) => {
                    document.insert(key, set_nested(children, given, &full, ids, issues));
                    apply_defaults_to_nested(schema, &mut document, key, prefix, ids, issues);
                }
                Bson::Undefined | Bson::Null => {
                    document.insert(key, value.clone());
                }
                _ => {}
            },
            Some(TopLevel::Path(_)) if matches!(value, Bson::Undefined) && holds_value(document.get(key)) => {}
            Some(TopLevel::Path(leaf)) => {
                if let Some(cast) = cast(&leaf.kind, value, &full, ids, issues) {
                    document.insert(key, cast);
                }
            }
            None => {}
        }
    }
    let mut ordered: Document = Document::new();
    for key in tree_keys {
        if let Some(value) = document.remove(key) {
            ordered.insert(key, value);
        }
    }
    ordered.extend(document);
    apply_defaults(schema, &mut ordered, DefaultTiming::After, prefix, ids, issues);
    ordered
}

enum TopLevel<'a> {
    Nested(&'a [Field]),
    Path(&'a Path),
}

fn top_level<'a>(schema: &'a Schema, key: &str) -> Option<TopLevel<'a>> {
    match schema.fields.iter().find(|field| field.name == key) {
        Some(Field {
            node: Node::Nested(children),
            ..
        }) => Some(TopLevel::Nested(children)),
        Some(Field { node: Node::Path(leaf), .. }) => Some(TopLevel::Path(leaf)),
        None => schema.paths().into_iter().find(|(path, _)| path == key).map(|(_, leaf)| leaf).map(TopLevel::Path),
    }
}

/// `$__buildDoc`.
fn skeleton(fields: &[Field]) -> Document {
    let mut out: Document = Document::new();
    for field in fields {
        if let Node::Nested(children) = &field.node {
            out.insert(field.name, skeleton(children));
        }
    }
    out
}

/// `getKeysInSchemaOrder`: the given keys the schema knows, in its order, then the rest.
fn keys_in_schema_order<'a>(schema_keys: &[&str], given: &'a Document) -> Vec<&'a str> {
    let mut out: Vec<&'a str> = Vec::new();
    for key in schema_keys {
        if let Some(given_key) = given.keys().find(|given_key| given_key.as_str() == *key) {
            out.push(given_key.as_str());
        }
    }
    for key in given.keys() {
        if !schema_keys.contains(&key.as_str()) {
            out.push(key.as_str());
        }
    }
    out
}

/// A given nested path, rebuilt from the given keys in schema order. Undeclared keys go.
fn set_nested(fields: &[Field], given: &Document, path: &str, ids: &mut dyn Ids, issues: &mut Vec<Issue>) -> Document {
    let names: Vec<&str> = fields.iter().map(|field| field.name).collect();
    let mut out: Document = Document::new();
    for key in keys_in_schema_order(&names, given) {
        let full: String = join(path, key);
        match fields.iter().find(|field| field.name == key).map(|field| &field.node) {
            Some(Node::Nested(children)) => {
                if let Bson::Document(inner) = &given[key] {
                    out.insert(key, set_nested(children, inner, &full, ids, issues));
                }
            }
            Some(Node::Path(leaf)) => {
                if let Some(cast) = cast(&leaf.kind, &given[key], &full, ids, issues) {
                    out.insert(key, cast);
                }
            }
            None => {}
        }
    }
    out
}

/// Whether a key holds something other than JS `undefined`.
fn holds_value(value: Option<&Bson>) -> bool {
    !matches!(value, None | Some(Bson::Undefined))
}

/// `applyDefaults`, for one timing: each path's default where the path holds nothing yet.
fn apply_defaults(
    schema: &Schema,
    document: &mut Document,
    timing: DefaultTiming,
    prefix: &str,
    ids: &mut dyn Ids,
    issues: &mut Vec<Issue>,
) {
    apply_defaults_to(schema, document, timing, prefix, |_| true, ids, issues);
}

fn apply_defaults_to(
    schema: &Schema,
    document: &mut Document,
    timing: DefaultTiming,
    prefix: &str,
    wanted: impl Fn(&str) -> bool,
    ids: &mut dyn Ids,
    issues: &mut Vec<Issue>,
) {
    for (path, leaf) in schema.paths() {
        if leaf.timing() != timing || !wanted(&path) {
            continue;
        }
        let pieces: Vec<&str> = path.split('.').collect();
        let Some(parent) = descend(document, &pieces[..pieces.len() - 1], false) else {
            continue;
        };
        let last: &str = pieces[pieces.len() - 1];
        if holds_value(parent.get(last)) {
            continue;
        }
        if let Some(value) = default_for(leaf, &join(prefix, &path), ids, issues) {
            parent.insert(last, value);
        }
    }
}

/// `$applyDefaultsToNested`: every default under the given top-level nested path, whatever its
/// timing, creating the objects on the way.
fn apply_defaults_to_nested(
    schema: &Schema,
    document: &mut Document,
    nested: &str,
    prefix: &str,
    ids: &mut dyn Ids,
    issues: &mut Vec<Issue>,
) {
    let start: String = format!("{nested}.");
    for (path, leaf) in schema.paths() {
        if !path.starts_with(&start) || leaf.timing() == DefaultTiming::None {
            continue;
        }
        let pieces: Vec<&str> = path.split('.').collect();
        let Some(parent) = descend(document, &pieces[..pieces.len() - 1], true) else {
            continue;
        };
        let last: &str = pieces[pieces.len() - 1];
        if holds_value(parent.get(last)) {
            continue;
        }
        if let Some(value) = default_for(leaf, &join(prefix, &path), ids, issues) {
            parent.insert(last, value);
        }
    }
}

fn descend<'a>(document: &'a mut Document, pieces: &[&str], create: bool) -> Option<&'a mut Document> {
    let mut cursor: &'a mut Document = document;
    for piece in pieces {
        if create && !matches!(cursor.get(*piece), Some(Bson::Document(_))) {
            cursor.insert(*piece, Document::new());
        }
        cursor = match cursor.get_mut(*piece) {
            Some(Bson::Document(inner)) => inner,
            _ => return None,
        };
    }
    Some(cursor)
}

fn default_for(leaf: &Path, path: &str, ids: &mut dyn Ids, issues: &mut Vec<Issue>) -> Option<Bson> {
    let value: Bson = leaf.default_value_for(ids)?;
    cast(&leaf.kind, &value, path, ids, issues)
}

fn cast_issue(issues: &mut Vec<Issue>, path: &str, kind: &str, value: &Bson) -> Option<Bson> {
    issues.push(Issue::cast(path, kind, value));
    None
}

/// A given value cast to the path's type, or `None` (with an issue) if mongoose cannot cast it.
pub(crate) fn cast(kind: &Kind, value: &Bson, path: &str, ids: &mut dyn Ids, issues: &mut Vec<Issue>) -> Option<Bson> {
    if matches!(value, Bson::Null | Bson::Undefined) {
        return Some(value.clone());
    }
    match kind {
        Kind::String => match cast_string(value) {
            Some(text) => Some(Bson::String(text)),
            None => cast_issue(issues, path, "String", value),
        },
        Kind::Number => match cast_number(value) {
            Some(Some(number)) => Some(js_number(number)),
            Some(None) => Some(Bson::Null),
            None => cast_issue(issues, path, "Number", value),
        },
        Kind::Boolean => match cast_boolean(value) {
            Some(flag) => Some(Bson::Boolean(flag)),
            None => cast_issue(issues, path, "Boolean", value),
        },
        Kind::Date => match cast_date(value) {
            Some(Some(date)) => Some(Bson::DateTime(date)),
            Some(None) => Some(Bson::Null),
            None => cast_issue(issues, path, "date", value),
        },
        Kind::ObjectId => match value {
            Bson::ObjectId(_) => Some(value.clone()),
            Bson::String(text) if text.len() == 24 => match ObjectId::parse_str(text) {
                Ok(id) => Some(Bson::ObjectId(id)),
                Err(_) => cast_issue(issues, path, "ObjectId", value),
            },
            _ => cast_issue(issues, path, "ObjectId", value),
        },
        Kind::Mixed => Some(mixed(value)),
        Kind::Buffer => match cast_buffer(value) {
            Some(binary) => Some(Bson::Binary(binary)),
            None => cast_issue(issues, path, "Buffer", value),
        },
        Kind::IpHalf => match value {
            Bson::Decimal128(_) => Some(value.clone()),
            Bson::Int64(long) => Some(Bson::Decimal128(decimal128_from_integer(i128::from(*long as u64)))),
            Bson::String(text) => match text.parse::<i128>() {
                Ok(integer) if text.bytes().all(|b| b.is_ascii_digit() || b == b'-') => {
                    Some(Bson::Decimal128(decimal128_from_integer(integer)))
                }
                _ => cast_issue(issues, path, "Decimal128", value),
            },
            Bson::Int32(_) | Bson::Double(_) => match as_js_number(value) {
                Some(number) if number.fract() == 0.0 && number.abs() < 1e30 => {
                    Some(Bson::Decimal128(decimal128_from_integer(number as i128)))
                }
                _ => cast_issue(issues, path, "Decimal128", value),
            },
            _ => cast_issue(issues, path, "Decimal128", value),
        },
        Kind::Array(element) => {
            let items: Vec<Bson> = match value {
                Bson::Array(items) => items.clone(),
                single => vec![single.clone()],
            };
            let mut out: Vec<Bson> = Vec::with_capacity(items.len());
            for (index, item) in items.iter().enumerate() {
                out.push(cast(element, item, &join(path, &index.to_string()), ids, issues)?);
            }
            Some(Bson::Array(out))
        }
        Kind::DocumentArray(schema) => {
            let Bson::Array(items) = value else {
                return cast_issue(issues, path, "DocumentArray", value);
            };
            let mut out: Vec<Bson> = Vec::with_capacity(items.len());
            for (index, item) in items.iter().enumerate() {
                let Bson::Document(given) = item else {
                    return cast_issue(issues, path, "DocumentArray", value);
                };
                out.push(Bson::Document(construct(schema, given, &join(path, &index.to_string()), ids, issues)));
            }
            Some(Bson::Array(out))
        }
        Kind::Subdocument(schema) => match value {
            Bson::Document(given) => Some(Bson::Document(construct(schema, given, path, ids, issues))),
            _ => cast_issue(issues, path, "Embedded", value),
        },
        Kind::Map(schema) => {
            let Bson::Document(entries) = value else {
                return cast_issue(issues, path, "Map", value);
            };
            let mut out: Document = Document::new();
            for (key, entry) in entries {
                let Bson::Document(given) = entry else {
                    return cast_issue(issues, path, "Map", value);
                };
                out.insert(key, construct(schema, given, &join(path, key), ids, issues));
            }
            Some(Bson::Document(out))
        }
        Kind::ValueMap(element) => {
            let Bson::Document(entries) = value else {
                return cast_issue(issues, path, "Map", value);
            };
            let mut out: Document = Document::new();
            for (key, entry) in entries {
                out.insert(key, cast(&element.kind, entry, &join(path, key), ids, issues)?);
            }
            Some(Bson::Document(out))
        }
    }
}

/// `SchemaBuffer.cast`: a binary keeps its subtype; a document stands for its `_id`; a string
/// is its UTF-8 (`Buffer.from(string)`), a number a one-byte array, and an array (or a
/// serialised `{ type: "Buffer", data }`) its elements each taken modulo 256, all of the generic
/// subtype.
fn cast_buffer(value: &Bson) -> Option<bson::Binary> {
    let generic = |bytes: Vec<u8>| bson::Binary {
        subtype: bson::spec::BinarySubtype::Generic,
        bytes,
    };
    let byte = |item: &Bson| -> u8 {
        let number: f64 = as_js_number(item).unwrap_or(f64::NAN);
        let integer: f64 = if number.is_finite() { number.trunc() } else { 0.0 };
        integer.rem_euclid(256.0) as u8
    };
    match value {
        Bson::Document(document) if document.get("_id").is_some_and(|id| !matches!(id, Bson::Null | Bson::Undefined)) => {
            cast_buffer(&document["_id"])
        }
        Bson::Binary(binary) => Some(binary.clone()),
        Bson::String(text) => Some(generic(text.as_bytes().to_vec())),
        Bson::Array(items) => Some(generic(items.iter().map(byte).collect())),
        Bson::Document(document) if document.get_str("type").ok() == Some("Buffer") => match document.get("data") {
            Some(Bson::Array(items)) => Some(generic(items.iter().map(byte).collect())),
            _ => None,
        },
        number => as_js_number(number).map(|_| generic(vec![byte(number)])),
    }
}

/// `castString`: what `value.toString()` gives for the primitives a typed record can hold.
fn cast_string(value: &Bson) -> Option<String> {
    match value {
        Bson::String(text) => Some(text.clone()),
        Bson::Boolean(flag) => Some(flag.to_string()),
        Bson::ObjectId(id) => Some(id.to_hex()),
        Bson::Decimal128(decimal) => Some(decimal.to_string()),
        number => as_js_number(number).map(number_to_js_string),
    }
}

/// `castNumber`: `Number(...)` of a string or a boolean, `""` as null; `None` if NaN.
fn cast_number(value: &Bson) -> Option<Option<f64>> {
    let number: f64 = match value {
        Bson::String(text) if text.is_empty() => return Some(None),
        Bson::String(text) => string_to_number(text),
        Bson::Boolean(flag) => f64::from(u8::from(*flag)),
        other => as_js_number(other)?,
    };
    (!number.is_nan()).then_some(Some(number))
}

/// `castBoolean`: `true`, `"true"`, `1`, `"1"`, `"yes"` and their opposites.
fn cast_boolean(value: &Bson) -> Option<bool> {
    match value {
        Bson::Boolean(flag) => Some(*flag),
        Bson::String(text) => match text.as_str() {
            "true" | "1" | "yes" => Some(true),
            "false" | "0" | "no" => Some(false),
            _ => None,
        },
        number => match as_js_number(number)? {
            n if n == 1.0 => Some(true),
            n if n == 0.0 => Some(false),
            _ => None,
        },
    }
}

/// `castDate`: a date, or a number of milliseconds within the JS date range (`""` is null). A
/// boolean throws; date strings are not parsed (no typed record carries one).
fn cast_date(value: &Bson) -> Option<Option<DateTime>> {
    const MAX_TIME: f64 = 8.64e15;
    match value {
        Bson::DateTime(date) => Some(Some(*date)),
        Bson::String(text) if text.is_empty() => Some(None),
        Bson::Boolean(_) => None,
        number => {
            let millis: f64 = as_js_number(number)?;
            (millis.is_finite() && millis.abs() <= MAX_TIME).then(|| Some(DateTime::from_millis(millis.trunc() as i64)))
        }
    }
}

/// A Mixed value as JS holds it: every number a JS number.
pub(crate) fn mixed(value: &Bson) -> Bson {
    match value {
        Bson::Int32(_) | Bson::Int64(_) | Bson::Double(_) => js_number(as_js_number(value).unwrap_or(f64::NAN)),
        Bson::Array(items) => Bson::Array(items.iter().map(mixed).collect()),
        Bson::Document(entries) => Bson::Document(entries.iter().map(|(key, entry)| (key.clone(), mixed(entry))).collect()),
        other => other.clone(),
    }
}

fn lookup<'a>(document: &'a Document, path: &str) -> Option<&'a Bson> {
    let mut cursor: &Document = document;
    let pieces: Vec<&str> = path.split('.').collect();
    for piece in &pieces[..pieces.len() - 1] {
        cursor = match cursor.get(*piece) {
            Some(Bson::Document(inner)) => inner,
            _ => return None,
        };
    }
    cursor.get(pieces[pieces.len() - 1])
}

fn satisfies_required(kind: &Kind, value: Option<&Bson>) -> bool {
    match (kind, value) {
        (_, None | Some(Bson::Null | Bson::Undefined)) => false,
        (Kind::String, Some(Bson::String(text))) => !text.is_empty(),
        (Kind::String, Some(_)) => false,
        (Kind::Buffer, Some(Bson::Binary(binary))) => !binary.bytes.is_empty(),
        _ => true,
    }
}

/// `$validate`: per path, the first validator that fails (required, then enum or the bounds),
/// then each subdocument's own paths.
pub fn validate(schema: &Schema, document: &Document, prefix: &str, issues: &mut Vec<Issue>) {
    for (path, leaf) in schema.paths() {
        let required: bool = leaf.required || leaf.required_when.is_some_and(|condition| condition(document));
        validate_path(leaf, required, lookup(document, &path), &join(prefix, &path), issues);
    }
}

/// One path's validators on its value: required, then enum or the bounds, then a subdocument's
/// own paths.
pub(crate) fn validate_path(leaf: &Path, required: bool, value: Option<&Bson>, full: &str, issues: &mut Vec<Issue>) {
    if required && !satisfies_required(&leaf.kind, value) {
        issues.push(Issue::new(full, "required"));
        return;
    }
    let shown: String = value.map(inspect).unwrap_or_default();
    let push = |issues: &mut Vec<Issue>, kind: &str| {
        let message: String = match kind {
            "enum" => format!("`{}` is not a valid enum value for path `{full}`.", shown.trim_matches('\'')),
            "min" => format!("Path `{full}` ({shown}) is less than minimum allowed value ({}).", number_to_js_string(leaf.min.unwrap_or_default())),
            "max" => format!("Path `{full}` ({shown}) is more than maximum allowed value ({}).", number_to_js_string(leaf.max.unwrap_or_default())),
            _ => Issue::new(full, kind).message,
        };
        issues.push(Issue::new(full, kind).with_message(message))
    };
    match (&leaf.kind, value) {
        (Kind::String, Some(Bson::String(text))) => {
            if let Some(values) = &leaf.enum_values {
                if !values.iter().any(|allowed| allowed == text) {
                    push(issues, "enum");
                }
            }
        }
        (Kind::Number, Some(number)) => {
            if let Some(number) = as_js_number(number) {
                if leaf.min.is_some_and(|min| number < min) {
                    push(issues, "min");
                } else if leaf.max.is_some_and(|max| number > max) {
                    push(issues, "max");
                }
            }
        }
        (Kind::Array(element), Some(Bson::Array(items))) => {
            if let Some(values) = &leaf.enum_values {
                validate_element_enum(element, items, values, full, issues);
            }
        }
        (Kind::Subdocument(sub), Some(Bson::Document(inner))) => validate(sub, inner, full, issues),
        (Kind::DocumentArray(sub), Some(Bson::Array(items))) => {
            for (index, item) in items.iter().enumerate() {
                if let Bson::Document(inner) = item {
                    validate(sub, inner, &join(full, &index.to_string()), issues);
                }
            }
        }
        (Kind::Map(sub), Some(Bson::Document(entries))) => {
            for (key, entry) in entries {
                if let Bson::Document(inner) = entry {
                    validate(sub, inner, &join(full, key), issues);
                }
            }
        }
        _ => {}
    }
}

/// An enum on an array's strings applies to each one, at any depth (`inputMethods.0.1`).
fn validate_element_enum(element: &Kind, items: &[Bson], values: &[String], path: &str, issues: &mut Vec<Issue>) {
    for (index, item) in items.iter().enumerate() {
        let at: String = join(path, &index.to_string());
        match (element, item) {
            (Kind::Array(inner), Bson::Array(nested)) => validate_element_enum(inner, nested, values, &at, issues),
            (Kind::String, Bson::String(text)) if !values.iter().any(|allowed| allowed == text) => {
                let message: String = format!("`{text}` is not a valid enum value for path `{at}`.");
                issues.push(Issue::new(at, "enum").with_message(message))
            }
            _ => {}
        }
    }
}

/// mongoose's `minimize`, as `toObject` applies it: an object left empty is removed, but an
/// array element is kept however empty, and so is a Map. Objects inside arrays are minimized.
fn minimize_with(fields: &[Field], schema: Option<&Schema>, document: Document) -> Document {
    let mut out: Document = Document::new();
    for (key, value) in document {
        let field: Option<&Node> = fields.iter().find(|field| field.name == key).map(|field| &field.node);
        let leaf: Option<&Path> = match field {
            Some(Node::Path(leaf)) => Some(leaf),
            Some(Node::Nested(_)) => None,
            None => schema.and_then(|schema| schema.path(&key)),
        };
        let kept: Option<Bson> = match (field, leaf.map(|leaf| &leaf.kind), value) {
            (_, _, Bson::Undefined) => None,
            (Some(Node::Nested(children)), _, Bson::Document(inner)) => non_empty(minimize_with(children, None, inner)),
            (_, Some(Kind::Map(sub)), Bson::Document(entries)) => Some(Bson::Document(
                entries
                    .into_iter()
                    .map(|(name, entry)| match entry {
                        Bson::Document(inner) => (name, Bson::Document(minimize_schema(sub, inner))),
                        other => (name, other),
                    })
                    .collect(),
            )),
            (_, Some(Kind::ValueMap(_)), Bson::Document(entries)) => Some(Bson::Document(entries)),
            (_, Some(Kind::Subdocument(sub)), Bson::Document(inner)) => non_empty(minimize_schema(sub, inner)),
            (_, Some(Kind::DocumentArray(sub)), Bson::Array(items)) => Some(Bson::Array(
                items
                    .into_iter()
                    .map(|item| match item {
                        Bson::Document(inner) => Bson::Document(minimize_schema(sub, inner)),
                        other => other,
                    })
                    .collect(),
            )),
            (_, _, other) => minimize_value(other),
        };
        if let Some(value) = kept {
            out.insert(key, value);
        }
    }
    out
}

pub(crate) fn minimize_schema(schema: &Schema, document: Document) -> Document {
    if !schema.minimize {
        return document;
    }
    minimize_with(&schema.fields, Some(schema), document)
}

fn non_empty(document: Document) -> Option<Bson> {
    (!document.is_empty()).then_some(Bson::Document(document))
}

/// A value outside any declared subdocument (a Mixed value, an array of primitives).
fn minimize_value(value: Bson) -> Option<Bson> {
    match value {
        Bson::Undefined => None,
        Bson::Document(inner) => non_empty(minimize_plain(inner)),
        Bson::Array(items) => Some(Bson::Array(items.into_iter().map(minimize_element).collect())),
        other => Some(other),
    }
}

fn minimize_plain(document: Document) -> Document {
    document
        .into_iter()
        .filter_map(|(key, value)| minimize_value(value).map(|value| (key, value)))
        .collect()
}

fn minimize_element(value: Bson) -> Bson {
    match value {
        Bson::Undefined => Bson::Null,
        Bson::Document(inner) => Bson::Document(minimize_plain(inner)),
        Bson::Array(items) => Bson::Array(items.into_iter().map(minimize_element).collect()),
        other => other,
    }
}
