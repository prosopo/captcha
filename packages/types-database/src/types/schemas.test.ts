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
	MAX_PAD_BYTES,
	ScheduledTaskNames,
	ScheduledTaskStatus,
	Tier,
	TrafficFilterAction,
	captchaTypeDefault,
	domainsDefault,
	powDifficultyDefault,
} from "@prosopo/types";
import { Long } from "bson";
import mongoose, { type IndexDefinition, type Schema } from "mongoose";
import { describe, expect, it } from "vitest";
import { BannedDomainRecordSchema } from "./bannedDomain.js";
import {
	StoredAudioCaptchaRecordSchema,
	StoredIconOrderCaptchaRecordSchema,
	StoredPoWCaptchaRecordSchema,
	StoredPuzzleCaptchaRecordSchema,
	StoredSessionRecordSchema,
	StoredUserCommitmentRecordSchema,
} from "./captcha.js";
import { UserDataSchema, UserSettingsSchema } from "./client.js";
import {
	AudioCaptchaRecordSchema,
	CaptchaRecordSchema,
	ClientRecordSchema,
	CompositeIpAddressRecordSchemaObj,
	IconOrderCaptchaRecordSchema,
	PoWCaptchaRecordSchema,
	PuzzleCaptchaRecordSchema,
	ScheduledTaskRecordSchema,
	ScheduledTaskSchema,
	SessionRecordSchema,
	UserCommitmentRecordSchema,
	UserSolutionRecordSchema,
} from "./provider.js";
import { SpamEmailDomainRecordSchema } from "./spamEmailDomain.js";

/** Every index declared on a schema, as (fields, options) pairs. */
const indexesOf = (
	schema: Schema,
): [IndexDefinition, Record<string, unknown>][] => schema.indexes();

const hasIndexOn = (schema: Schema, field: string): boolean =>
	indexesOf(schema).some(([fields]) => field in fields);

const indexOptions = (
	schema: Schema,
	field: string,
): Record<string, unknown> | undefined =>
	indexesOf(schema).find(([fields]) => field in fields)?.[1];

/** Validate a plain object against a schema without touching a database. */
const validate = (
	schema: Schema,
	doc: Record<string, unknown>,
	// biome-ignore lint/suspicious/noExplicitAny: mongoose models are generic over the document
): any => {
	// Model names must be unique per connection, so derive one per call.
	const name = `T${modelCounter++}`;
	const model = mongoose.model(name, schema.clone());
	const instance = new model(doc);
	return instance;
};

let modelCounter = 0;

const errorPaths = (error: mongoose.Error.ValidationError | null): string[] =>
	Object.keys(error?.errors ?? {}).sort();

describe("BannedDomainRecordSchema", () => {
	it("requires a domain", () => {
		expect(
			errorPaths(validate(BannedDomainRecordSchema, {}).validateSync()),
		).toEqual(["domain"]);
	});

	it("accepts a domain", () => {
		expect(
			validate(BannedDomainRecordSchema, {
				domain: "bad.example",
			}).validateSync(),
		).toBeUndefined();
	});

	it("indexes the domain exactly once, via the unique constraint", () => {
		// `unique: true` already builds the index; a second `.index()` call
		// made mongoose warn about a duplicate on every process start.
		expect(BannedDomainRecordSchema.path("domain").options.unique).toBe(true);
		expect(indexesOf(BannedDomainRecordSchema)).toEqual([
			[{ domain: 1 }, { unique: true }],
		]);
	});

	it("rejects an empty domain only if the string is absent, not blank", () => {
		// Mongoose treats "" as missing for a required String path, which is
		// what stops a blank row from being inserted.
		expect(
			errorPaths(
				validate(BannedDomainRecordSchema, { domain: "" }).validateSync(),
			),
		).toEqual(["domain"]);
	});
});

describe("SpamEmailDomainRecordSchema", () => {
	it("mirrors the banned-domain schema", () => {
		expect(
			errorPaths(validate(SpamEmailDomainRecordSchema, {}).validateSync()),
		).toEqual(["domain"]);
		expect(SpamEmailDomainRecordSchema.path("domain").options.unique).toBe(
			true,
		);
		expect(indexesOf(SpamEmailDomainRecordSchema)).toHaveLength(1);
	});
});

