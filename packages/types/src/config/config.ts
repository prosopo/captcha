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

import { LanguageCodes } from "@prosopo/locale";
import type { input } from "zod";
import { array, literal } from "zod";
import { number } from "zod";
import { object } from "zod";
import type { output } from "zod";
import { record, string, enum as zEnum } from "zod";
import { union } from "zod";
import type { infer as zInfer } from "zod";
import z, { boolean } from "zod";
import { Mode, ModeEnum } from "./mode.js";
import { type StartMode, StartModeEnum, StartModes } from "./startMode.js";

export const SPAM_EMAIL_DOMAINS_DEFAULT_EXPIRY_DAYS = 14;

export const SPAM_EMAIL_DOMAINS_DEFAULT_ALLOWLIST_URLS = [
	"https://raw.githubusercontent.com/disposable-email-domains/disposable-email-domains/de9d20d740fb58c972e54f0a9fe1f2112a31ac00/allowlist.conf",
	"https://raw.githubusercontent.com/amieiro/disposable-email-domains/master/allowDomains.txt",
];

export { Mode, ModeEnum };
export type { ModeType } from "./mode.js";
import {
	ApiPathRateLimits,
	DEFAULT_SOLVED_COUNT,
	DEFAULT_UNSOLVED_COUNT,
	ProsopoCaptchaCountConfigSchema,
	ProviderDefaultRateLimits,
} from "../provider/index.js";
import {
	FrictionlessPenalties,
	PENALTY_ACCESS_RULE_DEFAULT,
	PENALTY_OLD_TIMESTAMP_DEFAULT,
	PENALTY_UNVERIFIED_HOST_DEFAULT,
	PENALTY_WEBVIEW_DEFAULT,
} from "./frictionless.js";
// Re-exported to consumers by ./index.js, not from here.
import { PlacementEnum, type PlacementType, Placements } from "./placement.js";
import {
	DEFAULT_AUDIO_CAPTCHA_CACHED_TIMEOUT,
	DEFAULT_AUDIO_CAPTCHA_SOLUTION_TIMEOUT,
	DEFAULT_AUDIO_CAPTCHA_VERIFIED_TIMEOUT,
	DEFAULT_ICON_ORDER_CAPTCHA_CACHED_TIMEOUT,
	DEFAULT_ICON_ORDER_CAPTCHA_SOLUTION_TIMEOUT,
	DEFAULT_ICON_ORDER_CAPTCHA_VERIFIED_TIMEOUT,
	DEFAULT_IMAGE_CAPTCHA_SOLUTION_TIMEOUT,
	DEFAULT_IMAGE_CAPTCHA_TIMEOUT,
	DEFAULT_IMAGE_CAPTCHA_VERIFIED_TIMEOUT,
	DEFAULT_IMAGE_MAX_VERIFIED_TIME_CACHED,
	DEFAULT_MAX_VERIFIED_TIME_CONTRACT,
	DEFAULT_POW_CAPTCHA_CACHED_TIMEOUT,
	DEFAULT_POW_CAPTCHA_SOLUTION_TIMEOUT,
	DEFAULT_POW_CAPTCHA_VERIFIED_TIMEOUT,
	DEFAULT_PROVIDER_REQUEST_TIMEOUT_MS,
	DEFAULT_PUZZLE_CAPTCHA_CACHED_TIMEOUT,
	DEFAULT_PUZZLE_CAPTCHA_SOLUTION_TIMEOUT,
	DEFAULT_PUZZLE_CAPTCHA_VERIFIED_TIMEOUT,
} from "./timeouts.js";

const LogLevel = zEnum([
	"trace",
	"debug",
	"info",
	"warn",
	"error",
	"fatal",
	"log",
]);

export const DatabaseTypes = zEnum([
	"mongo",
	"mongoMemory",
	"provider",
	"client",
	"captcha",
]);

export const EnvironmentTypesSchema = zEnum([
	"development",
	"staging",
	"production",
]);

export type EnvironmentTypes = zInfer<typeof EnvironmentTypesSchema>;

