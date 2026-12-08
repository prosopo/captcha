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
import {
	ApiParams,
	INPUT_LIMITS,
	boundedString,
	safeLine,
} from "@prosopo/types";
import type { ProviderEnvironment } from "@prosopo/types-env";
import { extractDomainFromEmail } from "@prosopo/util";
import type { NextFunction, Request, Response } from "express";
import { object } from "zod";
import type { AugmentedRequest } from "../../express.js";
import { Tasks } from "../../tasks/index.js";
import { checkSpamEmail as checkSpamEmailFn } from "../../tasks/spam/checkSpamEmail.js";
import { getMaintenanceMode } from "../admin/apiToggleMaintenanceModeEndpoint.js";
import { recordSpamEmail } from "../metrics.js";
import { pairForSiteKey } from "../siteSecret.js";

const CheckSpamEmailRequestBody = object({
	email: safeLine(INPUT_LIMITS.EMAIL),
	dapp: safeLine(INPUT_LIMITS.ID),
	// Optional until existing callers send it; a wrong secret is already refused.
	[ApiParams.secret]: boundedString(INPUT_LIMITS.TEXT).optional(),
});

export default (env: ProviderEnvironment) =>
	async (
		req: Request & AugmentedRequest,
		res: Response,
		next: NextFunction,
	) => {
		let email: string;
		let dapp: string;
		let secret: string | undefined;
		try {
			({ email, dapp, secret } = CheckSpamEmailRequestBody.parse(req.body));
		} catch (err) {
			// A malformed request body is a client error (400), not a 500.
			return next(
				new ProsopoError({
					code: "INVALID_REQUEST",
					errorSite: "PROV-1",
					message: "Error parsing captcha",
					cause: err,
				}),
			);
		}

		if (secret === undefined) {
			req.logger.warn(() => ({
				msg: "Spam email check called without a secret key",
				data: { siteKey: dapp },
			}));
		} else if (!pairForSiteKey(secret, dapp)) {
			return next(
				new ProsopoError({
					code: "SITE_KEY_INVALID",
					errorSite: "PROV-103",
					message: "Secret does not belong to the site key",
					context: { siteKey: dapp },
				}),
			);
		}

		try {
			const emailDomain = extractDomainFromEmail(email);
			req.logger.info(() => ({
				msg: "Check spam email handler entry",
				data: {
					emailDomain,
					path: req.path,
					method: req.method,
				},
			}));

			// Maintenance-mode short-circuit must run before `new Tasks(env, ...)`
			// because the Tasks constructor calls `env.getDb()`, which throws when
			// `env.db` is undefined (the maintenance-mode case). Let the user
			// through (isSpam=false) so the form submission isn't blocked while
			// Mongo is unavailable.
			if (getMaintenanceMode()) {
				req.logger.info(() => ({
					msg: "Maintenance mode active - returning isSpam=false",
					data: { emailDomain },
				}));
				return res.json({ isSpam: false, emailDomain });
			}

			const tasks = new Tasks(env, req.logger);
			// Get client record and perform the same validation as frictionless flow
			const clientRecord = await tasks.db.getClientRecord(dapp);
			if (!clientRecord) {
				return next(
					new ProsopoError({
						code: "SITE_KEY_NOT_REGISTERED",
						errorSite: "PROV-2",
						context: { siteKey: dapp },
					}),
				);
			}
			// Validate client is allowed to use spam email domain checking
			const valid = clientRecord.settings.spamEmailDomainCheckEnabled;
			if (!valid) {
				return next(
					new ProsopoError({
						code: "INVALID_REQUEST",
						errorSite: "PROV-3",
						message: "BadRequest",
						context: { siteKey: dapp },
					}),
				);
			}
			// Check if email is spam
			const isSpam = await checkSpamEmailFn(
				email,
				tasks.db,
				env.config,
				req.logger,
			);
			req.logger.info(() => ({
				msg: "Spam email check result",
				data: {
					emailDomain,
					isSpam,
				},
			}));
			recordSpamEmail(isSpam ? "spam" : "ham");
			return res.json({
				isSpam,
				emailDomain,
			});
		} catch (error) {
			req.logger.error(() => ({
				msg: "Error in check spam email handler",
				error,
			}));
			return next(
				new ProsopoError({
					code: "UNEXPECTED",
					errorSite: "PROV-4",
					message: "Internal server error",
				}),
			);
		}
	};
