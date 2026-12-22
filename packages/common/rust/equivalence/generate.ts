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

// Runs the TypeScript error model on values described as JSON and records what it produces:
// the code table, isErrorCode, boundedIssues, each thrown value's classification,
// toProsopoError, toPublicError, toApiError and describeError. coded_equivalence.rs builds
// the same values in Rust from the same JSON and compares.

import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
	type ErrorContext,
	type ErrorDescription,
	type ErrorSite,
	ProsopoError,
	boundedIssues,
	describeError,
	isProsopoError,
	isSevereError,
	isZodError,
	toApiError,
	toProsopoError,
	toPublicError,
} from "../../src/error.js";
import { ERROR_CODES, type ErrorCode, isErrorCode } from "../../src/errorCodes.js";

declare module "../../src/error.js" {
	interface ErrorSites {
		"EQV-1": true;
		"EQV-2": true;
		"EQV-30": true;
	}
}

if (!process.version.startsWith("v24.")) {
	throw new Error(`this generator must run on Node 24 (the production runtime), not ${process.version}`);
}

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

type Entries = [string, ThrownSpec][];

interface ErrorSpec {
	code: ErrorCode;
	site: ErrorSite;
	message?: string;
	status?: number;
	public?: boolean;
	cause?: ThrownSpec;
	context?: Entries;
	data?: Entries;
}

interface JsErrorSpec {
	syntax?: boolean;
	name?: string;
	message: string;
	stack: string | null;
	props?: [string, Json][];
	cause?: ThrownSpec;
}

type ThrownSpec =
	| { prosopo: ErrorSpec }
	| { error: JsErrorSpec }
	| { value: Json };

// A ProsopoError freezes itself, so its stack cannot be pinned like a plain error's.
const PROSOPO_STACK = "<ProsopoError stack>";

const entries = (spec: Entries | undefined): ErrorContext | undefined =>
	spec === undefined
		? undefined
		: Object.fromEntries(spec.map(([key, value]: [string, ThrownSpec]) => [key, build(value)]));

const build = (spec: ThrownSpec): unknown => {
	if ("prosopo" in spec) {
		const p: ErrorSpec = spec.prosopo;
		return new ProsopoError({
			code: p.code,
			errorSite: p.site,
			...(p.message !== undefined ? { message: p.message } : {}),
			...(p.status !== undefined ? { status: p.status } : {}),
			...(p.public !== undefined ? { public: p.public } : {}),
			...(p.cause !== undefined ? { cause: build(p.cause) } : {}),
			...(p.context !== undefined ? { context: entries(p.context) } : {}),
			...(p.data !== undefined ? { data: entries(p.data) } : {}),
		});
	}
	if ("error" in spec) {
		const e: JsErrorSpec = spec.error;
		const err: Error = e.syntax ? new SyntaxError(e.message) : new Error(e.message);
		if (e.name !== undefined) err.name = e.name;
		if (e.stack === null) delete err.stack;
		else err.stack = e.stack;
		for (const [key, value] of e.props ?? []) Object.assign(err, { [key]: value });
		if (e.cause !== undefined) Object.assign(err, { cause: build(e.cause) });
		return err;
	}
	return spec.value;
};

const pinProsopoStacks = (described: ErrorDescription | string): Json => {
	if (typeof described === "string") return described;
	const json: { [key: string]: Json } = JSON.parse(JSON.stringify(described));
	if ("code" in described && typeof described.stack === "string") json.stack = PROSOPO_STACK;
	if (described.cause !== undefined) json.cause = pinProsopoStacks(described.cause);
	return json;
};

interface Snapshot {
	name: string;
	code: string;
	errorSite: string;
	errorId: string;
	message: string;
	status: number;
	isPublic: boolean;
	context: string;
	data: string;
	hasCause: boolean;
	ownKeys: string[];
	json: string;
}

