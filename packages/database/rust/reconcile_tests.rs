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

//! reconcileIndexes.unit.test.ts, against the mongod at `PROSOPO_TEST_MONGO_URL`. "Waits for a
//! connection that is still opening" has no counterpart: the Rust takes an open executor.

use crate::mongo::{MongoConnectionTimeouts, MongoDatabase, MongoError};
use crate::operation::{DriverExecutor, Executor, Operation, ReplyFuture};
use crate::reconcile::{default_index_name, reconcile_indexes, IndexReconciliation, ReconcileOptions};
use bson::{doc, Bson, Document};
use mongodb::Database;
use prosopo_types_database::schema::{boolean, date, field, string, IndexOptions, Schema};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, Mutex};

static COLLECTIONS: AtomicUsize = AtomicUsize::new(0);

/// What the executor does around the commands it passes on, as the TS tests' spies do.
#[derive(Default)]
enum Spy {
    #[default]
    None,
    /// Each drop first notes the live index names.
    NoteLiveAtDrop,
    /// After dropping `a_u`, inserts `{ a: "x" }` twice, noting whether the second was refused.
    InsertTwiceAfterDropping,
    /// The next `createIndexes` fails with "no bridge".
    FailNextCreate,
    /// The next drop lands, then reports the index already gone.
    DropThenGone,
}

struct Fixture {
    database: Database,
    collection: String,
    spy: Mutex<Spy>,
    live_at_drop: Mutex<Vec<Vec<String>>>,
    duplicate_rejected: Mutex<Option<bool>>,
}

impl Fixture {
    async fn new() -> Arc<Fixture> {
        let url: String = std::env::var("PROSOPO_TEST_MONGO_URL").expect("PROSOPO_TEST_MONGO_URL");
        let mongo: MongoDatabase =
            MongoDatabase::new(&url, Some("prosopo-test-reconcile"), None, None, MongoConnectionTimeouts::default()).expect("a valid URL");
        mongo.connect().await.expect("connects");
        let database: Database = mongo.database().await.expect("open");
        let collection: String = format!("reconcile{}_{}", std::process::id(), COLLECTIONS.fetch_add(1, Ordering::SeqCst));
        Arc::new(Fixture {
            database,
            collection,
            spy: Mutex::new(Spy::None),
            live_at_drop: Mutex::new(Vec::new()),
            duplicate_rejected: Mutex::new(None),
        })
    }

    async fn command(&self, command: Document) -> Result<Document, mongodb::error::Error> {
        self.database.run_command(command).await
    }

    async fn create_collection(&self) {
        self.command(doc! { "create": &self.collection }).await.expect("creates");
    }

    async fn create_index(&self, key: Document, options: Document) {
        let mut spec: Document = options;
        if !spec.contains_key("name") {
            spec.insert("name", default_index_name(&key));
        }
        spec.insert("key", key);
        self.command(doc! { "createIndexes": &self.collection, "indexes": [spec] }).await.expect("creates the index");
    }

    async fn insert(&self, documents: Vec<Document>) -> Result<Document, mongodb::error::Error> {
        self.command(doc! { "insert": &self.collection, "documents": documents }).await
    }

    /// `liveIndexes`: every index but `_id_`, as name, key, `unique` and the partial filter.
    async fn live(&self) -> Vec<Document> {
        let reply: Document = self.command(doc! { "listIndexes": &self.collection }).await.unwrap_or_default();
        let batch: Vec<Bson> = reply.get_document("cursor").and_then(|cursor| cursor.get_array("firstBatch")).cloned().unwrap_or_default();
        batch
            .iter()
            .filter_map(Bson::as_document)
            .filter(|index| index.get_str("name").ok() != Some("_id_"))
            .map(|index| {
                let mut out: Document = doc! { "name": index.get_str("name").unwrap_or_default(), "key": index.get_document("key").cloned().unwrap_or_default() };
                for option in ["unique", "partialFilterExpression"] {
                    if let Some(value) = index.get(option) {
                        out.insert(option, value.clone());
                    }
                }
                out
            })
            .collect()
    }

