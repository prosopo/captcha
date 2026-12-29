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

//! The database commands the methods send, as the commands themselves: each operation is the
//! command document mongoose sends for the same call, run with `runCommand`, so the Rust and the
//! TS put the same command on the wire. An [`Executor`] runs them; [`DriverExecutor`] against a
//! database, a test one against recorded replies. A bulk update or insert is sent in batches
//! bounded as the TS driver bounds a `bulkWrite`'s, so no command passes mongod's size limit.

use crate::mongo::MongoError;
use bson::{doc, Bson, Document};
use mongodb::Database;
use std::future::Future;
use std::pin::Pin;
use std::time::Duration;

/// One statement of an `update` command.
#[derive(Debug, Clone, PartialEq)]
pub struct UpdateStatement {
    pub q: Document,
    /// An update document, or a pipeline (`[{ $set: ... }]`).
    pub u: Bson,
    /// Sent only when given, as mongoose sends it: `{ upsert: false }` is sent as such.
    pub upsert: Option<bool>,
    pub multi: bool,
}

impl UpdateStatement {
    pub fn one(q: Document, u: Document) -> UpdateStatement {
        UpdateStatement {
            q,
            u: Bson::Document(u),
            upsert: None,
            multi: false,
        }
    }

    pub fn pipeline(q: Document, stages: Vec<Document>) -> UpdateStatement {
        UpdateStatement {
            q,
            u: Bson::Array(stages.into_iter().map(Bson::Document).collect()),
            upsert: None,
            multi: false,
        }
    }

    pub fn upsert(mut self, upsert: bool) -> UpdateStatement {
        self.upsert = upsert.then_some(true);
        self
    }

    /// `{ upsert: false }` passed explicitly, which mongoose sends.
    pub fn no_upsert(mut self) -> UpdateStatement {
        self.upsert = Some(false);
        self
    }

    pub fn many(mut self) -> UpdateStatement {
        self.multi = true;
        self
    }

    fn to_document(&self) -> Document {
        let mut out: Document = doc! { "q": self.q.clone(), "u": self.u.clone() };
        if let Some(upsert) = self.upsert {
            out.insert("upsert", upsert);
        }
        if self.multi {
            out.insert("multi", true);
        }
        out
    }
}

#[derive(Debug, Clone, PartialEq)]
pub enum Operation {
    Find {
        collection: String,
        filter: Document,
        projection: Option<Document>,
        sort: Option<Document>,
        limit: Option<i64>,
        hint: Option<String>,
    },
    Aggregate {
        collection: String,
        pipeline: Vec<Document>,
    },
    Update {
        collection: String,
        statements: Vec<UpdateStatement>,
        /// False for a `bulkWrite` with `{ ordered: false }`, which carries on past a failed write.
        ordered: bool,
    },
    Delete {
        collection: String,
        filter: Document,
        many: bool,
    },
    /// `findOneAndUpdate`, returning the document as it was (`new: false`).
    FindAndModify {
        collection: String,
        query: Document,
        update: Document,
        /// Sent only when given.
        upsert: Option<bool>,
    },
    Insert {
        collection: String,
        documents: Vec<Document>,
    },
    /// `findOneAndUpdate` with `new: true`, returning the document as written.
    FindAndModifyNew {
        collection: String,
        query: Document,
        update: Document,
        upsert: bool,
    },
    /// An administrative command whose reply nothing reads (`dropIndexes`, `createIndexes`).
    Command(Document),
    /// Any other command, sent as given and answered with mongod's whole reply, for callers that
    /// build mongoose's commands themselves (a cursor's later batches included).
    Raw(Document),
}

impl Operation {
    pub fn find(collection: &str, filter: Document) -> Operation {
        Operation::Find {
            collection: collection.to_string(),
            filter,
            projection: None,
            sort: None,
            limit: None,
            hint: None,
        }
    }

