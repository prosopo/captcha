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

import { parseBigInt } from "@prosopo/util";
import {
	type ZodType,
	type ZodTypeDef,
	any,
	array,
	bigint,
	boolean,
	custom,
	date,
	literal,
	nativeEnum,
	number,
	object,
	record,
	string,
	tuple,
	union,
	unknown as unknownType,
	type infer as zInfer,
} from "zod";
import type { IPInfoResponse } from "../api/ipapi.js";
import { CaptchaType, type ChallengeCaptchaType } from "../client/index.js";
import type {
	ContextType,
	IIconOrderSettings,
	IPuzzleSettings,
} from "../client/settings.js";
import { ModeEnum } from "../config/mode.js";
import {
	type CaptchaResult,
	type CaptchaSolution,
	CaptchaSolutionSchema,
	CaptchaStatus,
	type InputMethod,
	InputMethodSchema,
	type PoWCaptchaUser,
	type PoWChallengeId,
	PowChallengeIdSchema,
} from "../datasets/index.js";
import type {
	DecisionMachineKind,
	DecisionMachineLanguage,
	DecisionMachineRuntime,
	DecisionMachineScope,
} from "../decisionMachine/index.js";
import { type InputBatch, isInputBatch } from "../procaptcha/inputBatch.js";
import type {
	AudioEvent,
	IconClick,
	IconOrderEvent,
	PuzzleEvent,
	RequestHeaders,
} from "./api.js";
import {
	type ChallengeParams,
	ChallengeParamsSchema,
} from "./challengeParams.js";
import type { DetectorData, SimdReadings } from "./detection.js";
import {
	type DetectorLoadFailure,
	DetectorLoadFailureSchema,
} from "./detectorLoadFailure.js";
import {
	type MatchedAccessRule,
	MatchedAccessRuleSchema,
} from "./matchedAccessRule.js";
import type { FrictionlessReason, ResultReason } from "./reasons.js";
import { type TcpProbeRecord, TcpProbeRecordSchema } from "./tcpProbe.js";
import { type WebRtcSignal, WebRtcSignalSchema } from "./webrtc.js";

export interface BrowserInfo {
	name: string;
	version?: string;
	major?: string;
	type?: string;
}

export interface CPUInfo {
	architecture?: string;
}

export interface DeviceInfo {
	vendor?: string;
	model?: string;
	type?: string;
}

export interface EngineInfo {
	name?: string;
	version?: string;
}

export interface OSInfo {
	name: string;
	version?: string;
}

export interface UserAgentInfo {
	ua: string;
	browser: BrowserInfo;
	cpu: CPUInfo;
	device: DeviceInfo;
	engine: EngineInfo;
	os: OSInfo;
}

export enum IpAddressType {
	v4 = "v4",
	v6 = "v6",
}

export interface CompositeIpAddress {
	// mongoose accepts "BigInt", but returns "number" from the DB
	lower: number | bigint; // IPv4 OR Low IPv6 Bits
	upper?: number | bigint; // High IPv6 Bits
	type: IpAddressType;
}

export const CompositeIpAddressSchema = object({
	lower: bigint(),
	upper: bigint().optional(),
	type: nativeEnum(IpAddressType),
});

export type MongooseCompositeIpAddress = {
	lower: { $numberDecimal: string };
	upper?: { $numberDecimal: string };
	type: IpAddressType;
};

export const parseMongooseCompositeIpAddress = (
	ip: MongooseCompositeIpAddress,
): CompositeIpAddress => {
	// A Decimal128 instance has no $numberDecimal but stringifies to its
	// digits. BigInt() would throw a bare SyntaxError on a form like
	// "1.5E+3"; name the field instead.
	const toBigInt = (part: { $numberDecimal: string }, label: string) =>
		parseBigInt(part.$numberDecimal ?? String(part)).expect(
			`composite IP address ${label}`,
		);
	return {
		lower: toBigInt(ip.lower, "lower"),
		upper: ip.upper ? toBigInt(ip.upper, "upper") : undefined,
		type: ip.type,
	};
};

export interface BehavioralDataPacked {
	c1: unknown[];
	c2: unknown[];
	c3: unknown[];
	c4?: unknown[];
	d: string;
}

// Dapp-server-forwarded metadata that the captcha record optionally
// captures. Only populated when the site key has
// `settings.storeMetadata = true` — off by default. New fields are added
// here as the verify payload grows; `providedIp` stays top-level for
// backwards compatibility (existing data and indexes already use it).
export interface StoredCaptchaMetadata {
	email?: string;
	// Normalised form of `email` used by the per-email submission-count check.
	// Kept as a separate persisted field so the count query can hit a single
	// indexed value instead of computing a normalisation server-side. Written
	// alongside `email` whenever `storeMetadata` is on.
	emailNormalised?: string;
}

// Widget-controlled metadata captured during the captcha solution submission.
// Always persisted when present (not gated by `storeMetadata`) — this is a
// signal channel for the honeypot (and any future widget-side traps).
export interface ClientMetaData {
	hp?: string;
	// The site-owner session id the widget was rendered with (`data-sessionid`
	// / `renderOptions.sessionId`). Named `clientSessionId` rather than
	// `sessionId` because the record already carries a top-level `sessionId`
	// for the provider's own frictionless session — these are different
	// things and both appear on the same document.
	clientSessionId?: string;
}

/**
 * The disclosed values that are fixed by the installation and the host, kept
 * individually alongside `groupHash`, which is a hash of exactly these.
 *
 * `groupHash` alone is enough to group by, but it is one-way: a cohort could be
 * counted and never described, so "which timezone is this concentrated in?"
 * would be unanswerable after the fact. Keeping the values costs about 170
 * bytes a record against a whole proof's ~7.8KB, and the hash stays
 * precomputed so it can carry an index.
 *
 * `languages` is a nested array in the component set and is stored as canonical
 * JSON, so it is one indexable scalar rather than an array path.
 */
export interface FingerprintDisclosedValuesStored {
	timezone?: string;
	languages?: string;
	architecture?: number;
	cookiesEnabled?: boolean;
	sessionStorage?: boolean;
	localStorage?: boolean;
}

