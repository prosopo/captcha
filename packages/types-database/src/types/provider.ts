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

import type { AllKeys } from "@prosopo/common";
import { translationKeys } from "@prosopo/locale";
import {
	type AudioCaptchaStored,
	type AudioEvent,
	CHALLENGE_CAPTCHA_TYPES,
	CaptchaLabel,
	CaptchaType,
	type ClientContextEntropy,
	type CompositeIpAddress,
	ContextType,
	type DecisionMachineArtifact,
	DecisionMachineKind,
	DecisionMachineLanguage,
	type DecisionMachineModule,
	DecisionMachineRuntime,
	DecisionMachineScope,
	type DetectorData,
	type DetectorLoadFailure,
	DetectorLoadStage,
	type FingerprintSummaryStored,
	type IconOrderCaptchaStored,
	IpAddressType,
	ModeEnum,
	type PendingImageCaptchaRequest,
	type PoWCaptchaStored,
	type PuzzleCaptchaStored,
	type ResultReason,
	type ServedImageCaptcha,
	type Session,
	type SimdReadingsStage,
	type SolutionRecord,
	type StoredIconTarget,
	Tier,
	type UserCommitment,
	type UserSolutionSchema,
	WebRtcClientStatus,
	WebRtcOutcome,
	type WebRtcSignal,
} from "@prosopo/types";
import {
	type Captcha,
	type CaptchaResult,
	type CaptchaSolution,
	type CaptchaStates,
	CaptchaStatus,
	type Dataset,
	type DatasetBase,
	type DatasetWithIds,
	type Hash,
	type IPInfoResponse,
	type IUserData,
	type IconOrderRenderRecord,
	InputMethod,
	type Item,
	type PoWChallengeComponents,
	type PoWChallengeId,
	type PuzzleRenderRecord,
	type RequestHeaders,
	ScheduledTaskNames,
	type ScheduledTaskResult,
	ScheduledTaskStatus,
} from "@prosopo/types";
import type { AccessRulesStorage } from "@prosopo/user-access-policy";
import { Long } from "bson";
import type mongoose from "mongoose";
// Types.ObjectId (not the bare ObjectId export, which is the schema type) is what
// Document._id carries; the two stopped matching structurally in mongoose 8.24.
import { type Document, type Model, Schema, type Types } from "mongoose";
import { any, date, nativeEnum, object, type infer as zInfer } from "zod";
import { UserSettingsSchema } from "./client.js";
import type { IDatabase } from "./mongo.js";
import type {
	HandAddedSpamEmailDomainKind,
	SpamEmailDomainChanges,
	SpamEmailDomainRecord,
	StoredSpamEmailDomain,
} from "./spamEmailDomain.js";

export type IUserDataSlim = Pick<IUserData, "account" | "settings" | "tier">;

export type ClientRecord = IUserDataSlim & Document;

const ONE_HOUR = 60 * 60;
const ONE_DAY = ONE_HOUR * 24;
const ONE_WEEK = ONE_DAY * 7;
const ONE_MONTH = ONE_WEEK * 4;

export const ClientRecordSchema = new Schema<ClientRecord>({
	account: String,
	settings: UserSettingsSchema,
	tier: { type: String, enum: Tier, required: true },
});
// Set an index on the account field, ascending
ClientRecordSchema.index({ account: 1 });

// IP-half setter shared by `lower` and `upper`. Normalises every input
// shape the writers and the sweep can hand us into something Mongoose's
// Decimal128 caster will accept:
//
//   - `bigint`       — produced by `getCompositeIpAddress` on every fresh
//                      write; stringify so the caster sees a numeric
//                      string instead of an unsupported type.
//   - BSON `Long`    — produced when a *pipeline-form* update wrote a
//                      `bigint` value to disk (pipeline updates skip
//                      schema casting, so the driver serialised the
//                      bigint as Int64). The central-streaming sweep
//                      reads these via `.lean()` and replays them through
//                      `bulkWrite { $set: leanDoc }`; without this branch
//                      the cast throws and the entire batch aborts. Use
//                      the *unsigned* representation so an IPv6 lower
//                      with bit 63 set converts to a positive Decimal128
//                      — matching what `bigint→string` would have
//                      produced if the setter had run on write.
//   - everything else (string / number / Decimal128) — pass through; the
//                      caster handles them natively.
// Duck-typed Long check rather than `instanceof Long`: the MongoDB
// driver deserialises with its bundled `bson` copy, and hoisting
// differences can place that `Long` constructor on a different class
// identity than the one this file imports — which would silently skip
// normalisation here. Same defence as the helper in
// `CaptchaDatabase.normaliseCompositeIp` (database/captcha.ts).
const isBsonLong = (value: unknown): boolean =>
	typeof value === "object" &&
	value !== null &&
	"_bsontype" in value &&
	(value as { _bsontype: string })._bsontype === "Long";

const normaliseIpHalf = (
	value: bigint | number | string | Long | unknown,
): bigint | number | string | unknown => {
	if (typeof value === "bigint") return value.toString();
	if (isBsonLong(value)) {
		const lng = value as { low: number; high: number };
		return Long.fromBits(lng.low, lng.high, true).toString();
	}
	return value;
};

export const CompositeIpAddressRecordSchemaObj = {
	lower: {
		// INT64 isn't enough capable - it reserves extra bits for the sign bit, etc, so Decimal128 guarantees no overflow
		type: Schema.Types.Decimal128,
		required: true,
		set: normaliseIpHalf,
	},
	upper: {
		// INT64 isn't enough capable - it reserves extra bits for the sign bit, etc, so Decimal128 guarantees no overflow
		type: Schema.Types.Decimal128,
		required: false,
		set: normaliseIpHalf,
	},
	type: { type: String, enum: IpAddressType, required: true },
};

/**
 * Packed behavioral data format for efficient storage
 * c1: Mouse movement data (packed with delta encoding)
 * c2: Touch event data (packed with delta encoding)
 * c3: Click event data (packed with delta encoding)
 * d: Device capability string
 */

// Widget-controlled metadata (see `ClientMetaData` in @prosopo/types). Shared
// by the three captcha-record schemas and the session record so a new field
// only has to be added once. `clientSessionId` is the site's own session id,
// supplied at render time via `data-sessionid`; the verify endpoints correlate
// it against the value the dapp server sends.
export const ClientMetaDataRecordSchemaObj = {
	hp: { type: String, required: false },
	clientSessionId: { type: String, required: false },
};

export type PoWCaptchaRecord = mongoose.Document & PoWCaptchaStored;

export type PuzzleCaptchaRecord = mongoose.Document & PuzzleCaptchaStored;
export type AudioCaptchaRecord = mongoose.Document & AudioCaptchaStored;

export type IconOrderCaptchaRecord = mongoose.Document & IconOrderCaptchaStored;

export type UserCommitmentRecord = mongoose.Document & UserCommitment;

export type Tables<E extends string | number | symbol> = {
	// biome-ignore lint/suspicious/noExplicitAny: <explanation>
	[key in E]: typeof Model<any>;
};

export const CaptchaRecordSchema = new Schema<Captcha>({
	captchaId: { type: String, required: true },
	captchaContentId: { type: String, required: true },
	assetURI: { type: String, required: false },
	datasetId: { type: String, required: true },
	datasetContentId: { type: String, required: true },
	solved: { type: Boolean, required: true },
	target: { type: String, required: true },
	salt: { type: String, required: true },
	// Random pivot in [0,1) stamped at insert time and never updated.
	// Powers `ProviderDatabase.getRandomCaptcha`, which walks at most
	// `sampleSize` keys of the compound index below instead of
	// materialising the full matched set via `$sample`. Pre-existing
	// rows are filled by providerBackfillCaptchaRandomKey.yml.
	randomKey: { type: Number, required: false },
	items: {
		type: [
			new Schema<Item>(
				{
					hash: { type: String, required: true },
					data: { type: String, required: true },
					type: { type: String, required: true },
				},
				{ _id: false },
			),
		],
		required: true,
	},
});
// Set an index on the captchaId field, ascending
CaptchaRecordSchema.index({ captchaId: 1 });
// Set an index on the datasetId field, ascending
CaptchaRecordSchema.index({ datasetId: 1 });
// Set an index on the datasetId and solved fields, ascending
CaptchaRecordSchema.index({ datasetId: 1, solved: 1 });
// Indexed random sampling — range scan on `randomKey` for a given
// (datasetId, solved) returns N random captchas in O(log n + N) instead
// of materialising the full matched set.
CaptchaRecordSchema.index({ datasetId: 1, solved: 1, randomKey: 1 });

// Mongoose runs `strict: true` and silently drops undeclared paths, so every
// record that carries a fingerprint summary has to declare this field.
const FingerprintSummaryRecordSchema = new Schema(
	{
		root: { type: String, required: true },
		groupHash: { type: String, required: true },
		bucketId: { type: String, required: false },
		colorDepth: { type: Number, required: false },
		hardwareConcurrency: { type: Number, required: false },
		disclosed: {
			type: new Schema(
				{
					timezone: { type: String, required: false },
					languages: { type: String, required: false },
					architecture: { type: Number, required: false },
					cookiesEnabled: { type: Boolean, required: false },
					sessionStorage: { type: Boolean, required: false },
					localStorage: { type: Boolean, required: false },
				},
				{ _id: false },
			),
			required: false,
		},
	},
	{ _id: false },
);

const fingerprintSummaryField = {
	type: FingerprintSummaryRecordSchema,
	required: false,
};

