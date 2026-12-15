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

import type { EnvironmentTypes, RandomProvider } from "@prosopo/types";
import { joinUrl, stripTrailingSlashes } from "@prosopo/util";
import {
	type HardcodedProvider,
	type IpMode,
	getProviderListOverride,
	loadBalancer,
} from "./balancer.js";
import { getDevelopmentProviderUrl } from "./developmentProviderUrl.js";
import { retryWithBackoff } from "./retry.js";

// Base DNS endpoint per env — the `pronode.prosopo.io` family is latency-routed
// (A/AAAA records across the pronode fleet). Clients hit this URL's `/healthz`
// once to discover which specific pronodeN the DNS layer picked, then pin
// subsequent captcha calls to that pronode so session creation and submission
// land on the same backend.
// Resolved per call rather than once at module load, so a development override
// set after this module is imported is still picked up.
const dnsEndpoints = (): Record<EnvironmentTypes, string> => ({
	development: getDevelopmentProviderUrl(),
	staging: "https://staging.pronode.prosopo.io",
	production: "https://pronode.prosopo.io",
});

// Apply the `ipv4.` / `ipv6.` DNS label to a hostname. The single-stack
// sub-zones only resolve to A or AAAA records respectively, so this pins the
// network path before TLS negotiation. Ansible provisions the matching certs
// for both `ipv4.{global}` and `ipv4.pronodeN.{global}`.
const withIpModeLabel = (hostname: string, ipMode?: IpMode): string =>
	ipMode ? `${ipMode}.${hostname}` : hostname;

const applyIpModeToUrl = (url: string, ipMode?: IpMode): string => {
	if (!ipMode) return url;
	try {
		const parsed = new URL(url);
		parsed.hostname = withIpModeLabel(parsed.hostname, ipMode);
		return stripTrailingSlashes(parsed.toString());
	} catch {
		return url;
	}
};

// Cached, in-flight pin per (env, ipMode). Keyed so dual-stack and single-stack
// callers maintain separate stickiness — they hit different /healthz endpoints
// and shouldn't share each other's resolution.
type CacheKey = `${EnvironmentTypes}|${IpMode | "dual"}`;
const cacheKey = (env: EnvironmentTypes, ipMode?: IpMode): CacheKey =>
	`${env}|${ipMode ?? "dual"}`;
type PinCacheKey = `${CacheKey}|${string}`;
const pinCacheKey = (
	env: EnvironmentTypes,
	ipMode?: IpMode,
	siteKey?: string,
): PinCacheKey => `${cacheKey(env, ipMode)}|${siteKey ?? ""}`;
const pinPromiseCache: Map<PinCacheKey, Promise<string>> = new Map();

// Healthz retry policy. Healthz is a prerequisite for pinning a session to a
// specific pronode — without a pinned host the token embeds the load-balanced
// hostname, which isn't a registered on-chain provider and gets rejected at
// verify time. A transient blip therefore mustn't fail immediately: retry
// with exponential-backoff + full jitter before surfacing the error.
const HEALTHZ_MAX_ATTEMPTS = 3;
const HEALTHZ_RETRY_BASE_DELAY_MS = 250;
const HEALTHZ_RETRY_MAX_DELAY_MS = 2_000;

let healthzMaxAttempts = HEALTHZ_MAX_ATTEMPTS;
let healthzRetryBaseDelayMs = HEALTHZ_RETRY_BASE_DELAY_MS;
let healthzRetryMaxDelayMs = HEALTHZ_RETRY_MAX_DELAY_MS;

// The site key lets a node that may not serve the site answer with one that
// may, so a site restricted to a region is pinned inside it.
const healthzUrl = (baseUrl: string, siteKey?: string): string => {
	const url = joinUrl(baseUrl, "healthz");
	return siteKey ? `${url}?siteKey=${encodeURIComponent(siteKey)}` : url;
};

const fetchPinnedHost = async (
	baseUrl: string,
	siteKey?: string,
): Promise<string> => {
	const res = await fetch(healthzUrl(baseUrl, siteKey), {
		method: "GET",
		cache: "no-store",
		credentials: "omit",
	});
	if (!res.ok) {
		throw new Error(`healthz responded with ${res.status}`);
	}
	const body = (await res.json()) as { host?: unknown };
	if (typeof body.host !== "string" || body.host.length === 0) {
		throw new Error("healthz response missing host field");
	}
	return body.host;
};