describe("ClientRecordSchema", () => {
	it("requires a tier drawn from the Tier enum", () => {
		expect(errorPaths(validate(ClientRecordSchema, {}).validateSync())).toEqual(
			["tier"],
		);
		expect(
			errorPaths(
				validate(ClientRecordSchema, { tier: "platinum" }).validateSync(),
			),
		).toEqual(["tier"]);
		expect(
			validate(ClientRecordSchema, { tier: Tier.Free }).validateSync(),
		).toBeUndefined();
	});

	it("indexes the account", () => {
		expect(hasIndexOn(ClientRecordSchema, "account")).toBe(true);
	});
});

describe("CompositeIpAddressRecordSchemaObj", () => {
	const ipSchema = new mongoose.Schema(CompositeIpAddressRecordSchemaObj);

	it("requires the lower half but not the upper", () => {
		// IPv4 addresses only occupy the lower half, so `upper` has to stay
		// optional or every v4 record would fail validation.
		expect(ipSchema.path("lower").isRequired).toBe(true);
		expect(ipSchema.path("upper").isRequired).toBeFalsy();
	});

	it("stringifies a bigint so Decimal128 does not lose precision", () => {
		const doc = validate(ipSchema, {
			lower: 2n ** 63n + 1n,
			type: "v6",
		});
		expect(doc.lower.toString()).toBe((2n ** 63n + 1n).toString());
	});

	it("unpacks a BSON Long into its unsigned decimal string", () => {
		const doc = validate(ipSchema, {
			lower: Long.fromString("18446744073709551615", true),
			type: "v6",
		});
		expect(doc.lower.toString()).toBe("18446744073709551615");
	});

	it("passes a plain number straight through", () => {
		const doc = validate(ipSchema, { lower: 3232235777, type: "v4" });
		expect(doc.lower.toString()).toBe("3232235777");
	});

	it("passes a decimal string straight through", () => {
		const doc = validate(ipSchema, { lower: "3232235777", type: "v4" });
		expect(doc.lower.toString()).toBe("3232235777");
	});

	it("requires the address type", () => {
		expect(errorPaths(validate(ipSchema, { lower: 1 }).validateSync())).toEqual(
			["type"],
		);
	});
});

describe("CaptchaRecordSchema", () => {
	const captcha = {
		captchaId: "id",
		captchaContentId: "content",
		datasetId: "dataset",
		datasetContentId: "datasetContent",
		solved: true,
		target: "bus",
		salt: "0x01",
		items: [{ hash: "h", data: "d", type: "image" }],
	};

	it("accepts a fully populated captcha", () => {
		expect(
			validate(CaptchaRecordSchema, captcha).validateSync(),
		).toBeUndefined();
	});

	it("names every missing required field at once", () => {
		expect(
			errorPaths(validate(CaptchaRecordSchema, {}).validateSync()),
		).toEqual([
			"captchaContentId",
			"captchaId",
			"datasetContentId",
			"datasetId",
			"salt",
			"solved",
			"target",
		]);
	});

	it("treats the asset URI and the random key as optional", () => {
		// randomKey is backfilled by a scheduled job, so pre-existing rows have
		// none and must still validate.
		expect(CaptchaRecordSchema.path("assetURI").isRequired).toBeFalsy();
		expect(CaptchaRecordSchema.path("randomKey").isRequired).toBeFalsy();
	});

	it("requires every field of an embedded item", () => {
		const doc = validate(CaptchaRecordSchema, {
			...captcha,
			items: [{ hash: "h" }],
		});
		expect(errorPaths(doc.validateSync())).toEqual([
			"items.0.data",
			"items.0.type",
		]);
	});

	it("accepts an empty item list", () => {
		expect(
			validate(CaptchaRecordSchema, { ...captcha, items: [] }).validateSync(),
		).toBeUndefined();
	});

	it("gives embedded items no id of their own", () => {
		const doc = validate(CaptchaRecordSchema, captcha);
		expect(doc.items[0]._id).toBeUndefined();
	});

	it("carries the compound index that powers random sampling", () => {
		// getRandomCaptcha range-scans this index rather than running $sample
		// over the whole matched set.
		const compound = indexesOf(CaptchaRecordSchema).find(
			([fields]) =>
				"datasetId" in fields && "solved" in fields && "randomKey" in fields,
		);
		expect(compound).toBeDefined();
	});
});

