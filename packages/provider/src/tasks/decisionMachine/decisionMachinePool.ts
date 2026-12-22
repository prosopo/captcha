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

import { Worker } from "node:worker_threads";
import { getLogger } from "@prosopo/logger";
import type { WasmMachineRef } from "./wasmMachine.js";

// Machines are uploaded code and run synchronously. A timer on
// the main thread can never interrupt them, so a slow machine used to hold up
// every request in the process and its time limit never fired. In a worker the
// limit is real: the main thread stays free and terminates the worker.
const logger = getLogger("info", "provider:decision-machine-pool");

const WORKERS = 2;
const DEFAULT_MAX_QUEUE = 1000;
// A runaway allocation must kill the worker, not the provider.
const WORKER_HEAP_LIMIT_MB = 256;

const numberFromEnv = (name: string, fallback: number): number => {
	const parsed = Number.parseInt(process.env[name] ?? "", 10);
	return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback;
};

// Keeps a compiled sandbox per source so a call only pays for the run. Errors
// are flattened to strings because they do not survive structured clone.
//
// Machines reach WebAssembly modules through callModule(name, json,
// minVersion), which returns a JSON string or undefined. The sandbox has no
// TextEncoder, so the copying happens out here. A module exports memory,
// dm_alloc(len), dm_evaluate(ptr, len) returning (ptr << 32 | len) of its
// output, dm_free(ptr, len) and optionally dm_version(). After a trap its
// memory can't be trusted, so the instance is rebuilt.
//
// \`wasm\` machines are delivered once per worker, already memory-capped, and
// called through the ABI in wasmMachine.ts.
const WORKER_SOURCE = `
import { createHash } from "node:crypto";
import vm from "node:vm";
import { parentPort, workerData } from "node:worker_threads";

const machines = new Map();
const wasmMachines = new Map();
const modules = new Map();
let available = new Map();
const reported = new Set();
const encoder = new TextEncoder();
const decoder = new TextDecoder();

const report = (name, sha256, message) => {
	const key = name + ":" + sha256 + ":" + message;
	if (reported.has(key)) return;
	reported.add(key);
	parentPort.postMessage({ moduleError: { name, sha256, message } });
};

const errorMessage = (err) => (err instanceof Error ? err.message : String(err));

const instantiate = (name, entry) => {
	entry.exports = undefined;
	if (!entry.compiled) return;
	try {
		const { exports } = new WebAssembly.Instance(entry.compiled, {});
		entry.version =
			typeof exports.dm_version === "function" ? exports.dm_version() >>> 0 : 0;
		entry.exports = exports;
	} catch (err) {
		report(name, entry.sha256, errorMessage(err));
	}
};

const addModule = ({ name, sha256, wasm }) => {
	const entry = { sha256, compiled: undefined, exports: undefined, version: 0 };
	try {
		entry.compiled = new WebAssembly.Module(wasm);
	} catch (err) {
		report(name, sha256, errorMessage(err));
	}
	instantiate(name, entry);
	modules.set(name, entry);
};

const callModule = (name, input, minVersion) => {
	const entry = available.get(name);
	if (!entry) {
		report(name, "", "not loaded");
		return undefined;
	}
	if (!entry.exports || typeof input !== "string") return undefined;
	if (typeof minVersion === "number" && entry.version < minVersion) {
		report(name, entry.sha256, "version " + entry.version + " < " + minVersion);
		return undefined;
	}
	const { memory, dm_alloc, dm_evaluate, dm_free } = entry.exports;
	try {
		const bytes = encoder.encode(input);
		const inPtr = dm_alloc(bytes.length);
		new Uint8Array(memory.buffer, inPtr, bytes.length).set(bytes);
		const packed = BigInt(dm_evaluate(inPtr, bytes.length));
		dm_free(inPtr, bytes.length);
		const outPtr = Number(packed >> 32n);
		const outLen = Number(packed & 0xffffffffn);
		const output = decoder.decode(
			new Uint8Array(memory.buffer, outPtr, outLen).slice(),
		);
		dm_free(outPtr, outLen);
		return output;
	} catch (err) {
		report(name, entry.sha256, errorMessage(err));
		instantiate(name, entry);
		return undefined;
	}
};

const addWasmMachine = ({ sha256, bytes }) => {
	try {
		const compiled = new WebAssembly.Module(bytes);
		if (WebAssembly.Module.imports(compiled).length > 0) {
			throw new Error("wasm machine must not import anything");
		}
		const entryPoints = new Set(
			WebAssembly.Module.exports(compiled)
				.filter((entry) => entry.kind === "function")
				.map((entry) => entry.name),
		);
		wasmMachines.set(sha256, { compiled, entryPoints });
	} catch (err) {
		wasmMachines.set(sha256, { error: errorMessage(err) });
	}
};

const runWasm = (sha256, names, input) => {
	const machine = wasmMachines.get(sha256);
	if (!machine) throw new Error("wasm machine not loaded");
	if (machine.error) throw new Error(machine.error);
	const name = names.find((candidate) => machine.entryPoints.has(candidate));
	if (!name) return undefined;
	const { exports } = new WebAssembly.Instance(machine.compiled, {});
	const bytes = encoder.encode(JSON.stringify(input));
	const inPtr = exports.dm_alloc(bytes.length) >>> 0;
	new Uint8Array(exports.memory.buffer, inPtr, bytes.length).set(bytes);
	const packed = BigInt.asUintN(64, BigInt(exports[name](inPtr, bytes.length)));
	const outPtr = Number(packed >> 32n);
	const outLen = Number(packed & 0xffffffffn);
	const output = decoder.decode(
		new Uint8Array(exports.memory.buffer, outPtr, outLen),
	);
	return { name, fn: () => JSON.parse(output) };
};

const useModules = (refs) => {
	const wanted = new Map(refs);
	for (const name of modules.keys()) {
		if (!wanted.has(name)) modules.delete(name);
	}
	available = new Map();
	for (const [name, sha256] of wanted) {
		const entry = modules.get(name);
		if (entry && entry.sha256 === sha256) available.set(name, entry);
	}
};

const load = (source) => {
	const key = createHash("sha256").update(source).digest("hex");
	const cached = machines.get(key);
	if (cached) return cached;
	const sandbox = { module: { exports: {} }, exports: {}, callModule };
	const script = new vm.Script(source, { filename: "decision-machine.js" });
	script.runInContext(vm.createContext(sandbox), {
		timeout: workerData.loadTimeoutMs,
	});
	const exported = sandbox.module.exports;
	const exportsObj =
		typeof exported === "function"
			? { default: exported }
			: exported && typeof exported === "object"
				? exported
				: {};
	const entry = { exported, exportsObj };
	machines.set(key, entry);
	return entry;
};

const find = ({ exported, exportsObj }, names) => {
	if (
		typeof exported === "function" &&
		(names.includes("default") || names.includes("decide"))
	) {
		return { name: "default", fn: exported };
	}
	for (const name of names) {
		if (typeof exportsObj[name] === "function") {
			return { name, fn: exportsObj[name] };
		}
	}
	return undefined;
};

parentPort.on("message", async (msg) => {
	if (msg.clear) {
		machines.clear();
		wasmMachines.clear();
		return;
	}
	if (msg.module) {
		addModule(msg.module);
		return;
	}
	if (msg.wasmMachine) {
		addWasmMachine(msg.wasmMachine);
		return;
	}
	const { id, source, wasm, exportNames, input, modules: refs } = msg;
	useModules(refs);
	try {
		const loaded = wasm === undefined ? load(source) : undefined;
		const started = performance.now();
		const named = loaded
			? find(loaded, exportNames)
			: runWasm(wasm, exportNames, input);
		if (!named) {
			parentPort.postMessage({ id, ok: true, found: false });
			return;
		}
		const result = await named.fn(input);
		parentPort.postMessage({
			id,
			ok: true,
			found: true,
			name: named.name,
			result,
			runMs: performance.now() - started,
		});
	} catch (err) {
		parentPort.postMessage({
			id,
			ok: false,
			message: err instanceof Error ? err.message : String(err),
		});
	}
});
`;

