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

//! `prosopo-provider --api` against a live MongoDB and Redis Stack: the public routes, the
//! header check, and the captcha routes' refusal of a request with no body. Ignored by default; run
//! with `cargo test -p prosopo-cli --test binary -- --ignored`. MongoDB is
//! `127.0.0.1:${PROSOPO_TEST_MONGO_PORT:-27999}` with a `root`/`root` user, as the provider's
//! default connection string expects; Redis is `REDIS_CONNECTION_URL` (default
//! `redis://localhost:6379`) with `REDIS_CONNECTION_PASSWORD` (default `root`).

use std::io::{Read, Write};
use std::net::TcpStream;
use std::process::{Child, Command, Stdio};
use std::time::{Duration, Instant};

const PORT: u16 = 19_331;

fn get(path: &str) -> Option<String> {
    get_with(path, "")
}

fn get_with(path: &str, headers: &str) -> Option<String> {
    let mut stream: TcpStream = TcpStream::connect(("127.0.0.1", PORT)).ok()?;
    write!(stream, "GET {path} HTTP/1.1\r\nHost: localhost\r\n{headers}Connection: close\r\n\r\n").ok()?;
    let mut response: String = String::new();
    stream.read_to_string(&mut response).ok()?;
    Some(response)
}

struct Running(Child);

impl Drop for Running {
    fn drop(&mut self) {
        let _ = self.0.kill();
    }
}

#[test]
#[ignore = "needs MongoDB and Redis Stack"]
fn serves_the_phase_0_routes() {
    let directory: std::path::PathBuf = std::env::temp_dir().join("prosopo-provider-binary-test");
    std::fs::create_dir_all(&directory).expect("a working directory");
    let variable = |name: &str, default: &str| std::env::var(name).unwrap_or_else(|_| default.to_string());
    let child: Child = Command::new(env!("CARGO_BIN_EXE_prosopo-provider"))
        .arg("--api")
        .current_dir(&directory)
        .env_clear()
        .env("PATH", variable("PATH", "/usr/bin:/bin"))
        .env("CADDY_DOMAIN", "pronode9.example")
        .env("PROSOPO_IPAPI_KEY", "key")
        .env("PROSOPO_IPAPI_URL", "https://api.ipapi.is")
        .env("PROSOPO_PROVIDER_MNEMONIC", "bottom drive obey lake curtain smoke basket hold race lonely fit walk")
        .env("PROSOPO_ADMIN_ADDRESS", "5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty")
        .env("PROSOPO_DATABASE_HOST", "127.0.0.1")
        .env("PROSOPO_DATABASE_PORT", variable("PROSOPO_TEST_MONGO_PORT", "27999"))
        .env("PROSOPO_DATABASE_NAME", "provider_binary_test")
        .env("PROSOPO_DATABASE_AUTH_SOURCE", "admin")
        .env("REDIS_CONNECTION_URL", variable("REDIS_CONNECTION_URL", "redis://localhost:6379"))
        .env("REDIS_CONNECTION_PASSWORD", variable("REDIS_CONNECTION_PASSWORD", "root"))
        .env("PROSOPO_API_PORT", PORT.to_string())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .expect("the binary starts");
    let _running: Running = Running(child);
    let deadline: Instant = Instant::now() + Duration::from_secs(30);
    let healthz: String = loop {
        if let Some(response) = get("/healthz") {
            break response;
        }
        assert!(Instant::now() < deadline, "the API did not come up");
        std::thread::sleep(Duration::from_millis(200));
    };
    assert!(healthz.starts_with("HTTP/1.1 200 OK"), "{healthz}");
    assert!(healthz.ends_with("{\"ok\":true,\"host\":\"pronode9.example\"}"), "{healthz}");
    let details: String = get("/v1/prosopo/provider/public/details").expect("details");
    assert!(details.contains("\"message\":\"Provider online\""), "{details}");
    assert!(details.contains("{\"actor\":\"General\",\"isReady\":true"), "{details}");
    let metrics: String = get("/metrics").expect("metrics");
    assert!(metrics.contains("prosopo_redis_ready{actor=\"uap\"} 1"), "{metrics}");
    let unsigned: String = get("/v1/prosopo/provider/client/captcha/pow").expect("an answer");
    assert!(unsigned.starts_with("HTTP/1.1 401 Unauthorized"), "{unsigned}");
    let accounts: &str = "Prosopo-User: 5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY\r\nProsopo-Site-Key: 5FLSigC9HGRKVhB9FiEo4Y3koPsNmBmLJbpXg2mp1hXcS59Y\r\n";
    let unchecked: String = get_with("/v1/prosopo/provider/client/captcha/pow", accounts).expect("an answer");
    assert!(unchecked.starts_with("HTTP/1.1 400 Bad Request"), "{unchecked}");
}

