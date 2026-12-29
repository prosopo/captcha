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
	MAX_STALE_PAYLOAD_LEVEL,
	resolveMaxEscalationLevel,
	severityToPuzzleDifficulty,
} from "@prosopo/captcha-severity";
import { DEFAULT_RENDER_SETTINGS } from "@prosopo/puzzle-assets";
import {
	ApiParams,
	CaptchaStatus,
	CaptchaType,
	type CompositeIpAddress,
	type ConcreteCaptchaType,
	DEFAULT_AUTHENTICATED_SESSION_VERIFIED_TIMEOUT,
	DEFAULT_MAX_TIMESTAMP_AGE,
	FrictionlessReason,
	type GetFrictionlessCaptchaResponse,
	type IFrictionlessTypes,
	type IIPValidationRules,
	type IPInfoResponse,
	type ImageRoundsBounds,
	NO_MEASUREMENT_REASONS,
	OPEN_DETECTOR_FORMAT,
	type OpenDetectorFormat,
	type RequestHeaders,
	ResultReason,
	type RoutingMachineBaseline,
	type RoutingMachineOutput,
	type ScoreComponents,
	type Session,
	SimdReadingsStage,
	clampImageRounds,
	deriveChallengeParams,
	isConcreteCaptchaType,
	puzzleMaxDifficultyDefault,
} from "@prosopo/types";
import type { IIpInfoService } from "@prosopo/types-env";
import {
	type AccessPolicy,
	type AccessRule,
	type AccessRulesStorage,
	describeMatchedRule,
} from "@prosopo/user-access-policy";
import { v4 as uuidv4 } from "uuid";
import { dnsBeaconUrls } from "../../api/dnsEventUrl.js";
import { recordOutOfRangeDetectorIds } from "../../api/metrics.js";
import { rawTlsSignalsFromRecord } from "../../api/rawTlsSignalsMiddleware.js";
import { getIpAddressFromComposite } from "../../compositeIpAddress.js";
import { checkLangRules } from "../../rules/lang.js";
import { deepValidateIpAddress } from "../../util.js";
import {
	type UsageCounters,
	buildAllWindowIncrements,
} from "../../util/usageCounters.js";
import { isClientSessionMismatch } from "../../utils/clientMetaData.js";
import { offersAudioAlternative } from "../audioAlternative.js";
import { CaptchaManager, type CaptchaManagerDeps } from "../captchaManager.js";
import {
	coerceToEnabledCaptchaType,
	switchTypeAfterRefreshes,
	switchTypeOnUserRequest,
} from "../captchaTypeSelection.js";
import { DecisionMachineRunner } from "../decisionMachine/decisionMachineRunner.js";
import {
	type DecodedDetectorPayload,
	getBotScore,
} from "../detection/getBotScore.js";
import { decodeOpenPayload } from "../detection/openPayload.js";
import { samplePuzzleDifficulty } from "../puzzle/puzzleDifficulty.js";
import { solvedOnHostname } from "../solvedOnHostname.js";
import { type RoutingContext, applyRouter } from "./routingMachine.js";

const getSessionIDPrefix = (host?: string): string => {
	return host ? host.replace(".prosopo.io", "") : "local";
};

export { FrictionlessReason };

export interface ImageCaptchaSessionParams extends Session {}

export interface PowCaptchaSessionParams extends Session {}

export interface PuzzleCaptchaSessionParams extends Session {}

/**
 * Everything a caller supplies when minting a session. `sessionId` and
 * `createdAt` are assigned by `createSession` and `simdReadingsStage` is
 * derived from `simdReadings`, so none of the three are accepted here.
 */
export type CreateSessionInput = Omit<
	Session,
	| "sessionId"
	| "createdAt"
	| "simdReadingsStage"
	| "siteKey"
	| "webView"
	| "iFrame"
	| "decryptedHeadHash"
> &
	// Optional on `Session`, but every issuance path knows its sitekey.
	Required<Pick<Session, "siteKey">> &
	// Required on `Session`; defaulted here for callers with nothing to report.
	Partial<Pick<Session, "webView" | "iFrame" | "decryptedHeadHash">>;

export class FrictionlessManager extends CaptchaManager {
	private sessionParams?: Omit<
		Session,
		"sessionId" | "createdAt" | "captchaType"
	>;
	private routingContext?: RoutingContext;
	private audioAlternativeEnabled = false;
	private allowedCaptchaTypes?: IFrictionlessTypes;
	private imageSwitchRequested = false;
	private refreshLimitSwitchEnabled = true;
	private readonly decisionMachineRunner: DecisionMachineRunner;
	private readonly usageCounters: UsageCounters | null;

	constructor({
		decisionMachineRunner,
		usageCounters,
		...deps
	}: CaptchaManagerDeps & {
		decisionMachineRunner?: DecisionMachineRunner;
		usageCounters?: UsageCounters | null;
	}) {
		super(deps);
		const { db, config } = deps;
		this.config = config;
		this.decisionMachineRunner =
			decisionMachineRunner ?? new DecisionMachineRunner(db);
		this.usageCounters = usageCounters ?? null;
	}

	/**
	 * Provide the routing-machine context for this request. Not called on
	 * maintenance-mode or configured-captchaType short-circuit paths — those
	 * skip routing entirely.
	 */
	setRoutingContext(ctx: RoutingContext): void {
		this.routingContext = ctx;
	}