    async fn live_names(&self) -> Vec<String> {
        self.live().await.iter().map(|index| index.get_str("name").unwrap_or_default().to_string()).collect()
    }

    async fn reconcile(self: &Arc<Self>, schema: &Schema, options: ReconcileOptions) -> IndexReconciliation {
        let executor: SpyExecutor = SpyExecutor(self.clone());
        reconcile_indexes(&executor, &self.collection, schema, &options).await.expect("reconciles")
    }

    fn spy(&self, spy: Spy) {
        *self.spy.lock().expect("lock") = spy;
    }
}

struct SpyExecutor(Arc<Fixture>);

impl Executor for SpyExecutor {
    fn send(&self, operation: Operation) -> ReplyFuture<'_> {
        Box::pin(async move {
            let fixture: &Fixture = &self.0;
            let inner: DriverExecutor = DriverExecutor::new(fixture.database.clone());
            let command: Document = operation.command();
            let dropping: Option<String> = command.get_str("dropIndexes").ok().and(command.get_str("index").ok()).map(str::to_string);
            let creating: bool = command.contains_key("createIndexes");
            let spy: Spy = std::mem::take(&mut *fixture.spy.lock().expect("lock"));
            let keep = |spy: Spy| *fixture.spy.lock().expect("lock") = spy;
            match (spy, dropping, creating) {
                (Spy::NoteLiveAtDrop, Some(_), _) => {
                    let live: Vec<String> = fixture.live_names().await;
                    fixture.live_at_drop.lock().expect("lock").push(live);
                    keep(Spy::NoteLiveAtDrop);
                    inner.run(operation).await
                }
                (Spy::InsertTwiceAfterDropping, Some(name), _) if name == "a_u" => {
                    let dropped = inner.run(operation).await;
                    fixture.insert(vec![doc! { "a": "x" }]).await.expect("the first insert");
                    let second: Result<Document, mongodb::error::Error> = fixture.insert(vec![doc! { "a": "x" }]).await;
                    let refused: bool = second.map_or(true, |reply| reply.get_array("writeErrors").is_ok_and(|errors| !errors.is_empty()));
                    *fixture.duplicate_rejected.lock().expect("lock") = Some(refused);
                    dropped
                }
                (Spy::FailNextCreate, _, true) => Err(MongoError::Unavailable("no bridge".to_string())),
                (Spy::DropThenGone, Some(_), _) => {
                    inner.run(operation.clone()).await?;
                    inner.run(operation).await
                }
                (spy, _, _) => {
                    keep(spy);
                    inner.run(operation).await
                }
            }
        })
    }
}

fn names(names: &[&str]) -> Vec<String> {
    names.iter().map(|name| name.to_string()).collect()
}

fn a_schema(options: IndexOptions) -> Schema {
    Schema::new(vec![field("a", string()), field("b", string())]).index(&[("a", 1)], options)
}

fn untouched(result: &IndexReconciliation) -> bool {
    result.created.is_empty() && result.dropped.is_empty() && result.failed.is_empty()
}

#[test]
fn names_indexes_the_way_mongo_does() {
    assert_eq!(default_index_name(&doc! { "a": 1, "b.c": -1 }), "a_1_b.c_-1");
}

#[tokio::test]
#[ignore = "needs a mongod at PROSOPO_TEST_MONGO_URL"]
async fn creates_declared_indexes_on_a_collection_that_does_not_exist_yet() {
    let fixture: Arc<Fixture> = Fixture::new().await;
    let result: IndexReconciliation = fixture.reconcile(&a_schema(IndexOptions::default()), ReconcileOptions::default()).await;
    assert_eq!(result.created, names(&["a_1"]));
    assert!(result.dropped.is_empty());
    assert_eq!(fixture.live().await, vec![doc! { "name": "a_1", "key": { "a": 1 } }]);
}

#[tokio::test]
#[ignore = "needs a mongod at PROSOPO_TEST_MONGO_URL"]
async fn leaves_an_index_that_already_matches_alone() {
    let fixture: Arc<Fixture> = Fixture::new().await;
    fixture.create_collection().await;
    fixture.create_index(doc! { "a": 1 }, Document::new()).await;
    assert!(untouched(&fixture.reconcile(&a_schema(IndexOptions::default()), ReconcileOptions::default()).await));
}

