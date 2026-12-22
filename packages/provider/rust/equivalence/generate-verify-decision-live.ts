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

// Writes verify-decision-vectors.json: the provider's real app, on a live environment (see
// live-harness.ts), verifying PoW, puzzle, audio, icon-order and image solutions on sites whose
// decision machine is a wasm test machine (decision-machine-wasm/*.wat), global or the site's
// own: `echo` denies with the exact input it was given as the reason, so the stored results
// prove the Rust builds the TS's input byte for byte (detector data, submit data, escalations,
// raw TLS signals, input batches, DNS events, counters, account sightings, site settings);
// `allow-shadow` allows with shadow rules merged into the session's; `trap`, `spin` and
// `bad-shape` fail, and verification allows. Run on Node 24 with the live stores up.
import { readFileSync, writeFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo, Server } from "node:net";
import { fileURLToPath } from "node:url";
import { RedisWriteQueue } from "@prosopo/database";
import { getPair } from "@prosopo/keyring";
import {
	CaptchaStatus,
	CaptchaType,
	type IPInfoResponse,
	type IUserDataSlim,
	POW_SEPARATOR,
	type PoWChallengeId,
	type Session,
	Tier,
	encodeProcaptchaOutput,
} from "@prosopo/types";
import { u8aToHex } from "@prosopo/util";
import { startProviderApi } from "../../src/api/startProviderApi.js";
import { getCompositeIpAddress } from "../../src/compositeIpAddress.js";
import {
	type IpapiTable,
	type Json,
	MNEMONIC,
	RECORDED_REDIS_URL,
	type Step,
	dumpDatabase,
	dumpRedisHashes,
	liveEnvironment,
	liveVariables,
	requestBytes,
	resetStores,
	send,
	withMongo,
} from "./live-harness.js";

if (!process.version.startsWith("v24.")) {
	throw new Error(`this generator must run on Node 24 (the production runtime), not ${process.version}`);
}

process.env.NODE_ENV = "production";
delete process.env.MAINTENANCE_MODE;
const DATABASE = "equivalence_verify_decision";
const here = fileURLToPath(new URL(".", import.meta.url));
const modules = JSON.parse(readFileSync(`${here}decision-machine-wasm-modules.json`, "utf8")) as Record<string, string>;

const pair = (uri: string) => getPair(uri);
const ECHO = pair("//Alice");
const SITE_ECHO = pair("//Bob");
const SHADOW = pair("//Charlie");
const TRAP = pair("//Dave");
const SPIN = pair("//Eve");
const BAD = pair("//Ferdie");
const TYPED = pair("//Typed");
const USER = "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY";
const KNOWN_USER = "5FLSigC9HGRKVhB9FiEo4Y3koPsNmBmLJbpXg2mp1hXcS59Y";
const JA4 = "t13d1516h2_8daaf6152771_02713d6af862";

const location = (country: string, code: string, latitude: number, longitude: number) => ({ country, country_code: code, state: "S", city: `${code} City`, latitude, longitude, timezone: "UTC" });
const answer = (ip: string, code: string, latitude: number, longitude: number, flags: Record<string, boolean> = {}, extra: Record<string, Json> = {}): Json => ({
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
	company: { name: "Example ISP", abuser_score: "0.0034 (Low)", domain: "example.net", type: "isp" },
	asn: { asn: 3320, org: "AS3320 Org", type: "isp", abuser_score: "0.0012 (Low)" },
	location: location(code === "DE" ? "Germany" : "Elsewhere", code, latitude, longitude),
	...extra,
});
const IPAPI: IpapiTable = {
	"203.0.113.7": answer("203.0.113.7", "DE", 52.52, 13.405),
	"198.51.100.20": answer("198.51.100.20", "AU", -33.87, 151.21, { is_mobile: true }),
	"192.0.2.53": answer("192.0.2.53", "US", 37.4, -122.08, { is_datacenter: true }, { company: { name: "Resolver Co", abuser_score: "0.001 (Low)", domain: "dns.example", type: "hosting" }, datacenter: { datacenter: "Resolver Co" } }),
	"192.0.2.77": answer("192.0.2.77", "DE", 52.52, 13.405),
};
/** The reputation DB's account answers, by `site/account`; any other account is unknown (404). */
const ACCOUNTS: Record<string, Json> = {
	[`${ECHO.address}/${KNOWN_USER}`]: { known: true, user_agents_7d: 4, device_types: ["iOS", 3, "Mac"] },
	[`${SITE_ECHO.address}/${KNOWN_USER}`]: { known: true, user_agents_7d: 0 },
};

