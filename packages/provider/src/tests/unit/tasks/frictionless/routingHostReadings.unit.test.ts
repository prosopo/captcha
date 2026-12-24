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
	DecisionMachineKind,
	type DecisionMachineModule,
	DecisionMachineRuntime,
	DecisionMachineScope,
	type RoutingMachineBaseline,
} from "@prosopo/types";
import type { IProviderDatabase } from "@prosopo/types-database";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	type DecisionMachineRun,
	type DecisionMachineRunResult,
	shutdownDecisionMachinePool,
} from "../../../../tasks/decisionMachine/decisionMachinePool.js";
import {
	DecisionMachineRunner,
	invalidateAllDecisionMachineArtifactCaches,
} from "../../../../tasks/decisionMachine/decisionMachineRunner.js";
import {
	type RoutingContext,
	applyRouter,
} from "../../../../tasks/frictionless/routingMachine.js";
import { testMachine, toBase64 } from "../decisionMachine/testMachine.js";

const runs = vi.hoisted((): { input: unknown; wasm: boolean }[] => []);

vi.mock(
	"../../../../tasks/decisionMachine/decisionMachinePool.js",
	async (importOriginal) => {
		const original =
			await importOriginal<
				typeof import("../../../../tasks/decisionMachine/decisionMachinePool.js")
			>();
		return {
			...original,
			runDecisionMachine: (
				run: DecisionMachineRun,
			): Promise<DecisionMachineRunResult> => {
				runs.push({ input: run.input, wasm: run.wasm !== undefined });
				return original.runDecisionMachine(run);
			},
		};
	},
);

interface HostReadings {
	now: unknown;
	random: unknown;
}

const readings = (input: unknown): HostReadings => {
	const record: Record<string, unknown> =
		typeof input === "object" && input !== null ? { ...input } : {};
	return { now: record.now, random: record.random };
};

const NOW = 1_800_000_000_000;
const RANDOM = 0.25;

const baseline: RoutingMachineBaseline = {
	captchaType: CaptchaType.pow,
	powDifficulty: 1000,
};

const ctx: RoutingContext = {
	dappAccount: "dapp",
	userAccount: "user",
	ip: "1.2.3.4",
	score: 0.3,
	platform: { isApple: false, isWebView: false, isMobile: false },
	raw: { headers: {}, userAgent: "Mozilla/5.0" },
};

const jsRouter: DecisionMachineArtifact = {
	scope: DecisionMachineScope.Global,
	kind: DecisionMachineKind.Routing,
	runtime: DecisionMachineRuntime.Node,
	source:
		'module.exports.route = (input) => ({ captchaType: "image", reason: `${input.now}:${input.random}` });',
	createdAt: new Date(0),
	updatedAt: new Date(0),
};

const wasmRouter: DecisionMachineArtifact = {
	scope: DecisionMachineScope.Global,
	kind: DecisionMachineKind.Routing,
	runtime: DecisionMachineRuntime.Wasm,
	source: toBase64(
		testMachine({
			body: { kind: "respond" },
			entryPoint: "route",
			output: '{"captchaType":"image","reason":"WASM_ROUTE"}',
		}),
	),
	createdAt: new Date(0),
	updatedAt: new Date(0),
};

describe("routing machine host readings", () => {
	let stored: DecisionMachineArtifact | undefined;
	let runner: DecisionMachineRunner;
	const logger = {
		warn: vi.fn(),
		error: vi.fn(),
		info: vi.fn(),
	} as Pick<Logger, "warn" | "error" | "info"> as Logger;

	const route = (): ReturnType<typeof applyRouter> =>
		applyRouter({ runner, counters: null, baseline, ctx, logger });

	beforeEach(() => {
		invalidateAllDecisionMachineArtifactCaches();
		runs.length = 0;
		stored = undefined;
		const fake: Pick<
			IProviderDatabase,
			"getDecisionMachineArtifact" | "getAllDecisionMachineModules"
		> = {
			getDecisionMachineArtifact: async ({ scope }) =>
				scope === DecisionMachineScope.Global ? stored : undefined,
			getAllDecisionMachineModules: async (): Promise<
				DecisionMachineModule[]
			> => [],
		};
		runner = new DecisionMachineRunner(fake as IProviderDatabase);
	});

	afterEach(async () => {
		vi.restoreAllMocks();
		invalidateAllDecisionMachineArtifactCaches();
		await shutdownDecisionMachinePool();
	});

	it("gives requiredCounters and route the same readings", async () => {
		let ticks = 0;
		vi.spyOn(Date, "now").mockImplementation((): number => NOW + ++ticks);
		vi.spyOn(Math, "random").mockImplementation((): number => ++ticks / 1e6);
		stored = jsRouter;

		const output = await route();
		const [counters, routed] = runs.map((run) => readings(run.input));
		expect(runs).toHaveLength(2);
		expect(counters).toEqual(routed);
		expect(output).toMatchObject({
			reason: `${routed?.now}:${routed?.random}`,
		});
	});

	it("hands a wasm machine the same readings as a JS one", async () => {
		vi.spyOn(Date, "now").mockReturnValue(NOW);
		vi.spyOn(Math, "random").mockReturnValue(RANDOM);

		stored = jsRouter;
		await route();
		invalidateAllDecisionMachineArtifactCaches();
		stored = wasmRouter;
		expect(await route()).toMatchObject({ reason: "WASM_ROUTE" });

		const js = runs.filter((run) => !run.wasm);
		const wasm = runs.filter((run) => run.wasm);
		expect(js).toHaveLength(2);
		expect(wasm).toHaveLength(2);
		for (const run of [...js, ...wasm]) {
			expect(run.input).toMatchObject({ now: NOW, random: RANDOM });
		}
	});

	it("takes fresh readings on each call", async () => {
		stored = jsRouter;
		await route();
		await route();
		const [first, second] = runs
			.filter((_, index) => index % 2 === 1)
			.map((run) => readings(run.input));
		expect(first?.now).toEqual(expect.any(Number));
		expect(first?.random).not.toBe(second?.random);
	});
});
