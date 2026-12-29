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
	type RedisWriteQueue,
	mergeSubmitDetectorData,
} from "@prosopo/database";
import type { TranslateFn, TranslationKey } from "@prosopo/locale";
import { type Logger, getLogger } from "@prosopo/logger";
import {
	ApiParams,
	CaptchaType,
	type CompositeIpAddress,
	type EnrichedDnsEvent,
	type IPInfoResponse,
	type ITrafficFilter,
	type KeyringPair,
	type OpenDetectorFormat,
	type ProsopoConfigOutput,
	type RequestHeaders,
	ResultReason,
	type Session,
	type SimdReadingsStage,
	Tier,
	TrafficFilterAction,
	type VerificationResponse,
	isCaptchaTypeFeatureEnabled,
	resolveSiteverifyPolicy,
} from "@prosopo/types";
import type {
	ClientRecord,
	IProviderDatabase,
	IUserDataSlim,
	ProjectedSession,
} from "@prosopo/types-database";
import type { ProviderEnvironment } from "@prosopo/types-env";
import {
	type AccessPolicy,
	AccessPolicyType,
	type AccessRule,
	type AccessRulesStorage,
} from "@prosopo/user-access-policy";
import {
	type GetPrioritisedAccessRuleArgs,
	getPrioritisedAccessRule,
	getRequestUserScope,
	normalizeHeadersForMatching,
} from "../api/blacklistRequestInspector.js";
import {
	getIpAddressFromComposite,
	getUnmappedCompositeIpAddress,
	isSameIpOrigin,
} from "../compositeIpAddress.js";
import {
	isAudioAlternativeAllowed,
	isAudioAlternativeEnabled,
} from "./audioAlternative.js";
import { getDetectorBundlePool } from "./detection/bundlePool.js";
import type { BehavioralDataResult } from "./detection/decodeBehavior.js";
import type { SimdReadingsResult } from "./detection/decodeSimd.js";
import { decode } from "./detection/decoderPool.js";
import { sanitiseDetectorData } from "./detection/getBotScore.js";
import { extraIpInfosFromEnrichedDnsEvent } from "./dnsEvent/enrichDnsEvent.js";
import { checkSpamEmail as checkSpamEmailFn } from "./spam/checkSpamEmail.js";
import {
	type TrafficCheckResult,
	checkTrafficFilter,
} from "./spam/checkTrafficFilter.js";

/**
 * The per-session decryption material for a detector pool bundle: the bundle's
 * own RSA private key (outer transport) plus its inner ChaCha20-Poly1305 config
 * (the anti-`window.crypto` symmetric layer). Every payload a session's detector
 * produces — score, SIMD readings, behavioural data — is encrypted with these,
 * so decryption is a single deterministic attempt, never a key-pool brute force.
 */
export interface PoolBundleDecrypt {
	key: string;
	// Absent on open-format bundles, which carry no inner layer and produce no
	// SIMD or behavioural payloads.
	innerConfig?: string;
	format?: OpenDetectorFormat;
	/**
	 * Opaque per-bundle decode parameter from the bundle's `{id}.json`. Only
	 * meaningful to the decoder, and only alongside the bundle it was built
	 * with. Absent for bundles from a pool built before it existed.
	 */
	payloadLayout?: string;
	/** Second opaque decode parameter, same contract as `payloadLayout`. */
	keyMap?: string;
}

/**
 * Finds a hard block policy from access policies.
 *
 * A hard block is either:
 *   (a) A Block policy with no captchaType (the historical "block all
 *       challenge types" case).
 *   (b) A Block policy with `deferToVerify: true` — request-time
 *       middleware skips these, so verify-time is the only place they
 *       can reject the commitment.
 *   (c) A Restrict policy with `deferToVerify: true` — the frictionless
 *       flow serves the rule's captchaType/solvedImagesCount normally
 *       (imposing the compute burden of the challenge), then verify
 *       marks the commitment disapproved regardless of solve outcome.
 *       Used by PROXY_POOL_TLS_NARROW to force a solving farm to burn
 *       8 image rounds per session while still failing verify — bots
 *       solve at 100% so we can't stop them by demanding correctness,
 *       only by wasting their compute.
 *
 * Policies with captchaType and without `deferToVerify` are pure routing
 * rules — they pick which challenge type to serve, not whether to reject.
 */
const findHardBlockPolicy = (
	accessPolicies: AccessRule[],
): AccessRule | undefined => {
	return accessPolicies.find((policy) => {
		if (policy.deferToVerify === true) {
			return true;
		}
		return policy.type === AccessPolicyType.Block && !policy.captchaType;
	});
};

/** The fields `checkForHardBlock` reads; every captcha record has them. */
export interface HardBlockRecordView {
	dappAccount: string;
	ipAddress: CompositeIpAddress;
	ja4: string;
}

export interface VerificationResponseArgs {
	verified: boolean;
	clientRecord: ClientRecord;
	translateFn: TranslateFn;
	score?: number;
	reason?: string;
	sessionId?: string;
	hostname?: string;
}

export type CaptchaManagerDeps = {
	db: IProviderDatabase;
	pair: KeyringPair;
	config: ProsopoConfigOutput;
	logger?: Logger;
	writeQueue?: RedisWriteQueue | null;
};

/** `dSubmit` merged over `d`; the session itself when nothing came at submit. */
const withSubmitDetectorData = (session: ProjectedSession): ProjectedSession =>
	session.dSubmit
		? { ...session, d: mergeSubmitDetectorData(session.d, session.dSubmit) }
		: session;

