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

//! redisRateLimitStore.ts: the rate-limit store every provider container on a node shares, so
//! a client gets one allowance whichever container serves it, and express-rate-limit's
//! MemoryStore, which it falls back to per container while Redis is unreachable or slow, so
//! limits keep applying rather than failing open or holding requests.

use prosopo_logger::{LogRecord, Logger};
use prosopo_redis_client::RedisConnection;
use serde_json::json;
use std::collections::HashMap;
use std::future::Future;
use std::pin::Pin;
use std::sync::{Arc, Mutex};
use std::time::Duration;

const INCREMENT_LUA: &str = "local hits = redis.call('INCR', KEYS[1])
local ttl = redis.call('PTTL', KEYS[1])
if hits == 1 or ttl < 0 then
  redis.call('PEXPIRE', KEYS[1], ARGV[1])
  ttl = tonumber(ARGV[1])
end
return {hits, ttl}";

const DECREMENT_LUA: &str = "if redis.call('EXISTS', KEYS[1]) == 1 then
  return redis.call('DECR', KEYS[1])
end
return 0";

pub const RATE_LIMIT_REDIS_TIMEOUT_MS: u64 = 100;

pub type BoxFuture<'a, T> = Pin<Box<dyn Future<Output = T> + Send + 'a>>;

/// What the store asks of Redis.
pub trait RateLimitRedis: Send + Sync {
    fn is_ready(&self) -> bool;
    fn eval<'a>(&'a self, script: &'static str, key: &'a str, arguments: Vec<String>) -> BoxFuture<'a, Result<redis::Value, String>>;
    fn del<'a>(&'a self, key: &'a str) -> BoxFuture<'a, Result<(), String>>;
}

impl RateLimitRedis for RedisConnection {
    fn is_ready(&self) -> bool {
        RedisConnection::is_ready(self)
    }

    fn eval<'a>(&'a self, script: &'static str, key: &'a str, arguments: Vec<String>) -> BoxFuture<'a, Result<redis::Value, String>> {
        Box::pin(async move {
            let mut client = self.get_client().await.map_err(|error| error.to_string())?;
            redis::cmd("EVAL").arg(script).arg(1).arg(key).arg(arguments).query_async(&mut client).await.map_err(|error| error.to_string())
        })
    }

    fn del<'a>(&'a self, key: &'a str) -> BoxFuture<'a, Result<(), String>> {
        Box::pin(async move {
            let mut client = self.get_client().await.map_err(|error| error.to_string())?;
            redis::cmd("DEL").arg(key).query_async::<()>(&mut client).await.map_err(|error| error.to_string())
        })
    }
}

/// Where a store finds its Redis, if there is one yet.
pub type RedisSource = Arc<dyn Fn() -> Option<Arc<dyn RateLimitRedis>> + Send + Sync>;

/// No Redis: the store counts in memory only.
pub fn no_redis() -> RedisSource {
    Arc::new(|| None)
}

/// `ClientRateLimitInfo`: the hits in the window and when it resets, in epoch milliseconds.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct RateLimitInfo {
    pub total_hits: f64,
    pub reset_time: f64,
}

/// express-rate-limit's MemoryStore: each key counted in a window that starts at its first
/// hit.
pub struct MemoryStore {
    window_ms: f64,
    clients: Mutex<HashMap<String, RateLimitInfo>>,
}

impl MemoryStore {
    pub fn new(window_ms: f64) -> MemoryStore {
        MemoryStore { window_ms, clients: Mutex::new(HashMap::new()) }
    }

    pub fn increment(&self, key: &str, now: f64) -> RateLimitInfo {
        let mut clients = self.clients.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
        if clients.len() > 100_000 {
            clients.retain(|_, client| client.reset_time > now);
        }
        let client: &mut RateLimitInfo = clients.entry(key.to_string()).or_insert(RateLimitInfo { total_hits: 0.0, reset_time: now + self.window_ms });
        if client.reset_time <= now {
            *client = RateLimitInfo { total_hits: 0.0, reset_time: now + self.window_ms };
        }
        client.total_hits += 1.0;
        *client
    }

    pub fn decrement(&self, key: &str) {
        let mut clients = self.clients.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
        if let Some(client) = clients.get_mut(key) {
            client.total_hits = (client.total_hits - 1.0).max(0.0);
        }
    }

