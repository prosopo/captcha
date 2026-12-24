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

// Writes challenge-vectors.json: the provider's real app, on a live environment (see
// live-harness.ts), issuing PoW challenges across what decides one: the site's type, the
// session consumed (and the escalation it may point to), access rules, the traffic filter and
// every source of a difficulty, the SIMD readings attached to the session, and the refusals.
// Each issued answer's time is recorded as the time the Rust runs at. A challenge's nonce is
// `Math.random`, and its signature sr25519, so both differ on every run: the Rust checks each
// signature against the provider's key and compares the rest with the two masked. The detector pool holds one bundle with no inner cipher, and what the shipped
// decodeSimd.js reads out of each SIMD payload is recorded for the Rust's stand-in decoder.
// Run on Node 24 with the live stores up.
import { RSA_PKCS1_OAEP_PADDING } from "node:constants";
import {
	createCipheriv,
	generateKeyPairSync,
	publicEncrypt,
	randomBytes,
} from "node:crypto";
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import type { Server } from "node:http";
import { createRequire, syncBuiltinESMExports } from "node:module";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { RedisWriteQueue } from "@prosopo/database";
import { buildDataset, parseCaptchaDataset } from "@prosopo/datasets";
import { getPair } from "@prosopo/keyring";
import {
	ALWAYS_PASS_SITE_KEY,
	CaptchaType,
	type IUserDataSlim,
	type Session,
	Tier,
} from "@prosopo/types";
import {
	type AccessRuleEntry,
	accessRuleInput,
} from "@prosopo/user-access-policy";
import { startProviderApi } from "../../src/api/startProviderApi.js";
import { getCompositeIpAddress } from "../../src/compositeIpAddress.js";
import { resolveAudioRenderSettings } from "../../src/tasks/audio/audioRenderer.js";
import decodeSimd from "../../src/tasks/detection/decodeSimd.js";
import { resolveIconOrderRenderSettings } from "../../src/tasks/iconOrder/iconOrderRenderer.js";
import {
	type IpapiTable,
	type Json,
	type Step,
	dumpDatabase,
	dumpRedisHashes,
	fakeIpapi,
	liveEnvironment,
	liveVariables,
	requestBytes,
	resetStores,
	send,
	settleStores,
} from "./live-harness.js";

if (!process.version.startsWith("v24.")) {
	throw new Error(
		`this generator must run on Node 24 (the production runtime), not ${process.version}`,
	);
}

process.env.NODE_ENV = "production";
Reflect.deleteProperty(process.env, "MAINTENANCE_MODE");
const DATABASE = "equivalence_challenge";

const POW = getPair("//Alice");
const FRICTIONLESS = getPair("//Bob");
const IMAGE = getPair("//Charlie");
const TRAFFIC = getPair("//Dave");
const DIFFICULT = getPair("//Eve");
const UNREGISTERED = getPair("//Ferdie");
// Every stored site gets mongoose's default difficulty of 4; only a site set to 0 reaches the
// handler's own default.
const ZERO = getPair("//Zero");
const ICON = getPair("//Icon");
const ICON_FRICTIONLESS = getPair("//IconFrictionless");
const ICON_TRAFFIC = getPair("//IconTraffic");
const AUDIO = getPair("//Audio");
const AUDIO_TRAFFIC = getPair("//AudioTraffic");
const PUZZLE = getPair("//Puzzle");
const PUZZLE_FRICTIONLESS = getPair("//PuzzleFrictionless");
const PUZZLE_TRAFFIC = getPair("//PuzzleTraffic");
// A site whose own puzzle is harder than a light escalation asks for.
const PUZZLE_FLOOR = getPair("//PuzzleFloor");
const PUZZLE_PLAIN = getPair("//PuzzlePlain");
const IMAGE_TRAFFIC = getPair("//ImageTraffic");
const IMAGE_SITE_DATASET = getPair("//ImageSiteDataset");
const IMAGE_ABSENT_DATASET = getPair("//ImageAbsentDataset");
const IMAGE_TIMEOUT = getPair("//ImageTimeout");
const ICON_FREE = getPair("//IconFree");
const PUZZLE_CROWDED = getPair("//PuzzleCrowded");
const PUZZLE_LADDER = getPair("//PuzzleLadder");
const IMAGE_RULED_USER = getPair("//ImageRuled").address;
const IMAGE_DEFERRED_USER = getPair("//ImageDeferred").address;
const USER = "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY";
const RESTRICTED_USER = "5DAAnrj7VHTznn2AWBemMuyBwZWs6FNFjdyVXUeYum3PTXFy";
const RULED_USER = "5HGjWAeFDfFCWPsjFQdVV2Msvz2XtMktvgocEZcCj68kUMaw";
const DEFERRED_USER = "5FLSigC9HGRKVhB9FiEo4Y3koPsNmBmLJbpXg2mp1hXcS59Y";

const answer = (ip: string, flags: Record<string, boolean> = {}): Json => ({
	ip,
	is_bogon: false,
	is_mobile: false,
	is_satellite: false,
	is_crawler: false,
	is_datacenter: false,
	is_tor: false,
	is_proxy: false,
	is_vpn: false,
	is_abuser: false,
	...flags,
	company: {
		name: "Example ISP",
		abuser_score: "0.0034 (Low)",
		domain: "example.net",
		type: "isp",
	},
	asn: {
		asn: 3320,
		org: "AS3320 Org",
		type: "isp",
		abuser_score: "0.0012 (Low)",
	},
	location: {
		country: "Germany",
		country_code: "DE",
		state: "S",
		city: "Berlin",
		latitude: 52.52,
		longitude: 13.405,
		timezone: "UTC",
	},
});
const IPAPI: IpapiTable = {
	"203.0.113.7": answer("203.0.113.7"),
	"198.51.100.30": answer("198.51.100.30", { is_vpn: true }),
	"198.51.100.31": answer("198.51.100.31", { is_proxy: true }),
	"192.0.2.53": answer("192.0.2.53", { is_datacenter: true }),
	"198.51.100.40": answer("198.51.100.40", { is_mobile: true }),
};

