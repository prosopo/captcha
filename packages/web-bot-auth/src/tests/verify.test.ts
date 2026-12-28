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

// End-to-end round trip against `@noble/curves/ed25519`: generate a
// keypair, sign a signature base, construct the wire headers by hand, and
// hand the whole thing to `verifyWebBotAuth`. If any of the parser, base
// construction, or verification stages drift out of step this test breaks.

import { ed25519 } from "@noble/curves/ed25519.js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { type JwksFetch, clearJwksCache } from "../jwksResolver.js";
import { buildSignatureBase } from "../signatureBase.js";
import { parseSignatureInput } from "../structuredFields.js";
import { verifyWebBotAuth } from "../verify.js";

// Encode raw bytes as base64 without depending on Node's Buffer type in
// the test file signature — atob/btoa work in Node 18+ too.
const toBase64 = (bytes: Uint8Array): string => {
	let bin = "";
	for (let i = 0; i < bytes.length; i++)
		bin += String.fromCharCode(bytes[i] as number);
	return btoa(bin);
};
const toBase64Url = (bytes: Uint8Array): string =>
	toBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

const KEY_ID = "test-key-1";
const SIGNER_URL = "https://signer.example.com";
const AUTHORITY = "target.example.com";
const REQUEST_URL = `https://${AUTHORITY}/api/thing`;
const SIGNATURE_AGENT_HEADER = `"${SIGNER_URL}"`;

const buildSignedRequest = (
	privateKey: Uint8Array,
	publicKey: Uint8Array,
	expiresSeconds: number,
	paramsOverride?: string,
): {
	fetch: JwksFetch;
	request: {
		method: string;
		url: string;
		headers: Record<string, string>;
	};
} => {
	const created = Math.floor(Date.now() / 1000);
	const params =
		paramsOverride ??
		`("@authority" "signature-agent");created=${created};expires=${expiresSeconds};keyid="${KEY_ID}";alg="ed25519";tag="web-bot-auth"`;
	const base = buildSignatureBase(
		parseSignatureInput(`sig1=${params}`)?.coveredComponents ?? [],
		{
			authority: AUTHORITY,
			method: "GET",
			targetUri: REQUEST_URL,
			path: "/api/thing",
			signatureAgent: SIGNATURE_AGENT_HEADER,
		},
		params,
	);
	const signature = ed25519.sign(new TextEncoder().encode(base), privateKey);
	const jwks = {
		keys: [
			{
				kty: "OKP",
				crv: "Ed25519",
				alg: "EdDSA",
				kid: KEY_ID,
				x: toBase64Url(publicKey),
			},
		],
	};
	const fetch: JwksFetch = async () =>
		new Response(JSON.stringify(jwks), {
			status: 200,
			headers: { "content-type": "application/json" },
		});
	return {
		fetch,
		request: {
			method: "GET",
			url: REQUEST_URL,
			headers: {
				"signature-agent": SIGNATURE_AGENT_HEADER,
				"signature-input": `sig1=${params}`,
				signature: `sig1=:${toBase64(signature)}:`,
			},
		},
	};
};