export interface DecisionMachineModuleRef {
	name: string;
	sha256: string;
	wasm: Uint8Array;
}

interface DecisionMachineRunBase {
	exportNames: string[];
	input: unknown;
	timeoutMs: number;
	loadTimeoutMs: number;
	modules?: DecisionMachineModuleRef[];
}

/** A JS machine's source, or a loaded `wasm` machine. */
export type DecisionMachineCode =
	| { source: string; wasm?: undefined }
	| { wasm: WasmMachineRef; source?: undefined };

export type DecisionMachineRun = DecisionMachineRunBase & DecisionMachineCode;

export type DecisionMachineRunResult =
	| { found: false }
	| { found: true; name: string; result: unknown; runMs: number };

interface ModuleError {
	name: string;
	sha256: string;
	message: string;
}

interface WorkerReply {
	id: number;
	ok: boolean;
	found?: boolean;
	name?: string;
	result?: unknown;
	runMs?: number;
	message?: string;
}

interface Job {
	id: number;
	run: DecisionMachineRun;
	resolve: (value: DecisionMachineRunResult) => void;
	reject: (reason: Error) => void;
	timer: NodeJS.Timeout;
	worker?: Worker;
}

let nextJobId = 0;
let loadTimeoutMs = 1000;
let workers: Worker[] = [];
let idle: Worker[] = [];
const queue: Job[] = [];
const running = new Map<Worker, Job>();
const delivered = new Map<Worker, Map<string, string>>();
const deliveredWasm = new Map<Worker, Set<string>>();
const loggedModuleErrors = new Set<string>();