/**
 * What is worth keeping from a verified fingerprint proof.
 *
 * The proof itself is not persisted: each disclosure carries a full Merkle
 * path, which is large and of no use once the proof has been checked.
 *
 *   root      the commitment to the whole component set. Both this and the
 *             account address are functions of that one set, so one root
 *             belongs to one address and vice versa.
 *   groupHash a hash of the disclosed values in `disclosed`.
 *   bucketId  the disclosed `deviceBucket` digest, an opaque hash of the device
 *             traits that do not change between sessions. Carried through only
 *             because its disclosure hashed to `root`, so it cannot be
 *             presented independently of the identity the same commitment
 *             produced. Absent for a client that did not disclose it.
 *   colorDepth / hardwareConcurrency
 *             disclosed values kept per record, so a cohort can be described
 *             rather than only counted.
 */
export interface FingerprintSummaryStored {
	root: string;
	groupHash: string;
	bucketId?: string;
	colorDepth?: number;
	hardwareConcurrency?: number;
	disclosed?: FingerprintDisclosedValuesStored;
}

export const FingerprintDisclosedValuesSchema = object({
	timezone: string().optional(),
	languages: string().optional(),
	architecture: number().optional(),
	cookiesEnabled: boolean().optional(),
	sessionStorage: boolean().optional(),
	localStorage: boolean().optional(),
});

export const FingerprintSummarySchema = object({
	root: string(),
	groupHash: string(),
	bucketId: string().optional(),
	colorDepth: number().optional(),
	hardwareConcurrency: number().optional(),
	disclosed: FingerprintDisclosedValuesSchema.optional(),
});

/**
 * Internal classification labels applied by superadmins from the audit page to
 * build supervised ML training sets. Stored directly on the captcha record
 * (see {@link StoredCaptcha.label}); not part of the captcha verification flow.
 */
export enum CaptchaLabel {
	human = "human",
	bot = "bot",
	suspicious = "suspicious",
	unknown = "unknown",
	solver = "solver",
}

export const CaptchaLabelSchema = nativeEnum(CaptchaLabel);

export interface StoredCaptcha {
	result: {
		status: CaptchaStatus;
		reason?: ResultReason;
		error?: string;
	};
	requestedAtTimestamp: Date;
	ipAddress: CompositeIpAddress;
	providedIp?: CompositeIpAddress;
	metadata?: StoredCaptchaMetadata;
	clientMetaData?: ClientMetaData;
	headers: RequestHeaders;
	ja4: string;
	userSubmitted: boolean;
	serverChecked: boolean;
	// Set once on first transition; never overwritten.
	submittedAtTimestamp?: Date;
	verifiedAtTimestamp?: Date;
	failedAtTimestamp?: Date;
	// The full ipinfo payload from `IpInfoService.lookup()`. Persisted
	// either by the provider's ipInfoMiddleware (at request time) or by
	// the CHECK_IP_INFO backfill job. Consumers read individual fields
	// (`isVPN`, `countryCode`, `isTor`, ...) directly off this object
	// after narrowing on `isValid`, instead of having one flat top-level
	// field per signal. Optional for records written before the
	// middleware existed; backfill fills them in over time.
	ipInfo?: IPInfoResponse;
	parsedUserAgentInfo?: UserAgentInfo;
	storedAtTimestamp?: Date;
	lastUpdatedTimestamp?: Date;
	// Sentinel for the central-DB sweep. `true` when the record has unstaged
	// changes (never staged, or mutated after the last stage). Unset by
	// `markXxxStored` after a successful stage (guarded so an in-flight update
	// isn't accidentally cleared). Allows the sweep to scan a tiny partial
	// index instead of $or'ing `{storedAtTimestamp:{$exists:false}}` with an
	// unindexable $expr branch.
	pendingStage?: boolean;
	// True when this record represents a blocked request rather than a
	// legitimate user failure of the challenge. Mirrors `Session.blocked`
	// so either collection can be queried with the same filter — see
	// `isBlockingCaptchaResult` for the classification rule (PoW: any
	// Disapproved is a block; image/puzzle: server-side rejection only,
	// not CAPTCHA_INVALID_SOLUTION). Written by the canonical result
	// writers in the DB layer alongside `result`.
	blocked?: boolean;
	sessionId?: string;
	coords?: [number, number][][];
	// Legacy fields - kept for backward compatibility with existing data
	mouseEvents?: Array<Record<string, unknown>>;
	touchEvents?: Array<Record<string, unknown>>;
	clickEvents?: Array<Record<string, unknown>>;
	// Current behavioral data storage format (packed)
	deviceCapability?: string;
	behavioralDataPacked?: BehavioralDataPacked;
	/** The solve's input as one batch. Stored beside c1–c4 while their readers move to it. */
	input?: InputBatch;
	// Internal ML labelling, written by superadmins via the audit page. Not part
	// of the captcha verification flow; used to build supervised training sets.
	// See `CaptchaLabel`.
	label?: CaptchaLabel;
	labelReason?: string;
	labelledBy?: string;
	labelledAt?: Date;
	// From the fingerprint proof sent with the frictionless request, copied
	// from the session, or from a proof submitted with a PoW solution.
	fingerprintSummary?: FingerprintSummaryStored;
}

export interface UserCommitment extends StoredCaptcha {
	userAccount: string;
	dappAccount: string;
	datasetId: string;
	providerAccount: string;
	id: string;
	pending: boolean;
	userSignature: string;
	salt: string;
	requestHash: string;
	threshold: number;
	deadlineTimestamp: Date;
	// Same shape as `coords`: how each of those selections was made. Absent on
	// commitments from widgets that do not report it.
	inputMethods?: InputMethod[][];
	/** Set on the pending record only. See `ServedImageCaptcha`. */
	servedCaptchas?: ServedImageCaptcha[];
}

/**
 * The ids one image challenge was served under, beside the dataset ids they
 * stand for. Every captcha id, content id and item hash the widget sees is
 * minted fresh for its challenge, so none of them can be looked up in a table
 * of answers kept from earlier challenges. The real ids never leave the server.
 */
