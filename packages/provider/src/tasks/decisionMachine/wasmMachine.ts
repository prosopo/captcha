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

/**
 * `wasm` decision machines.
 *
 * ABI. An artefact's `source` is a base64 WebAssembly module that imports
 * nothing and exports:
 * - `memory`, its only linear memory (32-bit, not shared);
 * - `dm_alloc(len: i32) -> i32`, a buffer of `len` bytes for the host to fill;
 * - entry points `(ptr: i32, len: i32) -> i64`, named after the JS machine
 *   exports they stand in for: `decide`, `route`, `requiredCounters`, ...
 *
 * The host writes the input as UTF-8 JSON into a `dm_alloc` buffer and calls
 * an entry point with that buffer. The result packs the output's pointer into
 * the high 32 bits and its length into the low 32; the output is UTF-8 JSON in
 * the shape the same-named JS export returns, validated by the same schema.
 *
 * Each call runs in a fresh instance, so nothing carries over between calls
 * and a trap cannot leave a broken instance behind; buffers are never freed.
 * The module's memory is capped here, before it is compiled: growing past the
 * cap fails inside the module, which traps. A call that runs past its time
 * limit has its worker terminated (decisionMachinePool.ts). Either way the
 * call fails and the runner falls back as it does for a JS machine.
 */

import { createHash } from "node:crypto";
import { DecisionMachineKind } from "@prosopo/types";
import { parseInteger } from "@prosopo/util";

const WASM_PAGES_PER_MB = 16;

export const WASM_MACHINE_MEMORY_LIMIT_PAGES =
	parseInteger(process.env.DECISION_MACHINE_WASM_MEMORY_MB, {
		min: 1,
	}).unwrapOr(64) * WASM_PAGES_PER_MB;

export const WASM_MACHINE_ENTRY_POINTS: Readonly<
	Record<DecisionMachineKind, string>
> = {
	[DecisionMachineKind.Decision]: "decide",
	[DecisionMachineKind.Routing]: "route",
};

export interface WasmMachineRef {
	sha256: string;
	bytes: Uint8Array;
}

const MAGIC_AND_VERSION = [0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00];
const IMPORT_SECTION = 2;
const MEMORY_SECTION = 5;
const LIMITS_MIN = 0x00;
const LIMITS_MIN_MAX = 0x01;

class Reader {
	constructor(
		private readonly bytes: Uint8Array,
		public offset: number,
	) {}

	byte(): number {
		const value = this.bytes[this.offset];
		if (value === undefined) throw new Error("module is truncated");
		this.offset++;
		return value;
	}

	u32(): number {
		let result = 0;
		for (let shift = 0; shift < 35; shift += 7) {
			const byte = this.byte();
			result += (byte & 0x7f) * 2 ** shift;
			if ((byte & 0x80) === 0) {
				if (result > 0xffffffff) break;
				return result;
			}
		}
		throw new Error("module has a malformed integer");
	}
}

const leb = (value: number): number[] => {
	const out: number[] = [];
	let rest = value;
	do {
		const byte = rest & 0x7f;
		rest = Math.floor(rest / 128);
		out.push(rest === 0 ? byte : byte | 0x80);
	} while (rest !== 0);
	return out;
};

/** The memory section's content with its maximum lowered to `maxPages`. */
const cappedMemorySection = (content: Reader, maxPages: number): number[] => {
	if (content.u32() !== 1) throw new Error("module must define one memory");
	const flags = content.byte();
	if (flags !== LIMITS_MIN && flags !== LIMITS_MIN_MAX) {
		throw new Error("module memory must be 32-bit and not shared");
	}
	const initial = content.u32();
	const declaredMax = flags === LIMITS_MIN_MAX ? content.u32() : maxPages;
	if (initial > maxPages) {
		throw new Error(
			`module memory starts at ${initial} pages, over the ${maxPages} page limit`,
		);
	}
	return [
		1,
		LIMITS_MIN_MAX,
		...leb(initial),
		...leb(Math.min(declaredMax, maxPages)),
	];
};

/**
 * The module with its memory capped at `maxPages`. Throws on a module that
 * imports anything, has no memory of its own, or whose memory can't be capped.
 */
export const capWasmMemory = (
	bytes: Uint8Array,
	maxPages: number = WASM_MACHINE_MEMORY_LIMIT_PAGES,
): Uint8Array => {
	if (!MAGIC_AND_VERSION.every((byte, at) => bytes[at] === byte)) {
		throw new Error("not a WebAssembly module");
	}
	const reader = new Reader(bytes, MAGIC_AND_VERSION.length);
	let capped: Uint8Array | undefined;
	while (reader.offset < bytes.length) {
		const start = reader.offset;
		const id = reader.byte();
		const size = reader.u32();
		const contentStart = reader.offset;
		const end = contentStart + size;
		if (end > bytes.length) throw new Error("module is truncated");
		if (id === IMPORT_SECTION && new Reader(bytes, contentStart).u32() > 0) {
			throw new Error("module must not import anything");
		}
		if (id === MEMORY_SECTION) {
			if (capped) throw new Error("module has two memory sections");
			const content = new Reader(bytes, contentStart);
			const section = cappedMemorySection(content, maxPages);
			if (content.offset !== end) {
				throw new Error("module memory section is malformed");
			}
			const head = bytes.subarray(0, start);
			const replacement = [MEMORY_SECTION, ...leb(section.length), ...section];
			const tail = bytes.subarray(end);
			capped = new Uint8Array(head.length + replacement.length + tail.length);
			capped.set(head);
			capped.set(replacement, head.length);
			capped.set(tail, head.length + replacement.length);
		}
		reader.offset = end;
	}
	if (!capped) throw new Error("module must define one memory");
	return capped;
};

const hasExport = (
	exported: WebAssembly.ModuleExportDescriptor[],
	name: string,
	kind: WebAssembly.ImportExportKind,
): boolean =>
	exported.some((entry) => entry.name === name && entry.kind === kind);

/**
 * Why a module can't run as a `kind` machine (either kind when omitted), or
 * undefined if it can. Compiles the module, so keep it off the request path.
 */
export const wasmMachineProblem = (
	bytes: Uint8Array,
	kind?: DecisionMachineKind,
): string | undefined => {
	let compiled: WebAssembly.Module;
	try {
		compiled = new WebAssembly.Module(capWasmMemory(bytes));
	} catch (error) {
		return error instanceof Error ? error.message : String(error);
	}
	const exported = WebAssembly.Module.exports(compiled);
	const missing: string[] = [];
	if (!hasExport(exported, "memory", "memory")) missing.push("memory");
	if (!hasExport(exported, "dm_alloc", "function")) missing.push("dm_alloc");
	const entryPoints = kind
		? [WASM_MACHINE_ENTRY_POINTS[kind]]
		: Object.values(WASM_MACHINE_ENTRY_POINTS);
	if (!entryPoints.some((name) => hasExport(exported, name, "function"))) {
		missing.push(entryPoints.join(" or "));
	}
	return missing.length > 0
		? `Missing exports: ${missing.join(", ")}`
		: undefined;
};

/** Decodes a stored `wasm` artefact and caps its memory, ready for a worker. */
export const loadWasmMachine = (source: string): WasmMachineRef => {
	const bytes = capWasmMemory(new Uint8Array(Buffer.from(source, "base64")));
	return {
		sha256: createHash("sha256").update(bytes).digest("hex"),
		bytes,
	};
};
