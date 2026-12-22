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

//! retryWithBackoff.ts: an operation retried until it works, the delay doubling to a cap.

use prosopo_database::source::{Source, SystemSource};
use prosopo_env::ProviderEnvironment;
use prosopo_logger::{LogRecord, Logger};
use serde_json::json;
use std::future::Future;
use std::pin::Pin;
use std::time::Duration;

const DEFAULT_INITIAL_DELAY_MS: f64 = 100.0;
const DEFAULT_MAX_DELAY_MS: f64 = 5_000.0;

/// What `onRetry` is told after a failed attempt.
pub struct RetryEvent<'a, E> {
    pub attempt: u32,
    pub delay_ms: f64,
    pub err: &'a E,
}

pub type Sleep = Box<dyn Fn(f64) -> Pin<Box<dyn Future<Output = ()> + Send>> + Send + Sync>;

/// `RetryOptions`.
pub struct RetryOptions<'a, E> {
    pub initial_delay_ms: f64,
    pub max_delay_ms: f64,
    pub on_retry: Option<Box<dyn FnMut(RetryEvent<'_, E>) + Send + 'a>>,
    pub sleep: Sleep,
    pub random: Box<dyn Fn() -> f64 + Send + Sync>,
}

impl<E> Default for RetryOptions<'_, E> {
    fn default() -> Self {
        RetryOptions {
            initial_delay_ms: DEFAULT_INITIAL_DELAY_MS,
            max_delay_ms: DEFAULT_MAX_DELAY_MS,
            on_retry: None,
            sleep: Box::new(|ms: f64| Box::pin(tokio::time::sleep(Duration::from_millis(ms as u64)))),
            random: Box::new(|| SystemSource.random()),
        }
    }
}