describe("verifyWebBotAuth", () => {
	beforeEach(() => clearJwksCache());
	afterEach(() => clearJwksCache());

	it("verifies a fresh, correctly-signed request", async () => {
		const priv = ed25519.utils.randomSecretKey();
		const pub = ed25519.getPublicKey(priv);
		const { request, fetch } = buildSignedRequest(
			priv,
			pub,
			Math.floor(Date.now() / 1000) + 60,
		);

		const result = await verifyWebBotAuth(request, { fetch });
		expect(result).toEqual({
			verified: true,
			signerUrl: SIGNER_URL,
			keyid: KEY_ID,
		});
	});

	it("rejects when signature bytes are flipped", async () => {
		const priv = ed25519.utils.randomSecretKey();
		const pub = ed25519.getPublicKey(priv);
		const { request, fetch } = buildSignedRequest(
			priv,
			pub,
			Math.floor(Date.now() / 1000) + 60,
		);
		// Corrupt the signature body — decode, flip one byte, re-encode.
		const orig = request.headers.signature ?? "";
		const b64 = orig.slice("sig1=:".length, -1);
		const bin = atob(b64);
		const bytes = new Uint8Array(bin.length);
		for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
		bytes[0] = ((bytes[0] as number) ^ 0xff) & 0xff;
		let corrupted = "";
		for (let i = 0; i < bytes.length; i++)
			corrupted += String.fromCharCode(bytes[i] as number);
		request.headers.signature = `sig1=:${btoa(corrupted)}:`;

		const result = await verifyWebBotAuth(request, { fetch });
		expect(result).toEqual({ verified: false, reason: "bad-signature" });
	});

	it("rejects a signature replayed against another host", async () => {
		const priv = ed25519.utils.randomSecretKey();
		const pub = ed25519.getPublicKey(priv);
		const { request, fetch } = buildSignedRequest(
			priv,
			pub,
			Math.floor(Date.now() / 1000) + 60,
		);
		const otherHost = new URL(request.url);
		otherHost.host = "other.example";
		const result = await verifyWebBotAuth(
			{ ...request, url: otherHost.href },
			{ fetch },
		);
		expect(result).toEqual({ verified: false, reason: "bad-signature" });
	});

	it("rejects an expired signature before touching JWKS", async () => {
		const priv = ed25519.utils.randomSecretKey();
		const pub = ed25519.getPublicKey(priv);
		const past = Math.floor(Date.now() / 1000) - 60;
		const { request } = buildSignedRequest(priv, pub, past);

		let fetched = false;
		const result = await verifyWebBotAuth(request, {
			fetch: async () => {
				fetched = true;
				return new Response("{}", { status: 200 });
			},
		});
		expect(result).toEqual({ verified: false, reason: "expired" });
		expect(fetched).toBe(false);
	});

	it("reports a Signature-Agent URL that does not parse as a failure", async () => {
		const priv = ed25519.utils.randomSecretKey();
		const pub = ed25519.getPublicKey(priv);
		const { request, fetch } = buildSignedRequest(
			priv,
			pub,
			Math.floor(Date.now() / 1000) + 60,
		);
		request.headers["signature-agent"] = '"https://[signer"';

		const result = await verifyWebBotAuth(request, { fetch });
		expect(result).toEqual({
			verified: false,
			reason: "unparseable-signature-agent",
		});
	});

	it("skips null and scalar JWKS entries listed before the matching key", async () => {
		const priv = ed25519.utils.randomSecretKey();
		const pub = ed25519.getPublicKey(priv);
		const { request } = buildSignedRequest(
			priv,
			pub,
			Math.floor(Date.now() / 1000) + 60,
		);
		const fetch: JwksFetch = async () =>
			new Response(
				JSON.stringify({
					keys: [
						null,
						7,
						{ kty: "OKP", crv: "Ed25519", kid: KEY_ID, x: toBase64Url(pub) },
					],
				}),
				{ status: 200 },
			);

		const result = await verifyWebBotAuth(request, { fetch });
		expect(result).toEqual({
			verified: true,
			signerUrl: SIGNER_URL,
			keyid: KEY_ID,
		});
	});

	describe("replay window", () => {
		const nowSeconds = (): number => Math.floor(Date.now() / 1000);
		const COVERED = '("@authority" "signature-agent")';
		const TAIL = `keyid="${KEY_ID}";alg="ed25519"`;
		const cases: Array<{ name: string; params: () => string; reason: string }> =
			[
				{
					name: "no expires, so it would verify forever",
					params: () =>
						`${COVERED};created=${nowSeconds()};${TAIL};tag="web-bot-auth"`,
					reason: "missing-created-or-expires",
				},
				{
					name: "no created",
					params: () =>
						`${COVERED};expires=${nowSeconds() + 60};${TAIL};tag="web-bot-auth"`,
					reason: "missing-created-or-expires",
				},
				{
					name: "created in the future",
					params: () =>
						`${COVERED};created=${nowSeconds() + 3600};expires=${nowSeconds() + 3660};${TAIL};tag="web-bot-auth"`,
					reason: "not-yet-valid",
				},
				{
					name: "created just beyond the clock skew allowance",
					params: () =>
						`${COVERED};created=${nowSeconds() + 10};expires=${nowSeconds() + 70};${TAIL};tag="web-bot-auth"`,
					reason: "not-yet-valid",
				},
				{
					name: "a validity window longer than 24 hours",
					params: () =>
						`${COVERED};created=${nowSeconds()};expires=${nowSeconds() + 400 * 24 * 3600};${TAIL};tag="web-bot-auth"`,
					reason: "validity-too-long",
				},
				{
					name: "no web-bot-auth tag",
					params: () =>
						`${COVERED};created=${nowSeconds()};expires=${nowSeconds() + 60};${TAIL}`,
					reason: "wrong-tag",
				},
				{
					name: "neither @authority nor @target-uri covered",
					params: () =>
						`("signature-agent");created=${nowSeconds()};expires=${nowSeconds() + 60};${TAIL};tag="web-bot-auth"`,
					reason: "authority-not-covered",
				},
				{
					name: "only @path and @method covered",
					params: () =>
						`("@path" "@method" "signature-agent");created=${nowSeconds()};expires=${nowSeconds() + 60};${TAIL};tag="web-bot-auth"`,
					reason: "authority-not-covered",
				},
				{
					name: "a different tag",
					params: () =>
						`${COVERED};created=${nowSeconds()};expires=${nowSeconds() + 60};${TAIL};tag="something-else"`,
					reason: "wrong-tag",
				},
			];

		for (const { name, params, reason } of cases) {
			it(`rejects a correctly-signed request with ${name}`, async () => {
				const priv = ed25519.utils.randomSecretKey();
				const pub = ed25519.getPublicKey(priv);
				const { request, fetch } = buildSignedRequest(priv, pub, 0, params());
				let fetched = false;
				const result = await verifyWebBotAuth(request, {
					fetch: async (url: string, init?: RequestInit) => {
						fetched = true;
						return fetch(url, init);
					},
				});
				expect(result).toEqual({ verified: false, reason });
				expect(fetched).toBe(false);
			});
		}

		it("accepts created a few seconds ahead, for clock skew", async () => {
			const priv = ed25519.utils.randomSecretKey();
			const pub = ed25519.getPublicKey(priv);
			const { request, fetch } = buildSignedRequest(
				priv,
				pub,
				0,
				`${COVERED};created=${nowSeconds() + 3};expires=${nowSeconds() + 63};${TAIL};tag="web-bot-auth"`,
			);
			const result = await verifyWebBotAuth(request, { fetch });
			expect(result.verified).toBe(true);
		});
	});

	it("rejects when the JWKS has no matching kid", async () => {
		const priv = ed25519.utils.randomSecretKey();
		const pub = ed25519.getPublicKey(priv);
		const { request } = buildSignedRequest(
			priv,
			pub,
			Math.floor(Date.now() / 1000) + 60,
		);
		const jwks = {
			keys: [
				{
					kty: "OKP",
					crv: "Ed25519",
					kid: "some-other-kid",
					x: toBase64Url(pub),
				},
			],
		};
		const fetch: JwksFetch = async () =>
			new Response(JSON.stringify(jwks), { status: 200 });

		const result = await verifyWebBotAuth(request, { fetch });
		expect(result).toEqual({ verified: false, reason: "no-matching-key" });
	});

	it("returns no-signature-headers when the request is unsigned", async () => {
		const result = await verifyWebBotAuth({
			method: "GET",
			url: REQUEST_URL,
			headers: {},
		});
		expect(result).toEqual({
			verified: false,
			reason: "no-signature-headers",
		});
	});
	it("rejects a signature covering a component it cannot reconstruct", async () => {
		const priv = ed25519.utils.randomSecretKey();
		const pub = ed25519.getPublicKey(priv);
		const created = Math.floor(Date.now() / 1000);
		const { request, fetch } = buildSignedRequest(priv, pub, created + 60);
		request.headers["signature-input"] =
			`sig1=("@authority" "signature-agent" "@query");created=${created};expires=${created + 60};keyid="${KEY_ID}";alg="ed25519";tag="web-bot-auth"`;

		const result = await verifyWebBotAuth(request, { fetch });
		expect(result).toEqual({
			verified: false,
			reason: "unsupported-component",
		});
	});
});

