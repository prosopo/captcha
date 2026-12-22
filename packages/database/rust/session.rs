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

//! Frictionless sessions (provider.ts).

use crate::captcha::StoredKind;
use crate::operation::{Operation, Reply, UpdateStatement};
use crate::errors::{db_error, mongoose, raw, ErrorCode, ErrorRecord, MongooseMessage, Thrown};
use crate::provider::{collections, decode, ProviderDatabase};
use crate::records::{CompositeIpAddress, StoredResult};
use crate::source::SourceIds;
use crate::streamer::MarkStored;
use bson::{doc, Bson, DateTime, Document};
use prosopo_logger::LogRecord;
use prosopo_types::api_types::ClientMetaData;
use prosopo_types::captcha_type::CaptchaType;
use prosopo_types::client::ModeEnum;
use prosopo_types::stored::SimdReadingsStage;
use prosopo_types_database::document::create;
use prosopo_types_database::projection::session_projection;
use prosopo_types_database::provider::SESSION_RECORD;
use prosopo_types_database::update::{cast_update, UpdateMethod};
use serde::{Deserialize, Serialize};

/// Declares a record whose optional fields are left out when absent, as the TS leaves out an
/// `undefined` property.
macro_rules! record {
    (
        $(#[$meta:meta])*
        pub struct $name:ident {
            $(pub $field:ident: $kind:ty,)*
            optional {
                $(pub $optional:ident: $optional_kind:ty,)*
            }
        }
    ) => {
        $(#[$meta])*
        #[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
        #[serde(rename_all = "camelCase")]
        pub struct $name {
            $(pub $field: $kind,)*
            $(
                #[serde(default, skip_serializing_if = "Option::is_none")]
                pub $optional: Option<$optional_kind>,
            )*
        }
    };
}

record! {
    /// `ScoreComponents`.
    pub struct ScoreComponents {
        pub base_score: f64,
        optional {
            pub l_score: f64,
            pub timeout: f64,
            pub access_policy: f64,
            pub unverified_host: f64,
            pub web_view: f64,
            pub triggered_detectors: Vec<f64>,
            pub shadow_dom_penalty: bool,
            pub dns_asymmetry: f64,
            pub ip_detector_risk: f64,
        }
    }
}

record! {
    /// A session's `dnsEvent`.
    pub struct DnsEvent {
        pub received_at: DateTime,
        optional {
            pub resolver_ip: String,
            pub peer_ip: String,
            pub path_valid: bool,
            pub asset_seen: bool,
        }
    }
}

record! {
    /// `Session`. The fields mongoose stores as `Mixed` keep the key order they were given, so
    /// they are held as BSON.
    pub struct Session {
        pub session_id: String,
        pub created_at: DateTime,
        pub token: String,
        pub score: f64,
        pub threshold: f64,
        pub score_components: ScoreComponents,
        pub ip_address: CompositeIpAddress,
        pub captcha_type: CaptchaType,
        pub web_view: bool,
        pub i_frame: bool,
        pub decrypted_head_hash: String,
        optional {
            pub fingerprint_summary: Bson,
            pub webrtc: Bson,
            pub mode: ModeEnum,
            pub solved_images_count: f64,
            pub pow_difficulty: f64,
            pub challenge_params: Bson,
            pub puzzle_tolerance: f64,
            pub puzzle: Bson,
            pub icon_order_tolerance: f64,
            pub icon_order: Bson,
            pub puzzle_level: f64,
            pub stored_at_timestamp: DateTime,
            pub last_updated_timestamp: DateTime,
            pub pending_stage: bool,
            pub deleted: bool,
            pub user_sitekey_ip_hash: String,
            pub is_escalation: bool,
            pub origin_session_id: String,
            pub escalation_depth: f64,
            pub solve_device: Bson,
            pub refresh_of: String,
            pub retry_of: String,
            pub refresh_count: f64,
            pub refreshed_after_ms: f64,
            pub bundle_id: String,
            pub site_key: String,
            pub current_url: String,
            pub iframe_url: String,
            pub is_protect: bool,
            pub reason: String,
            pub blocked: bool,
            pub rule_hash: String,
            pub rule_type: Vec<String>,
            pub rule_description: String,
            pub matched_rule: Bson,
            pub shadow_rules: Vec<String>,
            pub ip_info: Bson,
            pub headers: Document,
            pub result: StoredResult,
            pub user_submitted: bool,
            pub server_checked: bool,
            pub agent: bool,
            pub web_bot_auth_agent: String,
            pub simd_readings: Bson,
            pub simd_readings_stage: SimdReadingsStage,
            pub d: Bson,
            pub d_submit: Bson,
            pub tcp_to_chello_us: f64,
            pub chello_to_handshake_us: f64,
            pub syn_ns: f64,
            pub synack_ns: f64,
            pub ack_ns: f64,
            pub observed_ttl: f64,
            pub tcp_mss: f64,
            pub tcp_wscale: f64,
            pub tcp_window: f64,
            pub tcp_opts_kinds: Vec<f64>,
            pub tcp_opts_present: f64,
            pub tcp_opts_count: f64,
            pub tcp_tsval: f64,
            pub tcp_tsecr: f64,
            pub tcp_flags: f64,
            pub tcp_data_offset_resv: f64,
            pub tcp_urg_ptr: f64,
            pub ip_ident: f64,
            pub ip_total_len: f64,
            pub ip_frag_flags: f64,
            pub ip_tos: f64,
            pub tcp_opts_flags: f64,
            pub tcp_opts_order: f64,
            pub tcp_probe: Bson,
            pub tls_handshake_rtt_us: f64,
            pub dns_event: DnsEvent,
            pub client_meta_data: ClientMetaData,
        }
    }
}

/// The parts of a DNS sidecar observation `mergeSessionDnsEvent` writes.
#[derive(Debug, Clone, Default, PartialEq)]
pub struct DnsObservation {
    pub resolver_ip: Option<String>,
    pub peer_ip: Option<String>,
    pub path_valid: Option<bool>,
    /// The session's asset URL (`dns_asset_url`) was requested.
    pub asset_seen: Option<bool>,
}

impl Session {
    fn to_document(&self) -> Result<Document, String> {
        bson::serialize_to_document(self).map_err(|error| error.to_string())
    }
}

impl ProviderDatabase {
    fn session_error(&self, site: u32, message: &str, cause: Thrown, context: ErrorRecord) -> Thrown {
        db_error(ErrorCode::DbQueryFailed, site, message).with_cause(cause).with_context(context).into()
    }

    /// Inserts the session as `Model.create` does; the session as given, for the streamer.
    async fn insert_session(&self, session: &Session) -> Result<Document, String> {
        let input: Document = session.to_document()?;
        let document: Document = create(&SESSION_RECORD, &input, &mut SourceIds(self.source())).map_err(|error| error.mongoose_message(&SESSION_RECORD))?;
        self.run(Operation::Insert {
            collection: collections::SESSION.to_string(),
            documents: vec![document],
        })
        .await
        .map_err(|error| crate::errors::thrown_message(&error))?;
        Ok(input)
    }

    /// `storeSessionRecord`: stamped `lastUpdatedTimestamp` (its creation time unless given) and
    /// `pendingStage`, so the sweep stages it.
    pub async fn store_session_record(&self, session: &Session) -> Result<(), Thrown> {
        let mut record: Session = session.clone();
        record.last_updated_timestamp = Some(session.last_updated_timestamp.unwrap_or(session.created_at));
        record.pending_stage = Some(true);
        let document: Document = self.insert_session(&record).await.map_err(|error| {
            self.session_error(29, "Failed to store session", raw(error), ErrorRecord::new().with("sessionId", session.session_id.as_str()))
        })?;
        self.stream_record(StoredKind::Session, document, self.mark_session_stored(&session.session_id, true));
        Ok(())
    }

    fn mark_session_stored(&self, session_id: &str, clear_pending: bool) -> MarkStored {
        self.mark_stored_callback(collections::SESSION, &SESSION_RECORD, doc! { "sessionId": session_id }, true, clear_pending)
    }

    /// `storeBlockedSession`: the session of a request refused at the door, `blocked` and
    /// `deleted` so no captcha flow picks it up, and stamped stored so the TTL index sweeps it.
    /// A failure is logged, not returned: the refusal must not wait on it.
    pub async fn store_blocked_session(&self, session: &Session) {
        let mut record: Session = session.clone();
        record.blocked = Some(true);
        record.deleted = Some(true);
        record.stored_at_timestamp = Some(session.stored_at_timestamp.unwrap_or(session.created_at));
        record.last_updated_timestamp = Some(session.last_updated_timestamp.unwrap_or(session.created_at));
        match self.insert_session(&record).await {
            Ok(document) => self.stream_record(StoredKind::Session, document, self.mark_session_stored(&session.session_id, false)),
            Err(error) => self.logger().warn(|| {
                LogRecord::msg("Failed to persist blocked session record").with_err(error).with_data(serde_json::json!({
                    "sessionId": session.session_id,
                    "siteKey": session.site_key,
                }))
            }),
        }
    }

    async fn find_session(&self, filter: Document, projection: Option<Document>) -> Result<Option<Session>, Thrown> {
        let filter: Document = self.filter(&SESSION_RECORD, filter);
        let mut operation: Operation = Operation::find(collections::SESSION, filter).with_limit(1);
        if let Some(projection) = projection {
            operation = operation.with_projection(projection);
        }
        Ok(self.find(operation).await?.into_iter().next().and_then(decode))
    }

    /// `getSessionRecordBySessionId`: the fields `SESSION_PROJECTION` selects.
    pub async fn get_session_record_by_session_id(&self, session_id: &str) -> Result<Option<Session>, Thrown> {
        self.find_session(doc! { "sessionId": session_id }, Some(session_projection())).await
    }

    /// `getSessionRecordBySessionId` as the stored document, field order and types kept, for a
    /// caller that hands it on rather than reads it.
    pub async fn get_session_document_by_session_id(&self, session_id: &str) -> Result<Option<Document>, Thrown> {
        let filter: Document = self.filter(&SESSION_RECORD, doc! { "sessionId": session_id });
        let operation: Operation = Operation::find(collections::SESSION, filter).with_limit(1).with_projection(session_projection());
        Ok(self.find(operation).await?.into_iter().next())
    }

    /// `getSessionRecordByToken`.
    pub async fn get_session_record_by_token(&self, token: &str) -> Result<Option<Session>, Thrown> {
        self.find_session(doc! { "token": token }, None).await
    }

    /// `getSessionByuserSitekeyIpHash`: the session of that hash not yet consumed.
    pub async fn get_session_by_user_sitekey_ip_hash(&self, hash: &str) -> Result<Option<Session>, Thrown> {
        self.find_session(doc! { "userSitekeyIpHash": hash, "deleted": { "$exists": false } }, None)
            .await
            .map_err(|error| self.session_error(35, "Failed to get session", error, ErrorRecord::new().with("userSitekeyIpHash", hash)))
    }

    /// `checkAndRemoveSession`: consumes the session, returning it as it was, or nothing if it
    /// was already consumed or never existed.
    pub async fn check_and_remove_session(&self, session_id: &str) -> Result<Option<Session>, Thrown> {
        let failed = |error: Thrown| {
            self.session_error(30, "Failed to check and remove session", error, ErrorRecord::new().with("sessionId", session_id))
        };
        let query: Document = self.filter(&SESSION_RECORD, doc! { "sessionId": session_id, "deleted": { "$exists": false } });
        let update: Document = doc! { "deleted": true, "lastUpdatedTimestamp": self.source().now(), "pendingStage": true };
        let cast: Document = cast_update(&SESSION_RECORD, UpdateMethod::FindOneAndUpdate, &update, &query, false, &mut SourceIds(self.source()))
            .map_err(|error| failed(mongoose(error, &SESSION_RECORD)))?;
        let reply: Reply = self
            .run(Operation::FindAndModify {
                collection: collections::SESSION.to_string(),
                query,
                update: cast,
                upsert: Some(false),
            })
            .await
            .map_err(failed)?;
        Ok(match reply {
            Reply::Value(Some(document)) => decode(document),
            _ => None,
        })
    }

    /// A session update; a failure is `Failed to get session` at `site`.
    async fn update_session(&self, session_id: &str, statement: Result<UpdateStatement, String>, site: u32) -> Result<Reply, Thrown> {
        let failed = |error: Thrown| self.session_error(site, "Failed to get session", error, ErrorRecord::new().with("sessionId", session_id));
        self.run(Operation::update(collections::SESSION, vec![statement.map_err(|error| failed(raw(error)))?]))
            .await
            .map_err(failed)
    }

    /// `claimSessionServerCheck`: whether this call is the one that marked the session checked.
    pub async fn claim_session_server_check(&self, session_id: &str) -> Result<bool, Thrown> {
        let statement: Result<UpdateStatement, String> = self.statement(
            &SESSION_RECORD,
            UpdateMethod::UpdateOne,
            doc! { "sessionId": session_id, "serverChecked": { "$ne": true } },
            doc! { "$set": { "serverChecked": true, "lastUpdatedTimestamp": self.source().now(), "pendingStage": true } },
            false,
        );
        Ok(matches!(
            self.update_session(session_id, statement, 31).await?,
            Reply::Update { modified, .. } if modified > 0
        ))
    }

    /// `updateSessionRecord`: the fields given, as a `$set`, and with `stream_to_central` the
    /// session as it then is sent to the central database.
    pub async fn update_session_record(&self, session_id: &str, updates: &Document, stream_to_central: bool) -> Result<(), Thrown> {
        let mut set: Document = updates.clone();
        set.insert("lastUpdatedTimestamp", self.source().now());
        set.insert("pendingStage", true);
        let statement: Result<UpdateStatement, String> = self.statement(
            &SESSION_RECORD,
            UpdateMethod::UpdateOne,
            doc! { "sessionId": session_id },
            doc! { "$set": set },
            false,
        );
        self.update_session(session_id, statement, 32).await?;
        if stream_to_central {
            let read: Operation = Operation::find(collections::SESSION, self.filter(&SESSION_RECORD, doc! { "sessionId": session_id })).with_limit(1);
            self.stream_update(StoredKind::Session, read, self.mark_session_stored(session_id, true));
        }
        Ok(())
    }

    /// `recordSessionSimdReadingsIfAbsent`: the first readings, and the stage they came at,
    /// win.
    pub async fn record_session_simd_readings_if_absent(&self, session_id: &str, readings: &Bson, stage: SimdReadingsStage) -> Result<(), Thrown> {
        let filter: Document = self.filter(&SESSION_RECORD, doc! { "sessionId": session_id });
        let statement: UpdateStatement = UpdateStatement::pipeline(
            filter,
            vec![doc! { "$set": {
                "simdReadings": { "$ifNull": ["$simdReadings", readings.clone()] },
                "simdReadingsStage": { "$ifNull": ["$simdReadingsStage", stage.as_str()] },
                "lastUpdatedTimestamp": self.source().now(),
                "pendingStage": true,
            } }],
        );
        self.run(Operation::update(collections::SESSION, vec![statement])).await.map_err(|error| {
            self.session_error(33, "Failed to get session", error, ErrorRecord::new().with("sessionId", session_id).with("stage", stage.as_str()))
        })?;
        Ok(())
    }

    /// `mergeSessionDnsEvent`: each observed field set on its own, so the DNS and HTTP legs
    /// do not overwrite each other, and `receivedAt` kept from the first. Whether the session
    /// exists.
    pub async fn merge_session_dns_event(&self, session_id: &str, observation: &DnsObservation, received_at_if_absent: DateTime) -> Result<bool, Thrown> {
        let mut set: Document = doc! {
            "dnsEvent.receivedAt": { "$ifNull": ["$dnsEvent.receivedAt", received_at_if_absent] },
            "lastUpdatedTimestamp": self.source().now(),
            "pendingStage": true,
        };
        if let Some(resolver_ip) = &observation.resolver_ip {
            set.insert("dnsEvent.resolverIp", resolver_ip.as_str());
        }
        if let Some(peer_ip) = &observation.peer_ip {
            set.insert("dnsEvent.peerIp", peer_ip.as_str());
        }
        if let Some(path_valid) = observation.path_valid {
            set.insert("dnsEvent.pathValid", path_valid);
        }
        if let Some(asset_seen) = observation.asset_seen {
            set.insert("dnsEvent.assetSeen", asset_seen);
        }
        let filter: Document = self.filter(&SESSION_RECORD, doc! { "sessionId": session_id });
        let statement: UpdateStatement = UpdateStatement::pipeline(filter, vec![doc! { "$set": set }]);
        let reply: Reply = self.update_session(session_id, Ok(statement), 34).await?;
        Ok(matches!(reply, Reply::Update { matched, .. } if matched > 0))
    }

    /// `mergeSessionSubmitDetectorData`: the detector data sent with a solution merged into the
    /// session's `dSubmit` one level deep, by dotted paths, so two submissions cannot overwrite
    /// each other's keys. Whether the session exists; false with nothing to write.
    pub async fn merge_session_submit_detector_data(&self, session_id: &str, data: &serde_json::Map<String, serde_json::Value>) -> Result<bool, Thrown> {
        let sets: Document = submit_detector_data_sets(data);
        if sets.is_empty() {
            return Ok(false);
        }
        let mut set: Document = sets;
        set.insert("lastUpdatedTimestamp", self.source().now());
        set.insert("pendingStage", true);
        let statement: Result<UpdateStatement, String> =
            self.statement(&SESSION_RECORD, UpdateMethod::UpdateOne, doc! { "sessionId": session_id }, doc! { "$set": set }, false);
        let failed = |error: Thrown| {
            self.session_error(52, "Failed to merge submitted detector data into the session", error, ErrorRecord::new().with("sessionId", session_id))
        };
        let reply: Reply = self
            .run(Operation::update(collections::SESSION, vec![statement.map_err(|error| failed(raw(error)))?]))
            .await
            .map_err(failed)?;
        Ok(matches!(reply, Reply::Update { matched, .. } if matched > 0))
    }

    /// `getUnstoredSessionRecords`.
    pub async fn get_unstored_session_records(&self, limit: Option<f64>, after_id: Option<&Bson>) -> Result<Vec<Document>, Thrown> {
        self.unstored(collections::SESSION, &SESSION_RECORD, limit.unwrap_or(1000.0), after_id).await
    }

    /// `markSessionRecordsStored`.
    pub async fn mark_session_records_stored(&self, session_ids: &[String], as_of: Option<DateTime>) -> Result<(), Thrown> {
        self.mark_stored(collections::SESSION, &SESSION_RECORD, "sessionId", session_ids, as_of).await
    }
}

/// `/^[A-Za-z0-9_]+$/`: a key that cannot address another path.
fn is_safe_key(key: &str) -> bool {
    !key.is_empty() && key.bytes().all(|b| b.is_ascii_alphanumeric() || b == b'_')
}

/// `submitDetectorDataSets`: `{ b: { x: [1] } }` as `{ "dSubmit.b.x": [1] }`, one level deep;
/// keys with dots or `$` dropped.
pub fn submit_detector_data_sets(data: &serde_json::Map<String, serde_json::Value>) -> Document {
    let mut sets: Document = Document::new();
    for (key, value) in data {
        if !is_safe_key(key) {
            continue;
        }
        match value {
            serde_json::Value::Object(inner) => {
                for (sub_key, sub_value) in inner {
                    if is_safe_key(sub_key) {
                        sets.insert(format!("dSubmit.{key}.{sub_key}"), prosopo_types_database::number::json_to_bson(sub_value));
                    }
                }
            }
            other => {
                sets.insert(format!("dSubmit.{key}"), prosopo_types_database::number::json_to_bson(other));
            }
        }
    }
    sets
}

/// `mergeSubmitDetectorData`: `submitted` over `detected`, one level deep: a key both hold as
/// objects is merged, anything else replaced.
pub fn merge_submit_detector_data(
    detected: Option<&serde_json::Map<String, serde_json::Value>>,
    submitted: &serde_json::Map<String, serde_json::Value>,
) -> serde_json::Map<String, serde_json::Value> {
    let mut merged: serde_json::Map<String, serde_json::Value> = detected.cloned().unwrap_or_default();
    for (key, value) in submitted {
        let replacement: serde_json::Value = match (merged.get(key), value) {
            (Some(serde_json::Value::Object(current)), serde_json::Value::Object(incoming)) => {
                let mut combined = current.clone();
                for (inner_key, inner_value) in incoming {
                    combined.insert(inner_key.clone(), inner_value.clone());
                }
                serde_json::Value::Object(combined)
            }
            _ => value.clone(),
        };
        merged.insert(key.clone(), replacement);
    }
    merged
}
