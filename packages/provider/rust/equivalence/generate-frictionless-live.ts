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

// Writes frictionless-live-vectors.json: the provider's real app, on a live environment (see
// live-harness.ts), answering `captcha/frictionless` across its branches: the parse, test-key,
// reused-token and unregistered-site answers; sites pinned to each captcha type; access rules
// that block, restrict to each type and allow; a traffic filter; reuse of a session for the
// same user, address and site, and its eviction; a refresh that asks for an image; and every
// rung of the decision ladder (no token, no head hash, a payload that cannot be read, a user
// agent that does not match, a web view, an old payload, an auto-ban score, the puzzle band,
// a score above the threshold, no page URL, and the default PoW), with a honeypot site and the
// language penalty. The detector payloads and SIMD readings are opaque to the provider: the
// decoders are swapped, through a loader hook, for stand-ins that answer from a table the
// generator writes, and the Rust gets the same table. Session ids and puzzle draws are random,
// so the Rust masks and checks them. Run on Node 24 with the live stores up.
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import type { Server } from "node:http";
import { register } from "node:module";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { RedisWriteQueue } from "@prosopo/database";
import { getPair } from "@prosopo/keyring";
import { ALWAYS_PASS_SITE_KEY, type IUserDataSlim, Tier } from "@prosopo/types";
import {
	type AccessRuleEntry,
	accessRuleInput,
	hashBypassKey,
} from "@prosopo/user-access-policy";
import { buildFingerprintProofFromComponents } from "../../../fingerprint/src/proof.js";
import { startProviderApi } from "../../src/api/startProviderApi.js";
import { getCompositeIpAddress } from "../../src/compositeIpAddress.js";
import { hashUserAgent } from "../../src/utils/hashUserAgent.js";
import { hashUserIp } from "../../src/utils/hashUserIp.js";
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
	withMongo,
	settleStores,
} from "./live-harness.js";

if (!process.version.startsWith("v24.")) {
	throw new Error(
		`this generator must run on Node 24 (the production runtime), not ${process.version}`,
	);
}

const STAND_IN = (table: string) =>
	`data:text/javascript,${encodeURIComponent(`export default async (payload) => { const found = globalThis.${table}?.[payload]; if (found === undefined) throw new Error("not a payload the generator made"); return structuredClone(found); };`)}`;
register(
	`data:text/javascript,${encodeURIComponent(`
export async function resolve(specifier, context, next) {
	if (specifier.endsWith("/decodePayload.js")) return { url: ${JSON.stringify(STAND_IN("__PROSOPO_PAYLOADS"))}, shortCircuit: true };
	if (specifier.endsWith("/decodeSimd.js")) return { url: ${JSON.stringify(STAND_IN("__PROSOPO_SIMD"))}, shortCircuit: true };
	if (specifier.endsWith("/decodeBehavior.js")) return { url: ${JSON.stringify(STAND_IN("__PROSOPO_BEHAVIOUR"))}, shortCircuit: true };
	return next(specifier, context);
}`)}`,
);

process.env.NODE_ENV = "production";
process.env.PROSOPO_DECODER_WORKERS = "0";
Reflect.deleteProperty(process.env, "MAINTENANCE_MODE");
const DATABASE = "equivalence_frictionless";

const FRICTIONLESS = getPair("//Alice");
const LADDER = getPair("//Bob");
const WEBVIEW = getPair("//Charlie");
const AUTOBAN = getPair("//Dave");
const PIN_POW = getPair("//Eve");
const PIN_IMAGE = getPair("//PinImage");
const PIN_PUZZLE = getPair("//PinPuzzle");
const PIN_ICON = getPair("//PinIcon");
const TRAFFIC = getPair("//Traffic");
const NO_IMAGE = getPair("//NoImage");
const HONEYPOT = getPair("//Honeypot");
const AUDIO = getPair("//Audio");
const UNREGISTERED = getPair("//Ferdie");
const REFERER_BLOCK = getPair("//RefererBlock");
const REFERER_CHALLENGE = getPair("//RefererChallenge");
const REFERER_OFF = getPair("//RefererOff");
const RISK = getPair("//Risk");
const FREE_ICON = getPair("//FreeIcon");
const TRAFFIC_ICON = getPair("//TrafficIcon");
const SWITCH = getPair("//Switch");
const PIN_PUZZLE_SWITCH = getPair("//PinPuzzleSwitch");
const ICON_USER = getPair("//IconUser").address;
const SEVERITY_USER = getPair("//SeverityUser").address;
const BAN_PUZZLE_USER = getPair("//BanPuzzleUser").address;
const SLOT_USER = getPair("//SlotUser").address;
const RETRY_USER = getPair("//RetryUser").address;
const NEW_USERS = Array.from({ length: 40 }, (_, i) => getPair(`//NewUser${i}`).address);
const REFRESH_USERS = Array.from({ length: 6 }, (_, i) => getPair(`//RefreshUser${i}`).address);
const USER = getPair("//User").address;
const BLOCKED_USER = getPair("//Blocked").address;
const IMAGE_USER = getPair("//ImageUser").address;
const POW_USER = getPair("//PowUser").address;
const PUZZLE_USER = getPair("//PuzzleUser").address;
const SCORE_USER = getPair("//ScoreUser").address;
const ALLOWED_USER = getPair("//AllowedUser").address;
const REUSE_USER = getPair("//ReuseUser").address;
const BOUNDARY_USER = getPair("//BoundaryUser").address;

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
	"198.51.100.40": answer("198.51.100.40", { is_mobile: true }),
	"198.51.100.50": { ...(answer("198.51.100.50") as Record<string, Json>), reputation: { detector_risk: 0.6 } },
	"198.51.100.51": { ...(answer("198.51.100.51") as Record<string, Json>), reputation: { detector_risk: 1.5 } },
};

