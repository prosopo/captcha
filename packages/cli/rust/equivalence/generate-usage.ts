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

// Writes usage-vectors.json: what the Node provider CLI writes to stderr, and its exit code,
// for each command line yargs refuses, and to stdout for `--help`. Each line runs in its own process, as the image runs
// it (`node <dir>/provider.cli.bundle.js`, from that directory, stdio not a terminal), since
// yargs prints its usage text and exits the process. Run on Node 24.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

if (!process.version.startsWith("v24.")) {
	throw new Error(`this generator must run on Node 24 (the production runtime), not ${process.version}`);
}

const dir = fileURLToPath(new URL("./usage/", import.meta.url));
const script = `${dir}provider.cli.bundle.js`;
const commands = JSON.parse(readFileSync(fileURLToPath(new URL("./commands-vectors.json", import.meta.url)), "utf8")) as {
	outcomes: { line: string[]; failure: string | null }[];
};
const SITE = "5FLSigC9HGRKVhB9FiEo4Y3koPsNmBmLJbpXg2mp1hXcS59Y";
const lines: string[][] = [
	...commands.outcomes.filter(({ failure }) => failure !== null).map(({ line }) => line),
	["spam_email_domain_set", "--domain", "not a domain", "--kind", "block"],
	["spam_email_domain_set", "--domain", "--kind", "allow"],
	["site_key_register", "not-an-address", "free"],
	["site_key_register_api", SITE, "http://x", "--tier", "gold", "--captcha_type", "pow"],
	["provider_set_data_set", "--file", "a", "b"],
	["store_captchas", "x"],
	["ensure_external_indexes", "x"],
	["update_spam_email_domains", "--dryRun", "x"],
];

// `--help` prints the help to stdout and exits 0, before any check, whatever else the line has.
const helpLines: string[][] = [
	["--help"],
	["--api", "--help"],
	["foo", "--help"],
	["--help", "version"],
	...["ensure_indexes", "ensure_external_indexes", "provider_set_data_set", "detector_pool_set", "store_captchas", "update_spam_email_domains", "spam_email_domain_set", "site_key_register", "site_key_register_api", "version"].map((command) => [command, "--help"]),
	["site_key_register", "--help", "not-an-address"],
	["spam_email_domain_set", "extra", "--help"],
];

// Stack frames and crash reports name files in this checkout; the vectors name its root instead.
const root = fileURLToPath(new URL("../../../../", import.meta.url));
const withoutCheckout = (text: string): string => text.replaceAll(root, "<repo>/");

const run = (line: string[]) => {
	const ran = spawnSync(process.execPath, ["--import", "tsx", script, ...line], {
		cwd: dir,
		env: { ...process.env, CADDY_DOMAIN: "h", PROSOPO_IPAPI_KEY: "k", PROSOPO_IPAPI_URL: "https://x" },
		stdio: ["ignore", "pipe", "pipe"],
		encoding: "utf8",
	});
	return { line, stderr: withoutCheckout(ran.stderr), stdout: withoutCheckout(ran.stdout), exit: ran.status };
};
const outcomes = lines.map(run);
const help = helpLines.map(run);

// The same with stdout a terminal of `columns` columns, which yargs wraps to (`util-linux`'s
// `script` gives the process a pty of that size). A refusal's stderr goes to a file; `--help`
// goes through the pty, whose line discipline writes each newline as CRLF.
const quote = (text: string): string => `'${text.replaceAll("'", "'\\''")}'`;
const narrowLines: string[][] = [
	["foo"],
	["site_key_register", SITE],
	["spam_email_domain_set", "--domain", "a.example", "--kind", "maybe"],
	["site_key_register_api", SITE, "http://x", "--tier", "gold"],
	["--help"],
	["site_key_register", "--help"],
	["update_spam_email_domains", "--help"],
	["detector_pool_set", "--help"],
];
const stderrFile = path.join(mkdtempSync(path.join(tmpdir(), "usage-")), "stderr");
const narrow = [40, 61].flatMap((columns) =>
	narrowLines.map((line) => {
		const command = [process.execPath, "--import", "tsx", script, ...line].map(quote).join(" ");
		const ran = spawnSync("script", ["-q", "-e", "-c", `stty cols ${columns}; ${command} 2>${quote(stderrFile)}`, "/dev/null"], {
			cwd: dir,
			env: { ...process.env, CADDY_DOMAIN: "h", PROSOPO_IPAPI_KEY: "k", PROSOPO_IPAPI_URL: "https://x" },
			stdio: ["ignore", "pipe", "pipe"],
			encoding: "utf8",
		});
		return {
			columns,
			line,
			stdout: withoutCheckout(ran.stdout.replaceAll("\r\n", "\n")),
			stderr: withoutCheckout(readFileSync(stderrFile, "utf8")),
			exit: ran.status,
		};
	}),
);

writeFileSync(
	fileURLToPath(new URL("./usage-vectors.json", import.meta.url)),
	`${JSON.stringify({ scriptName: "provider.cli.bundle.js", outcomes, help, narrow }, null, "\t")}\n`,
);
console.log(`wrote usage-vectors.json (${outcomes.length} command lines)`);
