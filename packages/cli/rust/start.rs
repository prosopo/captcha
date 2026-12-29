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

//! start.ts and startProviderApi.ts for the routes the Rust provider serves so far.
//!
//! While the Node provider still runs beside it (MIGRATION.md §3), this one leaves the start-up
//! cleanup and the cron schedulers to Node: each must run in exactly one implementation. With
//! `--sole` (phase 6) it runs them itself.

use axum::Router;
use prosopo_api_router::{request_logger, AdminKey, AuthState};
use prosopo_database::provider::ProviderDatabase;
use prosopo_env::ProviderEnvironment;
use prosopo_keyring::KeyringPair;
use prosopo_locale::{default_locales_directory, locales_directory, I18n};
use prosopo_logger::{parse_log_level, LogLevel, LogRecord, Logger};
use prosopo_provider::api::block::{BlockState, HardBlockVerdictCache};
use prosopo_provider::api::captcha::CaptchaState;
use prosopo_provider::api::challenge::{ChallengeState, FreshSeeds, SeedSource};
use prosopo_provider::tasks::detection::{DetectorBundlePool, PayloadDecoder, DEFAULT_DETECTOR_POOL_DIR};
use prosopo_provider::api::domain::DomainState;
use prosopo_load_balancer::ProviderDirectory;
use prosopo_env::is_maintenance_mode;
use prosopo_provider::api::admin::{AdminContext, AdminState};
use prosopo_provider::tasks::scheduled_task_lease::AbortSignal;
use prosopo_provider::tasks::schedulers::{get_client_list, start_scheduler, store_commitments_external, update_spam_email_domains};
use prosopo_provider::tasks::spam_sync::UpdateSpamEmailDomainsOptions;
use prosopo_types::client::ScheduledTaskNames;
use prosopo_types::config::{ScheduleConfig, ScheduledTasksConfig};
use prosopo_provider::api::pipeline::AdminGate;
use prosopo_provider::api::rules::RuleRoutesState;
use prosopo_provider::api::verify::VerifyState;
use prosopo_provider::tasks::decision::{DecisionMachineRunner, RunnerLimits};
use prosopo_provider::tasks::verify::VerifyServices;
use prosopo_provider::api::maintenance::MaintenanceMode;
use prosopo_provider::api::healthz_geo::{fetch_healthz_probe, read_healthz_geo_config, CountryLookup, HealthzGeoRouter, HealthzProbe};
use prosopo_provider::api::metrics::{metrics_enabled, ProcessSource, ProviderMetrics};
use prosopo_provider::api::pipeline::{pipeline, rate_limiters, IpInfoLookup, PipelineState};
use prosopo_provider::api::public::{DatabaseRedisStatuses, EnvReader, PublicState};
use prosopo_provider::api::{admin_auth_options, provider_app};
use prosopo_types::config::ProsopoConfig;
use prosopo_types::ipapi::{AccountSighting, IpInfoResponse};
use prosopo_user_access_policy::api::get_api_rule_rate_limits;
use serde_json::json;
use std::future::Future;
use std::net::{Ipv4Addr, Ipv6Addr, SocketAddr};
use std::pin::Pin;
use std::sync::Arc;
use tokio::net::TcpListener;

/// `version` from util: the build's `PROSOPO_PACKAGE_VERSION`, else the running one, else `dev`.
pub fn version() -> String {
    option_env!("PROSOPO_PACKAGE_VERSION")
        .filter(|version| !version.is_empty())
        .map(str::to_string)
        .or_else(|| std::env::var("PROSOPO_PACKAGE_VERSION").ok().filter(|version| !version.is_empty()))
        .unwrap_or_else(|| "dev".to_string())
}

/// The environment's IP information service, for the healthz geo steering.
struct EnvironmentCountries(Arc<ProviderEnvironment>);

impl CountryLookup for EnvironmentCountries {
    fn is_available(&self) -> bool {
        self.0.ip_info_service.is_available()
    }

    fn country(&self, ip: &str) -> Option<String> {
        self.0.ip_info_service.country(ip)
    }
}