const snapshot = (err: ProsopoError): Snapshot => ({
	name: err.name,
	code: err.code,
	errorSite: err.errorSite,
	errorId: err.errorId,
	message: err.message,
	status: err.status,
	isPublic: err.isPublic,
	context: JSON.stringify(err.context),
	data: JSON.stringify(err.data),
	hasCause: err.cause !== undefined,
	ownKeys: Object.keys(err),
	json: JSON.stringify(err),
});

const CODE_FILTERS: ErrorCode[][] = [
	["UNEXPECTED"],
	["INVALID_REQUEST"],
	["NO_SESSION_FOUND", "UNEXPECTED"],
	["FORBIDDEN", "DB_QUERY_FAILED", "INVALID_REQUEST"],
];

const FALLBACK_SITES: ErrorSite[] = ["EQV-2", "EQV-30"];

const issues = (count: number): Json[] =>
	Array.from({ length: count }, (_: unknown, i: number) => ({ path: [i], message: `issue ${i}` }));

const zodValue = (count: number): Json => ({ name: "ZodError", message: "[]", issues: issues(count) });

const zodError = (count: number, message: string): ThrownSpec => ({
	error: { name: "ZodError", message, stack: "ZodError: stack", props: [["issues", issues(count)]] },
});

const prosopo = (code: ErrorCode, site: ErrorSite, extra: Partial<ErrorSpec> = {}): ThrownSpec => ({
	prosopo: { code, site, ...extra },
});

const plainError = (message: string, props: [string, Json][] = [], extra: Partial<JsErrorSpec> = {}): ThrownSpec => ({
	error: { message, stack: `Error: ${message}\n    at eqv`, props, ...extra },
});

const chain = (depth: number): ThrownSpec => {
	let spec: ThrownSpec = plainError("root");
	for (let i = 0; i < depth; i++) spec = plainError(`level ${i}`, [], { cause: spec });
	return spec;
};

