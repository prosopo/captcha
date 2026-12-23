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

//! powCaptcha/backgroundWrites.ts: writes that finish after the response, until `limit` are
//! still pending, when the caller waits for its own, so a slow database cannot pile them up.

use std::future::Future;
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::Arc;

pub struct BackgroundWrites {
    pending: Arc<AtomicUsize>,
    limit: usize,
}

impl BackgroundWrites {
    pub fn new(limit: usize) -> BackgroundWrites {
        BackgroundWrites { pending: Arc::new(AtomicUsize::new(0)), limit }
    }

    /// `add`: a failed write goes to `on_error`, never to the caller.
    pub async fn add<E, W, F>(&self, writes: W, on_error: F)
    where
        E: Send + 'static,
        W: Future<Output = Result<(), E>> + Send + 'static,
        F: FnOnce(E) + Send + 'static,
    {
        let settled = async move {
            if let Err(error) = writes.await {
                on_error(error);
            }
        };
        if self.pending.load(Ordering::SeqCst) >= self.limit {
            settled.await;
            return;
        }
        self.pending.fetch_add(1, Ordering::SeqCst);
        let pending: Arc<AtomicUsize> = self.pending.clone();
        tokio::spawn(async move {
            settled.await;
            pending.fetch_sub(1, Ordering::SeqCst);
        });
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::Mutex;
    use std::time::Duration;

    async fn never() -> Result<(), String> {
        std::future::pending::<()>().await;
        Ok(())
    }

    async fn settled_within(future: impl Future<Output = ()>, ms: u64) -> bool {
        tokio::time::timeout(Duration::from_millis(ms), future).await.is_ok()
    }

    fn ignore(_: String) {}

    #[tokio::test]
    async fn returns_without_waiting_while_under_the_limit() {
        let writes: BackgroundWrites = BackgroundWrites::new(2);
        assert!(settled_within(writes.add(never(), ignore), 20).await);
        assert!(settled_within(writes.add(never(), ignore), 20).await);
    }

    #[tokio::test]
    async fn waits_for_the_callers_own_write_once_the_limit_is_pending() {
        let writes: Arc<BackgroundWrites> = Arc::new(BackgroundWrites::new(1));
        writes.add(never(), ignore).await;
        let (finish, finished) = tokio::sync::oneshot::channel::<()>();
        let own = async move {
            let _ = finished.await;
            Ok::<(), String>(())
        };
        let adding = writes.clone();
        let mut added = tokio::spawn(async move { adding.add(own, ignore).await });
        assert!(tokio::time::timeout(Duration::from_millis(20), &mut added).await.is_err());
        let _ = finish.send(());
        assert!(tokio::time::timeout(Duration::from_millis(20), added).await.is_ok());
    }

    #[tokio::test]
    async fn frees_a_slot_when_a_background_write_finishes() {
        let writes: BackgroundWrites = BackgroundWrites::new(1);
        writes.add(async { Ok::<(), String>(()) }, ignore).await;
        tokio::time::sleep(Duration::from_millis(1)).await;
        assert!(settled_within(writes.add(never(), ignore), 20).await);
    }

    #[tokio::test]
    async fn reports_a_failed_write_without_rejecting() {
        let writes: BackgroundWrites = BackgroundWrites::new(1);
        let reported: Arc<Mutex<Vec<String>>> = Arc::new(Mutex::new(Vec::new()));
        let sink = reported.clone();
        writes.add(async { Err::<(), String>("write failed".to_string()) }, move |error| sink.lock().expect("the sink").push(error)).await;
        tokio::time::sleep(Duration::from_millis(1)).await;
        assert_eq!(*reported.lock().expect("the sink"), vec!["write failed".to_string()]);
    }
}