export const PoWCaptchaRecordSchema = new Schema<PoWCaptchaRecord>({
	challenge: { type: String, required: true },
	dappAccount: { type: String, required: true },
	userAccount: { type: String, required: true },
	requestedAtTimestamp: { type: Date, required: true },
	submittedAtTimestamp: { type: Date, required: false },
	verifiedAtTimestamp: { type: Date, required: false },
	failedAtTimestamp: { type: Date, required: false },
	lastUpdatedTimestamp: { type: Date, required: false },
	result: {
		status: { type: String, enum: CaptchaStatus, required: true },
		reason: {
			type: String,
			enum: translationKeys,
			required: false,
		},
		error: { type: String, required: false },
	},
	difficulty: { type: Number, required: true },
	ipAddress: CompositeIpAddressRecordSchemaObj,
	providedIp: {
		type: new Schema(CompositeIpAddressRecordSchemaObj, { _id: false }),
		required: false,
	},
	metadata: {
		type: new Schema(
			{
				email: { type: String, required: false },
				emailNormalised: { type: String, required: false },
			},
			{ _id: false },
		),
		required: false,
	},
	clientMetaData: {
		type: new Schema(ClientMetaDataRecordSchemaObj, { _id: false }),
		required: false,
	},
	headers: { type: Object, required: true },
	ja4: { type: String, required: true },
	userSignature: { type: String, required: false },
	userSubmitted: { type: Boolean, required: true },
	serverChecked: { type: Boolean, required: true },
	storedAtTimestamp: { type: Date, required: false, expires: ONE_MONTH },
	// See `StoredCaptcha.pendingStage` — `true` while the record has
	// unstaged changes. Indexed via a tiny partial index so the
	// StoreCommitmentsExternal sweep scans only pending rows instead of
	// the whole collection.
	pendingStage: { type: Boolean, required: false },
	// Mirrors `Session.blocked`. See `StoredCaptcha.blocked`.
	blocked: { type: Boolean, required: false },
	// Full ipinfo payload. Replaces the flat `vpn`, `countryCode`,
	// `geolocation` and other per-flag fields — consumers narrow on
	// `ipInfo.isValid` and read whichever sub-field they need.
	ipInfo: { type: Object, required: false },
	parsedUserAgentInfo: { type: Object, required: false },
	sessionId: {
		type: String,
		required: false,
	},
	coords: { type: [[[Number]]], required: false },
	// Current behavioral data storage format (packed)
	deviceCapability: { type: String, required: false },
	behavioralDataPacked: {
		type: {
			c1: { type: [Schema.Types.Mixed], required: true },
			c2: { type: [Schema.Types.Mixed], required: true },
			c3: { type: [Schema.Types.Mixed], required: true },
			c4: { type: [Schema.Types.Mixed], required: false },
			d: { type: String, required: true },
		},
		required: false,
	},
	// The solve's input as one batch. Stored beside c1–c4 while their readers move to it.
	input: { type: Schema.Types.Mixed, required: false },
	providerSignature: { type: String, required: true },
	fingerprintSummary: fingerprintSummaryField,
	// Internal ML labelling applied by superadmins via the audit page.
	label: { type: String, enum: Object.values(CaptchaLabel), required: false },
	labelReason: { type: String, required: false },
	labelledBy: { type: String, required: false },
	labelledAt: { type: Date, required: false },
});

// Set an index on the captchaId field, ascending
PoWCaptchaRecordSchema.index({ challenge: 1 });
// Supports the labelled-dataset export query (`{ label: { $exists: true } }`).
PoWCaptchaRecordSchema.index({ label: 1, dappAccount: 1 });
PoWCaptchaRecordSchema.index({ lastUpdatedTimestamp: 1 });
PoWCaptchaRecordSchema.index({ dappAccount: 1, requestedAtTimestamp: 1 });
PoWCaptchaRecordSchema.index({ "ipAddress.lower": 1 });
PoWCaptchaRecordSchema.index({ "ipAddress.upper": 1 });
PoWCaptchaRecordSchema.index({ "result.reason": 1 });
PoWCaptchaRecordSchema.index({ "ipInfo.countryCode": 1 });
PoWCaptchaRecordSchema.index({ "ipInfo.isVPN": 1 });
// Supports the CHECK_IP_INFO / PARSE_USER_AGENT backfill queries
// (`{ <field>: { $exists: false } }`). Regular (non-sparse) indexes
// include entries for documents missing the field, which is what the
// planner needs for `$exists: false`. A partial filter can't help here:
// MongoDB rewrites `$exists: false` to `$not: { $exists: true }`, and
// `$not` isn't allowed inside `partialFilterExpression`.
PoWCaptchaRecordSchema.index({ ipInfo: 1 });
PoWCaptchaRecordSchema.index({ parsedUserAgentInfo: 1 });
// Supports the per-email submission-count check
// (`spamFilter.emailRules.maxEmailSubmissionCount`). The `serverChecked: 1`
// suffix keeps the count query index-only when the filter narrows on it,
// and the partial filter keeps the index tiny — only rows that both carry
// a normalised email AND have been server-checked are indexed.
PoWCaptchaRecordSchema.index(
	{ dappAccount: 1, "metadata.emailNormalised": 1, serverChecked: 1 },
	{
		name: "spamEmailCount_partial",
		partialFilterExpression: {
			"metadata.emailNormalised": { $exists: true },
			serverChecked: true,
		},
	},
);
// Compound partial index serving the StoreCommitmentsExternal sweep. Only
// records with `pendingStage: true` are indexed and the `_id` component
// preserves sort ordering, so the paginated sweep can use ONE index for
// both the filter AND the `sort({_id:1})` without falling back to the
// `_id` index (which would then filter `pendingStage:true` in memory,
// touching the whole collection). The keyset sweep in
// `getUnstoredDappUserPoWCommitments` compares `_id > afterId` on this
// index directly. Old callers passing `skip(N)` still work but are O(N)
// on the pending set only — much smaller than the collection scan.
PoWCaptchaRecordSchema.index(
	{ pendingStage: 1, _id: 1 },
	{
		name: "pendingStage_partial",
		partialFilterExpression: { pendingStage: true },
	},
);
// Partial index for "give me the blocked PoW records" queries — only carries
// the (typically small) rejected subset, so scans stay cheap. No `sparse`
// here: Mongo rejects an index that sets both, and a partialFilterExpression
// already excludes every document that doesn't match.
PoWCaptchaRecordSchema.index(
	{ blocked: 1 },
	{
		name: "blocked_partial",
		partialFilterExpression: { blocked: true },
	},
);

/**
 * Fields shared by every interactive captcha record. Kept in one place because
 * the portal and audit views read them generically, so a field missed on one
 * type shows up as an empty column rather than a compile error.
 */
const interactiveCaptchaRecordFields = {
	fingerprintSummary: fingerprintSummaryField,
	challenge: { type: String, required: true },
	dappAccount: { type: String, required: true },
	userAccount: { type: String, required: true },
	requestedAtTimestamp: { type: Date, required: true },
	submittedAtTimestamp: { type: Date, required: false },
	verifiedAtTimestamp: { type: Date, required: false },
	failedAtTimestamp: { type: Date, required: false },
	lastUpdatedTimestamp: { type: Date, required: false },
	result: {
		status: { type: String, enum: CaptchaStatus, required: true },
		reason: {
			type: String,
			enum: translationKeys,
			required: false,
		},
		error: { type: String, required: false },
	},
	ipAddress: CompositeIpAddressRecordSchemaObj,
	providedIp: {
		type: new Schema(CompositeIpAddressRecordSchemaObj, { _id: false }),
		required: false,
	},
	metadata: {
		type: new Schema(
			{
				email: { type: String, required: false },
				emailNormalised: { type: String, required: false },
			},
			{ _id: false },
		),
		required: false,
	},
	clientMetaData: {
		type: new Schema(ClientMetaDataRecordSchemaObj, { _id: false }),
		required: false,
	},
	headers: { type: Object, required: true },
	ja4: { type: String, required: true },
	userSignature: { type: String, required: false },
	userSubmitted: { type: Boolean, required: true },
	serverChecked: { type: Boolean, required: true },
	storedAtTimestamp: { type: Date, required: false, expires: ONE_MONTH },
	// See `StoredCaptcha.pendingStage`.
	pendingStage: { type: Boolean, required: false },
	// Mirrors `Session.blocked`. See `StoredCaptcha.blocked`.
	blocked: { type: Boolean, required: false },
	// Full ipinfo payload. Replaces the flat `vpn`, `countryCode`,
	// `geolocation` and other per-flag fields — consumers narrow on
	// `ipInfo.isValid` and read whichever sub-field they need.
	ipInfo: { type: Object, required: false },
	parsedUserAgentInfo: { type: Object, required: false },
	sessionId: {
		type: String,
		required: false,
	},
	coords: { type: [[[Number]]], required: false },
	// Current behavioral data storage format (packed)
	deviceCapability: { type: String, required: false },
	behavioralDataPacked: {
		type: {
			c1: { type: [Schema.Types.Mixed], required: true },
			c2: { type: [Schema.Types.Mixed], required: true },
			c3: { type: [Schema.Types.Mixed], required: true },
			c4: { type: [Schema.Types.Mixed], required: false },
			d: { type: String, required: true },
		},
		required: false,
	},
	// The solve's input as one batch. Stored beside c1–c4 while their readers move to it.
	input: { type: Schema.Types.Mixed, required: false },
	providerSignature: { type: String, required: true },
};

const pointerEventSchema = () =>
	new Schema<{ x: number; y: number; t: number }>(
		{
			x: { type: Number, required: true },
			y: { type: Number, required: true },
			t: { type: Number, required: true },
		},
		{ _id: false },
	);

