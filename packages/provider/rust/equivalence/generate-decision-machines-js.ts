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

// Writes decision-machine-js-vectors.json: crafted `node` machines run through the real
// DecisionMachineRunner, for what the sandbox gives a machine and withholds (globals, `this`,
// the input's realm, `Intl`), how exports are found, async results, the load and run time
// limits, throws, outputs a structured clone keeps and JSON would not, and `callModule` with the
// modules in decision-machine-modules/ (built into decision-machine-modules.json by the Rust test
// `test_machine_modules_match_their_sources`).
//
//   npx tsx rust/equivalence/generate-decision-machines-js.ts
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
	type DecisionMachineArtifact,
	DecisionMachineKind,
	type DecisionMachineModule,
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

const EXEC_TIMEOUT_MS = 600;
const LOAD_TIMEOUT_MS = 150;
process.env.DECISION_MACHINE_EXEC_TIMEOUT_MS = String(EXEC_TIMEOUT_MS);
process.env.DECISION_MACHINE_LOAD_TIMEOUT_MS = String(LOAD_TIMEOUT_MS);

const { DecisionMachineRunner } = await import(
	"../../src/tasks/decisionMachine/decisionMachineRunner.js"
);
const { shutdownDecisionMachinePool } = await import(
	"../../src/tasks/decisionMachine/decisionMachinePool.js"
);

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type Method =
	| "decide"
	| "getDecisionRequirements"
	| "route"
	| "getRequiredCounters";

interface Case {
	name: string;
	source: string;
	modules: string[];
	method: Method;
	input: Json;
	outputs: Json[];
	logs: LogLine[][];
}

const here = fileURLToPath(new URL(".", import.meta.url));
const moduleSources: Record<string, string> = JSON.parse(
	readFileSync(`${here}decision-machine-modules.json`, "utf8"),
);

const SITE = "5C4hrfjw9DjXZTzV3MwzrrAr9P6MJhSrvjcWGPxw2HyCrDBK";

const decideInput: Json = {
	userAccount: "5EjTA28bKSbFPPyMbUjNtArxyqjwq38r1BapVmLZShaqEedV",
	dappAccount: SITE,
	captchaResult: "passed",
	headers: { "user-agent": "Mozilla/5.0", accept: ["a", "b"] },
	captchaType: "pow",
	score: 0.5,
	d: { hv: "Asia/Kolkata~-330~en-IN", list: [1, 2, 3] },
};

const routeInput: Json = {
	phase: "route",
	dappAccount: SITE,
	userAccount: "5EjTA28bKSbFPPyMbUjNtArxyqjwq38r1BapVmLZShaqEedV",
	ip: "203.0.113.9",
	baseline: { captchaType: "pow", powDifficulty: 4 },
	score: 0.3,
	platform: { isApple: false, isWebView: false, isMobile: false },
	raw: { headers: {}, userAgent: "Mozilla/5.0" },
	counters: {},
};

const deny = (reason: string): string =>
	`({ decision: "deny", reason: ${reason} })`;