const poolDir = mkdtempSync(join(tmpdir(), "frictionless-pool-"));
for (const id of ["bundle-a", "bundle-b"]) {
	writeFileSync(join(poolDir, `${id}.js`), `/* detector ${id} */`);
	writeFileSync(
		join(poolDir, `${id}.json`),
		JSON.stringify({
			privateKey: `pk-${id}`,
			innerConfig: `cfg-${id}`,
			payloadLayout: "TFY=",
			keyMap: "km",
		}),
	);
}
const poolFiles: Record<string, string> = {};
for (const name of readdirSync(poolDir))
	poolFiles[name] = readFileSync(join(poolDir, name), "utf8");

const UA =
	"Mozilla/5.0 (X11; Linux x86_64; rv:128.0) Gecko/20100101 Firefox/128.0";
const now = Date.now();
const detected = (extra: Record<string, unknown>): Record<string, unknown> => ({
	score: 0.1,
	timestamp: now,
	providerSelectEntropy: 7,
	userId: USER,
	userAgent: hashUserAgent(UA),
	isWebView: false,
	isIframe: false,
	decryptedHeadHash: "head-ok",
	triggeredDetectors: [],
	shadowDomPenalty: false,
	d: { wd: 0, plugins: 3 },
	...extra,
});
const PAYLOADS: Record<string, Record<string, unknown>> = {
	"tok-clean": detected({}),
	"tok-clean-2": detected({}),
	"tok-clean-3": detected({}),
	"tok-clean-4": detected({}),
	"tok-clean-5": detected({}),
	"tok-clean-6": detected({}),
	"tok-clean-7": detected({}),
	"tok-clean-8": detected({}),
	"tok-clean-9": detected({}),
	"tok-clean-10": detected({}),
	"tok-clean-11": detected({}),
	"tok-clean-12": detected({}),
	"tok-clean-13": detected({}),
	"tok-high": detected({
		score: 0.9,
		triggeredDetectors: [1, 4, 9],
		shadowDomPenalty: true,
	}),
	"tok-band": detected({ score: 0.6 }),
	"tok-at-puzzle": detected({ score: 0.5, userId: BOUNDARY_USER }),
	"tok-at-image": detected({ score: 0.8, userId: BOUNDARY_USER }),
	"tok-at-autoban": detected({ score: 0.9, userId: BOUNDARY_USER }),
	"tok-ladder-pow": detected({ score: 0.3 }),
	"tok-webview": detected({ isWebView: true }),
	"tok-old": detected({ timestamp: now - 20 * 60 * 1000 }),
	"tok-mismatch": detected({ userAgent: "0".repeat(32) }),
	"tok-autoban": detected({ score: 0.95 }),
	"tok-no-score": detected({ score: undefined }),
	"tok-iframe": detected({ isIframe: true, d: { "x.y": 1, ok: true } }),
	"tok-lang": detected({}),
	"tok-mobile": detected({}),
};
for (const value of Object.values(PAYLOADS))
	if (value.score === undefined) Reflect.deleteProperty(value, "score");
const SIMD: Record<string, Record<string, unknown>> = {
	"simd-1": {
		supported: true,
		schema: 1,
		runsPerOp: 3,
		ops: [{ name: "f32x4_div", bestNs: 2.01 }],
		timestamp: 5,
	},
};
const BEHAVIOUR: Record<string, Record<string, unknown>> = {
	"bd-packed": { c1: [1, 2, 3, 4], c2: [1, 2, 3, 4, 5, 6], c3: [], d: "mobile" },
	"bd-named": { collector1: [], collector2: [{ x: 1 }, { x: 2 }], collector3: [], deviceCapability: "desktop" },
	"bd-short": { c2: [1], d: 7 },
};
Object.assign(globalThis, {
	__PROSOPO_PAYLOADS: PAYLOADS,
	__PROSOPO_SIMD: SIMD,
	__PROSOPO_BEHAVIOUR: BEHAVIOUR,
});
const FINGERPRINT_PROOF = JSON.stringify(
	buildFingerprintProofFromComponents({
		colorDepth: { value: 24, duration: 1 },
		cookiesEnabled: { value: true, duration: 1 },
		timezone: { value: "Europe/London", duration: 1 },
		languages: { value: [["en-GB"]], duration: 1 },
		deviceBucket: { value: "b-42", duration: 1 },
		canvas: { value: "data", duration: 1 },
	} as unknown as Parameters<typeof buildFingerprintProofFromComponents>[0]),
);
// A token is single use, so each request gets its own copy of the payload it names.
let minted = 0;
const tok = (template: string): string => {
	const token = `${template}#${minted++}`;
	const found = PAYLOADS[template];
	if (found) PAYLOADS[token] = structuredClone(found);
	return token;
};
const tokFor = (template: string, user: string): string => {
	const token = tok(template);
	const found = PAYLOADS[token];
	if (found) found.userId = user;
	return token;
};

