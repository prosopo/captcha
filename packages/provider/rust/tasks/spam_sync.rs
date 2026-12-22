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

//! planSpamEmailDomainSync.ts and syncSpamEmailDomains (updateSpamEmailDomains.ts): bringing the
//! stored spam email domains in line with the downloaded block and allow lists.

use bson::DateTime;
use indexmap::{IndexMap, IndexSet};
use prosopo_common::coded::Thrown;
use prosopo_database::clients::{SpamEmailDomainChanges, SpamEmailDomainUpdate, StoredSpamEmailDomain};
use prosopo_database::provider::ProviderDatabase;
use prosopo_logger::{LogRecord, Logger};
use prosopo_util::{cache_file, CacheFileFetcher, CacheFileLogger, CacheLogEntry};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};
use std::future::Future;

const DAY_MS: f64 = 24.0 * 60.0 * 60.0 * 1000.0;
const CACHE_FILE_TYPE: &str = ".txt";

/// A blocklist that returns under this share of its previous size is treated as broken.
pub const MIN_BLOCKLIST_RETAINED_RATIO: f64 = 0.5;

/// `SpamEmailDomainSyncInput`: the blocklists keyed by URL in their configured order.
pub struct SpamEmailDomainSyncInput<'a> {
    pub stored: &'a [StoredSpamEmailDomain],
    pub blocklists: &'a IndexMap<String, IndexSet<String>>,
    pub allowlist: &'a IndexSet<String>,
    pub now: DateTime,
    pub expiry_days: f64,
}

/// `SpamEmailDomainSyncPlan`: the writes, and while any blocklist shrank sharply nothing expires.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct SpamEmailDomainSyncPlan {
    pub changes: SpamEmailDomainChanges,
    pub shrunk_blocklists: Vec<String>,
    pub stored_count: usize,
    pub count_after: usize,
    pub allowlisted: usize,
    pub expired: usize,
    pub missing: usize,
}

impl SpamEmailDomainSyncPlan {
    /// `summarise`.
    pub fn summary(&self) -> Value {
        json!({
            "domainsBefore": self.stored_count,
            "domainsAfter": self.count_after,
            "domainsAdded": self.changes.inserts.len(),
            "domainsUpdated": self.changes.updates.len(),
            "domainsAllowlisted": self.allowlisted,
            "domainsExpired": self.expired,
            "domainsMissing": self.missing,
            "shrunkBlocklists": self.shrunk_blocklists,
        })
    }
}

fn same_sources(stored: Option<&Vec<String>>, sources: &[String]) -> bool {
    stored.map_or(&[][..], Vec::as_slice) == sources
}