export interface ServedImageCaptcha {
	servedCaptchaId: string;
	servedCaptchaContentId: string;
	captchaId: string;
	captchaContentId: string;
	items: ServedImageCaptchaItem[];
}

export interface ServedImageCaptchaItem {
	servedHash: string;
	hash: string;
}

// Runtime parsing stays permissive (`string().optional()`) because decision
// machines are operator-authored JS — their `reason` is whatever string the
// machine returns, including values that won't be in `ResultReason`. The
// strict `ResultReason` type is preserved at the schema's output via
// `.transform`, so callers still see the canonical enum on the TS surface
// while old/foreign records still parse without throwing.
const CaptchaResultSchema = object({
	status: nativeEnum(CaptchaStatus),
	reason: string()
		.optional()
		.transform((v) => v as ResultReason | undefined),
	error: string().optional(),
}) satisfies ZodType<CaptchaResult, ZodTypeDef, unknown>;

const InputBatchSchema = custom<InputBatch>(isInputBatch);

// Zod schema for BehavioralDataPacked
const BehavioralDataPackedSchema = object({
	c1: array(any()),
	c2: array(any()),
	c3: array(any()),
	c4: array(any()).optional(),
	d: string(),
});

export const StoredCaptchaMetadataSchema = object({
	email: string().optional(),
	emailNormalised: string().optional(),
}) satisfies ZodType<StoredCaptchaMetadata, ZodTypeDef, unknown>;

export const ClientMetaDataDbSchema = object({
	hp: string().optional(),
	clientSessionId: string().optional(),
}) satisfies ZodType<ClientMetaData, ZodTypeDef, unknown>;

export const UserCommitmentSchema = object({
	userAccount: string(),
	dappAccount: string(),
	datasetId: string(),
	providerAccount: string(),
	id: string(),
	result: CaptchaResultSchema,
	userSignature: string(),
	ipAddress: CompositeIpAddressSchema,
	providedIp: CompositeIpAddressSchema.optional(),
	metadata: StoredCaptchaMetadataSchema.optional(),
	clientMetaData: ClientMetaDataDbSchema.optional(),
	headers: object({}).catchall(string()),
	ja4: string(),
	userSubmitted: boolean(),
	serverChecked: boolean(),
	// The full ipinfo payload — optional and not validated nominally
	// because IPInfoResponse is a discriminated union and consumers
	// only need to narrow at read time. Mirrors PoWCaptchaStoredSchema.
	// Omitting these dropped enrichment on every commitment because Zod
	// strips unknown keys by default.
	ipInfo: any().optional(),
	parsedUserAgentInfo: any().optional(),
	storedAtTimestamp: date().optional(),
	requestedAtTimestamp: date(),
	submittedAtTimestamp: date().optional(),
	verifiedAtTimestamp: date().optional(),
	failedAtTimestamp: date().optional(),
	lastUpdatedTimestamp: date().optional(),
	pendingStage: boolean().optional(),
	sessionId: string().optional(),
	coords: array(array(tuple([number(), number()]))).optional(),
	inputMethods: array(array(InputMethodSchema)).optional(),
	// Pending request fields for image captcha workflow
	pending: boolean(),
	salt: string(),
	requestHash: string(),
	deadlineTimestamp: date(),
	threshold: number(),
	// Behavioral data fields
	deviceCapability: string().optional(),
	behavioralDataPacked: BehavioralDataPackedSchema.optional(),
	input: InputBatchSchema.optional(),
	// Internal ML labelling (see StoredCaptcha.label)
	label: CaptchaLabelSchema.optional(),
	labelReason: string().optional(),
	labelledBy: string().optional(),
	labelledAt: date().optional(),
	fingerprintSummary: FingerprintSummarySchema.optional(),
}) satisfies ZodType<UserCommitment, ZodTypeDef, unknown>;

// Zod schema for ScoreComponents
export const ScoreComponentsSchema = object({
	baseScore: number(),
	lScore: number().optional(),
	timeout: number().optional(),
	accessPolicy: number().optional(),
	unverifiedHost: number().optional(),
	webView: number().optional(),
	triggeredDetectors: array(number()).optional(),
	shadowDomPenalty: boolean().optional(),
	dnsAsymmetry: number().optional(),
	ipDetectorRisk: number().optional(),
});

// Zod schema for the WASM SIMD CPU fingerprint readings collected by the
// catcher client and forwarded in the encrypted payload. Mirrors the
// `SimdReadings` discriminated union in ./detection.ts.
const SimdOpReadingRecordSchema = object({
	name: string(),
	category: nativeEnum({
		FP: "FP",
		INT: "INT",
		BIT: "BIT",
		PERM: "PERM",
	} as const),
	bestNs: number(),
	medianNs: number(),
	iters: number(),
	resultLane: number(),
});

export const SimdReadingsSchema = union([
	object({
		supported: literal(false),
		reason: string(),
	}),
	object({
		supported: literal(true),
		schema: number(),
		timerResolutionMs: number(),
		runsPerOp: number(),
		durationMs: number(),
		ops: array(SimdOpReadingRecordSchema),
	}),
]);

// Whatever the detector reported, left unvalidated on purpose: the point of
// the bag is that no schema here knows what is in it.
//
// Values keep their own types all the way through — a boolean is stored as a
// boolean and a number as a number, because the bag travels as JSON and is
// persisted as a Mongo subdocument, both of which are typed. Only the keys are
// strings, in the sense that object keys always are.
//
// The caps that make it safe to persist are applied on ingress by the
// provider's `sanitiseDetectorData` — not here, since this schema also has to
// parse records that were stored before any given cap existed.
export const DetectorDataSchema = record(string(), unknownType());

// Stage at which the catcher's SIMD readings first reached the provider.
// Tracked once on the Session record (first hop wins) so analytics can see
// when in the user's journey the CPU fingerprint became available.
export enum SimdReadingsStage {
	frictionless = "frictionless",
	challenge = "challenge",
	submit = "submit",
}

export const SimdReadingsStageSchema = nativeEnum(SimdReadingsStage);

