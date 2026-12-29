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

import type { Language, TargetKey } from "@prosopo/locale";
import type { Address4, Address6 } from "ip-address";
import {
	type ZodDefault,
	type ZodNumber,
	type ZodObject,
	type ZodOptional,
	array,
	boolean,
	coerce,
	type input,
	literal,
	nativeEnum,
	number,
	object,
	type output,
	record,
	string,
	union,
	unknown,
	type z,
	type infer as zInfer,
} from "zod";
import { INPUT_LIMITS } from "../api/inputLimits.js";
import { ApiParams } from "../api/params.js";
import {
	boundedArray,
	boundedString,
	safeLine,
	safeText,
} from "../api/sanitise.js";
import {
	type CaptchaType,
	ChallengeCaptchaTypeSchema,
	type ConcreteCaptchaType,
	type InteractiveCaptchaType,
} from "../client/captchaType/captchaType.js";
import {
	ClientSettingsSchema,
	type SiteverifyPolicy,
	SiteverifyTimeoutAction,
	Tier,
} from "../client/index.js";
import { ModeEnum } from "../config/mode.js";
import { DEFAULT_IMAGE_MAX_VERIFIED_TIME_CACHED } from "../config/timeouts.js";
import {
	type Captcha,
	type DappAccount,
	type DatasetID,
	InputMethodSchema,
	type PoWChallengeId,
	PowChallengeIdSchema,
	type UserAccount,
} from "../datasets/index.js";
import {
	DecisionMachineKind,
	DecisionMachineLanguage,
	DecisionMachineRuntime,
	DecisionMachineScope,
} from "../decisionMachine/index.js";
import type {
	ChallengeSignature,
	RequestHashSignature,
} from "../procaptcha/index.js";
import { OPEN_DETECTOR_FORMAT } from "./detection.js";
import { DetectorLoadFailureSchema } from "./detectorLoadFailure.js";
import { WebRtcProbeReportSchema } from "./webrtc.js";

/**
 * An error as a client receives it. `code` is what the widget branches on and
 * translates; `errorId` (`<CODE>:<SITE>`) is what a user quotes to support. A
 * non-public error carries only `BACKEND_ERROR` and its errorId.
 */
export type ApiJsonError = {
	code: string;
	errorId: string;
	status: number;
	/** English, for public errors only. */
	message?: string;
	data?: Record<string, unknown>;
};

export const ApiPrefix = "/v1/prosopo" as const;

export type IPAddress = Address4 | Address6;

export const DEFAULT_SOLVED_COUNT = 2;
export const DEFAULT_UNSOLVED_COUNT = 0;

export enum ClientApiPaths {
	GetImageCaptchaChallenge = "/v1/prosopo/provider/client/captcha/image",
	GetPowCaptchaChallenge = "/v1/prosopo/provider/client/captcha/pow",
	GetFrictionlessCaptchaChallenge = "/v1/prosopo/provider/client/captcha/frictionless",
	SubmitImageCaptchaSolution = "/v1/prosopo/provider/client/solution",
	SubmitPowCaptchaSolution = "/v1/prosopo/provider/client/pow/solution",
	VerifyPowCaptchaSolution = "/v1/prosopo/provider/client/pow/verify",
	VerifyImageCaptchaSolutionDapp = "/v1/prosopo/provider/client/image/dapp/verify",
	GetPuzzleCaptchaChallenge = "/v1/prosopo/provider/client/captcha/puzzle",
	SubmitPuzzleCaptchaSolution = "/v1/prosopo/provider/client/puzzle/solution",
	VerifyPuzzleCaptchaSolution = "/v1/prosopo/provider/client/puzzle/verify",
	GetAudioCaptchaChallenge = "/v1/prosopo/provider/client/captcha/audio",
	SubmitAudioCaptchaSolution = "/v1/prosopo/provider/client/audio/solution",
	VerifyAudioCaptchaSolution = "/v1/prosopo/provider/client/audio/verify",
	GetIconOrderCaptchaChallenge = "/v1/prosopo/provider/client/captcha/icon-order",
	SubmitIconOrderCaptchaSolution = "/v1/prosopo/provider/client/icon-order/solution",
	VerifyIconOrderCaptchaSolution = "/v1/prosopo/provider/client/icon-order/verify",
	// Verify path for authenticated sessions (minted when an Allow rule
	// matched). Only accepts tokens minted with captchaType=authenticated. A
	// forwarded client IP is checked against the site's IP validation rules,
	// the same as for the other captcha types.
	VerifyAuthenticatedSession = "/v1/prosopo/provider/client/authenticated/verify",
	GetProviderStatus = "/v1/prosopo/provider/client/status",
	SubmitUserEvents = "/v1/prosopo/provider/client/events",
	CheckSpamEmail = "/v1/prosopo/provider/client/spam/email",
	// Assigns a precomputed detector bundle for this session and returns its
	// obfuscated script inline (or signals the bundled fallback when no pool).
	AssignDetectorBundle = "/v1/prosopo/provider/client/detector/assign",
}

export enum PublicApiPaths {
	Healthz = "/healthz",
	GetProviderDetails = "/v1/prosopo/provider/public/details",
	Metrics = "/metrics",
}

export const providerDetailsSchema = object({
	version: string(),
	message: string(),
	// Identity of the node that answered. Optional because the fleet is
	// mixed-version during a rolling deploy and older nodes omit it.
	host: string().optional(),
	redis: object({
		actor: string(),
		isReady: boolean(),
		awaitingTimeSeconds: number(),
	}).array(),
	// When the node last finished sending its records to the central
	// database; null if it never has. Absent on nodes that do not send any,
	// and on older nodes.
	externalStoreCompletedAt: string().nullable().optional(),
	// The decision machine runtimes this node can run. Strings rather than the
	// enum so a newer node's runtime still parses. Older nodes omit it and run
	// `node` only.
	decisionMachineRuntimes: string().array().optional(),
});

export type ProviderDetails = output<typeof providerDetailsSchema>;

export type TGetImageCaptchaChallengePathAndParams =
	`${ClientApiPaths.GetImageCaptchaChallenge}/${DatasetID}/${UserAccount}/${DappAccount}`;

export type TGetImageCaptchaChallengeURL =
	`${string}${TGetImageCaptchaChallengePathAndParams}`;

export type TGetPowCaptchaChallengeURL =
	`${string}${ClientApiPaths.GetPowCaptchaChallenge}`;

export type TSubmitPowCaptchaSolutionURL =
	`${string}${ClientApiPaths.SubmitPowCaptchaSolution}`;

export type TGetPuzzleCaptchaChallengeURL =
	`${string}${ClientApiPaths.GetPuzzleCaptchaChallenge}`;

export type TSubmitPuzzleCaptchaSolutionURL =
	`${string}${ClientApiPaths.SubmitPuzzleCaptchaSolution}`;

