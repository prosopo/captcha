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

//! `Environment` (env.ts).

use prosopo_common::coded::{is_prosopo_error, ErrorCode, ErrorRecord, ErrorSite, JsError, ProsopoError, Thrown};
use prosopo_database::errors::thrown_message;
use prosopo_database::mongo::{MongoConnectionTimeouts, MongoDatabase};
use prosopo_database::provider::{ProviderDatabase, RedisSettings};
use prosopo_database::source::{Source, SystemSource};
use prosopo_ipinfo::{IpInfoService, IpInfoServiceConfig, DEFAULT_LOOKUP_CACHE};
use prosopo_keyring::{get_pair, Keyring, KeyringPair, Secret};
use prosopo_logger::{get_logger, parse_log_level, LogLevel, LogRecord, Logger};
use prosopo_types::config::ProsopoConfig;
use prosopo_types::keyring::KeyringOptions;
use prosopo_util_crypto::random::random_as_hex;
use serde_json::{json, Value};
use std::path::PathBuf;
use std::sync::Arc;

/// Where the database of the current environment is, and the provider's Redis.
#[derive(Debug, Clone, PartialEq)]
pub struct DatabaseSettings {
    pub url: String,
    pub dbname: String,
    pub auth_source: String,
    pub redis: RedisSettings,
}

/// Makes the (not yet connected) database from its settings. The TS constructs a
/// `ProviderDatabase`; a test can give its own.
pub type DatabaseBuilder = Box<dyn Fn(&DatabaseSettings, &Logger) -> Result<ProviderDatabase, Thrown> + Send + Sync>;

/// `new ProviderDatabase({ mongo, redis, logger })`.
pub fn default_database_builder() -> DatabaseBuilder {
    Box::new(|settings: &DatabaseSettings, logger: &Logger| {
        let mongo: MongoDatabase = MongoDatabase::new(
            &settings.url,
            Some(&settings.dbname),
            Some(&settings.auth_source),
            Some(logger.clone()),
            MongoConnectionTimeouts::default(),
        )
        .map_err(|error| raw(error.to_string()))?;
        Ok(ProviderDatabase::with_mongo(Arc::new(mongo), Some(settings.redis.clone()), Arc::new(SystemSource), logger.clone()))
    })
}

/// `isMaintenanceMode`: the `MAINTENANCE_MODE` environment variable, the same the provider's
/// runtime toggle sets.
pub fn is_maintenance_mode() -> bool {
    std::env::var("MAINTENANCE_MODE").is_ok_and(|value| value.to_lowercase() == "true")
}

/// `new Error(message)`.
fn raw(message: impl Into<String>) -> Thrown {
    Thrown::from(JsError::new(message.into()))
}

fn env_error(code: ErrorCode, site: &'static str, message: &str) -> ProsopoError {
    ProsopoError::new(code, ErrorSite::new(site)).with_message(message)
}

/// `getDb()` before the database is set up.
pub fn db_not_set_up() -> ProsopoError {
    env_error(ErrorCode::Unexpected, "ENV-3", "db not setup! Please call isReady() first")
}

/// The variable that pins the default dataset; unset, the most recent upload is the default.
pub const DEFAULT_DATASET_ID_ENV: &str = "PROSOPO_DEFAULT_DATASET_ID";

/// `resolveDefaultDatasetId`: the pinned dataset if it is stored, none if it is not (rather
/// than whatever was uploaded last), else the most recent upload. Pinning keeps a dataset
/// loaded for one site key from moving every other key onto it at the next restart.
/// The TS logs `{ pinnedDatasetId: process.env.PROSOPO_DEFAULT_DATASET_ID }`, which
/// serialises without the key when the variable is unset.
pub(crate) fn no_default_dataset_record(pinned: Option<&str>) -> LogRecord {
    let data: Value = match pinned {
        Some(pinned) => json!({ "pinnedDatasetId": pinned }),
        None => json!({}),
    };
    LogRecord::msg("No default dataset found in database. Image captchas will not work until it is uploaded.").with_data(data)
}

pub async fn resolve_default_dataset_id(db: &ProviderDatabase, pinned: Option<&str>) -> Result<Option<String>, Thrown> {
    let Some(pinned) = pinned.filter(|pinned| !pinned.is_empty()) else {
        return db.get_most_recent_dataset_id().await;
    };
    match db.get_dataset_details(pinned).await {
        Ok(_) => Ok(Some(pinned.to_string())),
        Err(error) if is_prosopo_error(&error, &[ErrorCode::RecordNotFound]) => Ok(None),
        Err(error) => Err(error),
    }
}

