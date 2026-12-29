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

//! prosopo.config.ts: `getConfig`, the provider's config from the environment through
//! `ProsopoConfigSchema`, refusing what the schema refuses.

use crate::process_env::{get_address, get_password, get_secret};
use crate::rate_limiter::get_rate_limit_config;
use prosopo_api_route::ValidationError;
use prosopo_logger::{parse_log_level, LogLevel};
use prosopo_types::config::{environment_types_schema, frictionless_penalties_schema, prosopo_config_schema, ProsopoConfig, SPAM_EMAIL_DOMAINS_DEFAULT_EXPIRY_DAYS};
use prosopo_util::{parse_integer, NumberBounds, NumericInput, ParseIntegerOptions};
use serde_json::{json, Map, Value};
use std::collections::HashMap;
use std::fmt;

/// The environment variables the config is read from.
pub struct Environment {
    variables: HashMap<String, String>,
}

impl Environment {
    pub fn from_process() -> Environment {
        Environment {
            variables: std::env::vars_os().map(|(name, value)| (name.to_string_lossy().into_owned(), value.to_string_lossy().into_owned())).collect(),
        }
    }

    pub fn from_map(variables: HashMap<String, String>) -> Environment {
        Environment { variables }
    }

    /// `process.env[name]`.
    pub fn get(&self, name: &str) -> Option<String> {
        self.variables.get(name).cloned()
    }

    /// `process.env[name]` unless empty, as `process.env[name] || …` reads it.
    pub fn truthy(&self, name: &str) -> Option<String> {
        self.get(name).filter(|value| !value.is_empty())
    }
}

#[derive(Debug, Clone, PartialEq)]
pub enum ConfigError {
    /// What zod's `parse` throws.
    Invalid(ValidationError),
    /// A number JS reads as ±Infinity, which the TS would accept and a JSON value cannot hold.
    Unrepresentable(String),
    /// The schema's output did not read as a config, which would be a bug in the schema.
    Unreadable(String),
    /// `integerFromEnv`'s `.expect`: a variable set to something other than an integer in its
    /// bounds, which the provider refuses to start on.
    Malformed(String),
}

impl fmt::Display for ConfigError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            ConfigError::Invalid(error) => write!(f, "{error}"),
            ConfigError::Unrepresentable(name) => write!(f, "{name} holds a number outside the range of a double"),
            ConfigError::Unreadable(error) => f.write_str(error),
            ConfigError::Malformed(name) => write!(f, "environment variable {name} is not an integer in range"),
        }
    }
}

impl std::error::Error for ConfigError {}

/// A JS value as `getConfig` builds it: `None` is `undefined`, which an object leaves out.
type JsValue = Option<Value>;

/// An object without its `undefined` entries.
fn object(entries: Vec<(&str, JsValue)>) -> Value {
    Value::Object(entries.into_iter().filter_map(|(key, value)| Some((key.to_string(), value?))).collect::<Map<String, Value>>())
}

fn string(value: Option<String>) -> JsValue {
    value.map(Value::String)
}

/// `integerFromEnv`: a set variable must be wholly an integer within `bounds`; unset or empty
/// is `fallback`.
fn integer_from_env(env: &Environment, name: &str, fallback: f64, bounds: NumberBounds) -> Result<Value, ConfigError> {
    let Some(text) = env.truthy(name) else {
        return Ok(json!(fallback));
    };
    let options: ParseIntegerOptions = ParseIntegerOptions { bounds, ..ParseIntegerOptions::default() };
    parse_integer(NumericInput::Str(&text), options).map(|value| json!(value)).map_err(|_| ConfigError::Malformed(name.to_string()))
}

/// start.ts's unsolved count: how many ungraded rounds an image challenge adds.
pub(crate) fn image_unsolved_count(env: &Environment) -> Result<f64, ConfigError> {
    let count: Value = integer_from_env(env, "PROSOPO_IMAGE_UNSOLVED_COUNT", 0.0, NumberBounds { min: Some(0.0), max: Some(5.0) })?;
    Ok(count.as_f64().unwrap_or(0.0))
}

/// `getMongoURI`.
fn mongo_uri(env: &Environment) -> String {
    let protocol: String = env.truthy("PROSOPO_DATABASE_PROTOCOL").unwrap_or_else(|| "mongodb".to_string());
    let srv: bool = protocol == "mongodb+srv";
    let password: String = env.truthy("PROSOPO_DATABASE_PASSWORD").unwrap_or_else(|| "root".to_string());
    let username: String = env.truthy("PROSOPO_DATABASE_USERNAME").unwrap_or_else(|| "root".to_string());
    let host: String = env.truthy("PROSOPO_DATABASE_HOST").unwrap_or_else(|| "localhost".to_string());
    let port: String = if srv { String::new() } else { format!(":{}", env.truthy("PROSOPO_DATABASE_PORT").unwrap_or_else(|| "27017".to_string())) };
    let retries: &str = if srv { "?retryWrites=true&w=majority" } else { "" };
    format!("{protocol}://{username}:{password}@{host}{port}/{retries}")
}