export const DatabaseConfigSchema = record(
	EnvironmentTypesSchema,
	object({
		type: string(),
		endpoint: string(),
		dbname: string().default("prosopo"),
		authSource: string().default("admin"),
	}),
);

export type DatabaseConfigInput = input<typeof DatabaseConfigSchema>;
export type DatabaseConfigOutput = output<typeof DatabaseConfigSchema>;

export const ProsopoBaseConfigSchema = object({
	logLevel: LogLevel.optional().default(LogLevel.enum.info),
	defaultEnvironment: EnvironmentTypesSchema.default(
		EnvironmentTypesSchema.Values.production,
	),
	// The account with which to query the contract.merge sign transactions
	account: object({
		address: string().optional(),
		secret: string().optional(),
		password: string().optional(),
	}),
});
export const PolkadotSecretJSONSpec = z.object({
	encoded: z.string(),
	encoding: z.object({
		content: z.array(z.string()),
		type: z.array(z.string()),
		version: z.string(),
	}),
	address: z.string(),
	meta: z.object({
		genesisHash: z.string(),
		name: z.string(),
		whenCreated: z.number(),
	}),
});

export type PolkadotSecretJSON = zInfer<typeof PolkadotSecretJSONSpec>;

export const ProsopoBasicConfigSchema = ProsopoBaseConfigSchema.merge(
	object({
		database: DatabaseConfigSchema.optional(),
	}),
);

export type ProsopoBasicConfigInput = input<typeof ProsopoBasicConfigSchema>;
export type ProsopoBasicConfigOutput = output<typeof ProsopoBasicConfigSchema>;

export const ProsopoApiConfigSchema = object({
	baseURL: string().url(),
	port: number().optional().default(9229),
}).default({
	baseURL: "http://localhost",
	port: 9229,
});

export const ProsopoCaptchaSolutionConfigSchema = object({
	requiredNumberOfSolutions: number().positive().min(2),
	solutionWinningPercentage: number().positive().max(100),
	captchaBlockRecency: number().positive().min(2),
});

export const ProsopoClientConfigSchema = ProsopoBasicConfigSchema.merge(
	object({
		userAccountAddress: string().optional(),
		web2: boolean().optional().default(true),
		solutionThreshold: number().positive().max(100).optional().default(80),
		dappName: string().optional().default("ProsopoClientDapp"),
		serverUrl: string().optional(),
	}),
);

const defaultImageCaptchaTimeouts = {
	challengeTimeout: DEFAULT_IMAGE_CAPTCHA_TIMEOUT,
	solutionTimeout: DEFAULT_IMAGE_CAPTCHA_SOLUTION_TIMEOUT,
	verifiedTimeout: DEFAULT_IMAGE_CAPTCHA_VERIFIED_TIMEOUT,
	cachedTimeout: DEFAULT_IMAGE_MAX_VERIFIED_TIME_CACHED,
};

const defaultPoWCaptchaTimeouts = {
	challengeTimeout: DEFAULT_POW_CAPTCHA_VERIFIED_TIMEOUT,
	solutionTimeout: DEFAULT_POW_CAPTCHA_SOLUTION_TIMEOUT,
	cachedTimeout: DEFAULT_POW_CAPTCHA_CACHED_TIMEOUT,
};

const defaultPuzzleCaptchaTimeouts = {
	verifiedTimeout: DEFAULT_PUZZLE_CAPTCHA_VERIFIED_TIMEOUT,
	solutionTimeout: DEFAULT_PUZZLE_CAPTCHA_SOLUTION_TIMEOUT,
	cachedTimeout: DEFAULT_PUZZLE_CAPTCHA_CACHED_TIMEOUT,
};

const defaultAudioCaptchaTimeouts = {
	verifiedTimeout: DEFAULT_AUDIO_CAPTCHA_VERIFIED_TIMEOUT,
	solutionTimeout: DEFAULT_AUDIO_CAPTCHA_SOLUTION_TIMEOUT,
	cachedTimeout: DEFAULT_AUDIO_CAPTCHA_CACHED_TIMEOUT,
};

