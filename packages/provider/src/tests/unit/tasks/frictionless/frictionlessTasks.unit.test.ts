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
	CaptchaType,
	ClientSettingsSchema,
	DEFAULT_AUTHENTICATED_SESSION_VERIFIED_TIMEOUT,
	type DetectorData,
	FrictionlessPenalties,
	type IIPValidationRules,
	IPValidationRulesSchema,
	type KeyringPair,
	type ProsopoConfigOutput,
	ResultReason,
	type Session,
	SessionSchema,
	imageMaxRoundsDefault,
} from "@prosopo/types";
import type { IProviderDatabase } from "@prosopo/types-database";
import type { IIpInfoService } from "@prosopo/types-env";
import {
	type AccessPolicy,
	AccessPolicyType,
	type AccessRule,
	type AccessRulesStorage,
} from "@prosopo/user-access-policy";
import { type Mock, beforeEach, describe, expect, it, vi } from "vitest";
import { getVerdictCache } from "../../../../api/blacklistRequestInspector.js";
import { getCompositeIpAddress } from "../../../../compositeIpAddress.js";
import { FrictionlessManager } from "../../../../tasks/frictionless/frictionlessTasks.js";

describe("Frictionless Task Manager", () => {
	let db: IProviderDatabase;
	let pair: KeyringPair;
	let frictionlessTaskManager: FrictionlessManager;
	let config: ProsopoConfigOutput;

	beforeEach(() => {
		db = {
			storeSessionRecord: vi.fn(),
			claimSessionServerCheck: vi.fn().mockResolvedValue(true),
			recordRejectedVerifySiteKey: vi.fn().mockResolvedValue(undefined),
		} as unknown as IProviderDatabase;

		pair = {
			sign: vi.fn(),
			address: "testAddress",
		} as unknown as KeyringPair;

		config = {
			penalties: FrictionlessPenalties.parse({}),
			captchas: {
				solved: { count: 5 },
				unsolved: { count: 5 },
			},
			lRules: { en: 1 },
		} as unknown as ProsopoConfigOutput;

		frictionlessTaskManager = new FrictionlessManager({ db, pair, config });

		vi.clearAllMocks();
	});

	describe("checkLangRules", () => {
		it("should return an inflated score if a lang rule is set", async () => {
			const result = frictionlessTaskManager.checkLangRules("en");
			expect(result).toBe(config.lRules?.en);
		});
		it("should return zero score if a lang rule is not set", async () => {
			const result = frictionlessTaskManager.checkLangRules("de");
			expect(result).toBe(0);
		});
	});

	describe("scoreIncreaseAccessPolicy", () => {
		it("should return the correct score increase for 0 score", () => {
			const accessPolicy: AccessPolicy = {
				type: AccessPolicyType.Restrict,
				frictionlessScore: 1,
			};
			const scoreComponents = { baseScore: 0 };
			const result = frictionlessTaskManager.scoreIncreaseAccessPolicy(
				accessPolicy,
				0,
				0,
				scoreComponents,
			);
			expect(result.score).toBe(1);
			expect(result.scoreComponents.accessPolicy).toBe(1);
		});
		it("should return the correct score increase for an existing score", () => {
			const accessPolicy: AccessPolicy = {
				type: AccessPolicyType.Restrict,
				frictionlessScore: 1,
			};
			const existingScore = 0.1;
			const scoreComponents = { baseScore: existingScore };
			const result = frictionlessTaskManager.scoreIncreaseAccessPolicy(
				accessPolicy,
				existingScore,
				existingScore,
				scoreComponents,
			);
			expect(result.score).toBe(1.1);
			expect(result.scoreComponents.accessPolicy).toBe(1);
		});
	});
	describe("scoreIncreaseTimestamp", () => {
		it("should return the correct score increase when a timestamp is more than the 10 mins old", () => {
			const defaults = FrictionlessPenalties.parse({});
			const scoreComponents = { baseScore: 0 };
			const result = frictionlessTaskManager.scoreIncreaseTimestamp(
				0,
				0,
				0,
				scoreComponents,
			);
			expect(result.score).toBe(defaults.PENALTY_OLD_TIMESTAMP);
			expect(result.scoreComponents.timeout).toBe(
				defaults.PENALTY_OLD_TIMESTAMP,
			);
		});
	});

	describe("Session creation with IP tracking", () => {
		it("should create session and store IP address", async () => {
			const mockToken = "mockToken123";
			const mockScore = 0.5;
			const mockThreshold = 0.7;
			const mockScoreComponents = { baseScore: 0.5 };
			const mockIpAddress = getCompositeIpAddress("127.0.0.1");
			const mockSiteKey = "mockSiteKey";

			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.storeSessionRecord as any).mockResolvedValue(undefined);

			const session = await frictionlessTaskManager.createSession({
				token: mockToken,
				score: mockScore,
				threshold: mockThreshold,
				scoreComponents: mockScoreComponents,
				ipAddress: mockIpAddress,
				captchaType: CaptchaType.image,
				siteKey: mockSiteKey,
			});

			expect(session).toHaveProperty("sessionId");
			expect(session).toHaveProperty("token", mockToken);
			expect(session).toHaveProperty("score", mockScore);
			expect(session).toHaveProperty("threshold", mockThreshold);
			expect(session).toHaveProperty("captchaType", CaptchaType.image);
			expect(session).toHaveProperty("createdAt");
			expect(session).toHaveProperty("ipAddress", mockIpAddress);
			expect(session).toHaveProperty("siteKey", mockSiteKey);
			expect(db.storeSessionRecord).toHaveBeenCalledWith(session);
		});

		it("threads ipInfo from setSessionParams through to the stored session record", async () => {
			// setSessionParams({ ipInfo: ... }) → sendImageCaptcha →
			// createSession → storeSessionRecord. The full payload from
			// the request-time ipInfoMiddleware must land on the
			// session record, not be silently dropped along the way.
			const mockIpAddress = getCompositeIpAddress("1.2.3.4");
			const stubIpInfo = {
				ip: "1.2.3.4",
				isValid: true as const,
				isVPN: true,
				isTor: false,
				isProxy: false,
				isDatacenter: true,
				isAbuser: false,
				isMobile: false,
				isSatellite: false,
				isCrawler: false,
				countryCode: "DE",
				asnNumber: 12345,
			};
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.storeSessionRecord as any).mockResolvedValue(undefined);

			frictionlessTaskManager.setSessionParams({
				token: "tok-ipinfo",
				score: 0.5,
				threshold: 0.7,
				scoreComponents: { baseScore: 0.5 },
				ipAddress: mockIpAddress,
				webView: false,
				iFrame: false,
				decryptedHeadHash: "",
				siteKey: "siteKey-ipinfo",
				ipInfo: stubIpInfo,
			});

			await frictionlessTaskManager.sendImageCaptcha({
				solvedImagesCount: 0,
			});

			// Inspect the session that storeSessionRecord was actually
			// called with — the ipInfo we set must be on it.
			expect(db.storeSessionRecord).toHaveBeenCalledWith(
				expect.objectContaining({ ipInfo: stubIpInfo }),
			);
		});

		it("threads the detector bag from setSessionParams through to the stored session record", async () => {
			// Same path as ipInfo above, and the one that used to leak:
			// individual signals reached setSessionParams and then stopped,
			// because createSession had no parameter for them. They were
			// decoded on every request and dropped before the write, while the
			// Mongo schema and the read projection carried them all along.
			// One field cannot go missing from one list and not another.
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.storeSessionRecord as any).mockResolvedValue(undefined);

			const stubData: DetectorData = {
				k1: { k2: ["v1", "v2"] },
				k3: 42,
				k4: 7,
			};

			frictionlessTaskManager.setSessionParams({
				token: "tok-d",
				score: 0.5,
				threshold: 0.7,
				scoreComponents: { baseScore: 0.5 },
				ipAddress: getCompositeIpAddress("1.2.3.4"),
				webView: false,
				iFrame: false,
				decryptedHeadHash: "",
				siteKey: "siteKey-d",
				d: stubData,
			});

			await frictionlessTaskManager.sendImageCaptcha({
				solvedImagesCount: 0,
			});

			expect(db.storeSessionRecord).toHaveBeenCalledWith(
				expect.objectContaining({ d: stubData }),
			);
		});

		it("stamps the widget's session id onto the session at issuance", async () => {
			// Until the widget sent this on the frictionless hop, a session only
			// gained a clientSessionId when it was mirrored up from a solved
			// captcha — so a session that was allowed frictionlessly, or
			// abandoned before a solve, could never be correlated back to the
			// render it came from.
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.storeSessionRecord as any).mockResolvedValue(undefined);

			frictionlessTaskManager.setSessionParams({
				token: "tok-csid",
				score: 0.5,
				threshold: 0.7,
				scoreComponents: { baseScore: 0.5 },
				ipAddress: getCompositeIpAddress("1.2.3.4"),
				webView: false,
				iFrame: false,
				decryptedHeadHash: "",
				siteKey: "siteKey-csid",
				clientMetaData: { clientSessionId: "bumblebee-abc" },
			});

			await frictionlessTaskManager.sendImageCaptcha({
				solvedImagesCount: 0,
			});

			expect(db.storeSessionRecord).toHaveBeenCalledWith(
				expect.objectContaining({
					clientMetaData: { clientSessionId: "bumblebee-abc" },
				}),
			);
		});

		it("records the fingerprint summary on the session at issuance", async () => {
			// The proof now arrives with the frictionless request, so the bucket
			// exists for every session, not only those that went on to a PoW.
			vi.mocked(db.storeSessionRecord).mockResolvedValue(undefined);
			const fingerprintSummary = {
				root: "0xroot",
				groupHash: "0xgroup",
				bucketId: "9f1c3a0e7b2d4c6a8e0f1a2b3c4d5e6f",
			};

			frictionlessTaskManager.setSessionParams({
				token: "tok-fp",
				score: 0.5,
				threshold: 0.7,
				scoreComponents: { baseScore: 0.5 },
				ipAddress: getCompositeIpAddress("1.2.3.4"),
				webView: false,
				iFrame: false,
				decryptedHeadHash: "",
				siteKey: "siteKey-fp",
				fingerprintSummary,
			});

			await frictionlessTaskManager.sendImageCaptcha({
				solvedImagesCount: 0,
			});

			expect(db.storeSessionRecord).toHaveBeenCalledWith(
				expect.objectContaining({ fingerprintSummary }),
			);
		});

		it("records the verified Web Bot Auth signer on a challenged session", async () => {
			vi.mocked(db.storeSessionRecord).mockResolvedValue(undefined);
			const webBotAuthAgent = "https://chatgpt.com";

			frictionlessTaskManager.setSessionParams({
				token: "tok-signed",
				score: 0.5,
				threshold: 0.7,
				scoreComponents: { baseScore: 0.5 },
				ipAddress: getCompositeIpAddress("1.2.3.4"),
				webView: false,
				iFrame: false,
				decryptedHeadHash: "",
				siteKey: "siteKey-signed",
				webBotAuthAgent,
			});

			await frictionlessTaskManager.sendImageCaptcha({
				solvedImagesCount: 0,
			});

			expect(db.storeSessionRecord).toHaveBeenCalledWith(
				expect.objectContaining({ webBotAuthAgent }),
			);
			expect(db.storeSessionRecord).toHaveBeenCalledWith(
				expect.not.objectContaining({ agent: true }),
			);
		});

		// The record is built from a fixed list of fields, and `solveDevice` was
		// missing from it: every escalation dropped its solve readings here, so
		// its challenge was never sized for touch.
		it("records the solve readings an escalation passes in", async () => {
			vi.mocked(db.storeSessionRecord).mockResolvedValue(undefined);
			const solveDevice = { deviceCapability: "mobile", touchEventCount: 12 };

			const session = await frictionlessTaskManager.createSession({
				token: "tok-solve",
				score: 0.5,
				threshold: 0.7,
				scoreComponents: { baseScore: 0.5 },
				ipAddress: getCompositeIpAddress("1.2.3.4"),
				siteKey: "siteKey-solve",
				captchaType: CaptchaType.puzzle,
				isEscalation: true,
				solveDevice,
			});

			expect(session.solveDevice).toEqual(solveDevice);
			expect(db.storeSessionRecord).toHaveBeenCalledWith(
				expect.objectContaining({ solveDevice }),
			);
		});

		it("records a retry's failed puzzle and its readings at issuance", async () => {
			vi.mocked(db.storeSessionRecord).mockResolvedValue(undefined);
			const solveDevice = { deviceCapability: "mobile", touchEventCount: 3 };

			frictionlessTaskManager.setSessionParams({
				token: "tok-retry",
				score: 0,
				threshold: 0.7,
				scoreComponents: { baseScore: 0 },
				ipAddress: getCompositeIpAddress("1.2.3.4"),
				webView: false,
				iFrame: false,
				decryptedHeadHash: "",
				siteKey: "siteKey-retry",
				retryOf: "failed-challenge",
				solveDevice,
			});

			await frictionlessTaskManager.sendPuzzleCaptcha();

			expect(db.storeSessionRecord).toHaveBeenCalledWith(
				expect.objectContaining({ retryOf: "failed-challenge", solveDevice }),
			);
		});

		it("leaves retry fields off a session that is not a retry", async () => {
			vi.mocked(db.storeSessionRecord).mockResolvedValue(undefined);

			const session = await frictionlessTaskManager.createSession({
				token: "tok-no-retry",
				score: 0.5,
				threshold: 0.7,
				scoreComponents: { baseScore: 0.5 },
				ipAddress: getCompositeIpAddress("1.2.3.4"),
				siteKey: "siteKey-no-retry",
				captchaType: CaptchaType.puzzle,
			});

			expect(session).not.toHaveProperty("retryOf");
			expect(session).not.toHaveProperty("solveDevice");
		});

		it("leaves the fingerprint summary off a session that sent no proof", async () => {
			vi.mocked(db.storeSessionRecord).mockResolvedValue(undefined);

			const session = await frictionlessTaskManager.createSession({
				token: "tok-no-fp",
				score: 0.5,
				threshold: 0.7,
				scoreComponents: { baseScore: 0.5 },
				ipAddress: getCompositeIpAddress("1.2.3.4"),
				siteKey: "siteKey-no-fp",
				captchaType: CaptchaType.image,
			});

			expect(session).not.toHaveProperty("fingerprintSummary");
		});

		it("leaves clientMetaData off a session the widget reported none for", async () => {
			// Absent rather than an empty subdocument, so a reader can tell
			// "no session id" from "session id we failed to record".
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.storeSessionRecord as any).mockResolvedValue(undefined);

			const session = await frictionlessTaskManager.createSession({
				token: "tok-no-csid",
				score: 0.5,
				threshold: 0.7,
				scoreComponents: { baseScore: 0.5 },
				ipAddress: getCompositeIpAddress("1.2.3.4"),
				captchaType: CaptchaType.image,
				siteKey: "siteKey-no-csid",
			});

			expect(session).not.toHaveProperty("clientMetaData");
		});

		it("persists every field setSessionParams carries", async () => {
			// `b`, `cv` and `sq` were each lost the same way: wired into
			// setSessionParams, then dropped because createSession's
			// destructure — which is the persisted-field allow-list — had no
			// entry for them. Nothing in the types catches that, so walk the
			// hop that broke rather than waiting for the next field to go
			// missing in production.
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.storeSessionRecord as any).mockResolvedValue(undefined);

			const sentinel = (key: string): string => `sentinel-${key}`;
			const params: Record<string, unknown> = {
				token: "tok-all",
				score: 0.5,
				threshold: 0.7,
				scoreComponents: { baseScore: 0.5 },
				ipAddress: getCompositeIpAddress("1.2.3.4"),
				webView: false,
				iFrame: false,
				decryptedHeadHash: "",
				headers: {},
			};
			for (const key of Object.keys(SessionSchema.shape)) {
				if (key in params) continue;
				params[key] = sentinel(key);
			}

			frictionlessTaskManager.setSessionParams(
				// biome-ignore lint/suspicious/noExplicitAny: sentinels are deliberately off-type
				params as any,
			);
			// biome-ignore lint/complexity/useLiteralKeys: sessionParams is private
			const carried = frictionlessTaskManager["sessionParams"] as Record<
				string,
				unknown
			>;

			await frictionlessTaskManager.sendImageCaptcha({
				solvedImagesCount: 0,
			});

			// biome-ignore lint/suspicious/noExplicitAny: tests
			const record = (db.storeSessionRecord as any).mock.calls[0][0] as Record<
				string,
				unknown
			>;

			// Presence, not equality: createSession normalises some of these
			// (isProtect/isEscalation are persisted as literal `true`).
			const dropped = Object.keys(carried).filter(
				(key: string) =>
					carried[key] !== undefined && record[key] === undefined,
			);
			expect(dropped).toEqual([]);
		});

		it("threads ipInfo through registerBlockedSession too", async () => {
			// The blocked-session path constructs a Session record
			// independently of sendImageCaptcha; make sure ipInfo is
			// carried through there as well.
			const mockIpAddress = getCompositeIpAddress("1.2.3.4");
			const stubIpInfo = {
				ip: "1.2.3.4",
				isValid: true as const,
				isVPN: false,
				isTor: true,
				isProxy: false,
				isDatacenter: false,
				isAbuser: false,
				isMobile: false,
				isSatellite: false,
				isCrawler: false,
				countryCode: "GB",
			};
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.storeSessionRecord as any).mockResolvedValue(undefined);

			frictionlessTaskManager.setSessionParams({
				token: "tok-blocked",
				score: 0.9,
				threshold: 0.5,
				scoreComponents: { baseScore: 0.9 },
				ipAddress: mockIpAddress,
				webView: false,
				iFrame: false,
				decryptedHeadHash: "",
				siteKey: "siteKey-blocked",
				ipInfo: stubIpInfo,
			});

			await frictionlessTaskManager.registerBlockedSession(
				CaptchaType.image,
				{},
			);

			expect(db.storeSessionRecord).toHaveBeenCalledWith(
				expect.objectContaining({
					ipInfo: stubIpInfo,
					blocked: true,
				}),
			);
		});

		it("records a blocked session against the type it would have served", async () => {
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.storeSessionRecord as any).mockResolvedValue(undefined);
			frictionlessTaskManager.setSessionParams({
				token: "tok-blocked-pow",
				score: 0.9,
				threshold: 0.5,
				scoreComponents: { baseScore: 0.9 },
				ipAddress: getCompositeIpAddress("1.2.3.4"),
				webView: false,
				iFrame: false,
				decryptedHeadHash: "",
				siteKey: "siteKey-blocked",
			});

			await frictionlessTaskManager.registerBlockedSession(CaptchaType.pow, {
				solvedImagesCount: 6,
			});

			expect(db.storeSessionRecord).toHaveBeenCalledWith(
				expect.objectContaining({
					captchaType: CaptchaType.pow,
					blocked: true,
					challengeParams: { type: CaptchaType.pow },
				}),
			);
		});

		it("should create image captcha session correctly", async () => {
			const mockToken = "mockToken123";
			const mockScore = 0.5;
			const mockThreshold = 0.7;
			const mockScoreComponents = { baseScore: 0.5 };
			const mockIpAddress = getCompositeIpAddress("127.0.0.1");
			const mockSiteKey = "mockSiteKey";

			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.storeSessionRecord as any).mockResolvedValue(undefined);

			frictionlessTaskManager.setSessionParams({
				token: mockToken,
				score: mockScore,
				threshold: mockThreshold,
				scoreComponents: mockScoreComponents,
				ipAddress: mockIpAddress,
				webView: false,
				iFrame: false,
				decryptedHeadHash: "",
				siteKey: mockSiteKey,
			});

			const response = await frictionlessTaskManager.sendImageCaptcha({
				solvedImagesCount: 0,
			});

			expect(response).toHaveProperty("captchaType", CaptchaType.image);
			expect(db.storeSessionRecord).toHaveBeenCalledWith(
				expect.objectContaining({
					challengeParams: expect.objectContaining({
						type: CaptchaType.image,
					}),
				}),
			);
			expect(response).toHaveProperty("sessionId");
			expect(response).toHaveProperty("status", "ok");
		});

		it("should create PoW captcha session correctly", async () => {
			const mockToken = "mockToken123";
			const mockScore = 0.5;
			const mockThreshold = 0.7;
			const mockScoreComponents = { baseScore: 0.5 };
			const mockIpAddress = getCompositeIpAddress("127.0.0.1");
			const mockSiteKey = "mockSiteKey";

			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.storeSessionRecord as any).mockResolvedValue(undefined);

			frictionlessTaskManager.setSessionParams({
				token: mockToken,
				score: mockScore,
				threshold: mockThreshold,
				scoreComponents: mockScoreComponents,
				ipAddress: mockIpAddress,
				webView: false,
				iFrame: false,
				decryptedHeadHash: "",
				siteKey: mockSiteKey,
			});

			const response = await frictionlessTaskManager.sendPowCaptcha({
				powDifficulty: undefined,
			});

			expect(response).toHaveProperty("captchaType", CaptchaType.pow);
			expect(response).toHaveProperty("sessionId");
			expect(response).toHaveProperty("status", "ok");
		});

		it("should create puzzle captcha session correctly", async () => {
			const mockToken = "mockToken123";
			const mockScore = 0.5;
			const mockThreshold = 0.7;
			const mockScoreComponents = { baseScore: 0.5 };
			const mockIpAddress = getCompositeIpAddress("127.0.0.1");
			const mockSiteKey = "mockSiteKey";

			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.storeSessionRecord as any).mockResolvedValue(undefined);

			frictionlessTaskManager.setSessionParams({
				token: mockToken,
				score: mockScore,
				threshold: mockThreshold,
				scoreComponents: mockScoreComponents,
				ipAddress: mockIpAddress,
				webView: false,
				iFrame: false,
				decryptedHeadHash: "",
				siteKey: mockSiteKey,
			});

			const response = await frictionlessTaskManager.sendPuzzleCaptcha();

			expect(response).toHaveProperty("captchaType", CaptchaType.puzzle);
			expect(response).toHaveProperty("sessionId");
			expect(response).toHaveProperty("status", "ok");
		});

		it("offers the audio alternative only on a visual challenge of an opted-in site", async () => {
			vi.mocked(db.storeSessionRecord).mockResolvedValue(undefined);
			const sessionParams = {
				token: "mockToken123",
				score: 0.5,
				threshold: 0.7,
				scoreComponents: { baseScore: 0.5 },
				ipAddress: getCompositeIpAddress("127.0.0.1"),
				webView: false,
				iFrame: false,
				decryptedHeadHash: "",
				siteKey: "mockSiteKey",
			};

			frictionlessTaskManager.setSessionParams(sessionParams);
			frictionlessTaskManager.setAudioAlternativeEnabled(true);
			const image = await frictionlessTaskManager.sendImageCaptcha({
				solvedImagesCount: 0,
			});
			frictionlessTaskManager.setSessionParams(sessionParams);
			const pow = await frictionlessTaskManager.sendPowCaptcha({
				powDifficulty: undefined,
			});
			frictionlessTaskManager.setSessionParams(sessionParams);
			frictionlessTaskManager.setAudioAlternativeEnabled(false);
			const imageOff = await frictionlessTaskManager.sendImageCaptcha({
				solvedImagesCount: 0,
			});

			expect(image).toHaveProperty("audioAlternativeAvailable", true);
			expect(pow).not.toHaveProperty("audioAlternativeAvailable");
			expect(imageOff).not.toHaveProperty("audioAlternativeAvailable");
		});

		it("should throw when sendPuzzleCaptcha is called without session params", async () => {
			await expect(frictionlessTaskManager.sendPuzzleCaptcha()).rejects.toThrow(
				/Session parameters must be set/,
			);
		});
	});

	describe("ClientSettingsSchema defaults", () => {
		it("defaults imageMaxRounds to 32", () => {
			expect(imageMaxRoundsDefault).toBe(32);
			const parsed = ClientSettingsSchema.parse({
				captchaType: CaptchaType.image,
				domains: ["localhost"],
			});
			expect(parsed.imageMaxRounds).toBe(32);
		});
	});

	describe("Session caching with RedisWriteQueue", () => {
		it("should cache session in Redis after creation when writeQueue is set", async () => {
			const mockWriteQueue = {
				cacheSession: vi.fn().mockResolvedValue(true),
				cacheSessionByHash: vi.fn().mockResolvedValue(true),
				getCachedSession: vi.fn().mockResolvedValue(null),
				getCachedSessionByHash: vi.fn().mockResolvedValue(null),
				invalidateCachedSession: vi.fn().mockResolvedValue(undefined),
				isReady: vi.fn().mockReturnValue(true),
			};

			frictionlessTaskManager.writeQueue =
				mockWriteQueue as unknown as import("@prosopo/database").RedisWriteQueue;

			frictionlessTaskManager.setSessionParams({
				token: "test-token",
				score: 0.5,
				threshold: 0.5,
				scoreComponents: { baseScore: 0.5 },
				ipAddress: getCompositeIpAddress("1.1.1.1"),
				webView: false,
				iFrame: false,
				decryptedHeadHash: "abc",
				siteKey: "test-dapp",
			});

			const response = await frictionlessTaskManager.sendPowCaptcha();

			expect(response).toHaveProperty("captchaType", CaptchaType.pow);
			expect(db.storeSessionRecord).toHaveBeenCalledOnce();

			// Allow fire-and-forget cache promises to settle
			await new Promise((resolve) => setTimeout(resolve, 10));

			// Should have cached the session by sessionId
			expect(mockWriteQueue.cacheSession).toHaveBeenCalledOnce();
			const cacheArgs = mockWriteQueue.cacheSession.mock.calls[0] as unknown[];
			expect(cacheArgs[0]).toBe(response.sessionId);
		});

		it("should cache session by hash when userSitekeyIpHash is provided", async () => {
			const mockWriteQueue = {
				cacheSession: vi.fn().mockResolvedValue(true),
				cacheSessionByHash: vi.fn().mockResolvedValue(true),
				getCachedSession: vi.fn().mockResolvedValue(null),
				getCachedSessionByHash: vi.fn().mockResolvedValue(null),
				invalidateCachedSession: vi.fn().mockResolvedValue(undefined),
				isReady: vi.fn().mockReturnValue(true),
			};

			frictionlessTaskManager.writeQueue =
				mockWriteQueue as unknown as import("@prosopo/database").RedisWriteQueue;

			frictionlessTaskManager.setSessionParams({
				token: "test-token",
				score: 0.5,
				threshold: 0.5,
				scoreComponents: { baseScore: 0.5 },
				ipAddress: getCompositeIpAddress("1.1.1.1"),
				webView: false,
				iFrame: false,
				decryptedHeadHash: "abc",
				siteKey: "test-dapp",
			});

			const userSitekeyIpHash = "test-hash-123";
			await frictionlessTaskManager.sendPowCaptcha({
				userSitekeyIpHash,
			});

			// Allow fire-and-forget cache promises to settle
			await new Promise((resolve) => setTimeout(resolve, 10));

			// Should have cached by both sessionId and hash
			expect(mockWriteQueue.cacheSession).toHaveBeenCalledOnce();
			expect(mockWriteQueue.cacheSessionByHash).toHaveBeenCalledWith(
				userSitekeyIpHash,
				expect.any(String),
			);
		});

		it("logs a failed session cache write and still returns the captcha", async () => {
			const cacheFailure = new Error("redis down");
			frictionlessTaskManager.writeQueue = {
				cacheSession: vi.fn().mockRejectedValue(cacheFailure),
				cacheSessionByHash: vi.fn().mockResolvedValue(true),
			} as unknown as import("@prosopo/database").RedisWriteQueue;
			const warn = vi.spyOn(frictionlessTaskManager.logger, "warn");

			frictionlessTaskManager.setSessionParams({
				token: "test-token",
				score: 0.5,
				threshold: 0.5,
				scoreComponents: { baseScore: 0.5 },
				ipAddress: getCompositeIpAddress("1.1.1.1"),
				webView: false,
				iFrame: false,
				decryptedHeadHash: "abc",
				siteKey: "test-dapp",
			});

			const response = await frictionlessTaskManager.sendPowCaptcha();

			expect(response).toHaveProperty("captchaType", CaptchaType.pow);
			expect(warn).toHaveBeenCalledOnce();
			const entry = warn.mock.calls[0]?.[0]?.();
			expect(entry).toMatchObject({
				err: cacheFailure,
				msg: "Failed to cache session",
			});
		});

		it("should not cache when writeQueue is not set", async () => {
			frictionlessTaskManager.setSessionParams({
				token: "test-token",
				score: 0.5,
				threshold: 0.5,
				scoreComponents: { baseScore: 0.5 },
				ipAddress: getCompositeIpAddress("1.1.1.1"),
				webView: false,
				iFrame: false,
				decryptedHeadHash: "abc",
				siteKey: "test-dapp",
			});

			// No writeQueue set - should still work without caching
			const response = await frictionlessTaskManager.sendPowCaptcha();

			expect(response).toHaveProperty("captchaType", CaptchaType.pow);
			expect(db.storeSessionRecord).toHaveBeenCalledOnce();
		});
	});

	describe("verifyAuthenticatedSession", () => {
		const SESSION_ID = "authenticated-session";
		const SESSION_IP = "203.0.113.7";
		const OTHER_IP = "198.51.100.1";
		const SITE_KEY = "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY";
		const OTHER_SITE_KEY = "5FHneW46xGXgs5mUiveU4sbTyGBzmstUspZC92UhjJM694ty";
		const USER_ACCOUNT = "5FLSigC9HGRKVhB9FiEo4Y3koPsNmBmLJbpXg2mp1hXcS59Y";

		// Lookups are only reached for a differing IP with forceConsistentIp
		// off, which no case here exercises.
		const ipInfoService: IIpInfoService = {
			initialize: vi.fn<IIpInfoService["initialize"]>(),
			lookup: vi.fn<IIpInfoService["lookup"]>(),
			country: vi.fn<IIpInfoService["country"]>(),
			accountSighting: vi.fn<IIpInfoService["accountSighting"]>(),
			isAvailable: vi.fn<IIpInfoService["isAvailable"]>(),
		};

		const strictIpValidation: IIPValidationRules =
			IPValidationRulesSchema.parse({
				enabled: true,
				forceConsistentIp: true,
				actions: {},
			});

		const authenticatedSession = (overrides: Partial<Session> = {}): Session =>
			SessionSchema.parse({
				sessionId: SESSION_ID,
				createdAt: new Date(),
				token: "token",
				score: 0,
				threshold: 0.5,
				scoreComponents: { baseScore: 0 },
				ipAddress: getCompositeIpAddress(SESSION_IP),
				captchaType: CaptchaType.authenticated,
				siteKey: SITE_KEY,
				webView: false,
				iFrame: false,
				decryptedHeadHash: "",
				headers: {},
				...overrides,
			});

		const verify = (
			ip: string | undefined,
			clientSessionId: string | undefined = undefined,
			ipValidationRules: IIPValidationRules | undefined = undefined,
			userAccessRulesStorage: AccessRulesStorage | undefined = undefined,
		): Promise<{ verified: boolean; status: string; hostname?: string }> =>
			frictionlessTaskManager.verifyAuthenticatedSession({
				sessionId: SESSION_ID,
				siteKey: SITE_KEY,
				userAccount: USER_ACCOUNT,
				ip,
				clientSessionId,
				ipValidationRules,
				ipInfoService,
				userAccessRulesStorage,
			});

		const rulesStorage = (rules: AccessRule[]): AccessRulesStorage => ({
			findRules: vi
				.fn<AccessRulesStorage["findRules"]>()
				.mockResolvedValue(rules),
			insertRules: vi.fn<AccessRulesStorage["insertRules"]>(),
			deleteRules: vi.fn<AccessRulesStorage["deleteRules"]>(),
			deleteAllRules: vi.fn<AccessRulesStorage["deleteAllRules"]>(),
			fetchRules: vi.fn<AccessRulesStorage["fetchRules"]>(),
			getMissingRuleIds: vi.fn<AccessRulesStorage["getMissingRuleIds"]>(),
			findRuleIds: vi.fn<AccessRulesStorage["findRuleIds"]>(),
			fetchAllRuleIds: vi.fn<AccessRulesStorage["fetchAllRuleIds"]>(),
		});

		let getSession: Mock<IProviderDatabase["getSessionRecordBySessionId"]>;
		let updateSession: Mock<IProviderDatabase["updateSessionRecord"]>;

		const withSession = (session: Session | undefined): void => {
			getSession.mockResolvedValue(session);
		};

		beforeEach(() => {
			getSession = vi.fn<IProviderDatabase["getSessionRecordBySessionId"]>();
			updateSession = vi
				.fn<IProviderDatabase["updateSessionRecord"]>()
				.mockResolvedValue(undefined);
			db.getSessionRecordBySessionId = getSession;
			db.updateSessionRecord = updateSession;
		});

		it("verifies once and marks the session server-checked", async () => {
			withSession(authenticatedSession());
			const result = await verify(SESSION_IP);
			expect(result).toEqual({ verified: true, status: "API.USER_VERIFIED" });
			expect(db.claimSessionServerCheck).toHaveBeenCalledWith(
				SESSION_ID,
				SITE_KEY,
			);
			expect(db.recordRejectedVerifySiteKey).not.toHaveBeenCalled();
		});

		it("names the host of the page the session was earned on", async () => {
			withSession(
				authenticatedSession({ currentUrl: "https://Shop.Example.com/login" }),
			);
			const result = await verify(SESSION_IP);
			expect(result).toEqual({
				verified: true,
				status: "API.USER_VERIFIED",
				hostname: "shop.example.com",
			});
		});

		// Same contract as pow / image / puzzle: an operator that never forwards
		// the IP, or forwards a different one, is fine unless the site turned on
		// IP validation.
		it.each<[string, string | undefined]>([
			["no IP is forwarded", undefined],
			["a different IP is forwarded", OTHER_IP],
		])(
			"verifies when %s and IP validation is off",
			async (_name: string, ip: string | undefined) => {
				withSession(authenticatedSession());
				const result = await verify(ip);
				expect(result).toEqual({
					verified: true,
					status: "API.USER_VERIFIED",
				});
			},
		);

		it("verifies without an IP even when IP validation is on", async () => {
			withSession(authenticatedSession());
			const result = await verify(undefined, undefined, strictIpValidation);
			expect(result.verified).toBe(true);
		});

		it("verifies a matching IP when IP validation is on", async () => {
			withSession(authenticatedSession());
			const result = await verify(SESSION_IP, undefined, strictIpValidation);
			expect(result.verified).toBe(true);
		});

		it.each<
			[
				string,
				Session | undefined,
				string,
				string | undefined,
				IIPValidationRules | undefined,
				string,
			]
		>([
			[
				"an unknown session",
				undefined,
				SESSION_IP,
				undefined,
				undefined,
				"API.USER_NOT_VERIFIED_NO_SOLUTION",
			],
			[
				"a session minted for another captcha type",
				authenticatedSession({ captchaType: CaptchaType.pow }),
				SESSION_IP,
				undefined,
				undefined,
				"API.INCORRECT_CAPTCHA_TYPE",
			],
			[
				"a session minted for another site key",
				authenticatedSession({ siteKey: OTHER_SITE_KEY }),
				SESSION_IP,
				undefined,
				undefined,
				"API.USER_NOT_VERIFIED_NO_SOLUTION",
			],
			[
				"a session with no site key",
				authenticatedSession({ siteKey: undefined }),
				SESSION_IP,
				undefined,
				undefined,
				"API.USER_NOT_VERIFIED_NO_SOLUTION",
			],
			[
				"a replayed token",
				authenticatedSession({ serverChecked: true }),
				SESSION_IP,
				undefined,
				undefined,
				"API.USER_ALREADY_VERIFIED",
			],
			[
				"a token that fails the site's IP validation",
				authenticatedSession(),
				OTHER_IP,
				undefined,
				strictIpValidation,
				"API.FAILED_IP_VALIDATION",
			],
			[
				"a token from another client session",
				authenticatedSession({
					clientMetaData: { clientSessionId: "recorded" },
				}),
				SESSION_IP,
				"expected",
				undefined,
				"API.CLIENT_SESSION_MISMATCH",
			],
			[
				"a site expecting correlation when none was recorded",
				authenticatedSession(),
				SESSION_IP,
				"expected",
				undefined,
				"API.CLIENT_SESSION_MISMATCH",
			],
		])(
			"rejects %s without marking it checked",
			async (
				_name: string,
				session: Session | undefined,
				ip: string,
				clientSessionId: string | undefined,
				ipValidationRules: IIPValidationRules | undefined,
				status: string,
			) => {
				withSession(session);
				const result = await verify(ip, clientSessionId, ipValidationRules);
				expect(result).toEqual({ verified: false, status });
				expect(updateSession).not.toHaveBeenCalled();
				expect(db.claimSessionServerCheck).not.toHaveBeenCalled();
			},
		);

		it("records the site that tried to redeem another site's session", async () => {
			withSession(authenticatedSession({ siteKey: OTHER_SITE_KEY }));
			await verify(SESSION_IP);
			expect(db.recordRejectedVerifySiteKey).toHaveBeenCalledWith(
				SESSION_ID,
				SITE_KEY,
			);
		});

		it("accepts a matching client session", async () => {
			withSession(
				authenticatedSession({ clientMetaData: { clientSessionId: "abc" } }),
			);
			const result = await verify(SESSION_IP, "abc");
			expect(result.verified).toBe(true);
		});

		it("refuses a session older than the authenticated verify window", async () => {
			withSession(
				authenticatedSession({
					createdAt: new Date(
						Date.now() - DEFAULT_AUTHENTICATED_SESSION_VERIFIED_TIMEOUT - 1000,
					),
				}),
			);
			const result = await verify(SESSION_IP);
			expect(result).toEqual({
				verified: false,
				status: "API.TIMESTAMP_TOO_OLD",
			});
			expect(db.claimSessionServerCheck).not.toHaveBeenCalled();
		});

		it("verifies a session inside the authenticated verify window", async () => {
			withSession(
				authenticatedSession({
					createdAt: new Date(
						Date.now() -
							DEFAULT_AUTHENTICATED_SESSION_VERIFIED_TIMEOUT +
							60_000,
					),
				}),
			);
			const result = await verify(SESSION_IP);
			expect(result.verified).toBe(true);
		});

		it("refuses a session a block-at-verify rule matches, and names the rule", async () => {
			getVerdictCache().clear();
			withSession(authenticatedSession());
			const storage = rulesStorage([
				{
					type: AccessPolicyType.Block,
					deferToVerify: true,
					userId: USER_ACCOUNT,
				},
			]);
			const result = await verify(SESSION_IP, undefined, undefined, storage);
			expect(result).toEqual({
				verified: false,
				status: "API.ACCESS_POLICY_BLOCK",
			});
			expect(updateSession).toHaveBeenCalledWith(
				SESSION_ID,
				expect.objectContaining({
					blocked: true,
					result: expect.objectContaining({
						reason: ResultReason.ACCESS_POLICY_BLOCK,
					}),
					matchedRule: expect.objectContaining({
						policyType: AccessPolicyType.Block,
					}),
				}),
			);
		});

		it("verifies when no block-at-verify rule matches", async () => {
			getVerdictCache().clear();
			withSession(authenticatedSession());
			const result = await verify(
				SESSION_IP,
				undefined,
				undefined,
				rulesStorage([]),
			);
			expect(result.verified).toBe(true);
		});
	});
});