    pub fn with_projection(mut self, value: Document) -> Operation {
        if let Operation::Find { projection, .. } = &mut self {
            *projection = Some(value);
        }
        self
    }

    pub fn with_sort(mut self, value: Document) -> Operation {
        if let Operation::Find { sort, .. } = &mut self {
            *sort = Some(value);
        }
        self
    }

    pub fn with_limit(mut self, value: i64) -> Operation {
        if let Operation::Find { limit, .. } = &mut self {
            *limit = Some(value);
        }
        self
    }

    pub fn with_hint(mut self, value: &str) -> Operation {
        if let Operation::Find { hint, .. } = &mut self {
            *hint = Some(value.to_string());
        }
        self
    }

    pub fn aggregate(collection: &str, pipeline: Vec<Document>) -> Operation {
        Operation::Aggregate {
            collection: collection.to_string(),
            pipeline,
        }
    }

    pub fn update(collection: &str, statements: Vec<UpdateStatement>) -> Operation {
        Operation::Update {
            collection: collection.to_string(),
            statements,
            ordered: true,
        }
    }

    pub fn unordered_update(collection: &str, statements: Vec<UpdateStatement>) -> Operation {
        Operation::Update {
            collection: collection.to_string(),
            statements,
            ordered: false,
        }
    }

    /// The command mongoose sends, as the fields that decide what it does.
    pub fn command(&self) -> Document {
        match self {
            Operation::Find {
                collection,
                filter,
                projection,
                sort,
                limit,
                hint,
            } => {
                let mut out: Document = doc! { "find": collection, "filter": filter.clone() };
                if let Some(projection) = projection {
                    out.insert("projection", projection.clone());
                }
                if let Some(sort) = sort {
                    out.insert("sort", sort.clone());
                }
                if let Some(limit) = limit {
                    out.insert("limit", Bson::Int32(*limit as i32));
                }
                if let Some(hint) = hint {
                    out.insert("hint", hint.clone());
                }
                out
            }
            Operation::Aggregate { collection, pipeline } => doc! { "aggregate": collection, "pipeline": pipeline.clone() },
            Operation::Update { collection, statements, ordered } => doc! {
                "update": collection,
                "updates": statements.iter().map(|statement| Bson::Document(statement.to_document())).collect::<Vec<Bson>>(),
                "ordered": *ordered,
            },
            Operation::Delete { collection, filter, many } => doc! {
                "delete": collection,
                "deletes": [{ "q": filter.clone(), "limit": if *many { 0 } else { 1 } }],
            },
            Operation::FindAndModify {
                collection,
                query,
                update,
                upsert,
            } => {
                let mut out: Document = doc! {
                    "findAndModify": collection,
                    "query": query.clone(),
                    "update": update.clone(),
                    "new": false,
                };
                if let Some(upsert) = upsert {
                    out.insert("upsert", *upsert);
                }
                out.insert("remove", false);
                out
            }
            Operation::FindAndModifyNew { collection, query, update, upsert } => doc! {
                "findAndModify": collection,
                "query": query.clone(),
                "update": update.clone(),
                "new": true,
                "upsert": *upsert,
                "remove": false,
            },
            Operation::Command(command) | Operation::Raw(command) => command.clone(),
            Operation::Insert { collection, documents } => doc! {
                "insert": collection,
                "documents": documents.iter().cloned().map(Bson::Document).collect::<Vec<Bson>>(),
            },
        }
    }