/** ipapi.is: lookups (POST /) from `IPAPI`, account sightings (GET /v1/account/…) from `ACCOUNTS`. */
const fakeIpapi = async (): Promise<{ url: string; close: () => Promise<void> }> => {
	const server = createServer((req: IncomingMessage, res: ServerResponse) => {
		const chunks: Buffer[] = [];
		req.on("data", (chunk: Buffer) => chunks.push(chunk));
		req.on("end", () => {
			res.setHeader("Content-Type", "application/json");
			const account = /^\/v1\/account\/([^/]+)\/([^/]+)$/.exec(req.url ?? "");
			if (req.method === "GET" && account) {
				const found = ACCOUNTS[`${decodeURIComponent(account[1] as string)}/${decodeURIComponent(account[2] as string)}`];
				res.statusCode = found ? 200 : 404;
				res.end(JSON.stringify(found ?? { error: "not found" }));
				return;
			}
			const body = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}") as { q?: string };
			res.end(JSON.stringify((body.q !== undefined && IPAPI[body.q]) || { ip: body.q ?? null, is_bogon: true }));
		});
	});
	await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", () => resolve()));
	return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`, close: () => new Promise<void>((resolve) => server.close(() => resolve())) };
};

const recordHeaders = { "user-agent": "Mozilla/5.0 (X11; Linux x86_64; rv:128.0) Gecko/20100101 Firefox/128.0", "accept-language": "en-GB,en;q=0.9", "sec-ch-ua-platform": '"Linux"' };

await resetStores(DATABASE);
const ipapi = await fakeIpapi();
const variables = liveVariables(DATABASE, ipapi.url);
const env = await liveEnvironment(variables);
const db = env.getDb();
const selfAddress = getPair(MNEMONIC).address;

const base = { domains: ["example.com"], verifiedTimeout: 600000, solutionTimeout: 600000, captchaType: "pow" };
const records = [
	{ account: ECHO.address, settings: { ...base }, tier: Tier.Professional },
	{ account: SITE_ECHO.address, settings: { ...base }, tier: Tier.Free },
	{ account: SHADOW.address, settings: { ...base }, tier: Tier.Professional },
	{ account: TRAP.address, settings: { ...base }, tier: Tier.Professional },
	{ account: SPIN.address, settings: { ...base }, tier: Tier.Professional },
	{ account: BAD.address, settings: { ...base }, tier: Tier.Professional },
	{ account: TYPED.address, settings: { ...base }, tier: Tier.Enterprise },
] as unknown as IUserDataSlim[];
await db.updateClientRecords(records);

// The settings a machine is given, set as stored: a traffic filter whose policies keep their own
// key order and fields, a site profile and detection rule actions.
const echoSettings = {
	trafficFilter: {
		abuserScoreThreshold: 0.95,
		crawler: { captchaType: "image", action: "challenge", solvedImagesCount: 3 },
		vpn: { action: "challenge", captchaType: "puzzle", puzzle: { decoyCount: 2 } },
		proxy: null,
		mobile: { action: "challenge", captchaType: "image" },
	},
	siteProfile: { vertical: "ticketing", riskTolerance: 0.25, flags: ["queue", "resale"], nested: { since: "2026-01-01" } },
	detectionRuleActions: { protectChallengeReferer: "shadow", headlessChrome: "block" },
};
await withMongo(async (mongo) => {
	const clients = mongo.db(DATABASE).collection("clients");
	for (const account of [ECHO.address, SITE_ECHO.address, TYPED.address]) {
		await clients.updateOne({ account }, { $set: Object.fromEntries(Object.entries(echoSettings).map(([key, value]) => [`settings.${key}`, value])) });
	}
	await clients.updateOne({ account: SHADOW.address }, { $set: { "settings.trafficFilter": { datacenter: { action: "challenge", captchaType: "pow", powDifficulty: 5 } }, "settings.detectionRuleActions": {} } });
});

const now = new Date().toISOString();
const artifact = (scope: "global" | "dapp", stem: string, dappAccount?: string, captchaType?: string) =>
	db.upsertDecisionMachineArtifact({
		scope,
		...(dappAccount && { dappAccount }),
		kind: "decision",
		runtime: "wasm",
		source: modules[stem],
		name: `${stem}-${scope}`,
		version: "1.0.0",
		...(captchaType && { captchaType }),
		createdAt: now,
	} as unknown as Parameters<typeof db.upsertDecisionMachineArtifact>[0]);
await artifact("global", "echo");
await artifact("dapp", "echo", SITE_ECHO.address);
await artifact("dapp", "allow-shadow", SHADOW.address);
await artifact("dapp", "trap", TRAP.address);
await artifact("dapp", "spin", SPIN.address);
await artifact("dapp", "bad-shape", BAD.address);
await artifact("dapp", "allow-shadow", TYPED.address, "image");

const ipInfoFor = async (ip: string): Promise<IPInfoResponse> => env.ipInfoService.lookup(ip);

const seedSession = async (sessionId: string, extra: Record<string, unknown> = {}, stored: Record<string, unknown> = {}): Promise<void> => {
	await db.storeSessionRecord({
		sessionId,
		createdAt: new Date(Date.now() - 10000),
		token: `token-${sessionId}`,
		score: 0.3,
		threshold: 0.5,
		scoreComponents: { baseScore: 0.25, lScore: 0.05 },
		ipAddress: getCompositeIpAddress("203.0.113.7"),
		captchaType: CaptchaType.pow,
		webView: false,
		iFrame: false,
		decryptedHeadHash: `head-${sessionId}`,
		...extra,
	} as Session);
	if (Object.keys(stored).length > 0) {
		await withMongo((mongo) => mongo.db(DATABASE).collection("sessions").updateOne({ sessionId }, { $set: stored }));
	}
};

// Everything the verify paths read of a session, as stored, so every field of the input is set.
const rich = (peerIp: string) => ({
	threshold: 0.6,
	scoreComponents: { baseScore: 0.2, lScore: 0.05, webView: 0, unverifiedHost: 0.1 },
	userSitekeyIpHash: "usi-hash-1",
	simdReadings: { stage: "entry", lanes: [4, 8], ok: true },
	d: { a: 1, b: { x: ["1"], y: 2 }, ci: 3, list: [1, 2] },
	dSubmit: { b: { z: true }, pf: 0.5, ci: 9, list: [3] },
	reason: "IP_RATE_LIMIT",
	ruleType: ["ip", "ja4"],
	iFrame: true,
	currentUrl: "https://shop.example/checkout?step=2",
	iframeUrl: "https://shop.example/frame",
	synNs: 1700000000123456,
	synackNs: 1700000000223456,
	ackNs: 1700000000323456,
	observedTtl: 57,
	tcpMss: 1460,
	tcpWscale: 7,
	tcpWindow: 64240,
	tcpOptsKinds: [2, 4, 8, 1, 3],
	tcpOptsPresent: 31,
	tcpOptsCount: 5,
	tcpTsval: 123456789,
	tcpTsecr: 0,
	tcpFlags: 2,
	tcpDataOffsetResv: 160,
	tcpUrgPtr: 0,
	ipIdent: 4321,
	ipTotalLen: 60,
	ipFragFlags: 16384,
	ipTos: 0,
	tcpOptsFlags: 9,
	tcpOptsOrder: 305419896,
	tcpProbe: { v: 1, raw: "AQID" },
	tlsHandshakeRttUs: 4200,
	webrtc: { candidates: 2, srflx: ["198.51.100.9"], mdns: true },
	webBotAuthAgent: "ExampleAgent/1.0",
	matchedRule: { ruleType: "ip", description: "a recorded rule", policy: { type: "restrict", captchaType: "pow" } },
	shadowRules: ["shadow-a", "wasm-shadow-b"],
	dnsEvent: { receivedAt: new Date(Date.now() - 9000), peerIp, resolverIp: "192.0.2.53", pathValid: true },
});
// An escalation: what it lacks (SIMD readings, the DNS event, part of the detector data, the
// fingerprint summary) is its origin's.
const origin = {
	simdReadings: { stage: "origin", lanes: [2] },
	dnsEvent: { receivedAt: new Date(Date.now() - 9500), peerIp: "192.0.2.77", resolverIp: "192.0.2.53", pathValid: false },
	d: { a: 9, fromOrigin: { k: "v" }, ci: 1 },
	fingerprintSummary: { bucketId: "bucket-1" },
};
type SessionKind = "rich" | "rich-same-peer" | "escalation" | "shadow" | "plain";
/** The seed's own session, so no two verifications write the same one. */
const seedSessionOf = async (name: string, kind: SessionKind): Promise<string> => {
	const sessionId = `s-${name}`;
	if (kind === "rich" || kind === "rich-same-peer") await seedSession(sessionId, {}, rich(kind === "rich" ? "192.0.2.77" : "203.0.113.7"));
	if (kind === "escalation") {
		await seedSession(`${sessionId}-origin`, {}, origin);
		await seedSession(sessionId, { originSessionId: `${sessionId}-origin`, isEscalation: true }, { d: { a: 2, esc: true }, dSubmit: { pf: 0.25 } });
	}
	if (kind === "shadow") await seedSession(sessionId, {}, { shadowRules: ["shadow-a", "wasm-shadow-b"], reason: "SHADOWED" });
	if (kind === "plain") await seedSession(sessionId);
	return sessionId;
};

// An input batch, stored in place of c1–c4, which the machine is given worked out as c1–c4.
const inputBatch = {
	v: 2,
	movements: [
		{ x: 10, y: 20, t: 100, dx: [5, -2], dy: [5, 1], dt: [16, 17], pk: 0, sr: 0 },
		{ x: 40, y: 50, t: 90, dx: [1], dy: [1], dt: [8], pk: 1, sr: 0 },
		{ x: 0, y: 300, t: 400, dx: [0, 0], dy: [-40, -60], dt: [30, 30], pk: 2, sr: 0, fr: [[500, 2]] },
	],
	events: [
		{ x: 15, y: 25, t: 120, e: "touchstart", tc: 1, pt: 1, f: 0.5, tid: 3, rx: 11, ry: 12, rot: 0 },
		{ x: 15, y: 25, t: 125, e: "mouseenter", tgt: "BUTTON#go" },
		{ x: 15, y: 25, t: 130, e: "mousedown0", b: 0, tgt: "BUTTON#go", m: 10 },
		{ x: 15, y: 25, t: 180, e: "mouseup0", tgt: "BUTTON#go" },
		{ x: 16, y: 26, t: 190, e: "click2", m: 1 },
		{ x: 15, y: 25, t: 200, e: "touchend", tc: 0 },
	],
};
const packed = { c1: [{ x: 1, y: 2, timestamp: 3 }], c2: [], c3: [{ x: 4, y: 5, timestamp: 6, eventType: "click", button: 0 }], d: "desktop" };

type Extra = { input?: boolean; packed?: boolean; deviceCapability?: string; events?: Record<string, unknown> };
type Seed = { name: string; dapp: string; user?: string; ip?: string; session?: SessionKind; coords?: [number, number][][]; extra?: Extra };
const storedExtras = (extra: Extra = {}): Record<string, unknown> => ({
	...(extra.input && { input: inputBatch }),
	...(extra.packed && { behavioralDataPacked: packed }),
	...(extra.deviceCapability && { deviceCapability: extra.deviceCapability }),
	...extra.events,
});

let nonce = 0;
const challengeFor = (user: string, dapp: string): PoWChallengeId => {
	const requestedAt = Date.now() - 5000 + nonce;
	nonce += 1;
	return `${requestedAt}${POW_SEPARATOR}${user}${POW_SEPARATOR}${dapp}${POW_SEPARATOR}${nonce}` as PoWChallengeId;
};
const shared = async (seed: Seed, challenge: PoWChallengeId) => {
	const ip = seed.ip ?? "203.0.113.7";
	const user = seed.user ?? USER;
	const sessionId = seed.session && (await seedSessionOf(seed.name, seed.session));
	return {
		challenge,
		components: { requestedAtTimestamp: Number(challenge.split(POW_SEPARATOR)[0]), userAccount: user, dappAccount: seed.dapp },
		providerSignature: "0xprovidersignature",
		ipAddress: getCompositeIpAddress(ip),
		headers: recordHeaders,
		ja4: JA4,
		...(sessionId && { sessionId }),
		ipInfo: await ipInfoFor(ip),
	};
};
const setStored = (collection: string, filter: Record<string, unknown>, extra: Extra | undefined) => {
	const fields = storedExtras(extra);
	if (Object.keys(fields).length === 0) return Promise.resolve();
	return withMongo((mongo) => mongo.db(DATABASE).collection(collection).updateOne(filter, { $set: fields })).then(() => undefined);
};

const challenges: Record<string, string> = {};
const powSeeds: Seed[] = [
	{ name: "pow-echo-rich", dapp: ECHO.address, session: "rich", coords: [[[1, 2]], [[35, 4000]]], extra: { input: true, deviceCapability: "mobile" } },
	{ name: "pow-echo-escalation", dapp: SITE_ECHO.address, session: "escalation", extra: { packed: true, deviceCapability: "desktop" } },
	{ name: "pow-echo-bare", dapp: ECHO.address, ip: "198.51.100.99" },
	{ name: "pow-echo-plain", dapp: ECHO.address, session: "plain", extra: { input: true } },
	{ name: "pow-typed", dapp: TYPED.address, session: "plain" },
	{ name: "pow-shadow", dapp: SHADOW.address, session: "shadow", ip: "198.51.100.20" },
	{ name: "pow-shadow-bare", dapp: SHADOW.address },
	{ name: "pow-trap", dapp: TRAP.address, session: "plain" },
	{ name: "pow-spin", dapp: SPIN.address },
	{ name: "pow-bad", dapp: BAD.address },
];
for (const seed of powSeeds) {
	const challenge = challengeFor(seed.user ?? USER, seed.dapp);
	await db.storePowCaptchaRecord({ ...(await shared(seed, challenge)), difficulty: 4, serverChecked: false, userSubmitted: false });
	await db.updatePowCaptchaRecordResult({ challenge, result: { status: CaptchaStatus.approved }, serverChecked: false, userSubmitted: true, userSignature: "0xusersignature", ...(seed.coords && { coords: seed.coords }) });
	await setStored("powcaptchas", { challenge }, seed.extra);
	challenges[seed.name] = challenge;
}

type Kind = "puzzle" | "audio" | "iconOrder";
type InteractiveSeed = Seed & { kind: Kind };
const puzzleEvents = { puzzleEvents: [{ x: 1, y: 2, t: 10 }, { x: 30.5, y: 2, t: 200 }] };
const iconEvents = { iconOrderEvents: [{ x: 5, y: 6, t: 11 }], clicks: [{ x: 12, y: 21 }, { x: 40.5, y: 8 }] };
const audioEvents = { audioEvents: [{ kind: "play", t: 5 }, { kind: "key", t: 640.5 }, { kind: "replay", t: 900 }], replays: 1 };
const interactiveSeeds: InteractiveSeed[] = [
	{ name: "puzzle-echo-rich", kind: "puzzle", dapp: ECHO.address, user: KNOWN_USER, session: "rich", extra: { input: true, deviceCapability: "touch", events: puzzleEvents } },
	{ name: "icon-echo-escalation", kind: "iconOrder", dapp: SITE_ECHO.address, user: KNOWN_USER, session: "escalation", extra: { packed: true, events: iconEvents } },
	{ name: "audio-echo-bare", kind: "audio", dapp: ECHO.address, extra: { events: audioEvents } },
	{ name: "icon-echo-rich", kind: "iconOrder", dapp: ECHO.address, session: "rich", extra: { events: iconEvents } },
	{ name: "puzzle-echo-escalation", kind: "puzzle", dapp: ECHO.address, session: "escalation" },
	{ name: "audio-typed", kind: "audio", dapp: TYPED.address, user: KNOWN_USER, session: "plain" },
	{ name: "puzzle-shadow", kind: "puzzle", dapp: SHADOW.address, session: "shadow", extra: { events: puzzleEvents } },
	{ name: "icon-shadow", kind: "iconOrder", dapp: SHADOW.address, session: "shadow" },
	{ name: "icon-trap", kind: "iconOrder", dapp: TRAP.address, session: "plain" },
	{ name: "puzzle-spin", kind: "puzzle", dapp: SPIN.address },
	{ name: "audio-bad", kind: "audio", dapp: BAD.address, session: "plain" },
];
const interactiveCollection: Record<Kind, string> = { puzzle: "puzzlecaptchas", audio: "audiocaptchas", iconOrder: "iconordercaptchas" };
for (const seed of interactiveSeeds) {
	const challenge = challengeFor(seed.user ?? USER, seed.dapp);
	const context = await shared(seed, challenge);
	const result = { challenge, result: { status: CaptchaStatus.approved }, serverChecked: false, userSubmitted: true, userSignature: "0xusersignature" };
	if (seed.kind === "puzzle") {
		await db.storePuzzleCaptchaRecord({ ...context, targetX: 120, targetY: 40, originX: 10, originY: 40, tolerance: 6 });
		await db.updatePuzzleCaptchaRecordResult(result);
	} else if (seed.kind === "audio") {
		await db.storeAudioCaptchaRecord({ ...context, answer: "4817" });
		await db.updateAudioCaptchaRecordResult(result);
	} else {
		await db.storeIconOrderCaptchaRecord({ ...context, targets: [{ x: 10, y: 20, size: 32, kind: "star" }] as never, tolerance: 8 });
		await db.updateIconOrderCaptchaRecordResult(result);
	}
	await setStored(interactiveCollection[seed.kind], { challenge }, seed.extra);
	challenges[seed.name] = challenge;
}

const imageSeeds: Seed[] = [
	{ name: "img-echo-rich", dapp: ECHO.address, session: "rich-same-peer", extra: { input: true, deviceCapability: "mobile" }, coords: [[[3, 4]]] },
	{ name: "img-echo-escalation", dapp: SITE_ECHO.address, session: "escalation", extra: { packed: true } },
	{ name: "img-echo-bare", dapp: ECHO.address, ip: "198.51.100.99" },
	{ name: "img-typed", dapp: TYPED.address, session: "shadow" },
	{ name: "img-shadow", dapp: SHADOW.address, session: "shadow" },
	{ name: "img-trap", dapp: TRAP.address, session: "plain" },
	{ name: "img-spin", dapp: SPIN.address },
	{ name: "img-bad", dapp: BAD.address, session: "plain" },
];
const commitments: Record<string, string> = {};
for (const seed of imageSeeds) {
	nonce += 1;
	const id = `0x${nonce.toString(16).padStart(64, "0")}`;
	const ip = seed.ip ?? "203.0.113.7";
	const at = Date.now();
	const sessionId = seed.session && (await seedSessionOf(seed.name, seed.session));
	await db.storeUserImageCaptchaSolution([{ captchaId: `0xcaptcha${nonce}`, captchaContentId: `0xcontent${nonce}`, salt: "0xsalt", solution: ["0xsolution"] }], {
		userAccount: seed.user ?? USER,
		dappAccount: seed.dapp,
		datasetId: "0xdataset",
		providerAccount: selfAddress,
		id,
		result: { status: CaptchaStatus.approved },
		userSignature: "0xusersignature",
		ipAddress: getCompositeIpAddress(ip),
		headers: recordHeaders,
		ja4: JA4,
		userSubmitted: true,
		serverChecked: false,
		ipInfo: await ipInfoFor(ip),
		requestedAtTimestamp: new Date(at - 8000),
		submittedAtTimestamp: new Date(at - 2000),
		...(sessionId && { sessionId }),
		...(seed.coords && { coords: seed.coords }),
		pending: false,
		salt: "0xsalt",
		requestHash: "0xrequesthash",
		deadlineTimestamp: new Date(at + 600000),
		threshold: 0.8,
	} as Parameters<typeof db.storeUserImageCaptchaSolution>[1]);
	await setStored("usercommitments", { id }, seed.extra);
	commitments[seed.name] = id;
}

// Counters the echo machine asks for, so the interactive input carries real counts.
const client = await db.getRedisConnection().getClient();
const countersSeed: Json[] = [
	{ key: `cnt:${ECHO.address}:served:any:ip:203.0.113.7:1h`, value: "5" },
	{ key: `cnt:${ECHO.address}:solved:pow:userAccount:${KNOWN_USER}:24h`, value: "2" },
	{ key: `cnt:${SITE_ECHO.address}:served:any:ip:203.0.113.7:1h`, value: "11" },
];
for (const entry of countersSeed as { key: string; value: string }[]) await client.set(entry.key, entry.value, { EX: 86400 });

// Sessions the cache holds too, so the shadow rules patched into it are compared.
const queue = new RedisWriteQueue(db.getRedisConnection(), env.logger);
for (const name of ["pow-shadow", "puzzle-shadow", "img-shadow"]) {
	const sessionId = `s-${name}`;
	await queue.cacheSession(sessionId, (await db.getSessionRecordBySessionId(sessionId)) as unknown as Record<string, unknown>);
}

const database = await dumpDatabase(DATABASE);
const redis = await dumpRedisHashes();
const cache: Json[] = [];
for (const key of (await client.keys("cache:session:*")).sort()) cache.push({ key, value: JSON.parse((await client.get(key)) ?? "null") as Json });

const signer = (dapp: string) => [ECHO, SITE_ECHO, SHADOW, TRAP, SPIN, BAD, TYPED].find((candidate) => candidate.address === dapp) ?? ECHO;
const token = (o: { dapp: string; user?: string; challenge?: string; commitmentId?: string; timestamp?: string }) =>
	encodeProcaptchaOutput({
		dapp: o.dapp,
		user: o.user ?? USER,
		...(o.challenge !== undefined && { challenge: o.challenge }),
		...(o.commitmentId !== undefined && { commitmentId: o.commitmentId }),
		timestamp: o.timestamp ?? "1700000000000",
		signature: { provider: { challenge: "0xprovider" }, user: { timestamp: "0xuser" } },
	});
const signed = (dapp: string, timestamp = "1700000000000") => u8aToHex(signer(dapp).sign(timestamp));
const json: [string, string] = ["Content-Type", "application/json"];
const post = (path: string, body: Record<string, unknown>): Step => ({ method: "POST", path, headers: [json], body: JSON.stringify(body) });

const ofPow = (name: string): Step => {
	const seed = powSeeds.find((candidate) => candidate.name === name) as Seed;
	return post("/v1/prosopo/provider/client/pow/verify", { token: token({ dapp: seed.dapp, user: seed.user, challenge: challenges[name] }), dappSignature: signed(seed.dapp) });
};
const interactivePath: Record<Kind, string> = {
	puzzle: "/v1/prosopo/provider/client/puzzle/verify",
	audio: "/v1/prosopo/provider/client/audio/verify",
	iconOrder: "/v1/prosopo/provider/client/icon-order/verify",
};
const ofInteractive = (name: string): Step => {
	const seed = interactiveSeeds.find((candidate) => candidate.name === name) as InteractiveSeed;
	return post(interactivePath[seed.kind], { token: token({ dapp: seed.dapp, user: seed.user, challenge: challenges[name] }), dappSignature: signed(seed.dapp) });
};
const ofImage = (name: string): Step => {
	const seed = imageSeeds.find((candidate) => candidate.name === name) as Seed;
	return post("/v1/prosopo/provider/client/image/dapp/verify", {
		token: token({ dapp: seed.dapp, user: seed.user, commitmentId: commitments[name], timestamp: "1700000000001" }),
		dappSignature: signed(seed.dapp, "1700000000001"),
	});
};
const steps: Step[] = [...powSeeds.map((seed) => ofPow(seed.name)), ...interactiveSeeds.map((seed) => ofInteractive(seed.name)), ...imageSeeds.map((seed) => ofImage(seed.name))];

const server: Server = await startProviderApi(env, false, 0);
const port = (server.address() as AddressInfo).port;
const exchanges: Json[] = [];
for (const step of steps) {
	const bytes = requestBytes(step);
	const at = Date.now();
	const response = await send(port, bytes);
	exchanges.push({ request: bytes.toString("base64"), response: response.toString("base64"), compare: step.compare !== false, at });
}
await new Promise<void>((resolve) => setTimeout(resolve, 1500));
const after = await dumpDatabase(DATABASE);
const counters: Json[] = [];
for (const key of (await client.keys("cnt:*")).sort()) counters.push({ key, value: await client.get(key) });
const cacheAfter: Json[] = [];
for (const key of (await client.keys("cache:session:*")).sort()) cacheAfter.push({ key, value: JSON.parse((await client.get(key)) ?? "null") as Json });
await client.quit();
await new Promise<void>((resolve) => server.close(() => resolve()));
await ipapi.close();

writeFileSync(
	fileURLToPath(new URL("./verify-decision-vectors.json", import.meta.url)),
	`${JSON.stringify({
		database: DATABASE,
		variables: { ...variables, PROSOPO_IPAPI_URL: "{{IPAPI_URL}}", REDIS_CONNECTION_URL: RECORDED_REDIS_URL, PROSOPO_DATABASE_PORT: "27999" },
		ipapi: IPAPI,
		accounts: ACCOUNTS,
		seed: database,
		redis,
		cache,
		countersSeed,
		exchanges,
		after: {
			powcaptchas: after.powcaptchas,
			sessions: after.sessions,
			puzzlecaptchas: after.puzzlecaptchas,
			audiocaptchas: after.audiocaptchas,
			iconordercaptchas: after.iconordercaptchas,
			usercommitments: after.usercommitments,
		},
		counters,
		cacheAfter,
	})}\n`,
);
console.log(`wrote verify-decision-vectors.json (${steps.length} requests)`);
process.exit(0);