export interface ScoreComponents {
	baseScore: number;
	lScore?: number;
	timeout?: number;
	accessPolicy?: number;
	unverifiedHost?: number;
	webView?: number;
	triggeredDetectors?: number[];
	shadowDomPenalty?: boolean;
	dnsAsymmetry?: number;
	/** Amount added to the score from the IP's detector risk. */
	ipDetectorRisk?: number;
}

// Zod schema for Session
export const SessionSchema = object({
	sessionId: string(),
	createdAt: date(),
	token: string(),
	score: number(),
	threshold: number(),
	scoreComponents: ScoreComponentsSchema,
	ipAddress: CompositeIpAddressSchema,
	captchaType: nativeEnum(CaptchaType),
	mode: nativeEnum(ModeEnum).optional(),
	solvedImagesCount: number().optional(),
	powDifficulty: number().optional(),
	challengeParams: ChallengeParamsSchema.optional(),
	storedAtTimestamp: date().optional(),
	lastUpdatedTimestamp: date().optional(),
	pendingStage: boolean().optional(),
	deleted: boolean().optional(),
	userSitekeyIpHash: string().optional(),
	webView: boolean(),
	iFrame: boolean(),
	// True when this session was minted by the post-PoW routing machine
	// as an escalation of a prior session (see `buildEscalation` in
	// submitPoWCaptchaSolution). Absent / false on ordinary
	// frictionless-created sessions. Persisted so analytics can separate
	// "user hit the widget cold" from "user got escalated into a
	// stronger captcha after a low-confidence PoW".
	isEscalation: boolean().optional(),
	// SessionId of the session this one escalated from. Populated when
	// isEscalation is true; used by the DM-input read path to fall back
	// to the origin for fields the escalation doesn't carry itself
	// (simdReadings, dnsEvent, etc.). Absent on non-escalation sessions.
	originSessionId: string().optional(),
	// How many escalations in a row led to this session: 1 for one minted
	// from an ordinary session. Absent on non-escalation sessions.
	escalationDepth: number().int().positive().optional(),
	solveDevice: object({
		deviceCapability: string().optional(),
		touchEventCount: number().optional(),
	}).optional(),
	refreshOf: string().optional(),
	retryOf: string().optional(),
	refreshCount: number().optional(),
	refreshedAfterMs: number().optional(),
	decryptedHeadHash: string(),
	siteKey: string().optional(),
	// Full page URL the widget was rendered on (origin + path only — query
	// string, fragment and any embedded credentials are stripped client- and
	// server-side). Reported by the client in the frictionless payload; its
	// absence forces an image captcha. Optional so older sessions still parse.
	//
	// When the widget is embedded, `currentUrl` is the top-frame URL and
	// `iframeUrl` is the widget's own frame URL. `iframeUrl` is undefined
	// when the widget IS the top frame (nothing to distinguish).
	currentUrl: string().optional(),
	iframeUrl: string().optional(),
	// True when this session looks like a Protect deployment: the widget
	// iframe was served from `protect.<tenant>` and embedded in a page on
	// the same tenant (see isProtectDeployment in @prosopo/util for the
	// exact rule). Persisted only when true — matches the `isEscalation`
	// pattern so ordinary sessions stay slim and a sparse index carries
	// only the Protect subset.
	isProtect: boolean().optional(),
	// Selection reason: writes go through `FrictionlessReason`, but the
	// schema accepts any string at runtime so old records (or unforeseen
	// values) still parse. Output type is cast back to the enum so the
	// TS surface stays strict.
	reason: string()
		.optional()
		.transform((v) => v as FrictionlessReason | undefined),
	blocked: boolean().optional(),
	// See Session.ruleHash — populated on synthetic blocked-session records.
	ruleHash: string().optional(),
	ruleType: string().array().optional(),
	ruleDescription: string().optional(),
	// See Session.matchedRule.
	matchedRule: MatchedAccessRuleSchema.optional(),
	// See Session.shadowRules.
	shadowRules: string().array().optional(),
	// Full ipinfo payload from ipInfoMiddleware at session-creation
	// time. Replaces the flat `countryCode` / `geolocation` fields —
	// consumers narrow on `ipInfo.isValid` and read whichever sub-field
	// they need (countryCode, isVPN, etc.). Mirrors what's stored on
	// captcha records (PoW / Puzzle / UserCommitment).
	ipInfo: any().optional(),
	headers: object({}).catchall(string()),
	result: object({
		status: nativeEnum(CaptchaStatus),
		// See the comment on `CaptchaResultSchema.reason`: permissive at
		// runtime, cast back to `ResultReason` on the TS surface.
		reason: string()
			.optional()
			.transform((v) => v as ResultReason | undefined),
		error: string().optional(),
	}).optional(),
	userSubmitted: boolean().optional(),
	serverChecked: boolean().optional(),
	serverCheckedSiteKey: string().optional(),
	rejectedVerifySiteKeys: string().array().optional(),
	// WASM SIMD CPU fingerprint readings. Collection-only — used to build the
	// training dataset for later classification. Absent on older clients.
	simdReadings: SimdReadingsSchema.optional(),
	// Stage at which the readings first arrived. First-hop-wins so the
	// indicator reflects when the catcher's CPU fingerprint became
	// available relative to the user's journey.
	simdReadingsStage: SimdReadingsStageSchema.optional(),
	// Everything the detector reported beyond the fields above. See
	// Session.d.
	d: DetectorDataSchema.optional(),
	// Per-TLS-connection handshake timings forwarded by the chaddy Caddy
	// plugin (X-TLS-TCP-To-Chello-Us / X-TLS-Chello-To-Handshake-Us).
	// Server-observed microsecond deltas across the TLS handshake
	// lifecycle — elevated values indicate the client's ClientHello
	// traversed a proxy chain before reaching Caddy. Optional so
	// pre-migration sessions parse and dev requests that skip TLS still
	// write.
	tcpToChelloUs: number().optional(),
	chelloToHandshakeUs: number().optional(),
	// Raw per-connection TCP-handshake signals forwarded by chaddy from
	// its co-located tcp-probe eBPF sidecar. Wire-observed primitives
	// (RFC-793 / RFC-9293) — kernel nanosecond timestamps of SYN /
	// SYN-ACK / ACK, the SYN's TTL byte, and its TCP options. Deliberately
	// stored raw with no derived latency / hop-count / stack-hash fields
	// so consumers are free to compute any equivalent metric at query
	// time. Undefined on sessions that came in without the tcp-probe
	// pipeline (pre-rollout traffic, dev, or requests through a
	// non-chaddy front).
	synNs: number().optional(),
	synackNs: number().optional(),
	ackNs: number().optional(),
	observedTtl: number().min(0).max(255).optional(),
	tcpMss: number().min(0).max(65535).optional(),
	tcpWscale: number().min(0).max(255).optional(),
	tcpWindow: number().min(0).max(65535).optional(),
	// Whole-SYN fields from the 104-byte probe record
	// (prosopo/Protect#1167). `tcpOptsKinds` holds the IANA kind number of
	// each TCP option in wire order, decoded from the probe's packed u64 —
	// that value reaches 2^64 and a JS number is exact only to 2^53, so the
	// packed form could not be stored without losing the low bytes, which
	// are the kinds themselves.
	tcpOptsKinds: array(number().min(0).max(255)).max(8).optional(),
	tcpOptsPresent: number().min(0).max(65535).optional(),
	tcpOptsCount: number().min(0).max(255).optional(),
	tcpTsval: number().min(0).max(4_294_967_295).optional(),
	tcpTsecr: number().min(0).max(4_294_967_295).optional(),
	tcpFlags: number().min(0).max(255).optional(),
	tcpDataOffsetResv: number().min(0).max(255).optional(),
	tcpUrgPtr: number().min(0).max(65535).optional(),
	ipIdent: number().min(0).max(65535).optional(),
	ipTotalLen: number().min(0).max(65535).optional(),
	ipFragFlags: number().min(0).max(65535).optional(),
	ipTos: number().min(0).max(255).optional(),
	// Superseded by tcpOptsPresent / tcpOptsKinds. Still written on
	// sessions served by a chaddy older than prosopo/chaddy#16, and kept
	// because historical rows hold them and routing rules read them.
	tcpOptsFlags: number().min(0).max(255).optional(),
	tcpOptsOrder: number().min(0).max(4_294_967_295).optional(),
	tcpProbe: TcpProbeRecordSchema.optional(),
	tlsHandshakeRttUs: number().min(0).max(4_294_967_295).optional(),
	dnsEvent: object({
		resolverIp: string().optional(),
		peerIp: string().optional(),
		pathValid: boolean().optional(),
		assetSeen: boolean().optional(),
		receivedAt: date(),
	}).optional(),
	// See Session.clientMetaData.
	clientMetaData: ClientMetaDataDbSchema.optional(),
	fingerprintSummary: FingerprintSummarySchema.optional(),
	webrtc: WebRtcSignalSchema.optional(),
	detectorLoadFailure: DetectorLoadFailureSchema.optional(),
	// See Session.webBotAuthAgent.
	webBotAuthAgent: string().optional(),
}) satisfies ZodType<Session, ZodTypeDef, unknown>;

