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

import { DecisionMachineKind } from "@prosopo/types";
import { describe, expect, it } from "vitest";
import {
	WASM_MACHINE_MEMORY_LIMIT_PAGES,
	capWasmMemory,
	loadWasmMachine,
	wasmMachineProblem,
} from "../../../../tasks/decisionMachine/wasmMachine.js";
import { testMachine, toBase64 } from "./testMachine.js";
import { testModule } from "./testModule.js";

const memoryLimits = (bytes: Uint8Array): WebAssembly.MemoryDescriptor => {
	const { exports } = new WebAssembly.Instance(new WebAssembly.Module(bytes));
	const memory = exports.memory;
	if (!(memory instanceof WebAssembly.Memory)) throw new Error("no memory");
	const before = memory.buffer.byteLength / 65_536;
	let grown = 0;
	try {
		for (;;) {
			memory.grow(1);
			grown++;
		}
	} catch {
		return { initial: before, maximum: before + grown };
	}
};

describe("capWasmMemory", () => {
	it("caps a memory that declares no maximum", () => {
		const capped = capWasmMemory(testMachine({ body: { kind: "respond" } }), 4);
		expect(memoryLimits(capped)).toEqual({ initial: 1, maximum: 4 });
	});

	it("keeps a declared maximum below the cap and lowers one above it", () => {
		expect(
			memoryLimits(
				capWasmMemory(
					testMachine({ body: { kind: "respond" }, maxPages: 2 }),
					4,
				),
			),
		).toEqual({ initial: 1, maximum: 2 });
		expect(
			memoryLimits(
				capWasmMemory(
					testMachine({ body: { kind: "respond" }, maxPages: 900 }),
					4,
				),
			),
		).toEqual({ initial: 1, maximum: 4 });
	});

	it("caps at 64 MiB by default", () => {
		expect(WASM_MACHINE_MEMORY_LIMIT_PAGES).toBe(1024);
	});

	it("rejects a module whose memory starts over the cap", () => {
		expect(() =>
			capWasmMemory(
				testMachine({ body: { kind: "respond" }, initialPages: 5 }),
				4,
			),
		).toThrow("over the 4 page limit");
	});

	it("rejects a module that imports anything", () => {
		expect(() =>
			capWasmMemory(
				testMachine({ body: { kind: "respond" }, importFunction: true }),
			),
		).toThrow("must not import");
	});

	it("rejects bytes that are not a module, or are cut short", () => {
		expect(() => capWasmMemory(new Uint8Array([1, 2, 3]))).toThrow(
			"not a WebAssembly module",
		);
		const whole = testMachine({ body: { kind: "respond" } });
		expect(() => capWasmMemory(whole.subarray(0, whole.length - 3))).toThrow(
			"truncated",
		);
	});
});

describe("wasmMachineProblem", () => {
	it("accepts a machine with memory, dm_alloc and its entry point", () => {
		expect(
			wasmMachineProblem(
				testMachine({ body: { kind: "respond" } }),
				DecisionMachineKind.Decision,
			),
		).toBeUndefined();
		expect(
			wasmMachineProblem(
				testMachine({ body: { kind: "respond" }, entryPoint: "route" }),
			),
		).toBeUndefined();
	});

	it("names what is missing", () => {
		expect(
			wasmMachineProblem(
				testMachine({ body: { kind: "respond" }, exportAlloc: false }),
			),
		).toBe("Missing exports: dm_alloc");
		expect(
			wasmMachineProblem(
				testMachine({ body: { kind: "respond" }, entryPoint: "route" }),
				DecisionMachineKind.Decision,
			),
		).toBe("Missing exports: decide");
		expect(wasmMachineProblem(testModule({ version: 1, body: "echo" }))).toBe(
			"Missing exports: decide or route",
		);
	});

	it("rejects malformed bytes", () => {
		expect(wasmMachineProblem(new Uint8Array([0, 0x61, 0x73]))).toBe(
			"not a WebAssembly module",
		);
		const garbled = testMachine({ body: { kind: "respond" } });
		const firstFunctionType = 11;
		expect(garbled[firstFunctionType]).toBe(0x60);
		garbled[firstFunctionType] = 0x61;
		expect(wasmMachineProblem(garbled)).toContain("WebAssembly.Module()");
	});
});

describe("loadWasmMachine", () => {
	it("decodes, caps and hashes the stored source", () => {
		const bytes = testMachine({ body: { kind: "respond" } });
		const loaded = loadWasmMachine(toBase64(bytes));
		expect(loaded.sha256).toMatch(/^[0-9a-f]{64}$/);
		expect(memoryLimits(loaded.bytes).maximum).toBe(
			WASM_MACHINE_MEMORY_LIMIT_PAGES,
		);
	});
});