export class CaptchaManager {
	pair: KeyringPair;
	db: IProviderDatabase;
	config: ProsopoConfigOutput;
	logger: Logger;
	writeQueue: RedisWriteQueue | null;

	constructor({ db, pair, config, logger, writeQueue }: CaptchaManagerDeps) {
		this.pair = pair;
		this.db = db;
		this.config = config;
		this.logger = logger || getLogger("info", "provider:captcha-manager");
		this.writeQueue = writeQueue ?? null;
	}

	/**
	 * Update a session record with cache-first / write-behind semantics:
	 * the Redis cache patch is awaited (so the in-request view of the
	 * session is up-to-date for any subsequent fast-path read), and the
	 * Mongo write is fire-and-forget so the response isn't gated on a
	 * round-trip to Mongo. Matches the `RedisWriteQueue` design where
	 * Redis is the source of truth for the in-flight request and Mongo is
	 * eventually consistent.
	 *
	 * Prefer this over `this.db.updateSessionRecord` in any in-request
	 * handler.
	 */
	public async updateSessionRecordWithCache(
		sessionId: string,
		updates: Partial<Session>,
		streamToCentral?: boolean,
	): Promise<void> {
		// Cache first — this is what the rest of the request sees.
		if (this.writeQueue) {
			await this.writeQueue.patchCachedSession(
				sessionId,
				updates as unknown as Record<string, unknown>,
			);
		}
		// Mongo write happens in the background. Errors are logged but the
		// response has already been served on the strength of the cache.
		this.scheduleMongoSessionUpdate(sessionId, updates, streamToCentral);
	}

	/**
	 * Decrypt with the session's detector pool bundle and strip the throwaway
	 * `timestamp` field. Returns `undefined` when no bundle is resolved or
	 * decryption fails.
	 */
	public async decryptSimdReadingsForAttach(
		simdReadingsCiphertext: string,
		bundle: PoolBundleDecrypt | undefined,
	): Promise<NonNullable<Session["simdReadings"]> | undefined> {
		const decrypted = await this.decryptSimdReadings(
			simdReadingsCiphertext,
			bundle,
		);
		if (!decrypted) return undefined;
		const { timestamp: _ignored, ...readings } = decrypted;
		return readings;
	}

	/**
	 * Read a session and, if it's an escalation missing one of the
	 * inherently-origin-populated fields, walk to `originSessionId` and fill
	 * the gap. Intended for the decision-machine input read path only —
	 * `simdReadings`, `dnsEvent`, `fingerprintSummary` and the detector bag
	 * are populated on the origin session (SIMD via pow-submit's fire-and-forget
	 * attach; DNS via the sidecar's origin-TLS-scoped patch) and don't
	 * automatically end up on the escalation record because
	 * `buildEscalation` reads the origin from Mongo before the async writes
	 * settle. Rather than duplicating the origin's state onto every
	 * escalation at write time, keep the origin as the source of truth and
	 * fall back to it at read time.
	 *
	 * Fields intentionally NOT walked:
	 *   - captchaType / sessionId / score / threshold / scoreComponents /
	 *     ipAddress / ipInfo / headers — these describe the escalation
	 *     itself and must never be overridden by the origin.
	 *   - Anything already present on the escalation — first-write wins.
	 *
	 * Non-escalation sessions and escalations without `originSessionId`
	 * (older records) fall through as no-op.
	 */
	public async getSessionRecordWithOriginFallback(
		sessionId: string,
	): Promise<ProjectedSession | undefined> {
		const session = await this.db.getSessionRecordBySessionId(sessionId);
		if (!session) return undefined;
		if (!session.originSessionId) return withSubmitDetectorData(session);

		const needsSimd =
			session.simdReadings === undefined || session.simdReadings === null;
		const needsDns =
			session.dnsEvent === undefined || session.dnsEvent === null;
		// An absent bag is reason enough to walk to the origin. A present one
		// is not — but if the walk happens anyway for simd or dns, the bags
		// are merged key by key, since the origin can have gained keys after
		// the escalation copied it. The escalation's own keys always win.
		const escalationData = session.d ?? {};
		const needsData = session.d === undefined;
		const needsFingerprint = session.fingerprintSummary === undefined;

		if (!needsSimd && !needsDns && !needsData && !needsFingerprint) {
			return withSubmitDetectorData(session);
		}

		const origin = await this.db.getSessionRecordBySessionId(
			session.originSessionId,
		);
		if (!origin) return withSubmitDetectorData(session);

		const mergedData =
			origin.d === undefined ? session.d : { ...origin.d, ...escalationData };

		return withSubmitDetectorData({
			...session,
			...(needsSimd &&
				origin.simdReadings && { simdReadings: origin.simdReadings }),
			...(needsDns && origin.dnsEvent && { dnsEvent: origin.dnsEvent }),
			...(mergedData !== undefined && { d: mergedData }),
			...(needsFingerprint &&
				origin.fingerprintSummary && {
					fingerprintSummary: origin.fingerprintSummary,
				}),
		});
	}