// Session now includes all frictionless token fields
/** What a solve's behavioural payload says about the input device. */
export interface SolveDeviceSignals {
	/** The client's own touch-support reading: "mobile" or "desktop". */
	deviceCapability?: string;
	touchEventCount?: number;
}

export type Session = {
	sessionId: string;
	createdAt: Date;
	token: string;
	score: number;
	threshold: number;
	scoreComponents: ScoreComponents;
	ipAddress: CompositeIpAddress;
	captchaType: CaptchaType;
	mode?: ModeEnum;
	solvedImagesCount?: number;
	powDifficulty?: number;
	challengeParams?: ChallengeParams;
	// Puzzle-only render overrides chosen by the routing machine, persisted
	// so getPuzzleCaptchaChallenge can layer them in. That endpoint otherwise
	// re-derives its overrides from a live trafficFilter verdict, which a
	// machine-chosen puzzle has no counterpart for. Same semantics as the
	// trafficFilter challenge-policy fields of the same names.
	puzzleTolerance?: number;
	puzzle?: IPuzzleSettings;
	iconOrderTolerance?: number;
	iconOrder?: IIconOrderSettings;
	/**
	 * Difficulty ladder index `puzzleTolerance` and `puzzle` were sampled from.
	 * Carried only so the challenge record can report it; nothing reads it to
	 * make a decision, and a router that set the overrides directly leaves it
	 * unset.
	 */
	puzzleLevel?: number;
	storedAtTimestamp?: Date;
	lastUpdatedTimestamp?: Date;
	// See StoredCaptcha.pendingStage — same semantics on Session records.
	pendingStage?: boolean;
	deleted?: boolean;
	userSitekeyIpHash?: string;
	webView: boolean;
	iFrame: boolean;
	// True when this session was minted by the post-PoW routing machine
	// as an escalation. Undefined / false on ordinary frictionless sessions.
	isEscalation?: boolean;
	// SessionId of the origin session this one escalated from. Populated
	// alongside isEscalation; consumed by the DM-input read path.
	originSessionId?: string;
	// How many escalations in a row led to this session.
	escalationDepth?: number;
	// What the solve this session follows said about the input device, so a
	// challenge issued for it judges the same device: the PoW solve on an
	// escalation, or the failed puzzle named by `retryOf`.
	solveDevice?: SolveDeviceSignals;
	// The challenge of the failed puzzle this session was minted to replace.
	// Set only when that puzzle passed the checks in `resolveRetrySolveDevice`.
	retryOf?: string;
	// Set when this session was minted because the user pressed refresh on
	// the challenge of `refreshOf`. `refreshCount` is how many refreshes in a
	// row led here, and `refreshedAfterMs` how long the replaced session had
	// been alive when the user gave up on it. Absent on every other session.
	refreshOf?: string;
	refreshCount?: number;
	refreshedAfterMs?: number;
	decryptedHeadHash: string;
	// The provider-assigned detector pool bundle this session's detector ran
	// from, promoted off the short-lived detectorSessionId→bundleId Redis
	// binding at frictionless-decrypt time. Later hops (PoW/puzzle solution
	// submit, SIMD attach) resolve the same bundle's keypair + inner cipher
	// from this durable field to decrypt the behavioural/SIMD payloads — the
	// detector lives only on providers, so there is no key pool to fall back to.
	bundleId?: string;
	siteKey?: string;
	// Full page URL the widget was rendered on (origin + path only — query
	// string, fragment and any embedded credentials are stripped client- and
	// server-side). Reported by the client in the frictionless payload; its
	// absence forces an image captcha.
	//
	// When the widget is embedded, `currentUrl` is the top-frame URL and
	// `iframeUrl` is the widget's own frame URL. `iframeUrl` is undefined
	// when the widget IS the top frame (nothing to distinguish).
	currentUrl?: string;
	iframeUrl?: string;
	// True when this session looks like a Protect deployment — widget
	// iframe served from `protect.<tenant>`, embedded in a page on the
	// same tenant. Undefined/absent on non-Protect sessions.
	isProtect?: boolean;
	reason?: FrictionlessReason;
	blocked?: boolean;
	// When `blocked` is true, these record which access-policy rule matched
	// at the request-time block middleware. Populated only on synthetic
	// "blocked session" records the inspector writes when it 401s a request,
	// so the Traffic page can surface "why are we blocking traffic for this
	// site?" without an extra Mongo lookup against the rules collection.
	ruleHash?: string; // == the redis-key suffix of the matched rule
	ruleType?: string[]; // populated scope fields, e.g. ['ja4Hash'], ['ja4Hash','coords']
	ruleDescription?: string; // operator-set description copied from the rule's AccessPolicy
	// The full matched rule, denormalised at enforcement time. Unlike the three
	// fields above it is written by EVERY access-policy path — the request-time
	// block middleware, the frictionless entry (block and restrict alike), and
	// the verify-time hard-block check — so the audit page can name the exact
	// policy that acted on a request rather than just echoing its description.
	// See MatchedAccessRule for why the rule is copied rather than joined.
	matchedRule?: MatchedAccessRule;
	// Detection rules that matched, at challenge or verify, while the site had
	// them on `shadow`, so changed nothing.
	shadowRules?: string[];
	// Full ipinfo payload from ipInfoMiddleware at session-creation
	// time. Replaces the flat `countryCode` / `geolocation` fields.
	ipInfo?: IPInfoResponse;
	headers?: RequestHeaders;
	result?: {
		status: CaptchaStatus;
		reason?: ResultReason;
		error?: string;
	};
	userSubmitted?: boolean;
	serverChecked?: boolean;
	// The site whose server redeemed this session (authenticated sessions).
	serverCheckedSiteKey?: string;
	// Other sites that tried to redeem this session and were refused.
	rejectedVerifySiteKeys?: string[];
	// True on sessions issued because the request was Web Bot Auth verified
	// (captchaType === CaptchaType.authenticated). Boolean shortcut for the
	// Traffic view's "pre-verified pass" filter; the full signer URL lives
	// on `webBotAuthAgent`.
	agent?: boolean;
	// Canonical Signature-Agent URL (e.g. "https://chatgpt.com") captured
	// from the verified Ed25519 signature at issuance, on every session the
	// request produced, not only authenticated ones. On an authenticated
	// session `/verify` uses it to enforce IP binding: `ipAddress` must equal
	// the `ip` the operator forwards, so a leaked token can't be replayed from
	// a different IP. On a challenged session it reaches the verify-time
	// decision machine, which otherwise cannot tell a signed agent from an
	// unsigned bot.
	webBotAuthAgent?: string;
	// WASM SIMD CPU fingerprint readings forwarded by the catcher client.
	simdReadings?: SimdReadings;
	// Stage at which the readings first arrived.
	simdReadingsStage?: SimdReadingsStage;
	// Everything the detector reported that the provider does not itself
	// branch on, carried verbatim from the client and handed to decision and
	// routing machines as `input.d`.
	//
	// Signals live here rather than as named columns so that adding, removing
	// or reshaping one is a detector-side change alone: no `types` release, no
	// `provider` release, no migration, and no risk of a signal being dropped
	// by one of the several hand-maintained field lists it used to have to
	// pass through. Keys are assigned by the detector; nothing in this repo
	// enumerates them.
	d?: DetectorData;
	// Detector data that arrived with a solution submission rather than at
	// detection time. Kept apart from `d` so it cannot stand in for an
	// escalation's missing bag; reads merge it over `d`.
	dSubmit?: DetectorData;
	// Per-TLS-connection handshake timings forwarded by the chaddy Caddy
	// plugin. See the SessionSchema block above for full semantics —
	// elevated values indicate the client's ClientHello traversed a
	// proxy chain before reaching Caddy.
	tcpToChelloUs?: number;
	chelloToHandshakeUs?: number;
	// Raw per-connection TCP-handshake signals — see SessionSchema block
	// above. Wire primitives from the tcp-probe eBPF sidecar; consumers
	// derive whatever timing / hop / stack fingerprints they want at
	// query time from these fields.
	synNs?: number;
	synackNs?: number;
	ackNs?: number;
	observedTtl?: number;
	tcpMss?: number;
	tcpWscale?: number;
	tcpWindow?: number;
	tcpOptsKinds?: number[];
	tcpOptsPresent?: number;
	tcpOptsCount?: number;
	tcpTsval?: number;
	tcpTsecr?: number;
	tcpFlags?: number;
	tcpDataOffsetResv?: number;
	tcpUrgPtr?: number;
	ipIdent?: number;
	ipTotalLen?: number;
	ipFragFlags?: number;
	ipTos?: number;
	// Superseded by tcpOptsPresent / tcpOptsKinds. Still written on
	// sessions served by a chaddy older than prosopo/chaddy#16, and kept
	// because historical rows hold them and routing rules read them.
	tcpOptsFlags?: number;
	tcpOptsOrder?: number;
	// Everything tcp-probe recorded for this connection, including packets
	// after the ClientHello. Also present on a miss, so the blank rate is
	// measurable from stored sessions.
	tcpProbe?: TcpProbeRecord;
	// Microseconds from the server's TLS handshake flight to the client's
	// reply, timed by chaddy: a round trip to whatever terminates TLS, where
	// synackNs → ackNs is a round trip to whatever opened the TCP connection.
	tlsHandshakeRttUs?: number;
	// DNS observation merge target — populated by the dns-event sidecar
	// via POST /v1/prosopo/provider/admin/dns/event. At most one DNS
	// event + one HTTP event per session under normal usage; the
	// resolver/peer IP mismatch is the signal that flags a residential
	// proxy that doesn't tunnel DNS.
	dnsEvent?: {
		// Source IP of the UDP/53 query that hit the auth nameserver for
		// {sessionId}.{subzone}. That's the resolver the user's proxy
		// chain actually used — leaks even when HTTP traffic is proxied.
		resolverIp?: string;
		// Peer IP of the TLS connection that hit the pixel endpoint. The
		// proxy exit IP from the user's perspective.
		peerIp?: string;
		// True iff the HTTPS request path matched HMAC(sessionId, secret).
		// False indicates a scanner / replayed sessionId / wrong secret.
		pathValid?: boolean;
		// True once the session's asset URL (`dns_asset_url`) was requested.
		assetSeen?: boolean;
		// Wall-clock time the first event for this session was received
		// by the provider. Subsequent events update the individual fields
		// above but don't bump this timestamp.
		receivedAt: Date;
	};
	// Site-owner-supplied metadata the widget was rendered with, mirrored up
	// from the captcha record so the session row carries it too. Today that is
	// just `clientSessionId` (Protect's JTI or any per-user session id the site
	// holds); it is an object rather than a flat field because more render-time
	// metadata is expected to land here. The verify endpoints correlate the
	// `clientSessionId` the dapp server sends against the one recorded here /
	// on the captcha record, and reject the token when they disagree.
	clientMetaData?: ClientMetaData;
	fingerprintSummary?: FingerprintSummaryStored;
	// See WebRtcSignalSchema. Collection-only: nothing routes on it yet.
	webrtc?: WebRtcSignal;
	// Why a session with no token had no detector. Collection-only.
	detectorLoadFailure?: DetectorLoadFailure;
};

