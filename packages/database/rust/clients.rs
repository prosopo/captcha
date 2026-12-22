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

//! What the provider holds per client: its settings, its decision machines, and the spam email
//! domains it refuses (provider.ts).

use crate::operation::{Operation, Reply, UpdateStatement};
use crate::errors::{cast_error, raw, Thrown};
use crate::provider::{collections, decode, ProviderDatabase};
use crate::source::SourceIds;
use bson::oid::ObjectId;
use bson::{doc, Bson, DateTime, Document};
use prosopo_logger::LogRecord;
use prosopo_types::captcha_type::CaptchaType;
use prosopo_types::client::Tier;
use prosopo_types::decision_machine::{DecisionMachineKind, DecisionMachineLanguage, DecisionMachineRuntime, DecisionMachineScope};
use prosopo_types::settings_types::UserSettings;
use prosopo_types_database::provider::{
    CLIENT_RECORD, DECISION_MACHINE_ARTIFACT_RECORD, DECISION_MACHINE_MODULE_RECORD, SPAM_EMAIL_DOMAIN_RECORD,
};
use prosopo_types_database::update::{cast_filter, UpdateMethod};
use prosopo_util::build_domain_suffix_candidates;
use serde::Deserialize;

const MAX_DOMAIN_SUFFIX_CANDIDATES: usize = 5;

/// `IUserDataSlim`: a client as the provider stores it. Its settings are kept as stored: a
/// record written before a setting existed lacks it, and the TS hands such a record back as it
/// is, for its readers to fill in.
#[derive(Debug, Clone, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClientRecord {
    #[serde(default)]
    pub account: Option<String>,
    #[serde(default)]
    pub settings: Option<Document>,
    pub tier: Tier,
}

impl ClientRecord {
    pub fn new(account: &str, settings: &UserSettings, tier: Tier) -> Result<ClientRecord, bson::error::Error> {
        Ok(ClientRecord {
            account: Some(account.to_string()),
            settings: Some(bson::serialize_to_document(settings)?),
            tier,
        })
    }
}

/// `DecisionMachineArtifact`, and when read back, its id.
#[derive(Debug, Clone, PartialEq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DecisionMachineArtifact {
    #[serde(rename = "_id", default)]
    pub id: Option<ObjectId>,
    pub scope: DecisionMachineScope,
    #[serde(default)]
    pub dapp_account: Option<String>,
    #[serde(default)]
    pub kind: Option<DecisionMachineKind>,
    pub runtime: DecisionMachineRuntime,
    #[serde(default)]
    pub language: Option<DecisionMachineLanguage>,
    pub source: String,
    #[serde(default)]
    pub name: Option<String>,
    #[serde(default)]
    pub version: Option<String>,
    #[serde(default)]
    pub captcha_type: Option<CaptchaType>,
    pub created_at: DateTime,
    pub updated_at: DateTime,
}

/// `DecisionMachineModule`: a compiled decision machine module, by name.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DecisionMachineModule {
    pub name: String,
    pub version: String,
    pub sha256: String,
    pub wasm: Vec<u8>,
    pub created_at: DateTime,
    pub updated_at: DateTime,
}

/// `SpamEmailDomain`.
#[derive(Debug, Clone, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SpamEmailDomain {
    pub domain: String,
    /// The blocklist URLs that carried the domain on the last sync.
    #[serde(default)]
    pub sources: Option<Vec<String>>,
    #[serde(default)]
    pub first_seen_at: Option<DateTime>,
    /// When no blocklist carried the domain any more.
    #[serde(default)]
    pub missing_since: Option<DateTime>,
    /// Added by hand: the sync never changes or expires it.
    #[serde(default)]
    pub manual: Option<bool>,
    /// Our own allowlist entry: never flagged, and removes any blocklist entry.
    #[serde(default)]
    pub allow: Option<bool>,
}

/// `StoredSpamEmailDomain`: a row as a sync reads it, `firstSeenAt` always set.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct StoredSpamEmailDomain {
    pub domain: String,
    pub sources: Option<Vec<String>>,
    pub first_seen_at: DateTime,
    pub missing_since: Option<DateTime>,
    pub manual: Option<bool>,
    pub allow: Option<bool>,
}