	/**
	 * Decode the payloads a solution submission can carry, in one pass.
	 *
	 * Both decodes want the same session bundle and neither depends on the
	 * other, so the bundle is resolved once and the two decodes run together.
	 * Done separately they cost two bundle lookups and two serialised decoder
	 * round trips on the submit path, which measured as a ~22-25% latency
	 * regression on `pow/solution` and `puzzle/solution` once decoding moved
	 * to worker threads.
	 *
	 * Absent or undecodable payloads come back undefined rather than throwing,
	 * matching what the individual decoders already do: a submission is not
	 * worth failing over a signal we could not read.
	 */
	public async decodeSubmissionPayloads(
		sessionId: string | undefined,
		payloads: { behavioural?: string; simd?: string },
	): Promise<{
		behavioural?: BehavioralDataResult;
		simd?: NonNullable<Session["simdReadings"]>;
	}> {
		const { behavioural, simd } = payloads;
		if (!behavioural && !simd) return {};

		let bundle: PoolBundleDecrypt | undefined;
		try {
			bundle = await this.resolveBundleBySessionId(sessionId);
		} catch (err) {
			this.logger?.warn(() => ({
				msg: "Could not resolve the detector bundle for a submission",
				data: { sessionId },
				err,
			}));
			return {};
		}

		// Caught per decode, not around the pair. Both decoders already return
		// null for a payload they cannot read, but anything they throw for some
		// other reason used to be contained by the caller's try/catch; running
		// them together moved them outside it, so the tolerance has to live here.
		// Per decode rather than around both, or one failure would discard the
		// other's perfectly good result.
		const tolerate = async <T>(
			decoding: Promise<T | null | undefined> | undefined,
			which: string,
		): Promise<T | undefined> => {
			if (!decoding) return undefined;
			try {
				return (await decoding) ?? undefined;
			} catch (err) {
				this.logger?.warn(() => ({
					msg: "Failed to decode a submission payload",
					data: { decoder: which, sessionId },
					err,
				}));
				return undefined;
			}
		};

		const [decodedBehavioural, decodedSimd] = await Promise.all([
			tolerate(
				behavioural
					? this.decryptBehavioralData(behavioural, bundle)
					: undefined,
				"behaviour",
			),
			tolerate(
				simd ? this.decryptSimdReadingsForAttach(simd, bundle) : undefined,
				"simd",
			),
		]);

		await this.recordSubmitDetectorData(sessionId, decodedBehavioural?.l);

		return {
			...(decodedBehavioural && { behavioural: decodedBehavioural }),
			...(decodedSimd && { simd: decodedSimd }),
		};
	}

	/**
	 * Store the detector data a submission's behaviour payload carried, for
	 * verify to read through {@link getSessionRecordWithOriginFallback}. A
	 * failure is logged and swallowed: the solution is still worth judging on
	 * what detection reported at load.
	 */
	private async recordSubmitDetectorData(
		sessionId: string | undefined,
		submitted: unknown,
	): Promise<void> {
		if (!sessionId) return;
		const data = sanitiseDetectorData(submitted);
		if (!data || Object.keys(data).length === 0) return;
		try {
			await this.db.mergeSessionSubmitDetectorData(sessionId, data);
		} catch (err) {
			this.logger?.warn(() => ({
				msg: "Failed to store detector data from a submission",
				data: { sessionId },
				err,
			}));
		}
	}

	/**
	 * Decrypt + first-hop-wins attach. Resolves the session's detector pool
	 * bundle (promoted onto the session record at frictionless time) to decrypt.
	 * No-op on decrypt failure / no bundle.
	 */
	public async decryptAndAttachSimdReadingsIfAbsent(
		sessionId: string,
		simdReadingsCiphertext: string,
		stage: SimdReadingsStage,
	): Promise<void> {
		const bundle = await this.resolveBundleBySessionId(sessionId);
		const readings = await this.decryptSimdReadingsForAttach(
			simdReadingsCiphertext,
			bundle,
		);
		if (!readings) return;
		await this.recordSessionSimdReadingsIfAbsentWithCache(
			sessionId,
			readings,
			stage,
		);
	}

	/**
	 * First-hop-wins SIMD attach with cache-first / Mongo-deferred
	 * semantics — mirrors `updateSessionRecordWithCache`.
	 */
	public async recordSessionSimdReadingsIfAbsentWithCache(
		sessionId: string,
		readings: NonNullable<Session["simdReadings"]>,
		stage: SimdReadingsStage,
	): Promise<void> {
		if (this.writeQueue) {
			await this.writeQueue.patchCachedSimdReadingsIfAbsent(
				sessionId,
				readings as unknown as Record<string, unknown>,
				stage,
			);
		}
		this.scheduleMongoSimdReadingsUpdate(sessionId, readings, stage);
	}

	/**
	 * Fire-and-forget Mongo session update. Public so non-Task handlers
	 * (e.g. challenge GETs) can keep request response latency off the
	 * Mongo critical path while still ensuring eventual persistence.
	 */
	public scheduleMongoSessionUpdate(
		sessionId: string,
		updates: Partial<Session>,
		streamToCentral?: boolean,
	): void {
		// Wrap in Promise.resolve so a mocked db method that returns
		// undefined (rather than a resolved promise) doesn't blow up the
		// .catch chain. Production always returns a promise.
		Promise.resolve(
			streamToCentral === undefined
				? this.db.updateSessionRecord(sessionId, updates)
				: this.db.updateSessionRecord(sessionId, updates, streamToCentral),
		).catch((err) => {
			this.logger.warn(() => ({
				err,
				msg: "Background Mongo session update failed",
				data: { sessionId },
			}));
		});
	}

	/**
	 * Fire-and-forget Mongo SIMD-readings update. Public for the same
	 * reason as `scheduleMongoSessionUpdate`.
	 */
	public scheduleMongoSimdReadingsUpdate(
		sessionId: string,
		readings: NonNullable<Session["simdReadings"]>,
		stage: SimdReadingsStage,
	): void {
		Promise.resolve(
			this.db.recordSessionSimdReadingsIfAbsent(sessionId, readings, stage),
		).catch((err) => {
			this.logger.warn(() => ({
				err,
				msg: "Background Mongo SIMD-readings update failed",
				data: { sessionId, stage },
			}));
		});
	}