export const PuzzleCaptchaRecordSchema = new Schema<PuzzleCaptchaRecord>({
	...interactiveCaptchaRecordFields,
	targetX: { type: Number, required: true },
	targetY: { type: Number, required: true },
	originX: { type: Number, required: true },
	originY: { type: Number, required: true },
	tolerance: { type: Number, required: true },
	finalX: { type: Number, required: false },
	finalY: { type: Number, required: false },
	distanceFromTarget: { type: Number, required: false },
	retried: { type: Boolean, required: false },
	// Render inputs kept so the portal can replay the exact puzzle a user was
	// served. Patched on after the imagery is produced, so absent on older
	// records and on any challenge whose render threw. `backgroundSeed` and
	// `renderSeed` regenerate the clean background and must never be served to
	// a caller — see puzzle-assets/src/prng.ts.
	render: {
		type: new Schema<PuzzleRenderRecord>(
			{
				level: { type: Number, required: false },
				pieceSize: { type: Number, required: true },
				geometry: {
					width: { type: Number, required: true },
					height: { type: Number, required: true },
					notchSize: { type: Number, required: true },
				},
				settings: {
					decoyCount: { type: Number, required: true },
					decoyEdgeDarkness: { type: Number, required: true },
					decoyBodyBrightness: { type: Number, required: true },
					holeDarken: { type: Number, required: true },
					decoyHoleDarken: { type: Number, required: true },
					lookalikeDecoys: { type: Number, required: false },
				},
				backgroundSeed: { type: String, required: true },
				renderSeed: { type: String, required: true },
				renderer: { type: Number, required: false },
			},
			{ _id: false },
		),
		required: false,
	},
	puzzleEvents: {
		type: [pointerEventSchema()],
		required: false,
	},
});

export const IconOrderCaptchaRecordSchema = new Schema<IconOrderCaptchaRecord>({
	...interactiveCaptchaRecordFields,
	tolerance: { type: Number, required: true },
	targets: {
		type: [
			new Schema<StoredIconTarget>(
				{
					x: { type: Number, required: true },
					y: { type: Number, required: true },
					size: { type: Number, required: true },
					kind: { type: String, required: true },
				},
				{ _id: false },
			),
		],
		required: true,
	},
	clicks: {
		type: [
			new Schema<{ x: number; y: number }>(
				{
					x: { type: Number, required: true },
					y: { type: Number, required: true },
				},
				{ _id: false },
			),
		],
		required: false,
	},
	iconOrderEvents: {
		type: [pointerEventSchema()],
		required: false,
	},
	// Render inputs kept so the portal can redraw the exact challenge a user
	// was served. `seed` regenerates the answer too, so it must never be served
	// to a caller — see IconOrderRenderRecord.
	render: {
		type: new Schema<IconOrderRenderRecord>(
			{
				geometry: {
					width: { type: Number, required: true },
					height: { type: Number, required: true },
					iconSize: { type: Number, required: true },
				},
				settings: {
					targetCount: { type: Number, required: true },
					decoyCount: { type: Number, required: true },
					strokeWidth: { type: Number, required: true },
					iconOpacity: { type: Number, required: true },
					haloOpacity: { type: Number, required: true },
					backgroundClutter: { type: Number, required: true },
				},
				seed: { type: String, required: true },
			},
			{ _id: false },
		),
		required: false,
	},
});

const indexInteractiveCaptchaRecord = <T>(schema: Schema<T>): void => {
	schema.index({ challenge: 1 });
	schema.index({ lastUpdatedTimestamp: 1 });
	schema.index({ dappAccount: 1, requestedAtTimestamp: 1 });
	schema.index({ "ipAddress.lower": 1 });
	schema.index({ "ipAddress.upper": 1 });
	schema.index({ "result.reason": 1 });
	schema.index({ "ipInfo.countryCode": 1 });
	schema.index({ "ipInfo.isVPN": 1 });
	schema.index({ ipInfo: 1 });
	schema.index({ parsedUserAgentInfo: 1 });
	// Compound `{pendingStage:1, _id:1}` partial — see PoWCaptchaRecordSchema's
	// pendingStage_partial for rationale.
	schema.index(
		{ pendingStage: 1, _id: 1 },
		{
			name: "pendingStage_partial",
			partialFilterExpression: { pendingStage: true },
		},
	);
	// See `PoWCaptchaRecordSchema.spamEmailCount_partial`.
	schema.index(
		{ dappAccount: 1, "metadata.emailNormalised": 1, serverChecked: 1 },
		{
			name: "spamEmailCount_partial",
			partialFilterExpression: {
				"metadata.emailNormalised": { $exists: true },
				serverChecked: true,
			},
		},
	);
	// See `PoWCaptchaRecordSchema.blocked_partial`.
	schema.index(
		{ blocked: 1 },
		{
			name: "blocked_partial",
			partialFilterExpression: { blocked: true },
		},
	);
};

export const AudioCaptchaRecordSchema = new Schema<AudioCaptchaRecord>({
	...interactiveCaptchaRecordFields,
	answer: { type: String, required: true },
	submittedAnswer: { type: String, required: false },
	replays: { type: Number, required: false },
	audioEvents: {
		type: [
			new Schema<AudioEvent>(
				{
					kind: { type: String, required: true },
					t: { type: Number, required: true },
				},
				{ _id: false },
			),
		],
		required: false,
	},
});

indexInteractiveCaptchaRecord(PuzzleCaptchaRecordSchema);
indexInteractiveCaptchaRecord(IconOrderCaptchaRecordSchema);
indexInteractiveCaptchaRecord(AudioCaptchaRecordSchema);

export const UserCommitmentRecordSchema = new Schema<UserCommitmentRecord>({
	fingerprintSummary: fingerprintSummaryField,
	userAccount: { type: String, required: true },
	dappAccount: { type: String, required: true },
	providerAccount: { type: String, required: true },
	datasetId: { type: String, required: true },
	id: { type: String, required: true },
	result: {
		status: { type: String, enum: CaptchaStatus, required: true },
		reason: {
			type: String,
			enum: translationKeys,
			required: false,
		},
		error: { type: String, required: false },
	},
	ipAddress: CompositeIpAddressRecordSchemaObj,
	providedIp: {
		type: new Schema(CompositeIpAddressRecordSchemaObj, { _id: false }),
		required: false,
	},
	metadata: {
		type: new Schema(
			{
				email: { type: String, required: false },
				emailNormalised: { type: String, required: false },
			},
			{ _id: false },
		),
		required: false,
	},
	clientMetaData: {
		type: new Schema(ClientMetaDataRecordSchemaObj, { _id: false }),
		required: false,
	},
	headers: { type: Object, required: true },
	ja4: { type: String, required: true },
	userSignature: { type: String, required: true },
	userSubmitted: { type: Boolean, required: true },
	serverChecked: { type: Boolean, required: true },
	storedAtTimestamp: { type: Date, required: false, expires: ONE_MONTH },
	requestedAtTimestamp: { type: Date, required: true },
	submittedAtTimestamp: { type: Date, required: false },
	verifiedAtTimestamp: { type: Date, required: false },
	failedAtTimestamp: { type: Date, required: false },
	lastUpdatedTimestamp: { type: Date, required: false },
	// See `StoredCaptcha.pendingStage`.
	pendingStage: { type: Boolean, required: false },
	// Mirrors `Session.blocked`. See `StoredCaptcha.blocked`.
	blocked: { type: Boolean, required: false },
	// Full ipinfo payload. Replaces the flat `vpn`, `countryCode`,
	// `geolocation` and other per-flag fields — consumers narrow on
	// `ipInfo.isValid` and read whichever sub-field they need.
	ipInfo: { type: Object, required: false },
	parsedUserAgentInfo: { type: Object, required: false },
	sessionId: {
		type: String,
		required: false,
	},
	coords: { type: [[[Number]]], required: false },
	inputMethods: {
		type: [[{ type: String, enum: Object.values(InputMethod) }]],
		required: false,
		default: undefined,
	},
	// Pending request fields for image captcha workflow
	pending: { type: Boolean, required: true },
	servedCaptchas: {
		type: [
			new Schema(
				{
					servedCaptchaId: { type: String, required: true },
					servedCaptchaContentId: { type: String, required: true },
					captchaId: { type: String, required: true },
					captchaContentId: { type: String, required: true },
					items: {
						type: [
							new Schema(
								{
									servedHash: { type: String, required: true },
									hash: { type: String, required: true },
								},
								{ _id: false },
							),
						],
						required: true,
					},
				},
				{ _id: false },
			),
		],
		required: false,
		default: undefined,
	},
	salt: { type: String, required: true },
	requestHash: { type: String, required: true },
	deadlineTimestamp: { type: Date, required: true },
	threshold: { type: Number, required: true },
	// Current behavioral data storage format (packed)
	deviceCapability: { type: String, required: false },
	behavioralDataPacked: {
		type: {
			c1: { type: [Schema.Types.Mixed], required: true },
			c2: { type: [Schema.Types.Mixed], required: true },
			c3: { type: [Schema.Types.Mixed], required: true },
			c4: { type: [Schema.Types.Mixed], required: false },
			d: { type: String, required: true },
		},
		required: false,
	},
	// The solve's input as one batch. Stored beside c1–c4 while their readers move to it.
	input: { type: Schema.Types.Mixed, required: false },
	// Internal ML labelling applied by superadmins via the audit page.
	label: { type: String, enum: Object.values(CaptchaLabel), required: false },
	labelReason: { type: String, required: false },
	labelledBy: { type: String, required: false },
	labelledAt: { type: Date, required: false },
});
// Set an index on the commitment id field, descending
UserCommitmentRecordSchema.index({ id: -1 });
// Supports the labelled-dataset export query (`{ label: { $exists: true } }`).
UserCommitmentRecordSchema.index({ label: 1, dappAccount: 1 });
UserCommitmentRecordSchema.index({
	lastUpdatedTimestamp: 1,
});
UserCommitmentRecordSchema.index({ userAccount: 1, dappAccount: 1 });
// Compound for the anomaly-detector top-level match
// (`{dappAccount: {$in: [...]}, requestedAtTimestamp: {$gte, $lt}}` followed
// by `{$sort: {requestedAtTimestamp: -1}}`). Mirrors the equivalent index on
// `PoWCaptchaRecordSchema` / `PuzzleCaptchaRecordSchema`; without it, the
// query planner falls back to a range scan on `{requestedAtTimestamp}` and
// FETCH-filters every doc by `dappAccount` — measured 2.7× wasted docs on a
// 1h window for a single high-share tenant, degrades linearly with window
// length and inversely with tenant share.
UserCommitmentRecordSchema.index({ dappAccount: 1, requestedAtTimestamp: 1 });
UserCommitmentRecordSchema.index({ "ipAddress.lower": 1 });
UserCommitmentRecordSchema.index({ "ipAddress.upper": 1 });
UserCommitmentRecordSchema.index({ "result.reason": 1 });
UserCommitmentRecordSchema.index({ "ipInfo.countryCode": 1 });
UserCommitmentRecordSchema.index({ "ipInfo.isVPN": 1 });
UserCommitmentRecordSchema.index({ requestHash: -1 });
UserCommitmentRecordSchema.index({ pending: 1 });
UserCommitmentRecordSchema.index({ ipInfo: 1 });
UserCommitmentRecordSchema.index({ parsedUserAgentInfo: 1 });
// Compound `{pendingStage:1, _id:1}` partial — see PoWCaptchaRecordSchema's
// pendingStage_partial for rationale. Fixes the runaway
// `getUnstoredDappUserCommitments` sweep that was choosing the plain `_id: 1`
// index and scanning ~1M docs per page under a large pending backlog.
UserCommitmentRecordSchema.index(
	{ pendingStage: 1, _id: 1 },
	{
		name: "pendingStage_partial",
		partialFilterExpression: { pendingStage: true },
	},
);
// See `PoWCaptchaRecordSchema.spamEmailCount_partial` — same purpose here
// for image captchas.
UserCommitmentRecordSchema.index(
	{ dappAccount: 1, "metadata.emailNormalised": 1, serverChecked: 1 },
	{
		name: "spamEmailCount_partial",
		partialFilterExpression: {
			"metadata.emailNormalised": { $exists: true },
			serverChecked: true,
		},
	},
);
// See `PoWCaptchaRecordSchema.blocked_partial`.
UserCommitmentRecordSchema.index(
	{ blocked: 1 },
	{
		name: "blocked_partial",
		partialFilterExpression: { blocked: true },
	},
);