// A pool of one bundle, without the inner cipher, whose key the SIMD payloads are sealed to.
const poolDir = mkdtempSync(join(tmpdir(), "challenge-pool-"));
const bundleKeys = generateKeyPairSync("rsa", {
	modulusLength: 2048,
	publicKeyEncoding: { type: "spki", format: "pem" },
	privateKeyEncoding: { type: "pkcs8", format: "pem" },
});
const bundlePrivateKey = Buffer.from(bundleKeys.privateKey, "ascii").toString(
	"base64",
);
writeFileSync(join(poolDir, "bundle-a.js"), "/* detector */");
writeFileSync(
	join(poolDir, "bundle-a.json"),
	JSON.stringify({ privateKey: bundlePrivateKey, innerConfig: "" }),
);
const poolFiles: Record<string, string> = {};
for (const name of readdirSync(poolDir))
	poolFiles[name] = readFileSync(join(poolDir, name), "utf8");

const sealToBundle = (plaintext: string): string => {
	const aesKey = randomBytes(32);
	const iv = randomBytes(12);
	const cipher = createCipheriv("aes-256-gcm", aesKey, iv);
	const data = Buffer.concat([
		cipher.update(plaintext, "utf8"),
		cipher.final(),
		cipher.getAuthTag(),
	]);
	const key = publicEncrypt(
		{
			key: bundleKeys.publicKey,
			padding: RSA_PKCS1_OAEP_PADDING,
			oaepHash: "sha256",
		},
		aesKey,
	);
	return JSON.stringify({
		key: key.toString("base64"),
		data: data.toString("base64"),
		iv: iv.toString("base64"),
	});
};
const READINGS = sealToBundle(
	JSON.stringify({
		supported: true,
		schema: 1,
		runsPerOp: 3,
		ops: [{ name: "f32x4_div", bestNs: 2.01 }],
	}),
);
const OTHER_READINGS = sealToBundle(
	JSON.stringify({ supported: false, reason: "wasm-simd-unsupported" }),
);
const GARBAGE_READINGS = "not a payload";
// JSON.parse reads 1e400 as Infinity, which the stored readings keep and the cache writes as null.
const EXTREME_READINGS = sealToBundle(
	'{"supported":true,"schema":1,"runsPerOp":3,"ops":[{"name":"f32x4_div","bestNs":1e400},{"name":"f64x2_sqrt","bestNs":-1e400},{"name":"i8x16_add","bestNs":-0}]}',
);
// Non-finite numbers and -0 written as {"$number": String(n)}, which the Rust reads back.
const recorded = (value: unknown): unknown => {
	if (typeof value === "number") {
		if (!Number.isFinite(value) || Object.is(value, -0))
			return { $number: Object.is(value, -0) ? "-0" : String(value) };
		return value;
	}
	if (Array.isArray(value)) return value.map(recorded);
	if (value !== null && typeof value === "object")
		return Object.fromEntries(
			Object.entries(value).map(([key, entry]) => [key, recorded(entry)]),
		);
	return value;
};
const decoded: Json[] = [];
for (const ciphertext of [
	READINGS,
	OTHER_READINGS,
	GARBAGE_READINGS,
	EXTREME_READINGS,
]) {
	try {
		decoded.push({
			ciphertext,
			readings: recorded(
				await decodeSimd(ciphertext, bundlePrivateKey, ""),
			) as Json,
		});
	} catch (err) {
		decoded.push({
			ciphertext,
			error: err instanceof Error ? err.message : String(err),
		});
	}
}

await resetStores(DATABASE);
const ipapi = await fakeIpapi(IPAPI);
const variables = liveVariables(DATABASE, ipapi.url, {
	PROSOPO_DETECTOR_POOL_DIR: poolDir,
	PROSOPO_ASSET_TOKEN_KEY: "bunny-key",
	PROSOPO_ASSET_TOKEN_BIND_IP: "true",
});
process.env.PROSOPO_DETECTOR_POOL_DIR = poolDir;
const env = await liveEnvironment(variables);
const db = env.getDb();

