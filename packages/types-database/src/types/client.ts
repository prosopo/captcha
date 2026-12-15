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
	DEFAULT_POW_CAPTCHA_SOLUTION_TIMEOUT,
	DEFAULT_POW_CAPTCHA_VERIFIED_TIMEOUT,
	DetectionRuleAction,
	type IUserData,
	type IUserSettings,
	MAX_PAD_BYTES,
	ModeEnum,
	SiteverifyTimeoutAction,
	type Timestamp,
	TrafficFilterAction,
	abuseScoreThresholdExceedActionDefault,
	captchaTypeDefault,
	cityChangeActionDefault,
	countryChangeActionDefault,
	distanceExceedActionDefault,
	distanceThresholdKmDefault,
	domainsDefault,
	frictionlessThresholdDefault,
	frictionlessTypesDefault,
	imageMaxRoundsDefault,
	imageMinRoundsDefault,
	imageThresholdDefault,
	ipValidationReputationScoreThresholdDefault,
	ispChangeActionDefault,
	powDifficultyDefault,
	puzzleMaxDifficultyMax,
	requireAllConditionsDefault,
	trafficFilterReputationScoreThresholdDefault,
} from "@prosopo/types";
import type mongoose from "mongoose";
import { Schema as MongooseSchema, Schema } from "mongoose";
import type { IDatabase } from "./mongo.js";
import type { IUserDataSlim, Tables } from "./provider.js";

export type UserDataRecord = mongoose.Document & IUserData;

export const IPValidationRulesSchema = new Schema({
	enabled: {
		type: Boolean,
		default: false,
		required: true,
	},
	actions: {
		countryChangeAction: {
			type: Schema.Types.Mixed,
			default: () => countryChangeActionDefault,
		},
		cityChangeAction: {
			type: Schema.Types.Mixed,
			default: () => cityChangeActionDefault,
		},
		ispChangeAction: {
			type: Schema.Types.Mixed,
			default: () => ispChangeActionDefault,
		},
		distanceExceedAction: {
			type: Schema.Types.Mixed,
			default: () => distanceExceedActionDefault,
		},
		abuseScoreExceedAction: {
			type: Schema.Types.Mixed,
			default: () => abuseScoreThresholdExceedActionDefault,
		},
	},

	distanceThresholdKm: {
		type: Number,
		min: 0,
		default: distanceThresholdKmDefault,
	},

	// Deprecated: no longer read for decisions; see reputationScoreThreshold.
	abuseScoreThreshold: {
		type: Number,
		min: 0,
	},

	reputationScoreThreshold: {
		type: Number,
		min: 0,
		max: 1,
		default: ipValidationReputationScoreThresholdDefault,
	},

	requireAllConditions: {
		type: Boolean,
		default: requireAllConditionsDefault,
	},

	forceConsistentIp: {
		type: Boolean,
		default: false,
	},

	countryOverrides: {
		type: Map,
		of: new Schema({
			actions: {
				countryChangeAction: { type: Schema.Types.Mixed },
				cityChangeAction: { type: Schema.Types.Mixed },
				ispChangeAction: { type: Schema.Types.Mixed },
				distanceExceedAction: { type: Schema.Types.Mixed },
				abuseScoreExceedAction: { type: Schema.Types.Mixed },
			},
			distanceThresholdKm: { type: Number, min: 0 },
			abuseScoreThreshold: { type: Number, min: 0 },
			reputationScoreThreshold: { type: Number, min: 0, max: 1 },
			requireAllConditions: { type: Boolean },
		}),
		default: undefined,
	},
});

