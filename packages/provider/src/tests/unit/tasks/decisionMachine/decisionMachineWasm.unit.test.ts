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

import type { Logger } from "@prosopo/logger";
import {
	CaptchaType,
	type DecisionMachineArtifact,
	DecisionMachineDecision,
	type DecisionMachineInput,
	DecisionMachineKind,
	type DecisionMachineModule,
	DecisionMachineRuntime,
	DecisionMachineScope,
	type ProsopoConfigOutput,
	type RoutingMachineInput,
} from "@prosopo/types";
import type { IProviderDatabase } from "@prosopo/types-database";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ClientTaskManager } from "../../../../tasks/client/clientTasks.js";
import { shutdownDecisionMachinePool } from "../../../../tasks/decisionMachine/decisionMachinePool.js";
import {
	DecisionMachineRunner,
	SUPPORTED_DECISION_MACHINE_RUNTIMES,
	invalidateAllDecisionMachineArtifactCaches,
} from "../../../../tasks/decisionMachine/decisionMachineRunner.js";
import {
	type TestMachineOptions,
	testMachine,
	toBase64,
} from "./testMachine.js";

vi.hoisted(() => {
	process.env.DECISION_MACHINE_EXEC_TIMEOUT_MS = "300";
});

const input: DecisionMachineInput = {
	userAccount: "user",
	dappAccount: "dapp",
	captchaResult: "passed",
	headers: {},
};

const routeInput: RoutingMachineInput = {
	phase: "route",
	dappAccount: "dapp",
	userAccount: "user",
	ip: "1.2.3.4",
	baseline: { captchaType: CaptchaType.pow, powDifficulty: 1000 },
	score: 0.3,
	platform: { isApple: false, isWebView: false, isMobile: false },
	raw: { headers: {}, userAgent: "Mozilla/5.0" },
	now: 0,
	random: 0.5,
	counters: {},
};

const wasmArtifact = (
	source: string,
	kind = DecisionMachineKind.Decision,
): DecisionMachineArtifact => ({
	scope: DecisionMachineScope.Global,
	kind,
	runtime: DecisionMachineRuntime.Wasm,
	source,
	createdAt: new Date(0),
	updatedAt: new Date(0),
});

const machine = (options: TestMachineOptions): string =>
	toBase64(testMachine(options));