	async validateSessionIP(
		sessionRecord: Session,
		currentIP: string,
		env: ProviderEnvironment,
	): Promise<{ valid: boolean; reason?: TranslationKey }> {
		// Session record now contains IP address directly
		// No validation needed as the session already has all required info
		return { valid: true };
	}

	async isValidRequest({
		clientSettings,
		requestedCaptchaType,
		env,
		sessionId,
		userAccessPolicy,
		currentIP,
	}: {
		clientSettings: ClientRecord | IUserDataSlim;
		requestedCaptchaType: CaptchaType;
		env: ProviderEnvironment;
		sessionId?: string;
		userAccessPolicy?: AccessPolicy;
		currentIP?: string;
	}): Promise<{
		valid: boolean;
		reason?: TranslationKey;
		sessionId?: string;
		type: CaptchaType;
		powDifficulty?: number;
		solvedImagesCount?: number;
		// The session's stored ipInfo (if a sessionId was provided and
		// resolved). Callers may use this for routing / scope logic
		// without re-reading the session record.
		ipInfo?: IPInfoResponse;
	}> {
		this.logger.debug(() => ({
			msg: "Validating request",
			data: {
				captchaType: requestedCaptchaType,
				sessionId,
			},
		}));

		// Ahead of the session lookup so a session minted before the type was
		// switched off is refused rather than consumed and served. Audio also
		// needs the site owner's switch, which is checked here for the same
		// reason: refusing it later would spend the visual session it trades.
		const typeEnabled =
			requestedCaptchaType === CaptchaType.audio
				? isAudioAlternativeEnabled(clientSettings.settings)
				: isCaptchaTypeFeatureEnabled(
						requestedCaptchaType,
						clientSettings.settings?.captchaTypeFeatureFlags,
						clientSettings.tier,
					);
		if (!typeEnabled) {
			this.logger.warn(() => ({
				msg: "Captcha type is switched off for this site",
				data: {
					account: clientSettings.account,
					requestedCaptchaType,
					sessionId,
				},
			}));
			return {
				valid: false,
				reason: ResultReason.INCORRECT_CAPTCHA_TYPE,
				type: requestedCaptchaType,
			};
		}

		// User Access Policies override default behaviour, but only for
		// sessionless requests. When a sessionId is present the session record
		// is authoritative for captchaType: it was minted by frictionless /
		// handleAccessPolicy considering the policy state at that time, so a
		// policy that materialises AFTER a valid session was issued must not
		// invalidate the widget's in-flight solve. The policy still fires at
		// verify time (decisionMachineRunner + checkForHardBlock), so the
		// abuse signal is not lost — only the false-positive
		// INCORRECT_CAPTCHA_TYPE on the widget's second call is avoided.
		//
		// Historical shape (removed 2026-08-06): the check ran up here BEFORE
		// the sessionId lookup, so any restrict-to-image rule inserted by an
		// anomaly detector between /frictionless and /captcha/pow surfaced
		// as a sustained baseline of INCORRECT_CAPTCHA_TYPE 400s. The
		// specific race is captured in captchaManager.unit.test.ts under
		// "user access policy precedence over session".
		//
		// Block policies have their captchaType stripped by sanitizeAccessPolicy
		// on write, and a policy without a pinned captchaType applies to all
		// captcha types (not rejects all of them). deferToVerify policies are
		// filtered by callers — see getImageCaptchaChallenge et al.
		//
		// Session ID
		// All client flows now go through the unified /frictionless entry point,
		// so a sessionId may accompany any configured captchaType (frictionless
		// runs the decision machine; image/pow/puzzle short-circuit). We trust
		// the session record's captchaType as the source of truth.
		if (sessionId) {
			// Look up the cache record before consuming the session so we
			// can invalidate the hash → sessionId mapping even when the DB
			// record is already gone. Without this, the failure path leaks
			// the hash mapping for the remainder of its 1-hour TTL.
			const cachedBeforeRemove = this.writeQueue
				? await this.writeQueue.getCachedSession(sessionId)
				: null;

			// Invalidate the cached session up front so a concurrent
			// /frictionless can't keep resurrecting it via the hash → sessionId
			// pointer while we wait on the Mongo round-trip.
			const cachedHash =
				typeof cachedBeforeRemove?.userSitekeyIpHash === "string"
					? cachedBeforeRemove.userSitekeyIpHash
					: undefined;
			await Promise.all([
				this.writeQueue?.invalidateCachedSession(sessionId),
				cachedHash
					? this.writeQueue?.invalidateCachedSessionByHash(cachedHash)
					: Promise.resolve(),
			]);

			let sessionRecord = await this.db.checkAndRemoveSession(sessionId);
			let resolvedSessionId = sessionId;
			if (!sessionRecord && this.writeQueue) {
				// Origin session was consumed (or never existed). Before
				// returning NO_SESSION_FOUND, check whether a post-PoW
				// escalation minted a follow-up session for this origin.
				// `buildEscalation` in submitPoWCaptchaSolution.ts writes
				// this mapping when the routing machine returns image or
				// puzzle from postPow. Real-world widgets and dapps that
				// don't fully wire `onEscalate` keep calling /captcha/*
				// with the original sessionId — without this fallback they
				// see NO_SESSION_FOUND and the user lands on the
				// FAQ page.
				const escalationSessionId =
					await this.writeQueue.getCachedSessionEscalation(sessionId);
				if (escalationSessionId && escalationSessionId !== sessionId) {
					// Peek (read-only) at the escalation session before
					// consuming. If its captchaType doesn't match what the
					// widget is asking for, leave the session intact so a
					// subsequent /captcha/{escalationType} call carrying
					// the escalation sessionId (returned in the PoW-submit
					// envelope) can still succeed. Consuming here on
					// mismatch would surface INCORRECT_CAPTCHA_TYPE *and*
					// destroy the only remaining route to recovery.
					const peekedEscalationRecord =
						await this.db.getSessionRecordBySessionId(escalationSessionId);
					if (peekedEscalationRecord) {
						this.logger.info(() => ({
							msg: "Resolving origin sessionId to escalation",
							data: {
								account: clientSettings.account,
								originSessionId: sessionId,
								escalationSessionId,
								escalationCaptchaType: peekedEscalationRecord.captchaType,
								requestedCaptchaType,
							},
						}));
						if (peekedEscalationRecord.captchaType === requestedCaptchaType) {
							const consumedEscalationRecord =
								await this.db.checkAndRemoveSession(escalationSessionId);
							if (consumedEscalationRecord) {
								sessionRecord = consumedEscalationRecord;
								resolvedSessionId = escalationSessionId;
							}
						} else {
							// Type mismatch: do NOT consume the escalation
							// session, drop the pointer, and surface
							// INCORRECT_CAPTCHA_TYPE directly. A widget
							// that knows how to follow the PoW-submit
							// escalation envelope can still reach
							// `escalationSessionId` via the correct
							// /captcha/{type} endpoint.
							this.logger.warn(() => ({
								msg: "Escalation captcha type does not match requested type",
								data: {
									account: clientSettings.account,
									originSessionId: sessionId,
									escalationSessionId,
									escalationCaptchaType: peekedEscalationRecord.captchaType,
									requestedCaptchaType,
								},
							}));
							await this.writeQueue.invalidateCachedSessionEscalation(
								sessionId,
							);
							return {
								valid: false,
								reason: ResultReason.INCORRECT_CAPTCHA_TYPE,
								type: requestedCaptchaType,
							};
						}
					}
					// The escalation mapping is single-use: once we've
					// followed it (or tried to and the escalation session
					// is gone), drop the pointer so subsequent retries
					// don't keep chasing a dead reference.
					await this.writeQueue.invalidateCachedSessionEscalation(sessionId);
				}
			}
			if (!sessionRecord) {
				this.logger.warn(() => ({
					msg: "No session found",
					data: {
						account: clientSettings.account,
						sessionId: sessionId,
					},
				}));
				// DB and cache have drifted (e.g. cache outlived the DB
				// record, or Mongo was dropped while Redis kept the entry).
				// Without this, the hash → sessionId mapping keeps resolving
				// and /frictionless keeps "Reusing existing session" →
				// /captcha/* keeps failing in an infinite loop.
				if (this.writeQueue) {
					const cachedHash =
						typeof cachedBeforeRemove?.userSitekeyIpHash === "string"
							? cachedBeforeRemove.userSitekeyIpHash
							: undefined;
					await Promise.all([
						this.writeQueue.invalidateCachedSession(sessionId),
						cachedHash
							? this.writeQueue.invalidateCachedSessionByHash(cachedHash)
							: Promise.resolve(),
					]);
				}
				return {
					valid: false,
					reason: ResultReason.CAPTCHA_NO_SESSION_FOUND,
					type: requestedCaptchaType,
				};
			}
			// From here on, `sessionId` (the variable) tracks whichever
			// sessionId we actually resolved against. Subsequent cache
			// invalidations and downstream consumers should use that, not
			// the originally requested id — otherwise the escalation
			// session's own cache entries leak past the consume.
			sessionId = resolvedSessionId;

			// Invalidate the Redis session cache so that subsequent
			// requests do not receive this now-deleted sessionId from
			// the stale cache. Both the sessionId cache and the
			// hash → sessionId mapping must be invalidated, awaited so
			// no concurrent write (e.g. solution-submit `patchCachedSession`)
			// can re-populate the entry between consume and response.
			if (this.writeQueue) {
				await Promise.all([
					this.writeQueue.invalidateCachedSession(sessionId),
					sessionRecord.userSitekeyIpHash
						? this.writeQueue.invalidateCachedSessionByHash(
								sessionRecord.userSitekeyIpHash,
							)
						: Promise.resolve(),
				]);
			}

			// A session is minted for one site's settings (captcha type, PoW
			// difficulty). Honouring it for another site would let a session
			// from a lenient site stand in for a strict one.
			if (
				sessionRecord.siteKey !== undefined &&
				sessionRecord.siteKey !== clientSettings.account
			) {
				this.logger.warn(() => ({
					msg: "Session was issued for a different site key",
					data: {
						account: clientSettings.account,
						sessionId,
						sessionSiteKey: sessionRecord.siteKey,
					},
				}));
				return {
					valid: false,
					reason: ResultReason.CAPTCHA_NO_SESSION_FOUND,
					type: requestedCaptchaType,
				};
			}

			// Validate IP address if currentIP is provided
			if (currentIP) {
				const ipValidation = await this.validateSessionIP(
					sessionRecord,
					currentIP,
					env,
				);
				if (!ipValidation.valid) {
					return {
						valid: false,
						reason: ipValidation.reason,
						type: requestedCaptchaType,
					};
				}
			}

			// Check the captcha type of the session is the same as the requested captcha type
			if (
				sessionRecord.captchaType !== requestedCaptchaType &&
				!isAudioAlternativeAllowed(
					requestedCaptchaType,
					sessionRecord.captchaType,
					clientSettings.settings,
				)
			) {
				this.logger.warn(() => ({
					msg: "Session captcha type does not match requested type",
					data: {
						account: clientSettings.account,
						sessionId: sessionId,
						sessionCaptchaType: sessionRecord.captchaType,
						requestedCaptchaType,
					},
				}));
				return {
					valid: false,
					reason: ResultReason.INCORRECT_CAPTCHA_TYPE,
					type: requestedCaptchaType,
				};
			}

			return {
				valid: true,
				sessionId: sessionRecord.sessionId,
				type: requestedCaptchaType,
				...(sessionRecord.powDifficulty && {
					powDifficulty: sessionRecord.powDifficulty,
				}),
				...(sessionRecord.solvedImagesCount && {
					solvedImagesCount: sessionRecord.solvedImagesCount,
				}),
				ipInfo: sessionRecord.ipInfo,
			};
		}

		// No Session ID

		// Audio is only served in exchange for a visual session.
		if (requestedCaptchaType === CaptchaType.audio) {
			this.logger.warn(() => ({
				msg: "Sessionless audio captcha request rejected",
				data: { account: clientSettings.account },
			}));
			return {
				valid: false,
				reason: ResultReason.INCORRECT_CAPTCHA_TYPE,
				type: requestedCaptchaType,
			};
		}

		// Sessionless request: policy captchaType (if pinned by an active
		// restrict rule) still takes precedence over the client's configured
		// captchaType, because there's no minted-in-context session to trust.
		// This preserves the pre-2026-08-06 behaviour for the direct-entry
		// case (widget hitting /captcha/{type} without going through
		// /frictionless first).
		if (
			userAccessPolicy?.captchaType !== undefined &&
			userAccessPolicy.captchaType !== requestedCaptchaType
		) {
			this.logger.warn(() => ({
				msg: "Invalid captcha type for user access policy (sessionless)",
				data: {
					account: clientSettings.account,
					captchaType: userAccessPolicy.captchaType,
					requestedCaptchaType,
				},
			}));
			return {
				valid: false,
				reason: ResultReason.INCORRECT_CAPTCHA_TYPE,
				type: requestedCaptchaType,
			};
		}

		// To pass here a user must be requesting the captchaType that is stored on the client's settings.
		// - If `captchaType` is `image` and there is no `sessionId` then `clientSettings?.settings?.captchaType,` must be set to `image`
		// - If `captchaType` is `pow` and there is no `sessionId` then `clientSettings?.settings?.captchaType,` must be set to `pow`
		// - If `captchaType` is `frictionless` and there is no `sessionId` then `clientSettings?.settings?.captchaType,` must be set to `frictionless`
		if (clientSettings?.settings?.captchaType !== requestedCaptchaType) {
			this.logger.warn(() => ({
				msg: `Invalid ${requestedCaptchaType} request`,
				data: {
					account: clientSettings.account,
					requestedCaptchaType: requestedCaptchaType,
					settingsCaptchaType: clientSettings?.settings?.captchaType,
				},
			}));
			return {
				valid: false,
				reason: ResultReason.INCORRECT_CAPTCHA_TYPE,
				type: requestedCaptchaType,
			};
		}

		return { valid: true, type: requestedCaptchaType };
	}

