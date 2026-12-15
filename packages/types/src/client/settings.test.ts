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
import { describe, expect, it } from "vitest";
import type { output } from "zod";
import {
	DEFAULT_POW_CAPTCHA_SOLUTION_TIMEOUT,
	DEFAULT_POW_CAPTCHA_VERIFIED_TIMEOUT,
} from "../config/timeouts.js";
import { CaptchaType } from "./captchaType/captchaType.js";
import {
	AudioSettingsSchema,
	type CaptchaTimeoutSettings,
	ClientSettingsSchema,
	ContextType,
	DetectionRuleAction,
	DeviceType,
	EmailSpamRulesSchema,
	EncodingType,
	HoneypotSettingsSchema,
	IPValidationAction,
	IPValidationRulesSchema,
	IconOrderSettingsSchema,
	MAX_BROWSER_UI_HEIGHTS,
	MAX_BROWSER_UI_HEIGHT_PX,
	SiteAppearanceSchema,
	SpamFilterRulesSchema,
	TrafficCategoryPolicySchema,
	TrafficFilterAction,
	TrafficFilterSchema,
	captchaTypeDefault,
	captchaTypeFeatureFlagDefaults,
	clampImageRounds,
	contextTypeFor,
	deviceContextTypes,
	deviceTypeFromUserAgent,
	distanceThresholdKmDefault,
	frictionlessImageThresholdDefault,
	frictionlessPuzzleThresholdDefault,
	frictionlessThresholdDefault,
	honeypotEncodingTypeDefault,
	iconOrderToleranceDefault,
	imageMaxRoundsDefault,
	imageMinRoundsDefault,
	imageThresholdDefault,
	ipDetectorRiskWeightDefault,
	ipValidationReputationScoreThresholdDefault,
	isCaptchaTypeFeatureEnabled,
	isWidgetFeatureEnabled,
	powDifficultyDefault,
	puzzleToleranceDefault,
	resolveAllowedCaptchaTypes,
	resolveFrictionlessTypes,
	resolveImageRoundsBounds,
	resolveSolutionTimeout,
	resolveVerifiedTimeout,
	trafficFilterReputationScoreThresholdDefault,
	widgetFeatureFlagDefaults,
	withMarketCountries,
} from "./settings.js";
import { Tier } from "./user.js";

type Settings = output<typeof ClientSettingsSchema>;

const parse = (input: unknown): Settings => ClientSettingsSchema.parse(input);

const minimal = { domains: ["example.com"] };

