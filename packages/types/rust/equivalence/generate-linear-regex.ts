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

// Records V8's linear-time regex engine (the `l` flag, which the provider turns on with
// --enable-experimental-regexp-engine) into linear-regex-vectors.json: which patterns it
// compiles and what each compiled one matches, over a hand-picked corpus and random patterns,
// with client/settings.ts's foldRegexPatternCase and compileLinearEmailPattern.
// linear_regex_equivalence.rs replays it against the Rust.

import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { setFlagsFromString } from "node:v8";

setFlagsFromString("--enable-experimental-regexp-engine");

if (!process.version.startsWith("v24.")) {
	throw new Error(`generate-linear-regex.ts must run on Node 24 (the production runtime), not ${process.version}`);
}

const settings = await import("../../src/client/settings.js");

const SUBJECTS: string[] = [
	"",
	"a",
	"aa",
	"aaa",
	"ab",
	"ba",
	"abc",
	"abab",
	"b",
	"A",
	"Ab",
	"a\nb",
	"\n",
	"a\r\nb",
	"x y",
	" ",
	"a b",
	"\t",
	"_",
	"-",
	"0",
	"123",
	"a1",
	"\u0000",
	"\u0001",
	"\u0008",
	" ",
	"﻿",
	"é",
	"i̇",
	"σ",
	"😀",
	"x@y.com",
	"spam123@mail.ru",
	"john.doe+tag@gmail.com",
	"foo-bar@sub.example.io",
	"a.b.c.d.e@x.com",
	"user@mailinator.com",
	`${"a".repeat(40)}b`,
	`${"a".repeat(40)}!`,
	"aXbYc",
	"k",
	"u",
	"uuu",
	"8",
	"\\",
	"c",
	"\\c",
];

const PATTERNS: string[] = [
	"a", "", "^a", "a$", "^$", "^a$", ".", "^.$", "\\.", "a|b", "a|", "|", "(a)", "(?:a)", "(?<n>a)",
	"a*", "a+", "a?", "a*?", "a{2}", "a{2,}", "a{1,3}", "a{16}", "a{17}", "a{0,16}", "a{0,17}", "a{0}", "x{0}", "(?:a{0}){100}", "(){17}",
	"(a{4}){4}", "(a{4}){5}", "(a{2,}){8}", "(a{2,}){9}", "(a*){8}", "(a*){16}", "(a*){17}", "(a+){16}", "(a?){16}", "(a|){16}", "(a|){17}",
	"(?:a|b{3}){5}", "(?:a|b{3}){6}", "(?:a{1,}){16}", "(?:a{1,}){17}", "(?:\\b){17}", "(?:a{0}b){17}", "(?:(?:a{2}){2}){4}", "(?:(?:a{2}){2}){5}",
	"\\b", "\\B", "a\\b", "\\ba\\b", "x\\by", "\\Ba", "(?=a)", "(?!a)", "(?=a)*", "(?<=a)b", "(?<!a)b", "(?<=a+)b", "(?<=(a))b", "(?<!(a))b",
	"(?<=a{3})b", "(?<=a{17})b", "(?<=(?<=a)b)c", "(?<=a|bc)d", "(?<=(?=a))b", "(?<=a*)b", "((?<=a)b){16}", "((?<=a{2})b){8}", "((?<=a{2})b){9}",
	"(?<=\\b)a", "(?<=^)a", "(?<=a$)", "(?<=(?<!b)a)c", "(?<=(?:a))b", "(?<=a+?)b", "(?<=\\1)(a)", "(?<=@)spam", "(?<!x)a", "(?<=(?<n>a))b",
	"\\1", "(a)\\1", "(a)\\2", "\\1(a)", "\\k", "\\k<n>", "(?<n>a)\\k<n>", "(?<x>a)|\\k<x>", "\\8", "\\9", "(a)\\8", "\\0", "\\00", "\\07", "\\012", "\\377", "\\400",
	"(?i:a)", "(?m:a)", "(?s:a)", "(?-i:a)", "(?-m:a)", "(?im:a)", "(?m:^b)", "(?m:a$)", "(?s:a.b)", "(?s-m:.)", "(?m-s:^.)",
	"[abc]", "[^abc]", "[a-z]", "[^a-z]", "[]", "[^]", "[\\d-z]", "[a-\\d]", "[\\w-\\d]", "[\\b]", "[--]", "[a-]", "[\\]]", "[\\-]", "[\\D]", "[^\\D]",
	"[\\s]", "[\\S]", "[\\W]", "[\\cA]", "[\\c1]", "[\\c_]", "[\\c]", "[\\x41]", "[\\x4]", "[\\u0041]", "[\\u004]", "[\\0]", "[\\12]", "[\\8]", "[\\k]",
	"\\d", "\\D", "\\s", "\\S", "\\w", "\\W", "\\cA", "\\ca", "\\c1", "\\c", "\\x41", "\\x4", "\\xZZ", "\\u0041", "\\u004", "\\u", "\\u{61}", "\\u{3}",
	"\\p{L}", "\\P{L}", "\\-", "\\/", "\\n", "\\r", "\\t", "\\f", "\\v", "\\e", "\\q", "a\\", "\\uD83D\\uDE00", "[\\uD83D\\uDE00]", "😀", "[😀]",
	"{", "}", "a{", "a{1", "a{1,", "x{,5}", "a{2,1}", "]", "a]", "{5}", "a{99999999999}", "a{99999999999,}", "(?:){99999999999}",
	"(a+)+$", "(a|a)*b", "(a*)*b", "(.*a){12}", "^(([a-z])+.)+[A-Z]([a-z])+$", "(\\w+\\s?)*$",
	"^[^@]*\\.[^@]*\\.[^@]*\\.[^@]*\\.[^@]*@", "^[^@+]+\\+[a-z0-9]{6,}@(gmail|googlemail)\\.com$", "mailinator\\.com$", "SPAM\\d+", "\\.ru$",
	"^[^@]{1,2}@", "[a-z]{3,}@(?:[a-z0-9-]+\\.){1,4}com", "(?:a{2,}){1,8}", "(?:a?){8}", "\\u0130", "İ", "Σ", "ΣΑΣ", "[A-Z]", "[À-Ö]", "^SPAM",
];

