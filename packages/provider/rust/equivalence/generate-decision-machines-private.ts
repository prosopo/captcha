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

// Writes the gitignored fixtures/decision-machines/vectors.json: every captured call to a
// production machine, run through the real DecisionMachineRunner with the machine served as the
// global artifact. Decide calls run with and without the wasm modules in modules/ (each served
// under its file stem), when there are any. Each call runs RUNS times because a routing rule samples Math.random; the distinct
// outputs and log sequences are kept. Run build-private-decision-machines.ts and
// capture-private-decision-machine-inputs.ts first.
//
//   npx tsx rust/equivalence/generate-decision-machines-private.ts
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import type { Logger } from "@prosopo/logger";
import {
	type DecisionMachineArtifact,
	DecisionMachineKind,
	type DecisionMachineModule,
	DecisionMachineRuntime,
	DecisionMachineScope,
} from "@prosopo/types";
import type { IProviderDatabase } from "@prosopo/types-database";
import { shutdownDecisionMachinePool } from "../../src/tasks/decisionMachine/decisionMachinePool.js";
import { DecisionMachineRunner } from "../../src/tasks/decisionMachine/decisionMachineRunner.js";
import {
	FIXTURE_DIR,
	MACHINES_DIR,
	MODULES_DIR,
} from "./build-private-decision-machines.js";
import type { CapturedCall } from "./capture-private-decision-machine-inputs.js";
import { type LogLine, RecordingLogger } from "./decision-machine-logger.js";

if (!process.version.startsWith("v24.")) {
	throw new Error(
		`this generator must run on Node 24 (the production runtime), not ${process.version}`,
	);
}

const RUNS = 6;

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Method =
	| "decide"
	| "getDecisionRequirements"
	| "route"
	| "getRequiredCounters";

interface Case {
	machine: string;
	method: Method;
	kind: DecisionMachineKind;
	withModules: boolean;
	input: Json;
	outputs: Json[];
	logs: LogLine[][];
	tsMs: number;
}

const METHOD_FOR_EXPORT: Record<string, Method> = {
	decide: "decide",
	requiredDecideCounters: "getDecisionRequirements",
	requiresAccountSighting: "getDecisionRequirements",
	route: "route",
	requiredCounters: "getRequiredCounters",
};

const KIND_FOR_METHOD: Record<Method, DecisionMachineKind> = {
	decide: DecisionMachineKind.Decision,
	getDecisionRequirements: DecisionMachineKind.Decision,
	route: DecisionMachineKind.Routing,
	getRequiredCounters: DecisionMachineKind.Routing,
};

const storedModules = (): DecisionMachineModule[] =>
	existsSync(MODULES_DIR)
		? readdirSync(MODULES_DIR)
				.filter((file) => file.endsWith(".wasm"))
				.sort()
				.map((file) => {
					const wasm = new Uint8Array(readFileSync(join(MODULES_DIR, file)));
					return {
						name: file.replace(/\.wasm$/, ""),
						version: "equivalence",
						sha256: createHash("sha256").update(wasm).digest("hex"),
						wasm,
						createdAt: new Date(0),
						updatedAt: new Date(0),
					};
				})
		: [];

// The runner caches artifacts and modules per database object, so each machine and module set
// gets its own.
const fakeDatabase = (
	source: string,
	modules: DecisionMachineModule[],
): Pick<
	IProviderDatabase,
	"getDecisionMachineArtifact" | "getAllDecisionMachineModules"
> => ({
	getDecisionMachineArtifact: async (target) => {
		if (target.scope !== DecisionMachineScope.Global) return undefined;
		const artifact: DecisionMachineArtifact = {
			scope: DecisionMachineScope.Global,
			kind: target.kind,
			runtime: DecisionMachineRuntime.Node,
			source,
			createdAt: new Date(0),
			updatedAt: new Date(0),
		};
		return artifact;
	},
	getAllDecisionMachineModules: async () => modules,
});

// A fresh copy per run, typed as whichever input the runner method takes.
const fromJson = <T>(value: Json): T => JSON.parse(JSON.stringify(value));

const toJson = (value: unknown): Json =>
	value === undefined ? null : JSON.parse(JSON.stringify(value));

interface WorkItem {
	machine: string;
	method: Method;
	input: Json;
}

const runOnce = async (
	runner: DecisionMachineRunner,
	method: Method,
	input: Json,
	logger: Logger,
): Promise<unknown> => {
	switch (method) {
		case "decide":
			return runner.decide(fromJson(input), logger);
		case "getDecisionRequirements":
			return runner.getDecisionRequirements(fromJson(input), logger);
		case "route":
			return runner.route(fromJson(input), logger);
		case "getRequiredCounters":
			return runner.getRequiredCounters(fromJson(input), logger);
	}
};