describe("ClientSettingsSchema", () => {
	it("requires at least one domain", () => {
		expect(ClientSettingsSchema.safeParse({ domains: [] }).success).toBe(false);
		expect(ClientSettingsSchema.safeParse({}).success).toBe(false);
	});

	it("fills in every default from a bare domain list", () => {
		const settings = parse(minimal);
		expect(settings.captchaType).toBe(captchaTypeDefault);
		expect(settings.verifiedTimeout).toBe(DEFAULT_POW_CAPTCHA_VERIFIED_TIMEOUT);
		expect(settings.solutionTimeout).toBe(DEFAULT_POW_CAPTCHA_SOLUTION_TIMEOUT);
		expect(settings.frictionlessThreshold).toEqual(
			frictionlessThresholdDefault,
		);
		expect(settings.powDifficulty).toBe(powDifficultyDefault);
		expect(settings.imageThreshold).toBe(imageThresholdDefault);
		expect(settings.imageMaxRounds).toBe(imageMaxRoundsDefault);
		expect(settings.puzzleTolerance).toBe(puzzleToleranceDefault);
		expect(settings.disallowWebView).toBe(false);
	});

	it("defaults the captcha type to frictionless", () => {
		expect(captchaTypeDefault).toBe(CaptchaType.frictionless);
	});

	it("leaves the optional sub-settings absent rather than defaulted", () => {
		const settings = parse(minimal);
		expect(settings.ipValidationRules).toBeUndefined();
		expect(settings.trafficFilter).toBeUndefined();
		expect(settings.spamFilter).toBeUndefined();
		expect(settings.honeypot).toBeUndefined();
		expect(settings.autoBanScoreThreshold).toBeUndefined();
		expect(settings.storeMetadata).toBeUndefined();
	});

	describe("frictionlessThreshold ladder", () => {
		it("lifts a legacy bare number into the puzzle rung", () => {
			// Documents written before the ladder still carry a number. They
			// must keep parsing, and keep meaning what they meant.
			const settings = parse({ ...minimal, frictionlessThreshold: 0.35 });
			expect(settings.frictionlessThreshold).toEqual({
				frictionlessPuzzleThreshold: 0.35,
				frictionlessImageThreshold: frictionlessImageThresholdDefault,
			});
		});

		it("accepts both rungs explicitly", () => {
			const settings = parse({
				...minimal,
				frictionlessThreshold: {
					frictionlessPuzzleThreshold: 0.35,
					frictionlessImageThreshold: 0.75,
				},
			});
			expect(settings.frictionlessThreshold.frictionlessPuzzleThreshold).toBe(
				0.35,
			);
			expect(settings.frictionlessThreshold.frictionlessImageThreshold).toBe(
				0.75,
			);
		});

		it("fills the missing rung from its default", () => {
			expect(
				parse({
					...minimal,
					frictionlessThreshold: { frictionlessPuzzleThreshold: 0.4 },
				}).frictionlessThreshold.frictionlessImageThreshold,
			).toBe(frictionlessImageThresholdDefault);
			expect(
				parse({
					...minimal,
					frictionlessThreshold: { frictionlessImageThreshold: 1.4 },
				}).frictionlessThreshold.frictionlessPuzzleThreshold,
			).toBe(frictionlessPuzzleThresholdDefault);
		});

		it("accepts rungs collapsed onto the same value", () => {
			// A collapsed band is legal - it just means "no puzzle band".
			expect(
				ClientSettingsSchema.safeParse({
					...minimal,
					frictionlessThreshold: {
						frictionlessPuzzleThreshold: 0.5,
						frictionlessImageThreshold: 0.5,
					},
				}).success,
			).toBe(true);
		});

		it("rejects an image rung below the puzzle rung", () => {
			expect(
				ClientSettingsSchema.safeParse({
					...minimal,
					frictionlessThreshold: {
						frictionlessPuzzleThreshold: 0.8,
						frictionlessImageThreshold: 0.4,
					},
				}).success,
			).toBe(false);
		});

		it("allows an image rung above 1, unlike the puzzle rung", () => {
			// The score it is compared against is a post-penalty total that is
			// expected to exceed 1; the puzzle rung is a plain probability.
			expect(
				parse({
					...minimal,
					frictionlessThreshold: { frictionlessImageThreshold: 1.5 },
				}).frictionlessThreshold.frictionlessImageThreshold,
			).toBe(1.5);
			expect(
				ClientSettingsSchema.safeParse({
					...minimal,
					frictionlessThreshold: { frictionlessPuzzleThreshold: 1.5 },
				}).success,
			).toBe(false);
		});

		it("rejects a negative rung", () => {
			expect(
				ClientSettingsSchema.safeParse({
					...minimal,
					frictionlessThreshold: { frictionlessImageThreshold: -0.1 },
				}).success,
			).toBe(false);
		});
	});

	it("accepts every selectable captcha type", () => {
		for (const captchaType of Object.values(CaptchaType)) {
			if (captchaType === CaptchaType.audio) continue;
			expect(parse({ ...minimal, captchaType }).captchaType).toBe(captchaType);
		}
	});

	it("rejects audio as a site's captcha type", () => {
		expect(
			ClientSettingsSchema.safeParse({
				...minimal,
				captchaType: CaptchaType.audio,
			}).success,
		).toBe(false);
	});

	it("rejects audio as a traffic category's captcha type", () => {
		expect(
			TrafficCategoryPolicySchema.safeParse({
				action: TrafficFilterAction.Challenge,
				captchaType: CaptchaType.audio,
			}).success,
		).toBe(false);
		expect(
			TrafficCategoryPolicySchema.safeParse({
				action: TrafficFilterAction.Challenge,
				captchaType: CaptchaType.image,
			}).success,
		).toBe(true);
	});

	it("rejects an unknown captcha type", () => {
		expect(
			ClientSettingsSchema.safeParse({ ...minimal, captchaType: "nope" })
				.success,
		).toBe(false);
	});

	it.each([
		["verifiedTimeout", 1000, 600000],
		["solutionTimeout", 1000, 600000],
	])("bounds %s to [%i, %i]", (key: string, min: number, max: number) => {
		expect(
			ClientSettingsSchema.safeParse({ ...minimal, [key]: min }).success,
		).toBe(true);
		expect(
			ClientSettingsSchema.safeParse({ ...minimal, [key]: max }).success,
		).toBe(true);
		expect(
			ClientSettingsSchema.safeParse({ ...minimal, [key]: min - 1 }).success,
		).toBe(false);
		expect(
			ClientSettingsSchema.safeParse({ ...minimal, [key]: max + 1 }).success,
		).toBe(false);
		expect(
			ClientSettingsSchema.safeParse({ ...minimal, [key]: min + 0.5 }).success,
		).toBe(false);
	});

	it("bounds the puzzle rung to a probability", () => {
		expect(
			parse({ ...minimal, frictionlessThreshold: 0 }).frictionlessThreshold
				.frictionlessPuzzleThreshold,
		).toBe(0);
		expect(
			parse({ ...minimal, frictionlessThreshold: 1 }).frictionlessThreshold
				.frictionlessPuzzleThreshold,
		).toBe(1);
		expect(
			ClientSettingsSchema.safeParse({
				...minimal,
				frictionlessThreshold: -0.1,
			}).success,
		).toBe(false);
		expect(
			ClientSettingsSchema.safeParse({ ...minimal, frictionlessThreshold: 1.1 })
				.success,
		).toBe(false);
	});

	it("bounds powDifficulty to [1, 10]", () => {
		expect(
			ClientSettingsSchema.safeParse({ ...minimal, powDifficulty: 1 }).success,
		).toBe(true);
		expect(
			ClientSettingsSchema.safeParse({ ...minimal, powDifficulty: 10 }).success,
		).toBe(true);
		expect(
			ClientSettingsSchema.safeParse({ ...minimal, powDifficulty: 0 }).success,
		).toBe(false);
		expect(
			ClientSettingsSchema.safeParse({ ...minimal, powDifficulty: 11 }).success,
		).toBe(false);
	});

	it("allows a fractional powDifficulty, which the miner interpolates", () => {
		expect(parse({ ...minimal, powDifficulty: 4.5 }).powDifficulty).toBe(4.5);
	});

	it("requires at least two image rounds", () => {
		expect(
			ClientSettingsSchema.safeParse({ ...minimal, imageMaxRounds: 1 }).success,
		).toBe(false);
		expect(parse({ ...minimal, imageMaxRounds: 2 }).imageMaxRounds).toBe(2);
	});

	it("rejects a fractional image round count", () => {
		expect(
			ClientSettingsSchema.safeParse({ ...minimal, imageMaxRounds: 2.5 })
				.success,
		).toBe(false);
		expect(
			ClientSettingsSchema.safeParse({ ...minimal, imageMinRounds: 2.5 })
				.success,
		).toBe(false);
	});

	it("defaults imageMinRounds to the historical hard-coded floor", () => {
		expect(parse(minimal).imageMinRounds).toBe(imageMinRoundsDefault);
		expect(imageMinRoundsDefault).toBe(2);
	});

	it("allows a single-round floor but never a sub-2 cap", () => {
		expect(parse({ ...minimal, imageMinRounds: 1 }).imageMinRounds).toBe(1);
		expect(
			ClientSettingsSchema.safeParse({ ...minimal, imageMinRounds: 0 }).success,
		).toBe(false);
	});

	it("rejects a floor above the cap", () => {
		expect(
			ClientSettingsSchema.safeParse({
				...minimal,
				imageMinRounds: 9,
				imageMaxRounds: 8,
			}).success,
		).toBe(false);
		expect(
			ClientSettingsSchema.safeParse({
				...minimal,
				imageMinRounds: 8,
				imageMaxRounds: 8,
			}).success,
		).toBe(true);
	});

	it("rejects a traffic-filter puzzleTolerance below the ladder", () => {
		const withProxyTolerance = (
			puzzleTolerance: number,
		): ReturnType<typeof ClientSettingsSchema.safeParse> =>
			ClientSettingsSchema.safeParse({
				...minimal,
				trafficFilter: { proxy: { action: "challenge", puzzleTolerance } },
			});
		expect(withProxyTolerance(5).success).toBe(false);
		expect(withProxyTolerance(6).success).toBe(true);
	});

	it("bounds puzzleTolerance to [6, 1000]", () => {
		expect(
			ClientSettingsSchema.safeParse({ ...minimal, puzzleTolerance: 5 })
				.success,
		).toBe(false);
		expect(parse({ ...minimal, puzzleTolerance: 6 }).puzzleTolerance).toBe(6);
		expect(parse({ ...minimal, puzzleTolerance: 1000 }).puzzleTolerance).toBe(
			1000,
		);
		expect(
			ClientSettingsSchema.safeParse({ ...minimal, puzzleTolerance: 1001 })
				.success,
		).toBe(false);
	});

	it("allows a zero autoBanScoreThreshold, which bans everything", () => {
		expect(
			parse({ ...minimal, autoBanScoreThreshold: 0 }).autoBanScoreThreshold,
		).toBe(0);
	});

	it("rejects a negative autoBanScoreThreshold", () => {
		expect(
			ClientSettingsSchema.safeParse({ ...minimal, autoBanScoreThreshold: -1 })
				.success,
		).toBe(false);
	});

	it("leaves the IP detector risk weight unset when absent, which the provider reads as 0", () => {
		expect(ipDetectorRiskWeightDefault).toBe(0);
		expect(parse(minimal).ipDetectorRiskWeight).toBeUndefined();
	});

	it("accepts an IP detector risk weight from 0 to 1", () => {
		expect(
			parse({ ...minimal, ipDetectorRiskWeight: 0 }).ipDetectorRiskWeight,
		).toBe(0);
		expect(
			parse({ ...minimal, ipDetectorRiskWeight: 0.5 }).ipDetectorRiskWeight,
		).toBe(0.5);
		expect(
			parse({ ...minimal, ipDetectorRiskWeight: 1 }).ipDetectorRiskWeight,
		).toBe(1);
	});

	it("rejects an IP detector risk weight outside 0 to 1", () => {
		for (const ipDetectorRiskWeight of [-0.1, 1.1]) {
			expect(
				ClientSettingsSchema.safeParse({ ...minimal, ipDetectorRiskWeight })
					.success,
			).toBe(false);
		}
	});

	it("accepts many domains and does not deduplicate them", () => {
		expect(parse({ domains: ["a.com", "a.com", "b.com"] }).domains).toEqual([
			"a.com",
			"a.com",
			"b.com",
		]);
	});
});

