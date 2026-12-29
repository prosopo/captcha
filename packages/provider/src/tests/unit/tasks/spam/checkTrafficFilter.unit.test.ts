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

import {
	CaptchaType,
	type IPInfoResult,
	type ITrafficCategoryException,
	type ITrafficCategoryPolicy,
	type ITrafficFilter,
	TrafficFilterAction,
} from "@prosopo/types";
import { describe, expect, it } from "vitest";
import {
	TRAFFIC_CATEGORIES,
	type TrafficCategory,
	type TrafficCheckResult,
	type TrafficFilterMatch,
	categoryToReason,
	checkTrafficFilter,
	resolveChallengePolicy,
	resolvePadBytes,
} from "../../../../tasks/spam/checkTrafficFilter.js";

const baseInfo = (overrides: Partial<IPInfoResult> = {}): IPInfoResult => ({
	ip: "1.2.3.4",
	isValid: true,
	isVPN: false,
	isTor: false,
	isProxy: false,
	isDatacenter: false,
	isAbuser: false,
	isMobile: false,
	isSatellite: false,
	isCrawler: false,
	...overrides,
});

const block = { action: TrafficFilterAction.Block } as const;

const allBlocked: ITrafficFilter = {
	vpn: block,
	proxy: block,
	tor: block,
	abuser: block,
	abuserScoreThreshold: 0,
	reputationScoreThreshold: 0,
	datacenter: block,
	skipExtrasOnValidDnsPath: false,
	mobile: block,
	satellite: block,
	crawler: block,
};