const fetchPinnedHostWithRetry = (
	baseUrl: string,
	siteKey?: string,
): Promise<string> =>
	retryWithBackoff(() => fetchPinnedHost(baseUrl, siteKey), {
		maxAttempts: healthzMaxAttempts,
		baseDelayMs: healthzRetryBaseDelayMs,
		maxDelayMs: healthzRetryMaxDelayMs,
	});

const resolveBaseUrl = (env: EnvironmentTypes): string => {
	const endpoints = dnsEndpoints();
	return endpoints[env] ?? endpoints.development;
};

const resolvePinnedUrl = async (
	env: EnvironmentTypes,
	ipMode?: IpMode,
	siteKey?: string,
): Promise<string> => {
	// An overridden list needs no discovery: healthz exists to report which
	// pronode the DNS layer picked, and an override already names the nodes.
	// Returning early also keeps the widget off Prosopo's hostnames entirely.
	// The pick is weighted and per-call rather than cached, so traffic spreads
	// across a multi-provider override instead of every page in a browser
	// session pinning to whichever node was drawn first.
	const override = getProviderListOverride(undefined, ipMode);
	if (override.length > 0) {
		const chosen = pickWeightedProvider(override, Math.random);
		if (chosen) return chosen.url;
	}

	// The base for /healthz already carries the ipv4./ipv6. label when one is
	// requested, so DNS keeps the discovery request on the same single-stack
	// path as the captcha calls that follow.
	const base = applyIpModeToUrl(resolveBaseUrl(env), ipMode);
	// Development has no global hostname to /healthz against; use the
	// hardcoded local URL.
	if (env === "development") return base;

	const key = pinCacheKey(env, ipMode, siteKey);
	const cached = pinPromiseCache.get(key);
	if (cached) return cached;

	const promise = (async () => {
		try {
			const host = await fetchPinnedHostWithRetry(base, siteKey);
			const parsed = new URL(base);
			// /healthz returns the bare pronodeN.prosopo.io (env.config.host).
			// Re-apply the ipMode label so the per-pronode URL stays on the same
			// single-stack sub-zone (`ipv4.pronode4.prosopo.io`).
			parsed.hostname = withIpModeLabel(host, ipMode);
			return stripTrailingSlashes(parsed.toString());
		} catch (err) {
			// Healthz is a prerequisite for the rest of the captcha flow — the
			// token must embed a specific pronodeN URL for verify to accept it.
			// Evict the cached rejection so a subsequent captcha attempt gets a
			// fresh chance, and surface the error so the caller's own retry
			// (`providerRetry` in @prosopo/procaptcha-common) can fall through
			// to `getRandomProviderFromList`, which bypasses healthz entirely.
			pinPromiseCache.delete(key);
			throw err;
		}
	})();

	pinPromiseCache.set(key, promise);
	return promise;
};

// How long a loaded list is served before the next caller reloads it. The
// hosted list advertises `cache-control: max-age=300`, so this matches what it
// asks for. `findProvider` covers the window where a pronode is added mid-TTL.
export const PROVIDER_LIST_TTL_MS = 5 * 60 * 1000;

// Floor on how often a lookup miss may force an early reload. `providerUrl` is
// read from the token, which a caller controls, so an unknown url must not be
// able to turn every request into a fresh fetch of the list.
export const PROVIDER_LIST_MISS_RELOAD_MS = 10 * 1000;

// How long a failed refresh keeps serving the last good list before the next
// refresh is attempted.
export const PROVIDER_LIST_FAILED_REFRESH_RETRY_MS = 30 * 1000;

interface ProviderListEntry {
	providers: Promise<HardcodedProvider[]>;
	loadedAt: number;
	lastGood?: HardcodedProvider[];
	refreshing: boolean;
}

// Cached provider list per env + ipMode. The list rarely changes, so a single
// fetch is shared across callers rather than re-fetching the provider-list JSON
// on every verify decision. Keyed the same way as the pin cache: the
// `ipv4`/`ipv6` sections carry different urls to the dual-stack default, so
// they cannot share an entry.
//
// Once a list has loaded, callers are never made to wait on the network again:
// an expired list is refreshed in the background while the last good list
// keeps being served, and a failed refresh keeps serving it too. Only the very
// first load can be awaited, and only that load's failure reaches the caller.
const providerListCache: Map<CacheKey, ProviderListEntry> = new Map();

