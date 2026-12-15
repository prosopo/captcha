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

import type { EnvironmentTypes } from "@prosopo/types";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HardcodedProvider, IpMode } from "../balancer.js";
import {
	PROVIDER_LIST_FAILED_REFRESH_RETRY_MS,
	PROVIDER_LIST_MISS_RELOAD_MS,
	PROVIDER_LIST_TTL_MS,
	_resetHealthzRetryPolicy,
	_resetPinCache,
	_resetProviderListCache,
	_setHealthzRetryPolicy,
	findProvider,
	getProviders,
	getRandomActiveProvider,
	getRandomProviderFromList,
} from "../providers.js";

// Mock the underlying load balancer so getProviders' caching/failure semantics
// can be exercised without real network calls. getRandomActiveProvider tests
// don't use loadBalancer, so this mock leaves them unaffected.
const loadBalancer = vi.fn();
// Defaults to "no override" so these cases exercise the normal healthz
// discovery path; the override's own behaviour is covered in
// providerUrlOverride.unit.test.ts.
const getProviderListOverride = vi.fn<() => HardcodedProvider[]>(() => []);
vi.mock("../balancer.js", () => ({
	loadBalancer: (...args: unknown[]) => loadBalancer(...args),
	getProviderListOverride: (...args: unknown[]) =>
		getProviderListOverride(...(args as [])),
}));

const originalFetch = globalThis.fetch;

const mockHealthzFetch = (host: string, ok = true, status = 200) => {
	const mocked = vi.fn(async () => ({
		ok,
		status,
		json: async () => ({ ok: true, host }),
	}));
	// biome-ignore lint/suspicious/noExplicitAny: minimal Response stub for the unit test
	globalThis.fetch = mocked as any;
	return mocked;
};

// The provider-list cache ages off Date.now(), so drive it from the test
// rather than sleeping. Nothing else in this package reads the clock.
const originalDateNow = Date.now;
const CLOCK_START = 1_700_000_000_000;
let clock = CLOCK_START;
const advanceClock = (ms: number) => {
	clock += ms;
};
const flushBackgroundRefresh = (): Promise<void> =>
	new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
	_resetPinCache();
	clock = CLOCK_START;
	Date.now = () => clock;
	// Keep the retry policy but drop backoff to zero so failure-path tests
	// don't sit waiting on real timers.
	_setHealthzRetryPolicy({ baseDelayMs: 0, maxDelayMs: 0 });
});

afterEach(() => {
	globalThis.fetch = originalFetch;
	Date.now = originalDateNow;
	_resetHealthzRetryPolicy();
});