const TOKENS: string[] = [
	"a", "b", "A", "Z", "@", ".", "-", "_", "(", ")", "[", "]", "[^", "{", "}", "{2}", "{0}", "{16}", "{17}", "{1,}", "{3,}", "{1,3}", "{0,2}", ",",
	"*", "+", "?", "|", "^", "$", "\\", "\\b", "\\B", "\\d", "\\D", "\\w", "\\W", "\\s", "\\S", "\\n", "\\k", "\\k<n>", "(?<n>", "(?:", "(?=", "(?!",
	"(?<=", "(?<!", "(?i:", "(?m:", "(?s:", "(?-i:", "\\c", "\\cA", "\\x41", "\\u0041", "\\1", "\\2", "\\8", "\\0", "\\07", "😀", "\\uD83D", "0", "z",
];

const random = ((seed: number) => () => {
	seed = (seed * 1103515245 + 12345) % 2147483648;
	return seed / 2147483648;
})(282828);

const fuzz: string[] = [];
for (let i = 0; i < 12000; i++) {
	const length = 1 + Math.floor(random() * 7);
	let pattern = "";
	for (let t = 0; t < length; t++) {
		pattern += TOKENS[Math.floor(random() * TOKENS.length)];
	}
	fuzz.push(pattern);
}

const compileLinear = (pattern: string): RegExp | null => {
	try {
		return new RegExp(pattern, "l");
	} catch {
		return null;
	}
};

// One character per subject: 1 where the pattern matches it, 0 where it does not.
const matches = (regex: RegExp): string => SUBJECTS.map((subject) => (regex.test(subject) ? "1" : "0")).join("");

const record = (pattern: string) => {
	const linear = compileLinear(pattern);
	const email = settings.compileLinearEmailPattern(pattern);
	return {
		pattern,
		folded: settings.foldRegexPatternCase(pattern),
		linear: linear ? matches(linear) : null,
		email: email ? matches(email) : null,
	};
};

const schema = settings.EmailSpamRulesSchema;
const schemaCase = (pattern: string) => {
	const parsed = schema.safeParse({ enabled: true, customRegexBlocklist: [pattern] });
	return parsed.success ? null : (JSON.parse(JSON.stringify(parsed.error.issues)) as unknown);
};

const vectors = {
	subjects: SUBJECTS,
	patterns: PATTERNS.map(record),
	fuzz: fuzz.map(record),
	schema: PATTERNS.map((pattern) => ({ pattern, issues: schemaCase(pattern) })),
};

const output = fileURLToPath(new URL("./linear-regex-vectors.json", import.meta.url));
writeFileSync(output, `${JSON.stringify(vectors)}\n`);
const compiled = vectors.fuzz.filter((entry) => entry.linear !== null).length;
process.stdout.write(`wrote ${vectors.patterns.length} patterns and ${vectors.fuzz.length} random ones (${compiled} compile on the linear engine)\n`);