const isFresh = (entry: ProviderListEntry, maxAgeMs: number): boolean =>
	Date.now() - entry.loadedAt < maxAgeMs;

const loadProviders = (
	key: CacheKey,
	env: EnvironmentTypes,
	ipMode: IpMode | undefined,
	lastGood: HardcodedProvider[] | undefined,
	timeoutMs?: number,
): Promise<HardcodedProvider[]> => {
	const entry: ProviderListEntry = {
		loadedAt: Date.now(),
		lastGood,
		refreshing: true,
		providers: loadBalancer(env, ipMode, timeoutMs).then(
			(providers) => {
				entry.lastGood = providers;
				entry.refreshing = false;
				return providers;
			},
			(err: unknown) => {
				entry.refreshing = false;
				if (lastGood) {
					entry.loadedAt =
						Date.now() -
						PROVIDER_LIST_TTL_MS +
						PROVIDER_LIST_FAILED_REFRESH_RETRY_MS;
					return lastGood;
				}
				if (providerListCache.get(key) === entry) {
					providerListCache.delete(key);
				}
				throw err;
			},
		),
	};
	providerListCache.set(key, entry);
	return entry.providers;
};

/**
 * Returns the full (cached) list of active providers for an environment.
 * Used to look up a provider by url/address, e.g. to find the provider that
 * issued a token before forwarding a verification request to it.
 */
export const getProviders = async (
	env: EnvironmentTypes,
	ipMode?: IpMode,
	timeoutMs?: number,
): Promise<HardcodedProvider[]> => {
	const key = cacheKey(env, ipMode);
	const cached = providerListCache.get(key);
	if (!cached) {
		return loadProviders(key, env, ipMode, undefined, timeoutMs);
	}
	if (!cached.lastGood) {
		return cached.providers;
	}
	if (!cached.refreshing && !isFresh(cached, PROVIDER_LIST_TTL_MS)) {
		void loadProviders(key, env, ipMode, cached.lastGood);
	}
	return cached.lastGood;
};

/**
 * Finds the provider that minted a token, by exact url match.
 *
 * Exact-string rather than normalised: the single-stack sections of the list
 * carry sub-zone urls (`https://ipv4.pronode15.prosopo.io`), so the caller
 * passes the `ipMode` it derived from the token's own hostname and both sides
 * of the comparison stay in the same section.
 *
 * A miss reloads the list once before giving up, so a pronode added part-way
 * through the TTL still verifies the tokens it has already minted. That reload
 * is rate-limited, because a miss is also what an unknown url produces.
 */
export const findProvider = async (
	env: EnvironmentTypes,
	providerUrl: string | undefined,
	ipMode?: IpMode,
	timeoutMs?: number,
): Promise<HardcodedProvider | undefined> => {
	if (!providerUrl) return undefined;

	const providers = await getProviders(env, ipMode, timeoutMs);
	const provider = providers.find((p) => p.url === providerUrl);
	if (provider) return provider;

	const key = cacheKey(env, ipMode);
	const cached = providerListCache.get(key);
	if (cached && isFresh(cached, PROVIDER_LIST_MISS_RELOAD_MS)) {
		return undefined;
	}

	const reloaded = await loadProviders(
		key,
		env,
		ipMode,
		cached?.lastGood,
		timeoutMs,
	);
	return reloaded.find((p) => p.url === providerUrl);
};

export const getRandomActiveProvider = async (
	env: EnvironmentTypes,
	ipMode?: IpMode,
	siteKey?: string,
): Promise<RandomProvider> => {
	const url = await resolvePinnedUrl(env, ipMode, siteKey);
	return {
		providerAccount: "dns-routed",
		provider: { url },
	};
};

// Compare two provider URLs ignoring a trailing slash so a stored "failed" URL
// still matches its list entry regardless of formatting.
const sameProviderUrl = (a: string, b: string): boolean =>
	stripTrailingSlashes(a) === stripTrailingSlashes(b);

// Weighted random pick — providers advertise a capacity weight (1-100), so
// fallback traffic is spread in proportion to capacity rather than uniformly.
// Returns undefined only for an empty list (callers guard against that).
export const pickWeightedProvider = (
	providers: HardcodedProvider[],
	random: () => number,
): HardcodedProvider | undefined => {
	const totalWeight = providers.reduce((sum, p) => sum + p.weight, 0);
	let threshold = random() * totalWeight;
	let chosen: HardcodedProvider | undefined;
	for (const provider of providers) {
		chosen = provider;
		threshold -= provider.weight;
		if (threshold < 0) break;
	}
	return chosen;
};

