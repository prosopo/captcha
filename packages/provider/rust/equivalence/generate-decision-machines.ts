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

// Writes decision-machine-vectors.json: the `wasm` test machines in decision-machine-wasm/ (built
// into decision-machine-wasm-modules.json by the Rust test `test_machine_modules_match_their_sources`)
// run through the real DecisionMachineRunner: every runner method on every machine, the site
// and global artifact selection, a failing lookup, and the fallbacks for traps, time limits,
// out-of-shape and unparseable output. Also wasmMachineProblem, loadWasmMachine and
// capWasmMemory on every machine and on hand-made module bytes.
//
//   npx tsx rust/equivalence/generate-decision-machines.ts
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
	CaptchaType,
	type DecisionMachineArtifact,
	type DecisionMachineCaptchaType,
	DecisionMachineKind,
	DecisionMachineRuntime,
	DecisionMachineScope,
} from "@prosopo/types";
import type { IProviderDatabase } from "@prosopo/types-database";
import { type LogLine, RecordingLogger } from "./decision-machine-logger.js";

if (!process.version.startsWith("v24.")) {
	throw new Error(
		`this generator must run on Node 24 (the production runtime), not ${process.version}`,
	);
}

// Read by the runner when it loads, so set before it is imported. Short, so the cases that
// never finish do not make the run slow.
const EXEC_TIMEOUT_MS = 400;
process.env.DECISION_MACHINE_EXEC_TIMEOUT_MS = String(EXEC_TIMEOUT_MS);
process.env.DECISION_MACHINE_WASM_MEMORY_MB = "";

const { DecisionMachineRunner } = await import(
	"../../src/tasks/decisionMachine/decisionMachineRunner.js"
);
const { shutdownDecisionMachinePool } = await import(
	"../../src/tasks/decisionMachine/decisionMachinePool.js"
);
const { capWasmMemory, loadWasmMachine, wasmMachineProblem } = await import(
	"../../src/tasks/decisionMachine/wasmMachine.js"
);

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Method =
	| "decide"
	| "getDecisionRequirements"
	| "route"
	| "getRequiredCounters";

interface ArtifactSpec {
	scope: DecisionMachineScope;
	dappAccount?: string;
	kind: DecisionMachineKind;
	machine: string;
	captchaType?: DecisionMachineCaptchaType;
}

interface Case {
	name: string;
	artifacts: ArtifactSpec[];
	lookupFails: boolean;
	method: Method;
	input: Json;
	outputs: Json[];
	logs: LogLine[][];
}

const here = fileURLToPath(new URL(".", import.meta.url));
const modules: Record<string, string> = JSON.parse(
	readFileSync(`${here}decision-machine-wasm-modules.json`, "utf8"),
);
const machines: string[] = Object.keys(modules).sort();

const SITE = "5C4hrfjw9DjXZTzV3MwzrrAr9P6MJhSrvjcWGPxw2HyCrDBK";
const OTHER_SITE = "5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty";

// Strings, numbers and keys that JSON.stringify writes in its own way: control characters,
// quotes, astral characters, integer-like keys (which come first, in order), exponents.
const awkward: Json = {
	quote: 'say "hi" \\ there',
	control: "tab\tnewline\nnul\u0000bell\u0007",
	unicode: "café ☕ 𝔘𝔫𝔦𝔠𝔬𝔡𝔢",
	numbers: [0, 1, -1, 0.1, 1.5, 1e21, 1e-7, 123456789012345680000, -0.000001],
	nested: { "10": "ten", "2": "two", b: [true, false, null], a: {} },
};

const decideInput = (overrides: Record<string, Json> = {}): Json => ({
	userAccount: "5EjTA28bKSbFPPyMbUjNtArxyqjwq38r1BapVmLZShaqEedV",
	dappAccount: SITE,
	captchaResult: "passed",
	headers: { "user-agent": "Mozilla/5.0", accept: ["a", "b"] },
	captchaType: "pow",
	countryCode: "GB",
	score: 0.42,
	d: awkward,
	...overrides,
});

const routeInput = (overrides: Record<string, Json> = {}): Json => ({
	phase: "route",
	dappAccount: SITE,
	userAccount: "5EjTA28bKSbFPPyMbUjNtArxyqjwq38r1BapVmLZShaqEedV",
	ip: "203.0.113.9",
	countryCode: "GB",
	baseline: { captchaType: "pow", powDifficulty: 4 },
	score: 0.3,
	platform: { isApple: false, isWebView: false, isMobile: false },
	raw: { headers: { "user-agent": "Mozilla/5.0" }, userAgent: "Mozilla/5.0" },
	d: awkward,
	counters: { "cnt:x:served:any:ip:203.0.113.9:1h": 3 },
	...overrides,
});

