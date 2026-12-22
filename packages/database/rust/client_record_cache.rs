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

//! The client record cache (clientRecordCache.ts). Shared by every database in the process,
//! because the client-list sync writes through its own database and those writes must clear the
//! entries the request path reads. Every write here clears it, so the TTL only bounds staleness
//! from writes made elsewhere. Missing records are never cached.

use crate::clients::ClientRecord;
use std::collections::HashMap;
use std::sync::{Arc, LazyLock, Mutex, MutexGuard, PoisonError};

pub const CLIENT_RECORD_CACHE_TTL_MS: i64 = 30_000;
const CLIENT_RECORD_CACHE_MAX_ENTRIES: usize = 50_000;

struct Entry {
    record: ClientRecord,
    expires_at_ms: i64,
}

#[derive(Default)]
pub struct ClientRecordCache {
    entries: Mutex<HashMap<String, Entry>>,
}

static SHARED: LazyLock<Arc<ClientRecordCache>> = LazyLock::new(|| Arc::new(ClientRecordCache::default()));

impl ClientRecordCache {
    /// The process's cache, which every database on a connection of its own uses.
    pub fn shared() -> Arc<ClientRecordCache> {
        SHARED.clone()
    }

    fn entries(&self) -> MutexGuard<'_, HashMap<String, Entry>> {
        self.entries.lock().unwrap_or_else(PoisonError::into_inner)
    }

    pub fn get(&self, key: &str, now_ms: i64) -> Option<ClientRecord> {
        let mut entries = self.entries();
        if entries.get(key)?.expires_at_ms <= now_ms {
            entries.remove(key);
            return None;
        }
        entries.get(key).map(|entry| entry.record.clone())
    }

    pub fn set(&self, key: String, record: ClientRecord, now_ms: i64) {
        let mut entries = self.entries();
        if entries.len() >= CLIENT_RECORD_CACHE_MAX_ENTRIES {
            entries.clear();
        }
        entries.insert(
            key,
            Entry {
                record,
                expires_at_ms: now_ms + CLIENT_RECORD_CACHE_TTL_MS,
            },
        );
    }

    pub fn clear(&self) {
        self.entries().clear();
    }

    pub fn len(&self) -> usize {
        self.entries().len()
    }

    pub fn is_empty(&self) -> bool {
        self.entries().is_empty()
    }
}