	getVerificationResponse({
		verified,
		clientRecord,
		translateFn,
		score,
		reason,
		sessionId,
		hostname,
	}: VerificationResponseArgs): VerificationResponse {
		return {
			status: translateFn(
				verified ? "API.USER_VERIFIED" : "API.USER_NOT_VERIFIED",
			),
			[ApiParams.verified]: verified,
			...(CaptchaManager.canClientSeeScore(clientRecord.tier, score) && {
				[ApiParams.score]: score,
			}),
			...(!verified &&
				clientRecord.tier !== Tier.Free &&
				reason && {
					[ApiParams.reason]: reason,
				}),
			// Not tier-gated — a log correlation handle, not a scoring signal.
			...(sessionId && { [ApiParams.sessionId]: sessionId }),
			...(verified && hostname && { [ApiParams.hostname]: hostname }),
			[ApiParams.siteverifyPolicy]: resolveSiteverifyPolicy(
				clientRecord.settings?.siteverify,
			),
		};
	}

	async getPrioritisedAccessPolicies(
		args: Omit<GetPrioritisedAccessRuleArgs, "skipCache"> & {
			clientId: string;
		},
	) {
		return getPrioritisedAccessRule(args);
	}

	/**
	 * Resolve a detector pool bundle's decryption material from a `bundleId`
	 * (in-memory pool lookup). Returns undefined when the id is absent or the
	 * bundle is no longer in the pool.
	 */
	resolveBundleById(bundleId?: string | null): PoolBundleDecrypt | undefined {
		const bundle = bundleId
			? getDetectorBundlePool()?.get(bundleId)
			: undefined;
		return bundle
			? {
					key: bundle.privateKey,
					...(bundle.innerConfig && { innerConfig: bundle.innerConfig }),
					...(bundle.format && { format: bundle.format }),
					...(bundle.payloadLayout && {
						payloadLayout: bundle.payloadLayout,
					}),
					...(bundle.keyMap && { keyMap: bundle.keyMap }),
				}
			: undefined;
	}