export enum AdminApiPaths {
	SiteKeyRegister = "/v1/prosopo/provider/admin/sitekey/register",
	SiteKeysRegister = "/v1/prosopo/provider/admin/sitekeys/register",
	ToggleMaintenanceMode = "/v1/prosopo/provider/admin/maintenance/toggle",
	UpdateDecisionMachine = "/v1/prosopo/provider/admin/decision-machine/update",
	GetAllDecisionMachines = "/v1/prosopo/provider/admin/decision-machine/get-all",
	GetDecisionMachine = "/v1/prosopo/provider/admin/decision-machine/get",
	RemoveDecisionMachine = "/v1/prosopo/provider/admin/decision-machine/remove",
	RemoveAllDecisionMachines = "/v1/prosopo/provider/admin/decision-machine/remove-all",
	UpdateDecisionMachineModule = "/v1/prosopo/provider/admin/decision-machine/module/update",
	GetAllDecisionMachineModules = "/v1/prosopo/provider/admin/decision-machine/module/get-all",
	RemoveDecisionMachineModule = "/v1/prosopo/provider/admin/decision-machine/module/remove",
	ClearAllCounters = "/v1/prosopo/provider/admin/counters/clear-all",
	SiteKeyRemove = "/v1/prosopo/provider/admin/sitekey/remove",
	SiteKeysRemove = "/v1/prosopo/provider/admin/sitekeys/remove",
	// Receives batched DNS observation events from the dns sidecar.
	DnsEvent = "/v1/prosopo/provider/admin/dns/event",
	// Hot-swaps the in-memory detector bundle pool (emergency push channel,
	// avoids a redeploy to rotate the pool).
	ReplaceDetectorPool = "/v1/prosopo/provider/admin/detector/pool/replace",
	// Read a single session's current state from both Redis and Mongo.
	// Test / diagnostic surface only — used by the cypress consistency
	// suite to assert Redis and Mongo agree on captchaType at each stage
	// of a captcha flow. Not called from any client code path.
	GetSession = "/v1/prosopo/provider/admin/session/get",
}

export type CombinedApiPaths = ClientApiPaths | AdminApiPaths;

// Counted once per node: every provider container on a node shares one Redis
// counter, so these are double what each container allowed when it counted
// alone.
export const ProviderDefaultRateLimits = {
	[ClientApiPaths.GetImageCaptchaChallenge]: { windowMs: 60000, limit: 300 },
	[ClientApiPaths.GetPowCaptchaChallenge]: { windowMs: 60000, limit: 600 },
	[ClientApiPaths.SubmitImageCaptchaSolution]: {
		windowMs: 60000,
		limit: 600,
	},
	[ClientApiPaths.GetFrictionlessCaptchaChallenge]: {
		windowMs: 60000,
		limit: 600,
	},
	[ClientApiPaths.SubmitPowCaptchaSolution]: { windowMs: 60000, limit: 600 },
	[ClientApiPaths.VerifyPowCaptchaSolution]: { windowMs: 60000, limit: 30000 },
	[ClientApiPaths.GetPuzzleCaptchaChallenge]: { windowMs: 60000, limit: 600 },
	[ClientApiPaths.SubmitPuzzleCaptchaSolution]: {
		windowMs: 60000,
		limit: 600,
	},
	[ClientApiPaths.VerifyPuzzleCaptchaSolution]: {
		windowMs: 60000,
		limit: 30000,
	},
	[ClientApiPaths.GetAudioCaptchaChallenge]: { windowMs: 60000, limit: 600 },
	[ClientApiPaths.SubmitAudioCaptchaSolution]: {
		windowMs: 60000,
		limit: 600,
	},
	[ClientApiPaths.VerifyAudioCaptchaSolution]: {
		windowMs: 60000,
		limit: 30000,
	},
	[ClientApiPaths.GetIconOrderCaptchaChallenge]: {
		windowMs: 60000,
		limit: 600,
	},
	[ClientApiPaths.SubmitIconOrderCaptchaSolution]: {
		windowMs: 60000,
		limit: 600,
	},
	[ClientApiPaths.VerifyIconOrderCaptchaSolution]: {
		windowMs: 60000,
		limit: 30000,
	},
	[ClientApiPaths.VerifyImageCaptchaSolutionDapp]: {
		windowMs: 60000,
		limit: 30000,
	},
	[ClientApiPaths.VerifyAuthenticatedSession]: {
		windowMs: 60000,
		limit: 30000,
	},
	[ClientApiPaths.GetProviderStatus]: { windowMs: 60000, limit: 120 },
	[ClientApiPaths.CheckSpamEmail]: { windowMs: 60000, limit: 120 },
	// Keyed by client IP, and one mobile-carrier IP fronts many real visitors.
	// An assign costs ~20 ms of CPU (staging, 2026-12-10), so a provider process
	// serves ~50/s; 600/min (10/s) caps one IP at a fifth of one process.
	[ClientApiPaths.AssignDetectorBundle]: { windowMs: 60000, limit: 600 },
	[PublicApiPaths.GetProviderDetails]: { windowMs: 60000, limit: 120 },
	[ClientApiPaths.SubmitUserEvents]: { windowMs: 60000, limit: 120 },
	[AdminApiPaths.SiteKeyRegister]: { windowMs: 60000, limit: 10 },
	[AdminApiPaths.SiteKeysRegister]: { windowMs: 60000, limit: 10 },
	[AdminApiPaths.ToggleMaintenanceMode]: { windowMs: 60000, limit: 10 },
	[AdminApiPaths.UpdateDecisionMachine]: { windowMs: 60000, limit: 10 },
	[AdminApiPaths.GetAllDecisionMachines]: { windowMs: 60000, limit: 120 },
	[AdminApiPaths.GetDecisionMachine]: { windowMs: 60000, limit: 120 },
	[AdminApiPaths.RemoveDecisionMachine]: { windowMs: 60000, limit: 10 },
	[AdminApiPaths.RemoveAllDecisionMachines]: { windowMs: 60000, limit: 10 },
	[AdminApiPaths.UpdateDecisionMachineModule]: { windowMs: 60000, limit: 10 },
	[AdminApiPaths.GetAllDecisionMachineModules]: { windowMs: 60000, limit: 120 },
	[AdminApiPaths.RemoveDecisionMachineModule]: { windowMs: 60000, limit: 10 },
	[AdminApiPaths.GetSession]: { windowMs: 60000, limit: 120 },
	[AdminApiPaths.ClearAllCounters]: { windowMs: 60000, limit: 20 },
	[AdminApiPaths.SiteKeyRemove]: { windowMs: 60000, limit: 10 },
	[AdminApiPaths.SiteKeysRemove]: { windowMs: 60000, limit: 10 },
	// Sidecar batches events and POSTs at shipper_flush_ms cadence
	// (1s default), so a high per-minute ceiling is fine. Single ingest
	// path per pronode → no cross-tenant fairness concerns.
	[AdminApiPaths.DnsEvent]: { windowMs: 60000, limit: 1200 },
	[AdminApiPaths.ReplaceDetectorPool]: { windowMs: 60000, limit: 10 },
};

type RateLimit = {
	windowMs: number;
	limit: number;
};

export type RequestHeaders = {
	[key: string]: string;
};

export type Hash = string | number[];

export type Provider = {
	url: Array<number>;
	datasetId: Hash;
};

export type FrontendProvider = {
	url: string;
};

export type RandomProvider = {
	providerAccount: string;
	provider: FrontendProvider;
};

// Context handed to provider selection when the widget re-selects a provider
// after an error. `attempt` is the 1-indexed try count (1 = first, healthy
// try; >1 = a fallback retry). On a retry the widget picks a random provider
// straight from the provider list instead of the DNS-routed endpoint so a
// single down provider isn't hammered; `excludeUrl` drops the provider that
// just failed from the candidate pool when it is known.
export type ProviderSelectRetryContext = {
	attempt: number;
	excludeUrl?: string;
};

type RateLimitSchemaType = ZodObject<{
	windowMs: ZodDefault<ZodOptional<ZodNumber>>;
	limit: ZodDefault<ZodOptional<ZodNumber>>;
}>;

// Utility function to create Zod schemas with defaults
const createRateLimitSchemaWithDefaults = (
	paths: Record<CombinedApiPaths, RateLimit>,
) =>
	object(
		Object.entries(paths).reduce(
			(schemas, [path, defaults]) => {
				const enumPath = path as CombinedApiPaths;
				schemas[enumPath] = object({
					windowMs: coerce.number().optional().default(defaults.windowMs),
					limit: coerce.number().optional().default(defaults.limit),
				});

				return schemas;
			},
			{} as Record<CombinedApiPaths, RateLimitSchemaType>,
		),
	);

