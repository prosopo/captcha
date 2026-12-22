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

// Runs the TypeScript ipinfo backends on scenarios described as JSON (fake MaxMind readers,
// fake fetch responses) and records results, requests and log lines into vectors.json, which
// equivalence.rs replays against the Rust with the same fakes.

import { writeFileSync } from "node:fs";
import net from "node:net";
import { fileURLToPath } from "node:url";
import type { Asn, City, Country, ReaderModel } from "@maxmind/geoip2-node";
import type { LogRecordFn, Logger } from "@prosopo/logger";
import { IpInfoService, isNonRoutable } from "../../src/IpInfoService.js";
import { IpapiBackend, parseAbuserScore, parseAccountSighting, parseDetectorRisk, parseReputationScore, parseSharedReason } from "../../src/backends/ipapi.js";
import { MaxMindBackend } from "../../src/backends/maxmind.js";
import { LookupCache, type LookupCacheConfig } from "../../src/lookupCache.js";
import type { IPInfoResponse } from "@prosopo/types";

// The vectors are what Node 24, the production runtime, produces.
if (!process.version.startsWith("v24.")) {
	throw new Error(`this generator must run on Node 24 (the production runtime), not ${process.version}`);
}

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

/** What a fake reader accessor does: return a model (geoip2-node's camelCase shape), or throw. */
type Behaviour = { model: Json } | { throws: { name: string; message: string } } | "unsupported";

type ReaderSpec = { opens: boolean; city?: Behaviour; country?: Behaviour; asn?: Behaviour };

type MaxMindScenario = {
	label: string;
	cityDb?: ReaderSpec;
	asnDb?: ReaderSpec;
	calls: { op: "lookup" | "countryCode"; ip: string }[];
};

type FetchSpec =
	| { status: number; statusText: string; body: string }
	| { networkError: string }
	| { abort: true };

type IpapiScenario = { label: string; apiKey?: string; timeoutMs?: number; ip: string; response: FetchSpec };

type ServiceScenario = {
	label: string;
	maxmind?: MaxMindScenario;
	ipapi?: { response: FetchSpec };
	calls: { op: "lookup" | "country"; ip: string }[];
};

type LogLine = { level: string; msg: string };

const capture = (): { logger: Logger; lines: LogLine[] } => {
	const lines: LogLine[] = [];
	const at = (level: string) => (fn: LogRecordFn) => {
		lines.push({ level, msg: fn().msg ?? "" });
	};
	const logger = {
		info: at("info"),
		debug: at("debug"),
		warn: at("warn"),
		error: at("error"),
		trace: at("trace"),
		fatal: at("fatal"),
	} as unknown as Logger;
	return { logger, lines };
};

const accessor = (behaviour: Behaviour | undefined) => (): unknown => {
	if (behaviour === undefined || behaviour === "unsupported") {
		throw new Error("database does not support this lookup");
	}
	if ("throws" in behaviour) {
		const error = new Error(behaviour.throws.message);
		error.name = behaviour.throws.name;
		throw error;
	}
	return JSON.parse(JSON.stringify(behaviour.model));
};

const fakeReader = (spec: ReaderSpec): ReaderModel =>
	({
		city: accessor(spec.city) as () => City,
		country: accessor(spec.country) as () => Country,
		asn: accessor(spec.asn) as () => Asn,
	}) as unknown as ReaderModel;

const CITY_PATH = "/dbs/geo.mmdb";
const ASN_PATH = "/dbs/asn.mmdb";

const maxmindBackend = (scenario: MaxMindScenario, logger: Logger): MaxMindBackend =>
	new MaxMindBackend({
		cityDbPath: scenario.cityDb ? CITY_PATH : undefined,
		asnDbPath: scenario.asnDb ? ASN_PATH : undefined,
		logger,
		openReader: async (path: string): Promise<ReaderModel> => {
			const spec = path === CITY_PATH ? scenario.cityDb : scenario.asnDb;
			if (!spec?.opens) throw new Error(`no database at ${path}`);
			return fakeReader(spec);
		},
	});

const fakeFetch = (spec: FetchSpec, requests: Json[]) =>
	async (url: string, init: RequestInit): Promise<Response> => {
		requests.push({
			url,
			method: init.method ?? null,
			headers: init.headers as Json,
			body: init.body === undefined ? null : String(init.body),
		});
		if ("networkError" in spec) throw new TypeError(spec.networkError);
		if ("abort" in spec) {
			const error = new Error("This operation was aborted");
			error.name = "AbortError";
			throw error;
		}
		return new Response(spec.body, { status: spec.status, statusText: spec.statusText });
	};