/// `SpamEmailDomainUpdate`: `missing_since` none when a blocklist carries the domain again.
#[derive(Debug, Clone, PartialEq, Eq)]
pub struct SpamEmailDomainUpdate {
    pub domain: String,
    pub sources: Vec<String>,
    pub first_seen_at: DateTime,
    pub missing_since: Option<DateTime>,
}

/// `SpamEmailDomainChanges`.
#[derive(Debug, Clone, Default, PartialEq, Eq)]
pub struct SpamEmailDomainChanges {
    pub inserts: Vec<SpamEmailDomainUpdate>,
    pub updates: Vec<SpamEmailDomainUpdate>,
    pub deletes: Vec<String>,
}

/// `HandAddedSpamEmailDomainKind`: `Block` flags the domain and never expires; `Allow` never
/// flags it.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum HandAddedSpamEmailDomainKind {
    Block,
    Allow,
}

const SPAM_EMAIL_DOMAIN_WRITE_BATCH: usize = 1000;

/// Rows not added by hand, which a sync may change or delete.
fn not_hand_added() -> Document {
    doc! { "manual": { "$ne": true }, "allow": { "$ne": true } }
}

fn or_undefined<T: Into<Bson>>(value: Option<T>) -> Bson {
    value.map(Into::into).unwrap_or(Bson::Undefined)
}

impl ProviderDatabase {
    /// `updateClientRecords`: each client upserted by account. A record without an account is
    /// refused and logged: its upsert would match nothing and insert under no account.
    pub async fn update_client_records(&self, records: &[ClientRecord]) -> Result<(), Thrown> {
        let usable: Vec<&ClientRecord> = records.iter().filter(|record| record.account.as_deref().is_some_and(|account| !account.is_empty())).collect();
        let skipped: usize = records.len() - usable.len();
        if skipped > 0 {
            self.logger().error(|| {
                LogRecord::msg("Refusing to upsert client records with no account")
                    .with_data(serde_json::json!({ "skipped": skipped, "received": records.len() }))
            });
        }
        if usable.is_empty() {
            self.logger().debug(|| LogRecord::msg("No client updates to apply"));
            return Ok(());
        }
        let written: Result<(), Thrown> = self.write_client_records(&usable).await;
        self.client_record_cache().clear();
        written
    }

    async fn write_client_records(&self, usable: &[&ClientRecord]) -> Result<(), Thrown> {
        let mut statements: Vec<UpdateStatement> = Vec::new();
        for record in usable {
            let settings: Bson = record.settings.clone().map(Bson::Document).unwrap_or(Bson::Undefined);
            let account: &str = record.account.as_deref().unwrap_or_default();
            statements.push(
                self.statement(
                    &CLIENT_RECORD,
                    UpdateMethod::BulkWriteUpdateOne,
                    doc! { "account": account },
                    doc! { "$set": { "account": account, "settings": settings, "tier": record.tier.as_str() } },
                    true,
                )
                .map_err(raw)?,
            );
        }
        self.run(Operation::update(collections::CLIENT, statements)).await?;
        Ok(())
    }

    /// The client records with a traffic filter but no `abuserScoreThreshold`, which
    /// `migrate_abuser_score_threshold` sets.
    fn without_abuser_score_threshold(&self) -> Document {
        doc! {
            "settings.trafficFilter": { "$exists": true },
            "settings.trafficFilter.abuserScoreThreshold": { "$exists": false },
        }
    }

    /// `countDocuments` of those records.
    pub async fn count_clients_without_abuser_score_threshold(&self) -> Result<u64, Thrown> {
        let filter: Document = self.filter(&CLIENT_RECORD, self.without_abuser_score_threshold());
        self.count_documents(collections::CLIENT, filter).await
    }