export const ApiPathRateLimits = createRateLimitSchemaWithDefaults(
	ProviderDefaultRateLimits,
);

/**
 * On escalation `verified` is false and the user must clear the escalated
 * challenge before a token is issued.
 */
export interface DappUserSolutionResult {
	[ApiParams.captchas]: CaptchaIdAndProof[];
	partialFee?: string;
	[ApiParams.verified]: boolean;
	[ApiParams.escalation]?: CaptchaSolutionEscalation;
}

export interface CaptchaSolutionResponse
	extends ApiResponse,
		DappUserSolutionResult {}

export interface CaptchaIdAndProof {
	captchaId: string;
	proof: string[][];
}

/**
 * Caps on client-supplied arrays, well above what the widget sends, so a body
 * cannot hold ~150k elements that zod then validates one by one.
 * - datasetId: a 32-byte dataset hash as a byte array.
 * - captchas: one per image round; sites configure a few dozen at most
 *   (default ceiling 32).
 * - solution: the selected tiles of one captcha grid (9 tiles in the stock
 *   datasets).
 * - puzzleEvents: one per pointer move during a single drag, sampled at the
 *   display refresh rate, so a few hundred to a few thousand.
 * - audioEvents: one per play, pause or key press.
 */
export const REQUEST_ARRAY_LIMITS = {
	datasetId: 64,
	captchas: 256,
	solution: 64,
	puzzleEvents: 10_000,
	iconOrderEvents: 10_000,
	audioEvents: 512,
} as const;

export const CaptchaRequestBody = object({
	[ApiParams.user]: boundedString(INPUT_LIMITS.ID),
	[ApiParams.dapp]: boundedString(INPUT_LIMITS.ID),
	[ApiParams.datasetId]: union([
		boundedString(INPUT_LIMITS.ID),
		boundedArray(number(), REQUEST_ARRAY_LIMITS.datasetId),
	]).optional(),
	[ApiParams.sessionId]: boundedString(INPUT_LIMITS.ID).optional(),
	[ApiParams.simdReadings]: boundedString(INPUT_LIMITS.TOKEN).optional(),
});

export type CaptchaRequestBodyType = zInfer<typeof CaptchaRequestBody>;
export type CaptchaRequestBodyTypeOutput = output<typeof CaptchaRequestBody>;

/**
 * A captcha as sent to the widget. `target` is already in the request's
 * language. The widget does not download image labels, so the provider also
 * sends the label's key and English text, for logs and crash reports. Both are
 * optional because older providers do not send them.
 */
export interface ChallengeCaptcha extends Captcha {
	/** The label's catalogue key (`owl` for `TARGET.owl`), when it has one. */
	targetKey?: TargetKey;
	/** The label in English. */
	targetEn?: string;
}

export interface CaptchaResponseBody extends ApiResponse {
	[ApiParams.captchas]: ChallengeCaptcha[];
	/** The language `target` was translated into. */
	[ApiParams.language]?: Language;
	[ApiParams.requestHash]: string;
	[ApiParams.timestamp]: string;
	[ApiParams.signature]: {
		[ApiParams.provider]: RequestHashSignature;
	};
	/** Whether the widget may offer to go back to the puzzle this image replaced. */
	[ApiParams.puzzleSwitchAvailable]?: boolean;
}

// Widget-controlled metadata sent alongside the captcha solution. `hp` is only
// populated when the honeypot input has been filled in (which should only
// happen for bots); `clientSessionId` is only populated when the site owner
// rendered the widget with a session id. Server-side: persisted on the
// StoredCaptcha record, no automatic verdict at submit time — the session
// alignment check happens at verify. The TS shape (`ClientMetaData`) lives in
// ./database.ts — this schema is the wire-level zod for request bodies.
export const ClientMetaDataSchema = object({
	[ApiParams.hp]: safeText(INPUT_LIMITS.TEXT).optional(),
	[ApiParams.clientSessionId]: boundedString(INPUT_LIMITS.ID).optional(),
});

// Request-body-level bounded variants of shared schemas. The shared schemas
// (`ProcaptchaTokenSpec`, `CaptchaSolutionSchema`, `*SignatureSchema`) are also
// used for response/DB shapes, so rather than bound them at source we cap them
// here, where they flow in as untrusted request input.
const BoundedProcaptchaTokenSpec = boundedString(INPUT_LIMITS.TOKEN).startsWith(
	"0x",
);

const BoundedCaptchaSolutionSchema = object({
	captchaId: boundedString(INPUT_LIMITS.ID),
	captchaContentId: boundedString(INPUT_LIMITS.ID),
	solution: boundedArray(
		boundedString(INPUT_LIMITS.ID),
		REQUEST_ARRAY_LIMITS.solution,
	),
	salt: boundedString(INPUT_LIMITS.ID),
	// Each entry pairs with a coordinate pair in the salt, which is itself
	// bounded to INPUT_LIMITS.ID characters.
	inputMethods: array(InputMethodSchema).max(INPUT_LIMITS.ID).optional(),
});

export const CaptchaSolutionBody = object({
	[ApiParams.user]: boundedString(INPUT_LIMITS.ID),
	[ApiParams.dapp]: boundedString(INPUT_LIMITS.ID),
	[ApiParams.captchas]: boundedArray(
		BoundedCaptchaSolutionSchema,
		REQUEST_ARRAY_LIMITS.captchas,
	),
	[ApiParams.requestHash]: boundedString(INPUT_LIMITS.ID),
	[ApiParams.timestamp]: boundedString(INPUT_LIMITS.ID),
	[ApiParams.signature]: object({
		[ApiParams.user]: object({
			[ApiParams.timestamp]: boundedString(INPUT_LIMITS.TOKEN),
		}),
		[ApiParams.provider]: object({
			[ApiParams.requestHash]: boundedString(INPUT_LIMITS.TOKEN),
		}),
	}),
	[ApiParams.behavioralData]: boundedString(
		INPUT_LIMITS.BEHAVIOURAL_DATA,
	).optional(),
	// Compact encoded SimdReadings produced by @prosopo/catcher's
	// simdReadingsCodec — opaque at this layer; the provider decodes and
	// persists on the captcha record. Collection-only, no scoring.
	[ApiParams.simdReadings]: boundedString(INPUT_LIMITS.TOKEN).optional(),
	[ApiParams.clientMetaData]: ClientMetaDataSchema.optional(),
});

export type CaptchaSolutionBodyType = zInfer<typeof CaptchaSolutionBody>;

export const VerifySolutionBody = object({
	[ApiParams.token]: BoundedProcaptchaTokenSpec,
	[ApiParams.dappSignature]: boundedString(INPUT_LIMITS.TOKEN),
	[ApiParams.maxVerifiedTime]: number()
		.optional()
		.default(DEFAULT_IMAGE_MAX_VERIFIED_TIME_CACHED),
	[ApiParams.ip]: boundedString(INPUT_LIMITS.ID).optional(),
	[ApiParams.email]: boundedString(INPUT_LIMITS.EMAIL).optional(),
	// The session id the site rendered the widget with. When supplied, the
	// provider rejects the token unless the solved captcha carries the same
	// value — see `ResultReason.CLIENT_SESSION_MISMATCH`.
	[ApiParams.clientSessionId]: boundedString(INPUT_LIMITS.ID).optional(),
});

export type VerifySolutionBodyTypeInput = input<typeof VerifySolutionBody>;
export type VerifySolutionBodyTypeOutput = output<typeof VerifySolutionBody>;

export interface UpdateProviderClientsResponse extends ApiResponse {
	message: string;
}

export interface ProviderRegistered {
	status: "Registered" | "Unregistered";
}

export interface ApiResponse {
	[ApiParams.status]: string;
	[ApiParams.error]?: ApiJsonError;
}

