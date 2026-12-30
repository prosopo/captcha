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

import crypto from "node:crypto";
import type { AllKeys } from "@prosopo/common";
import { stripTrailingSlashes } from "@prosopo/util";
import { getIPAddress } from "@prosopo/util";
import { Address4, Address6 } from "ip-address";
import { type ZodType, z } from "zod";
import { BYPASS_KEY_HASH_PATTERN } from "#policy/bypassKey.js";
import type { UserAttributes, UserIp, UserScope } from "#policy/rule.js";
import type { UserAttributesRecord, UserIpRecord } from "#policy/ruleRecord.js";

export type UserAttributesInput = UserAttributes & UserAttributesRecord;

// Cloudflare's Web Bot Auth reference implementation compares Signature-Agent
// values as URL objects, which are case-insensitive on scheme/host but
// case-sensitive on path. Store the canonical form so runtime matcher can use
// plain string equality.
function normaliseSignatureAgentUrl(raw: string): string {
	const url = new URL(raw);
	url.hostname = url.hostname.toLowerCase();
	url.protocol = url.protocol.toLowerCase();
	if (url.pathname === "/") url.pathname = "";
	return stripTrailingSlashes(url.toString());
}

const userAttributesSchema = z.object({
	// coerce is used for safety, as e.g., incoming userId can be digital
	userId: z.coerce.string().optional(),
	ja4Hash: z.coerce.string().optional(),
	headersHash: z.coerce.string().optional(),
	userAgentHash: z.coerce.string().optional(),
	headHash: z.coerce.string().optional(),
	coords: z.coerce.string().optional(),
	countryCode: z.coerce.string().optional(),
	asn: z.coerce.number().int().nonnegative().optional(),
	// Plain lowercase OS tag (see `classifyOs`). Loose `string` like
	// countryCode: a stale/unknown value just never matches a request rather
	// than failing the whole rule parse.
	os: z.coerce.string().optional(),
	browser: z.coerce.string().optional(),
	// Arbitrary-header matching (see `headerMatch.ts`). `headerMatch` is the
	// indexed sentinel; name/value/operator are rule data checked in code, not
	// via the Redis query. Loose `string` like the other tags.
	headerMatch: z.coerce.string().optional(),
	headerName: z.coerce.string().optional(),
	headerValue: z.coerce.string().optional(),
	headerOperator: z.coerce.string().optional(),
	// Web Bot Auth Signature-Agent URL. Normalised at parse time
	// (lowercase scheme+host, no trailing slash) so the runtime matcher can
	// use exact string equality against the verified `Signature-Agent`
	// header value.
	webBotAuthAgent: z.coerce
		.string()
		.pipe(z.url())
		.transform(normaliseSignatureAgentUrl)
		.optional(),
	bypassKeyHash: z.string().regex(BYPASS_KEY_HASH_PATTERN).optional(),
} satisfies AllKeys<UserAttributes>) satisfies ZodType<UserAttributes>;

const userAttributesInput = z
	.object({
		...userAttributesSchema.shape,
		userAgent: z.coerce.string().optional(),
	} satisfies AllKeys<UserAttributesInput>)
	.transform((userAttributesInput: UserAttributesInput): UserAttributes => {
		// this line creates a new "userAttributes", without userAgent
		const { userAgent, ...userScope } = userAttributesInput;

		if ("string" === typeof userAgent) {
			userScope.userAgentHash = hashUserAgent(userAgent);
		}

		return userScope;
	});

const hashUserAgent = (userAgent: string): string =>
	crypto.createHash("sha256").update(userAgent).digest("hex");

export type UserIpInput = UserIp & UserIpRecord;

const userIpSchema = z.object({
	numericIp: z.coerce.bigint().optional(),
	numericIpMaskMin: z.coerce.bigint().optional(),
	numericIpMaskMax: z.coerce.bigint().optional(),
} satisfies AllKeys<UserIp>) satisfies ZodType<UserIp>;

const userIpInput = z
	.object({
		...userIpSchema.shape,
		ip: z.string().optional(),
		ipMask: z.string().optional(),
	} satisfies AllKeys<UserIpInput>)
	.transform((userIpInput: UserIpInput, ctx): UserIp => {
		// this line creates a new "userScope", without ip and ipMask
		const { ip, ipMask, ...numericUserIp } = userIpInput;

		if ("string" === typeof ip) {
			const numericIp = parseIp(ip);
			if (undefined === numericIp) {
				ctx.addIssue({
					code: z.ZodIssueCode.custom,
					path: ["ip"],
					message: "Invalid IP address",
				});
				return z.NEVER;
			}
			numericUserIp.numericIp = numericIp;
		}

		if ("string" === typeof ipMask) {
			const range = parseIpMask(ipMask);
			if (undefined === range) {
				ctx.addIssue({
					code: z.ZodIssueCode.custom,
					path: ["ipMask"],
					message: "Invalid IP mask",
				});
				return z.NEVER;
			}
			numericUserIp.numericIpMaskMin = range.min;
			numericUserIp.numericIpMaskMax = range.max;
		}

		return numericUserIp;
	});

const parseIp = (ip: string): bigint | undefined => {
	try {
		return getIPAddress(ip).bigInt();
	} catch {
		return undefined;
	}
};

// Address4 and Address6 both read CIDR notation and expose the start and end
// addresses of the network.
const parseIpMask = (
	ipMask: string,
): { min: bigint; max: bigint } | undefined => {
	try {
		const ipObject = Address4.isValid(ipMask)
			? new Address4(ipMask)
			: new Address6(ipMask);
		return {
			min: ipObject.startAddress().bigInt(),
			max: ipObject.endAddress().bigInt(),
		};
	} catch {
		return undefined;
	}
};

export type UserScopeInput = UserAttributesInput & UserIpInput;

export const userScopeSchema = z.object({
	...userIpSchema.shape,
	...userAttributesSchema.shape,
} satisfies AllKeys<UserScope>) satisfies ZodType<UserScope>;

export const userScopeInput = z
	.object({})
	// unlike ...shape(), .and() includes transformations
	.and(userIpInput)
	.and(userAttributesInput)
	.transform(
		// transform is used for type safety only - plain "satisfies ZodType<x>" doesn't work after ".and()"
		(userScopeInput): UserScopeInput => userScopeInput,
	);