describe("wasm decision machines", () => {
	let stored: DecisionMachineArtifact | undefined;
	let upsertDecisionMachineArtifact: ReturnType<
		typeof vi.fn<IProviderDatabase["upsertDecisionMachineArtifact"]>
	>;
	let db: IProviderDatabase;
	let logger: Logger;

	beforeEach(() => {
		invalidateAllDecisionMachineArtifactCaches();
		stored = undefined;
		upsertDecisionMachineArtifact =
			vi.fn<IProviderDatabase["upsertDecisionMachineArtifact"]>();
		const fake: Pick<
			IProviderDatabase,
			| "getDecisionMachineArtifact"
			| "getAllDecisionMachineModules"
			| "upsertDecisionMachineArtifact"
		> = {
			getDecisionMachineArtifact: async ({ scope }) =>
				scope === DecisionMachineScope.Global ? stored : undefined,
			getAllDecisionMachineModules: async (): Promise<
				DecisionMachineModule[]
			> => [],
			upsertDecisionMachineArtifact,
		};
		db = fake as IProviderDatabase;
		logger = { warn: vi.fn(), error: vi.fn(), info: vi.fn() } as Pick<
			Logger,
			"warn" | "error" | "info"
		> as Logger;
	});

	afterEach(async () => {
		invalidateAllDecisionMachineArtifactCaches();
		await shutdownDecisionMachinePool();
	});

	it("is a runtime this provider supports", () => {
		expect(SUPPORTED_DECISION_MACHINE_RUNTIMES).toContain(
			DecisionMachineRuntime.Wasm,
		);
	});

	describe("decide", () => {
		it("returns the machine's decision", async () => {
			stored = wasmArtifact(machine({ body: { kind: "respond" } }));
			expect(await new DecisionMachineRunner(db).decide(input)).toEqual({
				decision: DecisionMachineDecision.Deny,
				reason: "WASM_TEST",
			});
		});

		it("allows when the machine loops forever", async () => {
			stored = wasmArtifact(machine({ body: { kind: "loop" } }));
			const started = Date.now();
			expect(await new DecisionMachineRunner(db).decide(input, logger)).toEqual(
				{ decision: DecisionMachineDecision.Allow },
			);
			expect(Date.now() - started).toBeLessThan(2000);
			expect(logger.error).toHaveBeenCalledOnce();
		});

		it("allows when the machine grows past the memory limit", async () => {
			stored = wasmArtifact(machine({ body: { kind: "grow", pages: 2048 } }));
			expect(await new DecisionMachineRunner(db).decide(input, logger)).toEqual(
				{ decision: DecisionMachineDecision.Allow },
			);
			expect(logger.error).toHaveBeenCalledOnce();
		});

		it("allows when the stored module is malformed", async () => {
			stored = wasmArtifact(toBase64(new Uint8Array([0, 0x61, 0x73, 0x6d])));
			expect(await new DecisionMachineRunner(db).decide(input, logger)).toEqual(
				{ decision: DecisionMachineDecision.Allow },
			);
			expect(logger.error).toHaveBeenCalledOnce();
		});

		it("allows when the output fails validation", async () => {
			stored = wasmArtifact(
				machine({ body: { kind: "respond" }, output: '{"decision":"maybe"}' }),
			);
			expect(await new DecisionMachineRunner(db).decide(input, logger)).toEqual(
				{ decision: DecisionMachineDecision.Allow },
			);
		});

		it("asks for no counters or sighting from a machine without those exports", async () => {
			stored = wasmArtifact(machine({ body: { kind: "respond" } }));
			expect(
				await new DecisionMachineRunner(db).getDecisionRequirements(input),
			).toEqual({ counters: [], accountSighting: false });
		});
	});

	describe("route", () => {
		it("returns the machine's routing", async () => {
			stored = wasmArtifact(
				machine({
					body: { kind: "respond" },
					entryPoint: "route",
					output: '{"captchaType":"image","reason":"WASM_ROUTE"}',
				}),
				DecisionMachineKind.Routing,
			);
			expect(await new DecisionMachineRunner(db).route(routeInput)).toEqual({
				captchaType: CaptchaType.image,
				reason: "WASM_ROUTE",
			});
		});

		it("falls back to the baseline when the machine loops forever", async () => {
			stored = wasmArtifact(
				machine({ body: { kind: "loop" }, entryPoint: "route" }),
				DecisionMachineKind.Routing,
			);
			expect(
				await new DecisionMachineRunner(db).route(routeInput, logger),
			).toBeUndefined();
			expect(logger.error).toHaveBeenCalledOnce();
		});
	});

	describe("upload", () => {
		const tasks = (): ClientTaskManager =>
			new ClientTaskManager({} as ProsopoConfigOutput, logger, db);

		it("stores a valid machine", async () => {
			const source = machine({ body: { kind: "respond" } });
			await tasks().updateDecisionMachine({
				scope: DecisionMachineScope.Global,
				runtime: DecisionMachineRuntime.Wasm,
				kind: DecisionMachineKind.Decision,
				source,
			});
			expect(upsertDecisionMachineArtifact).toHaveBeenCalledWith(
				expect.objectContaining({
					runtime: DecisionMachineRuntime.Wasm,
					source,
				}),
			);
		});

		it.each([
			["bytes that are not a module", toBase64(new Uint8Array([1, 2, 3]))],
			[
				"a module without dm_alloc",
				machine({ body: { kind: "respond" }, exportAlloc: false }),
			],
			[
				"a module that imports a function",
				machine({ body: { kind: "respond" }, importFunction: true }),
			],
			[
				"a module without the kind's entry point",
				machine({ body: { kind: "respond" }, entryPoint: "route" }),
			],
		])("refuses %s", async (_label: string, source: string) => {
			await expect(
				tasks().updateDecisionMachine({
					scope: DecisionMachineScope.Global,
					runtime: DecisionMachineRuntime.Wasm,
					kind: DecisionMachineKind.Decision,
					source,
				}),
			).rejects.toThrow();
			expect(upsertDecisionMachineArtifact).not.toHaveBeenCalled();
		});
	});
});
