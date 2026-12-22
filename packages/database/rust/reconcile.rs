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

//! `reconcileIndexes` (src/base/reconcileIndexes.ts): a collection's indexes brought in line
//! with its schema without dropping them all first. Matching indexes are left alone; one that
//! clashes with a declared index is rebuilt behind a bridge index, and restored if its
//! replacement fails to build. Which indexes differ is mongoose's `diffIndexes`.

use crate::mongo::MongoError;
use crate::operation::{Executor, Operation, Reply};
use bson::{doc, Bson, Document};
use prosopo_types_database::schema::Schema;

const BRIDGE_SUFFIX: &str = "_reconcile_bridge";
const BRIDGE_FIELD: &str = "__reconcileBridge";

/// `ReconcileIndexesOptions`.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct ReconcileOptions {
    /// Drop every index the schema does not declare; only safe on a collection the schema owns.
    pub drop_undeclared: bool,
    /// Indexes to drop by name even when `drop_undeclared` is off.
    pub obsolete: Vec<String>,
    /// Index descriptions (`{ key, name?, ...options }`) to keep on top of the schema's.
    pub extra: Vec<Document>,
    /// Report what would change without touching the collection.
    pub dry_run: bool,
}

/// `IndexReconciliation`.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct IndexReconciliation {
    pub collection: String,
    pub dropped: Vec<String>,
    pub created: Vec<String>,
    /// Dropped indexes put back because their replacement failed to build.
    pub restored: Vec<String>,
    /// `(name, error)`.
    pub failed: Vec<(String, String)>,
}

/// A declared index: its key, its mongoose options and the name it gets.
struct Wanted {
    name: String,
    key: Document,
    options: Document,
}

/// `defaultIndexName`: `field_dir` pairs joined by `_`.
pub fn default_index_name(key: &Document) -> String {
    key.iter()
        .map(|(field, direction)| format!("{field}_{}", js_text(direction)))
        .collect::<Vec<String>>()
        .join("_")
}

fn js_text(value: &Bson) -> String {
    match value {
        Bson::Int32(n) => n.to_string(),
        Bson::Int64(n) => n.to_string(),
        Bson::Double(n) => prosopo_logger::number_to_js_string(*n),
        Bson::String(text) => text.clone(),
        other => other.to_string(),
    }
}

fn as_number(value: &Bson) -> Option<f64> {
    match value {
        Bson::Int32(n) => Some(f64::from(*n)),
        Bson::Int64(n) => Some(*n as f64),
        Bson::Double(n) => Some(*n),
        _ => None,
    }
}

/// mongoose's `utils.deepEqual` on index options: numbers by value, objects by key whatever
/// their order.
fn deep_equal(a: Option<&Bson>, b: Option<&Bson>) -> bool {
    match (a, b) {
        (None, None) => true,
        (Some(a), Some(b)) => match (as_number(a), as_number(b)) {
            (Some(a), Some(b)) => a == b,
            _ => match (a, b) {
                (Bson::Document(a), Bson::Document(b)) => {
                    a.len() == b.len() && a.iter().all(|(key, value)| deep_equal(Some(value), b.get(key)))
                }
                (Bson::Array(a), Bson::Array(b)) => {
                    a.len() == b.len() && a.iter().zip(b).all(|(a, b)| deep_equal(Some(a), Some(b)))
                }
                (a, b) => a == b,
            },
        },
        _ => false,
    }
}

/// `isIndexEqual`, without the text-index case no schema here declares.
fn is_index_equal(key: &Document, options: &Document, db_index: &Document) -> bool {
    for option in ["unique", "partialFilterExpression", "sparse", "expireAfterSeconds", "collation"] {
        if !options.contains_key(option) && !db_index.contains_key(option) {
            continue;
        }
        if option == "collation" {
            let simple: Document = doc! { "locale": "simple" };
            let schema_collation: Document = options.get_document(option).cloned().unwrap_or_else(|_| simple.clone());
            let db_collation: Document = db_index.get_document(option).cloned().unwrap_or(simple);
            if schema_collation.iter().any(|(name, value)| db_collation.get(name) != Some(value)) {
                return false;
            }
        } else if !deep_equal(options.get(option), db_index.get(option)) {
            return false;
        }
    }
    let db_key: Document = db_index.get_document("key").cloned().unwrap_or_default();
    key.len() == db_key.len()
        && key
            .iter()
            .zip(db_key.iter())
            .all(|((schema_field, schema_direction), (db_field, db_direction))| {
                schema_field == db_field && deep_equal(Some(schema_direction), Some(db_direction))
            })
}