	private readonly detectorSessionBundles = new Map<
		string,
		Promise<(PoolBundleDecrypt & { bundleId: string }) | undefined>
	>();

	/**
	 * Resolve the detector pool bundle for a session via its short-lived
	 * `detectorSessionId → bundleId` Redis binding (used at the frictionless hop,
	 * before the binding is promoted onto the durable session record). Returns
	 * the bundleId too so the caller can promote it onto the session.
	 *
	 * The binding is consumed, so a detector session id is good for one
	 * frictionless request, and only from the network it was assigned to.
	 * Several parts of that one request need the bundle, so the outcome is kept
	 * for the life of this manager, which is one request.
	 */
	resolveBundleByDetectorSession(
		detectorSessionId: string | undefined,
		requestIp: string,
	): Promise<(PoolBundleDecrypt & { bundleId: string }) | undefined> {
		if (!detectorSessionId || !this.writeQueue) {
			this.logUnresolvedDetectorBundle("noDetectorSession");
			return Promise.resolve(undefined);
		}
		const known = this.detectorSessionBundles.get(detectorSessionId);
		if (known) {
			return known;
		}
		const resolved = this.consumeDetectorBinding(
			this.writeQueue,
			detectorSessionId,
			requestIp,
		);
		this.detectorSessionBundles.set(detectorSessionId, resolved);
		return resolved;
	}