const base = {
	domains: ["example.com"],
	verifiedTimeout: 600000,
	solutionTimeout: 600000,
};
const records = [
	{
		account: POW.address,
		settings: { ...base, captchaType: "pow" },
		tier: Tier.Free,
	},
	{
		account: FRICTIONLESS.address,
		settings: { ...base, captchaType: "frictionless" },
		tier: Tier.Professional,
	},
	{
		account: IMAGE.address,
		settings: { ...base, captchaType: "image" },
		tier: Tier.Free,
	},
	{
		account: TRAFFIC.address,
		settings: {
			...base,
			captchaType: "pow",
			trafficFilter: {
				vpn: { action: "challenge", powDifficulty: 7, padBytes: 64 },
				proxy: {
					action: "challenge",
					captchaType: "image",
					solvedImagesCount: 3,
				},
				datacenter: { action: "block" },
			},
		},
		tier: Tier.Enterprise,
	},
	{
		account: DIFFICULT.address,
		settings: { ...base, captchaType: "pow", powDifficulty: 6 },
		tier: Tier.Free,
	},
	{
		account: ZERO.address,
		settings: { ...base, captchaType: "pow", powDifficulty: 0 },
		tier: Tier.Free,
	},
	{
		account: ICON.address,
		settings: {
			...base,
			captchaType: "iconOrder",
			captchaTypeFeatureFlags: { iconOrder: true },
			iconOrderTolerance: 0.6,
			iconOrder: { targetCount: 4 },
		},
		tier: Tier.Free,
	},
	{
		account: ICON_FRICTIONLESS.address,
		settings: {
			...base,
			captchaType: "frictionless",
			captchaTypeFeatureFlags: { iconOrder: true },
		},
		tier: Tier.Professional,
	},
	{
		account: ICON_TRAFFIC.address,
		settings: {
			...base,
			captchaType: "iconOrder",
			captchaTypeFeatureFlags: { iconOrder: true },
			trafficFilter: {
				vpn: {
					action: "challenge",
					iconOrderTolerance: 0.4,
					iconOrder: { targetCount: 2, decoyCount: 9 },
				},
			},
		},
		tier: Tier.Enterprise,
	},
	{
		account: AUDIO.address,
		settings: {
			...base,
			captchaType: "frictionless",
			audioAccessibilityEnabled: true,
			captchaTypeFeatureFlags: { audio: true, iconOrder: true },
			audio: { digitCount: 4 },
		},
		tier: Tier.Professional,
	},
	{
		account: AUDIO_TRAFFIC.address,
		settings: {
			...base,
			captchaType: "frictionless",
			audioAccessibilityEnabled: true,
			captchaTypeFeatureFlags: { audio: true },
			audio: { digitCount: 4, gapMs: 200 },
			trafficFilter: {
				vpn: { action: "challenge", audio: { digitCount: 5 } },
			},
		},
		tier: Tier.Enterprise,
	},
	{
		account: PUZZLE.address,
		settings: {
			...base,
			captchaType: "puzzle",
			puzzleTolerance: 8,
			puzzle: { decoyCount: 3, pieceScale: { min: 0.15, max: 0.15 } },
			widgetFeatureFlags: { puzzleImageSwitch: true },
		},
		tier: Tier.Free,
	},
	{
		account: PUZZLE_FRICTIONLESS.address,
		settings: {
			...base,
			captchaType: "frictionless",
			frictionlessTypes: { image: false, puzzle: true },
			widgetFeatureFlags: { puzzleImageSwitch: true },
			puzzle: { pieceScale: { min: 0.3, max: 0.3 } },
			trafficFilter: {
				vpn: {
					action: "challenge",
					puzzleTolerance: 14,
					puzzle: { decoyCount: 2 },
				},
			},
		},
		tier: Tier.Professional,
	},
	{
		account: PUZZLE_TRAFFIC.address,
		settings: {
			...base,
			captchaType: "puzzle",
			puzzle: {
				decoyCount: 4,
				holeDarken: 0.6,
				pieceScale: { min: 0.2, max: 0.2 },
			},
			trafficFilter: {
				vpn: {
					action: "challenge",
					puzzleTolerance: 9,
					padBytes: 32,
					puzzle: { holeDarken: 0.9, pieceScale: { min: 0.35, max: 0.35 } },
				},
			},
		},
		tier: Tier.Enterprise,
	},
	{
		account: PUZZLE_FLOOR.address,
		settings: {
			...base,
			captchaType: "frictionless",
			frictionlessTypes: { image: false, puzzle: true },
			puzzleTolerance: 9,
			puzzle: { decoyCount: 8, lookalikeDecoys: 1, pieceScale: { min: 0.14, max: 0.14 } },
			trafficFilter: {
				vpn: { action: "challenge", puzzle: { lookalikeDecoys: 3, holeDarken: 0.55 } },
			},
		},
		tier: Tier.Professional,
	},
	{
		account: IMAGE_TRAFFIC.address,
		settings: {
			...base,
			captchaType: "image",
			imageMaxRounds: 4,
			imageThreshold: 0.6,
			trafficFilter: {
				vpn: { action: "challenge", solvedImagesCount: 5, padBytes: 16 },
			},
		},
		tier: Tier.Enterprise,
	},
	{
		account: PUZZLE_PLAIN.address,
		settings: { ...base, captchaType: "puzzle" },
		tier: Tier.Free,
	},
	{
		account: IMAGE_TIMEOUT.address,
		settings: {
			...base,
			captchaType: "image",
			captchaTimeouts: { image: { solutionTimeout: 45000 } },
		},
		tier: Tier.Free,
	},
	{
		account: ICON_FREE.address,
		settings: { ...base, captchaType: "iconOrder" },
		tier: Tier.Free,
	},
	{
		account: PUZZLE_CROWDED.address,
		settings: {
			...base,
			captchaType: "puzzle",
			puzzle: { decoyCount: 30, pieceScale: { min: 0.3, max: 0.3 } },
		},
		tier: Tier.Free,
	},
	{
		account: PUZZLE_LADDER.address,
		settings: {
			...base,
			captchaType: "puzzle",
			puzzleMaxDifficulty: 1,
			puzzle: { pieceScale: { min: 0.2, max: 0.2 } },
			trafficFilter: {
				vpn: { action: "challenge", puzzleTolerance: 2 },
				proxy: { action: "challenge", puzzleTolerance: 40 },
			},
		},
		tier: Tier.Enterprise,
	},
] as unknown as IUserDataSlim[];
await db.updateClientRecords(records);

const rules: unknown[] = [
	{ type: "restrict", userId: RESTRICTED_USER, captchaType: "image" },
	{ type: "restrict", userId: RULED_USER, powDifficulty: 9 },
	{
		type: "restrict",
		userId: DEFERRED_USER,
		powDifficulty: 11,
		deferToVerify: true,
	},
	{ type: "restrict", headHash: "head-ruled", powDifficulty: 13 },
	{
		type: "restrict",
		userId: IMAGE_RULED_USER,
		solvedImagesCount: 3,
		unsolvedImagesCount: 2,
	},
	{
		type: "restrict",
		userId: IMAGE_DEFERRED_USER,
		solvedImagesCount: 5,
		unsolvedImagesCount: 1,
		deferToVerify: true,
	},
	{ type: "block", ip: "203.0.113.66", description: "a hard block" },
];
await db
	.getUserAccessRulesStorage()
	.insertRules(
		rules.map(
			(rule) => ({ rule: accessRuleInput.parse(rule) }) as AccessRuleEntry,
		),
	);