    /// `updateMany` setting their threshold to 0; how many changed.
    pub async fn set_missing_abuser_score_threshold(&self) -> Result<u64, Thrown> {
        let statement: UpdateStatement = self
            .statement(
                &CLIENT_RECORD,
                UpdateMethod::UpdateMany,
                self.without_abuser_score_threshold(),
                doc! { "$set": { "settings.trafficFilter.abuserScoreThreshold": 0 } },
                false,
            )
            .map_err(raw)?;
        match self.run(Operation::update(collections::CLIENT, vec![statement])).await? {
            Reply::Update { modified, .. } => Ok(modified),
            _ => Ok(0),
        }
    }

    /// `removeClientRecords`.
    pub async fn remove_client_records(&self, accounts: &[String]) -> Result<(), Thrown> {
        if accounts.is_empty() {
            return Ok(());
        }
        let filter: Document = self.filter(&CLIENT_RECORD, doc! { "account": { "$in": accounts } });
        let removed: Result<Reply, Thrown> = self
            .run(Operation::Delete {
                collection: collections::CLIENT.to_string(),
                filter,
                many: true,
            })
            .await;
        // Revoked keys are re-sent on every client sync, so the cache is only dropped when a
        // row actually goes, or when it is not known whether one did.
        if !matches!(removed, Ok(Reply::Delete { deleted: 0 })) {
            self.client_record_cache().clear();
        }
        removed.map(|_| ())
    }

    /// `getAllClientRecords`.
    pub async fn get_all_client_records(&self) -> Result<Vec<ClientRecord>, Thrown> {
        let documents: Vec<Document> = self.find(Operation::find(collections::CLIENT, Document::new())).await?;
        Ok(documents.into_iter().filter_map(decode).collect())
    }

    /// `getClientRecord`: from the client record cache when it holds the record.
    pub async fn get_client_record(&self, account: &str) -> Result<Option<ClientRecord>, Thrown> {
        let cache_key: String = format!("{}|{account}", self.url());
        let now_ms: i64 = self.source().now().timestamp_millis();
        if let Some(cached) = self.client_record_cache().get(&cache_key, now_ms) {
            return Ok(Some(cached));
        }
        let filter: Document = self.filter(&CLIENT_RECORD, doc! { "account": account });
        let operation: Operation = Operation::find(collections::CLIENT, filter)
            .with_projection(doc! { "account": 1, "settings": 1, "tier": 1 })
            .with_limit(1);
        let found: Option<ClientRecord> = self.find(operation).await?.into_iter().next().and_then(decode);
        if let Some(record) = &found {
            self.client_record_cache().set(cache_key, record.clone(), now_ms);
        }
        Ok(found)
    }

    /// `upsertDecisionMachineArtifact`: one artifact per scope, dapp account and kind, the
    /// routing kind when none is given. Its own times are not used.
    pub async fn upsert_decision_machine_artifact(&self, artifact: &DecisionMachineArtifact) -> Result<(), Thrown> {
        let now: DateTime = self.source().now();
        let dapp_account: Bson = artifact.dapp_account.as_deref().map(Bson::from).unwrap_or(Bson::Null);
        let kind: &str = artifact.kind.unwrap_or(DecisionMachineKind::Routing).as_str();
        let statement: UpdateStatement = self
            .statement(
                &DECISION_MACHINE_ARTIFACT_RECORD,
                UpdateMethod::UpdateOne,
                doc! { "scope": artifact.scope.as_str(), "dappAccount": dapp_account.clone(), "kind": kind },
                doc! {
                    "$set": {
                        "scope": artifact.scope.as_str(),
                        "dappAccount": dapp_account,
                        "kind": kind,
                        "runtime": artifact.runtime.as_str(),
                        "language": or_undefined(artifact.language.map(|language| language.as_str())),
                        "source": artifact.source.as_str(),
                        "name": or_undefined(artifact.name.as_deref()),
                        "version": or_undefined(artifact.version.as_deref()),
                        "captchaType": or_undefined(artifact.captcha_type.map(|kind| kind.as_str())),
                        "updatedAt": now,
                    },
                    "$setOnInsert": { "createdAt": now },
                },
                true,
            )
            .map_err(raw)?;
        self.run(Operation::update(collections::DECISION_MACHINE, vec![statement])).await?;
        Ok(())
    }