/// `JSON.parse` of a set variable, `None` when it is not JSON.
fn parsed(env: &Environment, name: &str) -> Result<Option<Value>, ConfigError> {
    let Some(text) = env.truthy(name) else {
        return Ok(None);
    };
    match serde_json::from_str::<Value>(&text) {
        Ok(value) => Ok(Some(value)),
        Err(error) if error.to_string().starts_with("number out of range") => Err(ConfigError::Unrepresentable(name.to_string())),
        Err(_) => Ok(None),
    }
}

/// A variable holding a JSON array of strings, else `undefined`.
fn string_list(env: &Environment, name: &str) -> Result<JsValue, ConfigError> {
    Ok(parsed(env, name)?.filter(|value| value.as_array().is_some_and(|items| items.iter().all(Value::is_string))))
}

fn account(env: &Environment, who: &str) -> Value {
    object(vec![
        ("address", string(get_address(env, Some(who)))),
        ("password", string(get_password(env, Some(who)))),
        ("secret", string(get_secret(env, Some(who)))),
    ])
}

/// `getConfig(captchaSolutionsConfig, captchaServeConfig, who, admin)`.
pub fn get_config(
    env: &Environment,
    captcha_solutions: Option<Value>,
    captcha_serve: Option<Value>,
    who: Option<&str>,
    admin: Option<&str>,
) -> Result<ProsopoConfig, ConfigError> {
    let output: Value = config_output(env, captcha_solutions, captcha_serve, who, admin)?;
    serde_json::from_value(output).map_err(|error| ConfigError::Unreadable(error.to_string()))
}

/// What `ProsopoConfigSchema.parse` returns for the environment.
pub(crate) fn config_output(
    env: &Environment,
    captcha_solutions: Option<Value>,
    captcha_serve: Option<Value>,
    who: Option<&str>,
    admin: Option<&str>,
) -> Result<Value, ConfigError> {
    let who: &str = who.unwrap_or("PROVIDER");
    let admin: &str = admin.unwrap_or("ADMIN");
    let default_environment: Value = match env.truthy("PROSOPO_DEFAULT_ENVIRONMENT") {
        Some(name) => environment_types_schema().validate(Some(&Value::String(name))).map_err(ConfigError::Invalid)?,
        None => json!("development"),
    };
    let penalties: Value = frictionless_penalties_schema()
        .validate(Some(&object(vec![
            ("PENALTY_OLD_TIMESTAMP", string(env.get("PENALTY_OLD_TIMESTAMP"))),
            ("PENALTY_ACCESS_RULE", string(env.get("PENALTY_ACCESS_RULE"))),
            ("PENALTY_UNVERIFIED_HOST", string(env.get("PENALTY_UNVERIFIED_HOST"))),
        ])))
        .map_err(ConfigError::Invalid)?;
    let port: Value = integer_from_env(env, "PROSOPO_API_PORT", 9229.0, NumberBounds { min: Some(0.0), max: Some(65535.0) })?;
    let proxy_count: Value = integer_from_env(env, "PROSOPO_PROXY_COUNT", 0.0, NumberBounds { min: Some(0.0), max: None })?;
    let database = || {
        object(vec![
            ("type", Some(json!("provider"))),
            ("endpoint", Some(json!(mongo_uri(env)))),
            ("dbname", string(env.get("PROSOPO_DATABASE_NAME"))),
            ("authSource", string(env.get("PROSOPO_DATABASE_AUTH_SOURCE"))),
        ])
    };
    let schedule = |name: &str| object(vec![("schedule", string(env.get(name)))]);
    let input: Value = object(vec![
        ("logLevel", Some(json!(parse_log_level(env.get("PROSOPO_LOG_LEVEL").as_deref(), LogLevel::Info).as_str()))),
        ("host", string(env.truthy("CADDY_DOMAIN"))),
        ("defaultEnvironment", Some(default_environment)),
        ("account", Some(account(env, who))),
        ("database", Some(json!({ "development": database(), "staging": database(), "production": database() }))),
        (
            "server",
            Some(json!({
                "baseURL": env.truthy("PROSOPO_API_BASE_URL").unwrap_or_else(|| "http://localhost".to_string()),
                "port": port,
            })),
        ),
        ("captchaSolutions", captcha_solutions),
        ("captchas", captcha_serve),
        ("penalties", Some(penalties)),
        ("mongoEventsUri", Some(json!(env.truthy("PROSOPO_MONGO_EVENTS_URI").unwrap_or_default()))),
        ("mongoCaptchaUri", Some(json!(env.truthy("PROSOPO_MONGO_CAPTCHA_URI").unwrap_or_default()))),
        ("mongoClientUri", Some(json!(env.truthy("PROSOPO_MONGO_CLIENT_URI").unwrap_or_default()))),
        (
            "redisConnection",
            Some(json!({
                "url": env.truthy("REDIS_CONNECTION_URL").unwrap_or_default(),
                "password": env.truthy("REDIS_CONNECTION_PASSWORD").unwrap_or_default(),
            })),
        ),
        ("rateLimits", Some(get_rate_limit_config(env))),
        ("proxyCount", Some(proxy_count)),
        (
            "scheduledTasks",
            Some(json!({
                "captchaScheduler": schedule("CAPTCHA_STORAGE_SCHEDULE"),
                "clientListScheduler": schedule("CLIENT_LIST_SCHEDULE"),
                "clientEntropyScheduler": schedule("CLIENT_ENTROPY_SCHEDULE"),
                "spamEmailDomainsScheduler": schedule("SPAM_EMAIL_DOMAINS_SCHEDULE"),
            })),
        ),
        ("lRules", Some(parsed(env, "L_RULES")?.unwrap_or_else(|| json!({})))),
        ("spamEmailDomainsUrls", string_list(env, "SPAM_EMAIL_DOMAINS_URLS")?),
        ("spamEmailDomainsAllowlistUrls", string_list(env, "SPAM_EMAIL_DOMAINS_ALLOWLIST_URLS")?),
        (
            "spamEmailDomainsExpiryDays",
            Some(integer_from_env(env, "SPAM_EMAIL_DOMAINS_EXPIRY_DAYS", SPAM_EMAIL_DOMAINS_DEFAULT_EXPIRY_DAYS, NumberBounds { min: Some(1.0), max: None })?),
        ),
        ("authAccount", Some(account(env, admin))),
        (
            "ipApi",
            Some(object(vec![("apiKey", string(env.get("PROSOPO_IPAPI_KEY"))), ("baseUrl", string(env.get("PROSOPO_IPAPI_URL")))])),
        ),
        ("maxmindDbPath", string(env.get("MAXMIND_DB_PATH"))),
        ("maxmindAsnDbPath", string(env.get("MAXMIND_ASN_DB_PATH"))),
        ("dnsServers", string_list(env, "PROSOPO_DNS_SERVERS")?),
        (
            "stunProbe",
            env.truthy("PROSOPO_STUN_PROBE_SOCKET")
                .zip(env.truthy("PROSOPO_STUN_URL"))
                .map(|(socket_path, url)| json!({ "socketPath": socket_path, "url": url })),
        ),
    ]);
    prosopo_config_schema().validate(Some(&input)).map_err(ConfigError::Invalid)
}