const city = (overrides: { [key: string]: Json } = {}): Json => ({
	country: { isoCode: "US", names: { en: "United States" } },
	city: { names: { en: "Mountain View" } },
	subdivisions: [{ names: { en: "California" } }, { names: { en: "Santa Clara" } }],
	location: { latitude: 37.4, longitude: -122.1, timeZone: "America/Los_Angeles" },
	traits: {},
	...overrides,
});

const country = (overrides: { [key: string]: Json } = {}): Json => ({
	country: { isoCode: "DE", names: { en: "Germany" } },
	traits: {},
	...overrides,
});

const asn = (overrides: { [key: string]: Json } = {}): Json => ({
	autonomousSystemNumber: 15169,
	autonomousSystemOrganization: "Google LLC",
	...overrides,
});

const badMethod: Behaviour = { throws: { name: "BadMethodCallError", message: "The city() method cannot be used with the GeoLite2-Country database" } };
const notFound: Behaviour = { throws: { name: "AddressNotFoundError", message: "The address 8.8.8.8 is not in the database" } };
const invalid: Behaviour = { throws: { name: "ValueError", message: "x is invalid" } };

const USER_TYPES = ["business", "cafe", "cellular", "college", "consumer_privacy_network", "content_delivery_network", "dialup", "government", "hosting", "library", "military", "residential", "router", "school", "search_engine_spider", "traveler", "unknown_type"];

const twice = (ip: string): MaxMindScenario["calls"] => [
	{ op: "lookup", ip },
	{ op: "countryCode", ip },
	{ op: "lookup", ip },
	{ op: "countryCode", ip },
];

const maxmindScenarios: MaxMindScenario[] = [
	{ label: "nothing configured", calls: twice("8.8.8.8") },
	{ label: "city db", cityDb: { opens: true, city: { model: city() } }, calls: twice("8.8.8.8") },
	{ label: "city db that fails to open", cityDb: { opens: false }, calls: twice("8.8.8.8") },
	{ label: "country db behind cityDbPath", cityDb: { opens: true, city: badMethod, country: { model: country() } }, calls: twice("8.8.8.8") },
	{ label: "country db, country fails", cityDb: { opens: true, city: badMethod, country: notFound }, calls: twice("8.8.8.8") },
	{ label: "city not found", cityDb: { opens: true, city: notFound, country: { model: country() } }, calls: twice("8.8.8.8") },
	{ label: "city invalid address", cityDb: { opens: true, city: invalid }, calls: twice("x") },
	{ label: "asn only", asnDb: { opens: true, asn: { model: asn() } }, calls: twice("8.8.8.8") },
	{ label: "asn fails", asnDb: { opens: true, asn: notFound }, calls: twice("8.8.8.8") },
	{ label: "both", cityDb: { opens: true, city: { model: city() } }, asnDb: { opens: true, asn: { model: asn() } }, calls: twice("8.8.8.8") },
	{ label: "both, asn db fails to open", cityDb: { opens: true, city: { model: city() } }, asnDb: { opens: false }, calls: twice("8.8.8.8") },
	{
		label: "traits from geo win over asn",
		cityDb: { opens: true, city: { model: city({ traits: { autonomousSystemNumber: 1, autonomousSystemOrganization: "Geo Org", userType: "hosting", isAnonymousVpn: true, isTorExitNode: true, isPublicProxy: false, isResidentialProxy: true, isHostingProvider: true, isSatelliteProvider: true } }) } },
		asnDb: { opens: true, asn: { model: asn() } },
		calls: twice("8.8.8.8"),
	},
	{ label: "empty city model", cityDb: { opens: true, city: { model: {} } }, calls: twice("1.1.1.1") },
	{ label: "city without traits", cityDb: { opens: true, city: { model: { country: { isoCode: "FR" } } } }, calls: twice("1.1.1.1") },
	{ label: "city without subdivisions", cityDb: { opens: true, city: { model: city({ subdivisions: [] }) } }, calls: twice("1.1.1.1") },
	{ label: "country without names", cityDb: { opens: true, city: badMethod, country: { model: { country: {} } } }, calls: twice("1.1.1.1") },
	...USER_TYPES.map((userType): MaxMindScenario => ({
		label: `user type ${userType}`,
		cityDb: { opens: true, city: { model: city({ traits: { userType } }) } },
		calls: [{ op: "lookup", ip: "8.8.4.4" }],
	})),
];

