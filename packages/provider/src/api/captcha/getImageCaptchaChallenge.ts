import { ProsopoError } from "@prosopo/common";
import { parseCaptchaAssets } from "@prosopo/datasets";
import { Languages, isLanguage } from "@prosopo/locale";
import {
	ApiParams,
	type Captcha,
	CaptchaRequestBody,
	type CaptchaRequestBodyTypeOutput,
	type CaptchaResponseBody,
	CaptchaType,
	type ProsopoCaptchaCountConfigSchemaOutput,
	SimdReadingsStage,
	clampImageRounds,
} from "@prosopo/types";
import type { ProviderEnvironment } from "@prosopo/types-env";
import type { AccessRulesStorage } from "@prosopo/user-access-policy";
import { flatten, getIPAddress } from "@prosopo/util";
import type { NextFunction, Request, Response } from "express";
import type { AugmentedRequest } from "../../express.js";
import { Tasks } from "../../tasks/index.js";
import { normalizeRequestIp } from "../../utils/normalizeRequestIp.js";
import { getMaintenanceMode } from "../admin/apiToggleMaintenanceModeEndpoint.js";
import {
	getRequestUserScope,
	normalizeHeadersForMatching,
} from "../blacklistRequestInspector.js";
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
import { errorCodeForReason } from "../errorCodeForReason.js";
import { recordCaptchaIssueError, recordCaptchaIssued } from "../metrics.js";
import { isReservedTestSiteKey } from "../testSiteKey.js";
import { validateAddr, validateSiteKey } from "../validateAddress.js";
import { isPuzzleImageSwitchAvailable } from "./getFrictionlessCaptchaChallenge/constants.js";
import { isPuzzleSwitchBackAvailable } from "./getFrictionlessCaptchaChallenge/refreshLineage.js";
import {
	isStoredDataset,
	pickRotationDatasetId,
	resolveSiteDatasetId,
} from "./imageDataset.js";
import { localiseTarget } from "./localiseTarget.js";
import { buildImageMaintenanceResponse } from "./maintenanceModeResponses.js";
import { getSealedAssetsResolver } from "./sealedAssetsResolver.js";
import { getSignedAssetsResolver } from "./signedAssetsResolver.js";
import { applyTrafficFilterAtRequestTime } from "./trafficFilterRequestTime.js";