    /// `getDecisionMachineArtifact`: the artifact of that scope and dapp account (none for the
    /// global scope), of that kind if one is given.
    pub async fn get_decision_machine_artifact(&self, scope: DecisionMachineScope, dapp_account: Option<&str>, kind: Option<DecisionMachineKind>) -> Result<Option<DecisionMachineArtifact>, Thrown> {
        let mut filter: Document = doc! { "scope": scope.as_str(), "dappAccount": dapp_account.map(Bson::from).unwrap_or(Bson::Null) };
        if let Some(kind) = kind {
            filter.insert("kind", kind.as_str());
        }
        let filter: Document = self.filter(&DECISION_MACHINE_ARTIFACT_RECORD, filter);
        Ok(self
            .find(Operation::find(collections::DECISION_MACHINE, filter).with_limit(1))
            .await?
            .into_iter()
            .next()
            .and_then(decode))
    }

    /// `getAllDecisionMachineArtifacts`.
    pub async fn get_all_decision_machine_artifacts(&self) -> Result<Vec<DecisionMachineArtifact>, Thrown> {
        let documents: Vec<Document> = self.find(Operation::find(collections::DECISION_MACHINE, Document::new())).await?;
        Ok(documents.into_iter().filter_map(decode).collect())
    }

    /// The filter on `_id` as mongoose casts it. An id that is not an ObjectId fails with
    /// mongoose's own `CastError`, which the TS lets through unwrapped and unlogged.
    fn by_artifact_id(&self, id: &str) -> Result<Document, Thrown> {
        cast_filter(&DECISION_MACHINE_ARTIFACT_RECORD, &doc! { "_id": id }, false, &mut SourceIds(self.source())).map_err(|_| {
            cast_error(format!(
                "Cast to ObjectId failed for value \"{id}\" (type string) at path \"_id\" for model \"DecisionMachine\""
            ))
        })
    }

    /// `getDecisionMachineArtifactById`.
    pub async fn get_decision_machine_artifact_by_id(&self, id: &str) -> Result<Option<DecisionMachineArtifact>, Thrown> {
        let filter: Document = self.by_artifact_id(id)?;
        Ok(self
            .find(Operation::find(collections::DECISION_MACHINE, filter).with_limit(1))
            .await?
            .into_iter()
            .next()
            .and_then(decode))
    }

    /// `getAllDecisionMachineArtifacts` as the stored documents, for a caller that maps them on
    /// as the TS maps lean documents, values it does not know included.
    pub async fn get_all_decision_machine_documents(&self) -> Result<Vec<Document>, Thrown> {
        self.find(Operation::find(collections::DECISION_MACHINE, Document::new())).await
    }

    /// `getDecisionMachineArtifactById` as the stored document.
    pub async fn get_decision_machine_document_by_id(&self, id: &str) -> Result<Option<Document>, Thrown> {
        let filter: Document = self.by_artifact_id(id)?;
        Ok(self.find(Operation::find(collections::DECISION_MACHINE, filter).with_limit(1)).await?.into_iter().next())
    }

    async fn remove_artifacts(&self, filter: Document, many: bool) -> Result<u64, Thrown> {
        let reply: Reply = self
            .run(Operation::Delete {
                collection: collections::DECISION_MACHINE.to_string(),
                filter,
                many,
            })
            .await?;
        Ok(match reply {
            Reply::Delete { deleted } => deleted,
            _ => 0,
        })
    }

    /// `removeDecisionMachineArtifact`: whether there was one to remove.
    pub async fn remove_decision_machine_artifact(&self, id: &str) -> Result<bool, Thrown> {
        let filter: Document = self.by_artifact_id(id)?;
        Ok(self.remove_artifacts(filter, false).await? > 0)
    }

    /// `removeAllDecisionMachineArtifacts`: how many were removed.
    pub async fn remove_all_decision_machine_artifacts(&self) -> Result<u64, Thrown> {
        self.remove_artifacts(Document::new(), true).await
    }

