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

import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { RedisWriteQueue } from "@prosopo/database";
import {
	type DetectorData,
	FrictionlessPenalties,
	type KeyringPair,
	type ProsopoConfigOutput,
} from "@prosopo/types";
import type { IProviderDatabase } from "@prosopo/types-database";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const REQUEST_IP = "203.0.113.7";

describe("decryptPayload", () => {
	let db: IProviderDatabase;
	let pair: KeyringPair;
	let config: ProsopoConfigOutput;
	let dir: string;

	beforeEach(() => {
		// A pool with a single bundle, resolvable by id "bundle-0". The pool is
		// initialised inside each test AFTER vi.resetModules() so it lands on the
		// same bundlePool module instance the manager imports.
		dir = mkdtempSync(join(tmpdir(), "decrypt-pool-"));
		writeFileSync(join(dir, "bundle-0.js"), "JS");
		writeFileSync(
			join(dir, "bundle-0.json"),
			JSON.stringify({ privateKey: "PK", innerConfig: "CFG" }),
		);

		vi.clearAllMocks();
		vi.resetAllMocks();
		vi.resetModules();
		db = {
			updateFrictionlessTokenRecord: vi.fn(),
			storeFrictionlessTokenRecord: vi.fn(),
			storeSessionRecord: vi.fn(),
		} as unknown as IProviderDatabase;

		pair = {
			sign: vi.fn(),
			address: "testAddress",
		} as unknown as KeyringPair;

		config = {
			penalties: FrictionlessPenalties.parse({}),
			captchas: {
				solved: { count: 5 },
				unsolved: { count: 5 },
			},
			lRules: { en: 1 },
		} as unknown as ProsopoConfigOutput;

		vi.clearAllMocks();
	});

	afterEach(() => {
		rmSync(dir, { recursive: true, force: true });
	});

	it("should get values from the payload when the session bundle resolves", async () => {
		vi.doMock("../../../../tasks/detection/getBotScore.ts", () => ({
			getBotScore: vi.fn().mockImplementation(() => {
				return {
					baseBotScore: 1,
					timestamp: Date.now(),
				};
			}),
		}));
		// Init the pool on the post-reset module instance the manager will use.
		const { initDetectorBundlePool } = await import(
			"../../../../tasks/detection/bundlePool.js"
		);
		initDetectorBundlePool({ dir });

		const FrictionlessManager = (
			await import("../../../../tasks/frictionless/frictionlessTasks.js")
		).FrictionlessManager;

		// Redis binding resolves detectorSessionId → bundle-0.
		const writeQueue = {
			consumeDetectorBundle: vi
				.fn()
				.mockResolvedValue({ bundleId: "bundle-0", ip: REQUEST_IP }),
		} as unknown as RedisWriteQueue;

		const frictionlessTaskManager = new FrictionlessManager({
			db,
			pair,
			config,
			writeQueue,
		});

		const result = await frictionlessTaskManager.decryptPayload(
			"payload",
			"headHash",
			"det-1",
			REQUEST_IP,
		);
		expect(result).toEqual({
			baseBotScore: 1,
			timestamp: expect.any(Number),
			userId: undefined,
			userAgent: undefined,
			webView: false,
			iFrame: false,
			decryptedHeadHash: "",
			decryptionFailed: false,
			bundleId: "bundle-0",
		});
	});

	it("fails closed when the detector session was assigned to another network", async () => {
		const getBotScore = vi.fn(() => ({
			baseBotScore: 0,
			timestamp: Date.now(),
		}));
		vi.doMock("../../../../tasks/detection/getBotScore.ts", () => ({
			getBotScore,
		}));
		const { initDetectorBundlePool } = await import(
			"../../../../tasks/detection/bundlePool.js"
		);
		initDetectorBundlePool({ dir });
		const FrictionlessManager = (
			await import("../../../../tasks/frictionless/frictionlessTasks.js")
		).FrictionlessManager;
		const writeQueue = {
			consumeDetectorBundle: vi
				.fn()
				.mockResolvedValue({ bundleId: "bundle-0", ip: "198.51.100.7" }),
		} as unknown as RedisWriteQueue;
		const frictionlessTaskManager = new FrictionlessManager({
			db,
			pair,
			config,
			writeQueue,
		});

		const result = await frictionlessTaskManager.decryptPayload(
			"payload",
			"headHash",
			"det-1",
			REQUEST_IP,
		);

		expect(getBotScore).not.toHaveBeenCalled();
		expect(result.decryptionFailed).toBe(true);
		expect(result.baseBotScore).toBe(1);
		expect(result.bundleId).toBeUndefined();
	});

	it("relays the collected client signals through to the caller", async () => {
		// Whatever the detector decoded has to survive the per-key retry relay
		// in decryptPayload. Signals used to be named one by one here and
		// several were decoded and then silently dropped, so no session ever
		// carried them. Relaying the bag whole is what makes that class of bug
		// impossible, so this asserts an untouched round trip — including a key
		// no type in this repo declares.
		const d: DetectorData = {
			k1: "text",
			k2: true,
			k3: 120,
			nested: { list: ["a", "b"] },
			aKeyThisRepoDoesNotKnow: 7,
		};
		vi.doMock("../../../../tasks/detection/getBotScore.ts", () => ({
			getBotScore: vi.fn().mockImplementation(() => {
				return {
					baseBotScore: 0.5,
					timestamp: Date.now(),
					triggeredDetectors: [50, 51],
					d,
				};
			}),
		}));
		const { initDetectorBundlePool } = await import(
			"../../../../tasks/detection/bundlePool.js"
		);
		initDetectorBundlePool({ dir });

		const FrictionlessManager = (
			await import("../../../../tasks/frictionless/frictionlessTasks.js")
		).FrictionlessManager;

		const writeQueue = {
			consumeDetectorBundle: vi
				.fn()
				.mockResolvedValue({ bundleId: "bundle-0", ip: REQUEST_IP }),
		} as unknown as RedisWriteQueue;

		const frictionlessTaskManager = new FrictionlessManager({
			db,
			pair,
			config,
			writeQueue,
		});

		const result = await frictionlessTaskManager.decryptPayload(
			"payload",
			"headHash",
			"det-1",
			REQUEST_IP,
		);

		expect(result.d).toEqual(d);
		expect(result.triggeredDetectors).toEqual([50, 51]);
	});

	it("counts triggered-detector ids the decoder dropped as out of range", async () => {
		const recordOutOfRangeDetectorIds = vi.fn<(count: number) => void>();
		vi.doMock("../../../../api/metrics.js", async (importOriginal) => ({
			...(await importOriginal<typeof import("../../../../api/metrics.js")>()),
			recordOutOfRangeDetectorIds,
		}));
		vi.doMock("../../../../tasks/detection/getBotScore.ts", () => ({
			getBotScore: vi.fn().mockImplementation(() => {
				return {
					baseBotScore: 0,
					timestamp: Date.now(),
					triggeredDetectors: [0, 1],
					outOfRangeDetectorIds: 9,
				};
			}),
		}));
		const { initDetectorBundlePool } = await import(
			"../../../../tasks/detection/bundlePool.js"
		);
		initDetectorBundlePool({ dir });

		const FrictionlessManager = (
			await import("../../../../tasks/frictionless/frictionlessTasks.js")
		).FrictionlessManager;

		const writeQueue = {
			consumeDetectorBundle: vi
				.fn()
				.mockResolvedValue({ bundleId: "bundle-0", ip: REQUEST_IP }),
		} as unknown as RedisWriteQueue;

		const frictionlessTaskManager = new FrictionlessManager({
			db,
			pair,
			config,
			writeQueue,
		});

		const result = await frictionlessTaskManager.decryptPayload(
			"payload",
			"headHash",
			"det-1",
			REQUEST_IP,
		);

		expect(result.triggeredDetectors).toEqual([0, 1]);
		expect(recordOutOfRangeDetectorIds).toHaveBeenCalledWith(9);
	});

	it("fails closed (treated as bot) when no detector bundle can be resolved", async () => {
		const FrictionlessManager = (
			await import("../../../../tasks/frictionless/frictionlessTasks.js")
		).FrictionlessManager;

		// No writeQueue / no detectorSessionId ⇒ no bundle ⇒ no decrypt attempt.
		const frictionlessTaskManager = new FrictionlessManager({
			db,
			pair,
			config,
		});

		const result = await frictionlessTaskManager.decryptPayload(
			"payload",
			"headHash",
			undefined,
			REQUEST_IP,
		);
		expect(result.decryptionFailed).toBe(true);
		expect(result.baseBotScore).toBe(1);
		expect(result.bundleId).toBeUndefined();
	});
});