// Each machine's source, as a published artefact holds it. Probes report through a deny's
// reason, the one string a decision carries back.
const machines: Record<string, string> = {
	globals: `module.exports = { decide: function () {
		var names = ["require", "process", "Buffer", "setTimeout", "setInterval", "setImmediate",
			"clearTimeout", "queueMicrotask", "fetch", "performance", "atob", "btoa", "TextEncoder",
			"TextDecoder", "URL", "URLSearchParams", "structuredClone", "global", "self", "window",
			"Deno", "Bun", "console", "Intl", "callModule", "module", "exports", "globalThis",
			"eval", "Function", "Proxy", "Reflect", "WeakRef", "FinalizationRegistry",
			"SharedArrayBuffer", "Atomics", "BigInt", "Symbol", "Promise", "Iterator",
			"DisposableStack", "AsyncDisposableStack", "SuppressedError", "Float16Array",
			"InternalError", "DOMException", "escape", "unescape"];
		var out = {};
		names.forEach(function (name) { out[name] = typeof globalThis[name]; });
		out.ownEnumerable = Object.keys(globalThis);
		out.consoleLog = typeof console.log;
		out.consoleCall = console.log("x");
		out.importMeta = (function () { try { return typeof eval("import.meta"); } catch (e) { return "threw"; } })();
		return ${deny("JSON.stringify(out)")};
	} };`,
	escape: `module.exports = { decide: function (input) {
		var viaThis, viaBridge;
		try { viaThis = typeof this.constructor.constructor("return process")(); } catch (e) { viaThis = "threw"; }
		try { viaBridge = typeof callModule.constructor("return process")(); } catch (e) { viaBridge = "threw"; }
		return ${deny('viaThis + "," + viaBridge')};
	} };`,
	realm: `module.exports = { decide: function (input) {
		return ${deny(`JSON.stringify({
			inputIsObject: input instanceof Object,
			inputConstructor: input.constructor === Object,
			arrayIsArray: Array.isArray(input.headers.accept),
			arrayInstance: input.headers.accept instanceof Array,
			thisIsObject: this instanceof Object,
			thisName: this && this.name,
			thisFn: this && typeof this.fn,
			strict: (function () { return this === undefined; })(),
			topLevelThis: topLevelThis,
		})`)};
	} }; var topLevelThis = this === globalThis;`,
	intl: `module.exports = { decide: function () {
		var at = new Date(Date.UTC(2026, 6, 15, 12));
		var zones = ["Asia/Kolkata", "asia/calcutta", "America/New_York", "Europe/London", "UTC",
			"Etc/GMT+5", "Australia/Adelaide", "Pacific/Chatham", "America/St_Johns", "Nowhere/Land", "",
			"Etc/UTC", "GMT", "Africa/Abidjan", "EST", "US/Eastern", "CET", "Factory"];
		var out = zones.map(function (zone) {
			try {
				var long = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "longOffset" });
				var short = new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "shortOffset" });
				return [long.formatToParts(at), short.formatToParts(at.getTime()), long.format(at)];
			} catch (e) { return e.name; }
		});
		var plain = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Tokyo" }).formatToParts(at);
		var historic = [new Date(Date.UTC(1847, 0, 1)), new Date(Date.UTC(1900, 0, 1))].map(function (when) {
			return ["Europe/London", "Asia/Kolkata", "America/New_York"].map(function (zone) {
				return new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "longOffset" }).format(when);
			});
		});
		plain.push(historic);
		return ${deny("JSON.stringify([out, plain])")};
	} };`,
	"default-function": `module.exports = function (input) { return ${deny('"default " + input.captchaType')}; };`,
	"exports-object-only": `exports.decide = function () { return ${deny('"exports"')}; };`,
	"esbuild-cjs": `"use strict";var o=Object.defineProperty;var r=Object.getOwnPropertyDescriptor;var c=Object.getOwnPropertyNames;var s=Object.prototype.hasOwnProperty;var u=(e,t)=>{for(var n in t)o(e,n,{get:t[n],enumerable:!0})},a=(e,t,n,d)=>{if(t&&typeof t=="object"||typeof t=="function")for(let i of c(t))!s.call(e,i)&&i!==n&&o(e,i,{get:()=>t[i],enumerable:!(d=r(t,i))||d.enumerable});return e};var p=e=>a(o({},"__esModule",{value:!0}),e);var l={};u(l,{decide:()=>f,requiredCounters:()=>q,requiredDecideCounters:()=>q,requiresAccountSighting:()=>g,route:()=>h});module.exports=p(l);const f=e=>({decision:e.score>.4?"deny":"allow",reason:"score "+e.score,score:e.score,tags:["a"],shadowRules:["x"]}),h=e=>({captchaType:"puzzle",puzzleTolerance:12,puzzle:{decoyCount:2,lookalikeDecoys:3},reason:"r"}),q=()=>[{kind:"farMiss",captchaType:"puzzle",dimension:"deviceBucket",window:"6h"}],g=()=>!0;`,
	async: `module.exports = { decide: async function (input) {
		await null; await Promise.resolve();
		var v = await new Promise(function (resolve) { resolve(input.score); });
		return ${deny('"async " + v')};
	}, route: function () { return { then: function (resolve) { resolve({ captchaType: "image", solvedImagesCount: 3 }); } }; } };`,
	rejects: `module.exports = { decide: async function () { throw new TypeError("nope"); },
		route: function () { return Promise.reject("string reason"); } };`,
	throws: `module.exports = { decide: function () { throw new Error("boom"); },
		route: function () { throw "thrown string"; },
		requiredCounters: function () { null.x; },
		requiredDecideCounters: function () { throw {}; } };`,
	"never-settles":
		"module.exports = { decide: function () { return new Promise(function () {}); } };",
	spin: "module.exports = { decide: function () { for (;;) {} }, route: function () { while (true) {} } };",
	"spin-microtasks":
		"module.exports = { decide: function () { var go = function () { return Promise.resolve().then(go); }; return go(); } };",
	"spin-at-load": "for (;;) {}",
	"syntax-error": "module.exports = { decide: function ( };",
	"throws-at-load": 'throw new Error("at load");',
	"module-null": "module = null;",
	"module-replaced": `module = { exports: { decide: function () { return ${deny('"replaced"')}; } } };`,
	"getter-throws": `module.exports = {}; Object.defineProperty(module.exports, "decide", { get: function () { throw new Error("getter"); } });`,
	"not-a-function": `module.exports = { decide: 42, route: "route" };`,
	outputs: `module.exports = {
		decide: function (input) {
			switch (input.captchaType) {
				case "pow": return { decision: "deny", score: Infinity, reason: "inf" };
				case "image": return { decision: "deny", score: NaN };
				case "puzzle": return { decision: "deny", tags: ["a", undefined] };
				case "audio": return { decision: "deny", reason: undefined, extra: function () {} };
				default: return { decision: "deny", when: new Date(0), shadowRules: [] };
			}
		},
		route: function (input) {
			switch (input.phase) {
				case "route": return { captchaType: "image", solvedImagesCount: Infinity };
				case "postPow": return { captchaType: "pow", powDifficulty: Infinity, reason: "inf difficulty" };
				case "postImage": return new Map();
				case "postPuzzle": return { captchaType: "puzzle", puzzle: { decoyCount: 3, pieceScale: { min: 0.5, max: 0.4 } } };
				default: return Symbol("x");
			}
		},
		requiredCounters: function () { var a = [{ kind: "served", captchaType: "any", dimension: "ip", window: "1h" }]; a[3] = a[0]; return a; },
	};`,
	cycle: `module.exports = { decide: function () { var o = { decision: "deny", reason: "cycle" }; o.self = o; o.list = [o]; return o; } };`,
	"memory-hog": `module.exports = { decide: function () { var a = []; for (;;) { a.push({ n: a.length, s: "x" + a.length }); } } };`,
	"deep-recursion": `module.exports = { decide: function () { var depth = 0; var f = function () { depth++; f(); }; try { f(); } catch (e) { return ${deny("e.name")}; } } };`,
	state: `var calls = 0; module.exports = { decide: function () { calls++; return ${deny('"first call: " + (calls === 1)')}; } };`,
	"call-module": `module.exports = { decide: function () {
		var out = [];
		out.push(callModule("echo", "hello ✓", 2));
		out.push(callModule("echo", "too new", 3));
		out.push(callModule("echo", "nan version", NaN));
		out.push(callModule("echo", 42));
		out.push(callModule("echo", "no version"));
		out.push(callModule("missing", "x"));
		out.push(callModule("broken", "x"));
		out.push(callModule("trap", "!"));
		out.push(callModule("trap", "a"));
		out.push(callModule("trap", "b"));
		out.push(callModule("trap", "!"));
		out.push(callModule("trap", "c"));
		out.push(typeof callModule("echo", ""));
		return ${deny("JSON.stringify(out)")};
	} };`,
	math: `module.exports = { decide: function () {
		var xs = [0.1, 0.5, 1, 1.5, 2, 3, 10, 123.456, 1e-7, 1e21, -0.25];
		var out = xs.map(function (x) { return [Math.exp(x), Math.log(Math.abs(x) + 1), Math.pow(x, 1.5), Math.sqrt(Math.abs(x)), Math.sin(x), Math.atan2(x, 3), x.toFixed(3), x.toString(), String(x * 1e15), (x / 3).toPrecision(8),
			Math.log2(Math.abs(x) + 2), Math.log10(Math.abs(x) + 3), Math.expm1(x), Math.cbrt(x), Math.tanh(x), Math.asinh(x), Math.cos(x * 7), Math.tan(x), Math.hypot(x, 3), Math.pow(Math.abs(x) + 0.5, -2.25)]; });
		out.push([Math.pow(1, Infinity), Math.pow(NaN, 0), Math.pow(-8, 1 / 3), Math.log.name, Math.log.length, Math.atan2.length, Math.pow(), Math.log("10"), Math.log({ valueOf: function () { return 100; } }),
			Math.hypot(), Math.hypot(NaN, Infinity), Math.hypot(NaN, 1), Math.hypot(3, 4, 5), Math.hypot(-0), Math.hypot.length, Math.hypot(1e200, 1e200), Math.hypot("3", [4]), Math.exp(1) === Math.E, 2 ** 0.5, (-2) ** 3, 10 ** -2]);
		out.push([parseFloat("1e400"), Number("0x1f"), (255).toString(16), (0.000001234).toExponential(2), [3, 1, 10, 2].sort(), "ß".toUpperCase(), "İ".toLowerCase(), "a\\u0301".normalize("NFC").length]);
		out.push(JSON.stringify({ b: 1, a: [1, { "2": 2, "1": 1, z: undefined }], n: -0 }));
		return ${deny("JSON.stringify(out)")};
	} };`,
};

