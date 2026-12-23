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

// Writes webrtc-vectors.json: parseCandidate over ICE lines, and evaluateWebRtc over reports,
// request addresses and stun-probe sidecars that answer from a table keyed by the request bytes
// (or answer badly, slowly, or not at all), with an ipapi stand-in for the leaked address. Each
// scenario records the requests the TS sent the sidecar and the signal it made.
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { type Server, type Socket, createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { getLogger } from "@prosopo/logger";
import type { IPInfoResponse, WebRtcProbeReport } from "@prosopo/types";
import type { IIpInfoService } from "@prosopo/types-env";
import { evaluateWebRtc, parseCandidate } from "../../src/api/captcha/getFrictionlessCaptchaChallenge/webrtcSignal.js";
import { encodeLookupRequest } from "../../src/services/stunProbe.js";

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

const logger = getLogger("error", "generate-webrtc");

const lines = [
	"candidate:1 1 udp 2122260223 192.168.1.4 54400 typ host generation 0",
	"a=candidate:2 1 UDP 1686052607 82.45.237.60 49637 typ srflx raddr 192.168.1.4 rport 54400",
	"candidate:3 1 tcp 1518280447 192.168.1.4 9 typ host tcptype active",
	"candidate:4 1 udp 2122260223 abcd-1234.local 54400 typ host",
	"candidate:5 1 udp 1686052607 [2001:db8:1:2::99] 50000 typ srflx",
	"candidate:6 1 udp 1 1.2.3.4 65536 typ srflx",
	"candidate:7 1 udp 1 1.2.3.4 -1 typ srflx",
	"candidate:8 1 udp 1 1.2.3.4 1.5 typ srflx",
	"candidate:9 1 udp 1 1.2.3.4 0x10 typ srflx",
	"candidate:10 1 udp 1 1.2.3.4  typ srflx",
	"candidate:11 1 udp 1 1.2.3.4 80 type srflx",
	"candidate:12 1 udp 1 1.2.3.4 80 typ",
	"",
	"   ",
	"candidate:13\t1\tudp\t1\t5.6.7.8\t80\ttyp\trelay",
	" candidate:14 1 udp 1 5.6.7.8 1e3 typ srflx﻿",
	"candidate:15 1 udp 1 5.6.7.8 +80 typ srflx",
	"candidate:16 1 udp 1 not-an-ip 80 typ srflx",
	"a=a=candidate:17 1 udp 1 5.6.7.8 80 typ srflx",
];

const REAL = "82.45.237.60";
const PROXY = "95.63.194.71";
const V6 = "2001:db8:1:2::99";

const report = (status: string, candidates: string[], gatherMs = 120): WebRtcProbeReport => ({ status, gatherMs, candidates }) as WebRtcProbeReport;
const srflx = (ip: string, port: number, protocol = "udp") => `candidate:1 1 ${protocol} 1686052607 ${ip} ${port} typ srflx raddr 0.0.0.0 rport 0`;
const host = (ip: string) => `candidate:1 1 udp 2122260223 ${ip} 54400 typ host`;

type Sidecar = { mode: "none" } | { mode: "missing" } | { mode: "table"; hits: [string, number][]; reply?: "malformed" | "oversized" | "slow" | "close" | "wrongVersion" | "badCount" };

const ipapi: Record<string, Json> = {
	[REAL]: { isValid: true, asnNumber: 5089, asnOrganization: "Virgin Media", countryCode: "GB", isProxy: false, isVPN: false, isDatacenter: false },
	"2001:db8:9:9::1": { isValid: true, asnNumber: 64500, asnOrganization: "", countryCode: "", isProxy: true, isVPN: true, isDatacenter: true },
	"5.5.5.5": { isValid: false, error: "lookup failed" },
};

const scenarios: { report: WebRtcProbeReport | null; requestIp: string; sidecar: Sidecar; ipapiAvailable: boolean }[] = [];
const statuses = ["gathered", "timeout", "unsupported", "error"];
const reports: WebRtcProbeReport[] = [
	report("gathered", [srflx(REAL, 49637), host("192.168.1.4"), host("abcd.local")]),
	report("gathered", [srflx(REAL, 49637), srflx(REAL, 49637), srflx(REAL, 49638)]),
	report("gathered", [srflx(REAL, 49637, "tcp")]),
	report("gathered", [host("192.168.1.4")]),
	report("gathered", []),
	report("gathered", [srflx(V6, 50000)]),
	report("gathered", [srflx("2001:db8:1:2::1234", 50000)]),
	report("gathered", [srflx("2001:db8:9:9::1", 50000)]),
	report("gathered", [srflx("5.5.5.5", 4000), srflx(REAL, 49637)]),
	report("gathered", [srflx("abcd.local", 4000)]),
	report("timeout", [srflx(REAL, 49637)], 2000),
	report("unsupported", [srflx(REAL, 49637)], 0),
	report("error", [], 0),
	...lines.map((line) => report("gathered", [line])),
];
const sidecars: Sidecar[] = [
	{ mode: "none" },
	{ mode: "missing" },
	{ mode: "table", hits: [] },
	{ mode: "table", hits: [[REAL, 49637], [REAL, 0]] },
	{ mode: "table", hits: [[REAL, 49637]] },
	{ mode: "table", hits: [[PROXY, 0], [REAL, 49637], [V6, 50000], ["2001:db8:1:2::1234", 50000], ["2001:db8:9:9::1", 50000], ["5.5.5.5", 4000], ["5.6.7.8", 1000]] },
	{ mode: "table", hits: [[REAL, 49637]], reply: "malformed" },
	{ mode: "table", hits: [[REAL, 49637]], reply: "oversized" },
	{ mode: "table", hits: [[REAL, 49637]], reply: "slow" },
	{ mode: "table", hits: [[REAL, 49637]], reply: "close" },
	{ mode: "table", hits: [[REAL, 49637]], reply: "wrongVersion" },
	{ mode: "table", hits: [[REAL, 49637]], reply: "badCount" },
];
const requestIps = [REAL, PROXY, `::ffff:${PROXY}`, "2001:db8:1:2::5", "2001:db8:7::5", "not-an-ip"];

scenarios.push({ report: null, requestIp: REAL, sidecar: { mode: "table", hits: [] }, ipapiAvailable: true });
for (const status of statuses) scenarios.push({ report: report(status, [srflx(REAL, 49637)]), requestIp: PROXY, sidecar: { mode: "table", hits: [[REAL, 49637]] }, ipapiAvailable: true });
for (const r of reports) {
	for (const sidecar of sidecars.slice(0, 6)) {
		for (const requestIp of requestIps) scenarios.push({ report: r, requestIp, sidecar, ipapiAvailable: true });
	}
}
for (const sidecar of sidecars.slice(6)) scenarios.push({ report: reports[0] as WebRtcProbeReport, requestIp: PROXY, sidecar, ipapiAvailable: true });
for (const r of reports.slice(0, 9)) scenarios.push({ report: r, requestIp: PROXY, sidecar: sidecars[5] as Sidecar, ipapiAvailable: false });

const hex = (bytes: Buffer): string => bytes.toString("hex");
const frame = (body: string, declared?: number): Buffer => {
	const payload = Buffer.from(body, "utf8");
	const length = Buffer.alloc(4);
	length.writeUInt32BE(declared ?? payload.length);
	return Buffer.concat([length, payload]);
};

const answer = (sidecar: Extract<Sidecar, { mode: "table" }>, request: string, hitKeys: Set<string>): Buffer | "close" | "slow" => {
	const hit = hitKeys.has(request);
	switch (sidecar.reply) {
		case "malformed":
			return frame("{");
		case "oversized":
			return frame("x", 5000);
		case "slow":
			return "slow";
		case "close":
			return "close";
		case "wrongVersion":
			return frame(JSON.stringify({ v: 2, hit: false, reason: "x" }));
		case "badCount":
			return frame(JSON.stringify({ v: 1, hit: true, count: -1, first_ms: 0, last_ms: 0 }));
		default:
			return frame(JSON.stringify(hit ? { v: 1, hit: true, count: 3, first_ms: 10, last_ms: 20 } : { v: 1, hit: false, reason: "not_seen" }));
	}
};

const serve = async (path: string, sidecar: Extract<Sidecar, { mode: "table" }>, received: string[]): Promise<Server> => {
	const hitKeys = new Set(sidecar.hits.map(([ip, port]) => hex(encodeLookupRequest(ip, port))));
	const server = createServer((socket: Socket) => {
		let buffer = Buffer.alloc(0);
		socket.on("data", (chunk: Buffer) => {
			buffer = Buffer.concat([buffer, chunk]);
			while (buffer.length >= 22) {
				const request = hex(buffer.subarray(0, 22));
				buffer = buffer.subarray(22);
				received.push(request);
				const reply = answer(sidecar, request, hitKeys);
				if (reply === "close") socket.destroy();
				else if (reply !== "slow") socket.write(reply);
			}
		});
		socket.on("error", () => {});
	});
	await new Promise<void>((resolve) => server.listen(path, resolve));
	return server;
};

const ipInfoService = (available: boolean): IIpInfoService =>
	({
		isAvailable: () => available,
		lookup: async (ip: string) => (ipapi[ip] ?? { isValid: false, error: "unknown" }) as unknown as IPInfoResponse,
	}) as unknown as IIpInfoService;

const dir = mkdtempSync(join(tmpdir(), "webrtc-"));
const out: Json[] = [];
for (const [index, scenario] of scenarios.entries()) {
	const received: string[] = [];
	const path = join(dir, `probe-${index}.sock`);
	const server = scenario.sidecar.mode === "table" ? await serve(path, scenario.sidecar, received) : undefined;
	let result: Json;
	try {
		const signal = await evaluateWebRtc({
			report: scenario.report ?? undefined,
			requestIp: scenario.requestIp,
			socketPath: scenario.sidecar.mode === "none" ? undefined : path,
			ipInfoService: ipInfoService(scenario.ipapiAvailable),
			logger,
		});
		result = { signal: (signal ?? null) as unknown as Json };
	} catch (err) {
		result = { throws: err instanceof Error ? err.message : String(err) };
	}
	await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));
	out.push({ ...scenario, report: (scenario.report ?? null) as unknown as Json, sidecar: scenario.sidecar as unknown as Json, received, ...(result as { [key: string]: Json }) });
}
rmSync(dir, { recursive: true, force: true });

const candidates: Json[] = lines.map((line): Json => ({ line, candidate: (parseCandidate(line) ?? null) as unknown as Json }));
const file = fileURLToPath(new URL("./webrtc-vectors.json", import.meta.url));
writeFileSync(file, `${JSON.stringify({ ipapi, candidates, scenarios: out }, null, "\t")}\n`);
console.log(`wrote ${candidates.length} candidate lines and ${out.length} scenarios to ${file}`);