describe("getRandomActiveProvider (dual stack)", () => {
	it("uses the local URL directly in development (no healthz round-trip)", async () => {
		const mocked = mockHealthzFetch("ignored");
		const result = await getRandomActiveProvider("development");
		expect(result.provider.url).toBe("https://localhost:9229");
		expect(mocked).not.toHaveBeenCalled();
	});

	it("pins to the host returned by /healthz in production", async () => {
		mockHealthzFetch("pronode7.prosopo.io");
		const result = await getRandomActiveProvider("production");
		expect(result.provider.url).toBe("https://pronode7.prosopo.io");
	});

	it("pins to the host returned by /healthz in staging", async () => {
		mockHealthzFetch("staging-pronode2.prosopo.io");
		const result = await getRandomActiveProvider("staging");
		expect(result.provider.url).toBe("https://staging-pronode2.prosopo.io");
	});

	it("caches the pinned URL for repeat callers in the same env + ipMode", async () => {
		const mocked = mockHealthzFetch("pronode3.prosopo.io");
		await getRandomActiveProvider("production");
		await getRandomActiveProvider("production");
		await getRandomActiveProvider("production");
		expect(mocked).toHaveBeenCalledTimes(1);
	});

	it("throws after all healthz retries are exhausted (does not fall back to LB hostname)", async () => {
		const mocked = mockHealthzFetch("ignored", false, 503);
		await expect(getRandomActiveProvider("production")).rejects.toThrow(
			/healthz responded with 503/,
		);
		// 3 attempts total = initial + 2 retries.
		expect(mocked).toHaveBeenCalledTimes(3);
	});

	it("throws when the healthz body is malformed after retries", async () => {
		const mocked = vi.fn(async () => ({
			ok: true,
			status: 200,
			json: async () => ({ ok: true }),
		}));
		// biome-ignore lint/suspicious/noExplicitAny: minimal Response stub for the unit test
		globalThis.fetch = mocked as any;
		await expect(getRandomActiveProvider("production")).rejects.toThrow(
			/missing host field/,
		);
		expect(mocked).toHaveBeenCalledTimes(3);
	});

	it("retries a transient healthz failure and pins on the eventual success", async () => {
		let call = 0;
		const mocked = vi.fn(async () => {
			call++;
			if (call === 1) {
				return { ok: false, status: 503, json: async () => ({}) };
			}
			return {
				ok: true,
				status: 200,
				json: async () => ({ ok: true, host: "pronode8.prosopo.io" }),
			};
		});
		// biome-ignore lint/suspicious/noExplicitAny: minimal Response stub for the unit test
		globalThis.fetch = mocked as any;
		const result = await getRandomActiveProvider("production");
		expect(result.provider.url).toBe("https://pronode8.prosopo.io");
		expect(mocked).toHaveBeenCalledTimes(2);
	});

	it("evicts a failed pin so the next captcha attempt retries healthz fresh", async () => {
		let call = 0;
		const mocked = vi.fn(async () => {
			call++;
			if (call <= 3) {
				return { ok: false, status: 502, json: async () => ({}) };
			}
			return {
				ok: true,
				status: 200,
				json: async () => ({ ok: true, host: "pronode9.prosopo.io" }),
			};
		});
		// biome-ignore lint/suspicious/noExplicitAny: minimal Response stub for the unit test
		globalThis.fetch = mocked as any;
		await expect(getRandomActiveProvider("production")).rejects.toThrow();
		// First call failed 3 times; a fresh call must be able to retry — not
		// return the poisoned cached rejection.
		const result = await getRandomActiveProvider("production");
		expect(result.provider.url).toBe("https://pronode9.prosopo.io");
		expect(mocked).toHaveBeenCalledTimes(4);
	});
});

describe("getRandomActiveProvider (single stack ipMode)", () => {
	it("hits ipv4.pronode.prosopo.io/healthz and pins to ipv4.pronodeN", async () => {
		const mocked = mockHealthzFetch("pronode4.prosopo.io");
		const result = await getRandomActiveProvider("production", "ipv4");
		expect(result.provider.url).toBe("https://ipv4.pronode4.prosopo.io");
		expect(mocked).toHaveBeenCalledWith(
			"https://ipv4.pronode.prosopo.io/healthz",
			expect.any(Object),
		);
	});

	it("hits ipv6 staging /healthz and pins to ipv6.staging-pronodeN", async () => {
		const mocked = mockHealthzFetch("staging-pronode2.prosopo.io");
		const result = await getRandomActiveProvider("staging", "ipv6");
		expect(result.provider.url).toBe(
			"https://ipv6.staging-pronode2.prosopo.io",
		);
		expect(mocked).toHaveBeenCalledWith(
			"https://ipv6.staging.pronode.prosopo.io/healthz",
			expect.any(Object),
		);
	});

	it("throws for ipv4 mode when /healthz fails (no fallback to ipv4.pronode.prosopo.io)", async () => {
		mockHealthzFetch("ignored", false, 500);
		await expect(getRandomActiveProvider("production", "ipv4")).rejects.toThrow(
			/healthz responded with 500/,
		);
	});

	it("keeps the dual-stack cache and the ipv4 cache separate", async () => {
		const mocked = mockHealthzFetch("pronode9.prosopo.io");
		await getRandomActiveProvider("production");
		await getRandomActiveProvider("production", "ipv4");
		await getRandomActiveProvider("production");
		await getRandomActiveProvider("production", "ipv4");
		// One healthz per (env, ipMode) combination.
		expect(mocked).toHaveBeenCalledTimes(2);
	});
});