const json = (value: Json): string => JSON.stringify(value);

const fullResponse = {
	ip: "8.8.8.8",
	rir: "ARIN",
	is_bogon: false,
	is_mobile: false,
	is_satellite: false,
	is_crawler: false,
	is_datacenter: true,
	is_tor: false,
	is_proxy: false,
	is_vpn: true,
	is_abuser: false,
	datacenter: { datacenter: "Google", network: "8.8.8.0/24" },
	company: { name: "Google LLC", abuser_score: "0.0012 (Low)", domain: "google.com", type: "hosting", network: "8.8.8.0/24", whois: "" },
	asn: { asn: 15169, abuser_score: "0.004 (Low)", route: "8.8.8.0/24", descr: "GOOGLE", country: "us", active: true, org: "Google LLC", domain: "google.com", abuse: "", type: "business", created: "", updated: "", rir: "arin", whois: "" },
	location: { is_eu_member: false, calling_code: "1", currency_code: "USD", continent: "NA", country: "United States", country_code: "US", state: "California", city: "Mountain View", latitude: 37.4, longitude: -122.1, zip: "", timezone: "America/Los_Angeles", local_time: "", local_time_unix: 0, is_dst: false },
	vpn: { ip: "8.8.8.8", service: "SomeVPN", url: "", type: "exit_node", last_seen: 0, last_seen_str: "", country_code: "US", city_name: "", latitude: 0, longitude: 0 },
	elapsed_ms: 1.2,
};

const ok = (body: Json): FetchSpec => ({ status: 200, statusText: "OK", body: json(body) });

const ipapiScenarios: IpapiScenario[] = [
	{ label: "full", ip: "8.8.8.8", apiKey: "secret", response: ok(fullResponse) },
	{ label: "no key", ip: "8.8.8.8", response: ok(fullResponse) },
	{ label: "empty key", ip: "8.8.8.8", apiKey: "", response: ok(fullResponse) },
	{ label: "minimal", ip: "1.1.1.1", response: ok({ ip: "1.1.1.1" }) },
	{ label: "bogon", ip: "10.0.0.1", response: ok({ ...fullResponse, is_bogon: true }) },
	{ label: "empty company name falls back to datacenter", ip: "8.8.8.8", response: ok({ ...fullResponse, company: { ...fullResponse.company, name: "" } }) },
	{ label: "no company", ip: "8.8.8.8", response: ok({ ...fullResponse, company: undefined }) },
	{ label: "no asn", ip: "8.8.8.8", response: ok({ ...fullResponse, asn: undefined }) },
	{ label: "scores", ip: "8.8.8.8", response: ok({ ...fullResponse, asn: { ...fullResponse.asn, abuser_score: "1e-3 (Low)" }, company: { ...fullResponse.company, abuser_score: " 0.5" } }) },
	{ label: "score not a number", ip: "8.8.8.8", response: ok({ ...fullResponse, asn: { ...fullResponse.asn, abuser_score: "n/a" } }) },
	{ label: "score null", ip: "8.8.8.8", response: ok({ ...fullResponse, asn: { ...fullResponse.asn, abuser_score: null } }) },
	{ label: "score is a number", ip: "8.8.8.8", response: ok({ ...fullResponse, asn: { ...fullResponse.asn, abuser_score: 0.5 } }) },
	{ label: "server error", ip: "8.8.8.8", response: { status: 500, statusText: "Internal Server Error", body: "oops" } },
	{ label: "rate limited", ip: "8.8.8.8", response: { status: 429, statusText: "Too Many Requests", body: "" } },
	{ label: "teapot", ip: "8.8.8.8", response: { status: 418, statusText: "I'm a Teapot", body: "" } },
	{ label: "network error", ip: "8.8.8.8", response: { networkError: "fetch failed" } },
	{ label: "timeout", ip: "8.8.8.8", timeoutMs: 250, response: { abort: true } },
	{ label: "empty ip", ip: "", response: ok(fullResponse) },
	{ label: "unicode ip", ip: "é ", response: ok({ ...fullResponse, ip: "é" }) },
];

