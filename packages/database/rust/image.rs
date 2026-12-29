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

//! The image captcha records: commitments, the user's solutions and pending requests
//! (provider.ts).

use crate::captcha::StoredKind;
use crate::challenges::{is_blocking, Coords};
use crate::streamer::{DeferredSend, MarkStored};
use crate::operation::{Operation, Reply, UpdateStatement};
use crate::errors::{db_error, mongoose, raw, ErrorCode, ErrorRecord, Thrown};
use crate::provider::{collections, decode, ProviderDatabase};
use crate::records::{
    coords_bson, CommitmentRecord, CompositeIpAddress, PendingImageCaptchaRequest, ServedImageCaptcha, StoredResult,
    UserCommitment, UserSolutionRecord,
};
use bson::{doc, Bson, DateTime, Document};
use prosopo_types::api_types::CaptchaSolution;
use prosopo_types::captcha_type::CaptchaType;
use prosopo_types::datasets::CaptchaStatus;
use prosopo_types_database::number::js_number;
use prosopo_types_database::provider::{USER_COMMITMENT_RECORD, USER_SOLUTION_RECORD};
use prosopo_types_database::update::{cast_update, UpdateMethod};
use prosopo_util_crypto::u8a::is_hex;

/// `DAPP_USER_COMMITMENT_PROJECTION`: every field the image verify path reads.
fn commitment_projection() -> Document {
    [
        "id",
        "result",
        "serverChecked",
        "requestedAtTimestamp",
        "submittedAtTimestamp",
        "verifiedAtTimestamp",
        "failedAtTimestamp",
        "ipAddress",
        "sessionId",
        "userAccount",
        "dappAccount",
        "headers",
        "ipInfo",
        "behavioralDataPacked",
        "input",
        "deviceCapability",
        "coords",
        "clientMetaData",
        "ja4",
    ]
    .iter()
    .map(|field| (field.to_string(), Bson::Int32(1)))
    .collect()
}

/// `StorePendingImageCommitmentArgs`.
#[derive(Clone, Copy, Debug)]
pub struct StorePendingImageCommitment<'a> {
    pub user_account: &'a str,
    pub dapp_account: &'a str,
    pub request_hash: &'a str,
    pub salt: &'a str,
    pub deadline_timestamp: DateTime,
    pub requested_at_timestamp: DateTime,
    pub ip_address: &'a CompositeIpAddress,
    pub threshold: f64,
    pub session_id: Option<&'a str>,
    pub ip_info: Option<&'a Bson>,
    pub served_captchas: Option<&'a [ServedImageCaptcha]>,
}

/// A JS `undefined` in a pipeline update: the driver writes it as `null`.
fn undefined_to_null(document: Document) -> Document {
    document
        .into_iter()
        .map(|(key, value)| match value {
            Bson::Undefined => (key, Bson::Null),
            other => (key, other),
        })
        .collect()
}

impl ProviderDatabase {
    fn invalid_request_hash(&self, site: u32, func: &str, request_hash: &str) -> Thrown {
        db_error(ErrorCode::InvalidData, site, "Invalid hash")
            .with_context(ErrorRecord::new().with("failedFuncName", func).with("requestHash", request_hash))
            .into()
    }

    /// `storeUserImageCaptchaSolution`: with solutions, the commitment upserted by id and each
    /// solution upserted by commitment and captcha. Without any, nothing is stored.
    pub async fn store_user_image_captcha_solution(&self, captchas: &[CaptchaSolution], commit: &UserCommitment) -> Result<(), Thrown> {
        self.store_user_image_captcha_solution_held(captchas, commit).await.map(DeferredSend::send)
    }

