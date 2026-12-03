// Copyright 2017-2025 @polkadot/util-crypto authors & contributors
// SPDX-License-Identifier: Apache-2.0

import { hexToU8a, u8aEq, u8aToString } from "@polkadot/util";
import { base64URLDecode } from "../base64/bs64.js";
import { sr25519Verify } from "../sr25519/verify.js";
import type {
	JWT,
	JWTHeader,
	JWTPayload,
	JWTVerifyOptions,
	JWTVerifyResult,
} from "../types.js";

// The only algorithm sr25519jwtIssue (and the Rust sr25519-jwt issuer) writes.
const JWT_ALG = "sr25519";

// Machines sharing NTP still differ by milliseconds and VMs jump after a pause or
// snapshot restore, so time claims minted on another machine get this much slack.
// Same value as the sr25519-jwt Rust crate.
export const CLOCK_SKEW_LEEWAY_SECONDS = 5;

export const JWT_LIFETIME_EXCEEDED_ERROR =
	"JWT lifetime exceeds the allowed maximum";

const isPinnedAlgHeader = (header: unknown): header is JWTHeader =>
	typeof header === "object" &&
	header !== null &&
	"alg" in header &&
	header.alg === JWT_ALG;

const verifySr25519Signature = (
	signingInput: string,
	signature: Uint8Array,
	publicKey: Uint8Array,
): boolean => {
	try {
		return sr25519Verify(signingInput, signature, publicKey);
	} catch {
		return false;
	}
};
const isNumericDate = (value: unknown): value is number =>
	typeof value === "number" && Number.isFinite(value);

const isClaimsObject = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

const audienceMatches = (aud: unknown, accepted: string[]): boolean => {
	const claimed = Array.isArray(aud) ? aud : [aud];
	return claimed.some(
		(value) => typeof value === "string" && accepted.includes(value),
	);
};

export const jwtVerify = (
	jwt: JWT,
	publicKey: Uint8Array,
	options?: JWTVerifyOptions,
): JWTVerifyResult => {
	const parts = jwt.split(".");
	if (parts.length !== 3) {
		throw new Error("Invalid JWT format (expected 3 parts)");
	}

	const [headerPart, payloadPart, sigPart] = parts;
	if (!headerPart || !payloadPart || !sigPart) {
		throw new Error("Invalid JWT format (empty part)");
	}

	let parsedHeader: unknown;
	let payload: JWTPayload;
	try {
		parsedHeader = JSON.parse(u8aToString(base64URLDecode(headerPart)));
		payload = JSON.parse(u8aToString(base64URLDecode(payloadPart)));
	} catch (e) {
		throw new Error("Invalid JWT format (cannot parse header/payload JSON)");
	}

	if (!isPinnedAlgHeader(parsedHeader)) {
		return {
			isValid: false,
			error: "Unsupported JWT algorithm",
			crypto: "none",
			publicKey,
			isWrapped: false,
		};
	}
	const header = parsedHeader;

	const signature = base64URLDecode(sigPart);
	if (!signature || signature.length === 0) {
		return {
			isValid: false,
			error: "Missing signature",
			crypto: header.alg,
			publicKey,
			isWrapped: false,
		};
	}

	if (!isClaimsObject(payload)) {
		return {
			isValid: false,
			error: "Invalid payload: not a JSON object",
			crypto: header.alg,
			publicKey,
			isWrapped: false,
		};
	}
	const { exp, iat, nbf, sub } = payload;
	const now = Date.now() / 1000;

	if (!isNumericDate(exp) || !isNumericDate(iat)) {
		return {
			isValid: false,
			error: "Invalid payload: 'exp' or 'iat' is not a number",
			crypto: header.alg,
			publicKey,
			isWrapped: false,
		};
	}
	if (exp < now - CLOCK_SKEW_LEEWAY_SECONDS) {
		return {
			isValid: false,
			error: "JWT expired",
			crypto: header.alg,
			publicKey,
			isWrapped: false,
		};
	}
	if (iat > now + CLOCK_SKEW_LEEWAY_SECONDS) {
		return {
			isValid: false,
			error: "JWT issued in the future",
			crypto: header.alg,
			publicKey,
			isWrapped: false,
		};
	}
	if (nbf !== undefined && !isNumericDate(nbf)) {
		return {
			isValid: false,
			error: "Invalid payload: 'nbf' is not a number",
			crypto: header.alg,
			publicKey,
			isWrapped: false,
		};
	}
	if (nbf !== undefined && nbf > now + CLOCK_SKEW_LEEWAY_SECONDS) {
		return {
			isValid: false,
			error: "JWT not valid yet",
			crypto: header.alg,
			publicKey,
			isWrapped: false,
		};
	}
	if (
		options?.maxLifetimeSeconds !== undefined &&
		exp - iat > options.maxLifetimeSeconds
	) {
		return {
			isValid: false,
			error: JWT_LIFETIME_EXCEEDED_ERROR,
			crypto: header.alg,
			publicKey,
			isWrapped: false,
		};
	}
	if (typeof sub !== "string") {
		return {
			isValid: false,
			error: "Invalid payload: 'sub' is not a string",
			crypto: header.alg,
			publicKey,
			isWrapped: false,
		};
	}
	if (options?.audience !== undefined) {
		const { aud } = payload;
		if (aud === undefined) {
			if (options.requireAudience) {
				return {
					isValid: false,
					error: "JWT has no audience",
					crypto: header.alg,
					publicKey,
					isWrapped: false,
				};
			}
		} else if (!audienceMatches(aud, options.audience)) {
			return {
				isValid: false,
				error: "JWT audience does not match",
				crypto: header.alg,
				publicKey,
				isWrapped: false,
			};
		}
	}
	const subU8a = hexToU8a(sub);
	if (!u8aEq(subU8a, publicKey)) {
		return {
			isValid: false,
			error: "Subject does not match publicKey",
			crypto: header.alg,
			publicKey,
			isWrapped: false,
		};
	}

	return {
		isValid: verifySr25519Signature(
			`${headerPart}.${payloadPart}`,
			signature,
			publicKey,
		),
		crypto: header.alg,
		publicKey,
		isWrapped: false,
		payload,
	};
};