	/** Separate from `setSessionParams`, which the short-circuit path bypasses. */
	setAudioAlternativeEnabled(enabled: boolean): void {
		this.audioAlternativeEnabled = enabled;
	}

	/**
	 * The types this site may be served, from `resolveAllowedCaptchaTypes`.
	 * Set before any path can mint a session, including the short-circuits
	 * that skip routing, so the site's feature flags hold on every path.
	 * Unset means the default flags and preferences.
	 */
	setAllowedCaptchaTypes(allowed: IFrictionlessTypes): void {
		this.allowedCaptchaTypes = allowed;
	}

	/**
	 * Record that the user chose an image challenge over their puzzle. Only
	 * call this once `isUserImageChoiceActive` has checked the request against
	 * the refresh chain and the site's switch.
	 */
	setImageSwitchRequested(requested: boolean): void {
		this.imageSwitchRequested = requested;
	}

	/** Whether the refresh limit may turn a puzzle into an image challenge. */
	setRefreshLimitSwitchEnabled(enabled: boolean): void {
		this.refreshLimitSwitchEnabled = enabled;
	}

	/**
	 * Evaluate the configured routing machine without going through
	 * `sendCaptcha`. Returns the supplied baseline on any failure (no machine,
	 * machine throws, counter fetch failure), matching applyRouter's contract.
	 */
	async applyRoutingMachine(
		baseline: RoutingMachineBaseline,
		ctx: RoutingContext,
	): Promise<RoutingMachineOutput> {
		return applyRouter({
			runner: this.decisionMachineRunner,
			counters: this.usageCounters,
			baseline,
			ctx,
			logger: this.logger,
		});
	}

	setSessionParams(
		params: Omit<Session, "sessionId" | "createdAt" | "captchaType">,
	): void {
		this.sessionParams = {
			token: params.token,
			score: params.score,
			threshold: params.threshold,
			scoreComponents: params.scoreComponents,
			ipAddress: params.ipAddress,
			webView: params.webView ?? false,
			iFrame: params.iFrame ?? false,
			decryptedHeadHash: params.decryptedHeadHash,
			bundleId: params.bundleId,
			siteKey: params.siteKey,
			currentUrl: params.currentUrl,
			iframeUrl: params.iframeUrl,
			isProtect: params.isProtect,
			ipInfo: params.ipInfo,
			headers: params.headers,
			mode: params.mode,
			simdReadings: params.simdReadings,
			clientMetaData: params.clientMetaData,
			d: params.d,
			tcpToChelloUs: params.tcpToChelloUs,
			chelloToHandshakeUs: params.chelloToHandshakeUs,
			...rawTlsSignalsFromRecord(params),
			refreshOf: params.refreshOf,
			refreshCount: params.refreshCount,
			refreshedAfterMs: params.refreshedAfterMs,
			retryOf: params.retryOf,
			solveDevice: params.solveDevice,
			fingerprintSummary: params.fingerprintSummary,
			webrtc: params.webrtc,
			webBotAuthAgent: params.webBotAuthAgent,
		};
	}

	/**
	 * Record the access rule that matched this request. Set separately from
	 * `setSessionParams`, which runs before rules are evaluated.
	 */
	setMatchedRule(matchedRule: Session["matchedRule"]): void {
		if (this.sessionParams) {
			this.sessionParams.matchedRule = matchedRule;
		}
	}

	addShadowRule(ruleId: string): void {
		if (this.sessionParams) {
			this.sessionParams.shadowRules = [
				...(this.sessionParams.shadowRules ?? []),
				ruleId,
			];
		}
	}

	updateScore(score: number, scoreComponents: ScoreComponents): void {
		if (this.sessionParams) {
			this.sessionParams.score = score;
			this.sessionParams.scoreComponents = scoreComponents;
		}
	}

	checkLangRules(acceptLanguage: string): number {
		return checkLangRules(this.config, acceptLanguage);
	}