export const DatasetRecordSchema = new Schema<DatasetWithIds>({
	contentTree: { type: [[String]], required: true },
	datasetContentId: { type: String, required: true },
	datasetId: { type: String, required: true },
	format: { type: String, required: true },
	solutionTree: { type: [[String]], required: true },
});
// Set an index on the datasetId field, ascending
DatasetRecordSchema.index({ datasetId: 1 });

export const SolutionRecordSchema = new Schema<SolutionRecord>({
	captchaId: { type: String, required: true },
	captchaContentId: { type: String, required: true },
	datasetId: { type: String, required: true },
	datasetContentId: { type: String, required: true },
	salt: { type: String, required: true },
	solution: { type: [String], required: true },
});
// Set an index on the captchaId field, ascending
SolutionRecordSchema.index({ captchaId: 1 });

export type UserSolutionRecord = mongoose.Document &
	zInfer<typeof UserSolutionSchema>;
export const UserSolutionRecordSchema = new Schema<UserSolutionRecord>(
	{
		captchaId: { type: String, required: true },
		captchaContentId: { type: String, required: true },
		salt: { type: String, required: true },
		solution: [{ type: String, required: true }],
		processed: { type: Boolean, required: true },
		checked: { type: Boolean, required: true },
		commitmentId: { type: String, required: true },
		createdAt: { type: Date, default: Date.now, expires: ONE_MONTH },
	},
	{ _id: false },
);
// Set an index on the captchaId field, ascending
UserSolutionRecordSchema.index({ captchaId: 1 });
// Set an index on the commitment id field, descending
UserSolutionRecordSchema.index({ commitmentId: -1 });

export const ScheduledTaskSchema = object({
	processName: nativeEnum(ScheduledTaskNames),
	datetime: date(),
	updated: date().optional(),
	status: nativeEnum(ScheduledTaskStatus),
	result: object({
		data: any().optional(),
		error: any().optional(),
	}).optional(),
});

export type ScheduledTask = zInfer<typeof ScheduledTaskSchema>;

export type ScheduledTaskRecord = mongoose.Document & ScheduledTask;

type ScheduledTaskMongoose = ScheduledTaskRecord;

export const ScheduledTaskRecordSchema = new Schema<ScheduledTaskMongoose>({
	processName: { type: String, enum: ScheduledTaskNames, required: true },
	datetime: { type: Date, required: true, expires: ONE_WEEK },
	updated: { type: Date, required: false },
	status: { type: String, enum: ScheduledTaskStatus, required: true },
	result: {
		type: new Schema<ScheduledTaskResult>(
			{
				error: { type: String, required: false },
				data: { type: Object, required: false },
			},
			{ _id: false },
		),
		required: false,
	},
});
ScheduledTaskRecordSchema.index({ processName: 1 });
ScheduledTaskRecordSchema.index({ processName: 1, status: 1 });
ScheduledTaskRecordSchema.index({ _id: 1, status: 1 });

export type ScheduledTaskLease = {
	_id: ScheduledTaskNames;
	holder: string;
	expiresAt: Date;
};

export type ScheduledTaskLeaseRecord = mongoose.Document & ScheduledTaskLease;

export const ScheduledTaskLeaseRecordSchema =
	new Schema<ScheduledTaskLeaseRecord>(
		{
			_id: { type: String, enum: ScheduledTaskNames, required: true },
			holder: { type: String, required: true },
			expiresAt: { type: Date, required: true },
		},
		{ versionKey: false },
	);

export type SessionRecord = mongoose.Document & Session;

const WebRtcSignalRecordSchema = new Schema<WebRtcSignal>(
	{
		outcome: { type: String, enum: WebRtcOutcome, required: true },
		clientStatus: { type: String, enum: WebRtcClientStatus, required: true },
		gatherMs: { type: Number, required: true },
		srflxCount: { type: Number, required: true },
		hostMdnsCount: { type: Number, required: true },
		hostRawCount: { type: Number, required: true },
		requestIpSeen: { type: Boolean, required: false },
		seenIps: { type: [String], required: false, default: undefined },
		leaked: {
			type: new Schema(
				{
					ip: { type: String, required: false },
					asnNumber: { type: Number, required: false },
					asnOrganization: { type: String, required: false },
					countryCode: { type: String, required: false },
					isProxy: { type: Boolean, required: false },
					isVPN: { type: Boolean, required: false },
					isDatacenter: { type: Boolean, required: false },
				},
				{ _id: false },
			),
			required: false,
		},
	},
	{ _id: false },
);

const DetectorLoadFailureRecordSchema = new Schema<DetectorLoadFailure>(
	{
		stage: { type: String, enum: DetectorLoadStage, required: true },
		error: { type: String, required: false },
		cspDirectives: { type: [String], required: false, default: undefined },
	},
	{ _id: false },
);

