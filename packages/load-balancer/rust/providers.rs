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

//! providers.ts, server side: the cached provider list and the lookup of a token's issuer.
//! The widget's healthz pinning and random selection stay TS.

use crate::balancer::{HardcodedProvider, IpMode, LoadBalancer, PROVIDER_LIST_FETCH_TIMEOUT_MS};
use crate::error::Result;
use futures_util::future::{FutureExt, Shared};
use prosopo_types::config::EnvironmentTypes;
use prosopo_util_crypto::jwt::now_millis;
use std::collections::HashMap;
use std::future::Future;
use std::pin::Pin;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, Mutex};

/// How long a loaded list is served; the hosted list asks for `max-age=300`.
pub const PROVIDER_LIST_TTL_MS: f64 = 5.0 * 60.0 * 1000.0;

/// How soon after a load a lookup miss may force another. A token names its provider url,
/// so an unknown url must not turn every request into a fetch of the list.
pub const PROVIDER_LIST_MISS_RELOAD_MS: f64 = 10.0 * 1000.0;

/// How long a failed refresh keeps serving the last good list before the next refresh is
/// tried.
pub const PROVIDER_LIST_FAILED_REFRESH_RETRY_MS: f64 = 30.0 * 1000.0;

/// One list, shared by every caller that asked for it.
pub type ProviderList = Arc<[HardcodedProvider]>;

pub type LoadFuture = Pin<Box<dyn Future<Output = Result<Vec<HardcodedProvider>>> + Send>>;

/// Loads a provider list: `loadBalancer`, injected so the cache can be tested on its own. A
/// `timeout_ms` of none is `loadBalancer`'s default.
pub trait LoadProviders: Send + Sync {
    fn load(&self, environment: EnvironmentTypes, ip_mode: Option<IpMode>, timeout_ms: Option<u64>) -> LoadFuture;
}

impl LoadProviders for LoadBalancer {
    fn load(&self, environment: EnvironmentTypes, ip_mode: Option<IpMode>, timeout_ms: Option<u64>) -> LoadFuture {
        let balancer: LoadBalancer = self.clone();
        Box::pin(async move {
            balancer
                .providers(environment, ip_mode, timeout_ms.unwrap_or(PROVIDER_LIST_FETCH_TIMEOUT_MS))
                .await
        })
    }
}

/// `Date.now()`; injected so tests can move time.
pub type Clock = Arc<dyn Fn() -> f64 + Send + Sync>;

type SharedLoad = Shared<Pin<Box<dyn Future<Output = Result<ProviderList>> + Send>>>;

type CacheKey = (EnvironmentTypes, Option<IpMode>);

struct Entry {
    providers: SharedLoad,
    loaded_at: f64,
    last_good: Option<ProviderList>,
    refreshing: bool,
    id: u64,
}

type Cache = Arc<Mutex<HashMap<CacheKey, Entry>>>;

/// The provider list per environment and `ip_mode`. Once a list has loaded no caller waits on
/// the network again: an expired list is refreshed in the background while the last good one
/// is served, and a failed refresh keeps serving it, trying again after
/// `PROVIDER_LIST_FAILED_REFRESH_RETRY_MS`. Only the first load can be waited on, and only its
/// failure reaches the caller.
pub struct ProviderDirectory {
    loader: Arc<dyn LoadProviders>,
    now_ms: Clock,
    cache: Cache,
    next_id: AtomicU64,
}

impl ProviderDirectory {
    pub fn new(loader: Arc<dyn LoadProviders>) -> ProviderDirectory {
        ProviderDirectory::with_clock(loader, Arc::new(now_millis))
    }

    pub fn with_clock(loader: Arc<dyn LoadProviders>, now_ms: Clock) -> ProviderDirectory {
        ProviderDirectory {
            loader,
            now_ms,
            cache: Arc::new(Mutex::new(HashMap::new())),
            next_id: AtomicU64::new(0),
        }
    }