/// The comma-separated datasets an image challenge is drawn from, one picked per challenge.
pub const IMAGE_DATASET_IDS_ENV: &str = "PROSOPO_IMAGE_DATASET_IDS";

/// The dataset of unsolved captchas that ungraded rounds come from.
pub const UNLABELLED_DATASET_ID_ENV: &str = "PROSOPO_UNLABELLED_DATASET_ID";

/// `parseDatasetIdList`: the ids of a comma-separated list, trimmed, without blanks or repeats.
pub fn parse_dataset_id_list(raw: Option<&str>) -> Vec<String> {
    let mut ids: Vec<String> = Vec::new();
    for id in raw.unwrap_or_default().split(',').map(str::trim).filter(|id| !id.is_empty()) {
        if !ids.iter().any(|seen| seen == id) {
            ids.push(id.to_string());
        }
    }
    ids
}

/// `resolveUsableDatasetIds`: the datasets `probe` finds captchas of the wanted kind in. A
/// configured dataset this provider cannot serve from is left out rather than failing every
/// challenge that picks it, so a dataset can be named before every pronode has loaded it.
pub async fn resolve_usable_dataset_ids<F, Fut>(dataset_ids: &[String], solved: bool, probe: F, logger: &Logger) -> Result<Vec<String>, Thrown>
where
    F: Fn(String) -> Fut,
    Fut: std::future::Future<Output = Result<(), Thrown>>,
{
    let mut usable: Vec<String> = Vec::new();
    for dataset_id in dataset_ids {
        match probe(dataset_id.clone()).await {
            Ok(()) => usable.push(dataset_id.clone()),
            Err(error) if is_prosopo_error(&error, &[ErrorCode::DbQueryFailed, ErrorCode::InvalidData]) => logger.warn(|| {
                LogRecord::msg("Configured image dataset has no usable captchas on this provider, leaving it out")
                    .with_data(json!({ "datasetId": dataset_id, "solved": solved }))
            }),
            Err(error) => return Err(error),
        }
    }
    Ok(usable)
}

pub struct Environment {
    pub config: ProsopoConfig,
    pub db: Option<Arc<ProviderDatabase>>,
    pub default_environment: String,
    pub logger: Logger,
    pub keyring: Keyring,
    pub pair: Option<KeyringPair>,
    pub auth_account: Option<KeyringPair>,
    pub env_id: String,
    pub ip_info_service: IpInfoService,
    pub ready: bool,
    pub dataset_id: Option<String>,
    /// `env.imageDatasetIds`: empty serves the default dataset.
    pub image_dataset_ids: Vec<String>,
    pub unlabelled_dataset_id: Option<String>,
    pub database_builder: DatabaseBuilder,
    pub source: Arc<dyn Source>,
}

impl Environment {
    /// The pair is the one given, or the one the configured account secret makes.
    pub fn new(config: ProsopoConfig, pair: Option<KeyringPair>, auth_account: Option<KeyringPair>) -> Result<Environment, Thrown> {
        let default_environment: String = config.default_environment.clone();
        let pair: Option<KeyringPair> = match pair {
            Some(pair) => Some(pair),
            None => Some(
                get_pair(config.account.secret.as_deref().map(Secret::Text), None, None, None)
                    .map_err(|error| raw(error.to_string()))?,
            ),
        };
        let logger: Logger = get_logger(parse_log_level(Some(&config.log_level), LogLevel::Info), "ProsopoEnvironment");
        let mut keyring: Keyring = Keyring::new(KeyringOptions::default()).map_err(|error| raw(error.to_string()))?;
        if let Some(pair) = &pair {
            keyring.add_pair(pair.clone()).map_err(|error| raw(error.to_string()))?;
        }
        let env_id: String = random_as_hex(32).chars().take(32).collect();
        let ip_info_service: IpInfoService = IpInfoService::new(IpInfoServiceConfig {
            maxmind_city_db_path: config.maxmind_city_db_path.clone().or_else(|| config.maxmind_db_path.clone()).map(PathBuf::from),
            maxmind_asn_db_path: config.maxmind_asn_db_path.clone().map(PathBuf::from),
            ipapi_url: config.ip_api.as_ref().map(|ip_api| ip_api.base_url.clone()),
            ipapi_key: config.ip_api.as_ref().map(|ip_api| ip_api.api_key.clone()),
            logger: Some(logger.clone()),
        })
        .with_lookup_cache(DEFAULT_LOOKUP_CACHE);
        logger.info(|| {
            LogRecord::msg("Environment initialized").with_data(json!({
                "envId": env_id,
                "defaultEnvironment": default_environment,
                "logLevel": config.log_level,
                "maxmindDbPath": config.maxmind_db_path.clone().filter(|path| !path.is_empty()).unwrap_or_else(|| "not configured".to_string()),
            }))
        });
        Ok(Environment {
            config,
            db: None,
            default_environment,
            logger,
            keyring,
            pair,
            auth_account,
            env_id,
            ip_info_service,
            ready: false,
            dataset_id: None,
            image_dataset_ids: Vec::new(),
            unlabelled_dataset_id: None,
            database_builder: default_database_builder(),
            source: Arc::new(SystemSource),
        })
    }