export const SessionRecordSchema = new Schema<SessionRecord>({
	fingerprintSummary: fingerprintSummaryField,
	webrtc: { type: WebRtcSignalRecordSchema, required: false },
	detectorLoadFailure: {
		type: DetectorLoadFailureRecordSchema,
		required: false,
	},
	sessionId: { type: String, required: true },
	createdAt: { type: Date, required: true },
	token: { type: String, required: true },
	score: { type: Number, required: true },
	threshold: { type: Number, required: true },
	scoreComponents: {
		baseScore: { type: Number, required: true },
		lScore: { type: Number, required: false },
		timeout: { type: Number, required: false },
		accessPolicy: { type: Number, required: false },
		unverifiedHost: { type: Number, required: false },
		webView: { type: Number, required: false },
		triggeredDetectors: { type: [Number], required: false },
		shadowDomPenalty: { type: Boolean, required: false },
		dnsAsymmetry: { type: Number, required: false },
		ipDetectorRisk: { type: Number, required: false },
	},
	ipAddress: CompositeIpAddressRecordSchemaObj,
	captchaType: { type: String, enum: CaptchaType, required: true },
	mode: { type: String, enum: ModeEnum, required: false },
	solvedImagesCount: { type: Number, required: false },
	powDifficulty: { type: Number, required: false },
	// Validated by `ChallengeParamsSchema`; its shape depends on `type`.
	challengeParams: { type: Schema.Types.Mixed, required: false },
	// Puzzle render overrides chosen by the routing machine. Stored as a
	// free-form subdocument so the shape stays in step with
	// PuzzleSettingsSchema without a second place to update — the value is
	// already validated by RoutingMachineOutputSchema before it gets here.
	puzzleTolerance: { type: Number, required: false },
	puzzle: { type: Object, required: false },
	iconOrderTolerance: { type: Number, required: false },
	iconOrder: { type: Object, required: false },
	// Ladder index the two fields above were sampled from, reported onto the
	// challenge record. See `Session.puzzleLevel`.
	puzzleLevel: { type: Number, required: false },
	storedAtTimestamp: { type: Date, required: false, expires: ONE_DAY },
	lastUpdatedTimestamp: { type: Date, required: false },
	// See `StoredCaptcha.pendingStage` — same semantics on Session records.
	pendingStage: { type: Boolean, required: false },
	deleted: { type: Boolean, required: false },
	userSitekeyIpHash: { type: String, required: false },
	webView: { type: Boolean, required: true, default: false },
	iFrame: { type: Boolean, required: true, default: false },
	// True when this session was created by the post-PoW routing machine as
	// an escalation of an earlier session. Optional so ordinary
	// frictionless-created sessions can omit it and stay slim.
	isEscalation: { type: Boolean, required: false },
	// SessionId of the session this one escalated from, when isEscalation is
	// true. Read-time fallback source for fields that are inherently populated
	// on the origin (simdReadings, dnsEvent, etc.) but not on the escalation
	// itself — avoids the write-time race between the origin's fire-and-forget
	// SIMD-attach / DNS-event patches and buildEscalation's Mongo read. The
	// walker in captchaManager.getSessionRecordWithOriginFallback fills the
	// gap only for fields that are inherently origin-populated; escalation-
	// owned fields (captchaType, sessionId, score, etc.) are never overridden.
	originSessionId: { type: String, required: false },
	escalationDepth: { type: Number, required: false },
	solveDevice: {
		type: new Schema(
			{ deviceCapability: String, touchEventCount: Number },
			{ _id: false },
		),
		required: false,
	},
	refreshOf: { type: String, required: false },
	retryOf: { type: String, required: false },
	refreshCount: { type: Number, required: false },
	refreshedAfterMs: { type: Number, required: false },
	decryptedHeadHash: { type: String, required: false, default: "" },
	bundleId: { type: String, required: false },
	siteKey: { type: String, required: false },
	// Full page URL the widget was rendered on (origin + path only; query
	// string, fragment and credentials stripped). See Session.currentUrl —
	// `currentUrl` is the top-frame URL, `iframeUrl` is the widget's own
	// frame URL when embedded (undefined when the widget IS the top frame).
	currentUrl: { type: String, required: false },
	iframeUrl: { type: String, required: false },
	// Computed at session-creation time from (currentUrl, iframeUrl) via
	// isProtectDeployment. Persisted only when true so ordinary sessions
	// stay slim and the sparse index below only carries Protect records.
	isProtect: { type: Boolean, required: false },
	reason: { type: String, required: false },
	blocked: { type: Boolean, required: false },
	// On synthetic blocked-session records (blocked=true, deleted=true)
	// these carry the identity of the access-policy rule that fired at the
	// request-time block middleware — the Traffic page joins on these to
	// surface which rules are blocking traffic and at what volume.
	ruleHash: { type: String, required: false },
	ruleType: { type: [String], required: false },
	ruleDescription: { type: String, required: false },
	// The matched rule itself, denormalised at enforcement time. Written by
	// every access-policy path (block middleware, frictionless entry, and the
	// verify-time hard-block check) — not just the middleware — so the audit
	// page can name the exact policy that acted on a request after the rule
	// itself has expired. Mixed rather than a sub-schema: the shape is owned
	// by MatchedAccessRuleSchema in @prosopo/types, which validates on the
	// way in, and a second mongoose-side definition would only drift from it.
	matchedRule: { type: Schema.Types.Mixed, required: false },
	shadowRules: { type: [String], default: undefined, required: false },
	// Full ipinfo payload — replaces flat `countryCode` / `geolocation`
	// fields. Mirrors the captcha record schemas (PoW / Puzzle /
	// UserCommitment).
	ipInfo: { type: Object, required: false },
	headers: { type: Object, required: false },
	result: {
		type: new Schema(
			{
				status: {
					type: String,
					enum: Object.values(CaptchaStatus),
					required: true,
				},
				reason: { type: String, required: false },
				error: { type: String, required: false },
			},
			{ _id: false },
		),
		required: false,
	},
	userSubmitted: { type: Boolean, required: false },
	serverChecked: { type: Boolean, required: false },
	serverCheckedSiteKey: { type: String, required: false },
	// No default, so sessions nobody tried to misuse don't carry an empty array.
	rejectedVerifySiteKeys: {
		type: [String],
		required: false,
		default: undefined,
	},
	// Web Bot Auth: true on sessions issued to a verified Ed25519 signer.
	// Boolean shortcut; the full Signature-Agent URL is on webBotAuthAgent.
	agent: { type: Boolean, required: false },
	// Verified Signature-Agent URL (e.g. "https://chatgpt.com"). Presence
	// on a session makes the `/verify` path require the operator to pass
	// `ip` and enforces `session.ipAddress === ip` for replay defence.
	webBotAuthAgent: { type: String, required: false },
	// WASM SIMD CPU fingerprint readings collected by the catcher client.
	// Stored as a free-form Mixed sub-document because the shape is a
	// discriminated union and the dataset is still evolving — Zod validates
	// at the boundary, Mongoose just persists it.
	simdReadings: { type: Schema.Types.Mixed, required: false },
	// Stage at which the SIMD readings first arrived on this session
	// (frictionless / challenge / submit). First-hop-wins.
	simdReadingsStage: { type: String, required: false },
	// Everything the detector reported — see @prosopo/types `Session.d`.
	// Mixed because the whole point is that its shape is not declared here;
	// the provider caps and sanitises it on ingress so it is always safe to
	// store. Mongoose would silently drop an undeclared subdocument under
	// strict mode, which is exactly the failure this field exists to end.
	d: { type: Schema.Types.Mixed, required: false },
	// Detector data sent with a solution submission. See Session.dSubmit.
	dSubmit: { type: Schema.Types.Mixed, required: false },
	// Per-TLS-connection handshake timings forwarded by the chaddy Caddy
	// plugin (X-TLS-TCP-To-Chello-Us / X-TLS-Chello-To-Handshake-Us).
	// See @prosopo/types Session.tcpToChelloUs for full semantics.
	tcpToChelloUs: { type: Number, required: false },
	chelloToHandshakeUs: { type: Number, required: false },
	// Raw per-connection TCP-handshake signals forwarded by chaddy from
	// its co-located tcp-probe eBPF sidecar. Wire-observed primitives
	// (RFC-793 / RFC-9293) — see @prosopo/types Session for full schema.
	// Undefined on sessions that came in without the tcp-probe pipeline.
	synNs: { type: Number, required: false },
	synackNs: { type: Number, required: false },
	ackNs: { type: Number, required: false },
	observedTtl: { type: Number, required: false },
	tcpMss: { type: Number, required: false },
	tcpWscale: { type: Number, required: false },
	tcpWindow: { type: Number, required: false },
	// Whole-SYN fields from the 104-byte probe record. `tcpOptsKinds` is the
	// decoded option-kind list in wire order, not the probe's packed u64 —
	// see @prosopo/types Session for why it cannot be stored packed.
	tcpOptsKinds: { type: [Number], required: false },
	tcpOptsPresent: { type: Number, required: false },
	tcpOptsCount: { type: Number, required: false },
	tcpTsval: { type: Number, required: false },
	tcpTsecr: { type: Number, required: false },
	tcpFlags: { type: Number, required: false },
	tcpDataOffsetResv: { type: Number, required: false },
	tcpUrgPtr: { type: Number, required: false },
	ipIdent: { type: Number, required: false },
	ipTotalLen: { type: Number, required: false },
	ipFragFlags: { type: Number, required: false },
	ipTos: { type: Number, required: false },
	// Superseded by tcpOptsPresent / tcpOptsKinds; kept because historical
	// rows hold them and routing rules read them.
	tcpOptsFlags: { type: Number, required: false },
	tcpOptsOrder: { type: Number, required: false },
	tcpProbe: { type: Schema.Types.Mixed, required: false },
	tlsHandshakeRttUs: { type: Number, required: false },
	// DNS observation merge target. Populated by
	// POST /v1/prosopo/provider/admin/dns/event from the dns-event
	// sidecar (see types/provider/database.ts → Session.dnsEvent).
	dnsEvent: {
		type: new Schema(
			{
				resolverIp: { type: String, required: false },
				peerIp: { type: String, required: false },
				pathValid: { type: Boolean, required: false },
				assetSeen: { type: Boolean, required: false },
				receivedAt: { type: Date, required: true },
			},
			{ _id: false },
		),
		required: false,
	},
	// Site-owner metadata the widget was rendered with — see
	// `Session.clientMetaData`. Written at issuance when the widget reported a
	// session id, and mirrored up from the captcha record at solve time, so the
	// session row carries the same `clientSessionId` the verify call correlates
	// against either way.
	clientMetaData: {
		type: new Schema(ClientMetaDataRecordSchemaObj, { _id: false }),
		required: false,
	},
} satisfies AllKeys<Session>);

SessionRecordSchema.index({ createdAt: 1 });
SessionRecordSchema.index({ deleted: 1 });
SessionRecordSchema.index({ blocked: 1 });
SessionRecordSchema.index({ sessionId: 1 }, { unique: true });
SessionRecordSchema.index({ userSitekeyIpHash: 1 });
// Dotted path into the detector bag. Sparse, so only sessions whose detector
// actually reported this key are carried.
SessionRecordSchema.index(
	{ siteKey: 1, "d.em": 1, createdAt: -1 },
	{ sparse: true },
);
SessionRecordSchema.index({ token: 1 });
SessionRecordSchema.index({ siteKey: 1 }, { background: true, sparse: true });
// Per-IP session lookups. Already present in production, created by hand;
// declaring it here so every environment gets it and the lookups stay index
// point-lookups rather than dropping to a collection scan.
SessionRecordSchema.index({ siteKey: 1, "ipInfo.ip": 1 }, { background: true });
// Traffic-page aggregations group blocked-session records by rule. Sparse
// so legit sessions (no rule fields) don't bloat the index.
SessionRecordSchema.index(
	{ siteKey: 1, blocked: 1, createdAt: 1 },
	{ background: true, sparse: true },
);
SessionRecordSchema.index({ ruleHash: 1 }, { background: true, sparse: true });
// Escalation analytics — sparse because ordinary frictionless sessions
// omit the field, so the index only carries the small subset of records
// minted by the post-PoW router.
SessionRecordSchema.index(
	{ isEscalation: 1, createdAt: 1 },
	{ background: true, sparse: true },
);
// Protect analytics — same rationale as isEscalation. Only sessions minted
// through a `protect.<tenant>` iframe carry the field, so the sparse index
// stays small and lets us cheaply filter "give me Protect sessions in the
// last N days" without a full collection scan.
SessionRecordSchema.index(
	{ isProtect: 1, createdAt: 1 },
	{ background: true, sparse: true },
);
// Compound indexes for session aggregation queries
SessionRecordSchema.index({
	createdAt: 1,
	captchaType: 1,
	"scoreComponents.baseScore": 1,
});
SessionRecordSchema.index({ createdAt: 1, deleted: 1 });
// Index for querying session verification status
SessionRecordSchema.index(
	{ "result.status": 1 },
	{ background: true, sparse: true },
);
// Compound `{pendingStage:1, _id:1}` partial — see PoWCaptchaRecordSchema's
// pendingStage_partial for rationale.
SessionRecordSchema.index(
	{ pendingStage: 1, _id: 1 },
	{
		name: "pendingStage_partial",
		partialFilterExpression: { pendingStage: true },
	},
);