// Zod schema for PoWCaptchaStored
// PoWCaptchaStored = PoWCaptchaUser (minus requestedAtTimestamp) + StoredCaptcha
// Note: challenge uses PowChallengeIdSchema for runtime validation
// The PoWCaptchaStored interface enforces the PoWChallengeId template literal type at compile time
export const PoWCaptchaStoredSchema = object({
	// From PoWCaptchaUser (extends PoWCaptcha)
	challenge: PowChallengeIdSchema,
	difficulty: number(),
	providerSignature: string(),
	userSignature: string().optional(),
	score: number().optional(),
	userAccount: string(),
	dappAccount: string(),
	// From StoredCaptcha
	result: CaptchaResultSchema,
	requestedAtTimestamp: date(),
	submittedAtTimestamp: date().optional(),
	verifiedAtTimestamp: date().optional(),
	failedAtTimestamp: date().optional(),
	ipAddress: CompositeIpAddressSchema,
	providedIp: CompositeIpAddressSchema.optional(),
	metadata: StoredCaptchaMetadataSchema.optional(),
	clientMetaData: ClientMetaDataDbSchema.optional(),
	headers: object({}).catchall(string()),
	ja4: string(),
	userSubmitted: boolean(),
	serverChecked: boolean(),
	// The full ipinfo payload — optional and not validated nominally
	// because IPInfoResponse is a discriminated union and consumers
	// only need to narrow at read time.
	ipInfo: any().optional(),
	parsedUserAgentInfo: any().optional(),
	storedAtTimestamp: date().optional(),
	lastUpdatedTimestamp: date().optional(),
	sessionId: string().optional(),
	coords: array(array(tuple([number(), number()]))).optional(),
	mouseEvents: array(object({}).catchall(any())).optional(),
	touchEvents: array(object({}).catchall(any())).optional(),
	clickEvents: array(object({}).catchall(any())).optional(),
	deviceCapability: string().optional(),
	behavioralDataPacked: BehavioralDataPackedSchema.optional(),
	input: InputBatchSchema.optional(),
	// Internal ML labelling (see StoredCaptcha.label)
	label: CaptchaLabelSchema.optional(),
	labelReason: string().optional(),
	labelledBy: string().optional(),
	labelledAt: date().optional(),
}) satisfies ZodType<PoWCaptchaStored, ZodTypeDef, unknown>;