const PARSE_SCORES: (string | undefined)[] = [undefined, "", " ", "0.0012 (Low)", "0.0012", "1", "-0.5 (x)", ".5", "5.", "1e3", "1e", "1e+2", "Infinity", "-Infinity (x)", "abc", "0x10", "1,5", " 0.3", "\t0.3", " 0.3", "0.3abc", "+.7", "-", "."];

const ROUTABILITY: string[] = [
	"127.0.0.1", "10.1.2.3", "192.168.0.1", "169.254.1.1", "0.0.0.0", "172.15.0.1", "172.16.0.1", "172.31.255.255", "172.32.0.1", "172.", "172.abc",
	"172.016.0.1", "172. 20.0.1", "172.+20.0.1", "172.-20.0.1", "8.8.8.8", "::1", "::", "::ffff:127.0.0.1", "::FFFF:10.0.0.1", "::ffff:8.8.8.8",
	"fc00::1", "FD00::1", "fe80::1", "FEBF::1", "fec0::1", "fcxyz", "2001:db8::1", "", "127", "1.2.3.4", "::ffff:", "::ffff:fe80::1",
];

const ADDRESSES: string[] = [
	...ROUTABILITY, "1.2.3", "1.2.3.4.5", "256.1.1.1", "01.2.3.4", "1.2.3.04", " 1.2.3.4", "1.2.3.4 ", "::ffff:1.2.3.4", "1::", "1:2:3:4:5:6:7:8", "1:2:3:4:5:6:7:8:9",
	"fe80::1%eth0", "fe80::1%", "fe80::1%en0.1", "fe80::1%a b", "::1.2.3.4", "1:2:3:4:5:6:1.2.3.4", "g::1", "12345::1", "1:::2", ":1:2::", "[::1]", "::0:0:0:0:0:0:0", "localhost",
];

PARSE_SCORES.push("0.5abc (Low)", "Infinity (x)", "+Infinity", "0b11", "0o7", "0X1f", "-0x10", "0x", "1_0", "1e309", "-0", "\u00a00.25", "0.25\u00a0", "\ufeff1", "\u00851", "١", "NaN", "infinity", "inf", "1e-400", "00.5", "1.e2", ".e2");

ROUTABILITY.push("172.16abc.0.1", "172.0016.0.1", "172.16\n.0.1", "172.١٦.0.1", "172.16 .0.1", "172.1e1.0.1", "172.0x10.0.1", "172.31", "172.32abc.0.1", "172.", "::ffff:172.16x.0.1", "172.016", "172.15.0.1");

// The reputation section as it arrives: cast from JSON, so any shape. null stands for an
// absent section.
const REPUTATIONS: Json[] = [
	null, {}, [], "x", 0, true,
	{ detector_risk: 0.42 }, { detector_risk: 0 }, { detector_risk: 1 }, { detector_risk: -0 }, { detector_risk: null }, { detector_risk: -0.1 }, { detector_risk: 1.5 },
	{ detector_risk: 1.0000000000000002 }, { detector_risk: "0.5" }, { detector_risk: true }, { detector_risk: [0.5] }, { detector_risk: 5e-324 },
	{ assessment: { state: "scored", score: 0.476, band: "elevated" } }, { assessment: { state: "scored", score: 0 } }, { assessment: { state: "scored", score: 1 } },
	{ assessment: { state: "scored", score: -0 } }, { assessment: { state: "no_evidence" } }, { assessment: { state: "no_evidence", score: 0.9 } }, { assessment: { score: 0.9 } },
	{ assessment: { state: "scored", score: -0.1 } }, { assessment: { state: "scored", score: 1.5 } }, { assessment: { state: "scored", score: "0.9" } }, { assessment: { state: "scored", score: null } },
	{ assessment: { state: "scored" } }, { assessment: { state: "Scored", score: 0.5 } }, { assessment: { state: "scored", score: 0.5, band: "" } }, { assessment: { state: "scored", score: 0.5, band: null } },
	{ assessment: { state: "scored", score: 0.5, band: 3 } }, { assessment: null }, { assessment: "scored" }, { assessment: [] }, { assessment: { state: ["scored"], score: 0.5 } },
	{ assessment: { state: "scored", score: 0.25, band: "low" }, detector_risk: 0.75, shared_reason: "mobile" },
];

