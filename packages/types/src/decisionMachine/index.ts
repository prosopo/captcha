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

import { z } from "zod";
import type { AccountSighting, IPInfoResponse } from "../api/ipapi.js";
import {
	type ChallengeCaptchaType,
	ChallengeCaptchaTypeSchema,
	type ConcreteCaptchaType,
	ConcreteCaptchaTypeSchema,
} from "../client/captchaType/captchaType.js";
import {
	type DetectionRuleActions,
	type IIconOrderSettings,
	type IPuzzleSettings,
	type ITrafficCategoryPolicy,
	IconOrderSettingsSchema,
	PuzzleSettingsSchema,
	iconOrderToleranceFieldSchema,
	puzzleToleranceFieldSchema,
} from "../client/settings.js";
import type { Tier } from "../client/user.js";
import type { ModeEnum } from "../config/mode.js";
import type { InputBatch } from "../procaptcha/inputBatch.js";
import type {
	AudioEvent,
	IconClick,
	IconOrderEvent,
	PuzzleEvent,
	RequestHeaders,
} from "../provider/api.js";
import type {
	FingerprintSummaryStored,
	ScoreComponents,
} from "../provider/database.js";
import type { DetectorData, SimdReadings } from "../provider/detection.js";
import type { MatchedAccessRule } from "../provider/matchedAccessRule.js";
import type { FrictionlessReason } from "../provider/reasons.js";
import type { WebRtcSignal } from "../provider/webrtc.js";

export type EnrichedDnsEvent = {
	peerIp?: string;
	resolverIp?: string;
	pathValid?: boolean;
	peerIpInfo?: IPInfoResponse;
	resolverIpInfo?: IPInfoResponse;
};

export enum DecisionMachineRuntime {
	Node = "node",
	Wasm = "wasm",
}

/**
 * Listed beside the runtimes in a provider's public details when it passes
 * every routing machine call its clock and a random draw (`now` and `random`
 * on the input). A wasm machine has neither of its own.
 */
export const DECISION_MACHINE_HOST_READINGS = "wasm-host-readings";

export enum DecisionMachineKind {
	Routing = "routing",
	Decision = "decision",
}

/**
 * Decision machine scope defines the specificity level of an artifact.
 * Only ONE artifact is selected per request based on scope priority.
 *
 * Current scopes (priority order):
 * - Dapp: Custom decision machine for a specific dapp (highest priority)
 * - Global: Default decision machine applied to all dapps (fallback)
 *
 * Future extensibility: Additional scopes can be added for device type
 * (mobile/desktop/app), geographic region, user tier, etc. New scopes
 * would be evaluated in priority order to maintain single-artifact execution.
 */
export enum DecisionMachineScope {
	Global = "global",
	Dapp = "dapp",
}

export enum DecisionMachineLanguage {
	JavaScript = "js",
	TypeScript = "ts",
}

export enum DecisionMachineDecision {
	Allow = "allow",
	Deny = "deny",
}

export type DecisionMachineBehavioralDataPacked = {
	c1: unknown[];
	c2: unknown[];
	c3: unknown[];
	c4?: unknown[];
	d: string;
};

/**
 * The site's per-category `settings.trafficFilter` policies, projected down to
 * just the egress categories (the filter's thresholds and name lists are left
 * behind). Derived server-side by `deriveTrafficPolicies` and surfaced to
 * routing / decision machines.
 *
 * Two distinct jobs:
 *
 * 1. **Consent gate.** A rule that reasons about middleboxes must know whether
 *    the operator actually rejects that egress class. A VPN concentrator
 *    legitimately terminates the client's TCP handshake, so on a site that
 *    welcomes VPN users the observed stack says nothing and the check must not
 *    run. `action === "block"` is the only value that counts as "not opted in".
 *
 * 2. **Policy inheritance.** A machine that classifies a connection as, say,
 *    a VPN the IP-intel feed missed should act exactly as the operator
 *    configured for VPNs — deny when they block, serve their nominated captcha
 *    when they challenge — rather than invent its own escalation.
 *
 * An absent key means the operator left that category unconfigured. A missing
 * bag entirely (no trafficFilter, or a provider that pre-dates the field) means
 * nothing is configured, so machines must fall through to no extra friction.
 *
 * NB `puzzleTolerance` / `puzzle` render overrides on a challenge policy are
 * not expressible in `RoutingMachineOutput`, so a machine inheriting a
 * challenge policy can honour `captchaType`, `powDifficulty` and
 * `solvedImagesCount` only.
 */