export type PendingImageCaptchaRequest = {
	dappAccount: string;
	/** Absent on challenges issued before served ids existed. */
	servedCaptchas?: ServedImageCaptcha[];
	pending: boolean;
	salt: string;
	requestHash: string;
	deadlineTimestamp: Date;
	requestedAtTimestamp: Date;
	ipAddress: CompositeIpAddress;
	sessionId?: string;
	threshold: number;
};

export interface PoWCaptchaStored
	extends Omit<PoWCaptchaUser, "requestedAtTimestamp">,
		StoredCaptcha {}

/**
 * Everything needed to reproduce a served puzzle exactly, for the portal's
 * replay view. `tolerance`, `targetX` and `targetY` live on the record itself
 * and are not repeated here.
 *
 * Written after the imagery is rendered rather than at issue, because the
 * sampled piece size and the two seeds only exist once the render has run.
 * Absent on records written before this field existed, and on any challenge
 * whose render failed.
 *
 * `backgroundSeed` and `renderSeed` are the secrets described in
 * puzzle-assets/src/prng.ts: they regenerate the clean background, from which
 * the target position can be read by diffing. They must never be served to a
 * caller, and never while the challenge is still live.
 */
export interface PuzzleRenderRecord {
	/**
	 * Difficulty ladder index the settings were sampled from. Absent when the
	 * ladder did not pick this render — a site-configured puzzle, or a
	 * trafficFilter category override, has no level.
	 */
	level?: number;
	/** Piece bounding box in px, drawn per-challenge from the scale range. */
	pieceSize: number;
	geometry: { width: number; height: number; notchSize: number };
	settings: {
		decoyCount: number;
		decoyEdgeDarkness: number;
		decoyBodyBrightness: number;
		holeDarken: number;
		decoyHoleDarken: number;
		/** Absent on records drawn before it was stored: none. */
		lookalikeDecoys?: number;
	};
	/** 128-bit hex. Regenerates the clean background. */
	backgroundSeed: string;
	/** 128-bit hex. Drives decoy placement and the notch cut. */
	renderSeed: string;
	/** Drawing pipeline version. Absent on records drawn by version 1. */
	renderer?: number;
}