	async createSession(input: CreateSessionInput): Promise<Session> {
		// Destructured rather than spread: this list is the set of fields a
		// session record is built from, so anything else on `input` is ignored
		// exactly as it was when these were positional parameters.
		const {
			token,
			score,
			threshold,
			scoreComponents,
			ipAddress,
			captchaType,
			siteKey,
			mode,
			solvedImagesCount,
			powDifficulty,
			userSitekeyIpHash,
			reason,
			blocked,
			deleted,
			ipInfo,
			headers,
			bundleId,
			currentUrl,
			iframeUrl,
			d,
			tcpToChelloUs,
			chelloToHandshakeUs,
			simdReadings,
			puzzleTolerance,
			puzzle,
			puzzleLevel,
			iconOrderTolerance,
			iconOrder,
			isEscalation,
			originSessionId,
			escalationDepth,
			refreshOf,
			refreshCount,
			refreshedAfterMs,
			retryOf,
			solveDevice,
			isProtect,
			matchedRule,
			shadowRules,
			clientMetaData,
			fingerprintSummary,
			webrtc,
			webBotAuthAgent,
			webView = false,
			iFrame = false,
			decryptedHeadHash = "",
		} = input;

		const challengeParams = isConcreteCaptchaType(captchaType)
			? deriveChallengeParams(captchaType, {
					solvedImagesCount,
					powDifficulty,
					puzzleTolerance,
					iconOrderTolerance,
				})
			: undefined;

		const sessionRecord: Session = {
			sessionId: `${getSessionIDPrefix(this.config.host)}-${uuidv4()}`,
			createdAt: new Date(),
			token,
			score,
			threshold,
			scoreComponents,
			ipAddress,
			captchaType,
			mode,
			solvedImagesCount,
			powDifficulty,
			...(challengeParams && { challengeParams }),
			...(puzzleTolerance !== undefined && { puzzleTolerance }),
			...(puzzle && { puzzle }),
			...(puzzleLevel !== undefined && { puzzleLevel }),
			...(iconOrderTolerance !== undefined && { iconOrderTolerance }),
			...(iconOrder && { iconOrder }),
			userSitekeyIpHash,
			webView,
			iFrame,
			...(isEscalation && { isEscalation: true }),
			...(originSessionId && { originSessionId }),
			...(escalationDepth !== undefined && { escalationDepth }),
			...(refreshOf && { refreshOf }),
			...(refreshCount !== undefined && { refreshCount }),
			...(refreshedAfterMs !== undefined && { refreshedAfterMs }),
			...(retryOf && { retryOf }),
			// Not in this list before, so the escalation's solve readings were
			// dropped here and its challenge was never sized for touch.
			...(solveDevice && { solveDevice }),
			decryptedHeadHash,
			bundleId,
			reason,
			siteKey,
			currentUrl,
			iframeUrl,
			// Persisted only when true so the sparse index on
			// {isProtect, createdAt} carries only the Protect subset.
			...(isProtect && { isProtect: true }),
			blocked,
			deleted,
			ipInfo,
			headers,
			simdReadings,
			...(simdReadings && {
				simdReadingsStage: SimdReadingsStage.frictionless,
			}),
			d,
			tcpToChelloUs,
			chelloToHandshakeUs,
			...rawTlsSignalsFromRecord(input),
			...(matchedRule && { matchedRule }),
			...(shadowRules && { shadowRules }),
			// Stamped at issuance, not only mirrored up at solve time, so a
			// session that is never solved still correlates back to the render.
			...(clientMetaData && { clientMetaData }),
			...(fingerprintSummary && { fingerprintSummary }),
			...(webrtc && { webrtc }),
			...(webBotAuthAgent && { webBotAuthAgent }),
		};

		await this.db.storeSessionRecord(sessionRecord);

		// Awaited (not fire-and-forget): the next request from this client
		// consumes the session and `await`s its Redis invalidation. A cache
		// write landing after that invalidation would leave the stale entry
		// resolving to a Mongo-deleted row for the rest of the TTL.
		if (this.writeQueue) {
			const cacheData = sessionRecord as unknown as Record<string, unknown>;
			const cachePromises: Promise<boolean>[] = [
				this.writeQueue.cacheSession(sessionRecord.sessionId, cacheData),
			];
			if (userSitekeyIpHash) {
				cachePromises.push(
					this.writeQueue.cacheSessionByHash(
						userSitekeyIpHash,
						sessionRecord.sessionId,
					),
				);
			}
			await Promise.all(cachePromises).catch((err) => {
				this.logger.warn(() => ({
					err,
					data: { sessionId: sessionRecord.sessionId },
					msg: "Failed to cache session",
				}));
			});
		}

		return sessionRecord;
	}

	/**
	 * Issuance path for Web Bot Auth verified requests: the signature
	 * verification already carried the trust decision, so there is no captcha
	 * to solve, no bot score to compute and no routing to run. Consumed only by
	 * `/client/authenticated/verify`.
	 */
	async createAuthenticatedSession({
		token,
		ipAddress,
		webBotAuthAgent,
		siteKey,
		userSitekeyIpHash,
		headers,
		ipInfo,
		clientSessionId,
	}: {
		token: string;
		ipAddress: CompositeIpAddress;
		siteKey: string;
		/** Unset when the allow rule matched on something other than a verified signer. */
		webBotAuthAgent?: string;
		userSitekeyIpHash?: string;
		headers?: RequestHeaders;
		ipInfo?: IPInfoResponse;
		clientSessionId?: string;
	}): Promise<Session> {
		const sessionRecord: Session = {
			sessionId: `${getSessionIDPrefix(this.config.host)}-${uuidv4()}`,
			createdAt: new Date(),
			token,
			// Zeroed so downstream analytics never mistake this for a scored
			// session.
			score: 0,
			threshold: 0,
			scoreComponents: { baseScore: 0 },
			ipAddress,
			captchaType: CaptchaType.authenticated,
			userSitekeyIpHash,
			webView: false,
			iFrame: false,
			decryptedHeadHash: "",
			siteKey,
			// Written rather than left absent so single-use enforcement can
			// tell "never set" apart from "consumed".
			serverChecked: false,
			agent: webBotAuthAgent !== undefined,
			...(webBotAuthAgent && { webBotAuthAgent }),
			...(ipInfo && { ipInfo }),
			...(headers && { headers }),
			...(clientSessionId && { clientMetaData: { clientSessionId } }),
		};

		await this.db.storeSessionRecord(sessionRecord);

		if (this.writeQueue) {
			const cacheData = sessionRecord as unknown as Record<string, unknown>;
			const cachePromises: Promise<boolean>[] = [
				this.writeQueue.cacheSession(sessionRecord.sessionId, cacheData),
			];
			if (userSitekeyIpHash) {
				cachePromises.push(
					this.writeQueue.cacheSessionByHash(
						userSitekeyIpHash,
						sessionRecord.sessionId,
					),
				);
			}
			await Promise.all(cachePromises).catch((err) => {
				this.logger.warn(() => ({
					err,
					data: { sessionId: sessionRecord.sessionId },
					msg: "Failed to cache session",
				}));
			});
		}

		return sessionRecord;
	}

