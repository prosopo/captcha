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

import { stringToHex, u8aToHex } from "@polkadot/util";
import type { IIpInfoService } from "@prosopo/ipinfo";
import {
	CaptchaStatus,
	CaptchaType,
	type ClientMetaData,
	type CounterSpec,
	DecisionMachineDecision,
	FrictionlessReason,
	type InputBatch,
	type KeyringPair,
	POW_SEPARATOR,
	type PoWChallengeId,
	type PuzzleCaptchaStored,
	type PuzzleEvent,
	type RequestHeaders,
	ResultReason,
	type Session,
	WebRtcClientStatus,
	WebRtcOutcome,
	type WebRtcSignal,
	encodeCounterKey,
} from "@prosopo/types";
import type {
	IProviderDatabase,
	PuzzleCaptchaRecord,
} from "@prosopo/types-database";
import type { ProviderEnvironment } from "@prosopo/types-env";
import type { AccessRulesStorage } from "@prosopo/user-access-policy";
import {
	embedData,
	getIPAddress,
	puzzleDistance,
	verifyRecency,
} from "@prosopo/util";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getCompositeIpAddress } from "../../../../compositeIpAddress.js";
import type { DecisionMachineRunner } from "../../../../tasks/decisionMachine/decisionMachineRunner.js";
import { checkPowSignature } from "../../../../tasks/powCaptcha/powTasksUtils.js";
import { PuzzleCaptchaManager } from "../../../../tasks/puzzleCaptcha/puzzleTasks.js";
import { validatePuzzleSolution } from "../../../../tasks/puzzleCaptcha/puzzleTasksUtils.js";
import {
	type CounterIncrement,
	UsageCounters,
} from "../../../../util/usageCounters.js";

const WEBRTC_MISMATCH: WebRtcSignal = {
	outcome: WebRtcOutcome.mismatch,
	clientStatus: WebRtcClientStatus.gathered,
	gatherMs: 120,
	srflxCount: 1,
	hostMdnsCount: 1,
	hostRawCount: 0,
	requestIpSeen: false,
	leaked: { asnNumber: 5089, countryCode: "GB", isProxy: false },
};

type DecideFn = DecisionMachineRunner["decide"];

// Counters held in memory, with writes applied at once so a test can submit
// in sequence and read its own misses back.
class InMemoryUsageCounters extends UsageCounters {
	readonly counts = new Map<string, number>();
	available = true;

	constructor() {
		super(
			{ isReady: () => false } as unknown as ConstructorParameters<
				typeof UsageCounters
			>[0],
			{
				warn: vi.fn(),
				error: vi.fn(),
			} as unknown as ConstructorParameters<typeof UsageCounters>[1],
		);
	}

	override async incr(
		dappAccount: string,
		spec: CounterSpec,
		value: string,
	): Promise<number | null> {
		const key = encodeCounterKey(dappAccount, spec, value);
		const next = (this.counts.get(key) ?? 0) + 1;
		this.counts.set(key, next);
		return next;
	}

	override incrManyAsync(
		dappAccount: string,
		increments: CounterIncrement[],
	): void {
		for (const { spec, value } of increments) {
			const key = encodeCounterKey(dappAccount, spec, value);
			this.counts.set(key, (this.counts.get(key) ?? 0) + 1);
		}
	}

	override async batchGet(
		dappAccount: string,
		reads: CounterIncrement[],
	): Promise<Record<string, number> | null> {
		if (!this.available) {
			return null;
		}
		const out: Record<string, number> = {};
		for (const { spec, value } of reads) {
			const key = encodeCounterKey(dappAccount, spec, value);
			out[key] = this.counts.get(key) ?? 0;
		}
		return out;
	}
}

const BOARD = { x: 100, y: 50, w: 300, h: 200 };

// A page that sent an earlier batch up to t=900, then dragged the piece of
// `cid` from (30, 60), holding it 5px in from its corner.
const batchWithPuzzle = (cid: string): InputBatch => ({
	v: 2,
	from: 900,
	movements: [
		{ x: 10, y: 10, t: 500, dx: [1], dy: [1], dt: [10], pk: 0, sr: 0 },
		{
			x: 135,
			y: 115,
			t: 1100,
			dx: [10, 10],
			dy: [0, 0],
			dt: [50, 50],
			pk: 0,
			sr: 0,
		},
	],
	events: [],
	marks: [
		{ t: 1000, cid, e: "open", ck: "puzzle", rect: BOARD, board: [300, 200] },
		{ t: 1100, cid, e: "grab", rect: BOARD, piece: [30, 60], offset: [5, 5] },
		{ t: 1250, cid, e: "release", piece: [50, 60] },
		{ t: 1300, cid, e: "submit" },
	],
});

const rounded = (events: PuzzleEvent[] | undefined): PuzzleEvent[] =>
	(events ?? []).map(({ x, y, t }) => ({
		x: Math.round(x),
		y: Math.round(y),
		t,
	}));

const PUZZLE_TRAIL_IN_BATCH: PuzzleEvent[] = [
	{ x: 40, y: 60, t: 1150 },
	{ x: 50, y: 60, t: 1200 },
];

// PuzzleCaptchaRecord = mongoose.Document & PuzzleCaptchaStored. The tests
// only care about a small subset of the stored fields; this helper widens
// a partial fixture to the full record type without sprinkling casts at
// every mock call site.
const asPuzzleRecord = (
	partial: Partial<PuzzleCaptchaStored>,
): PuzzleCaptchaRecord => {
	// Ensure `submittedAtTimestamp` is set on every mocked record (defaults
	// to "now"). The verify path's submit→verify recency check reads this
	// field directly off the record; undefined would resolve to +Infinity
	// and disapprove every test by default. Tests that need recency to
	// fail set submittedAtTimestamp explicitly to a stale value.
	const withDefaults: Partial<PuzzleCaptchaStored> = {
		submittedAtTimestamp: new Date(),
		...partial,
	};
	return withDefaults as unknown as PuzzleCaptchaRecord;
};

vi.mock("@polkadot/util", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@polkadot/util")>();
	return {
		...actual,
		u8aToHex: vi.fn(),
		stringToHex: vi.fn(),
	};
});

vi.mock("@prosopo/util", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@prosopo/util")>();
	return {
		...actual,
		verifyRecency: vi.fn(),
	};
});

vi.mock("../../../../tasks/powCaptcha/powTasksUtils.js", () => ({
	checkPowSignature: vi.fn(),
}));

vi.mock(
	"../../../../tasks/puzzleCaptcha/puzzleTasksUtils.js",
	async (importOriginal) => {
		const actual =
			await importOriginal<
				typeof import("../../../../tasks/puzzleCaptcha/puzzleTasksUtils.js")
			>();
		return {
			...actual,
			validatePuzzleSolution: vi.fn(),
		};
	},
);

