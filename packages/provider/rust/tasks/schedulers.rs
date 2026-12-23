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

//! The schedulers (src/schedulers) and the jobs they run: records sent to the central
//! database (`storeCommitmentsExternal`), the site list pulled from the client database
//! (`getClientList`), and the spam email domain lists fetched (`updateSpamEmailDomains`). A
//! job runs only under its lease (`runUnderScheduledTaskLease`).

use crate::tasks::cron::CronTime;
use bson::{doc, Bson, DateTime, Document};
use prosopo_common::{ErrorClass, ErrorOptions, ErrorSource, ProsopoError};
use prosopo_database::captcha::{CaptchaBatch, CaptchaDatabase};
use prosopo_database::client::ClientDatabase;
use crate::tasks::spam_sync::{sync_spam_email_domains, SpamEmailDomainSyncPlan, SpamSyncError, UpdateSpamEmailDomainsOptions};
use prosopo_database::provider::ProviderDatabase;
use prosopo_database::{MongoConnectionTimeouts, MongoDatabase};
use prosopo_logger::{LogRecord, Logger};
use prosopo_types::client::{ScheduledTaskNames, ScheduledTaskStatus};
use prosopo_types_database::scheduled_task::ScheduledTaskResult;
use prosopo_util::{HttpCacheFileFetcher, ReqwestHttpClient};
use prosopo_database::challenges::Interactive;
use crate::tasks::scheduled_task_lease::{run_under_scheduled_task_lease, AbortSignal, LeaseStore, SCHEDULED_TASK_LEASE_TTL_MS, SCHEDULED_TASK_MAX_RUN_MS};
use serde_json::json;
use std::future::Future;
use std::sync::Arc;
use std::time::Duration;

const BATCH_SIZE: f64 = 1000.0;

/// `new Error(message)`.
fn plain_error(message: impl Into<String>) -> ProsopoError {
    ProsopoError::new(ErrorClass::Prosopo, ErrorSource::message(message), ErrorOptions { name: Some("Error".to_string()), silent: true, ..ErrorOptions::default() })
}

/// `String(error)`: its name and message.
fn js_string(error: &ProsopoError) -> String {
    format!("{}: {}", error.error_type(), error.message())
}

/// `new Date(millis).toDateString()`, in UTC.
fn date_string(millis: i64) -> String {
    const DAYS: [&str; 7] = ["Thu", "Fri", "Sat", "Sun", "Mon", "Tue", "Wed"];
    const MONTHS: [&str; 12] = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    let iso: String = prosopo_logger::iso_timestamp(millis);
    let month: usize = iso[5..7].parse::<usize>().unwrap_or(1);
    let weekday: usize = millis.div_euclid(86_400_000).rem_euclid(7) as usize;
    format!("{} {} {} {}", DAYS[weekday], MONTHS[month - 1], &iso[8..10], &iso[0..4])
}
const CLIENT_LIST_WINDOW_MS: i64 = 10 * 60 * 1000;
/// `INTERACTIVE_RESYNC_WINDOW_MS`: how far back the interactive records are re-sent.
const INTERACTIVE_RESYNC_WINDOW_MS: i64 = 48 * 60 * 60 * 1000;

fn task_result(data: Option<Document>, error: Option<String>) -> ScheduledTaskResult {
    ScheduledTaskResult { data: data.map(Bson::Document), error: error.map(Bson::String) }
}

/// `isRecordUpdated`: changed since it was last stored, within the clock skew two nodes may
/// have, or never stamped either way.
fn is_record_updated(record: &Document) -> bool {
    match (record.get_datetime("lastUpdatedTimestamp").ok(), record.get_datetime("storedAtTimestamp").ok()) {
        (Some(updated), Some(stored)) => updated.timestamp_millis() as f64 > stored.timestamp_millis() as f64 - prosopo_util_crypto::CLOCK_SKEW_LEEWAY_SECONDS * 1000.0,
        _ => true,
    }
}

