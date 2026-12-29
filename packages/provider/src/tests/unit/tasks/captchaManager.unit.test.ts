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

import type { DetectorBundleBinding, RedisWriteQueue } from "@prosopo/database";
import { type Logger, getLogger } from "@prosopo/logger";
import {
	type FingerprintSummaryStored,
	IpAddressType,
	type KeyringPair,
	type Session,
	iconOrderToleranceDefault,
} from "@prosopo/types";
import {
	CaptchaType,
	type ICaptchaTypeFeatureFlags,
	type IUserSettings,
	ResultReason,
	SiteverifyTimeoutAction,
	Tier,
	TrafficFilterAction,
	ipDetectorRiskWeightDefault,
	puzzleMaxDifficultyDefault,
	siteverifyPolicyDefault,
} from "@prosopo/types";
import type { ClientRecord, IProviderDatabase } from "@prosopo/types-database";
import type { ProviderEnvironment } from "@prosopo/types-env";
import {
	type AccessPolicy,
	AccessPolicyType,
	type AccessRulesStorage,
} from "@prosopo/user-access-policy";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CaptchaManager } from "../../../tasks/captchaManager.js";
import type { BehavioralDataResult } from "../../../tasks/detection/decodeBehavior.js";

vi.mock("../../../tasks/detection/decoderPool.js", () => ({
	decode: vi.fn(),
}));

const loggerOuter = getLogger("info", "test:captcha-manager");

const defaultUserSettings: IUserSettings = {
	frictionlessThreshold: {
		frictionlessPuzzleThreshold: 0.8,
		frictionlessImageThreshold: 1,
	},
	frictionlessTypes: { image: true, puzzle: true, iconOrder: true },
	domains: [],
	captchaType: CaptchaType.frictionless,
	audioAccessibilityEnabled: false,
	powDifficulty: 4,
	imageThreshold: 0.8,
	imageMaxRounds: 3,
	imageMinRounds: 2,
	verifiedTimeout: 120000,
	solutionTimeout: 60000,
	puzzleTolerance: 15,
	iconOrderTolerance: iconOrderToleranceDefault,
	puzzleMaxDifficulty: puzzleMaxDifficultyDefault,
	ipDetectorRiskWeight: ipDetectorRiskWeightDefault,
	disallowWebView: false,
};

