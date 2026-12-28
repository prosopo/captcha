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

import { type Socket as UdpSocket, createSocket } from "node:dgram";
import type * as Dns from "node:dns";
import {
	type AddressInfo,
	type Server,
	type Socket,
	createServer,
} from "node:net";
import type * as Util from "@prosopo/util";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const lookupTarget: { address: string | undefined } = { address: undefined };

vi.mock("node:dns", async (importOriginal: () => Promise<typeof Dns>) => {
	const original = await importOriginal();
	const lookup = ((
		_hostname: string,
		options: Dns.LookupOptions,
		callback: (
			err: NodeJS.ErrnoException | null,
			address: string | Dns.LookupAddress[],
			family?: number,
		) => void,
	): void => {
		const address = lookupTarget.address;
		if (address === undefined) return;
		if (options.all) callback(null, [{ address, family: 4 }]);
		else callback(null, address, 4);
	}) as unknown as typeof Dns.lookup;
	return { ...original, lookup };
});

// The drip server listens on loopback, which the public-only guard refuses.
vi.mock(
	"@prosopo/util",
	async (importOriginal: () => Promise<typeof Util>) => ({
		...(await importOriginal()),
		isReservedIPAddress: (): boolean => false,
	}),
);

const { checkForRedirect, runDnsChecks } = await import(
	"../../../utils/dns.js"
);

describe("dns check deadlines", () => {
	let silentDnsServer: UdpSocket;
	let silentDnsAddress: string;
	let dripServer: Server;
	let dripPort: number;
	const dripTimers: NodeJS.Timeout[] = [];

	beforeAll(async () => {
		silentDnsServer = createSocket("udp4");
		await new Promise<void>((resolve) =>
			silentDnsServer.bind(0, "127.0.0.1", () => resolve()),
		);
		const { port } = silentDnsServer.address() as AddressInfo;
		silentDnsAddress = `127.0.0.1:${port}`;

		// Starts a TLS record that claims 16 KiB, then sends one byte at a time,
		// so the socket is never idle and the handshake never completes.
		dripServer = createServer((socket: Socket) => {
			socket.on("error", () => undefined);
			socket.write(Buffer.from([0x16, 0x03, 0x03, 0x40, 0x00]));
			dripTimers.push(setInterval(() => socket.write(Buffer.from([0])), 50));
		});
		await new Promise<void>((resolve) =>
			dripServer.listen(0, "127.0.0.1", () => resolve()),
		);
		dripPort = (dripServer.address() as AddressInfo).port;
	});

	afterAll(() => {
		silentDnsServer.close();
		for (const timer of dripTimers) clearInterval(timer);
		dripServer.close();
	});

	it("gives up on a server that never completes the handshake", async () => {
		lookupTarget.address = "127.0.0.1";
		const started = Date.now();
		const result = await checkForRedirect(`https://drip.test:${dripPort}`, 300);
		lookupTarget.address = undefined;
		expect(result).toEqual({ timeout: true });
		expect(Date.now() - started).toBeLessThan(1500);
	});

	it("gives up on a request whose lookup never answers", async () => {
		const started = Date.now();
		const result = await checkForRedirect("https://example.com", 200);
		expect(result).toEqual({ timeout: true });
		expect(Date.now() - started).toBeLessThan(1000);
	});

	it("finishes every check by the deadline when DNS never answers", async () => {
		const started = Date.now();
		const result = await runDnsChecks("example.com", {
			dnsServers: [silentDnsAddress],
			deadlineMs: 300,
		});
		expect(result).toEqual({
			cnameResult: null,
			mxRecordResult: null,
			redirectResult: { timeout: true },
		});
		expect(Date.now() - started).toBeLessThan(1000);
	});
});
