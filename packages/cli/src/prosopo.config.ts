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

import { parseLogLevel } from "@prosopo/logger";
import {
	DatabaseTypes,
	EnvironmentTypesSchema,
	FrictionlessPenalties,
	type ProsopoCaptchaCountConfigSchemaInput,
	type ProsopoCaptchaSolutionConfigSchema,
	type ProsopoConfigInput,
	type ProsopoConfigOutput,
	ProsopoConfigSchema,
	SPAM_EMAIL_DOMAINS_DEFAULT_EXPIRY_DAYS,
} from "@prosopo/types";
import { type NumberBounds, parseInteger } from "@prosopo/util";
import { getRateLimitConfig } from "./RateLimiter.js";
import { getAddress, getPassword, getSecret } from "./process.env.js";

function getMongoURI(): string {
	const protocol = process.env.PROSOPO_DATABASE_PROTOCOL || "mongodb";
	const mongoSrv = protocol === "mongodb+srv";
	const password = process.env.PROSOPO_DATABASE_PASSWORD || "root";
	const username = process.env.PROSOPO_DATABASE_USERNAME || "root";
	const host = process.env.PROSOPO_DATABASE_HOST || "localhost";
	const port = mongoSrv ? "" : `:${process.env.PROSOPO_DATABASE_PORT || 27017}`;
	const retries = mongoSrv ? "?retryWrites=true&w=majority" : "";
	const mongoURI = `${protocol}://${username}:${password}@${host}${port}/${retries}`;
	return mongoURI;
}

const getLRules = () => {
	if (!process.env.L_RULES) {
		return {};
	}
	try {
		return JSON.parse(process.env.L_RULES);
	} catch (e) {
		return {};
	}
};

const isStringArray = (value: unknown): value is string[] =>
	Array.isArray(value) && value.every((item) => typeof item === "string");

const getDnsServers = (): string[] | undefined => {
	if (!process.env.PROSOPO_DNS_SERVERS) {
		return undefined;
	}
	try {
		const parsed = JSON.parse(process.env.PROSOPO_DNS_SERVERS);
		if (isStringArray(parsed)) {
			return parsed as string[];
		}
		return undefined;
	} catch (e) {
		return undefined;
	}
};

const urlListFromEnv = (name: string): string[] | undefined => {
	const raw = process.env[name];
	if (!raw) {
		return undefined;
	}
	try {
		const parsed = JSON.parse(raw);
		if (isStringArray(parsed)) {
			return parsed as string[];
		}
		return undefined;
	} catch (e) {
		return undefined;
	}
};

/**
 * An integer setting from the environment, or `fallback` when unset. A set
 * but malformed value throws: parseInt would read "80a" as 80 and "abc" as
 * NaN, and a provider listening on the wrong port or trusting the wrong
 * number of proxies is worse than one that refuses to start.
 */
export const integerFromEnv = (
	name: string,
	fallback: number,
	bounds: NumberBounds = {},
): number => {
	const raw = process.env[name];
	if (raw === undefined || raw === "") {
		return fallback;
	}
	return parseInteger(raw, bounds).expect(`environment variable ${name}`);
};

const getHost = (): string | undefined => {
	const importMeta = import.meta as { env?: { VITE_CADDY_DOMAIN: string } };
	return process.env.CADDY_DOMAIN || importMeta.env?.VITE_CADDY_DOMAIN;
};