describe("PuzzleCaptchaManager", () => {
	let db: IProviderDatabase;
	let pair: KeyringPair;
	let puzzleCaptchaManager: PuzzleCaptchaManager;
	let mockEnv: ProviderEnvironment;
	let originalDecide: DecideFn | undefined;

	// The decisionMachineRunner is a private field on PuzzleCaptchaManager;
	// the cast lets the test stub it without making it public on the class.
	const decisionMachineHandle = () =>
		puzzleCaptchaManager as unknown as {
			decisionMachineRunner: { decide: DecideFn };
		};

	const mockDecisionMachine = (mockFn: DecideFn) => {
		originalDecide = decisionMachineHandle().decisionMachineRunner.decide;
		decisionMachineHandle().decisionMachineRunner.decide = mockFn;
	};

	const restoreDecisionMachine = () => {
		if (originalDecide) {
			decisionMachineHandle().decisionMachineRunner.decide = originalDecide;
			originalDecide = undefined;
		}
	};

	beforeEach(() => {
		db = {
			storePuzzleCaptchaRecord: vi.fn(),
			getPuzzleCaptchaRecordByChallenge: vi.fn(),
			updatePuzzleCaptchaRecord: vi.fn(),
			markPuzzleCaptchaRecordChecked: vi.fn().mockResolvedValue(true),
			claimPuzzleCaptchaSubmission: vi.fn().mockResolvedValue(true),
			updatePuzzleCaptchaRecordResult: vi.fn(),
			getClientRecord: vi.fn(),
			getSessionRecordBySessionId: vi.fn(),
			updateSessionRecord: vi.fn(),
			getSpamEmailDomain: vi.fn(),
			countCommitmentsByNormalisedEmail: vi.fn(),
		} as unknown as IProviderDatabase;

		pair = {
			sign: vi.fn().mockReturnValue(new Uint8Array()),
			address: "testAddress",
		} as unknown as KeyringPair;

		mockEnv = {
			ipInfoService: {
				lookup: vi.fn(),
			},
			config: {},
		} as unknown as ProviderEnvironment;

		puzzleCaptchaManager = new PuzzleCaptchaManager({
			db,
			pair,
			config: mockEnv.config,
		});

		vi.clearAllMocks();
		vi.mocked(u8aToHex).mockReturnValue("0xsigned");
		vi.mocked(stringToHex).mockImplementation((s) => `0xhex:${s}`);
	});

	afterEach(() => {
		restoreDecisionMachine();
	});

	describe("getPuzzleCaptchaChallenge", () => {
		it("returns a challenge with target/origin coordinates within bounds", async () => {
			const result = await puzzleCaptchaManager.getPuzzleCaptchaChallenge(
				"userAccount",
				"dappAccount",
				"origin",
			);

			// challenge format: timestamp___userAccount___dappAccount___nonce
			expect(result.challenge).toMatch(
				/^[0-9]+___userAccount___dappAccount___[0-9]+$/,
			);
			expect(result.targetX).toBeGreaterThanOrEqual(150);
			expect(result.targetX).toBeLessThanOrEqual(280);
			expect(result.targetY).toBeGreaterThanOrEqual(30);
			expect(result.targetY).toBeLessThanOrEqual(170);
			expect(result.originX).toBeGreaterThanOrEqual(20);
			expect(result.originX).toBeLessThanOrEqual(130);
			expect(result.originY).toBeGreaterThanOrEqual(30);
			expect(result.originY).toBeLessThanOrEqual(170);
			expect(result.providerSignature).toBe("0xsigned");
			expect(pair.sign).toHaveBeenCalled();
		});

		it("falls back to the default tolerance when none is provided", async () => {
			const result = await puzzleCaptchaManager.getPuzzleCaptchaChallenge(
				"u",
				"d",
				"origin",
			);
			expect(result.tolerance).toBe(15);
		});

		it("honors a custom tolerance", async () => {
			const result = await puzzleCaptchaManager.getPuzzleCaptchaChallenge(
				"u",
				"d",
				"origin",
				42,
			);
			expect(result.tolerance).toBe(42);
		});
	});

	describe("verifyPuzzleCaptchaSolution", () => {
		const buildArgs = () => {
			const timestamp = 123456789;
			const userAccount = "user";
			const dappAccount = "dapp";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}${POW_SEPARATOR}1`;
			return {
				timestamp,
				userAccount,
				dappAccount,
				challenge,
				providerSignature: "0xprov",
				userSignature: "0xuser",
				ipAddress: getIPAddress("1.1.1.1"),
				headers: { a: "1", b: "2", c: "3" } as RequestHeaders,
			};
		};

		it("returns false when no challenge record exists", async () => {
			const a = buildArgs();

			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(null);

			const result = await puzzleCaptchaManager.verifyPuzzleCaptchaSolution({
				challenge: a.challenge,
				providerChallengeSignature: a.providerSignature,
				finalX: 100,
				finalY: 100,
				puzzleEvents: [],
				timeout: 1000,
				userTimestampSignature: a.userSignature,
				ipAddress: a.ipAddress,
			});

			expect(result).toEqual({ verified: false });
			expect(db.updatePuzzleCaptchaRecordResult).not.toHaveBeenCalled();
		});

		it.each(["12abc", "", "-1", "1.5"])(
			"rejects a challenge whose timestamp is %j instead of verifying against NaN",
			async (timestamp) => {
				const a = buildArgs();
				const challenge =
					`${timestamp}${POW_SEPARATOR}${a.userAccount}${POW_SEPARATOR}${a.dappAccount}${POW_SEPARATOR}1` as PoWChallengeId;

				await expect(
					puzzleCaptchaManager.verifyPuzzleCaptchaSolution({
						challenge,
						providerChallengeSignature: a.providerSignature,
						finalX: 100,
						finalY: 100,
						puzzleEvents: [],
						timeout: 1000,
						userTimestampSignature: a.userSignature,
						ipAddress: a.ipAddress,
					}),
				).rejects.toMatchObject({
					code: "INVALID_TIMESTAMP",
					errorSite: "PROV-97",
				});
				expect(db.getPuzzleCaptchaRecordByChallenge).not.toHaveBeenCalled();
			},
		);

		it("refuses re-submission of an already-submitted challenge (replay guard)", async () => {
			const a = buildArgs();
			const challengeRecord: Partial<PuzzleCaptchaStored> = {
				challenge: a.challenge,
				dappAccount: a.dappAccount,
				userAccount: a.userAccount,
				targetX: 100,
				targetY: 100,
				tolerance: 15,
				ipAddress: getCompositeIpAddress(a.ipAddress),
				result: { status: CaptchaStatus.disapproved },
				userSubmitted: true,
			};
			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
				asPuzzleRecord(challengeRecord),
			);
			vi.mocked(db.claimPuzzleCaptchaSubmission).mockResolvedValue(false);

			const result = await puzzleCaptchaManager.verifyPuzzleCaptchaSolution({
				challenge: a.challenge,
				providerChallengeSignature: a.providerSignature,
				finalX: 100,
				finalY: 100,
				puzzleEvents: [],
				timeout: 1000,
				userTimestampSignature: a.userSignature,
				ipAddress: a.ipAddress,
			});

			expect(result).toEqual({ verified: false });
			expect(validatePuzzleSolution).not.toHaveBeenCalled();
			expect(db.updatePuzzleCaptchaRecordResult).not.toHaveBeenCalled();
		});

		it("grades nothing when a concurrent submission has already claimed an unsubmitted record", async () => {
			const a = buildArgs();
			const challengeRecord: Partial<PuzzleCaptchaStored> = {
				challenge: a.challenge,
				dappAccount: a.dappAccount,
				userAccount: a.userAccount,
				targetX: 100,
				targetY: 100,
				tolerance: 15,
				ipAddress: getCompositeIpAddress(a.ipAddress),
				result: { status: CaptchaStatus.pending },
				userSubmitted: false,
			};
			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
				asPuzzleRecord(challengeRecord),
			);
			vi.mocked(db.claimPuzzleCaptchaSubmission).mockResolvedValue(false);

			const result = await puzzleCaptchaManager.verifyPuzzleCaptchaSolution({
				challenge: a.challenge,
				providerChallengeSignature: a.providerSignature,
				finalX: 100,
				finalY: 100,
				puzzleEvents: [],
				timeout: 1000,
				userTimestampSignature: a.userSignature,
				ipAddress: a.ipAddress,
			});

			expect(result).toEqual({ verified: false });
			expect(db.claimPuzzleCaptchaSubmission).toHaveBeenCalledWith(a.challenge);
			expect(validatePuzzleSolution).not.toHaveBeenCalled();
			expect(db.updatePuzzleCaptchaRecordResult).not.toHaveBeenCalled();
		});

		it("auto-fails with CAPTCHA_INVALID_SALT when salt decodes to invalid coords", async () => {
			const a = buildArgs();
			const challengeRecord: Partial<PuzzleCaptchaStored> = {
				challenge: a.challenge,
				dappAccount: a.dappAccount,
				userAccount: a.userAccount,
				targetX: 100,
				targetY: 100,
				tolerance: 15,
				ipAddress: getCompositeIpAddress(a.ipAddress),
				result: { status: CaptchaStatus.pending },
				userSubmitted: false,
			};
			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
				asPuzzleRecord(challengeRecord),
			);
			vi.mocked(db.updatePuzzleCaptchaRecordResult).mockResolvedValue(
				undefined,
			);

			const malformedSalt = "0x010200";

			const result = await puzzleCaptchaManager.verifyPuzzleCaptchaSolution({
				challenge: a.challenge,
				providerChallengeSignature: a.providerSignature,
				finalX: 100,
				finalY: 100,
				puzzleEvents: [],
				timeout: 1000,
				userTimestampSignature: a.userSignature,
				ipAddress: a.ipAddress,
				salt: malformedSalt,
			});

			expect(result).toEqual({ verified: false });
			expect(validatePuzzleSolution).not.toHaveBeenCalled();
			expect(db.updatePuzzleCaptchaRecordResult).toHaveBeenCalledWith({
				challenge: a.challenge,
				result: {
					status: CaptchaStatus.disapproved,
					reason: ResultReason.CAPTCHA_INVALID_SALT,
				},
				serverChecked: false,
				userSubmitted: true,
				userSignature: a.userSignature,
			});
		});

		it("returns false and records a timeout when the challenge is not recent", async () => {
			const a = buildArgs();
			const challengeRecord: Partial<PuzzleCaptchaStored> = {
				challenge: a.challenge,
				dappAccount: a.dappAccount,
				userAccount: a.userAccount,
				targetX: 100,
				targetY: 100,
				tolerance: 15,
				ipAddress: getCompositeIpAddress(a.ipAddress),
				result: { status: CaptchaStatus.pending },
			};

			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
				asPuzzleRecord(challengeRecord),
			);
			vi.mocked(verifyRecency).mockImplementation(() => false);

			const result = await puzzleCaptchaManager.verifyPuzzleCaptchaSolution({
				challenge: a.challenge,
				providerChallengeSignature: a.providerSignature,
				finalX: 100,
				finalY: 100,
				puzzleEvents: [],
				timeout: 1000,
				userTimestampSignature: a.userSignature,
				ipAddress: a.ipAddress,
			});

			expect(result).toEqual({ verified: false });
			expect(db.updatePuzzleCaptchaRecordResult).toHaveBeenCalledWith({
				challenge: a.challenge,
				result: expect.objectContaining({
					status: CaptchaStatus.disapproved,
					reason: "CAPTCHA.INVALID_TIMESTAMP",
				}),
				serverChecked: false,
				userSubmitted: true,
				userSignature: a.userSignature,
			});
		});

		it.each([
			{ verdict: "approved", correct: true },
			{ verdict: "rejected", correct: false },
		])(
			"stores the submitted drop position and its distance from the target on a $verdict solve",
			async ({ correct }: { verdict: string; correct: boolean }) => {
				const a = buildArgs();
				vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
					asPuzzleRecord({
						challenge: a.challenge,
						dappAccount: a.dappAccount,
						userAccount: a.userAccount,
						targetX: 100,
						targetY: 100,
						tolerance: 15,
						ipAddress: getCompositeIpAddress(a.ipAddress),
						result: { status: CaptchaStatus.pending },
					}),
				);
				vi.mocked(verifyRecency).mockImplementation(() => true);
				vi.mocked(validatePuzzleSolution).mockReturnValue(correct);

				await puzzleCaptchaManager.verifyPuzzleCaptchaSolution({
					challenge: a.challenge,
					providerChallengeSignature: a.providerSignature,
					finalX: 103,
					finalY: 104,
					puzzleEvents: [],
					timeout: 1000,
					userTimestampSignature: a.userSignature,
					ipAddress: a.ipAddress,
				});

				expect(db.updatePuzzleCaptchaRecord).toHaveBeenCalledWith(
					a.challenge,
					expect.objectContaining({
						finalX: 103,
						finalY: 104,
						distanceFromTarget: 5,
					}),
				);
			},
		);

		it("returns true and approves when the solution is within tolerance", async () => {
			const a = buildArgs();
			const challengeRecord: Partial<PuzzleCaptchaStored> = {
				challenge: a.challenge,
				dappAccount: a.dappAccount,
				userAccount: a.userAccount,
				targetX: 100,
				targetY: 100,
				tolerance: 15,
				ipAddress: getCompositeIpAddress(a.ipAddress),
				result: { status: CaptchaStatus.pending },
			};

			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
				asPuzzleRecord(challengeRecord),
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);
			vi.mocked(validatePuzzleSolution).mockReturnValue(true);

			const result = await puzzleCaptchaManager.verifyPuzzleCaptchaSolution({
				challenge: a.challenge,
				providerChallengeSignature: a.providerSignature,
				finalX: 102,
				finalY: 101,
				puzzleEvents: [{ x: 1, y: 1, t: 1 }],
				timeout: 1000,
				userTimestampSignature: a.userSignature,
				ipAddress: a.ipAddress,
			});

			expect(result).toEqual({ verified: true });
			expect(checkPowSignature).toHaveBeenCalled();
			expect(db.updatePuzzleCaptchaRecordResult).toHaveBeenCalledWith({
				challenge: a.challenge,
				result: { status: CaptchaStatus.approved },
				serverChecked: false,
				userSubmitted: true,
				userSignature: a.userSignature,
			});
			// puzzleEvents stored when no behavioral data
			expect(db.updatePuzzleCaptchaRecord).toHaveBeenCalledWith(
				a.challenge,
				expect.objectContaining({ puzzleEvents: [{ x: 1, y: 1, t: 1 }] }),
			);
		});

		// Happy path with a valid decrypt: both puzzleEvents AND
		// behavioralDataPacked (+ deviceCapability) must land on the record.
		// The current implementation writes these in two separate
		// updatePuzzleCaptchaRecord calls (the packed payload after decrypt
		// succeeds, then puzzleEvents); this test asserts on the
		// combined mock-call history so a regression that drops either write
		// — or accidentally re-gates puzzleEvents behind the decrypt branch —
		// surfaces immediately.
		it("persists both puzzleEvents and behavioralDataPacked on a successful decrypt", async () => {
			const a = buildArgs();
			const challengeRecord: Partial<PuzzleCaptchaStored> = {
				challenge: a.challenge,
				dappAccount: a.dappAccount,
				userAccount: a.userAccount,
				targetX: 100,
				targetY: 100,
				tolerance: 15,
				ipAddress: getCompositeIpAddress(a.ipAddress),
				result: { status: CaptchaStatus.pending },
				sessionId: "session-1",
			};

			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
				asPuzzleRecord(challengeRecord),
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);
			vi.mocked(validatePuzzleSolution).mockReturnValue(true);

			// Bundle resolves and decrypt returns unpacked collectors.
			// The exact PoolBundleDecrypt shape isn't relevant to the assertion;
			// only that resolve returns *something* truthy so decryptBehavioralData
			// isn't short-circuited on the missing-bundle branch.
			vi.spyOn(
				puzzleCaptchaManager,
				"resolveBundleBySessionId",
			).mockResolvedValue({
				key: "test-key",
				innerConfig: {},
			} as unknown as Awaited<
				ReturnType<typeof puzzleCaptchaManager.resolveBundleBySessionId>
			>);
			vi.spyOn(puzzleCaptchaManager, "decryptBehavioralData").mockResolvedValue(
				{
					collector1: [{ x: 10, y: 20, timestamp: 100 }],
					collector2: [],
					collector3: [{ x: 15, y: 25, timestamp: 200 }],
					collector4: [{ x: 0, y: 900, timestamp: 300 }],
					deviceCapability: "desktop",
				} as unknown as Awaited<
					ReturnType<typeof puzzleCaptchaManager.decryptBehavioralData>
				>,
			);

			const trail = [
				{ x: 5, y: 5, t: 5 },
				{ x: 6, y: 5, t: 6 },
			];

			const result = await puzzleCaptchaManager.verifyPuzzleCaptchaSolution({
				challenge: a.challenge,
				providerChallengeSignature: a.providerSignature,
				finalX: 102,
				finalY: 101,
				puzzleEvents: trail,
				timeout: 1000,
				userTimestampSignature: a.userSignature,
				ipAddress: a.ipAddress,
				behavioralData: "encrypted-blob",
			});

			expect(result).toEqual({ verified: true });

			const calls = vi.mocked(db.updatePuzzleCaptchaRecord).mock.calls;

			// puzzleEvents landed on some call. Guards against a regression that
			// re-gates the raw-trail write behind the decrypt-success branch.
			expect(
				calls.some(
					([challenge, patch]) =>
						challenge === a.challenge &&
						Array.isArray(patch.puzzleEvents) &&
						patch.puzzleEvents.length === trail.length,
				),
				"puzzleEvents must be written on a successful decrypt",
			).toBe(true);

			// behavioralDataPacked (+ deviceCapability) landed on some call.
			// Also verifies the c1/c2/c3 shape survived the pack transform.
			expect(
				calls.some(
					([challenge, patch]) =>
						challenge === a.challenge &&
						patch.behavioralDataPacked !== undefined &&
						patch.behavioralDataPacked.c1.length === 1 &&
						patch.behavioralDataPacked.c2.length === 0 &&
						patch.behavioralDataPacked.c3.length === 1 &&
						patch.behavioralDataPacked.c4?.length === 1 &&
						patch.behavioralDataPacked.d === "desktop" &&
						patch.deviceCapability === "desktop",
				),
				"behavioralDataPacked must be written on a successful decrypt",
			).toBe(true);
		});

		it.each([
			[
				"stores the input batch in place of c1–c4",
				{
					v: 2,
					movements: [
						{ x: 10, y: 20, t: 100, dx: [], dy: [], dt: [], pk: 0, sr: 0 },
					],
					events: [{ x: 15, y: 25, t: 200, e: "mousedown0", b: 0 }],
				},
				true,
			],
			[
				"stores c1–c4, and no batch, when what came is not a batch",
				{ v: 1, movements: "junk", events: [] },
				false,
			],
		])("%s", async (_label: string, input: unknown, stored: boolean) => {
			const a = buildArgs();
			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
				asPuzzleRecord({
					challenge: a.challenge,
					dappAccount: a.dappAccount,
					userAccount: a.userAccount,
					targetX: 100,
					targetY: 100,
					tolerance: 15,
					ipAddress: getCompositeIpAddress(a.ipAddress),
					result: { status: CaptchaStatus.pending },
					sessionId: "session-1",
				}),
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);
			vi.mocked(validatePuzzleSolution).mockReturnValue(true);
			vi.spyOn(
				puzzleCaptchaManager,
				"resolveBundleBySessionId",
			).mockResolvedValue({
				key: "test-key",
				innerConfig: {},
			} as unknown as Awaited<
				ReturnType<typeof puzzleCaptchaManager.resolveBundleBySessionId>
			>);
			vi.spyOn(puzzleCaptchaManager, "decryptBehavioralData").mockResolvedValue(
				{
					collector1: [{ x: 10, y: 20, timestamp: 100 }],
					collector2: [],
					collector3: [{ x: 15, y: 25, timestamp: 200 }],
					collector4: [],
					deviceCapability: "desktop",
					input,
				} as unknown as Awaited<
					ReturnType<typeof puzzleCaptchaManager.decryptBehavioralData>
				>,
			);

			await puzzleCaptchaManager.verifyPuzzleCaptchaSolution({
				challenge: a.challenge,
				providerChallengeSignature: a.providerSignature,
				finalX: 102,
				finalY: 101,
				puzzleEvents: [{ x: 5, y: 5, t: 5 }],
				timeout: 1000,
				userTimestampSignature: a.userSignature,
				ipAddress: a.ipAddress,
				behavioralData: "encrypted-blob",
			});

			const patches = vi
				.mocked(db.updatePuzzleCaptchaRecord)
				.mock.calls.filter(([challenge]) => challenge === a.challenge)
				.map(([, patch]) => patch);
			expect(
				patches.some((patch) => patch.behavioralDataPacked !== undefined),
			).toBe(!stored);
			expect(patches.some((patch) => patch.input !== undefined)).toBe(stored);
			if (stored) {
				expect(patches.find((patch) => patch.input)?.input).toEqual(input);
			}
		});

		// Regression: puzzleEvents must persist even when a behavioural payload
		// was sent but decryption returns null (e.g. resolveBundleBySessionId
		// can't find the bundleId promoted onto the session record). The old
		// code path gated the puzzleEvents write on the successful-decrypt
		// branch, so a bundle-lookup miss dropped the raw event trail AND left
		// the DM to fire "no-cache request with no behavioural data" on an
		// otherwise legitimate submission.
		it("persists puzzleEvents even when behavioural decryption returns null", async () => {
			const a = buildArgs();
			const challengeRecord: Partial<PuzzleCaptchaStored> = {
				challenge: a.challenge,
				dappAccount: a.dappAccount,
				userAccount: a.userAccount,
				targetX: 100,
				targetY: 100,
				tolerance: 15,
				ipAddress: getCompositeIpAddress(a.ipAddress),
				result: { status: CaptchaStatus.pending },
				sessionId: "session-1",
			};

			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
				asPuzzleRecord(challengeRecord),
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);
			vi.mocked(validatePuzzleSolution).mockReturnValue(true);

			// Stub the inherited bundle lookup + decrypt so the failure branch
			// is deterministic without needing a real detector bundle wired up.
			vi.spyOn(
				puzzleCaptchaManager,
				"resolveBundleBySessionId",
			).mockResolvedValue(undefined);
			vi.spyOn(puzzleCaptchaManager, "decryptBehavioralData").mockResolvedValue(
				null,
			);

			const trail = [
				{ x: 1, y: 1, t: 1 },
				{ x: 2, y: 1, t: 2 },
			];

			const result = await puzzleCaptchaManager.verifyPuzzleCaptchaSolution({
				challenge: a.challenge,
				providerChallengeSignature: a.providerSignature,
				finalX: 102,
				finalY: 101,
				puzzleEvents: trail,
				timeout: 1000,
				userTimestampSignature: a.userSignature,
				ipAddress: a.ipAddress,
				behavioralData: "encrypted-blob",
			});

			expect(result).toEqual({ verified: true });
			expect(db.updatePuzzleCaptchaRecord).toHaveBeenCalledWith(
				a.challenge,
				expect.objectContaining({ puzzleEvents: trail }),
			);
			// And no behavioralDataPacked write happened — decryption failed,
			// so there was nothing to persist there.
			const calls = vi.mocked(db.updatePuzzleCaptchaRecord).mock.calls;
			expect(calls.some(([, patch]) => "behavioralDataPacked" in patch)).toBe(
				false,
			);
		});

		// Regression: same guarantee when decryptBehavioralData throws (bad
		// ciphertext, key mismatch, etc.) rather than returning null.
		it("persists puzzleEvents even when behavioural decryption throws", async () => {
			const a = buildArgs();
			const challengeRecord: Partial<PuzzleCaptchaStored> = {
				challenge: a.challenge,
				dappAccount: a.dappAccount,
				userAccount: a.userAccount,
				targetX: 100,
				targetY: 100,
				tolerance: 15,
				ipAddress: getCompositeIpAddress(a.ipAddress),
				result: { status: CaptchaStatus.pending },
				sessionId: "session-1",
			};

			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
				asPuzzleRecord(challengeRecord),
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);
			vi.mocked(validatePuzzleSolution).mockReturnValue(true);

			vi.spyOn(
				puzzleCaptchaManager,
				"resolveBundleBySessionId",
			).mockResolvedValue(undefined);
			vi.spyOn(puzzleCaptchaManager, "decryptBehavioralData").mockRejectedValue(
				new Error("bad ciphertext"),
			);

			const trail = [{ x: 3, y: 3, t: 3 }];

			const result = await puzzleCaptchaManager.verifyPuzzleCaptchaSolution({
				challenge: a.challenge,
				providerChallengeSignature: a.providerSignature,
				finalX: 102,
				finalY: 101,
				puzzleEvents: trail,
				timeout: 1000,
				userTimestampSignature: a.userSignature,
				ipAddress: a.ipAddress,
				behavioralData: "encrypted-blob",
			});

			expect(result).toEqual({ verified: true });
			expect(db.updatePuzzleCaptchaRecord).toHaveBeenCalledWith(
				a.challenge,
				expect.objectContaining({ puzzleEvents: trail }),
			);
		});

		// Locks in the contract added by the puzzle DM threading PR (#2873):
		// the widget encodes the trusted checkbox click into the salt as
		// [x, y]; the provider decodes and persists them as coords[0][0].
		// The cypress spec only asserts /captcha/puzzle fires — this test
		// asserts the coords actually land on the record, so a regression
		// that drops the decode (or writes [0,0]) surfaces here.
		it("extracts checkbox click coords from salt and persists them as coords[0][0]", async () => {
			const a = buildArgs();
			const challengeRecord: Partial<PuzzleCaptchaStored> = {
				challenge: a.challenge,
				dappAccount: a.dappAccount,
				userAccount: a.userAccount,
				targetX: 100,
				targetY: 100,
				tolerance: 15,
				ipAddress: getCompositeIpAddress(a.ipAddress),
				result: { status: CaptchaStatus.pending },
			};

			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
				asPuzzleRecord(challengeRecord),
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);
			vi.mocked(validatePuzzleSolution).mockReturnValue(true);

			// Match the widget's client-side salt encoding (see
			// procaptcha-puzzle/src/services/Manager.ts submitSolution):
			// random hex + embedData(x, y). We use a fixed hex string
			// here rather than randomAsHex — the file-wide `u8aToHex`
			// mock (line 143) returns "0xsigned" for every call, which
			// breaks randomAsHex's byte→hex conversion, so a literal is
			// the only reliable way to hand embedData a long-enough hex
			// buffer in this test file.
			const clickX = 158;
			const clickY = 42;
			const coordsToEmbed = [clickX, clickY];
			const salt = embedData(`0x${"a".repeat(64)}`, coordsToEmbed);

			const result = await puzzleCaptchaManager.verifyPuzzleCaptchaSolution({
				challenge: a.challenge,
				providerChallengeSignature: a.providerSignature,
				finalX: 102,
				finalY: 101,
				puzzleEvents: [{ x: 1, y: 1, t: 1 }],
				timeout: 1000,
				userTimestampSignature: a.userSignature,
				ipAddress: a.ipAddress,
				salt,
			});

			expect(result).toEqual({ verified: true });
			expect(db.updatePuzzleCaptchaRecordResult).toHaveBeenCalledWith({
				challenge: a.challenge,
				result: { status: CaptchaStatus.approved },
				serverChecked: false,
				userSubmitted: true,
				userSignature: a.userSignature,
				coords: [[[clickX, clickY]]],
			});
		});

		it("returns false and disapproves when the solution is outside tolerance", async () => {
			const a = buildArgs();
			const challengeRecord: Partial<PuzzleCaptchaStored> = {
				challenge: a.challenge,
				dappAccount: a.dappAccount,
				userAccount: a.userAccount,
				targetX: 100,
				targetY: 100,
				tolerance: 15,
				ipAddress: getCompositeIpAddress(a.ipAddress),
				result: { status: CaptchaStatus.pending },
			};

			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
				asPuzzleRecord(challengeRecord),
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);
			vi.mocked(validatePuzzleSolution).mockReturnValue(false);

			const result = await puzzleCaptchaManager.verifyPuzzleCaptchaSolution({
				challenge: a.challenge,
				providerChallengeSignature: a.providerSignature,
				finalX: 500,
				finalY: 500,
				puzzleEvents: [],
				timeout: 1000,
				userTimestampSignature: a.userSignature,
				ipAddress: a.ipAddress,
			});

			expect(result).toEqual({ verified: false });
			expect(db.updatePuzzleCaptchaRecordResult).toHaveBeenCalledWith({
				challenge: a.challenge,
				result: expect.objectContaining({
					status: CaptchaStatus.disapproved,
					reason: "CAPTCHA.INVALID_SOLUTION",
				}),
				serverChecked: false,
				userSubmitted: true,
				userSignature: a.userSignature,
			});
		});
	});

	describe("a trail carried in the input batch", () => {
		const timestamp = 123456789;
		const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}user${POW_SEPARATOR}dapp${POW_SEPARATOR}1`;
		const ipAddress = getIPAddress("1.1.1.1");
		const sentTrail: PuzzleEvent[] = [{ x: 7, y: 7, t: 7 }];

		const submitWithBatch = async (input: InputBatch): Promise<void> => {
			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
				asPuzzleRecord({
					challenge,
					dappAccount: "dapp",
					userAccount: "user",
					targetX: 100,
					targetY: 100,
					tolerance: 15,
					ipAddress: getCompositeIpAddress(ipAddress),
					result: { status: CaptchaStatus.pending },
					sessionId: "session-1",
				}),
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);
			vi.mocked(validatePuzzleSolution).mockReturnValue(true);
			vi.spyOn(
				puzzleCaptchaManager,
				"resolveBundleBySessionId",
			).mockResolvedValue({
				key: "test-key",
				innerConfig: {},
			} as unknown as Awaited<
				ReturnType<typeof puzzleCaptchaManager.resolveBundleBySessionId>
			>);
			vi.spyOn(puzzleCaptchaManager, "decryptBehavioralData").mockResolvedValue(
				{ deviceCapability: "desktop", input } as unknown as Awaited<
					ReturnType<typeof puzzleCaptchaManager.decryptBehavioralData>
				>,
			);
			await puzzleCaptchaManager.verifyPuzzleCaptchaSolution({
				challenge,
				providerChallengeSignature: "0xprov",
				finalX: 102,
				finalY: 101,
				puzzleEvents: sentTrail,
				timeout: 1000,
				userTimestampSignature: "0xuser",
				ipAddress,
				behavioralData: "encrypted-blob",
			});
		};

		const patches = (): Parameters<
			IProviderDatabase["updatePuzzleCaptchaRecord"]
		>[1][] =>
			vi
				.mocked(db.updatePuzzleCaptchaRecord)
				.mock.calls.filter(([id]) => id === challenge)
				.map(([, patch]) => patch);

		it("does not store the sent trail when the batch carries it", async () => {
			await submitWithBatch(batchWithPuzzle(challenge));

			expect(patches().some((patch) => "puzzleEvents" in patch)).toBe(false);
			expect(patches().some((patch) => patch.finalX === 102)).toBe(true);
		});

		it("stores the sent trail when the batch marks a different challenge", async () => {
			await submitWithBatch(batchWithPuzzle("another-challenge"));

			expect(
				patches().some(
					(patch) => patch.puzzleEvents?.[0]?.x === sentTrail[0]?.x,
				),
			).toBe(true);
		});

		it("stores only the part of the batch an earlier submit did not send", async () => {
			await submitWithBatch(batchWithPuzzle(challenge));

			const stored = patches().find((patch) => patch.input)?.input;
			expect(stored?.movements.map((path) => path.t)).toEqual([1100]);
			expect(stored?.marks).toHaveLength(4);
		});
	});

	describe("far-miss counters", () => {
		const userAccount = "user";
		const dappAccount = "dapp";
		const ipAddress = getIPAddress("1.1.1.1");
		let counters: InMemoryUsageCounters;
		let manager: PuzzleCaptchaManager;
		let nonce = 0;

		beforeEach(() => {
			counters = new InMemoryUsageCounters();
			manager = new PuzzleCaptchaManager({
				db,
				pair,
				config: mockEnv.config,
				writeQueue: null,
				usageCounters: counters,
			});
			vi.mocked(verifyRecency).mockImplementation(() => true);
			// Grade by distance, as the real check does.
			vi.mocked(validatePuzzleSolution).mockImplementation(
				({ finalX, finalY, targetX, targetY, tolerance }) =>
					puzzleDistance(
						{ x: finalX, y: finalY },
						{ x: targetX, y: targetY },
					) <= tolerance,
			);
		});

		// One submission dropped at (x, y) against a target at (100, 100).
		const submit = async (x: number, y: number): Promise<boolean> => {
			nonce += 1;
			const challenge: PoWChallengeId = `123456789${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}${POW_SEPARATOR}${nonce}`;
			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
				asPuzzleRecord({
					challenge,
					dappAccount,
					userAccount,
					targetX: 100,
					targetY: 100,
					tolerance: 15,
					ipAddress: getCompositeIpAddress(ipAddress),
					result: { status: CaptchaStatus.pending },
				}),
			);
			const { verified } = await manager.verifyPuzzleCaptchaSolution({
				challenge,
				providerChallengeSignature: "0xprov",
				finalX: x,
				finalY: y,
				puzzleEvents: [],
				timeout: 1000,
				userTimestampSignature: "0xuser",
				ipAddress,
			});
			return verified;
		};

		const count = (
			kind: CounterSpec["kind"],
			dimension: "ip" | "userAccount",
		): number =>
			counters.counts.get(
				encodeCounterKey(
					dappAccount,
					{ kind, captchaType: CaptchaType.puzzle, dimension, window: "10m" },
					dimension === "ip" ? "1.1.1.1" : userAccount,
				),
			) ?? 0;

		it("counts a miss well away from the slot as a far miss, by account and address", async () => {
			expect(await submit(200, 100)).toBe(false);
			expect(count("farMiss", "userAccount")).toBe(1);
			expect(count("farMiss", "ip")).toBe(1);
		});

		it("does not count a near miss", async () => {
			expect(await submit(130, 100)).toBe(false);
			expect(count("farMiss", "userAccount")).toBe(0);
		});

		it("counts a right answer as solved, never as a far miss", async () => {
			await submit(200, 100);
			expect(await submit(102, 101)).toBe(true);
			expect(count("solved", "userAccount")).toBe(1);
			expect(count("farMiss", "userAccount")).toBe(1);
		});
	});

	describe("serverVerifyPuzzleCaptchaSolution", () => {
		const dappAccount = "dappAccount";
		const challenge = "1234567___user___dappAccount___1";

		it("returns verified:false when the challenge record does not exist", async () => {
			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(null);

			const result =
				await puzzleCaptchaManager.serverVerifyInteractiveCaptchaSolution({
					dappAccount,
					challenge,
					env: mockEnv,
					settings: { verifiedTimeout: 1000 },
				});

			expect(result.verified).toBe(false);
		});

		it("returns verified:false when the stored result is not approved", async () => {
			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
				asPuzzleRecord({
					challenge,
					dappAccount,
					result: {
						status: CaptchaStatus.disapproved,
						reason: ResultReason.CAPTCHA_INVALID_SOLUTION,
					},
					serverChecked: false,
					sessionId: "unapproved-session",
				}),
			);

			const result =
				await puzzleCaptchaManager.serverVerifyInteractiveCaptchaSolution({
					dappAccount,
					challenge,
					env: mockEnv,
					settings: { verifiedTimeout: 1000 },
				});

			expect(result).toEqual({
				verified: false,
				sessionId: "unapproved-session",
			});
			expect(db.markPuzzleCaptchaRecordChecked).not.toHaveBeenCalled();
		});

		it("returns verified:false when the solution has already been server-checked", async () => {
			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
				asPuzzleRecord({
					challenge,
					dappAccount,
					result: { status: CaptchaStatus.approved },
					serverChecked: true,
				}),
			);

			const result =
				await puzzleCaptchaManager.serverVerifyInteractiveCaptchaSolution({
					dappAccount,
					challenge,
					env: mockEnv,
					settings: { verifiedTimeout: 1000 },
				});

			expect(result.verified).toBe(false);
			expect(db.updatePuzzleCaptchaRecord).not.toHaveBeenCalled();
		});

		it("throws when the dappAccount on the record does not match", async () => {
			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
				asPuzzleRecord({
					challenge,
					dappAccount: "differentDapp",
					result: { status: CaptchaStatus.approved },
					serverChecked: false,
				}),
			);

			await expect(
				puzzleCaptchaManager.serverVerifyInteractiveCaptchaSolution({
					dappAccount,
					challenge,
					env: mockEnv,
					settings: { verifiedTimeout: 1000 },
				}),
			).rejects.toThrow();
		});

		it("returns verified:false and writes a timeout result when not recent", async () => {
			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
				asPuzzleRecord({
					challenge,
					dappAccount,
					result: { status: CaptchaStatus.approved },
					serverChecked: false,
					// Stale submit time → submit→verify delta exceeds any
					// sane timeout. Triggers the recency-fail branch.
					submittedAtTimestamp: new Date(0),
				}),
			);
			vi.mocked(verifyRecency).mockImplementation(() => false);

			const result =
				await puzzleCaptchaManager.serverVerifyInteractiveCaptchaSolution({
					dappAccount,
					challenge,
					env: mockEnv,
					settings: { verifiedTimeout: 1000 },
				});

			expect(result.verified).toBe(false);
			expect(db.updatePuzzleCaptchaRecord).toHaveBeenCalledWith(
				challenge,
				expect.objectContaining({
					result: expect.objectContaining({
						status: CaptchaStatus.disapproved,
						reason: "API.TIMESTAMP_TOO_OLD",
					}),
				}),
			);
		});

		it("returns verified:true on the happy path", async () => {
			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
				asPuzzleRecord({
					challenge,
					dappAccount,
					userAccount: "user",
					result: { status: CaptchaStatus.approved },
					serverChecked: false,
					headers: { a: "1" },
				}),
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);
			mockDecisionMachine(
				vi.fn().mockResolvedValue({
					decision: "allow",
					reason: undefined,
					score: 1,
				}),
			);

			const result =
				await puzzleCaptchaManager.serverVerifyInteractiveCaptchaSolution({
					dappAccount,
					challenge,
					env: mockEnv,
					settings: { verifiedTimeout: 1000 },
				});

			expect(result.verified).toBe(true);
			// Records that the solution has been server-checked, gating reuse.
			expect(db.markPuzzleCaptchaRecordChecked).toHaveBeenCalledWith(challenge);
		});

		it.each([
			[
				"expires on the puzzle's own verify window",
				{ puzzle: { verifiedTimeout: 5_000 } },
				false,
			],
			[
				"ignores another type's verify window",
				{ iconOrder: { verifiedTimeout: 5_000 } },
				true,
			],
		])("%s", async (_label, captchaTimeouts, verified) => {
			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
				asPuzzleRecord({
					challenge,
					dappAccount,
					userAccount: "user",
					result: { status: CaptchaStatus.approved },
					serverChecked: false,
					headers: { a: "1" },
					submittedAtTimestamp: new Date(Date.now() - 10_000),
				}),
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);
			mockDecisionMachine(
				vi.fn().mockResolvedValue({ decision: "allow" } as const),
			);

			const result =
				await puzzleCaptchaManager.serverVerifyInteractiveCaptchaSolution({
					dappAccount,
					challenge,
					env: mockEnv,
					settings: { verifiedTimeout: 120_000, captchaTimeouts },
				});

			expect(result.verified).toBe(verified);
		});

		it("returns a score of exactly 0 rather than dropping it", async () => {
			const sessionId = "zero-score-session";
			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
				asPuzzleRecord({
					challenge,
					dappAccount,
					userAccount: "user",
					result: { status: CaptchaStatus.approved },
					serverChecked: false,
					headers: { a: "1" },
					sessionId,
				}),
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);
			const sessionRecord: Session = {
				sessionId,
				createdAt: new Date(),
				token: "test-token",
				score: 0,
				threshold: 0.5,
				scoreComponents: { baseScore: 0 },
				ipAddress: getCompositeIpAddress(getIPAddress("1.1.1.1")),
				captchaType: CaptchaType.puzzle,
				webView: false,
				iFrame: false,
				decryptedHeadHash: "h".repeat(16),
			};
			vi.mocked(db.getSessionRecordBySessionId).mockResolvedValue(
				sessionRecord,
			);
			mockDecisionMachine(
				vi.fn().mockResolvedValue({ decision: "allow" } as const),
			);

			const result =
				await puzzleCaptchaManager.serverVerifyInteractiveCaptchaSolution({
					dappAccount,
					challenge,
					env: mockEnv,
					settings: { verifiedTimeout: 1000 },
				});

			expect(result).toEqual({ verified: true, score: 0, sessionId });
		});

		it("returns verified:false when a concurrent verify already claimed the record", async () => {
			// Both verifies read the record before either marked it checked.
			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
				asPuzzleRecord({
					challenge,
					dappAccount,
					userAccount: "user",
					result: { status: CaptchaStatus.approved },
					serverChecked: false,
					headers: { a: "1" },
				}),
			);
			vi.mocked(db.markPuzzleCaptchaRecordChecked).mockResolvedValue(false);
			vi.mocked(verifyRecency).mockImplementation(() => true);
			mockDecisionMachine(
				vi.fn().mockResolvedValue({
					decision: "allow",
					reason: undefined,
					score: 1,
				}),
			);

			const result =
				await puzzleCaptchaManager.serverVerifyInteractiveCaptchaSolution({
					dappAccount,
					challenge,
					env: mockEnv,
					settings: { verifiedTimeout: 1000 },
				});

			expect(result.verified).toBe(false);
		});

		describe("what the decision machine asks for", () => {
			const farMissesByAccount: CounterSpec = {
				kind: "farMiss",
				captchaType: CaptchaType.puzzle,
				dimension: "userAccount",
				window: "10m",
			};
			const farMissesByIp: CounterSpec = {
				...farMissesByAccount,
				dimension: "ip",
			};
			let counters: InMemoryUsageCounters;
			let manager: PuzzleCaptchaManager;
			let decide: ReturnType<typeof vi.fn<DecideFn>>;
			let accountSighting: ReturnType<
				typeof vi.fn<IIpInfoService["accountSighting"]>
			>;

			const runnerOf = (target: PuzzleCaptchaManager) =>
				target as unknown as {
					decisionMachineRunner: {
						decide: DecideFn;
						getDecisionRequirements: DecisionMachineRunner["getDecisionRequirements"];
					};
				};

			beforeEach(() => {
				counters = new InMemoryUsageCounters();
				manager = new PuzzleCaptchaManager({
					db,
					pair,
					config: mockEnv.config,
					writeQueue: null,
					usageCounters: counters,
				});
				decide = vi
					.fn<DecideFn>()
					.mockResolvedValue({ decision: DecisionMachineDecision.Allow });
				runnerOf(manager).decisionMachineRunner.decide = decide;
				accountSighting = vi
					.fn<IIpInfoService["accountSighting"]>()
					.mockResolvedValue({ userAgents7d: 2, deviceTypes: ["Windows"] });
				(
					mockEnv as unknown as {
						ipInfoService: Pick<IIpInfoService, "lookup" | "accountSighting">;
					}
				).ipInfoService.accountSighting = accountSighting;
				vi.mocked(verifyRecency).mockImplementation(() => true);
				vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
					asPuzzleRecord({
						challenge,
						dappAccount,
						userAccount: "user",
						ipAddress: getCompositeIpAddress(getIPAddress("1.1.1.1")),
						result: { status: CaptchaStatus.approved },
						serverChecked: false,
						headers: { a: "1" },
					}),
				);
			});

			const requiring = (
				requirements: Awaited<
					ReturnType<DecisionMachineRunner["getDecisionRequirements"]>
				>,
			) => {
				runnerOf(manager).decisionMachineRunner.getDecisionRequirements = vi
					.fn<DecisionMachineRunner["getDecisionRequirements"]>()
					.mockResolvedValue(requirements);
			};

			const verify = () =>
				manager.serverVerifyInteractiveCaptchaSolution({
					dappAccount,
					challenge,
					env: mockEnv,
					settings: { verifiedTimeout: 1000 },
				});

			it("reads the counters and account sighting the machine declared", async () => {
				counters.incrManyAsync(dappAccount, [
					{ spec: farMissesByAccount, value: "user" },
					{ spec: farMissesByAccount, value: "user" },
					{ spec: farMissesByIp, value: "1.1.1.1" },
				]);
				requiring({
					counters: [farMissesByAccount, farMissesByIp],
					accountSighting: true,
				});

				await verify();

				const input = decide.mock.lastCall?.[0];
				expect(input?.counters).toEqual({
					[encodeCounterKey(dappAccount, farMissesByAccount, "user")]: 2,
					[encodeCounterKey(dappAccount, farMissesByIp, "1.1.1.1")]: 1,
				});
				expect(input?.accountSighting).toEqual({
					userAgents7d: 2,
					deviceTypes: ["Windows"],
				});
				expect(accountSighting).toHaveBeenCalledWith(dappAccount, "user");
			});

			it("reads nothing for a machine that asks for nothing", async () => {
				requiring({ counters: [], accountSighting: false });

				await verify();

				const input = decide.mock.lastCall?.[0];
				expect(input).not.toHaveProperty("counters");
				expect(input).not.toHaveProperty("accountSighting");
				expect(accountSighting).not.toHaveBeenCalled();
			});

			it("leaves out what cannot be read rather than passing zeros", async () => {
				counters.available = false;
				accountSighting.mockResolvedValue(undefined);
				requiring({ counters: [farMissesByAccount], accountSighting: true });

				await verify();

				const input = decide.mock.lastCall?.[0];
				expect(input).not.toHaveProperty("counters");
				expect(input).not.toHaveProperty("accountSighting");
			});

			it("passes the site's profile to the machine", async () => {
				requiring({ counters: [], accountSighting: false });
				const siteProfile = { a: { b: 1 } };

				await manager.serverVerifyInteractiveCaptchaSolution({
					dappAccount,
					challenge,
					env: mockEnv,
					settings: { verifiedTimeout: 1000, siteProfile },
				});

				expect(decide.mock.lastCall?.[0]?.siteProfile).toEqual(siteProfile);
			});

			it("passes no profile when the site has none", async () => {
				requiring({ counters: [], accountSighting: false });

				await verify();

				expect(decide.mock.lastCall?.[0]?.siteProfile).toBeUndefined();
			});

			it("refuses the answer when the machine denies on them", async () => {
				requiring({ counters: [farMissesByAccount], accountSighting: true });
				decide.mockResolvedValue({ decision: DecisionMachineDecision.Deny });

				expect((await verify()).verified).toBe(false);
			});
		});

		it("returns verified:false when the decision machine denies", async () => {
			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
				asPuzzleRecord({
					challenge,
					dappAccount,
					userAccount: "user",
					result: { status: CaptchaStatus.approved },
					serverChecked: false,
					headers: { a: "1" },
				}),
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);
			mockDecisionMachine(
				vi.fn().mockResolvedValue({
					decision: "deny",
					reason: "CAPTCHA.BOT_DETECTED",
					score: 0,
				}),
			);

			const result =
				await puzzleCaptchaManager.serverVerifyInteractiveCaptchaSolution({
					dappAccount,
					challenge,
					env: mockEnv,
					settings: { verifiedTimeout: 1000 },
				});

			expect(result.verified).toBe(false);
			expect(db.updatePuzzleCaptchaRecord).toHaveBeenCalledWith(
				challenge,
				expect.objectContaining({
					result: expect.objectContaining({
						status: CaptchaStatus.disapproved,
						reason: "CAPTCHA.BOT_DETECTED",
					}),
				}),
			);
		});

		// Locks in the ordering: checkForHardBlock at line ~509 short-
		// circuits before the decisionMachineRunner.decide() call at
		// line ~741. If a request matches BOTH a hard-block access
		// policy AND a DM that would deny with a different reason, the
		// commitment must carry ACCESS_POLICY_BLOCK — not the DM's
		// reason. Guards against a refactor that accidentally flips the
		// order (letting DM decide first and win the reason field),
		// which would break audit trails that distinguish operator-set
		// blocks from DM-set denies.
		it("access-policy hard block wins over DM deny — commitment reason is ACCESS_POLICY_BLOCK", async () => {
			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
				asPuzzleRecord({
					challenge,
					dappAccount,
					userAccount: "user",
					result: { status: CaptchaStatus.approved },
					serverChecked: false,
					headers: { a: "1" },
				}),
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);

			// Stub checkForHardBlock to return a matching Block policy.
			// The real path queries userAccessRulesStorage via
			// getPrioritisedAccessPolicies; short-circuiting the method
			// avoids reconstructing that whole Redis fixture for one
			// order-of-operations assertion.
			const originalCheckForHardBlock = puzzleCaptchaManager.checkForHardBlock;
			puzzleCaptchaManager.checkForHardBlock = vi.fn().mockResolvedValue({
				type: "block",
				description: "test-hard-block",
			});

			// DM would ALSO deny with a distinguishable reason — this is
			// the whole point: the assertion below must match the AP
			// reason, not this one.
			const decideSpy = vi.fn().mockResolvedValue({
				decision: "deny",
				reason: "CAPTCHA.DM_WOULD_HAVE_DENIED",
				score: 0,
			});
			mockDecisionMachine(decideSpy);

			try {
				const result =
					await puzzleCaptchaManager.serverVerifyInteractiveCaptchaSolution({
						dappAccount,
						challenge,
						env: mockEnv,
						settings: { verifiedTimeout: 1000 },
						userAccessRulesStorage: {} as AccessRulesStorage,
					});

				expect(result.verified).toBe(false);
				// AP reason wins. DM's reason must NOT appear.
				expect(db.updatePuzzleCaptchaRecord).toHaveBeenCalledWith(
					challenge,
					expect.objectContaining({
						result: expect.objectContaining({
							status: CaptchaStatus.disapproved,
							reason: ResultReason.ACCESS_POLICY_BLOCK,
						}),
					}),
				);
				// DM should never have been consulted — checkForHardBlock
				// short-circuits before the DM branch runs.
				expect(decideSpy).not.toHaveBeenCalled();
			} finally {
				puzzleCaptchaManager.checkForHardBlock = originalCheckForHardBlock;
			}
		});

		it("stamps the matched rule onto the session so the audit row can name it", async () => {
			const sessionId = "puzzle-blocked-session-id";
			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
				asPuzzleRecord({
					challenge,
					dappAccount,
					userAccount: "user",
					result: { status: CaptchaStatus.approved },
					serverChecked: false,
					headers: { a: "1" },
					sessionId,
				}),
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);

			const originalCheckForHardBlock = puzzleCaptchaManager.checkForHardBlock;
			puzzleCaptchaManager.checkForHardBlock = vi.fn().mockResolvedValue({
				type: "block",
				description: "deferred solver block",
				deferToVerify: true,
				countryCode: "CN",
			});

			try {
				await puzzleCaptchaManager.serverVerifyInteractiveCaptchaSolution({
					dappAccount,
					challenge,
					env: mockEnv,
					settings: { verifiedTimeout: 1000 },
					userAccessRulesStorage: {} as AccessRulesStorage,
				});

				expect(db.updateSessionRecord).toHaveBeenCalledWith(
					sessionId,
					expect.objectContaining({
						blocked: true,
						matchedRule: expect.objectContaining({
							policyType: "block",
							description: "deferred solver block",
							deferToVerify: true,
							conditions: [{ field: "countryCode", value: "CN" }],
						}),
					}),
				);
			} finally {
				puzzleCaptchaManager.checkForHardBlock = originalCheckForHardBlock;
			}
		});

		it("forwards every session-derived field into the decide() input", async () => {
			const sessionId = "puzzle-session-id";
			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
				asPuzzleRecord({
					challenge,
					dappAccount,
					userAccount: "user",
					result: { status: CaptchaStatus.approved },
					serverChecked: false,
					headers: { a: "1" },
					sessionId,
				}),
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);

			const ipAddress = getIPAddress("1.1.1.1");
			const sessionRecord: Session = {
				sessionId,
				createdAt: new Date(),
				token: "test-token",
				score: 0.42,
				threshold: 0.27,
				scoreComponents: {
					baseScore: 1,
					unverifiedHost: 0.2,
					dnsAsymmetry: 0.5,
					triggeredDetectors: [27],
					shadowDomPenalty: false,
				},
				ipAddress: getCompositeIpAddress(ipAddress),
				captchaType: CaptchaType.puzzle,
				webView: false,
				iFrame: true,
				currentUrl: "https://example.com/checkout",
				iframeUrl: "https://embed.example.org/captcha/abc",
				webrtc: WEBRTC_MISMATCH,
				decryptedHeadHash: "h".repeat(16),
				userSitekeyIpHash: "ush",
				reason: FrictionlessReason.BOT_SCORE_ABOVE_THRESHOLD,
				ruleType: ["ja4Hash"],
				simdReadings: {
					supported: true,
					schema: 1,
					timerResolutionMs: 0.1,
					runsPerOp: 3,
					durationMs: 200,
					ops: [],
				},
			};
			vi.mocked(db.getSessionRecordBySessionId).mockResolvedValue(
				sessionRecord,
			);

			const decideSpy = vi
				.fn()
				.mockResolvedValue({ decision: "allow" } as const);
			mockDecisionMachine(decideSpy);

			await puzzleCaptchaManager.serverVerifyInteractiveCaptchaSolution({
				dappAccount,
				challenge,
				env: mockEnv,
				settings: { verifiedTimeout: 1000 },
			});

			expect(decideSpy).toHaveBeenCalledOnce();
			const input = decideSpy.mock.calls[0]?.[0];
			expect(input.captchaType).toBe(CaptchaType.puzzle);
			expect(input.threshold).toBe(sessionRecord.threshold);
			expect(input.scoreComponents).toEqual(sessionRecord.scoreComponents);
			expect(input.decryptedHeadHash).toBe(sessionRecord.decryptedHeadHash);
			expect(input.userSitekeyIpHash).toBe(sessionRecord.userSitekeyIpHash);
			expect(input.simdReadings).toEqual(sessionRecord.simdReadings);
			expect(input.frictionlessReason).toBe(sessionRecord.reason);
			expect(input.ruleType).toEqual(sessionRecord.ruleType);
			expect(input.webView).toBe(sessionRecord.webView);
			expect(input.iFrame).toBe(sessionRecord.iFrame);
			expect(input.currentUrl).toBe(sessionRecord.currentUrl);
			expect(input.iframeUrl).toBe(sessionRecord.iframeUrl);
			expect(input.webrtc).toEqual(sessionRecord.webrtc);
			expect(typeof input.score).toBe("number");
		});

		it("forwards the puzzle's origin, target and tolerance into the decide() input", async () => {
			const puzzleEvents = [
				{ x: 41, y: 77, t: 1000 },
				{ x: 203, y: 118, t: 1350 },
			];
			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
				asPuzzleRecord({
					challenge,
					dappAccount,
					userAccount: "user",
					result: { status: CaptchaStatus.approved },
					serverChecked: false,
					headers: { a: "1" },
					originX: 41,
					originY: 77,
					targetX: 207,
					targetY: 121,
					tolerance: 11,
					puzzleEvents,
				}),
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);
			const decideSpy = vi
				.fn()
				.mockResolvedValue({ decision: "allow" } as const);
			mockDecisionMachine(decideSpy);

			await puzzleCaptchaManager.serverVerifyInteractiveCaptchaSolution({
				dappAccount,
				challenge,
				env: mockEnv,
				settings: { verifiedTimeout: 1000 },
			});

			expect(decideSpy).toHaveBeenCalledOnce();
			const input = decideSpy.mock.calls[0]?.[0];
			expect(input.puzzleOrigin).toEqual({ x: 41, y: 77 });
			expect(input.puzzleTarget).toEqual({ x: 207, y: 121 });
			expect(input.puzzleTolerance).toBe(11);
			expect(input.puzzleEvents).toEqual(puzzleEvents);
		});

		it.each([
			["reads the trail from the batch when none was stored", undefined],
			["reads the trail from the batch when the stored one is empty", []],
		])("%s", async (_label: string, stored: PuzzleEvent[] | undefined) => {
			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
				asPuzzleRecord({
					challenge,
					dappAccount,
					userAccount: "user",
					result: { status: CaptchaStatus.approved },
					serverChecked: false,
					headers: { a: "1" },
					input: batchWithPuzzle(challenge),
					...(stored && { puzzleEvents: stored }),
				}),
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);
			const decideSpy = vi
				.fn()
				.mockResolvedValue({ decision: "allow" } as const);
			mockDecisionMachine(decideSpy);

			await puzzleCaptchaManager.serverVerifyInteractiveCaptchaSolution({
				dappAccount,
				challenge,
				env: mockEnv,
				settings: { verifiedTimeout: 1000 },
			});

			expect(rounded(decideSpy.mock.calls[0]?.[0].puzzleEvents)).toEqual(
				PUZZLE_TRAIL_IN_BATCH,
			);
		});

		it("prefers a stored trail over the batch", async () => {
			const stored: PuzzleEvent[] = [{ x: 9, y: 9, t: 9 }];
			vi.mocked(db.getPuzzleCaptchaRecordByChallenge).mockResolvedValue(
				asPuzzleRecord({
					challenge,
					dappAccount,
					userAccount: "user",
					result: { status: CaptchaStatus.approved },
					serverChecked: false,
					headers: { a: "1" },
					input: batchWithPuzzle(challenge),
					puzzleEvents: stored,
				}),
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);
			const decideSpy = vi
				.fn()
				.mockResolvedValue({ decision: "allow" } as const);
			mockDecisionMachine(decideSpy);

			await puzzleCaptchaManager.serverVerifyInteractiveCaptchaSolution({
				dappAccount,
				challenge,
				env: mockEnv,
				settings: { verifiedTimeout: 1000 },
			});

			expect(decideSpy.mock.calls[0]?.[0].puzzleEvents).toEqual(stored);
		});
	});

	describe("serverVerifyPuzzleCaptchaSolution with maxEmailSubmissionCount", () => {
		// Positional invoke helper — the puzzle signature now takes a
		// spamFilter between spamEmailDomainCheckingEnabled and
		// trafficFilter. The count check block sits below the domain
		// check and needs `storeMetadata` on.
		const invoke = async ({
			challenge,
			dappAccount,
			email,
			maxEmailSubmissionCount,
			storeMetadata,
		}: {
			challenge: string;
			dappAccount: string;
			email: string | undefined;
			maxEmailSubmissionCount: number | undefined;
			storeMetadata: boolean;
		}) =>
			puzzleCaptchaManager.serverVerifyInteractiveCaptchaSolution({
				dappAccount,
				challenge,
				env: mockEnv,
				settings: {
					verifiedTimeout: 60_000,
					spamEmailDomainCheckEnabled: false,
					spamFilter:
						maxEmailSubmissionCount !== undefined
							? {
									enabled: true,
									emailRules: {
										enabled: true,
										maxEmailSubmissionCount,
										normaliseGmail: false,
										useDefaultPatterns: false,
										customRegexBlocklist: [],
									},
								}
							: undefined,
					storeMetadata,
				},
				email,
			});

		const seedApprovedPuzzle = (challenge: string, dappAccount: string) => {
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getPuzzleCaptchaRecordByChallenge as any).mockResolvedValue(
				asPuzzleRecord({
					challenge: challenge as PoWChallengeId,
					dappAccount,
					userAccount: "user",
					result: { status: CaptchaStatus.approved },
					serverChecked: false,
					headers: { a: "1" },
				}),
			);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.updatePuzzleCaptchaRecord as any).mockResolvedValue(undefined);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(verifyRecency as any).mockImplementation(() => true);
			mockDecisionMachine(
				vi.fn().mockResolvedValue({
					decision: "allow",
					reason: undefined,
					score: 1,
				}),
			);
		};

		it("rejects with SPAM_EMAIL_COUNT_EXCEEDED at the cap", async () => {
			const dappAccount = "dappAccount";
			const challenge = "1___u___dappAccount";
			seedApprovedPuzzle(challenge, dappAccount);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.countCommitmentsByNormalisedEmail as any).mockResolvedValue(2);

			const result = await invoke({
				challenge,
				dappAccount,
				email: "alice+promo@gmail.com",
				maxEmailSubmissionCount: 2,
				storeMetadata: true,
			});

			expect(result.verified).toBe(false);
			expect(db.countCommitmentsByNormalisedEmail).toHaveBeenCalledWith(
				dappAccount,
				"alice@gmail.com",
			);
			expect(db.updatePuzzleCaptchaRecord).toHaveBeenCalledWith(
				challenge,
				expect.objectContaining({
					result: expect.objectContaining({
						status: CaptchaStatus.disapproved,
						reason: ResultReason.SPAM_EMAIL_COUNT_EXCEEDED,
					}),
				}),
			);
		});

		it("allows below the cap and writes emailNormalised to metadata", async () => {
			const dappAccount = "dappAccount";
			const challenge = "2___u___dappAccount";
			seedApprovedPuzzle(challenge, dappAccount);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.countCommitmentsByNormalisedEmail as any).mockResolvedValue(1);

			const result = await invoke({
				challenge,
				dappAccount,
				email: "alice+a@gmail.com",
				maxEmailSubmissionCount: 3,
				storeMetadata: true,
			});

			expect(result.verified).toBe(true);
			// Puzzle writes metadata via a dedicated call; that call must
			// carry both the raw and normalised email so subsequent counts
			// can find this record.
			expect(db.updatePuzzleCaptchaRecord).toHaveBeenCalledWith(
				challenge,
				expect.objectContaining({
					metadata: expect.objectContaining({
						email: "alice+a@gmail.com",
						emailNormalised: "alice@gmail.com",
					}),
				}),
			);
		});

		it("skips the count query when storeMetadata is off", async () => {
			const dappAccount = "dappAccount";
			const challenge = "3___u___dappAccount";
			seedApprovedPuzzle(challenge, dappAccount);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.countCommitmentsByNormalisedEmail as any).mockResolvedValue(99);

			const result = await invoke({
				challenge,
				dappAccount,
				email: "alice@gmail.com",
				maxEmailSubmissionCount: 3,
				storeMetadata: false,
			});

			expect(result.verified).toBe(true);
			expect(db.countCommitmentsByNormalisedEmail).not.toHaveBeenCalled();
		});

		it("skips the count query when maxEmailSubmissionCount is undefined", async () => {
			const dappAccount = "dappAccount";
			const challenge = "4___u___dappAccount";
			seedApprovedPuzzle(challenge, dappAccount);

			const result = await invoke({
				challenge,
				dappAccount,
				email: "alice@gmail.com",
				maxEmailSubmissionCount: undefined,
				storeMetadata: true,
			});

			expect(result.verified).toBe(true);
			expect(db.countCommitmentsByNormalisedEmail).not.toHaveBeenCalled();
		});
	});

	describe("serverVerifyPuzzleCaptchaSolution client session correlation", () => {
		// clientSessionId is the last positional argument, after storeMetadata.
		const invoke = async (
			challenge: string,
			dappAccount: string,
			clientSessionId: string | undefined,
		) =>
			puzzleCaptchaManager.serverVerifyInteractiveCaptchaSolution({
				dappAccount,
				challenge,
				env: mockEnv,
				settings: {
					verifiedTimeout: 60_000,
					spamEmailDomainCheckEnabled: false,
					storeMetadata: false,
				},
				clientSessionId,
			});

		const seedApprovedPuzzle = (
			challenge: string,
			dappAccount: string,
			clientMetaData?: ClientMetaData,
		) => {
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getPuzzleCaptchaRecordByChallenge as any).mockResolvedValue(
				asPuzzleRecord({
					challenge: challenge as PoWChallengeId,
					dappAccount,
					userAccount: "user",
					result: { status: CaptchaStatus.approved },
					serverChecked: false,
					headers: { a: "1" },
					...(clientMetaData && { clientMetaData }),
				}),
			);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.updatePuzzleCaptchaRecord as any).mockResolvedValue(undefined);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(verifyRecency as any).mockImplementation(() => true);
			mockDecisionMachine(
				vi.fn().mockResolvedValue({
					decision: "allow",
					reason: undefined,
					score: 1,
				}),
			);
		};

		it("verifies when the recorded session id matches", async () => {
			const dappAccount = "dappAccount";
			const challenge = "10___u___dappAccount";
			seedApprovedPuzzle(challenge, dappAccount, {
				clientSessionId: "jti-1",
			});

			const result = await invoke(challenge, dappAccount, "jti-1");

			expect(result.verified).toBe(true);
		});

		it("rejects with CLIENT_SESSION_MISMATCH when the ids differ", async () => {
			const dappAccount = "dappAccount";
			const challenge = "11___u___dappAccount";
			seedApprovedPuzzle(challenge, dappAccount, {
				clientSessionId: "jti-1",
			});

			const result = await invoke(challenge, dappAccount, "jti-2");

			expect(result.verified).toBe(false);
			expect(db.updatePuzzleCaptchaRecord).toHaveBeenCalledWith(
				challenge,
				expect.objectContaining({
					result: {
						status: CaptchaStatus.disapproved,
						reason: ResultReason.CLIENT_SESSION_MISMATCH,
					},
				}),
			);
		});

		it("rejects when the solve carries no session id at all", async () => {
			const dappAccount = "dappAccount";
			const challenge = "12___u___dappAccount";
			seedApprovedPuzzle(challenge, dappAccount);

			const result = await invoke(challenge, dappAccount, "jti-1");

			expect(result.verified).toBe(false);
		});

		it("does not correlate when the dapp server sends no session id", async () => {
			const dappAccount = "dappAccount";
			const challenge = "13___u___dappAccount";
			seedApprovedPuzzle(challenge, dappAccount, {
				clientSessionId: "jti-1",
			});

			const result = await invoke(challenge, dappAccount, undefined);

			expect(result.verified).toBe(true);
		});
	});
});