describe("detectionRuleActions", () => {
	it("accepts each action and leaves an unset rule unset", () => {
		for (const action of Object.values(DetectionRuleAction)) {
			expect(
				parse({
					...minimal,
					detectionRuleActions: { webRtcCloudBehindResidential: action },
				}).detectionRuleActions,
			).toEqual({ webRtcCloudBehindResidential: action });
		}
		expect(parse(minimal).detectionRuleActions).toBeUndefined();
	});

	it("rejects an unknown action", () => {
		expect(() =>
			parse({
				...minimal,
				detectionRuleActions: { webRtcCloudBehindResidential: "block" },
			}),
		).toThrow();
	});
	it("sets the challenge-page referer rule on its own", () => {
		expect(
			parse({
				...minimal,
				detectionRuleActions: {
					protectChallengeReferer: DetectionRuleAction.Challenge,
				},
			}).detectionRuleActions,
		).toEqual({ protectChallengeReferer: DetectionRuleAction.Challenge });
	});

	it("accepts off, shadow and challenge for the full-path referer rule, never deny", () => {
		for (const action of [
			DetectionRuleAction.Off,
			DetectionRuleAction.Shadow,
			DetectionRuleAction.Challenge,
		]) {
			expect(
				parse({ ...minimal, detectionRuleActions: { fullPathReferer: action } })
					.detectionRuleActions,
			).toEqual({ fullPathReferer: action });
		}
		expect(() =>
			parse({
				...minimal,
				detectionRuleActions: { fullPathReferer: DetectionRuleAction.Deny },
			}),
		).toThrow();
	});

	it("accepts off, shadow and challenge for the unmanaged-window rule, never deny", () => {
		for (const action of [
			DetectionRuleAction.Off,
			DetectionRuleAction.Shadow,
			DetectionRuleAction.Challenge,
		]) {
			expect(
				parse({
					...minimal,
					detectionRuleActions: { unmanagedWindowNoGpu: action },
				}).detectionRuleActions,
			).toEqual({ unmanagedWindowNoGpu: action });
		}
		expect(() =>
			parse({
				...minimal,
				detectionRuleActions: {
					unmanagedWindowNoGpu: DetectionRuleAction.Deny,
				},
			}),
		).toThrow();
	});

	it("accepts off, shadow and challenge for the browser UI height rule, never deny", () => {
		for (const action of [
			DetectionRuleAction.Off,
			DetectionRuleAction.Shadow,
			DetectionRuleAction.Challenge,
		]) {
			expect(
				parse({
					...minimal,
					detectionRuleActions: { browserUiHeightNoGpu: action },
				}).detectionRuleActions,
			).toEqual({ browserUiHeightNoGpu: action });
		}
		expect(() =>
			parse({
				...minimal,
				detectionRuleActions: {
					browserUiHeightNoGpu: DetectionRuleAction.Deny,
				},
			}),
		).toThrow();
	});

	it("keeps a list of whole browser UI heights", () => {
		expect(
			parse({
				...minimal,
				detectionRuleActions: { browserUiHeights: [81, 85] },
			}).detectionRuleActions,
		).toEqual({ browserUiHeights: [81, 85] });
		expect(
			parse({ ...minimal, detectionRuleActions: { browserUiHeights: [] } })
				.detectionRuleActions,
		).toEqual({ browserUiHeights: [] });
	});

	it.each([
		["a fraction", [81.5]],
		["a negative height", [-1]],
		["a height past the maximum", [MAX_BROWSER_UI_HEIGHT_PX + 1]],
		[
			"too many heights",
			Array.from({ length: MAX_BROWSER_UI_HEIGHTS + 1 }, (_, i: number) => i),
		],
	] as [string, number[]][])(
		"rejects %s in the browser UI heights",
		(_, browserUiHeights: number[]) => {
			expect(() =>
				parse({ ...minimal, detectionRuleActions: { browserUiHeights } }),
			).toThrow();
		},
	);
});