const defaultIconOrderCaptchaTimeouts = {
	verifiedTimeout: DEFAULT_ICON_ORDER_CAPTCHA_VERIFIED_TIMEOUT,
	solutionTimeout: DEFAULT_ICON_ORDER_CAPTCHA_SOLUTION_TIMEOUT,
	cachedTimeout: DEFAULT_ICON_ORDER_CAPTCHA_CACHED_TIMEOUT,
};

const defaultContractCaptchaTimeouts = {
	maxVerifiedTime: DEFAULT_MAX_VERIFIED_TIME_CONTRACT,
};

const defaultCaptchaTimeouts = {
	image: defaultImageCaptchaTimeouts,
	pow: defaultPoWCaptchaTimeouts,
	puzzle: defaultPuzzleCaptchaTimeouts,
	audio: defaultAudioCaptchaTimeouts,
	iconOrder: defaultIconOrderCaptchaTimeouts,
	contract: defaultContractCaptchaTimeouts,
};

export const CaptchaTimeoutSchema = object({
	image: object({
		// Set this to a default value for the frontend
		challengeTimeout: number()
			.positive()
			.optional()
			.default(DEFAULT_IMAGE_CAPTCHA_TIMEOUT),
		// Set this to a default value for the frontend
		solutionTimeout: number()
			.positive()
			.optional()
			.default(DEFAULT_IMAGE_CAPTCHA_SOLUTION_TIMEOUT),
		verifiedTimeout: number()
			.positive()
			.optional()
			.default(DEFAULT_IMAGE_CAPTCHA_VERIFIED_TIMEOUT),
		cachedTimeout: number()
			.positive()
			.optional()
			.default(DEFAULT_IMAGE_MAX_VERIFIED_TIME_CACHED),
	}).default(defaultImageCaptchaTimeouts),
	pow: object({
		verifiedTimeout: number()
			.positive()
			.optional()
			.default(DEFAULT_POW_CAPTCHA_VERIFIED_TIMEOUT),
		solutionTimeout: number()
			.positive()
			.optional()
			.default(DEFAULT_POW_CAPTCHA_SOLUTION_TIMEOUT),
		cachedTimeout: number()
			.positive()
			.optional()
			.default(DEFAULT_POW_CAPTCHA_CACHED_TIMEOUT),
	}).default(defaultPoWCaptchaTimeouts),
	puzzle: object({
		verifiedTimeout: number()
			.positive()
			.optional()
			.default(DEFAULT_PUZZLE_CAPTCHA_VERIFIED_TIMEOUT),
		solutionTimeout: number()
			.positive()
			.optional()
			.default(DEFAULT_PUZZLE_CAPTCHA_SOLUTION_TIMEOUT),
		cachedTimeout: number()
			.positive()
			.optional()
			.default(DEFAULT_PUZZLE_CAPTCHA_CACHED_TIMEOUT),
	}).default(defaultPuzzleCaptchaTimeouts),
	audio: object({
		verifiedTimeout: number()
			.positive()
			.optional()
			.default(DEFAULT_AUDIO_CAPTCHA_VERIFIED_TIMEOUT),
		solutionTimeout: number()
			.positive()
			.optional()
			.default(DEFAULT_AUDIO_CAPTCHA_SOLUTION_TIMEOUT),
		cachedTimeout: number()
			.positive()
			.optional()
			.default(DEFAULT_AUDIO_CAPTCHA_CACHED_TIMEOUT),
	}).default(defaultAudioCaptchaTimeouts),
	iconOrder: object({
		verifiedTimeout: number()
			.positive()
			.optional()
			.default(DEFAULT_ICON_ORDER_CAPTCHA_VERIFIED_TIMEOUT),
		solutionTimeout: number()
			.positive()
			.optional()
			.default(DEFAULT_ICON_ORDER_CAPTCHA_SOLUTION_TIMEOUT),
		cachedTimeout: number()
			.positive()
			.optional()
			.default(DEFAULT_ICON_ORDER_CAPTCHA_CACHED_TIMEOUT),
	}).default(defaultIconOrderCaptchaTimeouts),
	contract: object({
		maxVerifiedTime: number()
			.positive()
			.optional()
			.default(DEFAULT_MAX_VERIFIED_TIME_CONTRACT),
	}).default(defaultContractCaptchaTimeouts),
}).default(defaultCaptchaTimeouts);