/// `app.listen(port)`: every interface, IPv6 and IPv4 together where the host has IPv6.
async fn listen(port: u16) -> std::io::Result<TcpListener> {
    match TcpListener::bind(SocketAddr::from((Ipv6Addr::UNSPECIFIED, port))).await {
        Ok(listener) => Ok(listener),
        Err(_) => TcpListener::bind(SocketAddr::from((Ipv4Addr::UNSPECIFIED, port))).await,
    }
}

/// Resolves on SIGTERM or Ctrl-C.
async fn shutdown_signal() {
    let interrupt = async {
        let _ = tokio::signal::ctrl_c().await;
    };
    #[cfg(unix)]
    let terminate = async {
        match tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate()) {
            Ok(mut signal) => {
                signal.recv().await;
            }
            Err(_) => std::future::pending::<()>().await,
        }
    };
    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();
    tokio::select! {
        () = interrupt => {},
        () = terminate => {},
    }
}

/// What the app is built from, besides the config: the keys, the database (none in tests), the
/// lookups, and the environment variables read per request.
pub struct AppParts {
    pub config: ProsopoConfig,
    pub pair: Option<KeyringPair>,
    pub auth_account: Option<KeyringPair>,
    pub logger: Logger,
    pub db: Option<Arc<ProviderDatabase>>,
    pub countries: Arc<dyn CountryLookup>,
    pub ip_info: Option<Arc<dyn IpInfoLookup>>,
    pub probe: HealthzProbe,
    pub env: EnvReader,
    pub i18n: Arc<I18n>,
    pub version: String,
    /// The detector decoders, which are not public source (MIGRATION.md §4.1); without them a
    /// challenge's SIMD readings are dropped.
    pub decoder: Option<Arc<dyn PayloadDecoder>>,
    /// Where render seeds come from; fresh random bytes unless a test pins them.
    pub seeds: Arc<dyn SeedSource>,
    /// `env.datasetId`, which image challenges draw from unless they name a dataset.
    pub dataset_id: Option<String>,
    /// `env.imageDatasetIds`, which image challenges draw from, when set, instead of the default.
    pub image_dataset_ids: Vec<String>,
    /// `env.unlabelledDatasetId`, where ungraded rounds come from.
    pub unlabelled_dataset_id: Option<String>,
}

