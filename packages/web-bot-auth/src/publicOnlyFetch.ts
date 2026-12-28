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
import { type LookupAddress, lookup as dnsLookup } from "node:dns";
import { get as httpsGet } from "node:https";
import { BlockList, type LookupFunction, isIP } from "node:net";
import { Readable } from "node:stream";
import type { JwksFetch } from "./jwksResolver.js";

const NON_PUBLIC_V4: [string, number][] = [
	["0.0.0.0", 8],
	["10.0.0.0", 8],
	["100.64.0.0", 10],
	["127.0.0.0", 8],
	["169.254.0.0", 16],
	["172.16.0.0", 12],
	["192.0.0.0", 24],
	["192.0.2.0", 24],
	["192.168.0.0", 16],
	["198.18.0.0", 15],
	["198.51.100.0", 24],
	["203.0.113.0", 24],
	["224.0.0.0", 4],
	["240.0.0.0", 4],
];

// IPv4-mapped addresses are matched against the IPv4 ranges by BlockList
// itself. NAT64, 6to4 and Teredo embed an IPv4 address that may be private.
const NON_PUBLIC_V6: [string, number][] = [
	["::", 128],
	["::1", 128],
	["64:ff9b::", 96],
	["64:ff9b:1::", 48],
	["100::", 64],
	["2001::", 32],
	["2001:db8::", 32],
	["2002::", 16],
	["fc00::", 7],
	["fe80::", 10],
	["fec0::", 10],
	["ff00::", 8],
];

const nonPublic = new BlockList();
for (const [network, prefix] of NON_PUBLIC_V4) {
	nonPublic.addSubnet(network, prefix, "ipv4");
}
for (const [network, prefix] of NON_PUBLIC_V6) {
	nonPublic.addSubnet(network, prefix, "ipv6");
}

export const isPublicAddress = (address: string): boolean => {
	const family = isIP(address);
	if (family === 0) return false;
	return !nonPublic.check(address, family === 4 ? "ipv4" : "ipv6");
};

// Checked at connect time, on the addresses the socket will actually use, so
// a signer name that resolves (or later rebinds) to an internal address is
// refused. Every record must be public: a name answering with one public and
// one private address could otherwise land on the private one.
export const publicOnlyLookup: LookupFunction = (
	hostname,
	options,
	callback,
) => {
	dnsLookup(
		hostname,
		{ ...options, all: true },
		(err: NodeJS.ErrnoException | null, addresses: LookupAddress[]) => {
			if (err) return callback(err, "", 0);
			const blocked = addresses.find((a) => !isPublicAddress(a.address));
			const first = addresses[0];
			if (blocked || !first) {
				const refused: NodeJS.ErrnoException = new Error(
					`signer host ${hostname} resolves to a non-public address`,
				);
				refused.code = "ENOTPUBLIC";
				return callback(refused, "", 0);
			}
			if (options.all) return callback(null, addresses);
			callback(null, first.address, first.family);
		},
	);
};

const toHeaders = (raw: Record<string, string | string[] | undefined>) => {
	const headers = new Headers();
	for (const [name, value] of Object.entries(raw)) {
		if (value === undefined) continue;
		for (const v of Array.isArray(value) ? value : [value]) {
			headers.append(name, v);
		}
	}
	return headers;
};

// Redirects are not followed: a 3xx comes back as a non-ok response.
export const publicOnlyFetch: JwksFetch = (url, init) =>
	new Promise<Response>((resolve, reject) => {
		const request = httpsGet(
			url,
			{ lookup: publicOnlyLookup, signal: init?.signal ?? undefined },
			(res) => {
				const status = res.statusCode ?? 0;
				const nullBody = status === 204 || status === 205 || status === 304;
				if (nullBody) res.resume();
				try {
					resolve(
						new Response(
							nullBody
								? null
								: (Readable.toWeb(res) as ReadableStream<Uint8Array>),
							{ status, headers: toHeaders(res.headers) },
						),
					);
				} catch (err) {
					res.destroy();
					reject(err);
				}
			},
		);
		request.on("error", reject);
	});