fn is_default_id_index(index: &Document) -> bool {
    index.get_document("key").is_ok_and(|key| key.len() == 1 && key.contains_key("_id"))
}

fn name_of(index: &Document) -> Option<&str> {
    index.get_str("name").ok()
}

fn key_of(index: &Document) -> Document {
    index.get_document("key").cloned().unwrap_or_default()
}

fn same_key(a: &Document, b: &Document) -> bool {
    a.len() == b.len()
        && a.iter()
            .zip(b.iter())
            .all(|((field_a, direction_a), (field_b, direction_b))| field_a == field_b && js_text(direction_a) == js_text(direction_b))
}

/// `specOf`: a listed index's options, `key`, `v` and `ns` left out.
fn spec_options(index: &Document) -> Document {
    let mut options: Document = index.clone();
    for field in ["key", "v", "ns"] {
        options.remove(field);
    }
    options
}

fn create_index(collection: &str, key: &Document, options: Document) -> Operation {
    let mut spec: Document = options;
    spec.insert("key", key.clone());
    Operation::Command(doc! { "createIndexes": collection, "indexes": [spec] })
}

/// `toDriverOptions`: the options with `unique` after the rest, then the name.
fn driver_options(wanted: &Wanted) -> Document {
    let mut options: Document = wanted.options.clone();
    let unique: Option<Bson> = options.remove("unique");
    if let Some(unique) = unique {
        options.insert("unique", match unique {
            Bson::Array(values) => values.into_iter().next().unwrap_or(Bson::Null),
            other => other,
        });
    }
    options.insert("name", wanted.name.clone());
    options
}

async fn list_indexes(executor: &dyn Executor, collection: &str) -> Result<Vec<Document>, MongoError> {
    match executor.run(Operation::Raw(doc! { "listIndexes": collection, "cursor": {} })).await {
        Ok(Reply::Raw(reply)) => Ok(reply
            .get_document("cursor")
            .ok()
            .and_then(|cursor| cursor.get_array("firstBatch").ok())
            .map(|batch| batch.iter().filter_map(|index| index.as_document().cloned()).collect())
            .unwrap_or_default()),
        Ok(_) => Ok(Vec::new()),
        Err(error) if error.code_name() == Some("NamespaceNotFound") => Ok(Vec::new()),
        Err(error) => Err(error),
    }
}

async fn drop_if_present(executor: &dyn Executor, collection: &str, name: &str) -> Result<(), MongoError> {
    match executor.run(Operation::Command(doc! { "dropIndexes": collection, "index": name })).await {
        Err(error) if error.code_name() != Some("IndexNotFound") => Err(error),
        _ => Ok(()),
    }
}