const thrownCases = (): [string, ThrownSpec][] => {
	const cases: [string, ThrownSpec][] = [];
	for (const code of Object.keys(ERROR_CODES) as ErrorCode[])
		cases.push([`bare ${code}`, prosopo(code, "EQV-1")]);
	cases.push(
		["message override", prosopo("DB_QUERY_FAILED", "EQV-1", { message: "Failed to get captcha" })],
		["empty message override", prosopo("NO_SESSION_FOUND", "EQV-1", { message: "" })],
		["status override", prosopo("DB_QUERY_FAILED", "EQV-1", { status: 502 })],
		["status 0 override", prosopo("FORBIDDEN", "EQV-1", { status: 0 })],
		["status 499 non-severe", prosopo("UNEXPECTED", "EQV-1", { status: 499 })],
		["public override", prosopo("DB_QUERY_FAILED", "EQV-2", { public: true, message: "m", status: 502 })],
		["private override", prosopo("FORBIDDEN", "EQV-2", { public: false })],
		[
			"context and data",
			prosopo("DOMAIN_LIMIT_REACHED", "EQV-1", {
				context: [["secret", { value: "s" }], ["n", { value: 1 }]],
				data: [["limit", { value: 3 }], ["nested", { value: { a: [1, "b", null, true] } }]],
			}),
		],
		[
			"private with data",
			prosopo("DB_UNAVAILABLE", "EQV-1", { data: [["host", { value: "h" }]] }),
		],
		[
			"integer-like keys",
			prosopo("FORBIDDEN", "EQV-1", {
				data: [["b", { value: 1 }], ["10", { value: 2 }], ["2", { value: 3 }], ["01", { value: 4 }], ["a", { value: 5 }]],
				context: [["z", { value: 0 }], ["0", { value: 1 }]],
			}),
		],
		[
			"empty context and data",
			prosopo("FORBIDDEN", "EQV-1", { context: [], data: [] }),
		],
		[
			"errors in context and data",
			prosopo("DB_QUERY_FAILED", "EQV-1", {
				cause: plainError("socket closed"),
				context: [
					["siteKey", { value: "a" }],
					["error", zodError(20, "[huge]")],
					["zodValue", { value: zodValue(3) }],
					["plain", plainError("p", [["status", 418], ["expose", true]])],
					["inner", prosopo("FORBIDDEN", "EQV-2", { data: [["x", { value: 1 }]] })],
				],
				data: [["zod", zodError(12, "[d]")], ["err", plainError("d")]],
			}),
		],
		[
			"public with error data",
			prosopo("INVALID_REQUEST", "EQV-1", {
				data: [["zod", zodError(2, "[]")], ["err", plainError("d", [["k", "v"]])], ["inner", prosopo("UNEXPECTED", "EQV-2")]],
			}),
		],
		["cause prosopo", prosopo("UNEXPECTED", "EQV-1", { cause: prosopo("DB_UNAVAILABLE", "EQV-2", { cause: plainError("deep") }) })],
		["cause value", prosopo("UNEXPECTED", "EQV-1", { cause: { value: "a string cause" } })],
		["cause null", prosopo("UNEXPECTED", "EQV-1", { cause: { value: null } })],
		["zod error 20", zodError(20, "[]")],
		["zod error 3", zodError(3, "[]")],
		["zod error 0", zodError(0, "[]")],
		["zod error exactly max", zodError(10, "[]")],
		["zod error without issues, json message", { error: { name: "ZodError", message: '[{"a":1},{"b":2}]', stack: "s" } }],
		["zod error without issues, object message", { error: { name: "ZodError", message: '{"a":1}', stack: "s" } }],
		["zod error without issues, text message", { error: { name: "ZodError", message: "oops", stack: "s" } }],
		["zod error with non-array issues", { error: { name: "ZodError", message: '[1,2]', stack: "s", props: [["issues", "nope"]] } }],
		["zod value", { value: zodValue(15) }],
		["zod value text message", { value: { name: "ZodError", message: "oops" } }],
		["zod value, no message", { value: { name: "ZodError", issues: [1] } }],
		["syntax error", { error: { syntax: true, message: "bad json", stack: "SyntaxError: bad json" } }],
		["syntax error, renamed", { error: { syntax: true, name: "Other", message: "x", stack: null } }],
		["named SyntaxError but plain", { error: { name: "SyntaxError", message: "x", stack: null } }],
		["exposed 413", plainError("too large", [["status", 413], ["expose", true]])],
		["exposed 400", plainError("bad", [["status", 400], ["expose", true]])],
		["exposed 499", plainError("bad", [["status", 499], ["expose", true]])],
		["exposed 399", plainError("bad", [["status", 399], ["expose", true]])],
		["exposed 500", plainError("bad", [["status", 500], ["expose", true]])],
		["exposed string status", plainError("bad", [["status", "404"], ["expose", true]])],
		["expose string", plainError("bad", [["status", 404], ["expose", "true"]])],
		["unexposed 404", plainError("x", [["status", 404]])],
		["expose false", plainError("x", [["status", 404], ["expose", false]])],
		["exposed syntax error 413", { error: { syntax: true, message: "big", stack: null, props: [["status", 413], ["expose", true]] } }],
		["exposed plain object", { value: { status: 429, expose: true } }],
		["plain error", plainError("x")],
		["plain error no stack", { error: { message: "x", stack: null } }],
		["renamed error", plainError("x", [], { name: "TypeError" })],
		["error with props", plainError("x", [["code", "E1"], ["errorSite", "S"]])],
		["foreign name only", plainError("x", [["name", "ProsopoError"], ["code", "UNEXPECTED"]])],
		["cause chain 3", chain(3)],
		["cause chain 5", chain(5)],
		["cause chain 6", chain(6)],
		["cause chain 20", chain(20)],
		["error with value cause", plainError("x", [], { cause: { value: 42 } })],
		["error with undefined-free object cause", plainError("x", [], { cause: { value: { a: 1 } } })],
		["string", { value: "x" }],
		["empty string", { value: "" }],
		["number", { value: 42 }],
		["float", { value: 1.5 }],
		["negative", { value: -3 }],
		["true", { value: true }],
		["null", { value: null }],
		["object", { value: { a: 1 } }],
		["array", { value: [1, "a", null, [2, 3], true, { b: 1 }] }],
		["empty array", { value: [] }],
	);
	return cases;
};