/// `retryWithBackoff`: never gives up, so an outage of any length ends with the provider
/// serving again without a restart. Each delay is half fixed and half random, so two providers
/// started together do not hit a recovering store in lockstep.
pub async fn retry_with_backoff<T, E, Operation, Attempt>(mut operation: Operation, mut options: RetryOptions<'_, E>) -> T
where
    Operation: FnMut() -> Attempt,
    Attempt: Future<Output = Result<T, E>>,
{
    let mut attempt: u32 = 1;
    loop {
        match operation().await {
            Ok(value) => return value,
            Err(err) => {
                let ceiling_ms: f64 = options.max_delay_ms.min(options.initial_delay_ms * 2f64.powf(f64::from(attempt - 1)));
                let delay_ms: f64 = (ceiling_ms / 2.0 + (options.random)() * (ceiling_ms / 2.0)).round();
                if let Some(on_retry) = options.on_retry.as_mut() {
                    on_retry(RetryEvent { attempt, delay_ms, err: &err });
                }
                (options.sleep)(delay_ms).await;
                attempt += 1;
            }
        }
    }
}

/// `waitForEnvironment`: `isReady` retried, each failure logged as a warning.
pub async fn wait_for_environment(env: &mut ProviderEnvironment) {
    let logger: Logger = env.logger.clone();
    let env: tokio::sync::Mutex<&mut ProviderEnvironment> = tokio::sync::Mutex::new(env);
    wait_until_ready(|| async { env.lock().await.is_ready().await.map_err(|error| error.to_string()) }, &logger, RetryOptions::default()).await;
}

async fn wait_until_ready<Attempt>(is_ready: impl FnMut() -> Attempt, logger: &Logger, options: RetryOptions<'_, String>)
where
    Attempt: Future<Output = Result<(), String>>,
{
    let logger: Logger = logger.clone();
    let options: RetryOptions<'_, String> = RetryOptions {
        on_retry: Some(Box::new(move |event: RetryEvent<'_, String>| {
            logger.warn(|| {
                LogRecord::msg("Environment not ready, retrying").with_err(event.err.clone()).with_data(json!({ "attempt": event.attempt, "delayMs": event.delay_ms }))
            });
        })),
        ..options
    };
    retry_with_backoff(is_ready, options).await;
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::{Arc, Mutex};

    fn fail_times(failures: u32) -> impl FnMut() -> std::future::Ready<Result<&'static str, String>> {
        let mut calls: u32 = 0;
        move || {
            calls += 1;
            std::future::ready(if calls <= failures { Err(format!("failure {calls}")) } else { Ok("ready") })
        }
    }

    struct FakeClock {
        delays: Arc<Mutex<Vec<f64>>>,
    }

    impl FakeClock {
        fn new() -> FakeClock {
            FakeClock { delays: Arc::new(Mutex::new(Vec::new())) }
        }

        fn options(&self, random: f64) -> RetryOptions<'static, String> {
            let delays: Arc<Mutex<Vec<f64>>> = self.delays.clone();
            RetryOptions {
                sleep: Box::new(move |ms: f64| {
                    delays.lock().expect("the delays").push(ms);
                    Box::pin(std::future::ready(()))
                }),
                random: Box::new(move || random),
                ..RetryOptions::default()
            }
        }

        fn delays(&self) -> Vec<f64> {
            self.delays.lock().expect("the delays").clone()
        }
    }

    #[tokio::test]
    async fn returns_without_sleeping_when_the_first_attempt_works() {
        let clock: FakeClock = FakeClock::new();
        assert_eq!(retry_with_backoff(fail_times(0), clock.options(0.5)).await, "ready");
        assert!(clock.delays().is_empty());
    }

    #[tokio::test]
    async fn succeeds_after_several_failures_and_reports_each_retry() {
        let clock: FakeClock = FakeClock::new();
        let attempts: Arc<Mutex<Vec<u32>>> = Arc::new(Mutex::new(Vec::new()));
        let seen: Arc<Mutex<Vec<u32>>> = attempts.clone();
        let options: RetryOptions<'_, String> =
            RetryOptions { on_retry: Some(Box::new(move |event: RetryEvent<'_, String>| seen.lock().expect("attempts").push(event.attempt))), ..clock.options(1.0) };
        assert_eq!(retry_with_backoff(fail_times(3), options).await, "ready");
        assert_eq!(*attempts.lock().expect("attempts"), vec![1, 2, 3]);
    }

    #[tokio::test]
    async fn doubles_the_delay_up_to_the_cap() {
        let clock: FakeClock = FakeClock::new();
        retry_with_backoff(fail_times(8), clock.options(1.0)).await;
        assert_eq!(clock.delays(), vec![100.0, 200.0, 400.0, 800.0, 1600.0, 3200.0, 5000.0, 5000.0]);
    }

    #[tokio::test]
    async fn keeps_at_least_half_of_the_delay_when_jitter_is_lowest() {
        let clock: FakeClock = FakeClock::new();
        retry_with_backoff(fail_times(2), clock.options(0.0)).await;
        assert_eq!(clock.delays(), vec![50.0, 100.0]);
    }

    #[tokio::test]
    async fn keeps_retrying_long_after_the_delay_has_reached_the_cap() {
        let clock: FakeClock = FakeClock::new();
        assert_eq!(retry_with_backoff(fail_times(1000), clock.options(1.0)).await, "ready");
        assert_eq!(clock.delays().len(), 1000);
    }

    struct Warnings(Mutex<Vec<String>>);

    impl prosopo_logger::Sink for Warnings {
        fn write(&self, method: prosopo_logger::ConsoleMethod, line: &str) {
            if method == prosopo_logger::ConsoleMethod::Warn {
                self.0.lock().expect("the warnings").push(line.to_string());
            }
        }
    }

    #[tokio::test]
    async fn wait_for_environment_logs_a_retry_and_resolves_once_the_environment_is_ready() {
        let warnings: Arc<Warnings> = Arc::new(Warnings(Mutex::new(Vec::new())));
        let runtime: prosopo_logger::LogRuntime = prosopo_logger::LogRuntime { sink: warnings.clone(), ..prosopo_logger::LogRuntime::default() };
        let logger: Logger = prosopo_logger::get_logger_with_runtime(prosopo_logger::LogLevel::Info, "wait", runtime);
        let mut calls: u32 = 0;
        let is_ready = || {
            calls += 1;
            std::future::ready(if calls == 1 { Err("ECONNREFUSED".to_string()) } else { Ok(()) })
        };
        let clock: FakeClock = FakeClock::new();
        wait_until_ready(is_ready, &logger, clock.options(0.5)).await;
        assert_eq!(calls, 2);
        assert_eq!(warnings.0.lock().expect("the warnings").len(), 1);
    }
}
