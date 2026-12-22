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

import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { sha256 } from "@noble/hashes/sha2.js";
import { Address4, Address6 } from "ip-address";
import { at } from "../../src/at.js";
import { assertCoordsSafe } from "../../src/coords.js";
import {
	isReservedIPAddress,
	validateDomainForOutboundRequest,
} from "../../src/domainValidation.js";
import { extractDomainFromEmail } from "../../src/email.js";
import { embedData, extractData, u8aToHex } from "../../src/hex.js";
import { getIPAddress, getIPAddressFromBigInt } from "../../src/ip.js";
import {
	type NumberBounds,
	type NumericInput,
	type ParseIntegerOptions,
	type ParseResult,
	parseBigInt,
	parseDate,
	parseInteger,
	parseNumber,
} from "../../src/parse.js";
import {
	hashMeetsDifficulty,
	solvePoW,
	solvePoWOffset,
	targetForDifficulty,
} from "../../src/solverService.js";
import { normaliseForMatching } from "../../src/text.js";
import {
	buildDomainSuffixCandidates,
	decodeGoogleTranslateHost,
	hostnameOfUrl,
	isProtectDeployment,
	joinUrl,
	parseUrl,
	prependProtocolToUrl,
	sanitisePageUrl,
	stripTrailingSlashes,
	stripUrlParamValues,
	validateDomain,
} from "../../src/url.js";
import { flatten } from "../../src/util.js";
import { verifyRecency } from "../../src/verifyRecency.js";

// A date-time string without an offset is local time; the servers run in UTC.
process.env.TZ = "UTC";

// The vectors are what Node 24, the production runtime, produces.
if (!process.version.startsWith("v24.")) {
	throw new Error(
		`this generator must run on Node 24 (the production runtime), not ${process.version}`,
	);
}

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

// JSON cannot carry NaN or the infinities, so they travel as strings.
type EncodedNumber = number | "NaN" | "Infinity" | "-Infinity";

const encode = (value: number): EncodedNumber => {
	if (Number.isNaN(value)) return "NaN";
	if (value === Number.POSITIVE_INFINITY) return "Infinity";
	if (value === Number.NEGATIVE_INFINITY) return "-Infinity";
	return value;
};

type Outcome<T extends Json> = { ok: T } | { error: string };

const attempt = <T extends Json>(fn: () => T): Outcome<T> => {
	try {
		return { ok: fn() };
	} catch (e) {
		return { error: e instanceof Error ? e.message : String(e) };
	}
};