#[cfg(test)]
mod tests {
    use super::*;

    // integerFromEnv.unit.test.ts.
    const NAME: &str = "PROSOPO_TEST_INTEGER_FROM_ENV";

    fn env_with(value: Option<&str>) -> Environment {
        Environment::from_map(value.map(|value| (NAME.to_string(), value.to_string())).into_iter().collect())
    }

    fn port_bounds() -> NumberBounds {
        NumberBounds { min: Some(0.0), max: Some(65535.0) }
    }

    #[test]
    fn integer_from_env_returns_the_fallback_when_unset_or_empty() {
        for value in [None, Some("")] {
            assert_eq!(integer_from_env(&env_with(value), NAME, 9229.0, NumberBounds::default()).ok(), Some(json!(9229.0)), "{value:?}");
        }
    }

    #[test]
    fn integer_from_env_reads_a_whole_integer() {
        assert_eq!(integer_from_env(&env_with(Some("8080")), NAME, 9229.0, port_bounds()).ok(), Some(json!(8080.0)));
    }

    #[test]
    fn integer_from_env_refuses_a_partial_or_nan_value_naming_the_variable() {
        for value in ["80a", "abc", "1.5", "70000", "-1"] {
            match integer_from_env(&env_with(Some(value)), NAME, 9229.0, port_bounds()) {
                Err(ConfigError::Malformed(name)) => assert_eq!(name, NAME, "{value}"),
                other => panic!("{value}: {other:?}"),
            }
        }
    }

    fn unsolved_env(value: &str) -> Environment {
        Environment::from_map([("PROSOPO_IMAGE_UNSOLVED_COUNT".to_string(), value.to_string())].into_iter().collect())
    }

    #[test]
    fn image_unsolved_count_defaults_to_none_and_reads_up_to_five() {
        assert_eq!(image_unsolved_count(&Environment::from_map(Default::default())).ok(), Some(0.0));
        assert_eq!(image_unsolved_count(&unsolved_env("1")).ok(), Some(1.0));
        assert_eq!(image_unsolved_count(&unsolved_env("5")).ok(), Some(5.0));
    }

    #[test]
    fn image_unsolved_count_refuses_more_than_five_or_a_negative_count() {
        for value in ["6", "-1", "one"] {
            assert!(matches!(image_unsolved_count(&unsolved_env(value)), Err(ConfigError::Malformed(_))), "{value}");
        }
    }
}