describe("checkTrafficFilter", () => {
	it("blocks VPN when blockVpn is true", () => {
		const result = checkTrafficFilter({
			ipInfo: baseInfo({ isVPN: true }),
			trafficFilter: allBlocked,
		});
		expect(result).toMatchObject({
			isBlocked: true,
			reason: "API.VPN_BLOCKED",
		});
	});

	it("blocks proxy when blockProxy is true", () => {
		const result = checkTrafficFilter({
			ipInfo: baseInfo({ isProxy: true }),
			trafficFilter: allBlocked,
		});
		expect(result).toMatchObject({
			isBlocked: true,
			reason: "API.PROXY_BLOCKED",
		});
	});

	it("blocks Tor when blockTor is true", () => {
		const result = checkTrafficFilter({
			ipInfo: baseInfo({ isTor: true }),
			trafficFilter: allBlocked,
		});
		expect(result).toMatchObject({
			isBlocked: true,
			reason: "API.TOR_BLOCKED",
		});
	});

	it("blocks an IP whose reputation score meets the threshold", () => {
		const result = checkTrafficFilter({
			ipInfo: baseInfo({ reputationScore: 0.9 }),
			trafficFilter: {
				...allBlocked,
				reputationScoreThreshold: 0.9,
			},
		});
		expect(result).toMatchObject({
			isBlocked: true,
			reason: "API.ABUSER_BLOCKED",
		});
	});

	it("allows an IP whose reputation score is below the threshold", () => {
		const result = checkTrafficFilter({
			ipInfo: baseInfo({ reputationScore: 0.89 }),
			trafficFilter: {
				...allBlocked,
				reputationScoreThreshold: 0.9,
			},
		});
		expect(result).toMatchObject({ isBlocked: false });
	});

	it("never puts an IP with no reputation score in the abuser category", () => {
		// No score is not a score of 0, so even a zero threshold does not
		// catch it.
		const result = checkTrafficFilter({
			ipInfo: baseInfo(),
			trafficFilter: {
				...allBlocked,
				reputationScoreThreshold: 0,
			},
		});
		expect(result).toMatchObject({ isBlocked: false });
	});

	it("ignores the isAbuser flag and the abuser scores", () => {
		const result = checkTrafficFilter({
			ipInfo: baseInfo({
				isAbuser: true,
				abuserScore: 1,
				companyAbuserScore: 1,
			}),
			trafficFilter: { ...allBlocked, reputationScoreThreshold: 0 },
		});
		expect(result).toMatchObject({ isBlocked: false });
	});

	it("defaults the reputation threshold when the filter does not set it", () => {
		const { reputationScoreThreshold, ...withoutThreshold } = allBlocked;
		const below = checkTrafficFilter({
			ipInfo: baseInfo({ reputationScore: 0.97 }),
			trafficFilter: withoutThreshold,
		});
		const at = checkTrafficFilter({
			ipInfo: baseInfo({ reputationScore: 0.98 }),
			trafficFilter: withoutThreshold,
		});
		expect(below).toMatchObject({ isBlocked: false });
		expect(at).toMatchObject({
			isBlocked: true,
			reason: "API.ABUSER_BLOCKED",
		});
	});

	it("blocks datacenter when blockDatacenter is true", () => {
		const result = checkTrafficFilter({
			ipInfo: baseInfo({ isDatacenter: true }),
			trafficFilter: allBlocked,
		});
		expect(result).toMatchObject({
			isBlocked: true,
			reason: "API.DATACENTER_BLOCKED",
		});
	});

	it("does not block VPN-on-datacenter IPs when blockDatacenter is on but blockVpn is off", () => {
		// Commercial VPNs run on datacenter IPs. Operators who enabled
		// datacenter blocking but not VPN blocking did not intend to
		// catch VPN end-users.
		const result = checkTrafficFilter({
			ipInfo: baseInfo({ isDatacenter: true, isVPN: true }),
			trafficFilter: { ...allBlocked, vpn: undefined },
		});
		expect(result).toMatchObject({ isBlocked: false });
	});

	it("does not block proxy-on-datacenter IPs when blockDatacenter is on but blockProxy is off", () => {
		const result = checkTrafficFilter({
			ipInfo: baseInfo({ isDatacenter: true, isProxy: true }),
			trafficFilter: { ...allBlocked, proxy: undefined },
		});
		expect(result).toMatchObject({ isBlocked: false });
	});

	it("does not block Tor-on-datacenter IPs when blockDatacenter is on but blockTor is off", () => {
		const result = checkTrafficFilter({
			ipInfo: baseInfo({ isDatacenter: true, isTor: true }),
			trafficFilter: { ...allBlocked, tor: undefined },
		});
		expect(result).toMatchObject({ isBlocked: false });
	});

	it("blocks crawler-on-datacenter IPs as datacenter even when crawler policy is off", () => {
		// Under per-IP precedence, datacenter outranks crawler. An IP flagged
		// as both is acted on by the datacenter policy; the operator's
		// crawler policy is not consulted.
		const result = checkTrafficFilter({
			ipInfo: baseInfo({ isDatacenter: true, isCrawler: true }),
			trafficFilter: { ...allBlocked, crawler: undefined },
		});
		expect(result).toMatchObject({
			isBlocked: true,
			reason: "API.DATACENTER_BLOCKED",
		});
	});

	it("still blocks raw datacenter (non-VPN) IPs when blockDatacenter is on and blockVpn is off", () => {
		const result = checkTrafficFilter({
			ipInfo: baseInfo({ isDatacenter: true, isVPN: false }),
			trafficFilter: { ...allBlocked, vpn: undefined },
		});
		expect(result).toMatchObject({
			isBlocked: true,
			reason: "API.DATACENTER_BLOCKED",
		});
	});

	it("blocks VPN-on-datacenter IPs as VPN when both filters are enabled", () => {
		// VPN outranks datacenter in the per-IP precedence chain, so an IP
		// carrying both flags is acted on as VPN and the reason is VPN_BLOCKED.
		const result = checkTrafficFilter({
			ipInfo: baseInfo({ isDatacenter: true, isVPN: true }),
			trafficFilter: allBlocked,
		});
		expect(result).toMatchObject({
			isBlocked: true,
			reason: "API.VPN_BLOCKED",
		});
	});

	it("blocks mobile when blockMobile is true", () => {
		const result = checkTrafficFilter({
			ipInfo: baseInfo({ isMobile: true }),
			trafficFilter: allBlocked,
		});
		expect(result).toMatchObject({
			isBlocked: true,
			reason: "API.MOBILE_BLOCKED",
		});
	});

	it("blocks satellite when blockSatellite is true", () => {
		const result = checkTrafficFilter({
			ipInfo: baseInfo({ isSatellite: true }),
			trafficFilter: allBlocked,
		});
		expect(result).toMatchObject({
			isBlocked: true,
			reason: "API.SATELLITE_BLOCKED",
		});
	});

	it("blocks crawler when blockCrawler is true", () => {
		const result = checkTrafficFilter({
			ipInfo: baseInfo({ isCrawler: true }),
			trafficFilter: allBlocked,
		});
		expect(result).toMatchObject({
			isBlocked: true,
			reason: "API.CRAWLER_BLOCKED",
		});
	});

	it("allows traffic when all filters are disabled", () => {
		const result = checkTrafficFilter({
			ipInfo: baseInfo({ isVPN: true }),
			trafficFilter: {
				vpn: undefined,
				proxy: undefined,
				tor: undefined,
				abuser: undefined,
				datacenter: undefined,
				mobile: undefined,
				satellite: undefined,
				crawler: undefined,
			},
		});
		expect(result).toMatchObject({ isBlocked: false });
	});

	it("allows residential IPs through", () => {
		const result = checkTrafficFilter({
			ipInfo: baseInfo(),
			trafficFilter: allBlocked,
		});
		expect(result).toMatchObject({ isBlocked: false });
	});

	it("allows through if IP info is missing entirely", () => {
		// `req.ipInfo` is optional — a missing payload (sidecar
		// outage, middleware error) must fall back to allowing the
		// request, not blocking it.
		const result = checkTrafficFilter({ trafficFilter: allBlocked });
		expect(result).toMatchObject({ isBlocked: false });
	});

	it("allows through if IP info is invalid", () => {
		const result = checkTrafficFilter({
			ipInfo: { isValid: false, error: "lookup failed", ip: "1.2.3.4" },
			trafficFilter: allBlocked,
		});
		expect(result).toMatchObject({ isBlocked: false });
	});

	describe("extraIpInfos", () => {
		const cleanPrimary = baseInfo({ ip: "192.0.2.1" });

		it("blocks when an extra IP is a datacenter", () => {
			const result = checkTrafficFilter({
				ipInfo: cleanPrimary,
				trafficFilter: allBlocked,
				extraIpInfos: [baseInfo({ ip: "198.51.100.10", isDatacenter: true })],
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.DATACENTER_BLOCKED",
			});
		});

		it("blocks when an extra IP meets the reputation score threshold", () => {
			const result = checkTrafficFilter({
				ipInfo: cleanPrimary,
				trafficFilter: { ...allBlocked, reputationScoreThreshold: 0.8 },
				extraIpInfos: [
					baseInfo({
						ip: "203.0.113.10",
						reputationScore: 0.95,
					}),
				],
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.ABUSER_BLOCKED",
			});
		});

		it("applies VPN-datacenter suppression to extra IPs when blockVpn is off", () => {
			const noVpnBlock: ITrafficFilter = { ...allBlocked, vpn: undefined };
			const result = checkTrafficFilter({
				ipInfo: cleanPrimary,
				trafficFilter: noVpnBlock,
				extraIpInfos: [
					baseInfo({
						ip: "198.51.100.10",
						isVPN: true,
						isDatacenter: true,
					}),
				],
			});
			expect(result).toMatchObject({ isBlocked: false });
		});

		it("still blocks a datacenter extra that is not a VPN when blockVpn is off", () => {
			const noVpnBlock: ITrafficFilter = { ...allBlocked, vpn: undefined };
			const result = checkTrafficFilter({
				ipInfo: cleanPrimary,
				trafficFilter: noVpnBlock,
				extraIpInfos: [
					baseInfo({
						ip: "198.51.100.10",
						isVPN: false,
						isDatacenter: true,
					}),
				],
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.DATACENTER_BLOCKED",
			});
		});

		it("does apply VPN-datacenter suppression to the primary IP", () => {
			const noVpnBlock: ITrafficFilter = { ...allBlocked, vpn: undefined };
			const result = checkTrafficFilter({
				ipInfo: baseInfo({ isVPN: true, isDatacenter: true }),
				trafficFilter: noVpnBlock,
			});
			expect(result).toMatchObject({ isBlocked: false });
		});

		it("allows through when extra IPs are clean", () => {
			const result = checkTrafficFilter({
				ipInfo: cleanPrimary,
				trafficFilter: allBlocked,
				extraIpInfos: [
					baseInfo({ ip: "8.8.8.8" }),
					baseInfo({ ip: "1.1.1.1" }),
				],
			});
			expect(result).toMatchObject({ isBlocked: false });
		});

		it("ignores undefined / invalid entries in the extras list", () => {
			const result = checkTrafficFilter({
				ipInfo: cleanPrimary,
				trafficFilter: allBlocked,
				extraIpInfos: [
					undefined,
					{ isValid: false, error: "lookup failed", ip: "1.2.3.4" },
					baseInfo({ ip: "198.51.100.10", isDatacenter: true }),
				],
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.DATACENTER_BLOCKED",
			});
		});

		it("primary block takes precedence over extra block", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({ isTor: true }),
				trafficFilter: allBlocked,
				extraIpInfos: [baseInfo({ ip: "198.51.100.10", isDatacenter: true })],
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.TOR_BLOCKED",
			});
		});

		it("does not check the crawler flag on extra IPs even when blockCrawler is on", () => {
			const result = checkTrafficFilter({
				ipInfo: cleanPrimary,
				trafficFilter: allBlocked,
				extraIpInfos: [baseInfo({ ip: "8.8.8.8", isCrawler: true })],
			});
			expect(result).toMatchObject({ isBlocked: false });
		});

		it("still blocks the crawler flag on the primary IP when an extra is present", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({ isCrawler: true }),
				trafficFilter: allBlocked,
				extraIpInfos: [baseInfo({ ip: "8.8.8.8" })],
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.CRAWLER_BLOCKED",
			});
		});

		it("applies proxy-datacenter suppression to extra IPs when blockProxy is off", () => {
			const noProxyBlock: ITrafficFilter = { ...allBlocked, proxy: undefined };
			const result = checkTrafficFilter({
				ipInfo: cleanPrimary,
				trafficFilter: noProxyBlock,
				extraIpInfos: [
					baseInfo({
						ip: "198.51.100.10",
						isProxy: true,
						isDatacenter: true,
					}),
				],
			});
			expect(result).toMatchObject({ isBlocked: false });
		});

		it("applies Tor-datacenter suppression to extra IPs when blockTor is off", () => {
			const noTorBlock: ITrafficFilter = { ...allBlocked, tor: undefined };
			const result = checkTrafficFilter({
				ipInfo: cleanPrimary,
				trafficFilter: noTorBlock,
				extraIpInfos: [
					baseInfo({
						ip: "198.51.100.10",
						isTor: true,
						isDatacenter: true,
					}),
				],
			});
			expect(result).toMatchObject({ isBlocked: false });
		});

		it("blocks crawler-on-datacenter extras as datacenter even when crawler policy is off", () => {
			// Same precedence rule for extras: datacenter outranks crawler,
			// so the datacenter policy fires regardless of crawler policy.
			const noCrawlerBlock: ITrafficFilter = {
				...allBlocked,
				crawler: undefined,
			};
			const result = checkTrafficFilter({
				ipInfo: cleanPrimary,
				trafficFilter: noCrawlerBlock,
				extraIpInfos: [
					baseInfo({
						ip: "198.51.100.10",
						isCrawler: true,
						isDatacenter: true,
					}),
				],
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.DATACENTER_BLOCKED",
			});
		});
	});

	describe("datacenterNameAllowlist", () => {
		it("suppresses datacenter block when name matches the allowlist", () => {
			// iCloud Private Relay exits from datacenter IPs but the users
			// behind them are real humans, so an operator can allowlist the
			// datacenter name reported by upstream and still keep the rest
			// of the datacenter block on.
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					isDatacenter: true,
					datacenterName: "iCloud Private Relay",
				}),
				trafficFilter: {
					...allBlocked,
					datacenterNameAllowlist: ["iCloud Private Relay"],
				},
			});
			expect(result).toMatchObject({ isBlocked: false });
		});

		it("matches the allowlist case-insensitively and ignores whitespace", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					isDatacenter: true,
					datacenterName: "  iCloud Private Relay  ",
				}),
				trafficFilter: {
					...allBlocked,
					datacenterNameAllowlist: ["icloud private relay"],
				},
			});
			expect(result).toMatchObject({ isBlocked: false });
		});

		it("matches the allowlist regardless of punctuation and spacing", () => {
			// Upstream reports the same provider with different punctuation
			// on different ranges, so an entry copied from one IP must still
			// cover the others.
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					isDatacenter: true,
					datacenterName: "GMO Internet , Inc.",
				}),
				trafficFilter: {
					...allBlocked,
					datacenterNameAllowlist: ["GMO Internet,Inc."],
				},
			});
			expect(result).toMatchObject({ isBlocked: false });
		});

		it("matches the allowlist across accents and full-width characters", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					isDatacenter: true,
					datacenterName: "Ｔéléhost　Ｓ.Ａ.",
				}),
				trafficFilter: {
					...allBlocked,
					datacenterNameAllowlist: ["Telehost SA"],
				},
			});
			expect(result).toMatchObject({ isBlocked: false });
		});

		it("still blocks datacenter IPs whose name does not match", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({ isDatacenter: true, datacenterName: "Amazon AWS" }),
				trafficFilter: {
					...allBlocked,
					datacenterNameAllowlist: ["iCloud Private Relay"],
				},
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.DATACENTER_BLOCKED",
			});
		});

		it("still blocks datacenter IPs that report no datacenter name", () => {
			// Operators can only opt traffic out by name. A missing name
			// must keep behaving like before the allowlist existed.
			const result = checkTrafficFilter({
				ipInfo: baseInfo({ isDatacenter: true }),
				trafficFilter: {
					...allBlocked,
					datacenterNameAllowlist: ["iCloud Private Relay"],
				},
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.DATACENTER_BLOCKED",
			});
		});

		it("preserves the legacy behavior when the allowlist is missing or empty", () => {
			const missing = checkTrafficFilter({
				ipInfo: baseInfo({
					isDatacenter: true,
					datacenterName: "Amazon AWS",
				}),
				trafficFilter: allBlocked,
			});
			expect(missing).toMatchObject({
				isBlocked: true,
				reason: "API.DATACENTER_BLOCKED",
			});

			const empty = checkTrafficFilter({
				ipInfo: baseInfo({
					isDatacenter: true,
					datacenterName: "Amazon AWS",
				}),
				trafficFilter: { ...allBlocked, datacenterNameAllowlist: [] },
			});
			expect(empty).toMatchObject({
				isBlocked: true,
				reason: "API.DATACENTER_BLOCKED",
			});
		});

		it("does not suppress non-datacenter blocks for the same IP", () => {
			// Allowlist must not become a backdoor: a VPN or Tor exit that
			// also reports an allowlisted datacenter name should still
			// trip whichever earlier rule fires first.
			const torResult = checkTrafficFilter({
				ipInfo: baseInfo({
					isTor: true,
					isDatacenter: true,
					datacenterName: "Example CDN",
				}),
				trafficFilter: {
					...allBlocked,
					datacenterNameAllowlist: ["Example CDN"],
				},
			});
			expect(torResult).toMatchObject({
				isBlocked: true,
				reason: "API.TOR_BLOCKED",
			});

			const vpnResult = checkTrafficFilter({
				ipInfo: baseInfo({
					isVPN: true,
					isDatacenter: true,
					datacenterName: "Example CDN",
				}),
				trafficFilter: {
					...allBlocked,
					datacenterNameAllowlist: ["Example CDN"],
				},
			});
			expect(vpnResult).toMatchObject({
				isBlocked: true,
				reason: "API.VPN_BLOCKED",
			});
		});

		it("applies the allowlist to extra IPs as well", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({ ip: "192.0.2.1" }),
				trafficFilter: {
					...allBlocked,
					datacenterNameAllowlist: ["iCloud Private Relay"],
				},
				extraIpInfos: [
					baseInfo({
						ip: "198.51.100.10",
						isDatacenter: true,
						datacenterName: "iCloud Private Relay",
					}),
				],
			});
			expect(result).toMatchObject({ isBlocked: false });
		});

		it("matches the allowlist against providerName when datacenterName is absent", () => {
			// Upstream often sets is_datacenter without setting
			// datacenter.datacenter; company.name (providerName) is the
			// next-best fallback.
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					isDatacenter: true,
					providerName: "iCloud Private Relay",
				}),
				trafficFilter: {
					...allBlocked,
					datacenterNameAllowlist: ["iCloud Private Relay"],
				},
			});
			expect(result).toMatchObject({ isBlocked: false });
		});

		it("matches the allowlist against asnOrganization when neither datacenterName nor providerName carries the operator", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					isDatacenter: true,
					asnOrganization: "Cloudflare, Inc.",
				}),
				trafficFilter: {
					...allBlocked,
					datacenterNameAllowlist: ["Cloudflare, Inc."],
				},
			});
			expect(result).toMatchObject({ isBlocked: false });
		});

		it("still blocks datacenter IPs that carry none of the three name fields", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({ isDatacenter: true }),
				trafficFilter: {
					...allBlocked,
					datacenterNameAllowlist: ["iCloud Private Relay"],
				},
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.DATACENTER_BLOCKED",
			});
		});
	});

	describe("providerType ISP suppression", () => {
		it("does not block datacenter IPs whose providerType is 'isp'", () => {
			// Consumer ISPs (e.g. Afrihost, Comcast) are sometimes flagged
			// is_datacenter=true by upstream but their eyeball ranges carry
			// real end-users.
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					isDatacenter: true,
					providerType: "isp",
					providerName: "afrihost.co.za",
					asnOrganization: "AFRIHOST SP (PTY) LTD",
				}),
				trafficFilter: allBlocked,
			});
			expect(result).toMatchObject({ isBlocked: false });
		});

		it("still blocks datacenter IPs when providerType is 'hosting'", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({ isDatacenter: true, providerType: "hosting" }),
				trafficFilter: allBlocked,
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.DATACENTER_BLOCKED",
			});
		});

		it("still blocks datacenter IPs when providerType is missing", () => {
			// Preserves the pre-fix behavior for upstream responses that
			// don't carry providerType at all.
			const result = checkTrafficFilter({
				ipInfo: baseInfo({ isDatacenter: true }),
				trafficFilter: allBlocked,
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.DATACENTER_BLOCKED",
			});
		});

		it("does not let ISP classification bypass earlier rules", () => {
			// The ISP suppression only affects the datacenter rule. A Tor
			// exit or VPN that also reports providerType='isp' must still
			// trip whichever earlier rule fires first.
			const torResult = checkTrafficFilter({
				ipInfo: baseInfo({
					isTor: true,
					isDatacenter: true,
					providerType: "isp",
				}),
				trafficFilter: allBlocked,
			});
			expect(torResult).toMatchObject({
				isBlocked: true,
				reason: "API.TOR_BLOCKED",
			});

			const vpnResult = checkTrafficFilter({
				ipInfo: baseInfo({
					isVPN: true,
					isDatacenter: true,
					providerType: "isp",
				}),
				trafficFilter: allBlocked,
			});
			expect(vpnResult).toMatchObject({
				isBlocked: true,
				reason: "API.VPN_BLOCKED",
			});
		});

		it("applies ISP suppression to extra IPs as well", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({ ip: "192.0.2.1" }),
				trafficFilter: allBlocked,
				extraIpInfos: [
					baseInfo({
						ip: "198.51.100.10",
						isDatacenter: true,
						providerType: "isp",
					}),
				],
			});
			expect(result).toMatchObject({ isBlocked: false });
		});
	});

	describe("iCloud Private Relay", () => {
		it.each([
			["datacenterName", { datacenterName: "iCloud Private Relay" }],
			["providerName", { providerName: "iCloud Private Relay" }],
		])(
			"passes the datacenter rule with no allowlist configured (%s)",
			(_, name) => {
				const result = checkTrafficFilter({
					ipInfo: baseInfo({ isDatacenter: true, ...name }),
					trafficFilter: allBlocked,
				});
				expect(result).toEqual({ isBlocked: false, matches: [] });
			},
		);

		it("is not challenged when the datacenter rule challenges", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					isDatacenter: true,
					datacenterName: "iCloud Private Relay",
				}),
				trafficFilter: {
					datacenter: {
						action: TrafficFilterAction.Challenge,
						captchaType: CaptchaType.image,
					},
				},
			});
			expect(result.matches).toEqual([]);
		});

		it("is blocked when the operator names it in the denylist", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					isDatacenter: true,
					datacenterName: "iCloud Private Relay",
				}),
				trafficFilter: {
					...allBlocked,
					datacenterNameDenylist: ["icloud private relay"],
				},
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.DATACENTER_BLOCKED",
			});
		});

		it.each([
			["every category blocked", allBlocked],
			["only the submit-time default abuser rule", { abuser: block }],
		])("is not checked against the abuser rule (%s)", (_, filter) => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					isDatacenter: true,
					reputationScore: 0.003,
					datacenterName: "iCloud Private Relay",
				}),
				trafficFilter: { ...filter, reputationScoreThreshold: 0 },
			});
			expect(result).toEqual({ isBlocked: false, matches: [] });
		});

		it("does not let a relay name on an IP without the datacenter flag skip the abuser rule", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					reputationScore: 1,
					providerName: "iCloud Private Relay",
				}),
				trafficFilter: allBlocked,
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.ABUSER_BLOCKED",
			});
		});

		it.each([
			["VPN", { isVPN: true }],
			["proxy", { isProxy: true }],
			["VPN and proxy", { isVPN: true, isProxy: true }],
		])("is not blocked when the vendor also flags it %s", (_, flags) => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					isDatacenter: true,
					datacenterName: "iCloud Private Relay",
					...flags,
				}),
				trafficFilter: allBlocked,
			});
			expect(result).toEqual({ isBlocked: false, matches: [] });
		});

		it("is still blocked by the Tor flag", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					isDatacenter: true,
					isTor: true,
					datacenterName: "iCloud Private Relay",
				}),
				trafficFilter: allBlocked,
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.TOR_BLOCKED",
			});
		});

		it("is blocked as datacenter, not VPN, when only the datacenter denylist names it", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					isDatacenter: true,
					isVPN: true,
					datacenterName: "iCloud Private Relay",
				}),
				trafficFilter: {
					...allBlocked,
					datacenterNameDenylist: ["iCloud Private Relay"],
				},
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.DATACENTER_BLOCKED",
			});
		});

		it("does not let a relay name on a VPN IP without the datacenter flag skip the VPN rule", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({ isVPN: true, providerName: "iCloud Private Relay" }),
				trafficFilter: allBlocked,
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.VPN_BLOCKED",
			});
		});
	});

	describe("datacenterNameDenylist", () => {
		it("blocks datacenter IPs whose name matches the denylist even when providerType is 'isp'", () => {
			// IP-leasing platforms lease ranges from carrier ASNs; upstream
			// reports providerType='isp' (accurate for the ASN) but the
			// exiting traffic is proxy-pool. Operators opt these back into
			// the datacenter block by name.
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					isDatacenter: true,
					providerType: "isp",
					datacenterName: "proxy-lease-provider",
				}),
				trafficFilter: {
					...allBlocked,
					datacenterNameDenylist: ["proxy-lease-provider"],
				},
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.DATACENTER_BLOCKED",
			});
		});

		it("matches the denylist case-insensitively and ignores whitespace", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					isDatacenter: true,
					providerType: "isp",
					datacenterName: "  Proxy-Lease-Provider  ",
				}),
				trafficFilter: {
					...allBlocked,
					datacenterNameDenylist: ["proxy-lease-provider"],
				},
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.DATACENTER_BLOCKED",
			});
		});

		it("matches the denylist regardless of punctuation and spacing", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					isDatacenter: true,
					providerType: "isp",
					datacenterName: "Proxy Lease Provider, LLC",
				}),
				trafficFilter: {
					...allBlocked,
					datacenterNameDenylist: ["proxy-lease-provider llc"],
				},
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.DATACENTER_BLOCKED",
			});
		});

		it("matches the denylist against providerName when datacenterName is absent", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					isDatacenter: true,
					providerType: "isp",
					providerName: "proxy-lease-provider",
				}),
				trafficFilter: {
					...allBlocked,
					datacenterNameDenylist: ["proxy-lease-provider"],
				},
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.DATACENTER_BLOCKED",
			});
		});

		it("matches the denylist against asnOrganization when neither datacenterName nor providerName carries the operator", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					isDatacenter: true,
					providerType: "isp",
					asnOrganization: "Proxy Lease Ltd",
				}),
				trafficFilter: {
					...allBlocked,
					datacenterNameDenylist: ["Proxy Lease Ltd"],
				},
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.DATACENTER_BLOCKED",
			});
		});

		it("denylist takes precedence over the allowlist when both list the same name", () => {
			// Contradictory config: explicit denylist wins so operators can
			// tighten a shared allowlist entry for one specific provider.
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					isDatacenter: true,
					datacenterName: "shared-name",
				}),
				trafficFilter: {
					...allBlocked,
					datacenterNameAllowlist: ["shared-name"],
					datacenterNameDenylist: ["shared-name"],
				},
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.DATACENTER_BLOCKED",
			});
		});

		it("does not block a non-datacenter IP even when its name matches the denylist", () => {
			// Denylist only takes effect within the datacenter rule scope;
			// it does not turn every mention into a block.
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					isDatacenter: false,
					datacenterName: "proxy-lease-provider",
				}),
				trafficFilter: {
					...allBlocked,
					datacenterNameDenylist: ["proxy-lease-provider"],
				},
			});
			expect(result).toMatchObject({ isBlocked: false });
		});

		it("does not fire when blockDatacenter is off", () => {
			// Operators who don't want any datacenter block get none, even
			// with a denylist populated. Populated but inert.
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					isDatacenter: true,
					providerType: "isp",
					datacenterName: "proxy-lease-provider",
				}),
				trafficFilter: {
					...allBlocked,
					datacenter: undefined,
					datacenterNameDenylist: ["proxy-lease-provider"],
				},
			});
			expect(result).toMatchObject({ isBlocked: false });
		});

		it("preserves legacy behaviour when denylist is missing or empty", () => {
			// ISP suppression continues to fire; a missing / empty denylist
			// must not change the existing datacenter-rule outcome.
			const missing = checkTrafficFilter({
				ipInfo: baseInfo({
					isDatacenter: true,
					providerType: "isp",
					datacenterName: "some-isp",
				}),
				trafficFilter: allBlocked,
			});
			expect(missing).toMatchObject({ isBlocked: false });

			const empty = checkTrafficFilter({
				ipInfo: baseInfo({
					isDatacenter: true,
					providerType: "isp",
					datacenterName: "some-isp",
				}),
				trafficFilter: { ...allBlocked, datacenterNameDenylist: [] },
			});
			expect(empty).toMatchObject({ isBlocked: false });
		});

		it("still lets earlier category rules fire before the datacenter check", () => {
			// A Tor exit whose name is on the denylist still trips TOR_BLOCKED
			// first — denylist scope is the datacenter rule only.
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					isTor: true,
					isDatacenter: true,
					providerType: "isp",
					datacenterName: "proxy-lease-provider",
				}),
				trafficFilter: {
					...allBlocked,
					datacenterNameDenylist: ["proxy-lease-provider"],
				},
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.TOR_BLOCKED",
			});
		});

		it("applies the denylist to extra IPs as well", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({ ip: "192.0.2.1" }),
				trafficFilter: {
					...allBlocked,
					datacenterNameDenylist: ["proxy-lease-provider"],
				},
				extraIpInfos: [
					baseInfo({
						ip: "198.51.100.10",
						isDatacenter: true,
						providerType: "isp",
						datacenterName: "proxy-lease-provider",
					}),
				],
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.DATACENTER_BLOCKED",
			});
		});
	});

	describe("name lists on every category", () => {
		const FLAG: Record<TrafficCategory, Partial<IPInfoResult>> = {
			tor: { isTor: true },
			vpn: { isVPN: true },
			proxy: { isProxy: true },
			datacenter: { isDatacenter: true },
			abuser: { reputationScore: 0.99 },
			crawler: { isCrawler: true },
			satellite: { isSatellite: true },
			mobile: { isMobile: true },
		};
		const named = (category: TrafficCategory): IPInfoResult =>
			baseInfo({ ...FLAG[category], providerName: "Example Co" });
		const relay = (category: TrafficCategory): IPInfoResult =>
			baseInfo({
				...FLAG[category],
				isDatacenter: true,
				datacenterName: "iCloud Private Relay",
			});
		const blockedAs = (category: TrafficCategory) => ({
			isBlocked: true,
			reason: categoryToReason(category),
		});

		it.each(TRAFFIC_CATEGORIES)(
			"%s: blocks a flagged IP with no lists set",
			(category: TrafficCategory) => {
				expect(
					checkTrafficFilter({
						ipInfo: named(category),
						trafficFilter: { [category]: block },
					}),
				).toMatchObject(blockedAs(category));
			},
		);

		it.each(TRAFFIC_CATEGORIES)(
			"%s: nameAllowlist lets a matching IP through",
			(category: TrafficCategory) => {
				const result = checkTrafficFilter({
					ipInfo: named(category),
					trafficFilter: {
						[category]: { ...block, nameAllowlist: ["  example co "] },
					},
				});
				expect(result).toEqual({ isBlocked: false, matches: [] });
			},
		);

		it.each(TRAFFIC_CATEGORIES.filter((c) => c !== "mobile"))(
			"%s: an allowlisted IP falls through to its next flag",
			(category: TrafficCategory) => {
				const result = checkTrafficFilter({
					ipInfo: baseInfo({
						...FLAG[category],
						isMobile: true,
						providerName: "Example Co",
					}),
					trafficFilter: {
						[category]: { ...block, nameAllowlist: ["Example Co"] },
						mobile: block,
					},
				});
				expect(result).toMatchObject(blockedAs("mobile"));
			},
		);

		it.each(TRAFFIC_CATEGORIES)(
			"%s: another category's allowlist does not apply",
			(category: TrafficCategory) => {
				const other: TrafficCategory = category === "vpn" ? "proxy" : "vpn";
				const result = checkTrafficFilter({
					ipInfo: named(category),
					trafficFilter: {
						[category]: block,
						[other]: { ...block, nameAllowlist: ["Example Co"] },
					},
				});
				expect(result).toMatchObject(blockedAs(category));
			},
		);

		it.each(TRAFFIC_CATEGORIES)(
			"%s: nameDenylist wins over nameAllowlist",
			(category: TrafficCategory) => {
				const result = checkTrafficFilter({
					ipInfo: named(category),
					trafficFilter: {
						[category]: {
							...block,
							nameAllowlist: ["Example Co"],
							nameDenylist: ["Example Co"],
						},
					},
				});
				expect(result).toMatchObject(blockedAs(category));
			},
		);

		it.each(TRAFFIC_CATEGORIES.filter((c) => c !== "tor"))(
			"%s: iCloud Private Relay is exempt by default",
			(category: TrafficCategory) => {
				expect(
					checkTrafficFilter({
						ipInfo: relay(category),
						trafficFilter: allBlocked,
					}),
				).toEqual({
					isBlocked: false,
					matches: [],
				});
			},
		);

		it("tor: iCloud Private Relay is not exempt", () => {
			expect(
				checkTrafficFilter({ ipInfo: relay("tor"), trafficFilter: allBlocked }),
			).toMatchObject(blockedAs("tor"));
		});

		it.each(TRAFFIC_CATEGORIES)(
			"%s: nameDenylist keeps iCloud Private Relay in",
			(category: TrafficCategory) => {
				const result = checkTrafficFilter({
					ipInfo: relay(category),
					trafficFilter: {
						...allBlocked,
						[category]: { ...block, nameDenylist: ["iCloud Private Relay"] },
					},
				});
				expect(result).toMatchObject(blockedAs(category));
			},
		);

		it("abuser: nameDenylist overrides the score threshold", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					reputationScore: 0.01,
					providerName: "Example Co",
				}),
				trafficFilter: {
					abuser: { ...block, nameDenylist: ["Example Co"] },
					abuserScoreThreshold: 0.5,
					reputationScoreThreshold: 0.5,
				},
			});
			expect(result).toMatchObject(blockedAs("abuser"));
		});

		it("datacenter: nameDenylist overrides the ISP heuristic", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					isDatacenter: true,
					providerType: "isp",
					providerName: "Example Co",
				}),
				trafficFilter: {
					datacenter: { ...block, nameDenylist: ["Example Co"] },
				},
			});
			expect(result).toMatchObject(blockedAs("datacenter"));
		});

		it("crawler: nameDenylist overrides the DNS-resolver skip", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo(),
				trafficFilter: {
					crawler: { ...block, nameDenylist: ["Example Co"] },
				},
				extraIpInfos: [named("crawler")],
			});
			expect(result).toMatchObject(blockedAs("crawler"));
		});

		it("datacenter: merges the legacy top-level lists", () => {
			const ip = baseInfo({ isDatacenter: true, providerName: "Example Co" });
			expect(
				checkTrafficFilter({
					ipInfo: ip,
					trafficFilter: {
						datacenter: { ...block, nameAllowlist: ["Other Co"] },
						datacenterNameAllowlist: ["Example Co"],
					},
				}),
			).toEqual({ isBlocked: false, matches: [] });
			expect(
				checkTrafficFilter({
					ipInfo: ip,
					trafficFilter: {
						datacenter: { ...block, nameAllowlist: ["Example Co"] },
						datacenterNameDenylist: ["Example Co"],
					},
				}),
			).toMatchObject(blockedAs("datacenter"));
		});

		it("does not merge the legacy datacenter lists into other categories", () => {
			const result = checkTrafficFilter({
				ipInfo: named("vpn"),
				trafficFilter: {
					vpn: block,
					datacenterNameAllowlist: ["Example Co"],
				},
			});
			expect(result).toMatchObject(blockedAs("vpn"));
		});
	});

	describe("per-IP precedence", () => {
		it("picks Tor over every other flag when all are set", () => {
			// Precedence order: tor > vpn > proxy > datacenter > abuser > crawler
			// > satellite > mobile. An IP carrying every flag is acted on as Tor.
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					isTor: true,
					isVPN: true,
					isProxy: true,
					isDatacenter: true,
					isAbuser: true,
					isCrawler: true,
					isSatellite: true,
					isMobile: true,
				}),
				trafficFilter: allBlocked,
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.TOR_BLOCKED",
			});
		});

		it("does not block a VPN+proxy IP when only the proxy policy is set", () => {
			// VPN outranks proxy: if the operator hasn't configured a VPN
			// policy, the IP passes even when proxy blocking is on.
			const result = checkTrafficFilter({
				ipInfo: baseInfo({ isVPN: true, isProxy: true }),
				trafficFilter: { ...allBlocked, vpn: undefined },
			});
			expect(result).toMatchObject({ isBlocked: false });
		});

		it("blocks a datacenter+abuser IP as datacenter (datacenter outranks abuser)", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					isDatacenter: true,
					reputationScore: 1,
				}),
				trafficFilter: allBlocked,
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.DATACENTER_BLOCKED",
			});
		});

		it("falls through when the top flag disqualifies itself (reputation score below threshold)", () => {
			// The reputation score is below threshold, so the abuser flag
			// does not own the IP. Evaluation falls through to the next flag —
			// here isMobile — and picks that up instead.
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					reputationScore: 0.01,
					isMobile: true,
				}),
				trafficFilter: { ...allBlocked, reputationScoreThreshold: 0.5 },
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.MOBILE_BLOCKED",
			});
		});

		it("falls through when the top flag disqualifies itself (datacenter suppressed by ISP heuristic)", () => {
			// providerType='isp' rejects the datacenter flag ownership, so
			// evaluation falls through to isMobile.
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					isDatacenter: true,
					providerType: "isp",
					isMobile: true,
				}),
				trafficFilter: allBlocked,
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.MOBILE_BLOCKED",
			});
		});
	});

	describe("skipExtrasOnValidDnsPath", () => {
		it("skips the extras evaluation when the catcher confirmed a valid DNS path and the setting is on", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({ ip: "192.0.2.1" }),
				trafficFilter: { ...allBlocked, skipExtrasOnValidDnsPath: true },
				extraIpInfos: [
					baseInfo({
						ip: "162.158.213.93",
						isDatacenter: true,
						asnOrganization: "Cloudflare, Inc.",
					}),
				],
				dnsPathValid: true,
			});
			expect(result).toMatchObject({ isBlocked: false });
		});

		it("still evaluates extras when the setting is off, even if pathValid is true", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({ ip: "192.0.2.1" }),
				trafficFilter: { ...allBlocked, skipExtrasOnValidDnsPath: false },
				extraIpInfos: [
					baseInfo({
						ip: "162.158.213.93",
						isDatacenter: true,
						asnOrganization: "Cloudflare, Inc.",
					}),
				],
				dnsPathValid: true,
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.DATACENTER_BLOCKED",
			});
		});

		it("still evaluates extras when the setting is on but the DNS path did not validate", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({ ip: "192.0.2.1" }),
				trafficFilter: { ...allBlocked, skipExtrasOnValidDnsPath: true },
				extraIpInfos: [
					baseInfo({
						ip: "162.158.213.93",
						isDatacenter: true,
						asnOrganization: "Cloudflare, Inc.",
					}),
				],
				dnsPathValid: false,
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.DATACENTER_BLOCKED",
			});
		});

		it("still evaluates extras when the setting is on but pathValid is undefined", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({ ip: "192.0.2.1" }),
				trafficFilter: { ...allBlocked, skipExtrasOnValidDnsPath: true },
				extraIpInfos: [
					baseInfo({
						ip: "162.158.213.93",
						isDatacenter: true,
						asnOrganization: "Cloudflare, Inc.",
					}),
				],
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.DATACENTER_BLOCKED",
			});
		});

		it("still blocks on the primary IP regardless of pathValid", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({
					isDatacenter: true,
					datacenterName: "Amazon AWS",
				}),
				trafficFilter: { ...allBlocked, skipExtrasOnValidDnsPath: true },
				extraIpInfos: [],
				dnsPathValid: true,
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.DATACENTER_BLOCKED",
			});
		});
	});

	describe("pass", () => {
		const passProxiesChallengeOutsideMarket: ITrafficFilter = {
			proxy: {
				action: TrafficFilterAction.Pass,
				exceptions: [
					{
						inMarket: false,
						action: TrafficFilterAction.Challenge,
						captchaType: CaptchaType.puzzle,
					},
				],
			},
			marketCountries: ["GB"],
			abuserScoreThreshold: 0.2,
			reputationScoreThreshold: 0.2,
			skipExtrasOnValidDnsPath: true,
		};

		it("takes no decision on a category whose action is pass", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({ isProxy: true, countryCode: "GB" }),
				trafficFilter: passProxiesChallengeOutsideMarket,
			});
			expect(result).toEqual({ isBlocked: false, matches: [] });
		});

		it("still applies a matching exception", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({ isProxy: true, countryCode: "FR" }),
				trafficFilter: passProxiesChallengeOutsideMarket,
			});
			expect(result.matches).toEqual([
				{
					category: "proxy",
					policy: {
						action: TrafficFilterAction.Challenge,
						captchaType: CaptchaType.puzzle,
					},
				},
			]);
		});

		it("lets an exception pass part of a category", () => {
			const filter: ITrafficFilter = {
				proxy: {
					action: TrafficFilterAction.Block,
					exceptions: [{ mobile: true, action: TrafficFilterAction.Pass }],
				},
				abuserScoreThreshold: 0.2,
				reputationScoreThreshold: 0.2,
				skipExtrasOnValidDnsPath: true,
			};
			expect(
				checkTrafficFilter({
					ipInfo: baseInfo({ isProxy: true, isMobile: true }),
					trafficFilter: filter,
				}),
			).toEqual({ isBlocked: false, matches: [] });
			expect(
				checkTrafficFilter({
					ipInfo: baseInfo({ isProxy: true }),
					trafficFilter: filter,
				}).isBlocked,
			).toBe(true);
		});

		it("loses to any other matching exception, whatever the order", () => {
			const filter: ITrafficFilter = {
				proxy: {
					action: TrafficFilterAction.Block,
					exceptions: [
						{ mobile: true, action: TrafficFilterAction.Pass },
						{
							countries: ["GB"],
							action: TrafficFilterAction.Challenge,
							captchaType: CaptchaType.pow,
						},
					],
				},
				abuserScoreThreshold: 0.2,
				reputationScoreThreshold: 0.2,
				skipExtrasOnValidDnsPath: true,
			};
			const result = checkTrafficFilter({
				ipInfo: baseInfo({ isProxy: true, isMobile: true, countryCode: "GB" }),
				trafficFilter: filter,
			});
			expect(result.matches).toEqual([
				{
					category: "proxy",
					policy: {
						action: TrafficFilterAction.Challenge,
						captchaType: CaptchaType.pow,
					},
				},
			]);
		});

		it("still owns the IP, so a lower category's policy is not consulted", () => {
			const filter: ITrafficFilter = {
				proxy: { action: TrafficFilterAction.Pass },
				datacenter: { action: TrafficFilterAction.Block },
				abuserScoreThreshold: 0.2,
				reputationScoreThreshold: 0.2,
				skipExtrasOnValidDnsPath: true,
			};
			expect(
				checkTrafficFilter({
					ipInfo: baseInfo({
						isProxy: true,
						isDatacenter: true,
						providerType: "hosting",
					}),
					trafficFilter: filter,
				}),
			).toEqual({ isBlocked: false, matches: [] });
		});
	});

	describe("exceptions", () => {
		const challenge = { action: TrafficFilterAction.Challenge } as const;

		const proxyChallengedInGbOnly: ITrafficFilter = {
			proxy: {
				action: TrafficFilterAction.Block,
				exceptions: [
					{
						countries: ["GB"],
						action: TrafficFilterAction.Challenge,
						captchaType: CaptchaType.image,
					},
				],
			},
			abuserScoreThreshold: 0.2,
			reputationScoreThreshold: 0.2,
			skipExtrasOnValidDnsPath: true,
		};

		it("challenges a GB proxy with the exception's captcha settings", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({ isProxy: true, countryCode: "GB" }),
				trafficFilter: proxyChallengedInGbOnly,
			});
			expect(result.isBlocked).toBe(false);
			expect(result.matches).toEqual([
				{
					category: "proxy",
					policy: {
						action: TrafficFilterAction.Challenge,
						captchaType: CaptchaType.image,
					},
				},
			]);
		});

		it("matches the country code case-insensitively", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({ isProxy: true, countryCode: "gb" }),
				trafficFilter: proxyChallengedInGbOnly,
			});
			expect(result.isBlocked).toBe(false);
		});

		it.each([["FR"], [undefined]])(
			"blocks a proxy whose country is %s",
			(countryCode: string | undefined) => {
				const result = checkTrafficFilter({
					ipInfo: baseInfo({ isProxy: true, countryCode }),
					trafficFilter: proxyChallengedInGbOnly,
				});
				expect(result).toMatchObject({
					isBlocked: true,
					reason: "API.PROXY_BLOCKED",
				});
			},
		);

		// Deprecated field: an exception saved with only minAbuserScore
		// carries only `minAbuserScore`, and keeps its old meaning until the
		// record is migrated, rather than matching every proxy.
		const gbHighScoreBlocked: ITrafficFilter = {
			proxy: {
				...challenge,
				exceptions: [
					{
						countries: ["GB"],
						minAbuserScore: 0.5,
						action: TrafficFilterAction.Block,
					},
				],
			},
			abuserScoreThreshold: 0.2,
			reputationScoreThreshold: 0.2,
			skipExtrasOnValidDnsPath: true,
		};

		it.each([
			[{ abuserScore: 0.5 }],
			[{ abuserScore: 0.1, companyAbuserScore: 0.7 }],
		])(
			"legacy minAbuserScore: blocks a GB proxy whose abuser score reaches the minimum (%o)",
			(scores: Partial<IPInfoResult>) => {
				const result = checkTrafficFilter({
					ipInfo: baseInfo({ isProxy: true, countryCode: "GB", ...scores }),
					trafficFilter: gbHighScoreBlocked,
				});
				expect(result).toMatchObject({
					isBlocked: true,
					reason: "API.PROXY_BLOCKED",
				});
			},
		);

		it.each([
			[{ countryCode: "GB", abuserScore: 0.49 }],
			[{ countryCode: "GB" }],
			[{ countryCode: "US", abuserScore: 0.9 }],
		])(
			"legacy minAbuserScore: challenges a proxy that misses either condition (%o)",
			(info: Partial<IPInfoResult>) => {
				const result = checkTrafficFilter({
					ipInfo: baseInfo({ isProxy: true, ...info }),
					trafficFilter: gbHighScoreBlocked,
				});
				expect(result.isBlocked).toBe(false);
				expect(result.matches).toEqual([
					{ category: "proxy", policy: gbHighScoreBlocked.proxy },
				]);
			},
		);

		describe("minReputationScore", () => {
			const gbBadReputationBlocked: ITrafficFilter = {
				proxy: {
					...challenge,
					exceptions: [
						{
							countries: ["GB"],
							minReputationScore: 0.9,
							action: TrafficFilterAction.Block,
						},
					],
				},
				abuserScoreThreshold: 0.2,
				reputationScoreThreshold: 0.98,
				skipExtrasOnValidDnsPath: true,
			};

			it.each([[0.9], [1]])(
				"blocks a GB proxy whose reputation score is %s",
				(reputationScore: number) => {
					expect(
						checkTrafficFilter({
							ipInfo: baseInfo({
								isProxy: true,
								countryCode: "GB",
								reputationScore,
							}),
							trafficFilter: gbBadReputationBlocked,
						}),
					).toMatchObject({ isBlocked: true, reason: "API.PROXY_BLOCKED" });
				},
			);

			it.each([
				["below the minimum", { reputationScore: 0.89 }],
				["with no reputation score", {}],
				[
					"with high abuser scores only",
					{ abuserScore: 1, companyAbuserScore: 1, isAbuser: true },
				],
			])(
				"challenges a GB proxy %s",
				(_: string, info: Partial<IPInfoResult>) => {
					const result = checkTrafficFilter({
						ipInfo: baseInfo({ isProxy: true, countryCode: "GB", ...info }),
						trafficFilter: gbBadReputationBlocked,
					});
					expect(result.isBlocked).toBe(false);
					expect(result.matches).toEqual([
						{ category: "proxy", policy: gbBadReputationBlocked.proxy },
					]);
				},
			);

			it("reads minReputationScore, not minAbuserScore, when an exception carries both", () => {
				const both: ITrafficFilter = {
					proxy: {
						...challenge,
						exceptions: [
							{
								minAbuserScore: 0.01,
								minReputationScore: 0.9,
								action: TrafficFilterAction.Block,
							},
						],
					},
					abuserScoreThreshold: 0.2,
					reputationScoreThreshold: 0.98,
					skipExtrasOnValidDnsPath: true,
				};
				expect(
					checkTrafficFilter({
						ipInfo: baseInfo({
							isProxy: true,
							abuserScore: 0.5,
							reputationScore: 0.5,
						}),
						trafficFilter: both,
					}).isBlocked,
				).toBe(false);
				expect(
					checkTrafficFilter({
						ipInfo: baseInfo({
							isProxy: true,
							abuserScore: 0,
							reputationScore: 0.95,
						}),
						trafficFilter: both,
					}),
				).toMatchObject({ isBlocked: true, reason: "API.PROXY_BLOCKED" });
			});

			it("does not pass the condition on as part of the exception's policy", () => {
				const result = checkTrafficFilter({
					ipInfo: baseInfo({
						isProxy: true,
						countryCode: "GB",
						reputationScore: 0.95,
					}),
					trafficFilter: gbBadReputationBlocked,
				});
				expect(result.matches).toEqual([
					{ category: "proxy", policy: { action: TrafficFilterAction.Block } },
				]);
			});
		});

		describe("an exception conditioned on mobile", () => {
			// In-market proxies are challenged, and blocked once the
			// reputation score is high, except on carrier networks.
			const mobileSpared: ITrafficFilter = {
				proxy: {
					action: TrafficFilterAction.Block,
					exceptions: [
						{
							inMarket: true,
							action: TrafficFilterAction.Challenge,
							captchaType: CaptchaType.pow,
						},
						{
							inMarket: true,
							minReputationScore: 0.9,
							mobile: false,
							action: TrafficFilterAction.Block,
						},
					],
				},
				marketCountries: ["GB"],
				abuserScoreThreshold: 0.2,
				reputationScoreThreshold: 0.2,
				skipExtrasOnValidDnsPath: true,
			};

			it("blocks a high-scoring proxy that is not on a mobile network", () => {
				const result = checkTrafficFilter({
					ipInfo: baseInfo({
						isProxy: true,
						countryCode: "GB",
						reputationScore: 0.95,
					}),
					trafficFilter: mobileSpared,
				});
				expect(result).toMatchObject({
					isBlocked: true,
					reason: "API.PROXY_BLOCKED",
				});
			});

			it("only challenges the same proxy on a mobile network", () => {
				const result = checkTrafficFilter({
					ipInfo: baseInfo({
						isProxy: true,
						isMobile: true,
						countryCode: "GB",
						reputationScore: 0.95,
					}),
					trafficFilter: mobileSpared,
				});
				expect(result.isBlocked).toBe(false);
				expect(result.matches).toEqual([
					{
						category: "proxy",
						policy: {
							action: TrafficFilterAction.Challenge,
							captchaType: CaptchaType.pow,
						},
					},
				]);
			});

			it("applies a mobile: true exception only on mobile networks", () => {
				const mobileOnly: ITrafficFilter = {
					proxy: {
						action: TrafficFilterAction.Block,
						exceptions: [
							{
								mobile: true,
								action: TrafficFilterAction.Challenge,
								captchaType: CaptchaType.image,
							},
						],
					},
					abuserScoreThreshold: 0.2,
					reputationScoreThreshold: 0.2,
					skipExtrasOnValidDnsPath: true,
				};
				expect(
					checkTrafficFilter({
						ipInfo: baseInfo({ isProxy: true, isMobile: true }),
						trafficFilter: mobileOnly,
					}).isBlocked,
				).toBe(false);
				expect(
					checkTrafficFilter({
						ipInfo: baseInfo({ isProxy: true }),
						trafficFilter: mobileOnly,
					}),
				).toMatchObject({ isBlocked: true, reason: "API.PROXY_BLOCKED" });
			});
		});

		describe("a proxy block on a mobile network", () => {
			const proxyBlocked: Partial<ITrafficFilter> = {
				proxy: { action: TrafficFilterAction.Block, padBytes: 1024 },
			};

			it("challenges a mobile proxy instead of blocking it", () => {
				const result: TrafficCheckResult = checkTrafficFilter({
					ipInfo: baseInfo({ isProxy: true, isMobile: true }),
					trafficFilter: proxyBlocked,
				});
				expect(result).toEqual({
					isBlocked: false,
					matches: [
						{
							category: "proxy",
							policy: { action: TrafficFilterAction.Challenge, padBytes: 1024 },
						},
					],
				});
			});

			it("still blocks a proxy that is not on a mobile network", () => {
				const result: TrafficCheckResult = checkTrafficFilter({
					ipInfo: baseInfo({ isProxy: true }),
					trafficFilter: proxyBlocked,
				});
				expect(result).toMatchObject({
					isBlocked: true,
					reason: "API.PROXY_BLOCKED",
				});
			});

			it("leaves a proxy challenge policy unchanged on a mobile network", () => {
				const challenge: ITrafficCategoryPolicy = {
					action: TrafficFilterAction.Challenge,
					captchaType: CaptchaType.image,
				};
				const result: TrafficCheckResult = checkTrafficFilter({
					ipInfo: baseInfo({ isProxy: true, isMobile: true }),
					trafficFilter: { proxy: challenge },
				});
				expect(result).toEqual({
					isBlocked: false,
					matches: [{ category: "proxy", policy: challenge }],
				});
			});

			it("blocks a mobile proxy when a mobile: true exception blocks it", () => {
				const result: TrafficCheckResult = checkTrafficFilter({
					ipInfo: baseInfo({ isProxy: true, isMobile: true }),
					trafficFilter: {
						proxy: {
							action: TrafficFilterAction.Challenge,
							exceptions: [{ mobile: true, action: TrafficFilterAction.Block }],
						},
					},
				});
				expect(result).toMatchObject({
					isBlocked: true,
					reason: "API.PROXY_BLOCKED",
				});
			});

			it("challenges a mobile proxy on a DNS peer or resolver address", () => {
				const result: TrafficCheckResult = checkTrafficFilter({
					trafficFilter: { ...proxyBlocked, skipExtrasOnValidDnsPath: false },
					extraIpInfos: [baseInfo({ isProxy: true, isMobile: true })],
				});
				expect(result.isBlocked).toBe(false);
				expect(result.matches).toEqual([
					{
						category: "proxy",
						policy: { action: TrafficFilterAction.Challenge, padBytes: 1024 },
					},
				]);
			});

			it("still blocks a non-mobile proxy on a DNS peer or resolver address", () => {
				const result: TrafficCheckResult = checkTrafficFilter({
					trafficFilter: { ...proxyBlocked, skipExtrasOnValidDnsPath: false },
					extraIpInfos: [baseInfo({ isProxy: true })],
				});
				expect(result).toMatchObject({
					isBlocked: true,
					reason: "API.PROXY_BLOCKED",
				});
			});
		});

		describe("an exception conditioned on isp", () => {
			const proxyFilter = (
				action: TrafficFilterAction,
				exception: ITrafficCategoryException,
				overrides: Partial<ITrafficFilter> = {},
			): ITrafficFilter => ({
				proxy: { action, exceptions: [exception] },
				abuserScoreThreshold: 0.2,
				reputationScoreThreshold: 0.2,
				skipExtrasOnValidDnsPath: true,
				...overrides,
			});
			const ispChallenge: ITrafficCategoryException = {
				isp: true,
				action: TrafficFilterAction.Challenge,
				captchaType: CaptchaType.pow,
			};
			const challenged: TrafficFilterMatch[] = [
				{
					category: "proxy",
					policy: {
						action: TrafficFilterAction.Challenge,
						captchaType: CaptchaType.pow,
					},
				},
			];

			it("holds for a proxy hit whose provider type is isp", () => {
				const result = checkTrafficFilter({
					ipInfo: baseInfo({ isProxy: true, providerType: "isp" }),
					trafficFilter: proxyFilter(TrafficFilterAction.Block, ispChallenge),
				});
				expect(result.isBlocked).toBe(false);
				expect(result.matches).toEqual(challenged);
			});

			it("does not hold for a proxy hit on a hosting provider", () => {
				const result = checkTrafficFilter({
					ipInfo: baseInfo({
						isProxy: true,
						isDatacenter: true,
						providerType: "hosting",
					}),
					trafficFilter: proxyFilter(TrafficFilterAction.Block, ispChallenge),
				});
				expect(result).toMatchObject({
					isBlocked: true,
					reason: "API.PROXY_BLOCKED",
				});
			});

			it("does not hold when the provider type is unknown", () => {
				const result = checkTrafficFilter({
					ipInfo: baseInfo({ isProxy: true }),
					trafficFilter: proxyFilter(TrafficFilterAction.Block, ispChallenge),
				});
				expect(result).toMatchObject({
					isBlocked: true,
					reason: "API.PROXY_BLOCKED",
				});
			});

			it("does not hold for an address that is also VPN-flagged", () => {
				const filter: ITrafficFilter = {
					vpn: {
						action: TrafficFilterAction.Block,
						exceptions: [ispChallenge],
					},
					abuserScoreThreshold: 0.2,
					reputationScoreThreshold: 0.2,
					skipExtrasOnValidDnsPath: true,
				};
				const result = checkTrafficFilter({
					ipInfo: baseInfo({ isVPN: true, providerType: "isp" }),
					trafficFilter: filter,
				});
				expect(result).toMatchObject({
					isBlocked: true,
					reason: "API.VPN_BLOCKED",
				});
			});

			it("does not hold for a name on the datacenter denylist", () => {
				const result = checkTrafficFilter({
					ipInfo: baseInfo({
						isProxy: true,
						providerType: "isp",
						asnOrganization: "Example Net",
					}),
					trafficFilter: proxyFilter(TrafficFilterAction.Block, ispChallenge, {
						datacenter: {
							action: TrafficFilterAction.Challenge,
							nameDenylist: ["Example Net"],
						},
					}),
				});
				expect(result).toMatchObject({
					isBlocked: true,
					reason: "API.PROXY_BLOCKED",
				});
			});

			it("does not hold for a name on the legacy datacenter denylist", () => {
				const result = checkTrafficFilter({
					ipInfo: baseInfo({
						isProxy: true,
						providerType: "isp",
						asnOrganization: "Example Net",
					}),
					trafficFilter: proxyFilter(TrafficFilterAction.Block, ispChallenge, {
						datacenterNameDenylist: ["Example Net"],
					}),
				});
				expect(result).toMatchObject({
					isBlocked: true,
					reason: "API.PROXY_BLOCKED",
				});
			});

			it("leaves an isp address on the category's action under isp: false", () => {
				const result = checkTrafficFilter({
					ipInfo: baseInfo({ isProxy: true, providerType: "isp" }),
					trafficFilter: proxyFilter(TrafficFilterAction.Challenge, {
						isp: false,
						action: TrafficFilterAction.Block,
					}),
				});
				expect(result.isBlocked).toBe(false);
				expect(result.matches).toMatchObject([
					{
						category: "proxy",
						policy: { action: TrafficFilterAction.Challenge },
					},
				]);
			});

			it("applies isp: false to an address that is not on an isp", () => {
				const result = checkTrafficFilter({
					ipInfo: baseInfo({ isProxy: true, providerType: "hosting" }),
					trafficFilter: proxyFilter(TrafficFilterAction.Challenge, {
						isp: false,
						action: TrafficFilterAction.Block,
					}),
				});
				expect(result).toMatchObject({
					isBlocked: true,
					reason: "API.PROXY_BLOCKED",
				});
			});

			it("on proxy does not reach a VPN exit, which the VPN category owns", () => {
				const result = checkTrafficFilter({
					ipInfo: baseInfo({
						isVPN: true,
						isProxy: true,
						providerType: "isp",
					}),
					trafficFilter: proxyFilter(TrafficFilterAction.Block, ispChallenge, {
						vpn: { action: TrafficFilterAction.Block },
					}),
				});
				expect(result).toMatchObject({
					isBlocked: true,
					reason: "API.VPN_BLOCKED",
				});
			});

			it("is dropped from the resolved policy", () => {
				const result = checkTrafficFilter({
					ipInfo: baseInfo({ isProxy: true, providerType: "isp" }),
					trafficFilter: proxyFilter(TrafficFilterAction.Block, ispChallenge),
				});
				expect(result.matches[0]?.policy).not.toHaveProperty("isp");
			});
		});

		describe("when several exceptions match", () => {
			// Proxies blocked; in the market, challenged unless the reputation
			// score is high. Both exceptions match a high-scoring GB proxy.
			const highScoreBlock = {
				inMarket: true,
				minReputationScore: 0.9,
				action: TrafficFilterAction.Block,
			};
			const inMarketChallenge = {
				inMarket: true,
				action: TrafficFilterAction.Challenge,
				captchaType: CaptchaType.puzzle,
			};
			const filterWith = (
				exceptions: ITrafficCategoryException[],
			): ITrafficFilter => ({
				proxy: { action: TrafficFilterAction.Block, exceptions },
				marketCountries: ["GB"],
				abuserScoreThreshold: 0.2,
				reputationScoreThreshold: 0.2,
				skipExtrasOnValidDnsPath: true,
			});

			it.each([
				["block listed first", [highScoreBlock, inMarketChallenge]],
				["challenge listed first", [inMarketChallenge, highScoreBlock]],
			])(
				"blocks with %s, so the order of the list does not matter",
				(_order: string, exceptions: ITrafficCategoryException[]) => {
					const highScore = baseInfo({
						isProxy: true,
						countryCode: "GB",
						reputationScore: 0.95,
					});
					const lowScore = baseInfo({
						isProxy: true,
						countryCode: "GB",
						reputationScore: 0.1,
					});
					expect(
						checkTrafficFilter({
							ipInfo: highScore,
							trafficFilter: filterWith(exceptions),
						}).isBlocked,
					).toBe(true);
					expect(
						checkTrafficFilter({
							ipInfo: lowScore,
							trafficFilter: filterWith(exceptions),
						}).matches,
					).toEqual([
						{
							category: "proxy",
							policy: {
								action: TrafficFilterAction.Challenge,
								captchaType: CaptchaType.puzzle,
							},
						},
					]);
				},
			);

			it("takes the stricter captcha between two matching challenges", () => {
				const result = checkTrafficFilter({
					ipInfo: baseInfo({ isProxy: true, countryCode: "GB" }),
					trafficFilter: filterWith([
						{
							countries: ["GB"],
							action: TrafficFilterAction.Challenge,
							captchaType: CaptchaType.pow,
							powDifficulty: 10,
						},
						{
							inMarket: true,
							action: TrafficFilterAction.Challenge,
							captchaType: CaptchaType.image,
						},
					]),
				});
				expect(result.matches[0]?.policy.captchaType).toBe(CaptchaType.image);
			});

			it("keeps the earlier of two equally harsh exceptions", () => {
				const result = checkTrafficFilter({
					ipInfo: baseInfo({ isProxy: true, countryCode: "GB" }),
					trafficFilter: filterWith([
						{
							countries: ["GB"],
							action: TrafficFilterAction.Challenge,
							padBytes: 1024,
						},
						{
							inMarket: true,
							action: TrafficFilterAction.Challenge,
							padBytes: 2048,
						},
					]),
				});
				expect(result.matches[0]?.policy.padBytes).toBe(1024);
			});
		});

		describe("inMarket", () => {
			const marketFilter = (
				inMarket: boolean,
				marketCountries?: string[],
			): ITrafficFilter => ({
				proxy: {
					action: TrafficFilterAction.Block,
					exceptions: [{ inMarket, action: TrafficFilterAction.Challenge }],
				},
				marketCountries,
				abuserScoreThreshold: 0.2,
				reputationScoreThreshold: 0.2,
				skipExtrasOnValidDnsPath: true,
			});

			it.each([
				[true, "GB", false],
				[true, "FR", true],
				[false, "FR", false],
				[false, "GB", true],
			])(
				"with inMarket %s, a proxy from %s is blocked: %s",
				(inMarket: boolean, countryCode: string, blocked: boolean) => {
					const result = checkTrafficFilter({
						ipInfo: baseInfo({ isProxy: true, countryCode }),
						trafficFilter: marketFilter(inMarket, ["GB", "IE"]),
					});
					expect(result.isBlocked).toBe(blocked);
				},
			);

			it.each([[true], [false]])(
				"never matches inMarket %s while the account has no market",
				(inMarket: boolean) => {
					for (const marketCountries of [undefined, []]) {
						const result = checkTrafficFilter({
							ipInfo: baseInfo({ isProxy: true, countryCode: "GB" }),
							trafficFilter: marketFilter(inMarket, marketCountries),
						});
						expect(result.isBlocked).toBe(true);
					}
				},
			);

			it("never matches an IP with no country", () => {
				const result = checkTrafficFilter({
					ipInfo: baseInfo({ isProxy: true }),
					trafficFilter: marketFilter(false, ["GB"]),
				});
				expect(result.isBlocked).toBe(true);
			});

			it("strips the condition from the policy it returns", () => {
				const result = checkTrafficFilter({
					ipInfo: baseInfo({ isProxy: true, countryCode: "IE" }),
					trafficFilter: marketFilter(true, ["GB", "IE"]),
				});
				expect(result.matches).toEqual([
					{
						category: "proxy",
						policy: { action: TrafficFilterAction.Challenge },
					},
				]);
			});
		});

		it("judges a DNS extra IP by its own country", () => {
			const result = checkTrafficFilter({
				ipInfo: baseInfo({ isProxy: true, countryCode: "GB" }),
				trafficFilter: proxyChallengedInGbOnly,
				extraIpInfos: [
					baseInfo({ ip: "5.6.7.8", isProxy: true, countryCode: "DE" }),
				],
			});
			expect(result).toMatchObject({
				isBlocked: true,
				reason: "API.PROXY_BLOCKED",
			});
		});
	});
});