    /// `getSigner`: the pair, registered with the keyring.
    pub fn get_signer(&mut self) -> Result<KeyringPair, ProsopoError> {
        let context = || ErrorRecord::new().with("failedFuncName", "getSigner");
        let pair: KeyringPair = self
            .pair
            .clone()
            .ok_or_else(|| env_error(ErrorCode::ConfigInvalid, "ENV-1", "Signer undefined").with_context(context()))?;
        let registered: KeyringPair = self.keyring.add_pair(pair).map_err(|error| {
            env_error(ErrorCode::ConfigInvalid, "ENV-2", "Signer undefined").with_cause(raw(error.to_string())).with_context(context())
        })?;
        self.pair = Some(registered.clone());
        Ok(registered)
    }

    pub fn get_db(&self) -> Result<Arc<ProviderDatabase>, ProsopoError> {
        self.db.clone().ok_or_else(db_not_set_up)
    }

    pub fn get_pair(&self) -> Result<KeyringPair, ProsopoError> {
        self.pair.clone().ok_or_else(|| env_error(ErrorCode::Unexpected, "ENV-5", "pair not setup! Please call isReady() first"))
    }

    /// `isReady`: unlocks and registers the pair, connects the database (in the background in
    /// maintenance mode, so a database that is down cannot stop the provider starting), picks
    /// the default dataset, and opens the IP information databases. Once only.
    pub async fn is_ready(&mut self) -> Result<(), ProsopoError> {
        if self.ready {
            self.logger.debug(|| LogRecord::msg("Environment is already ready"));
            return Ok(());
        }
        match self.get_ready().await {
            Ok(()) => {
                self.ready = true;
                Ok(())
            }
            Err(error) => Err(env_error(ErrorCode::ServiceNotReady, "ENV-6", "Environment not ready").with_cause(error)),
        }
    }

    async fn get_ready(&mut self) -> Result<(), Thrown> {
        if let (Some(pair), Some(password)) = (&self.pair, self.config.account.password.as_deref().filter(|password| !password.is_empty())) {
            if pair.is_locked() {
                pair.unlock(Some(password)).map_err(|error| raw(error.to_string()))?;
            }
        }
        self.get_signer()?;
        let maintenance_mode: bool = is_maintenance_mode();
        if maintenance_mode {
            self.logger.warn(|| {
                LogRecord::msg(
                    "MAINTENANCE_MODE=true — connecting to DB in the background so admin endpoints stay available; captcha path short-circuits",
                )
            });
            if self.db.is_none() {
                self.connect_database_in_background();
            }
        } else if self.db.is_none() {
            self.import_database().await?;
        } else if let Some(db) = self.db.clone().filter(|db| !db.connected()) {
            self.logger.warn(|| LogRecord::msg("Database connection is not ready (state: 0), reconnecting..."));
            db.connect().await?;
            self.logger.info(|| LogRecord::msg("Connected to db"));
        }
        if let (false, Some(db), None) = (maintenance_mode, self.db.clone(), &self.dataset_id) {
            let pinned: Option<String> = std::env::var(DEFAULT_DATASET_ID_ENV).ok();
            match resolve_default_dataset_id(&db, pinned.as_deref()).await {
                Ok(Some(dataset_id)) => {
                    self.logger.info(|| LogRecord::msg("Default dataset ID set").with_data(json!({ "datasetId": dataset_id })));
                    self.dataset_id = Some(dataset_id);
                }
                Ok(None) => self.logger.warn(|| no_default_dataset_record(pinned.as_deref())),
                Err(error) => self.logger.warn(|| {
                    LogRecord::msg("Failed to get default dataset ID").with_data(json!({ "error": thrown_message(&error) }))
                }),
            }
        }
        if let (false, Some(db)) = (maintenance_mode, self.db.clone()) {
            self.resolve_image_datasets(&db).await;
        }
        self.ip_info_service.initialize().map_err(|error| raw(error.to_string()))?;
        Ok(())
    }