    fn lock(cache: &Cache) -> std::sync::MutexGuard<'_, HashMap<CacheKey, Entry>> {
        cache.lock().unwrap_or_else(std::sync::PoisonError::into_inner)
    }

    /// `loadProviders`: a new entry for `key`, whose load records its list as the last good one,
    /// or on failure falls back to `last_good` (retried after the failed-refresh delay), or
    /// without one is evicted, if nothing has replaced it, and fails.
    fn load_providers(&self, key: CacheKey, last_good: Option<ProviderList>, timeout_ms: Option<u64>) -> SharedLoad {
        let id: u64 = self.next_id.fetch_add(1, Ordering::SeqCst);
        let pending: LoadFuture = self.loader.load(key.0, key.1, timeout_ms);
        let cache: Cache = Arc::clone(&self.cache);
        let now_ms: Clock = Arc::clone(&self.now_ms);
        let fallback: Option<ProviderList> = last_good.clone();
        let load = async move {
            let result: Result<ProviderList> = pending.await.map(ProviderList::from);
            let mut cache = Self::lock(&cache);
            let entry: Option<&mut Entry> = cache.get_mut(&key).filter(|entry| entry.id == id);
            match result {
                Ok(providers) => {
                    if let Some(entry) = entry {
                        entry.last_good = Some(Arc::clone(&providers));
                        entry.refreshing = false;
                    }
                    Ok(providers)
                }
                Err(error) => match fallback {
                    Some(last_good) => {
                        if let Some(entry) = entry {
                            entry.refreshing = false;
                            entry.loaded_at = now_ms() - PROVIDER_LIST_TTL_MS + PROVIDER_LIST_FAILED_REFRESH_RETRY_MS;
                        }
                        Ok(last_good)
                    }
                    None => {
                        if entry.is_some() {
                            cache.remove(&key);
                        }
                        Err(error)
                    }
                },
            }
        };
        let load: Pin<Box<dyn Future<Output = Result<ProviderList>> + Send>> = Box::pin(load);
        let shared: SharedLoad = load.shared();
        let now: f64 = (self.now_ms)();
        Self::lock(&self.cache).insert(
            key,
            Entry {
                providers: shared.clone(),
                loaded_at: now,
                last_good,
                refreshing: true,
                id,
            },
        );
        shared
    }

    /// `getProviders(environment, ipMode)`.
    pub async fn get_providers(&self, environment: EnvironmentTypes, ip_mode: Option<IpMode>) -> Result<ProviderList> {
        self.get_providers_within(environment, ip_mode, None).await
    }

    /// `getProviders(environment, ipMode, timeoutMs)`: a first load bounded by `timeout_ms`.
    pub async fn get_providers_within(
        &self,
        environment: EnvironmentTypes,
        ip_mode: Option<IpMode>,
        timeout_ms: Option<u64>,
    ) -> Result<ProviderList> {
        let key: CacheKey = (environment, ip_mode);
        let cached: Option<(SharedLoad, Option<ProviderList>, bool, f64)> = Self::lock(&self.cache)
            .get(&key)
            .map(|entry| (entry.providers.clone(), entry.last_good.clone(), entry.refreshing, entry.loaded_at));
        let Some((providers, last_good, refreshing, loaded_at)) = cached else {
            return self.load_providers(key, None, timeout_ms).await;
        };
        let Some(last_good) = last_good else {
            return providers.await;
        };
        if !refreshing && (self.now_ms)() - loaded_at >= PROVIDER_LIST_TTL_MS {
            tokio::spawn(self.load_providers(key, Some(Arc::clone(&last_good)), None));
        }
        Ok(last_good)
    }

    /// `findProvider(environment, providerUrl, ipMode)`.
    pub async fn find_provider(
        &self,
        environment: EnvironmentTypes,
        provider_url: Option<&str>,
        ip_mode: Option<IpMode>,
    ) -> Result<Option<HardcodedProvider>> {
        self.find_provider_within(environment, provider_url, ip_mode, None).await
    }

    /// `findProvider(environment, providerUrl, ipMode, timeoutMs)`: the provider that minted a
    /// token, by exact url, in the `ip_mode` section the token was minted against. A miss
    /// reloads the list, at most once per `PROVIDER_LIST_MISS_RELOAD_MS`, so a provider added
    /// part-way through the TTL is still found; a failed reload falls back to the last good
    /// list. Any load it waits on is bounded by `timeout_ms`.
    pub async fn find_provider_within(
        &self,
        environment: EnvironmentTypes,
        provider_url: Option<&str>,
        ip_mode: Option<IpMode>,
        timeout_ms: Option<u64>,
    ) -> Result<Option<HardcodedProvider>> {
        let Some(provider_url) = provider_url.filter(|url| !url.is_empty()) else {
            return Ok(None);
        };
        let find = |providers: &ProviderList| providers.iter().find(|provider| provider.url == provider_url).cloned();
        if let Some(provider) = find(&self.get_providers_within(environment, ip_mode, timeout_ms).await?) {
            return Ok(Some(provider));
        }
        let key: CacheKey = (environment, ip_mode);
        let last_good: Option<ProviderList> = {
            let cache = Self::lock(&self.cache);
            let cached: Option<&Entry> = cache.get(&key);
            if cached.is_some_and(|entry| (self.now_ms)() - entry.loaded_at < PROVIDER_LIST_MISS_RELOAD_MS) {
                return Ok(None);
            }
            cached.and_then(|entry| entry.last_good.clone())
        };
        Ok(find(&self.load_providers(key, last_good, timeout_ms).await?))
    }
}

impl Default for ProviderDirectory {
    fn default() -> ProviderDirectory {
        ProviderDirectory::new(Arc::new(LoadBalancer::default()))
    }
}

impl std::fmt::Debug for ProviderDirectory {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("ProviderDirectory").finish_non_exhaustive()
    }
}