/// `reconcileIndexes`.
pub async fn reconcile_indexes(
    executor: &dyn Executor,
    collection: &str,
    schema: &Schema,
    options: &ReconcileOptions,
) -> Result<IndexReconciliation, MongoError> {
    let mut result: IndexReconciliation = IndexReconciliation {
        collection: collection.to_string(),
        ..IndexReconciliation::default()
    };
    let existing: Vec<Document> = list_indexes(executor, collection).await?;

    let db_indexes: Vec<Document> = list_indexes(executor, collection).await?;
    let schema_indexes: Vec<(Document, Document, String)> = schema
        .indexes()
        .into_iter()
        .map(|index| {
            let key: Document = index.keys.iter().map(|(field, direction)| (field.clone(), Bson::Int32(*direction))).collect();
            (key, index.options.to_document(), index.name())
        })
        .collect();
    let undeclared: Vec<String> = db_indexes
        .iter()
        .filter(|index| !is_default_id_index(index))
        .filter(|index| !schema_indexes.iter().any(|(key, options, _)| is_index_equal(key, options, index)))
        .filter_map(|index| name_of(index).map(str::to_string))
        .collect();
    let wanted: Vec<Wanted> = schema_indexes
        .into_iter()
        .filter(|(key, options, _)| {
            !db_indexes.iter().any(|index| {
                !is_default_id_index(index)
                    && is_index_equal(key, options, index)
                    && !name_of(index).is_some_and(|name| undeclared.iter().any(|dropped| dropped == name))
            })
        })
        .map(|(key, options, name)| Wanted {
            name: options.get_str("name").map(str::to_string).unwrap_or(name),
            key,
            options,
        })
        .collect();

    let is_extra = |index: &Document| options.extra.iter().any(|extra| same_key(&key_of(extra), &key_of(index)));
    let missing_extra: Vec<&Document> = options
        .extra
        .iter()
        .filter(|extra| {
            !existing.iter().any(|index| same_key(&key_of(extra), &key_of(index)))
                && !wanted.iter().any(|w| same_key(&key_of(extra), &w.key))
        })
        .collect();
    let clashes = |index: &Document, w: &Wanted| name_of(index) == Some(w.name.as_str()) || same_key(&w.key, &key_of(index));
    let to_drop: Vec<&Document> = existing
        .iter()
        .filter(|index| {
            name_of(index).is_some_and(|name| {
                undeclared.iter().any(|dropped| dropped == name)
                    && !is_extra(index)
                    && (options.drop_undeclared
                        || options.obsolete.iter().any(|obsolete| obsolete == name)
                        || wanted.iter().any(|w| clashes(index, w)))
            })
        })
        .collect();
    let extra_name = |extra: &Document| -> String {
        extra.get_str("name").map(str::to_string).unwrap_or_else(|_| default_index_name(&key_of(extra)))
    };

    if options.dry_run {
        result.dropped = to_drop.iter().map(|index| name_of(index).unwrap_or_default().to_string()).collect();
        result.created = wanted.iter().map(|w| w.name.clone()).chain(missing_extra.iter().map(|extra| extra_name(extra))).collect();
        return Ok(result);
    }

    for w in &wanted {
        let replaced: Vec<&Document> = to_drop
            .iter()
            .copied()
            .filter(|index| clashes(index, w) && !result.dropped.iter().any(|dropped| Some(dropped.as_str()) == name_of(index)))
            .collect();
        let mut bridges: Vec<String> = Vec::new();
        let mut bridge_failure: Option<MongoError> = None;
        for index in &replaced {
            let mut bridge_options: Document = spec_options(index);
            bridge_options.remove("expireAfterSeconds");
            let bridge_name: String = format!("{}{BRIDGE_SUFFIX}", name_of(index).unwrap_or_default());
            bridge_options.insert("name", bridge_name.clone());
            let mut bridge_key: Document = key_of(index);
            bridge_key.insert(BRIDGE_FIELD, 1);
            if let Err(error) = executor.run(create_index(collection, &bridge_key, bridge_options)).await {
                bridge_failure = Some(error);
                break;
            }
            bridges.push(bridge_name);
        }
        if let Some(error) = bridge_failure {
            result.failed.push((w.name.clone(), format!("bridge failed: {error}")));
            for bridge in &bridges {
                drop_if_present(executor, collection, bridge).await?;
            }
            continue;
        }
        for index in &replaced {
            let name: String = name_of(index).unwrap_or_default().to_string();
            drop_if_present(executor, collection, &name).await?;
            result.dropped.push(name);
        }
        let mut restore_failed: bool = false;
        match executor.run(create_index(collection, &w.key, driver_options(w))).await {
            Ok(_) => result.created.push(w.name.clone()),
            Err(error) => {
                result.failed.push((w.name.clone(), error.to_string()));
                for index in &replaced {
                    match executor.run(create_index(collection, &key_of(index), spec_options(index))).await {
                        Ok(_) => result.restored.push(name_of(index).unwrap_or_default().to_string()),
                        Err(restore_error) => {
                            restore_failed = true;
                            result
                                .failed
                                .push((name_of(index).unwrap_or_default().to_string(), format!("restore failed: {restore_error}")));
                        }
                    }
                }
            }
        }
        if !restore_failed {
            for bridge in &bridges {
                drop_if_present(executor, collection, bridge).await?;
            }
        }
    }

    for extra in missing_extra {
        let mut spec: Document = extra.clone();
        if !spec.contains_key("name") {
            spec.insert("name", extra_name(extra));
        }
        match executor.run(Operation::Command(doc! { "createIndexes": collection, "indexes": [spec] })).await {
            Ok(_) => result.created.push(extra_name(extra)),
            Err(error) => result.failed.push((extra_name(extra), error.to_string())),
        }
    }

    for index in &to_drop {
        let name: String = name_of(index).unwrap_or_default().to_string();
        if !result.dropped.contains(&name) && !wanted.iter().any(|w| clashes(index, w)) {
            drop_if_present(executor, collection, &name).await?;
            result.dropped.push(name);
        }
    }

    for index in &existing {
        if let Some(name) = name_of(index).filter(|name| name.ends_with(BRIDGE_SUFFIX)) {
            drop_if_present(executor, collection, name).await?;
        }
    }
    Ok(result)
}