await resetStores(DATABASE);
const ipapi = await fakeIpapi(IPAPI);
const variables = liveVariables(DATABASE, ipapi.url, {
	PROSOPO_DETECTOR_POOL_DIR: poolDir,
	PROSOPO_DECODER_WORKERS: "0",
	L_RULES: JSON.stringify({ en: 0.05, "en-GB": 0.1 }),
	DNS_EVENT_SUBZONE: "dns.example",
	DNS_EVENT_HMAC_SECRET: "dns-secret",
});
process.env.PROSOPO_DETECTOR_POOL_DIR = poolDir;
const env = await liveEnvironment(variables);
const db = env.getDb();
const base = {
	domains: ["example.com"],
	verifiedTimeout: 600000,
	solutionTimeout: 600000,
};
await db.updateClientRecords([
	{
		account: FRICTIONLESS.address,
		settings: { ...base, captchaType: "frictionless" },
		tier: Tier.Professional,
	},
	{
		account: LADDER.address,
		settings: {
			...base,
			captchaType: "frictionless",
			frictionlessThreshold: {
				frictionlessPuzzleThreshold: 0.5,
				frictionlessImageThreshold: 0.8,
			},
			imageMaxRounds: 6,
		},
		tier: Tier.Professional,
	},
	{
		account: WEBVIEW.address,
		settings: { ...base, captchaType: "frictionless", disallowWebView: true },
		tier: Tier.Professional,
	},
	{
		account: AUTOBAN.address,
		settings: {
			...base,
			captchaType: "frictionless",
			autoBanScoreThreshold: 0.9,
		},
		tier: Tier.Professional,
	},
	{
		account: PIN_POW.address,
		settings: { ...base, captchaType: "pow" },
		tier: Tier.Free,
	},
	{
		account: PIN_IMAGE.address,
		settings: { ...base, captchaType: "image", imageMaxRounds: 3 },
		tier: Tier.Free,
	},
	{
		account: PIN_PUZZLE.address,
		settings: { ...base, captchaType: "puzzle" },
		tier: Tier.Free,
	},
	{
		account: PIN_ICON.address,
		settings: {
			...base,
			captchaType: "iconOrder",
			captchaTypeFeatureFlags: { iconOrder: true },
		},
		tier: Tier.Free,
	},
	{
		account: TRAFFIC.address,
		settings: {
			...base,
			captchaType: "frictionless",
			trafficFilter: {
				vpn: {
					action: "challenge",
					captchaType: "image",
					solvedImagesCount: 4,
				},
			},
		},
		tier: Tier.Enterprise,
	},
	{
		account: NO_IMAGE.address,
		settings: {
			...base,
			captchaType: "frictionless",
			frictionlessTypes: { image: false, puzzle: true },
			widgetFeatureFlags: { puzzleImageSwitch: true },
		},
		tier: Tier.Professional,
	},
	{
		account: HONEYPOT.address,
		settings: {
			...base,
			captchaType: "frictionless",
			honeypot: {
				enabled: true,
				question: "what is two plus two",
				encodingType: "morse",
			},
		},
		tier: Tier.Professional,
	},
	{
		account: REFERER_BLOCK.address,
		settings: { ...base, captchaType: "frictionless", detectionRuleActions: { protectChallengeReferer: "deny" } },
		tier: Tier.Professional,
	},
	{
		account: REFERER_CHALLENGE.address,
		settings: { ...base, captchaType: "frictionless", detectionRuleActions: { protectChallengeReferer: "challenge" } },
		tier: Tier.Professional,
	},
	{
		account: REFERER_OFF.address,
		settings: { ...base, captchaType: "frictionless", detectionRuleActions: { protectChallengeReferer: "off" } },
		tier: Tier.Professional,
	},
	{
		account: RISK.address,
		settings: { ...base, captchaType: "frictionless", ipDetectorRiskWeight: 0.5 },
		tier: Tier.Professional,
	},
	{
		account: FREE_ICON.address,
		settings: { ...base, captchaType: "frictionless", frictionlessTypes: { image: false, puzzle: false, iconOrder: true } },
		tier: Tier.Free,
	},
	{
		account: TRAFFIC_ICON.address,
		settings: {
			...base,
			captchaType: "frictionless",
			captchaTypeFeatureFlags: { iconOrder: true },
			trafficFilter: { vpn: { action: "challenge", captchaType: "iconOrder" } },
		},
		tier: Tier.Enterprise,
	},
	{
		account: SWITCH.address,
		settings: {
			...base,
			captchaType: "frictionless",
			frictionlessTypes: { image: true, puzzle: true },
			widgetFeatureFlags: { puzzleImageSwitch: true },
		},
		tier: Tier.Professional,
	},
	{
		account: PIN_PUZZLE_SWITCH.address,
		settings: { ...base, captchaType: "puzzle", widgetFeatureFlags: { puzzleImageSwitch: true } },
		tier: Tier.Professional,
	},
	{
		account: AUDIO.address,
		settings: {
			...base,
			captchaType: "frictionless",
			audioAccessibilityEnabled: true,
			captchaTypeFeatureFlags: { audio: true },
		},
		tier: Tier.Professional,
	},
] as unknown as IUserDataSlim[]);
const rules: unknown[] = [
	{ type: "block", userId: BLOCKED_USER },
	{
		type: "restrict",
		userId: IMAGE_USER,
		captchaType: "image",
		solvedImagesCount: 3,
	},
	{ type: "restrict", userId: POW_USER, captchaType: "pow" },
	{
		type: "restrict",
		userId: PUZZLE_USER,
		captchaType: "puzzle",
		solvedImagesCount: 7,
	},
	{ type: "restrict", userId: SCORE_USER, frictionlessScore: 0.5 },
	{ type: "allow", userId: ALLOWED_USER },
	{ type: "restrict", userId: ICON_USER, captchaType: "iconOrder" },
	{ type: "restrict", userId: SEVERITY_USER, captchaType: "puzzle", severity: 3, solvedImagesCount: 9 },
	{ type: "restrict", userId: BAN_PUZZLE_USER, captchaType: "puzzle", frictionlessScore: 0.95 },
	{ type: "allow", bypassKeyHash: hashBypassKey("bypass-key-1") },
];
await db
	.getUserAccessRulesStorage()
	.insertRules(
		rules.map(
			(rule) => ({ rule: accessRuleInput.parse(rule) }) as AccessRuleEntry,
		),
	);