// Signatures captured from production frictionless requests on 2026-10-27,
// verified against each signer's published key at the time.
type CapturedRequest = {
	name: string;
	signerUrl: string;
	keyid: string;
	publicKey: string;
	verifiedAt: number;
	headers: Record<string, string>;
};

const FRICTIONLESS_URL =
	"https://pronode12.prosopo.io/v1/prosopo/provider/client/captcha/frictionless";

const CAPTURED_REQUESTS: CapturedRequest[] = [
	{
		name: "ChatGPT agent (@authority, @method, signature-agent)",
		signerUrl: "https://chatgpt.com",
		keyid: "ArwjqcCqtA5oxEWkzXGC-To_0A9whHmajCHtfe8I9aY",
		publicKey: "P_1c4SX6fCavDcq6FRegWcVvaOKsp_aXHPEN1FcKDIA",
		verifiedAt: 1793096048,
		headers: {
			"signature-agent": '"https://chatgpt.com"',
			"signature-input":
				'sig1=("@authority" "@method" "signature-agent");created=1793096046;keyid="ArwjqcCqtA5oxEWkzXGC-To_0A9whHmajCHtfe8I9aY";alg="ed25519";expires=1793099646;nonce="s80YihcxjXBtgoFHk3IWCEkE9QT1FqnPC5sf1cNW_Nb-_gyi3kjyXGG9NOP5l3_hJ8yG4bzwnC8cRjj7AKU_OQ";tag="web-bot-auth"',
			signature:
				"sig1=:zGfxBgX2xnFbbdGgsGqKS7Ek4EIX4P3qSm/DdTCMghRaTFClH5TQypxF5ga4C+joP5uHdYoLxOjmZZ6KgmmZDQ==:",
		},
	},
	{
		name: 'Google agent (@target-uri, @method, signature-agent;key="g")',
		signerUrl: "https://agent.bot.goog",
		keyid: "DYiMjA",
		publicKey: "0cFRtAeGOa46EsjXFVKw1o_pMPFBGq4ReeznYs_RBrs",
		verifiedAt: 1793094580,
		headers: {
			"signature-agent": 'g="https://agent.bot.goog"',
			"signature-input":
				'g=("@target-uri" "@method" "signature-agent";key="g");created=1793094577;expires=1793094877;keyid="DYiMjA";alg="ed25519";tag="web-bot-auth"',
			signature:
				"g=:tAIAbJkdRHeFhPSlvjf2oIbSQt89dxpiwclp90TZR66bd78TeYlh/oXuXrW+2hGVlVVAwRRarTGUU6cbLaivBg==:",
		},
	},
];