	/**
	 * Verify an authenticated session, called from
	 * `/client/authenticated/verify` after the operator forwards their
	 * dApp-signed token. Marks serverChecked=true on success so subsequent
	 * verifies fail loudly.
	 *
	 * The forwarded IP is treated exactly as it is for pow / image / puzzle:
	 * optional, and only compared against the issuing IP when the site has
	 * IP validation enabled, using that site's rules. Any Allow rule can mint
	 * one of these sessions, so a stricter contract here would break an
	 * integration that verifies every other token type fine.
	 */
	async verifyAuthenticatedSession({
		sessionId,
		siteKey,
		userAccount,
		ip,
		clientSessionId,
		ipValidationRules,
		ipInfoService,
		userAccessRulesStorage,
	}: {
		sessionId: string;
		siteKey: string;
		userAccount: string;
		ip: string | undefined;
		clientSessionId: string | undefined;
		ipValidationRules: IIPValidationRules | undefined;
		ipInfoService: IIpInfoService;
		userAccessRulesStorage?: AccessRulesStorage;
	}): Promise<{ verified: boolean; status: string; hostname?: string }> {
		const session = await this.db.getSessionRecordBySessionId(sessionId);
		if (!session) {
			return {
				verified: false,
				status: "API.USER_NOT_VERIFIED_NO_SOLUTION",
			};
		}
		if (session.captchaType !== CaptchaType.authenticated) {
			return {
				verified: false,
				status: "API.INCORRECT_CAPTCHA_TYPE",
			};
		}
		// An Allow rule on one site mints these sessions, so honouring one for
		// another site would let any customer pass every other customer's check.
		if (session.siteKey !== siteKey) {
			this.logger.warn(() => ({
				msg: "Authenticated session was issued for a different site key",
				data: { sessionId, siteKey, sessionSiteKey: session.siteKey },
			}));
			await this.db.recordRejectedVerifySiteKey(sessionId, siteKey);
			return {
				verified: false,
				status: "API.USER_NOT_VERIFIED_NO_SOLUTION",
			};
		}
		if (session.serverChecked) {
			return {
				verified: false,
				status: "API.USER_ALREADY_VERIFIED",
			};
		}
		// The token's own timestamp is not signed by the provider, so age is
		// measured from when this provider minted the session.
		const sessionAgeMs = Date.now() - new Date(session.createdAt).getTime();
		if (
			!(sessionAgeMs >= 0) ||
			sessionAgeMs > DEFAULT_AUTHENTICATED_SESSION_VERIFIED_TIMEOUT
		) {
			this.logger.info(() => ({
				msg: "Authenticated session too old to verify",
				data: { sessionId, sessionAgeMs },
			}));
			return {
				verified: false,
				status: "API.TIMESTAMP_TOO_OLD",
			};
		}
		if (ip && ipValidationRules?.enabled === true) {
			const ipValidation = await deepValidateIpAddress({
				ip,
				challengeIpAddress: getIpAddressFromComposite(session.ipAddress),
				logger: this.logger,
				ipInfoService,
				ipValidationRules,
			});
			if (!ipValidation.isValid) {
				this.logger.info(() => ({
					msg: "IP validation failed for authenticated session",
					data: { sessionId, ip, error: ipValidation.errorMessage },
				}));
				return {
					verified: false,
					status: "API.FAILED_IP_VALIDATION",
				};
			}
		}
		// Shared helper so the authenticated flow can't drift from the other
		// captcha types: a site that doesn't opt in to correlation is a no-op,
		// anything else — including "supplied but nothing recorded" — is a
		// mismatch.
		if (
			isClientSessionMismatch(
				clientSessionId,
				session.clientMetaData?.clientSessionId,
			)
		) {
			return {
				verified: false,
				status: "API.CLIENT_SESSION_MISMATCH",
			};
		}
		if (!(await this.db.claimSessionServerCheck(sessionId, siteKey))) {
			return {
				verified: false,
				status: "API.USER_ALREADY_VERIFIED",
			};
		}
		if (
			userAccessRulesStorage &&
			(await this.blockedAtVerify({
				session,
				siteKey,
				userAccount,
				userAccessRulesStorage,
			}))
		) {
			return {
				verified: false,
				status: "API.ACCESS_POLICY_BLOCK",
			};
		}
		const hostname = solvedOnHostname(session.currentUrl, session.headers);
		return {
			verified: true,
			status: "API.USER_VERIFIED",
			...(hostname && { hostname }),
		};
	}

