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

// Records procaptcha/inputBatch.ts and inputBatchLegacy.ts (isInputBatch, decodePath,
// legacyCollectors) and the widget header normalisers of procaptcha-bundle into
// input-vectors.json, which input_equivalence.rs replays against the Rust.

import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
	type BatchEvent,
	type BatchPath,
	type InputBatch,
	decodePath,
	isInputBatch,
} from "../../src/procaptcha/inputBatch.js";
import { legacyCollectors } from "../../src/procaptcha/inputBatchLegacy.js";
import {
	normaliseBundleOrigin,
	normaliseBundleVersion,
} from "../../src/procaptcha-bundle/headers.js";
import {
	integrationHeaders,
	normaliseIntegration,
} from "../../src/procaptcha-bundle/integration.js";

if (!process.version.startsWith("v24.")) {
	throw new Error(`this generator must run on Node 24 (the production runtime), not ${process.version}`);
}

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

const random = ((seed: number) => () => {
	seed = (seed * 1103515245 + 12345) % 2147483648;
	return seed / 2147483648;
})(20261222);

const int = (min: number, max: number): number => min + Math.floor(random() * (max - min + 1));
const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)] as T;
const maybe = (chance: number): boolean => random() < chance;

const EVENT_NAMES = [
	"mousedown0",
	"mouseup0",
	"mousedown2",
	"click0",
	"click",
	"dblclick0",
	"contextmenu2",
	"mouseup10",
	"mouseenter",
	"mouseleave",
	"touchstart",
	"touchend",
	"touchcancel",
	"touchmove",
	"keydown",
	"wheel",
	"constructor",
	"toString0",
	"__proto__",
	"",
];
const TARGETS = ["BUTTON", "INPUT", "DIV", "", "CANVAS"];

const randomPath = (): BatchPath => {
	const steps = int(0, 40);
	const path: BatchPath = {
		x: int(0, 1500) + (maybe(0.2) ? 0.5 : 0),
		y: int(0, 900),
		t: 1_766_000_000_000 + int(0, 100_000),
		dx: Array.from({ length: steps }, () => int(-30, 30)),
		dy: Array.from({ length: steps + (maybe(0.1) ? 1 : 0) }, () => int(-30, 30)),
		dt: Array.from({ length: steps - (maybe(0.1) && steps > 0 ? 1 : 0) }, () => int(0, 50)),
		pk: pick([0, 0, 1, 2, 3]),
		sr: pick([0, 0, 16]),
	};
	if (maybe(0.2)) path.fr = [[500, 3]];
	if (maybe(0.1)) path.u = true;
	return path;
};

const randomEvent = (): BatchEvent => {
	const event: BatchEvent = {
		x: int(0, 1500),
		y: int(0, 900),
		t: 1_766_000_000_000 + int(0, 100_000),
		e: pick(EVENT_NAMES),
	};
	if (maybe(0.6)) event.tgt = pick(TARGETS);
	if (maybe(0.3)) event.tc = int(0, 3);
	if (maybe(0.3)) event.f = random();
	if (maybe(0.5)) event.b = int(0, 2);
	if (maybe(0.4)) event.m = int(0, 15);
	if (maybe(0.2)) event.tid = int(0, 5);
	if (maybe(0.2)) event.rx = random() * 20;
	if (maybe(0.2)) event.ry = random() * 20;
	if (maybe(0.1)) event.rot = int(0, 90);
	return event;
};

const randomBatch = (): InputBatch => ({
	v: 2,
	movements: Array.from({ length: int(0, 8) }, randomPath),
	events: Array.from({ length: int(0, 30) }, randomEvent),
});

const FIXED: Json[] = [
	{ v: 2, movements: [], events: [] },
	{
		v: 2,
		movements: [{ x: 1, y: 1, t: 1, dx: [1], dy: [1], dt: [5], pk: 0, sr: 0 }],
		events: [
			{ x: 2, y: 2, t: 10, e: "mousedown0", b: 0 },
			{ x: 2, y: 2, t: 20, e: "mouseup0", b: 0 },
		],
	},
	{
		v: 2,
		movements: [],
		events: [
			{ x: 1, y: 1, t: 5, e: "mouseenter", tgt: "BUTTON" },
			{ x: 1, y: 1, t: 9, e: "mousedown0", tgt: "BUTTON", m: 11 },
			{ x: 1, y: 1, t: 12, e: "mouseup0", tgt: "BUTTON", b: null, m: -1 },
			{ x: 1, y: 1, t: 3, e: "mouseleave", tgt: "BUTTON" },
			{ x: 1, y: 1, t: 15, e: "click007", tgt: null },
		],
	},
	{
		v: 2,
		movements: [{ x: 0, y: 0, t: 0, dx: Array.from({ length: 600 }, () => 1), dy: Array.from({ length: 600 }, () => 1), dt: Array.from({ length: 600 }, () => 1), pk: 1, sr: 0 }],
		events: [{ x: 3, y: 4, t: 600, e: "touchstart", tc: null, f: 0.5, tid: 1, rx: null }],
	},
	{
		v: 2,
		movements: [{ x: 5, y: 5, t: 100, dx: [1, 2], dy: [3, 4], dt: [1, 1], pk: 2, sr: 0 }, { y: 5, dx: [1], dy: [1], dt: [1], pk: 0, sr: 0 }],
		events: [{ x: 1, y: 1, t: 1, e: "touchend" }, { y: 1, t: 2, e: "constructor0" }, { x: 1, y: 1, t: 3, e: "__proto__" }],
	},
];

