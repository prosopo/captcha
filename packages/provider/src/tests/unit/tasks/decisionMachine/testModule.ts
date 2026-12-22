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

export const leb = (value: number): number[] => {
	const out: number[] = [];
	let rest = value;
	do {
		const byte = rest & 0x7f;
		rest >>>= 7;
		out.push(rest === 0 ? byte : byte | 0x80);
	} while (rest !== 0);
	return out;
};

export const vector = (items: number[][]): number[] => [
	...leb(items.length),
	...items.flat(),
];

export const sized = (bytes: number[]): number[] => [
	...leb(bytes.length),
	...bytes,
];

export const name = (text: string): number[] =>
	sized([...new TextEncoder().encode(text)]);

const I32 = 0x7f;
const I64 = 0x7e;

export type TestModuleBody = "echo" | "trap";

/**
 * A minimal module with the decision machine module exports. "echo" returns
 * its input unchanged; "trap" hits `unreachable` on every call.
 */
export const testModule = ({
	version,
	body,
	exportMemory = true,
}: {
	version: number;
	body: TestModuleBody;
	exportMemory?: boolean;
}): Uint8Array => {
	const types = vector([
		[0x60, 1, I32, 1, I32],
		[0x60, 2, I32, I32, 1, I64],
		[0x60, 2, I32, I32, 0],
		[0x60, 0, 1, I32],
	]);
	const functions = vector([[0], [1], [2], [3]]);
	const memory = vector([[0x00, 1]]);
	const exports = vector([
		...(exportMemory ? [[...name("memory"), 0x02, 0]] : []),
		[...name("dm_alloc"), 0x00, 0],
		[...name("dm_evaluate"), 0x00, 1],
		[...name("dm_free"), 0x00, 2],
		[...name("dm_version"), 0x00, 3],
	]);
	const evaluate =
		body === "echo"
			? [0x20, 0, 0xad, 0x42, 32, 0x86, 0x20, 1, 0xad, 0x84]
			: [0x00];
	const code = vector([
		sized([0, 0x41, ...[0x80, 0x08], 0x0b]),
		sized([0, ...evaluate, 0x0b]),
		sized([0, 0x0b]),
		sized([0, 0x41, version, 0x0b]),
	]);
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
		...section(1, types),
		...section(3, functions),
		...section(5, memory),
		...section(7, exports),
		...section(10, code),
	]);
};