	/**
	 * The block-at-verify (`deferToVerify`) rules the other token types run in
	 * their server verify. An authenticated session stores no JA4, so rules
	 * scoped to one cannot match here. A failed rule lookup lets the session
	 * through, as it does for the other types.
	 */
	private async blockedAtVerify({
		session,
		siteKey,
		userAccount,
		userAccessRulesStorage,
	}: {
		session: Session;
		siteKey: string;
		userAccount: string;
		userAccessRulesStorage: AccessRulesStorage;
	}): Promise<boolean> {
		let blockPolicy: AccessRule | undefined;
		try {
			blockPolicy = await this.checkForHardBlock({
				userAccessRulesStorage,
				challengeRecord: {
					dappAccount: siteKey,
					ipAddress: session.ipAddress,
					ja4: "",
				},
				userAccount,
				headers: session.headers ?? {},
				headHash: session.decryptedHeadHash,
				countryCode: session.ipInfo?.isValid
					? session.ipInfo.countryCode
					: undefined,
				asn: session.ipInfo?.isValid ? session.ipInfo.asnNumber : undefined,
			});
		} catch (error) {
			this.logger.warn(() => ({
				msg: "Failed to check user access policies in authenticated session verification",
				error,
			}));
			return false;
		}
		if (!blockPolicy) return false;
		this.logger.info(() => ({
			msg: "Authenticated session blocked by access policy at verify",
			data: { sessionId: session.sessionId, policy: blockPolicy },
		}));
		await this.updateSessionRecordWithCache(session.sessionId, {
			result: {
				status: CaptchaStatus.disapproved,
				reason: ResultReason.ACCESS_POLICY_BLOCK,
			},
			blocked: true,
			matchedRule: describeMatchedRule(blockPolicy),
		}).catch((error: unknown) => {
			this.logger.warn(() => ({
				msg: "Failed to record an access-policy block on an authenticated session",
				error,
			}));
		});
		return true;
	}

	async sendImageCaptcha(
		params?: Partial<ImageCaptchaSessionParams>,
	): Promise<GetFrictionlessCaptchaResponse> {
		return this.sendCaptcha(CaptchaType.image, params);
	}

	async sendPowCaptcha(
		params?: Partial<PowCaptchaSessionParams>,
	): Promise<GetFrictionlessCaptchaResponse> {
		return this.sendCaptcha(CaptchaType.pow, params);
	}

	async sendPuzzleCaptcha(
		params?: Partial<PuzzleCaptchaSessionParams>,
	): Promise<GetFrictionlessCaptchaResponse> {
		return this.sendCaptcha(CaptchaType.puzzle, params);
	}

	async sendIconOrderCaptcha(
		params?: Partial<Session>,
	): Promise<GetFrictionlessCaptchaResponse> {
		return this.sendCaptcha(CaptchaType.iconOrder, params);
	}

	/**
	 * Serve the type an access rule named. The routing machine is skipped so it
	 * cannot overrule the operator, but the enabled-type coercion and the
	 * user's own switches still apply.
	 */
	async sendAccessRuleCaptcha(
		captchaType: ConcreteCaptchaType,
		params?: Partial<Session>,
	): Promise<GetFrictionlessCaptchaResponse> {
		return this.sendCaptcha(captchaType, params, { route: false });
	}