const deliverModules = (
	worker: Worker,
	modules: DecisionMachineModuleRef[],
): void => {
	let known = delivered.get(worker);
	if (!known) {
		known = new Map();
		delivered.set(worker, known);
	}
	for (const { name, sha256, wasm } of modules) {
		if (known.get(name) === sha256) continue;
		worker.postMessage({ module: { name, sha256, wasm } });
		known.set(name, sha256);
	}
};

const deliverWasmMachine = (worker: Worker, machine: WasmMachineRef): void => {
	let known = deliveredWasm.get(worker);
	if (!known) {
		known = new Set();
		deliveredWasm.set(worker, known);
	}
	if (known.has(machine.sha256)) return;
	worker.postMessage({ wasmMachine: machine });
	known.add(machine.sha256);
};

const logModuleError = ({ name, sha256, message }: ModuleError): void => {
	const key = `${name}:${sha256}:${message}`;
	if (loggedModuleErrors.has(key)) return;
	loggedModuleErrors.add(key);
	logger.warn(() => ({
		msg: "Decision machine module unavailable",
		data: { name, sha256, message },
	}));
};

const finish = (job: Job): void => {
	clearTimeout(job.timer);
	if (job.worker) running.delete(job.worker);
};

const dispatch = (): void => {
	for (;;) {
		const worker = idle.pop();
		if (!worker) return;
		const job = queue.shift();
		if (!job) {
			idle.push(worker);
			return;
		}
		job.worker = worker;
		running.set(worker, job);
		const { source, wasm, exportNames, input, modules = [] } = job.run;
		try {
			deliverModules(worker, modules);
			if (wasm) deliverWasmMachine(worker, wasm);
			worker.postMessage({
				id: job.id,
				source,
				wasm: wasm?.sha256,
				exportNames,
				input,
				modules: modules.map(({ name, sha256 }) => [name, sha256]),
			});
		} catch (err) {
			// Input that cannot be cloned is the caller's failure, not the worker's.
			finish(job);
			idle.push(worker);
			job.reject(err instanceof Error ? err : new Error(String(err)));
		}
	}
};