    /// `upsertDecisionMachineModule`: one module per name. Its own times are not used.
    pub async fn upsert_decision_machine_module(&self, name: &str, version: &str, sha256: &str, wasm: &[u8]) -> Result<(), Thrown> {
        let now: DateTime = self.source().now();
        let statement: UpdateStatement = self
            .statement(
                &DECISION_MACHINE_MODULE_RECORD,
                UpdateMethod::UpdateOne,
                doc! { "name": name },
                doc! {
                    "$set": {
                        "name": name,
                        "version": version,
                        "sha256": sha256,
                        "wasm": Bson::Binary(bson::Binary { subtype: bson::spec::BinarySubtype::Generic, bytes: wasm.to_vec() }),
                        "updatedAt": now,
                    },
                    "$setOnInsert": { "createdAt": now },
                },
                true,
            )
            .map_err(raw)?;
        self.run(Operation::update(collections::DECISION_MACHINE_MODULE, vec![statement])).await?;
        Ok(())
    }

    /// `getAllDecisionMachineModules`. A module whose `wasm` is not binary reads as empty.
    pub async fn get_all_decision_machine_modules(&self) -> Result<Vec<DecisionMachineModule>, Thrown> {
        let documents: Vec<Document> = self
            .find(Operation::find(collections::DECISION_MACHINE_MODULE, Document::new()).with_projection(doc! { "_id": 0, "__v": 0 }))
            .await?;
        Ok(documents.iter().filter_map(decision_machine_module).collect())
    }

    /// `removeDecisionMachineModule`: whether there was one to remove.
    pub async fn remove_decision_machine_module(&self, name: &str) -> Result<bool, Thrown> {
        let filter: Document = self.filter(&DECISION_MACHINE_MODULE_RECORD, doc! { "name": name });
        let reply: Reply = self
            .run(Operation::Delete {
                collection: collections::DECISION_MACHINE_MODULE.to_string(),
                filter,
                many: false,
            })
            .await?;
        Ok(matches!(reply, Reply::Delete { deleted } if deleted > 0))
    }

    /// `getSpamEmailDomain`: the listed domain the given one is, or is under, unless it is on
    /// our own allowlist.
    pub async fn get_spam_email_domain(&self, domain: &str) -> Result<Option<SpamEmailDomain>, Thrown> {
        let mut candidates: Vec<String> = build_domain_suffix_candidates(domain);
        candidates.truncate(MAX_DOMAIN_SUFFIX_CANDIDATES);
        let matched: Bson = if candidates.is_empty() { Bson::from(domain) } else { Bson::Document(doc! { "$in": candidates }) };
        let filter: Document = self.filter(&SPAM_EMAIL_DOMAIN_RECORD, doc! { "domain": matched, "allow": { "$ne": true } });
        Ok(self
            .find(Operation::find(collections::SPAM_EMAIL_DOMAIN, filter).with_limit(1))
            .await?
            .into_iter()
            .next()
            .and_then(decode))
    }

    /// `getAllSpamEmailDomains`: every row, `firstSeenAt` from the row's id for one written
    /// before the field existed, when it was first seen.
    pub async fn get_all_spam_email_domains(&self) -> Result<Vec<StoredSpamEmailDomain>, Thrown> {
        let projection: Document =
            doc! { "_id": 1, "domain": 1, "sources": 1, "firstSeenAt": 1, "missingSince": 1, "manual": 1, "allow": 1 };
        let documents: Vec<Document> =
            self.find(Operation::find(collections::SPAM_EMAIL_DOMAIN, Document::new()).with_projection(projection)).await?;
        Ok(documents.into_iter().filter_map(stored_spam_email_domain).collect())
    }