	private async sendCaptcha(
		captchaType: ConcreteCaptchaType,
		params?: Partial<Session>,
		{ route = true }: { route?: boolean } = {},
	): Promise<GetFrictionlessCaptchaResponse> {
		const effectiveParams = { ...this.sessionParams, ...params };
		if (
			!effectiveParams.token ||
			effectiveParams.score === undefined ||
			effectiveParams.threshold === undefined ||
			!effectiveParams.scoreComponents ||
			!effectiveParams.ipAddress ||
			effectiveParams.siteKey === undefined
		) {
			throw new Error(
				`Session parameters must be set before sending a ${captchaType} captcha`,
			);
		}

		const baseline: RoutingMachineBaseline = {
			captchaType,
			solvedImagesCount:
				captchaType === CaptchaType.image
					? effectiveParams.solvedImagesCount
					: undefined,
			powDifficulty:
				captchaType === CaptchaType.pow
					? effectiveParams.powDifficulty
					: undefined,
		};
		const routed: RoutingMachineOutput =
			route && this.routingContext
				? await applyRouter({
						runner: this.decisionMachineRunner,
						counters: this.usageCounters,
						baseline,
						ctx: this.routingContext,
						logger: this.logger,
					})
				: baseline;

		// Resolved before the session is written, and after the router, so it is
		// the last word on captchaType. A session minted as a type we cannot
		// fulfil strands the user on INCORRECT_CAPTCHA_TYPE, since the
		// serve-time endpoints cannot substitute another type.
		const enabledCaptchaType = coerceToEnabledCaptchaType(
			routed.captchaType,
			this.allowedCaptchaTypes,
			this.logger,
		);
		const userSwitchedCaptchaType = switchTypeOnUserRequest(
			enabledCaptchaType,
			this.imageSwitchRequested,
			this.allowedCaptchaTypes,
		);
		const switchedByUser = userSwitchedCaptchaType !== enabledCaptchaType;
		const finalCaptchaType = this.refreshLimitSwitchEnabled
			? switchTypeAfterRefreshes(
					userSwitchedCaptchaType,
					effectiveParams.refreshCount,
					this.allowedCaptchaTypes,
				)
			: userSwitchedCaptchaType;
		const switchedByRefreshes = finalCaptchaType !== userSwitchedCaptchaType;
		// The routing-machine output schema only bounds the count as a positive
		// int, so clamp it to the sitekey's rounds here as every other sizing
		// path does. `effectiveParams` is already clamped by its caller.
		const requestedSolvedImagesCount =
			routed.solvedImagesCount ?? effectiveParams.solvedImagesCount;
		// Falls back to the schema defaults rather than skipping the clamp if
		// the bounds ever go missing: an unbounded round count is the worse
		// failure.
		const imageRoundsBounds: ImageRoundsBounds = this.routingContext ?? {};
		const finalSolvedImagesCount =
			finalCaptchaType === CaptchaType.image
				? requestedSolvedImagesCount !== undefined
					? clampImageRounds(requestedSolvedImagesCount, imageRoundsBounds)
					: requestedSolvedImagesCount
				: undefined;
		const finalPowDifficulty =
			finalCaptchaType === CaptchaType.pow
				? (routed.powDifficulty ?? effectiveParams.powDifficulty)
				: undefined;
		// A router that overrode the captcha type is the more specific
		// explanation of what was served, so its reason wins over the one the
		// score ladder left on the session params. Resolved here rather than
		// beside its use on the session record below, because the puzzle
		// overrides need it to tell an escalation from a missing measurement.
		const finalReason = switchedByUser
			? FrictionlessReason.PUZZLE_USER_SWITCH
			: switchedByRefreshes
				? FrictionlessReason.PUZZLE_REFRESH_LIMIT
				: ((routed.reason as FrictionlessReason | undefined) ??
					(effectiveParams.reason as FrictionlessReason | undefined));
		// Puzzle tunables persisted on the session so getPuzzleCaptchaChallenge
		// can layer them over the site defaults — that endpoint re-derives its
		// overrides from a live trafficFilter verdict, and a router- or
		// severity-chosen puzzle has no verdict to re-derive from. Two sources,
		// in precedence order: the difficulty ladder derived from the requested
		// round count, then explicit router overrides, which win.
		const finalPuzzleOverrides: Pick<
			Session,
			"puzzleTolerance" | "puzzle" | "puzzleLevel"
		> =
			finalCaptchaType === CaptchaType.puzzle
				? (() => {
						// The site's own ceiling on automatic escalation; 0 pins the
						// level to 0 so its configured puzzle settings render every time.
						const maxLevel = resolveMaxEscalationLevel(
							this.routingContext?.puzzleMaxDifficulty ??
								puzzleMaxDifficultyDefault,
							this.routingContext?.platform.isMobile ?? false,
						);
						const ceiling =
							finalReason === FrictionlessReason.OLD_TIMESTAMP
								? Math.min(maxLevel, MAX_STALE_PAYLOAD_LEVEL)
								: maxLevel;
						// Paths that measured nothing carry a fixed fallback round count,
						// not a severity, so they must not read as an escalation.
						const level =
							finalReason !== undefined &&
							NO_MEASUREMENT_REASONS.has(finalReason)
								? 0
								: severityToPuzzleDifficulty(
										requestedSolvedImagesCount,
										this.routingContext?.baseImageRounds ??
											this.config.captchas.solved.count,
										ceiling,
									);
						// Level 0 means nothing escalated this session: leave the session
						// bare so getPuzzleCaptchaChallenge falls back to the site's own
						// configured settings rather than ladder values.
						const difficulty =
							level > 0
								? samplePuzzleDifficulty(
										level,
										DEFAULT_RENDER_SETTINGS.holeDarken,
										ceiling,
									)
								: undefined;
						const tolerance = routed.puzzleTolerance ?? difficulty?.tolerance;
						const puzzle =
							routed.puzzle || difficulty
								? { ...(difficulty?.puzzle ?? {}), ...(routed.puzzle ?? {}) }
								: undefined;
						return {
							...(tolerance !== undefined && { puzzleTolerance: tolerance }),
							...(puzzle !== undefined && { puzzle }),
							...(difficulty !== undefined && {
								puzzleLevel: difficulty.level,
							}),
						};
					})()
				: {};
		const finalIconOrderOverrides: Pick<
			Session,
			"iconOrderTolerance" | "iconOrder"
		> =
			finalCaptchaType === CaptchaType.iconOrder
				? {
						...(routed.iconOrderTolerance !== undefined && {
							iconOrderTolerance: routed.iconOrderTolerance,
						}),
						...(routed.iconOrder && { iconOrder: routed.iconOrder }),
					}
				: {};
		const blocked =
			finalCaptchaType === CaptchaType.image
				? effectiveParams.blocked
				: undefined;

		const sessionRecord = await this.createSession({
			...effectiveParams,
			// Restated because the guard above narrows these on
			// `effectiveParams`, and a spread would widen them back.
			token: effectiveParams.token,
			score: effectiveParams.score,
			threshold: effectiveParams.threshold,
			scoreComponents: effectiveParams.scoreComponents,
			ipAddress: effectiveParams.ipAddress,
			siteKey: effectiveParams.siteKey,
			captchaType: finalCaptchaType,
			solvedImagesCount: finalSolvedImagesCount,
			powDifficulty: finalPowDifficulty,
			reason: finalReason,
			blocked,
			puzzleTolerance: finalPuzzleOverrides.puzzleTolerance,
			puzzle: finalPuzzleOverrides.puzzle,
			puzzleLevel: finalPuzzleOverrides.puzzleLevel,
			iconOrderTolerance: finalIconOrderOverrides.iconOrderTolerance,
			iconOrder: finalIconOrderOverrides.iconOrder,
			// Never set on this path; pinned so a stale value on
			// `effectiveParams` can't reach the record through the spread.
			deleted: undefined,
			isEscalation: undefined,
			originSessionId: undefined,
			escalationDepth: undefined,
		});

		// Fire-and-forget served-counter writes, only useful when a router is in
		// play.
		if (this.routingContext && this.usageCounters) {
			this.usageCounters.incrManyAsync(
				this.routingContext.dappAccount,
				buildAllWindowIncrements({
					kind: "served",
					captchaType: finalCaptchaType,
					ip: this.routingContext.ip,
					userAccount: this.routingContext.userAccount,
				}),
			);
		}

		return {
			[ApiParams.captchaType]: finalCaptchaType,
			[ApiParams.sessionId]: sessionRecord.sessionId,
			[ApiParams.status]: "ok",
			...dnsBeaconUrls(sessionRecord.sessionId),
			...(offersAudioAlternative(
				finalCaptchaType,
				this.audioAlternativeEnabled,
			) && { audioAlternativeAvailable: true }),
		};
	}