    /// The commands this one is sent as: an update's statements, or an insert's documents, split
    /// so each command holds at most [`MAX_WRITE_BATCH_SIZE`] of them in at most
    /// [`MAX_COMMAND_BYTES`]. One that alone passes the limit is sent alone, for mongod to refuse.
    pub fn into_batches(self) -> Vec<Operation> {
        match self {
            Operation::Update { collection, statements, ordered } if statements.len() > 1 => {
                let envelope: usize = encoded_len(&Operation::Update { collection: collection.clone(), statements: Vec::new(), ordered }.command());
                let sizes: Vec<usize> = statements.iter().map(|statement| encoded_len(&statement.to_document())).collect();
                let mut statements: std::vec::IntoIter<UpdateStatement> = statements.into_iter();
                batch_lengths(envelope, &sizes)
                    .into_iter()
                    .map(|length| Operation::Update {
                        collection: collection.clone(),
                        statements: statements.by_ref().take(length).collect(),
                        ordered,
                    })
                    .collect()
            }
            Operation::Insert { collection, documents } if documents.len() > 1 => {
                let envelope: usize = encoded_len(&Operation::Insert { collection: collection.clone(), documents: Vec::new() }.command());
                let sizes: Vec<usize> = documents.iter().map(encoded_len).collect();
                let mut documents: std::vec::IntoIter<Document> = documents.into_iter();
                batch_lengths(envelope, &sizes)
                    .into_iter()
                    .map(|length| Operation::Insert {
                        collection: collection.clone(),
                        documents: documents.by_ref().take(length).collect(),
                    })
                    .collect()
            }
            operation => vec![operation],
        }
    }

    /// Not a raw command: `runCommand` carries no transaction number, so mongod could not tell a
    /// retried write from a second one, and a raw write need not be idempotent.
    fn is_retryable_write(&self) -> bool {
        matches!(self, Operation::Update { .. } | Operation::Delete { .. } | Operation::Insert { .. })
    }
}

/// The most writes the TS driver puts in one command (mongod's `maxWriteBatchSize`).
pub const MAX_WRITE_BATCH_SIZE: usize = 100_000;

/// The most bytes one command may encode to (mongod's `maxBsonObjectSize`); the driver's own
/// fields fit in the 16 KiB mongod allows a command beyond it.
pub const MAX_COMMAND_BYTES: usize = 16 * 1024 * 1024;

/// An array element's bytes beyond its value: its type, and its key of at most six digits.
const ARRAY_ELEMENT_OVERHEAD: usize = 8;

fn encoded_len(document: &Document) -> usize {
    document.to_vec().map(|bytes| bytes.len()).unwrap_or(MAX_COMMAND_BYTES)
}

/// How many of the items, encoded to `sizes`, go in each command, in order.
fn batch_lengths(envelope: usize, sizes: &[usize]) -> Vec<usize> {
    let mut lengths: Vec<usize> = Vec::new();
    let mut length: usize = 0;
    let mut bytes: usize = envelope;
    for size in sizes {
        let item: usize = size + ARRAY_ELEMENT_OVERHEAD;
        if length > 0 && (length == MAX_WRITE_BATCH_SIZE || bytes + item > MAX_COMMAND_BYTES) {
            lengths.push(length);
            length = 0;
            bytes = envelope;
        }
        length += 1;
        bytes += item;
    }
    if length > 0 {
        lengths.push(length);
    }
    lengths
}

/// What a command returned that the methods read.
#[derive(Debug, Clone, PartialEq)]
pub enum Reply {
    Documents(Vec<Document>),
    Update { matched: u64, modified: u64, upserted: u64 },
    Delete { deleted: u64 },
    Insert { inserted: u64 },
    Value(Option<Document>),
    Raw(Document),
}

impl Reply {
    /// The reply of a write sent in batches: each batch's counts summed.
    fn merged(self, next: Reply) -> Reply {
        match (self, next) {
            (
                Reply::Update { matched, modified, upserted },
                Reply::Update {
                    matched: next_matched,
                    modified: next_modified,
                    upserted: next_upserted,
                },
            ) => Reply::Update {
                matched: matched + next_matched,
                modified: modified + next_modified,
                upserted: upserted + next_upserted,
            },
            (Reply::Insert { inserted }, Reply::Insert { inserted: next_inserted }) => Reply::Insert { inserted: inserted + next_inserted },
            (_, next) => next,
        }
    }