describe("getProviders", () => {
	beforeEach(() => {
		_resetProviderListCache();
		loadBalancer.mockReset();
	});

	it("loads the provider list once and serves repeat callers from cache", async () => {
		const providers = [
			{ address: "5xyz", url: "https://p1", datasetId: "0x0" },
		];
		loadBalancer.mockResolvedValue(providers);

		const first = await getProviders("production");
		const second = await getProviders("production");

		expect(first).toBe(providers);
		expect(second).toBe(providers);
		expect(loadBalancer).toHaveBeenCalledTimes(1);
	});

	it("dedupes concurrent in-flight loads into a single call", async () => {
		const providers = [
			{ address: "5xyz", url: "https://p1", datasetId: "0x0" },
		];
		loadBalancer.mockResolvedValue(providers);

		const [a, b] = await Promise.all([
			getProviders("production"),
			getProviders("production"),
		]);

		expect(a).toBe(providers);
		expect(b).toBe(providers);
		expect(loadBalancer).toHaveBeenCalledTimes(1);
	});

	it("does not cache failures — a rejected load is retried on the next call", async () => {
		const providers = [
			{ address: "5xyz", url: "https://p1", datasetId: "0x0" },
		];
		loadBalancer
			.mockRejectedValueOnce(new Error("transient"))
			.mockResolvedValueOnce(providers);

		await expect(getProviders("production")).rejects.toThrow("transient");
		// The failure must have cleared the cache, so the next call retries.
		const retry = await getProviders("production");
		expect(retry).toBe(providers);
		expect(loadBalancer).toHaveBeenCalledTimes(2);
	});

	it("keeps a separate entry per ipMode and passes it to loadBalancer", async () => {
		const dual: HardcodedProvider[] = [
			{ address: "5xyz", url: "https://p1", datasetId: "0x0", weight: 1 },
		];
		const v4: HardcodedProvider[] = [
			{ address: "5xyz", url: "https://ipv4.p1", datasetId: "0x0", weight: 1 },
		];
		loadBalancer.mockImplementation(
			async (_env: EnvironmentTypes, ipMode?: IpMode) =>
				ipMode === "ipv4" ? v4 : dual,
		);

		expect(await getProviders("production")).toBe(dual);
		expect(await getProviders("production", "ipv4")).toBe(v4);
		// Both are now cached independently.
		expect(await getProviders("production")).toBe(dual);
		expect(await getProviders("production", "ipv4")).toBe(v4);

		expect(loadBalancer).toHaveBeenCalledTimes(2);
		expect(loadBalancer).toHaveBeenCalledWith(
			"production",
			undefined,
			undefined,
		);
		expect(loadBalancer).toHaveBeenCalledWith("production", "ipv4", undefined);
	});

	it("refreshes an expired list in the background while serving the old one", async () => {
		const first: HardcodedProvider[] = [
			{ address: "5A", url: "https://p1", datasetId: "0x0", weight: 1 },
		];
		const second: HardcodedProvider[] = [
			{ address: "5B", url: "https://p2", datasetId: "0x0", weight: 1 },
		];
		loadBalancer.mockResolvedValueOnce(first).mockResolvedValueOnce(second);

		expect(await getProviders("production")).toBe(first);
		advanceClock(PROVIDER_LIST_TTL_MS - 1);
		expect(await getProviders("production")).toBe(first);
		expect(loadBalancer).toHaveBeenCalledTimes(1);
		advanceClock(1);
		expect(await getProviders("production")).toBe(first);
		expect(loadBalancer).toHaveBeenCalledTimes(2);
		await flushBackgroundRefresh();
		expect(await getProviders("production")).toBe(second);
		expect(loadBalancer).toHaveBeenCalledTimes(2);
	});

	it("never makes a caller wait on a refresh once a list has loaded", async () => {
		const first: HardcodedProvider[] = [
			{ address: "5A", url: "https://p1", datasetId: "0x0", weight: 1 },
		];
		loadBalancer
			.mockResolvedValueOnce(first)
			.mockReturnValueOnce(new Promise<HardcodedProvider[]>(() => {}));

		await getProviders("production");
		advanceClock(PROVIDER_LIST_TTL_MS);

		expect(await getProviders("production")).toBe(first);
		expect(await getProviders("production")).toBe(first);
		expect(loadBalancer).toHaveBeenCalledTimes(2);
	});

	it("keeps serving the last good list after a failed refresh, without refetching per call", async () => {
		const first: HardcodedProvider[] = [
			{ address: "5A", url: "https://p1", datasetId: "0x0", weight: 1 },
		];
		const second: HardcodedProvider[] = [
			{ address: "5B", url: "https://p2", datasetId: "0x0", weight: 1 },
		];
		loadBalancer
			.mockResolvedValueOnce(first)
			.mockRejectedValueOnce(new Error("timeout"))
			.mockResolvedValueOnce(second);

		await getProviders("production");
		advanceClock(PROVIDER_LIST_TTL_MS);
		expect(await getProviders("production")).toBe(first);
		expect(loadBalancer).toHaveBeenCalledTimes(2);

		await flushBackgroundRefresh();
		expect(await getProviders("production")).toBe(first);
		advanceClock(PROVIDER_LIST_FAILED_REFRESH_RETRY_MS - 1);
		expect(await getProviders("production")).toBe(first);
		expect(loadBalancer).toHaveBeenCalledTimes(2);

		advanceClock(1);
		expect(await getProviders("production")).toBe(first);
		expect(loadBalancer).toHaveBeenCalledTimes(3);
		await flushBackgroundRefresh();
		expect(await getProviders("production")).toBe(second);
	});
});