// Per-render puzzle tunables, mirroring `PuzzleSettingsSchema` in
// @prosopo/types. Every field is optional: the provider merges whatever is
// set on top of the asset package's defaults, so a site that overrides one
// value must not have the other five written into its record.
//
// Declared explicitly rather than left to the strict-mode default for the
// same reason as `frictionlessTypes` below: an undeclared field is dropped
// on write, so the portal's puzzle settings would round-trip through zod,
// reach the database and vanish. Bounds mirror the zod field schemas.
// `_id: false` because this is a value object, not a document.
export const PuzzleRenderSettingsSchema = new Schema(
	{
		decoyCount: { type: Number, min: 0, max: 200, required: false },
		decoyEdgeDarkness: { type: Number, min: 0, max: 40, required: false },
		decoyBodyBrightness: { type: Number, min: -20, max: 20, required: false },
		decoyHoleDarken: { type: Number, min: 0, max: 1, required: false },
		holeDarken: { type: Number, min: 0, max: 1, required: false },
		lookalikeDecoys: { type: Number, min: 0, max: 200, required: false },
		pieceScale: {
			type: new Schema(
				{
					min: { type: Number, min: 0.05, max: 0.95, required: false },
					max: { type: Number, min: 0.05, max: 0.95, required: false },
				},
				{ _id: false },
			),
			required: false,
		},
	},
	{ _id: false },
);

// Mirrors `AudioSettingsSchema`, declared for the same reason as the puzzle block.
export const AudioRenderSettingsSchema = new Schema(
	{
		digitCount: { type: Number, min: 3, max: 8, required: false },
		noiseSnrDb: { type: Number, min: 3, max: 60, required: false },
		babbleGain: { type: Number, min: 0, max: 0.6, required: false },
		babbleVoices: { type: Number, min: 0, max: 4, required: false },
		reverbMix: { type: Number, min: 0, max: 0.6, required: false },
		gapMs: { type: Number, min: 0, max: 1500, required: false },
	},
	{ _id: false },
);

// Mirrors `SelectableCaptchaTypeSchema`.
const SELECTABLE_CAPTCHA_TYPES: CaptchaType[] = Object.values(
	CaptchaType,
).filter((captchaType) => captchaType !== CaptchaType.audio);

// Sub-schema for one trafficFilter category's policy. `_id: false` prevents
// Mongoose from stamping an implicit ObjectId onto each subdoc.
const TrafficCategoryActionSchema = new Schema(
	{
		action: {
			type: String,
			enum: TrafficFilterAction,
			required: true,
		},
		captchaType: {
			type: String,
			enum: SELECTABLE_CAPTCHA_TYPES,
			required: false,
		},
		powDifficulty: { type: Number, required: false },
		solvedImagesCount: { type: Number, required: false },
		puzzleTolerance: { type: Number, required: false },
		// Bytes of tarpit padding the provider appends to this category's
		// challenge issuance response. Declared here because mongoose is
		// strict by default: the field round-tripped through zod on both the
		// portal save and the provider's client-list push, and was then
		// dropped on write at each end — so `checkTrafficFilter` only ever
		// read `undefined` and no category was ever padded.
		padBytes: { type: Number, min: 0, max: MAX_PAD_BYTES, required: false },
		iconOrderTolerance: { type: Number, required: false },
		// Mixed: the shape is validated by zod, not mongoose.
		iconOrder: { type: MongooseSchema.Types.Mixed, required: false },
		// Per-category render overrides, layered on top of the site-wide
		// `puzzle` and `audio` blocks by the traffic filter.
		puzzle: { type: PuzzleRenderSettingsSchema, required: false },
		audio: { type: AudioRenderSettingsSchema, required: false },
	},
	{ _id: false },
);

const TrafficCategoryExceptionSchema = TrafficCategoryActionSchema.clone().add({
	countries: { type: [String], default: undefined, required: false },
	inMarket: { type: Boolean, required: false },
	// Deprecated: see minReputationScore.
	minAbuserScore: { type: Number, min: 0, max: 1, required: false },
	minReputationScore: { type: Number, min: 0, max: 1, required: false },
	mobile: { type: Boolean, required: false },
});

export const TrafficCategoryPolicySchema =
	TrafficCategoryActionSchema.clone().add({
		exceptions: {
			type: [TrafficCategoryExceptionSchema],
			default: undefined,
			required: false,
		},
		nameAllowlist: { type: [String], default: undefined, required: false },
		nameDenylist: { type: [String], default: undefined, required: false },
	});