export interface VerificationResponse extends ApiResponse {
	[ApiParams.verified]: boolean;
	[ApiParams.score]?: number;
	[ApiParams.reason]?: string;
	// For log correlation only. Neither the token nor the verify request
	// carries it, so the caller cannot know it without us echoing it back.
	[ApiParams.sessionId]?: string;
	// Host of the page the captcha was solved on, so a site can refuse a
	// token earned elsewhere. Only on verified responses.
	[ApiParams.hostname]?: string;
	// Set when the token came from a reserved test site key, whose verdict
	// is forced and which carries no hostname.
	[ApiParams.testKey]?: boolean;
	// Set when the provider did not answer in time, so the verdict was not
	// the provider's. Siteverify then answers per the site's `siteverify`
	// setting; see `timedOutVerificationResponse`.
	[ApiParams.timedOut]?: boolean;
	// The site's siteverify settings, for siteverify to cache and apply when
	// a later verify gets no reply. Never passed on to the site.
	[ApiParams.siteverifyPolicy]?: SiteverifyPolicy;
}

// The midpoint of the 0 (human) to 1 (bot) scale: a timed-out verify scored
// nothing, so it must not read as a confident human.
export const TIMED_OUT_VERIFY_SCORE = 0.5;

export const REJECTED_TIMED_OUT_VERIFY_SCORE = 0;

/** What siteverify answers when the provider gave no verdict in time. */
export const timedOutVerificationResponse = (
	onTimeout: SiteverifyTimeoutAction,
): VerificationResponse => {
	const approve = onTimeout === SiteverifyTimeoutAction.Approve;
	return {
		[ApiParams.status]: "ok",
		[ApiParams.verified]: approve,
		[ApiParams.score]: approve
			? TIMED_OUT_VERIFY_SCORE
			: REJECTED_TIMED_OUT_VERIFY_SCORE,
		[ApiParams.timedOut]: true,
	};
};

export interface UpdateDecisionMachineResponse extends ApiResponse {
	data: {
		scope: DecisionMachineScope;
		dappAccount?: string;
		updatedAt: string;
	};
}

export interface ImageVerificationResponse extends VerificationResponse {
	[ApiParams.commitmentId]?: Hash;
}

export interface GetPowCaptchaResponse extends ApiResponse {
	[ApiParams.challenge]: PoWChallengeId;
	[ApiParams.difficulty]: number;
	[ApiParams.timestamp]: string;
	[ApiParams.signature]: {
		[ApiParams.provider]: ChallengeSignature;
	};
}

/**
 * The puzzle challenge carries imagery, never coordinates.
 *
 * `targetX`/`targetY` used to be sent here and the widget drew the target box
 * straight from them, which meant any client could echo the answer back and
 * pass without a browser. The target now exists only on the challenge record;
 * the client receives a background with the notch already cut into it and works
 * the position out visually. `tolerance` is likewise server-side only — the
 * client has no use for it and publishing it just tells an attacker how close
 * a guess has to be.
 */
export interface GetPuzzleCaptchaResponse extends ApiResponse {
	[ApiParams.challenge]: PoWChallengeId;
	/**
	 * Background with the notch cut into it, as a data URI. When `pieceMask`
	 * is set the piece is also drawn on it, centred on the origin.
	 */
	[ApiParams.background]: string;
	/** The draggable piece on transparency, as a data URI. */
	[ApiParams.piece]?: string;
	/**
	 * The piece's alpha, one byte per pixel, scrambled under a key derived from
	 * `puzzleKey` and the challenge. Base64.
	 */
	[ApiParams.pieceMask]?: string;
	/** First 8 bytes of the SHA-256 of the unscrambled mask, hex. */
	[ApiParams.pieceMaskCheck]?: string;
	/** Piece bounding-box size in px. */
	[ApiParams.pieceSize]: number;
	[ApiParams.originX]: number;
	[ApiParams.originY]: number;
	[ApiParams.timestamp]: string;
	[ApiParams.signature]: {
		[ApiParams.provider]: ChallengeSignature;
	};
	/** Whether the widget may offer to swap this puzzle for an image challenge. */
	[ApiParams.imageSwitchAvailable]?: boolean;
}

/**
 * On escalation `verified` is false and the user must clear the escalated
 * challenge before a token is issued.
 */
export interface PuzzleCaptchaSolutionResponse extends ApiResponse {
	[ApiParams.verified]: boolean;
	[ApiParams.error]?: ApiJsonError;
	[ApiParams.escalation]?: CaptchaSolutionEscalation;
}

/**
 * Carries the clip, never the transcript: the answer stays on the challenge
 * record, so there is no field a client could echo back.
 */
export interface GetAudioCaptchaResponse extends ApiResponse {
	[ApiParams.challenge]: PoWChallengeId;
	/** RIFF/WAVE clip as a data URI. */
	[ApiParams.clip]: string;
	/** How many digits the user must type. */
	[ApiParams.characterCount]: number;
	[ApiParams.timestamp]: string;
	[ApiParams.signature]: {
		[ApiParams.provider]: ChallengeSignature;
	};
}

/**
 * Imagery only: icon positions and click order stay on the challenge record,
 * so the widget gets nothing it could echo back.
 */
export interface GetIconOrderCaptchaResponse extends ApiResponse {
	[ApiParams.challenge]: PoWChallengeId;
	/** Frame with targets and decoys composited, as a data URI. */
	[ApiParams.background]: string;
	/** Ordered legend strip on transparency, as a data URI. */
	[ApiParams.legend]: string;
	/** Edge length of one legend chip in px. */
	[ApiParams.legendIconSize]: number;
	[ApiParams.timestamp]: string;
	[ApiParams.signature]: {
		[ApiParams.provider]: ChallengeSignature;
	};
}

export type AudioCaptchaSolutionResponse = PuzzleCaptchaSolutionResponse;

export type IconOrderCaptchaSolutionResponse = PuzzleCaptchaSolutionResponse;

export interface GetFrictionlessCaptchaResponse extends ApiResponse {
	[ApiParams.captchaType]: ConcreteCaptchaType | CaptchaType.authenticated;
	[ApiParams.sessionId]?: string;
	// Encoded honeypot question. NOT serialised by the provider on the wire
	// (it travels in the `x-prosopo-meta` response header so it doesn't sit
	// in the JSON body for bots to grep); the API client moves it onto this
	// field after reading the header, so downstream widget code consumes it
	// the same way regardless of transport.
	[ApiParams.hp]?: string;
	// Per-session DNS observation URL; undefined when no dns sidecar.
	dns_url?: string;
	// Second per-session observation URL, requested as an image.
	dns_asset_url?: string;
	// Web Bot Auth: canonical Signature-Agent URL of the verified signer.
	// Only present when captchaType === "authenticated". Rendered by the
	// widget's badge so the operator can see WHICH agent verified.
	agent?: string;
	// Whether the site has the audio alternative on (`isAudioAlternativeEnabled`
	// in the provider), sent only with a visual challenge.
	audioAlternativeAvailable?: boolean;
	// Key for unscrambling puzzle pieces, bound to the caller's network. Like
	// `hp`, it arrives in a header (`PUZZLE_KEY_HEADER`), not the JSON body.
	[ApiParams.puzzleKey]?: string;
}

export const PUZZLE_KEY_HEADER = "x-prosopo-trace";

/** The follow-up challenge a verified solve was escalated to. */
export interface CaptchaSolutionEscalation {
	[ApiParams.captchaType]: InteractiveCaptchaType;
	[ApiParams.sessionId]: string;
}

export type PowCaptchaSolutionEscalation = CaptchaSolutionEscalation;

export interface PowCaptchaSolutionResponse extends ApiResponse {
	[ApiParams.verified]: boolean;
	[ApiParams.error]?: ApiJsonError;
	[ApiParams.escalation]?: PowCaptchaSolutionEscalation;
}