/// `processBatchesWithCursor`: batches read after the previous batch's last `_id`, until one
/// comes back short (the tail, which the next sweep picks up) or the run is told to stop.
async fn process_batches<Fetch, FetchFuture, Process, ProcessFuture>(fetch: Fetch, mut process: Process, signal: Option<&AbortSignal>) -> Result<(), ProsopoError>
where
    Fetch: Fn(Option<Bson>) -> FetchFuture,
    FetchFuture: Future<Output = Result<Vec<Document>, ProsopoError>>,
    Process: FnMut(Vec<Document>) -> ProcessFuture,
    ProcessFuture: Future<Output = Result<(), ProsopoError>>,
{
    let mut after: Option<Bson> = None;
    loop {
        if let Some(reason) = signal.filter(|signal| signal.aborted()).map(|signal| signal.reason().unwrap_or_default()) {
            return Err(plain_error(reason));
        }
        let batch: Vec<Document> = fetch(after.clone()).await?;
        if batch.is_empty() {
            return Ok(());
        }
        let short: bool = (batch.len() as f64) < BATCH_SIZE;
        let last: Option<Bson> = batch.last().and_then(|row| row.get("_id")).cloned();
        process(batch).await?;
        match last {
            Some(last) if !short => after = Some(last),
            _ => return Ok(()),
        }
    }
}

fn keys(batch: &[Document], key: &str) -> Vec<String> {
    batch.iter().filter_map(|record| record.get_str(key).ok().map(str::to_string)).collect()
}

/// The records a sweep sends: those changed since they were stored, when an earlier sweep
/// completed, else all.
fn changed(batch: Vec<Document>, filter: bool) -> Vec<Document> {
    if filter {
        batch.into_iter().filter(is_record_updated).collect()
    } else {
        batch
    }
}

/// One phase of the sweep: the unstored records of one kind, in batches, sent to the central
/// database and marked stored as of the sweep's start. The number sent.
async fn sweep_phase<Fetch, FetchFuture, Send_, SendFuture, Mark, MarkFuture>(fetch: Fetch, send: Send_, mark: Mark, only_changed: bool, keep: fn(&Document) -> bool, signal: Option<&AbortSignal>) -> Result<i64, ProsopoError>
where
    Fetch: Fn(Option<Bson>) -> FetchFuture,
    FetchFuture: Future<Output = Result<Vec<Document>, ProsopoError>>,
    Send_: Fn(Vec<Document>) -> SendFuture,
    SendFuture: Future<Output = Result<(), ProsopoError>>,
    Mark: Fn(Vec<Document>) -> MarkFuture,
    MarkFuture: Future<Output = Result<(), ProsopoError>>,
{
    let mut processed: i64 = 0;
    process_batches(
        fetch,
        |batch| {
            let batch: Vec<Document> = changed(batch, only_changed).into_iter().filter(keep).collect();
            processed += batch.len() as i64;
            let (send, mark) = (&send, &mark);
            async move {
                if !batch.is_empty() {
                    send(batch.clone()).await?;
                    mark(batch).await?;
                }
                Ok(())
            }
        },
        signal,
    )
    .await?;
    Ok(processed)
}

fn any_record(_: &Document) -> bool {
    true
}

fn commitment_with_id(record: &Document) -> bool {
    record.get_str("id").ok() != Some("")
}