const CaptchaTypeTimeoutsSchema = new Schema(
	{
		solutionTimeout: { type: Number, required: false },
		verifiedTimeout: { type: Number, required: false },
	},
	{ _id: false },
);

export const UserSettingsSchema = new Schema({
	captchaType: {
		type: String,
		enum: SELECTABLE_CAPTCHA_TYPES,
		default: captchaTypeDefault,
	},
	verifiedTimeout: {
		type: Number,
		default: DEFAULT_POW_CAPTCHA_VERIFIED_TIMEOUT,
	},
	solutionTimeout: {
		type: Number,
		default: DEFAULT_POW_CAPTCHA_SOLUTION_TIMEOUT,
	},
	// Declared for the same reason as `frictionlessTypes` below: mongoose is
	// strict, so an undeclared field is dropped on write.
	captchaTimeouts: {
		type: new Schema(
			{
				pow: { type: CaptchaTypeTimeoutsSchema, required: false },
				image: { type: CaptchaTypeTimeoutsSchema, required: false },
				puzzle: { type: CaptchaTypeTimeoutsSchema, required: false },
				iconOrder: { type: CaptchaTypeTimeoutsSchema, required: false },
				audio: { type: CaptchaTypeTimeoutsSchema, required: false },
			},
			{ _id: false },
		),
		required: false,
	},
	// The score ladder. Declared `Mixed` rather than as a nested schema
	// because the field used to hold a bare number and unmigrated documents
	// still do: a typed sub-document would make mongoose cast-fail on read
	// instead of letting `resolveScoreLadder` interpret it. Zod owns the
	// shape; this just has to not throw the value away.
	frictionlessThreshold: {
		type: MongooseSchema.Types.Mixed,
		default: () => ({ ...frictionlessThresholdDefault }),
	},
	// Which challenge types the frictionless flow may serve. Declared here
	// because mongoose is strict by default: a field absent from the schema is
	// silently dropped on write, so without this the setting round-trips
	// through zod, reaches the database, and vanishes — leaving the provider to
	// read `undefined` and serve every type as though nothing were disabled.
	//
	// `_id: false` because this is a value object, not a document; mongoose
	// would otherwise stamp an ObjectId into every site's settings.
	frictionlessTypes: {
		type: new Schema(
			{
				image: { type: Boolean, default: true },
				puzzle: { type: Boolean, default: true },
				iconOrder: { type: Boolean, default: true },
			},
			{ _id: false },
		),
		default: () => ({ ...frictionlessTypesDefault }),
	},
	// No defaults at either level: an absent flag has to stay absent so that
	// `captchaTypeFeatureFlagDefaults` decides it, rather than a value frozen
	// into the record when it was first written.
	captchaTypeFeatureFlags: {
		type: new Schema(
			{
				puzzle: { type: Boolean, required: false },
				iconOrder: { type: Boolean, required: false },
				audio: { type: Boolean, required: false },
			},
			{ _id: false },
		),
		required: false,
	},
	// Unset for the same reason as `captchaTypeFeatureFlags`.
	widgetFeatureFlags: {
		type: new Schema(
			{
				puzzleImageSwitch: { type: Boolean, required: false },
			},
			{ _id: false },
		),
		required: false,
	},
	// No default: most sites never save one, and the widget's own default
	// look applies when it is absent.
	appearance: {
		type: new Schema(
			{
				theme: { type: String, required: false },
				shape: { type: String, required: false },
				font: { type: String, required: false },
				palette: {
					type: new Schema(
						{
							primary: { type: String, required: false },
							surface: { type: String, required: false },
							background: { type: String, required: false },
							text: { type: String, required: false },
							textSecondary: { type: String, required: false },
							border: { type: String, required: false },
							error: { type: String, required: false },
						},
						{ _id: false },
					),
					required: false,
				},
			},
			{ _id: false },
		),
		required: false,
	},
	powDifficulty: { type: Number, default: powDifficultyDefault },
	imageThreshold: {
		type: Number,
		default: imageThresholdDefault,
	},
	imageMaxRounds: {
		type: Number,
		default: imageMaxRoundsDefault,
		required: false,
	},
	imageMinRounds: {
		type: Number,
		default: imageMinRoundsDefault,
		required: false,
	},
	puzzleTolerance: {
		type: Number,
		required: false,
	},
	iconOrderTolerance: {
		type: Number,
		required: false,
	},
	iconOrder: {
		type: MongooseSchema.Types.Mixed,
		required: false,
	},
	// Ceiling on automatic puzzle escalation, in difficulty-ladder levels.
	// No default: an absent value means "site never set this", and the
	// provider falls back to `puzzleMaxDifficultyDefault` at read time. A
	// schema default would be indistinguishable from an operator explicitly
	// choosing that level.
	puzzleMaxDifficulty: {
		type: Number,
		min: 0,
		max: puzzleMaxDifficultyMax,
		required: false,
	},
	// Site-wide puzzle and audio render overrides. No default: an absent
	// block means "use the provider defaults", and defaulting it would write
	// an empty subdocument onto every site regardless of captcha type.
	puzzle: {
		type: PuzzleRenderSettingsSchema,
		required: false,
	},
	audio: {
		type: AudioRenderSettingsSchema,
		required: false,
	},
	audioAccessibilityEnabled: { type: Boolean, required: false },
	ipValidationRules: IPValidationRulesSchema,
	domains: {
		type: [String],
		default: domainsDefault,
	},
	disallowWebView: {
		type: Boolean,
		default: false,
	},
	spamEmailDomainCheckEnabled: {
		type: Boolean,
		default: false,
		required: false,
	},
	autoBanScoreThreshold: {
		type: Number,
		min: 0,
		required: false,
	},
	ipDetectorRiskWeight: {
		type: Number,
		min: 0,
		max: 1,
		required: false,
	},
	spamFilter: {
		enabled: { type: Boolean, default: false },
		emailRules: {
			enabled: { type: Boolean, default: false },
			maxLocalPartDots: { type: Number, required: false },
			normaliseGmail: { type: Boolean, default: false },
			useDefaultPatterns: { type: Boolean, default: false },
			customRegexBlocklist: { type: [String], default: [] },
			maxEmailSubmissionCount: { type: Number, min: 1, required: false },
		},
	},
	trafficFilter: {
		vpn: { type: TrafficCategoryPolicySchema, required: false },
		proxy: { type: TrafficCategoryPolicySchema, required: false },
		tor: { type: TrafficCategoryPolicySchema, required: false },
		abuser: { type: TrafficCategoryPolicySchema, required: false },
		// Deprecated: no longer read for decisions; see reputationScoreThreshold.
		abuserScoreThreshold: {
			type: Number,
			min: 0,
			max: 1,
		},
		reputationScoreThreshold: {
			type: Number,
			min: 0,
			max: 1,
			default: trafficFilterReputationScoreThresholdDefault,
		},
		datacenter: { type: TrafficCategoryPolicySchema, required: false },
		datacenterNameAllowlist: { type: [String], required: false },
		datacenterNameDenylist: { type: [String], required: false },
		skipExtrasOnValidDnsPath: { type: Boolean, default: true },
		mobile: { type: TrafficCategoryPolicySchema, required: false },
		satellite: { type: TrafficCategoryPolicySchema, required: false },
		crawler: { type: TrafficCategoryPolicySchema, required: false },
		marketCountries: { type: [String], default: undefined, required: false },
	},
	storeMetadata: {
		type: Boolean,
		default: false,
		required: false,
	},
	alwaysPass: { type: Boolean, required: false },
	redactedUrlParameters: {
		type: [String],
		default: undefined,
		required: false,
	},
	siteverify: {
		type: new Schema(
			{
				onTimeout: {
					type: String,
					enum: Object.values(SiteverifyTimeoutAction),
					required: false,
				},
				budgetMs: { type: Number, required: false },
			},
			{ _id: false },
		),
		required: false,
	},
	honeypot: {
		enabled: { type: Boolean, default: false },
		question: { type: String, required: false },
		encodingType: {
			type: String,
			enum: ["morse", "semaphore"],
			default: "morse",
		},
	},
	allowAgents: { type: Boolean, required: false },
	assetOrigin: { type: String, required: false },
	mode: { type: String, enum: Object.values(ModeEnum), required: false },
	siteProfile: { type: Schema.Types.Mixed, required: false },
	detectionRuleActions: {
		type: new Schema(
			{
				webRtcCloudBehindResidential: {
					type: String,
					enum: Object.values(DetectionRuleAction),
					required: false,
				},
				protectChallengeReferer: {
					type: String,
					enum: Object.values(DetectionRuleAction),
					required: false,
				},
				fullPathReferer: {
					type: String,
					enum: Object.values(DetectionRuleAction),
					required: false,
				},
				unmanagedWindowNoGpu: {
					type: String,
					enum: Object.values(DetectionRuleAction),
					required: false,
				},
				browserUiHeightNoGpu: {
					type: String,
					enum: Object.values(DetectionRuleAction),
					required: false,
				},
				browserUiHeights: {
					type: [Number],
					required: false,
					default: undefined,
				},
			},
			{ _id: false },
		),
		required: false,
	},
	clientUrl: { type: String, required: false },
	datasetId: { type: String, required: false },
});