const READINGS: { p?: number; n?: number }[] = [{}, { p: 7, n: 3 }, { p: 0, n: 5 }, { p: 2 }, { n: 4 }];

const batches: Json[] = [...FIXED, ...Array.from({ length: 150 }, randomBatch)] as Json[];

const legacy = batches.flatMap((batch, index) =>
	(index < FIXED.length ? READINGS : [pick(READINGS)]).map((readings) => ({
		batch,
		readings,
		collectors: JSON.parse(JSON.stringify(legacyCollectors(batch as unknown as InputBatch, readings))) as Json,
	})),
);

const IS_BATCH: Json[] = [
	null,
	1,
	"x",
	[],
	{},
	{ v: 2 },
	{ v: 2, movements: [], events: [] },
	{ v: "2", movements: [], events: [] },
	{ v: 1, movements: [], events: [] },
	{ v: 2.0, movements: [{}], events: [[]] },
	{ v: 2, movements: [null], events: [] },
	{ v: 2, movements: [1], events: [] },
	{ v: 2, movements: {}, events: [] },
	{ v: 2, movements: [], events: ["e"] },
	{ v: 2, movements: [], events: [], extra: 1 },
];

const paths = Array.from({ length: 50 }, randomPath).map((path) => ({
	path: path as unknown as Json,
	points: JSON.parse(JSON.stringify(decodePath(path))) as Json,
}));

const VERSIONS: (string | undefined)[] = [
	undefined, "", "3.9.6", " 3.9.6-rc.1 ", "dev", " dev\n", "DEV", "latest", "3.9", "3.9.6\r\nx: 1", "12345.1.1", "1234.1234.1234",
	`1.2.3-${"a".repeat(32)}`, `1.2.3-${"a".repeat(33)}`, "1.2.3-", "1.2.3-a_b", "١.٢.٣", " 3.9.6﻿", "1.2.3-rc.1.x-y",
];
const ORIGINS: (string | undefined)[] = [
	undefined, "", "https://js.prosopo.io", "https://example.com/assets/x.js?a=1", "not a url", "file:///tmp/x.js",
	`https://${"a".repeat(300)}.com`, `https://${"a".repeat(240)}.com`, "http://localhost:9230/x", "https://EXAMPLE.com:443/",
	"http://example.com:80", "https://例え.jp/a", "https://[::1]:8443/", "javascript:alert(1)", "//cdn.example.com/x.js",
	"https://user:pw@example.com/", "http://256.1.1.1/", "https://exa mple.com", "  https://padded.example  ", "data:,x",
];
const INTEGRATIONS: (string | null | undefined)[] = [
	undefined, null, "", " MC4WP ", "gravity-forms", "a".repeat(32), "a".repeat(33), "mc4wp\r\nx-evil: 1", "-leading-dash",
	"_under", "UPPER_case", "not valid", "\tcf7\n", "ǅ", "K", "wp.forms", "9lives",
];

const vectors = {
	isInputBatch: IS_BATCH.map((value) => ({ value, result: isInputBatch(value) })),
	paths,
	legacy,
	bundleVersions: VERSIONS.map((value) => ({ value: value ?? null, result: normaliseBundleVersion(value) ?? null })),
	bundleOrigins: ORIGINS.map((value) => ({ value: value ?? null, result: normaliseBundleOrigin(value) ?? null })),
	integrations: INTEGRATIONS.map((value) => ({
		value: value ?? null,
		result: normaliseIntegration(value) ?? null,
		headers: integrationHeaders(value ?? undefined),
	})),
};

const output = fileURLToPath(new URL("./input-vectors.json", import.meta.url));
writeFileSync(output, `${JSON.stringify(vectors)}\n`);
process.stdout.write(`wrote ${legacy.length} legacy collector cases and ${paths.length} paths\n`);