interface ThrownVector {
	label: string;
	thrown: ThrownSpec;
	isProsopoError: boolean;
	isProsopoErrorOf: boolean[];
	isZodError: boolean;
	converted: { site: string; sameObject: boolean; error: Snapshot; severe: boolean; backend: string; frontend: string; api: { status: number; body: string } }[];
	described: Json;
}

const thrownVector = ([label, spec]: [string, ThrownSpec]): ThrownVector => {
	const thrown: unknown = build(spec);
	return {
		label,
		thrown: spec,
		isProsopoError: isProsopoError(thrown),
		isProsopoErrorOf: CODE_FILTERS.map((codes: ErrorCode[]) => isProsopoError(thrown, ...codes)),
		isZodError: isZodError(thrown),
		converted: FALLBACK_SITES.map((site: ErrorSite) => {
			const error: ProsopoError = toProsopoError(thrown, site);
			const api = toApiError(thrown, site);
			return {
				site,
				sameObject: error === thrown,
				error: snapshot(error),
				severe: isSevereError(error),
				backend: JSON.stringify(toPublicError(error, "BACKEND_ERROR")),
				frontend: JSON.stringify(toPublicError(error, "FRONTEND_ERROR")),
				api: { status: api.status, body: JSON.stringify(api.body) },
			};
		}),
		described: pinProsopoStacks(describeError(thrown)),
	};
};

const ERROR_CODE_CANDIDATES: Json[] = [
	...Object.keys(ERROR_CODES),
	"toString",
	"constructor",
	"__proto__",
	"hasOwnProperty",
	"valueOf",
	"no_session_found",
	"CAPTCHA.NO_SESSION_FOUND",
	"NO_SESSION_FOUND ",
	"",
	"ERRORS",
	1,
	null,
	true,
	["UNEXPECTED"],
	{ UNEXPECTED: true },
];

const BOUNDED_CASES: { message: string; issues?: Json }[] = [
	{ message: "[]", issues: issues(25) },
	{ message: "[]", issues: issues(10) },
	{ message: "[]", issues: issues(9) },
	{ message: "[]", issues: [] },
	{ message: '[{"a":1}]' },
	{ message: "oops" },
	{ message: "" },
	{ message: "null" },
	{ message: "42" },
	{ message: '"s"' },
	{ message: '{"a":[1,2]}' },
	{ message: JSON.stringify(issues(12)) },
	{ message: "[1,2,3]", issues: "not an array" },
	{ message: "[1,2,3]", issues: null },
	{ message: "x", issues: { 0: "a", length: 1 } },
];

const main = (): void => {
	const codes = Object.entries(ERROR_CODES).map(
		([code, definition]: [string, { message: string; status?: number; public?: boolean }]) => ({
			code,
			message: definition.message,
			status: definition.status ?? null,
			public: definition.public ?? null,
		}),
	);
	const errorCodes = ERROR_CODE_CANDIDATES.map((value: Json) => ({ value, isErrorCode: isErrorCode(value) }));
	const bounded = BOUNDED_CASES.map((input: { message: string; issues?: Json }) => ({
		input,
		output: boundedIssues({
			name: "ZodError",
			message: input.message,
			...(input.issues !== undefined ? { issues: input.issues as unknown[] } : {}),
		}),
	}));
	const thrown: ThrownVector[] = thrownCases().map(thrownVector);

	const output = fileURLToPath(new URL("./vectors.json", import.meta.url));
	writeFileSync(
		output,
		`${JSON.stringify({ prosopoStack: PROSOPO_STACK, codeFilters: CODE_FILTERS, codes, errorCodes, bounded, thrown }, null, "\t")}\n`,
	);
	process.stdout.write(
		`wrote ${codes.length} codes, ${errorCodes.length} isErrorCode, ${bounded.length} boundedIssues and ${thrown.length} thrown cases to ${output}\n`,
	);
};

main();