const seedSession = async (
	sessionId: string,
	extra: Partial<Session> = {},
): Promise<Session> => {
	const session = {
		sessionId,
		createdAt: new Date(Date.now() - 10000),
		token: `token-${sessionId}`,
		score: 0.3,
		threshold: 0.5,
		scoreComponents: { baseScore: 0.25 },
		ipAddress: getCompositeIpAddress("203.0.113.7"),
		captchaType: CaptchaType.pow,
		webView: false,
		iFrame: false,
		decryptedHeadHash: `head-${sessionId}`,
		siteKey: FRICTIONLESS.address,
		...extra,
	} as Session;
	await db.storeSessionRecord(session);
	return session;
};
const queue = new RedisWriteQueue(db.getRedisConnection(), env.logger);
const cached = await seedSession("s-pow", {
	userSitekeyIpHash: "hash-pow",
} as Partial<Session>);
await queue.cacheSession("s-pow", cached as unknown as Record<string, unknown>);
await queue.cacheSessionByHash("hash-pow", "s-pow");
await seedSession("s-image", { captchaType: CaptchaType.image });
await seedSession("s-other-site", { siteKey: POW.address });
await seedSession("s-no-site", { siteKey: undefined } as Partial<Session>);
await seedSession("s-difficult", { powDifficulty: 12 } as Partial<Session>);
await seedSession("s-ruled", { decryptedHeadHash: "head-ruled" });
await seedSession("s-escalation");
await queue.cacheSessionEscalation("s-origin-gone", "s-escalation");
await seedSession("s-escalation-image", { captchaType: CaptchaType.image });
await queue.cacheSessionEscalation("s-origin-gone-2", "s-escalation-image");
await seedSession("s-simd", { bundleId: "bundle-a" } as Partial<Session>);
await seedSession("s-simd-unsupported", {
	bundleId: "bundle-a",
} as Partial<Session>);
await seedSession("s-simd-gone", {
	bundleId: "bundle-gone",
} as Partial<Session>);
await seedSession("s-simd-garbage", {
	bundleId: "bundle-a",
} as Partial<Session>);
await seedSession("s-simd-extreme", {
	bundleId: "bundle-a",
} as Partial<Session>);
const viaCache = await seedSession("s-simd-cached");
await queue.cacheSession("s-simd-cached", {
	...(viaCache as unknown as Record<string, unknown>),
	bundleId: "bundle-a",
});
await seedSession("s-no-origin");
await seedSession("s-icon", {
	captchaType: CaptchaType.iconOrder,
	siteKey: ICON_FRICTIONLESS.address,
	iconOrderTolerance: 0.9,
	iconOrder: { decoyCount: 2 },
} as Partial<Session>);
await seedSession("s-icon-plain", {
	captchaType: CaptchaType.iconOrder,
	siteKey: ICON_FRICTIONLESS.address,
	bundleId: "bundle-a",
} as Partial<Session>);
await seedSession("s-icon-on-pow-site", { captchaType: CaptchaType.iconOrder });
await seedSession("s-audio-image", {
	captchaType: CaptchaType.image,
	siteKey: AUDIO.address,
});
await seedSession("s-audio-icon", {
	captchaType: CaptchaType.iconOrder,
	siteKey: AUDIO.address,
});
await seedSession("s-audio-pow", {
	captchaType: CaptchaType.pow,
	siteKey: AUDIO.address,
});
await seedSession("s-audio-traffic", {
	captchaType: CaptchaType.image,
	siteKey: AUDIO_TRAFFIC.address,
});
const puzzleSession = {
	captchaType: CaptchaType.puzzle,
	siteKey: PUZZLE_FRICTIONLESS.address,
	puzzleTolerance: 11,
	puzzle: {
		decoyCount: 7,
		holeDarken: 0.8,
		pieceScale: { min: 0.25, max: 0.25 },
	},
	puzzleLevel: 2,
} as Partial<Session>;
await seedSession("s-puzzle", puzzleSession);
// Escalations lighter than the site (fewer decoys, a looser tolerance) and heavier (more decoys
// and lookalikes, a tighter tolerance): each source's hardest setting is served.
await seedSession("s-floor-light", {
	captchaType: CaptchaType.puzzle,
	siteKey: PUZZLE_FLOOR.address,
	puzzleTolerance: 13,
	puzzle: { decoyCount: 4 },
} as Partial<Session>);
const floorLadder = {
	captchaType: CaptchaType.puzzle,
	siteKey: PUZZLE_FLOOR.address,
	puzzleTolerance: 7,
	puzzle: { decoyCount: 20, lookalikeDecoys: 2 },
} as Partial<Session>;
for (const sessionId of ["s-floor-ladder", "s-floor-ladder-vpn", "s-floor-ladder-board"]) await seedSession(sessionId, floorLadder);
const floorPlain = { captchaType: CaptchaType.puzzle, siteKey: PUZZLE_FLOOR.address } as Partial<Session>;
for (const sessionId of ["s-floor-plain", "s-floor-vpn", "s-floor-touch", "s-floor-board"]) await seedSession(sessionId, floorPlain);
await seedSession("s-puzzle-vpn", puzzleSession);
const touchSession = {
	captchaType: CaptchaType.puzzle,
	siteKey: PUZZLE_FRICTIONLESS.address,
	puzzleTolerance: 5,
	puzzle: { pieceScale: { min: 0.1, max: 0.1 } },
} as Partial<Session>;
await seedSession("s-puzzle-tunnelled", {
	...touchSession,
	tcpMss: 1400,
} as Partial<Session>);
await seedSession("s-puzzle-wifi", {
	...touchSession,
	tcpMss: 1460,
} as Partial<Session>);
await seedSession("s-puzzle-webview", { ...touchSession, webView: true });
await seedSession("s-image-rounds", {
	captchaType: CaptchaType.image,
	solvedImagesCount: 4,
} as Partial<Session>);
await seedSession("s-image-simd", {
	captchaType: CaptchaType.image,
	bundleId: "bundle-a",
} as Partial<Session>);
// Keys out of the schema's order, which the stored records must put back.
const FINGERPRINT_SUMMARY = {
	disclosed: { localStorage: true, timezone: "Europe/Berlin", architecture: 64 },
	hardwareConcurrency: 8,
	groupHash: "group-1",
	root: "root-1",
	colorDepth: 24,
};
await seedSession("s-fingerprint", {
	fingerprintSummary: FINGERPRINT_SUMMARY,
} as unknown as Partial<Session>);
await seedSession("s-puzzle-fingerprint", {
	captchaType: CaptchaType.puzzle,
	siteKey: PUZZLE_FRICTIONLESS.address,
	fingerprintSummary: FINGERPRINT_SUMMARY,
} as unknown as Partial<Session>);
await seedSession("s-puzzle-solve-touch", {
	...touchSession,
	solveDevice: { deviceCapability: "mobile", touchEventCount: 14 },
} as unknown as Partial<Session>);
await seedSession("s-image-switch", {
	captchaType: CaptchaType.image,
	siteKey: PUZZLE_FRICTIONLESS.address,
	reason: "PUZZLE_USER_SWITCH",
	refreshCount: 1,
} as unknown as Partial<Session>);
await seedSession("s-image-switch-spent", {
	captchaType: CaptchaType.image,
	siteKey: PUZZLE_FRICTIONLESS.address,
	reason: "PUZZLE_USER_SWITCH",
	refreshCount: 2,
} as unknown as Partial<Session>);