    /// `resolveImageDatasets`: the unlabelled dataset must hold unsolved captchas and each
    /// rotation dataset solved ones. A failed lookup leaves the default dataset serving.
    async fn resolve_image_datasets(&mut self, db: &Arc<ProviderDatabase>) {
        let probe = |solved: bool| {
            move |dataset_id: String| {
                let db: Arc<ProviderDatabase> = db.clone();
                async move { db.get_random_captcha(solved, &dataset_id, Some(1.0)).await.map(|_| ()) }
            }
        };
        let configured = |name: &str| parse_dataset_id_list(std::env::var(name).ok().as_deref());
        let resolved: Result<(Option<String>, Vec<String>), Thrown> = async {
            let unlabelled: Option<String> =
                resolve_usable_dataset_ids(&configured(UNLABELLED_DATASET_ID_ENV), false, probe(false), &self.logger).await?.into_iter().next();
            let rotation: Vec<String> =
                configured(IMAGE_DATASET_IDS_ENV).into_iter().filter(|dataset_id| Some(dataset_id) != unlabelled.as_ref()).collect();
            Ok((unlabelled.clone(), resolve_usable_dataset_ids(&rotation, true, probe(true), &self.logger).await?))
        }
        .await;
        match resolved {
            Ok((unlabelled, rotation)) => {
                self.logger.info(|| {
                    LogRecord::msg("Image datasets resolved").with_data(json!({ "imageDatasetIds": rotation, "unlabelledDatasetId": unlabelled }))
                });
                self.unlabelled_dataset_id = unlabelled;
                self.image_dataset_ids = rotation;
            }
            Err(error) => self.logger.warn(|| {
                LogRecord::msg("Failed to resolve the image dataset rotation; serving the default dataset").with_data(json!({ "error": thrown_message(&error) }))
            }),
        }
    }

    /// `buildDatabase`: the database of the current environment, not connected, or none when
    /// it has none configured.
    pub fn build_database(&self) -> Result<Option<ProviderDatabase>, Thrown> {
        let Some(database) = self.config.database.as_ref().and_then(|databases| databases.get(&self.default_environment)) else {
            return Ok(None);
        };
        let settings: DatabaseSettings = DatabaseSettings {
            url: database.endpoint.clone(),
            dbname: database.dbname.clone(),
            auth_source: database.auth_source.clone(),
            redis: RedisSettings {
                url: Some(self.config.redis_connection.url.clone()),
                password: Some(self.config.redis_connection.password.clone()),
                index_name: None,
            },
        };
        (self.database_builder)(&settings, &self.logger).map(Some)
    }

    /// `importDatabase`: the database built and connected.
    pub async fn import_database(&mut self) -> Result<(), ProsopoError> {
        let import = async {
            if let Some(db) = self.build_database()? {
                let db: Arc<ProviderDatabase> = Arc::new(db);
                self.db = Some(db.clone());
                db.connect().await?;
            }
            Ok::<(), Thrown>(())
        };
        import.await.map_err(|error: Thrown| {
            let environment: Option<String> = self
                .config
                .database
                .as_ref()
                .and_then(|databases| databases.get(&self.default_environment))
                .map(|database| database.database_type.clone());
            let mut context: ErrorRecord = ErrorRecord::new();
            if let Some(environment) = environment {
                context = context.with("environment", environment);
            }
            env_error(ErrorCode::DbQueryFailed, "ENV-7", "Failed to import database engine").with_cause(error).with_context(context)
        })
    }

    /// `connectDatabaseInBackground`: the database built and set at once, connecting in the
    /// background; a failure is logged rather than returned.
    pub fn connect_database_in_background(&mut self) {
        match self.build_database() {
            Ok(Some(db)) => {
                let db: Arc<ProviderDatabase> = Arc::new(db);
                self.db = Some(db.clone());
                let logger: Logger = self.logger.clone();
                tokio::spawn(async move {
                    if let Err(error) = db.connect().await {
                        logger.warn(|| {
                            LogRecord::msg("Background DB connection failed in maintenance mode; admin endpoints will retry on demand")
                                .with_data(json!({ "error": thrown_message(&error) }))
                        });
                    }
                });
            }
            Ok(None) => {}
            Err(error) => self.logger.warn(|| {
                LogRecord::msg("Failed to create DB handle in maintenance mode; admin endpoints will be unavailable until restart")
                    .with_data(json!({ "error": thrown_message(&error) }))
            }),
        }
    }
}
