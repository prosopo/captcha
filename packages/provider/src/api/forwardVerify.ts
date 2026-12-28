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

import { ProviderApi } from "@prosopo/api";
import { getProviders } from "@prosopo/load-balancer";
import type { Logger } from "@prosopo/logger";
import {
	type ClientApiPaths,
	SiteverifyTimeoutAction,
	type VerificationResponse,
	timedOutVerificationResponse,
} from "@prosopo/types";
import type { ProviderEnvironment } from "@prosopo/types-env";
import { stripTrailingSlashes } from "@prosopo/util";

/**
 * A client can send a verify request to *any* pronode, not necessarily the
 * provider that issued the token. This determines the issuing provider from the
 * `providerUrl` embedded in the token and, when it is a *different* provider to
 * this one, forwards the verification request to it and returns its response —
 * mirroring the AWS Lambda verify endpoint, but running on a provider.
 *
 * Returns `null` when this provider is the issuer (or the issuer cannot be
 * determined), signalling the caller to verify locally as before.
 *
 * @param env - The provider environment
 * @param logger - Request-scoped logger
 * @param path - The verify path to forward to (kept identical, so the issuer
 *   routes the request to the correct captcha-type verification)
 * @param providerUrl - The issuing provider url, decoded from the token
 * @param dapp - The site key (used as the `Prosopo-Site-Key` header)
 * @param user - The user account (used as the `Prosopo-User` header)
 * @param body - The original, already-parsed request body, forwarded verbatim
 */
// Strip the `ipv4.`/`ipv6.` single-stack DNS label and any trailing slash so a
// token's `providerUrl` and a provider-list entry compare equal regardless of
// which stack the token was minted on. Falls back to a trailing-slash-trimmed
// string if the url can't be parsed.
function normalizeProviderUrl(url: string): string {
	try {
		const parsed = new URL(url);
		parsed.hostname = parsed.hostname.replace(/^(ipv4|ipv6)\./, "");
		return stripTrailingSlashes(parsed.toString());
	} catch {
		return stripTrailingSlashes(url);
	}
}

// `config.host` is this node's bare hostname (e.g. `pronode4.prosopo.io`), the
// same value `/healthz` hands to the widget to embed in the token.
function isOwnProviderUrl(providerUrl: string, ownHost: string): boolean {
	if (!ownHost) {
		return false;
	}
	try {
		const { hostname } = new URL(normalizeProviderUrl(providerUrl));
		return hostname === ownHost.toLowerCase();
	} catch {
		return false;
	}
}

/**
 * Set when the verify request arrived through self-hosted siteverify, which
 * answers by `deadlineAt` whatever happens. `markForwarding` tells it the
 * request has been handed to another provider, so running out of time is
 * answered as not verified rather than with the site's timeout action.
 */
export interface SiteverifyForwardBudget {
	deadlineAt: number;
	markForwarding: () => void;
}

// Kept back from the siteverify budget so a forward that is cut off can still
// answer before the deadline does.
export const SITEVERIFY_FORWARD_MARGIN_MS = 250;

export async function forwardVerifyIfNotIssuer(args: {
	env: ProviderEnvironment;
	logger: Logger;
	path: ClientApiPaths;
	providerUrl: string | undefined;
	dapp: string;
	user: string;
	body: object;
	alreadyForwarded?: boolean;
	siteverifyBudget?: SiteverifyForwardBudget;
}): Promise<VerificationResponse | null> {
	const {
		env,
		logger,
		path,
		providerUrl,
		dapp,
		user,
		body,
		alreadyForwarded,
		siteverifyBudget,
	} = args;

	// Loop breaker independent of env.pair: if this request was itself forwarded
	// to us (marker header set by ProviderApi.forwardVerify), never forward it
	// again. Guards against a self-forward loop when env.pair is unavailable and
	// the token's providerUrl resolves back to this node.
	if (alreadyForwarded) {
		return null;
	}

	// No issuer url in the token → we can't forward; verify locally (this also
	// preserves behaviour for any older tokens that omit providerUrl).
	if (!providerUrl) {
		return null;
	}

	// A token this node minted is verified here whatever the list says, so
	// don't make the caller wait on fetching it.
	if (isOwnProviderUrl(providerUrl, env.config.host)) {
		return null;
	}

	// Loading the provider list can fail (e.g. network/RPC error). Honour the
	// "returns null when the issuer cannot be determined" contract and degrade
	// gracefully to local verification rather than surfacing a 500.
	let providers: Awaited<ReturnType<typeof getProviders>>;
	try {
		providers = await getProviders(env.defaultEnvironment);
	} catch (error) {
		logger.warn(() => ({
			msg: "Failed to load provider list; verifying locally",
			err: error instanceof Error ? error : new Error(String(error)),
			data: { providerUrl },
		}));
		return null;
	}

	// SSRF guard: only ever forward to a url that belongs to a known provider.
	// Match on a normalised url so a single-stack issuer (a token minted with an
	// `ipv4.`/`ipv6.`-labelled hostname, as `getRandomActiveProvider` can hand
	// back) still resolves to its canonical dual-stack provider-list entry. We
	// still forward to the vetted `issuer.url`, so the guard is unchanged.
	const normalizedProviderUrl = normalizeProviderUrl(providerUrl);
	const issuer = providers.find(
		(provider) => normalizeProviderUrl(provider.url) === normalizedProviderUrl,
	);
	if (!issuer) {
		logger.warn(() => ({
			msg: "Token providerUrl is not a known provider; verifying locally",
			data: { providerUrl },
		}));
		return null;
	}

	// If this node is the provider that issued the token, verify locally rather
	// than forwarding to ourselves (which would just add a redundant hop/loop).
	if (env.pair?.address && issuer.address === env.pair.address) {
		return null;
	}

	logger.info(() => ({
		msg: "Forwarding verify request to issuing provider",
		data: { providerUrl, path, dapp },
	}));

	// Forward to the vetted canonical url from the provider list rather than the
	// raw token string (defence-in-depth; survives any future url normalisation).
	const providerApi = new ProviderApi(issuer.url, dapp);
	if (!siteverifyBudget) {
		return providerApi.forwardVerify(path, body, user);
	}

	siteverifyBudget.markForwarding();
	const signal = AbortSignal.timeout(
		Math.max(
			0,
			siteverifyBudget.deadlineAt - Date.now() - SITEVERIFY_FORWARD_MARGIN_MS,
		),
	);
	try {
		return await providerApi.forwardVerify(path, body, user, signal);
	} catch (error) {
		if (!signal.aborted) throw error;
		logger.warn(() => ({
			msg: "Forwarded verify ran out of siteverify budget; answering not verified",
			data: { providerUrl, path, dapp },
		}));
		return timedOutVerificationResponse(SiteverifyTimeoutAction.Reject);
	}
}