/**
 * Request body for the server to verify a PoW captcha solution.
 */
export const ServerPowCaptchaVerifyRequestBody = object({
	[ApiParams.token]: BoundedProcaptchaTokenSpec,
	[ApiParams.dappSignature]: boundedString(INPUT_LIMITS.TOKEN),
	[ApiParams.ip]: boundedString(INPUT_LIMITS.ID).optional(),
	[ApiParams.email]: boundedString(INPUT_LIMITS.EMAIL).email().optional(),
	// See `VerifySolutionBody.clientSessionId`.
	[ApiParams.clientSessionId]: boundedString(INPUT_LIMITS.ID).optional(),
});

export type ServerPowCaptchaVerifyRequestBodyOutput = output<
	typeof ServerPowCaptchaVerifyRequestBody
>;

// ── DNS observation event ingestion (wire-compat with the dns sidecar) ─
export const DnsEventKindSchema = union([
	string().regex(/^dns$/),
	string().regex(/^http$/),
]);
export type DnsEventKind = "dns" | "http";

export const DnsEventSchema = object({
	kind: DnsEventKindSchema,
	ts: boundedString(INPUT_LIMITS.ID), // ISO-8601 UTC (serde default for chrono DateTime<Utc>)
	src_ip: boundedString(INPUT_LIMITS.ID),
	// Per-session ID carried in the URL subdomain — captures the procaptcha
	// sessionId. Named `jti` on the wire for cross-product compatibility
	// with Protect's session identifier.
	jti: boundedString(INPUT_LIMITS.ID).optional(),
	site_key: boundedString(INPUT_LIMITS.ID).optional(),
	subzone: boundedString(INPUT_LIMITS.ID).optional(),
	qname: boundedString(INPUT_LIMITS.ID).optional(),
	qtype: boundedString(INPUT_LIMITS.ID).optional(),
	sni: boundedString(INPUT_LIMITS.ID).optional(),
	path: boundedString(INPUT_LIMITS.URL).optional(),
	user_agent: safeLine(INPUT_LIMITS.TEXT).optional(),
	path_valid: boolean().optional(),
});
export type DnsEvent = output<typeof DnsEventSchema>;

export const DnsEventBatchSchema = object({
	events: array(DnsEventSchema),
});
export type DnsEventBatch = output<typeof DnsEventBatchSchema>;

// What the ingest endpoint accepts: events are validated one by one against
// DnsEventSchema so a single malformed event is dropped rather than rejecting
// the whole batch.
export const DnsEventIngestBatchSchema = object({
	events: array(unknown()),
});
export type DnsEventIngestBatch = output<typeof DnsEventIngestBatchSchema>;

export interface DnsEventResponseBody extends ApiResponse {
	stored: number;
	errors: number;
	dropped: number;
}

export const GetPowCaptchaChallengeRequestBody = object({
	[ApiParams.user]: boundedString(INPUT_LIMITS.ID),
	[ApiParams.dapp]: boundedString(INPUT_LIMITS.ID),
	[ApiParams.sessionId]: boundedString(INPUT_LIMITS.ID).optional(),
	[ApiParams.simdReadings]: boundedString(INPUT_LIMITS.TOKEN).optional(),
});

export type GetPowCaptchaChallengeRequestBodyType = zInfer<
	typeof GetPowCaptchaChallengeRequestBody
>;

export type GetPowCaptchaChallengeRequestBodyTypeOutput = output<
	typeof GetPowCaptchaChallengeRequestBody
>;

export type ServerPowCaptchaVerifyRequestBodyType = zInfer<
	typeof ServerPowCaptchaVerifyRequestBody
>;

export const SubmitPowCaptchaSolutionBody = object({
	[ApiParams.challenge]: PowChallengeIdSchema,
	[ApiParams.difficulty]: number(),
	[ApiParams.signature]: object({
		[ApiParams.user]: object({
			[ApiParams.timestamp]: boundedString(INPUT_LIMITS.ID),
		}),
		[ApiParams.provider]: object({
			[ApiParams.challenge]: boundedString(INPUT_LIMITS.TOKEN),
		}),
	}),
	[ApiParams.user]: boundedString(INPUT_LIMITS.ID),
	[ApiParams.dapp]: boundedString(INPUT_LIMITS.ID),
	[ApiParams.nonce]: number(),
	[ApiParams.behavioralData]: boundedString(
		INPUT_LIMITS.BEHAVIOURAL_DATA,
	).optional(),
	[ApiParams.salt]: boundedString(INPUT_LIMITS.ID).optional(),
	[ApiParams.simdReadings]: boundedString(INPUT_LIMITS.TOKEN).optional(),
	[ApiParams.clientMetaData]: ClientMetaDataSchema.optional(),
	[ApiParams.fingerprintProof]: boundedString(INPUT_LIMITS.TOKEN).optional(),
});

export type SubmitPowCaptchaSolutionBodyType = input<
	typeof SubmitPowCaptchaSolutionBody
>;

// Caps how many concurrent frictionless sessions one user can hold per site
// key by varying the slot.
export const MAX_WIDGET_SLOT = 15;

export const GetFrictionlessCaptchaChallengeRequestBody = object({
	[ApiParams.dapp]: boundedString(INPUT_LIMITS.ID),
	// Empty when the client had no detector to run — never a bypass; the
	// decision machine serves an image captcha for an absent token.
	[ApiParams.token]: boundedString(INPUT_LIMITS.TOKEN),
	[ApiParams.user]: boundedString(INPUT_LIMITS.ID),
	[ApiParams.headHash]: boundedString(INPUT_LIMITS.TOKEN),
	[ApiParams.mode]: nativeEnum(ModeEnum).optional(),
	[ApiParams.simdReadings]: boundedString(INPUT_LIMITS.TOKEN).optional(),
	// The behavioural readings gathered so far, in the solve-time format, so
	// the first challenge can be sized for the device the user is on.
	[ApiParams.behavioralData]: boundedString(
		INPUT_LIMITS.BEHAVIOURAL_DATA,
	).optional(),
	// Identifies the provider-assigned pool bundle the detector ran from; the
	// provider resolves the exact keypair/inner-config for decryption from it.
	[ApiParams.detectorSessionId]: boundedString(INPUT_LIMITS.ID).optional(),
	// Full page URL the widget was rendered on (origin + path, no query
	// string / fragment / credentials). Sent by the client so the provider
	// can record which page a session originated from; re-sanitised
	// server-side and gated in the decision machine (a missing value forces
	// an image captcha). Optional on the wire so the schema still parses for
	// older clients — the decision machine handles absence.
	//
	// When the widget is embedded in an iframe, `currentUrl` is resolved to
	// the top-frame URL (same-origin: read directly; cross-origin: via
	// `document.referrer`). `iframeUrl` carries the widget's own frame URL
	// alongside so analytics can distinguish "Protect's site-wide iframe
	// endpoint" from "the page the user was actually on". Undefined when the
	// widget IS the top frame — nothing to distinguish. Re-sanitised
	// server-side; not gated in the decision machine.
	[ApiParams.currentUrl]: boundedString(INPUT_LIMITS.URL).optional(),
	[ApiParams.iframeUrl]: boundedString(INPUT_LIMITS.URL).optional(),
	// Same wire semantics as VerifySolutionBody.clientSessionId — a per-render
	// session id the client (Bumblebee's JTI, a customer widget's `sessionId`,
	// anything else the site owner supplies) uses to bind a captcha token to
	// the render it was earned in. Persisted onto the session's clientMetaData
	// on every issuance path, so a session that is allowed frictionlessly or
	// abandoned before a solve still carries it; /authenticated/verify rejects
	// with API.CLIENT_SESSION_MISMATCH when the forwarded value doesn't match,
	// so a token exfiltrated to a different render is dead on arrival even if
	// it clears the IP-binding check.
	[ApiParams.clientSessionId]: boundedString(INPUT_LIMITS.ID).optional(),
	// The sessionId whose challenge the user asked to replace with the
	// refresh control. Only followed when that session belongs to the same
	// user, IP and site; the chain's length and timing are then read from the
	// provider's own records (see `resolveRefreshLineage`). A client that
	// omits it is treated as a fresh visit, exactly as a page reload already is.
	[ApiParams.refreshOf]: boundedString(INPUT_LIMITS.ID).optional(),
	// The challenge of the puzzle the user just answered wrongly, when this
	// session replaces it. Only followed when that puzzle was submitted and
	// failed, belongs to the same user, site and IP, and was served to the same
	// client (user agent and TLS fingerprint). Each failed puzzle can be
	// followed once. See `resolveRetrySolveDevice`.
	[ApiParams.retryOf]: boundedString(INPUT_LIMITS.TOKEN).optional(),
	// The user pressed the puzzle's switch-to-image control rather than plain
	// refresh. Only honoured alongside a `refreshOf` naming a puzzle session
	// on a site with the switch enabled.
	[ApiParams.switchToImage]: boolean().optional(),
	// The user pressed the switch-back control on an image they had switched
	// to. Drops their image choice, so the routing decides as it would for
	// any refresh; it never overrides an image the routing chose itself.
	[ApiParams.switchToPuzzle]: boolean().optional(),
	// Encoded proof of fingerprint. Sent here so every session carries the
	// device bucket whichever captcha type it is served, not only PoW.
	[ApiParams.fingerprintProof]: boundedString(INPUT_LIMITS.TOKEN).optional(),
	// Which of the page's widgets for this site key is asking, so each one is
	// deduplicated onto its own session instead of all sharing the first.
	[ApiParams.widgetSlot]: number().int().min(0).max(MAX_WIDGET_SLOT).optional(),
	// A site bypass key read from the page's cookie. Never stored: the provider
	// hashes it and only the hash is compared with the site's Allow rules.
	[ApiParams.bypassKey]: boundedString(INPUT_LIMITS.ID).optional(),
	// ICE candidates gathered against the provider's STUN server. Checked
	// against the provider's stun-probe; the candidates themselves are not stored.
	[ApiParams.webrtc]: WebRtcProbeReportSchema.optional(),
	// Sent only with an empty token: why the widget had no detector to run.
	[ApiParams.detectorLoadFailure]: DetectorLoadFailureSchema.optional(),
});

