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

import { afterEach, describe, expect, it } from "vitest";
import {
	type DecisionMachineModuleRef,
	type DecisionMachineRunResult,
	runDecisionMachine,
	shutdownDecisionMachinePool,
} from "../../../../tasks/decisionMachine/decisionMachinePool.js";
import { type TestModuleBody, testModule } from "./testModule.js";

const run = (source: string, timeoutMs = 10_000) =>
	runDecisionMachine({
		source,
		exportNames: ["decide", "default"],
		input: { value: 2 },
		timeoutMs,
		loadTimeoutMs: 1000,
	});

describe("decisionMachinePool", () => {
	afterEach(() => shutdownDecisionMachinePool());

	it("returns the machine's result", async () => {
		const result = await run(
			"module.exports.decide = (i) => ({ doubled: i.value * 2 })",
		);
		expect(result).toMatchObject({
			found: true,
			name: "decide",
			result: { doubled: 4 },
		});
	});

	it("keeps booting workers when a job times out before they are online", async () => {
		await expect(run("module.exports = () => 1", 0)).rejects.toThrow(
			"Decision machine timeout",
		);
		await expect(run("module.exports = () => 1")).resolves.toMatchObject({
			found: true,
			result: 1,
		});
	});

	it("awaits an async machine", async () => {
		const result = await run("module.exports = async (i) => i.value");
		expect(result).toMatchObject({ found: true, result: 2 });
	});

	it("reports a missing export", async () => {
		expect(await run("module.exports.other = () => 1")).toEqual({
			found: false,
		});
	});

	it("rejects with the machine's error", async () => {
		await expect(
			run("module.exports.decide = () => { throw new Error('boom') }"),
		).rejects.toThrow("boom");
	});

	it("kills a looping machine without blocking the main thread, then recovers", async () => {
		let ticks = 0;
		const ticker = setInterval(() => {
			ticks++;
		}, 10);
		const started = Date.now();
		await expect(
			run("module.exports.decide = () => { for (;;); }", 200),
		).rejects.toThrow("Decision machine timeout");
		clearInterval(ticker);

		expect(Date.now() - started).toBeLessThan(1000);
		expect(ticks).toBeGreaterThan(5);
		expect(await run("module.exports.decide = () => 1")).toMatchObject({
			result: 1,
		});
	});

	it("times out queued work when every worker is stuck", async () => {
		const loop = "module.exports.decide = () => { for (;;); }";
		const results = await Promise.allSettled([
			run(loop, 200),
			run(loop, 200),
			run(loop, 200),
		]);
		expect(results.map((r) => r.status)).toEqual([
			"rejected",
			"rejected",
			"rejected",
		]);
	});

	describe("modules", () => {
		const CALLER =
			"module.exports.decide = (i) => ({ out: callModule('m', JSON.stringify(i), i.min) ?? null })";

		const moduleRef = (
			sha256: string,
			version: number,
			body: TestModuleBody = "echo",
		): DecisionMachineModuleRef => ({
			name: "m",
			sha256,
			wasm: testModule({ version, body }),
		});

		const call = (
			modules: DecisionMachineModuleRef[],
			input: { a: number; min?: number } = { a: 1 },
		): Promise<DecisionMachineRunResult> =>
			runDecisionMachine({
				source: CALLER,
				exportNames: ["decide"],
				input,
				timeoutMs: 10_000,
				loadTimeoutMs: 1000,
				modules,
			});

		it("passes the JSON through the module and returns its output", async () => {
			expect(await call([moduleRef("s1", 1)])).toMatchObject({
				result: { out: JSON.stringify({ a: 1 }) },
			});
		});

		it("returns nothing when no module is loaded", async () => {
			expect(await call([])).toMatchObject({ result: { out: null } });
		});

		it("returns nothing when the module is older than the machine needs", async () => {
			expect(await call([moduleRef("s1", 1)], { a: 1, min: 2 })).toMatchObject({
				result: { out: null },
			});
			expect(await call([moduleRef("s1", 1)], { a: 1, min: 1 })).toMatchObject({
				result: { out: JSON.stringify({ a: 1, min: 1 }) },
			});
		});

		it("returns nothing when the module traps, and the machine still runs", async () => {
			expect(await call([moduleRef("s2", 1, "trap")])).toMatchObject({
				result: { out: null },
			});
			expect(await call([moduleRef("s2", 1, "trap")])).toMatchObject({
				result: { out: null },
			});
		});

		it("returns nothing when the module does not compile", async () => {
			const broken: DecisionMachineModuleRef = {
				name: "m",
				sha256: "s3",
				wasm: new Uint8Array([1, 2, 3]),
			};
			expect(await call([broken])).toMatchObject({ result: { out: null } });
		});

		it("returns nothing when the module lacks memory", async () => {
			const noMemory: DecisionMachineModuleRef = {
				name: "m",
				sha256: "s4",
				wasm: testModule({ version: 1, body: "echo", exportMemory: false }),
			};
			expect(await call([noMemory])).toMatchObject({ result: { out: null } });
		});

		it("follows a replaced or removed module on every worker", async () => {
			const runs = (modules: DecisionMachineModuleRef[], min: number) =>
				Promise.all([
					call(modules, { a: 1, min }),
					call(modules, { a: 1, min }),
				]);
			for (const result of await runs([moduleRef("s1", 1)], 1)) {
				expect(result).toMatchObject({
					result: { out: JSON.stringify({ a: 1, min: 1 }) },
				});
			}
			for (const result of await runs([moduleRef("s5", 2)], 2)) {
				expect(result).toMatchObject({
					result: { out: JSON.stringify({ a: 1, min: 2 }) },
				});
			}
			for (const result of await runs([], 1)) {
				expect(result).toMatchObject({ result: { out: null } });
			}
		});
	});
});