export type TrafficCategoryPolicies = {
	vpn?: ITrafficCategoryPolicy;
	proxy?: ITrafficCategoryPolicy;
	tor?: ITrafficCategoryPolicy;
	datacenter?: ITrafficCategoryPolicy;
	abuser?: ITrafficCategoryPolicy;
	mobile?: ITrafficCategoryPolicy;
	satellite?: ITrafficCategoryPolicy;
	crawler?: ITrafficCategoryPolicy;
};

export type DecisionMachineInput = {
	phase?: "verify";
	userAccount: string;
	dappAccount: string;
	captchaResult: "passed" | "failed";
	headers: Record<string, string | string[] | undefined>;
	captchaType?: ChallengeCaptchaType;
	behavioralDataPacked?: DecisionMachineBehavioralDataPacked;
	/** The solve's input as one batch, when the widget sent one. */
	input?: InputBatch;
	deviceCapability?: string;
	countryCode?: string;
	// Full ipinfo payload. `countryCode` is kept as a separate top-level
	// field for backwards compatibility with existing decision machines, but
	// rules that need isDatacenter / isVPN / asnNumber / isAbuser etc. should
	// read from `ipInfo` (set to the same payload stored on the captcha
	// challenge record). Undefined for invalid lookups.
	ipInfo?: IPInfoResponse;
	dnsEvent?: EnrichedDnsEvent;
	// Whether this provider's DNS sidecar delivered an authenticated event
	// batch recently (see provider tasks/dnsEvent/dnsSidecarHealth.ts). Set by
	// DecisionMachineRunner.decide(). A rule that denies on a missing
	// `dnsEvent` must require this to be `true`: when the sidecar is broken no
	// session has a dnsEvent, so denying would block every real user.
	// Undefined on providers that predate the field.
	dnsSidecarHealthy?: boolean;
	// Session-derived fields forwarded from the Session record loaded at
	// the verify path. Undefined when no frictionless session preceded.
	score?: number;
	threshold?: number;
	scoreComponents?: ScoreComponents;
	decryptedHeadHash?: string;
	userSitekeyIpHash?: string;
	simdReadings?: SimdReadings;
	frictionlessReason?: FrictionlessReason;
	ruleType?: string[];
	webView?: boolean;
	iFrame?: boolean;
	// Page URLs the widget was rendered on, read back from the Session
	// record (origin + path only; query string, fragment and any embedded
	// credentials stripped — see sanitisePageUrl). `currentUrl` is the
	// top-frame URL; `iframeUrl` is the widget's own frame URL and is
	// undefined when the widget IS the top frame. Undefined when the client
	// omitted the field or the session pre-dates it.
	//
	// Both are client-reported and are NOT cross-checked against the request
	// Origin / Referer, so a rule must not grant an exemption on them alone.
	currentUrl?: string;
	iframeUrl?: string;
	// Checkbox click + shape clicks embedded in the solution salt. For pow
	// and puzzle this is `[[[checkboxX, checkboxY]]]` (single click); for
	// image the outer array has one entry per tile with the first tile's
	// inner array prefixed by the checkbox click. Missing when the client
	// omitted the salt, produced an invalid one, or the record pre-dates
	// coord capture.
	coords?: [number, number][][];
	// Puzzle-only: per-event trail of the drag from origin to target,
	// captured client-side and persisted on the puzzle captcha record.
	// Always undefined on pow / image / audio inputs.
	puzzleEvents?: PuzzleEvent[];
	// Puzzle-only: where the piece started and where the notch was cut, in
	// the 300x200 puzzle frame, and how close a drop must land to pass — the
	// same values the provider checks the drop against. Machines run on the
	// provider, so the answer never reaches a client. Undefined on every other
	// captcha type.
	puzzleOrigin?: { x: number; y: number };
	puzzleTarget?: { x: number; y: number };
	puzzleTolerance?: number;
	// Audio-only: playback and typing events, persisted on the audio record.
	audioEvents?: AudioEvent[];
	// Audio-only: how many times the clip was played before submitting.
	audioReplays?: number;
	// Icon-order-only equivalent of `puzzleEvents`.
	iconOrderEvents?: IconOrderEvent[];
	// Icon-order-only: the clicks the user submitted, in order.
	iconOrderClicks?: IconClick[];
	// Raw per-connection TCP-handshake signals persisted on the Session
	// at frictionless entry (see rawTlsSignalsMiddleware). Surfaced here
	// so verify-time decide rules can gate on the raw TCP fingerprint
	// alongside the existing ipInfo field. Undefined on sessions
	// captured before tcp-probe deploy or served through an ingress
	// without the sidecar.
	synNs?: number;
	synackNs?: number;
	ackNs?: number;
	observedTtl?: number;
	tcpMss?: number;
	tcpWscale?: number;
	tcpWindow?: number;
	// Whole-SYN fields from the 104-byte probe record. `tcpOptsKinds` is the
	// option-kind list in wire order ([2, 4, 8, 1, 3] on an ordinary Linux
	// SYN), which replaces the lossy packed `tcpOptsOrder`.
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
	// Superseded by tcpOptsPresent / tcpOptsKinds. Rules already reading
	// these keep working on historical sessions; on sessions served by a
	// rolled-out chaddy they are undefined.
	tcpOptsFlags?: number;
	tcpOptsOrder?: number;
	// See Session.tlsHandshakeRttUs.
	tlsHandshakeRttUs?: number;
	// How the browser's WebRTC STUN traffic compared with its HTTP address, as
	// stored on the frictionless session. A `mismatch` means the UDP left by a
	// different network than the HTTP, as when only the browser's HTTP goes
	// through a proxy. Undefined when the widget sent no report or the
	// provider has no stun-probe.
	webrtc?: WebRtcSignal;
	// The site's per-category traffic-filter policies. Gates the
	// egress-sensitive TCP-stack rules and supplies the action they inherit —
	// see TrafficCategoryPolicies.
	trafficPolicies?: TrafficCategoryPolicies;
	// The site's `siteProfile` client setting.
	siteProfile?: Record<string, unknown>;
	// The site's `detectionRuleActions` client setting.
	detectionRuleActions?: DetectionRuleActions;
	// The Web Bot Auth signer verified when the session was issued. Set only
	// when the signature checked out against the signer's published keys, so
	// unlike `headers["signature-agent"]` a rule may trust it.
	webBotAuthAgent?: string;
	// The access rule that routed the session, when one did. A Restrict rule
	// whose condition is this session's `webBotAuthAgent` is the site asking
	// for that agent to be challenged rather than blocked.
	matchedRule?: MatchedAccessRule;
	// Everything the detector reported for the session this verify belongs
	// to, as persisted on the Session record. Keys are whatever the detector
	// chose to emit: nothing in this repo declares them, and a rule may read
	// a key that no release of `types` or `provider` has ever heard of.
	// Undefined when no frictionless session preceded, or when the detector
	// reported nothing.
	d?: DetectorData;
	// The usage counters the machine declared in `requiredDecideCounters()`, keyed
	// by `encodeCounterKey`, as routing machines get them. Undefined when the
	// machine declared none or the counters could not be read, which a rule
	// must not read as zero.
	counters?: Record<string, number>;
	// The reputation DB's sighting of this user account on this site, when the
	// machine's `requiresAccountSighting()` returns true. Undefined when it did
	// not ask, or the DB does not know the account or cannot be reached.
	accountSighting?: AccountSighting;
};

