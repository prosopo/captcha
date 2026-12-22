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

//! dnsSidecarHealth.ts: whether this provider's DNS sidecar delivered an authenticated event
//! batch in the last five minutes, so a decision machine can tell a request that bypassed the
//! edge (no `dnsEvent` while the sidecar works) from a broken sidecar (no `dnsEvent` for anyone).
//! Unknown health reads as unhealthy, which fails open.

use std::sync::atomic::{AtomicI64, Ordering};

pub const DNS_SIDECAR_HEALTHY_WINDOW_MS: i64 = 5 * 60 * 1000;

const NEVER: i64 = i64::MIN;

static LAST_BATCH_AT_MS: AtomicI64 = AtomicI64::new(NEVER);

fn now_ms() -> i64 {
    std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_or(0, |since| since.as_millis() as i64)
}

/// `recordDnsSidecarBatch`.
pub fn record_dns_sidecar_batch_at(at_ms: i64) {
    LAST_BATCH_AT_MS.store(at_ms, Ordering::SeqCst);
}

/// `recordDnsSidecarBatch(new Date())`.
pub fn record_dns_sidecar_batch() {
    record_dns_sidecar_batch_at(now_ms());
}

/// `isDnsSidecarHealthy` at `now_ms`.
pub fn is_dns_sidecar_healthy_at(now_ms: i64) -> bool {
    let last: i64 = LAST_BATCH_AT_MS.load(Ordering::SeqCst);
    last != NEVER && now_ms - last <= DNS_SIDECAR_HEALTHY_WINDOW_MS
}

/// `isDnsSidecarHealthy(new Date())`.
pub fn is_dns_sidecar_healthy() -> bool {
    is_dns_sidecar_healthy_at(now_ms())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn healthy_within_five_minutes_of_the_last_batch_only() {
        assert!(!is_dns_sidecar_healthy_at(NEVER + 1));
        record_dns_sidecar_batch_at(1_000_000);
        assert!(is_dns_sidecar_healthy_at(1_000_000));
        assert!(is_dns_sidecar_healthy_at(1_000_000 + DNS_SIDECAR_HEALTHY_WINDOW_MS));
        assert!(!is_dns_sidecar_healthy_at(1_000_000 + DNS_SIDECAR_HEALTHY_WINDOW_MS + 1));
        assert!(is_dns_sidecar_healthy_at(999_000));
    }
}
