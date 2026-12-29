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

// Writes routing-live-vectors.json: the provider's real app, on a live environment (see
// live-harness.ts), with `wasm` routing machines stored (the test machines in
// decision-machine-wasm-modules.json, each site its own, and later a global one). The
// frictionless route asks its router what to serve: from the score ladder, a traffic filter, a
// refresh, a mobile visitor, and not for an access rule's type; the session reuse asks it again,
// keeping or evicting the reused session; a PoW solve linked to a session asks it after the solve
// and escalates as it says. The `echo` machine routes to an image with the exact input it was
// given as its reason, and reads three counters seeded beforehand, so the stored sessions carry
// each routing input byte for byte. Detector payloads, SIMD readings and behavioural data are
// opaque to the provider: the decoders are swapped, through a loader hook, for stand-ins that
// answer from tables the Rust gets too. Run on Node 24 with the live stores up.
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import type { Server } from "node:http";
import { register } from "node:module";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { RedisWriteQueue } from "@prosopo/database";
import { getPair } from "@prosopo/keyring";
import {
	CaptchaType,
	type CounterSpec,
	type DecisionMachineArtifact,
	DecisionMachineKind,
	DecisionMachineRuntime,
	DecisionMachineScope,
	type IUserDataSlim,
	type Session,
	Tier,
} from "@prosopo/types";
import {
	type AccessRuleEntry,
	accessRuleInput,
} from "@prosopo/user-access-policy";
import { embedData, solvePoW, u8aToHex } from "@prosopo/util";
import {
	type IpapiTable,
	type Json,
	RECORDED_REDIS_URL,
	type Step,
	alpn,
	clientHello,
	dumpDatabase,
	dumpRedisHashes,
	fakeIpapi,
	liveEnvironment,
	liveVariables,
	requestBytes,
	resetStores,
	send,
	sni,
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
// Read by the runner when it loads. Short, so the machine that never returns does not make the
// run slow.
const EXEC_TIMEOUT_MS = "400";
process.env.DECISION_MACHINE_EXEC_TIMEOUT_MS = EXEC_TIMEOUT_MS;
Reflect.deleteProperty(process.env, "MAINTENANCE_MODE");
const { startProviderApi } = await import("../../src/api/startProviderApi.js");
const { invalidateAllDecisionMachineArtifactCaches } = await import(
	"../../src/tasks/decisionMachine/decisionMachineRunner.js"
);
const { UsageCounters } = await import("../../src/util/usageCounters.js");
const { hashUserAgent } = await import("../../src/utils/hashUserAgent.js");
const { hashUserIp } = await import("../../src/utils/hashUserIp.js");
const { getCompositeIpAddress } = await import(
	"../../src/compositeIpAddress.js"
);

const DATABASE = "equivalence_routing";
const here = fileURLToPath(new URL(".", import.meta.url));
const MODULES = JSON.parse(
	readFileSync(`${here}decision-machine-wasm-modules.json`, "utf8"),
) as Record<string, string>;

const ECHO = getPair("//RoutingEcho");
const SHADOW = getPair("//RoutingShadow");
const ROUTE_ONLY = getPair("//RoutingRouteOnly");
const ICON = getPair("//RoutingIcon");
const ICON_OFF = getPair("//RoutingIconOff");
const FRACTION = getPair("//RoutingFraction");
const TRAP = getPair("//RoutingTrap");
const SPIN = getPair("//RoutingSpin");
const BAD_SHAPE = getPair("//RoutingBadShape");
const BAD_JSON = getPair("//RoutingBadJson");
const PINNED = getPair("//RoutingPinned");
const LIMITED = getPair("//RoutingLimited");
const PLAIN = getPair("//RoutingPlain");
const TRAFFIC = getPair("//RoutingTraffic");
const USER = getPair("//RoutingUser");
const MOBILE_USER = getPair("//RoutingMobileUser");
const REFRESH_USER = getPair("//RoutingRefreshUser");
const REUSE_USER = getPair("//RoutingReuseUser");
const PINNED_USER = getPair("//RoutingPinnedUser");
const RULE_USER = getPair("//RoutingRuleUser");
const POW_USER = getPair("//RoutingPowUser");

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
	"203.0.113.8": answer("203.0.113.8"),
	"203.0.113.9": answer("203.0.113.9"),
	"198.51.100.30": answer("198.51.100.30", { is_vpn: true }),
	"198.51.100.40": answer("198.51.100.40", { is_mobile: true }),
};