#[tokio::test]
#[ignore = "needs a mongod at PROSOPO_TEST_MONGO_URL"]
async fn treats_a_same_key_index_under_another_name_as_a_match() {
    let fixture: Arc<Fixture> = Fixture::new().await;
    let schema: Schema = Schema::new(vec![field("a", string()), field("b", string())]).index(&[("a", 1), ("b", 1)], IndexOptions::default());
    fixture.create_collection().await;
    fixture.create_index(doc! { "a": 1, "b": 1 }, doc! { "name": "hand_made" }).await;
    assert!(untouched(&fixture.reconcile(&schema, ReconcileOptions::default()).await));
}

#[tokio::test]
#[ignore = "needs a mongod at PROSOPO_TEST_MONGO_URL"]
async fn rebuilds_an_index_whose_key_changed_under_the_same_name() {
    let fixture: Arc<Fixture> = Fixture::new().await;
    let schema: Schema = Schema::new(vec![field("pending", boolean())])
        .index(&[("pending", 1), ("_id", 1)], IndexOptions::named("pending_partial").partial(doc! { "pending": true }));
    fixture.create_collection().await;
    fixture.create_index(doc! { "pending": 1 }, doc! { "name": "pending_partial", "partialFilterExpression": { "pending": true } }).await;
    let result: IndexReconciliation = fixture.reconcile(&schema, ReconcileOptions::default()).await;
    assert_eq!((result.dropped, result.created, result.failed.len()), (names(&["pending_partial"]), names(&["pending_partial"]), 0));
    assert_eq!(
        fixture.live().await,
        vec![doc! { "name": "pending_partial", "key": { "pending": 1, "_id": 1 }, "partialFilterExpression": { "pending": true } }]
    );
}

#[tokio::test]
#[ignore = "needs a mongod at PROSOPO_TEST_MONGO_URL"]
async fn makes_an_existing_non_unique_index_unique() {
    let fixture: Arc<Fixture> = Fixture::new().await;
    fixture.insert(vec![doc! { "a": "x" }, doc! { "a": "y" }]).await.expect("inserts");
    fixture.create_index(doc! { "a": 1 }, Document::new()).await;
    let result: IndexReconciliation = fixture.reconcile(&a_schema(IndexOptions::unique()), ReconcileOptions::default()).await;
    assert_eq!((result.dropped, result.created, result.failed.len()), (names(&["a_1"]), names(&["a_1"]), 0));
    assert_eq!(fixture.live().await, vec![doc! { "name": "a_1", "key": { "a": 1 }, "unique": true }]);
}

#[tokio::test]
#[ignore = "needs a mongod at PROSOPO_TEST_MONGO_URL"]
async fn restores_the_old_index_when_its_unique_replacement_meets_duplicates() {
    let fixture: Arc<Fixture> = Fixture::new().await;
    fixture.insert(vec![doc! { "a": "x" }, doc! { "a": "x" }]).await.expect("inserts");
    fixture.create_index(doc! { "a": 1 }, Document::new()).await;
    let result: IndexReconciliation = fixture.reconcile(&a_schema(IndexOptions::unique()), ReconcileOptions::default()).await;
    assert_eq!(result.dropped, names(&["a_1"]));
    assert!(result.created.is_empty());
    assert_eq!(result.restored, names(&["a_1"]));
    assert_eq!(result.failed.len(), 1);
    assert!(result.failed[0].1.to_lowercase().contains("duplicate key"), "{}", result.failed[0].1);
    assert_eq!(fixture.live().await, vec![doc! { "name": "a_1", "key": { "a": 1 } }]);
}