describe("UserSolutionRecordSchema", () => {
	const solution = {
		captchaId: "id",
		captchaContentId: "content",
		salt: "0x01",
		solution: ["a", "b"],
		processed: false,
		checked: false,
		commitmentId: "commitment",
	};

	it("accepts a complete solution", () => {
		expect(
			validate(UserSolutionRecordSchema, solution).validateSync(),
		).toBeUndefined();
	});

	it("stamps createdAt so the TTL has something to expire", () => {
		const doc = validate(UserSolutionRecordSchema, solution);
		expect(doc.createdAt).toBeInstanceOf(Date);
	});

	it("expires solutions after four weeks", () => {
		expect(UserSolutionRecordSchema.path("createdAt").options.expires).toBe(
			60 * 60 * 24 * 7 * 4,
		);
	});

	it("is embedded, so it carries no id", () => {
		const doc = validate(UserSolutionRecordSchema, solution);
		expect(doc._id).toBeUndefined();
	});
});

describe("ScheduledTaskSchema", () => {
	const task = {
		processName: ScheduledTaskNames.BatchCommitment,
		datetime: new Date(),
		status: ScheduledTaskStatus.Running,
	};

	it("accepts a minimal task", () => {
		expect(ScheduledTaskSchema.safeParse(task).success).toBe(true);
	});

	it("rejects a process name outside the enum", () => {
		expect(
			ScheduledTaskSchema.safeParse({ ...task, processName: "nope" }).success,
		).toBe(false);
	});

	it("rejects a status outside the enum", () => {
		expect(
			ScheduledTaskSchema.safeParse({ ...task, status: "nope" }).success,
		).toBe(false);
	});

	it("rejects a datetime that is not a Date", () => {
		expect(
			ScheduledTaskSchema.safeParse({ ...task, datetime: Date.now() }).success,
		).toBe(false);
	});

	it("accepts an optional result carrying arbitrary data", () => {
		const parsed = ScheduledTaskSchema.safeParse({
			...task,
			updated: new Date(),
			result: { data: { rows: 3 }, error: "partial" },
		});
		expect(parsed.success).toBe(true);
	});

	it("accepts an empty result object", () => {
		expect(ScheduledTaskSchema.safeParse({ ...task, result: {} }).success).toBe(
			true,
		);
	});
});

describe("ScheduledTaskRecordSchema", () => {
	it("requires the process name and status", () => {
		expect(
			errorPaths(validate(ScheduledTaskRecordSchema, {}).validateSync()),
		).toEqual(["datetime", "processName", "status"]);
	});

	it("expires task records after a week", () => {
		expect(ScheduledTaskRecordSchema.path("datetime").options.expires).toBe(
			60 * 60 * 24 * 7,
		);
	});

	it("indexes the process name on its own and with the status", () => {
		const indexes = indexesOf(ScheduledTaskRecordSchema).map(([fields]) =>
			Object.keys(fields).join(","),
		);
		expect(indexes).toContain("processName");
		expect(indexes).toContain("processName,status");
	});
});

describe("PoWCaptchaRecordSchema", () => {
	it("requires the challenge and both accounts", () => {
		const paths = errorPaths(
			validate(PoWCaptchaRecordSchema, {}).validateSync(),
		);
		expect(paths).toContain("challenge");
		expect(paths).toContain("dappAccount");
		expect(paths).toContain("userAccount");
	});

	it("leaves every outcome timestamp optional, since they arrive later", () => {
		for (const field of [
			"submittedAtTimestamp",
			"verifiedAtTimestamp",
			"failedAtTimestamp",
			"lastUpdatedTimestamp",
		]) {
			expect(PoWCaptchaRecordSchema.path(field).isRequired).toBeFalsy();
		}
	});

	it("indexes the challenge for lookup by id", () => {
		expect(hasIndexOn(PoWCaptchaRecordSchema, "challenge")).toBe(true);
	});

	it("uses a partial index for the pending-stage sweep", () => {
		// A full index would carry every record; the sweep only ever queries
		// the handful with pendingStage set.
		expect(indexOptions(PoWCaptchaRecordSchema, "pendingStage")).toMatchObject({
			partialFilterExpression: { pendingStage: true },
		});
	});

	// `strict: true` drops undeclared paths without complaining, so a field
	// missing from the schema is written by the provider and never stored.
	// These assert the whole fingerprint summary survives the schema.
	it("keeps every field of a fingerprint summary", () => {
		const summary = {
			root: "0xroot",
			groupHash: "0xgroup",
			bucketId: "9f1c3a0e7b2d4c6a8e0f1a2b3c4d5e6f",
			colorDepth: 24,
			hardwareConcurrency: 8,
			disclosed: {
				timezone: "Europe/London",
				languages: '[["en-GB"]]',
				architecture: 127,
				cookiesEnabled: true,
				sessionStorage: true,
				localStorage: false,
			},
		};

		const doc = validate(PoWCaptchaRecordSchema, {
			challenge: "0x1___100000___5Gx___5Gy",
			dappAccount: "5Gx",
			userAccount: "5Gy",
			fingerprintSummary: summary,
		});

		expect(doc.validateSync()?.errors.fingerprintSummary).toBeUndefined();
		expect(doc.toObject().fingerprintSummary).toStrictEqual(summary);
	});

	it("stores a summary that disclosed no bucket", () => {
		const doc = validate(PoWCaptchaRecordSchema, {
			challenge: "0x1___100000___5Gx___5Gy",
			dappAccount: "5Gx",
			userAccount: "5Gy",
			fingerprintSummary: { root: "0xroot", groupHash: "0xgroup" },
		});

		expect(doc.toObject().fingerprintSummary).toStrictEqual({
			root: "0xroot",
			groupHash: "0xgroup",
		});
	});

	it("leaves the fingerprint summary optional, since not every client proves one", () => {
		expect(
			PoWCaptchaRecordSchema.path("fingerprintSummary").isRequired,
		).toBeFalsy();
	});
});