/// `storeCommitmentsExternal`: image commitments, PoW records, sessions and (within the last
/// two days) puzzle, icon-order and audio records not yet in the central database, sent there in
/// batches and marked stored as of the sweep's start. A run past its time limit is abandoned:
/// recorded as failed with the reason, and stopped at its next batch.
pub async fn store_commitments_external(db: &Arc<ProviderDatabase>, captcha_uri: Option<&str>, logger: &Logger, signal: Option<&AbortSignal>) -> Result<(), ProsopoError> {
    let Some(uri) = captcha_uri.filter(|uri| !uri.is_empty()) else {
        logger.info(|| LogRecord::msg("Mongo env not set"));
        return Ok(());
    };
    let last = db.get_last_scheduled_task_status(ScheduledTaskNames::StoreCommitmentsExternal, Some(ScheduledTaskStatus::Completed)).await.map_err(crate::legacy_bridge::legacy)?;
    let task_id = db.create_scheduled_task_status(ScheduledTaskNames::StoreCommitmentsExternal, ScheduledTaskStatus::Running).await.map_err(crate::legacy_bridge::legacy)?;
    if let Some(signal) = signal {
        let (abandon_db, abandon_log) = (db.clone(), logger.clone());
        signal.on_abort(move |reason: String| {
            abandon_log.error(|| LogRecord::msg("Abandoning the external captcha storage sweep").with_err(json!({ "message": reason })));
            tokio::spawn(async move {
                if let Err(error) = abandon_db.update_scheduled_task_status(task_id, ScheduledTaskStatus::Failed, Some(&task_result(None, Some(reason)))).await {
                    abandon_log.error(|| LogRecord::msg("Failed to record an abandoned sweep as failed").with_err(error.to_json()));
                }
            });
        });
    }
    let only_changed: bool = last.as_ref().is_some_and(|task| task.updated.is_some());
    let captcha_db: Option<CaptchaDatabase> = MongoDatabase::new(uri, None, None, Some(logger.clone()), MongoConnectionTimeouts::default())
        .ok()
        .map(|mongo| CaptchaDatabase::new(mongo, db.shared_source(), logger.clone()));
    let db: &ProviderDatabase = db;
    let sweep = async {
        let captcha_db: &CaptchaDatabase = captcha_db.as_ref().ok_or_else(|| plain_error("Invalid scheme, expected connection string to start with \"mongodb://\" or \"mongodb+srv://\""))?;
        let swept_at: DateTime = db.source().now();
        let save = |batch: CaptchaBatch| async move { captcha_db.save_captchas(&batch).await.map_err(crate::legacy_bridge::legacy) };
        let commitments: i64 = sweep_phase(
            |after| async move { db.get_unstored_dapp_user_commitments(Some(BATCH_SIZE), after.as_ref()).await.map_err(crate::legacy_bridge::legacy) },
            |batch| save(CaptchaBatch { commitments: batch, ..CaptchaBatch::default() }),
            |batch| async move { db.mark_dapp_user_commitments_stored(&keys(&batch, "id"), Some(swept_at)).await.map_err(crate::legacy_bridge::legacy) },
            only_changed,
            commitment_with_id,
            signal,
        )
        .await?;
        let pow: i64 = sweep_phase(
            |after| async move { db.get_unstored_dapp_user_pow_commitments(Some(BATCH_SIZE), after.as_ref()).await.map_err(crate::legacy_bridge::legacy) },
            |batch| save(CaptchaBatch { pow: batch, ..CaptchaBatch::default() }),
            |batch| async move { db.mark_dapp_user_pow_commitments_stored(&keys(&batch, "challenge"), Some(swept_at)).await.map_err(crate::legacy_bridge::legacy) },
            only_changed,
            any_record,
            signal,
        )
        .await?;
        let sessions: i64 = sweep_phase(
            |after| async move { db.get_unstored_session_records(Some(BATCH_SIZE), after.as_ref()).await.map_err(crate::legacy_bridge::legacy) },
            |batch| save(CaptchaBatch { sessions: batch, ..CaptchaBatch::default() }),
            |batch| async move { db.mark_session_records_stored(&keys(&batch, "sessionId"), Some(swept_at)).await.map_err(crate::legacy_bridge::legacy) },
            only_changed,
            any_record,
            signal,
        )
        .await?;
        let since: DateTime = DateTime::from_millis(swept_at.timestamp_millis() - INTERACTIVE_RESYNC_WINDOW_MS);
        let mut interactive: Vec<i64> = Vec::new();
        for kind in [Interactive::Puzzle, Interactive::IconOrder, Interactive::Audio] {
            interactive.push(
                sweep_phase(
                    |after| async move { db.get_unstored_interactive_captcha_records(kind, Some(BATCH_SIZE), after.as_ref(), Some(since)).await.map_err(crate::legacy_bridge::legacy) },
                    |batch| {
                        save(match kind {
                            Interactive::Puzzle => CaptchaBatch { puzzle: batch, ..CaptchaBatch::default() },
                            Interactive::IconOrder => CaptchaBatch { icon_order: batch, ..CaptchaBatch::default() },
                            Interactive::Audio => CaptchaBatch { audio: batch, ..CaptchaBatch::default() },
                        })
                    },
                    |batch| async move { db.mark_interactive_captcha_records_stored(kind, &keys(&batch, "challenge"), Some(swept_at)).await.map_err(crate::legacy_bridge::legacy) },
                    only_changed,
                    any_record,
                    signal,
                )
                .await?,
            );
        }
        Ok::<Document, ProsopoError>(doc! {
            "processedSessionRecords": sessions,
            "processedCommitments": commitments,
            "processedPowRecords": pow,
            "processedPuzzleRecords": interactive[0],
            "processedIconOrderRecords": interactive[1],
            "processedAudioRecords": interactive[2],
        })
    };
    let outcome = sweep.await;
    if let Some(signal) = signal {
        signal.clear_on_abort();
    }
    match outcome {
        Ok(data) => {
            db.update_scheduled_task_status(task_id, ScheduledTaskStatus::Completed, Some(&task_result(Some(data), None))).await.map_err(crate::legacy_bridge::legacy)?;
            if let Some(captcha_db) = &captcha_db {
                captcha_db.close().await;
            }
        }
        Err(_) if signal.is_some_and(AbortSignal::aborted) => {
            if let Some(captcha_db) = &captcha_db {
                captcha_db.close().await;
            }
        }
        Err(error) => {
            logger.error(|| LogRecord::msg("Error processing client tasks").with_err(error.message().to_string()));
            if let Some(captcha_db) = &captcha_db {
                captcha_db.close().await;
            }
            db.update_scheduled_task_status(task_id, ScheduledTaskStatus::Failed, Some(&task_result(None, Some(js_string(&error))))).await.map_err(crate::legacy_bridge::legacy)?;
        }
    }
    Ok(())
}