describe("findProvider", () => {
	const providers: HardcodedProvider[] = [
		{ address: "5A", url: "https://pronode1.io", datasetId: "0x0", weight: 1 },
		{ address: "5B", url: "https://pronode2.io", datasetId: "0x0", weight: 1 },
	];

	beforeEach(() => {
		_resetProviderListCache();
		loadBalancer.mockReset();
	});

	it("matches the issuing provider by exact url", async () => {
		loadBalancer.mockResolvedValue(providers);

		const found = await findProvider("production", "https://pronode2.io");

		expect(found?.address).toBe("5B");
		expect(loadBalancer).toHaveBeenCalledTimes(1);
	});

	it("serves a hit from cache without reloading the list", async () => {
		loadBalancer.mockResolvedValue(providers);

		await findProvider("production", "https://pronode1.io");
		await findProvider("production", "https://pronode1.io");
		await findProvider("production", "https://pronode1.io");

		expect(loadBalancer).toHaveBeenCalledTimes(1);
	});

	it("bounds the list fetch by the caller's timeout", async () => {
		loadBalancer.mockResolvedValue(providers);

		await findProvider("production", "https://pronode1.io", undefined, 1_500);

		expect(loadBalancer).toHaveBeenCalledWith("production", undefined, 1_500);
	});

	it("bounds a miss-triggered reload by the caller's timeout", async () => {
		loadBalancer.mockResolvedValue(providers);
		await findProvider("production", "https://pronode1.io");
		advanceClock(PROVIDER_LIST_MISS_RELOAD_MS);

		await findProvider("production", "https://pronode3.io", undefined, 1_500);

		expect(loadBalancer).toHaveBeenLastCalledWith(
			"production",
			undefined,
			1_500,
		);
	});

	it("looks in the ipMode section the token was minted against", async () => {
		const v4: HardcodedProvider[] = [
			{
				address: "5A",
				url: "https://ipv4.pronode1.io",
				datasetId: "0x0",
				weight: 1,
			},
		];
		loadBalancer.mockImplementation(
			async (_env: EnvironmentTypes, ipMode?: IpMode) =>
				ipMode === "ipv4" ? v4 : providers,
		);

		const found = await findProvider(
			"production",
			"https://ipv4.pronode1.io",
			"ipv4",
		);

		expect(found?.address).toBe("5A");
	});

	it("reloads on a miss so a provider added mid-TTL still verifies", async () => {
		const added: HardcodedProvider[] = [
			...providers,
			{
				address: "5C",
				url: "https://pronode3.io",
				datasetId: "0x0",
				weight: 1,
			},
		];
		loadBalancer.mockResolvedValueOnce(providers).mockResolvedValueOnce(added);

		// Warm the cache with the list that predates pronode3.
		await findProvider("production", "https://pronode1.io");
		advanceClock(PROVIDER_LIST_MISS_RELOAD_MS);

		const found = await findProvider("production", "https://pronode3.io");

		expect(found?.address).toBe("5C");
		expect(loadBalancer).toHaveBeenCalledTimes(2);
	});

	it("rate-limits the reload so an unknown url can't refetch per request", async () => {
		loadBalancer.mockResolvedValue(providers);

		await findProvider("production", "https://pronode1.io");
		advanceClock(PROVIDER_LIST_MISS_RELOAD_MS);
		// First miss after the floor is allowed to reload...
		expect(await findProvider("production", "https://attacker.io")).toBe(
			undefined,
		);
		// ...the ones immediately behind it are not.
		expect(await findProvider("production", "https://attacker.io")).toBe(
			undefined,
		);
		expect(await findProvider("production", "https://attacker.io")).toBe(
			undefined,
		);

		expect(loadBalancer).toHaveBeenCalledTimes(2);
	});

	it("falls back to the last good list when the miss reload fails", async () => {
		loadBalancer
			.mockResolvedValueOnce(providers)
			.mockRejectedValueOnce(new Error("timeout"));

		await findProvider("production", "https://pronode1.io");
		advanceClock(PROVIDER_LIST_MISS_RELOAD_MS);

		expect(await findProvider("production", "https://pronode3.io")).toBe(
			undefined,
		);
		expect(
			(await findProvider("production", "https://pronode2.io"))?.address,
		).toBe("5B");
		expect(loadBalancer).toHaveBeenCalledTimes(2);
	});

	it("returns undefined for a token with no providerUrl without loading", async () => {
		loadBalancer.mockResolvedValue(providers);

		expect(await findProvider("production", undefined)).toBe(undefined);
		expect(loadBalancer).not.toHaveBeenCalled();
	});
});