const queue = new RedisWriteQueue(db.getRedisConnection(), env.logger);
await db.storeSessionRecord({
	sessionId: "s-used-token",
	createdAt: new Date(now - 10000),
	token: "tok-used",
	score: 0.1,
	threshold: 0.5,
	scoreComponents: { baseScore: 0.1 },
	ipAddress: { lower: 1n, type: "v4" },
	captchaType: "pow",
	webView: false,
	iFrame: false,
	decryptedHeadHash: "",
} as never);
await db.storeSessionRecord({
	sessionId: "s-refreshed-puzzle",
	createdAt: new Date(now - 30000),
	token: "tok-refreshed",
	score: 0.1,
	threshold: 0.5,
	scoreComponents: { baseScore: 0.1 },
	ipAddress: { lower: 1n, type: "v4" },
	captchaType: "puzzle",
	webView: false,
	iFrame: false,
	decryptedHeadHash: "",
	siteKey: NO_IMAGE.address,
	refreshCount: 1,
} as never);
for (const [index, [replacedType, reason, refreshCount, dapp]] of (
	[
		["puzzle", undefined, 0, SWITCH.address],
		["image", "PUZZLE_USER_SWITCH", 1, SWITCH.address],
		["image", "PUZZLE_USER_SWITCH", 1, SWITCH.address],
		["puzzle", undefined, 2, PIN_PUZZLE.address],
		["puzzle", undefined, 2, PIN_PUZZLE_SWITCH.address],
		["puzzle", undefined, 0, FRICTIONLESS.address],
	] as [string, string | undefined, number, string][]
).entries()) {
	const user = REFRESH_USERS[index] as string;
	await db.storeSessionRecord({
		sessionId: `s-refresh-${index}`,
		createdAt: new Date(now - 30000),
		token: `tok-refresh-seed-${index}`,
		score: 0.1,
		threshold: 0.5,
		scoreComponents: { baseScore: 0.1 },
		ipAddress: getCompositeIpAddress("203.0.113.7"),
		captchaType: replacedType,
		webView: false,
		iFrame: false,
		decryptedHeadHash: "",
		siteKey: dapp,
		userSitekeyIpHash: hashUserIp(user, "203.0.113.7", index === 5 ? SWITCH.address : dapp),
		refreshCount,
		deleted: true,
		...(reason && { reason }),
	} as never);
}
for (const [challenge, ja4, status] of [
	["retry-ok", "ja4", "Disapproved"],
	["retry-other-ja4", "t13d0000_000000000000_000000000000", "Disapproved"],
	["retry-approved", "ja4", "Approved"],
] as const) {
	await db.storePuzzleCaptchaRecord({
		challenge,
		components: { userAccount: RETRY_USER, dappAccount: FRICTIONLESS.address, requestedAtTimestamp: now - 60000 },
		providerSignature: "0x00",
		ipAddress: getCompositeIpAddress("203.0.113.7"),
		headers: { "user-agent": UA },
		ja4,
		targetX: 10,
		targetY: 20,
		originX: 0,
		originY: 0,
		tolerance: 12,
	} as never);
	await withMongo((mongo) =>
		mongo
			.db(DATABASE)
			.collection("puzzlecaptchas")
			.updateOne(
				{ challenge },
				{ $set: { userSubmitted: true, result: { status }, behavioralDataPacked: { c1: [], c2: [[1, 2, 3]], c3: [], c4: [], d: "mobile" } } },
			),
	);
}

const seedClient = await db.getRedisConnection().getClient();
const seedStrings: Json[] = [];
for (const key of (await seedClient.keys("*")).sort())
	if ((await seedClient.type(key)) === "string")
		seedStrings.push({ key, raw: (await seedClient.get(key)) ?? null });
const seed = await dumpDatabase(DATABASE);
const redis = await dumpRedisHashes();