    /// [`Self::store_user_image_captcha_solution`], its central copy held back until the caller
    /// releases it. The TS's copy reaches mongo1, and the record is marked stored, only after the
    /// solution route has written its verdict (the mongo1 round trip and mongoose's cast of the
    /// whole record outlast the route's few local reads), so the route releases it once the
    /// verdict is written.
    pub async fn store_user_image_captcha_solution_held(&self, captchas: &[CaptchaSolution], commit: &UserCommitment) -> Result<DeferredSend, Thrown> {
        if captchas.is_empty() {
            return Ok(DeferredSend::none());
        }
        let mut record: UserCommitment = commit.clone();
        record.last_updated_timestamp = Some(self.source().now());
        let commitment: UpdateStatement = self
            .statement(
                &USER_COMMITMENT_RECORD,
                UpdateMethod::UpdateOne,
                doc! { "id": commit.id.as_str() },
                doc! { "$set": record.to_document() },
                true,
            )
            .map_err(raw)?;
        self.run(Operation::update(collections::COMMITMENT, vec![commitment])).await?;
        let mut statements: Vec<UpdateStatement> = Vec::new();
        for captcha in captchas {
            statements.push(
                self.statement(
                    &USER_SOLUTION_RECORD,
                    UpdateMethod::BulkWriteUpdateOne,
                    doc! { "commitmentId": commit.id.as_str(), "captchaId": captcha.captcha_id.as_str() },
                    doc! { "$set": {
                        "captchaId": captcha.captcha_id.as_str(),
                        "captchaContentId": captcha.captcha_content_id.as_str(),
                        "salt": captcha.salt.as_str(),
                        "solution": captcha.solution.clone(),
                        "commitmentId": commit.id.as_str(),
                        "processed": false,
                    } },
                    true,
                )
                .map_err(raw)?,
            );
        }
        self.run(Operation::update(collections::USER_SOLUTION, statements)).await?;
        let mark_stored: MarkStored =
            self.mark_stored_callback(collections::COMMITMENT, &USER_COMMITMENT_RECORD, doc! { "id": commit.id.as_str() }, false, false);
        Ok(self.deferred_stream_record(StoredKind::Commitment, record.to_document(), mark_stored))
    }

    /// `getCheckedDappUserCommitments`: every server-checked commitment, as stored.
    pub async fn get_checked_dapp_user_commitments(&self) -> Result<Vec<Document>, Thrown> {
        let filter: Document = self.filter(&USER_COMMITMENT_RECORD, doc! { "serverChecked": true });
        self.find(Operation::find(collections::COMMITMENT, filter)).await
    }

    /// `getUnstoredDappUserCommitments`.
    pub async fn get_unstored_dapp_user_commitments(&self, limit: Option<f64>, after_id: Option<&Bson>) -> Result<Vec<Document>, Thrown> {
        self.unstored(collections::COMMITMENT, &USER_COMMITMENT_RECORD, limit.unwrap_or(1000.0), after_id).await
    }

    /// `markDappUserCommitmentsStored`.
    pub async fn mark_dapp_user_commitments_stored(&self, ids: &[String], as_of: Option<DateTime>) -> Result<(), Thrown> {
        self.mark_stored(collections::COMMITMENT, &USER_COMMITMENT_RECORD, "id", ids, as_of).await
    }

    /// `markDappUserCommitmentsChecked`: the number this call newly marked.
    pub async fn mark_dapp_user_commitments_checked(&self, ids: &[String]) -> Result<u64, Thrown> {
        let timestamp: DateTime = self.source().now();
        let filter: Document =
            self.filter(&USER_COMMITMENT_RECORD, doc! { "id": { "$in": ids }, "serverChecked": { "$ne": true } });
        let statement: UpdateStatement = UpdateStatement::pipeline(
            filter,
            vec![doc! { "$set": {
                "serverChecked": true,
                "lastUpdatedTimestamp": timestamp,
                "pendingStage": true,
                "verifiedAtTimestamp": { "$ifNull": ["$verifiedAtTimestamp", timestamp] },
            } }],
        )
        .many();
        match self.run(Operation::update(collections::COMMITMENT, vec![statement])).await? {
            Reply::Update { modified, .. } => Ok(modified),
            _ => Ok(0),
        }
    }