const KIND_FOR_METHOD: Record<Method, DecisionMachineKind> = {
	decide: DecisionMachineKind.Decision,
	getDecisionRequirements: DecisionMachineKind.Decision,
	route: DecisionMachineKind.Routing,
	getRequiredCounters: DecisionMachineKind.Routing,
};

const INPUT_FOR_METHOD: Record<Method, () => Json> = {
	decide: () => decideInput(),
	getDecisionRequirements: () => ({
		dappAccount: SITE,
		userAccount: "5EjTA28bKSbFPPyMbUjNtArxyqjwq38r1BapVmLZShaqEedV",
		captchaType: "puzzle",
	}),
	route: () => routeInput(),
	getRequiredCounters: () => routeInput({ counters: {} }),
};

const fakeDatabase = (
	artifacts: ArtifactSpec[],
	lookupFails: boolean,
): Pick<
	IProviderDatabase,
	"getDecisionMachineArtifact" | "getAllDecisionMachineModules"
> => ({
	getDecisionMachineArtifact: async (target) => {
		if (lookupFails) throw new Error("connection refused");
		const spec = artifacts.find(
			(candidate) =>
				candidate.scope === target.scope &&
				candidate.kind === target.kind &&
				(candidate.dappAccount ?? undefined) ===
					(target.dappAccount ?? undefined),
		);
		if (!spec) return undefined;
		const artifact: DecisionMachineArtifact = {
			scope: spec.scope,
			...(spec.dappAccount !== undefined && { dappAccount: spec.dappAccount }),
			kind: spec.kind,
			runtime: DecisionMachineRuntime.Wasm,
			source: modules[spec.machine] ?? "",
			...(spec.captchaType !== undefined && { captchaType: spec.captchaType }),
			createdAt: new Date(0),
			updatedAt: new Date(0),
		};
		return artifact;
	},
	getAllDecisionMachineModules: async () => [],
});

const toJson = (value: unknown): Json =>
	value === undefined ? null : JSON.parse(JSON.stringify(value));

const runOnce = async (
	artifacts: ArtifactSpec[],
	lookupFails: boolean,
	method: Method,
	input: Json,
): Promise<{ output: Json; logs: LogLine[] }> => {
	const db: Partial<IProviderDatabase> = fakeDatabase(artifacts, lookupFails);
	const runner = new DecisionMachineRunner(db as IProviderDatabase);
	const logger = new RecordingLogger();
	const copy = JSON.parse(JSON.stringify(input));
	const output =
		method === "decide"
			? await runner.decide(copy, logger)
			: method === "getDecisionRequirements"
				? await runner.getDecisionRequirements(copy, logger)
				: method === "route"
					? await runner.route(copy, logger)
					: await runner.getRequiredCounters(copy, logger);
	return { output: toJson(output), logs: logger.lines };
};

const cases: Case[] = [];
const addCase = async (
	name: string,
	artifacts: ArtifactSpec[],
	method: Method,
	input: Json,
	lookupFails = false,
): Promise<void> => {
	const { output, logs } = await runOnce(artifacts, lookupFails, method, input);
	cases.push({
		name,
		artifacts,
		lookupFails,
		method,
		input,
		outputs: [output],
		logs: [logs],
	});
};

const global = (
	machine: string,
	kind: DecisionMachineKind,
	captchaType?: DecisionMachineCaptchaType,
): ArtifactSpec => ({
	scope: DecisionMachineScope.Global,
	kind,
	machine,
	...(captchaType !== undefined && { captchaType }),
});

const site = (
	machine: string,
	kind: DecisionMachineKind,
	dappAccount = SITE,
	captchaType?: DecisionMachineCaptchaType,
): ArtifactSpec => ({
	scope: DecisionMachineScope.Dapp,
	dappAccount,
	kind,
	machine,
	...(captchaType !== undefined && { captchaType }),
});

const METHODS: Method[] = [
	"decide",
	"getDecisionRequirements",
	"route",
	"getRequiredCounters",
];

