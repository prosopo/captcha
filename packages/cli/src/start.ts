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
import { loadEnv } from "@prosopo/dotenv";
import { ProviderEnvironment } from "@prosopo/env";
import { getPair } from "@prosopo/keyring";
import {
	getClientList,
	runFrictionlessLadderMigration,
	startProviderApi,
	storeCaptchasExternally,
	updateSpamEmailDomainsScheduler,
} from "@prosopo/provider";
import type { KeyringPair } from "@prosopo/types";
import { getDB, getSecret } from "./process.env.js";
import getConfig, { integerFromEnv } from "./prosopo.config.js";
import { waitForEnvironment } from "./retryWithBackoff.js";

export async function start({
	env,
	admin,
	port,
}: {
	env?: ProviderEnvironment;
	admin?: boolean;
	port?: number;
} = {}) {
	if (!env) {
		loadEnv();

		// Fail to start api if db is not defined
		getDB();

		const secret = getSecret();
		const config = getConfig({
			captchaServeConfig: {
				solved: { count: 2 },
				unsolved: {
					count: integerFromEnv("PROSOPO_IMAGE_UNSOLVED_COUNT", 0, {
						min: 0,
						max: 5,
					}),
				},
			},
		});

		const pair = getPair(secret);
		let authAccount: KeyringPair | undefined;
		if (config.authAccount) {
			authAccount = getPair(undefined, config.authAccount.address);
		}
		env = new ProviderEnvironment(config, pair, authAccount);
	} else {
		env.logger.debug(() => ({ msg: "Env already defined" }));
	}

	await waitForEnvironment(env);

	// Get rid of any scheduled task records from previous runs
	env.cleanup();

	// Skip schedulers in maintenance mode — they all build a Tasks instance
	// which requires a connected DB, and would just log noise on every tick.
	const maintenanceMode =
		process.env.MAINTENANCE_MODE?.toLowerCase() === "true";

	// TEMPORARY - one-shot rewrite of this provider's client records onto the
	// two-rung frictionless score ladder. Client records are per-provider, so
	// the central migration cannot reach them. Awaited so the records are
	// tidy before the first request, but it never throws: the read path
	// already understands the pre-ladder shape. Remove next release.
	if (!maintenanceMode) {
		await runFrictionlessLadderMigration(env.getDb(), env.logger);
	}

	// Start the scheduled jobs if they are defined
	if (env.pair && !maintenanceMode) {
		const cronScheduleStorage =
			env.config.scheduledTasks?.captchaScheduler?.schedule;
		if (cronScheduleStorage) {
			storeCaptchasExternally(env.pair, cronScheduleStorage, env.config).catch(
				(err) => {
					console.error("Failed to start scheduler:", err);
				},
			);
		}
		const cronScheduleClient =
			env.config.scheduledTasks?.clientListScheduler?.schedule;
		if (cronScheduleClient) {
			getClientList(env.pair, cronScheduleClient, env.config).catch((err) => {
				env.logger.error(() => ({
					msg: "Failed to start client list scheduler",
					err,
					context: { failedFuncName: getClientList.name },
				}));
			});
		}

		const cronSpamEmailDomains =
			env.config.scheduledTasks?.spamEmailDomainsScheduler?.schedule;
		if (cronSpamEmailDomains) {
			updateSpamEmailDomainsScheduler(
				env.pair,
				cronSpamEmailDomains,
				env.config,
			).catch((err) => {
				env.logger.error(() => ({
					msg: "Failed to start spam email domains scheduler",
					err,
					context: { failedFuncName: updateSpamEmailDomainsScheduler.name },
				}));
			});
		}
	}

	return startProviderApi(env, admin, port);
}
