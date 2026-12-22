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

//! `LookupCache`: a bounded LRU + TTL cache of successful lookups, shared by concurrent
//! lookups of one address.

use prosopo_types::ipapi::IpInfoResponse;
use std::collections::{BTreeMap, HashMap};
use std::future::Future;
use std::sync::{Arc, Mutex, MutexGuard};
use std::time::Duration;
use tokio::sync::OnceCell;
use tokio::time::Instant;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct LookupCacheConfig {
    pub ttl_ms: u64,
    pub max_entries: usize,
}

/// The sidecar answers from a database that only changes on redeploy, so a few minutes of
/// staleness costs nothing, while the same address is looked up repeatedly: by the challenge
/// request and then its verify, and up to three times within one verify.
pub const DEFAULT_LOOKUP_CACHE: LookupCacheConfig = LookupCacheConfig {
    ttl_ms: 10 * 60 * 1000,
    max_entries: 20_000,
};

struct Entry {
    value: IpInfoResponse,
    expires_at: Instant,
    recency: u64,
}

/// The TS keeps recency as a `Map`'s insertion order; here each entry carries a counter and
/// `order` maps it back to the address, so the least recent is the first key.
#[derive(Default)]
struct Entries {
    by_ip: HashMap<String, Entry>,
    order: BTreeMap<u64, String>,
    next_recency: u64,
}

impl Entries {
    fn take_recency(&mut self) -> u64 {
        self.next_recency += 1;
        self.next_recency
    }

    fn remove(&mut self, ip: &str) -> Option<Entry> {
        let entry: Entry = self.by_ip.remove(ip)?;
        self.order.remove(&entry.recency);
        Some(entry)
    }

    fn insert(&mut self, ip: &str, value: IpInfoResponse, expires_at: Instant) {
        let recency: u64 = self.take_recency();
        self.order.insert(recency, ip.to_string());
        self.by_ip.insert(
            ip.to_string(),
            Entry {
                value,
                expires_at,
                recency,
            },
        );
    }
}

type Inflight = Arc<OnceCell<IpInfoResponse>>;

pub struct LookupCache {
    config: LookupCacheConfig,
    entries: Mutex<Entries>,
    inflight: Mutex<HashMap<String, Inflight>>,
}

fn locked<T>(mutex: &Mutex<T>) -> MutexGuard<'_, T> {
    mutex
        .lock()
        .unwrap_or_else(|poisoned| poisoned.into_inner())
}

impl LookupCache {
    pub fn new(config: LookupCacheConfig) -> LookupCache {
        LookupCache {
            config,
            entries: Mutex::new(Entries::default()),
            inflight: Mutex::new(HashMap::new()),
        }
    }

    fn cached(&self, ip: &str) -> Option<IpInfoResponse> {
        let mut entries = locked(&self.entries);
        let entry: Entry = entries.remove(ip)?;
        if entry.expires_at <= Instant::now() {
            return None;
        }
        let value: IpInfoResponse = entry.value.clone();
        entries.insert(ip, entry.value, entry.expires_at);
        Some(value)
    }

    /// The cached answer for `ip`, else the result of `lookup`, which runs once however many
    /// callers ask for `ip` while it is pending. Only valid results are stored, so a sidecar
    /// timeout is retried by the next caller rather than remembered.
    pub async fn get_or_lookup<F, Fut>(&self, ip: &str, lookup: F) -> IpInfoResponse
    where
        F: FnOnce(String) -> Fut,
        Fut: Future<Output = IpInfoResponse>,
    {
        if let Some(value) = self.cached(ip) {
            return value;
        }
        let cell: Inflight = Arc::clone(
            locked(&self.inflight)
                .entry(ip.to_string())
                .or_insert_with(|| Arc::new(OnceCell::new())),
        );
        cell.get_or_init(|| async {
            let value: IpInfoResponse = lookup(ip.to_string()).await;
            if value.is_valid() {
                self.store(ip, value.clone());
            }
            locked(&self.inflight).remove(ip);
            value
        })
        .await
        .clone()
    }

    fn store(&self, ip: &str, value: IpInfoResponse) {
        let mut entries = locked(&self.entries);
        if entries.by_ip.len() >= self.config.max_entries {
            if let Some((_, oldest)) = entries.order.pop_first() {
                entries.by_ip.remove(&oldest);
            }
        }
        let expires_at: Instant = Instant::now() + Duration::from_millis(self.config.ttl_ms);
        entries.remove(ip);
        entries.insert(ip, value, expires_at);
    }
}
