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

import { leb, name, sized, vector } from "./testModule.js";

const I32 = 0x7f;
const I64 = 0x7e;
const INPUT_AT = 4096;

/** Signed LEB128, for `i32.const` and `i64.const` immediates. */
const sleb = (value: number): number[] => {
	const out: number[] = [];
	let rest = value;
	for (;;) {
		const byte = rest & 0x7f;
		rest = Math.floor(rest / 128);
		const done =
			(rest === 0 && (byte & 0x40) === 0) ||
			(rest === -1 && (byte & 0x40) !== 0);
		out.push(done ? byte : byte | 0x80);
		if (done) return out;
	}
};

export type TestMachineBody =
	/** Returns `output`. */
	| { kind: "respond" }
	/** Returns its own input, so a test can see what the host sent. */
	| { kind: "echo" }
	/** Never returns. */
	| { kind: "loop" }
	/** Grows memory by `pages`, trapping if that fails, then returns `output`. */
	| { kind: "grow"; pages: number };

export interface TestMachineOptions {
	body: TestMachineBody;
	output?: string;
	entryPoint?: string;
	initialPages?: number;
	maxPages?: number;
	exportAlloc?: boolean;
	importFunction?: boolean;
}

/**
 * A `wasm` decision machine built by hand: `dm_alloc` always hands out the
 * buffer at 4096, and `output` sits in a data segment at 0.
 */
export const testMachine = ({
	body,
	output = '{"decision":"deny","reason":"WASM_TEST"}',
	entryPoint = "decide",
	initialPages = 1,
	maxPages,
	exportAlloc = true,
	importFunction = false,
}: TestMachineOptions): Uint8Array => {
	const outputBytes = [...new TextEncoder().encode(output)];
	const respond = [0x42, ...sleb(outputBytes.length)];
	const instructions: Record<TestMachineBody["kind"], number[]> = {
		respond,
		echo: [0x20, 0, 0xad, 0x42, 32, 0x86, 0x20, 1, 0xad, 0x84],
		loop: [0x03, 0x40, 0x0c, 0x00, 0x0b, 0x00],
		grow:
			body.kind === "grow"
				? [
						0x41,
						...sleb(body.pages),
						0x40,
						0x00,
						0x41,
						...sleb(-1),
						0x46,
						0x04,
						0x40,
						0x00,
						0x0b,
						...respond,
					]
				: [],
	};
	const imported = importFunction ? 1 : 0;
	const section = (id: number, content: number[]): number[] => [
		id,
		...sized(content),
	];
	return new Uint8Array([
		0x00,
		0x61,
		0x73,
		0x6d,
		0x01,
		0x00,
		0x00,
		0x00,
		...section(
			1,
			vector([
				[0x60, 1, I32, 1, I32],
				[0x60, 2, I32, I32, 1, I64],
			]),
		),
		...(importFunction
			? section(2, vector([[...name("env"), ...name("f"), 0x00, 0]]))
			: []),
		...section(3, vector([[0], [1]])),
		...section(
			5,
			vector([
				maxPages === undefined
					? [0x00, ...leb(initialPages)]
					: [0x01, ...leb(initialPages), ...leb(maxPages)],
			]),
		),
		...section(
			7,
			vector([
				[...name("memory"), 0x02, 0],
				...(exportAlloc ? [[...name("dm_alloc"), 0x00, imported]] : []),
				[...name(entryPoint), 0x00, imported + 1],
			]),
		),
		...section(
			10,
			vector([
				sized([0, 0x41, ...sleb(INPUT_AT), 0x0b]),
				sized([0, ...instructions[body.kind], 0x0b]),
			]),
		),
		...section(11, vector([[0x00, 0x41, 0x00, 0x0b, ...sized(outputBytes)]])),
	]);
};

export const toBase64 = (bytes: Uint8Array): string =>
	Buffer.from(bytes).toString("base64");