export default (
	env: ProviderEnvironment,
	userAccessRulesStorage: AccessRulesStorage,
) =>
	async (
		req: Request & AugmentedRequest,
		res: Response,
		next: NextFunction,
	) => {
		let parsed: CaptchaRequestBodyTypeOutput;

		const normalizedIp = normalizeRequestIp(req.ip, req.logger);
		if (!normalizedIp) {
			return next(
				new ProsopoError({
					code: "INVALID_REQUEST",
					errorSite: "PROV-8",
					message: "BadRequest",
					context: { error: "IP address not found" },
				}),
			);
		}

		const ipAddress = getIPAddress(normalizedIp);

		try {
			parsed = CaptchaRequestBody.parse(req.body);
		} catch (err) {
			return next(
				new ProsopoError({
					code: "INVALID_REQUEST",
					errorSite: "PROV-9",
					message: "Error parsing captcha",
					cause: err,
				}),
			);
		}

		const {
			datasetId: clientDatasetId,
			user,
			dapp,
			sessionId,
			simdReadings,
		} = parsed;

		// Clients no longer send datasetId (DNS routes them to an arbitrary
		// pronode; they can't know in advance which dataset to pin). Fall back
		// to one of the provider's rotation datasets, or its default when it has
		// no rotation — both resolved at startup, see `Environment.isReady` in
		// packages/env — unless the site key's settings name a dataset.
		const fallbackDatasetId =
			clientDatasetId ??
			pickRotationDatasetId(env.imageDatasetIds, env.datasetId);

		if (!fallbackDatasetId) {
			return next(
				new ProsopoError({
					code: "INVALID_REQUEST",
					errorSite: "PROV-10",
					message: "BadRequest",
					context: {
						error: "No dataset available. Please upload a dataset first.",
					},
				}),
			);
		}

		validateSiteKey(dapp);
		validateAddr(user);

		// Maintenance-mode short-circuit must run before `new Tasks(env, ...)`
		// because the Tasks constructor calls `env.getDb()`, which throws when
		// `env.db` is undefined (the maintenance-mode case).
		if (getMaintenanceMode()) {
			req.logger.info(() => ({
				msg: "Maintenance mode active - returning dummy image challenge",
				data: { dapp, user, sessionId },
			}));
			return res.json(buildImageMaintenanceResponse());
		}

		// Reserved CI test site keys have no client record, so the lookup
		// below would reject them as unregistered. Checked before
		// `new Tasks(env, ...)` for the same reason as maintenance mode: the
		// constructor calls `env.getDb()`.
		if (isReservedTestSiteKey(dapp)) {
			req.logger.warn(() => ({
				msg: "Reserved TEST site key - returning dummy image challenge",
				data: { dapp, user, sessionId },
			}));
			return res.json(buildImageMaintenanceResponse());
		}

		const tasks = new Tasks(env, req.logger);

		try {
			const clientRecord = await tasks.db.getClientRecord(dapp);

			if (!clientRecord) {
				return next(
					new ProsopoError({
						code: "SITE_KEY_NOT_REGISTERED",
						errorSite: "PROV-11",
						context: { siteKey: dapp },
					}),
				);
			}

			// Get country code for geoblocking from middleware-provided IP info
			const countryCode =
				req.ipInfo && "isValid" in req.ipInfo && req.ipInfo.isValid
					? req.ipInfo.countryCode
					: undefined;
			const asn =
				req.ipInfo && "isValid" in req.ipInfo && req.ipInfo.isValid
					? req.ipInfo.asnNumber
					: undefined;

			// Pull decryptedHeadHash off the frictionless session so
			// headHash-scoped access rules can match at challenge time —
			// otherwise they can only fire at server-verify, after the
			// challenge has already been issued with the client-configured
			// image count / threshold.
			const sessionRecord = sessionId
				? await tasks.db.getSessionRecordBySessionId(sessionId)
				: undefined;

			const userScope = getRequestUserScope({
				requestHeaders: flatten(req.headers),
				ja4: req.ja4,
				ip: normalizedIp,
				user,
				headHash: sessionRecord?.decryptedHeadHash,
				countryCode,
				asn,
			});
			// Skip deferToVerify policies at request time — they enforce at
			// verify time via checkForHardBlock. Without this filter a
			// Block+deferToVerify rule matches here, and because
			// sanitizeAccessPolicy strips `captchaType` from every Block
			// policy on write, `isValidRequest`'s `captchaType` equality
			// check fails (undefined !== "image") and returns 400
			// INCORRECT_CAPTCHA_TYPE — defeating the whole "solve normally,
			// block at verify" pattern deferToVerify is meant to enable.
			// Mirrors blockMiddleware's own deferToVerify filter.
			const accessPolicies =
				await tasks.imgCaptchaManager.getPrioritisedAccessPolicies({
					userAccessRulesStorage,
					clientId: dapp,
					userScope,
					requestHeaders: normalizeHeadersForMatching(req.headers),
				});
			const userAccessPolicy = accessPolicies.find((p) => !p.deferToVerify);
			// A deferred rule must never reject at request time, so it is
			// kept out of `isValidRequest` above. It does still carry the
			// challenge difficulty it wants imposed — that is the point of
			// the compute-burn detectors — so its round counts are applied
			// below when no enforcing policy supplies them.
			const deferredParamsPolicy = accessPolicies.find(
				(p) => p.deferToVerify === true,
			);

			const {
				valid,
				reason,
				sessionId: validSessionId,
				solvedImagesCount,
			} = await tasks.imgCaptchaManager.isValidRequest({
				clientSettings: clientRecord,
				requestedCaptchaType: CaptchaType.image,
				env,
				sessionId,
				userAccessPolicy,
				currentIP: normalizedIp,
			});

			if (!valid) {
				return next(
					new ProsopoError({
						code: errorCodeForReason(reason),
						errorSite: "PROV-81",
						context: { siteKey: dapp, user },
					}),
				);
			}

			// After the type check, so a key that is not served image is told
			// INCORRECT_CAPTCHA_TYPE whatever datasetId it sends. The demo monitor
			// relies on that to tell which type a key serves.
			if (
				clientDatasetId !== undefined &&
				!(await isStoredDataset(tasks.db, clientDatasetId))
			) {
				return next(
					new ProsopoError({
						code: "INVALID_REQUEST",
						errorSite: "PROV-94",
						message: "Unknown dataset",
						context: { siteKey: dapp },
					}),
				);
			}

			const datasetId =
				clientDatasetId ??
				(await resolveSiteDatasetId({
					db: tasks.db,
					siteDatasetId: clientRecord.settings.datasetId,
					defaultDatasetId: fallbackDatasetId,
					siteKey: dapp,
					logger: req.logger,
				}));

			// Evaluate the site's trafficFilter against the connecting IP.
			// Only `challenge` policies affect the request-time gate — they
			// contribute solvedImagesCount overrides. `block` policies are
			// enforced at submit / verify time so the user still receives a
			// captcha and produces a billable interaction.
			const trafficVerdict = applyTrafficFilterAtRequestTime(
				req.ipInfo,
				clientRecord.settings?.trafficFilter,
				req.logger,
			);
			const trafficSolvedImagesCount =
				trafficVerdict.kind === "challenge"
					? trafficVerdict.solvedImagesCount
					: undefined;

			const captchaConfig: ProsopoCaptchaCountConfigSchemaOutput = {
				solved: {
					// Serve time is the last word on how many rounds the user
					// actually sees, so the site's bounds are applied here
					// regardless of which upstream source won.
					count: clampImageRounds(
						trafficSolvedImagesCount ||
							solvedImagesCount ||
							userAccessPolicy?.solvedImagesCount ||
							deferredParamsPolicy?.solvedImagesCount ||
							env.config.captchas.solved.count,
						clientRecord.settings,
					),
				},
				unsolved: {
					count:
						userAccessPolicy?.unsolvedImagesCount ||
						deferredParamsPolicy?.unsolvedImagesCount ||
						env.config.captchas.unsolved.count,
				},
			};

			if (validSessionId && simdReadings) {
				await tasks.frictionlessManager
					.decryptAndAttachSimdReadingsIfAbsent(
						validSessionId,
						simdReadings,
						SimdReadingsStage.challenge,
					)
					.catch((updateErr) => {
						req.logger.warn(() => ({
							err: updateErr,
							msg: "Failed to patch session with SIMD readings on image challenge",
						}));
					});
			}

			const taskData =
				await tasks.imgCaptchaManager.getRandomCaptchasAndRequestHash({
					datasetId,
					unlabelledDatasetId: env.unlabelledDatasetId,
					userAccount: user,
					dappAccount: dapp,
					ipAddress,
					captchaConfig,
					threshold: clientRecord.settings.imageThreshold ?? 0.8,
					sessionId: validSessionId,
					ipInfo: req.ipInfo,
					solutionTimeout:
						clientRecord.settings.captchaTimeouts?.image?.solutionTimeout,
				});
			const assetsResolver =
				getSealedAssetsResolver() ??
				getSignedAssetsResolver(normalizedIp) ??
				env.assetsResolver;

			const padBytes = trafficVerdict.padBytes;

			const captchaResponse: CaptchaResponseBody = {
				[ApiParams.status]: "ok",
				[ApiParams.captchas]: taskData.captchas.map((captcha: Captcha) => ({
					...captcha,
					...localiseTarget(req.t, captcha.target, req.logger),
					items: captcha.items.map((item) =>
						parseCaptchaAssets(item, assetsResolver),
					),
				})),
				[ApiParams.language]: isLanguage(req.language)
					? req.language
					: Languages.english,
				[ApiParams.requestHash]: taskData.requestHash,
				[ApiParams.timestamp]: taskData.timestamp.toString(),
				[ApiParams.signature]: {
					[ApiParams.provider]: {
						[ApiParams.requestHash]: taskData.signedRequestHash,
					},
				},
				...(isPuzzleSwitchBackAvailable(
					sessionRecord,
					isPuzzleImageSwitchAvailable(clientRecord.settings),
				) && { [ApiParams.puzzleSwitchAvailable]: true }),
			};
			req.logger.info(() => ({
				msg: "Image captcha challenge issued",
				data: {
					captchaType: CaptchaType.image,
					requestHash: taskData.requestHash,
					solvedImagesCount: captchaConfig.solved.count,
					user,
					dapp,
					sessionId,
				},
			}));
			res.locals.padBytes = padBytes;
			recordCaptchaIssued(CaptchaType.image);
			return res.json(captchaResponse);
		} catch (err) {
			recordCaptchaIssueError(CaptchaType.image);
			req.logger.error(() => ({
				err,
				data: req.params,
				msg: "Error in image captcha challenge request",
			}));
			return next(
				new ProsopoError({
					code: "UNEXPECTED",
					errorSite: "PROV-12",
					message: "BadRequest",
					cause: err,
					context: { params: req.params },
				}),
			);
		}
	};