export type GetFrictionlessCaptchaChallengeRequestBodyOutput = output<
	typeof GetFrictionlessCaptchaChallengeRequestBody
>;

// ── Detector bundle pool ────────────────────────────────────────────────

export const AssignDetectorBundleRequestBody = object({
	[ApiParams.dapp]: string(),
});

export type AssignDetectorBundleRequestBodyOutput = output<
	typeof AssignDetectorBundleRequestBody
>;

export interface AssignDetectorBundleResponse extends ApiResponse {
	// When false, no pool is available (dev / empty pool) — the client falls
	// back to the bundled detector and sends no detectorSessionId.
	[ApiParams.useProviderBundle]: boolean;
	[ApiParams.detectorSessionId]?: string;
	// The obfuscated, self-contained detector ESM, served inline.
	[ApiParams.detectorScript]?: string;
	[ApiParams.clientUrl]?: string;
	[ApiParams.assetOrigin]?: string;
	// Set when this provider runs a stun-probe; the widget gathers ICE
	// candidates against it and reports them with the frictionless request.
	[ApiParams.stunUrl]?: string;
}

export const ReplaceDetectorPoolBody = object({
	// Map of bundleId -> the bundle's js plus the server-side fields written
	// alongside it by `bundle:pool`. A field missing here is stripped by this
	// schema and the bundle can then no longer be decoded, so a field added to
	// the build output has to be added here too.
	bundles: record(
		string(),
		object({
			js: string(),
			privateKey: string(),
			// Required for sealed bundles. Open-format bundles have no inner
			// layer; the pool rejects a sealed bundle that arrives without it.
			innerConfig: string().optional(),
			format: literal(OPEN_DETECTOR_FORMAT).optional(),
			// Release the bundle was built from, e.g. "3.6.64". The widget runs
			// whatever the provider serves, so this is the only guard against a
			// pool built from a different release. Optional for pools predating
			// the stamp.
			release: string().optional(),
			// Opaque per-bundle decode parameter, paired with this bundle's js.
			// Optional for pools built before it existed.
			payloadLayout: string().optional(),
			// Second opaque per-bundle decode parameter, same contract as
			// `payloadLayout`. Optional for pools built before it existed.
			keyMap: string().optional(),
		}),
	)
		// Replacing the pool with nothing deletes every bundle from memory and
		// disk, leaving the node unable to serve or decode detectors until the
		// next good push. An empty set is always an operator mistake.
		.refine((bundles) => Object.keys(bundles).length > 0, {
			message: "bundles must contain at least one bundle",
		}),
	// Hex key for the caller → bundle mapping, generated once per push so every
	// provider sends a caller to the same bundle. A provider given none
	// generates its own.
	assignSecret: string()
		.regex(/^[0-9a-f]{64}$/)
		.optional(),
});

export type ReplaceDetectorPoolBodyType = output<
	typeof ReplaceDetectorPoolBody
>;

export interface ReplaceDetectorPoolResponse extends ApiResponse {
	count: number;
	// False when the pool went live in memory but could not be written to the
	// pool directory — it will not survive a provider restart.
	persisted?: boolean;
}

export type SubmitPowCaptchaSolutionBodyTypeOutput = output<
	typeof SubmitPowCaptchaSolutionBody
>;

// Puzzle captcha schemas

export const GetPuzzleCaptchaChallengeRequestBody = object({
	[ApiParams.user]: boundedString(INPUT_LIMITS.ID),
	[ApiParams.dapp]: boundedString(INPUT_LIMITS.ID),
	[ApiParams.sessionId]: boundedString(INPUT_LIMITS.ID).optional(),
	[ApiParams.simdReadings]: boundedString(INPUT_LIMITS.TOKEN).optional(),
});

export type GetPuzzleCaptchaChallengeRequestBodyType = zInfer<
	typeof GetPuzzleCaptchaChallengeRequestBody
>;

export type GetPuzzleCaptchaChallengeRequestBodyTypeOutput = output<
	typeof GetPuzzleCaptchaChallengeRequestBody
>;

export const PuzzleEventSchema = object({
	x: number(),
	y: number(),
	t: number(),
});

export type PuzzleEvent = zInfer<typeof PuzzleEventSchema>;

export const SubmitPuzzleCaptchaSolutionBody = object({
	[ApiParams.challenge]: PowChallengeIdSchema,
	[ApiParams.finalX]: number(),
	[ApiParams.finalY]: number(),
	[ApiParams.puzzleEvents]: boundedArray(
		PuzzleEventSchema,
		REQUEST_ARRAY_LIMITS.puzzleEvents,
	),
	[ApiParams.signature]: object({
		[ApiParams.user]: object({
			[ApiParams.timestamp]: boundedString(INPUT_LIMITS.ID),
		}),
		[ApiParams.provider]: object({
			[ApiParams.challenge]: boundedString(INPUT_LIMITS.TOKEN),
		}),
	}),
	[ApiParams.user]: boundedString(INPUT_LIMITS.ID),
	[ApiParams.dapp]: boundedString(INPUT_LIMITS.ID),
	[ApiParams.behavioralData]: boundedString(
		INPUT_LIMITS.BEHAVIOURAL_DATA,
	).optional(),
	[ApiParams.salt]: boundedString(INPUT_LIMITS.ID).optional(),
	[ApiParams.simdReadings]: boundedString(INPUT_LIMITS.TOKEN).optional(),
	[ApiParams.clientMetaData]: ClientMetaDataSchema.optional(),
});

