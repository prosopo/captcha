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

// Writes pool-set-vectors.json: `detector_pool_set` run by the Node CLI, a pool piped to its
// stdin, for pools it refuses and pools it writes: the log lines it writes to each stream, its
// exit code, and the files left in the pool directory. Run on Node 24.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

if (!process.version.startsWith("v24.")) {
	throw new Error(
		`this generator must run on Node 24 (the production runtime), not ${process.version}`,
	);
}

const dir = fileURLToPath(new URL("./usage/", import.meta.url));
const bundle = { js: "a()", privateKey: "k", innerConfig: "c" };
const pool = (bundles: unknown): string => JSON.stringify({ bundles });
const inputs: string[] = [
	"",
	"{not json",
	'{"bundles":{"b1":{"js":"a()","privateKey":"k","innerConfig":"c"}}',
	'{"bundles":{"b1":{"js":"a()","privateKey":"k",}}}',
	'{\n  "bundles": {\n    "b1": {"js": "x" "privateKey": "k"}\n  }\n}',
	"﻿" + pool({ b1: bundle }),
	"[]",
	"null",
	'"pool"',
	pool({}),
	pool([]),
	JSON.stringify({}),
	pool({ b1: { js: "a()" } }),
	pool({ b1: { js: 1, privateKey: "k" } }),
	pool({ b1: { ...bundle, format: "closed" } }),
	pool({ b1: { js: "a()", privateKey: "k" } }),
	pool({
		b1: { js: "a()", privateKey: "k", innerConfig: "" },
		b2: { js: "b()", privateKey: "k" },
	}),
	pool({ b1: { js: "a()", privateKey: "k", format: "open" } }),
	pool({ b1: bundle }),
	pool({ b1: bundle, b2: { js: "b()", privateKey: "k" } }),
	`${pool({ b1: bundle })}\n`,
	`${pool({ b1: bundle })} trailing`,
	JSON.stringify({ bundles: { b1: bundle }, assignSecret: "0a".repeat(32) }),
	JSON.stringify({ bundles: { b1: bundle }, assignSecret: "not hex" }),
];

const cases = inputs.map((input) => {
	const pools = mkdtempSync(path.join(tmpdir(), "pool-set-"));
	const ran = spawnSync(
		process.execPath,
		["--import", "tsx", `${dir}provider.cli.bundle.js`, "detector_pool_set"],
		{
			cwd: dir,
			input,
			env: {
				...process.env,
				CADDY_DOMAIN: "h",
				PROSOPO_IPAPI_KEY: "k",
				PROSOPO_IPAPI_URL: "https://x",
				PROSOPO_DETECTOR_POOL_DIR: pools,
			},
			encoding: "utf8",
		},
	);
	const logs = (stream: string) =>
		stream
			.split("\n")
			.filter((line) => line.startsWith("{"))
			.map((line) => {
				const { ts: _ts, ...record } = JSON.parse(line) as Record<
					string,
					unknown
				>;
				if (
					record.data &&
					typeof record.data === "object" &&
					"dir" in record.data
				) {
					(record.data as Record<string, unknown>).dir = "<pool dir>";
				}
				return record;
			});
	const files = readdirSync(pools).sort();
	rmSync(pools, { recursive: true, force: true });
	return {
		input,
		stdout: logs(ran.stdout),
		stderr: logs(ran.stderr),
		exit: ran.status,
		files,
	};
});

writeFileSync(
	fileURLToPath(new URL("./pool-set-vectors.json", import.meta.url)),
	`${JSON.stringify({ cases }, null, "\t")}\n`,
);
console.log(`wrote pool-set-vectors.json (${cases.length} pools)`);