// Captchas of one kind differ only in their salt, so in an answer they differ only in their
// ids: which ones a request draws is random on both sides, but how many of each kind, and
// everything served about them, is not.
const ITEMS = Array.from({ length: 9 }, (_, index) => ({
	hash: `0x${(index + 1).toString(16).padStart(64, "0")}`,
	data: `https://cdn.example.com/img/${index}.jpg`,
	type: "image",
}));
const captcha = (index: number, target: string, solved: boolean) => ({
	salt: `0x${index.toString(16).padStart(32, "0")}`,
	items: ITEMS,
	target,
	...(solved && { solution: [1, 4] }),
});
const storeDataset = async (
	captchas: ReturnType<typeof captcha>[],
): Promise<string> => {
	const dataset = await buildDataset(
		parseCaptchaDataset({ format: "SelectAll", captchas } as unknown as JSON),
	);
	await db.storeDataset(dataset);
	return dataset.datasetId as string;
};
const DATASET = await storeDataset([
	...Array.from({ length: 6 }, (_, index) => captcha(index, "dog", true)),
	...Array.from({ length: 3 }, (_, index) => captcha(10 + index, "cat", false)),
]);
const UNTRANSLATED_DATASET = await storeDataset([
	...Array.from({ length: 2 }, (_, index) =>
		captcha(20 + index, "unicorn-x", true),
	),
	captcha(30, "unicorn-x", false),
]);
env.datasetId = DATASET;
await db.updateClientRecords([
	{
		account: IMAGE_SITE_DATASET.address,
		settings: { ...base, captchaType: "image", datasetId: UNTRANSLATED_DATASET },
		tier: Tier.Free,
	},
	{
		account: IMAGE_ABSENT_DATASET.address,
		settings: {
			...base,
			captchaType: "image",
			datasetId: `0x${"cd".repeat(32)}`,
		},
		tier: Tier.Free,
	},
] as unknown as IUserDataSlim[]);
await seedSession("s-audio-off", {
	captchaType: CaptchaType.image,
	siteKey: FRICTIONLESS.address,
});

const database = await dumpDatabase(DATABASE);
const redis = await dumpRedisHashes();
const client = await db.getRedisConnection().getClient();
const dumpCache = async (): Promise<Json[]> => {
	const out: Json[] = [];
	for (const key of (await client.keys("cache:session:*")).sort())
		out.push({ key, raw: (await client.get(key)) ?? null });
	return out;
};
const cache = await dumpCache();

