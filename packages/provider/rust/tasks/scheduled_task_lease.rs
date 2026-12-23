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

//! schedulers/scheduledTaskLease.ts: a scheduled job runs only while this process holds the
//! node-wide lease on it in Mongo, so provider containers sharing one database (Rust or Node)
//! never run the same job at once. The lease is renewed while the job runs and released after;
//! a job past its time limit is told to stop and the lease let go without waiting for it.

use prosopo_common::coded::Thrown;
use prosopo_database::provider::ProviderDatabase;
use prosopo_logger::{LogRecord, Logger};
use prosopo_types::client::ScheduledTaskNames;
use serde_json::json;
use std::future::Future;
use std::pin::Pin;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::{Arc, Mutex};
use std::time::Duration;

/// `SCHEDULED_TASK_LEASE_TTL_MS`.
pub const SCHEDULED_TASK_LEASE_TTL_MS: u64 = 2 * 60 * 1000;
/// `SCHEDULED_TASK_MAX_RUN_MS`.
pub const SCHEDULED_TASK_MAX_RUN_MS: u64 = 30 * 60 * 1000;
const RENEWALS_PER_TTL: u64 = 3;

pub type LeaseFuture<'a, T> = Pin<Box<dyn Future<Output = Result<T, Thrown>> + Send + 'a>>;

/// Where leases are kept: `acquireScheduledTaskLease` and `releaseScheduledTaskLease`.
pub trait LeaseStore: Send + Sync {
    fn acquire<'a>(&'a self, task: ScheduledTaskNames, holder: &'a str, ttl_ms: u64) -> LeaseFuture<'a, bool>;
    fn release<'a>(&'a self, task: ScheduledTaskNames, holder: &'a str) -> LeaseFuture<'a, ()>;
}

impl LeaseStore for ProviderDatabase {
    fn acquire<'a>(&'a self, task: ScheduledTaskNames, holder: &'a str, ttl_ms: u64) -> LeaseFuture<'a, bool> {
        Box::pin(self.acquire_scheduled_task_lease(task, holder, ttl_ms as f64))
    }

    fn release<'a>(&'a self, task: ScheduledTaskNames, holder: &'a str) -> LeaseFuture<'a, ()> {
        Box::pin(self.release_scheduled_task_lease(task, holder))
    }
}

/// The `AbortSignal` a job is given: aborted once its time limit passes, with the reason, and
/// the abandon step the job registered run at that moment, as an `abort` listener is.
#[derive(Clone, Default)]
pub struct AbortSignal(Arc<SignalState>);

#[derive(Default)]
struct SignalState {
    aborted: AtomicBool,
    reason: Mutex<Option<String>>,
    on_abort: Mutex<Option<Box<dyn FnOnce(String) + Send>>>,
}

impl AbortSignal {
    pub fn aborted(&self) -> bool {
        self.0.aborted.load(Ordering::SeqCst)
    }

    /// `String(signal.reason)`.
    pub fn reason(&self) -> Option<String> {
        self.0.reason.lock().map_or(None, |reason| reason.clone())
    }

    /// `addEventListener("abort", listener, { once: true })`.
    pub fn on_abort(&self, listener: impl FnOnce(String) + Send + 'static) {
        if let Ok(mut slot) = self.0.on_abort.lock() {
            *slot = Some(Box::new(listener));
        }
    }

    /// `removeEventListener("abort", listener)`.
    pub fn clear_on_abort(&self) {
        if let Ok(mut slot) = self.0.on_abort.lock() {
            *slot = None;
        }
    }

    pub fn abort(&self, reason: String) {
        if self.0.aborted.swap(true, Ordering::SeqCst) {
            return;
        }
        if let Ok(mut slot) = self.0.reason.lock() {
            *slot = Some(reason.clone());
        }
        let listener = self.0.on_abort.lock().ok().and_then(|mut slot| slot.take());
        if let Some(listener) = listener {
            listener(reason);
        }
    }
}

/// `String(new ScheduledTaskTimeoutError(taskName, maxRunMs))`.
fn timeout_reason(task: ScheduledTaskNames, max_run_ms: u64) -> String {
    format!("ScheduledTaskTimeoutError: {} did not finish within {max_run_ms}ms", task.as_str())
}