/// `getClientList`: the sites the client database changed since ten minutes before the last
/// completed pull (everything, the first time), stored as client records, and the sites it no
/// longer serves (disabled accounts, deleted sites) removed.
pub async fn get_client_list(db: &ProviderDatabase, client_uri: Option<&str>, logger: &Logger) -> Result<(), ProsopoError> {
    let Some(uri) = client_uri.filter(|uri| !uri.is_empty()) else {
        logger.info(|| LogRecord::msg("Mongo env not set"));
        return Ok(());
    };
    let last = db.get_last_scheduled_task_status(ScheduledTaskNames::GetClientList, Some(ScheduledTaskStatus::Completed)).await.map_err(crate::legacy_bridge::legacy)?;
    let task_id = db.create_scheduled_task_status(ScheduledTaskNames::GetClientList, ScheduledTaskStatus::Running).await.map_err(crate::legacy_bridge::legacy)?;
    let pull = async {
        let mongo: MongoDatabase =
            MongoDatabase::new(uri, None, None, Some(logger.clone()), MongoConnectionTimeouts::default()).map_err(|error| plain_error(error.to_string()))?;
        let client_db: ClientDatabase = ClientDatabase::new(mongo, db.shared_source(), logger.clone());
        let since: i64 = last.as_ref().and_then(|task| task.updated).map_or(0, |updated| (updated.timestamp_millis() - CLIENT_LIST_WINDOW_MS).max(0));
        logger.info(|| LogRecord::msg(format!("Getting updated client records since {}", date_string(since))));
        let records = client_db.get_updated_clients(since as f64).await.map_err(crate::legacy_bridge::legacy)?;
        db.update_client_records(&records).await.map_err(crate::legacy_bridge::legacy)?;
        let revoked: Vec<String> = client_db.get_revoked_site_keys().await.map_err(crate::legacy_bridge::legacy)?;
        db.remove_client_records(&revoked).await.map_err(crate::legacy_bridge::legacy)?;
        Ok::<(usize, usize), ProsopoError>((records.len(), revoked.len()))
    };
    match pull.await {
        Ok((count, revoked)) => {
            let data: Document = doc! { "clientRecords": count as i64, "revokedClientRecords": revoked as i64 };
            db.update_scheduled_task_status(task_id, ScheduledTaskStatus::Completed, Some(&task_result(Some(data), None))).await.map_err(crate::legacy_bridge::legacy)?;
        }
        Err(error) => {
            logger.error(|| {
                LogRecord::msg("Error getting client list").with_err(json!({ "code": "DB_QUERY_FAILED", "errorId": "DB_QUERY_FAILED:PROV-51", "message": "Unknown database error", "cause": error.message() }))
            });
            db.update_scheduled_task_status(task_id, ScheduledTaskStatus::Failed, Some(&task_result(None, Some(js_string(&error))))).await.map_err(crate::legacy_bridge::legacy)?;
        }
    }
    Ok(())
}

