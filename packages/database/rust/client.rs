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

//! `ClientDatabase` (client.ts): the portal's accounts, read for the sites whose settings
//! changed.

use crate::clients::ClientRecord;
use crate::connection::{raw_error, ManagedConnection, Target};
use crate::mongo::MongoDatabase;
use crate::operation::{Executor, Operation};
use crate::source::{Source, SourceIds};
use bson::{doc, Bson, Document};
use crate::errors::{MongooseMessage, Thrown};
use prosopo_types::client::Tier;
use prosopo_types_database::client::ACCOUNT;
use prosopo_types_database::number::{as_js_number, js_number};
use prosopo_types_database::update::cast_filter;
use std::sync::Arc;

pub const ACCOUNTS: &str = "accounts";

pub struct ClientDatabase {
    connection: ManagedConnection,
    source: Arc<dyn Source>,
}

impl ClientDatabase {
    pub fn new(mongo: MongoDatabase, source: Arc<dyn Source>) -> ClientDatabase {
        ClientDatabase::with_target(Target::Mongo(mongo), source)
    }

    pub fn with_executor(executor: Arc<dyn Executor>, source: Arc<dyn Source>) -> ClientDatabase {
        ClientDatabase::with_target(Target::Fixed(executor), source)
    }

    fn with_target(target: Target, source: Arc<dyn Source>) -> ClientDatabase {
        ClientDatabase {
            connection: ManagedConnection::new(target, vec![(ACCOUNTS, &ACCOUNT)]),
            source,
        }
    }

    /// `getUpdatedClients`: one record per site of an enabled account with an active user, for
    /// each active site changed after `updated_at` (or never stamped), its settings carrying the
    /// account's market, on a connection opened for the purpose and closed after. A site without
    /// a site key or settings is left out, as is an account whose tier is not one the provider
    /// knows.
    pub async fn get_updated_clients(&self, updated_at: f64) -> Result<Vec<ClientRecord>, Thrown> {
        let filter: Document = doc! {
            "sites": { "$elemMatch": { "$or": [
                { "updatedAt": { "$gt": js_number(updated_at) } },
                { "updatedAt": { "$exists": false } },
            ] } },
            "users.status": "active",
            "accountDisabled": { "$ne": true },
        };
        let projection: Document = doc! {
            "tier": 1,
            "marketCountries": 1,
            "sites.siteKey": 1,
            "sites.settings": 1,
            "sites.updatedAt": 1,
            "sites.active": 1,
        };
        let accounts: Vec<Document> = self.read_accounts(filter, projection).await?;
        Ok(accounts.iter().flat_map(|account| updated_sites(account, updated_at)).collect())
    }

    /// `getRevokedSiteKeys`: every site key of a disabled account, and every inactive site.
    /// Bans and site deletions do not move `sites.updatedAt` into the sync window, so these are
    /// read in full every run.
    pub async fn get_revoked_site_keys(&self) -> Result<Vec<String>, Thrown> {
        let filter: Document = doc! { "$or": [{ "accountDisabled": true }, { "sites.active": false }] };
        let projection: Document = doc! { "accountDisabled": 1, "sites.siteKey": 1, "sites.active": 1 };
        let accounts: Vec<Document> = self.read_accounts(filter, projection).await?;
        Ok(accounts.iter().flat_map(revoked_site_keys).collect())
    }

    /// Waits for the indexes the last fresh connection started building.
    pub async fn indexed(&self) {
        self.connection.indexed().await;
    }

    async fn read_accounts(&self, filter: Document, projection: Document) -> Result<Vec<Document>, Thrown> {
        self.connection.connect().await?;
        let read: Result<Vec<Document>, Thrown> = self.find_accounts(filter, projection).await;
        self.connection.close().await;
        read
    }

    async fn find_accounts(&self, filter: Document, projection: Document) -> Result<Vec<Document>, Thrown> {
        let filter: Document = cast_filter(&ACCOUNT, &filter, false, &mut SourceIds(self.source.as_ref())).map_err(|error| raw_error(error.mongoose_message(&ACCOUNT)))?;
        let executor: Arc<dyn Executor> = self.connection.executor().await?;
        let reply = executor.run(Operation::find(ACCOUNTS, filter).with_projection(projection)).await.map_err(raw_error)?;
        Ok(reply.documents())
    }
}

fn sites(account: &Document) -> impl Iterator<Item = &Document> {
    account.get_array("sites").map(Vec::as_slice).unwrap_or_default().iter().filter_map(Bson::as_document)
}

fn site_key(site: &Document) -> Option<&str> {
    site.get_str("siteKey").ok().filter(|key| !key.is_empty())
}

fn revoked_site_keys(account: &Document) -> Vec<String> {
    let disabled: bool = account.get_bool("accountDisabled").ok() == Some(true);
    sites(account)
        .filter(|site| disabled || site.get_bool("active").ok() == Some(false))
        .filter_map(site_key)
        .map(str::to_string)
        .collect()
}

/// `withMarketCountries` on the stored settings: the market is the account's, so the site's
/// own copy is replaced, and dropped when the account has none.
fn with_market_countries(settings: &Document, market_countries: Option<&Vec<Bson>>) -> Document {
    let Ok(traffic_filter) = settings.get_document("trafficFilter") else {
        return settings.clone();
    };
    let mut traffic_filter: Document = traffic_filter.clone();
    traffic_filter.remove("marketCountries");
    if let Some(countries) = market_countries.filter(|countries| !countries.is_empty()) {
        traffic_filter.insert("marketCountries", countries.clone());
    }
    let mut settings: Document = settings.clone();
    settings.insert("trafficFilter", traffic_filter);
    settings
}

/// The account's sites the sweep carries: `account.sites` is an array, flattened site by site.
fn updated_sites(account: &Document, updated_at: f64) -> Vec<ClientRecord> {
    let Some(tier) = account.get_str("tier").ok().and_then(|tier| tier.parse::<Tier>().ok()) else {
        return Vec::new();
    };
    let market_countries: Option<&Vec<Bson>> = account.get_array("marketCountries").ok();
    sites(account)
        .filter_map(|site| {
            let site_key: &str = site_key(site)?;
            let settings: &Document = site.get_document("settings").ok()?;
            if site.get_bool("active").ok() == Some(false) {
                return None;
            }
            let is_new: bool = match site.get("updatedAt") {
                None => true,
                Some(stamp) => as_js_number(stamp).is_some_and(|stamp| stamp > updated_at),
            };
            is_new.then(|| ClientRecord {
                account: Some(site_key.to_string()),
                settings: Some(with_market_countries(settings, market_countries)),
                tier,
            })
        })
        .collect()
}