/// `os.hostname()`.
fn hostname() -> String {
    std::fs::read_to_string("/proc/sys/kernel/hostname")
        .ok()
        .or_else(|| std::env::var("HOSTNAME").ok())
        .map(|name| name.trim().to_string())
        .filter(|name| !name.is_empty())
        .unwrap_or_else(|| "localhost".to_string())
}

/// `${hostname()}:${process.pid}:${randomUUID()}`: one holder per run.
pub fn lease_holder() -> String {
    format!("{}:{}:{}", hostname(), std::process::id(), uuid::Uuid::new_v4())
}

/// `runUnderScheduledTaskLease`: whether the task ran.
pub async fn run_under_scheduled_task_lease<Task, TaskFuture>(
    store: Arc<dyn LeaseStore>,
    logger: &Logger,
    task_name: ScheduledTaskNames,
    task: Task,
    ttl_ms: u64,
    max_run_ms: u64,
) -> Result<bool, Thrown>
where
    Task: FnOnce(AbortSignal) -> TaskFuture,
    TaskFuture: Future<Output = ()> + Send + 'static,
{
    let holder: String = lease_holder();
    if !store.acquire(task_name, &holder, ttl_ms).await? {
        logger.info(|| LogRecord::msg(format!("{} lease held elsewhere, skipping", task_name.as_str())));
        return Ok(false);
    }
    let renewal = {
        let (store, holder, logger) = (store.clone(), holder.clone(), logger.clone());
        tokio::spawn(async move {
            let period: Duration = Duration::from_millis((ttl_ms / RENEWALS_PER_TTL).max(1));
            let mut ticks = tokio::time::interval_at(tokio::time::Instant::now() + period, period);
            loop {
                ticks.tick().await;
                match store.acquire(task_name, &holder, ttl_ms).await {
                    Ok(true) => {}
                    Ok(false) => logger.warn(|| LogRecord::msg(format!("{} lease lost while running", task_name.as_str())).with_data(json!({ "holder": holder }))),
                    Err(error) => logger.error(|| LogRecord::msg(format!("{} lease renewal failed", task_name.as_str())).with_err(error.to_json())),
                }
            }
        })
    };
    let signal: AbortSignal = AbortSignal::default();
    let mut running = tokio::spawn(task(signal.clone()));
    tokio::select! {
        _ = &mut running => {}
        () = tokio::time::sleep(Duration::from_millis(max_run_ms)) => {
            logger.error(|| {
                LogRecord::msg(format!("{} exceeded its time limit, abandoning the run", task_name.as_str())).with_data(json!({ "holder": holder, "maxRunMs": max_run_ms }))
            });
            signal.abort(timeout_reason(task_name, max_run_ms));
        }
    }
    renewal.abort();
    if let Err(error) = store.release(task_name, &holder).await {
        logger.error(|| LogRecord::msg(format!("{} lease release failed", task_name.as_str())).with_err(error.to_json()));
    }
    Ok(true)
}

/// scheduledTaskLease.unit.test.ts.
#[cfg(test)]
mod tests {
    use super::*;
    use prosopo_logger::{get_logger, LogLevel};

    #[derive(Default)]
    struct FakeLeases {
        held_elsewhere: bool,
        calls: Mutex<Vec<(String, String)>>,
    }

    impl FakeLeases {
        fn calls(&self) -> Vec<(String, String)> {
            self.calls.lock().expect("a lock").clone()
        }
    }

    impl LeaseStore for FakeLeases {
        fn acquire<'a>(&'a self, _task: ScheduledTaskNames, holder: &'a str, _ttl_ms: u64) -> LeaseFuture<'a, bool> {
            self.calls.lock().expect("a lock").push(("acquire".to_string(), holder.to_string()));
            let held: bool = !self.held_elsewhere;
            Box::pin(async move { Ok(held) })
        }

        fn release<'a>(&'a self, _task: ScheduledTaskNames, holder: &'a str) -> LeaseFuture<'a, ()> {
            self.calls.lock().expect("a lock").push(("release".to_string(), holder.to_string()));
            Box::pin(async { Ok(()) })
        }
    }

    fn logger() -> Logger {
        get_logger(LogLevel::Error, "lease-test")
    }

    const TASK: ScheduledTaskNames = ScheduledTaskNames::StoreCommitmentsExternal;