export type SubmitPuzzleCaptchaSolutionBodyType = input<
	typeof SubmitPuzzleCaptchaSolutionBody
>;

export type SubmitPuzzleCaptchaSolutionBodyTypeOutput = output<
	typeof SubmitPuzzleCaptchaSolutionBody
>;

export const ServerPuzzleCaptchaVerifyRequestBody = object({
	[ApiParams.token]: BoundedProcaptchaTokenSpec,
	[ApiParams.dappSignature]: boundedString(INPUT_LIMITS.TOKEN),
	[ApiParams.ip]: boundedString(INPUT_LIMITS.ID).optional(),
	[ApiParams.email]: boundedString(INPUT_LIMITS.EMAIL).email().optional(),
	// See `VerifySolutionBody.clientSessionId`.
	[ApiParams.clientSessionId]: boundedString(INPUT_LIMITS.ID).optional(),
});

export type ServerPuzzleCaptchaVerifyRequestBodyType = zInfer<
	typeof ServerPuzzleCaptchaVerifyRequestBody
>;

export type ServerPuzzleCaptchaVerifyRequestBodyOutput = output<
	typeof ServerPuzzleCaptchaVerifyRequestBody
>;

/** `t` is milliseconds since the challenge was issued. */
export const AudioEventSchema = object({
	kind: union([
		literal("play"),
		literal("pause"),
		literal("replay"),
		literal("key"),
	]),
	t: number(),
});

export type AudioEvent = zInfer<typeof AudioEventSchema>;

// The longest answer the settings allow is 8 digits; the margin absorbs
// separators and whitespace the grader strips.
const MAX_AUDIO_ANSWER_LENGTH = 32;

export const SubmitAudioCaptchaSolutionBody = object({
	[ApiParams.challenge]: PowChallengeIdSchema,
	[ApiParams.answer]: string().max(MAX_AUDIO_ANSWER_LENGTH),
	[ApiParams.replays]: number().int().min(0).max(1000).optional(),
	[ApiParams.audioEvents]: boundedArray(
		AudioEventSchema,
		REQUEST_ARRAY_LIMITS.audioEvents,
	).optional(),
	[ApiParams.signature]: object({
		[ApiParams.user]: object({
			[ApiParams.timestamp]: boundedString(INPUT_LIMITS.ID),
		}),
		[ApiParams.provider]: object({
			[ApiParams.challenge]: boundedString(INPUT_LIMITS.TOKEN),
		}),
	}),
	[ApiParams.user]: boundedString(INPUT_LIMITS.ID),
	[ApiParams.dapp]: boundedString(INPUT_LIMITS.ID),
	[ApiParams.behavioralData]: boundedString(
		INPUT_LIMITS.BEHAVIOURAL_DATA,
	).optional(),
	[ApiParams.salt]: boundedString(INPUT_LIMITS.ID).optional(),
	[ApiParams.simdReadings]: boundedString(INPUT_LIMITS.TOKEN).optional(),
	[ApiParams.clientMetaData]: ClientMetaDataSchema.optional(),
});

/**
 * Grading needs exactly one click per target, so this only has to clear the
 * largest possible target count; it stops a client submitting a grid of
 * points for the hit test to search.
 */
export const MAX_ICON_CLICKS = 10;

export const GetIconOrderCaptchaChallengeRequestBody =
	GetPuzzleCaptchaChallengeRequestBody;

export type GetIconOrderCaptchaChallengeRequestBodyType =
	GetPuzzleCaptchaChallengeRequestBodyType;

export type GetIconOrderCaptchaChallengeRequestBodyTypeOutput =
	GetPuzzleCaptchaChallengeRequestBodyTypeOutput;

export const IconOrderEventSchema = PuzzleEventSchema;

export type IconOrderEvent = PuzzleEvent;

/** One click in background pixels; its index in `clicks` is its order. */
export const IconClickSchema = object({
	x: number(),
	y: number(),
});

export type IconClick = zInfer<typeof IconClickSchema>;

export const SubmitIconOrderCaptchaSolutionBody = object({
	[ApiParams.challenge]: PowChallengeIdSchema,
	[ApiParams.clicks]: boundedArray(IconClickSchema, MAX_ICON_CLICKS),
	[ApiParams.iconOrderEvents]: boundedArray(
		IconOrderEventSchema,
		REQUEST_ARRAY_LIMITS.iconOrderEvents,
	),
	[ApiParams.signature]: object({
		[ApiParams.user]: object({
			[ApiParams.timestamp]: boundedString(INPUT_LIMITS.ID),
		}),
		[ApiParams.provider]: object({
			[ApiParams.challenge]: boundedString(INPUT_LIMITS.TOKEN),
		}),
	}),
	[ApiParams.user]: boundedString(INPUT_LIMITS.ID),
	[ApiParams.dapp]: boundedString(INPUT_LIMITS.ID),
	[ApiParams.behavioralData]: boundedString(
		INPUT_LIMITS.BEHAVIOURAL_DATA,
	).optional(),
	[ApiParams.salt]: boundedString(INPUT_LIMITS.ID).optional(),
	[ApiParams.simdReadings]: boundedString(INPUT_LIMITS.TOKEN).optional(),
	[ApiParams.clientMetaData]: ClientMetaDataSchema.optional(),
});

export type SubmitIconOrderCaptchaSolutionBodyType = input<
	typeof SubmitIconOrderCaptchaSolutionBody
>;

export type SubmitIconOrderCaptchaSolutionBodyTypeOutput = output<
	typeof SubmitIconOrderCaptchaSolutionBody
>;

export const ServerIconOrderCaptchaVerifyRequestBody =
	ServerPuzzleCaptchaVerifyRequestBody;

export type ServerIconOrderCaptchaVerifyRequestBodyType =
	ServerPuzzleCaptchaVerifyRequestBodyType;

export type ServerIconOrderCaptchaVerifyRequestBodyOutput =
	ServerPuzzleCaptchaVerifyRequestBodyOutput;

export const VerifyPowCaptchaSolutionBody = object({
	[ApiParams.siteKey]: boundedString(INPUT_LIMITS.ID),
});

export const RegisterSitekeyBody = object({
	[ApiParams.siteKey]: boundedString(INPUT_LIMITS.ID),
	[ApiParams.tier]: nativeEnum(Tier),
	[ApiParams.settings]: ClientSettingsSchema.optional(),
});

export const RegisterSitekeysBody = array(
	object({
		[ApiParams.siteKey]: boundedString(INPUT_LIMITS.ID),
		[ApiParams.tier]: nativeEnum(Tier),
		[ApiParams.settings]: ClientSettingsSchema.optional(),
	}),
);

export const RemoveSitekeyBody = object({
	[ApiParams.siteKey]: boundedString(INPUT_LIMITS.ID),
});

export const RemoveSitekeysBody = array(
	object({
		[ApiParams.siteKey]: boundedString(INPUT_LIMITS.ID),
	}),
);

const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;

const JavaScriptMachineSource = safeText(INPUT_LIMITS.DECISION_MACHINE_SOURCE);

const WasmMachineSource = string()
	.min(1)
	.max(INPUT_LIMITS.WASM_MODULE)
	.regex(BASE64, "must be base64");