/** What a decision machine asks the provider to read into its input. */
export interface DecisionMachineRequirements {
	counters: CounterSpec[];
	accountSighting: boolean;
}

export type DecisionMachineOutput = {
	decision: DecisionMachineDecision;
	reason?: string;
	score?: number;
	tags?: string[];
	// Ids of rules that matched while the site had them on `shadow`.
	shadowRules?: string[];
};

/** @deprecated Use `ChallengeCaptchaType`. */
export type DecisionMachineCaptchaType = ChallengeCaptchaType;

// This is the API configuration type (used for uploads/API calls)
// The database storage type is DecisionMachineArtifact in provider/database.ts
export type DecisionMachineConfig = {
	runtime: DecisionMachineRuntime;
	source: string;
	language?: DecisionMachineLanguage;
	name?: string;
	version?: string;
	createdAt: string;
	captchaType?: DecisionMachineCaptchaType;
};

export const DecisionMachineOutputSchema = z.object({
	decision: z.nativeEnum(DecisionMachineDecision),
	reason: z.string().optional(),
	score: z.number().optional(),
	tags: z.array(z.string()).optional(),
	shadowRules: z.array(z.string().max(128)).max(64).optional(),
});

export const DecisionMachineConfigSchema = z.object({
	runtime: z.nativeEnum(DecisionMachineRuntime),
	source: z.string(),
	language: z.nativeEnum(DecisionMachineLanguage).optional(),
	name: z.string().optional(),
	version: z.string().optional(),
	createdAt: z.string(),
	captchaType: ChallengeCaptchaTypeSchema.optional(),
});