const pushDistinct = <T>(into: T[], value: T): void => {
	if (!into.some((existing) => isDeepStrictEqual(existing, value)))
		into.push(value);
};

const median = (values: number[]): number => {
	const sorted = [...values].sort((a, b) => a - b);
	const mid = Math.floor(sorted.length / 2);
	return sorted.length % 2 === 1
		? (sorted[mid] ?? 0)
		: ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
};

const main = async (): Promise<void> => {
	const captured: CapturedCall[] = JSON.parse(
		readFileSync(join(FIXTURE_DIR, "captured-calls.json"), "utf8"),
	);
	const machines = readdirSync(MACHINES_DIR)
		.filter((file) => file.endsWith(".cjs"))
		.map((file) => file.replace(/\.cjs$/, ""))
		.sort();
	const modules = storedModules();
	const moduleSets: DecisionMachineModule[][] =
		modules.length > 0 ? [[], modules] : [[]];

	const runners = new Map<string, DecisionMachineRunner>();
	const runnerFor = (
		machine: string,
		modules: DecisionMachineModule[],
	): DecisionMachineRunner => {
		const key = `${machine}:${modules.length}`;
		let runner = runners.get(key);
		if (!runner) {
			const source = readFileSync(join(MACHINES_DIR, `${machine}.cjs`), "utf8");
			const db: Partial<IProviderDatabase> = fakeDatabase(source, modules);
			runner = new DecisionMachineRunner(db as IProviderDatabase);
			runners.set(key, runner);
		}
		return runner;
	};

	const seen = new Set<string>();
	const work: WorkItem[] = [];
	const skipped = new Map<string, number>();
	const enqueue = (item: WorkItem): void => {
		const key = `${item.machine}\u0000${item.method}\u0000${JSON.stringify(item.input)}`;
		if (seen.has(key)) return;
		seen.add(key);
		work.push(item);
	};
	for (const call of captured) {
		const method = METHOD_FOR_EXPORT[call.export];
		if (!method || !machines.includes(call.machine)) {
			const key = `${call.machine} ${call.export}`;
			skipped.set(key, (skipped.get(key) ?? 0) + 1);
			continue;
		}
		enqueue({ machine: call.machine, method, input: toJson(call.input) });
	}
	const cases: Case[] = [];
	for (const { machine, method, input } of work) {
		for (const modules of method === "decide" ? moduleSets : [[]]) {
			const runner = runnerFor(machine, modules);
			const outputs: Json[] = [];
			const logs: LogLine[][] = [];
			const times: number[] = [];
			for (let run = 0; run < RUNS; run++) {
				const logger = new RecordingLogger();
				const started = performance.now();
				const output = await runOnce(runner, method, input, logger);
				times.push(performance.now() - started);
				pushDistinct(outputs, toJson(output));
				pushDistinct(logs, logger.lines);
			}
			cases.push({
				machine,
				method,
				kind: KIND_FOR_METHOD[method],
				withModules: modules.length > 0,
				input,
				outputs,
				logs,
				tsMs: Number(median(times).toFixed(3)),
			});
		}
	}

	writeFileSync(
		join(FIXTURE_DIR, "vectors.json"),
		`${JSON.stringify({
			generatedBy:
				"packages/provider/rust/equivalence/generate-decision-machines-private.ts",
			machines,
			cases,
		})}\n`,
	);

	const tally = new Map<string, number>();
	for (const c of cases) {
		const key = `${c.method}${c.withModules ? " +modules" : ""}`;
		tally.set(key, (tally.get(key) ?? 0) + 1);
	}
	console.log(`${cases.length} cases over ${machines.length} machines`);
	for (const [key, count] of [...tally].sort())
		console.log(`  ${key}: ${count}`);
	for (const [key, count] of [...skipped].sort())
		console.log(`  skipped ${key}: ${count}`);
	const varying = cases.filter((c) => c.outputs.length > 1);
	console.log(`${varying.length} cases with more than one distinct output`);
	const logged = cases.filter((c) => c.logs.some((lines) => lines.length > 0));
	console.log(`${logged.length} cases that logged`);
	await shutdownDecisionMachinePool();
};

main().catch(async (error: unknown) => {
	console.error(error);
	await shutdownDecisionMachinePool();
	process.exit(1);
});