describe("SessionRecordSchema", () => {
	it("requires the session id", () => {
		expect(
			errorPaths(validate(SessionRecordSchema, {}).validateSync()),
		).toContain("sessionId");
	});

	it("defaults the boolean flags rather than requiring them", () => {
		const doc = validate(SessionRecordSchema, {
			sessionId: "s",
			createdAt: new Date(),
		});
		expect(doc.webView).toBe(false);
		expect(doc.iFrame).toBe(false);
		expect(doc.decryptedHeadHash).toBe("");
	});

	it("constrains the session id to be unique", () => {
		expect(indexOptions(SessionRecordSchema, "sessionId")).toMatchObject({
			unique: true,
		});
	});

	it("keeps the analytics indexes sparse", () => {
		// Only a small subset of sessions carry these fields, so a dense index
		// would cost far more than it saves.
		expect(indexOptions(SessionRecordSchema, "isEscalation")).toMatchObject({
			sparse: true,
		});
		expect(indexOptions(SessionRecordSchema, "isProtect")).toMatchObject({
			sparse: true,
		});
		expect(indexOptions(SessionRecordSchema, "ruleHash")).toMatchObject({
			sparse: true,
		});
	});
});

describe("UserSettingsSchema", () => {
	const settings = (
		overrides: Record<string, unknown> = {},
		// biome-ignore lint/suspicious/noExplicitAny: the document type is generated by mongoose
	): any => validate(UserSettingsSchema, overrides);

	it("applies the shared defaults when nothing is supplied", () => {
		const doc = settings();
		expect(doc.captchaType).toBe(captchaTypeDefault);
		expect(doc.powDifficulty).toBe(powDifficultyDefault);
		expect([...doc.domains]).toEqual(domainsDefault);
	});

	it("keeps allowAgents, assetOrigin and clientUrl on write", () => {
		const doc = settings({
			allowAgents: true,
			assetOrigin: "https://example.com",
			clientUrl: "/robots.txt",
		});
		expect(doc.allowAgents).toBe(true);
		expect(doc.assetOrigin).toBe("https://example.com");
		expect(doc.clientUrl).toBe("/robots.txt");
	});

	it("keeps every detection rule action on write", () => {
		const detectionRuleActions = {
			protectChallengeReferer: "challenge",
			ruleA: "deny",
			ruleB: [1, 2],
		};
		expect(settings({ detectionRuleActions }).detectionRuleActions).toEqual(
			detectionRuleActions,
		);
	});

	it("keeps datasetId on write", () => {
		const datasetId = `0x${"ab".repeat(32)}`;
		expect(settings({ datasetId }).datasetId).toBe(datasetId);
	});

	it("rejects a captcha type outside the enum", () => {
		expect(
			errorPaths(settings({ captchaType: "sudoku" }).validateSync()),
		).toEqual(["captchaType"]);
		expect(
			settings({ captchaType: CaptchaType.pow }).validateSync(),
		).toBeUndefined();
	});

	it("leaves every traffic-filter category unconfigured by default (submit-time abuser default is applied by resolveTrafficFilterCheck)", () => {
		const doc = settings();
		expect(doc.trafficFilter.vpn).toBeUndefined();
		expect(doc.trafficFilter.tor).toBeUndefined();
		expect(doc.trafficFilter.abuser).toBeUndefined();
		expect(doc.trafficFilter.skipExtrasOnValidDnsPath).toBe(true);
	});

	it("bounds the abuser score threshold to the unit interval", () => {
		expect(
			errorPaths(
				settings({
					trafficFilter: { abuserScoreThreshold: 1.5 },
				}).validateSync(),
			),
		).toEqual(["trafficFilter.abuserScoreThreshold"]);
		expect(
			errorPaths(
				settings({
					trafficFilter: { abuserScoreThreshold: -0.1 },
				}).validateSync(),
			),
		).toEqual(["trafficFilter.abuserScoreThreshold"]);
		expect(
			settings({ trafficFilter: { abuserScoreThreshold: 1 } }).validateSync(),
		).toBeUndefined();
	});

	it("rejects a negative auto-ban threshold", () => {
		expect(
			errorPaths(settings({ autoBanScoreThreshold: -1 }).validateSync()),
		).toEqual(["autoBanScoreThreshold"]);
	});

	it("defaults the honeypot to a disabled morse challenge", () => {
		const doc = settings();
		expect(doc.honeypot.enabled).toBe(false);
		expect(doc.honeypot.encodingType).toBe("morse");
	});

	it("allows only the two honeypot encodings", () => {
		expect(
			errorPaths(
				settings({ honeypot: { encodingType: "braille" } }).validateSync(),
			),
		).toEqual(["honeypot.encodingType"]);
		expect(
			settings({ honeypot: { encodingType: "semaphore" } }).validateSync(),
		).toBeUndefined();
	});

	it("defaults the spam filter and its email rules to off", () => {
		const doc = settings();
		expect(doc.spamFilter.enabled).toBe(false);
		expect(doc.spamFilter.emailRules.enabled).toBe(false);
		expect([...doc.spamFilter.emailRules.customRegexBlocklist]).toEqual([]);
	});

	it("leaves the ip validation rules unset unless configured", () => {
		expect(settings().ipValidationRules).toBeUndefined();
	});

	it("applies the ip validation defaults once the block is present", () => {
		const doc = settings({ ipValidationRules: {} });
		expect(doc.ipValidationRules.enabled).toBe(false);
		expect(doc.ipValidationRules.forceConsistentIp).toBe(false);
		expect(doc.ipValidationRules.countryOverrides).toBeUndefined();
	});

	it("rejects a negative distance threshold", () => {
		expect(
			errorPaths(
				settings({
					ipValidationRules: { distanceThresholdKm: -1 },
				}).validateSync(),
			),
		).toEqual(["ipValidationRules.distanceThresholdKm"]);
	});

	// Same failure mode as `frictionlessTypes`: mongoose is strict by
	// default, so a field the portal saves but this schema never declares is
	// dropped on write and the operator sees their settings silently revert.
	it("persists every puzzle render override", () => {
		const doc = settings({
			puzzle: {
				decoyCount: 12,
				decoyEdgeDarkness: 30,
				decoyBodyBrightness: -6,
				decoyHoleDarken: 0.8,
				holeDarken: 0.4,
				lookalikeDecoys: 2,
				pieceScale: { min: 0.2, max: 0.35 },
			},
		});
		expect(doc.puzzle.decoyCount).toBe(12);
		expect(doc.puzzle.lookalikeDecoys).toBe(2);
		expect(doc.puzzle.decoyEdgeDarkness).toBe(30);
		expect(doc.puzzle.decoyBodyBrightness).toBe(-6);
		expect(doc.puzzle.decoyHoleDarken).toBe(0.8);
		expect(doc.puzzle.holeDarken).toBe(0.4);
		expect(doc.puzzle.pieceScale.min).toBe(0.2);
		expect(doc.puzzle.pieceScale.max).toBe(0.35);
	});

	it("persists the captcha type feature flags", () => {
		const flags = settings({
			captchaTypeFeatureFlags: { puzzle: false, iconOrder: true, audio: true },
		}).captchaTypeFeatureFlags;
		expect(flags.puzzle).toBe(false);
		expect(flags.iconOrder).toBe(true);
		expect(flags.audio).toBe(true);
	});

	it("leaves the captcha type feature flags unset unless configured", () => {
		// Absent means "use captchaTypeFeatureFlagDefaults"; a stored default
		// would pin today's default into every site.
		expect(settings().captchaTypeFeatureFlags).toBeUndefined();
		expect(
			settings({ captchaTypeFeatureFlags: {} }).captchaTypeFeatureFlags.puzzle,
		).toBeUndefined();
		expect(
			settings({ captchaTypeFeatureFlags: {} }).captchaTypeFeatureFlags
				.iconOrder,
		).toBeUndefined();
	});

	it("persists the widget feature flags", () => {
		expect(
			settings({ widgetFeatureFlags: { puzzleImageSwitch: true } })
				.widgetFeatureFlags.puzzleImageSwitch,
		).toBe(true);
	});

	it("leaves the widget feature flags unset unless configured", () => {
		expect(settings().widgetFeatureFlags).toBeUndefined();
		expect(
			settings({ widgetFeatureFlags: {} }).widgetFeatureFlags.puzzleImageSwitch,
		).toBeUndefined();
	});

	it("leaves the puzzle overrides unset unless configured", () => {
		// Absent means "use the provider defaults" — a defaulted empty
		// subdocument would write a `puzzle` block onto every site.
		expect(settings().puzzle).toBeUndefined();
	});

	it("persists a partial puzzle override without filling in the rest", () => {
		// Every field is independently optional: the provider merges what is
		// set on top of its own defaults, so a one-field override must not
		// drag the other five into the record.
		const doc = settings({ puzzle: { decoyCount: 0 } });
		expect(doc.puzzle.decoyCount).toBe(0);
		expect(doc.puzzle.holeDarken).toBeUndefined();
		expect(doc.puzzle.pieceScale).toBeUndefined();
	});

	it("persists puzzle overrides on a traffic filter category", () => {
		const doc = settings({
			trafficFilter: {
				vpn: {
					action: TrafficFilterAction.Challenge,
					captchaType: CaptchaType.puzzle,
					puzzleTolerance: 8,
					puzzle: { decoyCount: 40, pieceScale: { min: 0.1, max: 0.2 } },
				},
			},
		});
		expect(doc.trafficFilter.vpn.puzzleTolerance).toBe(8);
		expect(doc.trafficFilter.vpn.puzzle.decoyCount).toBe(40);
		expect(doc.trafficFilter.vpn.puzzle.pieceScale.max).toBe(0.2);
	});

	it.each([
		"vpn",
		"proxy",
		"tor",
		"abuser",
		"datacenter",
		"mobile",
		"satellite",
		"crawler",
	])("persists the name lists on the %s category", (category: string) => {
		const doc = settings({
			trafficFilter: {
				[category]: {
					action: TrafficFilterAction.Block,
					nameAllowlist: ["VPN by Google"],
					nameDenylist: ["Proxy Lease Ltd"],
				},
			},
		});
		expect([...doc.trafficFilter[category].nameAllowlist]).toEqual([
			"VPN by Google",
		]);
		expect([...doc.trafficFilter[category].nameDenylist]).toEqual([
			"Proxy Lease Ltd",
		]);
	});

	it("leaves the name lists absent when a category sets none", () => {
		const doc = settings({
			trafficFilter: { vpn: { action: TrafficFilterAction.Block } },
		});
		expect(doc.trafficFilter.vpn.nameAllowlist).toBeUndefined();
		expect(doc.trafficFilter.vpn.nameDenylist).toBeUndefined();
	});

	it("persists exceptions on a traffic filter category", () => {
		const doc = settings({
			trafficFilter: {
				proxy: {
					action: TrafficFilterAction.Challenge,
					exceptions: [
						{
							countries: ["GB"],
							minAbuserScore: 0.5,
							action: TrafficFilterAction.Block,
						},
					],
				},
			},
		});
		const [exception] = doc.trafficFilter.proxy.exceptions;
		expect([...exception.countries]).toEqual(["GB"]);
		expect(exception.minAbuserScore).toBe(0.5);
		expect(exception.action).toBe(TrafficFilterAction.Block);
	});

	it("persists an exception's mobile condition", () => {
		const doc = settings({
			trafficFilter: {
				proxy: {
					action: TrafficFilterAction.Block,
					exceptions: [
						{
							inMarket: true,
							minAbuserScore: 0.1,
							mobile: false,
							action: TrafficFilterAction.Block,
						},
					],
				},
			},
		});
		expect(doc.trafficFilter.proxy.exceptions[0].mobile).toBe(false);
	});

	it("leaves exceptions absent when none are configured", () => {
		const doc = settings({
			trafficFilter: { proxy: { action: TrafficFilterAction.Block } },
		});
		expect(doc.trafficFilter.proxy.exceptions).toBeUndefined();
	});

	it("rejects an exception abuser score outside the unit interval", () => {
		expect(
			errorPaths(
				settings({
					trafficFilter: {
						proxy: {
							action: TrafficFilterAction.Challenge,
							exceptions: [
								{ minAbuserScore: 2, action: TrafficFilterAction.Block },
							],
						},
					},
				}).validateSync(),
			),
		).toEqual(["trafficFilter.proxy.exceptions.0.minAbuserScore"]);
	});

	it("persists the tarpit padBytes on a challenge category", () => {
		const doc = settings({
			trafficFilter: {
				proxy: {
					action: TrafficFilterAction.Challenge,
					captchaType: CaptchaType.pow,
					powDifficulty: 9,
					padBytes: 2048,
				},
			},
		});
		expect(doc.trafficFilter.proxy.padBytes).toBe(2048);
	});

	it("persists the tarpit padBytes on a blocked category", () => {
		// A blocked category still hands out a deferred challenge at request
		// time, so it carries padding too — and `policyToApi` in the portal
		// sends `padBytes` alongside `action: block` with nothing else.
		const doc = settings({
			trafficFilter: {
				proxy: { action: TrafficFilterAction.Block, padBytes: 1_048_576 },
			},
		});
		expect(doc.trafficFilter.proxy.padBytes).toBe(1_048_576);
	});

	it("rejects a padBytes above the 5 MiB cap", () => {
		expect(
			errorPaths(
				settings({
					trafficFilter: {
						proxy: {
							action: TrafficFilterAction.Block,
							padBytes: MAX_PAD_BYTES + 1,
						},
					},
				}).validateSync(),
			),
		).toEqual(["trafficFilter.proxy.padBytes"]);
		expect(
			errorPaths(
				settings({
					trafficFilter: {
						proxy: { action: TrafficFilterAction.Block, padBytes: -1 },
					},
				}).validateSync(),
			),
		).toEqual(["trafficFilter.proxy.padBytes"]);
	});
});