/**
 * Routing decision machines: select the concrete captcha type for a frictionless
 * request based on baseline (from the ladder), pre-derived platform flags, and
 * per-sitekey Redis usage counters. Failure modes (missing machine, throw,
 * timeout, invalid output) fall back to the baseline.
 */

export const COUNTER_WINDOWS = ["1m", "10m", "1h", "3h", "6h", "24h"] as const;
export type CounterWindow = (typeof COUNTER_WINDOWS)[number];

export const COUNTER_WINDOW_SECONDS: Record<CounterWindow, number> = {
	"1m": 60,
	"10m": 600,
	"1h": 3600,
	"3h": 10800,
	"6h": 21600,
	"24h": 86400,
};

// `farMiss` counts wrong answers that land nowhere near the right one, such as
// a puzzle piece dropped well away from its slot.
export const COUNTER_KINDS = ["served", "solved", "farMiss"] as const;
export type CounterKind = (typeof COUNTER_KINDS)[number];

/**
 * `deviceBucket` is the `bucketId` disclosed by a verified proof of
 * fingerprint. Counting on it answers "how much traffic has this kind of
 * device produced", which no per-request field can: one bucketId on its own
 * says nothing, and the account address is a different value on every visit
 * from a client that redraws its fingerprint.
 *
 * It resolves only on a request that disclosed one. A spec naming it on a
 * request that did not is skipped, so the counter reads as absent rather than
 * as zero traffic.
 */
export const COUNTER_DIMENSIONS = [
	"ip",
	"userAccount",
	"peerIp",
	"deviceBucket",
] as const;
export type CounterDimension = (typeof COUNTER_DIMENSIONS)[number];

export const COUNTER_CAPTCHA_ANY = "any" as const;
export type CounterCaptchaType =
	| ChallengeCaptchaType
	| typeof COUNTER_CAPTCHA_ANY;