export type DecisionMachineArtifactRecord = mongoose.Document &
	DecisionMachineArtifact;
export const DecisionMachineArtifactRecordSchema =
	new Schema<DecisionMachineArtifactRecord>({
		scope: {
			type: String,
			enum: Object.values(DecisionMachineScope),
			required: true,
		},
		dappAccount: { type: String, required: false },
		kind: {
			type: String,
			enum: Object.values(DecisionMachineKind),
			required: false,
		},
		runtime: {
			type: String,
			enum: Object.values(DecisionMachineRuntime),
			required: true,
		},
		language: {
			type: String,
			enum: Object.values(DecisionMachineLanguage),
			required: false,
		},
		source: { type: String, required: true },
		name: { type: String, required: false },
		version: { type: String, required: false },
		captchaType: {
			type: String,
			enum: CHALLENGE_CAPTCHA_TYPES,
			required: false,
		},
		createdAt: { type: Date, required: true },
		updatedAt: { type: Date, required: true },
	});
// Unique index: one artifact per (scope, dappAccount, kind) combination
DecisionMachineArtifactRecordSchema.index(
	{ scope: 1, dappAccount: 1, kind: 1 },
	{ unique: true },
);
DecisionMachineArtifactRecordSchema.index({ updatedAt: -1 });

export type DecisionMachineModuleRecord = mongoose.Document &
	DecisionMachineModule;
export const DecisionMachineModuleRecordSchema =
	new Schema<DecisionMachineModuleRecord>({
		name: { type: String, required: true },
		version: { type: String, required: true },
		sha256: { type: String, required: true },
		wasm: { type: Buffer, required: true },
		createdAt: { type: Date, required: true },
		updatedAt: { type: Date, required: true },
	});
DecisionMachineModuleRecordSchema.index({ name: 1 }, { unique: true });

export type ClientContextEntropyRecord = mongoose.Document &
	ClientContextEntropy;
export const ClientContextEntropyRecordSchema =
	new Schema<ClientContextEntropyRecord>(
		{
			account: { type: String, required: true },
			contextType: {
				type: String,
				enum: Object.values(ContextType),
				required: true,
			},
			entropy: { type: String, required: true },
			totalSessions: { type: Number, required: false },
			distinctHashes: { type: Number, required: false },
			urls: {
				type: [
					new Schema(
						{
							url: { type: String, required: true },
							sessions: { type: Number, required: true },
							entropy: { type: String, required: true },
						},
						{ _id: false },
					),
				],
				required: false,
			},
		},
		{ timestamps: { createdAt: true, updatedAt: true } },
	);
ClientContextEntropyRecordSchema.index(
	{ account: 1, contextType: 1 },
	{ unique: true },
);

/**
 * Field list for `ProviderDatabase.getSessionRecordBySessionId`.
 *
 * Hoisted to a `const` so the method's return type is *derived* from it — see
 * {@link ProjectedSession}. A caller that reads a field this projection does
 * not select now fails to compile, instead of silently receiving `undefined`
 * at runtime.
 *
 * That silent failure has shipped three times: the tcp-probe fields (decide
 * rules got `undefined` and never fired), the entropy fingerprints plus the
 * g / i / sw / md / bn / fs flags (which disabled the origin-session fallback
 * in `captchaManager.getSessionRecordWithOriginFallback` *and* made it issue a
 * redundant second query on every escalation), and the router's puzzle render
 * overrides. Adding a field to `Session` no longer implies it is readable
 * here; it has to be added below as well, and the compiler now says so.
 *
 * `headers` is selected by individual key rather than as a whole blob: the
 * flattened `req.headers` persisted at frictionless time can contain
 * `x-tls-clienthello` (a base64-encoded full TLS ClientHello, multi-KB per
 * session). That field is only consumed by `ja4Middleware` from the live
 * `req.headers` at the entry point — never re-read off the persisted Session —
 * so it just bloats every subsequent lookup. The enumerated list covers the
 * headers `buildEscalation` forwards onto the escalation session. New headers
 * that need to round-trip must be added here explicitly.
 */
export const SESSION_PROJECTION = {
	sessionId: 1,
	token: 1,
	score: 1,
	threshold: 1,
	scoreComponents: 1,
	ipAddress: 1,
	ipInfo: 1,
	webView: 1,
	iFrame: 1,
	isEscalation: 1,
	escalationDepth: 1,
	decryptedHeadHash: 1,
	siteKey: 1,
	reason: 1,
	mode: 1,
	solvedImagesCount: 1,
	// Puzzle render overrides a routing machine asked for.
	// getPuzzleCaptchaChallenge reads these off the session to
	// layer over the site defaults — without them projected the
	// overrides silently never apply.
	puzzleTolerance: 1,
	puzzle: 1,
	iconOrderTolerance: 1,
	iconOrder: 1,
	// Projected alongside them so the challenge record can report which ladder
	// level produced the override it just applied.
	puzzleLevel: 1,
	// Read by captchaManager.peek* to report the session's own
	// difficulty alongside solvedImagesCount.
	powDifficulty: 1,
	// Fed into DecisionMachineInput.ruleType by the pow / image /
	// puzzle verify paths, so decide rules can gate on which
	// access rule matched at frictionless entry.
	ruleType: 1,
	// Carried onto escalation sessions by `buildEscalation` so the
	// escalated record keeps the Protect tag.
	isProtect: 1,
	// The detector bag, whole. Read by `buildEscalation` (copied onto
	// the escalation session), by `getSessionRecordWithOriginFallback`
	// (merged from the origin), and by the verify paths that build
	// decision-machine input. Projecting it as one field is the reason
	// a new signal no longer needs a line here — the previous
	// per-signal list silently read `undefined` for anything anyone
	// forgot to add, and several were forgotten.
	d: 1,
	dSubmit: 1,
	userSitekeyIpHash: 1,
	simdReadings: 1,
	bundleId: 1,
	dnsEvent: 1,
	originSessionId: 1,
	// Read when a challenge is issued for an escalation; see deriveDevice.
	solveDevice: 1,
	// Read by the next refresh to extend the chain and time it.
	refreshCount: 1,
	createdAt: 1,
	currentUrl: 1,
	iframeUrl: 1,
	// Passed to decision machines at verify.
	webrtc: 1,
	webBotAuthAgent: 1,
	matchedRule: 1,
	// Merged with verify's own shadow matches so they aren't overwritten.
	shadowRules: 1,
	// Mirrored up from the captcha record at solve time. Projected
	// so session-level readers see the same clientSessionId the
	// captcha record carries.
	clientMetaData: 1,
	// Copied onto the captcha record a session leads to, and walked to
	// the origin for escalations; see getSessionRecordWithOriginFallback.
	fingerprintSummary: 1,
	// captchaType is required by the peek-before-consume path
	// in `CaptchaManager.isValidRequest` — without it, every
	// escalation peek would compare `undefined !== <requested>`
	// and forcibly return INCORRECT_CAPTCHA_TYPE on the happy
	// path too. Keep this projection in sync with whatever
	// fields the read-only callers need.
	captchaType: 1,
	// Single-use marker for the authenticated (Web Bot Auth) verify path.
	// `verifyAuthenticatedSession` reads it to reject a token that has already
	// been redeemed, then sets it — without the projection the check would read
	// `undefined` and every authenticated token would verify an unlimited
	// number of times.
	serverChecked: 1,
	// Raw per-connection TCP-handshake signals populated by the
	// tcp-probe eBPF sidecar (see @prosopo/types Session for the
	// wire semantics). The verify-time DM input surface exposes
	// these to decide rules (e.g. `tcp-stack-dc-linux-ts-off`,
	// `tcp-ttl-windows-ua-linux-stack`); every one of the img /
	// pow / puzzle verify paths forwards `sessionRecord?.tcpX`
	// into the DecisionMachineInput. Missed on the original
	// projection: the rules got `undefined` for every field and
	// silently never fired against real traffic even though
	// matching sessions were sitting in the DB.
	synNs: 1,
	synackNs: 1,
	ackNs: 1,
	observedTtl: 1,
	tcpMss: 1,
	tcpWscale: 1,
	tcpWindow: 1,
	tcpOptsKinds: 1,
	tcpOptsPresent: 1,
	tcpOptsCount: 1,
	tcpTsval: 1,
	tcpTsecr: 1,
	tcpFlags: 1,
	tcpDataOffsetResv: 1,
	tcpUrgPtr: 1,
	ipIdent: 1,
	ipTotalLen: 1,
	ipFragFlags: 1,
	ipTos: 1,
	tcpOptsFlags: 1,
	tcpOptsOrder: 1,
	tcpProbe: 1,
	tlsHandshakeRttUs: 1,
	"headers.user-agent": 1,
	"headers.accept": 1,
	"headers.accept-language": 1,
	"headers.accept-encoding": 1,
	"headers.sec-ch-ua": 1,
	"headers.sec-ch-ua-mobile": 1,
	"headers.sec-ch-ua-platform": 1,
	"headers.sec-ch-ua-platform-version": 1,
	"headers.sec-fetch-dest": 1,
	"headers.sec-fetch-mode": 1,
	"headers.sec-fetch-site": 1,
	"headers.sec-fetch-user": 1,
	"headers.referer": 1,
	"headers.origin": 1,
	"headers.prosopo-user": 1,
	"headers.prosopo-site-key": 1,
	"headers.prosopo-type": 1,
	"headers.x-prosopo-integration": 1,
	"headers.x-tls-version": 1,
} as const;