/// `planSpamEmailDomainSync`: each domain records which blocklists carry it. One no blocklist
/// carries is marked missing, and removed once it has been missing for `expiry_days`.
/// Allowlisted domains are removed outright and hand-added rows left alone. A blocklist that
/// shrinks sharply is assumed broken: its previous domains count as still carried and nothing
/// expires that run.
pub fn plan_spam_email_domain_sync(input: SpamEmailDomainSyncInput<'_>) -> SpamEmailDomainSyncPlan {
    let hand_added = |row: &StoredSpamEmailDomain| row.manual == Some(true) || row.allow == Some(true);
    let mut allowed: HashSet<&str> = input.allowlist.iter().map(String::as_str).collect();
    let mut previous_sizes: HashMap<&str, usize> = HashMap::new();
    for row in input.stored {
        if row.allow == Some(true) {
            allowed.insert(&row.domain);
        }
        if hand_added(row) {
            continue;
        }
        for source in row.sources.iter().flatten() {
            *previous_sizes.entry(source).or_default() += 1;
        }
    }

    let shrunk_blocklists: Vec<String> = input
        .blocklists
        .iter()
        .filter(|(url, domains)| {
            let previous: usize = previous_sizes.get(url.as_str()).copied().unwrap_or(0);
            previous > 0 && (domains.len() as f64) < previous as f64 * MIN_BLOCKLIST_RETAINED_RATIO
        })
        .map(|(url, _)| url.clone())
        .collect();
    let shrunk: HashSet<&str> = shrunk_blocklists.iter().map(String::as_str).collect();

    let mut carried_by: IndexMap<String, Vec<String>> = IndexMap::new();
    for (url, domains) in input.blocklists {
        for domain in domains {
            if !allowed.contains(domain.as_str()) {
                carried_by.entry(domain.clone()).or_default().push(url.clone());
            }
        }
    }

    let expire_before: f64 = input.now.timestamp_millis() as f64 - input.expiry_days * DAY_MS;
    let mut plan: SpamEmailDomainSyncPlan = SpamEmailDomainSyncPlan { stored_count: input.stored.len(), ..SpamEmailDomainSyncPlan::default() };
    let mut kept: usize = 0;
    for row in input.stored {
        let carried: Vec<String> = carried_by.shift_remove(&row.domain).unwrap_or_default();
        if hand_added(row) {
            kept += 1;
            continue;
        }
        if allowed.contains(row.domain.as_str()) {
            plan.changes.deletes.push(row.domain.clone());
            plan.allowlisted += 1;
            continue;
        }
        let held_over: Vec<&String> = row.sources.iter().flatten().filter(|source| shrunk.contains(source.as_str()) && !carried.contains(source)).collect();
        let sources: Vec<String> = input.blocklists.keys().filter(|url| carried.contains(url) || held_over.contains(url)).cloned().collect();
        let missing_since: Option<DateTime> = if sources.is_empty() { Some(row.missing_since.unwrap_or(input.now)) } else { None };
        if let Some(since) = missing_since {
            if shrunk.is_empty() && since.timestamp_millis() as f64 <= expire_before {
                plan.changes.deletes.push(row.domain.clone());
                plan.expired += 1;
                continue;
            }
        }
        kept += 1;
        if missing_since.is_some() {
            plan.missing += 1;
        }
        if !same_sources(row.sources.as_ref(), &sources) || row.missing_since != missing_since {
            plan.changes.updates.push(SpamEmailDomainUpdate { domain: row.domain.clone(), sources, first_seen_at: row.first_seen_at, missing_since });
        }
    }

    plan.changes.inserts =
        carried_by.into_iter().map(|(domain, sources)| SpamEmailDomainUpdate { domain, sources, first_seen_at: input.now, missing_since: None }).collect();
    plan.count_after = kept + plan.changes.inserts.len();
    plan.shrunk_blocklists = shrunk_blocklists;
    plan
}

/// `SpamEmailDomainSyncStore`: what a sync reads and writes.
pub trait SpamEmailDomainSyncStore: Sync {
    fn get_all_spam_email_domains(&self) -> impl Future<Output = Result<Vec<StoredSpamEmailDomain>, Thrown>> + Send;
    fn write_spam_email_domain_changes(&self, changes: &SpamEmailDomainChanges) -> impl Future<Output = Result<(), Thrown>> + Send;
}

impl SpamEmailDomainSyncStore for ProviderDatabase {
    async fn get_all_spam_email_domains(&self) -> Result<Vec<StoredSpamEmailDomain>, Thrown> {
        ProviderDatabase::get_all_spam_email_domains(self).await
    }

    async fn write_spam_email_domain_changes(&self, changes: &SpamEmailDomainChanges) -> Result<(), Thrown> {
        ProviderDatabase::write_spam_email_domain_changes(self, changes).await
    }
}

/// `UpdateSpamEmailDomainsOptions`.
#[derive(Debug, Clone)]
pub struct UpdateSpamEmailDomainsOptions {
    pub blocklist_urls: Vec<String>,
    pub allowlist_urls: Vec<String>,
    pub expiry_days: f64,
    pub dry_run: bool,
    pub cache_dir: String,
    pub now: Option<DateTime>,
}

impl UpdateSpamEmailDomainsOptions {
    pub const DEFAULT_CACHE_DIR: &'static str = "./spam-cache";
}

/// What a sync fails with: a download, a read of the cached list, or the store.
#[derive(Debug)]
pub enum SpamSyncError {
    Download(String),
    Store(Thrown),
}