const main = async (): Promise<void> => {
	for (const machine of machines) {
		for (const method of METHODS) {
			await addCase(
				`${machine} ${method}`,
				[global(machine, KIND_FOR_METHOD[method])],
				method,
				INPUT_FOR_METHOD[method](),
			);
		}
	}

	const { Decision, Routing } = DecisionMachineKind;
	await addCase(
		"the site's machine before the global one",
		[global("allow-shadow", Decision), site("echo", Decision)],
		"decide",
		decideInput(),
	);
	await addCase(
		"another site's machine does not apply",
		[site("echo", Decision, OTHER_SITE)],
		"decide",
		decideInput(),
	);
	await addCase(
		"a site machine for another type gives way to the global one",
		[
			site("echo", Decision, SITE, CaptchaType.image),
			global("allow-shadow", Decision),
		],
		"decide",
		decideInput(),
	);
	await addCase(
		"a global machine for another type does not apply",
		[global("echo", Decision, CaptchaType.image)],
		"decide",
		decideInput(),
	);
	await addCase(
		"a machine for the type applies",
		[global("echo", Decision, CaptchaType.puzzle)],
		"decide",
		decideInput({ captchaType: "puzzle" }),
	);
	await addCase(
		"a routing machine limited to a type never applies",
		[global("echo", Routing, CaptchaType.pow)],
		"route",
		routeInput(),
	);
	await addCase(
		"a site routing machine before the global one",
		[global("route-only", Routing), site("echo", Routing)],
		"route",
		routeInput(),
	);
	await addCase(
		"the phase and DNS health the caller set are kept",
		[global("echo", Decision)],
		"decide",
		decideInput({ phase: "verify", dnsSidecarHealthy: true }),
	);
	await addCase(
		"a null DNS health is filled in",
		[global("echo", Decision)],
		"decide",
		decideInput({ dnsSidecarHealthy: null }),
	);
	await addCase(
		"an input with no dapp account",
		[global("echo", Decision)],
		"decide",
		{ captchaType: "pow", headers: {} },
	);
	for (const method of METHODS) {
		await addCase(
			`a failing lookup: ${method}`,
			[global("echo", KIND_FOR_METHOD[method])],
			method,
			INPUT_FOR_METHOD[method](),
			true,
		);
	}

	const problems: Json[] = [];
	for (const machine of machines) {
		const bytes = new Uint8Array(Buffer.from(modules[machine] ?? "", "base64"));
		for (const kind of [undefined, Decision, Routing]) {
			problems.push({
				machine,
				kind: kind ?? null,
				problem: wasmMachineProblem(bytes, kind) ?? null,
			});
		}
	}

	const loads: Json[] = machines.map((machine): Json => {
		try {
			return {
				machine,
				sha256: loadWasmMachine(modules[machine] ?? "").sha256,
			};
		} catch (error) {
			return { machine, error: (error as Error).message };
		}
	});

	const header = "0061736d01000000";
	const rawModules: Record<string, string> = {
		empty: "",
		"not wasm": "00617372",
		"version 2": "0061736d02000000",
		"header only": header,
		"memory without max": `${header}05030100 01`.replaceAll(" ", ""),
		"memory with max over the cap": `${header}0505010101 e808`.replaceAll(
			" ",
			"",
		),
		"memory with max under the cap": `${header}050401010205`,
		"memory at the cap": `${header}0504010080 08`.replaceAll(" ", ""),
		"memory over the cap": `${header}0504010081 08`.replaceAll(" ", ""),
		"two memories": `${header}050502000100 01`.replaceAll(" ", ""),
		"two memory sections": `${header}0503010001 0503010001`.replaceAll(" ", ""),
		"memory 64": `${header}0503010401`,
		"shared memory": `${header}050401030102`,
		"memory section too long": `${header}05050100010000`,
		"truncated section": `${header}05ff01`,
		"malformed size": `${header}05ffffffffff01`,
		"size over 32 bits": `${header}05ffffffff1f`,
		"empty import section": `${header}020100 05030100 01`.replaceAll(" ", ""),
		"an import": `${header}020b0103656e76036e6f770000 0503010001`.replaceAll(
			" ",
			"",
		),
		"custom section before memory": `${header}0003016100 0503010001`.replaceAll(
			" ",
			"",
		),
	};
	const caps: Json[] = Object.entries(rawModules).map(([name, hex]): Json => {
		try {
			return {
				name,
				hex,
				capped: Buffer.from(
					capWasmMemory(Buffer.from(hex, "hex"), 1024),
				).toString("hex"),
			};
		} catch (error) {
			return { name, hex, error: (error as Error).message };
		}
	});

	writeFileSync(
		`${here}decision-machine-vectors.json`,
		`${JSON.stringify(
			{
				generatedBy:
					"packages/provider/rust/equivalence/generate-decision-machines.ts",
				execTimeoutMs: EXEC_TIMEOUT_MS,
				cases,
				problems,
				loads,
				caps,
			},
			null,
			"\t",
		)}\n`,
	);
	console.log(
		`${cases.length} runner cases, ${problems.length} problems, ${loads.length} loads, ${caps.length} caps`,
	);
	await shutdownDecisionMachinePool();
};

main().catch(async (error: unknown) => {
	console.error(error);
	await shutdownDecisionMachinePool();
	process.exit(1);
});