    pub fn reset_key(&self, key: &str) {
        self.clients.lock().unwrap_or_else(std::sync::PoisonError::into_inner).remove(key);
    }
}

/// `parseIncrementReply`: the hits and the key's time to live.
fn parse_increment_reply(reply: &redis::Value) -> Result<(f64, f64), String> {
    let number = |value: &redis::Value| -> Option<f64> {
        match value {
            redis::Value::Int(number) => Some(*number as f64),
            redis::Value::BulkString(bytes) => std::str::from_utf8(bytes).ok().and_then(|text| text.trim().parse::<f64>().ok()),
            redis::Value::SimpleString(text) => text.trim().parse::<f64>().ok(),
            _ => None,
        }
    };
    if let redis::Value::Array(items) = reply {
        if let [hits, ttl] = items.as_slice() {
            if let (Some(hits), Some(ttl)) = (number(hits), number(ttl)) {
                if hits.fract() == 0.0 && hits.is_finite() && ttl.is_finite() {
                    return Ok((hits, ttl));
                }
            }
        }
    }
    Err("Unexpected rate limit increment reply".to_string())
}

pub struct RedisRateLimitStore {
    pub prefix: String,
    window_ms: f64,
    fallback: MemoryStore,
    redis: RedisSource,
    logger: Logger,
    timeout: Duration,
}

impl RedisRateLimitStore {
    /// The store for the limiter on `prefix`, its keys `rl:<prefix>:<key>`.
    pub fn new(redis: RedisSource, logger: Logger, prefix: &str, window_ms: f64) -> RedisRateLimitStore {
        RedisRateLimitStore::with_timeout(redis, logger, prefix, window_ms, Duration::from_millis(RATE_LIMIT_REDIS_TIMEOUT_MS))
    }

    pub fn with_timeout(redis: RedisSource, logger: Logger, prefix: &str, window_ms: f64, timeout: Duration) -> RedisRateLimitStore {
        RedisRateLimitStore { prefix: format!("rl:{prefix}:"), window_ms, fallback: MemoryStore::new(window_ms), redis, logger, timeout }
    }

    /// `run`: the operation on Redis within the timeout; on no Redis, not ready, a failure or a
    /// late answer, the memory store's.
    async fn run<T, F>(&self, operation: &str, key: &str, on_redis: F) -> Option<T>
    where
        F: for<'a> FnOnce(&'a dyn RateLimitRedis, &'a str) -> BoxFuture<'a, Result<T, String>>,
    {
        let redis: Arc<dyn RateLimitRedis> = (self.redis)()?;
        if !redis.is_ready() {
            return None;
        }
        let redis_key: String = format!("{}{key}", self.prefix);
        let answered: Result<T, String> = match tokio::time::timeout(self.timeout, on_redis(redis.as_ref(), &redis_key)).await {
            Ok(answered) => answered,
            Err(_) => Err(format!("Redis rate limit call exceeded {}ms", self.timeout.as_millis())),
        };
        match answered {
            Ok(value) => Some(value),
            Err(error) => {
                self.logger.warn(|| {
                    LogRecord::msg("Redis rate limit store failed, using in-memory fallback").with_err(error).with_data(json!({ "operation": operation, "prefix": self.prefix }))
                });
                None
            }
        }
    }

    pub async fn increment(&self, key: &str, now: f64) -> RateLimitInfo {
        let window: String = prosopo_util::number_to_string(self.window_ms);
        let counted = self
            .run("increment", key, |redis, redis_key| {
                Box::pin(async move { parse_increment_reply(&redis.eval(INCREMENT_LUA, redis_key, vec![window]).await?) })
            })
            .await;
        match counted {
            Some((total_hits, ttl)) => RateLimitInfo { total_hits, reset_time: now + ttl },
            None => self.fallback.increment(key, now),
        }
    }

    pub async fn decrement(&self, key: &str) {
        let done = self.run("decrement", key, |redis, redis_key| Box::pin(async move { redis.eval(DECREMENT_LUA, redis_key, Vec::new()).await.map(|_| ()) })).await;
        if done.is_none() {
            self.fallback.decrement(key);
        }
    }