const poolDir = mkdtempSync(join(tmpdir(), "routing-pool-"));
writeFileSync(join(poolDir, "bundle-a.js"), "/* detector bundle-a */");
writeFileSync(
	join(poolDir, "bundle-a.json"),
	JSON.stringify({
		privateKey: "pk-bundle-a",
		innerConfig: "cfg-bundle-a",
		payloadLayout: "TFY=",
		keyMap: "km",
	}),
);
const poolFiles: Record<string, string> = {};
for (const name of readdirSync(poolDir))
	poolFiles[name] = readFileSync(join(poolDir, name), "utf8");

const UA =
	"Mozilla/5.0 (X11; Linux x86_64; rv:128.0) Gecko/20100101 Firefox/128.0";
const IPHONE_UA =
	"Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";
const now = Date.now();
const detected = (extra: Record<string, unknown>): Record<string, unknown> => ({
	score: 0.1,
	timestamp: now,
	providerSelectEntropy: 7,
	userAgent: hashUserAgent(UA),
	isWebView: false,
	isIframe: false,
	decryptedHeadHash: "head-ok",
	triggeredDetectors: [],
	shadowDomPenalty: false,
	d: { wd: 0, plugins: 3, "x.y": 1, nested: { a: [1, 2.5, "z"] } },
	...extra,
});
const PAYLOADS: Record<string, Record<string, unknown>> = {};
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
	"behaviour-touch": {
		collector1: [
			{ x: 10, y: 20, t: 30 },
			{ x: 11, y: 21, t: 31 },
		],
		collector2: [{ x: 1, y: 2, t: 3 }],
		collector3: [],
		deviceCapability: "touch",
		timestamp: 1,
	},
};
Object.assign(globalThis, {
	__PROSOPO_PAYLOADS: PAYLOADS,
	__PROSOPO_SIMD: SIMD,
	__PROSOPO_BEHAVIOUR: BEHAVIOUR,
});
// A token is single use, so each request gets its own payload.
let minted = 0;
const tok = (user: string, extra: Record<string, unknown> = {}): string => {
	const token = `tok-${minted++}`;
	PAYLOADS[token] = detected({ userId: user, ...extra });
	return token;
};