/// startProviderApi's app for the routes ported so far, and its healthz geo router, which the
/// caller starts and stops.
pub fn provider_router(parts: AppParts) -> (Router, Arc<HealthzGeoRouter>) {
    let AppParts { config, pair, auth_account, logger, db, countries, ip_info, probe, env, i18n, version, decoder, seeds, dataset_id, image_dataset_ids, unlabelled_dataset_id } = parts;
    let geo: Arc<HealthzGeoRouter> =
        Arc::new(HealthzGeoRouter::with_probe(read_healthz_geo_config(env.as_ref(), Some(&logger)), countries, probe, Some(logger.clone())));
    let metrics: Option<Arc<ProviderMetrics>> =
        metrics_enabled(env.as_ref()).then(|| Arc::new(ProviderMetrics::new(env("MAINTENANCE_MODE").as_deref(), ProcessSource::current())));
    attach_central_db_streamer(db.as_deref(), config.mongo_captcha_uri.as_deref(), &logger);
    let node_env: Option<String> = env("NODE_ENV");
    let unlimited: bool = node_env.as_deref() == Some("test") || config.default_environment == "development";
    let limiters = if unlimited {
        Vec::new()
    } else {
        let configured = config.rate_limits.0.iter().map(|(path, limit)| (path.clone(), limit.window_ms.get(), limit.limit.get()));
        let rules = get_api_rule_rate_limits(env.as_ref());
        let rules = rules.iter().map(|(route, limit)| (route.path().to_string(), limit.window_ms as f64, limit.limit as f64)).collect::<Vec<_>>();
        let redis_db: Option<Arc<ProviderDatabase>> = db.clone();
        let redis: prosopo_provider::api::rate_limit_store::RedisSource = Arc::new(move || {
            redis_db.as_ref().and_then(|db| db.get_redis_connection().ok()).map(|connection| Arc::new(connection) as Arc<dyn prosopo_provider::api::rate_limit_store::RateLimitRedis>)
        });
        let mut limiters = rate_limiters(configured.chain(rules), redis, &logger);
        if prosopo_provider::api::siteverify::is_siteverify_enabled(&|name: &str| env(name)) {
            limiters.push(prosopo_provider::api::pipeline::siteverify_rate_limiter(&|name: &str| env(name), &logger));
        }
        limiters
    };
    let pair_address: Option<String> = pair.as_ref().and_then(|pair| pair.address().ok());
    let signing_pair: Option<KeyringPair> = pair.clone();
    let admin_key = |pair: Option<KeyringPair>| pair.map(|pair| Arc::new(pair) as Arc<dyn AdminKey>);
    let auth: AuthState = AuthState {
        pair: admin_key(pair),
        auth_account: admin_key(auth_account),
        options: admin_auth_options(env.as_ref(), Some(&config.host)),
    };
    let pool_dir: String = env("PROSOPO_DETECTOR_POOL_DIR").unwrap_or_else(|| DEFAULT_DETECTOR_POOL_DIR.to_string());
    let pool: DetectorBundlePool = DetectorBundlePool::load_from_dir(std::path::Path::new(&pool_dir), &logger, env("PROSOPO_DETECTOR_POOL_RELEASE").as_deref());
    let shared_pool = Arc::new(std::sync::RwLock::new(Arc::new(pool)));
    let pool_push_keys: prosopo_provider::api::body::PoolPushKeys = Arc::new(auth.pair.iter().chain(auth.auth_account.iter()).cloned().collect());
    let verdict_cache: Arc<HardBlockVerdictCache> = Arc::new(HardBlockVerdictCache::default());
    let log_level: LogLevel = parse_log_level(Some(&config.log_level), LogLevel::Info);
    let gate: AdminGate = AdminGate {
        auth,
        rules: Arc::new(RuleRoutesState {
            db: db.clone(),
            cache: verdict_cache.clone(),
            logger: logger.clone(),
            log_level,
            router: std::sync::OnceLock::new(),
        }),
    };
    let maintenance: Arc<MaintenanceMode> = Arc::new(MaintenanceMode::from_env(env("MAINTENANCE_MODE").as_deref()));
    let siteverify_enabled: bool = prosopo_provider::api::siteverify::is_siteverify_enabled(&|name: &str| env(name));
    let pipeline_state: Arc<PipelineState> = Arc::new(PipelineState {
        limiters,
        logger: logger.clone(),
        node_env,
        ip_info: ip_info.clone(),
        admin_keys: gate.auth.auth_account.iter().chain(gate.auth.pair.iter()).cloned().collect(),
        allowed_paths: siteverify_enabled.then(|| prosopo_provider::api::siteverify::SITEVERIFY_PATH.to_string()).into_iter().collect(),
        db: db.clone(),
        maintenance: maintenance.clone(),
    });
    let services: Option<Arc<VerifyServices>> = db.clone().map(|db| {
            Arc::new(VerifyServices {
                decisions: Arc::new(DecisionMachineRunner::new(db.clone(), metrics.clone(), RunnerLimits::from_env(&|name: &str| env(name)))),
                db,
                write_queue: std::sync::OnceLock::new(),
                usage_counters: std::sync::OnceLock::new(),
                logger: logger.clone(),
                ip_info,
                verdict_cache: verdict_cache.clone(),
                dns_servers: config.dns_servers.clone(),
            })
        });
    let assign_secret: Arc<prosopo_provider::api::detector::AssignSecret> = Arc::default();
    let admin: Arc<AdminState> = Arc::new(AdminState {
        context: services.clone().map(|services| {
            Arc::new(AdminContext {
                services,
                maintenance: maintenance.clone(),
                metrics: metrics.clone(),
                pool: shared_pool.clone(),
                pool_dir: std::path::PathBuf::from(&pool_dir),
                assign_secret: assign_secret.clone(),
            })
        }),
        log_level,
        router: std::sync::OnceLock::new(),
    });
    let verify: Arc<VerifyState> = Arc::new(VerifyState {
        services,
        maintenance: maintenance.clone(),
        metrics: metrics.clone(),
        providers: Arc::new(ProviderDirectory::default()),
        default_environment: config.default_environment.clone(),
        address: pair_address,
        host: config.host.clone(),
        siteverify_enabled,
        siteverify_policies: std::sync::Mutex::new(prosopo_types::siteverify::SiteverifyPolicyCache::default()),
    });
    let block: Arc<BlockState> = Arc::new(BlockState {
        db: db.clone(),
        cache: verdict_cache,
        metrics: metrics.clone(),
        maintenance: maintenance.clone(),
        inspector: std::sync::OnceLock::new(),
    });
    let domain: Arc<DomainState> = Arc::new(DomainState { db: db.clone(), maintenance: maintenance.clone(), metrics: metrics.clone() });
    let challenge: Arc<ChallengeState> = Arc::new(ChallengeState {
        services: verify.services.clone(),
        maintenance: maintenance.clone(),
        metrics: metrics.clone(),
        pair: signing_pair,
        pool: shared_pool.clone(),
        decoder: decoder,
        seeds,
        audio: std::sync::OnceLock::new(),
        puzzle: prosopo_provider::tasks::puzzle::PuzzleAssets::default(),
        dataset_id,
        image_dataset_ids,
        unlabelled_dataset_id,
        captcha_counts: config.captchas.clone(),
        env: env.clone(),
        session_id_prefix: prosopo_provider::tasks::frictionless::session_id_prefix(Some(&config.host)),
        pool_dir: pool_dir.clone(),
        assign_secret,
        frictionless: prosopo_provider::api::frictionless::FrictionlessConfig {
            penalties: config.penalties.clone(),
            l_rules: config.l_rules.as_ref().map(|rules| rules.iter().map(|(language, penalty)| (language.clone(), serde_json::json!(penalty.get()))).collect()),
            host: config.host.clone(),
            phrase_bank: prosopo_provider::honeypot::PhraseBank::default(),
            stun_probe: config.stun_probe.clone(),
        },
    });
    let captcha: Arc<CaptchaState> = Arc::new(CaptchaState { challenge, db: db.clone(), maintenance, metrics: metrics.clone(), dns_servers: config.dns_servers.clone() });
    let rest: Router = pipeline(pipeline_state, request_logger(log_level), i18n, gate, admin, verify, block, domain, captcha);
    let external_store = config.mongo_captcha_uri.as_deref().filter(|uri| !uri.is_empty()).map(|_| {
        Arc::new(prosopo_provider::api::public::ExternalStoreCompletedAtReader::new(Arc::new(DatabaseRedisStatuses(db.clone()))))
    });
    let state: PublicState = PublicState {
        host: config.host.clone(),
        version,
        geo: geo.clone(),
        redis: Arc::new(DatabaseRedisStatuses(db)),
        logger,
        metrics,
        env,
        rest,
        pool_push_keys,
        decision_machine_runtimes: prosopo_provider::api::public::supported_decision_machine_runtimes(),
        external_store,
    };
    (provider_app(Arc::new(state)), geo)
}