describe("IPValidationRulesSchema", () => {
	it("defaults to disabled with permissive actions", () => {
		const rules = IPValidationRulesSchema.parse({ actions: {} });
		expect(rules.enabled).toBe(false);
		expect(rules.actions.countryChangeAction).toBe(IPValidationAction.Allow);
		expect(rules.actions.cityChangeAction).toBe(IPValidationAction.Allow);
		expect(rules.actions.ispChangeAction).toBe(IPValidationAction.Allow);
	});

	it("rejects a distance or abuse breach by default", () => {
		const rules = IPValidationRulesSchema.parse({ actions: {} });
		expect(rules.actions.distanceExceedAction).toBe(IPValidationAction.Reject);
		expect(rules.actions.abuseScoreExceedAction).toBe(
			IPValidationAction.Reject,
		);
	});

	it("defaults the thresholds and the conjunction flag", () => {
		const rules = IPValidationRulesSchema.parse({ actions: {} });
		expect(rules.distanceThresholdKm).toBe(distanceThresholdKmDefault);
		expect(rules.abuseScoreThreshold).toBeUndefined();
		expect(rules.reputationScoreThreshold).toBe(
			ipValidationReputationScoreThresholdDefault,
		);
		expect(ipValidationReputationScoreThresholdDefault).toBe(0.26);
		expect(rules.requireAllConditions).toBe(false);
		expect(rules.forceConsistentIp).toBe(false);
	});

	it("bounds the reputation score threshold to a probability", () => {
		expect(
			IPValidationRulesSchema.safeParse({
				actions: {},
				reputationScoreThreshold: 1.2,
			}).success,
		).toBe(false);
		expect(
			IPValidationRulesSchema.safeParse({
				actions: {},
				reputationScoreThreshold: 0,
			}).success,
		).toBe(true);
	});

	it("fills in the default actions when a stored record has none", () => {
		const rules = IPValidationRulesSchema.parse({ enabled: false });
		expect(rules.actions).toEqual(
			IPValidationRulesSchema.parse({ actions: {} }).actions,
		);
	});

	it("gives a country override without actions an empty set", () => {
		const rules = IPValidationRulesSchema.parse({
			countryOverrides: { GB: { distanceThresholdKm: 500 } },
		});
		expect(rules.countryOverrides?.GB?.actions).toEqual({});
	});

	it("rejects a non-positive threshold", () => {
		expect(
			IPValidationRulesSchema.safeParse({ actions: {}, distanceThresholdKm: 0 })
				.success,
		).toBe(false);
		expect(
			IPValidationRulesSchema.safeParse({ actions: {}, abuseScoreThreshold: 0 })
				.success,
		).toBe(false);
	});

	it("rejects an unknown action", () => {
		expect(
			IPValidationRulesSchema.safeParse({
				actions: { countryChangeAction: "quarantine" },
			}).success,
		).toBe(false);
	});

	it("accepts per-country overrides, which do not inherit the defaults", () => {
		const rules = IPValidationRulesSchema.parse({
			actions: {},
			countryOverrides: {
				GB: { actions: { countryChangeAction: IPValidationAction.Flag } },
			},
		});
		expect(rules.countryOverrides?.GB?.actions.countryChangeAction).toBe(
			IPValidationAction.Flag,
		);
		// the override schema is deliberately non-recursive, so unset fields
		// stay undefined rather than picking up the top level defaults
		expect(rules.countryOverrides?.GB?.distanceThresholdKm).toBeUndefined();
	});
});

describe("deviceTypeFromUserAgent", () => {
	const cases: Array<[string, string, DeviceType]> = [
		[
			"macOS Chrome",
			"Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
			DeviceType.Desktop,
		],
		[
			"Windows Firefox",
			"Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0",
			DeviceType.Desktop,
		],
		[
			"iPhone Safari",
			"Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
			DeviceType.Mobile,
		],
		[
			"Android phone Chrome",
			"Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
			DeviceType.Mobile,
		],
		[
			// Carries a `Mobile/<build>` token, so it must be matched as a
			// tablet before the phone patterns get a look at it.
			"iPad Safari",
			"Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
			DeviceType.Tablet,
		],
		[
			// "Android without Mobile" is the only thing separating this from
			// the phone above.
			"Android tablet Chrome",
			"Mozilla/5.0 (Linux; Android 13; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
			DeviceType.Tablet,
		],
	];

	for (const [name, userAgent, expected] of cases) {
		it(`classifies ${name} as ${expected}`, () => {
			expect(deviceTypeFromUserAgent(userAgent)).toBe(expected);
		});
	}

	it("falls back to desktop for a missing or unrecognised user agent", () => {
		expect(deviceTypeFromUserAgent(undefined)).toBe(DeviceType.Desktop);
		expect(deviceTypeFromUserAgent("")).toBe(DeviceType.Desktop);
		expect(deviceTypeFromUserAgent("curl/8.4.0")).toBe(DeviceType.Desktop);
	});
});

describe("contextTypeFor", () => {
	it("crosses each device family with the webview flag", () => {
		expect(contextTypeFor(DeviceType.Desktop, false)).toBe(ContextType.Desktop);
		expect(contextTypeFor(DeviceType.Desktop, true)).toBe(
			ContextType.DesktopWebview,
		);
		expect(contextTypeFor(DeviceType.Mobile, false)).toBe(ContextType.Mobile);
		expect(contextTypeFor(DeviceType.Mobile, true)).toBe(
			ContextType.MobileWebview,
		);
		expect(contextTypeFor(DeviceType.Tablet, false)).toBe(ContextType.Tablet);
		expect(contextTypeFor(DeviceType.Tablet, true)).toBe(
			ContextType.TabletWebview,
		);
	});

	it("covers every device context exactly once", () => {
		const produced = Object.values(DeviceType).flatMap((device) => [
			contextTypeFor(device, false),
			contextTypeFor(device, true),
		]);
		expect(new Set(produced)).toEqual(new Set(deviceContextTypes));
		expect(produced).toHaveLength(deviceContextTypes.length);
	});
});

describe("EmailSpamRulesSchema", () => {
	it("is off by default with an empty blocklist", () => {
		const rules = EmailSpamRulesSchema.parse({});
		expect(rules.enabled).toBe(false);
		expect(rules.normaliseGmail).toBe(false);
		expect(rules.useDefaultPatterns).toBe(false);
		expect(rules.customRegexBlocklist).toEqual([]);
	});

	it("allows zero local part dots", () => {
		expect(
			EmailSpamRulesSchema.parse({ maxLocalPartDots: 0 }).maxLocalPartDots,
		).toBe(0);
	});

	it("rejects a negative or fractional dot count", () => {
		expect(
			EmailSpamRulesSchema.safeParse({ maxLocalPartDots: -1 }).success,
		).toBe(false);
		expect(
			EmailSpamRulesSchema.safeParse({ maxLocalPartDots: 1.5 }).success,
		).toBe(false);
	});

	it("accepts a simple pattern", () => {
		expect(
			EmailSpamRulesSchema.safeParse({ customRegexBlocklist: ["^spam"] })
				.success,
		).toBe(true);
	});

	it("rejects a syntactically invalid pattern", () => {
		expect(
			EmailSpamRulesSchema.safeParse({ customRegexBlocklist: ["("] }).success,
		).toBe(false);
	});

	it.each([
		["a lookahead", "(?=evil)"],
		["a lookbehind", "(?<=evil)"],
		["a negative lookahead", "(?!evil)"],
		["a large quantifier", "a{1000}"],
	])("rejects %s, which can hang the matcher", (_n: string, value: string) => {
		expect(
			EmailSpamRulesSchema.safeParse({ customRegexBlocklist: [value] }).success,
		).toBe(false);
	});

	it("caps the pattern length", () => {
		expect(
			EmailSpamRulesSchema.safeParse({
				customRegexBlocklist: ["a".repeat(257)],
			}).success,
		).toBe(false);
		expect(
			EmailSpamRulesSchema.safeParse({
				customRegexBlocklist: ["a".repeat(256)],
			}).success,
		).toBe(true);
	});

	it("caps the number of patterns", () => {
		expect(
			EmailSpamRulesSchema.safeParse({
				customRegexBlocklist: new Array(51).fill("a"),
			}).success,
		).toBe(false);
		expect(
			EmailSpamRulesSchema.safeParse({
				customRegexBlocklist: new Array(50).fill("a"),
			}).success,
		).toBe(true);
	});
});