    pub async fn reset_key(&self, key: &str) {
        let done = self.run("resetKey", key, |redis, redis_key| redis.del(redis_key)).await;
        if done.is_none() {
            self.fallback.reset_key(key);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[derive(Default)]
    struct FakeRedis {
        counts: Mutex<HashMap<String, i64>>,
        evals: Mutex<Vec<(String, Vec<String>)>>,
        not_ready: bool,
        reply: Option<fn() -> Result<redis::Value, String>>,
        hang: bool,
    }

    impl RateLimitRedis for FakeRedis {
        fn is_ready(&self) -> bool {
            !self.not_ready
        }

        fn eval<'a>(&'a self, script: &'static str, key: &'a str, arguments: Vec<String>) -> BoxFuture<'a, Result<redis::Value, String>> {
            Box::pin(async move {
                if self.hang {
                    std::future::pending::<()>().await;
                }
                if let Some(reply) = self.reply {
                    return reply();
                }
                self.evals.lock().expect("evals").push((key.to_string(), arguments));
                let mut counts = self.counts.lock().expect("counts");
                if script.contains("INCR") {
                    let hits: &mut i64 = counts.entry(key.to_string()).or_insert(0);
                    *hits += 1;
                    return Ok(redis::Value::Array(vec![redis::Value::Int(*hits), redis::Value::Int(60_000)]));
                }
                match counts.get_mut(key) {
                    Some(current) => {
                        *current -= 1;
                        Ok(redis::Value::Int(*current))
                    }
                    None => Ok(redis::Value::Int(0)),
                }
            })
        }

        fn del<'a>(&'a self, key: &'a str) -> BoxFuture<'a, Result<(), String>> {
            Box::pin(async move {
                self.counts.lock().expect("counts").remove(key);
                Ok(())
            })
        }
    }

    fn source(redis: &Arc<FakeRedis>) -> RedisSource {
        let redis: Arc<FakeRedis> = redis.clone();
        Arc::new(move || Some(redis.clone() as Arc<dyn RateLimitRedis>))
    }

    fn logger() -> Logger {
        prosopo_logger::get_logger(prosopo_logger::LogLevel::Fatal, "redisRateLimitStore.test")
    }

    #[derive(Default)]
    struct Lines(Mutex<Vec<String>>);

    impl prosopo_logger::Sink for Lines {
        fn write(&self, _method: prosopo_logger::ConsoleMethod, line: &str) {
            self.0.lock().expect("lines").push(line.to_string());
        }
    }

    fn recording() -> (Logger, Arc<Lines>) {
        let lines: Arc<Lines> = Arc::new(Lines::default());
        let logger: Logger = Logger::with_runtime("redisRateLimitStore.test", prosopo_logger::LogRuntime { sink: lines.clone(), ..prosopo_logger::LogRuntime::default() });
        logger.set_log_level(prosopo_logger::LogLevel::Warn);
        (logger, lines)
    }

    fn warned(lines: &Lines) -> bool {
        lines.0.lock().expect("lines").iter().any(|line| line.contains("Redis rate limit store failed, using in-memory fallback"))
    }

    const NOW: f64 = 1_700_000_000_000.0;

    #[tokio::test]
    async fn shares_one_count_between_two_stores_backed_by_the_same_redis() {
        let redis: Arc<FakeRedis> = Arc::new(FakeRedis::default());
        let container_a: RedisRateLimitStore = RedisRateLimitStore::new(source(&redis), logger(), "/path", 60_000.0);
        let container_b: RedisRateLimitStore = RedisRateLimitStore::new(source(&redis), logger(), "/path", 60_000.0);
        let mut hits: Vec<f64> = Vec::new();
        for store in [&container_a, &container_b, &container_a, &container_b] {
            hits.push(store.increment("1.2.3.4", NOW).await.total_hits);
        }
        let allowed: Vec<bool> = hits.iter().map(|hits| *hits <= 2.0).collect();
        assert_eq!(allowed, vec![true, true, false, false]);
    }