const SOURCES_WITH_MODULES = new Set(["call-module"]);

const MODULE_NAMES = Object.keys(moduleSources).sort();

const modules: DecisionMachineModule[] = MODULE_NAMES.map((name) => {
	const wasm = new Uint8Array(Buffer.from(moduleSources[name] ?? "", "base64"));
	return {
		name,
		version: "equivalence",
		sha256: createHash("sha256").update(wasm).digest("hex"),
		wasm,
		createdAt: new Date(0),
		updatedAt: new Date(0),
	};
});

const fakeDatabase = (
	source: string,
	kind: DecisionMachineKind,
	withModules: boolean,
): Pick<
	IProviderDatabase,
	"getDecisionMachineArtifact" | "getAllDecisionMachineModules"
> => ({
	getDecisionMachineArtifact: async (target) => {
		if (target.scope !== DecisionMachineScope.Global || target.kind !== kind)
			return undefined;
		const artifact: DecisionMachineArtifact = {
			scope: DecisionMachineScope.Global,
			kind,
			runtime: DecisionMachineRuntime.Node,
			source,
			createdAt: new Date(0),
			updatedAt: new Date(0),
		};
		return artifact;
	},
	getAllDecisionMachineModules: async () => (withModules ? modules : []),
});

const toJson = (value: unknown): Json =>
	value === undefined ? null : JSON.parse(JSON.stringify(value));

