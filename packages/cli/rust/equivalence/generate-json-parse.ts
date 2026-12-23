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

// Writes json-parse-vectors.json: the message V8's JSON.parse throws (or null) for text a
// detector pool file can hold when it is not valid: hand-picked malformations of each kind,
// every truncation of a pool, every single-character deletion from it, and seeded random
// substitutions and insertions. Run on Node 24.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

if (!process.version.startsWith("v24.")) {
	throw new Error(`this generator must run on Node 24 (the production runtime), not ${process.version}`);
}

const pool = JSON.stringify(
	{ bundles: { "b-1": { js: "a()\n", privateKey: "0xab", innerConfig: "c\\d", release: "é😀" }, b2: { js: "x", privateKey: "k", format: "open" } } },
	null,
	2,
).replace(/\n/g, "\r\n");

const picked: string[] = [
	"", " ", "\n", "{", "[", "{not json", '{"bundles":', '{"bundles":{', '{"bundles":{}', '{"a":1,}', "[1,]", "[1 2]", '{"a" 1}',
	"{'a':1}", "{a:1}", "﻿{}", "// c\n{}", "NaN", "Infinity", "undefined", "[object Object]", "nul", "tru", "fals", "nulx",
	"truex", "t", "nu\"", "nu1", '"abc', '"a\u0001b"', '"\\x"', '"\\u12G4"', '"\\u12"', '"\\u1', '"\\', "-", "-a", "01", "1.", "1.e5",
	"1e", "1e+", "1ex", ".5", "+1", "{}}", "{} x", "[] []", '{"a":1}\n\n  x', '{\r\n"a":1\r\n,\r\n}', "{\r\r\n}x", "{\n\r}x",
	'{"bundles":{"b":{"js":"a""privateKey":"k"}}}', "0123456789x", "x0123456789012345678901234567890",
	"x1234567890123456789", "x12345678901234567890", "1234567890123456789 x", "12345678901234567890 x", "123456789012345678901 x",
	'{"bundles":{"b":{"js":"aaaaaaaaaaaaaaaaaaaaaaaa" , "k": tx }}}', '["é" x]', '["😀" x]', '"\t"', '{"a":"b\n"}', "]", "}", ":", ",",
	"1 2", '"a" "b"', "[1,2", "[1,2,", '{"a":[1,2}', '{"a":1 "b":2}', "{,}", '{"a",}', "[-]", "[1e5x]", "-0", "[00]", "[-01]",
	"    x", " {}", '{"a":1}\u0000', "😀", "x😀yyyyyyyyyyyyyyyyyyyyyyy", "yyyyyyyyyyyyyyyyyyyyyyyy😀x", '{"a":true,"b":false,"c":null}',
	"[1.5e+10, -0.25E-3, 0]", '"\\/\\b\\f\\n\\r\\t\\"\\\\\\u00e9"',
];

let seed = 7;
const random = (): number => {
	seed = (seed * 1103515245 + 12345) % 2147483648;
	return seed / 2147483648;
};
const alphabet = '{}[]:,"\\ \n\r\tabcxyz019-+.eEtfnu\u0001é😀';
const pick = (): string => {
	const chars = [...alphabet];
	return chars[Math.floor(random() * chars.length)] as string;
};

const mutations: string[] = [];
for (let i = 0; i <= pool.length; i++) mutations.push(pool.slice(0, i));
for (let i = 0; i < pool.length; i++) mutations.push(pool.slice(0, i) + pool.slice(i + 1));
for (let n = 0; n < 400; n++) {
	const at = Math.floor(random() * pool.length);
	mutations.push(pool.slice(0, at) + pick() + pool.slice(at + (random() < 0.5 ? 1 : 0)));
}

const seen = new Set<string>();
const cases = [...picked, pool, ...mutations]
	.filter((input) => {
		// A lone surrogate cannot be written to the vectors as text.
		if (seen.has(input) || /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/.test(input)) return false;
		seen.add(input);
		return true;
	})
	.map((input) => {
		try {
			JSON.parse(input);
			return { input, message: null };
		} catch (error) {
			// An astral character in a token's place is named by its first UTF-16 unit, a lone
			// surrogate, which text cannot hold; it is recorded as U+FFFD, as the Rust names it.
			return { input, message: (error as Error).message.toWellFormed() };
		}
	});

writeFileSync(fileURLToPath(new URL("./json-parse-vectors.json", import.meta.url)), `${JSON.stringify({ cases })}\n`);
console.log(`wrote json-parse-vectors.json (${cases.length} inputs, ${cases.filter((c) => c.message).length} refused)`);
