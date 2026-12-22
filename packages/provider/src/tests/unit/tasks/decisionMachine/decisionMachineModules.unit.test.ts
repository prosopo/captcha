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

import { createHash } from "node:crypto";
import type { Logger } from "@prosopo/logger";
import {
	DecisionMachineDecision,
	type DecisionMachineInput,
	type DecisionMachineModule,
	DecisionMachineRuntime,
	DecisionMachineScope,
	type ProsopoConfigOutput,
} from "@prosopo/types";
import type { IProviderDatabase } from "@prosopo/types-database";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ClientTaskManager } from "../../../../tasks/client/clientTasks.js";
import { shutdownDecisionMachinePool } from "../../../../tasks/decisionMachine/decisionMachinePool.js";
import {
	DecisionMachineRunner,
	invalidateAllDecisionMachineArtifactCaches,
} from "../../../../tasks/decisionMachine/decisionMachineRunner.js";
import { testModule } from "./testModule.js";

const MACHINE =
	"module.exports.decide = () => ({ decision: callModule('m', '[1,2]') === '[1,2]' ? 'deny' : 'allow' })";

const storedModule = (wasm: Uint8Array): DecisionMachineModule => ({
	name: "m",
	version: "1.0.0",
	sha256: createHash("sha256").update(wasm).digest("hex"),
	wasm,
	createdAt: new Date(0),
	updatedAt: new Date(0),
});

const input: DecisionMachineInput = {
	userAccount: "user",
	dappAccount: "dapp",
	captchaResult: "passed",
	headers: {},
};

describe("decision machine modules", () => {
	let getAllDecisionMachineModules: ReturnType<
		typeof vi.fn<() => Promise<DecisionMachineModule[]>>
	>;
	let upsertDecisionMachineModule: ReturnType<
		typeof vi.fn<IProviderDatabase["upsertDecisionMachineModule"]>
	>;
	let db: IProviderDatabase;

	beforeEach(() => {
		invalidateAllDecisionMachineArtifactCaches();
		getAllDecisionMachineModules =
			vi.fn<() => Promise<DecisionMachineModule[]>>();
		upsertDecisionMachineModule =
			vi.fn<IProviderDatabase["upsertDecisionMachineModule"]>();
		db = {
			getDecisionMachineArtifact: vi.fn().mockResolvedValue({
				scope: DecisionMachineScope.Global,
				runtime: DecisionMachineRuntime.Node,
				source: MACHINE,
				createdAt: new Date(0),
				updatedAt: new Date(0),
			}),
			getAllDecisionMachineModules,
			upsertDecisionMachineModule,
		} as unknown as IProviderDatabase;
	});

	afterEach(async () => {
		invalidateAllDecisionMachineArtifactCaches();
		await shutdownDecisionMachinePool();
	});

	describe("runner", () => {
		it("gives machines the stored modules", async () => {
			getAllDecisionMachineModules.mockResolvedValue([
				storedModule(testModule({ version: 1, body: "echo" })),
			]);
			const output = await new DecisionMachineRunner(db).decide(input);
			expect(output.decision).toBe(DecisionMachineDecision.Deny);
		});

		it("runs the machine without modules when they can't be read", async () => {
			getAllDecisionMachineModules.mockRejectedValue(new Error("down"));
			const output = await new DecisionMachineRunner(db).decide(input);
			expect(output.decision).toBe(DecisionMachineDecision.Allow);
		});

		it("reads modules once per cache period and again after an upload", async () => {
			getAllDecisionMachineModules.mockResolvedValue([]);
			await new DecisionMachineRunner(db).decide(input);
			await new DecisionMachineRunner(db).decide(input);
			expect(getAllDecisionMachineModules).toHaveBeenCalledTimes(1);

			invalidateAllDecisionMachineArtifactCaches();
			await new DecisionMachineRunner(db).decide(input);
			expect(getAllDecisionMachineModules).toHaveBeenCalledTimes(2);
		});
	});

	describe("upload", () => {
		const logger = { info: vi.fn(), error: vi.fn() } as unknown as Logger;
		const tasks = (): ClientTaskManager =>
			new ClientTaskManager({} as ProsopoConfigOutput, logger, db);
		const base64 = (bytes: Uint8Array): string =>
			Buffer.from(bytes).toString("base64");

		it("stores a valid module under its sha256", async () => {
			const wasm = testModule({ version: 1, body: "echo" });
			const result = await tasks().updateDecisionMachineModule({
				name: "m",
				version: "1.0.0",
				wasm: base64(wasm),
			});
			const sha256 = createHash("sha256").update(wasm).digest("hex");
			expect(result).toMatchObject({
				name: "m",
				version: "1.0.0",
				sha256,
				bytes: wasm.byteLength,
			});
			expect(upsertDecisionMachineModule).toHaveBeenCalledWith({
				name: "m",
				version: "1.0.0",
				sha256,
				wasm,
			});
		});

		it("refuses bytes that are not a module", async () => {
			await expect(
				tasks().updateDecisionMachineModule({
					name: "m",
					version: "1.0.0",
					wasm: base64(new Uint8Array([1, 2, 3])),
				}),
			).rejects.toThrow();
			expect(upsertDecisionMachineModule).not.toHaveBeenCalled();
		});

		it("refuses a module without the exports machines call", async () => {
			await expect(
				tasks().updateDecisionMachineModule({
					name: "m",
					version: "1.0.0",
					wasm: base64(
						testModule({ version: 1, body: "echo", exportMemory: false }),
					),
				}),
			).rejects.toThrow();
			expect(upsertDecisionMachineModule).not.toHaveBeenCalled();
		});
	});
});
