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

import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	buildFingerprintProofFromComponents,
	encodeFingerprintProof,
} from "@prosopo/fingerprint";
import type { I18nLookup } from "@prosopo/locale";
import {
	CaptchaType,
	type IPInfoResult,
	MAX_WIDGET_SLOT,
	ModeEnum,
	TrafficFilterAction,
} from "@prosopo/types";
import { AccessPolicyType } from "@prosopo/user-access-policy";
import {
	type Mock,
	afterAll,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vitest";
import getHandler from "../../../api/captcha/getFrictionlessCaptchaChallenge.js";
import { initDetectorBundlePool } from "../../../tasks/detection/bundlePool.js";
import { FrictionlessReason } from "../../../tasks/frictionless/frictionlessTasks.js";
import type { RoutingContext } from "../../../tasks/frictionless/routingMachine.js";

// Minimal typed mocks to avoid `any`
type MockFn = ReturnType<typeof vi.fn>;

type MockTasks = {
	frictionlessManager: {
		decryptPayload: MockFn;
		checkLangRules: MockFn;
		setSessionParams: MockFn;
		setRoutingContext: MockFn;
		setAudioAlternativeEnabled: MockFn;
		setAllowedCaptchaTypes: MockFn;
		setImageSwitchRequested: MockFn;
		setRefreshLimitSwitchEnabled: MockFn;
		applyRoutingMachine: MockFn;
		sendImageCaptcha: MockFn;
		sendPowCaptcha: MockFn;
		sendPuzzleCaptcha: MockFn;
		sendAccessRuleCaptcha: MockFn;
		registerBlockedSession: MockFn;
		getPrioritisedAccessPolicies: MockFn;
		isValidRequest: MockFn;
		scoreIncreaseAccessPolicy: MockFn;
		scoreIncreaseWebView: MockFn;
		scoreIncreaseTimestamp: MockFn;
		updateScore: MockFn;
		setMatchedRule: MockFn;
		resolveBundleByDetectorSession: MockFn;
		decryptBehavioralData: MockFn;
		updateSessionRecordWithCache: MockFn;
	};
	db: {
		getSessionRecordByToken: MockFn;
		getSessionByuserSitekeyIpHash: MockFn;
		getClientRecord: MockFn;
		checkAndRemoveSession: MockFn;
		getSessionRecordBySessionId?: MockFn;
	};
	logger: Record<string, unknown>;
};

const mockLogger: Record<string, MockFn | ((...args: unknown[]) => void)> = {
	info: vi.fn(),
	debug: vi.fn(),
	error: vi.fn(),
	warn: vi.fn(),
};

type MockReq = {
	body: unknown;
	headers: Record<string, unknown>;
	ip: string;
	ja4: Record<string, unknown>;
	logger: Record<string, unknown>;
	i18n: I18nLookup;
	requestId?: string;
	path?: string;
	method?: string;
	ipInfo?: IPInfoResult;
};

type MockRes = {
	json: (v: unknown) => Promise<unknown>;
	status: (code: number) => MockRes;
	on: (event: string, handler: () => void) => MockRes;
	statusCode?: number;
	// Express always provides this; the handler leaves the tarpit pad size
	// here for `padResponseMiddleware` to pick up.
	locals: Record<string, unknown>;
};

// Helper to build req/res/next
const buildReqRes = (body: unknown, ip = "127.0.0.1") => {
	// The decision machine forces an image captcha when no page URL is
	// reported, so default one in for any body that doesn't set it. Tests
	// exercising the missing-URL path pass `currentUrl` explicitly (e.g.
	// undefined) to opt out of this default.
	const reqBody: unknown =
		body && typeof body === "object" && !("currentUrl" in body)
			? {
					...(body as Record<string, unknown>),
					currentUrl: "https://example.com/page",
				}
			: body;
	const req: MockReq = {
		body: reqBody,
		headers: { "prosopo-user": "u", "user-agent": "ua" },
		ip,
		ja4: {},
		logger: mockLogger,
		i18n: { t: (s: string): string => s, exists: (): boolean => false },
		requestId: "test-request-id",
		path: "/frictionless",
		method: "POST",
	};
	const res: MockRes = {
		json: vi.fn(async (v: unknown) => v),
		status: vi.fn().mockReturnThis(),
		on: vi.fn().mockReturnThis(),
		setHeader: vi.fn().mockReturnThis(),
		statusCode: 200,
		locals: {},
	} as unknown as MockRes;
	const next = vi.fn();
	return { req, res, next };
};

// Mock the normalizeRequestIp utility
vi.mock("../../../utils/normalizeRequestIp.js", () => ({
	normalizeRequestIp: vi.fn((ip: unknown) => String(ip)),
}));

// Mock the hashUserAgent utility
vi.mock("../../../utils/hashUserAgent.js", () => ({
	hashUserAgent: vi.fn((ua: string) => "844bc172f032bdd2d0baae3536c1d66c"),
}));

// Mock the hashUserIp utility
vi.mock("../../../utils/hashUserIp.js", () => ({
	hashUserIp: vi.fn(
		(user: string, ip: string, sitekey: string, widgetSlot?: number) =>
			`hash-${user}-${ip}-${sitekey}${widgetSlot ? `-${widgetSlot}` : ""}`,
	),
}));

// Mock getMaintenanceMode
vi.mock("../../../api/admin/apiToggleMaintenanceModeEndpoint.js", () => ({
	getMaintenanceMode: vi.fn(function () {
		return false;
	}),
}));

// Mock getRequestUserScope
vi.mock("../../../api/blacklistRequestInspector.js", () => ({
	getRequestUserScope: vi.fn(() => ({})),
	// Same shape as the real normaliser: lower-cased names, string values.
	normalizeHeadersForMatching: vi.fn(
		(headers: Record<string, unknown>): Record<string, string> =>
			Object.fromEntries(
				Object.entries(headers).map(([name, value]) => [
					name.toLowerCase(),
					String(value),
				]),
			),
	),
}));

// Mock getCompositeIpAddress
vi.mock("../../../compositeIpAddress.js", () => ({
	getCompositeIpAddress: vi.fn(function (ip: string) {
		return ip;
	}),
}));

vi.mock("../../../tasks/index.js", async () => {
	const actual = await vi.importActual("../../../tasks/index.js");
	return {
		...(actual as Record<string, unknown>),
		Tasks: vi.fn().mockImplementation(
			(): MockTasks => ({
				frictionlessManager: {
					decryptPayload: vi.fn(),
					checkLangRules: vi.fn().mockReturnValue(0),
					setSessionParams: vi.fn(),
					setRoutingContext: vi.fn(),
					setAudioAlternativeEnabled: vi.fn(),
					setAllowedCaptchaTypes: vi.fn(),
					setImageSwitchRequested: vi.fn(),
					setRefreshLimitSwitchEnabled: vi.fn(),
					applyRoutingMachine: vi.fn(
						async (baseline: { captchaType: CaptchaType }) => ({
							captchaType: baseline.captchaType,
						}),
					),
					sendImageCaptcha: vi.fn().mockResolvedValue({ type: "image" }),
					sendPowCaptcha: vi.fn().mockResolvedValue({ type: "pow" }),
					sendPuzzleCaptcha: vi.fn().mockResolvedValue({ type: "puzzle" }),
					sendAccessRuleCaptcha: vi.fn().mockResolvedValue({ type: "rule" }),
					registerBlockedSession: vi.fn(),
					getPrioritisedAccessPolicies: vi.fn().mockResolvedValue([]),
					isValidRequest: vi.fn().mockResolvedValue({ valid: true }),
					scoreIncreaseAccessPolicy: vi.fn(
						(p: unknown, bs: number, score: number, sc: unknown) => ({
							score,
							scoreComponents: sc,
						}),
					),
					scoreIncreaseWebView: vi.fn(
						(bs: number, score: number, sc: unknown) => ({
							score,
							scoreComponents: sc,
						}),
					),
					scoreIncreaseTimestamp: vi.fn(
						(t: number, bs: number, score: number, sc: unknown) => ({
							score,
							scoreComponents: sc,
						}),
					),
					updateScore: vi.fn(),
					setMatchedRule: vi.fn(),
					resolveBundleByDetectorSession: vi.fn().mockResolvedValue(undefined),
					decryptBehavioralData: vi.fn().mockResolvedValue(null),
					updateSessionRecordWithCache: vi.fn().mockResolvedValue(undefined),
				},
				db: {
					getSessionRecordByToken: vi.fn().mockResolvedValue(null),
					getSessionByuserSitekeyIpHash: vi.fn().mockResolvedValue(null),
					getClientRecord: vi.fn(),
					checkAndRemoveSession: vi.fn().mockResolvedValue(undefined),
				},
				logger: mockLogger as unknown as Record<string, unknown>,
			}),
		),
	};
});

import { Tasks } from "../../../tasks/index.js";

describe("getFrictionlessCaptchaChallenge - context selection", () => {
	const mockEnv = {
		config: {
			captchas: {
				solved: { count: 5 },
			},
		},
	};
	// biome-ignore lint/suspicious/noExplicitAny: mock request
	const handler = getHandler(mockEnv as any, {} as any);

	let tasksInstance: MockTasks;

	// A populated detector pool so the no-detector PoW fallback does NOT fire and
	// the handler proceeds into the scored detection path (decryptPayload is
	// mocked). Without a bundle in the pool every request would PoW-fallback.
	let poolDir: string;
	beforeAll(() => {
		poolDir = mkdtempSync(join(tmpdir(), "fric-handler-pool-"));
		writeFileSync(join(poolDir, "bundle-0.js"), "JS");
		writeFileSync(
			join(poolDir, "bundle-0.json"),
			JSON.stringify({ privateKey: "PK", innerConfig: "C" }),
		);
		initDetectorBundlePool({ dir: poolDir });
	});
	afterAll(() => {
		rmSync(poolDir, { recursive: true, force: true });
	});

	const makeMockTasks = (): MockTasks => ({
		frictionlessManager: {
			decryptPayload: vi.fn(),
			checkLangRules: vi.fn().mockReturnValue(0),
			setSessionParams: vi.fn(),
			setRoutingContext: vi.fn(),
			setAudioAlternativeEnabled: vi.fn(),
			setAllowedCaptchaTypes: vi.fn(),
			setImageSwitchRequested: vi.fn(),
			setRefreshLimitSwitchEnabled: vi.fn(),
			applyRoutingMachine: vi.fn(
				async (baseline: { captchaType: CaptchaType }) => ({
					captchaType: baseline.captchaType,
				}),
			),
			sendImageCaptcha: vi.fn().mockResolvedValue({ type: "image" }),
			sendPowCaptcha: vi.fn().mockResolvedValue({ type: "pow" }),
			sendPuzzleCaptcha: vi.fn().mockResolvedValue({ type: "puzzle" }),
			sendAccessRuleCaptcha: vi.fn().mockResolvedValue({ type: "rule" }),
			registerBlockedSession: vi.fn(),
			getPrioritisedAccessPolicies: vi.fn().mockResolvedValue([]),
			isValidRequest: vi.fn().mockResolvedValue({ valid: true }),
			scoreIncreaseAccessPolicy: vi.fn(
				(p: unknown, bs: number, score: number, sc: unknown) => ({
					score,
					scoreComponents: sc,
				}),
			),
			scoreIncreaseWebView: vi.fn(function (
				bs: number,
				score: number,
				sc: unknown,
			) {
				return {
					score,
					scoreComponents: sc,
				};
			}),
			scoreIncreaseTimestamp: vi.fn(
				(t: number, bs: number, score: number, sc: unknown) => ({
					score,
					scoreComponents: sc,
				}),
			),
			updateScore: vi.fn(),
			setMatchedRule: vi.fn(),
			resolveBundleByDetectorSession: vi.fn().mockResolvedValue(undefined),
			decryptBehavioralData: vi.fn().mockResolvedValue(null),
			updateSessionRecordWithCache: vi.fn().mockResolvedValue(undefined),
		},
		db: {
			getSessionRecordByToken: vi.fn().mockResolvedValue(null),
			getSessionByuserSitekeyIpHash: vi.fn().mockResolvedValue(null),
			getClientRecord: vi.fn(),
			checkAndRemoveSession: vi.fn().mockResolvedValue(undefined),
			getSessionRecordBySessionId: vi.fn().mockResolvedValue(undefined),
		},
		logger: mockLogger as unknown as Record<string, unknown>,
	});

	beforeEach(() => {
		vi.clearAllMocks();
		tasksInstance = makeMockTasks();
		(Tasks as unknown as Mock).mockImplementation(function () {
			return tasksInstance;
		});
	});

	const IPHONE_UA =
		"Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

	const payload = (webView: boolean): Record<string, unknown> => ({
		baseBotScore: 0,
		timestamp: Date.now(),
		userId: "u",
		userAgent: "844bc172f032bdd2d0baae3536c1d66c",
		webView,
		iFrame: false,
		decryptedHeadHash: "abc",
		decryptionFailed: false,
	});

	it("returns 401 when blocked by access policy", async () => {
		const clientRecord = {
			account: "siteBlocked",
			settings: {
				frictionlessThreshold: 0.5,
				disallowWebView: false,
			},
		};
		tasksInstance.db.getClientRecord.mockResolvedValue(clientRecord);

		tasksInstance.frictionlessManager.decryptPayload.mockResolvedValue({
			baseBotScore: 0,
			timestamp: Date.now(),
			userId: "u",
			userAgent: "844bc172f032bdd2d0baae3536c1d66c",
			webView: false,
			iFrame: false,
			decryptedHeadHash: "abc",
			decryptionFailed: false,
		});

		// Mock blocked policy
		tasksInstance.frictionlessManager.getPrioritisedAccessPolicies.mockResolvedValue(
			[
				{
					type: "block",
					captchaType: "image",
					solvedImagesCount: 2,
				},
			],
		);

		const body = {
			token: "tBlocked",
			headHash: "hhBlocked",
			dapp: "siteBlocked",
			user: "u",
		};
		const { req, res, next } = buildReqRes(body);

		// biome-ignore lint/suspicious/noExplicitAny: mock request
		await handler(req as any, res as any, next);

		// Check if next was called (which would indicate an error was thrown before success)
		if (next.mock.calls.length > 0) {
			console.error(
				"next called with:",
				JSON.stringify(next.mock.calls, null, 2),
			);
		}

		expect(next).not.toHaveBeenCalled();
		expect(res.status).toHaveBeenCalledWith(401);
		expect(res.json).toHaveBeenCalledWith(
			expect.objectContaining({
				error: expect.objectContaining({
					code: "ACCESS_POLICY_BLOCK",
					errorId: "ACCESS_POLICY_BLOCK:PROV-89",
				}),
			}),
		);
		expect(
			tasksInstance.frictionlessManager.registerBlockedSession,
		).toHaveBeenCalledWith(
			CaptchaType.image,
			expect.objectContaining({
				siteKey: "siteBlocked",
				reason: FrictionlessReason.ACCESS_POLICY_BLOCK,
			}),
		);
	});

	it("evicts the reused session and re-routes when an access policy forces a different captchaType", async () => {
		const clientRecord = {
			account: "siteDedupConflict",
			settings: {
				captchaType: CaptchaType.frictionless,
				frictionlessThreshold: 0.5,
				imageMaxRounds: 2,
				disallowWebView: false,
			},
		};
		tasksInstance.db.getClientRecord.mockResolvedValue(clientRecord);

		// A previously-cached pow session for this user+IP+sitekey.
		tasksInstance.db.getSessionByuserSitekeyIpHash.mockResolvedValue({
			sessionId: "stale-pow-session",
			captchaType: CaptchaType.pow,
			score: 0,
			webView: false,
		});

		// An access rule (e.g. IP rate-limit) now forces image for this scope.
		tasksInstance.frictionlessManager.getPrioritisedAccessPolicies.mockResolvedValue(
			[{ type: AccessPolicyType.Restrict, captchaType: CaptchaType.image }],
		);

		tasksInstance.frictionlessManager.decryptPayload.mockResolvedValue({
			baseBotScore: 0,
			timestamp: Date.now(),
			userId: "u",
			userAgent: "844bc172f032bdd2d0baae3536c1d66c",
			webView: false,
			iFrame: false,
			decryptedHeadHash: "abc",
			decryptionFailed: false,
		});

		const body = {
			token: "tConflict",
			headHash: "hhConflict",
			dapp: "siteDedupConflict",
			user: "u",
		};
		const { req, res, next } = buildReqRes(body);

		// biome-ignore lint/suspicious/noExplicitAny: mock request
		await handler(req as any, res as any, next);

		expect(next).not.toHaveBeenCalled();
		// The stale pow session is evicted rather than reused...
		expect(tasksInstance.db.checkAndRemoveSession).toHaveBeenCalledWith(
			"stale-pow-session",
		);
		// ...and the request falls through to the access policy, which serves image.
		expect(
			tasksInstance.frictionlessManager.sendAccessRuleCaptcha,
		).toHaveBeenCalledWith(CaptchaType.image, expect.anything());
	});

	it("carries a refresh chain from the session the user refreshed away from", async () => {
		tasksInstance.db.getClientRecord.mockResolvedValue({
			account: "siteRefresh",
			settings: { frictionlessThreshold: 0.5, disallowWebView: false },
		});
		tasksInstance.frictionlessManager.decryptPayload.mockResolvedValue(
			payload(false),
		);
		tasksInstance.db.getSessionRecordBySessionId?.mockResolvedValue({
			siteKey: "siteRefresh",
			userSitekeyIpHash: "hash-u-127.0.0.1-siteRefresh",
			createdAt: new Date(Date.now() - 3000),
			refreshCount: 1,
		});

		const { req, res, next } = buildReqRes({
			token: "tRefresh",
			headHash: "hhRefresh",
			dapp: "siteRefresh",
			user: "u",
			refreshOf: "replaced-session",
		});

		// biome-ignore lint/suspicious/noExplicitAny: mock request
		await handler(req as any, res as any, next);

		expect(next).not.toHaveBeenCalled();
		expect(tasksInstance.db.getSessionRecordBySessionId).toHaveBeenCalledWith(
			"replaced-session",
		);
		expect(
			tasksInstance.frictionlessManager.setSessionParams,
		).toHaveBeenCalledWith(
			expect.objectContaining({
				refreshOf: "replaced-session",
				refreshCount: 2,
				refreshedAfterMs: expect.any(Number),
			}),
		);
		expect(
			tasksInstance.frictionlessManager.setRoutingContext,
		).toHaveBeenCalledWith(
			expect.objectContaining({
				refresh: { count: 2, afterMs: expect.any(Number) },
			}),
		);
	});

	it("ignores a refresh of a session served to someone else", async () => {
		tasksInstance.db.getClientRecord.mockResolvedValue({
			account: "siteRefresh",
			settings: { frictionlessThreshold: 0.5, disallowWebView: false },
		});
		tasksInstance.frictionlessManager.decryptPayload.mockResolvedValue(
			payload(false),
		);
		tasksInstance.db.getSessionRecordBySessionId?.mockResolvedValue({
			siteKey: "siteRefresh",
			userSitekeyIpHash: "hash-someone-else-10.0.0.1-siteRefresh",
			createdAt: new Date(Date.now() - 3000),
			refreshCount: 5,
		});

		const { req, res, next } = buildReqRes({
			token: "tBorrowed",
			headHash: "hhBorrowed",
			dapp: "siteRefresh",
			user: "u",
			refreshOf: "someone-elses-session",
		});

		// biome-ignore lint/suspicious/noExplicitAny: mock request
		await handler(req as any, res as any, next);

		expect(next).not.toHaveBeenCalled();
		expect(
			tasksInstance.frictionlessManager.setSessionParams,
		).toHaveBeenCalledWith(
			expect.not.objectContaining({ refreshOf: expect.anything() }),
		);
		expect(
			tasksInstance.frictionlessManager.setRoutingContext,
		).toHaveBeenCalledWith(
			expect.not.objectContaining({ refresh: expect.anything() }),
		);
	});

	describe("switching a puzzle to image", () => {
		const requestSwitch = async (
			replacedCaptchaType: CaptchaType,
			widgetFeatureFlags: { puzzleImageSwitch?: boolean } | undefined,
			switchToImage: boolean | undefined,
			captchaType?: CaptchaType,
			replacedReason?: FrictionlessReason,
			switchToPuzzle?: boolean,
		): Promise<void> => {
			tasksInstance.db.getClientRecord.mockResolvedValue({
				account: "siteSwitch",
				settings: {
					frictionlessThreshold: 0.5,
					disallowWebView: false,
					...(widgetFeatureFlags && { widgetFeatureFlags }),
					...(captchaType && { captchaType }),
				},
			});
			tasksInstance.frictionlessManager.decryptPayload.mockResolvedValue(
				payload(false),
			);
			tasksInstance.db.getSessionRecordBySessionId?.mockResolvedValue({
				siteKey: "siteSwitch",
				userSitekeyIpHash: "hash-u-127.0.0.1-siteSwitch",
				createdAt: new Date(Date.now() - 3000),
				captchaType: replacedCaptchaType,
				...(replacedReason && { reason: replacedReason }),
			});

			const { req, res, next } = buildReqRes({
				token: "tSwitch",
				headHash: "hhSwitch",
				dapp: "siteSwitch",
				user: "u",
				refreshOf: "replaced-puzzle",
				...(switchToImage !== undefined && { switchToImage }),
				...(switchToPuzzle !== undefined && { switchToPuzzle }),
			});

			// biome-ignore lint/suspicious/noExplicitAny: mock request
			await handler(req as any, res as any, next);
			expect(next).not.toHaveBeenCalled();
		};

		const switchRequested = (): unknown =>
			tasksInstance.frictionlessManager.setImageSwitchRequested.mock
				.calls[0]?.[0];

		it("honours the switch on a site with it enabled", async () => {
			await requestSwitch(
				CaptchaType.puzzle,
				{ puzzleImageSwitch: true },
				true,
			);
			expect(switchRequested()).toBe(true);
		});

		it("honours the switch on a site pinned to puzzle", async () => {
			await requestSwitch(
				CaptchaType.puzzle,
				{ puzzleImageSwitch: true },
				true,
				CaptchaType.puzzle,
			);
			expect(switchRequested()).toBe(true);
		});

		it("ignores the switch on a site without it enabled", async () => {
			await requestSwitch(CaptchaType.puzzle, undefined, true);
			expect(switchRequested()).toBe(false);
		});

		it("ignores the switch away from anything but a puzzle", async () => {
			await requestSwitch(CaptchaType.pow, { puzzleImageSwitch: true }, true);
			expect(switchRequested()).toBe(false);
		});

		it("ignores a plain refresh", async () => {
			await requestSwitch(
				CaptchaType.puzzle,
				{ puzzleImageSwitch: true },
				undefined,
			);
			expect(switchRequested()).toBe(false);
		});

		it("keeps the user's image when they refresh it", async () => {
			await requestSwitch(
				CaptchaType.image,
				{ puzzleImageSwitch: true },
				undefined,
				undefined,
				FrictionlessReason.PUZZLE_USER_SWITCH,
			);
			expect(switchRequested()).toBe(true);
		});

		it("lets the user switch back to the puzzle", async () => {
			await requestSwitch(
				CaptchaType.image,
				{ puzzleImageSwitch: true },
				undefined,
				undefined,
				FrictionlessReason.PUZZLE_USER_SWITCH,
				true,
			);
			expect(switchRequested()).toBe(false);
		});

		const refreshLimitSwitchEnabled = (): unknown =>
			tasksInstance.frictionlessManager.setRefreshLimitSwitchEnabled.mock
				.calls[0]?.[0];

		it("lets the refresh limit switch a frictionless site", async () => {
			await requestSwitch(CaptchaType.puzzle, undefined, undefined);
			expect(refreshLimitSwitchEnabled()).toBe(true);
		});

		it("holds a site pinned to puzzle to its puzzle at the refresh limit", async () => {
			await requestSwitch(
				CaptchaType.puzzle,
				undefined,
				undefined,
				CaptchaType.puzzle,
			);
			expect(refreshLimitSwitchEnabled()).toBe(false);
		});

		it("lets the refresh limit switch a site pinned to puzzle that allows the switch", async () => {
			await requestSwitch(
				CaptchaType.puzzle,
				{ puzzleImageSwitch: true },
				undefined,
				CaptchaType.puzzle,
			);
			expect(refreshLimitSwitchEnabled()).toBe(true);
		});
	});

	it("does not look anything up for an ordinary request", async () => {
		tasksInstance.db.getClientRecord.mockResolvedValue({
			account: "siteNoRefresh",
			settings: { frictionlessThreshold: 0.5, disallowWebView: false },
		});
		tasksInstance.frictionlessManager.decryptPayload.mockResolvedValue(
			payload(false),
		);

		const { req, res, next } = buildReqRes({
			token: "tNoRefresh",
			headHash: "hhNoRefresh",
			dapp: "siteNoRefresh",
			user: "u",
		});

		// biome-ignore lint/suspicious/noExplicitAny: mock request
		await handler(req as any, res as any, next);

		expect(next).not.toHaveBeenCalled();
		expect(tasksInstance.db.getSessionRecordBySessionId).not.toHaveBeenCalled();
		expect(
			tasksInstance.frictionlessManager.setSessionParams,
		).toHaveBeenCalledWith(
			expect.not.objectContaining({ refreshOf: expect.anything() }),
		);
	});

	describe("behavioural data", () => {
		const send = async (behavioralData?: string) => {
			tasksInstance.db.getClientRecord.mockResolvedValue({
				account: "siteBd",
				settings: { frictionlessThreshold: 0.5, disallowWebView: false },
			});
			tasksInstance.frictionlessManager.decryptPayload.mockResolvedValue(
				payload(false),
			);
			const { req, res, next } = buildReqRes({
				token: "tBd",
				headHash: "hhBd",
				dapp: "siteBd",
				user: "u",
				detectorSessionId: "det-bd",
				...(behavioralData !== undefined && { behavioralData }),
			});
			// biome-ignore lint/suspicious/noExplicitAny: mock request
			await handler(req as any, res as any, next);
			return {
				next,
				params:
					tasksInstance.frictionlessManager.setSessionParams.mock.calls[0]?.[0],
			};
		};

		it("puts the device readings on the session", async () => {
			tasksInstance.frictionlessManager.decryptBehavioralData.mockResolvedValue(
				{
					collector1: [],
					collector2: [{ x: 1, y: 1, timestamp: 1 }],
					collector3: [],
					deviceCapability: "mobile",
					timestamp: 0,
				},
			);

			const { params } = await send("encrypted");

			expect(
				tasksInstance.frictionlessManager.decryptBehavioralData,
			).toHaveBeenCalledWith("encrypted", undefined);
			expect(params?.solveDevice).toEqual({
				deviceCapability: "mobile",
				touchEventCount: 1,
			});
		});

		it("serves the request without readings when the data cannot be read", async () => {
			tasksInstance.frictionlessManager.decryptBehavioralData.mockRejectedValue(
				new Error("boom"),
			);

			const { next, params } = await send("encrypted");

			expect(next).not.toHaveBeenCalled();
			expect(params).toBeDefined();
			expect(params).not.toHaveProperty("solveDevice");
		});

		it("puts nothing on the session when none was sent", async () => {
			const { params } = await send();

			expect(
				tasksInstance.frictionlessManager.decryptBehavioralData,
			).not.toHaveBeenCalled();
			expect(params).not.toHaveProperty("solveDevice");
		});
	});

	describe("proof of fingerprint", () => {
		const BUCKET = "9f1c3a0e7b2d4c6a8e0f1a2b3c4d5e6f";
		const proof = encodeFingerprintProof(
			buildFingerprintProofFromComponents({
				timezone: { value: "Europe/London", duration: 1 },
				colorDepth: { value: 24, duration: 1 },
				deviceBucket: { value: BUCKET, duration: 1 },
			}),
		);

		const send = async (fingerprintProof?: string) => {
			tasksInstance.db.getClientRecord.mockResolvedValue({
				account: "siteFp",
				settings: { frictionlessThreshold: 0.5, disallowWebView: false },
			});
			tasksInstance.frictionlessManager.decryptPayload.mockResolvedValue(
				payload(false),
			);
			const { req, res, next } = buildReqRes({
				token: "tFp",
				headHash: "hhFp",
				dapp: "siteFp",
				user: "u",
				...(fingerprintProof !== undefined && { fingerprintProof }),
			});
			// biome-ignore lint/suspicious/noExplicitAny: mock request
			await handler(req as any, res as any, next);
			return tasksInstance.frictionlessManager.setSessionParams.mock
				.calls[0]?.[0];
		};

		it("puts the verified summary on the session", async () => {
			const params = await send(proof);

			expect(params?.fingerprintSummary?.bucketId).toBe(BUCKET);
		});

		it("puts nothing on the session for a proof that does not verify", async () => {
			const params = await send("not-a-proof");

			expect(params).toBeDefined();
			expect(params).not.toHaveProperty("fingerprintSummary");
		});

		it("puts nothing on the session when no proof was sent", async () => {
			const params = await send();

			expect(params).toBeDefined();
			expect(params).not.toHaveProperty("fingerprintSummary");
		});
	});

	it("reuses the cached session when no access policy conflicts with its captchaType", async () => {
		const clientRecord = {
			account: "siteDedupOk",
			settings: {
				captchaType: CaptchaType.frictionless,
				frictionlessThreshold: 0.5,
				disallowWebView: false,
			},
		};
		tasksInstance.db.getClientRecord.mockResolvedValue(clientRecord);

		tasksInstance.db.getSessionByuserSitekeyIpHash.mockResolvedValue({
			sessionId: "live-pow-session",
			captchaType: CaptchaType.pow,
			score: 0,
			webView: false,
		});
		// No matching access policy (default mock returns []) → reuse as-is.

		const body = {
			token: "tOk",
			headHash: "hhOk",
			dapp: "siteDedupOk",
			user: "u",
		};
		const { req, res, next } = buildReqRes(body);

		// biome-ignore lint/suspicious/noExplicitAny: mock request
		await handler(req as any, res as any, next);

		expect(next).not.toHaveBeenCalled();
		expect(tasksInstance.db.checkAndRemoveSession).not.toHaveBeenCalled();
		expect(
			tasksInstance.frictionlessManager.sendImageCaptcha,
		).not.toHaveBeenCalled();
		expect(res.json).toHaveBeenCalledWith(
			expect.objectContaining({ sessionId: "live-pow-session" }),
		);
	});

	describe("several widgets on one page", () => {
		const clientRecord = {
			account: "siteManyWidgets",
			settings: {
				captchaType: CaptchaType.frictionless,
				frictionlessThreshold: 0.5,
				disallowWebView: false,
			},
		};
		const request = (widgetSlot?: number): Record<string, unknown> => ({
			token: `tSlot${widgetSlot}`,
			headHash: "hhSlot",
			dapp: "siteManyWidgets",
			user: "u",
			...(widgetSlot !== undefined && { widgetSlot }),
		});

		beforeEach(() => {
			tasksInstance.db.getClientRecord.mockResolvedValue(clientRecord);
			tasksInstance.frictionlessManager.decryptPayload.mockResolvedValue(
				payload(false),
			);
		});

		it("looks up a separate dedup session for each widget slot", async () => {
			for (const widgetSlot of [undefined, 0, 1, 2]) {
				const { req, res, next } = buildReqRes(request(widgetSlot));
				// biome-ignore lint/suspicious/noExplicitAny: mock request
				await handler(req as any, res as any, next);
				expect(next).not.toHaveBeenCalled();
			}

			const lookedUp =
				tasksInstance.db.getSessionByuserSitekeyIpHash.mock.calls.map(
					(call: unknown[]) => call[0],
				);
			expect(lookedUp[0]).toBe(lookedUp[1]);
			expect(new Set(lookedUp).size).toBe(3);
		});

		it("rejects a widget slot past the cap", async () => {
			const { req, res, next } = buildReqRes(request(MAX_WIDGET_SLOT + 1));
			// biome-ignore lint/suspicious/noExplicitAny: mock request
			await handler(req as any, res as any, next);

			expect(next).toHaveBeenCalled();
			expect(
				tasksInstance.db.getSessionByuserSitekeyIpHash,
			).not.toHaveBeenCalled();
		});
	});

	it("evicts the reused session and re-routes when the routing machine returns a different captchaType", async () => {
		const clientRecord = {
			account: "siteDedupRoutingConflict",
			settings: {
				captchaType: CaptchaType.frictionless,
				frictionlessThreshold: 0.5,
				imageMaxRounds: 2,
				disallowWebView: false,
			},
		};
		tasksInstance.db.getClientRecord.mockResolvedValue(clientRecord);

		// A previously-cached pow session for this user+IP+sitekey, minted
		// before the routing machine below was published.
		tasksInstance.db.getSessionByuserSitekeyIpHash.mockResolvedValue({
			sessionId: "stale-pow-session-routing",
			captchaType: CaptchaType.pow,
			score: 0,
			webView: false,
		});

		// No access policy in play.
		tasksInstance.frictionlessManager.getPrioritisedAccessPolicies.mockResolvedValue(
			[],
		);

		// Routing machine now wants puzzle for everyone.
		tasksInstance.frictionlessManager.applyRoutingMachine.mockResolvedValue({
			captchaType: CaptchaType.puzzle,
		});

		tasksInstance.frictionlessManager.decryptPayload.mockResolvedValue({
			baseBotScore: 0,
			timestamp: Date.now(),
			userId: "u",
			userAgent: "844bc172f032bdd2d0baae3536c1d66c",
			webView: false,
			iFrame: false,
			decryptedHeadHash: "abc",
			decryptionFailed: false,
		});

		const body = {
			token: "tRoutingConflict",
			headHash: "hhRoutingConflict",
			dapp: "siteDedupRoutingConflict",
			user: "u",
		};
		const { req, res, next } = buildReqRes(body);

		// biome-ignore lint/suspicious/noExplicitAny: mock request
		await handler(req as any, res as any, next);

		expect(next).not.toHaveBeenCalled();
		// The stale pow session is evicted before the reuse_session path
		// can return it.
		expect(tasksInstance.db.checkAndRemoveSession).toHaveBeenCalledWith(
			"stale-pow-session-routing",
		);
		// Reuse-session response shape is NOT used.
		expect(res.json).not.toHaveBeenCalledWith(
			expect.objectContaining({ sessionId: "stale-pow-session-routing" }),
		);
	});

	it("keeps reusing a session whose type an access rule named, even when the routing machine wants another", async () => {
		tasksInstance.db.getClientRecord.mockResolvedValue({
			account: "siteDedupRuleOverRouting",
			settings: {
				captchaType: CaptchaType.frictionless,
				frictionlessThreshold: 0.5,
				disallowWebView: false,
			},
		});
		tasksInstance.db.getSessionByuserSitekeyIpHash.mockResolvedValue({
			sessionId: "rule-image-session",
			captchaType: CaptchaType.image,
			score: 0,
			webView: false,
		});
		tasksInstance.frictionlessManager.getPrioritisedAccessPolicies.mockResolvedValue(
			[{ type: AccessPolicyType.Restrict, captchaType: CaptchaType.image }],
		);
		tasksInstance.frictionlessManager.applyRoutingMachine.mockResolvedValue({
			captchaType: CaptchaType.puzzle,
		});

		const { req, res, next } = buildReqRes({
			token: "tRuleOverRouting",
			headHash: "hhRuleOverRouting",
			dapp: "siteDedupRuleOverRouting",
			user: "u",
		});
		await handler(req as never, res as never, next);

		expect(next).not.toHaveBeenCalled();
		expect(tasksInstance.db.checkAndRemoveSession).not.toHaveBeenCalled();
		expect(res.json).toHaveBeenCalledWith(
			expect.objectContaining({ sessionId: "rule-image-session" }),
		);
	});

	describe("captcha type feature flags", () => {
		const stubDecrypt = () =>
			tasksInstance.frictionlessManager.decryptPayload.mockResolvedValue({
				baseBotScore: 0,
				timestamp: Date.now(),
				userId: "u",
				userAgent: "844bc172f032bdd2d0baae3536c1d66c",
				webView: false,
				iFrame: false,
				decryptedHeadHash: "abc",
				decryptionFailed: false,
			});

		const request = async (dapp: string) => {
			const { req, res, next } = buildReqRes({
				token: `t-${dapp}`,
				headHash: `hh-${dapp}`,
				dapp,
				user: "u",
			});
			// biome-ignore lint/suspicious/noExplicitAny: mock request
			await handler(req as any, res as any, next);
			return { res, next };
		};

		it("evicts a reused puzzle session once puzzle is switched off", async () => {
			tasksInstance.db.getClientRecord.mockResolvedValue({
				account: "sitePuzzleOff",
				settings: {
					captchaType: CaptchaType.frictionless,
					frictionlessThreshold: 0.5,
					disallowWebView: false,
					captchaTypeFeatureFlags: { puzzle: false },
				},
			});
			tasksInstance.db.getSessionByuserSitekeyIpHash.mockResolvedValue({
				sessionId: "puzzle-minted-before-switch-off",
				captchaType: CaptchaType.puzzle,
				score: 0,
				webView: false,
			});
			stubDecrypt();

			const { res } = await request("sitePuzzleOff");

			expect(tasksInstance.db.checkAndRemoveSession).toHaveBeenCalledWith(
				"puzzle-minted-before-switch-off",
			);
			expect(res.json).not.toHaveBeenCalledWith(
				expect.objectContaining({
					sessionId: "puzzle-minted-before-switch-off",
				}),
			);
		});

		it("keeps reusing an image session while the router asks for a switched-off puzzle", async () => {
			tasksInstance.db.getClientRecord.mockResolvedValue({
				account: "sitePuzzleOffRouter",
				settings: {
					captchaType: CaptchaType.frictionless,
					frictionlessThreshold: 0.5,
					disallowWebView: false,
					captchaTypeFeatureFlags: { puzzle: false },
				},
			});
			tasksInstance.db.getSessionByuserSitekeyIpHash.mockResolvedValue({
				sessionId: "image-session",
				captchaType: CaptchaType.image,
				score: 0,
				webView: false,
			});
			tasksInstance.frictionlessManager.applyRoutingMachine.mockResolvedValue({
				captchaType: CaptchaType.puzzle,
			});

			const { res } = await request("sitePuzzleOffRouter");

			expect(tasksInstance.db.checkAndRemoveSession).not.toHaveBeenCalled();
			expect(res.json).toHaveBeenCalledWith(
				expect.objectContaining({ sessionId: "image-session" }),
			);
		});

		it("holds a frictionless site to its challenge types and the feature flags", async () => {
			tasksInstance.db.getClientRecord.mockResolvedValue({
				account: "siteFrictionlessTypes",
				settings: {
					captchaType: CaptchaType.frictionless,
					frictionlessThreshold: 0.5,
					disallowWebView: false,
					frictionlessTypes: { image: false, puzzle: true },
					captchaTypeFeatureFlags: { puzzle: false },
				},
			});
			stubDecrypt();

			await request("siteFrictionlessTypes");

			expect(
				tasksInstance.frictionlessManager.setAllowedCaptchaTypes,
			).toHaveBeenCalledWith({ image: false, puzzle: false, iconOrder: false });
		});

		it("holds a site pinned to puzzle to the feature flags before the short-circuit", async () => {
			tasksInstance.db.getClientRecord.mockResolvedValue({
				account: "sitePinnedPuzzle",
				settings: {
					captchaType: CaptchaType.puzzle,
					frictionlessThreshold: 0.5,
					disallowWebView: false,
					frictionlessTypes: { image: false, puzzle: true },
					captchaTypeFeatureFlags: { puzzle: false },
				},
			});

			await request("sitePinnedPuzzle");

			const setAllowed =
				tasksInstance.frictionlessManager.setAllowedCaptchaTypes;
			const sendPuzzle = tasksInstance.frictionlessManager.sendPuzzleCaptcha;
			expect(setAllowed).toHaveBeenCalledWith({
				image: true,
				puzzle: false,
				iconOrder: false,
			});
			expect(sendPuzzle).toHaveBeenCalled();
			expect(setAllowed.mock.invocationCallOrder[0]).toBeLessThan(
				sendPuzzle.mock.invocationCallOrder[0] ?? 0,
			);
		});

		it.each([
			{ audioAccessibilityEnabled: true, audio: true, offered: true },
			{ audioAccessibilityEnabled: true, audio: false, offered: false },
			{ audioAccessibilityEnabled: true, audio: undefined, offered: false },
			{ audioAccessibilityEnabled: false, audio: true, offered: false },
		])(
			"offers the audio alternative only with both switches on: %o",
			async ({ audioAccessibilityEnabled, audio, offered }) => {
				const dapp = `siteAudio-${audioAccessibilityEnabled}-${audio}`;
				tasksInstance.db.getClientRecord.mockResolvedValue({
					account: dapp,
					settings: {
						captchaType: CaptchaType.image,
						frictionlessThreshold: 0.5,
						disallowWebView: false,
						audioAccessibilityEnabled,
						captchaTypeFeatureFlags: { audio },
					},
				});

				await request(dapp);

				expect(
					tasksInstance.frictionlessManager.setAudioAlternativeEnabled,
				).toHaveBeenCalledWith(offered);
			},
		);
	});

	// `decryptPayload` returns `userAgent` hashed, for the mismatch check only.
	// Routing it into `derivePlatform` pinned `platform.isApple` to false, so
	// the global machine's Apple passthrough never fired on a fresh session and
	// genuine iPhones fell through to the rate ladder.
	it("gives the routing machine the request user agent, not the hashed one", async () => {
		const clientRecord = {
			account: "siteRoutingUa",
			settings: {
				captchaType: CaptchaType.frictionless,
				frictionlessThreshold: 0.5,
				disallowWebView: false,
			},
		};
		tasksInstance.db.getClientRecord.mockResolvedValue(clientRecord);
		tasksInstance.frictionlessManager.decryptPayload.mockResolvedValue(
			payload(false),
		);

		const body = {
			token: "tRoutingUa",
			headHash: "hhRoutingUa",
			dapp: "siteRoutingUa",
			user: "u",
		};
		const { req, res, next } = buildReqRes(body);
		req.headers["user-agent"] = IPHONE_UA;

		// biome-ignore lint/suspicious/noExplicitAny: mock request
		await handler(req as any, res as any, next);

		expect(next).not.toHaveBeenCalled();
		expect(
			tasksInstance.frictionlessManager.setRoutingContext,
		).toHaveBeenCalledWith(
			expect.objectContaining({
				platform: expect.objectContaining({ isApple: true }),
				raw: expect.objectContaining({ userAgent: IPHONE_UA }),
			}),
		);
	});

	it.each([
		{ triggeredDetectors: [3, 7], expected: [3, 7] },
		{ triggeredDetectors: [], expected: undefined },
		{ triggeredDetectors: undefined, expected: undefined },
	])(
		"gives the routing machine triggered detectors $triggeredDetectors",
		async ({
			triggeredDetectors,
			expected,
		}: {
			triggeredDetectors: number[] | undefined;
			expected: number[] | undefined;
		}) => {
			tasksInstance.db.getClientRecord.mockResolvedValue({
				account: "siteRoutingDetectors",
				settings: {
					captchaType: CaptchaType.frictionless,
					frictionlessThreshold: 0.5,
					disallowWebView: false,
				},
			});
			tasksInstance.frictionlessManager.decryptPayload.mockResolvedValue({
				...payload(false),
				triggeredDetectors,
			});

			const { req, res, next } = buildReqRes({
				token: "tRoutingDetectors",
				headHash: "hhRoutingDetectors",
				dapp: "siteRoutingDetectors",
				user: "u",
			});

			// biome-ignore lint/suspicious/noExplicitAny: mock request
			await handler(req as any, res as any, next);

			expect(next).not.toHaveBeenCalled();
			const ctx: RoutingContext =
				tasksInstance.frictionlessManager.setRoutingContext.mock.calls.at(
					-1,
				)?.[0];
			expect(ctx.raw.triggeredDetectors).toEqual(expected);
		},
	);

	it.each([
		{ mode: undefined, siteMode: undefined, raw: { mode: ModeEnum.visible } },
		{
			mode: ModeEnum.invisible,
			siteMode: ModeEnum.visible,
			raw: { mode: ModeEnum.invisible, siteMode: ModeEnum.visible },
		},
		{
			mode: ModeEnum.visible,
			siteMode: ModeEnum.invisible,
			raw: { mode: ModeEnum.visible, siteMode: ModeEnum.invisible },
		},
	])(
		"gives the routing machine the request's mode $mode and the site's $siteMode",
		async ({
			mode,
			siteMode,
			raw,
		}: {
			mode: ModeEnum | undefined;
			siteMode: ModeEnum | undefined;
			raw: { mode: ModeEnum; siteMode?: ModeEnum };
		}) => {
			tasksInstance.db.getClientRecord.mockResolvedValue({
				account: "siteRoutingMode",
				settings: {
					captchaType: CaptchaType.frictionless,
					frictionlessThreshold: 0.5,
					disallowWebView: false,
					...(siteMode && { mode: siteMode }),
				},
			});
			tasksInstance.frictionlessManager.decryptPayload.mockResolvedValue(
				payload(false),
			);

			const { req, res, next } = buildReqRes({
				token: "tRoutingMode",
				headHash: "hhRoutingMode",
				dapp: "siteRoutingMode",
				user: "u",
				...(mode && { mode }),
			});

			// biome-ignore lint/suspicious/noExplicitAny: mock request
			await handler(req as any, res as any, next);

			expect(next).not.toHaveBeenCalled();
			const ctx: RoutingContext =
				tasksInstance.frictionlessManager.setRoutingContext.mock.calls.at(
					-1,
				)?.[0];
			expect(ctx.raw.mode).toBe(raw.mode);
			expect(ctx.raw.siteMode).toBe(raw.siteMode);
		},
	);

	it.each([
		{ siteProfile: undefined },
		{ siteProfile: { fullPathReferer: { share: 0, sessions: 20000 } } },
	])(
		"gives the routing machine the site profile $siteProfile",
		async ({
			siteProfile,
		}: {
			siteProfile: Record<string, unknown> | undefined;
		}) => {
			tasksInstance.db.getClientRecord.mockResolvedValue({
				account: "siteRoutingProfile",
				settings: {
					captchaType: CaptchaType.frictionless,
					frictionlessThreshold: 0.5,
					disallowWebView: false,
					...(siteProfile && { siteProfile }),
				},
			});
			tasksInstance.frictionlessManager.decryptPayload.mockResolvedValue(
				payload(false),
			);

			const { req, res, next } = buildReqRes({
				token: "tRoutingProfile",
				headHash: "hhRoutingProfile",
				dapp: "siteRoutingProfile",
				user: "u",
			});

			// biome-ignore lint/suspicious/noExplicitAny: mock request
			await handler(req as any, res as any, next);

			expect(next).not.toHaveBeenCalled();
			const ctx: RoutingContext =
				tasksInstance.frictionlessManager.setRoutingContext.mock.calls.at(
					-1,
				)?.[0];
			expect(ctx.raw.siteProfile).toEqual(siteProfile);
		},
	);

	it("gives the routing machine the site profile when it reuses a cached session", async () => {
		const siteProfile = { fullPathReferer: { share: 0, sessions: 20000 } };
		tasksInstance.db.getClientRecord.mockResolvedValue({
			account: "siteDedupRoutingProfile",
			settings: {
				captchaType: CaptchaType.frictionless,
				frictionlessThreshold: 0.5,
				disallowWebView: false,
				siteProfile,
			},
		});
		tasksInstance.db.getSessionByuserSitekeyIpHash.mockResolvedValue({
			sessionId: "live-pow-session-routing-profile",
			captchaType: CaptchaType.pow,
			score: 0,
			webView: false,
		});
		tasksInstance.frictionlessManager.applyRoutingMachine.mockResolvedValue({
			captchaType: CaptchaType.pow,
		});

		const { req, res, next } = buildReqRes({
			token: "tDedupRoutingProfile",
			headHash: "hhDedupRoutingProfile",
			dapp: "siteDedupRoutingProfile",
			user: "u",
		});

		// biome-ignore lint/suspicious/noExplicitAny: mock request
		await handler(req as any, res as any, next);

		expect(next).not.toHaveBeenCalled();
		const routingInput: RoutingContext | undefined =
			tasksInstance.frictionlessManager.applyRoutingMachine.mock.calls.at(
				-1,
			)?.[1];
		expect(routingInput?.raw.siteProfile).toEqual(siteProfile);
	});

	it("reuses the cached session when the routing machine returns the same captchaType", async () => {
		const clientRecord = {
			account: "siteDedupRoutingAgrees",
			settings: {
				captchaType: CaptchaType.frictionless,
				frictionlessThreshold: 0.5,
				disallowWebView: false,
			},
		};
		tasksInstance.db.getClientRecord.mockResolvedValue(clientRecord);

		tasksInstance.db.getSessionByuserSitekeyIpHash.mockResolvedValue({
			sessionId: "live-pow-session-routing-agrees",
			captchaType: CaptchaType.pow,
			score: 0,
			webView: false,
		});

		// Routing machine agrees with the cached captchaType — no eviction.
		tasksInstance.frictionlessManager.applyRoutingMachine.mockResolvedValue({
			captchaType: CaptchaType.pow,
		});

		const body = {
			token: "tRoutingAgrees",
			headHash: "hhRoutingAgrees",
			dapp: "siteDedupRoutingAgrees",
			user: "u",
		};
		const { req, res, next } = buildReqRes(body);

		// biome-ignore lint/suspicious/noExplicitAny: mock request
		await handler(req as any, res as any, next);

		expect(next).not.toHaveBeenCalled();
		expect(tasksInstance.db.checkAndRemoveSession).not.toHaveBeenCalled();
		expect(res.json).toHaveBeenCalledWith(
			expect.objectContaining({
				sessionId: "live-pow-session-routing-agrees",
			}),
		);
	});

	// Regression: dedup returned a session bound to pool bundle A, but the
	// client on this request just did a fresh /detector/assign that returned
	// bundle B (uniform-random pick across the pool). If we evict the cached
	// session and mint a fresh one, any concurrent /captcha/{type} or
	// solution call the client already has in flight for the cached sessionId
	// hits `No session found` → `INCORRECT_CAPTCHA_TYPE` → 400 (rate reached
	// ~21% of the heaviest sitekey's /captcha/pow post-hotfix, up from 0.3%
	// baseline). Instead, rebind the cached session's `bundleId` in-place
	// with cache-first write-behind semantics — future decrypts for this
	// sessionId use the fresh key, and the in-flight calls with the same
	// sessionId keep working. Only the bundleId changes; captchaType,
	// score, threshold etc. stay put.
	it("rebinds the reused session's bundleId in-place when the incoming detectorSessionId bundle differs from the cached one (does NOT evict)", async () => {
		const clientRecord = {
			account: "siteDedupBundleConflict",
			settings: {
				captchaType: CaptchaType.frictionless,
				frictionlessThreshold: 0.5,
				imageMaxRounds: 2,
				disallowWebView: false,
			},
		};
		tasksInstance.db.getClientRecord.mockResolvedValue(clientRecord);

		// Cached session was minted with bundle-A.
		tasksInstance.db.getSessionByuserSitekeyIpHash.mockResolvedValue({
			sessionId: "live-pow-session-bundle-conflict",
			captchaType: CaptchaType.pow,
			score: 0,
			webView: false,
			bundleId: "bundle-A",
		});

		// No policy conflict; routing agrees on captchaType.
		tasksInstance.frictionlessManager.getPrioritisedAccessPolicies.mockResolvedValue(
			[],
		);
		tasksInstance.frictionlessManager.applyRoutingMachine.mockResolvedValue({
			captchaType: CaptchaType.pow,
		});

		// The fresh /detector/assign on this request resolved to bundle-B.
		tasksInstance.frictionlessManager.resolveBundleByDetectorSession.mockResolvedValue(
			{ bundleId: "bundle-B", key: "k", innerConfig: "c" },
		);

		tasksInstance.frictionlessManager.decryptPayload.mockResolvedValue({
			baseBotScore: 0,
			timestamp: Date.now(),
			userId: "u",
			userAgent: "844bc172f032bdd2d0baae3536c1d66c",
			webView: false,
			iFrame: false,
			decryptedHeadHash: "abc",
			decryptionFailed: false,
		});

		const body = {
			token: "tBundleConflict",
			headHash: "hhBundleConflict",
			dapp: "siteDedupBundleConflict",
			user: "u",
			detectorSessionId: "det-fresh",
		};
		const { req, res, next } = buildReqRes(body);

		// biome-ignore lint/suspicious/noExplicitAny: mock request
		await handler(req as any, res as any, next);

		expect(next).not.toHaveBeenCalled();
		// The session is NOT evicted — that was the pre-fix behaviour that
		// caused NO_SESSION_FOUND on concurrent /captcha/{type} calls.
		expect(tasksInstance.db.checkAndRemoveSession).not.toHaveBeenCalled();
		// The bundleId is rebound in-place via the cache-first write-behind
		// path so the same sessionId keeps working with the new key.
		expect(
			tasksInstance.frictionlessManager.updateSessionRecordWithCache,
		).toHaveBeenCalledWith(
			"live-pow-session-bundle-conflict",
			expect.objectContaining({ bundleId: "bundle-B" }),
		);
		// And the client gets the SAME sessionId back — no fresh mint, no
		// in-flight-call disruption.
		expect(res.json).toHaveBeenCalledWith(
			expect.objectContaining({
				sessionId: "live-pow-session-bundle-conflict",
				captchaType: CaptchaType.pow,
			}),
		);
		expect(
			tasksInstance.frictionlessManager.sendPowCaptcha,
		).not.toHaveBeenCalled();
	});

	it("reuses the cached session when the incoming detectorSessionId bundle matches the cached session's bundleId", async () => {
		const clientRecord = {
			account: "siteDedupBundleAgrees",
			settings: {
				captchaType: CaptchaType.frictionless,
				frictionlessThreshold: 0.5,
				disallowWebView: false,
			},
		};
		tasksInstance.db.getClientRecord.mockResolvedValue(clientRecord);

		tasksInstance.db.getSessionByuserSitekeyIpHash.mockResolvedValue({
			sessionId: "live-pow-session-bundle-agrees",
			captchaType: CaptchaType.pow,
			score: 0,
			webView: false,
			bundleId: "bundle-A",
		});

		tasksInstance.frictionlessManager.applyRoutingMachine.mockResolvedValue({
			captchaType: CaptchaType.pow,
		});

		tasksInstance.frictionlessManager.resolveBundleByDetectorSession.mockResolvedValue(
			{ bundleId: "bundle-A", key: "k", innerConfig: "c" },
		);

		const body = {
			token: "tBundleAgrees",
			headHash: "hhBundleAgrees",
			dapp: "siteDedupBundleAgrees",
			user: "u",
			detectorSessionId: "det-fresh-agrees",
		};
		const { req, res, next } = buildReqRes(body);

		// biome-ignore lint/suspicious/noExplicitAny: mock request
		await handler(req as any, res as any, next);

		expect(next).not.toHaveBeenCalled();
		expect(tasksInstance.db.checkAndRemoveSession).not.toHaveBeenCalled();
		expect(res.json).toHaveBeenCalledWith(
			expect.objectContaining({
				sessionId: "live-pow-session-bundle-agrees",
			}),
		);
	});

	// The fallback branch matters just as much as the conflict branch: when
	// the incoming detectorSessionId's Redis binding has expired we cannot
	// see the fresh bundleId, and evicting on that basis would churn every
	// returning user whose page has been open longer than the binding TTL.
	// So we must NOT evict — reuse and let the client's next retry
	// re-bootstrap if the OAEP failure recurs.
	it("reuses the cached session when the incoming detectorSessionId binding cannot be resolved", async () => {
		const clientRecord = {
			account: "siteDedupBundleUnresolved",
			settings: {
				captchaType: CaptchaType.frictionless,
				frictionlessThreshold: 0.5,
				disallowWebView: false,
			},
		};
		tasksInstance.db.getClientRecord.mockResolvedValue(clientRecord);

		tasksInstance.db.getSessionByuserSitekeyIpHash.mockResolvedValue({
			sessionId: "live-pow-session-bundle-unresolved",
			captchaType: CaptchaType.pow,
			score: 0,
			webView: false,
			bundleId: "bundle-A",
		});

		tasksInstance.frictionlessManager.applyRoutingMachine.mockResolvedValue({
			captchaType: CaptchaType.pow,
		});

		// Binding expired / never existed — resolve returns undefined.
		tasksInstance.frictionlessManager.resolveBundleByDetectorSession.mockResolvedValue(
			undefined,
		);

		const body = {
			token: "tBundleUnresolved",
			headHash: "hhBundleUnresolved",
			dapp: "siteDedupBundleUnresolved",
			user: "u",
			detectorSessionId: "det-expired",
		};
		const { req, res, next } = buildReqRes(body);

		// biome-ignore lint/suspicious/noExplicitAny: mock request
		await handler(req as any, res as any, next);

		expect(next).not.toHaveBeenCalled();
		expect(tasksInstance.db.checkAndRemoveSession).not.toHaveBeenCalled();
		expect(res.json).toHaveBeenCalledWith(
			expect.objectContaining({
				sessionId: "live-pow-session-bundle-unresolved",
			}),
		);
	});

	// Frontend error-path coverage — sitting alongside the dedup + rebind
	// tests because the same handler is where these client-side mistakes
	// surface. `frontend sends an incorrect bundleId` = detectorSessionId
	// present but its Redis binding no longer exists in the current in-
	// memory pool (rotation, restart, or the client memoised a stale
	// bundleId from before a pool rotation). Server sees "no bundle
	// resolved" and MUST fall through cleanly — not evict, not error, not
	// promote the stale bundleId. Distinct from the deleted-session and
	// wrong-captchaType handlers which live on the per-type
	// /captcha/{type} routes and are covered by the isValidRequest
	// describe in captchaManager.unit.test.ts (NO_SESSION_FOUND at
	// ~line 887, INCORRECT_CAPTCHA_TYPE at ~line 900).
	it("gracefully handles a frontend-supplied detectorSessionId whose bundleId is no longer in the pool", async () => {
		const clientRecord = {
			account: "siteBundleGone",
			settings: {
				captchaType: CaptchaType.frictionless,
				frictionlessThreshold: 0.5,
				disallowWebView: false,
			},
		};
		tasksInstance.db.getClientRecord.mockResolvedValue(clientRecord);
		tasksInstance.db.getSessionByuserSitekeyIpHash.mockResolvedValue({
			sessionId: "live-pow-session-bundle-gone",
			captchaType: CaptchaType.pow,
			score: 0,
			webView: false,
			bundleId: "bundle-A",
		});
		tasksInstance.frictionlessManager.applyRoutingMachine.mockResolvedValue({
			captchaType: CaptchaType.pow,
		});
		// The client sent a detectorSessionId, but by the time we look it
		// up in Redis the binding is gone (pool rotated OR TTL expired OR
		// the client's cached detectorSessionId was never issued). Resolve
		// returns undefined — no fresh bundleId to compare against.
		tasksInstance.frictionlessManager.resolveBundleByDetectorSession.mockResolvedValue(
			undefined,
		);

		const body = {
			token: "tBundleGone",
			headHash: "hhBundleGone",
			dapp: "siteBundleGone",
			user: "u",
			// The stale/unknown identifier from the frontend.
			detectorSessionId: "det-stale-from-pre-rotation",
		};
		const { req, res, next } = buildReqRes(body);

		// biome-ignore lint/suspicious/noExplicitAny: mock request
		await handler(req as any, res as any, next);

		expect(next).not.toHaveBeenCalled();
		// Must NOT evict — churning every returning user whose page has
		// been open longer than the binding TTL would break the widget.
		expect(tasksInstance.db.checkAndRemoveSession).not.toHaveBeenCalled();
		// Must NOT rebind — we cannot rebind to an unknown bundle.
		expect(
			tasksInstance.frictionlessManager.updateSessionRecordWithCache,
		).not.toHaveBeenCalled();
		// Reuse response served with the cached sessionId unchanged. Any
		// OAEP failure on subsequent hops will surface via the DM's empty-
		// BDP path, not as an INCORRECT_CAPTCHA_TYPE 400.
		expect(res.json).toHaveBeenCalledWith(
			expect.objectContaining({
				sessionId: "live-pow-session-bundle-gone",
				captchaType: CaptchaType.pow,
			}),
		);
	});

	describe("configured-captcha-type short-circuit", () => {
		it("calls sendImageCaptcha and skips the decision machine when settings.captchaType is image", async () => {
			tasksInstance.db.getClientRecord.mockResolvedValue({
				account: "siteImage",
				settings: {
					captchaType: CaptchaType.image,
					imageMaxRounds: 4,
					frictionlessThreshold: 0.5,
				},
			});

			const body = {
				token: "tImg",
				headHash: "hh",
				dapp: "siteImage",
				user: "u",
			};
			const { req, res, next } = buildReqRes(body);

			// biome-ignore lint/suspicious/noExplicitAny: mock request
			await handler(req as any, res as any, next);

			expect(next).not.toHaveBeenCalled();
			expect(
				tasksInstance.frictionlessManager.sendImageCaptcha,
			).toHaveBeenCalledWith(
				expect.objectContaining({
					token: "tImg",
					siteKey: "siteImage",
					solvedImagesCount: 4,
				}),
			);
			expect(
				tasksInstance.frictionlessManager.decryptPayload,
			).not.toHaveBeenCalled();
			expect(
				tasksInstance.frictionlessManager.sendPowCaptcha,
			).not.toHaveBeenCalled();
			expect(
				tasksInstance.frictionlessManager.sendPuzzleCaptcha,
			).not.toHaveBeenCalled();
		});

		it("calls sendPowCaptcha and skips the decision machine when settings.captchaType is pow", async () => {
			tasksInstance.db.getClientRecord.mockResolvedValue({
				account: "sitePow",
				settings: {
					captchaType: CaptchaType.pow,
					frictionlessThreshold: 0.5,
				},
			});

			const body = {
				token: "tPow",
				headHash: "hh",
				dapp: "sitePow",
				user: "u",
			};
			const { req, res, next } = buildReqRes(body);

			// biome-ignore lint/suspicious/noExplicitAny: mock request
			await handler(req as any, res as any, next);

			expect(next).not.toHaveBeenCalled();
			expect(
				tasksInstance.frictionlessManager.sendPowCaptcha,
			).toHaveBeenCalledWith(
				expect.objectContaining({
					token: "tPow",
					siteKey: "sitePow",
				}),
			);
			expect(
				tasksInstance.frictionlessManager.decryptPayload,
			).not.toHaveBeenCalled();
			expect(
				tasksInstance.frictionlessManager.sendImageCaptcha,
			).not.toHaveBeenCalled();
		});

		it("calls sendPuzzleCaptcha and skips the decision machine when settings.captchaType is puzzle", async () => {
			tasksInstance.db.getClientRecord.mockResolvedValue({
				account: "sitePuzzle",
				settings: {
					captchaType: CaptchaType.puzzle,
					frictionlessThreshold: 0.5,
				},
			});

			const body = {
				token: "tPuz",
				headHash: "hh",
				dapp: "sitePuzzle",
				user: "u",
			};
			const { req, res, next } = buildReqRes(body);

			// biome-ignore lint/suspicious/noExplicitAny: mock request
			await handler(req as any, res as any, next);

			expect(next).not.toHaveBeenCalled();
			expect(
				tasksInstance.frictionlessManager.sendPuzzleCaptcha,
			).toHaveBeenCalledWith(
				expect.objectContaining({
					token: "tPuz",
					siteKey: "sitePuzzle",
				}),
			);
			expect(
				tasksInstance.frictionlessManager.decryptPayload,
			).not.toHaveBeenCalled();
		});

		it("falls through to the decision machine when settings.captchaType is frictionless", async () => {
			tasksInstance.db.getClientRecord.mockResolvedValue({
				account: "siteFric",
				settings: {
					captchaType: CaptchaType.frictionless,
					imageMaxRounds: 5,
					frictionlessThreshold: 0.5,
					disallowWebView: false,
				},
			});

			tasksInstance.frictionlessManager.decryptPayload.mockResolvedValue({
				baseBotScore: 0,
				timestamp: Date.now(),
				userId: "u",
				userAgent: "844bc172f032bdd2d0baae3536c1d66c",
				webView: false,
				iFrame: false,
				decryptedHeadHash: "abc",
				decryptionFailed: false,
			});

			const body = {
				token: "tFric",
				headHash: "hh",
				dapp: "siteFric",
				user: "u",
			};
			const { req, res, next } = buildReqRes(body);

			// biome-ignore lint/suspicious/noExplicitAny: mock request
			await handler(req as any, res as any, next);

			expect(next).not.toHaveBeenCalled();
			// Default decision when nothing else triggers is pow.
			expect(
				tasksInstance.frictionlessManager.decryptPayload,
			).toHaveBeenCalled();
			expect(
				tasksInstance.frictionlessManager.sendPowCaptcha,
			).toHaveBeenCalled();
			expect(
				tasksInstance.frictionlessManager.sendPuzzleCaptcha,
			).not.toHaveBeenCalled();
		});
	});

	describe("tarpit padding", () => {
		const proxyIpInfo: IPInfoResult = {
			ip: "1.2.3.4",
			isValid: true,
			isVPN: false,
			isTor: false,
			isProxy: true,
			isDatacenter: false,
			isAbuser: false,
			isMobile: false,
			isSatellite: false,
			isCrawler: false,
		};

		const runTarpitted = async (
			settings: Record<string, unknown>,
		): Promise<MockRes> => {
			tasksInstance.db.getClientRecord.mockResolvedValue({
				account: "siteTarpit",
				settings: {
					frictionlessThreshold: 0.5,
					disallowWebView: false,
					trafficFilter: {
						proxy: { action: TrafficFilterAction.Block, padBytes: 1_048_576 },
					},
					...settings,
				},
			});
			tasksInstance.frictionlessManager.decryptPayload.mockResolvedValue({
				baseBotScore: 0,
				timestamp: Date.now(),
				userId: "u",
				userAgent: "844bc172f032bdd2d0baae3536c1d66c",
				webView: false,
				iFrame: false,
				decryptedHeadHash: "abc",
				decryptionFailed: false,
			});

			const { req, res, next } = buildReqRes({
				token: "tTarpit",
				headHash: "hh",
				dapp: "siteTarpit",
				user: "u",
			});
			req.ipInfo = proxyIpInfo;

			// biome-ignore lint/suspicious/noExplicitAny: mock request
			await handler(req as any, res as any, next);
			expect(next).not.toHaveBeenCalled();
			return res;
		};

		// The tarpit pads the challenge, and this endpoint does not serve one:
		// GetFrictionlessCaptchaResponse carries a captchaType and a sessionId,
		// and the widget fetches the challenge itself from /pow, /image or
		// /puzzle — each of which resolves its own verdict and pads there.
		// Padding here too would charge every tarpitted session twice.
		it("does not pad the session envelope on the decision-machine path", async () => {
			const res = await runTarpitted({
				captchaType: CaptchaType.frictionless,
				imageMaxRounds: 5,
			});
			expect(res.locals.padBytes).toBeUndefined();
		});

		it("does not pad the session envelope for a reused session", async () => {
			tasksInstance.db.getSessionByuserSitekeyIpHash.mockResolvedValue({
				sessionId: "live-pow-session",
				captchaType: CaptchaType.pow,
				score: 0,
				webView: false,
			});
			const res = await runTarpitted({
				captchaType: CaptchaType.frictionless,
			});
			expect(res.locals.padBytes).toBeUndefined();
			expect(res.json).toHaveBeenCalledWith(
				expect.objectContaining({ sessionId: "live-pow-session" }),
			);
		});

		it.each([CaptchaType.pow, CaptchaType.image, CaptchaType.puzzle] as const)(
			"does not pad the session envelope for a site pinned to %s",
			async (pinned) => {
				const res = await runTarpitted({
					captchaType: pinned,
					imageMaxRounds: 4,
				});
				expect(res.locals.padBytes).toBeUndefined();
			},
		);
	});
});