export interface CounterSpec {
	kind: CounterKind;
	captchaType: CounterCaptchaType;
	dimension: CounterDimension;
	window: CounterWindow;
}

export const CounterSpecSchema = z.object({
	kind: z.enum(COUNTER_KINDS),
	captchaType: z.union([
		ChallengeCaptchaTypeSchema,
		z.literal(COUNTER_CAPTCHA_ANY),
	]),
	dimension: z.enum(COUNTER_DIMENSIONS),
	window: z.enum(COUNTER_WINDOWS),
});

export const encodeCounterKey = (
	dappAccount: string,
	spec: CounterSpec,
	value: string,
): string =>
	`cnt:${dappAccount}:${spec.kind}:${spec.captchaType}:${spec.dimension}:${value}:${spec.window}`;

export interface RoutingMachineBaseline {
	captchaType: ConcreteCaptchaType;
	solvedImagesCount?: number;
	powDifficulty?: number;
}

export interface RoutingMachinePlatform {
	isApple: boolean;
	isWebView: boolean;
	isMobile: boolean;
}

export interface RoutingMachineRawSignals {
	headers: RequestHeaders;
	userAgent: string;
	ja4?: string;
	behavioralDataPacked?: DecisionMachineBehavioralDataPacked;
	/** The solve's input as one batch, when the widget sent one. */
	input?: InputBatch;
	fingerprintProof?: string;
	// The verified proof above, reduced to the fields a rule can use: the
	// commitment root, the disclosed values, and the device bucket. Present
	// only when the proof verified, so a rule reading it never has to re-check
	// anything. Absent when no proof arrived or it failed verification, which
	// `fingerprintProofValid` reports separately.
	fingerprintSummary?: FingerprintSummaryStored;
	// Decoded per-CPU WASM SIMD fingerprint readings, when the client submitted
	// them with the PoW solution (decrypted and attached to the session, then
	// surfaced here for the post-pow routing machine). Undefined when absent or
	// unsupported on the client.
	simd?: SimdReadings;
	// Server-observed TLS handshake timing deltas forwarded by the chaddy
	// Caddy plugin (X-TLS-TCP-To-Chello-Us / X-TLS-Chello-To-Handshake-Us).
	// Elevated values indicate the client's ClientHello traversed a proxy
	// chain before reaching Caddy. Undefined when the request did not
	// traverse a chaddy-enabled ingress (e.g. dev requests, HTTP/3).
	tcpToChelloUs?: number;
	chelloToHandshakeUs?: number;
	// Raw per-connection TCP-handshake signals forwarded by chaddy from
	// its co-located tcp-probe eBPF sidecar. Wire-observed primitives
	// (RFC-793 / RFC-9293) captured off the WAN NIC before caddy sees the
	// TLS bytes. All optional — a request that came in through an ingress
	// without a running tcp-probe pipeline has all fields undefined.
	//
	// Fields decoded from the sidecar's `X-TLS-*` headers by
	// `rawTlsSignalsMiddleware`. See @prosopo/types Session for full
	// per-field semantics (kernel monotonic ns for the syn/synack/ack
	// timestamps, TTL byte for observedTtl, MSS / window-scale / options
	// bitfield / packed options order / window from the client's SYN).
	synNs?: number;
	synackNs?: number;
	ackNs?: number;
	observedTtl?: number;
	tcpMss?: number;
	tcpWscale?: number;
	tcpWindow?: number;
	// Whole-SYN fields from the 104-byte probe record. `tcpOptsKinds` is the
	// option-kind list in wire order ([2, 4, 8, 1, 3] on an ordinary Linux
	// SYN), which replaces the lossy packed `tcpOptsOrder`.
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
	// Superseded by tcpOptsPresent / tcpOptsKinds. Rules already reading
	// these keep working on historical sessions; on sessions served by a
	// rolled-out chaddy they are undefined.
	tcpOptsFlags?: number;
	tcpOptsOrder?: number;
	// See Session.tlsHandshakeRttUs.
	tlsHandshakeRttUs?: number;
	// How the browser's WebRTC STUN traffic compared with its HTTP address, as
	// stored on the frictionless session. A `mismatch` means the UDP left by a
	// different network than the HTTP, as when only the browser's HTTP goes
	// through a proxy. Undefined when the widget sent no report or the
	// provider has no stun-probe.
	webrtc?: WebRtcSignal;
	// IP metadata as looked up by `ipInfoMiddleware` from the provider's
	// ipapi/isp mirror at request time. Undefined when the lookup failed
	// or the middleware wasn't reached (dev requests bypassing the
	// standard chain). Undefined-check any field before use — an IPInfo
	// with `isValid:false` means the lookup errored and no threat
	// indicators are populated.
	//
	// Route-time surfacing of `ipInfo` complements the existing
	// decide-kind `input.ipInfo`: decide loads the persisted ipapi
	// payload from the Session record at verify time, route now carries
	// the live per-request lookup so a routing machine can reason on
	// asn / isProxy / isMobile / isDatacenter at the frictionless entry
	// (e.g. escalate iPhone-UA + isProxy:true to puzzle).
	ipInfo?: IPInfoResponse;
	// Full page URL the widget was rendered on (origin + path only; query
	// string, fragment and any embedded credentials are stripped client- and
	// server-side). Available on the `route` phase from the freshly decrypted
	// frictionless payload, and on the `postPow` phase from the persisted
	// Session record. Undefined when the client omitted it or the session
	// pre-dates the field.
	//
	// When the widget is embedded, `currentUrl` is the top-frame URL and
	// `iframeUrl` is the widget's own frame URL. `iframeUrl` is undefined
	// when the widget IS the top frame (nothing to distinguish) or when the
	// client / persisted session pre-dates the field.
	currentUrl?: string;
	iframeUrl?: string;
	// The site's per-category traffic-filter policies. Gates the
	// egress-sensitive middlebox route rules and supplies the challenge
	// policy they inherit — see TrafficCategoryPolicies.
	trafficPolicies?: TrafficCategoryPolicies;
	// The site's `detectionRuleActions` client setting. `route` only.
	detectionRuleActions?: DetectionRuleActions;
	// Widget mode the request came in. On `route` it is this request's; on
	// `postPow` it is the one persisted on the originating Session, undefined
	// when the session pre-dates the field.
	mode?: ModeEnum;
	// The widget mode the site's settings say it renders. `route` only.
	siteMode?: ModeEnum;
	// True when the PoW salt carried click coords and every pair was (0,0).
	// The widget reports (0,0) for a keyboard activation as well as for the
	// frictionless auto-start. `postPow` only.
	coordsAllZero?: boolean;
	// Canonical indices of the detectors that fired on the frictionless
	// payload, as persisted in `scoreComponents.triggeredDetectors`. On
	// `postPow` and the dedup replay they come from the originating Session.
	// Undefined when none fired or the payload could not be read.
	triggeredDetectors?: number[];
	// `postIconOrder` only: the solve being judged. The pointer trail over the
	// challenge canvas and the clicks, both in canvas pixels, and the device
	// class the widget reported with its behavioural data.
	iconOrderEvents?: IconOrderEvent[];
	iconOrderClicks?: IconClick[];
	deviceCapability?: string;
	// Every post-solve phase: the solve's click coordinates, in the shape
	// `DecisionMachineInput.coords` documents.
	coords?: [number, number][][];
	// Post-solve phases: whether the widget was embedded in a frame, from the
	// originating Session.
	iFrame?: boolean;
	// The site's `siteProfile` client setting.
	siteProfile?: Record<string, unknown>;
	// `postPuzzle` only: the drag trail, and where the piece started and the
	// notch was cut. Same values as the `DecisionMachineInput` fields.
	puzzleEvents?: PuzzleEvent[];
	puzzleOrigin?: { x: number; y: number };
	puzzleTarget?: { x: number; y: number };
	// `postAudio` only: playback and typing events, and how many times the
	// clip was played.
	audioEvents?: AudioEvent[];
	audioReplays?: number;
}