#[tokio::test]
#[ignore = "needs a mongod at PROSOPO_TEST_MONGO_URL"]
async fn keeps_the_old_key_served_while_an_index_is_rebuilt() {
    let fixture: Arc<Fixture> = Fixture::new().await;
    fixture.insert(vec![doc! { "a": "x" }]).await.expect("inserts");
    fixture.create_index(doc! { "a": 1 }, Document::new()).await;
    fixture.spy(Spy::NoteLiveAtDrop);
    fixture.reconcile(&a_schema(IndexOptions::unique()), ReconcileOptions::default()).await;
    fixture.spy(Spy::None);
    assert_eq!(fixture.live_at_drop.lock().expect("lock")[0], names(&["a_1", "a_1_reconcile_bridge"]));
    assert_eq!(fixture.live().await, vec![doc! { "name": "a_1", "key": { "a": 1 }, "unique": true }]);
}

#[tokio::test]
#[ignore = "needs a mongod at PROSOPO_TEST_MONGO_URL"]
async fn keeps_a_unique_constraint_enforced_by_its_bridge() {
    let fixture: Arc<Fixture> = Fixture::new().await;
    let schema: Schema = Schema::new(vec![field("a", string()), field("b", string())]).index(
        &[("a", 1)],
        IndexOptions {
            name: Some("a_u"),
            unique: true,
            sparse: true,
            ..IndexOptions::default()
        },
    );
    fixture.create_collection().await;
    fixture.create_index(doc! { "a": 1 }, doc! { "name": "a_u", "unique": true }).await;
    fixture.spy(Spy::InsertTwiceAfterDropping);
    fixture.reconcile(&schema, ReconcileOptions::default()).await;
    assert_eq!(*fixture.duplicate_rejected.lock().expect("lock"), Some(true));
}

#[tokio::test]
#[ignore = "needs a mongod at PROSOPO_TEST_MONGO_URL"]
async fn leaves_the_old_index_alone_when_its_bridge_cannot_be_built() {
    let fixture: Arc<Fixture> = Fixture::new().await;
    fixture.create_collection().await;
    fixture.create_index(doc! { "a": 1 }, Document::new()).await;
    fixture.spy(Spy::FailNextCreate);
    let result: IndexReconciliation = fixture.reconcile(&a_schema(IndexOptions::unique()), ReconcileOptions::default()).await;
    assert!(result.dropped.is_empty());
    assert!(result.failed[0].1.contains("bridge failed: no bridge"), "{}", result.failed[0].1);
    assert_eq!(fixture.live().await, vec![doc! { "name": "a_1", "key": { "a": 1 } }]);
}

#[tokio::test]
#[ignore = "needs a mongod at PROSOPO_TEST_MONGO_URL"]
async fn clears_a_bridge_left_by_a_run_that_died() {
    let fixture: Arc<Fixture> = Fixture::new().await;
    fixture.create_collection().await;
    fixture.create_index(doc! { "a": 1 }, Document::new()).await;
    fixture.create_index(doc! { "a": 1, "__reconcileBridge": 1 }, doc! { "name": "a_1_reconcile_bridge" }).await;
    fixture.reconcile(&a_schema(IndexOptions::default()), ReconcileOptions::default()).await;
    assert_eq!(fixture.live().await, vec![doc! { "name": "a_1", "key": { "a": 1 } }]);
}

#[tokio::test]
#[ignore = "needs a mongod at PROSOPO_TEST_MONGO_URL"]
async fn tolerates_an_index_another_process_already_dropped() {
    let fixture: Arc<Fixture> = Fixture::new().await;
    fixture.create_collection().await;
    fixture.create_index(doc! { "a": 1 }, Document::new()).await;
    fixture.create_index(doc! { "b": 1 }, Document::new()).await;
    fixture.spy(Spy::DropThenGone);
    let result: IndexReconciliation =
        fixture.reconcile(&a_schema(IndexOptions::unique()), ReconcileOptions { drop_undeclared: true, ..ReconcileOptions::default() }).await;
    assert!(result.failed.is_empty(), "{:?}", result.failed);
}