describe("UserDataSchema", () => {
	it("requires nothing, so partial signups can be persisted", () => {
		expect(validate(UserDataSchema, {}).validateSync()).toBeUndefined();
	});

	it("nests the user settings and applies their defaults", () => {
		const doc = validate(UserDataSchema, { settings: {} });
		expect(doc.settings.captchaType).toBe(captchaTypeDefault);
	});
});

describe("the stored-event schemas", () => {
	it("keep every session field on the stored session schema", () => {
		expect(Object.keys(StoredSessionRecordSchema.paths).sort()).toStrictEqual(
			Object.keys(SessionRecordSchema.paths).sort(),
		);
	});

	it("index the token on the session schema but not the stored one", () => {
		const indexesToken = (schema: Schema): boolean =>
			schema.indexes().some(([fields]) => "token" in fields);

		expect(indexesToken(SessionRecordSchema)).toBe(true);
		expect(indexesToken(StoredSessionRecordSchema)).toBe(false);
	});

	it("keep the other session indexes on the stored session schema", () => {
		const keys = (schema: Schema): string[] =>
			schema
				.indexes()
				.map(([fields]) => JSON.stringify(fields))
				.filter((fields) => fields !== JSON.stringify({ token: 1 }));

		expect(keys(StoredSessionRecordSchema)).toStrictEqual(
			keys(SessionRecordSchema),
		);
	});

	it("index the session id on every stored captcha type", () => {
		for (const schema of [
			StoredUserCommitmentRecordSchema,
			StoredPoWCaptchaRecordSchema,
			StoredPuzzleCaptchaRecordSchema,
		]) {
			expect(hasIndexOn(schema, "sessionId")).toBe(true);
		}
	});

	const storedAtExpiry = (schema: Schema): unknown =>
		schema.path("storedAtTimestamp").options.expires;

	it.each<[string, Schema]>([
		["StoredUserCommitmentRecordSchema", StoredUserCommitmentRecordSchema],
		["StoredPoWCaptchaRecordSchema", StoredPoWCaptchaRecordSchema],
		["StoredPuzzleCaptchaRecordSchema", StoredPuzzleCaptchaRecordSchema],
		["StoredAudioCaptchaRecordSchema", StoredAudioCaptchaRecordSchema],
		["StoredIconOrderCaptchaRecordSchema", StoredIconOrderCaptchaRecordSchema],
	])("%s expires storedAtTimestamp after a year", (_name, schema) => {
		expect(storedAtExpiry(schema)).toBe(60 * 60 * 24 * 365);
	});

	it.each<[string, Schema]>([
		["UserCommitmentRecordSchema", UserCommitmentRecordSchema],
		["PoWCaptchaRecordSchema", PoWCaptchaRecordSchema],
		["PuzzleCaptchaRecordSchema", PuzzleCaptchaRecordSchema],
		["AudioCaptchaRecordSchema", AudioCaptchaRecordSchema],
		["IconOrderCaptchaRecordSchema", IconOrderCaptchaRecordSchema],
	])("%s still expires storedAtTimestamp after four weeks", (_name, schema) => {
		expect(storedAtExpiry(schema)).toBe(60 * 60 * 24 * 7 * 4);
	});

	it("are copies, so indexing them does not touch the provider schemas", () => {
		// The provider and the event store are separate databases; adding a
		// sessionId index to one must not add it to the other.
		expect(StoredPoWCaptchaRecordSchema).not.toBe(PoWCaptchaRecordSchema);
		expect(hasIndexOn(PoWCaptchaRecordSchema, "sessionId")).toBe(false);
	});
});