describe("SpamFilterRulesSchema", () => {
	it("is off by default with no email rules", () => {
		const rules = SpamFilterRulesSchema.parse({});
		expect(rules.enabled).toBe(false);
		expect(rules.emailRules).toBeUndefined();
	});

	it("defaults the nested email rules once they are present", () => {
		const rules = SpamFilterRulesSchema.parse({
			enabled: true,
			emailRules: {},
		});
		expect(rules.emailRules?.enabled).toBe(false);
	});
});

describe("TrafficFilterSchema", () => {
	it("leaves every category unconfigured by default (submit-time abuser default is applied by resolveTrafficFilterCheck)", () => {
		const filter = TrafficFilterSchema.parse({});
		expect(filter.vpn).toBeUndefined();
		expect(filter.proxy).toBeUndefined();
		expect(filter.tor).toBeUndefined();
		expect(filter.abuser).toBeUndefined();
		expect(filter.datacenter).toBeUndefined();
		expect(filter.mobile).toBeUndefined();
		expect(filter.satellite).toBeUndefined();
		expect(filter.crawler).toBeUndefined();
	});

	it("skips the extras check on a validated dns path by default", () => {
		// otherwise every user on a public DoH resolver trips the rule
		expect(TrafficFilterSchema.parse({}).skipExtrasOnValidDnsPath).toBe(true);
	});

	it("leaves the deprecated abuser score threshold unset", () => {
		expect(TrafficFilterSchema.parse({}).abuserScoreThreshold).toBeUndefined();
	});

	it("bounds the abuser score threshold to a probability", () => {
		expect(
			TrafficFilterSchema.safeParse({ abuserScoreThreshold: 0 }).success,
		).toBe(true);
		expect(
			TrafficFilterSchema.safeParse({ abuserScoreThreshold: 1 }).success,
		).toBe(true);
		expect(
			TrafficFilterSchema.safeParse({ abuserScoreThreshold: 1.01 }).success,
		).toBe(false);
	});

	it("defaults the reputation score threshold to 0.98", () => {
		expect(trafficFilterReputationScoreThresholdDefault).toBe(0.98);
		expect(TrafficFilterSchema.parse({}).reputationScoreThreshold).toBe(
			trafficFilterReputationScoreThresholdDefault,
		);
	});

	it("bounds the reputation score threshold to a probability", () => {
		for (const [reputationScoreThreshold, ok] of [
			[0, true],
			[1, true],
			[1.01, false],
			[-0.01, false],
		] as const) {
			expect(
				TrafficFilterSchema.safeParse({ reputationScoreThreshold }).success,
			).toBe(ok);
		}
	});

	it("accepts an exception conditioned only on a minimum reputation score", () => {
		const filter = TrafficFilterSchema.parse({
			proxy: {
				action: TrafficFilterAction.Block,
				exceptions: [
					{ minReputationScore: 0.9, action: TrafficFilterAction.Block },
				],
			},
		});
		expect(filter.proxy?.exceptions?.[0]?.minReputationScore).toBe(0.9);
	});

	it("still parses a stored exception carrying only minAbuserScore", () => {
		const filter = TrafficFilterSchema.parse({
			proxy: {
				action: TrafficFilterAction.Block,
				exceptions: [
					{ minAbuserScore: 0.1, action: TrafficFilterAction.Block },
				],
			},
		});
		expect(filter.proxy?.exceptions?.[0]?.minAbuserScore).toBe(0.1);
	});

	it("upper-cases exception country codes", () => {
		const filter = TrafficFilterSchema.parse({
			proxy: {
				action: TrafficFilterAction.Block,
				exceptions: [
					{ countries: [" gb "], action: TrafficFilterAction.Challenge },
				],
			},
		});
		expect(filter.proxy?.exceptions?.[0]?.countries).toEqual(["GB"]);
	});

	it("accepts an exception conditioned only on mobile", () => {
		const filter = TrafficFilterSchema.parse({
			proxy: {
				action: TrafficFilterAction.Block,
				exceptions: [{ mobile: true, action: TrafficFilterAction.Challenge }],
			},
		});
		expect(filter.proxy?.exceptions?.[0]?.mobile).toBe(true);
	});

	it("accepts an exception conditioned only on the market", () => {
		const filter = TrafficFilterSchema.parse({
			proxy: {
				action: TrafficFilterAction.Block,
				exceptions: [
					{ inMarket: false, action: TrafficFilterAction.Challenge },
				],
			},
			marketCountries: ["gb"],
		});
		expect(filter.proxy?.exceptions?.[0]?.inMarket).toBe(false);
		expect(filter.marketCountries).toEqual(["GB"]);
	});

	it.each([
		[{ action: TrafficFilterAction.Challenge }],
		[{ countries: [], action: TrafficFilterAction.Challenge }],
		[{ countries: ["GBR"], action: TrafficFilterAction.Challenge }],
		[{ minAbuserScore: 1.5, action: TrafficFilterAction.Block }],
		[{ minReputationScore: 1.5, action: TrafficFilterAction.Block }],
	])("rejects an invalid exception %o", (exception: object) => {
		expect(
			TrafficFilterSchema.safeParse({
				proxy: { action: TrafficFilterAction.Block, exceptions: [exception] },
			}).success,
		).toBe(false);
	});

	it("leaves the allow and deny lists absent by default", () => {
		const filter = TrafficFilterSchema.parse({});
		expect(filter.datacenterNameAllowlist).toBeUndefined();
		expect(filter.datacenterNameDenylist).toBeUndefined();
	});

	it.each(["nameAllowlist", "nameDenylist"])(
		"accepts %s on every category and rejects an empty or overlong entry",
		(key: string) => {
			for (const category of [
				"vpn",
				"proxy",
				"tor",
				"abuser",
				"datacenter",
				"mobile",
				"satellite",
				"crawler",
			]) {
				const withList = (list: string[]): boolean =>
					TrafficFilterSchema.safeParse({
						[category]: { action: TrafficFilterAction.Block, [key]: list },
					}).success;
				expect(withList(["VPN by Google"])).toBe(true);
				expect(withList([])).toBe(true);
				expect(withList([""])).toBe(false);
				expect(withList(["a".repeat(129)])).toBe(false);
				expect(withList(new Array(51).fill("a"))).toBe(false);
			}
		},
	);

	it.each(["datacenterNameAllowlist", "datacenterNameDenylist"])(
		"rejects an empty or overlong entry in %s",
		(key: string) => {
			expect(TrafficFilterSchema.safeParse({ [key]: [""] }).success).toBe(
				false,
			);
			expect(
				TrafficFilterSchema.safeParse({ [key]: ["a".repeat(129)] }).success,
			).toBe(false);
			expect(
				TrafficFilterSchema.safeParse({ [key]: new Array(51).fill("a") })
					.success,
			).toBe(false);
			expect(TrafficFilterSchema.safeParse({ [key]: [] }).success).toBe(true);
		},
	);
});