const onReply = (worker: Worker, reply: WorkerReply): void => {
	const job = running.get(worker);
	if (!job || job.id !== reply.id) return;
	finish(job);
	idle.push(worker);
	if (!reply.ok) {
		job.reject(new Error(reply.message ?? "Decision machine failed"));
	} else if (!reply.found) {
		job.resolve({ found: false });
	} else {
		job.resolve({
			found: true,
			name: reply.name ?? "default",
			result: reply.result,
			runMs: reply.runMs ?? 0,
		});
	}
	dispatch();
};

const replaceWorker = (worker: Worker): void => {
	if (!workers.includes(worker)) return;
	workers = workers.filter((candidate) => candidate !== worker);
	idle = idle.filter((candidate) => candidate !== worker);
	delivered.delete(worker);
	deliveredWasm.delete(worker);
	workers.push(spawn());
	dispatch();
};

const spawn = (): Worker => {
	const worker = new Worker(WORKER_SOURCE, {
		eval: true,
		workerData: { loadTimeoutMs },
		resourceLimits: { maxOldGenerationSizeMb: WORKER_HEAP_LIMIT_MB },
	});
	worker.unref();
	// Idle only once booted. A job handed to a booting worker would spend the
	// boot on its time limit, and timing out would kill that worker mid-boot,
	// so on a busy host no worker ever came up and every decision failed open.
	worker.once("online", () => {
		if (!workers.includes(worker)) return;
		idle.push(worker);
		dispatch();
	});
	worker.on("message", (message: WorkerReply | { moduleError: ModuleError }) =>
		"moduleError" in message
			? logModuleError(message.moduleError)
			: onReply(worker, message),
	);
	const lost = (reason: Error): void => {
		const job = running.get(worker);
		if (job) {
			finish(job);
			job.reject(reason);
		}
		replaceWorker(worker);
	};
	worker.once("error", (err) => {
		logger.error(() => ({ err, msg: "Decision machine worker failed" }));
		lost(err);
	});
	worker.once("exit", () => lost(new Error("Decision machine worker exited")));
	return worker;
};

const ensurePool = (): void => {
	if (workers.length > 0) return;
	for (let i = 0; i < WORKERS; i++) workers.push(spawn());
};

/**
 * Run a machine export off the event loop. `timeoutMs` covers queueing and
 * running, so a backlog can't delay a request past the limit; a job still
 * running at the limit has its worker terminated and replaced.
 */
export const runDecisionMachine = (
	run: DecisionMachineRun,
): Promise<DecisionMachineRunResult> => {
	loadTimeoutMs = run.loadTimeoutMs;
	ensurePool();
	const maxQueue = numberFromEnv(
		"PROSOPO_DECISION_MACHINE_MAX_QUEUE",
		DEFAULT_MAX_QUEUE,
	);
	if (queue.length >= maxQueue) {
		return Promise.reject(new Error("Decision machine queue full"));
	}
	return new Promise<DecisionMachineRunResult>((resolve, reject) => {
		const job: Job = {
			id: nextJobId++,
			run,
			resolve,
			reject,
			timer: setTimeout(() => {
				const queued = queue.indexOf(job);
				if (queued >= 0) queue.splice(queued, 1);
				const worker = job.worker;
				finish(job);
				reject(new Error("Decision machine timeout"));
				if (worker) {
					replaceWorker(worker);
					void worker.terminate();
				}
			}, run.timeoutMs),
		};
		job.timer.unref?.();
		queue.push(job);
		dispatch();
	});
};

/** Drop compiled sandboxes, so a deleted machine's memory is released. */
export const clearDecisionMachineWorkers = (): void => {
	for (const worker of workers) worker.postMessage({ clear: true });
	deliveredWasm.clear();
};

/** Test seam, and a clean shutdown path. */
export const shutdownDecisionMachinePool = async (): Promise<void> => {
	const current = workers;
	workers = [];
	idle = [];
	delivered.clear();
	deliveredWasm.clear();
	await Promise.all(current.map((worker) => worker.terminate()));
};