describe("verifyWebBotAuth against captured agent requests", () => {
	beforeEach(() => clearJwksCache());
	afterEach(() => {
		clearJwksCache();
		vi.useRealTimers();
	});

	const fetchFor =
		(captured: CapturedRequest): JwksFetch =>
		async () =>
			new Response(
				JSON.stringify({
					keys: [
						{
							kty: "OKP",
							crv: "Ed25519",
							kid: captured.keyid,
							x: captured.publicKey,
						},
					],
				}),
				{ status: 200 },
			);

	for (const captured of CAPTURED_REQUESTS) {
		it(`verifies ${captured.name}`, async () => {
			vi.useFakeTimers({ now: captured.verifiedAt * 1000 });
			const result = await verifyWebBotAuth(
				{ method: "POST", url: FRICTIONLESS_URL, headers: captured.headers },
				{ fetch: fetchFor(captured) },
			);
			expect(result).toEqual({
				verified: true,
				signerUrl: captured.signerUrl,
				keyid: captured.keyid,
			});
		});

		it(`rejects ${captured.name} replayed with another method`, async () => {
			vi.useFakeTimers({ now: captured.verifiedAt * 1000 });
			const result = await verifyWebBotAuth(
				{ method: "GET", url: FRICTIONLESS_URL, headers: captured.headers },
				{ fetch: fetchFor(captured) },
			);
			expect(result).toEqual({ verified: false, reason: "bad-signature" });
		});
	}
});