    pub fn documents(self) -> Vec<Document> {
        match self {
            Reply::Documents(documents) => documents,
            _ => Vec::new(),
        }
    }

    /// The reply of `operation`'s command, from the fields mongod returns, or the first write
    /// that failed in it.
    pub fn from_command_reply(operation: &Operation, reply: &Document) -> Result<Reply, MongoError> {
        if let Some(error) = write_failure(reply) {
            return Err(error);
        }
        Ok(Reply::parse(operation, reply))
    }

    fn parse(operation: &Operation, reply: &Document) -> Reply {
        let count = |key: &str| -> u64 {
            match reply.get(key) {
                Some(Bson::Int32(n)) => *n as u64,
                Some(Bson::Int64(n)) => *n as u64,
                _ => 0,
            }
        };
        match operation {
            Operation::Find { .. } | Operation::Aggregate { .. } => {
                let batch: Vec<Document> = reply
                    .get_document("cursor")
                    .ok()
                    .and_then(|cursor| cursor.get_array("firstBatch").ok())
                    .map(|items| items.iter().filter_map(|item| item.as_document().cloned()).collect())
                    .unwrap_or_default();
                Reply::Documents(batch)
            }
            Operation::Update { .. } => {
                let upserted: u64 = reply.get_array("upserted").map(|items| items.len() as u64).unwrap_or(0);
                Reply::Update {
                    matched: count("n") - upserted,
                    modified: count("nModified"),
                    upserted,
                }
            }
            Operation::Delete { .. } => Reply::Delete { deleted: count("n") },
            Operation::Insert { .. } => Reply::Insert { inserted: count("n") },
            Operation::Command(_) => Reply::Value(None),
            Operation::Raw(_) => Reply::Raw(reply.clone()),
            Operation::FindAndModify { .. } | Operation::FindAndModifyNew { .. } => {
                Reply::Value(reply.get_document("value").ok().cloned())
            }
        }
    }
}

fn write_failure(reply: &Document) -> Option<MongoError> {
    let failure: &Document = reply
        .get_array("writeErrors")
        .ok()
        .and_then(|errors| errors.first())
        .and_then(Bson::as_document)
        .or_else(|| reply.get_document("writeConcernError").ok())?;
    Some(MongoError::Write {
        code: failure.get_i32("code").unwrap_or(0),
        message: failure.get_str("errmsg").unwrap_or_default().to_string(),
    })
}

pub type ReplyFuture<'a> = Pin<Box<dyn Future<Output = Result<Reply, MongoError>> + Send + 'a>>;

pub trait Executor: Send + Sync {
    /// Sends one command.
    fn send(&self, operation: Operation) -> ReplyFuture<'_>;

    /// Sends the operation in its batches, stopping at the first that fails unless the write is
    /// unordered, which, as an unordered `bulkWrite` does, sends the rest and then fails.
    fn run(&self, operation: Operation) -> ReplyFuture<'_> {
        Box::pin(async move {
            let ordered: bool = !matches!(operation, Operation::Update { ordered: false, .. });
            let mut batches: std::vec::IntoIter<Operation> = operation.into_batches().into_iter();
            let Some(first) = batches.next() else {
                return Ok(Reply::Value(None));
            };
            let mut written: Result<Reply, MongoError> = self.send(first).await;
            let mut failure: Option<MongoError> = None;
            for batch in batches {
                match written {
                    Err(error) if ordered => return Err(error),
                    Err(error) => {
                        failure.get_or_insert(error);
                        written = self.send(batch).await;
                    }
                    Ok(sofar) => {
                        written = self.send(batch).await.map(|reply| sofar.merged(reply));
                    }
                }
            }
            match failure {
                Some(error) => Err(error),
                None => written,
            }
        })
    }
}

const SOCKET_TIMEOUT: Duration = Duration::from_millis(crate::options::SOCKET_TIMEOUT_MS);