    /// `updateDappUserCommitment`: a plain `$set` (cast, so an IP half becomes a Decimal128),
    /// unless the update sets a flag whose time is kept from the first time it was set, which
    /// takes a pipeline update (not cast).
    pub async fn update_dapp_user_commitment(&self, id: &str, updates: &Document) -> Result<(), Thrown> {
        let timestamp: DateTime = self.source().now();
        let mut base: Document = updates.clone();
        base.insert("lastUpdatedTimestamp", timestamp);
        base.insert("pendingStage", true);
        let mut expressions: Document = Document::new();
        let first = |field: &str| doc! { "$ifNull": [format!("${field}"), timestamp] };
        if updates.get_bool("userSubmitted").ok() == Some(true) {
            expressions.insert("submittedAtTimestamp", first("submittedAtTimestamp"));
        }
        if updates.get_bool("serverChecked").ok() == Some(true) {
            expressions.insert("verifiedAtTimestamp", first("verifiedAtTimestamp"));
        }
        let disapproved: bool = updates.get_document("result").ok().and_then(|result| result.get_str("status").ok())
            == Some(CaptchaStatus::Disapproved.as_str());
        if disapproved {
            expressions.insert("failedAtTimestamp", first("failedAtTimestamp"));
        }
        let statement: UpdateStatement = if expressions.is_empty() {
            self.statement(&USER_COMMITMENT_RECORD, UpdateMethod::UpdateOne, doc! { "id": id }, doc! { "$set": base }, false)
                .map_err(raw)?
        } else {
            base.extend(expressions);
            let filter: Document = self.filter(&USER_COMMITMENT_RECORD, doc! { "id": id });
            UpdateStatement::pipeline(filter, vec![doc! { "$set": undefined_to_null(base) }])
        };
        self.run(Operation::update(collections::COMMITMENT, vec![statement])).await?;
        Ok(())
    }

    /// `getAllDappUserSolutions`.
    pub async fn get_all_dapp_user_solutions(&self, captcha_ids: &[String]) -> Result<Vec<UserSolutionRecord>, Thrown> {
        let filter: Document = self.filter(&USER_SOLUTION_RECORD, doc! { "captchaId": { "$in": captcha_ids } });
        let documents: Vec<Document> = self.find(Operation::find(collections::USER_SOLUTION, filter)).await?;
        Ok(documents.into_iter().filter_map(decode).collect())
    }

    /// `getDappUserSolutionById`.
    pub async fn get_dapp_user_solution_by_id(&self, commitment_id: &str) -> Result<UserSolutionRecord, Thrown> {
        let filter: Document = self.filter(&USER_SOLUTION_RECORD, doc! { "commitmentId": commitment_id });
        let found: Option<Document> = self
            .find(Operation::find(collections::USER_SOLUTION, filter).with_projection(doc! { "_id": 0 }).with_limit(1))
            .await?
            .into_iter()
            .next();
        found.and_then(decode).ok_or_else(|| {
            db_error(ErrorCode::DbQueryFailed, 45, "Failed to get solution")
                .with_context(ErrorRecord::new().with("failedFuncName", "getCaptchaById").with("commitmentId", commitment_id))
                .into()
        })
    }

    /// `getDappUserCommitmentById`.
    pub async fn get_dapp_user_commitment_by_id(&self, id: &str) -> Result<Option<CommitmentRecord>, Thrown> {
        let filter: Document = self.filter(&USER_COMMITMENT_RECORD, doc! { "id": id });
        let found: Option<Document> = self
            .find(Operation::find(collections::COMMITMENT, filter).with_projection(commitment_projection()).with_limit(1))
            .await?
            .into_iter()
            .next();
        Ok(found.and_then(decode))
    }

    /// `getDappUserCommitmentById` as the verify path reads it: the record and its document.
    pub async fn get_dapp_user_commitment_for_verify(&self, id: &str) -> Result<Option<(CommitmentRecord, Document)>, Thrown> {
        let filter: Document = self.filter(&USER_COMMITMENT_RECORD, doc! { "id": id });
        let read: Operation = Operation::find(collections::COMMITMENT, filter).with_projection(commitment_projection()).with_limit(1);
        let found: Option<Document> = self.find(read).await?.into_iter().next();
        Ok(found.and_then(|document| decode(document.clone()).map(|record| (record, document))))
    }