/// `updateSpamEmailDomains`: the sync, recorded as a scheduled task unless it is a dry run.
pub async fn update_spam_email_domains(db: &ProviderDatabase, logger: &Logger, options: &UpdateSpamEmailDomainsOptions) -> Result<SpamEmailDomainSyncPlan, ProsopoError> {
    let task_id = match options.dry_run {
        true => None,
        false => Some(db.create_scheduled_task_status(ScheduledTaskNames::UpdateSpamEmailDomains, ScheduledTaskStatus::Running).await.map_err(crate::legacy_bridge::legacy)?),
    };
    let fetcher = HttpCacheFileFetcher::new(ReqwestHttpClient::new(prosopo_util::http_client()));
    let options: UpdateSpamEmailDomainsOptions = UpdateSpamEmailDomainsOptions { now: Some(options.now.unwrap_or_else(|| db.source().now())), ..options.clone() };
    match sync_spam_email_domains(db, logger, &options, &fetcher).await {
        Ok(plan) => {
            if let Some(task_id) = task_id {
                let data: Document = bson::serialize_to_document(&plan.summary()).map_err(|error| plain_error(error.to_string()))?;
                db.update_scheduled_task_status(task_id, ScheduledTaskStatus::Completed, Some(&task_result(Some(data), None))).await.map_err(crate::legacy_bridge::legacy)?;
            }
            Ok(plan)
        }
        Err(error) => {
            let message: String = error.message();
            logger.error(|| LogRecord::msg("Error updating spam email domains.").with_err(message.clone()));
            if let Some(task_id) = task_id {
                db.update_scheduled_task_status(task_id, ScheduledTaskStatus::Failed, Some(&task_result(None, Some(message.clone())))).await.map_err(crate::legacy_bridge::legacy)?;
            }
            Err(match error {
                SpamSyncError::Store(error) => crate::legacy_bridge::legacy(error),
                SpamSyncError::Download(message) => plain_error(message),
            })
        }
    }
}

/// A scheduler: the job run at each firing time of `schedule` (`new CronJob(schedule, tick)`),
/// a tick not awaited by the next, each run under the task's lease.
pub fn start_scheduler<Job, JobFuture>(name: ScheduledTaskNames, schedule: &str, db: Arc<ProviderDatabase>, logger: Logger, job: Job) -> Result<tokio::task::JoinHandle<()>, ProsopoError>
where
    Job: Fn(AbortSignal) -> JobFuture + Send + Sync + 'static,
    JobFuture: Future<Output = ()> + Send + 'static,
{
    let time: CronTime = CronTime::parse(schedule).map_err(|error| plain_error(error.0))?;
    let job: Arc<Job> = Arc::new(job);
    Ok(tokio::spawn(async move {
        loop {
            let now: i64 = db.source().now().timestamp_millis();
            let next: i64 = match time.next_date_from(now, now) {
                Ok(next) => next,
                Err(error) => {
                    logger.error(|| LogRecord::msg("Scheduler stopped").with_err(error.0).with_data(json!({ "task": name.as_str() })));
                    return;
                }
            };
            tokio::time::sleep(Duration::from_millis(u64::try_from(next - now).unwrap_or(0))).await;
            let (db, logger, job) = (db.clone(), logger.clone(), job.clone());
            tokio::spawn(async move {
                let store: Arc<dyn LeaseStore> = db;
                let ran = run_under_scheduled_task_lease(store, &logger, name, move |signal| job(signal), SCHEDULED_TASK_LEASE_TTL_MS, SCHEDULED_TASK_MAX_RUN_MS).await;
                if let Err(error) = ran {
                    logger.error(|| LogRecord::msg(format!("{} lease could not be taken", name.as_str())).with_err(error.to_json()));
                }
            });
        }
    }))
}