	private async consumeDetectorBinding(
		writeQueue: RedisWriteQueue,
		detectorSessionId: string,
		requestIp: string,
	): Promise<(PoolBundleDecrypt & { bundleId: string }) | undefined> {
		const binding = await writeQueue.consumeDetectorBundle(detectorSessionId);
		if (!binding) {
			this.logUnresolvedDetectorBundle("noBinding");
			return undefined;
		}
		if (
			binding.ip !== undefined &&
			!isSameIpOrigin(
				getUnmappedCompositeIpAddress(binding.ip),
				getUnmappedCompositeIpAddress(requestIp),
			)
		) {
			this.logUnresolvedDetectorBundle("ipMismatch", binding.bundleId);
			return undefined;
		}
		const decrypt = this.resolveBundleById(binding.bundleId);
		if (!decrypt) {
			this.logUnresolvedDetectorBundle("bundleNotInPool", binding.bundleId);
			return undefined;
		}
		return { ...decrypt, bundleId: binding.bundleId };
	}

	/**
	 * Returning undefined here leaves the frictionless decrypt with no keys to
	 * try, which fails closed: the score is forced to 1 and the caller is
	 * challenged despite nothing having been measured about it. The causes need
	 * different fixes — a caller that sent no detector session, a binding that
	 * was absent, expired (see `DETECTOR_BUNDLE_TTL_SECONDS`) or already used, a
	 * binding presented from a different network than the one it was assigned
	 * to, and a bundle this provider no longer holds — but they are
	 * indistinguishable downstream, where all of them surface as the same
	 * decrypt failure. Logged at info because that is the level aggregated log
	 * search runs at, and only on the failure path, so this costs nothing on the
	 * hot path.
	 */
	private logUnresolvedDetectorBundle(
		cause: "noDetectorSession" | "noBinding" | "ipMismatch" | "bundleNotInPool",
		bundleId?: string,
	): void {
		this.logger?.info(() => ({
			msg: "Detector bundle not resolved",
			data: { cause, ...(bundleId !== undefined && { bundleId }) },
		}));
	}

	/**
	 * Resolve the detector pool bundle for a session via the `bundleId` promoted
	 * onto its durable session record (used at later hops — SIMD attach,
	 * PoW/puzzle/image solution submit — after the Redis binding has expired).
	 * Cache-first (Redis), Mongo fallback.
	 */
	async resolveBundleBySessionId(
		sessionId?: string,
	): Promise<PoolBundleDecrypt | undefined> {
		if (!sessionId) return undefined;
		const cached = this.writeQueue
			? await this.writeQueue.getCachedSession(sessionId)
			: undefined;
		const cachedBundleId =
			typeof cached?.bundleId === "string" ? cached.bundleId : undefined;
		const bundleId =
			cachedBundleId ??
			(await this.db.getSessionRecordBySessionId(sessionId))?.bundleId;
		return this.resolveBundleById(bundleId);
	}

	/**
	 * Decrypt the catcher's WASM SIMD CPU fingerprint readings via the
	 * obfuscated `decodeSimd.js` bundle (source lives in the private
	 * @prosopo/catcher repo). The detector lives only in provider-served pool
	 * bundles, so decryption uses that session's single bundle (RSA key + inner
	 * cipher) — there is no key pool. Returns null when no bundle is resolved or
	 * decryption fails, so the caller can drop the field rather than fail the
	 * whole request.
	 */
	async decryptSimdReadings(
		encryptedData: string,
		bundle: PoolBundleDecrypt | undefined,
	): Promise<SimdReadingsResult | null> {
		if (!bundle) {
			this.logger?.warn(() => ({
				msg: "No detector bundle resolved for SIMD readings — dropping field",
			}));
			return null;
		}
		if (!bundle.innerConfig) return null;
		try {
			return await decode<SimdReadingsResult>("simd", [
				encryptedData,
				bundle.key,
				bundle.innerConfig,
			]);
		} catch (err) {
			this.logger?.warn(() => ({
				msg: "Failed to decrypt SIMD readings with the session's bundle",
				data: { err },
			}));
			return null;
		}
	}

	async decryptBehavioralData(
		encryptedData: string,
		bundle: PoolBundleDecrypt | undefined,
	): Promise<BehavioralDataResult | null> {
		if (!bundle) {
			this.logger?.warn(() => ({
				msg: "No detector bundle resolved for behavioral data — dropping field",
			}));
			return null;
		}
		if (!bundle.innerConfig) return null;
		try {
			const result = await decode<BehavioralDataResult>("behaviour", [
				encryptedData,
				bundle.key,
				bundle.innerConfig,
			]);
			this.logger?.info(() => ({
				msg: "Behavioral data decrypted successfully",
				data: {
					c1Length: result.collector1?.length || 0,
					c2Length: result.collector2?.length || 0,
					c3Length: result.collector3?.length || 0,
					c4Length: result.collector4?.length || 0,
					deviceCapability: result.deviceCapability,
				},
			}));
			return result;
		} catch (error) {
			this.logger?.warn(() => ({
				msg: "Failed to decrypt behavioral data with the session's bundle",
				data: { err: error },
			}));
			return null;
		}
	}

