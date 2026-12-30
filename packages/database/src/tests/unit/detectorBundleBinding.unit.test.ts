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
import type { RedisConnection } from "@prosopo/redis-client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	DETECTOR_BUNDLE_TTL_SECONDS,
	type DetectorBundleBinding,
	RedisWriteQueue,
	parseDetectorBundleBinding,
} from "../../redisCache.js";

type RedisClient = Awaited<ReturnType<RedisConnection["getClient"]>>;

const makeFakeClient = () => {
	const store = new Map<string, string>();
	return {
		store,
		set: vi.fn(async (key: string, value: string, _opts?: { EX?: number }) => {
			store.set(key, value);
			return "OK";
		}),
		get: vi.fn(async (key: string): Promise<string | null> => {
			return store.get(key) ?? null;
		}),
	};
};

const makeConnection = (
	client: ReturnType<typeof makeFakeClient>,
): RedisConnection =>
	({
		isReady: () => true,
		getClient: async () => client as unknown as RedisClient,
		getAwaitingTimeMs: () => 0,
	}) as unknown as RedisConnection;

const logger = {
	debug: vi.fn(),
	info: vi.fn(),
	warn: vi.fn(),
	error: vi.fn(),
} as unknown as Logger;

describe("detector bundle binding", () => {
	let client: ReturnType<typeof makeFakeClient>;
	let queue: RedisWriteQueue;

	beforeEach(() => {
		client = makeFakeClient();
		queue = new RedisWriteQueue(makeConnection(client), logger);
	});

	it("stores the bundle with the address it was assigned to", async () => {
		const binding: DetectorBundleBinding = {
			bundleId: "bundle-3",
			ip: "203.0.113.7",
		};
		expect(await queue.cacheDetectorBundle("det-1", binding)).toBe(true);
		expect(client.set).toHaveBeenCalledWith(
			"cache:detector:det-1",
			JSON.stringify(binding),
			{ EX: DETECTOR_BUNDLE_TTL_SECONDS },
		);
		expect(await queue.getDetectorBundle("det-1")).toEqual(binding);
	});

	it("keeps the binding after it is read, so widgets on one page can share it", async () => {
		const binding: DetectorBundleBinding = {
			bundleId: "bundle-3",
			ip: "203.0.113.7",
		};
		await queue.cacheDetectorBundle("det-1", binding);
		expect(await queue.getDetectorBundle("det-1")).toEqual(binding);
		expect(await queue.getDetectorBundle("det-1")).toEqual(binding);
	});

	it("reads a binding written as a bare bundle id as unbound", async () => {
		client.store.set("cache:detector:det-old", "bundle-3");
		expect(await queue.getDetectorBundle("det-old")).toEqual({
			bundleId: "bundle-3",
		});
	});

	it("returns null when Redis fails", async () => {
		client.get.mockRejectedValueOnce(new Error("down"));
		expect(await queue.getDetectorBundle("det-1")).toBeNull();
	});
});

describe("parseDetectorBundleBinding", () => {
	it.each([
		["{", null],
		['{"ip":"203.0.113.7"}', null],
		['{"bundleId":7}', null],
		['{"bundleId":"bundle-1","ip":7}', { bundleId: "bundle-1" }],
	])(
		"reads %s as %j",
		(raw: string, expected: DetectorBundleBinding | null) => {
			expect(parseDetectorBundleBinding(raw)).toEqual(expected);
		},
	);
});