REPUTATIONS.push(
	...["mobile", "private_relay", "crawler", "many_accounts", "attested_device", "something_new", "MOBILE", " mobile", "", null, 3, true, ["mobile"], { mobile: true }].map(
		(shared_reason: Json): Json => ({ shared_reason }),
	),
	{ assessment: { state: "scored", score: 0.9, band: "high" }, detector_risk: 0.1, shared_reason: "private_relay", extra: 1 },
);

for (const reputation of REPUTATIONS) {
	ipapiScenarios.push({
		label: `reputation ${json(reputation)}`,
		ip: "8.8.8.8",
		response: ok(reputation === null ? fullResponse : { ...fullResponse, reputation }),
	});
}
for (const crawler of [{ is_crawler: true, crawler: "GoogleBot" }, { is_crawler: true }, { is_crawler: false }, { is_crawler: true, crawler: "" }, { is_crawler: true, crawler: "Bingbot é😀\"" }]) {
	ipapiScenarios.push({ label: `crawler ${json(crawler)}`, ip: "8.8.8.8", response: ok({ ...fullResponse, ...crawler }) });
}
ipapiScenarios.push({
	label: "abuser scores are not a reputation score",
	ip: "8.8.8.8",
	response: ok({ ...fullResponse, is_abuser: true, asn: { asn: 1, abuser_score: "0.9 (Very High)" }, company: { name: "Example", abuser_score: "0.9 (Very High)" } }),
});

// A reputation account body as it arrives: cast from JSON, so any shape. null stands for no body.
const ACCOUNT_BODIES: Json[] = [
	null, {}, [], "known", 0, true,
	{ known: true, user_agents_7d: 3, device_types: ["iOS", "Mac"] }, { known: false }, { known: true }, { known: "true", user_agents_7d: 1 }, { known: 1, user_agents_7d: 1 },
	{ known: true, user_agents_7d: -1 }, { known: true, user_agents_7d: 1.5 }, { known: true, user_agents_7d: 0 }, { known: true, user_agents_7d: -0 }, { known: true, user_agents_7d: "2" },
	{ known: true, user_agents_7d: null }, { known: true, user_agents_7d: 1e21 }, { known: true, user_agents_7d: 9007199254740993 }, { known: true, user_agents_7d: 2.0000000000000004 },
	{ known: true, user_agents_7d: 1, device_types: ["iOS", 3, null, "", ["x"], { a: 1 }, "Android"] }, { known: true, user_agents_7d: 1, device_types: "iOS" }, { known: true, user_agents_7d: 1, device_types: null },
	{ known: true, user_agents_7d: 1, device_types: { 0: "iOS" } }, { known: true, user_agents_7d: 4, device_types: [], first_seen: "x", last_seen: 3 },
];

type SightingScenario = { label: string; baseUrl: string; siteKey: string; account: string; timeoutMs?: number; response: FetchSpec };

const sightingScenarios: SightingScenario[] = [
	{ label: "known", baseUrl: "https://api.ipapi.test/", siteKey: "5Site", account: "5User/x", response: ok({ known: true, user_agents_7d: 2, device_types: [] }) },
	{ label: "path replaced", baseUrl: "https://ipapi.example/api", siteKey: "5Site", account: "5User", response: ok({ known: true, user_agents_7d: 1, device_types: ["iOS"] }) },
	{ label: "query and port dropped", baseUrl: "http://ipapi.example:8080/x/y?z=1#f", siteKey: "5Site", account: "5User", response: ok({ known: true, user_agents_7d: 1 }) },
	{ label: "encoded", baseUrl: "https://ipapi.example/", siteKey: "a b?c#d&e=f", account: "é😀%41/..;!~*'()", response: ok({ known: true, user_agents_7d: 1 }) },
	{ label: "dot segments", baseUrl: "https://ipapi.example/", siteKey: "..", account: ".", response: ok({ known: true, user_agents_7d: 1 }) },
	{ label: "unknown", baseUrl: "https://ipapi.example/", siteKey: "5Site", account: "5User", response: ok({ known: false }) },
	{ label: "not found", baseUrl: "https://ipapi.example/", siteKey: "5Site", account: "5User", response: { status: 404, statusText: "Not Found", body: json({ error: "not found" }) } },
	{ label: "server error", baseUrl: "https://ipapi.example/", siteKey: "5Site", account: "5User", response: { status: 500, statusText: "Internal Server Error", body: "oops" } },
	{ label: "not json", baseUrl: "https://ipapi.example/", siteKey: "5Site", account: "5User", response: { status: 200, statusText: "OK", body: "<html>" } },
	{ label: "null body", baseUrl: "https://ipapi.example/", siteKey: "5Site", account: "5User", response: { status: 200, statusText: "OK", body: "null" } },
	{ label: "unreachable", baseUrl: "https://ipapi.example/", siteKey: "5Site", account: "5User", response: { networkError: "connection refused" } },
	{ label: "too slow", baseUrl: "https://ipapi.example/", siteKey: "5Site", account: "5User", timeoutMs: 5, response: { abort: true } },
	{ label: "no site", baseUrl: "https://ipapi.example/", siteKey: "", account: "5User", response: ok({ known: true, user_agents_7d: 1 }) },
	{ label: "no account", baseUrl: "https://ipapi.example/", siteKey: "5Site", account: "", response: ok({ known: true, user_agents_7d: 1 }) },
	{ label: "bad base url", baseUrl: "not a url", siteKey: "5Site", account: "5User", response: ok({ known: true, user_agents_7d: 1 }) },
];