describe("resolveChallengePolicy", () => {
	const challenge = (
		category: TrafficFilterMatch["category"],
		policy: TrafficFilterMatch["policy"],
	): TrafficFilterMatch => ({ category, policy });

	it("returns undefined when there are no challenge matches", () => {
		expect(resolveChallengePolicy([])).toBeUndefined();
		expect(
			resolveChallengePolicy([
				challenge("vpn", { action: TrafficFilterAction.Block }),
			]),
		).toBeUndefined();
	});

	it("returns the sole challenge policy verbatim when only one matches", () => {
		const resolved = resolveChallengePolicy([
			challenge("vpn", {
				action: TrafficFilterAction.Challenge,
				captchaType: CaptchaType.pow,
				powDifficulty: 7,
			}),
		]);
		expect(resolved).toEqual({
			captchaType: CaptchaType.pow,
			powDifficulty: 7,
			solvedImagesCount: undefined,
			puzzleTolerance: undefined,
			sourceCategories: ["vpn"],
		});
	});

	it("picks image over puzzle over pow when multiple categories name a captchaType", () => {
		const resolved = resolveChallengePolicy([
			challenge("vpn", {
				action: TrafficFilterAction.Challenge,
				captchaType: CaptchaType.pow,
			}),
			challenge("proxy", {
				action: TrafficFilterAction.Challenge,
				captchaType: CaptchaType.puzzle,
			}),
			challenge("datacenter", {
				action: TrafficFilterAction.Challenge,
				captchaType: CaptchaType.image,
			}),
		]);
		expect(resolved?.captchaType).toBe(CaptchaType.image);
	});

	it("picks puzzle over pow when no image challenge is present", () => {
		const resolved = resolveChallengePolicy([
			challenge("vpn", {
				action: TrafficFilterAction.Challenge,
				captchaType: CaptchaType.pow,
			}),
			challenge("proxy", {
				action: TrafficFilterAction.Challenge,
				captchaType: CaptchaType.puzzle,
			}),
		]);
		expect(resolved?.captchaType).toBe(CaptchaType.puzzle);
	});

	it("takes the highest pow difficulty across challenge matches", () => {
		const resolved = resolveChallengePolicy([
			challenge("vpn", {
				action: TrafficFilterAction.Challenge,
				captchaType: CaptchaType.pow,
				powDifficulty: 4,
			}),
			challenge("proxy", {
				action: TrafficFilterAction.Challenge,
				captchaType: CaptchaType.pow,
				powDifficulty: 9,
			}),
			challenge("datacenter", {
				action: TrafficFilterAction.Challenge,
				captchaType: CaptchaType.pow,
				powDifficulty: 6,
			}),
		]);
		expect(resolved?.powDifficulty).toBe(9);
	});

	it("takes the highest image count across challenge matches", () => {
		const resolved = resolveChallengePolicy([
			challenge("vpn", {
				action: TrafficFilterAction.Challenge,
				captchaType: CaptchaType.image,
				solvedImagesCount: 3,
			}),
			challenge("datacenter", {
				action: TrafficFilterAction.Challenge,
				captchaType: CaptchaType.image,
				solvedImagesCount: 8,
			}),
		]);
		expect(resolved?.solvedImagesCount).toBe(8);
	});

	it("takes the lowest puzzle tolerance across challenge matches (stricter accuracy)", () => {
		const resolved = resolveChallengePolicy([
			challenge("vpn", {
				action: TrafficFilterAction.Challenge,
				captchaType: CaptchaType.puzzle,
				puzzleTolerance: 40,
			}),
			challenge("datacenter", {
				action: TrafficFilterAction.Challenge,
				captchaType: CaptchaType.puzzle,
				puzzleTolerance: 15,
			}),
		]);
		expect(resolved?.puzzleTolerance).toBe(15);
	});

	it("ignores block matches when combining challenge params", () => {
		const resolved = resolveChallengePolicy([
			challenge("vpn", { action: TrafficFilterAction.Block }),
			challenge("proxy", {
				action: TrafficFilterAction.Challenge,
				captchaType: CaptchaType.pow,
				powDifficulty: 5,
			}),
		]);
		// Block category is not counted in sourceCategories or the combine.
		expect(resolved?.sourceCategories).toEqual(["proxy"]);
		expect(resolved?.powDifficulty).toBe(5);
	});

	it("leaves fields undefined when no matched policy sets them", () => {
		const resolved = resolveChallengePolicy([
			challenge("vpn", {
				action: TrafficFilterAction.Challenge,
				captchaType: CaptchaType.image,
			}),
		]);
		expect(resolved).toEqual({
			captchaType: CaptchaType.image,
			powDifficulty: undefined,
			solvedImagesCount: undefined,
			puzzleTolerance: undefined,
			sourceCategories: ["vpn"],
		});
	});

	it("keeps captchaType undefined when no matched policy specifies one (falls through to site default)", () => {
		const resolved = resolveChallengePolicy([
			challenge("vpn", {
				action: TrafficFilterAction.Challenge,
				powDifficulty: 7,
			}),
		]);
		expect(resolved?.captchaType).toBeUndefined();
		expect(resolved?.powDifficulty).toBe(7);
	});
});