/// The binary run with a command line and the minimum environment its config needs, `stdin`
/// piped in; no store is reached by the commands these tests run.
fn run_command(args: &[&str], stdin: &str, pool_dir: &std::path::Path) -> std::process::Output {
    let mut child: Child = Command::new(env!("CARGO_BIN_EXE_prosopo-provider"))
        .args(args)
        .current_dir(std::env::temp_dir())
        .env_clear()
        .env("PATH", std::env::var("PATH").unwrap_or_else(|_| "/usr/bin:/bin".to_string()))
        .env("CADDY_DOMAIN", "pronode9.example")
        .env("PROSOPO_IPAPI_KEY", "key")
        .env("PROSOPO_IPAPI_URL", "https://api.ipapi.is")
        .env("PROSOPO_PROVIDER_MNEMONIC", "bottom drive obey lake curtain smoke basket hold race lonely fit walk")
        .env("PROSOPO_ADMIN_ADDRESS", "5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty")
        .env("PROSOPO_DETECTOR_POOL_DIR", pool_dir)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .expect("the binary starts");
    child.stdin.take().expect("a stdin").write_all(stdin.as_bytes()).expect("writes stdin");
    child.wait_with_output().expect("the binary exits")
}

#[test]
fn a_command_this_release_does_not_have_exits_1() {
    let dir: tempfile::TempDir = tempfile::tempdir().expect("a dir");
    let output: std::process::Output = run_command(&["migrate_abuser_score_threshold"], "", dir.path());
    assert_eq!(output.status.code(), Some(1));
    let stderr: String = String::from_utf8_lossy(&output.stderr).into_owned();
    assert!(stderr.starts_with("Usage: prosopo-provider [global options] <command> [options]\n\nCommands:\n"), "{stderr}");
    assert!(stderr.ends_with("[boolean] [default: false]\n\nUnknown command: migrate_abuser_score_threshold\n"), "{stderr}");
    assert!(!String::from_utf8_lossy(&output.stdout).contains("cliArgs"), "a refused line exits before its arguments are logged");
    assert_eq!(run_command(&["version"], "", dir.path()).status.code(), Some(0));
    let help: std::process::Output = run_command(&["--api", "site_key_register", "--help"], "", dir.path());
    assert_eq!(help.status.code(), Some(0));
    assert!(String::from_utf8_lossy(&help.stdout).contains("prosopo-provider site_key_register <sitekey> <tier>\n\nRegister a Site Key\n"));
    let version: std::process::Output = run_command(&["--version"], "", dir.path());
    assert_eq!(version.status.code(), Some(0));
}

#[test]
fn detector_pool_set_writes_the_pool_from_stdin_and_exits_1_on_a_bad_one() {
    let dir: tempfile::TempDir = tempfile::tempdir().expect("a pool dir");
    let pool: &str = r#"{"bundles":{"b1":{"js":"x()","privateKey":"k","innerConfig":"c"}}}"#;
    assert_eq!(run_command(&["detector_pool_set"], pool, dir.path()).status.code(), Some(0));
    assert_eq!(std::fs::read_to_string(dir.path().join("b1.js")).expect("the bundle"), "x()");
    let generated: Vec<u8> = std::fs::read(dir.path().join(".assign-secret")).expect("a fresh assign secret");
    assert_eq!(generated.len(), 32);
    let carried: &str = r#"{"bundles":{"b1":{"js":"x()","privateKey":"k","innerConfig":"c"}},"assignSecret":"0707070707070707070707070707070707070707070707070707070707070707"}"#;
    assert_eq!(run_command(&["detector_pool_set"], carried, dir.path()).status.code(), Some(0));
    assert_eq!(std::fs::read(dir.path().join(".assign-secret")).expect("the pushed secret"), vec![7u8; 32]);
    let refused: std::process::Output = run_command(&["detector_pool_set"], r#"{"bundles":{"b2":{"js":"y()","privateKey":"k"}}}"#, dir.path());
    assert_eq!(refused.status.code(), Some(1));
    assert!(String::from_utf8_lossy(&refused.stderr).contains("Error writing detector pool"));
    assert!(dir.path().join("b1.js").exists(), "a refused pool leaves the last one in place");
}

#[test]
fn wraps_the_help_to_the_terminal_stdout_is() {
    let dir: tempfile::TempDir = tempfile::tempdir().expect("a dir");
    let stderr: std::path::PathBuf = dir.path().join("stderr");
    let binary: &str = env!("CARGO_BIN_EXE_prosopo-provider");
    let command: String = format!("stty cols 40; '{binary}' foo 2>'{}'", stderr.display());
    let status = Command::new("script")
        .args(["-q", "-e", "-c", &command, "/dev/null"])
        .env("CADDY_DOMAIN", "pronode9.example")
        .env("PROSOPO_IPAPI_KEY", "key")
        .env("PROSOPO_IPAPI_URL", "https://api.ipapi.is")
        .env("PROSOPO_PROVIDER_MNEMONIC", "bottom drive obey lake curtain smoke basket hold race lonely fit walk")
        .env("PROSOPO_ADMIN_ADDRESS", "5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty")
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .status()
        .expect("util-linux script runs");
    assert_eq!(status.code(), Some(1));
    let written: String = std::fs::read_to_string(&stderr).expect("the stderr");
    assert!(written.starts_with("Usage: prosopo-provider [global options]\n<command> [options]\n"), "{written}");
    assert!(written.lines().all(|line| line.chars().count() <= 40), "{written}");
    assert!(written.ends_with("\n\nUnknown command: foo\n"), "{written}");
}
