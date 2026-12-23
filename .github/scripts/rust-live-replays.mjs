#!/usr/bin/env node
// Runs the cli crate's live replays (packages/cli/rust/tests_live.rs) against MongoDB and Redis
// Stack, as rust-equivalence.mjs describes them.
//
//   node .github/scripts/rust-live-replays.mjs [--attempts 3] [--summary out.md]
//
// The live vectors record Node's background writes, whose order Node does not fix, so a recording
// now and then holds an outcome the Rust is not expected to reproduce. A replay that fails has its
// vectors recorded afresh by their generator and is run again, up to --attempts times in all; it
// fails only if every attempt does. Exits 1 if any replay fails.

import { spawnSync } from "node:child_process";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..", "..");
const TESTS = join(ROOT, "packages/cli/rust/tests_live.rs");
const TIMEOUT_MS = 60 * 60 * 1000;

const option = (name) => {
	const at = process.argv.indexOf(`--${name}`);
	return at >= 0 ? process.argv[at + 1] : undefined;
};
const attempts = Number(option("attempts") ?? "3");

const env = {
	...process.env,
	PROSOPO_TEST_MONGO_PORT: process.env.PROSOPO_TEST_MONGO_PORT ?? "27999",
	PROSOPO_TEST_REDIS_URL:
		process.env.PROSOPO_TEST_REDIS_URL ?? "redis://localhost:6379",
};

const cargo = (names) => {
	const filter = names.length ? ["--exact", ...names] : [];
	process.stdout.write(`::group::cargo test --test live ${names.join(" ")}\n`);
	const run = spawnSync(
		"cargo",
		[
			"test",
			"-p",
			"prosopo-cli",
			"--test",
			"live",
			"--",
			"--ignored",
			...filter,
		],
		{
			cwd: ROOT,
			env,
			encoding: "utf8",
			timeout: TIMEOUT_MS,
			maxBuffer: 1 << 28,
		},
	);
	const output = `${run.stdout ?? ""}${run.stderr ?? ""}`;
	process.stdout.write(`${output}::endgroup::\n`);
	const failing = [...output.matchAll(/^test (\S+) \.\.\. FAILED$/gm)].map(
		(m) => m[1],
	);
	if (run.status !== 0 && failing.length === 0) {
		throw new Error(
			`the live replays did not run (exit ${run.status ?? run.error?.message})`,
		);
	}
	return failing;
};

// The generator that records a replay's vectors: the one beside the file the test includes that
// names that file.
const source = readFileSync(TESTS, "utf8");
const generatorOf = (test) => {
	const body = source.slice(source.indexOf(`async fn ${test}(`));
	const vectors = body.match(/include_str!\("([^"]+-vectors\.json)"\)/)?.[1];
	if (!vectors) return undefined;
	const path = resolve(dirname(TESTS), vectors);
	const name = basename(path);
	return readdirSync(dirname(path))
		.filter((file) => /^generate.*\.ts$/.test(file))
		.map((file) => join(dirname(path), file))
		.find((file) => readFileSync(file, "utf8").includes(name));
};

const regenerate = (generator) => {
	const cwd = generator.slice(0, generator.indexOf("/rust/equivalence/"));
	process.stdout.write(`::group::${generator.slice(ROOT.length + 1)}\n`);
	const run = spawnSync(join(ROOT, "node_modules/.bin/tsx"), [generator], {
		cwd,
		env,
		encoding: "utf8",
		timeout: TIMEOUT_MS,
		maxBuffer: 1 << 28,
	});
	process.stdout.write(`${run.stdout ?? ""}${run.stderr ?? ""}::endgroup::\n`);
	return run.status === 0;
};

const retried = new Map();
let failing = cargo([]);
for (let attempt = 2; attempt <= attempts && failing.length; attempt++) {
	for (const test of failing) {
		retried.set(test, attempt);
		const generator = generatorOf(test);
		if (generator) regenerate(generator);
	}
	failing = cargo(failing);
}

const flaky = [...retried].filter(([test]) => !failing.includes(test));
const lines = [
	failing.length
		? `${failing.length} live replays failed after ${attempts} recordings:`
		: "Every live replay passed.",
	...failing.map((test) => `- \`prosopo-cli --test live\`: \`${test}\``),
	...(flaky.length
		? [
				"",
				"Passed only on a fresh recording:",
				...flaky.map(([test, attempt]) => `- \`${test}\` (attempt ${attempt})`),
			]
		: []),
];
process.stdout.write(`${lines.join("\n")}\n`);
if (option("summary"))
	writeFileSync(option("summary"), `${lines.join("\n")}\n`);
process.exit(failing.length ? 1 : 0);