// Each `post*` phase runs after a correct solve of that challenge, and may
// escalate the user to another one. Audio is judged on the session's visual
// type as its baseline, since an audio clip is served against that session.
export type RoutingMachinePhase =
	| "route"
	| "postPow"
	| "postImage"
	| "postPuzzle"
	| "postIconOrder"
	| "postAudio";

export interface RoutingMachineInputBase {
	phase: RoutingMachinePhase;
	dappAccount: string;
	userAccount: string;
	// The tier of the account that owns `dappAccount`. Undefined when the
	// provider has no client record for it.
	tier?: Tier;
	ip: string;
	countryCode?: string;
	baseline: RoutingMachineBaseline;
	score: number;
	platform: RoutingMachinePlatform;
	raw: RoutingMachineRawSignals;
	// Everything the detector reported. Same bag, same key names and the same
	// "nothing here declares them" contract as `DecisionMachineInput.d`, so a
	// rule reads `input.d.<key>` identically in either machine kind.
	//
	// On the `route` phase this is the bag freshly decoded from the payload
	// that arrived with this request; on `postPow` it is the bag persisted on
	// the originating Session. Undefined when the detector reported nothing,
	// or when the payload could not be read.
	d?: DetectorData;
	// Set when this request replaces a challenge the user refreshed: how many
	// refreshes in a row led here, and how long the replaced session had been
	// alive. `route` phase only; undefined on every other request.
	refresh?: RoutingMachineRefresh;
	// The provider's clock (ms since the epoch) and a draw from [0, 1), taken
	// once per call so `requiredCounters` and `route` see the same values.
	now: number;
	random: number;
}