const path = "/v1/prosopo/provider/client/captcha/pow";
const iconPath = "/v1/prosopo/provider/client/captcha/icon-order";
const audioPath = "/v1/prosopo/provider/client/captcha/audio";
const puzzlePath = "/v1/prosopo/provider/client/captcha/puzzle";
const imagePath = "/v1/prosopo/provider/client/captcha/image";
const json: [string, string] = ["Content-Type", "application/json"];
const origin: [string, string] = ["Origin", "https://example.com"];
const browser: [string, string] = [
	"User-Agent",
	"Mozilla/5.0 (X11; Linux x86_64; rv:128.0) Gecko/20100101 Firefox/128.0",
];
const from = (ip: string): [string, string] => ["X-Forwarded-For", ip];
const iphone: [string, string] = [
	"User-Agent",
	"Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148",
];
const androidHints: [string, string][] = [
	["User-Agent", "Mozilla/5.0 (Linux; Android 14) Chrome/119 Safari/537.36"],
	["Sec-CH-UA-Mobile", "?1"],
];
type Ask = {
	dapp: string;
	user?: string;
	sessionId?: string;
	simdReadings?: string;
	datasetId?: string;
};
// The client routes' header check wants a valid account in both headers; a case about an
// invalid body value keeps a valid one there, so it reaches the handler.
const isAddress = (text: string): boolean => text.length > 40;
const account = (dapp: string, user: string): [string, string][] => [
	["Prosopo-Site-Key", isAddress(dapp) ? dapp : POW.address],
	["Prosopo-User", isAddress(user) ? user : USER],
];
const pow = (
	ask: Ask,
	headers: [string, string][] = [origin, browser, from("203.0.113.7")],
	at = path,
): Step & { padded?: boolean } => ({
	method: "POST",
	path: at,
	headers: [json, ...account(ask.dapp, ask.user ?? USER), ...headers],
	body: JSON.stringify({
		user: ask.user ?? USER,
		dapp: ask.dapp,
		...(ask.sessionId && { sessionId: ask.sessionId }),
		...(ask.simdReadings && { simdReadings: ask.simdReadings }),
		...(ask.datasetId && { datasetId: ask.datasetId }),
	}),
});
const steps: (Step & { padded?: boolean; varies?: boolean })[] = [
	pow({ dapp: POW.address }),
	pow({ dapp: DIFFICULT.address }),
	pow({ dapp: ZERO.address }),
	pow({ dapp: POW.address }, [
		origin,
		browser,
		from("203.0.113.7"),
		["Cookie", "a=1"],
		["Cookie", "b=2"],
		["Set-Cookie", "s=1"],
		["Set-Cookie", "s=2"],
		["X-Dup", "1"],
		["X-Dup", "2"],
		["User-Agent", "second"],
	]),
	pow({ dapp: FRICTIONLESS.address }),
	pow({ dapp: IMAGE.address }),
	pow({ dapp: FRICTIONLESS.address, sessionId: "s-pow" }),
	pow({ dapp: FRICTIONLESS.address, sessionId: "s-pow" }),
	pow({ dapp: FRICTIONLESS.address, sessionId: "s-image" }),
	pow({ dapp: FRICTIONLESS.address, sessionId: "s-other-site" }),
	pow({ dapp: FRICTIONLESS.address, sessionId: "s-no-site" }),
	pow({ dapp: FRICTIONLESS.address, sessionId: "s-difficult" }),
	pow({ dapp: FRICTIONLESS.address, sessionId: "s-ruled" }),
	pow({ dapp: FRICTIONLESS.address, sessionId: "s-fingerprint" }),
	pow({ dapp: FRICTIONLESS.address, sessionId: "s-origin-gone" }),
	pow({ dapp: FRICTIONLESS.address, sessionId: "s-origin-gone-2" }),
	pow({ dapp: FRICTIONLESS.address, sessionId: "never-minted" }),
	pow({ dapp: POW.address, user: RESTRICTED_USER }),
	pow({ dapp: POW.address, user: RULED_USER }),
	pow({ dapp: POW.address, user: DEFERRED_USER }),
	pow({ dapp: DIFFICULT.address, user: RULED_USER }),
	{
		...pow({ dapp: TRAFFIC.address }, [origin, browser, from("198.51.100.30")]),
		padded: true,
	},
	pow({ dapp: TRAFFIC.address }, [origin, browser, from("198.51.100.31")]),
	pow({ dapp: TRAFFIC.address }, [origin, browser, from("192.0.2.53")]),
	pow({ dapp: TRAFFIC.address }),
	pow({
		dapp: FRICTIONLESS.address,
		sessionId: "s-simd",
		simdReadings: READINGS,
	}),
	pow({
		dapp: FRICTIONLESS.address,
		sessionId: "s-simd-unsupported",
		simdReadings: OTHER_READINGS,
	}),
	pow({
		dapp: FRICTIONLESS.address,
		sessionId: "s-simd-gone",
		simdReadings: READINGS,
	}),
	pow({
		dapp: FRICTIONLESS.address,
		sessionId: "s-simd-garbage",
		simdReadings: GARBAGE_READINGS,
	}),
	pow({
		dapp: FRICTIONLESS.address,
		sessionId: "s-simd-cached",
		simdReadings: READINGS,
	}),
	pow({
		dapp: FRICTIONLESS.address,
		sessionId: "s-simd-extreme",
		simdReadings: EXTREME_READINGS,
	}),
	pow({ dapp: POW.address, simdReadings: READINGS }),
	pow({ dapp: FRICTIONLESS.address, sessionId: "s-no-origin" }, [
		browser,
		from("203.0.113.7"),
	]),
	pow({ dapp: POW.address }, [browser, from("203.0.113.7")]),
	pow({ dapp: UNREGISTERED.address }),
	pow({ dapp: POW.address, user: "not-an-address" }),
	pow({ dapp: "not-a-site-key" }),
	{
		method: "POST",
		path,
		headers: [json, ...account(POW.address, USER), origin],
		body: JSON.stringify({ dapp: POW.address }),
	},
	{
		method: "POST",
		path,
		headers: [json, ...account(POW.address, USER), origin],
		body: JSON.stringify({ dapp: POW.address, user: USER, sessionId: 7 }),
	},
	pow({ dapp: POW.address }, [origin, browser, from("203.0.113.66")]),
	pow({ dapp: UNREGISTERED.address }, [
		origin,
		browser,
		from("203.0.113.7"),
		["Accept-Language", "es"],
	]),
	pow(
		{ dapp: POW.address },
		[origin, browser, from("203.0.113.7")],
		`${path}/`,
	),
	pow(
		{ dapp: POW.address },
		[origin, browser, from("203.0.113.7")],
		path.toUpperCase(),
	),
	{ method: "GET", path, headers: [json, ...account(POW.address, USER)] },
	{
		method: "POST",
		path,
		headers: [json, origin],
		body: JSON.stringify({ dapp: POW.address, user: USER }),
	},
	{ ...pow({ dapp: ALWAYS_PASS_SITE_KEY }), compare: false },
	pow({ dapp: ICON.address }, undefined, iconPath),
	pow(
		{ dapp: ICON_FRICTIONLESS.address, sessionId: "s-icon" },
		undefined,
		iconPath,
	),
	pow(
		{
			dapp: ICON_FRICTIONLESS.address,
			sessionId: "s-icon-plain",
			simdReadings: READINGS,
		},
		undefined,
		iconPath,
	),
	pow(
		{ dapp: FRICTIONLESS.address, sessionId: "s-icon-on-pow-site" },
		undefined,
		iconPath,
	),
	pow({ dapp: POW.address }, undefined, iconPath),
	{
		...pow(
			{ dapp: ICON_TRAFFIC.address },
			[origin, browser, from("198.51.100.30")],
			iconPath,
		),
		padded: false,
	},
	pow({ dapp: ICON_TRAFFIC.address }, undefined, iconPath),
	pow({ dapp: ICON_FREE.address }, undefined, iconPath),
	pow({ dapp: UNREGISTERED.address }, undefined, iconPath),
	{
		...pow({ dapp: ALWAYS_PASS_SITE_KEY }, undefined, iconPath),
		compare: false,
	},
	pow(
		{ dapp: AUDIO.address, sessionId: "s-audio-image" },
		undefined,
		audioPath,
	),
	pow({ dapp: AUDIO.address, sessionId: "s-audio-icon" }, undefined, audioPath),
	pow({ dapp: AUDIO.address, sessionId: "s-audio-pow" }, undefined, audioPath),
	pow({ dapp: AUDIO.address }, undefined, audioPath),
	pow(
		{ dapp: FRICTIONLESS.address, sessionId: "s-audio-off" },
		undefined,
		audioPath,
	),
	pow(
		{ dapp: AUDIO_TRAFFIC.address, sessionId: "s-audio-traffic" },
		[origin, browser, from("198.51.100.30")],
		audioPath,
	),
	{
		...pow({ dapp: ALWAYS_PASS_SITE_KEY }, undefined, audioPath),
		compare: false,
	},
	pow({ dapp: PUZZLE.address }, undefined, puzzlePath),
	pow(
		{ dapp: PUZZLE.address },
		[origin, iphone, from("203.0.113.7")],
		puzzlePath,
	),
	pow(
		{ dapp: PUZZLE.address },
		[origin, iphone, from("198.51.100.40")],
		puzzlePath,
	),
	pow(
		{ dapp: PUZZLE_FRICTIONLESS.address, sessionId: "s-puzzle" },
		undefined,
		puzzlePath,
	),
	pow(
		{ dapp: PUZZLE_FRICTIONLESS.address, sessionId: "s-puzzle-vpn" },
		[origin, browser, from("198.51.100.30")],
		puzzlePath,
	),
	pow(
		{ dapp: PUZZLE_FRICTIONLESS.address, sessionId: "s-puzzle-tunnelled" },
		[origin, iphone, from("203.0.113.7")],
		puzzlePath,
	),
	pow(
		{ dapp: PUZZLE_FRICTIONLESS.address, sessionId: "s-puzzle-wifi" },
		[origin, iphone, from("203.0.113.7")],
		puzzlePath,
	),
	pow(
		{ dapp: PUZZLE_FRICTIONLESS.address, sessionId: "s-puzzle-webview" },
		[origin, ...androidHints, from("203.0.113.7")],
		puzzlePath,
	),
	pow({ dapp: PUZZLE_FRICTIONLESS.address }, undefined, puzzlePath),
	{
		...pow(
			{ dapp: PUZZLE_TRAFFIC.address },
			[origin, browser, from("198.51.100.30")],
			puzzlePath,
		),
		padded: true,
	},
	pow({ dapp: PUZZLE_TRAFFIC.address }, undefined, puzzlePath),
	pow(
		{ dapp: PUZZLE_FRICTIONLESS.address, sessionId: "s-puzzle-fingerprint" },
		undefined,
		puzzlePath,
	),
	pow(
		{ dapp: PUZZLE_FRICTIONLESS.address, sessionId: "s-puzzle-solve-touch" },
		[origin, browser, from("203.0.113.7")],
		puzzlePath,
	),
	pow(
		{ dapp: PUZZLE.address },
		[origin, browser, from("203.0.113.7"), ["X-Prosopo-Bundle-Version", "3.10.12"]],
		puzzlePath,
	),
	pow(
		{ dapp: PUZZLE.address },
		[origin, iphone, from("198.51.100.40"), ["X-Prosopo-Bundle-Version", "4.0.1"]],
		puzzlePath,
	),
	pow(
		{ dapp: PUZZLE.address },
		[origin, browser, from("203.0.113.7"), ["X-Prosopo-Bundle-Version", "3.10.11"]],
		puzzlePath,
	),
	pow(
		{ dapp: PUZZLE.address },
		[origin, browser, from("203.0.113.7"), ["X-Prosopo-Bundle-Version", "dev"]],
		puzzlePath,
	),
	pow({ dapp: PUZZLE_CROWDED.address }, undefined, puzzlePath),
	pow(
		{ dapp: PUZZLE_CROWDED.address },
		[origin, iphone, from("198.51.100.40")],
		puzzlePath,
	),
	pow(
		{ dapp: PUZZLE_LADDER.address },
		[origin, browser, from("198.51.100.30")],
		puzzlePath,
	),
	pow(
		{ dapp: PUZZLE_LADDER.address },
		[origin, browser, from("198.51.100.31")],
		puzzlePath,
	),
	{
		...pow({ dapp: PUZZLE_PLAIN.address }, undefined, puzzlePath),
		varies: true,
	},
	pow({ dapp: POW.address }, undefined, puzzlePath),
	pow({ dapp: UNREGISTERED.address }, undefined, puzzlePath),
	{
		...pow({ dapp: ALWAYS_PASS_SITE_KEY }, undefined, puzzlePath),
		compare: false,
	},
	pow({ dapp: IMAGE.address }, undefined, imagePath),
	pow(
		{ dapp: IMAGE.address },
		[origin, browser, from("203.0.113.7"), ["Accept-Language", "es"]],
		imagePath,
	),
	pow(
		{ dapp: FRICTIONLESS.address, sessionId: "s-image-rounds" },
		undefined,
		imagePath,
	),
	pow(
		{
			dapp: FRICTIONLESS.address,
			sessionId: "s-image-simd",
			simdReadings: READINGS,
		},
		undefined,
		imagePath,
	),
	pow({ dapp: IMAGE.address, user: IMAGE_RULED_USER }, undefined, imagePath),
	pow({ dapp: IMAGE.address, user: IMAGE_DEFERRED_USER }, undefined, imagePath),
	{
		...pow(
			{ dapp: IMAGE_TRAFFIC.address },
			[origin, browser, from("198.51.100.30")],
			imagePath,
		),
		padded: true,
	},
	pow({ dapp: IMAGE_TRAFFIC.address }, undefined, imagePath),
	pow(
		{ dapp: IMAGE.address, datasetId: UNTRANSLATED_DATASET },
		undefined,
		imagePath,
	),
	pow(
		{ dapp: IMAGE.address, datasetId: `0x${"ab".repeat(32)}` },
		undefined,
		imagePath,
	),
	pow({ dapp: IMAGE.address, datasetId: "nope" }, undefined, imagePath),
	pow({ dapp: IMAGE_SITE_DATASET.address }, undefined, imagePath),
	pow(
		{ dapp: IMAGE_SITE_DATASET.address, datasetId: DATASET },
		undefined,
		imagePath,
	),
	pow({ dapp: IMAGE_ABSENT_DATASET.address }, undefined, imagePath),
	pow(
		{ dapp: POW.address, datasetId: `0x${"ab".repeat(32)}` },
		undefined,
		imagePath,
	),
	pow({ dapp: IMAGE_TIMEOUT.address }, undefined, imagePath),
	pow(
		{ dapp: PUZZLE_FRICTIONLESS.address, sessionId: "s-image-switch" },
		undefined,
		imagePath,
	),
	pow(
		{ dapp: PUZZLE_FRICTIONLESS.address, sessionId: "s-image-switch-spent" },
		undefined,
		imagePath,
	),
	{
		method: "POST",
		path: imagePath,
		headers: [
			json,
			...account(IMAGE.address, USER),
			origin,
			browser,
			from("203.0.113.7"),
		],
		body: JSON.stringify({
			user: USER,
			dapp: IMAGE.address,
			datasetId: [1, 2],
		}),
	},
	pow({ dapp: POW.address }, undefined, imagePath),
	pow({ dapp: UNREGISTERED.address }, undefined, imagePath),
	pow({ dapp: IMAGE.address, user: "not-an-address" }, undefined, imagePath),
	pow({ dapp: IMAGE.address }, [browser, from("203.0.113.7")], imagePath),
	{
		...pow({ dapp: ALWAYS_PASS_SITE_KEY }, undefined, imagePath),
		compare: false,
	},
	pow({ dapp: PUZZLE_FLOOR.address, sessionId: "s-floor-light" }, undefined, puzzlePath),
	pow({ dapp: PUZZLE_FLOOR.address, sessionId: "s-floor-ladder-vpn" }, [origin, browser, from("198.51.100.30")], puzzlePath),
	pow({ dapp: PUZZLE_FLOOR.address, sessionId: "s-floor-ladder" }, undefined, puzzlePath),
	pow({ dapp: PUZZLE_FLOOR.address, sessionId: "s-floor-vpn" }, [origin, browser, from("198.51.100.30")], puzzlePath),
	pow({ dapp: PUZZLE_FLOOR.address, sessionId: "s-floor-plain" }, undefined, puzzlePath),
	pow({ dapp: PUZZLE_FLOOR.address, sessionId: "s-floor-touch" }, [origin, iphone, from("203.0.113.7")], puzzlePath),
	pow({ dapp: PUZZLE_FLOOR.address, sessionId: "s-floor-ladder-board" }, [origin, browser, from("198.51.100.30"), ["X-Prosopo-Bundle-Version", "3.12.9"]], puzzlePath),
	pow({ dapp: PUZZLE_FLOOR.address, sessionId: "s-floor-board" }, [origin, browser, from("203.0.113.7"), ["X-Prosopo-Bundle-Version", "3.12.9"]], puzzlePath),
];