#[tokio::test]
#[ignore = "needs a mongod at PROSOPO_TEST_MONGO_URL"]
async fn keeps_undeclared_indexes_unless_told_they_are_obsolete() {
    let fixture: Arc<Fixture> = Fixture::new().await;
    fixture.create_collection().await;
    for key in [doc! { "a": 1 }, doc! { "b": 1 }, doc! { "a": 1, "b": 1 }] {
        fixture.create_index(key, Document::new()).await;
    }
    let schema: Schema = a_schema(IndexOptions::default());
    assert!(fixture.reconcile(&schema, ReconcileOptions::default()).await.dropped.is_empty());
    let pruned: IndexReconciliation = fixture.reconcile(&schema, ReconcileOptions { obsolete: names(&["b_1"]), ..ReconcileOptions::default() }).await;
    assert_eq!(pruned.dropped, names(&["b_1"]));
    assert_eq!(fixture.live_names().await, names(&["a_1", "a_1_b_1"]));
}

#[tokio::test]
#[ignore = "needs a mongod at PROSOPO_TEST_MONGO_URL"]
async fn never_drops_a_declared_index_named_as_obsolete() {
    let fixture: Arc<Fixture> = Fixture::new().await;
    fixture.create_collection().await;
    fixture.create_index(doc! { "a": 1 }, Document::new()).await;
    let result: IndexReconciliation =
        fixture.reconcile(&a_schema(IndexOptions::default()), ReconcileOptions { obsolete: names(&["a_1"]), ..ReconcileOptions::default() }).await;
    assert!(result.dropped.is_empty());
}

#[tokio::test]
#[ignore = "needs a mongod at PROSOPO_TEST_MONGO_URL"]
async fn drops_every_undeclared_index_when_the_schema_owns_the_collection() {
    let fixture: Arc<Fixture> = Fixture::new().await;
    fixture.create_collection().await;
    fixture.create_index(doc! { "a": 1 }, Document::new()).await;
    fixture.create_index(doc! { "b": 1 }, Document::new()).await;
    let result: IndexReconciliation =
        fixture.reconcile(&a_schema(IndexOptions::default()), ReconcileOptions { drop_undeclared: true, ..ReconcileOptions::default() }).await;
    assert_eq!(result.dropped, names(&["b_1"]));
    assert_eq!(fixture.live().await, vec![doc! { "name": "a_1", "key": { "a": 1 } }]);
}

#[tokio::test]
#[ignore = "needs a mongod at PROSOPO_TEST_MONGO_URL"]
async fn reports_the_plan_without_changing_anything_on_a_dry_run() {
    let fixture: Arc<Fixture> = Fixture::new().await;
    fixture.create_collection().await;
    fixture.create_index(doc! { "a": 1 }, Document::new()).await;
    fixture.create_index(doc! { "b": 1 }, Document::new()).await;
    let mut result: IndexReconciliation = fixture
        .reconcile(&a_schema(IndexOptions::unique()), ReconcileOptions { dry_run: true, drop_undeclared: true, ..ReconcileOptions::default() })
        .await;
    result.dropped.sort();
    assert_eq!(result.dropped, names(&["a_1", "b_1"]));
    assert_eq!(result.created, names(&["a_1"]));
    assert_eq!(fixture.live().await, vec![doc! { "name": "a_1", "key": { "a": 1 } }, doc! { "name": "b_1", "key": { "b": 1 } }]);
}

fn b_schema() -> Schema {
    Schema::new(vec![field("a", string()), field("b", string())])
}

fn extra(extra: Vec<Document>) -> ReconcileOptions {
    ReconcileOptions { extra, ..ReconcileOptions::default() }
}

#[tokio::test]
#[ignore = "needs a mongod at PROSOPO_TEST_MONGO_URL"]
async fn extra_indexes_are_created_alongside_the_schemas() {
    let fixture: Arc<Fixture> = Fixture::new().await;
    let result: IndexReconciliation = fixture.reconcile(&a_schema(IndexOptions::default()), extra(vec![doc! { "key": { "b": 1 }, "name": "b_probe" }])).await;
    assert_eq!(result.created, names(&["a_1", "b_probe"]));
    assert_eq!(fixture.live_names().await, names(&["a_1", "b_probe"]));
}