// mulberry32, so the fuzz inputs are the same on every run.
const prng = (seed: number): (() => number) => {
	let state = seed >>> 0;
	return (): number => {
		state = (state + 0x6d2b79f5) >>> 0;
		let t = state;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
};

const randomStrings = (
	seed: number,
	count: number,
	alphabet: readonly string[],
	maxLength: number,
): string[] => {
	const next = prng(seed);
	const out: string[] = [];
	for (let i = 0; i < count; i++) {
		const length = Math.floor(next() * (maxLength + 1));
		let s = "";
		for (let j = 0; j < length; j++) {
			s += alphabet[Math.floor(next() * alphabet.length)];
		}
		out.push(s);
	}
	return out;
};

const chars = (s: string): string[] => Array.from(s);

const numbers: number[] = [
	0,
	-0,
	1,
	-1,
	1.5,
	-0.5,
	0.1,
	100,
	1e21,
	1e20,
	123456789.125,
	1e-7,
	0.000001,
	2 ** 53,
	2 ** 53 + 2,
	-(2 ** 60),
	5e-324,
	Number.MAX_VALUE,
	Number.NaN,
	Number.POSITIVE_INFINITY,
	Number.NEGATIVE_INFINITY,
];

// at: arrays wrap; `String(index)` shows up in the error messages.
const atIndices: number[] = [
	0,
	1,
	2,
	3,
	4,
	7,
	-1,
	-2,
	-3,
	-4,
	-7,
	1.5,
	-0.5,
	-0,
	1e21,
	-1e21,
	2 ** 53,
	Number.NaN,
	Number.POSITIVE_INFINITY,
	Number.NEGATIVE_INFINITY,
];
const atArrays: number[][] = [[], [10], [10, 20, 30], [1, 2, 3, 4, 5, 6, 7]];
const atVectors = atArrays.flatMap((items) =>
	atIndices.flatMap((index) =>
		[false, true].map((noWrap) => ({
			items,
			index: encode(index),
			noWrap,
			result: attempt(() => at(items, index, { noWrap })),
		})),
	),
);
const atStringVectors = ["", "a", "abc", "héllo"].flatMap((s) =>
	atIndices.map((index) => ({
		s,
		index: encode(index),
		result: attempt(() => at(s, index)),
	})),
);

const byteArrays: number[][] = [
	[],
	[0],
	[0x68, 0x65, 0x6c, 0x0f],
	[1, 2, 3, 4, 5],
	Array.from({ length: 32 }, (_, i) => (i * 37) & 0xff),
];
const u8aVectors = byteArrays.flatMap((bytes) =>
	[-1, 0, 1, 8, 9, 16, 24, 40, 256].flatMap((bitLength) =>
		[true, false].map((isPrefixed) => ({
			bytes,
			bitLength,
			isPrefixed,
			result: u8aToHex(new Uint8Array(bytes), bitLength, isPrefixed),
		})),
	),
);

const hex64 = `0x${"01".repeat(32)}`;
const embedInputs: [string, number[]][] = [
	[hex64, []],
	[hex64, [1020, 345]],
	[hex64, [1, 3]],
	[hex64, [9999, 9999]],
	[hex64, [99999, 99999]],
	[hex64, [150.5, 30.4, -0.2, 0.5, 2.5, -0.5]],
	[hex64, [-5]],
	[hex64, [-0.6]],
	[hex64, [Number.NaN]],
	[hex64, [Number.POSITIVE_INFINITY]],
	[hex64, [2 ** 53]],
	[hex64, [2 ** 53 - 1]],
	[hex64, [1e21]],
	[hex64, Array.from({ length: 14 }, (_, i) => 300 + i)],
	["0x01010101", [0xfff]],
	["0x0101010101", [1]],
	["", []],
	["0x", []],
	["01010101", [7]],
	["0X01010101", [7]],
	[`0x${"ab".repeat(200)}`, Array.from({ length: 40 }, (_, i) => 4000 + i)],
	[`0x${"ab".repeat(200)}`, Array.from({ length: 36 }, (_, i) => 4000 + i)],
	[`0x${"ab".repeat(200)}`, Array.from({ length: 256 }, () => 1)],
];
const embedVectors = embedInputs.map(([hex, data]) => ({
	hex,
	data: data.map(encode),
	result: attempt(() => embedData(hex, data)),
}));

const extractInputs: string[] = [
	...embedVectors.flatMap((v) => ("ok" in v.result ? [v.result.ok] : [])),
	"",
	"0x",
	"0x0",
	"0x00",
	"0x01",
	"0x010200",
	"0xzz",
	`0x010610${"f".repeat(16)}`,
	`0x010610${"f".repeat(13)}`,
	"0x0x",
	"0x0x01",
	"0x01 1",
	"0x01-1",
	"0x01+1",
	"0x02000100",
	...randomStrings(11, 220, chars("0123456789abcdefABxz -+"), 14).map(
		(s) => `0x${s}`,
	),
];
const extractVectors = extractInputs.map((hex) => ({
	hex,
	result: attempt(() => extractData(hex).map(encode)),
}));

const ipFields = (ip: Address4 | Address6): Json => {
	if (ip instanceof Address4) {
		return {
			v4: true,
			address: ip.address,
			correctForm: ip.correctForm(),
			bigInt: ip.bigInt().toString(),
			subnetMask: ip.subnetMask,
			isLoopback: ip.isLoopback(),
			isLinkLocal: ip.isLinkLocal(),
		};
	}
	return {
		v4: false,
		address: ip.address,
		correctForm: ip.correctForm(),
		canonicalForm: ip.canonicalForm(),
		bigInt: ip.bigInt().toString(),
		subnetMask: ip.subnetMask,
		zone: ip.zone,
		is4: ip.is4(),
		address4: ip.address4 ? ip.address4.address : null,
		to4: ip.to4().address,
		isLoopback: ip.isLoopback(),
		isLinkLocal: ip.isLinkLocal(),
	};
};

const ipInputs: string[] = [
	"",
	"1.2.3.4",
	"0.0.0.0",
	"255.255.255.255",
	"256.1.1.1",
	"01.2.3.4",
	"1.2.3",
	"1.2.3.4.5",
	"1.2.3.4/0",
	"1.2.3.4/32",
	"1.2.3.4/33",
	"1.2.3.4/024",
	"1.2.3.4/",
	"1.2.3.4/5/6",
	" 1.2.3.4",
	"1.2.3.4 ",
	"127.0.0.1",
	"169.254.1.1",
	"::",
	"::1",
	"0:0:0:0:0:0:0:1",
	"1::",
	"1:2:3:4:5:6:7:8",
	"1:2:3:4:5:6:7:8:9",
	"1:2:3:4:5:6:7::",
	"::2:3:4:5:6:7:8",
	"1::2::3",
	":::",
	"1:::2",
	":1::2",
	"1::2:",
	"12345::",
	"2001:0DB8::0001",
	"2001:db8:0:0:1:0:0:1",
	"2001:0:0:1:0:0:0:1",
	"fe80::1%eth0",
	"fe80::1%eth0/64",
	"fe80::1/64%eth0",
	"fe80::1/129",
	"fe80::1/1234",
	"fe80::1/64/64",
	"fe80::1%a\nb",
	"fe80::1\n%a",
	"::ffff:127.0.0.1",
	"::ffff:127.0.0.1/120",
	"::ffff:127.0.0.1/64",
	"::ffff:7f00:1",
	"::ffff:169.254.169.254",
	"64:ff9b::7f00:1",
	"64:ff9b::a9fe:a9fe",
	"::127.0.0.01",
	"::1.2.3.4.5",
	"1.2.3.4::",
	"1:2:3:4:5:6:1.2.3.4",
	"1:2:3:4:5:6:7:1.2.3.4",
	"[::1]",
	"g::1",
	"FE80::ABCD",
	"0000:0000:0000:0000:0000:0000:0000:0001",
	`${"1:".repeat(20)}1`,
	"1:2:3:4:5:6:7:8%".padEnd(60, "z"),
	...randomStrings(21, 250, chars("0123456789./"), 16),
	...randomStrings(22, 320, chars("0129afAF:::.%/"), 22),
];
console.log = (): void => {};
const ipVectors = ipInputs.map((input) => ({
	input,
	result: attempt(() => ipFields(getIPAddress(input))),
}));

const bigIntInputs: string[] = [
	"0",
	"1",
	"16909060",
	"4294967295",
	"4294967296",
	"1000000000000",
	"340282366920938463463374607431768211455",
];
const bigIntVectors = bigIntInputs.map((value) => ({
	value,
	v4: attempt(() => ipFields(getIPAddressFromBigInt(BigInt(value)))),
	v6: attempt(() => ipFields(Address6.fromBigInt(BigInt(value)))),
}));

const domainInputs: string[] = [
	"google.com",
	"www.google.com",
	"blah@gmail.com",
	"google.",
	".google.com",
	"google..com",
	`${"a".repeat(62)}.${"a".repeat(62)}.${"a".repeat(62)}.${"a".repeat(61)}.co`,
	`${"a".repeat(62)}.${"a".repeat(62)}.${"a".repeat(62)}.${"a".repeat(62)}.co`,
	`${"a".repeat(63)}.com`,
	`${"a".repeat(64)}.com`,
	`com.${"a".repeat(64)}`,
	`a.${"b".repeat(24)}`,
	`a.${"b".repeat(25)}`,
	"a.b",
	"a.bc",
	"a.b-",
	"a.-b",
	"a-.b.com",
	"a-.bc",
	"a-.",
	"a.-bc",
	"-a.com",
	"a_b.com",
	"1.2.3.4",
	"a.123",
	"a.12b",
	"a.com,b.com",
	"a.com , b.com",
	"a.com,,b.com",
	"a.com,",
	" a.com",
	"\ta.com",
	"\na.com",
	" a.com",
	"a.com ",
	"a.com\n",
	"https://a.com",
	"http://a.com",
	"www.a.com",
	"www.www.a.com",
	"xn--bcher-kva.com",
	"a.0x10",
	"a.b.0x1f",
	"a1.b2",
	"localhost",
	"Example.COM",
	"a.co_",
	"a..b",
	...randomStrings(31, 380, chars("ab09.-_,  \t"), 12),
	...randomStrings(32, 150, chars("ab.-"), 30),
];
const domainVectors = domainInputs.map((domain) => ({
	domain,
	valid: validateDomain(domain),
	parsed: attempt(() => {
		const url = parseUrl(domain);
		return { href: url.href, hostname: url.hostname };
	}),
}));

const parseUrlInputs: string[] = [
	"example.com",
	"Example.COM/Path?q=1#h",
	"https://www.example.com",
	"http://example.com:8080/x",
	"www.",
	"",
	"a b.com",
	"bücher.de",
	"xn--bcher-kva.de",
	"[::1]",
	"127.0.0.1",
	"0x7f.1",
	"example.com:99999",
	"exa%41mple.com",
	"exa mple.com",
	"a\tb.com",
	"user@example.com",
	"..",
	"%zz.com",
	"例子.测试",
];
const parseUrlVectors = parseUrlInputs.map((domain) => ({
	domain,
	parsed: attempt(() => {
		const url = parseUrl(domain);
		return { href: url.href, hostname: url.hostname };
	}),
}));

const outboundInputs: string[] = [
	"",
	"   ",
	"example.com",
	"EXAMPLE.COM",
	" example.com ",
	" example.com﻿",
	"8.8.8.8",
	"8.8.8.8/8",
	"10.0.0.1",
	"100.64.0.1",
	"192.0.0.1",
	"192.0.2.1",
	"192.88.99.1",
	"198.18.0.1",
	"198.51.100.1",
	"203.0.113.1",
	"224.0.0.1",
	"240.0.0.1",
	"255.255.255.255",
	"::1",
	"::",
	"0:0:0:0:0:0:0:0",
	"0::0",
	"[::]",
	"fe80::1%eth0",
	"febf::1",
	"fec0::1",
	"fc00::1",
	"fd00::1",
	"ff02::1",
	"2001:db8::1",
	"2001:DB8::1",
	"2001:0db8::1",
	"2001:db9::1",
	"2606:4700:4700::1111",
	"::ffff:8.8.8.8",
	"::ffff:10.0.0.1",
	"::ffff:10.0.0.1/120",
	"::ffff:a00:1",
	"64:ff9b::7f00:1",
	"[::1",
	"::1]",
	"[[::1]]",
	"localhost",
	"localhost.localdomain",
	"ip6-allhosts",
	"metadata.google.internal",
	"metadata.google.internal.evil.com",
	"instance-data.example.com",
	"x.compute.internal",
	"a.internal",
	"myserver",
	"a.test",
	"a.example",
	"a.invalid",
	"a.i2p",
	"a.corp",
	"a.private",
	"a.com.",
	".a.com",
	"a..com",
	"a_b.com",
	"a.b",
	"a.123",
	"a.com,b.com",
	"bücher.de",
	"ÉXAMPLE.com",
	...randomStrings(41, 200, chars("ab0.-:f[]%1 "), 14),
];
const outboundVectors = outboundInputs.map((domain) => {
	const result = validateDomainForOutboundRequest(domain);
	return {
		domain,
		isValid: result.isValid,
		reason: result.reason ?? null,
	};
});

const hostInputs: string[] = [
	"prosopo-io.translate.goog",
	"my--site-com.translate.goog",
	"foo-my--site-co-uk.translate.goog",
	"Prosopo-IO.Translate.Goog",
	"prosopo-io.translate.goog.",
	"prosopo-io.translate.goog..",
	"prosopo.io",
	"translate.goog",
	".translate.goog",
	"a---b.translate.goog",
	"a----b.translate.goog",
	"-a-.translate.goog",
	"a\u0000b.translate.goog",
	"İ-x.translate.goog",
];
const translateVectors = hostInputs.map((hostname) => ({
	hostname,
	result: decodeGoogleTranslateHost(hostname),
}));

const suffixInputs: string[] = [
	"mail.fakemail.app",
	"fakemail.app",
	"localhost",
	"",
	"a.b.c.d.example.com",
	"test..domain",
	"example.com.",
	"example.com..",
	".example.com",
	"Mail.FakeMail.App",
	"  example.com  ",
	" example.com　",
	"\u0085example.com",
	".",
	"a.",
	"ÄB.cd",
];
const suffixVectors = suffixInputs.map((domain) => ({
	domain,
	result: buildDomainSuffixCandidates(domain),
}));

const emailInputs: string[] = [
	"user@domain.com",
	"@domain.com",
	"user@sub@domain.com",
	"domain.com",
	"",
	"   ",
	"user@",
	"user@ ",
	" USER@Domain.COM ",
	"user@ ",
	"a@b﻿",
	"ÉMAIL@ÉXAMPLE.COM",
];
const emailVectors = emailInputs.map((input) => ({
	input,
	result: extractDomainFromEmail(input),
}));

const pageUrlInputs: (string | null)[] = [
	null,
	"",
	"https://example.com/checkout/step-2",
	"http://example.com:8080/a/b",
	"https://example.com/reset?token=secret#section",
	"https://user:pass@example.com/account",
	"https://user@example.com",
	"javascript:alert(1)",
	"data:text/html,<h1>x</h1>",
	"ftp://example.com/file",
	"not a url",
	"/relative/path",
	"HTTPS://EXAMPLE.COM:443/A%20B?x#y",
	"http://example.com:80",
	"https://例子.测试/路径",
	"  https://example.com/x  ",
	"https://example.com/a/../b/./c",
	"https://[::1]:8443/x",
	"http://0x7f.1/",
	"https:example.com/x",
	"https://example.com/?",
	"https://example.com/#",
];
const pageUrlVectors = pageUrlInputs.map((raw) => ({
	raw,
	result: sanitisePageUrl(raw) ?? null,
}));

const protectInputs: [string | null, string | null][] = [
	["https://client.com/", "https://protect.client.com/widget"],
	["https://www.client.com/", "https://protect.client.com/widget"],
	["https://CLIENT.com/", "https://Protect.Client.COM/widget"],
	["https://attackerclient.com/", "https://protect.client.com/widget"],
	["https://client.com/", "https://protect.other.com/widget"],
	["https://client.com/", "https://widget.client.com/"],
	["https://client.com/", "https://protect./widget"],
	["https://client.com/", "https://protect.com/"],
	[null, "https://protect.client.com/"],
	["https://client.com/", null],
	["", ""],
	["not a url", "https://protect.client.com/"],
	["mailto:x@client.com", "https://protect.client.com/"],
	["foo://SUB.Client.com/", "foo://PROTECT.client.com/"],
	["https://client.com.", "https://protect.client.com/"],
	["https://[::1]/", "https://protect.[::1]/"],
];
const protectVectors = protectInputs.map(([currentUrl, iframeUrl]) => ({
	currentUrl,
	iframeUrl,
	result: isProtectDeployment(currentUrl, iframeUrl),
}));

const toHex = (bytes: Uint8Array): string =>
	Array.from(bytes)
		.map((b) => b.toString(16).padStart(2, "0"))
		.join("");
const difficulties: number[] = [
	-1,
	0,
	0.1,
	0.125,
	0.25,
	0.375,
	1,
	1.5,
	2,
	2.25,
	2.5,
	3,
	4,
	8,
	63.75,
	64,
	65,
	Number.NaN,
	Number.POSITIVE_INFINITY,
	Number.NEGATIVE_INFINITY,
];
const hashes: Uint8Array[] = [
	...Array.from({ length: 24 }, (_, n) =>
		sha256(new TextEncoder().encode(`${n}challenge`)),
	),
	new Uint8Array(32),
	new Uint8Array([0, 0, 1]),
	new Uint8Array([]),
	new Uint8Array([0x0f, 0xff]),
];
const hashVectors = hashes.map((hash) => ({
	hash: toHex(hash),
	results: difficulties.map((d) => attempt(() => hashMeetsDifficulty(hash, d))),
}));
const targetVectors = difficulties.map((d) => ({
	difficulty: encode(d),
	result: attempt(() => targetForDifficulty(d).toString(16)),
}));
const powInputs: [string, number][] = [
	["a", 1],
	["a", 2],
	["longer-challenge-string", 2],
	["12345", 2.5],
	["solver-multidigit", 3],
	["ünïcödé", 2],
	["", 0],
	["x", -1],
];
const powVectors = await Promise.all(
	powInputs.map(async ([data, difficulty]) => ({
		data,
		difficulty,
		nonce: await solvePoW(data, difficulty),
	})),
);

const coordInputs: Json[] = [
	null,
	[],
	[[[90, 270]]],
	[[[0, 1000000]]],
	[[[1000001, 0]]],
	[[[-1, 0]]],
	[[[1.5, 0]]],
	[[[1.0, 2]]],
	[[[9007199254740992, 0]]],
	[[[1e21, 0]]],
	[[["5", 0]]],
	[[[true, 0]]],
	[[[null, 0]]],
	[[[[1, 2], 0]]],
	[[[[[1, null], 2], 0]]],
	[[[{ a: 1 }, 0]]],
	[[[1, 2, 3]]],
	[[[]]],
	[[]],
	"not an array",
	5,
	false,
	{ a: 1 },
	["stroke"],
	[["point"]],
	[[[1, 2]], [[3, -4]]],
];
const coordVectors = coordInputs.map((coords) => ({
	coords,
	result: attempt((): Json => {
		assertCoordsSafe(coords, "label");
		return null;
	}),
}));

const flattenInputs: { [key: string]: Json }[] = [
	{},
	{ a: { b: { c: 1 } }, d: 2 },
	{ b: [true, null], 1: "x", a: {}, 0: { z: 1 } },
	{ "set-cookie": ["a=1", "b=2"], host: "example.com" },
	{ "a.b": 1, a: { b: 2 }, c: [[1, [2]]] },
	{ 10: 1, 2: 2, "01": 3, "-1": 4, 4294967295: 5, 4294967294: 6 },
];
const flattenVectors = flattenInputs.map((obj) => ({
	obj,
	result: Object.entries(flatten(obj)),
}));

const now = 1_700_000_000_000;
Date.now = (): number => now;
const recencyInputs: [string, number][] = [
	[`${now - 500}___abc`, 500],
	[`${now - 501}___abc`, 500],
	[`${now + 10}___abc`, 0],
	["___abc", 1e15],
	["abc___1", 1e15],
	["  1700000000000xyz", 0],
	["-5___", 1e15],
	["1e3___", 1e15],
	[`${now}`, 0],
	["", 0],
];
const recencyVectors = recencyInputs.map(([challenge, maxVerifiedTime]) => ({
	challenge,
	maxVerifiedTime,
	now,
	result: verifyRecency(challenge, maxVerifiedTime),
}));

// Sections added after the main merge (parse.ts, text.ts and the new url,
// domainValidation and solverService functions). Appended so the sections
// above regenerate unchanged.

type EncodedInput =
	| { type: "null" }
	| { type: "undefined" }
	| { type: "number"; value: EncodedNumber }
	| { type: "string"; value: string };

const encodeInput = (
	input: string | number | null | undefined,
): EncodedInput => {
	if (input === null) return { type: "null" };
	if (input === undefined) return { type: "undefined" };
	if (typeof input === "number")
		return { type: "number", value: encode(input) };
	return { type: "string", value: input };
};

const parsed = <T>(
	result: ParseResult<T>,
	write: (value: T) => Json,
): Outcome<Json> =>
	result.ok ? { ok: write(result.value) } : { error: result.error.message };

const numericStrings: string[] = [
	"",
	" ",
	"\t\n",
	"0",
	"-0",
	"+0",
	"42",
	" 42 ",
	" 42﻿",
	"\u0085" + "42",
	"-7",
	"+3",
	"12abc",
	"1.5",
	"1.",
	".5",
	".",
	"1.e5",
	"1e3",
	"1E3",
	"1e+3",
	"1e-3",
	"1e",
	"e3",
	"-1e3",
	"1e400",
	"0x10",
	"0X1f",
	"-0x10",
	"+0x10",
	"0x",
	"0xg",
	"0o17",
	"0O7",
	"0o8",
	"0b101",
	"0B2",
	"ff",
	"FF",
	"0xFF",
	"0xff",
	"fg",
	"Infinity",
	"-Infinity",
	"+Infinity",
	"infinity",
	"NaN",
	"1_000",
	"1,000",
	"--1",
	"+-1",
	"- 1",
	"١٢",
	"１２",
	"9007199254740991",
	"9007199254740992",
	"9007199254740993",
	"-9007199254740991",
	"-9007199254740992",
	"0x1fffffffffffff",
	"0x20000000000000",
	"1".repeat(400),
	`0x${"f".repeat(300)}`,
	"x".repeat(150),
	"12abc",
	"-1",
	"4",
	...randomStrings(51, 240, chars("0123456789abfxXeE+-. "), 8),
];
const numericInputs: (string | number | null | undefined)[] = [
	undefined,
	null,
	...numericStrings,
	0,
	-0,
	7,
	-3,
	1.5,
	-0.5,
	2 ** 53 - 1,
	2 ** 53,
	-(2 ** 53),
	2 ** 60,
	1e21,
	5e-324,
	Number.NaN,
	Number.POSITIVE_INFINITY,
	Number.NEGATIVE_INFINITY,
];
const boundSets: NumberBounds[] = [
	{},
	{ min: 0 },
	{ min: 1, max: 5 },
	{ max: 10 },
	{ min: -2.5, max: 1e21 },
];
const integerOptionSets: ParseIntegerOptions[] = [
	...boundSets,
	{ radix: 16 },
	{ radix: 16, min: 0 },
	{ radix: 10, max: -1 },
];
const parseNumberVectors = numericInputs.map((input) => ({
	input: encodeInput(input),
	results: boundSets.map((bounds) =>
		parsed(parseNumber(input as NumericInput, bounds), encode),
	),
}));
const parseIntegerVectors = numericInputs.map((input) => ({
	input: encodeInput(input),
	results: integerOptionSets.map((options) =>
		parsed(parseInteger(input as NumericInput, options), encode),
	),
}));

const parseBigIntInputs: (string | number | null | undefined)[] = [
	undefined,
	null,
	...numericStrings,
	" 0x1g",
	"0b102",
	"1n",
	"-",
	"+",
	"0o",
	"12345678901234567890",
	`-${"9".repeat(120)}`,
	0,
	-0,
	-3,
	1.5,
	2 ** 70,
	-(2 ** 64),
	1e21,
	Number.MAX_VALUE,
	Number.NaN,
	Number.POSITIVE_INFINITY,
];
const parseBigIntVectors = parseBigIntInputs.map((input) => ({
	input: encodeInput(input),
	result: parsed(parseBigInt(input), (value: bigint) => value.toString()),
}));

const pad = (n: number, width: number): string =>
	String(n).padStart(width, "0");
const datePrng = prng(61);
const pick = <T>(items: readonly T[]): T =>
	items[Math.floor(datePrng() * items.length)] as T;
const isoYear = (): string =>
	pick([
		() => pad(Math.floor(datePrng() * 10000), 4),
		() => `+${pad(Math.floor(datePrng() * 1000000), 6)}`,
		() => `-${pad(1 + Math.floor(datePrng() * 999999), 6)}`,
		() =>
			pick(["1970", "2026", "0000", "9999", "+275760", "-271821", "+275761"]),
	])();
const isoDate = (): string => {
	const month = pad(1 + Math.floor(datePrng() * 12), 2);
	const day = pad(1 + Math.floor(datePrng() * 31), 2);
	return pick([
		isoYear(),
		`${isoYear()}-${month}`,
		`${isoYear()}-${month}-${day}`,
		`${isoYear()}-${month}-${day}`,
	]);
};
const isoTime = (): string => {
	const two = (limit: number): string => pad(Math.floor(datePrng() * limit), 2);
	const hour = pick([two(24), two(26), "24", "00"]);
	const minute = pick([two(60), two(62), "00"]);
	const second = pick([two(60), two(61), "00"]);
	const fraction = pick([
		"",
		"0",
		"5",
		"12",
		"123",
		"1234",
		"000000000001",
		"999999999999",
	]);
	const zone = pick([
		"",
		"Z",
		"z",
		`+${two(24)}:${two(60)}`,
		`-${two(25)}:${two(61)}`,
		`+${two(24)}${two(60)}`,
		"+05",
		"+5:00",
		"Z ",
		"ZZ",
	]);
	const time = pick([
		`${hour}:${minute}`,
		`${hour}:${minute}:${second}`,
		`${hour}:${minute}:${second}.${fraction}`,
		`${hour}:${minute}:${second}.`,
		`${hour}${minute}`,
		`${hour}:${minute}:${second}${pick(["", " ", "x", ":00"])}`,
	]);
	return `${pick(["T", "t"])}${time}${zone}`;
};
const dateStrings: string[] = [
	"",
	"  ",
	"2026-10-28T08:00:00.000Z",
	"2026-10-28",
	"2026-10-28T08:00",
	"2026-10-28T08:00:00.1234Z",
	"2026-10-28t08:00z",
	"2026-02-30",
	"2026-02-31T23:59:59.999Z",
	"+002026-01-01",
	"2026-01-01T24:00Z",
	"2026-01-01T24:00:00.000Z",
	"2026-01-01T24:00:01Z",
	"2026-01-01T24:01Z",
	"2026-01-01T24:00:00.001Z",
	"2026-01-01T24:00:00.0000000001Z",
	"2026-01-01T24:00:00.0000000000Z",
	"2026-01-01T00:00:00.0012345678901Z",
	"2026-01-01T00:00:00.00000000123Z",
	"2026-01-01T00:00:00.000999Z",
	"2026-01-01T00:00:00.05Z",
	"2026-01-01T00:00:00.5Z",
	"2026",
	"2026T08:00",
	"2026-01T08:00Z",
	"2026-01-01T08:00+0100",
	"2026-01-01T08:00+01:00",
	"2026-01-01T08:00-23:59",
	"2026-01-01T08:00+24:00",
	"2026-01-01T08:00:00.Z",
	"2026-01-01T8:00Z",
	"2026-01-01T08:0Z",
	"2026-01-01T08Z",
	"2026-01-01T08:00:00Z ",
	"+275760-09-13T00:00:00.000Z",
	"+275760-09-13T00:00:00.001Z",
	"-271821-04-20T00:00:00.000Z",
	"-271821-04-19T23:59:59.999Z",
	"-000001-01-01",
	"1700000000000",
	" 1700000000000 ",
	"-1700000000000",
	"-0",
	"0",
	"8640000000000000",
	"8640000000000001",
	"not a date",
	...Array.from({ length: 400 }, (): string =>
		datePrng() < 0.3 ? isoDate() : `${isoDate()}${isoTime()}`,
	),
];
const parseDateVectors = [
	...[undefined, null, ...dateStrings].map((input) => ({
		input: encodeInput(input),
		result: parsed(parseDate(input), (date: Date) => date.getTime()),
	})),
	...[
		0,
		-0,
		5,
		1.9,
		-1.9,
		1700000000000,
		8.64e15,
		-8.64e15,
		8.64e15 + 1,
		Number.NaN,
		Number.POSITIVE_INFINITY,
	].map((input) => ({
		input: encodeInput(input),
		result: parsed(parseDate(input), (date: Date) => date.getTime()),
	})),
	...[5, 0, 8.64e15, Number.NaN].map((time) => ({
		input: { type: "date", value: encode(time) },
		result: parsed(parseDate(new Date(time)), (date: Date) => date.getTime()),
	})),
];

const normaliseInputs: string[] = [
	"  Example Hosting , Inc. ",
	"Example Hosting,Inc.",
	"Ｔéléhost　Ｓ.Ａ.",
	"さくらインターネット 株式会社",
	"M247 Europe SRL",
	" -., ",
	"",
	"ΟΔΟΣ",
	"ΣΑΣ Σ",
	"İstanbul",
	"Straße",
	"ﬁnance",
	"Å Å Å",
	"é",
	"한국어 텍스트",
	"각",
	"Ⅻ ½ ²",
	"①②",
	"𝐀𝐁𝐂",
	"😀 smile",
	"Ǆemal",
	"ﾃｽﾄ",
	"̀à",
	...randomStrings(71, 200, chars("aZ é,.-ΣσİıßǺͅǅⅫ１ｱ한①😀  "), 12),
];
const normaliseVectors = normaliseInputs.map((text) => ({
	text,
	result: normaliseForMatching(text),
}));
const CODE_POINT_BLOCK = 0x1000;
const codePointBlockHashes: string[] = [];
for (let block = 0; block < 0x110000 / CODE_POINT_BLOCK; block++) {
	let text = "";
	for (
		let cp = block * CODE_POINT_BLOCK;
		cp < (block + 1) * CODE_POINT_BLOCK;
		cp++
	) {
		if (cp >= 0xd800 && cp <= 0xdfff) continue;
		text += `${cp.toString(16)}:${normaliseForMatching(String.fromCodePoint(cp))}\n`;
	}
	codePointBlockHashes.push(toHex(sha256(new TextEncoder().encode(text))));
}

const urlStrings: string[] = [
	"domain.com",
	"www.domain.com",
	"https://domain.com",
	"http://www.domain.com/",
	"https://domain.com/some/path",
	"Domain.COM",
	"HTTPS://WWW.Domain.COM",
	"  domain.com  ",
	"\thttps://www.domain.com/\n",
	"https://App.Domain.com/login",
	"httpbin.org",
	"someone@domain.com",
	"HtTpS://x.io",
	"http:/x.io",
	"https:x.io",
	"ftp://x.io",
	"WWW.X.IO",
	"www.",
	" www.ÄB.io　",
	"İ.io",
	"https://",
	"https:///",
	"",
	"   ",
	"/",
	"//",
	"a/",
	"a//b//",
	"https://a.io/",
	"https://a.io///",
	"file:///",
	...randomStrings(81, 120, chars("hHtTpPsS:/.wWaA "), 12),
];
const prependProtocolVectors = urlStrings.map((url) => ({
	url,
	result: prependProtocolToUrl(url),
}));
const stripTrailingSlashesVectors = urlStrings.map((url) => ({
	url,
	result: stripTrailingSlashes(url),
}));
const parseUrlMainVectors = urlStrings.map((domain) => ({
	domain,
	parsed: attempt(() => {
		const url = parseUrl(domain);
		return { href: url.href, hostname: url.hostname };
	}),
}));

const joinBases: string[] = [
	"https://a.io",
	"https://a.io/",
	"https://a.io//",
	"https://a.io/dev/",
	"https://a.io/dev",
	"https://a.io/dev?x=1",
	"https://a.io/dev#h",
	"http://user:pw@a.io:8080/p/q",
	"a.io",
	"",
	"https://",
	"file:///tmp",
	"foo://host/a",
	"https://[::1]/",
];
const joinPaths: string[] = [
	"x",
	"/x",
	"//x",
	"/x/y/",
	"x?q=1",
	"",
	"../x",
	"./x",
	"x#h",
	"?q",
	"#h",
	"https://other.io/z",
	"a b",
	"%zz",
	"\\x",
];
const joinUrlVectors = joinBases.flatMap((base) =>
	joinPaths.map((path) => ({
		base,
		path,
		result: attempt(() => joinUrl(base, path)),
	})),
);

const hostnameOfUrlVectors = [
	undefined,
	null,
	"",
	"not a url",
	"https://Shop.Example.com:8443/checkout",
	"foo://CASE.Example/x",
	"https://[::1]:8443/",
	"mailto:x@y.com",
	"file:///tmp/x",
	"https://例子.测试/",
	"https://xn--fsqu00a.xn--0zwm56d/",
	"http://0x7f.1/",
].map((url) => ({
	url: url ?? null,
	isNull: url === null,
	result: hostnameOfUrl(url) ?? null,
}));

const paramNameSets: (string[] | undefined)[] = [
	undefined,
	[],
	["accountId", "email"],
	["AccountID"],
	["a b", "ß", "ΣΑΣ", "e"],
];
const paramUrls: string[] = [
	"https://example.com/a?accountId=123&page=2",
	"https://example.com/a?ACCOUNTID=123&Email=x%40y.com",
	"https://example.com/a?accountId=1&accountId=2&q=a+b",
	"https://example.com/a?account%49d=123&e%6Dail=z",
	"https://example.com/a?page=1#/route?email=x%40y.com&tab=2",
	"https://example.com/a#accountId=123&tab=2",
	"https://example.com/a#section",
	"https://example.com/a?accountIdx=1&xaccountId=2&accountId",
	"https://example.com/a?bad=%E0%A4%A&accountId=%E0%A4%A",
	"https://example.com/a",
	"https://example.com/?accountid=1",
	"?a+b=1&a%20b=2&A%2bB=3",
	"#e=1&E=2&%65=3",
	"?%C3%9F=1&SS=2&%CE%A3%CE%91%CE%A3=3&%CF%83%CE%B1%CF%82=4",
	"?%ED%A0%80=1&%C0%AF=1&%F4%90%80%80=1&%F0%9F%98%80=1&%E2%82=1&%=1&%e=1",
	"?e=1?e=2#e=3?e=4#e=5",
	"https://x.io/a?e==1&=e&e&&e=",
	...randomStrings(91, 300, chars("e%5E6aA+=&?#Cc3 9F"), 16),
];
const stripUrlParamValuesVectors = paramUrls.map((url) => ({
	url,
	results: paramNameSets.map((names) => stripUrlParamValues(url, names)),
}));

const reservedAddressInputs: string[] = [
	"127.0.0.1",
	"10.1.2.3",
	"192.168.0.1",
	"169.254.169.254",
	"::1",
	"fd00::1",
	"1.1.1.1",
	"2606:4700:4700::1111",
	"[::1]",
	"[2606:4700:4700::1111]",
	" 10.0.0.1",
	"FD00::1",
	"example.com",
	...outboundInputs,
	...ipInputs,
];
const isReservedIPAddressVectors = reservedAddressInputs.map((address) => ({
	address,
	result: isReservedIPAddress(address),
}));

const powOffsetInputs: [string, number, number, number][] = [
	["offset-roundtrip", 2, 0, 1],
	["offset-disjoint", 2, 0, 4],
	["offset-disjoint", 2, 1, 4],
	["offset-disjoint", 2, 2, 4],
	["offset-disjoint", 2, 3, 4],
	["offset-rollover", 2.5, 3, 7],
	["offset-pool", 2, 5, 8],
	["a", 1, 9, 1],
	["a", 1, 99, 3],
	["ünïcödé", 2, 11, 13],
	["", 0, 0, 1],
	["", 0, 12345, 1],
	["x", 2, 0.5, 1],
	["x", 2, -1, 1],
	["x", 2, Number.NaN, 1],
	["x", 2, 0, 0],
	["x", 2, 0, -1],
	["x", 2, 0, 1.5],
	["x", 2, 0, Number.POSITIVE_INFINITY],
	["x", -1, 0, 1],
	["x", Number.NaN, 0, 1],
	["x", Number.POSITIVE_INFINITY, 0, 1],
	["x", -0, 0, 1],
];
const solvePoWOffsetVectors = powOffsetInputs.map(
	([data, difficulty, start, step]) => ({
		data,
		difficulty: encode(difficulty),
		start: encode(start),
		step: encode(step),
		result: attempt(() => solvePoWOffset(data, difficulty, start, step)),
	}),
);

const recencyMainInputs: [string, number][] = [
	[`${now - 1000}___acct`, 5000],
	[`${now - 10000}___acct`, 5000],
	["999000abc___acct", 1e15],
	["abc___acct", 1e15],
	["-5___acct", 1e15],
	["999000.5___acct", 1e15],
	["+5___acct", 1e15],
	[" 5 ___acct", 1e15],
	["0x10___acct", 1e15],
	["-0___acct", 1e15],
	["9007199254740993___acct", 1e300],
	[`${"9".repeat(400)}___acct`, 1e300],
];
const recencyMainVectors = recencyMainInputs.map(
	([challenge, maxVerifiedTime]) => ({
		challenge,
		maxVerifiedTime,
		now,
		result: verifyRecency(challenge, maxVerifiedTime),
	}),
);

const extractMainVectors = [
	"0x0g",
	"0xa",
	"0x+1",
	"0x-0",
	"0x 1",
	"0x01+0+1",
	"0x0100-1",
].map((hex) => ({
	hex,
	result: attempt(() => extractData(hex).map(encode)),
}));

const vectors = {
	numberToString: numbers.map((n) => ({
		n: encode(n),
		result: String(n),
	})),
	at: atVectors,
	atString: atStringVectors,
	u8aToHex: u8aVectors,
	embedData: embedVectors,
	extractData: extractVectors,
	getIPAddress: ipVectors,
	fromBigInt: bigIntVectors,
	validateDomain: domainVectors,
	parseUrl: parseUrlVectors,
	validateDomainForOutboundRequest: outboundVectors,
	decodeGoogleTranslateHost: translateVectors,
	buildDomainSuffixCandidates: suffixVectors,
	extractDomainFromEmail: emailVectors,
	sanitisePageUrl: pageUrlVectors,
	isProtectDeployment: protectVectors,
	hashMeetsDifficulty: {
		difficulties: difficulties.map(encode),
		hashes: hashVectors,
	},
	targetForDifficulty: targetVectors,
	solvePoW: powVectors,
	assertCoordsSafe: coordVectors,
	flatten: flattenVectors,
	verifyRecency: recencyVectors,
	parseNumber: parseNumberVectors,
	parseInteger: {
		options: integerOptionSets,
		inputs: parseIntegerVectors,
	},
	parseNumberBounds: boundSets,
	parseBigInt: parseBigIntVectors,
	parseDate: parseDateVectors,
	normaliseForMatching: normaliseVectors,
	normaliseForMatchingCodePoints: {
		blockSize: CODE_POINT_BLOCK,
		hashes: codePointBlockHashes,
	},
	prependProtocolToUrl: prependProtocolVectors,
	stripTrailingSlashes: stripTrailingSlashesVectors,
	parseUrlMain: parseUrlMainVectors,
	joinUrl: joinUrlVectors,
	hostnameOfUrl: hostnameOfUrlVectors,
	stripUrlParamValues: {
		nameSets: paramNameSets.map((names) => names ?? null),
		urls: stripUrlParamValuesVectors,
	},
	isReservedIPAddress: isReservedIPAddressVectors,
	solvePoWOffset: solvePoWOffsetVectors,
	verifyRecencyMain: recencyMainVectors,
	extractDataMain: extractMainVectors,
};

writeFileSync(
	fileURLToPath(new URL("./vectors.json", import.meta.url)),
	`${JSON.stringify(vectors, null, "\t")}\n`,
);