impl SpamSyncError {
    /// `error.message`.
    pub fn message(&self) -> String {
        match self {
            SpamSyncError::Download(message) => message.clone(),
            SpamSyncError::Store(error) => crate::legacy_bridge::message(error),
        }
    }
}

/// The provider's logger as `cacheFile` logs.
pub struct CacheLog<'a>(pub &'a Logger);

impl CacheFileLogger for CacheLog<'_> {
    fn debug(&self, entry: &dyn Fn() -> CacheLogEntry) {
        self.0.debug(|| cache_record(entry()));
    }

    fn info(&self, entry: &dyn Fn() -> CacheLogEntry) {
        self.0.info(|| cache_record(entry()));
    }

    fn warn(&self, entry: &dyn Fn() -> CacheLogEntry) {
        self.0.warn(|| cache_record(entry()));
    }

    fn error(&self, entry: &dyn Fn() -> CacheLogEntry) {
        self.0.error(|| cache_record(entry()));
    }
}

fn cache_record(entry: CacheLogEntry) -> LogRecord {
    match entry.err {
        Some(error) => LogRecord::msg(entry.msg).with_err(error),
        None => LogRecord::msg(entry.msg),
    }
}

/// `parseDomainList`: each line's valid domain, lower-cased, comments left out.
fn parse_domain_list(text: &str) -> IndexSet<String> {
    text.split('\n')
        .map(|line| prosopo_util::js_trim(line).to_lowercase())
        .filter(|domain| !domain.is_empty() && !domain.starts_with('#') && !domain.starts_with("//") && prosopo_util::validate_domain(domain))
        .collect()
}

async fn download_domain_list(url: &str, prefix: &str, cache_dir: &str, logger: &Logger, fetcher: &impl CacheFileFetcher) -> Result<IndexSet<String>, SpamSyncError> {
    let path: String = cache_file(cache_dir, url, &CacheLog(logger), prefix, CACHE_FILE_TYPE, fetcher).await.map_err(|error| SpamSyncError::Download(error.to_string()))?;
    let text: String = tokio::fs::read_to_string(&path).await.map_err(|error| SpamSyncError::Download(error.to_string()))?;
    Ok(parse_domain_list(&text))
}

/// `syncSpamEmailDomains`: the lists downloaded, the plan made against the store, and written
/// unless this is a dry run.
pub async fn sync_spam_email_domains(
    store: &impl SpamEmailDomainSyncStore,
    logger: &Logger,
    options: &UpdateSpamEmailDomainsOptions,
    fetcher: &impl CacheFileFetcher,
) -> Result<SpamEmailDomainSyncPlan, SpamSyncError> {
    let now: DateTime = options.now.unwrap_or_else(DateTime::now);
    let mut blocklists: IndexMap<String, IndexSet<String>> = IndexMap::new();
    for (index, url) in options.blocklist_urls.iter().enumerate() {
        let domains: IndexSet<String> = download_domain_list(url, &format!("spam-email-domains-{index}-"), &options.cache_dir, logger, fetcher).await?;
        blocklists.insert(url.clone(), domains);
    }
    let mut allowlist: IndexSet<String> = IndexSet::new();
    for (index, url) in options.allowlist_urls.iter().enumerate() {
        allowlist.extend(download_domain_list(url, &format!("spam-email-allowlist-{index}-"), &options.cache_dir, logger, fetcher).await?);
    }
    let stored: Vec<StoredSpamEmailDomain> = store.get_all_spam_email_domains().await.map_err(SpamSyncError::Store)?;
    let plan: SpamEmailDomainSyncPlan =
        plan_spam_email_domain_sync(SpamEmailDomainSyncInput { stored: &stored, blocklists: &blocklists, allowlist: &allowlist, now, expiry_days: options.expiry_days });
    if !plan.shrunk_blocklists.is_empty() {
        logger.warn(|| {
            LogRecord::msg("Spam email blocklist shrank sharply; skipping expiry this run").with_data(json!({ "shrunkBlocklists": plan.shrunk_blocklists }))
        });
    }
    if !options.dry_run {
        store.write_spam_email_domain_changes(&plan.changes).await.map_err(SpamSyncError::Store)?;
    }
    logger.info(|| {
        let message: &str = if options.dry_run { "Spam email domains dry run: no changes written." } else { "Successfully updated spam email domains." };
        LogRecord::msg(message).with_data(plan.summary())
    });
    Ok(plan)
}