describe("the puzzle render record", () => {
	const render = {
		level: 2,
		pieceSize: 47,
		geometry: { width: 300, height: 200, notchSize: 44 },
		settings: {
			decoyCount: 7,
			decoyEdgeDarkness: 31,
			decoyBodyBrightness: 4,
			holeDarken: 0.55,
			decoyHoleDarken: 0.71,
		},
		backgroundSeed: "00112233445566778899aabbccddeeff",
		renderSeed: "ffeeddccbbaa99887766554433221100",
	};

	// Schemas are strict, so a field the schema does not declare is dropped on
	// write without an error. Asserting each value survives is the only way to
	// catch a sub-field that was added to the type but not to the schema —
	// which would silently store nothing and make a replay impossible.
	it("survives a strict-mode write on both the provider and stored schemas", () => {
		for (const schema of [
			PuzzleCaptchaRecordSchema,
			StoredPuzzleCaptchaRecordSchema,
		]) {
			const doc = validate(schema, { render });
			expect(doc.render.level).toBe(render.level);
			expect(doc.render.pieceSize).toBe(render.pieceSize);
			expect(doc.render.geometry.width).toBe(render.geometry.width);
			expect(doc.render.geometry.height).toBe(render.geometry.height);
			expect(doc.render.geometry.notchSize).toBe(render.geometry.notchSize);
			for (const key of Object.keys(render.settings)) {
				expect(doc.render.settings[key]).toBe(
					render.settings[key as keyof typeof render.settings],
				);
			}
			expect(doc.render.backgroundSeed).toBe(render.backgroundSeed);
			expect(doc.render.renderSeed).toBe(render.renderSeed);
		}
	});

	it("is optional, so records written before it existed still validate", () => {
		const doc = validate(PuzzleCaptchaRecordSchema, {});
		expect(doc.render).toBeUndefined();
		expect(errorPaths(doc.validateSync() ?? null)).not.toContain("render");
	});

	// The ladder sets these together; a projection that drops the level leaves
	// the challenge record unable to report which band it came from.
	it("keeps puzzleLevel on the session schema and its projection", () => {
		const session = validate(SessionRecordSchema, { puzzleLevel: 3 });
		expect(session.puzzleLevel).toBe(3);
	});
});