export const UserDataSchema: mongoose.Schema<UserDataRecord> = new Schema({
	email: String,
	name: String,
	account: String,
	url: String,
	mnemonic: String,
	createdAt: Date,
	activated: Boolean,
	tier: String,
	settings: {
		type: UserSettingsSchema,
		required: false,
	},
	updatedAtTimestamp: Date,
});

type User = {
	email: string;
	name: string;
	role: string;
	createdAt: number;
	updatedAt: number;
	status: string;
};

type AccountRecord = mongoose.Document & {
	createdAt: number;
	updatedAt: number;
	signupEmail: string;
	tier: string;
	tierRequestQuota: number;
	marketCountries?: string[];
	marketingPreferences: boolean;
	accountDisabled?: boolean;
	users: User[];
	sites: {
		name: string;
		siteKey: string;
		secretKey: string;
		settings: IUserSettings;
		createdAt: number;
		updatedAt: number;
		active: boolean;
	}[];
	deletedUsers: User[];
};

// Account format
export const AccountSchema = new Schema<AccountRecord>({
	createdAt: Number,
	updatedAt: Number,
	signupEmail: String,
	tier: String,
	tierRequestQuota: Number,
	marketCountries: { type: [String], default: undefined },
	marketingPreferences: Boolean,
	accountDisabled: Boolean,
	users: [
		{
			email: String,
			name: String,
			role: String,
			createdAt: Number,
			updatedAt: Number,
			status: String,
		},
	],
	sites: [
		{
			name: String,
			siteKey: String,
			secretKey: String,
			settings: {
				domains: [String],
				powDifficulty: Number,
				captchaType: String,
				frictionlessThreshold: MongooseSchema.Types.Mixed,
				frictionlessTypes: MongooseSchema.Types.Mixed,
				captchaTypeFeatureFlags: MongooseSchema.Types.Mixed,
				widgetFeatureFlags: MongooseSchema.Types.Mixed,
				appearance: MongooseSchema.Types.Mixed,
				ipValidationRules: IPValidationRulesSchema,
			},
			createdAt: Number,
			updatedAt: Number,
			active: Boolean,
		},
	],
	deletedUsers: [],
});

export enum TableNames {
	accounts = "accounts",
}

export interface IClientDatabase extends IDatabase {
	getTables(): Tables<TableNames>;
	// Plain objects built from the portal's account documents, not mongoose
	// Documents — `IUserDataSlim` is what this actually returns.
	getUpdatedClients(updatedAtTimestamp: Timestamp): Promise<IUserDataSlim[]>;
	getRevokedSiteKeys(): Promise<string[]>;
}