describe("HoneypotSettingsSchema", () => {
	it("is off by default and encodes with morse", () => {
		const honeypot = HoneypotSettingsSchema.parse({});
		expect(honeypot.enabled).toBe(false);
		expect(honeypot.encodingType).toBe(honeypotEncodingTypeDefault);
		expect(honeypotEncodingTypeDefault).toBe(EncodingType.morse);
		expect(honeypot.question).toBeUndefined();
	});

	it("accepts every encoding", () => {
		for (const encodingType of Object.values(EncodingType)) {
			expect(HoneypotSettingsSchema.parse({ encodingType }).encodingType).toBe(
				encodingType,
			);
		}
	});

	it("rejects an unknown encoding", () => {
		expect(
			HoneypotSettingsSchema.safeParse({ encodingType: "rot13" }).success,
		).toBe(false);
	});
});

describe("per-type captcha timeouts", () => {
	const site: CaptchaTimeoutSettings = {
		solutionTimeout: 60000,
		verifiedTimeout: 120000,
		captchaTimeouts: {
			puzzle: { solutionTimeout: 20000, verifiedTimeout: 45000 },
			iconOrder: { solutionTimeout: 30000 },
		},
	};

	it("uses a type's own windows", () => {
		expect(resolveSolutionTimeout(site, CaptchaType.puzzle)).toBe(20000);
		expect(resolveVerifiedTimeout(site, CaptchaType.puzzle)).toBe(45000);
	});

	it("keeps the site-wide window a type leaves unset", () => {
		expect(resolveSolutionTimeout(site, CaptchaType.iconOrder)).toBe(30000);
		expect(resolveVerifiedTimeout(site, CaptchaType.iconOrder)).toBe(120000);
	});

	it("keeps both site-wide windows for a type with no entry", () => {
		expect(resolveSolutionTimeout(site, CaptchaType.pow)).toBe(60000);
		expect(resolveVerifiedTimeout(site, CaptchaType.pow)).toBe(120000);
	});

	it("falls back to verifiedTimeout on a record with no solutionTimeout", () => {
		expect(
			resolveSolutionTimeout({ verifiedTimeout: 90000 }, CaptchaType.audio),
		).toBe(90000);
	});

	it.each([999, 600001, 1500.5])("rejects a %d ms window", (ms) => {
		expect(
			ClientSettingsSchema.safeParse({
				domains: ["example.com"],
				captchaTimeouts: { puzzle: { solutionTimeout: ms } },
			}).success,
		).toBe(false);
	});

	it("parses per-type windows on the site settings", () => {
		expect(
			ClientSettingsSchema.parse({
				domains: ["example.com"],
				captchaTimeouts: { iconOrder: { verifiedTimeout: 30000 } },
			}).captchaTimeouts,
		).toEqual({ iconOrder: { verifiedTimeout: 30000 } });
	});
});

describe("image round bounds", () => {
	it("clamps a requested count into the configured bounds", () => {
		const bounds = { imageMinRounds: 3, imageMaxRounds: 8 };
		expect(clampImageRounds(1, bounds)).toBe(3);
		expect(clampImageRounds(5, bounds)).toBe(5);
		expect(clampImageRounds(99, bounds)).toBe(8);
	});

	it("rounds a fractional request to a whole number of rounds", () => {
		expect(
			clampImageRounds(4.4, { imageMinRounds: 2, imageMaxRounds: 8 }),
		).toBe(4);
		expect(
			clampImageRounds(4.5, { imageMinRounds: 2, imageMaxRounds: 8 }),
		).toBe(5);
	});

	it("falls back to the floor for a non-finite request", () => {
		// A NaN here is an upstream bug, not a signal about the user — it must
		// not hand a real user the maximum, nor reach the session record.
		expect(
			clampImageRounds(Number.NaN, { imageMinRounds: 3, imageMaxRounds: 8 }),
		).toBe(3);
	});

	it("uses the schema defaults when a record stores neither bound", () => {
		expect(resolveImageRoundsBounds({})).toEqual({
			min: imageMinRoundsDefault,
			max: imageMaxRoundsDefault,
		});
	});

	it("lets the cap win when a legacy record's floor exceeds it", () => {
		// `imageMinRounds` post-dates `imageMaxRounds`, so a stored record can
		// carry a defaulted floor above a cap an operator has since lowered.
		expect(resolveImageRoundsBounds({ imageMaxRounds: 1 })).toEqual({
			min: 1,
			max: 1,
		});
		expect(clampImageRounds(5, { imageMinRounds: 9, imageMaxRounds: 4 })).toBe(
			4,
		);
	});
});