const server: Server = await startProviderApi(env, false, 0);
const port = (server.address() as AddressInfo).port;
type Ask = {
	dapp: string;
	user?: string;
	token?: string;
	headHash?: string;
	// A detector session template: each request gets a binding of its own to the template's
	// bundle, made for the address the request comes from unless `boundTo` names another.
	detector?: "det-a" | "det-b" | "det-gone";
	boundTo?: string;
	// A detector session id sent as is, bound or not by the run itself.
	detectorId?: string;
	currentUrl?: string | null;
	ip?: string;
	language?: string;
	extra?: Record<string, unknown>;
	userAgent?: string;
	referer?: string;
};
const TEMPLATE_BUNDLES = { "det-a": "bundle-a", "det-b": "bundle-b", "det-gone": "bundle-missing" } as const;
const bindings: [string, string, string][] = [];
const detectorSessionFor = (ask: Ask): string | undefined => {
	if (ask.detectorId) return ask.detectorId;
	if (!ask.detector) return undefined;
	const id = `${ask.detector}-${bindings.length}`;
	bindings.push([id, TEMPLATE_BUNDLES[ask.detector], ask.boundTo ?? ask.ip ?? "203.0.113.7"]);
	return id;
};
const frictionless = (ask: Ask): Step => {
	const user = ask.user ?? USER;
	const detectorSessionId = detectorSessionFor(ask);
	return {
		method: "POST",
		path: "/v1/prosopo/provider/client/captcha/frictionless",
		headers: [
			["Content-Type", "application/json"],
			["Origin", "https://example.com"],
			[
				"Prosopo-Site-Key",
				ask.dapp.length > 40 ? ask.dapp : FRICTIONLESS.address,
			],
			["Prosopo-User", user],
			["User-Agent", ask.userAgent ?? UA],
			["X-Forwarded-For", ask.ip ?? "203.0.113.7"],
			...(ask.language
				? ([["Accept-Language", ask.language]] as [string, string][])
				: []),
			...(ask.referer ? ([["Referer", ask.referer]] as [string, string][]) : []),
		],
		body: JSON.stringify({
			dapp: ask.dapp,
			user,
			token: ask.token ?? "",
			headHash: ask.headHash ?? (ask.token ? "head" : ""),
			...(detectorSessionId && { detectorSessionId }),
			...(ask.currentUrl !== null && {
				currentUrl: ask.currentUrl ?? "https://example.com/checkout?secret=1#x",
			}),
			...ask.extra,
		}),
	};
};
const users = Array.from(
	{ length: 40 },
	(_, i) => getPair(`//Frictionless${i}`).address,
);
let next = 0;
const fresh = (): string => users[next++] as string;
const steps: Step[] = [
	{
		...frictionless({ dapp: FRICTIONLESS.address }),
		body: JSON.stringify({ dapp: FRICTIONLESS.address }),
	},
	frictionless({ dapp: ALWAYS_PASS_SITE_KEY, user: fresh() }),
	frictionless({
		dapp: UNREGISTERED.address,
		user: fresh(),
		token: tok("tok-clean"),
		detector: "det-a",
	}),
	frictionless({
		dapp: FRICTIONLESS.address,
		user: fresh(),
		token: "tok-used",
		detector: "det-a",
	}),
	frictionless({ dapp: FRICTIONLESS.address, user: fresh() }),
	frictionless({
		dapp: FRICTIONLESS.address,
		user: fresh(),
		token: tok("tok-clean-2"),
		headHash: "",
	}),
	frictionless({
		dapp: FRICTIONLESS.address,
		user: fresh(),
		token: tok("tok-clean-3"),
	}),
	frictionless({
		dapp: FRICTIONLESS.address,
		user: fresh(),
		token: tok("tok-clean-4"),
		detector: "det-gone",
	}),
	frictionless({
		dapp: FRICTIONLESS.address,
		user: fresh(),
		token: tok("tok-unknown"),
		detector: "det-a",
	}),
	frictionless({
		dapp: FRICTIONLESS.address,
		user: fresh(),
		token: tok("tok-no-score"),
		detector: "det-a",
	}),
	frictionless({
		dapp: FRICTIONLESS.address,
		user: USER,
		token: tok("tok-clean-5"),
		detector: "det-a",
	}),
	frictionless({
		dapp: FRICTIONLESS.address,
		user: USER,
		token: tok("tok-mismatch"),
		detector: "det-b",
		ip: "198.51.100.40",
	}),
	frictionless({
		dapp: WEBVIEW.address,
		user: USER,
		token: tok("tok-webview"),
		detector: "det-a",
	}),
	frictionless({
		dapp: FRICTIONLESS.address,
		user: USER,
		token: tok("tok-old"),
		detector: "det-a",
		ip: "192.0.2.1",
	}),
	frictionless({
		dapp: AUTOBAN.address,
		user: USER,
		token: tok("tok-autoban"),
		detector: "det-a",
	}),
	frictionless({
		dapp: LADDER.address,
		user: USER,
		token: tok("tok-band"),
		detector: "det-a",
	}),
	frictionless({
		dapp: LADDER.address,
		user: USER,
		token: tok("tok-ladder-pow"),
		detector: "det-a",
		ip: "192.0.2.2",
	}),
	frictionless({
		dapp: FRICTIONLESS.address,
		user: USER,
		token: tok("tok-high"),
		detector: "det-a",
		ip: "192.0.2.3",
	}),
	frictionless({
		dapp: FRICTIONLESS.address,
		user: USER,
		token: tok("tok-clean-6"),
		detector: "det-a",
		currentUrl: null,
		ip: "192.0.2.4",
	}),
	frictionless({
		dapp: FRICTIONLESS.address,
		user: USER,
		token: tok("tok-iframe"),
		detector: "det-a",
		ip: "192.0.2.5",
		extra: {
			simdReadings: "simd-1",
			iframeUrl: "https://widget.example.com/x?y",
			clientSessionId: "client-1",
			mode: "invisible",
		},
	}),
	frictionless({
		dapp: FRICTIONLESS.address,
		user: USER,
		token: tok("tok-lang"),
		detector: "det-a",
		ip: "192.0.2.6",
		language: "en-GB,en;q=0.9",
	}),
	frictionless({
		dapp: FRICTIONLESS.address,
		user: USER,
		token: tok("tok-clean-7"),
		detector: "det-a",
		ip: "192.0.2.7",
		language: "constructor",
	}),
	frictionless({ dapp: PIN_POW.address, user: fresh(), detector: "det-a" }),
	frictionless({ dapp: PIN_IMAGE.address, user: fresh() }),
	frictionless({ dapp: PIN_PUZZLE.address, user: fresh() }),
	frictionless({ dapp: PIN_ICON.address, user: fresh() }),
	frictionless({
		dapp: FRICTIONLESS.address,
		user: BLOCKED_USER,
		token: tok("tok-clean-8"),
		detector: "det-a",
	}),
	frictionless({
		dapp: FRICTIONLESS.address,
		user: IMAGE_USER,
		token: tok("tok-clean-9"),
		detector: "det-a",
	}),
	frictionless({
		dapp: FRICTIONLESS.address,
		user: POW_USER,
		token: tok("tok-clean-10"),
		detector: "det-a",
	}),
	frictionless({
		dapp: FRICTIONLESS.address,
		user: PUZZLE_USER,
		token: tok("tok-clean-11"),
		detector: "det-a",
	}),
	frictionless({
		dapp: AUTOBAN.address,
		user: SCORE_USER,
		token: tok("tok-band"),
		detector: "det-a",
	}),
	frictionless({
		dapp: FRICTIONLESS.address,
		user: ALLOWED_USER,
		token: tok("tok-clean-12"),
		detector: "det-a",
	}),
	frictionless({
		dapp: TRAFFIC.address,
		user: fresh(),
		token: tok("tok-clean-13"),
		detector: "det-a",
		ip: "198.51.100.30",
	}),
	frictionless({
		dapp: HONEYPOT.address,
		user: fresh(),
		token: tok("tok-high"),
		detector: "det-a",
	}),
	frictionless({
		dapp: AUDIO.address,
		user: fresh(),
		token: tok("tok-high"),
		detector: "det-a",
	}),
	frictionless({
		dapp: FRICTIONLESS.address,
		user: REUSE_USER,
		token: "tok-reuse-1",
	}),
	frictionless({
		dapp: FRICTIONLESS.address,
		user: REUSE_USER,
		token: "tok-reuse-2",
	}),
	frictionless({
		dapp: FRICTIONLESS.address,
		user: REUSE_USER,
		token: "tok-reuse-3",
		detector: "det-b",
	}),
	frictionless({
		dapp: NO_IMAGE.address,
		user: fresh(),
		token: tok("tok-high"),
		detector: "det-a",
		extra: { refreshOf: "s-refreshed-puzzle", switchToImage: true },
	}),
	frictionless({
		dapp: NO_IMAGE.address,
		user: fresh(),
		token: tok("tok-band"),
		detector: "det-a",
		ip: "198.51.100.40",
	}),
	frictionless({
		dapp: LADDER.address,
		user: BOUNDARY_USER,
		token: tok("tok-at-puzzle"),
		detector: "det-a",
		ip: "192.0.2.20",
	}),
	frictionless({
		dapp: LADDER.address,
		user: BOUNDARY_USER,
		token: tok("tok-at-image"),
		detector: "det-a",
		ip: "192.0.2.21",
	}),
	frictionless({
		dapp: AUTOBAN.address,
		user: BOUNDARY_USER,
		token: tok("tok-at-autoban"),
		detector: "det-a",
		ip: "192.0.2.22",
	}),
	frictionless({
		dapp: FRICTIONLESS.address,
		user: NEW_USERS[0],
		token: tokFor("tok-clean", NEW_USERS[0] as string),
		detector: "det-a",
		ip: "192.0.2.30",
		referer: "https://protect.example/api/protect/challenge?r=1",
	}),
	frictionless({ dapp: REFERER_BLOCK.address, user: NEW_USERS[1], token: tokFor("tok-clean", NEW_USERS[1] as string), detector: "det-a", referer: "https://protect.example/api/protect/challenge?r=1" }),
	frictionless({ dapp: REFERER_CHALLENGE.address, user: NEW_USERS[2], token: tokFor("tok-clean", NEW_USERS[2] as string), detector: "det-a", referer: "https://protect.example/api/protect/challenge?r=1" }),
	frictionless({ dapp: REFERER_OFF.address, user: NEW_USERS[3], token: tokFor("tok-clean", NEW_USERS[3] as string), detector: "det-a", referer: "https://protect.example/api/protect/challenge?r=1" }),
	frictionless({ dapp: REFERER_BLOCK.address, user: NEW_USERS[4], token: tokFor("tok-clean", NEW_USERS[4] as string), detector: "det-a", referer: "https://protect.example/api/protect/challenge/step" }),
	frictionless({ dapp: REFERER_BLOCK.address, user: NEW_USERS[5], token: tokFor("tok-clean", NEW_USERS[5] as string), detector: "det-a", referer: "https://protect.example/api/protect/challenged" }),
	frictionless({ dapp: RISK.address, user: NEW_USERS[6], token: tokFor("tok-ladder-pow", NEW_USERS[6] as string), detector: "det-a", ip: "198.51.100.50" }),
	frictionless({ dapp: RISK.address, user: NEW_USERS[7], token: tokFor("tok-band", NEW_USERS[7] as string), detector: "det-a", ip: "198.51.100.51" }),
	frictionless({ dapp: FRICTIONLESS.address, user: NEW_USERS[8], token: tokFor("tok-ladder-pow", NEW_USERS[8] as string), detector: "det-a", ip: "198.51.100.50" }),
	frictionless({ dapp: FREE_ICON.address, user: NEW_USERS[9], token: tokFor("tok-high", NEW_USERS[9] as string), detector: "det-a" }),
	frictionless({ dapp: TRAFFIC_ICON.address, user: NEW_USERS[10], token: tokFor("tok-clean", NEW_USERS[10] as string), detector: "det-a", ip: "198.51.100.30" }),
	frictionless({ dapp: FRICTIONLESS.address, user: ICON_USER, token: tokFor("tok-clean", ICON_USER as string), detector: "det-a" }),
	frictionless({ dapp: FRICTIONLESS.address, user: SEVERITY_USER, token: tokFor("tok-clean", SEVERITY_USER as string), detector: "det-a" }),
	frictionless({ dapp: AUTOBAN.address, user: BAN_PUZZLE_USER, token: tokFor("tok-clean", BAN_PUZZLE_USER as string), detector: "det-a" }),
	frictionless({ dapp: FRICTIONLESS.address, user: NEW_USERS[11], token: tokFor("tok-clean", NEW_USERS[11] as string), detector: "det-a", extra: { bypassKey: "bypass-key-1" } }),
	frictionless({ dapp: FRICTIONLESS.address, user: NEW_USERS[12], token: tokFor("tok-clean", NEW_USERS[12] as string), detector: "det-a", extra: { bypassKey: "not-the-key" } }),
	frictionless({ dapp: FRICTIONLESS.address, user: SLOT_USER, token: "tok-slot-1", extra: { widgetSlot: 1 } }),
	frictionless({ dapp: FRICTIONLESS.address, user: SLOT_USER, token: "tok-slot-2", extra: { widgetSlot: 2 } }),
	frictionless({ dapp: FRICTIONLESS.address, user: SLOT_USER, token: "tok-slot-3", extra: { widgetSlot: 1 } }),
	frictionless({ dapp: FRICTIONLESS.address, user: NEW_USERS[13], token: tokFor("tok-clean", NEW_USERS[13] as string), detector: "det-a", extra: { fingerprintProof: FINGERPRINT_PROOF } }),
	frictionless({ dapp: FRICTIONLESS.address, user: NEW_USERS[14], token: tokFor("tok-clean", NEW_USERS[14] as string), detector: "det-a", extra: { fingerprintProof: "{not json" } }),
	frictionless({ dapp: FRICTIONLESS.address, user: NEW_USERS[15], token: tokFor("tok-clean", NEW_USERS[15] as string), detector: "det-a", extra: { fingerprintProof: '{"v":1,"root":"r","disclosures":[null]}' } }),
	frictionless({ dapp: FRICTIONLESS.address, user: NEW_USERS[16], token: tokFor("tok-high", NEW_USERS[16] as string), detector: "det-a", extra: { behavioralData: "bd-packed" } }),
	frictionless({ dapp: FRICTIONLESS.address, user: NEW_USERS[17], token: tokFor("tok-high", NEW_USERS[17] as string), detector: "det-a", extra: { behavioralData: "bd-named" } }),
	frictionless({ dapp: FRICTIONLESS.address, user: NEW_USERS[18], token: tokFor("tok-high", NEW_USERS[18] as string), detector: "det-a", extra: { behavioralData: "bd-short" } }),
	frictionless({ dapp: FRICTIONLESS.address, user: NEW_USERS[19], token: tokFor("tok-high", NEW_USERS[19] as string), detector: "det-gone", extra: { behavioralData: "bd-packed" } }),
	frictionless({ dapp: FRICTIONLESS.address, user: NEW_USERS[20], token: tokFor("tok-clean", NEW_USERS[20] as string), detector: "det-a", extra: { webrtc: { status: "gathered", gatherMs: 80, candidates: ["candidate:1 1 udp 1 82.45.237.60 49637 typ srflx"] } } }),
	frictionless({ dapp: FRICTIONLESS.address, user: NEW_USERS[21], token: tokFor("tok-clean", NEW_USERS[21] as string), detector: "det-a", extra: { webrtc: { status: "unsupported", gatherMs: 0, candidates: [] } } }),
	frictionless({ dapp: FRICTIONLESS.address, user: NEW_USERS[31], detector: "det-a", extra: { detectorLoadFailure: { stage: "import", error: "TypeError: Failed to fetch dynamically imported module", cspDirectives: ["script-src-elem"] } } }),
	frictionless({ dapp: FRICTIONLESS.address, user: NEW_USERS[32], token: tokFor("tok-clean", NEW_USERS[32] as string), detector: "det-a", extra: { detectorLoadFailure: { stage: "assign" } } }),
	frictionless({ dapp: FRICTIONLESS.address, user: NEW_USERS[33], detector: "det-a", extra: { detectorLoadFailure: { stage: "nope" } } }),
	frictionless({ dapp: FRICTIONLESS.address, user: RETRY_USER, token: tokFor("tok-high", RETRY_USER as string), detector: "det-a", extra: { retryOf: "retry-ok", behavioralData: "bd-named" } }),
	frictionless({ dapp: FRICTIONLESS.address, user: RETRY_USER, token: tokFor("tok-high", RETRY_USER as string), detector: "det-a", ip: "192.0.2.40", extra: { retryOf: "retry-ok" } }),
	frictionless({ dapp: FRICTIONLESS.address, user: RETRY_USER, token: tokFor("tok-high", RETRY_USER as string), detector: "det-a", ip: "192.0.2.41", extra: { retryOf: "retry-other-ja4" } }),
	frictionless({ dapp: FRICTIONLESS.address, user: RETRY_USER, token: tokFor("tok-high", RETRY_USER as string), detector: "det-a", ip: "192.0.2.42", extra: { retryOf: "retry-approved" } }),
	frictionless({ dapp: SWITCH.address, user: REFRESH_USERS[0], token: tokFor("tok-high", REFRESH_USERS[0] as string), detector: "det-a", extra: { refreshOf: "s-refresh-0", switchToImage: true } }),
	frictionless({ dapp: SWITCH.address, user: REFRESH_USERS[1], token: tokFor("tok-band", REFRESH_USERS[1] as string), detector: "det-a", extra: { refreshOf: "s-refresh-1" } }),
	frictionless({ dapp: SWITCH.address, user: REFRESH_USERS[2], token: tokFor("tok-band", REFRESH_USERS[2] as string), detector: "det-a", extra: { refreshOf: "s-refresh-2", switchToPuzzle: true } }),
	frictionless({ dapp: PIN_PUZZLE.address, user: REFRESH_USERS[3], extra: { refreshOf: "s-refresh-3" } }),
	frictionless({ dapp: PIN_PUZZLE_SWITCH.address, user: REFRESH_USERS[4], extra: { refreshOf: "s-refresh-4" } }),
	frictionless({ dapp: FRICTIONLESS.address, user: REFRESH_USERS[5], token: tokFor("tok-band", REFRESH_USERS[5] as string), detector: "det-a", extra: { refreshOf: "s-refresh-5" } }),
	frictionless({ dapp: FRICTIONLESS.address, user: NEW_USERS[22], token: tokFor("tok-clean", NEW_USERS[22] as string), detector: "det-a", boundTo: "203.0.113.200" }),
	frictionless({ dapp: FRICTIONLESS.address, user: NEW_USERS[23], token: tokFor("tok-clean", NEW_USERS[23] as string), detector: "det-a", boundTo: "198.51.100.7" }),
	frictionless({ dapp: FRICTIONLESS.address, user: NEW_USERS[24], token: tokFor("tok-clean", NEW_USERS[24] as string), detector: "det-a", ip: "2001:db8:1:2::9", boundTo: "2001:db8:1:2:abcd::1" }),
	frictionless({ dapp: FRICTIONLESS.address, user: NEW_USERS[25], token: tokFor("tok-clean", NEW_USERS[25] as string), detector: "det-a", ip: "2001:db8:1:3::9", boundTo: "2001:db8:1:2::9" }),
	frictionless({ dapp: FRICTIONLESS.address, user: NEW_USERS[26], token: tokFor("tok-clean", NEW_USERS[26] as string), detector: "det-a", boundTo: "::ffff:203.0.113.7" }),
	frictionless({ dapp: FRICTIONLESS.address, user: NEW_USERS[27], token: tokFor("tok-clean", NEW_USERS[27] as string), detectorId: "det-legacy", ip: "192.0.2.77" }),
	frictionless({ dapp: FRICTIONLESS.address, user: NEW_USERS[28], token: tokFor("tok-clean", NEW_USERS[28] as string), detectorId: "det-a-reused" }),
	frictionless({ dapp: FRICTIONLESS.address, user: NEW_USERS[29], token: tokFor("tok-clean", NEW_USERS[29] as string), detectorId: "det-a-reused" }),
	frictionless({ dapp: PIN_POW.address, user: NEW_USERS[30], detectorId: "det-a-pinned-elsewhere", ip: "192.0.2.90" }),
];
bindings.push(["det-a-reused", "bundle-a", "203.0.113.7"], ["det-a-pinned-elsewhere", "bundle-a", "198.51.100.90"]);
for (const [id, bundleId, ip] of bindings) {
	await queue.cacheDetectorBundle(id, { bundleId, ip });
}
await seedClient.set("cache:detector:det-legacy", "bundle-a", { EX: 600 });
for (const key of [...bindings.map(([id]) => `cache:detector:${id}`), "cache:detector:det-legacy"].sort())
	seedStrings.push({ key, raw: (await seedClient.get(key)) ?? null });