    /// `getDappUserCommitmentByAccount`: newest first.
    pub async fn get_dapp_user_commitment_by_account(&self, user_account: &str, dapp_account: &str) -> Result<Vec<CommitmentRecord>, Thrown> {
        let filter: Document =
            self.filter(&USER_COMMITMENT_RECORD, doc! { "userAccount": user_account, "dappAccount": dapp_account });
        let documents: Vec<Document> = self
            .find(
                Operation::find(collections::COMMITMENT, filter)
                    .with_projection(commitment_projection())
                    .with_sort(doc! { "_id": -1 }),
            )
            .await?;
        Ok(documents.into_iter().filter_map(decode).collect())
    }

    /// Approve (`DBSE-46`) or disapprove (`DBSE-47`); both say `Failed to approve solution`.
    async fn set_commitment_result(&self, site: u32, id: &str, result: StoredResult, coords: Option<&Coords>) -> Result<(), Thrown> {
        let mut update: Document = doc! {
            "result": result.to_document(),
            "lastUpdatedTimestamp": self.source().now(),
            "pendingStage": true,
            "blocked": is_blocking(CaptchaType::Image, &result),
        };
        if let Some(coords) = coords {
            update.insert("coords", coords_bson(coords));
        }
        let failed = |error: Thrown| -> Thrown {
            db_error(ErrorCode::DbQueryFailed, site, "Failed to approve solution")
                .with_cause(error)
                .with_context(ErrorRecord::new().with("commitmentId", id))
                .into()
        };
        let mut ids = crate::source::SourceIds(self.source());
        let query: Document = self.filter(&USER_COMMITMENT_RECORD, doc! { "id": id });
        let cast: Document = cast_update(&USER_COMMITMENT_RECORD, UpdateMethod::FindOneAndUpdate, &doc! { "$set": update }, &query, false, &mut ids)
            .map_err(|error| failed(mongoose(error, &USER_COMMITMENT_RECORD)))?;
        self.run(Operation::FindAndModify {
            collection: collections::COMMITMENT.to_string(),
            query,
            update: cast,
            upsert: Some(false),
        })
        .await
        .map_err(failed)?;
        let read: Operation =
            Operation::find(collections::COMMITMENT, self.filter(&USER_COMMITMENT_RECORD, doc! { "id": id })).with_limit(1);
        let mark_stored: MarkStored = self.mark_stored_callback(collections::COMMITMENT, &USER_COMMITMENT_RECORD, doc! { "id": id }, true, true);
        self.stream_update(StoredKind::Commitment, id, read, mark_stored);
        Ok(())
    }

    /// `approveDappUserCommitment`.
    pub async fn approve_dapp_user_commitment(&self, id: &str, coords: Option<&Coords>) -> Result<(), Thrown> {
        self.set_commitment_result(46, id, StoredResult::new(CaptchaStatus::Approved, None), coords).await
    }

    /// `disapproveDappUserCommitment`.
    pub async fn disapprove_dapp_user_commitment(&self, id: &str, reason: Option<&str>, coords: Option<&Coords>) -> Result<(), Thrown> {
        self.set_commitment_result(47, id, StoredResult::new(CaptchaStatus::Disapproved, reason), coords).await
    }

    /// `flagProcessedDappUserSolutions`.
    pub async fn flag_processed_dapp_user_solutions(&self, captcha_ids: &[String]) -> Result<(), Thrown> {
        let failed = |error: Thrown| -> Thrown {
            db_error(ErrorCode::DbQueryFailed, 48, "Failed to flag solution as processed")
                .with_cause(error)
                .with_context(ErrorRecord::new().with("captchaIds", captcha_ids.to_vec()))
                .into()
        };
        let statement: UpdateStatement = self
            .statement(
                &USER_SOLUTION_RECORD,
                UpdateMethod::UpdateMany,
                doc! { "captchaId": { "$in": captcha_ids } },
                doc! { "$set": { "processed": true } },
                false,
            )
            .map_err(|error| failed(raw(error)))?
            .no_upsert();
        self.run(Operation::update(collections::USER_SOLUTION, vec![statement])).await.map_err(failed)?;
        Ok(())
    }