/**
 * The subset of `Session` that {@link SESSION_PROJECTION} actually returns.
 *
 * Dotted header keys are not `keyof Session`, so `Extract` drops them and
 * `headers` is re-added whole — the projected subset still arrives under that
 * key, just with fewer entries.
 */
export type ProjectedSession = Pick<
	Session,
	Extract<keyof typeof SESSION_PROJECTION, keyof Session> | "headers"
>;

/** A dapp-scoped decision machine always names the dapp it applies to. */
export type DecisionMachineTarget =
	| { scope: DecisionMachineScope.Global; dappAccount?: string }
	| { scope: DecisionMachineScope.Dapp; dappAccount: string };

/** Keyset paging over records still pending a central-DB sync. */
export type UnstoredRecordsPage = {
	limit?: number;
	afterId?: unknown;
};

export type StoreCaptchaRecordArgs = {
	challenge: PoWChallengeId;
	components: PoWChallengeComponents;
	providerSignature: string;
	ipAddress: CompositeIpAddress;
	headers: RequestHeaders;
	ja4: string;
	sessionId?: string;
	ipInfo?: IPInfoResponse;
};

export type StorePowCaptchaRecordArgs = StoreCaptchaRecordArgs & {
	difficulty: number;
	serverChecked?: boolean;
	userSubmitted?: boolean;
	userSignature?: string;
	fingerprintSummary?: FingerprintSummaryStored;
};

export type StorePuzzleCaptchaRecordArgs = StoreCaptchaRecordArgs & {
	targetX: number;
	targetY: number;
	originX: number;
	originY: number;
	tolerance: number;
	fingerprintSummary?: FingerprintSummaryStored;
};

export type StoreAudioCaptchaRecordArgs = StoreCaptchaRecordArgs & {
	answer: string;
};

export type StoreIconOrderCaptchaRecordArgs = StoreCaptchaRecordArgs & {
	targets: StoredIconTarget[];
	tolerance: number;
	render?: IconOrderRenderRecord;
};

export type UpdateCaptchaRecordResultArgs = {
	challenge: PoWChallengeId;
	result: CaptchaResult;
	serverChecked: boolean;
	userSubmitted: boolean;
	userSignature?: string;
	coords?: [number, number][][];
};

export type UpdatePowCaptchaRecordResultArgs = Omit<
	UpdateCaptchaRecordResultArgs,
	"serverChecked" | "userSubmitted"
> &
	Partial<
		Pick<UpdateCaptchaRecordResultArgs, "serverChecked" | "userSubmitted">
	>;

export type UpdateInteractiveCaptchaRecordResultArgs =
	UpdateCaptchaRecordResultArgs & {
		lastUpdatedTimestamp?: Date;
	};

export type StorePendingImageCommitmentArgs = {
	userAccount: string;
	dappAccount: string;
	requestHash: string;
	salt: string;
	deadlineTimestamp: Date;
	requestedAtTimestamp: Date;
	ipAddress: CompositeIpAddress;
	threshold: number;
	sessionId?: string;
	ipInfo?: IPInfoResponse;
	servedCaptchas?: ServedImageCaptcha[];
};

export interface IProviderDatabase extends IDatabase {
	// biome-ignore lint/suspicious/noExplicitAny: <explanation>
	tables: Tables<any>;

	ensureIndexes(): Promise<void>;

	storeDataset(dataset: Dataset): Promise<void>;

	getSolutions(datasetId: string): Promise<SolutionRecord[]>;

	getSolutionByCaptchaId(captchaId: string): Promise<SolutionRecord | null>;

	getDataset(datasetId: string): Promise<DatasetWithIds>;

	getRandomCaptcha(
		solved: boolean,
		datasetId: Hash | string,
		size?: number,
	): Promise<Captcha[] | undefined>;

	getCaptchaById(captchaId: string[]): Promise<Captcha[] | undefined>;

	removeCaptchas(captchaIds: string[]): Promise<void>;

	getDatasetDetails(
		datasetId: Hash | string | Uint8Array,
	): Promise<DatasetBase>;

	storeUserImageCaptchaSolution(
		captchas: CaptchaSolution[],
		commit: UserCommitment,
	): Promise<void>;

	storePendingImageCommitment(
		args: StorePendingImageCommitmentArgs,
	): Promise<void>;

	getPendingImageCommitment(
		requestHash: string,
	): Promise<PendingImageCaptchaRequest | undefined>;

	/**
	 * Atomically flips a pending image request to not-pending. Resolves true
	 * only for the one caller that performed the flip, so concurrent
	 * submissions against the same request cannot all be evaluated.
	 */
	updatePendingImageCommitmentStatus(requestHash: string): Promise<boolean>;

	getAllCaptchasByDatasetId(
		datasetId: string,
		captchaState?: CaptchaStates,
	): Promise<Captcha[] | undefined>;

	getAllDappUserSolutions(
		captchaId: string[],
	): Promise<UserSolutionRecord[] | undefined>;

	getDatasetIdWithSolvedCaptchasOfSizeN(
		solvedCaptchaCount: number,
	): Promise<string>;

	getRandomSolvedCaptchasFromSingleDataset(
		datasetId: string,
		size: number,
	): Promise<CaptchaSolution[]>;

	getDappUserSolutionById(
		commitmentId: string,
	): Promise<UserSolutionRecord | undefined>;

	getDappUserCommitmentById(
		commitmentId: string,
	): Promise<UserCommitment | undefined>;

	getDappUserCommitmentByAccount(
		userAccount: string,
		dappAccount: string,
	): Promise<UserCommitmentRecord[]>;

	approveDappUserCommitment(
		commitmentId: string,
		coords?: [number, number][][],
	): Promise<void>;

	disapproveDappUserCommitment(args: {
		commitmentId: string;
		reason?: ResultReason;
		coords?: [number, number][][];
	}): Promise<void>;

	getCheckedDappUserCommitments(): Promise<UserCommitmentRecord[]>;

	/**
	 * Keyset-paginated sweep of pending user commitments. Callers pass the
	 * `_id` of the last row from the previous page (or omit for the first
	 * page); the query resumes from `_id > afterId` sorted ascending. Backed
	 * by the compound `pendingStage_partial` index — cost scales with page
	 * size, not with total collection size.
	 */
	getUnstoredDappUserCommitments(
		page?: UnstoredRecordsPage,
	): Promise<UserCommitmentRecord[]>;

	markDappUserCommitmentsStored(
		commitmentIds: Hash[],
		asOfTimestamp?: Date,
	): Promise<void>;

	/**
	 * Marks commitments server-checked, skipping ones already checked.
	 * Resolves to the number this call newly claimed — a verify must only
	 * proceed when it claimed its commitment, otherwise a concurrent verify
	 * of the same token already did.
	 */
	markDappUserCommitmentsChecked(commitmentIds: Hash[]): Promise<number>;

	updateDappUserCommitment(
		commitmentId: UserCommitment["id"],
		updates: Partial<UserCommitment>,
	): Promise<void>;

	/**
	 * Counts server-checked captcha records (across image, PoW, puzzle and
	 * icon-order collections) for a dapp whose `metadata.emailNormalised`
	 * equals the given value. Backs the per-email submission-count rejection
	 * in the verify tasks. Returns 0 when the normalised email is empty.
	 */
	countCommitmentsByNormalisedEmail(
		dappAccount: string,
		emailNormalised: string,
	): Promise<number>;

	/**
	 * Keyset-paginated sweep of pending PoW captchas. See
	 * {@link getUnstoredDappUserCommitments} for the resumption contract.
	 */
	getUnstoredDappUserPoWCommitments(
		page?: UnstoredRecordsPage,
	): Promise<PoWCaptchaRecord[]>;

	/** Same claim contract as {@link markDappUserCommitmentsChecked}. */
	markDappUserPoWCommitmentsChecked(challengeIds: string[]): Promise<number>;

	/** Same claim contract as {@link markDappUserCommitmentsChecked}. */
	markPuzzleCaptchaRecordChecked(challenge: PoWChallengeId): Promise<boolean>;

	/** Same claim contract as {@link markDappUserCommitmentsChecked}. */
	markIconOrderCaptchaRecordChecked(
		challenge: PoWChallengeId,
	): Promise<boolean>;

	/** Same claim contract as {@link markDappUserCommitmentsChecked}. */
	markAudioCaptchaRecordChecked(challenge: PoWChallengeId): Promise<boolean>;

	markDappUserPoWCommitmentsStored(
		challengeIds: string[],
		asOfTimestamp?: Date,
	): Promise<void>;

	flagProcessedDappUserSolutions(captchaIds: Hash[]): Promise<void>;

	getLastScheduledTaskStatus(
		task: ScheduledTaskNames,
		status?: ScheduledTaskStatus,
	): Promise<ScheduledTaskRecord | undefined>;

	getScheduledTaskStatus(
		taskId: Types.ObjectId,
		status: ScheduledTaskStatus,
	): Promise<ScheduledTaskRecord | undefined>;

	createScheduledTaskStatus(
		task: ScheduledTaskNames,
		status: ScheduledTaskStatus,
	): Promise<Types.ObjectId>;

	updateScheduledTaskStatus(
		taskId: Types.ObjectId,
		status: ScheduledTaskStatus,
		result?: ScheduledTaskResult,
	): Promise<void>;