export type CaptchaTimeoutInput = input<typeof CaptchaTimeoutSchema>;

export type CaptchaTimeoutOutput = output<typeof CaptchaTimeoutSchema>;

export const ProsopoServerConfigSchema = ProsopoClientConfigSchema.merge(
	object({
		serverUrl: string().url().optional(),
		timeouts: CaptchaTimeoutSchema.optional().default(defaultCaptchaTimeouts),
		// How long a verify call to the provider may take before it fails, so a
		// stalled provider cannot hold the site owner's request open.
		providerRequestTimeoutMs: number()
			.int()
			.positive()
			.optional()
			.default(DEFAULT_PROVIDER_REQUEST_TIMEOUT_MS),
		// How long a verify may wait for the provider list when it is not
		// cached yet. Unset, the load balancer's own default applies.
		providerListTimeoutMs: number().int().positive().optional(),
	}),
);

export type ProsopoServerConfigInput = input<typeof ProsopoServerConfigSchema>;
export type ProsopoServerConfigOutput = output<
	typeof ProsopoServerConfigSchema
>;

export const AccountCreatorConfigSchema = object({
	area: object({
		width: number().positive(),
		height: number().positive(),
	}),
	offsetParameter: number().positive(),
	multiplier: number().positive(),
	fontSizeFactor: number().positive(),
	maxShadowBlur: number().positive(),
	numberOfRounds: number().positive(),
	seed: number().positive(),
});

export type ProsopoClientConfigInput = input<typeof ProsopoClientConfigSchema>;
export type ProsopoClientConfigOutput = output<
	typeof ProsopoClientConfigSchema
>;

// Built here rather than exported from @prosopo/locale: that package is on the
// widget's critical path, and a zod enum of language codes would put the whole
// of zod there for a list of strings.
const LanguageSchema = zEnum(LanguageCodes as [string, ...string[]]);

const StartModeSchema = zEnum(StartModes as [StartMode, ...StartMode[]]);

const Placement = zEnum(Placements as [PlacementType, ...PlacementType[]]);

const ThemeType = union([literal("light"), literal("dark")]);

// Values are only checked for type here; the theme builder drops bad colours
// and fonts so a typo falls back to the default look instead of breaking the
// widget.
const PaletteSchema = object({
	primary: string().optional(),
	surface: string().optional(),
	background: string().optional(),
	text: string().optional(),
	textSecondary: string().optional(),
	border: string().optional(),
	error: string().optional(),
});

const ShapeSchema = union([literal("rounded"), literal("square")]);

// Data-residency region a site's captcha traffic is held to. Applies to
// Prosopo's production network.
export const ProviderRegionSchema = zEnum(["eu"]);
export type ProviderRegion = zInfer<typeof ProviderRegionSchema>;

export const ProcaptchaConfigSchema = ProsopoClientConfigSchema.and(
	object({
		theme: ThemeType.optional().default("light"),
		palette: PaletteSchema.optional(),
		shape: ShapeSchema.optional(),
		font: string().optional(),
		captchas: CaptchaTimeoutSchema.optional().default(defaultCaptchaTimeouts),
		language: LanguageSchema.optional(),
		mode: Mode.optional().default(ModeEnum.visible),
		placement: Placement.optional().default(PlacementEnum.popup),
		// Restrict provider DNS resolution. When both are unset providers stay
		// dual-stack. `ipv4` wins if both are true.
		ipv4: boolean().optional(),
		ipv6: boolean().optional(),
		// Keep provider selection, including the retry fallback, inside one
		// region. Unset uses the whole network.
		region: ProviderRegionSchema.optional(),
		// Session id the site rendered this widget with, via `data-sessionid` or
		// `renderOptions.sessionId`. Travels to the provider as
		// `clientMetaData.clientSessionId` on solution submission so the verify
		// call can correlate it. Named `clientSessionId` here to keep it clear
		// of the provider's own frictionless `sessionId`.
		clientSessionId: string().optional(),
		startMode: StartModeSchema.optional().default(StartModeEnum.auto),
		// See ProcaptchaRenderOptions.integration.
		integration: string().optional(),
		// See ProcaptchaRenderOptions.nonce.
		nonce: string().optional(),
	}),
);