    /// `writeSpamEmailDomainChanges`: a sync applied in unordered batches of 1000, so the first
    /// sync after a schema change, which touches every row, never holds write locks for long.
    /// Rows added by hand are left alone, in case one was added between planning and writing.
    pub async fn write_spam_email_domain_changes(&self, changes: &SpamEmailDomainChanges) -> Result<(), Thrown> {
        let mut statements: Vec<UpdateStatement> = Vec::new();
        for (change, upsert) in changes.inserts.iter().map(|change| (change, true)).chain(changes.updates.iter().map(|change| (change, false))) {
            let mut filter: Document = doc! { "domain": change.domain.as_str() };
            if !upsert {
                filter.extend(not_hand_added());
            }
            let set: Document = doc! { "sources": change.sources.clone(), "firstSeenAt": change.first_seen_at };
            let update: Document = match change.missing_since {
                None => doc! { "$set": set, "$unset": { "missingSince": "" } },
                Some(missing_since) => {
                    let mut set: Document = set;
                    set.insert("missingSince", missing_since);
                    doc! { "$set": set }
                }
            };
            let statement: UpdateStatement =
                self.statement(&SPAM_EMAIL_DOMAIN_RECORD, UpdateMethod::BulkWriteUpdateOne, filter, update, upsert).map_err(raw)?;
            statements.push(if upsert { statement } else { statement.no_upsert() });
        }
        for batch in statements.chunks(SPAM_EMAIL_DOMAIN_WRITE_BATCH) {
            self.run(Operation::unordered_update(collections::SPAM_EMAIL_DOMAIN, batch.to_vec())).await?;
        }
        for batch in changes.deletes.chunks(SPAM_EMAIL_DOMAIN_WRITE_BATCH) {
            let mut filter: Document = doc! { "domain": { "$in": batch } };
            filter.extend(not_hand_added());
            let filter: Document = self.filter(&SPAM_EMAIL_DOMAIN_RECORD, filter);
            self.run(Operation::Delete {
                collection: collections::SPAM_EMAIL_DOMAIN.to_string(),
                filter,
                many: true,
            })
            .await?;
        }
        Ok(())
    }

    /// `setHandAddedSpamEmailDomain`: a blocked domain marked `manual`, an allowed one `allow`,
    /// each clearing what the other kind set.
    pub async fn set_hand_added_spam_email_domain(&self, domain: &str, kind: HandAddedSpamEmailDomainKind) -> Result<(), Thrown> {
        let (set, unset): (Document, Document) = match kind {
            HandAddedSpamEmailDomainKind::Allow => (doc! { "allow": true }, doc! { "manual": "", "sources": "", "missingSince": "" }),
            HandAddedSpamEmailDomainKind::Block => (doc! { "manual": true }, doc! { "allow": "", "missingSince": "" }),
        };
        let statement: UpdateStatement = self
            .statement(
                &SPAM_EMAIL_DOMAIN_RECORD,
                UpdateMethod::UpdateOne,
                doc! { "domain": domain },
                doc! { "$set": set, "$unset": unset, "$setOnInsert": { "firstSeenAt": self.source().now() } },
                true,
            )
            .map_err(raw)?;
        self.run(Operation::update(collections::SPAM_EMAIL_DOMAIN, vec![statement])).await?;
        Ok(())
    }
}

/// A stored module, its `wasm` read as `toBytes` reads it.
fn decision_machine_module(document: &Document) -> Option<DecisionMachineModule> {
    let wasm: Vec<u8> = match document.get("wasm") {
        Some(Bson::Binary(binary)) => binary.bytes.clone(),
        _ => Vec::new(),
    };
    Some(DecisionMachineModule {
        name: document.get_str("name").ok()?.to_string(),
        version: document.get_str("version").ok()?.to_string(),
        sha256: document.get_str("sha256").ok()?.to_string(),
        wasm,
        created_at: *document.get_datetime("createdAt").ok()?,
        updated_at: *document.get_datetime("updatedAt").ok()?,
    })
}

fn stored_spam_email_domain(mut document: Document) -> Option<StoredSpamEmailDomain> {
    let id_time: Option<DateTime> = document.get_object_id("_id").ok().map(|id| id.timestamp());
    document.remove("_id");
    let row: SpamEmailDomain = decode(document)?;
    Some(StoredSpamEmailDomain {
        domain: row.domain,
        sources: row.sources,
        first_seen_at: row.first_seen_at.or(id_time)?,
        missing_since: row.missing_since,
        manual: row.manual,
        allow: row.allow,
    })
}