/// tasks.ts's constructor: with `config.mongoCaptchaUri` set, every captcha record and session
/// is sent to the central database as it is written, and marked stored when it lands.
fn attach_central_db_streamer(db: Option<&ProviderDatabase>, uri: Option<&str>, logger: &Logger) {
    let (Some(db), Some(uri)) = (db, uri.filter(|uri| !uri.is_empty())) else {
        return;
    };
    if db.has_central_db_streamer() {
        return;
    }
    match prosopo_database::streamer::CentralDbStreamer::connect_to(uri, logger.clone()) {
        Ok(streamer) => {
            db.set_central_db_streamer(Arc::new(streamer));
            logger.info(|| LogRecord::msg("Central DB streamer initialized for real-time captcha data streaming"));
        }
        Err(error) => logger.error(|| LogRecord::msg("Central DB streamer could not be created").with_err(error.to_string())),
    }
}

/// `localesDirectory` beside the executable, else the source tree's.
pub fn locales() -> Arc<I18n> {
    let beside: Option<std::path::PathBuf> = std::env::current_exe()
        .ok()
        .and_then(|executable| executable.parent().map(|directory| locales_directory(directory, |path| path.exists())))
        .filter(|directory| directory.exists());
    Arc::new(I18n::load(&beside.unwrap_or_else(default_locales_directory)))
}

