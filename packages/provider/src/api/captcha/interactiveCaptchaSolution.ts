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
import { ProsopoError, isProsopoError, isSevereError } from "@prosopo/common";
import {
	type ChallengeCaptchaType,
	DEFAULT_POW_CAPTCHA_SOLUTION_TIMEOUT,
	type IconOrderCaptchaSolutionResponse,
	resolveSolutionTimeout,
} from "@prosopo/types";
import type { ClientRecord } from "@prosopo/types-database";
import type { ProviderEnvironment } from "@prosopo/types-env";
import type { NextFunction, Request, Response } from "express";
import type { AugmentedRequest } from "../../express.js";
import type { InteractiveSubmissionOutcome } from "../../tasks/interactiveCaptcha/interactiveCaptchaManager.js";
import { Tasks } from "../../tasks/tasks.js";
import { getMaintenanceMode } from "../admin/apiToggleMaintenanceModeEndpoint.js";
import { forceAlwaysPass } from "../alwaysPass.js";
import { summariseRequestBody } from "../requestBodySummary.js";
import { resolveTestSiteKeyVerdict } from "../testSiteKey.js";
import { validateAddr, validateSiteKey } from "../validateAddress.js";
import { challengeIssuedToSiteKey } from "./challengeSiteKey.js";

export interface InteractiveSolutionSpec<TBody> {
	/** Lower-case type name used in log messages. */
	label: string;
	captchaType: ChallengeCaptchaType;
	parse: (body: unknown) => TBody;
	/** Grades the submission; `submitWindowMs` bounds issuance to submit. */
	verify: (
		tasks: Tasks,
		body: TBody,
		submitWindowMs: number,
		req: Request & AugmentedRequest,
		clientRecord: ClientRecord,
	) => Promise<InteractiveSubmissionOutcome>;
}

/** Request handling shared by the solution endpoints of the interactive types. */
export const interactiveSolutionHandler =
	<TBody extends { challenge: string; dapp: string; user: string }>(
		env: ProviderEnvironment,
		spec: InteractiveSolutionSpec<TBody>,
	) =>
	async (
		req: Request & AugmentedRequest,
		res: Response,
		next: NextFunction,
	) => {
		// Maintenance-mode short-circuit must run before `new Tasks(env, ...)`
		// because the Tasks constructor calls `env.getDb()`, which throws when
		// `env.db` is undefined (the maintenance-mode case).
		if (getMaintenanceMode()) {
			req.logger.info(() => ({
				msg: "Maintenance mode active - returning verified",
			}));
			const response: IconOrderCaptchaSolutionResponse = {
				status: "ok",
				verified: true,
			};
			return res.json(response);
		}

		let parsed: TBody;
		const tasks = new Tasks(env, req.logger);

		try {
			parsed = spec.parse(req.body);
		} catch (err) {
			return next(
				new ProsopoError({
					code: "INVALID_REQUEST",
					errorSite: "PROV-21",
					message: "Error parsing captcha",
					cause: err,
					context: { body: summariseRequestBody(req) },
				}),
			);
		}

		const { challenge, dapp, user } = parsed;

		validateSiteKey(dapp);
		validateAddr(user);

		// Reserved CI test site keys force a deterministic verdict before any DB
		// lookup, so they work in every environment without a registered record.
		const testVerdict = resolveTestSiteKeyVerdict(dapp, req.logger);
		if (testVerdict !== null) {
			const response: IconOrderCaptchaSolutionResponse = {
				status: "ok",
				verified: testVerdict,
			};
			return res.json(response);
		}

		if (!challengeIssuedToSiteKey(challenge, dapp)) {
			return next(
				new ProsopoError({
					code: "SOLUTION_NOT_FOUND",
					errorSite: "PROV-107",
					message: "Challenge was not issued to this site key",
					context: { siteKey: dapp },
				}),
			);
		}

		try {
			const clientRecord = await tasks.db.getClientRecord(dapp);

			if (!clientRecord) {
				return next(
					new ProsopoError({
						code: "SITE_KEY_NOT_REGISTERED",
						errorSite: "PROV-22",
						context: { siteKey: dapp },
					}),
				);
			}

			const submitWindowMs: number =
				resolveSolutionTimeout(clientRecord.settings, spec.captchaType) ??
				DEFAULT_POW_CAPTCHA_SOLUTION_TIMEOUT;
			const { verified, escalation } = await spec.verify(
				tasks,
				parsed,
				submitWindowMs,
				req,
				clientRecord,
			);
			if (
				forceAlwaysPass({
					clientRecord,
					logger: req.logger,
					stage: "submit",
					captchaType: spec.captchaType,
					realVerdict: verified,
				})
			) {
				const forced: IconOrderCaptchaSolutionResponse = {
					status: "ok",
					verified: true,
				};
				return res.json(forced);
			}

			const response: IconOrderCaptchaSolutionResponse = {
				status: "ok",
				verified,
				...(escalation && { escalation }),
			};
			return res.json(response);
		} catch (err) {
			if (isProsopoError(err) && !isSevereError(err)) return next(err);
			req.logger.error(() => ({
				err,
				body: summariseRequestBody(req),
				msg: `Error in ${spec.label} captcha solution submission`,
			}));
			return next(
				new ProsopoError({
					code: "UNEXPECTED",
					errorSite: "PROV-23",
					message: "BadRequest",
					cause: err,
					context: { siteKey: req.body.dapp },
				}),
			);
		}
	};