    #[tokio::test]
    async fn skips_the_task_when_the_lease_is_held_elsewhere() {
        let leases: Arc<FakeLeases> = Arc::new(FakeLeases { held_elsewhere: true, ..FakeLeases::default() });
        let ran: Arc<AtomicBool> = Arc::new(AtomicBool::new(false));
        let flag = ran.clone();
        let result = run_under_scheduled_task_lease(leases.clone(), &logger(), TASK, move |_| async move { flag.store(true, Ordering::SeqCst) }, 1000, 60_000).await;
        assert_eq!(result.ok(), Some(false));
        assert!(!ran.load(Ordering::SeqCst));
        assert!(leases.calls().iter().all(|(call, _)| call == "acquire"));
    }

    #[tokio::test]
    async fn gives_each_run_its_own_holder() {
        let leases: Arc<FakeLeases> = Arc::new(FakeLeases::default());
        for _ in 0..2 {
            run_under_scheduled_task_lease(leases.clone(), &logger(), TASK, |_| async {}, 1000, 60_000).await.expect("runs");
        }
        let holders: Vec<String> = leases.calls().into_iter().filter(|(call, _)| call == "acquire").map(|(_, holder)| holder).collect();
        assert_eq!(holders.len(), 2);
        assert_ne!(holders[0], holders[1]);
        assert!(holders.iter().all(|holder| holder.split(':').count() == 3));
    }

    #[tokio::test(start_paused = true)]
    async fn renews_the_lease_while_the_task_runs_and_releases_it_after() {
        let leases: Arc<FakeLeases> = Arc::new(FakeLeases::default());
        let result = run_under_scheduled_task_lease(leases.clone(), &logger(), TASK, |_| async { tokio::time::sleep(Duration::from_millis(1000)).await }, 900, 60_000).await;
        assert_eq!(result.ok(), Some(true));
        let calls: Vec<(String, String)> = leases.calls();
        let acquires: usize = calls.iter().filter(|(call, _)| call == "acquire").count();
        assert!(acquires >= 4, "acquired then renewed every 300ms over a 1s task: {calls:?}");
        assert_eq!(calls.last().map(|(call, _)| call.as_str()), Some("release"));
        assert!(calls.iter().all(|(_, holder)| *holder == calls[0].1));
    }

    #[tokio::test]
    async fn releases_the_lease_when_the_task_panics() {
        let leases: Arc<FakeLeases> = Arc::new(FakeLeases::default());
        let result = run_under_scheduled_task_lease(leases.clone(), &logger(), TASK, |_| async { panic!("the job failed") }, 1000, 60_000).await;
        assert_eq!(result.ok(), Some(true));
        assert_eq!(leases.calls().last().map(|(call, _)| call.clone()), Some("release".to_string()));
    }

    #[tokio::test(start_paused = true)]
    async fn abandons_a_task_that_never_settles_once_its_time_limit_passes() {
        let leases: Arc<FakeLeases> = Arc::new(FakeLeases::default());
        let seen: Arc<Mutex<Option<String>>> = Arc::new(Mutex::new(None));
        let observed = seen.clone();
        let result = run_under_scheduled_task_lease(
            leases.clone(),
            &logger(),
            TASK,
            move |signal: AbortSignal| {
                signal.on_abort(move |reason| *observed.lock().expect("a lock") = Some(reason));
                std::future::pending::<()>()
            },
            1000,
            5000,
        )
        .await;
        assert_eq!(result.ok(), Some(true));
        assert_eq!(seen.lock().expect("a lock").clone(), Some("ScheduledTaskTimeoutError: StoreCommitmentsExternal did not finish within 5000ms".to_string()));
        assert_eq!(leases.calls().last().map(|(call, _)| call.clone()), Some("release".to_string()));
    }

    #[tokio::test]
    async fn does_not_abort_a_task_that_finishes_within_its_time_limit() {
        let leases: Arc<FakeLeases> = Arc::new(FakeLeases::default());
        let signals: Arc<Mutex<Vec<AbortSignal>>> = Arc::new(Mutex::new(Vec::new()));
        let kept = signals.clone();
        run_under_scheduled_task_lease(leases, &logger(), TASK, move |signal| {
            kept.lock().expect("a lock").push(signal);
            async {}
        }, 1000, 60_000)
        .await
        .expect("runs");
        assert!(signals.lock().expect("a lock").iter().all(|signal| !signal.aborted()));
    }
}