	/**
	 * Takes or renews the node-wide lease on a scheduled task. Resolves false
	 * while another holder's lease is unexpired.
	 */
	acquireScheduledTaskLease(
		task: ScheduledTaskNames,
		holder: string,
		ttlMs: number,
	): Promise<boolean>;

	releaseScheduledTaskLease(
		task: ScheduledTaskNames,
		holder: string,
	): Promise<void>;

	storePowCaptchaRecord(args: StorePowCaptchaRecordArgs): Promise<void>;

	getPowCaptchaRecordByChallenge(
		challenge: string,
	): Promise<PoWCaptchaRecord | null>;

	updatePowCaptchaRecordResult(
		args: UpdatePowCaptchaRecordResultArgs,
	): Promise<void>;

	/** Same claim contract as {@link claimIconOrderCaptchaSubmission}. */
	claimPowCaptchaSubmission(challenge: PoWChallengeId): Promise<boolean>;

	updatePowCaptchaRecord(
		challenge: PoWChallengeId,
		updates: Partial<PoWCaptchaRecord>,
	): Promise<void>;

	storePuzzleCaptchaRecord(args: StorePuzzleCaptchaRecordArgs): Promise<void>;

	getPuzzleCaptchaRecordByChallenge(
		challenge: string,
	): Promise<PuzzleCaptchaRecord | null>;

	/**
	 * Take a failed puzzle for one retry. Succeeds once per puzzle, and only
	 * for a puzzle that was submitted and disapproved.
	 */
	claimPuzzleCaptchaRetry(challenge: PoWChallengeId): Promise<boolean>;

	updatePuzzleCaptchaRecordResult(
		args: UpdateInteractiveCaptchaRecordResultArgs,
	): Promise<void>;

	updatePuzzleCaptchaRecord(
		challenge: PoWChallengeId,
		updates: Partial<PuzzleCaptchaRecord>,
	): Promise<void>;

	storeAudioCaptchaRecord(args: StoreAudioCaptchaRecordArgs): Promise<void>;

	storeIconOrderCaptchaRecord(
		args: StoreIconOrderCaptchaRecordArgs,
	): Promise<void>;

	getAudioCaptchaRecordByChallenge(
		challenge: string,
	): Promise<AudioCaptchaRecord | null>;

	updateAudioCaptchaRecordResult(
		args: UpdateInteractiveCaptchaRecordResultArgs,
	): Promise<void>;

	getIconOrderCaptchaRecordByChallenge(
		challenge: string,
	): Promise<IconOrderCaptchaRecord | null>;

	/**
	 * Atomically take the single submission a challenge allows: `true` only
	 * for the caller that set `userSubmitted`, so concurrent submitters cannot
	 * each be graded.
	 */
	claimIconOrderCaptchaSubmission(challenge: PoWChallengeId): Promise<boolean>;

	/** Same claim contract as {@link claimIconOrderCaptchaSubmission}. */
	claimPuzzleCaptchaSubmission(challenge: PoWChallengeId): Promise<boolean>;

	/** Same claim contract as {@link claimIconOrderCaptchaSubmission}. */
	claimAudioCaptchaSubmission(challenge: PoWChallengeId): Promise<boolean>;

	updateIconOrderCaptchaRecordResult(
		args: UpdateInteractiveCaptchaRecordResultArgs,
	): Promise<void>;

	updateAudioCaptchaRecord(
		challenge: PoWChallengeId,
		updates: Partial<AudioCaptchaRecord>,
	): Promise<void>;

	updateIconOrderCaptchaRecord(
		challenge: PoWChallengeId,
		updates: Partial<IconOrderCaptchaRecord>,
	): Promise<void>;

	// Accepts plain records: the client-list poll builds these from the
	// portal's account documents and they are never mongoose Documents.
	updateClientRecords(clientRecords: IUserDataSlim[]): Promise<void>;

	removeClientRecords(accounts: string[]): Promise<void>;

	getAllClientRecords(): Promise<ClientRecord[]>;

	getClientRecord(account: string): Promise<ClientRecord | undefined>;

	storeSessionRecord(sessionRecord: Session): Promise<void>;

	storeBlockedSession(sessionRecord: Session): Promise<void>;

	getSessionRecordBySessionId(
		sessionId: string,
	): Promise<ProjectedSession | undefined>;

	getSessionRecordByToken(token: string): Promise<Session | undefined>;

	checkAndRemoveSession(sessionId: string): Promise<Session | undefined>;

	updateSessionRecord(
		sessionId: string,
		updates: Partial<Session>,
		streamToCentral?: boolean,
	): Promise<void>;

	/**
	 * Marks a session server-checked only if it is not already, recording the
	 * site that redeemed it. Resolves true for the single caller that performed
	 * the flip, so concurrent verifies of one token cannot all succeed.
	 */
	claimSessionServerCheck(sessionId: string, siteKey: string): Promise<boolean>;

	/**
	 * Records a site that tried to redeem a session issued for another site.
	 */
	recordRejectedVerifySiteKey(
		sessionId: string,
		siteKey: string,
	): Promise<void>;

	/**
	 * Record SIMD CPU fingerprint readings on the session — first hop wins.
	 * Atomically sets both `simdReadings` and `simdReadingsStage` only when
	 * the session does not already carry readings, so re-attaches on later
	 * hops are no-ops at the storage layer. Pure Mongo write; provider-side
	 * callers refresh the Redis cache via
	 * `RedisWriteQueue.patchCachedSimdReadingsIfAbsent`.
	 */
	recordSessionSimdReadingsIfAbsent(
		sessionId: string,
		readings: NonNullable<Session["simdReadings"]>,
		stage: SimdReadingsStage,
	): Promise<void>;

	/**
	 * Merge a partial dnsEvent observation into the session record using
	 * dotted-path `$set` so DNS-leg and HTTP-leg events can both land on
	 * the same session without read-modify-write races. `receivedAt` is
	 * only written if absent (`$setOnInsert`-style behaviour via $set
	 * + a `$cond` would over-complicate; instead, the caller passes
	 * `receivedAtIfAbsent` and we set it unconditionally only when no
	 * field already exists). Returns true if the session existed.
	 */
	mergeSessionDnsEvent(
		sessionId: string,
		fields: {
			resolverIp?: string;
			peerIp?: string;
			pathValid?: boolean;
			assetSeen?: boolean;
		},
		receivedAtIfAbsent: Date,
	): Promise<boolean>;

	/**
	 * Merge detector data sent with a solution submission into the session's
	 * `dSubmit`, one level deep, with dotted-path `$set`s so two submissions
	 * cannot overwrite each other's keys. Returns true if the session existed.
	 */
	mergeSessionSubmitDetectorData(
		sessionId: string,
		data: DetectorData,
	): Promise<boolean>;

	getSessionByuserSitekeyIpHash(
		userSitekeyIpHash: string,
	): Promise<SessionRecord | undefined>;

	/**
	 * Keyset-paginated sweep of pending session records. See
	 * {@link getUnstoredDappUserCommitments} for the resumption contract.
	 */
	getUnstoredSessionRecords(
		page?: UnstoredRecordsPage,
	): Promise<SessionRecord[]>;

	markSessionRecordsStored(
		sessionIds: string[],
		asOfTimestamp?: Date,
	): Promise<void>;

	/**
	 * Keyset-paginated sweep of pending interactive captcha records. `since`
	 * bounds the first page by insert time. See
	 * {@link getUnstoredDappUserCommitments} for the resumption contract.
	 */
	getUnstoredPuzzleCaptchaRecords(
		page?: UnstoredRecordsPage & { since?: Date },
	): Promise<PuzzleCaptchaRecord[]>;

	/** Same contract as {@link getUnstoredPuzzleCaptchaRecords}. */
	getUnstoredIconOrderCaptchaRecords(
		page?: UnstoredRecordsPage & { since?: Date },
	): Promise<IconOrderCaptchaRecord[]>;

	/** Same contract as {@link getUnstoredPuzzleCaptchaRecords}. */
	getUnstoredAudioCaptchaRecords(
		page?: UnstoredRecordsPage & { since?: Date },
	): Promise<AudioCaptchaRecord[]>;

	markInteractiveCaptchaRecordsStored(
		captchaType: CaptchaType.puzzle | CaptchaType.iconOrder | CaptchaType.audio,
		challenges: string[],
		asOfTimestamp?: Date,
	): Promise<void>;

	getUserAccessRulesStorage(): AccessRulesStorage;

	upsertDecisionMachineArtifact(
		artifact: DecisionMachineArtifact,
	): Promise<void>;

	getDecisionMachineArtifact(
		target: DecisionMachineTarget & { kind?: DecisionMachineKind },
	): Promise<DecisionMachineArtifact | undefined>;

	getAllDecisionMachineArtifacts(): Promise<
		(DecisionMachineArtifact & { _id: string })[]
	>;

	getDecisionMachineArtifactById(
		id: string,
	): Promise<(DecisionMachineArtifact & { _id: string }) | undefined>;

	removeDecisionMachineArtifact(id: string): Promise<boolean>;

	removeAllDecisionMachineArtifacts(): Promise<number>;

	upsertDecisionMachineModule(
		module: Omit<DecisionMachineModule, "createdAt" | "updatedAt">,
	): Promise<void>;

	getAllDecisionMachineModules(): Promise<DecisionMachineModule[]>;

	removeDecisionMachineModule(name: string): Promise<boolean>;

	getSpamEmailDomain(domain: string): Promise<SpamEmailDomainRecord | null>;

	getAllSpamEmailDomains(): AsyncIterable<StoredSpamEmailDomain>;

	writeSpamEmailDomainChanges(changes: SpamEmailDomainChanges): Promise<void>;

	setHandAddedSpamEmailDomain(
		domain: string,
		kind: HandAddedSpamEmailDomainKind,
	): Promise<void>;
}