#[cfg(test)]
mod tests {
    use super::*;
    use prosopo_util::{ByteStream, FetchWithETagResult, FetchWithLastModifiedResult, UtilError};
    use std::sync::Mutex;

    const A: &str = "https://lists.example/a.txt";
    const B: &str = "https://lists.example/b.txt";
    const EXPIRY_DAYS: f64 = 14.0;

    fn start() -> DateTime {
        DateTime::parse_rfc3339_str("2026-11-01T00:00:00Z").expect("a date")
    }

    fn days_after_start(days: f64) -> DateTime {
        DateTime::from_millis(start().timestamp_millis() + (days * DAY_MS) as i64)
    }

    fn lists(entries: &[(&str, &[&str])]) -> IndexMap<String, IndexSet<String>> {
        entries.iter().map(|(url, domains)| (url.to_string(), domains.iter().map(|domain| domain.to_string()).collect())).collect()
    }

    fn set(domains: &[&str]) -> IndexSet<String> {
        domains.iter().map(|domain| domain.to_string()).collect()
    }

    fn row(domain: &str, first_seen_at: DateTime) -> StoredSpamEmailDomain {
        StoredSpamEmailDomain { domain: domain.to_string(), sources: None, first_seen_at, missing_since: None, manual: None, allow: None }
    }

    /// Applies a plan to an in-memory store the way `write_spam_email_domain_changes` does.
    fn apply(stored: &[StoredSpamEmailDomain], changes: &SpamEmailDomainChanges) -> Vec<StoredSpamEmailDomain> {
        let hand_added = |row: &StoredSpamEmailDomain| row.manual == Some(true) || row.allow == Some(true);
        let mut by_domain: IndexMap<String, StoredSpamEmailDomain> = stored.iter().map(|row| (row.domain.clone(), row.clone())).collect();
        for change in changes.inserts.iter().chain(&changes.updates) {
            if by_domain.get(&change.domain).is_some_and(hand_added) {
                continue;
            }
            by_domain.insert(
                change.domain.clone(),
                StoredSpamEmailDomain {
                    domain: change.domain.clone(),
                    sources: Some(change.sources.clone()),
                    first_seen_at: change.first_seen_at,
                    missing_since: change.missing_since,
                    manual: None,
                    allow: None,
                },
            );
        }
        for domain in &changes.deletes {
            if !by_domain.get(domain).is_some_and(hand_added) {
                by_domain.shift_remove(domain);
            }
        }
        by_domain.into_values().collect()
    }

    struct Synced {
        plan: SpamEmailDomainSyncPlan,
        stored: Vec<StoredSpamEmailDomain>,
    }

    fn sync(stored: &[StoredSpamEmailDomain], blocklists: &IndexMap<String, IndexSet<String>>, allowlist: &IndexSet<String>, now: DateTime) -> Synced {
        let plan: SpamEmailDomainSyncPlan = plan_spam_email_domain_sync(SpamEmailDomainSyncInput { stored, blocklists, allowlist, now, expiry_days: EXPIRY_DAYS });
        let stored: Vec<StoredSpamEmailDomain> = apply(stored, &plan.changes);
        Synced { plan, stored }
    }

    fn domains(stored: &[StoredSpamEmailDomain]) -> Vec<String> {
        let mut domains: Vec<String> = stored.iter().map(|row| row.domain.clone()).collect();
        domains.sort();
        domains
    }