export type ProcaptchaClientConfigInput = input<typeof ProcaptchaConfigSchema>;
export type ProcaptchaClientConfigOutput = output<
	typeof ProcaptchaConfigSchema
>;

export const IpApiServiceSpec = z.object({
	apiKey: z.string(),
	baseUrl: z.string().url(),
});
export type IpApiService = zInfer<typeof IpApiServiceSpec>;

export const ProsopoConfigSchema = ProsopoBasicConfigSchema.merge(
	object({
		host: string(),
		captchas: ProsopoCaptchaCountConfigSchema.optional().default({
			solved: { count: DEFAULT_SOLVED_COUNT },
			unsolved: { count: DEFAULT_UNSOLVED_COUNT },
		}),
		penalties: FrictionlessPenalties.optional().default({
			PENALTY_OLD_TIMESTAMP: PENALTY_OLD_TIMESTAMP_DEFAULT,
			PENALTY_ACCESS_RULE: PENALTY_ACCESS_RULE_DEFAULT,
			PENALTY_UNVERIFIED_HOST: PENALTY_UNVERIFIED_HOST_DEFAULT,
			PENALTY_WEBVIEW: PENALTY_WEBVIEW_DEFAULT,
		}),
		scheduledTasks: object({
			captchaScheduler: object({
				schedule: string().optional(),
			}).optional(),
			clientListScheduler: object({
				schedule: string().optional(),
			}).optional(),
			clientEntropyScheduler: object({
				schedule: string().optional(),
			}).optional(),
			spamEmailDomainsScheduler: object({
				schedule: string().optional(),
			}).optional(),
		}).optional(),
		server: ProsopoApiConfigSchema.optional(),
		mongoEventsUri: string().optional(),
		mongoCaptchaUri: string().optional(),
		mongoClientUri: string().optional(),
		ipApi: IpApiServiceSpec.optional(),
		spamEmailDomainsUrls: array(string()).optional(),
		spamEmailDomainsAllowlistUrls: array(string()).default(
			SPAM_EMAIL_DOMAINS_DEFAULT_ALLOWLIST_URLS,
		),
		spamEmailDomainsExpiryDays: number()
			.int()
			.positive()
			.default(SPAM_EMAIL_DOMAINS_DEFAULT_EXPIRY_DAYS),
		redisConnection: object({
			url: string(),
			password: string(),
			indexName: string().optional(),
		}).default({
			url: "redis://localhost:6379",
			password: "root",
		}),
		redisMemConnection: object({
			url: string(),
			password: string(),
		}).optional(),
		rateLimits: ApiPathRateLimits.default(ProviderDefaultRateLimits),
		proxyCount: number().optional().default(0),
		lRules: record(string(), number()).optional(),
		maxmindDbPath: string().optional(),
		maxmindCityDbPath: string().optional(),
		maxmindAsnDbPath: string().optional(),
		authAccount: object({
			address: string().optional(),
			secret: string().optional(),
			password: string().optional(),
		}),
		dnsServers: array(string()).optional(),
		// The co-located stun-probe sidecar. Both set or the WebRTC check is off.
		stunProbe: object({
			socketPath: string(),
			url: string(),
		}).optional(),
	}),
);

export type ProsopoConfigInput = input<typeof ProsopoConfigSchema>;
export type ProsopoConfigOutput = output<typeof ProsopoConfigSchema>;