describe("IconOrderSettingsSchema", () => {
	it("accepts a partial override without restating the defaults", () => {
		const parsed = IconOrderSettingsSchema.parse({ decoyCount: 2 });
		expect(parsed.decoyCount).toBe(2);
		expect(parsed.targetCount).toBeUndefined();
	});

	it("rejects a targets+decoys total the glyph vocabulary cannot supply", () => {
		expect(() =>
			IconOrderSettingsSchema.parse({ targetCount: 6, decoyCount: 6 }),
		).toThrow();
	});

	it("counts the defaults when only one side of the pair is overridden", () => {
		expect(() =>
			IconOrderSettingsSchema.parse({ targetCount: 6 }),
		).not.toThrow();
		expect(() => IconOrderSettingsSchema.parse({ decoyCount: 8 })).toThrow();
	});

	it("bounds the render tunables", () => {
		expect(() => IconOrderSettingsSchema.parse({ targetCount: 1 })).toThrow();
		expect(() => IconOrderSettingsSchema.parse({ iconOpacity: 0 })).toThrow();
		expect(() => IconOrderSettingsSchema.parse({ strokeWidth: 0 })).toThrow();
		expect(() => IconOrderSettingsSchema.parse({ haloOpacity: 1.5 })).toThrow();
	});
});

describe("ClientSettingsSchema icon-order fields", () => {
	it("defaults the owner's icon-order preference on, like image and puzzle", () => {
		const parsed = parse(minimal);
		expect(parsed.frictionlessTypes.iconOrder).toBe(true);
		expect(resolveFrictionlessTypes(undefined).iconOrder).toBe(true);
		expect(
			resolveFrictionlessTypes({ image: true, puzzle: true }).iconOrder,
		).toBe(true);
		expect(resolveFrictionlessTypes({ iconOrder: false }).iconOrder).toBe(
			false,
		);
	});

	it("defaults the tolerance to a size-relative radius", () => {
		const parsed = parse(minimal);
		expect(parsed.iconOrderTolerance).toBe(iconOrderToleranceDefault);
		expect(parsed.iconOrder).toBeUndefined();
	});

	it("keeps a site-wide render override", () => {
		const parsed = parse({
			...minimal,
			iconOrder: { targetCount: 4, decoyCount: 3 },
		});
		expect(parsed.iconOrder).toEqual({ targetCount: 4, decoyCount: 3 });
	});

	it("rejects a tolerance outside the field bounds", () => {
		expect(() => parse({ ...minimal, iconOrderTolerance: 0 })).toThrow();
		expect(() => parse({ ...minimal, iconOrderTolerance: 13 })).toThrow();
	});

	it("accepts the ceiling the end-to-end specs rely on", () => {
		expect(
			parse({ ...minimal, iconOrderTolerance: 12 }).iconOrderTolerance,
		).toBe(12);
	});
});

describe("AudioSettingsSchema", () => {
	it("accepts a partial override without restating the defaults", () => {
		const parsed = AudioSettingsSchema.parse({ digitCount: 6 });
		expect(parsed.digitCount).toBe(6);
		expect(parsed.noiseSnrDb).toBeUndefined();
	});

	it("bounds the render tunables", () => {
		expect(() => AudioSettingsSchema.parse({ digitCount: 2 })).toThrow();
		expect(() => AudioSettingsSchema.parse({ digitCount: 9 })).toThrow();
		expect(() => AudioSettingsSchema.parse({ noiseSnrDb: 2 })).toThrow();
		expect(() => AudioSettingsSchema.parse({ babbleGain: 0.7 })).toThrow();
		expect(() => AudioSettingsSchema.parse({ babbleVoices: 5 })).toThrow();
		expect(() => AudioSettingsSchema.parse({ reverbMix: 0.7 })).toThrow();
		expect(() => AudioSettingsSchema.parse({ gapMs: 1501 })).toThrow();
	});
});

describe("ClientSettingsSchema audio fields", () => {
	it("leaves the accessibility alternative unset, which means off", () => {
		const parsed = parse(minimal);
		expect(parsed.audioAccessibilityEnabled).toBeUndefined();
		expect(parsed.audio).toBeUndefined();
	});

	it("keeps an explicit opt-in", () => {
		expect(
			parse({ ...minimal, audioAccessibilityEnabled: true })
				.audioAccessibilityEnabled,
		).toBe(true);
	});

	it("keeps a site-wide render override", () => {
		const parsed = parse({ ...minimal, audio: { digitCount: 4, gapMs: 400 } });
		expect(parsed.audio).toEqual({ digitCount: 4, gapMs: 400 });
	});

	it("rejects a render override outside the field bounds", () => {
		expect(() => parse({ ...minimal, audio: { digitCount: 12 } })).toThrow();
	});
});

describe("captcha type feature flags", () => {
	it("allows puzzle by default", () => {
		expect(captchaTypeFeatureFlagDefaults[CaptchaType.puzzle]).toBe(true);
		expect(isCaptchaTypeFeatureEnabled(CaptchaType.puzzle, undefined)).toBe(
			true,
		);
		expect(isCaptchaTypeFeatureEnabled(CaptchaType.puzzle, {})).toBe(true);
	});

	it("keeps icon-order off unless its flag is true", () => {
		expect(captchaTypeFeatureFlagDefaults[CaptchaType.iconOrder]).toBe(false);
		expect(isCaptchaTypeFeatureEnabled(CaptchaType.iconOrder, undefined)).toBe(
			false,
		);
		expect(isCaptchaTypeFeatureEnabled(CaptchaType.iconOrder, {})).toBe(false);
		expect(
			isCaptchaTypeFeatureEnabled(CaptchaType.iconOrder, { iconOrder: true }),
		).toBe(true);
	});

	it("keeps audio off unless its flag is true", () => {
		expect(captchaTypeFeatureFlagDefaults[CaptchaType.audio]).toBe(false);
		expect(isCaptchaTypeFeatureEnabled(CaptchaType.audio, undefined)).toBe(
			false,
		);
		expect(
			isCaptchaTypeFeatureEnabled(CaptchaType.audio, { audio: true }),
		).toBe(true);
	});

	it("never makes audio a type the frictionless flow can serve", () => {
		expect(
			resolveAllowedCaptchaTypes({
				captchaTypeFeatureFlags: { audio: true },
			}),
		).not.toHaveProperty(CaptchaType.audio);
	});

	it("disallows puzzle only when the flag is false", () => {
		expect(
			isCaptchaTypeFeatureEnabled(CaptchaType.puzzle, { puzzle: false }),
		).toBe(false);
		expect(
			isCaptchaTypeFeatureEnabled(CaptchaType.puzzle, { puzzle: true }),
		).toBe(true);
	});

	it("leaves types without a flag enabled", () => {
		for (const type of [
			CaptchaType.pow,
			CaptchaType.image,
			CaptchaType.frictionless,
		]) {
			expect(isCaptchaTypeFeatureEnabled(type, { puzzle: false })).toBe(true);
		}
	});

	it("is absent from parsed settings unless set", () => {
		const parsed = ClientSettingsSchema.parse({ domains: ["example.com"] });
		expect(parsed).not.toHaveProperty("captchaTypeFeatureFlags");
		expect(
			ClientSettingsSchema.parse({
				domains: ["example.com"],
				captchaTypeFeatureFlags: { puzzle: false },
			}).captchaTypeFeatureFlags,
		).toEqual({ puzzle: false });
	});
});