/// Runs operations on a database, reading every batch of a cursor.
pub struct DriverExecutor {
    database: Database,
}

impl DriverExecutor {
    pub fn new(database: Database) -> DriverExecutor {
        DriverExecutor { database }
    }

    async fn run_command(&self, command: Document) -> Result<Document, MongoError> {
        match tokio::time::timeout(SOCKET_TIMEOUT, self.database.run_command(command)).await {
            Ok(result) => result.map_err(MongoError::Driver),
            Err(_) => Err(MongoError::Timeout),
        }
    }

    async fn run_once(&self, operation: &Operation) -> Result<Reply, MongoError> {
        let mut command: Document = operation.command();
        if matches!(operation, Operation::Aggregate { .. }) {
            command.insert("cursor", Document::new());
        }
        let reply: Document = self.run_command(command).await?;
        let mut parsed: Reply = Reply::from_command_reply(operation, &reply)?;
        if let Reply::Documents(documents) = &mut parsed {
            let mut cursor: Document = reply.get_document("cursor").cloned().unwrap_or_default();
            while let Some(id) = cursor.get_i64("id").ok().filter(|id| *id != 0) {
                let collection: String = cursor
                    .get_str("ns")
                    .ok()
                    .and_then(|ns| ns.split_once('.').map(|(_, name)| name.to_string()))
                    .unwrap_or_default();
                let more: Document = self.run_command(doc! { "getMore": id, "collection": collection }).await?;
                cursor = more.get_document("cursor").cloned().unwrap_or_default();
                if let Ok(batch) = cursor.get_array("nextBatch") {
                    documents.extend(batch.iter().filter_map(|item| item.as_document().cloned()));
                }
            }
        }
        Ok(parsed)
    }
}

/// mongod's `NamespaceNotFound`: the collection does not exist.
const NAMESPACE_NOT_FOUND: i32 = 26;

fn command_code(error: &mongodb::error::Error) -> Option<i32> {
    match error.kind.as_ref() {
        mongodb::error::ErrorKind::Command(command) => Some(command.code),
        _ => None,
    }
}

impl Executor for DriverExecutor {
    /// An update, a delete or an insert is retried once on an error the server marks retryable,
    /// as the TS driver's retryable writes do; every update and delete the methods make is
    /// idempotent, and an insert carries its `_id`, so a retried one cannot land twice.
    fn send(&self, operation: Operation) -> ReplyFuture<'_> {
        Box::pin(async move {
            let drops_indexes: bool = matches!(&operation, Operation::Command(command) if command.contains_key("dropIndexes"));
            match self.run_once(&operation).await {
                Err(MongoError::Driver(error)) if drops_indexes && command_code(&error) == Some(NAMESPACE_NOT_FOUND) => {
                    Ok(Reply::Value(None))
                }
                Err(MongoError::Driver(error))
                    if operation.is_retryable_write() && error.contains_label("RetryableWriteError") =>
                {
                    self.run_once(&operation).await
                }
                other => other,
            }
        })
    }
}

/// Runs operations on whatever connection `mongo` has open when they run, so a database can be
/// set up before it is connected, as the TS sets up its models. Before then, or after it is
/// closed, an operation fails as unavailable.
pub struct MongoExecutor {
    mongo: std::sync::Arc<crate::mongo::MongoDatabase>,
}

impl MongoExecutor {
    pub fn new(mongo: std::sync::Arc<crate::mongo::MongoDatabase>) -> MongoExecutor {
        MongoExecutor { mongo }
    }
}

impl Executor for MongoExecutor {
    fn send(&self, operation: Operation) -> ReplyFuture<'_> {
        Box::pin(async move {
            let database: Database = self.mongo.database().await.map_err(|error| MongoError::Unavailable(crate::errors::thrown_message(&error)))?;
            DriverExecutor::new(database).send(operation).await
        })
    }
}