describe("getRandomProviderFromList", () => {
	const providerList: HardcodedProvider[] = [
		{
			address: "5A",
			url: "https://provider-a.io",
			datasetId: "0x0",
			weight: 1,
		},
		{
			address: "5B",
			url: "https://provider-b.io",
			datasetId: "0x0",
			weight: 1,
		},
		{
			address: "5C",
			url: "https://provider-c.io",
			datasetId: "0x0",
			weight: 1,
		},
	];

	beforeEach(() => {
		_resetProviderListCache();
		_resetPinCache();
		loadBalancer.mockReset();
	});

	it("picks a provider from the list (not the DNS-routed endpoint)", async () => {
		loadBalancer.mockResolvedValue(providerList);
		// random just above 1/3 lands in the second bucket (uniform weights).
		const result = await getRandomProviderFromList(
			"production",
			undefined,
			undefined,
			() => 0.4,
		);
		expect(result.provider.url).toBe("https://provider-b.io");
		expect(result.providerAccount).toBe("5B");
	});

	it("excludes the provider that just failed when others remain", async () => {
		loadBalancer.mockResolvedValue(providerList);
		// random=0 would normally pick the first entry; excluding provider-a
		// shifts the pool so index 0 is provider-b.
		const result = await getRandomProviderFromList(
			"production",
			undefined,
			"https://provider-a.io",
			() => 0,
		);
		expect(result.provider.url).not.toBe("https://provider-a.io");
		expect(result.provider.url).toBe("https://provider-b.io");
	});

	it("ignores a trailing slash when matching the excluded url", async () => {
		loadBalancer.mockResolvedValue(providerList);
		const result = await getRandomProviderFromList(
			"production",
			undefined,
			"https://provider-a.io/",
			() => 0,
		);
		expect(result.provider.url).toBe("https://provider-b.io");
	});

	it("still returns the only provider in development even if it is excluded", async () => {
		const single: HardcodedProvider[] = [
			{
				address: "5Local",
				url: "https://localhost:9229",
				datasetId: "0x0",
				weight: 1,
			},
		];
		loadBalancer.mockResolvedValue(single);
		const result = await getRandomProviderFromList(
			"development",
			undefined,
			"https://localhost:9229",
			() => 0,
		);
		expect(result.provider.url).toBe("https://localhost:9229");
	});

	it("applies the ipv4 label to the chosen provider url", async () => {
		loadBalancer.mockResolvedValue(providerList);
		const result = await getRandomProviderFromList(
			"production",
			"ipv4",
			undefined,
			() => 0,
		);
		expect(result.provider.url).toBe("https://ipv4.provider-a.io");
	});

	it("weights the pick by provider weight", async () => {
		const weighted: HardcodedProvider[] = [
			{ address: "5A", url: "https://a.io", datasetId: "0x0", weight: 1 },
			{ address: "5B", url: "https://b.io", datasetId: "0x0", weight: 99 },
		];
		loadBalancer.mockResolvedValue(weighted);
		// threshold = 0.5 * 100 = 50 → after subtracting weight 1 (still 49),
		// lands on the heavy second provider.
		const result = await getRandomProviderFromList(
			"production",
			undefined,
			undefined,
			() => 0.5,
		);
		expect(result.provider.url).toBe("https://b.io");
	});

	it("falls back to the DNS-routed endpoint when the list is empty", async () => {
		loadBalancer.mockResolvedValue([]);
		const result = await getRandomProviderFromList(
			"development",
			undefined,
			undefined,
			() => 0,
		);
		// Development resolves the local URL without a healthz round-trip.
		expect(result.provider.url).toBe("https://localhost:9229");
		expect(result.providerAccount).toBe("dns-routed");
	});
});