/// The environment's IP information service, for the request signals.
struct EnvironmentIpInfo(Arc<ProviderEnvironment>);

impl IpInfoLookup for EnvironmentIpInfo {
    fn is_available(&self) -> bool {
        self.0.ip_info_service.is_available()
    }

    fn lookup<'a>(&'a self, ip: &'a str) -> Pin<Box<dyn Future<Output = IpInfoResponse> + Send + 'a>> {
        Box::pin(self.0.ip_info_service.lookup(ip))
    }

    fn account_sighting<'a>(&'a self, site_key: &'a str, account: &'a str) -> Pin<Box<dyn Future<Output = Option<AccountSighting>> + Send + 'a>> {
        Box::pin(self.0.ip_info_service.account_sighting(site_key, account))
    }
}

/// What `start` builds the app from: the ready environment's keys, database and lookups, the
/// process environment, and the real health probe.
pub fn app_parts(env: Arc<ProviderEnvironment>) -> AppParts {
    AppParts {
        config: env.config.clone(),
        pair: env.pair.clone(),
        auth_account: env.auth_account.clone(),
        logger: env.logger.clone(),
        db: env.db.clone(),
        countries: Arc::new(EnvironmentCountries(env.clone())),
        ip_info: Some(Arc::new(EnvironmentIpInfo(env.clone()))),
        probe: fetch_healthz_probe(),
        env: Arc::new(|name: &str| std::env::var(name).ok()),
        i18n: locales(),
        version: version(),
        decoder: None,
        seeds: Arc::new(FreshSeeds),
        dataset_id: env.dataset_id.clone(),
        image_dataset_ids: env.image_dataset_ids.clone(),
        unlabelled_dataset_id: env.unlabelled_dataset_id.clone(),
    }
}

/// [`app_parts`] with the detector decoders a private build supplies.
pub fn app_parts_with(env: Arc<ProviderEnvironment>, decoder: Option<Arc<dyn PayloadDecoder>>) -> AppParts {
    AppParts { decoder, ..app_parts(env) }
}

