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

import * as dns from "node:dns";
import * as https from "node:https";
import type { LookupFunction } from "node:net";
import { promisify } from "node:util";
import { isReservedIPAddress } from "@prosopo/util";

/** Default DNS servers to use for lookups (Google and Cloudflare) */
const DEFAULT_DNS_SERVERS = ["8.8.8.8", "1.1.1.1"];

/** Overall deadline for the HTTPS request, from lookup to response headers */
const DEFAULT_HTTPS_TIMEOUT_MS = 1000;

/** Per-query timeout for the resolver */
const DEFAULT_DNS_QUERY_TIMEOUT_MS = 1000;

/** Overall deadline for all the checks in runDnsChecks */
const DEFAULT_DNS_CHECKS_DEADLINE_MS = 2000;

/**
 * Creates an isolated DNS resolver instance that doesn't affect global DNS config.
 * Uses custom DNS servers by default for reliable lookups.
 */
const createResolver = (dnsServers?: string[]): dns.Resolver => {
	const resolver = new dns.Resolver({
		timeout: DEFAULT_DNS_QUERY_TIMEOUT_MS,
		tries: 1,
	});
	resolver.setServers(dnsServers ?? DEFAULT_DNS_SERVERS);
	return resolver;
};

export const checkForCname = async (
	domain: string,
	resolver?: dns.Resolver,
): Promise<string[] | null> => {
	try {
		const res = resolver ?? createResolver();
		const resolveCname = promisify(res.resolveCname.bind(res));
		return await resolveCname(domain);
	} catch (err) {
		return null;
	}
};

export const checkForARecord = async (
	domain: string,
	resolver?: dns.Resolver,
): Promise<string[] | null> => {
	try {
		const res = resolver ?? createResolver();
		const resolve4 = promisify(res.resolve4.bind(res));
		return await resolve4(domain);
	} catch (err) {
		return null;
	}
};

export const checkForMXRecord = async (
	domain: string,
	resolver?: dns.Resolver,
): Promise<dns.MxRecord[] | null> => {
	try {
		const res = resolver ?? createResolver();
		const resolveMx = promisify(res.resolveMx.bind(res));
		return await resolveMx(domain);
	} catch (err) {
		return null;
	}
};

// The domain comes from user input, so refuse to connect if it resolves to a
// private address. Checking here, at connect time, also covers a domain whose
// records change between an earlier lookup and the request.
export const publicOnlyLookup: LookupFunction = (
	hostname,
	options,
	callback,
) => {
	dns.lookup(hostname, options, (err, address, family) => {
		if (err) return callback(err, address, family);
		const addresses = Array.isArray(address) ? address : [{ address, family }];
		const reserved = addresses.find((a) => isReservedIPAddress(a.address));
		if (reserved) {
			return callback(
				new Error(
					`Refusing to connect to reserved address ${reserved.address}`,
				),
				address,
				family,
			);
		}
		callback(null, address, family);
	});
};

const isTlsError = (e: Error): boolean =>
	e.message.includes("CERT") ||
	e.message.includes("SSL") ||
	e.message.includes("TLS") ||
	e.message.includes("certificate") ||
	e.message.includes("EPROTO");

// Only the status and Location header matter, so the socket is closed as soon
// as headers arrive. The abort signal bounds the whole request, including the
// lookup and a server that sends its headers slowly, which the socket idle
// `timeout` alone does not.
export const checkForRedirect = (
	url: string,
	timeoutMs: number = DEFAULT_HTTPS_TIMEOUT_MS,
): Promise<{ redirectUrl?: string; tlsError?: boolean; timeout?: boolean }> => {
	return new Promise((resolve) => {
		const req = https
			.get(
				url,
				{
					timeout: timeoutMs,
					signal: AbortSignal.timeout(timeoutMs),
					lookup: publicOnlyLookup,
				},
				(res) => {
					const { statusCode, headers } = res;
					res.destroy();
					req.destroy();

					if (
						statusCode &&
						statusCode >= 300 &&
						statusCode < 400 &&
						headers.location
					) {
						try {
							const absoluteUrl = new URL(headers.location, url).href;
							resolve({ redirectUrl: absoluteUrl });
						} catch {
							resolve({});
						}
					} else {
						resolve({});
					}
				},
			)
			.on("timeout", () => {
				req.destroy();
				resolve({ timeout: true });
			})
			.on("error", (e) => {
				if (e.name === "AbortError" || e.name === "TimeoutError") {
					resolve({ timeout: true });
					return;
				}
				resolve({ tlsError: isTlsError(e) });
			});
	});
};

export interface DnsCheckOptions {
	/** Optional DNS servers to use. If not provided, uses Google (8.8.8.8) and Cloudflare (1.1.1.1). */
	dnsServers?: string[];
	/** Overall deadline for every check, in milliseconds. */
	deadlineMs?: number;
}

export const runDnsChecks = async (
	domain: string,
	options?: DnsCheckOptions,
) => {
	const deadlineMs = options?.deadlineMs ?? DEFAULT_DNS_CHECKS_DEADLINE_MS;
	const resolver = createResolver(options?.dnsServers);
	// Cancelling fails any query still pending, which the checks report as null.
	const deadline = setTimeout(() => resolver.cancel(), deadlineMs);

	try {
		const [cnameResult, mxRecordResult, redirectResult] = await Promise.all([
			checkForCname(domain, resolver),
			checkForMXRecord(domain, resolver),
			checkForRedirect(
				`https://${domain}`,
				Math.min(DEFAULT_HTTPS_TIMEOUT_MS, deadlineMs),
			),
		]);

		return {
			cnameResult,
			mxRecordResult,
			redirectResult,
		};
	} catch (e) {
		throw new Error(`Error during DNS checks: ${(e as Error).toString()}`);
	} finally {
		clearTimeout(deadline);
	}
};