// LookupCache runs against a fake clock (Date.now) and an inner lookup that answers from a
// queue of outcomes. A "lookup" step starts every listed address at once and waits for them
// all, so a repeated address in one step is a concurrent lookup.
type CacheStep = { op: "lookup"; ips: string[] } | { op: "advance"; ms: number };
type CacheScenario = { label: string; config: LookupCacheConfig; outcomes: ("valid" | "invalid")[]; steps: CacheStep[] };

const cacheScenarios: CacheScenario[] = [
	{ label: "repeat lookup is cached", config: { ttlMs: 1000, maxEntries: 10 }, outcomes: [], steps: [{ op: "lookup", ips: ["8.8.8.8"] }, { op: "lookup", ips: ["8.8.8.8"] }] },
	{ label: "concurrent lookups share one call", config: { ttlMs: 1000, maxEntries: 10 }, outcomes: [], steps: [{ op: "lookup", ips: ["8.8.8.8", "8.8.8.8", "8.8.8.8", "1.1.1.1", "8.8.8.8"] }, { op: "lookup", ips: ["8.8.8.8"] }] },
	{ label: "expiry", config: { ttlMs: 1000, maxEntries: 10 }, outcomes: [], steps: [{ op: "lookup", ips: ["8.8.8.8"] }, { op: "advance", ms: 999 }, { op: "lookup", ips: ["8.8.8.8"] }, { op: "advance", ms: 1 }, { op: "lookup", ips: ["8.8.8.8"] }, { op: "advance", ms: 1001 }, { op: "lookup", ips: ["8.8.8.8"] }] },
	{ label: "a hit does not extend the ttl", config: { ttlMs: 1000, maxEntries: 10 }, outcomes: [], steps: [{ op: "lookup", ips: ["a"] }, { op: "advance", ms: 600 }, { op: "lookup", ips: ["a"] }, { op: "advance", ms: 600 }, { op: "lookup", ips: ["a"] }] },
	{ label: "failed lookup is not remembered", config: { ttlMs: 1000, maxEntries: 10 }, outcomes: ["invalid", "valid"], steps: [{ op: "lookup", ips: ["8.8.8.8"] }, { op: "lookup", ips: ["8.8.8.8"] }, { op: "lookup", ips: ["8.8.8.8"] }] },
	{ label: "concurrent callers share a failure", config: { ttlMs: 1000, maxEntries: 10 }, outcomes: ["invalid"], steps: [{ op: "lookup", ips: ["8.8.8.8", "8.8.8.8"] }, { op: "lookup", ips: ["8.8.8.8"] }] },
	{ label: "lru eviction", config: { ttlMs: 1000, maxEntries: 2 }, outcomes: [], steps: [{ op: "lookup", ips: ["1.1.1.1"] }, { op: "lookup", ips: ["2.2.2.2"] }, { op: "lookup", ips: ["1.1.1.1"] }, { op: "lookup", ips: ["3.3.3.3"] }, { op: "lookup", ips: ["1.1.1.1"] }, { op: "lookup", ips: ["2.2.2.2"] }, { op: "lookup", ips: ["3.3.3.3"] }] },
	{ label: "expired entries still count towards the bound", config: { ttlMs: 100, maxEntries: 2 }, outcomes: [], steps: [{ op: "lookup", ips: ["a", "b"] }, { op: "advance", ms: 200 }, { op: "lookup", ips: ["c"] }, { op: "lookup", ips: ["b"] }, { op: "lookup", ips: ["c"] }] },
	{ label: "max entries 0 still keeps one", config: { ttlMs: 1000, maxEntries: 0 }, outcomes: [], steps: [{ op: "lookup", ips: ["a"] }, { op: "lookup", ips: ["a"] }, { op: "lookup", ips: ["b"] }, { op: "lookup", ips: ["a"] }, { op: "lookup", ips: ["b"] }] },
	{ label: "max entries 1", config: { ttlMs: 1000, maxEntries: 1 }, outcomes: [], steps: [{ op: "lookup", ips: ["a", "b"] }, { op: "lookup", ips: ["a", "b"] }] },
	{ label: "ttl 0 never hits", config: { ttlMs: 0, maxEntries: 10 }, outcomes: [], steps: [{ op: "lookup", ips: ["a"] }, { op: "lookup", ips: ["a"] }] },
	{ label: "failures do not evict", config: { ttlMs: 1000, maxEntries: 1 }, outcomes: ["valid", "invalid"], steps: [{ op: "lookup", ips: ["a"] }, { op: "lookup", ips: ["b"] }, { op: "lookup", ips: ["a"] }] },
];