export const UpdateDecisionMachineBody = object({
	[ApiParams.decisionMachineScope]: nativeEnum(DecisionMachineScope),
	[ApiParams.decisionMachineRuntime]: nativeEnum(DecisionMachineRuntime),
	// A `wasm` machine's source is its module, base64-encoded.
	[ApiParams.decisionMachineSource]: string(),
	[ApiParams.decisionMachineLanguage]: nativeEnum(
		DecisionMachineLanguage,
	).optional(),
	[ApiParams.decisionMachineName]: safeLine(INPUT_LIMITS.NAME).optional(),
	[ApiParams.decisionMachineVersion]: boundedString(INPUT_LIMITS.ID).optional(),
	[ApiParams.decisionMachineCaptchaType]: ChallengeCaptchaTypeSchema.optional(),
	[ApiParams.decisionMachineKind]: nativeEnum(DecisionMachineKind).optional(),
	[ApiParams.dapp]: boundedString(INPUT_LIMITS.ID).optional(),
}).superRefine((body, ctx) => {
	const schema =
		body[ApiParams.decisionMachineRuntime] === DecisionMachineRuntime.Wasm
			? WasmMachineSource
			: JavaScriptMachineSource;
	const parsed = schema.safeParse(body[ApiParams.decisionMachineSource]);
	if (parsed.success) return;
	for (const issue of parsed.error.issues) {
		ctx.addIssue({
			...issue,
			path: [ApiParams.decisionMachineSource, ...issue.path],
		});
	}
});

export const GetDecisionMachineBody = object({
	id: boundedString(INPUT_LIMITS.ID),
});

export const GetAllDecisionMachinesBody = object({});

export const RemoveDecisionMachineBody = object({
	id: boundedString(INPUT_LIMITS.ID),
});

export const RemoveAllDecisionMachinesBody = object({});

export const ClearAllCountersBody = object({
	[ApiParams.dapp]: boundedString(INPUT_LIMITS.ID).optional(),
});

export type ClearAllCountersBodyType = z.infer<typeof ClearAllCountersBody>;

export const ClearAllCountersResponse = object({
	success: boolean(),
	deletedCount: number(),
	scope: string(),
});

export type ClearAllCountersResponseType = z.infer<
	typeof ClearAllCountersResponse
>;

export const DecisionMachineSummarySchema = object({
	_id: string(),
	scope: nativeEnum(DecisionMachineScope),
	dappAccount: string().nullish(),
	kind: nativeEnum(DecisionMachineKind).nullish(),
	runtime: nativeEnum(DecisionMachineRuntime),
	language: nativeEnum(DecisionMachineLanguage).nullish(),
	name: string().nullish(),
	version: string().nullish(),
	captchaType: ChallengeCaptchaTypeSchema.nullish(),
	createdAt: string(),
	updatedAt: string(),
});

export type DecisionMachineSummary = z.infer<
	typeof DecisionMachineSummarySchema
>;

// Includes the full compiled `source` for every artifact so operators can
// audit exactly which code is live on a provider in a single call, without
// a follow-up get-by-id per machine.
export const GetAllDecisionMachinesResponse = array(
	DecisionMachineSummarySchema.extend({
		source: string(),
	}),
);

export type GetAllDecisionMachinesResponseType = z.infer<
	typeof GetAllDecisionMachinesResponse
>;

export const GetDecisionMachineResponse = DecisionMachineSummarySchema.extend({
	source: string(),
});

export type GetDecisionMachineResponseType = z.infer<
	typeof GetDecisionMachineResponse
>;

export const RemoveDecisionMachineResponse = object({
	success: boolean(),
	deletedId: string(),
});

export type RemoveDecisionMachineResponseType = z.infer<
	typeof RemoveDecisionMachineResponse
>;

export const RemoveAllDecisionMachinesResponse = object({
	success: boolean(),
	deletedCount: number(),
});

export type RemoveAllDecisionMachinesResponseType = z.infer<
	typeof RemoveAllDecisionMachinesResponse
>;

export const UpdateDecisionMachineModuleBody = object({
	name: safeLine(INPUT_LIMITS.NAME).min(1),
	version: boundedString(INPUT_LIMITS.ID).min(1),
	wasm: string()
		.min(1)
		.max(INPUT_LIMITS.WASM_MODULE)
		.regex(BASE64, "must be base64"),
});

export type UpdateDecisionMachineModuleBodyType = z.infer<
	typeof UpdateDecisionMachineModuleBody
>;

export const GetAllDecisionMachineModulesBody = object({});

export const RemoveDecisionMachineModuleBody = object({
	name: safeLine(INPUT_LIMITS.NAME).min(1),
});

export const DecisionMachineModuleSummarySchema = object({
	name: string(),
	version: string(),
	sha256: string(),
	bytes: number(),
	createdAt: string(),
	updatedAt: string(),
});

export type DecisionMachineModuleSummary = z.infer<
	typeof DecisionMachineModuleSummarySchema
>;

export const UpdateDecisionMachineModuleResponse =
	DecisionMachineModuleSummarySchema.omit({ createdAt: true });

export type UpdateDecisionMachineModuleResponseType = z.infer<
	typeof UpdateDecisionMachineModuleResponse
>;

export const GetAllDecisionMachineModulesResponse = array(
	DecisionMachineModuleSummarySchema,
);

export const RemoveDecisionMachineModuleResponse = object({
	success: boolean(),
	name: string(),
});

export const ToggleMaintenanceModeBody = object({
	[ApiParams.enabled]: boolean(),
	// Scopes the toggle to specific site keys instead of the whole node. Absent
	// means the node-wide flag, which is what the deploy path uses. Scoped
	// maintenance mode exists so one customer can be taken out of scoring
	// without forcing a pass for everybody else on the node.
	[ApiParams.siteKeys]: array(string()).optional(),
});

export type ToggleMaintenanceModeBodyOutput = output<
	typeof ToggleMaintenanceModeBody
>;

// Diagnostic-only. Reads a single session record from both the Mongo
// authoritative store and the Redis cache and returns both views so
// consumers (currently the cypress consistency suite) can assert that
// captchaType / bundleId / originSessionId / deleted etc. agree between
// stores at each stage of a captcha flow.
export const GetSessionBody = object({
	sessionId: boundedString(INPUT_LIMITS.ID),
});
export type GetSessionBodyOutput = output<typeof GetSessionBody>;

export interface GetSessionResponse extends ApiResponse {
	mongo: Record<string, unknown> | null;
	redis: Record<string, unknown> | null;
}

export type UpdateDecisionMachineBodyTypeOutput = output<
	typeof UpdateDecisionMachineBody
>;

export type RegisterSitekeyBodyTypeOutput = output<typeof RegisterSitekeyBody>;

export type RegisterSitekeysBodyTypeOutput = output<
	typeof RegisterSitekeysBody
>;

export type RemoveSitekeyBodyTypeOutput = output<typeof RemoveSitekeyBody>;

export type RemoveSitekeysBodyTypeOutput = output<typeof RemoveSitekeysBody>;

export const ProsopoCaptchaCountConfigSchema = object({
	solved: object({
		count: number().positive(),
	})
		.optional()
		.default({ count: DEFAULT_SOLVED_COUNT }),
	unsolved: object({
		count: number().nonnegative(),
	})
		.optional()
		.default({ count: DEFAULT_UNSOLVED_COUNT }),
});

export type ProsopoCaptchaCountConfigSchemaInput = input<
	typeof ProsopoCaptchaCountConfigSchema
>;

export type ProsopoCaptchaCountConfigSchemaOutput = output<
	typeof ProsopoCaptchaCountConfigSchema
>;

export enum BlockRuleType {
	ipAddress = "ipAddress",
	userAccount = "userAccount",
}

const BlockRuleTypeSpec = nativeEnum(BlockRuleType);

export const BlockRuleSpec = object({
	global: boolean(),
	hardBlock: boolean(),
	type: BlockRuleTypeSpec,
	dappAccount: string().optional(),
	captchaConfig: ProsopoCaptchaCountConfigSchema.optional(),
});

export type BlockRule = zInfer<typeof BlockRuleSpec>;

export const DappDomainRequestBody = object({
	[ApiParams.dapp]: string(),
});