#[tokio::test]
#[ignore = "needs a mongod at PROSOPO_TEST_MONGO_URL"]
async fn an_extra_index_with_the_same_key_under_another_name_is_present() {
    let fixture: Arc<Fixture> = Fixture::new().await;
    fixture.create_collection().await;
    fixture.create_index(doc! { "b": 1 }, doc! { "name": "hand_made" }).await;
    assert!(untouched(&fixture.reconcile(&b_schema(), extra(vec![doc! { "key": { "b": 1 }, "name": "b_probe" }])).await));
}

#[tokio::test]
#[ignore = "needs a mongod at PROSOPO_TEST_MONGO_URL"]
async fn extra_indexes_are_kept_when_every_undeclared_index_is_dropped() {
    let fixture: Arc<Fixture> = Fixture::new().await;
    fixture.create_collection().await;
    fixture.create_index(doc! { "a": 1 }, Document::new()).await;
    fixture.create_index(doc! { "b": 1 }, Document::new()).await;
    let options: ReconcileOptions = ReconcileOptions { drop_undeclared: true, extra: vec![doc! { "key": { "b": 1 } }], ..ReconcileOptions::default() };
    let result: IndexReconciliation = fixture.reconcile(&b_schema(), options).await;
    assert_eq!(result.dropped, names(&["a_1"]));
    assert_eq!(fixture.live_names().await, names(&["b_1"]));
}

#[tokio::test]
#[ignore = "needs a mongod at PROSOPO_TEST_MONGO_URL"]
async fn missing_extra_indexes_are_listed_on_a_dry_run_without_being_built() {
    let fixture: Arc<Fixture> = Fixture::new().await;
    fixture.create_collection().await;
    let options: ReconcileOptions = ReconcileOptions { dry_run: true, extra: vec![doc! { "key": { "b": 1 } }], ..ReconcileOptions::default() };
    assert_eq!(fixture.reconcile(&b_schema(), options).await.created, names(&["b_1"]));
    assert!(fixture.live().await.is_empty());
}

#[tokio::test]
#[ignore = "needs a mongod at PROSOPO_TEST_MONGO_URL"]
async fn an_extra_index_the_schema_declares_is_left_to_the_schema() {
    let fixture: Arc<Fixture> = Fixture::new().await;
    let schema: Schema = b_schema().index(&[("b", 1)], IndexOptions::default());
    assert_eq!(fixture.reconcile(&schema, extra(vec![doc! { "key": { "b": 1 } }])).await.created, names(&["b_1"]));
}

#[tokio::test]
#[ignore = "needs a mongod at PROSOPO_TEST_MONGO_URL"]
async fn an_extra_index_that_fails_to_build_is_reported() {
    let fixture: Arc<Fixture> = Fixture::new().await;
    fixture.insert(vec![doc! { "b": "x" }, doc! { "b": "x" }]).await.expect("inserts");
    let result: IndexReconciliation = fixture.reconcile(&b_schema(), extra(vec![doc! { "key": { "b": 1 }, "unique": true }])).await;
    assert!(result.created.is_empty());
    assert_eq!(result.failed.len(), 1);
    assert!(result.failed[0].1.to_lowercase().contains("duplicate key"), "{}", result.failed[0].1);
}

#[tokio::test]
#[ignore = "needs a mongod at PROSOPO_TEST_MONGO_URL"]
async fn turns_a_field_level_expires_into_a_ttl_index() {
    let fixture: Arc<Fixture> = Fixture::new().await;
    let schema: Schema = Schema::new(vec![field("at", date().expires(60))]);
    fixture.reconcile(&schema, ReconcileOptions::default()).await;
    let reply: Document = fixture.command(doc! { "listIndexes": &fixture.collection }).await.expect("lists");
    let batch: Vec<Bson> = reply.get_document("cursor").and_then(|cursor| cursor.get_array("firstBatch")).cloned().expect("a batch");
    let ttl: &Document = batch.iter().filter_map(Bson::as_document).find(|index| index.get_str("name").ok() == Some("at_1")).expect("at_1");
    assert_eq!(ttl.get("expireAfterSeconds").and_then(Bson::as_i32), Some(60));
}