// The summary used to be declared on the PoW schema alone, so a session, an
// image commitment or a puzzle that carried one had it dropped on write. Every
// schema a summary is copied onto, and its central-store twin, has to keep it.
describe("fingerprint summary on every record that carries one", () => {
	const summary = {
		root: "0xroot",
		groupHash: "0xgroup",
		bucketId: "9f1c3a0e7b2d4c6a8e0f1a2b3c4d5e6f",
		colorDepth: 24,
		hardwareConcurrency: 8,
		disclosed: { timezone: "Europe/London", cookiesEnabled: true },
	};
	const schemas: [string, Schema][] = [
		["SessionRecordSchema", SessionRecordSchema],
		["StoredSessionRecordSchema", StoredSessionRecordSchema],
		["UserCommitmentRecordSchema", UserCommitmentRecordSchema],
		["StoredUserCommitmentRecordSchema", StoredUserCommitmentRecordSchema],
		["PuzzleCaptchaRecordSchema", PuzzleCaptchaRecordSchema],
		["StoredPuzzleCaptchaRecordSchema", StoredPuzzleCaptchaRecordSchema],
		["PoWCaptchaRecordSchema", PoWCaptchaRecordSchema],
		["StoredPoWCaptchaRecordSchema", StoredPoWCaptchaRecordSchema],
	];

	it.each(schemas)("%s keeps it", (_name, schema) => {
		const doc = validate(schema, { fingerprintSummary: summary });

		expect(doc.toObject().fingerprintSummary).toStrictEqual(summary);
	});
});
