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

import type { LookupAddress, LookupAllOptions } from "node:dns";
import { describe, expect, it, vi } from "vitest";

const records: Record<string, LookupAddress[]> = {
	"127.0.0.1.nip.io": [{ address: "127.0.0.1", family: 4 }],
	"mixed.example.com": [
		{ address: "93.184.215.14", family: 4 },
		{ address: "10.0.0.5", family: 4 },
	],
	"v6.example.com": [{ address: "::ffff:127.0.0.1", family: 6 }],
	"signer.example.com": [
		{ address: "93.184.215.14", family: 4 },
		{ address: "2606:2800:21f:cb07:6820:80da:af6b:8b2c", family: 6 },
	],
};

vi.mock("node:dns", () => ({
	lookup: (
		hostname: string,
		_options: LookupAllOptions,
		callback: (
			err: NodeJS.ErrnoException | null,
			addresses: LookupAddress[],
		) => void,
	) => {
		const found = records[hostname];
		if (found) return callback(null, found);
		const err: NodeJS.ErrnoException = new Error(`ENOTFOUND ${hostname}`);
		err.code = "ENOTFOUND";
		callback(err, []);
	},
}));

const { isPublicAddress, publicOnlyFetch, publicOnlyLookup } = await import(
	"../publicOnlyFetch.js"
);

type LookupResult = {
	err: NodeJS.ErrnoException | null;
	address: string | LookupAddress[];
};

const lookup = (hostname: string, all: boolean): Promise<LookupResult> =>
	new Promise((resolve) =>
		publicOnlyLookup(
			hostname,
			{ all },
			(err: NodeJS.ErrnoException | null, address: string | LookupAddress[]) =>
				resolve({ err, address }),
		),
	);

describe("isPublicAddress", () => {
	it.each([
		"127.0.0.1",
		"10.1.2.3",
		"172.20.0.1",
		"192.168.1.1",
		"169.254.169.254",
		"100.64.0.21",
		"0.0.0.0",
		"::1",
		"::",
		"::ffff:127.0.0.1",
		"fd00::1",
		"fe80::1",
		"fec0::1",
		"feff::1",
		"2001::1",
		"2001:0:4136:e378:8000:63bf:3fff:fdd2",
		"not-an-ip",
	])("refuses %s", (address: string) => {
		expect(isPublicAddress(address)).toBe(false);
	});

	it.each([
		"93.184.215.14",
		"1.1.1.1",
		"2606:4700:4700::1111",
		"2001:4860:4860::8888",
	])("accepts %s", (address: string) => {
		expect(isPublicAddress(address)).toBe(true);
	});
});

describe("publicOnlyLookup", () => {
	it.each(["127.0.0.1.nip.io", "mixed.example.com", "v6.example.com"])(
		"refuses %s, which resolves to a non-public address",
		async (hostname: string) => {
			const { err } = await lookup(hostname, false);
			expect(err?.code).toBe("ENOTPUBLIC");
		},
	);

	it("returns the first address of a public name", async () => {
		expect(await lookup("signer.example.com", false)).toEqual({
			err: null,
			address: "93.184.215.14",
		});
	});

	it("returns every address when asked for all", async () => {
		const { address } = await lookup("signer.example.com", true);
		expect(address).toEqual(records["signer.example.com"]);
	});

	it("passes DNS errors through", async () => {
		const { err } = await lookup("missing.example.com", false);
		expect(err?.code).toBe("ENOTFOUND");
	});
});

describe("publicOnlyFetch", () => {
	it("does not connect to a name that resolves to loopback", async () => {
		await expect(
			publicOnlyFetch(
				"https://127.0.0.1.nip.io/.well-known/http-message-signatures-directory",
			),
		).rejects.toMatchObject({ code: "ENOTPUBLIC" });
	});
});