describe("site key steering", () => {
	const SITE_KEY = "5C7bfXYwachNuvmasEFtWi9BMS41uBvo6KpYHVSQmad4nWzw";

	const providerList: HardcodedProvider[] = [
		{ address: "5A", url: "https://far.io", datasetId: "0x0", weight: 1 },
		{
			address: "5B",
			url: "https://near.io",
			datasetId: "0x0",
			weight: 1,
			region: "eu",
		},
	];

	type HealthzAnswer = {
		ok: boolean;
		status: number;
		json: () => Promise<{ ok: boolean; host: string }>;
	};

	const stubFetch = (stub: (input: string) => Promise<HealthzAnswer>) => {
		const mocked = vi.fn(stub);
		globalThis.fetch = mocked as unknown as typeof fetch;
		return mocked;
	};

	const answer = (host: string): HealthzAnswer => ({
		ok: true,
		status: 200,
		json: async () => ({ ok: true, host }),
	});

	beforeEach(() => {
		_resetProviderListCache();
		_resetPinCache();
		loadBalancer.mockReset();
	});

	it("sends the site key to /healthz and pins to the host it returns", async () => {
		const mocked = stubFetch(async () => answer("near.io"));
		const result = await getRandomActiveProvider(
			"production",
			undefined,
			SITE_KEY,
		);
		expect(result.provider.url).toBe("https://near.io");
		expect(mocked.mock.calls[0]?.[0]).toBe(
			`https://pronode.prosopo.io/healthz?siteKey=${SITE_KEY}`,
		);
	});

	it("keeps a separate pin per site key", async () => {
		const mocked = stubFetch(async (input) =>
			answer(input.includes("siteKey") ? "near.io" : "far.io"),
		);
		const unrestricted = await getRandomActiveProvider("production");
		const restricted = await getRandomActiveProvider(
			"production",
			undefined,
			SITE_KEY,
		);
		expect(unrestricted.provider.url).toBe("https://far.io");
		expect(restricted.provider.url).toBe("https://near.io");
		expect(mocked).toHaveBeenCalledTimes(2);
	});

	it("asks the fallback node where to serve the site, and goes there", async () => {
		loadBalancer.mockResolvedValue(providerList);
		const mocked = stubFetch(async () => answer("near.io"));
		const result = await getRandomProviderFromList(
			"production",
			undefined,
			undefined,
			() => 0,
			SITE_KEY,
		);
		expect(result.provider.url).toBe("https://near.io");
		expect(mocked.mock.calls[0]?.[0]).toBe(
			`https://far.io/healthz?siteKey=${SITE_KEY}`,
		);
	});

	it("keeps the label of a single-stack fallback on the steered host", async () => {
		loadBalancer.mockResolvedValue(providerList);
		stubFetch(async () => answer("near.io"));
		const result = await getRandomProviderFromList(
			"production",
			"ipv4",
			undefined,
			() => 0,
			SITE_KEY,
		);
		expect(result.provider.url).toBe("https://ipv4.near.io");
	});

	it("keeps the pick when the fallback node does not answer", async () => {
		loadBalancer.mockResolvedValue(providerList);
		stubFetch(async () => ({
			ok: false,
			status: 503,
			json: async () => ({ ok: false, host: "" }),
		}));
		const result = await getRandomProviderFromList(
			"production",
			undefined,
			undefined,
			() => 0,
			SITE_KEY,
		);
		expect(result.provider.url).toBe("https://far.io");
	});

	it("does not ask the fallback node anything without a site key", async () => {
		loadBalancer.mockResolvedValue(providerList);
		const mocked = stubFetch(async () => answer("near.io"));
		const result = await getRandomProviderFromList(
			"production",
			undefined,
			undefined,
			() => 0,
		);
		expect(result.provider.url).toBe("https://far.io");
		expect(mocked).not.toHaveBeenCalled();
	});
});