const exchanges: Json[] = [];
for (const step of steps) {
	const bytes = requestBytes(step);
	const sentAt = Date.now();
	exchanges.push({
		request: bytes.toString("base64"),
		response: (await send(port, bytes)).toString("base64"),
		at: sentAt,
	});
}
await settleStores();
const client = await db.getRedisConnection().getClient();
const dumpStrings = async (): Promise<Json[]> => {
	const out: Json[] = [];
	for (const key of (await client.keys("*")).sort()) {
		if ((await client.type(key)) !== "string") continue;
		out.push({ key, raw: (await client.get(key)) ?? null });
	}
	return out;
};
const after = await dumpDatabase(DATABASE);
const stringsAfter = await dumpStrings();
await client.quit();
await new Promise<void>((resolve) => server.close(() => resolve()));
await ipapi.close();
writeFileSync(
	fileURLToPath(new URL("./frictionless-live-vectors.json", import.meta.url)),
	`${JSON.stringify({
		database: DATABASE,
		variables: {
			...variables,
			PROSOPO_IPAPI_URL: "{{IPAPI_URL}}",
			PROSOPO_DETECTOR_POOL_DIR: "{{POOL_DIR}}",
		},
		ipapi: IPAPI,
		poolFiles,
		seed,
		redis,
		seedStrings,
		payloads: PAYLOADS,
		simd: SIMD,
		behaviour: BEHAVIOUR,
		now,
		exchanges,
		after: { sessions: after.sessions },
		stringsAfter,
	})}\n`,
);
console.log(`wrote frictionless-live-vectors.json (${steps.length} requests)`);
process.exit(0);