const runCacheScenario = async (scenario: CacheScenario): Promise<Json[]> => {
	const cache = new LookupCache(scenario.config);
	const outcomes = [...scenario.outcomes];
	const results: Json[] = [];
	for (const step of scenario.steps) {
		if (step.op === "advance") {
			fakeNow += step.ms;
			continue;
		}
		const calls: string[] = [];
		const lookup = async (ip: string): Promise<IPInfoResponse> => {
			calls.push(ip);
			await Promise.resolve();
			return outcomes.shift() === "invalid"
				? { isValid: false, error: "Request timed out after 700ms", ip }
				: { isValid: true, ip, isVPN: false, isTor: false, isProxy: false, isDatacenter: false, isAbuser: false, isMobile: false, isSatellite: false, isCrawler: false };
		};
		const answers = await Promise.all(step.ips.map((ip) => cache.getOrLookup(ip, lookup)));
		results.push({ calls, valid: answers.map((answer) => answer.isValid) });
	}
	return results;
};

let fakeNow = 1_767_225_600_000;
const realDateNow = Date.now;

const run = async (): Promise<void> => {
	const maxmind = [];
	for (const scenario of maxmindScenarios) {
		const { logger, lines } = capture();
		const backend = maxmindBackend(scenario, logger);
		await backend.initialize();
		const results: Json[] = [];
		for (const call of scenario.calls) {
			results.push(
				call.op === "lookup"
					? json((await backend.lookup(call.ip)) as unknown as Json)
					: (backend.countryCode(call.ip) ?? null),
			);
		}
		maxmind.push({ scenario, available: backend.isAvailable(), results, logs: lines });
	}

	const ipapi = [];
	for (const scenario of ipapiScenarios) {
		const requests: Json[] = [];
		const backend = new IpapiBackend({
			baseUrl: "https://ipapi.example/api",
			apiKey: scenario.apiKey,
			timeoutMs: scenario.timeoutMs,
			fetch: fakeFetch(scenario.response, requests),
		});
		const result = await backend.lookup(scenario.ip);
		ipapi.push({ scenario, result: json(result as unknown as Json), requests });
	}

	const serviceScenarios: ServiceScenario[] = [];
	for (const [index, maxmindScenario] of [undefined, ...maxmindScenarios.slice(0, 12)].entries()) {
		for (const ipapiResponse of [undefined, ok(fullResponse), { status: 500, statusText: "Internal Server Error", body: "" }, ok({ ...fullResponse, is_bogon: true })] as (FetchSpec | undefined)[]) {
			serviceScenarios.push({
				label: `maxmind ${index} ipapi ${ipapiResponse ? ("status" in ipapiResponse ? ipapiResponse.status : "x") : "none"}`,
				maxmind: maxmindScenario,
				ipapi: ipapiResponse ? { response: ipapiResponse } : undefined,
				calls: [
					{ op: "lookup", ip: "8.8.8.8" },
					{ op: "country", ip: "8.8.8.8" },
					{ op: "lookup", ip: "10.0.0.1" },
					{ op: "country", ip: "fe80::1" },
					{ op: "lookup", ip: "8.8.8.8" },
				],
			});
		}
	}

	const service = [];
	for (const scenario of serviceScenarios) {
		const { logger, lines } = capture();
		const requests: Json[] = [];
		const ipInfo = new IpInfoService(
			{ logger },
			{
				maxmind: scenario.maxmind ? maxmindBackend(scenario.maxmind, logger) : null,
				ipapi: scenario.ipapi
					? new IpapiBackend({ baseUrl: "https://ipapi.example/api", fetch: fakeFetch(scenario.ipapi.response, requests) })
					: null,
			},
		);
		await ipInfo.initialize();
		const results: Json[] = [];
		for (const call of scenario.calls) {
			results.push(
				call.op === "lookup"
					? json((await ipInfo.lookup(call.ip)) as unknown as Json)
					: (ipInfo.country(call.ip) ?? null),
			);
		}
		service.push({ scenario, available: ipInfo.isAvailable(), results, logs: lines });
	}

	// Built from config rather than injected; a non-empty ipapi URL is only checked for
	// availability, since a lookup would go to the network.
	const PATHS: (string | undefined)[] = [undefined, "", "/nonexistent/prosopo-equivalence/db.mmdb"];
	const configured = [];
	for (const cityPath of PATHS) {
		for (const asnPath of PATHS) {
			for (const ipapiUrl of [undefined, "", "https://ipapi.example/api"]) {
				const { logger, lines } = capture();
				const ipInfo = new IpInfoService({
					logger,
					maxmindCityDbPath: cityPath,
					maxmindAsnDbPath: asnPath,
					ipapiUrl,
				});
				const availableBefore = ipInfo.isAvailable();
				await ipInfo.initialize();
				const result = ipapiUrl ? null : json((await ipInfo.lookup("8.8.8.8")) as unknown as Json);
				configured.push({
					config: { cityPath: cityPath ?? null, asnPath: asnPath ?? null, ipapiUrl: ipapiUrl ?? null },
					availableBefore,
					available: ipInfo.isAvailable(),
					result,
					logs: lines,
				});
			}
		}
	}

	Date.now = (): number => fakeNow;
	const lookupCache = [];
	for (const scenario of cacheScenarios) {
		lookupCache.push({ scenario, results: await runCacheScenario(scenario) });
	}
	const accountSighting = [];
	for (const scenario of sightingScenarios) {
		const requests: Json[] = [];
		const { logger, lines } = capture();
		const backend = new IpapiBackend({
			baseUrl: scenario.baseUrl,
			timeoutMs: scenario.timeoutMs,
			logger,
			fetch: fakeFetch(scenario.response, requests),
		});
		const result = await backend.accountSighting(scenario.siteKey, scenario.account);
		accountSighting.push({ scenario, result: result === undefined ? null : json(result as unknown as Json), requests, logs: lines });
	}

	Date.now = realDateNow;

	const vectors = {
		nonRoutable: ROUTABILITY.map((ip) => [ip, isNonRoutable(ip)]),
		isIp: ADDRESSES.map((ip) => [ip, net.isIP(ip) !== 0]),
		// Non-finite scores travel as strings, which JSON can hold.
		parseAbuserScore: PARSE_SCORES.map((score) => {
			const parsed = parseAbuserScore(score);
			return [score ?? null, parsed === undefined ? null : Number.isFinite(parsed) ? parsed : String(parsed)];
		}),
		maxmind,
		ipapi,
		service,
		configured,
		lookupCache,
		reputation: REPUTATIONS.map((reputation) => {
			const section = (reputation ?? undefined) as Parameters<typeof parseDetectorRisk>[0];
			const score = parseReputationScore(section);
			return {
				reputation,
				detectorRisk: parseDetectorRisk(section) ?? null,
				reputationScore: score ? { score: score.score, band: score.band ?? null } : null,
				sharedReason: parseSharedReason(section) ?? null,
			};
		}),
		accountSightings: ACCOUNT_BODIES.map((body) => {
			const sighting = parseAccountSighting((body ?? undefined) as Parameters<typeof parseAccountSighting>[0]);
			return { body, sighting: sighting === undefined ? null : json(sighting as unknown as Json) };
		}),
		accountSighting,
	};
	const output = fileURLToPath(new URL("./vectors.json", import.meta.url));
	writeFileSync(output, `${JSON.stringify(vectors, null, "\t")}\n`);
	process.stdout.write(`wrote ${maxmind.length} maxmind, ${ipapi.length} ipapi and ${service.length} service and ${configured.length} configured scenarios\n`);
};

await run();