	/**
	 * `captchaType` is the challenge the request would have been served, so the
	 * recorded session agrees with the decision that was logged for it.
	 */
	async registerBlockedSession(
		captchaType: ConcreteCaptchaType,
		params?: Partial<Session>,
	): Promise<void> {
		const effectiveParams = { ...this.sessionParams, ...params };
		if (
			!effectiveParams.token ||
			effectiveParams.score === undefined ||
			effectiveParams.threshold === undefined ||
			!effectiveParams.scoreComponents ||
			!effectiveParams.ipAddress ||
			effectiveParams.siteKey === undefined
		) {
			throw new Error(
				"Session parameters must be set before calling registerBlockedSession",
			);
		}

		await this.createSession({
			...effectiveParams,
			token: effectiveParams.token,
			score: effectiveParams.score,
			threshold: effectiveParams.threshold,
			scoreComponents: effectiveParams.scoreComponents,
			ipAddress: effectiveParams.ipAddress,
			siteKey: effectiveParams.siteKey,
			captchaType,
			powDifficulty: undefined,
			blocked: true,
			deleted: true,
			puzzleTolerance: undefined,
			puzzle: undefined,
			iconOrderTolerance: undefined,
			iconOrder: undefined,
			isEscalation: undefined,
			originSessionId: undefined,
			escalationDepth: undefined,
		});
	}

	scoreIncreaseAccessPolicy(
		accessPolicy: AccessPolicy | undefined,
		baseBotScore: number,
		botScore: number,
		scoreComponents: ScoreComponents,
	): { score: number; scoreComponents: ScoreComponents } {
		const accessPolicyPenalty =
			accessPolicy?.frictionlessScore ||
			this.config.penalties.PENALTY_ACCESS_RULE;
		botScore += accessPolicyPenalty;
		return {
			score: botScore,
			scoreComponents: {
				...scoreComponents,
				accessPolicy: accessPolicyPenalty,
			},
		};
	}

	scoreIncreaseWebView(
		baseBotScore: number,
		botScore: number,
		scoreComponents: ScoreComponents,
	): { score: number; scoreComponents: ScoreComponents } {
		this.logger.debug(() => ({
			msg: "WebView detected",
		}));
		botScore += this.config.penalties.PENALTY_WEBVIEW;
		return {
			score: botScore,
			scoreComponents: {
				...scoreComponents,
				webView: this.config.penalties.PENALTY_WEBVIEW,
			},
		};
	}

	scoreIncreaseTimestamp(
		timestamp: number,
		baseBotScore: number,
		botScore: number,
		scoreComponents: ScoreComponents,
	): { score: number; scoreComponents: ScoreComponents } {
		this.logger.info(() => ({
			msg: "Timestamp is older than 10 minutes",
			data: { timestamp: new Date(timestamp) },
		}));
		botScore += this.config.penalties.PENALTY_OLD_TIMESTAMP;
		return {
			score: botScore,
			scoreComponents: {
				...scoreComponents,
				timeout: this.config.penalties.PENALTY_OLD_TIMESTAMP,
			},
		};
	}

	static timestampTooOld(timestamp: number): boolean {
		const now = Date.now();
		const diff = now - timestamp;
		return diff > DEFAULT_MAX_TIMESTAMP_AGE;
	}

	private redactKeyForLogging(key: string | undefined | null): string {
		if (!key) return "";

		const start = key.slice(0, 5);
		const middle = key.slice(
			Math.floor(key.length / 2) - 5,
			Math.floor(key.length / 2) + 5,
		);
		const end = key.slice(-5);

		return `${start}...${middle}...${end}`;
	}