    #[tokio::test]
    async fn prefixes_keys_with_the_limiter_path() {
        let redis: Arc<FakeRedis> = Arc::new(FakeRedis::default());
        let store: RedisRateLimitStore = RedisRateLimitStore::new(source(&redis), logger(), "/v1/a", 60_000.0);
        let info: RateLimitInfo = store.increment("1.2.3.4", NOW).await;
        assert_eq!(info, RateLimitInfo { total_hits: 1.0, reset_time: NOW + 60_000.0 });
        assert_eq!(redis.counts.lock().expect("counts").keys().cloned().collect::<Vec<String>>(), vec!["rl:/v1/a:1.2.3.4".to_string()]);
    }

    #[tokio::test]
    async fn passes_the_window_to_redis_as_the_key_expiry() {
        let redis: Arc<FakeRedis> = Arc::new(FakeRedis::default());
        let store: RedisRateLimitStore = RedisRateLimitStore::new(source(&redis), logger(), "/p", 15_000.0);
        store.increment("k", NOW).await;
        assert!(INCREMENT_LUA.contains("PEXPIRE"));
        assert_eq!(*redis.evals.lock().expect("evals"), vec![("rl:/p:k".to_string(), vec!["15000".to_string()])]);
    }

    #[tokio::test]
    async fn decrements_and_resets_keys_in_redis() {
        let redis: Arc<FakeRedis> = Arc::new(FakeRedis::default());
        let store: RedisRateLimitStore = RedisRateLimitStore::new(source(&redis), logger(), "/p", 60_000.0);
        store.increment("k", NOW).await;
        store.increment("k", NOW).await;
        store.decrement("k").await;
        assert_eq!(redis.counts.lock().expect("counts").get("rl:/p:k"), Some(&1));
        store.reset_key("k").await;
        assert!(!redis.counts.lock().expect("counts").contains_key("rl:/p:k"));
    }

    #[tokio::test]
    async fn counts_in_memory_when_no_redis_connection_is_available() {
        let store: RedisRateLimitStore = RedisRateLimitStore::new(no_redis(), logger(), "/p", 60_000.0);
        assert_eq!(store.increment("k", NOW).await.total_hits, 1.0);
        assert_eq!(store.increment("k", NOW).await.total_hits, 2.0);
    }

    #[tokio::test]
    async fn counts_in_memory_while_redis_is_not_ready() {
        let redis: Arc<FakeRedis> = Arc::new(FakeRedis { not_ready: true, ..FakeRedis::default() });
        let store: RedisRateLimitStore = RedisRateLimitStore::new(source(&redis), logger(), "/p", 60_000.0);
        assert_eq!(store.increment("k", NOW).await.total_hits, 1.0);
        assert!(redis.counts.lock().expect("counts").is_empty());
    }

    #[tokio::test]
    async fn falls_back_to_memory_when_redis_errors() {
        let redis: Arc<FakeRedis> = Arc::new(FakeRedis { reply: Some(|| Err("connection reset".to_string())), ..FakeRedis::default() });
        let (logger, lines) = recording();
        let store: RedisRateLimitStore = RedisRateLimitStore::new(source(&redis), logger, "/p", 60_000.0);
        assert_eq!(store.increment("k", NOW).await.total_hits, 1.0);
        assert_eq!(store.increment("k", NOW).await.total_hits, 2.0);
        assert!(warned(&lines));
    }

    #[tokio::test]
    async fn falls_back_to_memory_when_redis_does_not_answer_in_time() {
        let redis: Arc<FakeRedis> = Arc::new(FakeRedis { hang: true, ..FakeRedis::default() });
        let (logger, lines) = recording();
        let store: RedisRateLimitStore = RedisRateLimitStore::with_timeout(source(&redis), logger, "/p", 60_000.0, Duration::from_millis(5));
        assert_eq!(store.increment("k", NOW).await.total_hits, 1.0);
        assert!(warned(&lines));
    }

    #[tokio::test]
    async fn falls_back_to_memory_on_a_malformed_redis_reply() {
        let redis: Arc<FakeRedis> = Arc::new(FakeRedis { reply: Some(|| Ok(redis::Value::Okay)), ..FakeRedis::default() });
        let store: RedisRateLimitStore = RedisRateLimitStore::new(source(&redis), logger(), "/p", 60_000.0);
        assert_eq!(store.increment("k", NOW).await.total_hits, 1.0);
    }
}