describe("resolvePadBytes", () => {
	const match = (
		category: TrafficFilterMatch["category"],
		policy: TrafficFilterMatch["policy"],
	): TrafficFilterMatch => ({ category, policy });

	it("is undefined when nothing matched, or when no matched policy sets it", () => {
		expect(resolvePadBytes([])).toBeUndefined();
		expect(
			resolvePadBytes([
				match("vpn", {
					action: TrafficFilterAction.Challenge,
					powDifficulty: 9,
				}),
			]),
		).toBeUndefined();
	});

	it("reads padBytes off a challenge policy", () => {
		expect(
			resolvePadBytes([
				match("proxy", {
					action: TrafficFilterAction.Challenge,
					padBytes: 4096,
				}),
			]),
		).toBe(4096);
	});

	it("reads padBytes off a blocked policy too", () => {
		// A blocked category is still handed a deferred challenge at request
		// time, so padding it burns the caller's bandwidth on the way to the
		// verify-time rejection. Ignoring block here would make the setting
		// do nothing for the categories operators most want to tarpit.
		expect(
			resolvePadBytes([
				match("proxy", { action: TrafficFilterAction.Block, padBytes: 65536 }),
			]),
		).toBe(65536);
	});

	it("takes the largest padBytes when several categories match", () => {
		// Several matches only arise from the DNS extras, where the resolver
		// and DNS peer are evaluated alongside the connection IP.
		expect(
			resolvePadBytes([
				match("proxy", { action: TrafficFilterAction.Block, padBytes: 1024 }),
				match("datacenter", {
					action: TrafficFilterAction.Challenge,
					padBytes: 8192,
				}),
				match("abuser", { action: TrafficFilterAction.Block }),
			]),
		).toBe(8192);
	});

	it("treats an explicit zero as configured, not absent", () => {
		expect(
			resolvePadBytes([
				match("proxy", { action: TrafficFilterAction.Block, padBytes: 0 }),
			]),
		).toBe(0);
	});
});
