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

import type { Request } from "express";
import { describe, expect, it } from "vitest";
import { adminRateLimitKey } from "../../api/adminJwt.js";
import {
	ipRateLimitKey,
	siteOrIpRateLimitKey,
} from "../../api/verifyRateLimitKey.js";
import { rateLimitIpKey } from "../../util.js";

describe("rateLimitIpKey", () => {
	it("keeps an IPv4 address as it is", () => {
		expect(rateLimitIpKey("203.0.113.7")).toBe("203.0.113.7");
	});

	it("counts an IPv4-mapped IPv6 address as the IPv4 address", () => {
		expect(rateLimitIpKey("::ffff:203.0.113.7")).toBe("203.0.113.7");
	});

	it("puts every address in one IPv6 /64 in the same bucket", () => {
		const first = rateLimitIpKey("2001:db8:1:2:aaaa:bbbb:cccc:dddd");
		const second = rateLimitIpKey("2001:db8:1:2::1");
		expect(first).toBe("2001:db8:1:2::/64");
		expect(second).toBe(first);
	});

	it("keeps different IPv6 /64s apart", () => {
		expect(rateLimitIpKey("2001:db8:1:2::1")).not.toBe(
			rateLimitIpKey("2001:db8:1:3::1"),
		);
	});

	it("treats different spellings of one IPv6 address alike", () => {
		expect(rateLimitIpKey("2001:0DB8:0001:0002:0000:0000:0000:0001")).toBe(
			"2001:db8:1:2::/64",
		);
	});

	it("handles a missing or unparseable address", () => {
		expect(rateLimitIpKey(undefined)).toBe("unknown");
		expect(rateLimitIpKey("")).toBe("unknown");
		expect(rateLimitIpKey("not-an-ip")).toBe("not-an-ip");
	});
});

describe("per-IP rate-limit keys use the /64 for IPv6", () => {
	const v6Request = { ip: "2001:db8:1:2::abcd" } as Request;

	it("in the default key", () => {
		expect(ipRateLimitKey(v6Request)).toBe("2001:db8:1:2::/64");
	});

	it("in the verify key without a proven site key", () => {
		expect(siteOrIpRateLimitKey(undefined, v6Request)).toBe(
			"ip:2001:db8:1:2::/64",
		);
	});

	it("in the admin key without a proven admin token", () => {
		const request = { ...v6Request, headers: {} } as Request;
		expect(adminRateLimitKey(undefined, undefined)(request)).toBe(
			"ip:2001:db8:1:2::/64",
		);
	});
});