/// The configured schedulers, each its job at its schedule (start.ts). None in maintenance
/// mode, whose database the jobs would only log failures against.
fn start_schedulers(env: &ProviderEnvironment) -> Vec<tokio::task::JoinHandle<()>> {
    let (Some(db), Some(_)) = (env.db.clone(), env.pair.as_ref()) else {
        return Vec::new();
    };
    if is_maintenance_mode() {
        return Vec::new();
    }
    let logger: Logger = env.logger.clone();
    let config = &env.config;
    let schedule = |pick: fn(&ScheduledTasksConfig) -> Option<&ScheduleConfig>| {
        config.scheduled_tasks.as_ref().and_then(pick).and_then(|scheduled| scheduled.schedule.clone())
    };
    let mut started: Vec<tokio::task::JoinHandle<()>> = Vec::new();
    let mut schedule_job = |name: ScheduledTaskNames, schedule: Option<String>, failure: &'static str, job: Box<dyn Fn(AbortSignal) -> JobFuture + Send + Sync>| {
        let Some(schedule) = schedule else {
            return;
        };
        match start_scheduler(name, &schedule, db.clone(), logger.clone(), job) {
            Ok(handle) => started.push(handle),
            Err(error) => logger.error(|| LogRecord::msg(failure).with_err(error.message().to_string())),
        }
    };
    let (captcha_db, captcha_uri, captcha_log) = (db.clone(), config.mongo_captcha_uri.clone(), logger.clone());
    schedule_job(
        ScheduledTaskNames::StoreCommitmentsExternal,
        schedule(|tasks| tasks.captcha_scheduler.as_ref()),
        "Failed to start scheduler:",
        Box::new(move |signal: AbortSignal| {
            let (db, uri, log) = (captcha_db.clone(), captcha_uri.clone(), captcha_log.clone());
            Box::pin(async move {
                if let Err(error) = store_commitments_external(&db, uri.as_deref(), &log, Some(&signal)).await {
                    log.error(|| LogRecord::msg("Error storing commitments externally").with_err(error.message().to_string()));
                }
            })
        }),
    );
    let (client_db, client_uri, client_log) = (db.clone(), config.mongo_client_uri.clone(), logger.clone());
    schedule_job(
        ScheduledTaskNames::GetClientList,
        schedule(|tasks| tasks.client_list_scheduler.as_ref()),
        "Failed to start client list scheduler",
        Box::new(move |_: AbortSignal| {
            let (db, uri, log) = (client_db.clone(), client_uri.clone(), client_log.clone());
            Box::pin(async move {
                if let Err(error) = get_client_list(&db, uri.as_deref(), &log).await {
                    log.error(|| LogRecord::msg("Error getting client list").with_err(error.message().to_string()));
                }
            })
        }),
    );
    let (spam_db, spam_urls, spam_log) = (db.clone(), config.spam_email_domains_urls.clone().unwrap_or_default(), logger.clone());
    let (spam_allowlist, spam_expiry_days) = (config.spam_email_domains_allowlist_urls.clone(), config.spam_email_domains_expiry_days.get());
    schedule_job(
        ScheduledTaskNames::UpdateSpamEmailDomains,
        schedule(|tasks| tasks.spam_email_domains_scheduler.as_ref()),
        "Failed to start spam email domains scheduler",
        Box::new(move |_: AbortSignal| {
            let (db, urls, log) = (spam_db.clone(), spam_urls.clone(), spam_log.clone());
            let options: UpdateSpamEmailDomainsOptions = UpdateSpamEmailDomainsOptions {
                blocklist_urls: urls,
                allowlist_urls: spam_allowlist.clone(),
                expiry_days: spam_expiry_days,
                dry_run: false,
                cache_dir: UpdateSpamEmailDomainsOptions::DEFAULT_CACHE_DIR.to_string(),
                now: None,
            };
            Box::pin(async move {
                if options.blocklist_urls.is_empty() {
                    log.warn(|| LogRecord::msg("No spam email domains URLs configured, skipping update"));
                    return;
                }
                if let Err(error) = update_spam_email_domains(&db, &log, &options).await {
                    log.error(|| LogRecord::msg("Error updating spam email domains").with_err(error.message().to_string()));
                }
            })
        }),
    );
    started
}

type JobFuture = std::pin::Pin<Box<dyn std::future::Future<Output = ()> + Send>>;

/// The environment made ready, then the API served on `port` (else the configured one) until
/// the process is told to stop. As the sole implementation it also cleans up after the last
/// run and starts the schedulers; beside the Node provider it leaves both to Node.
pub async fn start(env: ProviderEnvironment, port: Option<u16>, sole: bool) -> Result<(), String> {
    start_with(env, port, sole, None).await
}