await resetStores(DATABASE);
const ipapi = await fakeIpapi(IPAPI);
const variables = liveVariables(DATABASE, ipapi.url, {
	PROSOPO_DETECTOR_POOL_DIR: poolDir,
	PROSOPO_DECODER_WORKERS: "0",
	DECISION_MACHINE_EXEC_TIMEOUT_MS: EXEC_TIMEOUT_MS,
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
	captchaType: "frictionless",
};
await db.updateClientRecords([
	{
		account: ECHO.address,
		settings: {
			...base,
			imageMaxRounds: 6,
			puzzleMaxDifficulty: 3,
			trafficFilter: {
				vpn: {
					action: "challenge",
					captchaType: "image",
					solvedImagesCount: 4,
				},
				datacenter: { action: "block" },
			},
			detectionRuleActions: {
				protectChallengeReferer: "shadow",
				futureRule: "challenge",
			},
			mode: "invisible",
			siteProfile: { kind: "ticketing", score: 0.5, tags: ["a", "b"] },
		},
		tier: Tier.Professional,
	},
	{ account: SHADOW.address, settings: base, tier: Tier.Professional },
	{ account: ROUTE_ONLY.address, settings: base, tier: Tier.Enterprise },
	{
		account: ICON.address,
		settings: { ...base, captchaTypeFeatureFlags: { iconOrder: true } },
		tier: Tier.Professional,
	},
	{ account: ICON_OFF.address, settings: base, tier: Tier.Professional },
	{ account: FRACTION.address, settings: base, tier: Tier.Professional },
	{ account: TRAP.address, settings: base, tier: Tier.Professional },
	{ account: SPIN.address, settings: base, tier: Tier.Professional },
	{ account: BAD_SHAPE.address, settings: base, tier: Tier.Professional },
	{ account: BAD_JSON.address, settings: base, tier: Tier.Professional },
	{
		account: PINNED.address,
		settings: { ...base, captchaType: "image" },
		tier: Tier.Free,
	},
	{ account: LIMITED.address, settings: base, tier: Tier.Free },
	{ account: PLAIN.address, settings: base, tier: Tier.Free },
	{
		account: TRAFFIC.address,
		settings: {
			...base,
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
] as unknown as IUserDataSlim[]);
await db.getUserAccessRulesStorage().insertRules(
	[
		{
			type: "restrict",
			userId: RULE_USER.address,
			captchaType: "image",
			solvedImagesCount: 3,
		},
	].map((rule) => ({ rule: accessRuleInput.parse(rule) }) as AccessRuleEntry),
);

const artifact = (
	machine: string,
	scope: DecisionMachineScope,
	dappAccount?: string,
	captchaType?: CaptchaType,
): DecisionMachineArtifact => {
	const source = MODULES[machine];
	if (source === undefined) throw new Error(`no test machine ${machine}`);
	return {
		scope,
		...(dappAccount !== undefined && { dappAccount }),
		kind: DecisionMachineKind.Routing,
		runtime: DecisionMachineRuntime.Wasm,
		source,
		name: machine,
		version: "1.0.0",
		...(captchaType !== undefined && { captchaType }),
	} as DecisionMachineArtifact;
};
for (const [machine, site] of [
	["echo", ECHO],
	["allow-shadow", SHADOW],
	["route-only", ROUTE_ONLY],
	["icon-order-refine", ICON],
	["icon-order-refine", ICON_OFF],
	["solved-images-fraction", FRACTION],
	["trap", TRAP],
	["spin", SPIN],
	["bad-shape", BAD_SHAPE],
	["bad-json", BAD_JSON],
	["route-only", PINNED],
	["echo", TRAFFIC],
] as const)
	await db.upsertDecisionMachineArtifact(
		artifact(machine, DecisionMachineScope.Dapp, site.address),
	);
// Limited to image challenges, so it never covers the routing lookup, which names no type.
await db.upsertDecisionMachineArtifact(
	artifact(
		"echo",
		DecisionMachineScope.Dapp,
		LIMITED.address,
		CaptchaType.image,
	),
);

const queue = new RedisWriteQueue(db.getRedisConnection(), env.logger);

// The counters the echo machine reads: served/any/ip/1h, solved/pow/userAccount/24h and
// served/any/deviceBucket/10m.
const counters = new UsageCounters(db.getRedisConnection(), env.logger);
const servedIp: CounterSpec = {
	kind: "served",
	captchaType: "any",
	dimension: "ip",
	window: "1h",
} as CounterSpec;
const solvedUser: CounterSpec = {
	kind: "solved",
	captchaType: "pow",
	dimension: "userAccount",
	window: "24h",
} as CounterSpec;
for (let i = 0; i < 3; i++)
	await counters.incr(ECHO.address, servedIp, "203.0.113.7");
for (let i = 0; i < 5; i++)
	await counters.incr(ECHO.address, solvedUser, USER.address);
await counters.incr(ECHO.address, solvedUser, POW_USER.address);

// A session this user was served and has since moved on from, which the refresh names.
const REFRESH_IP = "203.0.113.9";
await db.storeSessionRecord({
	sessionId: "s-refreshed",
	createdAt: new Date(now - 30000),
	token: "tok-refreshed",
	score: 0.1,
	threshold: 0.5,
	scoreComponents: { baseScore: 0.1 },
	ipAddress: getCompositeIpAddress(REFRESH_IP),
	captchaType: CaptchaType.image,
	webView: false,
	iFrame: false,
	decryptedHeadHash: "",
	siteKey: ECHO.address,
	userSitekeyIpHash: hashUserIp(REFRESH_USER.address, REFRESH_IP, ECHO.address),
	refreshCount: 1,
	deleted: true,
} as unknown as Session);

// The sessions PoW solves are linked to.
const seedSession = async (
	sessionId: string,
	siteKey: string,
	extra: Partial<Session> = {},
): Promise<void> => {
	const session = {
		sessionId,
		createdAt: new Date(now - 10000),
		token: `token-${sessionId}`,
		score: 0.3,
		threshold: 0.5,
		scoreComponents: {
			baseScore: 0.25,
			lScore: 0.05,
			triggeredDetectors: [2, 7],
		},
		ipAddress: getCompositeIpAddress("203.0.113.7"),
		captchaType: CaptchaType.pow,
		webView: false,
		iFrame: true,
		decryptedHeadHash: `head-${sessionId}`,
		siteKey,
		bundleId: "bundle-a",
		headers: {
			"user-agent": UA,
			"accept-language": "en-GB",
		},
		ipInfo: {
			isValid: true,
			ip: "203.0.113.7",
			countryCode: "DE",
			isMobile: false,
		},
		userSitekeyIpHash: `hash-${sessionId}`,
		reason: "score-above-threshold",
		currentUrl: "https://example.com/checkout",
		iframeUrl: "https://widget.example.com/frame",
		d: { wd: 0, plugins: 3 },
		mode: "invisible",
		tcpMss: 1460,
		...extra,
	} as Session;
	await db.storeSessionRecord(session);
	await queue.cacheSession(
		sessionId,
		session as unknown as Record<string, unknown>,
	);
};
// Readings already on the session: ones the solve sent are attached by a background write that
// races the routing pass's read, in both providers.
await seedSession("s-echo", ECHO.address, {
	simdReadings: SIMD["simd-1"],
	simdReadingsStage: "frictionless",
} as Partial<Session>);
await seedSession("s-echo-no-coords", ECHO.address);
await seedSession("s-echo-zero", ECHO.address, {
	scoreComponents: { baseScore: 0.4 },
	webView: true,
	mode: undefined,
	iframeUrl: undefined,
} as Partial<Session>);
await seedSession("s-route-only", ROUTE_ONLY.address);
await seedSession("s-shadow", SHADOW.address);
await seedSession("s-shadow-rounds", SHADOW.address, {
	solvedImagesCount: 9,
} as Partial<Session>);
await seedSession("s-icon", ICON.address);
await seedSession("s-trap", TRAP.address);

const server: Server = await startProviderApi(env, false, 0);
const port = (server.address() as AddressInfo).port;
const json: [string, string] = ["Content-Type", "application/json"];
const origin: [string, string] = ["Origin", "https://example.com"];

type Issued = {
	challenge: string;
	difficulty: number;
	signature: string;
	timestamp: string;
};
const issue = async (
	dapp: string,
	sessionId: string,
	user = POW_USER.address,
): Promise<Issued> => {
	const response = await send(
		port,
		requestBytes({
			method: "POST",
			path: "/v1/prosopo/provider/client/captcha/pow",
			headers: [
				json,
				["Prosopo-Site-Key", dapp],
				["Prosopo-User", user],
				origin,
				["User-Agent", UA],
				["X-Forwarded-For", "203.0.113.7"],
			],
			body: JSON.stringify({ user, dapp, sessionId }),
		}),
	);
	const text = response.toString("utf8");
	const body = JSON.parse(text.slice(text.indexOf("\r\n\r\n") + 4));
	if (body.status !== "ok")
		throw new Error(`no challenge for ${dapp}: ${text}`);
	return {
		challenge: body.challenge,
		difficulty: body.difficulty,
		signature: body.signature.provider.challenge,
		timestamp: body.timestamp,
	};
};
const challenges = {
	echo: await issue(ECHO.address, "s-echo"),
	echoNoCoords: await issue(ECHO.address, "s-echo-no-coords"),
	echoZero: await issue(ECHO.address, "s-echo-zero"),
	routeOnly: await issue(ROUTE_ONLY.address, "s-route-only"),
	shadow: await issue(SHADOW.address, "s-shadow"),
	shadowRounds: await issue(SHADOW.address, "s-shadow-rounds"),
	icon: await issue(ICON.address, "s-icon"),
	trap: await issue(TRAP.address, "s-trap"),
};

// Let every fire-and-forget write of the issuance settle before the stores are dumped.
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
const seed = await dumpDatabase(DATABASE);
const redis = await dumpRedisHashes();
const seedStrings = await dumpStrings();

const HELLO = clientHello(
	0x0303,
	[0x1301, 0x1302, 0xc02b],
	[
		{ id: 0, data: sni("example.com") },
		{ id: 16, data: alpn(["h2"]) },
	],
).toString("base64");
const CONNECTION: [string, string][] = [
	["X-TLS-ClientHello", HELLO],
	["X-TLS-TCP-To-CHello-Us", "1234"],
	["X-TLS-CHello-To-Handshake-Us", "567"],
	["X-TLS-Syn-Ns", "1000000"],
	["X-TLS-Observed-TTL", "52"],
	["X-TLS-TCP-MSS", "1380"],
	["X-TLS-TCP-Window", "65535"],
	["X-TLS-TCP-Opts-Kinds", "134678786"],
];

type Ask = {
	dapp: string;
	user: string;
	token?: string;
	ip?: string;
	userAgent?: string;
	currentUrl?: string | null;
	connection?: boolean;
	extra?: Record<string, unknown>;
};
// A detector session is good for one request from the network it was assigned to, so each
// request gets its own, bound to bundle-a for the address it comes from.
const detectorBindings: [string, string][] = [];
const detectorSession = (ip: string): string => {
	const id = `det-a-${detectorBindings.length}`;
	detectorBindings.push([id, ip]);
	return id;
};
const frictionless = (ask: Ask): Step => ({
	method: "POST",
	path: "/v1/prosopo/provider/client/captcha/frictionless",
	headers: [
		json,
		origin,
		["Prosopo-Site-Key", ask.dapp],
		["Prosopo-User", ask.user],
		["User-Agent", ask.userAgent ?? UA],
		["X-Forwarded-For", ask.ip ?? "203.0.113.7"],
		["Accept-Language", "en-GB,en;q=0.9"],
		...(ask.connection ? CONNECTION : []),
	],
	body: JSON.stringify({
		dapp: ask.dapp,
		user: ask.user,
		token: ask.token ?? tok(ask.user),
		headHash: "head",
		detectorSessionId: detectorSession(ask.ip ?? "203.0.113.7"),
		...(ask.currentUrl !== null && {
			currentUrl: ask.currentUrl ?? "https://example.com/checkout?secret=1#x",
		}),
		...ask.extra,
	}),
});

const SALT = embedData(`0x${"ab".repeat(32)}`, [120, 45]);
const ZERO_SALT = embedData(`0x${"cd".repeat(32)}`, [0, 0]);
type Submission = {
	issued: Issued;
	dapp: string;
	salt?: string | null;
	behavioralData?: string;
	simdReadings?: string;
};
const submit = async (submission: Submission): Promise<Step> => ({
	method: "POST",
	path: "/v1/prosopo/provider/client/pow/solution",
	headers: [
		json,
		["Prosopo-Site-Key", submission.dapp],
		["Prosopo-User", POW_USER.address],
		origin,
		["User-Agent", UA],
		["X-Forwarded-For", "203.0.113.7"],
		...CONNECTION,
	],
	body: JSON.stringify({
		challenge: submission.issued.challenge,
		difficulty: submission.issued.difficulty,
		signature: {
			user: {
				timestamp: u8aToHex(POW_USER.sign(submission.issued.timestamp)),
			},
			provider: { challenge: submission.issued.signature },
		},
		user: POW_USER.address,
		dapp: submission.dapp,
		nonce: await solvePoW(
			submission.issued.challenge,
			submission.issued.difficulty,
		),
		...(submission.salt !== null && { salt: submission.salt ?? SALT }),
		...(submission.behavioralData && {
			behavioralData: submission.behavioralData,
		}),
		...(submission.simdReadings && { simdReadings: submission.simdReadings }),
	}),
});

type Planned = Step & { storeGlobal?: string };
const users = Array.from(
	{ length: 40 },
	(_, i) => getPair(`//RoutingFresh${i}`).address,
);
let next = 0;
const fresh = (): string => users[next++] as string;
const steps: Planned[] = [
	frictionless({
		dapp: ECHO.address,
		user: USER.address,
		connection: true,
		token: tok(USER.address, { triggeredDetectors: [1, 4] }),
		extra: {
			iframeUrl: "https://widget.example.com/x?y",
			mode: "invisible",
			simdReadings: "simd-1",
		},
	}),
	frictionless({
		dapp: ECHO.address,
		user: MOBILE_USER.address,
		ip: "198.51.100.40",
		userAgent: IPHONE_UA,
		currentUrl: null,
		token: tok(MOBILE_USER.address, {
			userAgent: hashUserAgent(IPHONE_UA),
			d: undefined,
		}),
	}),
	frictionless({
		dapp: ECHO.address,
		user: fresh(),
		ip: "192.0.2.50",
	}),
	frictionless({
		dapp: ECHO.address,
		user: REFRESH_USER.address,
		ip: REFRESH_IP,
		extra: { refreshOf: "s-refreshed" },
	}),
	frictionless({
		dapp: ECHO.address,
		user: RULE_USER.address,
		ip: "203.0.113.8",
	}),
	frictionless({
		dapp: ECHO.address,
		user: REUSE_USER.address,
		ip: "203.0.113.8",
	}),
	frictionless({
		dapp: ECHO.address,
		user: REUSE_USER.address,
		ip: "203.0.113.8",
	}),
	frictionless({ dapp: TRAFFIC.address, user: fresh(), ip: "198.51.100.30" }),
	frictionless({ dapp: SHADOW.address, user: fresh() }),
	((user: string) =>
		frictionless({
			dapp: SHADOW.address,
			user,
			ip: "192.0.2.51",
			token: tok(user, { score: 0.9, triggeredDetectors: [1, 4, 9] }),
		}))(fresh()),
	frictionless({ dapp: ROUTE_ONLY.address, user: fresh() }),
	frictionless({ dapp: ICON.address, user: fresh() }),
	frictionless({ dapp: ICON_OFF.address, user: fresh() }),
	frictionless({ dapp: FRACTION.address, user: fresh() }),
	frictionless({ dapp: TRAP.address, user: fresh() }),
	frictionless({ dapp: SPIN.address, user: fresh() }),
	frictionless({ dapp: BAD_SHAPE.address, user: fresh() }),
	frictionless({ dapp: BAD_JSON.address, user: fresh() }),
	frictionless({ dapp: PINNED.address, user: PINNED_USER.address }),
	frictionless({ dapp: PINNED.address, user: PINNED_USER.address }),
	frictionless({ dapp: LIMITED.address, user: fresh() }),
	await submit({
		issued: challenges.echo,
		dapp: ECHO.address,
		behavioralData: "behaviour-touch",
	}),
	await submit({
		issued: challenges.echoNoCoords,
		dapp: ECHO.address,
		salt: null,
	}),
	await submit({
		issued: challenges.echoZero,
		dapp: ECHO.address,
		salt: ZERO_SALT,
	}),
	await submit({ issued: challenges.routeOnly, dapp: ROUTE_ONLY.address }),
	await submit({ issued: challenges.shadow, dapp: SHADOW.address }),
	await submit({
		issued: challenges.shadowRounds,
		dapp: SHADOW.address,
		behavioralData: "behaviour-touch",
	}),
	await submit({ issued: challenges.icon, dapp: ICON.address }),
	await submit({ issued: challenges.trap, dapp: TRAP.address, salt: null }),
	{
		...frictionless({ dapp: PLAIN.address, user: fresh() }),
		storeGlobal: "echo",
	},
	frictionless({ dapp: LIMITED.address, user: fresh() }),
	frictionless({ dapp: ROUTE_ONLY.address, user: fresh() }),
];
for (const [id, ip] of detectorBindings) {
	await queue.cacheDetectorBundle(id, { bundleId: "bundle-a", ip });
	seedStrings.push({ key: `cache:detector:${id}`, raw: (await client.get(`cache:detector:${id}`)) ?? null });
}
const exchanges: Json[] = [];
for (const step of steps) {
	let before: Json | undefined;
	if (step.storeGlobal) {
		await db.upsertDecisionMachineArtifact(
			artifact(step.storeGlobal, DecisionMachineScope.Global),
		);
		invalidateAllDecisionMachineArtifactCaches();
		const collections = await dumpDatabase(DATABASE);
		const [collection, documents] =
			Object.entries(collections).find(([, documents]) =>
				(documents as { scope?: string }[]).some(
					(document) => document.scope === "global",
				),
			) ?? [];
		if (!collection || !documents)
			throw new Error("the global machine was not stored");
		before = {
			collection,
			artifacts: (documents as { scope?: string }[]).filter(
				(document) => document.scope === "global",
			) as unknown as Json,
		};
	}
	const bytes = requestBytes(step);
	const sentAt = Date.now();
	exchanges.push({
		request: bytes.toString("base64"),
		response: (await send(port, bytes)).toString("base64"),
		at: sentAt,
		...(before && { before }),
	});
}
await settleStores();
const after = await dumpDatabase(DATABASE);
const stringsAfter = await dumpStrings();
await client.quit();
await new Promise<void>((resolve) => server.close(() => resolve()));
await ipapi.close();
writeFileSync(
	fileURLToPath(new URL("./routing-live-vectors.json", import.meta.url)),
	`${JSON.stringify({
		database: DATABASE,
		variables: {
			...variables,
			PROSOPO_IPAPI_URL: "{{IPAPI_URL}}",
			PROSOPO_DETECTOR_POOL_DIR: "{{POOL_DIR}}",
			REDIS_CONNECTION_URL: RECORDED_REDIS_URL,
		},
		ipapi: IPAPI,
		poolFiles,
		seed,
		redis,
		seedStrings,
		payloads: PAYLOADS,
		simd: SIMD,
		behaviour: BEHAVIOUR,
		exchanges,
		after: { sessions: after.sessions, powcaptchas: after.powcaptchas },
		stringsAfter,
	})}\n`,
);
console.log(`wrote routing-live-vectors.json (${steps.length} requests)`);
process.exit(0);