// Each icon-order render's seed, in the order the renders draw them, for the Rust to replay: the
// renderers draw them from `createSeed` (puzzle-assets/src/prng.ts). Audio clips come from a
// buffer the TS fills ahead and on a timer, so which seed a served clip came from is timing and
// cannot be replayed; the audio cases are compared on everything but the clip and its answer.
// The builtin's own exports object: an `import` of it here may be a copy, which patching
// would not reach.
const builtinCrypto = createRequire(import.meta.url)("node:crypto") as {
	randomBytes: (size: number, ...rest: unknown[]) => Buffer;
};
const seeds: string[] = [];
const drawBytes = builtinCrypto.randomBytes;
builtinCrypto.randomBytes = (size: number, ...rest: unknown[]) => {
	const drawn = drawBytes(size, ...rest);
	const stack = new Error().stack ?? "";
	if (stack.includes("createSeed") && stack.includes("renderIconOrder"))
		seeds.push(drawn.toString("hex"));
	return drawn;
};
syncBuiltinESMExports();
const server: Server = await startProviderApi(env, false, 0);
const port = (server.address() as AddressInfo).port;
const exchanges: Json[] = [];
// The image route takes its answer's timestamp, then signs its URLs to expire 300 s after a
// second reading of the clock; the Rust replays both at the first. Sending early in a second
// keeps the two readings in the same second.
const earlyInASecond = async (): Promise<void> => {
	const into = Date.now() % 1000;
	if (into > 200)
		await new Promise((resolve) => setTimeout(resolve, 1000 - into));
};
for (const step of steps) {
	if (step.path === imagePath) await earlyInASecond();
	const bytes = requestBytes(step);
	const sentAt = Date.now();
	const response = await send(port, bytes);
	const text = response.toString("utf8");
	const body = text.slice(text.indexOf("\r\n\r\n") + 4);
	const issuedAt = /"timestamp":"(\d+)"/.exec(body)?.[1];
	exchanges.push({
		request: bytes.toString("base64"),
		response: response.toString("base64"),
		compare: step.compare !== false,
		padded: step.padded === true,
		varies: step.varies === true,
		at: issuedAt === undefined ? sentAt : Number(issuedAt),
	});
}
for (const exchange of exchanges as { response: string; at: number }[]) {
	for (const [, expires] of Buffer.from(exchange.response, "base64")
		.toString("utf8")
		.matchAll(/expires=(\d+)/g)) {
		if (Number(expires) !== Math.floor(exchange.at / 1000) + 300)
			throw new Error(
				`an image URL was signed a second after its answer at ${exchange.at}; run again`,
			);
	}
}
const metrics = (
	await send(port, requestBytes({ method: "GET", path: "/metrics" }))
)
	.toString("utf8")
	.split("\n")
	.filter(
		(line) =>
			line.startsWith("prosopo_captcha_issued") ||
			line.startsWith("prosopo_captcha_issue_errors"),
	)
	.sort();