    /// `storePendingImageCommitment`: a placeholder commitment keyed by the request hash, with
    /// empty values for the fields the schema requires and a pending request lacks.
    pub async fn store_pending_image_commitment(&self, args: &StorePendingImageCommitment<'_>) -> Result<(), Thrown> {
        let StorePendingImageCommitment {
            user_account,
            dapp_account,
            request_hash,
            salt,
            deadline_timestamp,
            requested_at_timestamp,
            ip_address,
            threshold,
            session_id,
            ip_info,
            served_captchas,
        } = *args;
        if !is_hex(request_hash) {
            return Err(self.invalid_request_hash(36, "storePendingImageCommitment", request_hash));
        }
        let mut pending: Document = doc! {
            "userAccount": user_account,
            "pending": true,
            "salt": salt,
            "requestHash": request_hash,
            "deadlineTimestamp": deadline_timestamp,
            "requestedAtTimestamp": requested_at_timestamp,
            "ipAddress": ip_address.to_document(),
            "sessionId": session_id.map(Bson::from).unwrap_or(Bson::Undefined),
            "threshold": js_number(threshold),
            "ipInfo": ip_info.cloned().unwrap_or(Bson::Undefined),
        };
        if let Some(served) = served_captchas {
            pending.insert("servedCaptchas", served.iter().map(|captcha| Bson::Document(captcha.to_document())).collect::<Vec<Bson>>());
        }
        pending.extend(doc! {
            "dappAccount": dapp_account,
            "providerAccount": "",
            "datasetId": "",
            "id": "",
            "result": { "status": CaptchaStatus::Pending.as_str() },
            "headers": {},
            "ja4": "",
            "userSignature": "",
            "userSubmitted": false,
            "serverChecked": false,
        });
        let statement: UpdateStatement = self
            .statement(&USER_COMMITMENT_RECORD, UpdateMethod::UpdateOne, doc! { "requestHash": request_hash }, doc! { "$set": pending }, true)
            .map_err(raw)?;
        self.run(Operation::update(collections::COMMITMENT, vec![statement])).await?;
        Ok(())
    }

    /// `getPendingImageCommitment`.
    pub async fn get_pending_image_commitment(&self, request_hash: &str) -> Result<Option<PendingImageCaptchaRequest>, Thrown> {
        if !is_hex(request_hash) {
            return Err(self.invalid_request_hash(37, "getPendingImageCommitment", request_hash));
        }
        let filter: Document = self.filter(&USER_COMMITMENT_RECORD, doc! { "requestHash": request_hash, "pending": true });
        let found: Option<Document> =
            self.find(Operation::find(collections::COMMITMENT, filter).with_limit(1)).await?.into_iter().next();
        Ok(found.and_then(decode))
    }

    /// `updatePendingImageCommitmentStatus`: true only for the one caller that consumed it.
    pub async fn update_pending_image_commitment_status(&self, request_hash: &str) -> Result<bool, Thrown> {
        if !is_hex(request_hash) {
            return Err(self.invalid_request_hash(39, "updatePendingImageCommitmentStatus", request_hash));
        }
        let statement: UpdateStatement = self
            .statement(
                &USER_COMMITMENT_RECORD,
                UpdateMethod::UpdateOne,
                doc! { "requestHash": request_hash, "pending": true },
                doc! { "$set": { "pending": false } },
                false,
            )
            .map_err(raw)?;
        Ok(matches!(
            self.run(Operation::update(collections::COMMITMENT, vec![statement])).await?,
            Reply::Update { modified, .. } if modified > 0
        ))
    }
}
