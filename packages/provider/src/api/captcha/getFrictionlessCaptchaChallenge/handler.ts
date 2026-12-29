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

import { ProsopoError } from "@prosopo/common";
import { summariseFingerprintProof } from "@prosopo/fingerprint/summary";
import {
	ApiParams,
	CaptchaType,
	type ConcreteCaptchaType,
	GetFrictionlessCaptchaChallengeRequestBody,
	ModeEnum,
	type ScoreComponents,
	isConcreteCaptchaType,
} from "@prosopo/types";
import type { ProviderEnvironment } from "@prosopo/types-env";
import {
	AccessPolicyType,
	type AccessRulesStorage,
	hashBypassKey,
} from "@prosopo/user-access-policy";
import { flatten, isProtectDeployment, sanitisePageUrl } from "@prosopo/util";
import { verifyWebBotAuth } from "@prosopo/web-bot-auth";
import type { NextFunction, Request, Response } from "express";
import { v4 as uuidv4 } from "uuid";
import { getCompositeIpAddress } from "../../../compositeIpAddress.js";
import type { AugmentedRequest } from "../../../express.js";
import {
	isAudioAlternativeEnabled,
	offersAudioAlternative,
} from "../../../tasks/audioAlternative.js";
import { coerceToEnabledCaptchaType } from "../../../tasks/captchaTypeSelection.js";
import { Tasks } from "../../../tasks/index.js";
import {
	attachPuzzleKey,
	puzzleKeySecret,
} from "../../../tasks/puzzle/puzzleKey.js";
import {
	deriveDevice,
	deriveTrafficPolicies,
} from "../../../utils/devicePlatform.js";
import { hashUserAgent } from "../../../utils/hashUserAgent.js";
import { hashUserIp } from "../../../utils/hashUserIp.js";
import { normalizeRequestIp } from "../../../utils/normalizeRequestIp.js";
import { getMaintenanceMode } from "../../admin/apiToggleMaintenanceModeEndpoint.js";
import {
	getRequestUserScope,
	normalizeHeadersForMatching,
} from "../../blacklistRequestInspector.js";
import { dnsBeaconUrls } from "../../dnsEventUrl.js";
import { errorCodeForReason } from "../../errorCodeForReason.js";
import {
	recordBotScore,
	recordDetectorTriggered,
	recordFrictionlessDecision,
} from "../../metrics.js";
import { rawTlsSignalsForSession } from "../../rawTlsSignalsMiddleware.js";
import { isReservedTestSiteKey } from "../../testSiteKey.js";
import { buildFrictionlessMaintenanceResponse } from "../maintenanceModeResponses.js";
import {
	applyTrafficFilterAtRequestTime,
	handleFrictionlessTrafficFilter,
} from "../trafficFilterRequestTime.js";
import { handleAccessPolicy } from "./accessPolicy.js";
import {
	isPuzzleImageSwitchAvailable,
	isRefreshLimitSwitchEnabled,
	resolveScoreLadder,
	resolveSiteAllowedCaptchaTypes,
} from "./constants.js";
import { runDecisionMachine } from "./decisionMachine.js";
import { decryptIncomingSimdReadings } from "./decryptSimdReadings.js";
import { decryptIncomingSolveDevice } from "./decryptSolveDevice.js";
import { attachHoneypot } from "./honeypotResponse.js";
import {
	isUserImageChoiceActive,
	resolveRefreshLineage,
} from "./refreshLineage.js";
import { resolveRetrySolveDevice } from "./retrySolveDevice.js";
import { resolveSessionDedup } from "./sessionDedup.js";
import {
	runConfiguredCaptchaTypeShortCircuit,
	runEmptyDetectorPoolPowFallback,
} from "./shortCircuit.js";
import { evaluateWebRtc } from "./webrtcSignal.js";