/** Fields shared by the challenge records of the on-screen captcha types. */
export interface InteractiveCaptchaStored extends StoredCaptcha {
	challenge: PoWChallengeId;
	providerSignature: string;
	userSignature?: string;
	userAccount: string;
	dappAccount: string;
}

export interface PuzzleCaptchaStored extends InteractiveCaptchaStored {
	tolerance: number;
	targetX: number;
	targetY: number;
	originX: number;
	originY: number;
	puzzleEvents?: PuzzleEvent[];
	/** The submitted drop position that grading compared against the target. */
	finalX?: number;
	finalY?: number;
	distanceFromTarget?: number;
	render?: PuzzleRenderRecord;
	// Set once a retry session has taken this failed puzzle's device readings.
	// A failed puzzle vouches for at most one retry.
	retried?: boolean;
}

/** `answer` is the spoken transcript: the secret, never sent to a client. */
export interface AudioCaptchaStored extends InteractiveCaptchaStored {
	answer: string;
	/** What the user typed, kept for audit and difficulty tuning. */
	submittedAnswer?: string;
	/** How many times the clip was played before submitting. */
	replays?: number;
	audioEvents?: AudioEvent[];
}

/**
 * What the portal needs to redraw the icon order challenge a user was served.
 * Absent on records written before this field existed.
 *
 * `seed` drives the whole render, so it regenerates the answer along with the
 * imagery: it must never be served to a caller, and never while the
 * challenge is still live.
 */
export interface IconOrderRenderRecord {
	geometry: { width: number; height: number; iconSize: number };
	settings: Required<IIconOrderSettings>;
	/** 128-bit hex. */
	seed: string;
}

/**
 * `targets` is the answer. Nothing on this record is ever sent to a client,
 * and decoys are not stored because grading never consults them.
 */
export interface IconOrderCaptchaStored extends InteractiveCaptchaStored {
	targets: StoredIconTarget[];
	/** Hit radius as a multiple of each icon's own size. */
	tolerance: number;
	clicks?: IconClick[];
	iconOrderEvents?: IconOrderEvent[];
	render?: IconOrderRenderRecord;
}

/** A target icon as persisted: what grading needs, without render-only fields. */
export interface StoredIconTarget {
	x: number;
	y: number;
	size: number;
	kind: string;
}

export interface SolutionRecord extends CaptchaSolution {
	datasetId: string;
	datasetContentId: string;
}

export const UserSolutionSchema = CaptchaSolutionSchema.extend({
	processed: boolean(),
	checked: boolean(),
	commitmentId: string(),
	createdAt: date(),
	fingerprintSummary: FingerprintSummarySchema.optional(),
});

export type UserSolution = zInfer<typeof UserSolutionSchema>;

export const UserCommitmentWithSolutionsSchema = UserCommitmentSchema.extend({
	captchas: array(UserSolutionSchema),
});

export type UserCommitmentWithSolutions = zInfer<
	typeof UserCommitmentWithSolutionsSchema
>;

/**
 * Decision machine artifact stored in the database.
 * The combination of scope + dappAccount uniquely identifies one artifact.
 *
 * Examples:
 * - Global scope: { scope: "global", dappAccount: null }
 * - Dapp scope: { scope: "dapp", dappAccount: "0x123..." }
 *
 * Future scope extensions (e.g., device type) would add additional fields
 * to this composite key to maintain uniqueness.
 *
 */
export type DecisionMachineArtifact = {
	scope: DecisionMachineScope;
	dappAccount?: string;
	kind?: DecisionMachineKind;
	runtime: DecisionMachineRuntime;
	language?: DecisionMachineLanguage;
	source: string;
	name?: string;
	version?: string;
	captchaType?: ChallengeCaptchaType;
	createdAt: Date;
	updatedAt: Date;
};

/**
 * A WebAssembly module that decision machines can call. One per name; an
 * upload under an existing name replaces it.
 */
export type DecisionMachineModule = {
	name: string;
	version: string;
	sha256: string;
	wasm: Uint8Array;
	createdAt: Date;
	updatedAt: Date;
};

/**
 * The baseline for one normalised URL inside a context — "what this page type
 * is expected to look like". Head hashes vary far more between page types
 * than between visitors, so a per-URL baseline is a much tighter comparison
 * than the context-wide one, which has to average every page together.
 */
export type ClientContextEntropyUrl = {
	/** Normalised `currentUrl`, e.g. `example.com/en/results/:id`. */
	url: string;
	sessions: number;
	entropy: string;
};

export type ClientContextEntropy = {
	account: string;
	contextType: ContextType;
	entropy: string;
	/**
	 * Per-page-type baselines, best-sampled first. Only URLs whose own sample
	 * cleared the sweep's floors appear here, so a page type nobody visits
	 * much is absent rather than represented by a thin average.
	 */
	urls?: ClientContextEntropyUrl[];
	/**
	 * Sessions behind this baseline, and how many distinct head hashes voted
	 * in it.
	 *
	 * Kept so detectors have a measured sense of what normal volume looks
	 * like for this site and context, instead of comparing every site against
	 * the same absolute number. A cluster of 30 sessions is noise on a site
	 * doing 12,000 an hour and is most of the traffic on one doing 200.
	 */
	totalSessions?: number;
	distinctHashes?: number;
	createdAt: Date;
	updatedAt: Date;
};