    fn find<'a>(stored: &'a [StoredSpamEmailDomain], domain: &str) -> &'a StoredSpamEmailDomain {
        stored.iter().find(|row| row.domain == domain).expect("the domain is stored")
    }

    fn owned(domains: &[&str]) -> Vec<String> {
        domains.iter().map(|domain| domain.to_string()).collect()
    }

    #[test]
    fn records_which_lists_carry_each_new_domain() {
        let synced: Synced = sync(&[], &lists(&[(A, &["x.example", "y.example"]), (B, &["y.example"])]), &set(&[]), start());
        assert_eq!(synced.plan.changes.inserts.len(), 2);
        assert_eq!(find(&synced.stored, "y.example").sources, Some(owned(&[A, B])));
        assert_eq!(synced.plan.count_after, 2);
    }

    #[test]
    fn writes_nothing_when_the_lists_are_unchanged() {
        let blocklists = lists(&[(A, &["x.example"])]);
        let first: Synced = sync(&[], &blocklists, &set(&[]), start());
        let synced: Synced = sync(&first.stored, &blocklists, &set(&[]), days_after_start(1.0));
        assert_eq!(synced.plan.changes, SpamEmailDomainChanges::default());
    }

    #[test]
    fn keeps_a_dropped_domain_for_the_expiry_window_then_removes_it() {
        let mut stored: Vec<StoredSpamEmailDomain> = sync(&[], &lists(&[(A, &["keep.example", "drop.example"])]), &set(&[]), start()).stored;
        let dropped = lists(&[(A, &["keep.example"])]);
        for day in [0.25, 7.0, EXPIRY_DAYS] {
            stored = sync(&stored, &dropped, &set(&[]), days_after_start(day)).stored;
            assert!(domains(&stored).contains(&"drop.example".to_string()));
        }
        stored = sync(&stored, &dropped, &set(&[]), days_after_start(EXPIRY_DAYS + 0.25)).stored;
        assert_eq!(domains(&stored), owned(&["keep.example"]));
    }

    #[test]
    fn starts_the_expiry_clock_again_when_a_list_carries_the_domain_back() {
        let mut stored: Vec<StoredSpamEmailDomain> = sync(&[], &lists(&[(A, &["back.example"])]), &set(&[]), start()).stored;
        stored = sync(&stored, &lists(&[(A, &[])]), &set(&[]), days_after_start(1.0)).stored;
        stored = sync(&stored, &lists(&[(A, &["back.example", "other.example"])]), &set(&[]), days_after_start(2.0)).stored;
        assert_eq!(find(&stored, "back.example").missing_since, None);
        stored = sync(&stored, &lists(&[(A, &["other.example"])]), &set(&[]), days_after_start(10.0)).stored;
        stored = sync(&stored, &lists(&[(A, &["other.example"])]), &set(&[]), days_after_start(20.0)).stored;
        assert!(domains(&stored).contains(&"back.example".to_string()));
    }

    #[test]
    fn starts_the_clock_on_rows_stored_before_sources_were_tracked() {
        let legacy: Vec<StoredSpamEmailDomain> = vec![row("listed.example", start()), row("unlisted.example", start())];
        let first: Synced = sync(&legacy, &lists(&[(A, &["listed.example"])]), &set(&[]), days_after_start(100.0));
        assert!(first.plan.changes.deletes.is_empty());
        assert_eq!(first.plan.missing, 1);
        assert_eq!(find(&first.stored, "unlisted.example").missing_since, Some(days_after_start(100.0)));
        assert_eq!(find(&first.stored, "listed.example").first_seen_at, start());
        let later: Synced = sync(&first.stored, &lists(&[(A, &["listed.example"])]), &set(&[]), days_after_start(100.0 + EXPIRY_DAYS));
        assert_eq!(domains(&later.stored), owned(&["listed.example"]));
    }

    #[test]
    fn never_changes_or_removes_hand_added_domains() {
        let stored: Vec<StoredSpamEmailDomain> =
            vec![StoredSpamEmailDomain { manual: Some(true), missing_since: Some(start()), ..row("manual.example", start()) }];
        let synced: Synced = sync(&stored, &lists(&[(A, &["x.example"])]), &set(&["manual.example"]), days_after_start(365.0));
        assert!(synced.plan.changes.updates.is_empty());
        assert!(synced.plan.changes.deletes.is_empty());
        assert_eq!(synced.plan.count_after, 2);
    }

    #[test]
    fn does_not_store_an_allowlisted_domain_even_when_a_blocklist_carries_it() {
        let synced: Synced = sync(&[], &lists(&[(A, &["fastmail.example", "spam.example"])]), &set(&["fastmail.example"]), start());
        let inserted: Vec<String> = synced.plan.changes.inserts.iter().map(|insert| insert.domain.clone()).collect();
        assert_eq!(inserted, owned(&["spam.example"]));
    }

    #[test]
    fn removes_a_stored_domain_once_it_is_allowlisted() {
        let blocklists = lists(&[(A, &["fastmail.example", "spam.example"])]);
        let stored: Vec<StoredSpamEmailDomain> = sync(&[], &blocklists, &set(&[]), start()).stored;
        let synced: Synced = sync(&stored, &blocklists, &set(&["fastmail.example"]), days_after_start(1.0));
        assert_eq!(synced.plan.changes.deletes, owned(&["fastmail.example"]));
        assert_eq!(synced.plan.allowlisted, 1);
    }

    #[test]
    fn treats_our_own_allow_rows_as_allowlisted() {
        let stored: Vec<StoredSpamEmailDomain> = vec![StoredSpamEmailDomain { allow: Some(true), ..row("ours.example", start()) }];
        let synced: Synced = sync(&stored, &lists(&[(A, &["ours.example"])]), &set(&[]), start());
        assert_eq!(synced.plan.changes, SpamEmailDomainChanges::default());
    }

    fn ten_domains() -> Vec<String> {
        (0..10).map(|index| format!("d{index}.example")).collect()
    }

    fn as_strs(domains: &[String]) -> Vec<&str> {
        domains.iter().map(String::as_str).collect()
    }

    #[test]
    fn skips_expiry_and_keeps_a_shrunken_lists_domains_when_that_list_shrinks_sharply() {
        let full: Vec<String> = ten_domains();
        let full_strs: Vec<&str> = as_strs(&full);
        let mut stored: Vec<StoredSpamEmailDomain> =
            sync(&[], &lists(&[(A, &full_strs), (B, &["old.example", "b1.example", "b2.example"])]), &set(&[]), start()).stored;
        stored = sync(&stored, &lists(&[(A, &full_strs), (B, &["b1.example", "b2.example"])]), &set(&[]), days_after_start(1.0)).stored;
        let truncated: Synced =
            sync(&stored, &lists(&[(A, &full_strs[..2]), (B, &["b1.example", "b2.example"])]), &set(&[]), days_after_start(1.0 + EXPIRY_DAYS));
        assert_eq!(truncated.plan.shrunk_blocklists, owned(&[A]));
        assert!(truncated.plan.changes.deletes.is_empty());
        let mut expected: Vec<String> = full.clone();
        expected.extend(owned(&["b1.example", "b2.example", "old.example"]));
        expected.sort();
        assert_eq!(domains(&truncated.stored), expected);
        assert_eq!(find(&truncated.stored, "d9.example").sources, Some(owned(&[A])));
    }

    #[test]
    fn expires_as_normal_once_the_shrunken_list_recovers() {
        let full: Vec<String> = ten_domains();
        let full_strs: Vec<&str> = as_strs(&full);
        let stored: Vec<StoredSpamEmailDomain> = sync(&[], &lists(&[(A, &full_strs)]), &set(&[]), start()).stored;
        let smaller: Synced = sync(&stored, &lists(&[(A, &full_strs[..6])]), &set(&[]), days_after_start(1.0));
        assert!(smaller.plan.shrunk_blocklists.is_empty());
        let later: Synced = sync(&smaller.stored, &lists(&[(A, &full_strs[..6])]), &set(&[]), days_after_start(1.0 + EXPIRY_DAYS));
        let mut expected: Vec<String> = full[..6].to_vec();
        expected.sort();
        assert_eq!(domains(&later.stored), expected);
    }

    struct ListFetcher;

    impl CacheFileFetcher for ListFetcher {
        async fn fetch_with_etag(&self, url: &str, _etag: Option<&str>) -> Result<FetchWithETagResult, UtilError> {
            let body: &str = match url {
                "https://lists.test/block" => "listed.test\nstill-listed.test\n",
                "https://lists.test/allow" => "allowed.test\n",
                _ => "",
            };
            let stream: ByteStream = Box::pin(std::io::Cursor::new(body.as_bytes().to_vec()));
            Ok(FetchWithETagResult { stream: Some(stream), etag: Some(format!("\"{url}\"")), not_modified: false, content_length: None })
        }

        async fn fetch_with_last_modified(&self, _url: &str, _last_modified: Option<&str>) -> Result<FetchWithLastModifiedResult, UtilError> {
            Ok(FetchWithLastModifiedResult { stream: None, last_modified: None, not_modified: false, content_length: None })
        }
    }

    struct MemoryStore {
        rows: Vec<StoredSpamEmailDomain>,
        written: Mutex<Vec<SpamEmailDomainChanges>>,
    }

    impl SpamEmailDomainSyncStore for MemoryStore {
        async fn get_all_spam_email_domains(&self) -> Result<Vec<StoredSpamEmailDomain>, Thrown> {
            Ok(self.rows.clone())
        }

        async fn write_spam_email_domain_changes(&self, changes: &SpamEmailDomainChanges) -> Result<(), Thrown> {
            self.written.lock().expect("the store lock").push(changes.clone());
            Ok(())
        }
    }

    fn now() -> DateTime {
        DateTime::parse_rfc3339_str("2026-12-15T00:00:00Z").expect("a date")
    }

    fn store() -> MemoryStore {
        let block: Vec<String> = owned(&["https://lists.test/block"]);
        MemoryStore {
            rows: vec![
                StoredSpamEmailDomain { sources: Some(block.clone()), ..row("still-listed.test", now()) },
                StoredSpamEmailDomain {
                    sources: Some(Vec::new()),
                    missing_since: Some(DateTime::from_millis(now().timestamp_millis() - (15.0 * DAY_MS) as i64)),
                    ..row("dropped.test", now())
                },
                StoredSpamEmailDomain { sources: Some(block), ..row("allowed.test", now()) },
            ],
            written: Mutex::new(Vec::new()),
        }
    }

    fn options(dry_run: bool, cache_dir: &tempfile::TempDir) -> UpdateSpamEmailDomainsOptions {
        UpdateSpamEmailDomainsOptions {
            blocklist_urls: owned(&["https://lists.test/block"]),
            allowlist_urls: owned(&["https://lists.test/allow"]),
            expiry_days: 14.0,
            dry_run,
            cache_dir: cache_dir.path().to_string_lossy().into_owned(),
            now: Some(now()),
        }
    }

    #[tokio::test]
    async fn writes_the_plan_to_any_store_that_can_read_and_write_its_domains() {
        let store: MemoryStore = store();
        let cache_dir: tempfile::TempDir = tempfile::tempdir().expect("a cache dir");
        let plan: SpamEmailDomainSyncPlan =
            sync_spam_email_domains(&store, &prosopo_logger::get_logger(prosopo_logger::LogLevel::Error, "spam-sync"), &options(false, &cache_dir), &ListFetcher).await.expect("a sync");
        assert_eq!(store.written.lock().expect("the store lock").len(), 1);
        let inserted: Vec<String> = plan.changes.inserts.iter().map(|change| change.domain.clone()).collect();
        assert_eq!(inserted, owned(&["listed.test"]));
        let mut deletes: Vec<String> = plan.changes.deletes.clone();
        deletes.sort();
        assert_eq!(deletes, owned(&["allowed.test", "dropped.test"]));
    }

    #[tokio::test]
    async fn writes_nothing_on_a_dry_run() {
        let store: MemoryStore = store();
        let cache_dir: tempfile::TempDir = tempfile::tempdir().expect("a cache dir");
        let plan: SpamEmailDomainSyncPlan =
            sync_spam_email_domains(&store, &prosopo_logger::get_logger(prosopo_logger::LogLevel::Error, "spam-sync"), &options(true, &cache_dir), &ListFetcher).await.expect("a sync");
        assert!(store.written.lock().expect("the store lock").is_empty());
        assert_eq!(plan.changes.deletes.len(), 2);
    }
}