/// [`start`], the API decoding detector payloads with `decoder`: the hook through which the
/// private build, whose decoders are not public source, runs the provider.
pub async fn start_with(mut env: ProviderEnvironment, port: Option<u16>, sole: bool, decoder: Option<Arc<dyn PayloadDecoder>>) -> Result<(), String> {
    let unsolved: f64 = crate::config::image_unsolved_count(&crate::Environment::from_process()).map_err(|error| error.to_string())?;
    env.config.captchas.unsolved.count = prosopo_types::number::JsNumber(unsolved);
    crate::retry::wait_for_environment(&mut env).await;
    let logger: Logger = env.logger.clone();
    logger.info(|| LogRecord::msg("Starting Prosopo API"));
    if sole {
        // start.ts does not wait for the clean-up, so the schedulers start at once.
        drop(env.cleanup());
        start_schedulers(&env);
    } else {
        logger.info(|| LogRecord::msg("Start-up cleanup and the schedulers are left to the Node provider while both run"));
    }
    let port: u16 = match (port, &env.config.server) {
        (Some(port), _) => port,
        (None, Some(server)) => {
            let configured: f64 = server.port.get();
            u16::try_from(configured as i64).ok().filter(|port| f64::from(*port) == configured).ok_or_else(|| format!("invalid port {configured}"))?
        }
        (None, None) => 0,
    };
    let (app, geo) = provider_router(app_parts_with(Arc::new(env), decoder));
    geo.start();
    let listener: TcpListener = listen(port).await.map_err(|error| format!("cannot listen on port {port}: {error}"))?;
    logger.info(|| LogRecord::msg("Prosopo app listening").with_data(json!({ "apiPort": port })));
    let served = axum::serve(listener, app.into_make_service_with_connect_info::<SocketAddr>()).with_graceful_shutdown(shutdown_signal()).await;
    geo.stop();
    served.map_err(|error| error.to_string())
}

#[cfg(test)]
mod tests {
    use super::{app_parts_with, AppParts};
    use crate::{get_config, Environment};
    use prosopo_env::{Environment as BaseEnvironment, ProviderEnvironment};
    use prosopo_keyring::{get_pair, KeyringPair, Secret};
    use prosopo_provider::tasks::detection::{DecodeFuture, PayloadDecoder, PoolBundleDecrypt};
    use prosopo_types::config::ProsopoConfig;
    use std::collections::HashMap;
    use std::sync::Arc;

    const DEV_PHRASE: &str = "bottom drive obey lake curtain smoke basket hold race lonely fit walk";

    struct Unused;

    impl PayloadDecoder for Unused {
        fn decrypt_simd_readings<'a>(&'a self, _encrypted: &'a str, _private_key: &'a str, _inner_config: &'a str) -> DecodeFuture<'a> {
            Box::pin(async { Err("unused".to_string()) })
        }

        fn decrypt_behavioral_data<'a>(&'a self, _encrypted: &'a str, _private_key: &'a str, _inner_config: &'a str) -> DecodeFuture<'a> {
            Box::pin(async { Err("unused".to_string()) })
        }

        fn decrypt_payload<'a>(&'a self, _payload: &'a str, _head_hash: &'a str, _bundle: &'a PoolBundleDecrypt) -> DecodeFuture<'a> {
            Box::pin(async { Err("unused".to_string()) })
        }
    }

    fn environment() -> Arc<ProviderEnvironment> {
        let variables: HashMap<String, String> = [("CADDY_DOMAIN", "localhost"), ("PROSOPO_IPAPI_KEY", "key"), ("PROSOPO_IPAPI_URL", "http://localhost")]
            .into_iter()
            .map(|(name, value)| (name.to_string(), value.to_string()))
            .collect();
        let config: ProsopoConfig = get_config(&Environment::from_map(variables), None, None, None, None).expect("a config");
        let pair: KeyringPair = get_pair(Some(Secret::Text(DEV_PHRASE)), None, None, None).expect("a pair");
        Arc::new(ProviderEnvironment(BaseEnvironment::new(config, Some(pair), None).expect("an environment")))
    }

    #[test]
    fn start_with_builds_the_router_from_the_decoder_it_is_given() {
        let decoder: Arc<dyn PayloadDecoder> = Arc::new(Unused);
        let parts: AppParts = app_parts_with(environment(), Some(decoder.clone()));
        assert!(parts.decoder.as_ref().is_some_and(|given| Arc::ptr_eq(given, &decoder)));
        assert!(app_parts_with(environment(), None).decoder.is_none());
    }
}