export interface RoutingMachineRefresh {
	count: number;
	afterMs: number;
}

export interface RoutingMachineInput extends RoutingMachineInputBase {
	counters: Record<string, number>;
}

export interface RoutingMachineOutput {
	captchaType: ConcreteCaptchaType;
	solvedImagesCount?: number;
	powDifficulty?: number;
	// Optional selection reason the machine can attach to explain an escalation
	// (e.g. why it chose image over pow). Persisted to `session.reason` by the
	// provider. Free-form string because machines are operator-authored.
	reason?: string;
	// Puzzle-only tunables, with the same override semantics as a
	// trafficFilter `challenge` policy: lower tolerance = stricter accuracy,
	// and `puzzle` carries per-render overrides (decoy count, scale range, …).
	// Both are persisted on the Session and layered in by
	// getPuzzleCaptchaChallenge, because that endpoint re-derives its
	// overrides from the live trafficFilter verdict and a machine-chosen
	// puzzle has no matching verdict to re-derive from.
	// Ignored unless the resolved captchaType is `puzzle`.
	puzzleTolerance?: number;
	puzzle?: IPuzzleSettings;
	// Ignored unless the resolved captchaType is `iconOrder`.
	iconOrderTolerance?: number;
	iconOrder?: IIconOrderSettings;
}

export const RoutingMachineOutputSchema = z.object({
	captchaType: ConcreteCaptchaTypeSchema,
	solvedImagesCount: z.number().int().positive().optional(),
	powDifficulty: z.number().positive().optional(),
	reason: z.string().optional(),
	// Bounded by the same validators the site-wide settings use, so a machine
	// cannot hand the renderer a tolerance or decoy count the portal would
	// reject.
	puzzleTolerance: puzzleToleranceFieldSchema.optional(),
	puzzle: PuzzleSettingsSchema.optional(),
	iconOrderTolerance: iconOrderToleranceFieldSchema.optional(),
	iconOrder: IconOrderSettingsSchema.optional(),
});