/**
 * Pick a random provider directly from the provider list, bypassing the
 * DNS-routed endpoint. This is the error-fallback path: once a provider has
 * errored, retrying it re-hits the same (possibly-down) endpoint, and a fleet
 * of widgets doing that in a tight loop can accidentally DDoS the provider — so
 * instead we spread the retry across the fleet by choosing a random provider
 * from the list. `excludeUrl` (the provider that just failed) is dropped from
 * the pool when other providers remain. In development the list holds only the
 * single local provider, so this naturally degrades to retrying that provider.
 * `random` is injectable so tests can make the pick deterministic.
 *
 * With a `siteKey`, the chosen node is asked once, over `/healthz`, which node
 * should serve the site. A node outside a site's required region answers with
 * one inside it, so the fallback cannot carry that site out of its region. If
 * the node does not answer, the pick stands: the node refuses the site's
 * requests anyway, and the next retry picks again.
 */
export const getRandomProviderFromList = async (
	env: EnvironmentTypes,
	ipMode?: IpMode,
	excludeUrl?: string,
	random: () => number = Math.random,
	siteKey?: string,
): Promise<RandomProvider> => {
	const providers = await getProviders(env);
	if (providers.length === 0) {
		// Nothing to choose from — fall back to the DNS-routed endpoint.
		return getRandomActiveProvider(env, ipMode, siteKey);
	}

	// Only exclude the failed provider when at least one other remains, so we
	// never end up with an empty pool (e.g. a single-provider environment).
	const eligible =
		excludeUrl && providers.length > 1
			? providers.filter(
					(p) => !sameProviderUrl(applyIpModeToUrl(p.url, ipMode), excludeUrl),
				)
			: providers;
	const pool = eligible.length > 0 ? eligible : providers;

	const chosen = pickWeightedProvider(pool, random);
	if (!chosen) {
		return getRandomActiveProvider(env, ipMode, siteKey);
	}
	const chosenUrl = applyIpModeToUrl(chosen.url, ipMode);
	return {
		providerAccount: chosen.address,
		provider: {
			url: siteKey ? await steerForSite(chosenUrl, siteKey, ipMode) : chosenUrl,
		},
	};
};

const steerForSite = async (
	url: string,
	siteKey: string,
	ipMode?: IpMode,
): Promise<string> => {
	try {
		const host = await fetchPinnedHost(url, siteKey);
		const parsed = new URL(url);
		parsed.hostname = withIpModeLabel(host, ipMode);
		return stripTrailingSlashes(parsed.toString());
	} catch {
		return url;
	}
};

// Test-only escape hatch so tests can isolate the healthz cache between
// cases. Not exported from the package index — internal use only.
export const _resetPinCache = () => {
	pinPromiseCache.clear();
};

// Test-only escape hatch to isolate the provider-list cache between cases.
// Not exported from the package index — internal use only.
export const _resetProviderListCache = () => {
	providerListCache.clear();
};

// Test-only override for the healthz retry policy — tests use it to disable
// backoff delays (baseDelayMs: 0) and to shorten/lengthen the attempt count.
// Not exported from the package index — internal use only.
export const _setHealthzRetryPolicy = (opts: {
	maxAttempts?: number;
	baseDelayMs?: number;
	maxDelayMs?: number;
}) => {
	if (opts.maxAttempts !== undefined) healthzMaxAttempts = opts.maxAttempts;
	if (opts.baseDelayMs !== undefined)
		healthzRetryBaseDelayMs = opts.baseDelayMs;
	if (opts.maxDelayMs !== undefined) healthzRetryMaxDelayMs = opts.maxDelayMs;
};

// Test-only reset for the healthz retry policy — restores the defaults so an
// override in one test doesn't leak into the next. Not exported from the
// package index — internal use only.
export const _resetHealthzRetryPolicy = () => {
	healthzMaxAttempts = HEALTHZ_MAX_ATTEMPTS;
	healthzRetryBaseDelayMs = HEALTHZ_RETRY_BASE_DELAY_MS;
	healthzRetryMaxDelayMs = HEALTHZ_RETRY_MAX_DELAY_MS;
};