const KIND_FOR_METHOD: Record<Method, DecisionMachineKind> = {
	decide: DecisionMachineKind.Decision,
	getDecisionRequirements: DecisionMachineKind.Decision,
	route: DecisionMachineKind.Routing,
	getRequiredCounters: DecisionMachineKind.Routing,
};

const cases: Case[] = [];

const runCase = async (
	name: string,
	machine: string,
	method: Method,
	input: Json,
): Promise<void> => {
	const source = machines[machine] ?? "";
	const withModules = SOURCES_WITH_MODULES.has(machine);
	const db: Partial<IProviderDatabase> = fakeDatabase(
		source,
		KIND_FOR_METHOD[method],
		withModules,
	);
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
	cases.push({
		name,
		source,
		modules: withModules ? MODULE_NAMES : [],
		method,
		input,
		outputs: [toJson(output)],
		logs: [logger.lines],
	});
};

const withField = (input: Json, key: string, value: Json): Json =>
	typeof input === "object" && input !== null && !Array.isArray(input)
		? { ...input, [key]: value }
		: input;

const main = async (): Promise<void> => {
	for (const machine of Object.keys(machines).sort()) {
		await runCase(`${machine} decide`, machine, "decide", decideInput);
		await runCase(`${machine} route`, machine, "route", routeInput);
		await runCase(
			`${machine} getRequiredCounters`,
			machine,
			"getRequiredCounters",
			routeInput,
		);
		await runCase(
			`${machine} getDecisionRequirements`,
			machine,
			"getDecisionRequirements",
			decideInput,
		);
	}
	for (const captchaType of ["image", "puzzle", "audio", "iconOrder"]) {
		await runCase(
			`outputs decide ${captchaType}`,
			"outputs",
			"decide",
			withField(decideInput, "captchaType", captchaType),
		);
	}
	for (const phase of ["postPow", "postImage", "postPuzzle", "postAudio"]) {
		await runCase(
			`outputs route ${phase}`,
			"outputs",
			"route",
			withField(routeInput, "phase", phase),
		);
	}
	await runCase(
		"esbuild-cjs decide allows",
		"esbuild-cjs",
		"decide",
		withField(decideInput, "score", 0.1),
	);

	writeFileSync(
		`${here}decision-machine-js-vectors.json`,
		`${JSON.stringify(
			{
				generatedBy:
					"packages/provider/rust/equivalence/generate-decision-machines-js.ts",
				execTimeoutMs: EXEC_TIMEOUT_MS,
				loadTimeoutMs: LOAD_TIMEOUT_MS,
				modules: Object.fromEntries(
					modules.map(({ name, sha256 }) => [name, sha256]),
				),
				cases,
			},
			null,
			"\t",
		)}\n`,
	);
	console.log(`${cases.length} cases`);
	await shutdownDecisionMachinePool();
};

main().catch(async (error: unknown) => {
	console.error(error);
	await shutdownDecisionMachinePool();
	process.exit(1);
});
