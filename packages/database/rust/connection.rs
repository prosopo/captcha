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

//! A database opened and closed around its calls, as the TS `CaptchaDatabase` and
//! `ClientDatabase` do, indexed as mongoose's autoIndex does each time a connection is opened:
//! in the background, so the call that opened it does not wait for the indexes.

use crate::mongo::MongoDatabase;
use crate::operation::{DriverExecutor, Executor, Operation};
use crate::provider::create_index_command;
use crate::errors::{raw, Thrown};
use prosopo_types_database::schema::Schema;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use tokio::task::JoinHandle;

pub(crate) enum Target {
    Mongo(MongoDatabase),
    /// Already connected, as a test's executor is.
    Fixed(Arc<dyn Executor>),
}

pub(crate) struct ManagedConnection {
    target: Target,
    open: AtomicBool,
    /// Each collection and the schema whose indexes it gets.
    tables: Vec<(&'static str, &'static Schema)>,
    indexing: Mutex<Vec<JoinHandle<()>>>,
}

/// A connection error as the TS lets it through: mongoose's own, unwrapped and unlogged.
pub(crate) fn raw_error(error: impl std::fmt::Display) -> Thrown {
    raw(error)
}

impl ManagedConnection {
    pub(crate) fn new(target: Target, tables: Vec<(&'static str, &'static Schema)>) -> ManagedConnection {
        ManagedConnection {
            target,
            open: AtomicBool::new(false),
            tables,
            indexing: Mutex::new(Vec::new()),
        }
    }

    pub(crate) fn connected(&self) -> bool {
        self.open.load(Ordering::SeqCst)
            && match &self.target {
                Target::Mongo(mongo) => mongo.connected(),
                Target::Fixed(_) => true,
            }
    }

    /// Opens the connection unless it is open, and indexes a new one.
    pub(crate) async fn connect(&self) -> Result<(), Thrown> {
        let fresh: bool = !self.connected();
        if let Target::Mongo(mongo) = &self.target {
            mongo.connect().await.map_err(raw_error)?;
        }
        self.open.store(true, Ordering::SeqCst);
        if fresh {
            self.auto_index().await;
        }
        Ok(())
    }

    /// Waits for the indexing the last fresh connection started, as awaiting `Model.init()` does.
    pub(crate) async fn indexed(&self) {
        let handles: Vec<JoinHandle<()>> = std::mem::take(&mut *self.indexing.lock().expect("lock"));
        for handle in handles {
            let _ = handle.await;
        }
    }

    pub(crate) async fn close(&self) {
        if let Target::Mongo(mongo) = &self.target {
            mongo.close().await;
        }
        self.open.store(false, Ordering::SeqCst);
    }

    pub(crate) async fn executor(&self) -> Result<Arc<dyn Executor>, Thrown> {
        match &self.target {
            Target::Mongo(mongo) => Ok(Arc::new(DriverExecutor::new(mongo.database().await?))),
            Target::Fixed(executor) => Ok(executor.clone()),
        }
    }

    /// mongoose's autoCreate then autoIndex: each collection created, then every declared index,
    /// each collection's in order and the collections side by side, as each model's `init` runs
    /// on its own. A collection whose creation fails is not indexed, as `init` stops there. An index that fails does not stop the ones
    /// after it, and is not logged: mongoose's autoIndex goes on to the next and only emits the
    /// error on a model nobody listens to.
    async fn auto_index(&self) {
        let Ok(executor) = self.executor().await else {
            return;
        };
        let handles: Vec<JoinHandle<()>> = self
            .tables
            .iter()
            .map(|&(collection, schema)| {
                let executor: Arc<dyn Executor> = executor.clone();
                tokio::spawn(async move {
                    if let Err(error) = executor.run(Operation::Command(bson::doc! { "create": collection })).await {
                        if error.code_name() != Some("NamespaceExists") {
                            return;
                        }
                    }
                    for index in schema.indexes() {
                        let _ = executor.run(Operation::Command(create_index_command(collection, &index))).await;
                    }
                })
            })
            .collect();
        self.indexing.lock().expect("lock").extend(handles);
    }
}