describe("resolveAllowedCaptchaTypes", () => {
	it("allows image and puzzle, but not icon-order, when nothing is configured", () => {
		expect(resolveAllowedCaptchaTypes(undefined)).toEqual({
			image: true,
			puzzle: true,
			iconOrder: false,
		});
		expect(resolveAllowedCaptchaTypes({})).toEqual({
			image: true,
			puzzle: true,
			iconOrder: false,
		});
	});

	it("matches the owner's frictionlessTypes when no flag is set", () => {
		for (const image of [true, false]) {
			for (const puzzle of [true, false]) {
				expect(
					resolveAllowedCaptchaTypes({ frictionlessTypes: { image, puzzle } }),
				).toEqual({ image, puzzle, iconOrder: false });
			}
		}
	});

	it("lets the feature flag override the owner's choice", () => {
		expect(
			resolveAllowedCaptchaTypes({
				frictionlessTypes: { image: true, puzzle: true },
				captchaTypeFeatureFlags: { puzzle: false },
			}),
		).toEqual({ image: true, puzzle: false, iconOrder: false });
	});

	it("allows icon-order only when the feature flag and the owner both do", () => {
		expect(
			resolveAllowedCaptchaTypes({
				frictionlessTypes: { image: true, puzzle: true, iconOrder: true },
			}).iconOrder,
		).toBe(false);
		expect(
			resolveAllowedCaptchaTypes({
				captchaTypeFeatureFlags: { iconOrder: true },
			}).iconOrder,
		).toBe(true);
		expect(
			resolveAllowedCaptchaTypes({
				frictionlessTypes: { image: true, puzzle: true, iconOrder: false },
				captchaTypeFeatureFlags: { iconOrder: true },
			}).iconOrder,
		).toBe(false);
	});

	it("allows icon-order on a free site unless its flag says otherwise", () => {
		expect(resolveAllowedCaptchaTypes({}, Tier.Free).iconOrder).toBe(true);
		expect(
			resolveAllowedCaptchaTypes(
				{ captchaTypeFeatureFlags: { iconOrder: false } },
				Tier.Free,
			).iconOrder,
		).toBe(false);
		expect(
			resolveAllowedCaptchaTypes(
				{ frictionlessTypes: { image: true, puzzle: true, iconOrder: false } },
				Tier.Free,
			).iconOrder,
		).toBe(false);
	});

	it("keeps icon-order off by default on paid sites", () => {
		for (const tier of [Tier.Professional, Tier.Enterprise]) {
			expect(resolveAllowedCaptchaTypes({}, tier).iconOrder).toBe(false);
		}
	});

	it("never lets the feature flag re-enable a type the owner switched off", () => {
		expect(
			resolveAllowedCaptchaTypes({
				frictionlessTypes: { image: true, puzzle: false },
				captchaTypeFeatureFlags: { puzzle: true },
			}),
		).toEqual({ image: true, puzzle: false, iconOrder: false });
	});
});

describe("widget feature flags", () => {
	it("leaves the puzzle image switch off by default", () => {
		expect(widgetFeatureFlagDefaults.puzzleImageSwitch).toBe(false);
		expect(isWidgetFeatureEnabled("puzzleImageSwitch", undefined)).toBe(false);
		expect(isWidgetFeatureEnabled("puzzleImageSwitch", {})).toBe(false);
	});

	it("turns the puzzle image switch on only when the flag is true", () => {
		expect(
			isWidgetFeatureEnabled("puzzleImageSwitch", { puzzleImageSwitch: true }),
		).toBe(true);
		expect(
			isWidgetFeatureEnabled("puzzleImageSwitch", {
				puzzleImageSwitch: false,
			}),
		).toBe(false);
	});

	it("is absent from parsed settings unless set", () => {
		const parsed = ClientSettingsSchema.parse({ domains: ["example.com"] });
		expect(parsed).not.toHaveProperty("widgetFeatureFlags");
		expect(
			ClientSettingsSchema.parse({
				domains: ["example.com"],
				widgetFeatureFlags: { puzzleImageSwitch: true },
			}).widgetFeatureFlags,
		).toEqual({ puzzleImageSwitch: true });
	});
});

describe("withMarketCountries", () => {
	const settings = (trafficFilter?: object): Settings =>
		ClientSettingsSchema.parse({ domains: ["example.com"], trafficFilter });

	it("sets the account's market on the traffic filter", () => {
		const result = withMarketCountries(settings({}), ["GB", "IE"]);
		expect(result.trafficFilter?.marketCountries).toEqual(["GB", "IE"]);
	});

	it("replaces a stale copy saved on the site", () => {
		const stale = settings({ marketCountries: ["FR"] });
		expect(
			withMarketCountries(stale, ["GB"]).trafficFilter?.marketCountries,
		).toEqual(["GB"]);
		expect(
			withMarketCountries(stale, []).trafficFilter?.marketCountries,
		).toBeUndefined();
		expect(
			withMarketCountries(stale, undefined).trafficFilter?.marketCountries,
		).toBeUndefined();
	});

	it("leaves a site without a traffic filter alone", () => {
		const bare = settings();
		expect(withMarketCountries(bare, ["GB"])).toBe(bare);
	});
});

describe("SiteAppearanceSchema", () => {
	it("accepts the look a site saves in the portal", () => {
		const appearance = {
			theme: "dark",
			shape: "square",
			font: "Inter, sans-serif",
			palette: { primary: "#0a7d3b", textSecondary: "#555" },
		};
		expect(SiteAppearanceSchema.parse(appearance)).toEqual(appearance);
	});

	it.each([
		{ palette: { primary: "red" } },
		{ palette: { surface: "#12345" } },
		{ shape: "blob" },
		{ theme: "blue" },
		{ font: "x;}body{display:none" },
		{ font: "url(https://example.com/font)" },
		{ font: "a".repeat(201) },
	])("refuses %o", (appearance) => {
		expect(SiteAppearanceSchema.safeParse(appearance).success).toBe(false);
	});

	it("is kept with the rest of a site's settings", () => {
		const parsed = parse({
			domains: ["example.com"],
			appearance: { shape: "square" },
		});
		expect(parsed.appearance).toEqual({ shape: "square" });
		expect(parse({ domains: ["example.com"] }).appearance).toBeUndefined();
	});
});
