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

// What the TS does with a decoder's numbers that JSON cannot hold (NaN, ±Infinity, -0, and
// 1e400, which JSON.parse reads as Infinity), in the three places they reach: the stored
// behavioural points and SIMD readings, written by the driver's js-bson, and the token
// timestamp's freshness check. Run: npx tsx rust/equivalence/generate-decoded.ts

import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { FrictionlessManager } from "../../src/tasks/frictionless/frictionlessTasks.js";

const { BSON } = mongoose.mongo;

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

const point = (x: number, y: number, t: number) => [x, y, t];
const behaviour = {
	c1: [point(1e400, 2, 3), point(Number.NaN, -1e400, 0), point(-0, 1.5, 2 ** 31)],
	c2: [point(Number.POSITIVE_INFINITY, 4, 5)],
	c3: [],
	c4: [point(7, Number.NEGATIVE_INFINITY, 9)],
	d: "desktop",
};
const simd = JSON.parse(
	'{"supported":true,"schema":1,"runsPerOp":3,"ops":[{"name":"f32x4_div","bestNs":1e400},{"name":"f64x2_sqrt","bestNs":-1e400},{"name":"i8x16_add","bestNs":2.5}]}',
);
simd.nan = Number.NaN;
simd.negativeZero = -0;

const stored = [
	{ name: "behavioralDataPacked", value: behaviour },
	{ name: "simdReadings", value: simd },
].map(({ name, value }) => ({
	name,
	value: recorded(value),
	bson: Buffer.from(BSON.serialize({ [name]: value })).toString("base64"),
	json: JSON.stringify(value),
}));

const NOW = 1_800_000_000_000;
Date.now = () => NOW;
const timestamps: unknown[] = [
	Number.NaN,
	Number.POSITIVE_INFINITY,
	Number.NEGATIVE_INFINITY,
	JSON.parse("1e400"),
	JSON.parse("-1e400"),
	-0,
	null,
	true,
	false,
	"",
	"123",
	"soon",
	[],
	[NOW],
	[1, 2],
	{},
	NOW,
	NOW - 1,
	0,
	NOW + 1e9,
];
const freshness = timestamps.map((timestamp) => ({
	timestamp: recorded(timestamp),
	tooOld: FrictionlessManager.timestampTooOld(timestamp as number),
}));

writeFileSync(
	fileURLToPath(new URL("./decoded-vectors.json", import.meta.url)),
	`${JSON.stringify({ now: NOW, stored, freshness }, null, "\t")}\n`,
);
console.log(
	`wrote decoded-vectors.json (${stored.length} stored, ${freshness.length} timestamps)`,
);
process.exit(0);