export default function getConfig({
	captchaSolutionsConfig,
	captchaServeConfig,
	who = "PROVIDER",
	admin = "ADMIN",
}: {
	captchaSolutionsConfig?: typeof ProsopoCaptchaSolutionConfigSchema;
	captchaServeConfig?: ProsopoCaptchaCountConfigSchemaInput;
	who?: string;
	admin?: string;
} = {}): ProsopoConfigOutput {
	return ProsopoConfigSchema.parse({
		logLevel: parseLogLevel(process.env.PROSOPO_LOG_LEVEL, "info"),
		host: getHost(),
		defaultEnvironment: process.env.PROSOPO_DEFAULT_ENVIRONMENT
			? EnvironmentTypesSchema.parse(process.env.PROSOPO_DEFAULT_ENVIRONMENT)
			: EnvironmentTypesSchema.enum.development,
		account: {
			address: getAddress(who),
			password: getPassword(who),
			secret: getSecret(who),
		},
		database: {
			development: {
				type: DatabaseTypes.enum.provider,
				endpoint: getMongoURI(),
				dbname: process.env.PROSOPO_DATABASE_NAME,
				authSource: process.env.PROSOPO_DATABASE_AUTH_SOURCE,
			},
			staging: {
				type: DatabaseTypes.enum.provider,
				endpoint: getMongoURI(),
				dbname: process.env.PROSOPO_DATABASE_NAME,
				authSource: process.env.PROSOPO_DATABASE_AUTH_SOURCE,
			},
			production: {
				type: DatabaseTypes.enum.provider,
				endpoint: getMongoURI(),
				dbname: process.env.PROSOPO_DATABASE_NAME,
				authSource: process.env.PROSOPO_DATABASE_AUTH_SOURCE,
			},
		},
		server: {
			baseURL: process.env.PROSOPO_API_BASE_URL || "http://localhost",
			port: integerFromEnv("PROSOPO_API_PORT", 9229, { min: 0, max: 65535 }),
		},
		captchaSolutions: captchaSolutionsConfig,
		captchas: captchaServeConfig,
		penalties: FrictionlessPenalties.parse({
			PENALTY_OLD_TIMESTAMP: process.env.PENALTY_OLD_TIMESTAMP,
			PENALTY_ACCESS_RULE: process.env.PENALTY_ACCESS_RULE,
			PENALTY_UNVERIFIED_HOST: process.env.PENALTY_UNVERIFIED_HOST,
		}),
		mongoEventsUri: process.env.PROSOPO_MONGO_EVENTS_URI || "",
		mongoCaptchaUri: process.env.PROSOPO_MONGO_CAPTCHA_URI || "",
		mongoClientUri: process.env.PROSOPO_MONGO_CLIENT_URI || "",
		redisConnection: {
			url: process.env.REDIS_CONNECTION_URL || "",
			password: process.env.REDIS_CONNECTION_PASSWORD || "",
		},
		redisMemConnection: process.env.REDIS_MEM_CONNECTION_URL
			? {
					url: process.env.REDIS_MEM_CONNECTION_URL,
					password:
						process.env.REDIS_MEM_CONNECTION_PASSWORD ||
						process.env.REDIS_CONNECTION_PASSWORD ||
						"",
				}
			: undefined,
		rateLimits: getRateLimitConfig(),
		proxyCount: integerFromEnv("PROSOPO_PROXY_COUNT", 0, { min: 0 }),
		scheduledTasks: {
			captchaScheduler: {
				schedule: process.env.CAPTCHA_STORAGE_SCHEDULE,
			},
			clientListScheduler: {
				schedule: process.env.CLIENT_LIST_SCHEDULE,
			},
			clientEntropyScheduler: {
				schedule: process.env.CLIENT_ENTROPY_SCHEDULE,
			},
			spamEmailDomainsScheduler: {
				schedule: process.env.SPAM_EMAIL_DOMAINS_SCHEDULE,
			},
		},
		lRules: getLRules(),
		spamEmailDomainsUrls: urlListFromEnv("SPAM_EMAIL_DOMAINS_URLS"),
		spamEmailDomainsAllowlistUrls: urlListFromEnv(
			"SPAM_EMAIL_DOMAINS_ALLOWLIST_URLS",
		),
		spamEmailDomainsExpiryDays: integerFromEnv(
			"SPAM_EMAIL_DOMAINS_EXPIRY_DAYS",
			SPAM_EMAIL_DOMAINS_DEFAULT_EXPIRY_DAYS,
			{ min: 1 },
		),
		authAccount: {
			address: getAddress(admin),
			password: getPassword(admin),
			secret: getSecret(admin),
		},
		ipApi: {
			apiKey: process.env.PROSOPO_IPAPI_KEY,
			baseUrl: process.env.PROSOPO_IPAPI_URL,
		},
		maxmindDbPath: process.env.MAXMIND_DB_PATH,
		// The image ships ASN alongside City and Country (see cli/Dockerfile),
		// but nothing ever read a path for it, so the only database carrying AS
		// organisations went unopened and the MaxMind fallback could never name
		// a provider.
		maxmindAsnDbPath: process.env.MAXMIND_ASN_DB_PATH,
		dnsServers: getDnsServers(),
		...(process.env.PROSOPO_STUN_PROBE_SOCKET &&
			process.env.PROSOPO_STUN_URL && {
				stunProbe: {
					socketPath: process.env.PROSOPO_STUN_PROBE_SOCKET,
					url: process.env.PROSOPO_STUN_URL,
				},
			}),
	} as ProsopoConfigInput);
}