describe("CaptchaManager", () => {
	let db: IProviderDatabase;
	let pair: KeyringPair;
	let logger: Logger;
	let captchaManager: CaptchaManager;
	let mockEnv: ProviderEnvironment;
	let mockWriteQueue: RedisWriteQueue;

	beforeEach(() => {
		db = {
			checkAndRemoveSession: vi.fn(),
			getSessionRecordBySessionId: vi.fn(),
			mergeSessionSubmitDetectorData: vi.fn().mockResolvedValue(true),
		} as unknown as IProviderDatabase;

		pair = {
			sign: vi.fn(),
			address: "testAddress",
		} as unknown as KeyringPair;

		const mockLogger = {
			debug: vi.fn().mockImplementation(loggerOuter.debug.bind(loggerOuter)),
			log: vi.fn().mockImplementation(loggerOuter.log.bind(loggerOuter)),
			info: vi.fn().mockImplementation(loggerOuter.info.bind(loggerOuter)),
			error: vi.fn().mockImplementation(loggerOuter.error.bind(loggerOuter)),
			trace: vi.fn().mockImplementation(loggerOuter.trace.bind(loggerOuter)),
			fatal: vi.fn().mockImplementation(loggerOuter.fatal.bind(loggerOuter)),
			warn: vi.fn().mockImplementation(loggerOuter.warn.bind(loggerOuter)),
		} as unknown as Logger;
		logger = mockLogger;

		mockEnv = {
			config: {
				ipApi: {
					apiKey: "testKey",
					baseUrl: "https://api.ipapi.is",
				},
			},
		} as unknown as ProviderEnvironment;

		mockWriteQueue = {
			invalidateCachedSession: vi.fn().mockResolvedValue(undefined),
			invalidateCachedSessionByHash: vi.fn().mockResolvedValue(undefined),
			getCachedSession: vi.fn().mockResolvedValue(null),
			cacheSessionEscalation: vi.fn().mockResolvedValue(true),
			getCachedSessionEscalation: vi.fn().mockResolvedValue(null),
			invalidateCachedSessionEscalation: vi.fn().mockResolvedValue(undefined),
			consumeDetectorBundle: vi.fn().mockResolvedValue(null),
		} as unknown as RedisWriteQueue;

		captchaManager = new CaptchaManager({
			db,
			pair,
			config: mockEnv.config,
			logger,
			writeQueue: mockWriteQueue,
		});

		vi.clearAllMocks();
	});

	// Session-chain walker. Escalation sessions (isEscalation=true) inherit
	// their originSessionId from the pow-solve that spawned them. DM-input
	// reads go through the walker so simdReadings / dnsEvent / entropy
	// fields that live on the origin are surfaced on the escalation record
	// without duplicating them at write time.
	describe("getSessionRecordWithOriginFallback", () => {
		const originSummary: FingerprintSummaryStored = {
			root: "0xorigin",
			groupHash: "0xgroup",
			bucketId: "a".repeat(32),
		};
		const escalationSummary: FingerprintSummaryStored = {
			root: "0xescalation",
			groupHash: "0xgroup",
			bucketId: "b".repeat(32),
		};

		const dbGet = () =>
			db.getSessionRecordBySessionId as unknown as ReturnType<typeof vi.fn>;

		it("returns the session as-is when there's no originSessionId (non-escalation)", async () => {
			const session = {
				sessionId: "sess",
				captchaType: CaptchaType.pow,
				simdReadings: undefined,
			} as unknown as Session;
			dbGet().mockResolvedValue(session);

			const got =
				await captchaManager.getSessionRecordWithOriginFallback("sess");

			expect(got).toBe(session);
			expect(dbGet()).toHaveBeenCalledTimes(1);
		});

		it("merges detector data sent at submit over the bag", async () => {
			const session = {
				sessionId: "sess",
				captchaType: CaptchaType.pow,
				d: { b: { first: ["x"] }, k: 1 },
				dSubmit: { b: { second: ["y"] } },
			} as unknown as Session;
			dbGet().mockResolvedValue(session);

			const got =
				await captchaManager.getSessionRecordWithOriginFallback("sess");

			expect(got?.d).toEqual({ b: { first: ["x"], second: ["y"] }, k: 1 });
		});

		it("keeps the origin's bag under an escalation's submitted data", async () => {
			const origin = {
				sessionId: "origin",
				captchaType: CaptchaType.pow,
				d: { b: { first: ["x"] }, k: 1 },
			} as unknown as Session;
			const escalation = {
				sessionId: "esc",
				originSessionId: "origin",
				captchaType: CaptchaType.puzzle,
				dSubmit: { b: { second: ["y"] } },
			} as unknown as Session;
			dbGet().mockResolvedValueOnce(escalation).mockResolvedValueOnce(origin);

			const got =
				await captchaManager.getSessionRecordWithOriginFallback("esc");

			expect(got?.d).toEqual({ b: { first: ["x"], second: ["y"] }, k: 1 });
		});

		it("returns undefined when the session isn't found", async () => {
			dbGet().mockResolvedValue(null);
			const got =
				await captchaManager.getSessionRecordWithOriginFallback("sess");
			expect(got).toBeUndefined();
		});

		it("skips the origin walk when the escalation already carries every fallback-eligible field", async () => {
			const session = {
				sessionId: "esc",
				originSessionId: "origin",
				captchaType: CaptchaType.puzzle,
				simdReadings: { supported: true, results: [] },
				dnsEvent: { receivedAt: new Date() },
				d: { k1: "v1", k2: false },
				fingerprintSummary: escalationSummary,
			} as unknown as Session;
			dbGet().mockResolvedValue(session);

			const got =
				await captchaManager.getSessionRecordWithOriginFallback("esc");

			expect(got).toBe(session);
			// Only one DB call — origin was never fetched.
			expect(dbGet()).toHaveBeenCalledTimes(1);
		});

		it("fills simdReadings from origin when the escalation is missing it", async () => {
			const origin = {
				sessionId: "origin",
				captchaType: CaptchaType.pow,
				simdReadings: { supported: true, results: [1, 2, 3] },
				dnsEvent: { receivedAt: new Date() },
			} as unknown as Session;
			const escalation = {
				sessionId: "esc",
				originSessionId: "origin",
				captchaType: CaptchaType.puzzle,
				// simdReadings and dnsEvent are undefined on the escalation
				// (the exact production bug — origin's fire-and-forget writes
				// raced buildEscalation's Mongo read).
			} as unknown as Session;
			dbGet().mockResolvedValueOnce(escalation).mockResolvedValueOnce(origin);

			const got =
				await captchaManager.getSessionRecordWithOriginFallback("esc");

			expect(got?.simdReadings).toEqual({
				supported: true,
				results: [1, 2, 3],
			});
			expect(got?.dnsEvent).toBeDefined();
			// The escalation's own identity is preserved — origin fields
			// don't overwrite escalation-owned fields.
			expect(got?.sessionId).toBe("esc");
			expect(got?.captchaType).toBe(CaptchaType.puzzle);
		});

		it("fills the detector bag from origin when the escalation has none", async () => {
			const origin = {
				sessionId: "origin",
				captchaType: CaptchaType.pow,
				d: { k1: "v1", k2: false },
			} as unknown as Session;
			const escalation = {
				sessionId: "esc",
				originSessionId: "origin",
				captchaType: CaptchaType.puzzle,
			} as unknown as Session;
			dbGet().mockResolvedValueOnce(escalation).mockResolvedValueOnce(origin);

			const got =
				await captchaManager.getSessionRecordWithOriginFallback("esc");

			expect(got?.d).toEqual({
				k1: "v1",
				// A false value is a measurement, not an absence, and has to
				// survive the walk as one.
				k2: false,
			});
			expect(got?.sessionId).toBe("esc");
		});

		it("keeps the escalation's own keys and takes only what it lacks", async () => {
			const origin = {
				sessionId: "origin",
				captchaType: CaptchaType.pow,
				d: { k1: "origin-value", k2: 1 },
			} as unknown as Session;
			const escalation = {
				sessionId: "esc",
				originSessionId: "origin",
				captchaType: CaptchaType.puzzle,
				// Absent simdReadings is what sends the walker to the origin
				// at all; the bag is then merged because it is already loaded.
				d: { k1: "escalation-value" },
			} as unknown as Session;
			dbGet().mockResolvedValueOnce(escalation).mockResolvedValueOnce(origin);

			const got =
				await captchaManager.getSessionRecordWithOriginFallback("esc");

			expect(got?.d).toEqual({
				k1: "escalation-value",
				k2: 1,
			});
		});

		it("fills the fingerprint summary from origin when the escalation has none", async () => {
			const origin = {
				sessionId: "origin",
				captchaType: CaptchaType.pow,
				fingerprintSummary: originSummary,
			} as unknown as Session;
			const escalation = {
				sessionId: "esc",
				originSessionId: "origin",
				captchaType: CaptchaType.puzzle,
				d: { k1: "escalation-value" },
				simdReadings: { supported: false, reason: "n/a" },
				dnsEvent: { receivedAt: new Date() },
			} as unknown as Session;
			dbGet().mockResolvedValueOnce(escalation).mockResolvedValueOnce(origin);

			const got =
				await captchaManager.getSessionRecordWithOriginFallback("esc");

			expect(got?.fingerprintSummary).toEqual(originSummary);
			expect(got?.sessionId).toBe("esc");
		});

		it("keeps the escalation's own fingerprint summary over the origin's", async () => {
			const origin = {
				sessionId: "origin",
				captchaType: CaptchaType.pow,
				fingerprintSummary: originSummary,
			} as unknown as Session;
			const escalation = {
				sessionId: "esc",
				originSessionId: "origin",
				captchaType: CaptchaType.puzzle,
				fingerprintSummary: escalationSummary,
			} as unknown as Session;
			dbGet().mockResolvedValueOnce(escalation).mockResolvedValueOnce(origin);

			const got =
				await captchaManager.getSessionRecordWithOriginFallback("esc");

			expect(got?.fingerprintSummary).toEqual(escalationSummary);
		});

		it("does not walk to the origin when the escalation has everything", async () => {
			const escalation = {
				sessionId: "esc",
				originSessionId: "origin",
				captchaType: CaptchaType.puzzle,
				d: { k1: "escalation-value" },
				simdReadings: { supported: false, reason: "n/a" },
				dnsEvent: { receivedAt: new Date() },
				fingerprintSummary: escalationSummary,
			} as unknown as Session;
			dbGet().mockResolvedValueOnce(escalation);

			const got =
				await captchaManager.getSessionRecordWithOriginFallback("esc");

			expect(got?.d).toEqual({ k1: "escalation-value" });
			expect(dbGet()).toHaveBeenCalledTimes(1);
		});

		it("does not fill anything when origin also lacks the fields", async () => {
			const origin = {
				sessionId: "origin",
				captchaType: CaptchaType.pow,
				simdReadings: undefined,
				dnsEvent: undefined,
			} as unknown as Session;
			const escalation = {
				sessionId: "esc",
				originSessionId: "origin",
				captchaType: CaptchaType.puzzle,
			} as unknown as Session;
			dbGet().mockResolvedValueOnce(escalation).mockResolvedValueOnce(origin);

			const got =
				await captchaManager.getSessionRecordWithOriginFallback("esc");

			expect(got?.simdReadings).toBeUndefined();
			expect(got?.dnsEvent).toBeUndefined();
		});

		it("returns the escalation unchanged when the origin session has been deleted", async () => {
			const escalation = {
				sessionId: "esc",
				originSessionId: "origin-gone",
				captchaType: CaptchaType.puzzle,
			} as unknown as Session;
			dbGet().mockResolvedValueOnce(escalation).mockResolvedValueOnce(null);

			const got =
				await captchaManager.getSessionRecordWithOriginFallback("esc");

			expect(got).toBe(escalation);
		});

		it("preserves escalation-owned fields — origin captchaType / sessionId / score never leak through", async () => {
			const origin = {
				sessionId: "origin",
				captchaType: CaptchaType.pow,
				score: 0.1,
				simdReadings: { supported: true },
			} as unknown as Session;
			const escalation = {
				sessionId: "esc",
				originSessionId: "origin",
				captchaType: CaptchaType.puzzle,
				score: 0.5,
			} as unknown as Session;
			dbGet().mockResolvedValueOnce(escalation).mockResolvedValueOnce(origin);

			const got =
				await captchaManager.getSessionRecordWithOriginFallback("esc");

			// simd was filled from origin
			expect(got?.simdReadings).toEqual({ supported: true });
			// escalation-owned fields untouched
			expect(got?.sessionId).toBe("esc");
			expect(got?.captchaType).toBe(CaptchaType.puzzle);
			expect(got?.score).toBe(0.5);
		});

		// Chain fallback surface. The DM's post-pow / verify-time input
		// read path relies on each of these fields being visible on the
		// escalation session; if any of them isn't in the fallback allowlist
		// the DM sees an incomplete view of the origin's signal at verify
		// time and its decision can diverge from what it would have made
		// pre-escalation. One test per field so a future refactor that drops
		// one from the allowlist has to explicitly delete or flip its test.
		it("fills dnsEvent from origin when the escalation is missing it", async () => {
			const receivedAt = new Date();
			const origin = {
				sessionId: "origin",
				captchaType: CaptchaType.pow,
				dnsEvent: { receivedAt, ja4: "ja4x" },
			} as unknown as Session;
			const escalation = {
				sessionId: "esc",
				originSessionId: "origin",
				captchaType: CaptchaType.image,
			} as unknown as Session;
			dbGet().mockResolvedValueOnce(escalation).mockResolvedValueOnce(origin);

			const got =
				await captchaManager.getSessionRecordWithOriginFallback("esc");

			expect(got?.dnsEvent).toEqual({ receivedAt, ja4: "ja4x" });
			expect(got?.sessionId).toBe("esc");
			expect(got?.captchaType).toBe(CaptchaType.image);
		});

		it("fills dnsEvent from origin for puzzle escalations too", async () => {
			const receivedAt = new Date();
			const origin = {
				sessionId: "origin",
				captchaType: CaptchaType.pow,
				dnsEvent: { receivedAt, ja4: "ja4y" },
			} as unknown as Session;
			const escalation = {
				sessionId: "esc",
				originSessionId: "origin",
				captchaType: CaptchaType.puzzle,
			} as unknown as Session;
			dbGet().mockResolvedValueOnce(escalation).mockResolvedValueOnce(origin);

			const got =
				await captchaManager.getSessionRecordWithOriginFallback("esc");

			expect(got?.dnsEvent).toEqual({ receivedAt, ja4: "ja4y" });
			expect(got?.captchaType).toBe(CaptchaType.puzzle);
		});

		// Explicit non-inheritance surface. These fields are NOT in the
		// fallback allowlist; the tests document that so a future change
		// that decides to persist them has to explicitly flip the assertion.
		it("does NOT chain decryptedHeadHash from origin — escalation records carry their own via buildEscalation's copy at creation time; if that copy raced Mongo the DM sees `undefined` at verify", async () => {
			const origin = {
				sessionId: "origin",
				captchaType: CaptchaType.pow,
				decryptedHeadHash: "origin-head-hash-xyz",
			} as unknown as Session;
			const escalation = {
				sessionId: "esc",
				originSessionId: "origin",
				captchaType: CaptchaType.image,
				// decryptedHeadHash intentionally absent on the escalation.
			} as unknown as Session;
			dbGet().mockResolvedValueOnce(escalation).mockResolvedValueOnce(origin);

			const got =
				await captchaManager.getSessionRecordWithOriginFallback("esc");

			expect(got?.decryptedHeadHash).toBeUndefined();
		});

		it("does NOT chain behavioural data from origin — BDP lives only in the pow-solve payload, decrypted per-request and never persisted; verify-time DM sees `undefined`", async () => {
			// Uses an off-schema field name to represent behavioural data
			// on the origin (the type doesn't declare it — that's the
			// whole point of this documentation test).
			const origin = {
				sessionId: "origin",
				captchaType: CaptchaType.pow,
				behavioralDataPacked: {
					c1: [{ t: 1, x: 2, y: 3 }],
					c2: [],
					c3: [],
				},
			} as unknown as Session;
			const escalation = {
				sessionId: "esc",
				originSessionId: "origin",
				captchaType: CaptchaType.image,
				simdReadings: undefined,
			} as unknown as Session;
			dbGet().mockResolvedValueOnce(escalation).mockResolvedValueOnce(origin);

			const got =
				await captchaManager.getSessionRecordWithOriginFallback("esc");

			expect(
				(got as unknown as { behavioralDataPacked?: unknown })
					.behavioralDataPacked,
			).toBeUndefined();
		});
	});

	describe("isValidRequest", () => {
		describe("captcha type feature flags", () => {
			const puzzleSwitchedOff = (
				captchaType: CaptchaType,
			): Pick<ClientRecord, "account" | "tier" | "settings"> => ({
				account: "account",
				tier: Tier.Free,
				settings: {
					...defaultUserSettings,
					captchaType,
					captchaTypeFeatureFlags: { puzzle: false },
				},
			});

			it("refuses a sessionless puzzle on a puzzle site with puzzle switched off", async () => {
				const result = await captchaManager.isValidRequest({
					clientSettings: puzzleSwitchedOff(CaptchaType.puzzle),
					requestedCaptchaType: CaptchaType.puzzle,
					env: mockEnv,
				});

				expect(result).toEqual({
					valid: false,
					reason: ResultReason.INCORRECT_CAPTCHA_TYPE,
					type: CaptchaType.puzzle,
				});
			});

			it("refuses a puzzle session minted before puzzle was switched off, without consuming it", async () => {
				vi.mocked(db.checkAndRemoveSession).mockResolvedValue({
					sessionId: "sessionId",
					captchaType: CaptchaType.puzzle,
				} as Session);

				const result = await captchaManager.isValidRequest({
					clientSettings: puzzleSwitchedOff(CaptchaType.frictionless),
					requestedCaptchaType: CaptchaType.puzzle,
					env: mockEnv,
					sessionId: "sessionId",
				});

				expect(result).toEqual({
					valid: false,
					reason: ResultReason.INCORRECT_CAPTCHA_TYPE,
					type: CaptchaType.puzzle,
				});
				expect(db.checkAndRemoveSession).not.toHaveBeenCalled();
			});

			it("still serves the other types", async () => {
				vi.mocked(db.checkAndRemoveSession).mockResolvedValue({
					sessionId: "sessionId",
					captchaType: CaptchaType.image,
				} as Session);

				const result = await captchaManager.isValidRequest({
					clientSettings: puzzleSwitchedOff(CaptchaType.frictionless),
					requestedCaptchaType: CaptchaType.image,
					env: mockEnv,
					sessionId: "sessionId",
				});

				expect(result.valid).toBe(true);
			});

			it("serves puzzle when the flag is absent", async () => {
				const result = await captchaManager.isValidRequest({
					clientSettings: {
						account: "account",
						tier: Tier.Free,
						settings: {
							...defaultUserSettings,
							captchaType: CaptchaType.puzzle,
						},
					},
					requestedCaptchaType: CaptchaType.puzzle,
					env: mockEnv,
				});

				expect(result).toEqual({ valid: true, type: CaptchaType.puzzle });
			});

			describe("icon-order", () => {
				const iconOrderSite = (
					captchaTypeFeatureFlags?: ICaptchaTypeFeatureFlags,
					tier: Tier = Tier.Professional,
				): Pick<ClientRecord, "account" | "tier" | "settings"> => ({
					account: "account",
					tier,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.iconOrder,
						...(captchaTypeFeatureFlags && { captchaTypeFeatureFlags }),
					},
				});

				it("refuses a sessionless icon-order request on a site without the flag", async () => {
					const result = await captchaManager.isValidRequest({
						clientSettings: iconOrderSite(),
						requestedCaptchaType: CaptchaType.iconOrder,
						env: mockEnv,
					});

					expect(result).toEqual({
						valid: false,
						reason: ResultReason.INCORRECT_CAPTCHA_TYPE,
						type: CaptchaType.iconOrder,
					});
				});

				it("refuses an icon-order session on a site without the flag, without consuming it", async () => {
					vi.mocked(db.checkAndRemoveSession).mockResolvedValue({
						sessionId: "sessionId",
						captchaType: CaptchaType.iconOrder,
					} as Session);

					const result = await captchaManager.isValidRequest({
						clientSettings: iconOrderSite(),
						requestedCaptchaType: CaptchaType.iconOrder,
						env: mockEnv,
						sessionId: "sessionId",
					});

					expect(result).toEqual({
						valid: false,
						reason: ResultReason.INCORRECT_CAPTCHA_TYPE,
						type: CaptchaType.iconOrder,
					});
					expect(db.checkAndRemoveSession).not.toHaveBeenCalled();
				});

				it("serves icon-order on a free site with no flag set", async () => {
					const result = await captchaManager.isValidRequest({
						clientSettings: iconOrderSite(undefined, Tier.Free),
						requestedCaptchaType: CaptchaType.iconOrder,
						env: mockEnv,
					});

					expect(result).toEqual({
						valid: true,
						type: CaptchaType.iconOrder,
					});
				});

				it("refuses icon-order on a free site whose flag is switched off", async () => {
					const result = await captchaManager.isValidRequest({
						clientSettings: iconOrderSite({ iconOrder: false }, Tier.Free),
						requestedCaptchaType: CaptchaType.iconOrder,
						env: mockEnv,
					});

					expect(result).toEqual({
						valid: false,
						reason: ResultReason.INCORRECT_CAPTCHA_TYPE,
						type: CaptchaType.iconOrder,
					});
				});

				it("serves icon-order once Prosopo turns the flag on", async () => {
					const result = await captchaManager.isValidRequest({
						clientSettings: iconOrderSite({ iconOrder: true }),
						requestedCaptchaType: CaptchaType.iconOrder,
						env: mockEnv,
					});

					expect(result).toEqual({
						valid: true,
						type: CaptchaType.iconOrder,
					});
				});
			});
		});

		it("should validate a request for an image captcha when the client settings are set to image and no session ID is passed", async () => {
			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.image,
					},
				},
				requestedCaptchaType: CaptchaType.image,
				env: mockEnv,
			});
			expect(result).toEqual({
				valid: true,
				type: CaptchaType.image,
			});
		});
		it("should validate a request for an pow captcha when the client settings are set to pow and no session ID is passed", async () => {
			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.pow,
					},
				},
				requestedCaptchaType: CaptchaType.pow,
				env: mockEnv,
			});
			expect(result).toEqual({
				valid: true,
				type: CaptchaType.pow,
			});
		});
		it("should validate a request for an pow captcha when the client settings are set to frictionless and a session ID is passed and found with captcha type pow", async () => {
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.checkAndRemoveSession as any).mockResolvedValue({
				sessionId: "sessionId",
				captchaType: CaptchaType.pow,
			} as Pick<Session, "sessionId" | "captchaType">);

			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.frictionless,
					},
				},
				requestedCaptchaType: CaptchaType.pow,
				env: mockEnv,
				sessionId: "sessionId",
				currentIP: "127.0.0.1",
			});

			expect(result).toEqual({
				valid: true,
				type: CaptchaType.pow,
				sessionId: "sessionId",
			});
		});

		it("rejects a session that was issued for a different site key", async () => {
			// A session minted on a lenient site (pow) must not stand in for a
			// site whose own settings would demand more.
			const session: Pick<Session, "sessionId" | "captchaType" | "siteKey"> = {
				sessionId: "sessionId",
				captchaType: CaptchaType.pow,
				siteKey: "attackerSiteKey",
			};
			vi.mocked(db.checkAndRemoveSession).mockResolvedValue(session as Session);

			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "victimSiteKey",
					tier: Tier.Free,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.frictionless,
					},
				},
				requestedCaptchaType: CaptchaType.pow,
				env: mockEnv,
				sessionId: "sessionId",
				currentIP: "127.0.0.1",
			});

			expect(result).toEqual({
				valid: false,
				reason: ResultReason.CAPTCHA_NO_SESSION_FOUND,
				type: CaptchaType.pow,
			});
		});

		it("accepts a session that was issued for the requesting site key", async () => {
			const session: Pick<Session, "sessionId" | "captchaType" | "siteKey"> = {
				sessionId: "sessionId",
				captchaType: CaptchaType.pow,
				siteKey: "account",
			};
			vi.mocked(db.checkAndRemoveSession).mockResolvedValue(session as Session);

			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.frictionless,
					},
				},
				requestedCaptchaType: CaptchaType.pow,
				env: mockEnv,
				sessionId: "sessionId",
				currentIP: "127.0.0.1",
			});

			expect(result.valid).toBe(true);
		});

		it("returns the session's stored ipInfo so callers can avoid a second DB read", async () => {
			// Sessions now persist the full IPInfoResponse rather than a
			// flat countryCode. isValidRequest surfaces it on the return
			// so the verify path / downstream routing can read country /
			// vpn / etc. without re-fetching the session.
			const stubIpInfo = {
				ip: "1.2.3.4",
				isValid: true as const,
				isVPN: true,
				isTor: false,
				isProxy: false,
				isDatacenter: false,
				isAbuser: false,
				isMobile: false,
				isSatellite: false,
				isCrawler: false,
				countryCode: "DE",
			};
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.checkAndRemoveSession as any).mockResolvedValue({
				sessionId: "sessionId",
				captchaType: CaptchaType.pow,
				ipInfo: stubIpInfo,
			} as Pick<Session, "sessionId" | "captchaType" | "ipInfo">);

			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.frictionless,
					},
				},
				requestedCaptchaType: CaptchaType.pow,
				env: mockEnv,
				sessionId: "sessionId",
				currentIP: "127.0.0.1",
			});

			expect(result.ipInfo).toBe(stubIpInfo);
		});
		it("should invalidate the Redis session cache after consuming a frictionless pow session", async () => {
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.checkAndRemoveSession as any).mockResolvedValue({
				sessionId: "sessionId",
				captchaType: CaptchaType.pow,
				userSitekeyIpHash: "hash-xyz",
			} as Pick<Session, "sessionId" | "captchaType" | "userSitekeyIpHash">);

			await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.frictionless,
					},
				},
				requestedCaptchaType: CaptchaType.pow,
				env: mockEnv,
				sessionId: "sessionId",
				currentIP: "127.0.0.1",
			});

			expect(mockWriteQueue.invalidateCachedSession).toHaveBeenCalledWith(
				"sessionId",
			);
			expect(mockWriteQueue.invalidateCachedSessionByHash).toHaveBeenCalledWith(
				"hash-xyz",
			);
		});
		it("should invalidate the Redis session cache after consuming a frictionless image session", async () => {
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.checkAndRemoveSession as any).mockResolvedValue({
				sessionId: "sessionId",
				captchaType: CaptchaType.image,
				userSitekeyIpHash: "hash-xyz",
			} as Pick<Session, "sessionId" | "captchaType" | "userSitekeyIpHash">);

			await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.frictionless,
					},
				},
				requestedCaptchaType: CaptchaType.image,
				env: mockEnv,
				sessionId: "sessionId",
				currentIP: "127.0.0.1",
			});

			expect(mockWriteQueue.invalidateCachedSession).toHaveBeenCalledWith(
				"sessionId",
			);
			expect(mockWriteQueue.invalidateCachedSessionByHash).toHaveBeenCalledWith(
				"hash-xyz",
			);
		});
		it("should invalidate Redis cache when session is not found, to break stale-cache loops", async () => {
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.checkAndRemoveSession as any).mockResolvedValue(undefined);
			// Simulate the drifted-cache state: DB record is gone, but the
			// Redis sessionId cache still holds the original entry which
			// carries the userSitekeyIpHash needed to invalidate the hash
			// mapping.

			// biome-ignore lint/suspicious/noExplicitAny: tests
			(mockWriteQueue.getCachedSession as any).mockResolvedValueOnce({
				sessionId: "sessionId",
				userSitekeyIpHash: "hash-xyz",
			});

			await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.frictionless,
					},
				},
				requestedCaptchaType: CaptchaType.pow,
				env: mockEnv,
				sessionId: "sessionId",
			});

			// When DB has no record but Redis cache does, BOTH the sessionId
			// cache and the hash → sessionId mapping must be invalidated;
			// otherwise the hash mapping keeps resolving to the dead
			// sessionId and /frictionless keeps "Reusing existing session"
			// while /captcha/{type} keeps 400-ing in a loop.
			expect(mockWriteQueue.invalidateCachedSession).toHaveBeenCalledWith(
				"sessionId",
			);
			expect(mockWriteQueue.invalidateCachedSessionByHash).toHaveBeenCalledWith(
				"hash-xyz",
			);
		});
		// ---------- post-PoW escalation fallback ----------
		//
		// When the routing machine returns image/puzzle from postPow,
		// `submitPoWCaptchaSolution.buildEscalation` mints a new session
		// with a fresh sessionId and writes an `origin → escalation`
		// mapping into Redis. A widget that handles the escalation
		// response correctly switches to the new sessionId. But several
		// real-world paths keep using the original sessionId for the
		// follow-up `/captcha/{type}` request — old bundled SDKs, dapps
		// that hand-roll the wrapper, network-glitch retries, browser-tab
		// races. Without the fallback below, those requests landed on
		// NO_SESSION_FOUND because the origin session had already
		// been consumed by the preceding /captcha/pow. The four tests
		// below pin the contract.

		it("resolves to the escalation session when the origin sessionId is consumed and an escalation mapping exists", async () => {
			// Origin session was consumed by the earlier /captcha/pow:
			// checkAndRemoveSession returns undefined for the origin id.
			// The escalation session is still live: the peek returns it
			// and, because its captchaType matches the requested type,
			// checkAndRemoveSession is then called to consume it.
			const checkAndRemove = db.checkAndRemoveSession as unknown as ReturnType<
				typeof vi.fn
			>;
			checkAndRemove.mockImplementation(async (sessionId: string) => {
				if (sessionId === "escalation-id") {
					return {
						sessionId: "escalation-id",
						captchaType: CaptchaType.image,
						userSitekeyIpHash: "hash-xyz",
					} as Pick<Session, "sessionId" | "captchaType" | "userSitekeyIpHash">;
				}
				return undefined;
			});
			(
				db.getSessionRecordBySessionId as unknown as ReturnType<typeof vi.fn>
			).mockResolvedValueOnce({
				sessionId: "escalation-id",
				captchaType: CaptchaType.image,
				userSitekeyIpHash: "hash-xyz",
			} as Pick<Session, "sessionId" | "captchaType" | "userSitekeyIpHash">);
			(
				mockWriteQueue.getCachedSessionEscalation as unknown as ReturnType<
					typeof vi.fn
				>
			).mockResolvedValueOnce("escalation-id");

			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.frictionless,
					},
				},
				requestedCaptchaType: CaptchaType.image,
				env: mockEnv,
				sessionId: "origin-id",
				currentIP: "127.0.0.1",
			});

			expect(result).toEqual({
				valid: true,
				type: CaptchaType.image,
				sessionId: "escalation-id",
			});
			// The escalation mapping is single-use: invalidate so the
			// next retry on origin-id falls through to NO_SESSION_FOUND
			// instead of chasing a now-consumed escalation.
			expect(
				mockWriteQueue.invalidateCachedSessionEscalation,
			).toHaveBeenCalledWith("origin-id");
			// The escalation session's own cache entries must also be
			// invalidated (it's been consumed).
			expect(mockWriteQueue.invalidateCachedSession).toHaveBeenCalledWith(
				"escalation-id",
			);
			expect(mockWriteQueue.invalidateCachedSessionByHash).toHaveBeenCalledWith(
				"hash-xyz",
			);
		});

		it("returns NO_SESSION_FOUND when origin is consumed AND escalation session is also gone", async () => {
			// Both the origin and the escalation have been consumed (the
			// user-double-click-the-button case: PoW solved → escalation
			// minted → user solves escalation → user/widget then retries
			// PoW submit with the original sessionId, finds neither
			// alive). The read-only peek returns undefined so we never
			// reach the consume step.
			(
				db.checkAndRemoveSession as unknown as ReturnType<typeof vi.fn>
			).mockResolvedValue(undefined);
			(
				db.getSessionRecordBySessionId as unknown as ReturnType<typeof vi.fn>
			).mockResolvedValueOnce(undefined);
			(
				mockWriteQueue.getCachedSessionEscalation as unknown as ReturnType<
					typeof vi.fn
				>
			).mockResolvedValueOnce("escalation-id");

			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.frictionless,
					},
				},
				requestedCaptchaType: CaptchaType.image,
				env: mockEnv,
				sessionId: "origin-id",
				currentIP: "127.0.0.1",
			});

			expect(result).toEqual({
				valid: false,
				reason: ResultReason.CAPTCHA_NO_SESSION_FOUND,
				type: CaptchaType.image,
			});
			// Even when the escalation can't be resolved, the mapping is
			// dropped so retries fall through cleanly rather than
			// repeating the same Redis round-trip.
			expect(
				mockWriteQueue.invalidateCachedSessionEscalation,
			).toHaveBeenCalledWith("origin-id");
		});

		it("returns INCORRECT_CAPTCHA_TYPE without consuming the escalation session when the type does not match", async () => {
			// The widget escalated from pow → image but ignored the
			// PoW-submit envelope and is still calling /captcha/pow with
			// the origin sessionId. We MUST NOT consume the escalation
			// session here — it's the user's only path to recovery
			// (a well-behaved widget can still reach /captcha/image with
			// the escalation sessionId from the PoW-submit response).
			const checkAndRemove = db.checkAndRemoveSession as unknown as ReturnType<
				typeof vi.fn
			>;
			checkAndRemove.mockResolvedValue(undefined);
			(
				db.getSessionRecordBySessionId as unknown as ReturnType<typeof vi.fn>
			).mockResolvedValueOnce({
				sessionId: "escalation-id",
				captchaType: CaptchaType.image,
				userSitekeyIpHash: "hash-xyz",
			} as Pick<Session, "sessionId" | "captchaType" | "userSitekeyIpHash">);
			(
				mockWriteQueue.getCachedSessionEscalation as unknown as ReturnType<
					typeof vi.fn
				>
			).mockResolvedValueOnce("escalation-id");

			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.frictionless,
					},
				},
				requestedCaptchaType: CaptchaType.pow,
				env: mockEnv,
				sessionId: "origin-id",
				currentIP: "127.0.0.1",
			});

			expect(result).toEqual({
				valid: false,
				reason: ResultReason.INCORRECT_CAPTCHA_TYPE,
				type: CaptchaType.pow,
			});
			// Crucially: the escalation session must NOT have been consumed.
			// checkAndRemoveSession was called once for the origin sessionId
			// (which returned undefined) and must not have been called for
			// the escalation sessionId.
			const consumeCalls = checkAndRemove.mock.calls.map((c) => c[0]);
			expect(consumeCalls).toEqual(["origin-id"]);
			expect(consumeCalls).not.toContain("escalation-id");
			// The mapping is single-use and was followed; drop it.
			expect(
				mockWriteQueue.invalidateCachedSessionEscalation,
			).toHaveBeenCalledWith("origin-id");
		});

		it("falls through to NO_SESSION_FOUND when no escalation mapping was recorded", async () => {
			// Origin consumed, no postPow escalation happened, no mapping
			// in Redis — should behave exactly like before the fix.
			(
				db.checkAndRemoveSession as unknown as ReturnType<typeof vi.fn>
			).mockResolvedValue(undefined);
			(
				mockWriteQueue.getCachedSessionEscalation as unknown as ReturnType<
					typeof vi.fn
				>
			).mockResolvedValueOnce(null);

			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.frictionless,
					},
				},
				requestedCaptchaType: CaptchaType.pow,
				env: mockEnv,
				sessionId: "origin-id",
				currentIP: "127.0.0.1",
			});

			expect(result).toEqual({
				valid: false,
				reason: ResultReason.CAPTCHA_NO_SESSION_FOUND,
				type: CaptchaType.pow,
			});
			// No mapping to invalidate; the early-out should not call
			// `invalidateCachedSessionEscalation` for `null` mappings.
			expect(
				mockWriteQueue.invalidateCachedSessionEscalation,
			).not.toHaveBeenCalled();
		});

		it("does not consult the escalation mapping when origin session is still live", async () => {
			// Origin session is live (typical happy path). The mapping
			// lookup must NOT run — it would just be wasted Redis round
			// trips, and we don't want to invalidate something that may
			// still be needed if the widget DOES handle the escalation
			// correctly later.
			(
				db.checkAndRemoveSession as unknown as ReturnType<typeof vi.fn>
			).mockResolvedValue({
				sessionId: "origin-id",
				captchaType: CaptchaType.pow,
			} as Pick<Session, "sessionId" | "captchaType">);

			await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.frictionless,
					},
				},
				requestedCaptchaType: CaptchaType.pow,
				env: mockEnv,
				sessionId: "origin-id",
				currentIP: "127.0.0.1",
			});

			expect(mockWriteQueue.getCachedSessionEscalation).not.toHaveBeenCalled();
			expect(
				mockWriteQueue.invalidateCachedSessionEscalation,
			).not.toHaveBeenCalled();
		});

		it("should not throw when writeQueue is null and session is consumed", async () => {
			const managerWithoutRedis = new CaptchaManager({
				db,
				pair,
				config: mockEnv.config,
				logger,
				writeQueue: null,
			});

			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.checkAndRemoveSession as any).mockResolvedValue({
				sessionId: "sessionId",
				captchaType: CaptchaType.pow,
			} as Pick<Session, "sessionId" | "captchaType">);

			const result = await managerWithoutRedis.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.frictionless,
					},
				},
				requestedCaptchaType: CaptchaType.pow,
				env: mockEnv,
				sessionId: "sessionId",
				currentIP: "127.0.0.1",
			});

			expect(result).toEqual({
				valid: true,
				type: CaptchaType.pow,
				sessionId: "sessionId",
			});
		});
		it("should validate a request for an image captcha when the client settings are set to frictionless and a session ID is passed and found with captcha type image", async () => {
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.checkAndRemoveSession as any).mockResolvedValue({
				sessionId: "sessionId",
				captchaType: CaptchaType.image,
			} as Pick<Session, "sessionId" | "captchaType">);

			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.frictionless,
					},
				},
				requestedCaptchaType: CaptchaType.image,
				env: mockEnv,
				sessionId: "sessionId",
				currentIP: "127.0.0.1",
			});

			expect(result).toEqual({
				valid: true,
				type: CaptchaType.image,
				sessionId: "sessionId",
			});
		});

		it("should not validate a request for an image captcha when the client settings are set to frictionless and a session ID is passed and found with captcha type pow", async () => {
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.checkAndRemoveSession as any).mockResolvedValue({
				sessionId: "sessionId",
				captchaType: CaptchaType.pow,
			} as Pick<Session, "sessionId" | "captchaType">);

			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.frictionless,
					},
				},
				requestedCaptchaType: CaptchaType.image,
				env: mockEnv,
				sessionId: "sessionId",
			});

			expect(result).toEqual({
				valid: false,
				reason: "API.INCORRECT_CAPTCHA_TYPE",
				type: CaptchaType.image,
			});
		});

		it("should not validate a request for a pow captcha when the client settings are set to frictionless and a session ID is passed and found with captcha type image", async () => {
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.checkAndRemoveSession as any).mockResolvedValue({
				sessionId: "sessionId",
				captchaType: CaptchaType.image,
			} as Pick<Session, "sessionId" | "captchaType">);

			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.frictionless,
					},
				},
				requestedCaptchaType: CaptchaType.pow,
				env: mockEnv,
				sessionId: "sessionId",
			});

			expect(result).toEqual({
				valid: false,
				reason: "API.INCORRECT_CAPTCHA_TYPE",
				type: CaptchaType.pow,
			});
		});

		it("should not validate a request for an image captcha when the client settings are set to frictionless and a session ID is passed but not found", async () => {
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.checkAndRemoveSession as any).mockResolvedValue(undefined);

			const sessionId = "sessionId";

			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.frictionless,
					},
				},
				requestedCaptchaType: CaptchaType.image,
				env: mockEnv,
				sessionId,
			});

			expect(result).toEqual({
				valid: false,
				reason: "CAPTCHA.NO_SESSION_FOUND",
				type: CaptchaType.image,
			});
		});
		it("should not validate a request for a pow captcha when the client settings are set to frictionless and a session ID is passed but not found", async () => {
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.checkAndRemoveSession as any).mockResolvedValue(undefined);

			const sessionId = "sessionId";

			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.frictionless,
					},
				},
				requestedCaptchaType: CaptchaType.pow,
				env: mockEnv,
				sessionId,
			});

			expect(result).toEqual({
				valid: false,
				reason: "CAPTCHA.NO_SESSION_FOUND",
				type: CaptchaType.pow,
			});
		});
		it("should not validate a request for a pow captcha when the client settings are set to frictionless but no session ID is passed in", async () => {
			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.frictionless,
					},
				},
				requestedCaptchaType: CaptchaType.pow,
				env: mockEnv,
			});

			expect(result).toEqual({
				valid: false,
				reason: "API.INCORRECT_CAPTCHA_TYPE",
				type: CaptchaType.pow,
			});
		});
		it("should not validate a request for an image captcha when the client settings are set to frictionless but no session ID is passed in", async () => {
			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.frictionless,
					},
				},
				requestedCaptchaType: CaptchaType.image,
				env: mockEnv,
			});

			expect(result).toEqual({
				valid: false,
				reason: "API.INCORRECT_CAPTCHA_TYPE",
				type: CaptchaType.image,
			});
		});

		it("should not validate a request for a pow captcha when the client settings are set to image", async () => {
			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.image,
					},
				},
				requestedCaptchaType: CaptchaType.pow,
				env: mockEnv,
			});

			expect(result).toEqual({
				valid: false,
				reason: "API.INCORRECT_CAPTCHA_TYPE",
				type: CaptchaType.pow,
			});
		});
		it("should not validate a request for an image captcha when the client settings are set to pow", async () => {
			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.pow,
					},
				},
				requestedCaptchaType: CaptchaType.image,
				env: mockEnv,
			});

			expect(result).toEqual({
				valid: false,
				reason: "API.INCORRECT_CAPTCHA_TYPE",
				type: CaptchaType.image,
			});
		});

		// The pre-fix behaviour: a Block policy with no captchaType (the
		// sanitiser strips it from every Block on write) reached
		// isValidRequest and tripped the captchaType-equality check
		// (`undefined !== "image"` → INCORRECT_CAPTCHA_TYPE), which broke
		// every /captcha/* request for any user matching a Block rule —
		// including the deferToVerify variant whose whole point is to
		// solve normally then block at verify. isValidRequest now only
		// enforces the captchaType check when the policy actually pins
		// one; callers should also filter deferToVerify at the site (see
		// getImageCaptchaChallenge etc.), but this defensive guard
		// backstops that.
		it("validates a request when the matched Block policy has no captchaType (defensive against the sanitiser-strips-captchaType bug)", async () => {
			const strippedBlock: AccessPolicy = {
				type: AccessPolicyType.Block,
			};

			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.image,
					},
				},
				requestedCaptchaType: CaptchaType.image,
				env: mockEnv,
				userAccessPolicy: strippedBlock,
			});

			expect(result).toEqual({
				valid: true,
				type: CaptchaType.image,
			});
		});

		it("validates a request when the matched Block policy is deferToVerify (no request-time enforcement)", async () => {
			const deferredBlock: AccessPolicy = {
				type: AccessPolicyType.Block,
				deferToVerify: true,
			};

			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.image,
					},
				},
				requestedCaptchaType: CaptchaType.image,
				env: mockEnv,
				userAccessPolicy: deferredBlock,
			});

			expect(result).toEqual({
				valid: true,
				type: CaptchaType.image,
			});
		});

		// Preserved behaviour: a Restrict policy that pins a captchaType
		// still enforces the type check. Regression guard so the
		// defensive relaxation above doesn't accidentally silence type
		// mismatches on genuine Restrict rules.
		it("still returns INCORRECT_CAPTCHA_TYPE for a Restrict policy pinning a different captchaType", async () => {
			const restrictPow: AccessPolicy = {
				type: AccessPolicyType.Restrict,
				captchaType: CaptchaType.pow,
			};

			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.frictionless,
					},
				},
				requestedCaptchaType: CaptchaType.image,
				env: mockEnv,
				userAccessPolicy: restrictPow,
			});

			expect(result).toEqual({
				valid: false,
				reason: ResultReason.INCORRECT_CAPTCHA_TYPE,
				type: CaptchaType.image,
			});
		});

		// Commenting out since this is old logic and I'm in a rush
		// it("should not validate a request when IP address mismatches for frictionless session", async () => {
		// 	// biome-ignore lint/suspicious/noExplicitAny: tests
		// 	(db.checkAndRemoveSession as any).mockResolvedValue({
		// 		tokenId: "tokenId" as unknown as ObjectId,
		// 		captchaType: CaptchaType.image,
		// 	} as Pick<Session, "tokenId" | "captchaType">);

		// 	// biome-ignore lint/suspicious/noExplicitAny: tests
		// 	(db.getFrictionlessTokenRecordByTokenId as any).mockResolvedValue({
		// 		_id: "frictionlessTokenId",
		// 		ipAddress: {
		// 			lower: 2130706433n, // 127.0.0.1 as bigint
		// 			type: IpAddressType.v4,
		// 		},
		// 	} as Partial<FrictionlessToken>);

		// 	const result = await captchaManager.isValidRequest(
		// 		{
		// 			account: "account",
		// 			tier: Tier.Free,
		// 			settings: {
		// 				...defaultUserSettings,
		// 				captchaType: CaptchaType.frictionless,
		// 			},
		// 		},
		// 		CaptchaType.image,
		// 		mockEnv,
		// 		"sessionId",
		// 		undefined,
		// 		"192.168.1.100", // Different IP
		// 	);

		// 	expect(result).toEqual({
		// 		valid: false,
		// 		reason: "CAPTCHA.IP_ADDRESS_MISMATCH",
		// 		type: CaptchaType.image,
		// 	});
		// });

		it("should validate a request when no IP is stored on frictionless token", async () => {
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.checkAndRemoveSession as any).mockResolvedValue({
				sessionId: "sessionId",
				captchaType: CaptchaType.image,
			} as Pick<Session, "sessionId" | "captchaType">);

			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.frictionless,
					},
				},
				requestedCaptchaType: CaptchaType.image,
				env: mockEnv,
				sessionId: "sessionId",
				currentIP: "192.168.1.100",
			});

			expect(result).toEqual({
				valid: true,
				type: CaptchaType.image,
				sessionId: "sessionId",
			});
		});

		it("should validate a request when no currentIP is provided even with IP stored on token", async () => {
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.checkAndRemoveSession as any).mockResolvedValue({
				sessionId: "sessionId",
				captchaType: CaptchaType.image,
			} as Pick<Session, "sessionId" | "captchaType">);

			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: {
						...defaultUserSettings,
						captchaType: CaptchaType.frictionless,
					},
				},
				requestedCaptchaType: CaptchaType.image,
				env: mockEnv,
				sessionId: "sessionId",
			});

			expect(result).toEqual({
				valid: true,
				type: CaptchaType.image,
				sessionId: "sessionId",
			});
		});

		// Regression guard for the class of INCORRECT_CAPTCHA_TYPE errors
		// observed on prod at ~150/hr, concentrated on pimeyes / eyematch /
		// 5G1hy. An anomaly detector inserts an IP restrict-to-image rule
		// (e.g. IP_CLIENT_CROSSOVER) between the user's /frictionless response
		// and their subsequent /captcha/pow call, so the widget's in-flight
		// pow-typed session gets 400'd at the /captcha/pow entry gate even
		// though the session was minted legitimately before the rule appeared.
		//
		// The fix: when a valid sessionId is present, the session record is
		// authoritative for captchaType. The policy still fires at verify
		// time via the decisionMachineRunner + checkForHardBlock, so the
		// abuse signal is not lost.
		describe("user access policy precedence over session", () => {
			it("honours the session's captchaType when a restrict-to-image policy materialises between /frictionless and /captcha/{type}", async () => {
				// Session was minted with pow (before the rule existed).
				(
					db.checkAndRemoveSession as unknown as ReturnType<typeof vi.fn>
				).mockResolvedValue({
					sessionId: "sessionId",
					captchaType: CaptchaType.pow,
				} as Pick<Session, "sessionId" | "captchaType">);

				// Rule fires AFTER: restrict-to-image now active on this IP.
				const restrictImagePolicy: AccessPolicy = {
					type: AccessPolicyType.Restrict,
					captchaType: CaptchaType.image,
				} as AccessPolicy;

				const result = await captchaManager.isValidRequest({
					clientSettings: {
						account: "account",
						tier: Tier.Free,
						settings: {
							...defaultUserSettings,
							captchaType: CaptchaType.frictionless,
						},
					},
					requestedCaptchaType: CaptchaType.pow,
					env: mockEnv,
					sessionId: "sessionId",
					userAccessPolicy: restrictImagePolicy,
					currentIP: "127.0.0.1",
				});

				// Before the fix this returned INCORRECT_CAPTCHA_TYPE; after,
				// the session's own captchaType wins because it's the
				// authoritative record and the policy will still fire at
				// verify time via other paths.
				expect(result).toEqual({
					valid: true,
					type: CaptchaType.pow,
					sessionId: "sessionId",
				});
			});

			it("still rejects a session whose own captchaType does not match the requested type", async () => {
				// Session's captchaType is image, widget hits /captcha/pow —
				// this is a genuine mismatch (not a policy race) and must
				// still return INCORRECT_CAPTCHA_TYPE.
				(
					db.checkAndRemoveSession as unknown as ReturnType<typeof vi.fn>
				).mockResolvedValue({
					sessionId: "sessionId",
					captchaType: CaptchaType.image,
				} as Pick<Session, "sessionId" | "captchaType">);

				const result = await captchaManager.isValidRequest({
					clientSettings: {
						account: "account",
						tier: Tier.Free,
						settings: {
							...defaultUserSettings,
							captchaType: CaptchaType.frictionless,
						},
					},
					requestedCaptchaType: CaptchaType.pow,
					env: mockEnv,
					sessionId: "sessionId",
					currentIP: "127.0.0.1",
				});

				expect(result.valid).toBe(false);
				expect(result.reason).toBe(ResultReason.INCORRECT_CAPTCHA_TYPE);
			});

			it("enforces policy captchaType on sessionless requests (direct /captcha/{type} with no /frictionless minted session)", async () => {
				// No sessionId, policy pins image, widget asks for pow.
				// Sessionless callers have no minted-in-context session to
				// trust, so policy still wins here — preserves the pre-fix
				// behaviour for the direct-entry case.
				const restrictImagePolicy: AccessPolicy = {
					type: AccessPolicyType.Restrict,
					captchaType: CaptchaType.image,
				} as AccessPolicy;

				const result = await captchaManager.isValidRequest({
					clientSettings: {
						account: "account",
						tier: Tier.Free,
						settings: {
							...defaultUserSettings,
							captchaType: CaptchaType.pow,
						},
					},
					requestedCaptchaType: CaptchaType.pow,
					env: mockEnv,
					userAccessPolicy: restrictImagePolicy,
				});

				expect(result.valid).toBe(false);
				expect(result.reason).toBe(ResultReason.INCORRECT_CAPTCHA_TYPE);
			});

			it("allows sessionless requests when the policy captchaType matches", async () => {
				const restrictImagePolicy: AccessPolicy = {
					type: AccessPolicyType.Restrict,
					captchaType: CaptchaType.image,
				} as AccessPolicy;

				const result = await captchaManager.isValidRequest({
					clientSettings: {
						account: "account",
						tier: Tier.Free,
						settings: {
							...defaultUserSettings,
							captchaType: CaptchaType.image,
						},
					},
					requestedCaptchaType: CaptchaType.image,
					env: mockEnv,
					userAccessPolicy: restrictImagePolicy,
				});

				expect(result.valid).toBe(true);
				expect(result.type).toBe(CaptchaType.image);
			});
		});
	});
	describe("isValidRequest — audio accessibility alternative", () => {
		const settingsWith = (
			audioAccessibilityEnabled: boolean,
			audioFeatureFlag = true,
		): ClientRecord["settings"] => ({
			...defaultUserSettings,
			captchaType: CaptchaType.frictionless,
			audioAccessibilityEnabled,
			captchaTypeFeatureFlags: { audio: audioFeatureFlag },
		});

		const sessionOf = (captchaType: CaptchaType): Session =>
			({ sessionId: "sessionId", captchaType }) as Session;

		it("serves audio against a visual session when the site has the alternative on", async () => {
			vi.mocked(db.checkAndRemoveSession).mockResolvedValue(
				sessionOf(CaptchaType.image),
			);

			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: settingsWith(true),
				},
				requestedCaptchaType: CaptchaType.audio,
				env: mockEnv,
				sessionId: "sessionId",
			});

			expect(result).toEqual({
				valid: true,
				type: CaptchaType.audio,
				sessionId: "sessionId",
			});
		});

		it("serves audio against an icon-order session too", async () => {
			vi.mocked(db.checkAndRemoveSession).mockResolvedValue(
				sessionOf(CaptchaType.iconOrder),
			);

			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: settingsWith(true),
				},
				requestedCaptchaType: CaptchaType.audio,
				env: mockEnv,
				sessionId: "sessionId",
			});

			expect(result.valid).toBe(true);
		});

		it("refuses audio, without spending the session, when the site has the alternative off", async () => {
			vi.mocked(db.checkAndRemoveSession).mockResolvedValue(
				sessionOf(CaptchaType.image),
			);

			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: settingsWith(false),
				},
				requestedCaptchaType: CaptchaType.audio,
				env: mockEnv,
				sessionId: "sessionId",
			});

			expect(result).toEqual({
				valid: false,
				reason: ResultReason.INCORRECT_CAPTCHA_TYPE,
				type: CaptchaType.audio,
			});
			expect(db.checkAndRemoveSession).not.toHaveBeenCalled();
		});

		it("refuses audio, without spending the session, on a site without the audio feature flag", async () => {
			vi.mocked(db.checkAndRemoveSession).mockResolvedValue(
				sessionOf(CaptchaType.image),
			);

			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: settingsWith(true, false),
				},
				requestedCaptchaType: CaptchaType.audio,
				env: mockEnv,
				sessionId: "sessionId",
			});

			expect(result).toEqual({
				valid: false,
				reason: ResultReason.INCORRECT_CAPTCHA_TYPE,
				type: CaptchaType.audio,
			});
			expect(db.checkAndRemoveSession).not.toHaveBeenCalled();
		});

		it("keeps serving the visual types on a site without the audio feature flag", async () => {
			vi.mocked(db.checkAndRemoveSession).mockResolvedValue(
				sessionOf(CaptchaType.image),
			);

			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: settingsWith(true, false),
				},
				requestedCaptchaType: CaptchaType.image,
				env: mockEnv,
				sessionId: "sessionId",
			});

			expect(result.valid).toBe(true);
		});

		it("refuses audio against a PoW session, which offers no alternative", async () => {
			vi.mocked(db.checkAndRemoveSession).mockResolvedValue(
				sessionOf(CaptchaType.pow),
			);

			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: settingsWith(true),
				},
				requestedCaptchaType: CaptchaType.audio,
				env: mockEnv,
				sessionId: "sessionId",
			});

			expect(result.valid).toBe(false);
			expect(result.reason).toBe(ResultReason.INCORRECT_CAPTCHA_TYPE);
		});

		it("does not let the alternative widen any other type mismatch", async () => {
			vi.mocked(db.checkAndRemoveSession).mockResolvedValue(
				sessionOf(CaptchaType.image),
			);

			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: settingsWith(true),
				},
				requestedCaptchaType: CaptchaType.puzzle,
				env: mockEnv,
				sessionId: "sessionId",
			});

			expect(result.valid).toBe(false);
			expect(result.reason).toBe(ResultReason.INCORRECT_CAPTCHA_TYPE);
		});

		it("refuses a sessionless audio request even with the alternative on", async () => {
			const result = await captchaManager.isValidRequest({
				clientSettings: {
					account: "account",
					tier: Tier.Free,
					settings: settingsWith(true),
				},
				requestedCaptchaType: CaptchaType.audio,
				env: mockEnv,
			});

			expect(result).toEqual({
				valid: false,
				reason: ResultReason.INCORRECT_CAPTCHA_TYPE,
				type: CaptchaType.audio,
			});
			expect(db.checkAndRemoveSession).not.toHaveBeenCalled();
		});
	});

	describe("getVerificationResponse", () => {
		it("should return a verification response with a score if the tier is not free", async () => {
			const result = captchaManager.getVerificationResponse({
				verified: true,
				clientRecord: {
					account: "account",
					tier: Tier.Professional,
				} as unknown as ClientRecord,
				translateFn: () => "translated",
				score: 0.5,
			});
			expect(result).toEqual({
				status: "translated",
				siteverifyPolicy: siteverifyPolicyDefault,
				verified: true,
				score: 0.5,
			});
		});
		it("should return a verification response without a score if the tier is free", async () => {
			const result = captchaManager.getVerificationResponse({
				verified: true,
				clientRecord: {
					account: "account",
					tier: Tier.Free,
				} as unknown as ClientRecord,
				translateFn: () => "translated",
				score: 0.5,
			});
			expect(result).toEqual({
				status: "translated",
				siteverifyPolicy: siteverifyPolicyDefault,
				verified: true,
			});
		});
		it("should return a reason when verified is false and the tier is not free", () => {
			const result = captchaManager.getVerificationResponse({
				verified: false,
				clientRecord: {
					account: "account",
					tier: Tier.Professional,
				} as unknown as ClientRecord,
				translateFn: () => "translated",
				score: 0.5,
				reason: "API.TIMESTAMP_TOO_OLD",
			});
			expect(result).toEqual({
				status: "translated",
				siteverifyPolicy: siteverifyPolicyDefault,
				verified: false,
				score: 0.5,
				reason: "API.TIMESTAMP_TOO_OLD",
			});
		});
		it("should not return a reason when verified is false and the tier is free", () => {
			const result = captchaManager.getVerificationResponse({
				verified: false,
				clientRecord: {
					account: "account",
					tier: Tier.Free,
				} as unknown as ClientRecord,
				translateFn: () => "translated",
				reason: "API.TIMESTAMP_TOO_OLD",
			});
			expect(result).toEqual({
				status: "translated",
				siteverifyPolicy: siteverifyPolicyDefault,
				verified: false,
			});
		});
		it("should not return a reason when verified is true", () => {
			const result = captchaManager.getVerificationResponse({
				verified: true,
				clientRecord: {
					account: "account",
					tier: Tier.Professional,
				} as unknown as ClientRecord,
				translateFn: () => "translated",
				score: 0.5,
				reason: "API.TIMESTAMP_TOO_OLD",
			});
			expect(result).toEqual({
				status: "translated",
				siteverifyPolicy: siteverifyPolicyDefault,
				verified: true,
				score: 0.5,
			});
		});
		it("should return the page's hostname only when verified", () => {
			const clientRecord = {
				account: "account",
				tier: Tier.Free,
			} as unknown as ClientRecord;
			const verified = captchaManager.getVerificationResponse({
				verified: true,
				clientRecord,
				translateFn: () => "translated",
				hostname: "shop.example.com",
			});
			const notVerified = captchaManager.getVerificationResponse({
				verified: false,
				clientRecord,
				translateFn: () => "translated",
				hostname: "shop.example.com",
			});
			expect(verified.hostname).toBe("shop.example.com");
			expect(notVerified).not.toHaveProperty("hostname");
		});
		it("should not return a reason when reason is undefined", () => {
			const result = captchaManager.getVerificationResponse({
				verified: false,
				clientRecord: {
					account: "account",
					tier: Tier.Professional,
				} as unknown as ClientRecord,
				translateFn: () => "translated",
				score: 0.5,
			});
			expect(result).toEqual({
				status: "translated",
				siteverifyPolicy: siteverifyPolicyDefault,
				verified: false,
				score: 0.5,
			});
		});
		it("should return the sessionId even on the free tier, which hides the score", () => {
			const result = captchaManager.getVerificationResponse({
				verified: true,
				clientRecord: {
					account: "account",
					tier: Tier.Free,
				} as unknown as ClientRecord,
				translateFn: () => "translated",
				score: 0.5,
				sessionId: "session-abc",
			});
			expect(result).toEqual({
				status: "translated",
				siteverifyPolicy: siteverifyPolicyDefault,
				verified: true,
				sessionId: "session-abc",
			});
		});
		it("returns a score of zero rather than dropping the field", () => {
			// A clean session scores 0, and the old truthiness check omitted
			// the field for exactly those users — so a paying customer saw a
			// score for every suspicious visitor and none for their best
			// ones, which reads as "no score available" rather than "no risk".
			const result = captchaManager.getVerificationResponse({
				verified: true,
				clientRecord: {
					account: "account",
					tier: Tier.Professional,
				} as unknown as ClientRecord,
				translateFn: () => "translated",
				score: 0,
			});
			expect(result).toEqual({
				status: "translated",
				siteverifyPolicy: siteverifyPolicyDefault,
				verified: true,
				score: 0,
			});
		});

		it("omits the score when there is no score to report", () => {
			const result = captchaManager.getVerificationResponse({
				verified: true,
				clientRecord: {
					account: "account",
					tier: Tier.Professional,
				} as unknown as ClientRecord,
				translateFn: () => "translated",
			});
			expect(result).not.toHaveProperty("score");
		});

		it("still hides a zero score from the free tier", () => {
			const result = captchaManager.getVerificationResponse({
				verified: true,
				clientRecord: {
					account: "account",
					tier: Tier.Free,
				} as unknown as ClientRecord,
				translateFn: () => "translated",
				score: 0,
			});
			expect(result).not.toHaveProperty("score");
		});

		it("should omit the sessionId when there isn't one", () => {
			const result = captchaManager.getVerificationResponse({
				verified: true,
				clientRecord: {
					account: "account",
					tier: Tier.Professional,
				} as unknown as ClientRecord,
				translateFn: () => "translated",
				score: 0.5,
			});
			expect(result).not.toHaveProperty("sessionId");
		});

		it("echoes the site's own siteverify policy", () => {
			const result = captchaManager.getVerificationResponse({
				verified: true,
				clientRecord: {
					account: "account",
					tier: Tier.Professional,
					settings: {
						siteverify: {
							onTimeout: SiteverifyTimeoutAction.Reject,
							budgetMs: 3000,
						},
					},
				} as unknown as ClientRecord,
				translateFn: () => "translated",
			});
			expect(result.siteverifyPolicy).toEqual({
				onTimeout: SiteverifyTimeoutAction.Reject,
				budgetMs: 3000,
			});
		});
	});

	describe("canClientSeeScore", () => {
		it("answers with a boolean, not the score or the tier", () => {
			// `score && tier && tier !== Tier.Free` handed back 0 for a clean
			// session and undefined for an absent score, so the name lied
			// about what callers were getting.
			expect(
				typeof CaptchaManager.canClientSeeScore(Tier.Professional, 0),
			).toBe("boolean");
			expect(
				typeof CaptchaManager.canClientSeeScore(Tier.Professional, undefined),
			).toBe("boolean");
		});

		it("shows a zero score to a paying tier", () => {
			expect(CaptchaManager.canClientSeeScore(Tier.Professional, 0)).toBe(true);
		});

		it("withholds the score from the free tier at any value", () => {
			expect(CaptchaManager.canClientSeeScore(Tier.Free, 0)).toBe(false);
			expect(CaptchaManager.canClientSeeScore(Tier.Free, 0.5)).toBe(false);
		});

		it("has nothing to show when no score was computed", () => {
			expect(
				CaptchaManager.canClientSeeScore(Tier.Professional, undefined),
			).toBe(false);
		});
	});

	describe("decodeSubmissionPayloads", () => {
		const bundle = { key: "pk", innerConfig: "cfg" };

		beforeEach(() => {
			vi.spyOn(captchaManager, "resolveBundleBySessionId").mockResolvedValue(
				bundle,
			);
		});

		it("resolves the session bundle once for both payloads", async () => {
			vi.spyOn(captchaManager, "decryptBehavioralData").mockResolvedValue(null);
			vi.spyOn(
				captchaManager,
				"decryptSimdReadingsForAttach",
			).mockResolvedValue(undefined);

			await captchaManager.decodeSubmissionPayloads("session-1", {
				behavioural: "b",
				simd: "s",
			});

			expect(captchaManager.resolveBundleBySessionId).toHaveBeenCalledTimes(1);
		});

		// The regression this exists to prevent: decoding moved to worker
		// threads, so two serialised decodes cost two round trips on the submit
		// path. Both must be in flight at once.
		it("runs the two decodes concurrently", async () => {
			let behaviouralStarted = false;
			let simdStartedWhileBehaviouralInFlight = false;
			let releaseBehavioural: () => void = () => undefined;
			const behaviouralGate = new Promise<void>((resolve) => {
				releaseBehavioural = resolve;
			});

			vi.spyOn(captchaManager, "decryptBehavioralData").mockImplementation(
				async () => {
					behaviouralStarted = true;
					await behaviouralGate;
					return null;
				},
			);
			vi.spyOn(
				captchaManager,
				"decryptSimdReadingsForAttach",
			).mockImplementation(async () => {
				simdStartedWhileBehaviouralInFlight = behaviouralStarted;
				releaseBehavioural();
				return undefined;
			});

			await captchaManager.decodeSubmissionPayloads("session-1", {
				behavioural: "b",
				simd: "s",
			});

			expect(simdStartedWhileBehaviouralInFlight).toBe(true);
		});

		it("returns both decoded payloads", async () => {
			const behaviouralResult = {
				collector1: [{ event: "click" }],
				collector2: [],
				collector3: [],
				deviceCapability: "desktop",
				timestamp: 1000,
			} as BehavioralDataResult;
			vi.spyOn(captchaManager, "decryptBehavioralData").mockResolvedValue(
				behaviouralResult,
			);
			vi.spyOn(
				captchaManager,
				"decryptSimdReadingsForAttach",
			).mockResolvedValue({ ops: [1, 2] } as never);

			const decoded = await captchaManager.decodeSubmissionPayloads("s1", {
				behavioural: "b",
				simd: "s",
			});

			expect(decoded.behavioural).toEqual(behaviouralResult);
			expect(decoded.simd).toEqual({ ops: [1, 2] });
		});

		it("keeps one payload when the other decode throws", async () => {
			vi.spyOn(captchaManager, "decryptBehavioralData").mockRejectedValue(
				new Error("decoder blew up"),
			);
			vi.spyOn(
				captchaManager,
				"decryptSimdReadingsForAttach",
			).mockResolvedValue({ ops: [1] } as never);

			const decoded = await captchaManager.decodeSubmissionPayloads("s1", {
				behavioural: "b",
				simd: "s",
			});

			expect(decoded.behavioural).toBeUndefined();
			expect(decoded.simd).toEqual({ ops: [1] });
		});

		const behaviourWith = (l?: Record<string, unknown>): BehavioralDataResult =>
			({
				collector1: [],
				collector2: [],
				collector3: [],
				deviceCapability: "desktop",
				timestamp: 1000,
				...(l && { l }),
			}) as BehavioralDataResult;

		const mergeSubmit = () =>
			db.mergeSessionSubmitDetectorData as unknown as ReturnType<typeof vi.fn>;

		it("stores the detector data a behaviour payload carried", async () => {
			vi.spyOn(captchaManager, "decryptBehavioralData").mockResolvedValue(
				behaviourWith({ b: { second: ["y"] } }),
			);

			await captchaManager.decodeSubmissionPayloads("s1", { behavioural: "b" });

			expect(mergeSubmit()).toHaveBeenCalledWith("s1", {
				b: { second: ["y"] },
			});
		});

		it("stores nothing when the behaviour payload carried none", async () => {
			vi.spyOn(captchaManager, "decryptBehavioralData").mockResolvedValue(
				behaviourWith(),
			);

			await captchaManager.decodeSubmissionPayloads("s1", { behavioural: "b" });

			expect(mergeSubmit()).not.toHaveBeenCalled();
		});

		it("still returns the payloads when storing the detector data fails", async () => {
			vi.spyOn(captchaManager, "decryptBehavioralData").mockResolvedValue(
				behaviourWith({ b: { second: ["y"] } }),
			);
			mergeSubmit().mockRejectedValue(new Error("mongo down"));

			const decoded = await captchaManager.decodeSubmissionPayloads("s1", {
				behavioural: "b",
			});

			expect(decoded.behavioural).toBeDefined();
		});

		it("does not resolve a bundle when there is nothing to decode", async () => {
			const decoded = await captchaManager.decodeSubmissionPayloads("s1", {});
			expect(decoded).toEqual({});
			expect(captchaManager.resolveBundleBySessionId).not.toHaveBeenCalled();
		});

		it("yields nothing when the bundle lookup throws", async () => {
			vi.spyOn(captchaManager, "resolveBundleBySessionId").mockRejectedValue(
				new Error("redis down"),
			);
			await expect(
				captchaManager.decodeSubmissionPayloads("s1", { behavioural: "b" }),
			).resolves.toEqual({});
		});
	});

	describe("decryptBehavioralData", () => {
		// biome-ignore lint/suspicious/noExplicitAny: tests
		let decryptFn: any;

		beforeEach(async () => {
			const mod = await import("../../../tasks/detection/decoderPool.js");
			decryptFn = mod.decode;
			vi.mocked(decryptFn).mockReset();
		});

		it("should return null when no bundle is provided", async () => {
			const result = await captchaManager.decryptBehavioralData(
				"encryptedData",
				undefined,
			);
			expect(result).toBeNull();
			expect(decryptFn).not.toHaveBeenCalled();
		});

		it("should decrypt with the bundle's key + inner config", async () => {
			const mockResult: BehavioralDataResult = {
				collector1: [{ event: "click" }],
				collector2: [],
				collector3: [],
				deviceCapability: "desktop",
				timestamp: 1000,
			};
			vi.mocked(decryptFn).mockResolvedValue(mockResult);

			const result = await captchaManager.decryptBehavioralData(
				"encryptedData",
				{
					key: "pk",
					innerConfig: "cfg",
				},
			);
			expect(result).toEqual(mockResult);
			expect(decryptFn).toHaveBeenCalledTimes(1);
			expect(decryptFn).toHaveBeenCalledWith("behaviour", [
				"encryptedData",
				"pk",
				"cfg",
			]);
		});

		it("should return null when the bundle fails to decrypt", async () => {
			vi.mocked(decryptFn).mockRejectedValue(new Error("decrypt failed"));

			const result = await captchaManager.decryptBehavioralData(
				"encryptedData",
				{
					key: "pk",
					innerConfig: "cfg",
				},
			);
			expect(result).toBeNull();
			expect(decryptFn).toHaveBeenCalledTimes(1);
		});
	});

	describe("checkForHardBlock", () => {
		const compositeIp = { lower: 2130706433n, type: IpAddressType.v4 }; // 127.0.0.1
		const mockHeaders = { "user-agent": "test-agent" };
		// biome-ignore lint/suspicious/noExplicitAny: tests
		const mockChallengeRecord: any = {
			sessionId: undefined,
			ipAddress: compositeIp,
			ja4: "test-ja4",
			dappAccount: "dappAccount",
		};

		beforeEach(() => {
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db as any).getSessionRecordBySessionId = vi.fn().mockResolvedValue(null);
		});

		it("should return undefined when there are no matching policies", async () => {
			vi.spyOn(
				captchaManager,
				"getPrioritisedAccessPolicies",
			).mockResolvedValue([]);

			const result = await captchaManager.checkForHardBlock({
				userAccessRulesStorage: {} as AccessRulesStorage,
				challengeRecord: mockChallengeRecord,
				userAccount: "userAccount",
				headers: mockHeaders,
			});
			expect(result).toBeUndefined();
		});

		it("should return undefined for a Block policy that has a captchaType (captcha-type selector, not hard block)", async () => {
			const blockWithCaptchaType: AccessPolicy = {
				type: AccessPolicyType.Block,
				captchaType: CaptchaType.image,
			};
			vi.spyOn(
				captchaManager,
				"getPrioritisedAccessPolicies",
			).mockResolvedValue([blockWithCaptchaType]);

			const result = await captchaManager.checkForHardBlock({
				userAccessRulesStorage: {} as AccessRulesStorage,
				challengeRecord: mockChallengeRecord,
				userAccount: "userAccount",
				headers: mockHeaders,
			});
			expect(result).toBeUndefined();
		});

		it("should return the policy for a Block policy without a captchaType (hard block)", async () => {
			const hardBlockPolicy: AccessPolicy = {
				type: AccessPolicyType.Block,
				description: "hard block",
			};
			vi.spyOn(
				captchaManager,
				"getPrioritisedAccessPolicies",
			).mockResolvedValue([hardBlockPolicy]);

			const result = await captchaManager.checkForHardBlock({
				userAccessRulesStorage: {} as AccessRulesStorage,
				challengeRecord: mockChallengeRecord,
				userAccount: "userAccount",
				headers: mockHeaders,
			});
			expect(result).toEqual(hardBlockPolicy);
		});

		it("should return undefined for a Restrict policy without captchaType (not a Block policy)", async () => {
			const restrictPolicy: AccessPolicy = {
				type: AccessPolicyType.Restrict,
			};
			vi.spyOn(
				captchaManager,
				"getPrioritisedAccessPolicies",
			).mockResolvedValue([restrictPolicy]);

			const result = await captchaManager.checkForHardBlock({
				userAccessRulesStorage: {} as AccessRulesStorage,
				challengeRecord: mockChallengeRecord,
				userAccount: "userAccount",
				headers: mockHeaders,
			});
			expect(result).toBeUndefined();
		});

		// Block + captchaType USED to mean "captcha-type selector, not a
		// hard block" (the previous test). deferToVerify=true on the same
		// rule flips it back to a hard block: the policy explicitly opted
		// out of request-time enforcement and asked to be matched here
		// instead. Without this, deferToVerify Block rules become
		// invisible — middleware skips them (correct) and verify also
		// skips them (the bug we'd be testing for).
		it("should return the policy for a Block policy with deferToVerify=true AND captchaType (verify-time hard block)", async () => {
			const deferBlock: AccessPolicy = {
				type: AccessPolicyType.Block,
				captchaType: CaptchaType.image,
				deferToVerify: true,
			};
			vi.spyOn(
				captchaManager,
				"getPrioritisedAccessPolicies",
			).mockResolvedValue([deferBlock]);

			const result = await captchaManager.checkForHardBlock({
				userAccessRulesStorage: {} as AccessRulesStorage,
				challengeRecord: mockChallengeRecord,
				userAccount: "userAccount",
				headers: mockHeaders,
			});
			expect(result).toEqual(deferBlock);
		});

		// deferToVerify=true with no captchaType still resolves to a hard
		// block — it's a hard block by either gate of the OR (no
		// captchaType OR deferToVerify). This guards against a future
		// refactor that makes the two gates mutually exclusive instead
		// of redundant-on-overlap.
		it("should return the policy for a Block policy with deferToVerify=true AND no captchaType", async () => {
			const deferBlockNoType: AccessPolicy = {
				type: AccessPolicyType.Block,
				deferToVerify: true,
			};
			vi.spyOn(
				captchaManager,
				"getPrioritisedAccessPolicies",
			).mockResolvedValue([deferBlockNoType]);

			const result = await captchaManager.checkForHardBlock({
				userAccessRulesStorage: {} as AccessRulesStorage,
				challengeRecord: mockChallengeRecord,
				userAccount: "userAccount",
				headers: mockHeaders,
			});
			expect(result).toEqual(deferBlockNoType);
		});

		// Restrict + deferToVerify: the frictionless flow serves the
		// rule's captchaType (image / N rounds) as normal — imposing the
		// compute burden — and verify hard-blocks regardless of solve
		// outcome. Used by PROXY_POOL_TLS_NARROW to force a solving farm
		// to burn N image rounds per session while still failing verify.
		// Bots solve at 100%, so correctness gating doesn't stop them —
		// wasting their compute does.
		it("should return the policy for Restrict + deferToVerify=true (verify-time hard block after serving captcha)", async () => {
			const restrictDefer: AccessPolicy = {
				type: AccessPolicyType.Restrict,
				captchaType: CaptchaType.image,
				solvedImagesCount: 8,
				deferToVerify: true,
			};
			vi.spyOn(
				captchaManager,
				"getPrioritisedAccessPolicies",
			).mockResolvedValue([restrictDefer]);

			const result = await captchaManager.checkForHardBlock({
				userAccessRulesStorage: {} as AccessRulesStorage,
				challengeRecord: mockChallengeRecord,
				userAccount: "userAccount",
				headers: mockHeaders,
			});
			expect(result).toEqual(restrictDefer);
		});

		// Restrict rules WITHOUT deferToVerify are pure routing rules —
		// they pick which challenge type to serve, not whether to reject.
		// The hard-block matcher must NOT return them, or every
		// image-throttled user would be denied outright.
		it("should return undefined for Restrict without deferToVerify (routing rules are not hard blocks)", async () => {
			const restrictRoute: AccessPolicy = {
				type: AccessPolicyType.Restrict,
				captchaType: CaptchaType.image,
				solvedImagesCount: 4,
			};
			vi.spyOn(
				captchaManager,
				"getPrioritisedAccessPolicies",
			).mockResolvedValue([restrictRoute]);

			const result = await captchaManager.checkForHardBlock({
				userAccessRulesStorage: {} as AccessRulesStorage,
				challengeRecord: mockChallengeRecord,
				userAccount: "userAccount",
				headers: mockHeaders,
			});
			expect(result).toBeUndefined();
		});
	});

	// Verify-time traffic-filter enforcement. Callers (powTasks /
	// imgCaptchaTasks / puzzleTasks) branch on `isBlocked` to mark the
	// submission verified:false and stamp the reason on the record —
	// blocked interactions still bill because the widget produced them.
	// Request-time no longer blocks on any category (see
	// `applyTrafficFilterAtRequestTime` and its unit tests), so verify-time
	// is the sole enforcement point for `action: block` categories.
	describe("resolveTrafficFilterCheck (verify-time enforcement)", () => {
		const ipInfoResponse = (
			overrides: Partial<{
				isVPN: boolean;
				isDatacenter: boolean;
				isAbuser: boolean;
				abuserScore: number;
				companyAbuserScore: number;
				reputationScore: number;
				providerType: "isp" | "hosting" | undefined;
				datacenterName: string | undefined;
				providerName: string | undefined;
				asnOrganization: string | undefined;
			}> = {},
		) => ({
			ip: "1.2.3.4",
			isValid: true as const,
			isVPN: false,
			isProxy: false,
			isTor: false,
			isDatacenter: false,
			isAbuser: false,
			isMobile: false,
			isSatellite: false,
			isCrawler: false,
			...overrides,
		});

		it("blocks a datacenter IP at verify time when the site configures datacenter:{action:block}", async () => {
			const check = await captchaManager.resolveTrafficFilterCheck({
				trafficFilter: { datacenter: { action: TrafficFilterAction.Block } },
				currentIpInfo: ipInfoResponse({
					isDatacenter: true,
					providerType: "hosting",
				}),
			});
			expect(check.isBlocked).toBe(true);
			if (check.isBlocked) {
				expect(check.reason).toBe(ResultReason.DATACENTER_BLOCKED);
			}
		});

		it("does NOT block at verify time when the operator configured datacenter:{action:challenge} — challenge is a request-time concern", async () => {
			// This is the mirror of the request-time behaviour: challenge
			// overrides only affect the captcha-type / difficulty at
			// request-time; at verify-time they don't produce a block, so
			// the interaction succeeds and is billed as normal.
			const check = await captchaManager.resolveTrafficFilterCheck({
				trafficFilter: {
					datacenter: {
						action: TrafficFilterAction.Challenge,
						captchaType: CaptchaType.image,
					},
				},
				currentIpInfo: ipInfoResponse({
					isDatacenter: true,
					providerType: "hosting",
				}),
			});
			expect(check.isBlocked).toBe(false);
		});

		it("applies the abuser default at verify time even when the operator did not configure it (protects unconfigured sites)", async () => {
			// Mirror of the "does NOT apply abuser default at request time"
			// invariant in trafficFilterRequestTime.unit.test.ts — the
			// asymmetry is deliberate. At verify-time we default the
			// abuser block; at request-time we defer to the operator.
			const check = await captchaManager.resolveTrafficFilterCheck({
				trafficFilter: {},
				currentIpInfo: ipInfoResponse({ reputationScore: 0.99 }),
			});
			expect(check.isBlocked).toBe(true);
			if (check.isBlocked) {
				expect(check.reason).toBe(ResultReason.ABUSER_BLOCKED);
			}
		});

		it("does not apply the abuser default below the default reputation threshold, whatever the abuser scores", async () => {
			const check = await captchaManager.resolveTrafficFilterCheck({
				trafficFilter: {},
				currentIpInfo: ipInfoResponse({
					reputationScore: 0.97,
					isAbuser: true,
					abuserScore: 0.9,
					companyAbuserScore: 0.9,
				}),
			});
			expect(check.isBlocked).toBe(false);
		});

		it("passes when no category is active and the abuser default doesn't match (clean IP)", async () => {
			const check = await captchaManager.resolveTrafficFilterCheck({
				trafficFilter: {},
				currentIpInfo: ipInfoResponse(),
			});
			expect(check.isBlocked).toBe(false);
		});

		it("falls back to the record's ip info when the site sent no current ip", async () => {
			const check = await captchaManager.resolveTrafficFilterCheck({
				recordIpInfo: ipInfoResponse({
					isDatacenter: true,
					providerType: "hosting",
				}),
				trafficFilter: { datacenter: { action: TrafficFilterAction.Block } },
			});
			expect(check.isBlocked).toBe(true);
		});

		it("filters on the current ip info over the record's", async () => {
			const check = await captchaManager.resolveTrafficFilterCheck({
				recordIpInfo: ipInfoResponse({
					isDatacenter: true,
					providerType: "hosting",
				}),
				trafficFilter: { datacenter: { action: TrafficFilterAction.Block } },
				currentIpInfo: ipInfoResponse(),
			});
			expect(check.isBlocked).toBe(false);
		});
	});

	// Every one of these branches leaves the frictionless decrypt with no keys
	// and fails closed to a challenge, so the cause has to be distinguishable
	// from the logs alone.
	describe("resolveBundleByDetectorSession", () => {
		type LogPayload = { msg: string; data?: { cause?: string } };
		const causeOf = (): string | undefined => {
			const calls = (logger.info as ReturnType<typeof vi.fn>).mock
				.calls as unknown as Array<[() => LogPayload]>;
			for (const [build] of calls) {
				const payload = build();
				if (payload.msg === "Detector bundle not resolved") {
					return payload.data?.cause;
				}
			}
			return undefined;
		};

		const REQUEST_IP = "203.0.113.7";

		const bindings = new Map<string, DetectorBundleBinding>();
		const consumeFromBindings = async (
			detectorSessionId: string,
		): Promise<DetectorBundleBinding | null> => {
			const binding = bindings.get(detectorSessionId) ?? null;
			bindings.delete(detectorSessionId);
			return binding;
		};
		const bind = (binding: DetectorBundleBinding): void => {
			bindings.set("detector-1", binding);
		};
		const consume = (): ReturnType<typeof vi.fn> =>
			mockWriteQueue.consumeDetectorBundle as ReturnType<typeof vi.fn>;

		beforeEach(() => {
			bindings.clear();
			consume().mockImplementation(consumeFromBindings);
			vi.spyOn(captchaManager, "resolveBundleById").mockReturnValue({
				key: "private-key",
				innerConfig: "inner-config",
			});
		});

		const resolved = {
			key: "private-key",
			innerConfig: "inner-config",
			bundleId: "bundle-1",
		};

		it("reports noDetectorSession when the caller sent no detector session", async () => {
			const result = await captchaManager.resolveBundleByDetectorSession(
				undefined,
				REQUEST_IP,
			);
			expect(result).toBeUndefined();
			expect(causeOf()).toBe("noDetectorSession");
		});

		it("reports noBinding when the Redis binding is absent or expired", async () => {
			const result = await captchaManager.resolveBundleByDetectorSession(
				"detector-1",
				REQUEST_IP,
			);
			expect(result).toBeUndefined();
			expect(causeOf()).toBe("noBinding");
		});

		it("reports bundleNotInPool when the binding names a bundle this provider lacks", async () => {
			bind({ bundleId: "bundle-1", ip: REQUEST_IP });
			vi.spyOn(captchaManager, "resolveBundleById").mockReturnValue(undefined);
			const result = await captchaManager.resolveBundleByDetectorSession(
				"detector-1",
				REQUEST_IP,
			);
			expect(result).toBeUndefined();
			expect(causeOf()).toBe("bundleNotInPool");
		});

		it("resolves the bundle for the address it was assigned to and logs nothing", async () => {
			bind({ bundleId: "bundle-1", ip: REQUEST_IP });
			const result = await captchaManager.resolveBundleByDetectorSession(
				"detector-1",
				REQUEST_IP,
			);
			expect(result).toEqual(resolved);
			expect(causeOf()).toBeUndefined();
		});

		it.each([
			["another host in the same IPv4 /24", "203.0.113.7", "203.0.113.250"],
			[
				"another address in the same IPv6 /64",
				"2001:db8:1:2::1",
				"2001:db8:1:2:abcd:ef01:2345:6789",
			],
			[
				"the IPv4-mapped form of the same address",
				"203.0.113.7",
				"::ffff:203.0.113.7",
			],
			[
				"the plain form of a mapped address",
				"::ffff:203.0.113.7",
				"203.0.113.9",
			],
		])(
			"accepts %s",
			async (_label: string, assignedIp: string, requestIp: string) => {
				bind({ bundleId: "bundle-1", ip: assignedIp });
				const result = await captchaManager.resolveBundleByDetectorSession(
					"detector-1",
					requestIp,
				);
				expect(result).toEqual(resolved);
			},
		);

		it.each([
			["a different IPv4 /24", "203.0.113.7", "198.51.100.7"],
			["a different IPv6 /64", "2001:db8:1:2::1", "2001:db8:1:3::1"],
			["the other address family", "2001:db8:1:2::1", "203.0.113.7"],
		])(
			"fails closed as ipMismatch from %s",
			async (_label: string, assignedIp: string, requestIp: string) => {
				bind({ bundleId: "bundle-1", ip: assignedIp });
				const result = await captchaManager.resolveBundleByDetectorSession(
					"detector-1",
					requestIp,
				);
				expect(result).toBeUndefined();
				expect(causeOf()).toBe("ipMismatch");
			},
		);

		it("accepts a binding written before the address was recorded", async () => {
			bind({ bundleId: "bundle-1" });
			const result = await captchaManager.resolveBundleByDetectorSession(
				"detector-1",
				"198.51.100.7",
			);
			expect(result).toEqual(resolved);
		});

		it("consumes the binding once however many parts of the request ask", async () => {
			bind({ bundleId: "bundle-1", ip: REQUEST_IP });
			const [first, second] = await Promise.all([
				captchaManager.resolveBundleByDetectorSession("detector-1", REQUEST_IP),
				captchaManager.resolveBundleByDetectorSession("detector-1", REQUEST_IP),
			]);
			const third = await captchaManager.resolveBundleByDetectorSession(
				"detector-1",
				REQUEST_IP,
			);
			expect(first).toEqual(resolved);
			expect(second).toEqual(resolved);
			expect(third).toEqual(resolved);
			expect(consume()).toHaveBeenCalledTimes(1);
		});

		it("does not resolve the same detector session for a second request", async () => {
			bind({ bundleId: "bundle-1", ip: REQUEST_IP });
			const nextRequest = new CaptchaManager({
				db,
				pair,
				config: mockEnv.config,
				logger,
				writeQueue: mockWriteQueue,
			});
			vi.spyOn(nextRequest, "resolveBundleById").mockReturnValue({
				key: "private-key",
				innerConfig: "inner-config",
			});

			expect(
				await captchaManager.resolveBundleByDetectorSession(
					"detector-1",
					REQUEST_IP,
				),
			).toEqual(resolved);
			expect(
				await nextRequest.resolveBundleByDetectorSession(
					"detector-1",
					REQUEST_IP,
				),
			).toBeUndefined();
			expect(causeOf()).toBe("noBinding");
		});
	});
});