	/**
	 * Checks if a user should be hard blocked based on access policies
	 * Only checks for Block policies without captchaType
	 *
	 * @returns The blocking policy if user should be blocked, undefined otherwise
	 */
	// Returns the whole rule, not just its policy half: callers persist
	// the matched rule (scope fields included) onto the record they
	// disapprove, so the audit page can name the exact policy.
	async checkForHardBlock({
		userAccessRulesStorage,
		challengeRecord,
		userAccount,
		headers,
		headHash,
		coords,
		countryCode,
		asn,
	}: {
		userAccessRulesStorage: AccessRulesStorage;
		challengeRecord: HardBlockRecordView;
		userAccount: string;
		headers: RequestHeaders;
		/** From the session the caller has already read for its own checks. */
		headHash?: string;
		coords?: [number, number][][];
		countryCode?: string;
		asn?: number;
	}): Promise<AccessRule | undefined> {
		// Serialize coords to string for querying
		const coordsString = coords ? JSON.stringify(coords) : undefined;

		const ipAddressRecord = getIpAddressFromComposite(
			challengeRecord.ipAddress,
		);

		const userScope = getRequestUserScope({
			requestHeaders: headers,
			ja4: challengeRecord.ja4,
			ip: ipAddressRecord.address,
			user: userAccount,
			headHash,
			coords: coordsString,
			countryCode,
			asn,
		});

		const accessPolicies = await this.getPrioritisedAccessPolicies({
			userAccessRulesStorage,
			clientId: challengeRecord.dappAccount,
			userScope,
			requestHeaders: normalizeHeadersForMatching(headers),
			blockOnly: true,
			includeDeferred: true,
		});

		return findHardBlockPolicy(accessPolicies);
	}

	/**
	 * Checks if the provided email address has a domain in the spam email domain list.
	 * Returns true if the email domain is spam (i.e. should be blocked), false otherwise.
	 * Handles formats: user@domain.com, @domain.com, domain.com
	 */
	async checkSpamEmail(email: string): Promise<boolean> {
		return checkSpamEmailFn(email, this.db, this.config, this.logger);
	}

	/**
	 * Resolves the IP info to feed to `checkTrafficFilter` and runs the check
	 * at submit time. Only `action: "block"` matches produce `isBlocked:true`;
	 * `action: "challenge"` matches were already applied at request time and
	 * are ignored here.
	 *
	 * - The captcha record already carries the IPInfoResponse from request
	 *   time (ipInfoMiddleware → storeXxxRecord), so by default we reuse it
	 *   instead of hitting the sidecar again.
	 * - If the dapp's server passed up the end user's current IP via the
	 *   verify call, the caller looks that up fresh and passes the result as
	 *   `currentIpInfo` — it's the "now" IP for filtering and may differ from
	 *   the IP that originally requested the captcha.
	 * - When the session carries a `dnsEvent`, its `peerIp` and `resolverIp`
	 *   are enriched and passed alongside the primary IP.
	 * - The abuser category defaults to `{action:"block"}` so abusive
	 *   networks are always blocked even when the site hasn't configured a
	 *   trafficFilter.
	 * - Returns `{ isBlocked: false }` if no category is active, without
	 *   consulting the payload at all.
	 *
	 * Callers handle the "blocked" branch themselves (each verify path
	 * updates record / session state differently); this helper just returns
	 * the verdict.
	 */
	async resolveTrafficFilterCheck({
		recordIpInfo,
		trafficFilter,
		currentIpInfo,
		enrichedDnsEvent,
	}: {
		recordIpInfo?: IPInfoResponse;
		trafficFilter?: Partial<ITrafficFilter>;
		currentIpInfo?: IPInfoResponse;
		enrichedDnsEvent?: EnrichedDnsEvent;
	}): Promise<TrafficCheckResult> {
		const effective: Partial<ITrafficFilter> = {
			abuser: { action: TrafficFilterAction.Block },
			...trafficFilter,
		};
		const hasAny =
			effective.vpn !== undefined ||
			effective.proxy !== undefined ||
			effective.tor !== undefined ||
			effective.abuser !== undefined ||
			effective.datacenter !== undefined ||
			effective.mobile !== undefined ||
			effective.satellite !== undefined ||
			effective.crawler !== undefined;
		if (!hasAny) {
			return { isBlocked: false, matches: [] };
		}

		return checkTrafficFilter({
			ipInfo: currentIpInfo ?? recordIpInfo,
			trafficFilter: effective,
			extraIpInfos: extraIpInfosFromEnrichedDnsEvent(enrichedDnsEvent),
			dnsPathValid: enrichedDnsEvent?.pathValid,
		});
	}

	/**
	 * Does this client's tier entitle it to the bot score, and is there one?
	 *
	 * `score !== undefined`, not `score`: a session with nothing wrong with it
	 * scores 0, and a truthiness test dropped the field for exactly those
	 * users — a paying customer reading `score` got a present field for
	 * every suspicious visitor and a missing one for their cleanest. It has
	 * been invisible because `Math.random() * 0.3` makes an exact 0 all but
	 * impossible; taking that noise out (see captcha-private#4433) is what
	 * would expose it.
	 *
	 * Returning `boolean` rather than the old `number | boolean | undefined`,
	 * which came from `&&`-chaining the score and the tier.
	 */
	static canClientSeeScore(tier: Tier, score?: number): boolean {
		return score !== undefined && tier !== Tier.Free;
	}
}