await settleStores();
const after = await dumpDatabase(DATABASE);
const cacheAfter = await dumpCache();
await client.quit();
await new Promise<void>((resolve) => server.close(() => resolve()));
await ipapi.close();
// resolveIconOrderRenderSettings over the overrides a site, a traffic category and a session
// can give, including the decoy cut, which only changes the background and so is checked here.
const iconOrderOverrides: (Record<string, unknown> | undefined | null)[] = [
	undefined,
	{},
	{ targetCount: 4 },
	{ decoyCount: 9 },
	{ targetCount: 2, decoyCount: 9 },
	{ targetCount: 6, decoyCount: 6 },
	{ targetCount: 12 },
	{ strokeWidth: 0, iconOpacity: 0.5, haloOpacity: null, backgroundClutter: 0 },
	{ targetCount: 0, decoyCount: 0 },
];
const iconOrderSettings: Json[] = [];
for (const site of iconOrderOverrides) {
	for (const other of iconOrderOverrides) {
		iconOrderSettings.push({
			site: site ?? null,
			other: other ?? null,
			resolved: resolveIconOrderRenderSettings(
				site ?? undefined,
				other ?? undefined,
			) as unknown as Json,
		});
	}
}
writeFileSync(
	fileURLToPath(new URL("./icon-order-settings-vectors.json", import.meta.url)),
	`${JSON.stringify(iconOrderSettings, null, "\t")}\n`,
);
const audioOverrides: (Record<string, unknown> | undefined | null)[] = [
	undefined,
	{},
	{ digitCount: 6 },
	{ digitCount: null, noiseSnrDb: 9 },
	{ noiseSnrDb: 0, babbleGain: 0, babbleVoices: 0, reverbMix: 0, gapMs: 0 },
	{ digitCount: 4, gapMs: 200, reverbMix: 0.35 },
];
const audioSettings: Json[] = [];
for (const site of audioOverrides) {
	for (const other of audioOverrides) {
		audioSettings.push({
			site: site ?? null,
			other: other ?? null,
			resolved: resolveAudioRenderSettings(
				(site ?? undefined) as never,
				(other ?? undefined) as never,
			) as unknown as Json,
		});
	}
}
writeFileSync(
	fileURLToPath(new URL("./audio-settings-vectors.json", import.meta.url)),
	`${JSON.stringify(audioSettings, null, "\t")}\n`,
);
writeFileSync(
	fileURLToPath(new URL("./challenge-vectors.json", import.meta.url)),
	`${JSON.stringify({
		database: DATABASE,
		provider: env.pair?.address ?? null,
		datasetId: DATASET,
		variables: {
			...variables,
			PROSOPO_IPAPI_URL: "{{IPAPI_URL}}",
			PROSOPO_DETECTOR_POOL_DIR: "{{POOL_DIR}}",
		},
		ipapi: IPAPI,
		poolFiles,
		decoded,
		seed: database,
		redis,
		cache,
		exchanges,
		metrics,
		seeds,
		after: {
			powcaptchas: after.powcaptchas,
			iconordercaptchas: after.iconordercaptchas,
			audiocaptchas: after.audiocaptchas,
			puzzlecaptchas: after.puzzlecaptchas,
			usercommitments: after.usercommitments,
			sessions: after.sessions,
		},
		cacheAfter,
	})}\n`,
);
console.log(`wrote challenge-vectors.json (${steps.length} requests)`);
process.exit(0);