	/**
	 * A single deterministic decrypt with the session's own RSA keypair + inner
	 * cipher config, resolved from the `detectorSessionId → bundleId` Redis
	 * binding. There is no legacy key pool: if the binding can't be resolved the
	 * caller fails closed (score treated as bot ⇒ PoW).
	 */
	async resolveDecryptAttempts(detectorSessionId?: string): Promise<{
		attempts: {
			key: string;
			format?: OpenDetectorFormat;
			innerConfig?: string;
			payloadLayout?: string;
			keyMap?: string;
		}[];
		bundleId?: string;
	}> {
		const bundle = await this.resolveBundleByDetectorSession(detectorSessionId);
		if (bundle) {
			return {
				attempts: [
					{
						key: bundle.key,
						format: bundle.format,
						innerConfig: bundle.innerConfig,
						payloadLayout: bundle.payloadLayout,
						keyMap: bundle.keyMap,
					},
				],
				bundleId: bundle.bundleId,
			};
		}
		return { attempts: [] };
	}

	async decryptPayload(
		token: string,
		headHash: string,
		detectorSessionId?: string,
	) {
		const { attempts: decryptKeys, bundleId } =
			await this.resolveDecryptAttempts(detectorSessionId);

		this.logger.debug(() => {
			return {
				msg: "Decrypting score",
				data: {
					keysLength: decryptKeys.length,
					bundleId,
					usingBundle: bundleId !== undefined,
				},
			};
		});

		// One decoded result rather than a local per field. What the detector
		// reports is its own business: the previous field-by-field unpacking
		// meant every new signal had to be threaded through here by hand, and
		// anything missed was dropped without a trace.
		let decrypted: DecodedDetectorPayload | undefined;
		let decryptionFailed = false;
		for (const [keyIndex, attempt] of decryptKeys.entries()) {
			try {
				this.logger.info(() => ({
					msg: "Attempting to decrypt score",
					data: {
						key: this.redactKeyForLogging(attempt.key),
					},
				}));
				const result =
					attempt.format === OPEN_DETECTOR_FORMAT
						? decodeOpenPayload(token, headHash, attempt.key)
						: await getBotScore({
								payload: token,
								headHash,
								privateKeyString: attempt.key,
								innerConfigEncoded: attempt.innerConfig,
								payloadLayoutEncoded: attempt.payloadLayout,
								keyMapEncoded: attempt.keyMap,
							});
				decrypted = result;
				if (result.outOfRangeDetectorIds) {
					recordOutOfRangeDetectorIds(result.outOfRangeDetectorIds);
					this.logger.warn(() => ({
						msg: "Dropped triggered-detector ids outside the catalogue",
						data: { count: result.outOfRangeDetectorIds },
					}));
				}
				this.logger.debug(() => ({
					msg: "Successfully decrypted score",
					data: {
						key: this.redactKeyForLogging(attempt.key),
						baseBotScore: result.baseBotScore,
						timestamp: result.timestamp,
						userId: result.userId,
						userAgent: result.userAgent,
						webView: result.isWebView,
						iFrame: result.isIframe,
						triggeredDetectors: result.triggeredDetectors,
						shadowDomPenalty: result.shadowDomPenalty,
						// Keys only. The values are the detector's output and
						// have no business in a log line.
						detectorData: Object.keys(result.d ?? {}),
					},
				}));
				break;
			} catch {
				if (keyIndex === decryptKeys.length - 1) {
					this.logger.warn(() => ({
						msg: "Error decrypting score: no more keys to try",
					}));
				}
			}
		}

		let baseBotScore = decrypted?.baseBotScore;
		let timestamp = decrypted?.timestamp;
		let decryptedHeadHash = decrypted?.decryptedHeadHash || "";
		if (
			baseBotScore === undefined ||
			Number.isNaN(baseBotScore) ||
			timestamp === undefined ||
			Number.isNaN(timestamp)
		) {
			this.logger.error(() => ({
				msg: "Error decrypting score: baseBotScore or timestamp is undefined",
			}));
			baseBotScore = 1;
			timestamp = 0;
			decryptedHeadHash = "";
			decryptionFailed = true;
		}

		this.logger.info(() => ({
			msg: "decryptPayload result",
			data: {
				baseBotScore,
				timestamp,
				userId: decrypted?.userId,
				userAgent: decrypted?.userAgent,
				webView: decrypted?.isWebView,
				iFrame: decrypted?.isIframe,
				decryptedHeadHash,
				decryptionFailed,
				shadowDomPenalty: decrypted?.shadowDomPenalty,
				detectorData: Object.keys(decrypted?.d ?? {}),
			},
		}));

		return {
			baseBotScore: Number(baseBotScore),
			timestamp: Number(timestamp),
			userId: decrypted?.userId,
			userAgent: decrypted?.userAgent,
			webView: decrypted?.isWebView ?? false,
			iFrame: decrypted?.isIframe ?? false,
			decryptedHeadHash,
			decryptionFailed,
			triggeredDetectors: decrypted?.triggeredDetectors,
			shadowDomPenalty: decrypted?.shadowDomPenalty,
			d: decrypted?.d,
			// Promoted onto the session so the later behavioural-data hop can
			// resolve the same keypair/inner cfg.
			bundleId,
		};
	}
}
