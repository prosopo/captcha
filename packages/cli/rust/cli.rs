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

//! `prosopo-provider [--api] [--adminApi] [--sole] [command]` (cli.ts, argv.ts, reloader.ts), for
//! the public binary and for a private build that supplies the detector decoders.

use prosopo_database::errors::thrown_message;
use clap::Parser;
use crate::commands::{invocation, run as run_command, CommandExit, Invocation};
use crate::{get_config, start_with, Environment};
use prosopo_env::{Environment as ProviderEnvironmentBase, ProviderEnvironment};
use prosopo_keyring::{get_pair, KeyringPair, Secret};
use prosopo_logger::{get_logger, LogLevel, LogRecord, Logger};
use prosopo_types::config::{AccountConfig, ProsopoConfig};
use prosopo_util_crypto::U8aLike;
use prosopo_provider::tasks::detection::PayloadDecoder;
use serde_json::json;
use std::process::ExitCode;
use std::sync::Arc;

#[derive(Parser, Debug)]
#[command(name = "prosopo-provider", about = "CLI for Prosopo Provider", override_usage = "prosopo-provider [global options] <command> [options]")]
struct Cli {
    /// Start the provider API.
    #[arg(long, num_args = 0..=1, default_value_t = false, default_missing_value = "true")]
    api: bool,
    /// Accepted for compatibility; the API does not use it.
    #[arg(long = "adminApi", visible_alias = "admin-api", num_args = 0..=1, default_value_t = false, default_missing_value = "true")]
    admin_api: bool,
    /// Run as the only provider implementation: the start-up cleanup and the schedulers, which
    /// the Node provider runs while both serve (MIGRATION.md §3, phase 6).
    #[arg(long, default_value_t = false)]
    sole: bool,
    /// A command, and its arguments.
    #[arg(trailing_var_arg = true, allow_hyphen_values = true)]
    rest: Vec<String>,
}

fn pair(account: &AccountConfig) -> Result<KeyringPair, String> {
    let secret: Option<Secret<'_>> = account.secret.as_deref().map(Secret::Text);
    let address: Option<U8aLike<'_>> = account.address.as_deref().map(U8aLike::Str);
    get_pair(secret, address, None, None).map_err(|error| error.to_string())
}

async fn run(log: &Logger, decoder: Option<Arc<dyn PayloadDecoder>>) -> Result<CommandExit, String> {
    let load = || prosopo_dotenv::load_env(None, None, None, None, false).map_err(|error| error.to_string());
    load()?;
    let config: ProsopoConfig = get_config(&Environment::from_process(), None, None, None, None).map_err(|error| error.to_string())?;
    let provider_pair: KeyringPair = pair(&config.account)?;
    let auth_account: KeyringPair = pair(&config.auth_account)?;
    log.info(|| LogRecord::default().with_data(json!({ "pairAddress": provider_pair.address().ok() })));
    let cli: Cli = Cli::try_parse().map_err(|error| error.to_string())?;
    log.info(|| {
        LogRecord::default().with_data(json!({ "cliArgs": { "_": cli.rest, "api": cli.api, "adminApi": cli.admin_api, "admin-api": cli.admin_api } }))
    });
    let invocation: Invocation = invocation(&cli.rest);
    let mut exit: CommandExit = CommandExit::Success;
    if invocation != Invocation::None {
        let env: ProviderEnvironment =
            ProviderEnvironment(ProviderEnvironmentBase::new(config.clone(), Some(provider_pair.clone()), Some(auth_account.clone())).map_err(|error| thrown_message(&error))?);
        exit = run_command(invocation, env).await?;
    }
    if !cli.api {
        return Ok(exit);
    }
    log.info(|| LogRecord::msg("Starting API"));
    load()?;
    let env: ProviderEnvironment =
        ProviderEnvironment(ProviderEnvironmentBase::new(config, Some(provider_pair), Some(auth_account)).map_err(|error| thrown_message(&error))?);
    start_with(env, None, cli.sole, decoder).await?;
    Ok(exit)
}

/// The provider's command line: a command, then the API if `--api` is given, decoding detector
/// payloads with `decoder`.
pub async fn main_with(decoder: Option<Arc<dyn PayloadDecoder>>) -> ExitCode {
    let log: Logger = get_logger(LogLevel::Info, "cli");
    match run(&log, decoder).await {
        Ok(CommandExit::Success) => ExitCode::SUCCESS,
        Ok(CommandExit::Failure) => ExitCode::FAILURE,
        Err(error) => {
            log.error(|| LogRecord::default().with_err(error));
            ExitCode::FAILURE
        }
    }
}

#[cfg(test)]
mod tests {
    use super::Cli;
    use clap::Parser;

    fn parse(args: &[&str]) -> Cli {
        Cli::try_parse_from([&["prosopo-provider"], args].concat()).expect("parses")
    }

    #[test]
    fn reads_the_flags_as_yargs_does() {
        assert!(!parse(&[]).api);
        assert!(parse(&["--api"]).api);
        assert!(parse(&["--api=true"]).api);
        assert!(!parse(&["--api=false"]).api);
        assert!(parse(&["--api", "--adminApi"]).admin_api);
        assert!(parse(&["--admin-api"]).admin_api);
        assert_eq!(parse(&["ensure_indexes", "--foo"]).rest, vec!["ensure_indexes", "--foo"]);
        assert!(!parse(&["--api"]).sole);
        assert!(parse(&["--api", "--sole"]).sole);
    }
}