export default (
	env: ProviderEnvironment,
	userAccessRulesStorage: AccessRulesStorage,
) =>
	async (
		req: Request & AugmentedRequest,
		res: Response,
		next: NextFunction,
	) => {
		try {
			res.on("finish", () => {
				req.logger.info(() => ({
					msg: "Frictionless response finished",
					data: {
						status: res.statusCode,
						path: req.path,
						method: req.method,
					},
				}));
			});

			const {
				token,
				headHash,
				dapp,
				user,
				mode,
				simdReadings,
				behavioralData,
				detectorSessionId,
				currentUrl: reportedCurrentUrl,
				iframeUrl: reportedIframeUrl,
				clientSessionId,
				refreshOf,
				retryOf,
				switchToImage,
				switchToPuzzle,
				fingerprintProof,
				widgetSlot,
				bypassKey,
				webrtc: webrtcReport,
				detectorLoadFailure: reportedDetectorLoadFailure,
			} = GetFrictionlessCaptchaChallengeRequestBody.parse(req.body);
			const bypassKeyHash = bypassKey ? hashBypassKey(bypassKey) : undefined;

			// Recorded on the session and copied onto whichever captcha record it
			// leads to, so the device bucket exists for image and puzzle solves
			// too. Not handed to the routing machine here: counter rules naming
			// `deviceBucket` are written for the PoW-submit stage.
			const fingerprintSummary = summariseFingerprintProof(fingerprintProof);

			// Re-sanitise whatever the client reported: keep only scheme + host
			// + path and drop the query string, fragment and any embedded
			// credentials so we never persist secrets carried in the page URL.
			// undefined when the field is absent or not a usable http(s) URL —
			// the decision machine treats that as "not reported" and forces an
			// image captcha.
			//
			// `iframeUrl` is only populated when the widget was embedded and
			// is optional — its absence just means "widget was the top frame".
			// It's not gated in the decision machine; recorded for analytics.
			const currentUrl = sanitisePageUrl(reportedCurrentUrl);
			const iframeUrl = sanitisePageUrl(reportedIframeUrl);
			// Cheap boolean tag ("is the widget being loaded through Protect's
			// site-wide iframe endpoint?") derived from the two sanitised
			// URLs so downstream analytics can filter Protect sessions
			// without re-parsing hosts. Only persisted when true — see the
			// sparse index on {isProtect, createdAt}.
			const isProtect = isProtectDeployment(currentUrl, iframeUrl);

			// Sessions need a unique, truthy token for dedup, so synthesise one
			// when the client had no detector to produce it. The raw `token` is
			// what the decision machine's missing-token gate reads.
			const sessionToken = token || `notoken-${uuidv4()}`;
			const detectorLoadFailure = token
				? undefined
				: reportedDetectorLoadFailure;

			const normalizedIp = normalizeRequestIp(req.ip, req.logger);
			if (env.pair) {
				attachPuzzleKey(res, normalizedIp, puzzleKeySecret(env.pair));
			}
			// Always persist a concrete mode on the session — the client only
			// sends `mode` when it wants to opt into invisible; visible is the
			// implicit default. Previously the visible path collapsed to
			// `undefined` and never reached the record, so the DB had zero
			// sessions with `mode` set, making it impossible to distinguish
			// visible from invisible traffic in analytics or to correlate
			// widget-bypass symptoms (empty checkbox coords, missing
			// behaviouralData) with invisible-mode deployments.
			const sessionMode: ModeEnum =
				mode === ModeEnum.invisible ? ModeEnum.invisible : ModeEnum.visible;

			req.logger.info(() => ({
				msg: "Frictionless handler entry",
				data: {
					token,
					user,
					dapp,
					normalizedIp,
					ja4: req.ja4,
					path: req.path,
					method: req.method,
					mode: sessionMode,
				},
			}));

			// Maintenance mode: short-circuit before constructing Tasks. The
			// Tasks constructor calls `env.getDb()`, which throws when `env.db`
			// is undefined (the maintenance-mode case). The matching
			// /captcha/{type} and /submit/{type} endpoints also short-circuit so
			// the captcha widget keeps rendering while Mongo is unavailable.
			if (getMaintenanceMode()) {
				req.logger.info(() => ({
					msg: "Maintenance mode active - returning dummy PoW captcha session",
					data: { dapp, user },
				}));
				return res.json(
					buildFrictionlessMaintenanceResponse(
						CaptchaType.pow,
						env.config.host,
					),
				);
			}

			// Reserved CI test site keys: serve an invisible PoW session
			// (no DB record required) so the flow is deterministic and
			// non-interactive. The verdict is forced at /submit/pow and
			// /verify based on which reserved key it is. Checked before
			// any async work so the test path stays free of decrypts /
			// DB lookups.
			if (isReservedTestSiteKey(dapp)) {
				req.logger.warn(() => ({
					msg: "Reserved TEST site key - returning invisible PoW session",
					data: { dapp, user },
				}));
				return res.json(
					buildFrictionlessMaintenanceResponse(
						CaptchaType.pow,
						env.config.host,
					),
				);
			}

			const tasks = new Tasks(env, req.logger);
			const userSitekeyIpHash = hashUserIp(
				user,
				normalizedIp,
				dapp,
				widgetSlot,
			);

			// Fan out the independent async dependencies in parallel: the
			// SIMD reading and behavioural decrypts, session dedup lookup, and
			// the client record fetch. The original sequential ordering
			// paid for each in series on every request and dominated p50
			// on the hottest endpoint. Errors in any branch surface via
			// Promise.all rejection, which the outer catch already
			// handles.
			const [
				decodedSimdReadings,
				frictionlessSolveDevice,
				{ existingToken, dedup },
				clientRecord,
				webrtc,
			] = await Promise.all([
				decryptIncomingSimdReadings(
					tasks.frictionlessManager,
					simdReadings,
					detectorSessionId,
					normalizedIp,
				),
				// Behavioural data must never fail the request.
				decryptIncomingSolveDevice(
					tasks.frictionlessManager,
					behavioralData,
					detectorSessionId,
					normalizedIp,
				).catch((err: unknown) => {
					req.logger.warn(() => ({
						err,
						msg: "Failed to read the frictionless behavioural data",
					}));
					return undefined;
				}),
				resolveSessionDedup(tasks, token, userSitekeyIpHash, req.logger),
				tasks.db.getClientRecord(dapp),
				evaluateWebRtc({
					report: webrtcReport,
					requestIp: normalizedIp,
					socketPath: env.config.stunProbe?.socketPath,
					ipInfoService: env.ipInfoService,
					logger: req.logger,
				}),
			]);

			if (existingToken) {
				req.logger.info(() => ({
					token: existingToken,
					msg: "Token has already been used",
				}));
				return next(
					new ProsopoError({
						code: "INVALID_REQUEST",
						errorSite: "PROV-5",
						message: "BadRequest",
						context: { siteKey: dapp, user },
					}),
				);
			}

			if (!clientRecord) {
				return next(
					new ProsopoError({
						code: "SITE_KEY_NOT_REGISTERED",
						errorSite: "PROV-6",
						context: { siteKey: dapp },
					}),
				);
			}

			const audioAlternativeEnabled = isAudioAlternativeEnabled(
				clientRecord.settings,
			);
			tasks.frictionlessManager.setAudioAlternativeEnabled(
				audioAlternativeEnabled,
			);
			const allowedCaptchaTypes = resolveSiteAllowedCaptchaTypes(
				clientRecord.settings,
				clientRecord.tier,
			);
			tasks.frictionlessManager.setAllowedCaptchaTypes(allowedCaptchaTypes);

			// Web Bot Auth (RFC 9421): if the request carries a valid Ed25519
			// signature and the signer's JWKS at /.well-known/http-message-
			// signatures-directory verifies it, promote the canonical signer
			// URL onto the userScope so `webBotAuthAgent` access rules can
			// match on the verified identity. Unsigned traffic falls through
			// with webBotAuthAgent=undefined and hits the normal detector
			// stack.
			const webBotAuth = await verifyWebBotAuth(
				{
					method: req.method,
					url: `https://${req.headers.host ?? ""}${req.originalUrl ?? req.url}`,
					headers: flatten(req.headers),
				},
				{
					allowLocalSigners:
						process.env.NODE_ENV === "test" ||
						process.env.NODE_ENV === "development",
				},
			);
			if (
				!webBotAuth.verified &&
				webBotAuth.reason !== "no-signature-headers"
			) {
				req.logger.info(() => ({
					msg: "Web Bot Auth signature rejected",
					data: {
						reason: webBotAuth.reason,
						signatureAgent: req.headers["signature-agent"],
					},
				}));
			}
			const verifiedSignerUrl = webBotAuth.verified
				? webBotAuth.signerUrl
				: undefined;

			if (dedup) {
				// A reused session must still honour an active user access policy
				// AND the configured routing machine. This fast-path returns
				// before handleAccessPolicy / runDecisionMachine below, so a
				// cached session whose captchaType conflicts with either gate —
				// e.g. an IP rate-limit rule forcing `image`, or a routing
				// machine published after this dedup pointer was minted that
				// now wants `puzzle` — would be served as-is and then either
				// hard-rejected at the /captcha/{type} gate with
				// INCORRECT_CAPTCHA_TYPE or escalated by the post-PoW router
				// into a session the widget can't follow. Re-check both here
				// and on conflict evict the stale session so the request falls
				// through to the access policy / decision machine, which will
				// re-derive the correct captcha type.
				const dedupCountryCode =
					req.ipInfo && "isValid" in req.ipInfo && req.ipInfo.isValid
						? req.ipInfo.countryCode
						: undefined;
				const dedupAsn =
					req.ipInfo && "isValid" in req.ipInfo && req.ipInfo.isValid
						? req.ipInfo.asnNumber
						: undefined;
				const dedupFlatHeaders = flatten(req.headers);
				const dedupUserAgent = String(req.headers["user-agent"] ?? "");
				const dedupTrafficPolicies = deriveTrafficPolicies(
					clientRecord.settings?.trafficFilter,
				);
				const dedupUserScope = getRequestUserScope({
					requestHeaders: dedupFlatHeaders,
					ja4: req.ja4,
					ip: normalizedIp,
					user,
					countryCode: dedupCountryCode,
					asn: dedupAsn,
					webBotAuthAgent: verifiedSignerUrl,
					bypassKeyHash,
				});
				// Skip deferToVerify policies — they enforce at verify time
				// only; using them here to invalidate a dedup session would
				// prematurely eject a user whose frictionless flow should
				// complete normally before the block fires downstream.
				const dedupAccessPolicy = (
					await tasks.frictionlessManager.getPrioritisedAccessPolicies({
						userAccessRulesStorage,
						clientId: dapp,
						userScope: dedupUserScope,
						requestHeaders: normalizeHeadersForMatching(req.headers),
					})
				).find((p) => !p.deferToVerify);
				// A request that now matches an Allow rule gets a fresh authenticated
				// session instead of its old challenge.
				const dedupConflictsWithPolicy =
					dedupAccessPolicy !== undefined &&
					(dedupAccessPolicy.type === AccessPolicyType.Block ||
						dedupAccessPolicy.type === AccessPolicyType.Allow ||
						(dedupAccessPolicy.captchaType !== undefined &&
							dedupAccessPolicy.captchaType !== dedup.captchaType));

				// Ask the routing machine (if any) what it would pick now,
				// using the cached session's signals as the baseline. If it
				// disagrees with the cached captchaType, evict.
				//
				// The router input intentionally mirrors the inputs the cached
				// session was created under: `score` and `webView` come from
				// the persisted session, the rest (UA, JA4, country, mobile)
				// come from the current request. A routing machine that only
				// reads the captchaType (e.g. blanket-escalate-to-puzzle) will
				// behave identically. One that mixes per-request signals with
				// session-derived ones gets the request-time view of every
				// input that's available without re-decrypting the payload.
				const cachedCaptchaType = dedup.captchaType as ConcreteCaptchaType;
				const dedupRouted = normalizedIp
					? await tasks.frictionlessManager.applyRoutingMachine(
							{
								captchaType: cachedCaptchaType,
								...(dedup.session.solvedImagesCount !== undefined && {
									solvedImagesCount: dedup.session.solvedImagesCount,
								}),
								...(dedup.session.powDifficulty !== undefined && {
									powDifficulty: dedup.session.powDifficulty,
								}),
							},
							{
								dappAccount: dapp,
								userAccount: user,
								ip: normalizedIp,
								...(dedupCountryCode && { countryCode: dedupCountryCode }),
								score: dedup.session.score,
								platform: deriveDevice({
									userAgent: dedupUserAgent,
									headers: dedupFlatHeaders,
									ipInfo: req.ipInfo,
									tcpMss: req.tcpMss,
									webView: dedup.session.webView,
								}).platform,
								// Session-derived, like `score` and `webView` above:
								// the replay never re-decrypts a payload.
								...(dedup.session.d !== undefined && {
									d: dedup.session.d,
								}),
								raw: {
									headers: dedupFlatHeaders,
									userAgent: dedupUserAgent,
									...(req.ja4 && { ja4: req.ja4 }),
									// Timing values are per-connection so they come from
									// the current request even in the dedup replay path —
									// dedup.session was created on a different TCP conn.
									...(req.tcpToChelloUs !== undefined && {
										tcpToChelloUs: req.tcpToChelloUs,
									}),
									...(req.chelloToHandshakeUs !== undefined && {
										chelloToHandshakeUs: req.chelloToHandshakeUs,
									}),
									...rawTlsSignalsForSession(req),
									// The replayed session may predate the probe, so this
									// request's own report is preferred.
									...((webrtc ?? dedup.session.webrtc) && {
										webrtc: webrtc ?? dedup.session.webrtc,
									}),
									// req.ipInfo is the per-request ipapi lookup. Only
									// surface it into `raw` when the lookup succeeded —
									// an `isValid:false` payload just means the middleware
									// errored and none of the threat flags are populated,
									// so pushing it in would give the routing machine
									// nothing to reason on and waste bytes across the
									// wire.
									...(req.ipInfo &&
										"isValid" in req.ipInfo &&
										req.ipInfo.isValid && { ipInfo: req.ipInfo }),
									// currentUrl / iframeUrl use the cached session's
									// values to match the rest of the dedup routing input
									// (score, webView, captchaType are all pulled from
									// dedup).
									...(dedup.session.currentUrl && {
										currentUrl: dedup.session.currentUrl,
									}),
									...(dedup.session.iframeUrl && {
										iframeUrl: dedup.session.iframeUrl,
									}),
									...(dedupTrafficPolicies && {
										trafficPolicies: dedupTrafficPolicies,
									}),
									...(clientRecord.settings?.detectionRuleActions && {
										detectionRuleActions:
											clientRecord.settings.detectionRuleActions,
									}),
									mode: dedup.session.mode ?? sessionMode,
									...(clientRecord.settings?.mode && {
										siteMode: clientRecord.settings.mode,
									}),
									...(clientRecord.settings?.siteProfile && {
										siteProfile: clientRecord.settings.siteProfile,
									}),
									...(dedup.session.scoreComponents?.triggeredDetectors?.length
										? {
												triggeredDetectors:
													dedup.session.scoreComponents.triggeredDetectors,
											}
										: {}),
								},
							},
						)
					: { captchaType: cachedCaptchaType };
				// Compared after coercion, as `sendCaptcha` would mint it, so a router
				// that keeps asking for a disallowed type doesn't evict every reuse.
				// A rule that names the type overrules the router here too, as it
				// does when the session is first minted.
				const dedupConflictsWithRouting =
					!isConcreteCaptchaType(dedupAccessPolicy?.captchaType) &&
					coerceToEnabledCaptchaType(
						dedupRouted.captchaType,
						allowedCaptchaTypes,
					) !== cachedCaptchaType;
				// Catches sessions minted before the site's allowed types changed.
				const dedupConflictsWithAllowedTypes =
					coerceToEnabledCaptchaType(cachedCaptchaType, allowedCaptchaTypes) !==
					cachedCaptchaType;

				// The reused session's `bundleId` is what the provider will
				// use to decrypt every later behavioural / SIMD payload for
				// this session (via resolveBundleBySessionId). But the client
				// on this request just did a fresh /detector/assign that
				// bound `detectorSessionId` to the bundle this caller now
				// resolves to, which need not be the one the cached session
				// stored. If we hand the client the
				// cached sessionId, every later hop encrypts with the fresh
				// detector's public key and the provider tries to decrypt
				// with the cached bundle's private key, yielding
				// ERR_OSSL_RSA_OAEP_DECODING_ERROR and an escalation via the
				// DM's empty-BDP rule. Evict on mismatch so the fresh-session
				// path below re-binds `bundleId` from the current
				// detectorSessionId. When the incoming detectorSessionId
				// binding has expired (Redis TTL) we cannot see the fresh
				// bundleId; fall through to reuse rather than evict
				// unconditionally — the widget will still be re-bootstrapped
				// on the next retry.
				let dedupConflictsWithBundle = false;
				let dedupIncomingBundleId: string | undefined;
				if (detectorSessionId && dedup.session.bundleId) {
					const incoming =
						await tasks.frictionlessManager.resolveBundleByDetectorSession(
							detectorSessionId,
							normalizedIp,
						);
					dedupIncomingBundleId = incoming?.bundleId;
					if (
						dedupIncomingBundleId !== undefined &&
						dedupIncomingBundleId !== dedup.session.bundleId
					) {
						dedupConflictsWithBundle = true;
					}
				}

				if (
					dedupConflictsWithPolicy ||
					dedupConflictsWithRouting ||
					dedupConflictsWithAllowedTypes
				) {
					req.logger.info(() => ({
						msg: "Evicting reused session: cached captchaType conflicts with access policy, routing machine or allowed types",
						data: {
							userSitekeyIpHash,
							sessionId: dedup.sessionId,
							cachedCaptchaType: dedup.captchaType,
							...(dedupConflictsWithPolicy && {
								policyType: dedupAccessPolicy?.type,
								policyCaptchaType: dedupAccessPolicy?.captchaType,
							}),
							...(dedupConflictsWithRouting && {
								routedCaptchaType: dedupRouted.captchaType,
							}),
							...(dedupConflictsWithAllowedTypes && {
								allowedCaptchaTypes,
							}),
						},
					}));
					// Mongo is authoritative for dedup (see resolveSessionDedup): mark
					// the stale session deleted so the next request doesn't re-reuse it,
					// and drop the Redis pointers up front to avoid a resurrection race.
					await tasks.db.checkAndRemoveSession(dedup.sessionId);
					await Promise.all([
						tasks.writeQueue?.invalidateCachedSession(dedup.sessionId) ??
							Promise.resolve(),
						tasks.writeQueue?.invalidateCachedSessionByHash(
							userSitekeyIpHash,
						) ?? Promise.resolve(),
					]);
				} else {
					// Bundle-only mismatch: rebind the cached session's `bundleId`
					// in-place rather than evicting and minting fresh. Evicting
					// races concurrent /captcha/{type} + solution calls the widget
					// already has in flight for `dedup.sessionId` — those calls
					// look the session up mid-request and get `No session found`
					// → `INCORRECT_CAPTCHA_TYPE` → 400. The rate reached ~21%
					// of the heaviest sitekey's /captcha/pow post-hotfix
					// (baseline 0.3%) until this branch was added. captchaType,
					// score, threshold etc. are untouched — only the bundleId
					// flips to the fresh detector's key so future SIMD /
					// behavioural decrypts on this session work. Cache-first
					// write-behind so the reuse response below already reflects
					// the update for any same-request read.
					if (dedupConflictsWithBundle && dedupIncomingBundleId) {
						req.logger.info(() => ({
							msg: "Rebinding reused session bundleId to match incoming detector",
							data: {
								userSitekeyIpHash,
								sessionId: dedup.sessionId,
								cachedBundleId: dedup.session.bundleId,
								incomingBundleId: dedupIncomingBundleId,
							},
						}));
						await tasks.frictionlessManager.updateSessionRecordWithCache(
							dedup.sessionId,
							{ bundleId: dedupIncomingBundleId },
						);
					}
					req.logger.info(() => ({
						msg: "Reusing existing session for user-IP-sitekey combination",
						data: {
							userSitekeyIpHash,
							sessionId: dedup.sessionId,
							captchaType: dedup.captchaType,
						},
					}));
					req.logger.info(() => ({
						msg: "Frictionless decision",
						data: {
							decision: "reuse_session",
							captchaType: dedup.captchaType,
							sessionId: dedup.sessionId,
						},
					}));
					recordFrictionlessDecision("reuse_session");
					attachHoneypot(res, clientRecord);
					return res.json({
						[ApiParams.captchaType]: dedup.captchaType as ConcreteCaptchaType,
						[ApiParams.sessionId]: dedup.sessionId,
						[ApiParams.status]: "ok",
						...dnsBeaconUrls(dedup.sessionId),
						...(offersAudioAlternative(
							dedup.captchaType,
							audioAlternativeEnabled,
						) && { audioAlternativeAvailable: true }),
					});
				}
			}

			const ipAddress = getCompositeIpAddress(normalizedIp);
			const flatHeaders = flatten(req.headers);
			const countryCode =
				req.ipInfo && "isValid" in req.ipInfo && req.ipInfo.isValid
					? req.ipInfo.countryCode
					: undefined;
			const asn =
				req.ipInfo && "isValid" in req.ipInfo && req.ipInfo.isValid
					? req.ipInfo.asnNumber
					: undefined;

			// Ahead of the short-circuits, so a site pinned to puzzle can still be
			// switched to image and still has its refreshes recorded.
			const refresh = await resolveRefreshLineage({
				db: tasks.db,
				refreshOf,
				siteKey: dapp,
				userSitekeyIpHash,
				now: new Date(),
			});
			// A retry that cannot be checked is served as a fresh session.
			const retry = await resolveRetrySolveDevice(tasks.db, {
				retryOf,
				siteKey: dapp,
				userAccount: user,
				ipAddress,
				userAgent: String(req.headers["user-agent"] ?? ""),
				ja4: req.ja4,
			}).catch((err: unknown) => {
				req.logger.warn(() => ({
					err,
					msg: "Failed to resolve the puzzle a retry replaces",
				}));
				return undefined;
			});
			// A failed solve's readings outrank what the widget saw before any
			// challenge was shown.
			const solveDevice = retry?.solveDevice ?? frictionlessSolveDevice;
			tasks.frictionlessManager.setImageSwitchRequested(
				isUserImageChoiceActive(
					{ switchToImage, switchToPuzzle },
					refresh,
					isPuzzleImageSwitchAvailable(clientRecord.settings),
				),
			);
			tasks.frictionlessManager.setRefreshLimitSwitchEnabled(
				isRefreshLimitSwitchEnabled(clientRecord.settings),
			);

			const shortCircuitInput = {
				tasks,
				env,
				clientRecord,
				token,
				dapp,
				ipAddress,
				requestIp: normalizedIp,
				ipInfo: req.ipInfo,
				flatHeaders,
				sessionMode,
				userSitekeyIpHash,
				requestId: req.requestId,
				logger: req.logger,
				// Thread the client's detector session id through so the
				// bypass paths (configured-captchaType + empty-pool pow
				// fallback) can promote the resolved bundleId onto the
				// session and enable later SIMD / BDP attach to decrypt.
				...(detectorSessionId && { detectorSessionId }),
				...(req.tcpToChelloUs !== undefined && {
					tcpToChelloUs: req.tcpToChelloUs,
				}),
				...(req.chelloToHandshakeUs !== undefined && {
					chelloToHandshakeUs: req.chelloToHandshakeUs,
				}),
				...rawTlsSignalsForSession(req),
				...(refresh && { refresh: refresh.lineage }),
				...(retry && { retry }),
				...(solveDevice && { solveDevice }),
				...(webrtc && { webrtc }),
				...(verifiedSignerUrl && { webBotAuthAgent: verifiedSignerUrl }),
			};

			const userScope = getRequestUserScope({
				requestHeaders: flatten(req.headers),
				ja4: req.ja4,
				ip: normalizedIp,
				user,
				countryCode,
				asn,
				webBotAuthAgent: verifiedSignerUrl,
				bypassKeyHash,
			});
			const lookupAccessPolicies = () =>
				tasks.frictionlessManager.getPrioritisedAccessPolicies({
					userAccessRulesStorage,
					clientId: dapp,
					userScope,
					requestHeaders: normalizeHeadersForMatching(req.headers),
				});

			// Authenticated fast-path. Fires when any non-deferToVerify Allow
			// rule matches the userScope — the qualifier can be a verified
			// Web Bot Auth agent, an IP CIDR, a JA4 fingerprint, a UA
			// substring, an ASN, a country, a site bypass key, or any
			// combination. Web Bot Auth is one of the ways to qualify, not the
			// only one.
			//
			// Skips decrypt/detect/decision-machine entirely, mints an
			// authenticated session with `serverChecked: false`, and the
			// operator's `/client/authenticated/verify` call is what marks
			// it consumed. deferToVerify policies are ignored here for the
			// same reason the ordinary flow ignores them at frictionless
			// entry — they enforce at verify time only.
			//
			// A Block or Restrict policy on the same match set always wins
			// (severity outranks Allow) so an operator who wrote both
			// "allow /24" and "block 10.0.0.5" gets what they asked for.
			const respondIfAllowed = async (
				accessPolicies: Awaited<ReturnType<typeof lookupAccessPolicies>>,
			) => {
				const blockingPolicy = accessPolicies.find(
					(p) =>
						!p.deferToVerify &&
						(p.type === AccessPolicyType.Block ||
							p.type === AccessPolicyType.Restrict),
				);
				const allowingPolicy = blockingPolicy
					? undefined
					: accessPolicies.find(
							(p) => !p.deferToVerify && p.type === AccessPolicyType.Allow,
						);
				if (!allowingPolicy) return null;
				const authenticatedSession =
					await tasks.frictionlessManager.createAuthenticatedSession({
						token: sessionToken,
						ipAddress,
						// Undefined when the Allow was matched by IP / JA4 / UA
						// instead of webBotAuthAgent. The session field stays
						// unset in that case so verify-side observability
						// distinguishes "verified signer" from "trusted IP".
						webBotAuthAgent: verifiedSignerUrl,
						siteKey: dapp,
						userSitekeyIpHash,
						headers: flatHeaders,
						ipInfo:
							req.ipInfo && "isValid" in req.ipInfo && req.ipInfo.isValid
								? req.ipInfo
								: undefined,
						clientSessionId,
					});
				req.logger.info(() => ({
					msg: "Frictionless decision",
					data: {
						decision: "authenticated_allow_rule",
						captchaType: CaptchaType.authenticated,
						sessionId: authenticatedSession.sessionId,
						webBotAuthAgent: verifiedSignerUrl,
						ruleType: allowingPolicy.description,
					},
				}));
				recordFrictionlessDecision("authenticated_allow_rule");
				attachHoneypot(res, clientRecord);
				return res.json({
					[ApiParams.captchaType]: CaptchaType.authenticated,
					[ApiParams.sessionId]: authenticatedSession.sessionId,
					[ApiParams.status]: "ok",
					...dnsBeaconUrls(authenticatedSession.sessionId),
					...(verifiedSignerUrl && { agent: verifiedSignerUrl }),
				});
			};

			// A verified agent's identity is all its rules need, so they are
			// settled before a configured captcha type or an empty detector pool
			// can hand it a challenge. Unsigned traffic skips this lookup.
			const signerAccessPolicies = verifiedSignerUrl
				? await lookupAccessPolicies()
				: undefined;
			if (signerAccessPolicies) {
				const signerBlockPolicy = signerAccessPolicies.find(
					(p) => !p.deferToVerify && p.type === AccessPolicyType.Block,
				);
				if (signerBlockPolicy) {
					tasks.frictionlessManager.setSessionParams({
						token: sessionToken,
						score: 0,
						threshold: 0,
						scoreComponents: { baseScore: 0 },
						ipAddress,
						webView: false,
						iFrame: false,
						decryptedHeadHash: "",
						siteKey: dapp,
						ipInfo: req.ipInfo,
						headers: flatHeaders,
						mode: sessionMode,
						webBotAuthAgent: verifiedSignerUrl,
					});
					const blockOutcome = await handleAccessPolicy(
						{
							tasks,
							clientRecord,
							userAccessPolicy: signerBlockPolicy,
							baseBotScore: 0,
							botScore: 0,
							scoreComponents: { baseScore: 0 },
							userSitekeyIpHash,
							dapp,
							ipInfo: req.ipInfo,
							flatHeaders,
							logger: req.logger,
							userScope,
						},
						res,
					);
					if (blockOutcome.handled) return blockOutcome.response;
				}
				const allowedSignerResponse =
					await respondIfAllowed(signerAccessPolicies);
				if (allowedSignerResponse) return allowedSignerResponse;
			}

			const shortCircuitResponse = await runConfiguredCaptchaTypeShortCircuit(
				shortCircuitInput,
				res,
			);
			if (shortCircuitResponse) return shortCircuitResponse;

			// This provider has no bundles to assign, so no client could have run
			// detection — serve a real PoW challenge.
			const emptyPoolResponse = await runEmptyDetectorPoolPowFallback(
				shortCircuitInput,
				res,
			);
			if (emptyPoolResponse) return emptyPoolResponse;

			const lScore = tasks.frictionlessManager.checkLangRules(
				req.headers["accept-language"] || "",
			);

			// Fan out the three independent post-shortcircuit awaits:
			// payload decrypt (CPU-bound crypto), validation (cheap
			// async), and the Redis-backed access-policy lookup. None of
			// them depends on the others' outputs — running them in
			// series previously added up to ~50-80ms on the hot path.
			const [decryptedPayload, validation, accessPolicies] = await Promise.all([
				tasks.frictionlessManager.decryptPayload(
					token,
					headHash,
					detectorSessionId,
					normalizedIp,
				),
				tasks.frictionlessManager.isValidRequest({
					clientSettings: clientRecord,
					requestedCaptchaType: CaptchaType.frictionless,
					env,
				}),
				signerAccessPolicies ?? lookupAccessPolicies(),
			]);

			const allowedResponse = await respondIfAllowed(accessPolicies);
			if (allowedResponse) return allowedResponse;

			const {
				baseBotScore: rawBaseBotScore,
				timestamp: rawTimestamp,
				userId: rawUserId,
				userAgent: rawUserAgent,
				webView,
				iFrame,
				decryptedHeadHash,
				decryptionFailed: rawDecryptionFailed,
				triggeredDetectors,
				shadowDomPenalty,
				d,
				bundleId,
			} = decryptedPayload;

			// Test-only override: cypress can't produce a server-decryptable
			// detector token (no public-key exchange in the test bundle), so
			// `decryptionFailed` always trips and the frictionless flow's UA
			// + score + timestamp gates short-circuit every request to image.
			// With this env var set, synthesise the decrypted-payload values
			// from the live request so the flow reaches the default-PoW path
			// — which is what production hits when the bot detector is happy
			// and lets cypress exercise the post-PoW route() escalation.
			// Explicitly named so it can't be set in prod by accident.
			const detectorOverride =
				process.env.PROSOPO_TEST_FRICTIONLESS_DETECTOR_OVERRIDE === "1";
			const baseBotScore = detectorOverride ? 0 : rawBaseBotScore;
			const timestamp = detectorOverride ? Date.now() : rawTimestamp;
			const userId = detectorOverride
				? (req.headers["prosopo-user"] as string | undefined)
				: rawUserId;
			// `runUserAgentMismatchCheck` compares the *hashed* request UA to
			// `input.userAgent`, so the synthesised override must already be
			// hashed for the equality check to clear.
			const userAgent = detectorOverride
				? hashUserAgent((req.headers["user-agent"] as string) ?? "")
				: rawUserAgent;
			const decryptionFailed = detectorOverride ? false : rawDecryptionFailed;

			req.logger.debug(() => ({
				msg: "Decrypted payload",
				data: {
					baseBotScore,
					timestamp,
					userId,
					userAgent,
					webView,
					...(detectorOverride && { detectorOverride: true }),
				},
			}));

			let botScore = baseBotScore + lScore;

			const { valid, reason } = validation;

			if (!valid) {
				return next(
					new ProsopoError({
						code: errorCodeForReason(reason),
						errorSite: "PROV-80",
						context: { siteKey: dapp, user },
					}),
				);
			}

			recordBotScore(botScore);
			if (triggeredDetectors && triggeredDetectors.length > 0) {
				recordDetectorTriggered(triggeredDetectors);
			}

			// Both rungs of the score ladder. `resolveScoreLadder` tolerates the
			// pre-ladder shape (a bare number) so a client record that predates
			// the migration still routes rather than throwing.
			const { botThreshold, botImageThreshold } = resolveScoreLadder(
				clientRecord.settings?.frictionlessThreshold,
			);

			let scoreComponents: ScoreComponents = {
				baseScore: baseBotScore,
				...(lScore && { lScore }),
				...(triggeredDetectors &&
					triggeredDetectors.length > 0 && { triggeredDetectors }),
				...(shadowDomPenalty !== undefined && { shadowDomPenalty }),
			};

			tasks.frictionlessManager.setSessionParams({
				token: sessionToken,
				score: botScore,
				threshold: botThreshold,
				scoreComponents,
				ipAddress,
				webView,
				iFrame,
				decryptedHeadHash,
				siteKey: dapp,
				...(currentUrl && { currentUrl }),
				...(iframeUrl && { iframeUrl }),
				...(isProtect && { isProtect: true }),
				ipInfo: req.ipInfo,
				headers: flatHeaders,
				mode: sessionMode,
				// Promote the resolved pool bundle onto the session so later hops
				// (SIMD attach, PoW/puzzle/image solution submit) can resolve the
				// same keypair + inner cipher to decrypt their payloads.
				...(bundleId && { bundleId }),
				...(decodedSimdReadings && { simdReadings: decodedSimdReadings }),
				...(d !== undefined && { d }),
				...(clientSessionId && { clientMetaData: { clientSessionId } }),
				...(fingerprintSummary && { fingerprintSummary }),
				...(webrtc && { webrtc }),
				...(detectorLoadFailure && { detectorLoadFailure }),
				...refresh?.lineage,
				...retry,
				...(solveDevice && { solveDevice }),
				...(req.tcpToChelloUs !== undefined && {
					tcpToChelloUs: req.tcpToChelloUs,
				}),
				...(req.chelloToHandshakeUs !== undefined && {
					chelloToHandshakeUs: req.chelloToHandshakeUs,
				}),
				...rawTlsSignalsForSession(req),
				...(verifiedSignerUrl && { webBotAuthAgent: verifiedSignerUrl }),
			});

			// `userAgent` is hashed and only meaningful to
			// `runUserAgentMismatchCheck`; passing it here left `isApple` and any
			// UA classification permanently false. The dedup replay above already
			// reads the header directly.
			const requestUserAgent = String(req.headers["user-agent"] ?? "");
			const trafficPolicies = deriveTrafficPolicies(
				clientRecord.settings?.trafficFilter,
			);
			tasks.frictionlessManager.setRoutingContext({
				dappAccount: dapp,
				userAccount: user,
				tier: clientRecord.tier,
				ip: normalizedIp,
				countryCode,
				score: botScore,
				imageMaxRounds: clientRecord.settings.imageMaxRounds,
				imageMinRounds: clientRecord.settings.imageMinRounds,
				baseImageRounds: env.config.captchas.solved.count,
				puzzleMaxDifficulty: clientRecord.settings.puzzleMaxDifficulty,
				platform: deriveDevice({
					userAgent: requestUserAgent,
					headers: flatHeaders,
					ipInfo: req.ipInfo,
					tcpMss: req.tcpMss,
					webView,
				}).platform,
				// Straight from the payload this request arrived with — the
				// session record is written from the same value.
				...(d !== undefined && { d }),
				...(refresh && {
					refresh: {
						count: refresh.lineage.refreshCount,
						afterMs: refresh.lineage.refreshedAfterMs,
					},
				}),
				raw: {
					headers: flatHeaders,
					userAgent: requestUserAgent,
					...(req.ja4 && { ja4: req.ja4 }),
					...(req.tcpToChelloUs !== undefined && {
						tcpToChelloUs: req.tcpToChelloUs,
					}),
					...(req.chelloToHandshakeUs !== undefined && {
						chelloToHandshakeUs: req.chelloToHandshakeUs,
					}),
					...rawTlsSignalsForSession(req),
					...(webrtc && { webrtc }),
					// req.ipInfo is the per-request ipapi lookup; only surface
					// on the successful branch of the discriminated union.
					// See the dedup replay path above for the full comment.
					...(req.ipInfo &&
						"isValid" in req.ipInfo &&
						req.ipInfo.isValid && { ipInfo: req.ipInfo }),
					...(currentUrl && { currentUrl }),
					...(iframeUrl && { iframeUrl }),
					// Which egress categories this site blocks, so egress-sensitive
					// route rules can skip sites that accept VPN / proxy / DC users.
					...(trafficPolicies && { trafficPolicies }),
					...(clientRecord.settings?.detectionRuleActions && {
						detectionRuleActions: clientRecord.settings.detectionRuleActions,
					}),
					...(triggeredDetectors &&
						triggeredDetectors.length > 0 && { triggeredDetectors }),
					mode: sessionMode,
					...(clientRecord.settings?.mode && {
						siteMode: clientRecord.settings.mode,
					}),
					...(clientRecord.settings?.siteProfile && {
						siteProfile: clientRecord.settings.siteProfile,
					}),
				},
			});

			// Skip deferred *Block* policies only. handleAccessPolicy
			// treats a Block as a 401 short-circuit, so a deferred Block
			// reaching here would reject at request time and defeat the
			// "solve normally, block at verify" contract.
			//
			// A deferred Restrict is deliberately let through: it never
			// takes the 401 branch, and it is how a deferred rule sets
			// the captcha type it wants served. The rule then blocks at
			// verify via checkForHardBlock. Filtering it out here would
			// mean the challenge type it names is silently ignored.
			const userAccessPolicy = accessPolicies.find(
				(p) => !(p.deferToVerify === true && p.type === AccessPolicyType.Block),
			);

			const accessPolicyOutcome = await handleAccessPolicy(
				{
					tasks,
					clientRecord,
					userAccessPolicy,
					baseBotScore,
					botScore,
					scoreComponents,
					userSitekeyIpHash,
					dapp,
					ipInfo: req.ipInfo,
					flatHeaders,
					logger: req.logger,
					userScope,
				},
				res,
			);
			if (accessPolicyOutcome.handled) return accessPolicyOutcome.response;
			botScore = accessPolicyOutcome.botScore;
			scoreComponents = accessPolicyOutcome.scoreComponents;

			// Access policies are more targeted than trafficFilter, so any
			// matched access policy has already dispatched above. Only fall
			// through here when access policies didn't fire.
			const trafficFilterVerdict = applyTrafficFilterAtRequestTime(
				req.ipInfo,
				clientRecord.settings?.trafficFilter,
				req.logger,
			);
			const trafficFilterOutcome = await handleFrictionlessTrafficFilter(
				{
					verdict: trafficFilterVerdict,
					frictionlessManager: tasks.frictionlessManager,
					clientRecord,
					userSitekeyIpHash,
					dapp,
					ipInfo: req.ipInfo,
					flatHeaders,
					logger: req.logger,
				},
				res,
			);
			if (trafficFilterOutcome.handled) return trafficFilterOutcome.response;

			return await runDecisionMachine(
				{
					tasks,
					env,
					clientRecord,
					dapp,
					user,
					userSitekeyIpHash,
					flatHeaders,
					ipInfo: req.ipInfo,
					timestamp,
					decryptionFailed,
					userAgent,
					userId,
					webView,
					decryptedHeadHash,
					baseBotScore,
					botScore,
					scoreComponents,
					token,
					headHash,
					botThreshold,
					botImageThreshold,
					triggeredDetectors,
					currentUrl,
					iframeUrl,
				},
				{ req, res, next },
			);
		} catch (err) {
			req.logger.error(() => ({
				err,
				msg: "Error in frictionless captcha challenge",
			}));
			return next(
				new ProsopoError({
					code: "INVALID_REQUEST",
					errorSite: "PROV-7",
					message: "BadRequest",
					cause: err,
				}),
			);
		}
	};
