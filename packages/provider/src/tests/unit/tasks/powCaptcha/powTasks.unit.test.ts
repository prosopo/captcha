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
import {
	ApiParams,
	type BehavioralDataPacked,
	CaptchaStatus,
	CaptchaType,
	type ClientMetaData,
	DecisionMachineDecision,
	DetectionRuleAction,
	type DetectionRuleActions,
	FrictionlessReason,
	type IIPValidationRules,
	IPValidationAction,
	type InputBatch,
	type KeyringPair,
	POW_SEPARATOR,
	type PoWCaptchaStored,
	type PoWChallengeId,
	type RequestHeaders,
	ResultReason,
	type Session,
	WebRtcClientStatus,
	WebRtcOutcome,
	type WebRtcSignal,
} from "@prosopo/types";
import type {
	ClientRecord,
	IProviderDatabase,
	PoWCaptchaRecord,
} from "@prosopo/types-database";
import type { ProviderEnvironment } from "@prosopo/types-env";
import {
	AccessPolicyType,
	type AccessRulesStorage,
} from "@prosopo/user-access-policy";
import { embedData, getIPAddress, verifyRecency } from "@prosopo/util";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getVerdictCache } from "../../../../api/blacklistRequestInspector.js";
import { getCompositeIpAddress } from "../../../../compositeIpAddress.js";
import { applyRouter } from "../../../../tasks/frictionless/routingMachine.js";
import { PowCaptchaManager } from "../../../../tasks/powCaptcha/powTasks.js";
import {
	checkPowSignature,
	validateSolution,
} from "../../../../tasks/powCaptcha/powTasksUtils.js";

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

vi.mock("@prosopo/util-crypto", () => ({
	signatureVerify: vi.fn(),
}));

vi.mock("@polkadot/util", () => ({
	u8aToHex: vi.fn(),
	stringToHex: vi.fn(),
}));

vi.mock(
	"@prosopo/util",
	async (
		importOriginal: () => // biome-ignore lint/suspicious/noExplicitAny: <explanation>
			| Record<string, any>
			// biome-ignore lint/suspicious/noExplicitAny: <explanation>
			| PromiseLike<Record<string, any>>,
	) => {
		// biome-ignore lint/suspicious/noExplicitAny: <explanation>
		const actual = (await importOriginal()) as Record<string, any>;
		return {
			...actual,
			verifyRecency: vi.fn(),
		};
	},
);

vi.mock(
	"../../../../tasks/frictionless/routingMachine.js",
	async (importOriginal) => {
		const actual =
			await importOriginal<
				typeof import("../../../../tasks/frictionless/routingMachine.js")
			>();
		return { ...actual, applyRouter: vi.fn(actual.applyRouter) };
	},
);

vi.mock("../../../../tasks/powCaptcha/powTasksUtils.js", () => ({
	checkPowSignature: vi.fn(),
	validateSolution: vi.fn(),
	isCoordsAllZero: vi.fn(),
}));

describe("PowCaptchaManager", () => {
	let db: IProviderDatabase;
	let pair: KeyringPair;
	let powCaptchaManager: PowCaptchaManager;
	let mockEnv: ProviderEnvironment;
	// biome-ignore lint/suspicious/noExplicitAny: Test helper needs flexibility
	let originalDecide: any;

	/**
	 * Helper function to safely monkey-patch decisionMachineRunner.decide
	 * Guarantees restoration even if test assertions fail
	 */
	// biome-ignore lint/suspicious/noExplicitAny: Test helper needs flexibility
	const mockDecisionMachine = (mockFn: any) => {
		// biome-ignore lint/suspicious/noExplicitAny: Test helper needs flexibility
		originalDecide = (powCaptchaManager as any).decisionMachineRunner.decide;
		// biome-ignore lint/suspicious/noExplicitAny: Test helper needs flexibility
		(powCaptchaManager as any).decisionMachineRunner.decide = mockFn;
	};

	/**
	 * Restore the original decisionMachineRunner.decide implementation
	 */
	const restoreDecisionMachine = () => {
		if (originalDecide) {
			// biome-ignore lint/suspicious/noExplicitAny: Test helper needs flexibility
			(powCaptchaManager as any).decisionMachineRunner.decide = originalDecide;
			originalDecide = undefined;
		}
	};

	beforeEach(() => {
		// Verdict cache is a process-wide singleton — reset between
		// tests so a cached "no rule" verdict can't satisfy a lookup
		// that expects to see this test's mocked storage response.
		getVerdictCache().clear();

		db = {
			storePowCaptchaRecord: vi.fn(),
			getPowCaptchaRecordByChallenge: vi.fn(),
			updatePowCaptchaRecordResult: vi.fn(),
			updatePowCaptchaRecord: vi.fn(),
			claimPowCaptchaSubmission: vi.fn().mockResolvedValue(true),
			markDappUserPoWCommitmentsChecked: vi.fn().mockResolvedValue(1),
			getClientRecord: vi.fn(),
			getSessionRecordBySessionId: vi.fn(),
			updateSessionRecord: vi.fn(),
			getSpamEmailDomain: vi.fn(),
			countCommitmentsByNormalisedEmail: vi.fn(),
		} as unknown as IProviderDatabase;

		pair = {
			sign: vi.fn(),
			address: "testAddress",
		} as unknown as KeyringPair;

		mockEnv = {
			config: {
				ipApi: {
					apiKey: "testKey",
					baseUrl: "https://api.ipapi.is",
				},
			},
			// `serverVerifyPowCaptchaSolution` calls
			// `env.ipInfoService.lookup(ip)` when the verify call
			// passes an `ip` and the traffic filter is enabled. Tests
			// that don't care about the response can stub it with an
			// `isValid: false` payload so the filter falls through to
			// "not blocked".
			ipInfoService: {
				initialize: vi.fn().mockResolvedValue(undefined),
				isAvailable: vi.fn().mockReturnValue(true),
				lookup: vi.fn(async (ip: string) => ({
					isValid: false as const,
					error: "stubbed in test",
					ip,
				})),
			},
		} as unknown as ProviderEnvironment;

		powCaptchaManager = new PowCaptchaManager({
			db,
			pair,
			config: mockEnv.config,
		});

		vi.clearAllMocks();
	});

	afterEach(() => {
		// Always restore monkey-patched methods to prevent test pollution
		restoreDecisionMachine();
	});

	describe("getPowCaptchaChallenge", () => {
		it("should generate a PoW captcha challenge", async () => {
			const userAccount = "userAccount";
			const dappAccount = "dappAccount";
			const origin = "origin";
			const challengeRegExp = new RegExp(
				`[0-9]+___${userAccount}___${dappAccount}`,
			);

			vi.mocked(pair.sign).mockReturnValueOnce(
				new TextEncoder().encode("signedChallenge"),
			);
			vi.mocked(u8aToHex).mockReturnValueOnce("0xhexSignedChallenge");

			const result = await powCaptchaManager.getPowCaptchaChallenge(
				userAccount,
				dappAccount,
				origin,
			);

			expect(result.challenge.match(challengeRegExp)).toBeTruthy();
			expect(result.difficulty).toEqual(4);
			expect(result.providerSignature).toEqual("0xhexSignedChallenge");
			expect(pair.sign).toHaveBeenCalledWith(stringToHex(result.challenge));
		});
	});

	describe("verifyPowCaptchaSolution", () => {
		it("stores only the input an earlier submit from the page did not send", async () => {
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `123456789${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${pair.address}`;
			const ipAddress = getIPAddress("1.1.1.1");
			const input: InputBatch = {
				v: 2,
				from: 900,
				movements: [
					{ x: 1, y: 1, t: 500, dx: [], dy: [], dt: [], pk: 0, sr: 0 },
					{ x: 2, y: 2, t: 1000, dx: [], dy: [], dt: [], pk: 0, sr: 0 },
				],
				events: [
					{ x: 1, y: 1, t: 600, e: "mouseup0" },
					{ x: 2, y: 2, t: 1100, e: "mouseup0" },
				],
				marks: [
					{ t: 700, cid: "earlier", e: "submit" },
					{ t: 1200, cid: challenge, e: "submit" },
				],
			};
			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty: 4,
				dappAccount: pair.address,
				userAccount,
				requestedAtTimestamp: new Date(123456789),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.pending },
				userSubmitted: false,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(ipAddress),
				headers: {},
				ja4: "ja4",
				providerSignature: "testSignature",
				lastUpdatedTimestamp: new Date(),
				sessionId: "session-1",
			};
			vi.mocked(verifyRecency).mockReturnValue(true);
			vi.mocked(checkPowSignature).mockImplementation(() => undefined);
			vi.mocked(validateSolution).mockReturnValue(true);
			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as PoWCaptchaRecord,
			);
			vi.mocked(db.updatePowCaptchaRecordResult).mockResolvedValue(undefined);
			vi.spyOn(powCaptchaManager, "resolveBundleBySessionId").mockResolvedValue(
				{
					key: "test-key",
					innerConfig: {},
				} as unknown as Awaited<
					ReturnType<typeof powCaptchaManager.resolveBundleBySessionId>
				>,
			);
			vi.spyOn(powCaptchaManager, "decryptBehavioralData").mockResolvedValue({
				deviceCapability: "desktop",
				input,
			} as unknown as Awaited<
				ReturnType<typeof powCaptchaManager.decryptBehavioralData>
			>);

			await powCaptchaManager.verifyPowCaptchaSolution({
				challenge,
				providerChallengeSignature: "testSignature",
				nonce: 12345,
				timeout: 1000,
				userTimestampSignature: "testTimestampSignature",
				ipAddress,
				behavioralData: "encrypted-blob",
			});

			const stored = vi
				.mocked(db.updatePowCaptchaRecord)
				.mock.calls.find(([, patch]) => patch.input)?.[1].input;
			expect(stored?.movements.map((path) => path.t)).toEqual([1000]);
			expect(stored?.events.map((event) => event.t)).toEqual([1100]);
			expect(stored?.marks?.map((mark) => mark.cid)).toEqual([challenge]);
		});

		it("should verify a valid PoW captcha solution", async () => {
			const requestedAtTimestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${requestedAtTimestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${pair.address}`;
			const difficulty = 4;
			const providerSignature = "testSignature";
			const userSignature = "testTimestampSignature";
			const nonce = 12345;
			const timeout = 1000;
			const ipAddress = getIPAddress("1.1.1.1");
			const headers: RequestHeaders = { a: "1", b: "2", c: "3" };
			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty,
				dappAccount: pair.address,
				userAccount,
				requestedAtTimestamp: new Date(requestedAtTimestamp),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.pending },
				userSubmitted: false,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(ipAddress),
				headers,
				ja4: "ja4",
				providerSignature,
				lastUpdatedTimestamp: new Date(),
			};
			vi.mocked(verifyRecency).mockImplementation(() => true);
			vi.mocked(checkPowSignature).mockImplementation(() => undefined);
			vi.mocked(validateSolution).mockImplementation(() => true);
			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as PoWCaptchaRecord,
			);
			vi.mocked(db.updatePowCaptchaRecordResult).mockResolvedValue(undefined);
			vi.mocked(db.markDappUserPoWCommitmentsChecked).mockResolvedValue(1);

			const result = await powCaptchaManager.verifyPowCaptchaSolution({
				challenge,
				providerChallengeSignature: providerSignature,
				nonce,
				timeout,
				userTimestampSignature: userSignature,
				ipAddress,
			});

			expect(result.verified).toBe(true);

			// Will cause build to fail if args change
			const verifyRecencyArgs: Parameters<typeof verifyRecency> = [
				challenge,
				timeout,
			];

			const checKPowSignatureArgs1: Parameters<typeof checkPowSignature> = [
				requestedAtTimestamp.toString(),
				userSignature,
				userAccount,
				ApiParams.timestamp,
			];

			expect(checkPowSignature).toHaveBeenCalledWith(...checKPowSignatureArgs1);

			const checKPowSignatureArgs2: Parameters<typeof checkPowSignature> = [
				challenge,
				providerSignature,
				pair.address,
				ApiParams.challenge,
			];

			expect(checkPowSignature).toHaveBeenCalledWith(...checKPowSignatureArgs2);

			const validateSolutionArgs: Parameters<typeof validateSolution> = [
				nonce,
				challenge,
				difficulty,
			];

			expect(validateSolution).toHaveBeenCalledWith(...validateSolutionArgs);

			const updatePowCaptchaRecordArgs: Parameters<
				typeof db.updatePowCaptchaRecordResult
			>[0] = {
				challenge,
				result: { status: CaptchaStatus.approved },
				serverChecked: false,
				userSubmitted: true,
				userSignature,
			};

			expect(db.updatePowCaptchaRecordResult).toHaveBeenCalledWith(
				updatePowCaptchaRecordArgs,
			);
		});

		it("refuses a resubmission so a server-checked token cannot be re-armed", async () => {
			const requestedAtTimestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${requestedAtTimestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${pair.address}`;
			const ipAddress = getIPAddress("1.1.1.1");
			const headers: RequestHeaders = { a: "1" };
			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty: 4,
				dappAccount: pair.address,
				userAccount,
				requestedAtTimestamp: new Date(requestedAtTimestamp),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.approved },
				userSubmitted: true,
				serverChecked: true,
				ipAddress: getCompositeIpAddress(ipAddress),
				headers,
				ja4: "ja4",
				providerSignature: "testSignature",
				lastUpdatedTimestamp: new Date(),
			};
			vi.mocked(verifyRecency).mockImplementation(() => true);
			vi.mocked(checkPowSignature).mockImplementation(() => undefined);
			vi.mocked(validateSolution).mockImplementation(() => true);
			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as PoWCaptchaRecord,
			);

			const result = await powCaptchaManager.verifyPowCaptchaSolution({
				challenge,
				providerChallengeSignature: "testSignature",
				nonce: 12345,
				timeout: 1000,
				userTimestampSignature: "testTimestampSignature",
				ipAddress,
			});

			expect(result.verified).toBe(false);
			expect(db.updatePowCaptchaRecordResult).not.toHaveBeenCalled();
			expect(db.updatePowCaptchaRecord).not.toHaveBeenCalled();
		});

		it("should throw an error if PoW captcha solution is invalid", async () => {
			const challenge: PoWChallengeId = `${12345}${POW_SEPARATOR}userAccount${POW_SEPARATOR}dappAccount`;
			const difficulty = 4;
			const signature = "testSignature";
			const nonce = 12345;
			const timeout = 1000;
			const timestampSignature = "testTimestampSignature";
			const ipAddress = getIPAddress("1.1.1.1");
			const headers: RequestHeaders = { a: "1", b: "2", c: "3" };
			const challengeRecord: PoWCaptchaStored = {
				challenge,
				dappAccount: pair.address,
				userAccount: "testUserAccount",
				requestedAtTimestamp: new Date(12345),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.pending },
				userSubmitted: false,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(ipAddress),
				headers,
				ja4: "ja4",
				providerSignature: "testSignature",
				difficulty,
				lastUpdatedTimestamp: new Date(0),
			};
			vi.mocked(verifyRecency).mockImplementation(() => {
				return true;
			});

			// biome-ignore lint/suspicious/noExplicitAny: <explanation>
			(db.getPowCaptchaRecordByChallenge as any).mockResolvedValue(
				challengeRecord,
			);

			vi.mocked(validateSolution).mockImplementation(() => false);

			expect(
				(
					await powCaptchaManager.verifyPowCaptchaSolution({
						challenge,
						providerChallengeSignature: signature,
						nonce,
						timeout,
						userTimestampSignature: timestampSignature,
						ipAddress,
					})
				).verified,
			).toBe(false);
		});

		it.each(["12abc", "", "-1", "1.5"])(
			"rejects a challenge whose timestamp is %j instead of verifying against NaN",
			async (timestamp) => {
				const challenge =
					`${timestamp}${POW_SEPARATOR}userAccount${POW_SEPARATOR}dappAccount` as PoWChallengeId;
				await expect(
					powCaptchaManager.verifyPowCaptchaSolution({
						challenge,
						providerChallengeSignature: "testSignature",
						nonce: 12345,
						timeout: 1000,
						userTimestampSignature: "testTimestampSignature",
						ipAddress: getIPAddress("1.1.1.1"),
					}),
				).rejects.toMatchObject({
					code: "INVALID_TIMESTAMP",
					errorSite: "PROV-96",
				});
				expect(db.getPowCaptchaRecordByChallenge).not.toHaveBeenCalled();
			},
		);

		it("auto-fails with CAPTCHA_INVALID_SALT when salt decodes to invalid coords", async () => {
			const challenge: PoWChallengeId = `${12345}${POW_SEPARATOR}userAccount${POW_SEPARATOR}dappAccount`;
			const difficulty = 4;
			const signature = "testSignature";
			const nonce = 12345;
			const timeout = 1000;
			const timestampSignature = "testTimestampSignature";
			const ipAddress = getIPAddress("1.1.1.1");
			const headers: RequestHeaders = { a: "1", b: "2", c: "3" };
			const challengeRecord: PoWCaptchaStored = {
				challenge,
				dappAccount: pair.address,
				userAccount: "testUserAccount",
				requestedAtTimestamp: new Date(12345),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.pending },
				userSubmitted: false,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(ipAddress),
				headers,
				ja4: "ja4",
				providerSignature: "testSignature",
				difficulty,
				lastUpdatedTimestamp: new Date(0),
			};
			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as PoWCaptchaRecord,
			);
			vi.mocked(db.updatePowCaptchaRecordResult).mockResolvedValue(undefined);

			const malformedSalt = "0x010200";

			const result = await powCaptchaManager.verifyPowCaptchaSolution({
				challenge,
				providerChallengeSignature: signature,
				nonce,
				timeout,
				userTimestampSignature: timestampSignature,
				ipAddress,
				salt: malformedSalt,
			});

			expect(result.verified).toBe(false);
			expect(db.updatePowCaptchaRecordResult).toHaveBeenCalledWith({
				challenge,
				result: {
					status: CaptchaStatus.disapproved,
					reason: ResultReason.CAPTCHA_INVALID_SALT,
				},
				serverChecked: false,
				userSubmitted: true,
				userSignature: timestampSignature,
			});
			const [{ coords }] = vi.mocked(db.updatePowCaptchaRecordResult).mock
				.calls[0] ?? [{}];
			expect(coords).toBeUndefined();
			expect(verifyRecency).not.toHaveBeenCalled();
			expect(validateSolution).not.toHaveBeenCalled();
		});

		it("escalates a verified solve to an image captcha when coords are missing and a session is linked", async () => {
			const requestedAtTimestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${requestedAtTimestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${pair.address}`;
			const difficulty = 4;
			const providerSignature = "testSignature";
			const userSignature = "testTimestampSignature";
			const nonce = 12345;
			const timeout = 1000;
			const ipAddress = getIPAddress("1.1.1.1");
			const headers: RequestHeaders = { a: "1", b: "2", c: "3" };
			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty,
				dappAccount: pair.address,
				userAccount,
				requestedAtTimestamp: new Date(requestedAtTimestamp),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.pending },
				userSubmitted: false,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(ipAddress),
				headers,
				ja4: "ja4",
				providerSignature,
				lastUpdatedTimestamp: new Date(),
				sessionId: "linked-session-id",
			};
			vi.mocked(verifyRecency).mockReturnValue(true);
			vi.mocked(checkPowSignature).mockImplementation(() => undefined);
			vi.mocked(validateSolution).mockReturnValue(true);
			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as unknown as PoWCaptchaRecord,
			);
			vi.mocked(db.updatePowCaptchaRecordResult).mockResolvedValue(undefined);
			vi.mocked(db.getSessionRecordBySessionId).mockResolvedValue(undefined);

			const result = await powCaptchaManager.verifyPowCaptchaSolution({
				challenge,
				providerChallengeSignature: providerSignature,
				nonce,
				timeout,
				userTimestampSignature: userSignature,
				ipAddress,
			});

			expect(result.verified).toBe(true);
			expect(result.routingOutput).toEqual({
				captchaType: CaptchaType.image,
				reason: FrictionlessReason.MISSING_COORDINATES,
			});
		});

		it("does not escalate a verified solve with missing coords when no session is linked", async () => {
			const requestedAtTimestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${requestedAtTimestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${pair.address}`;
			const difficulty = 4;
			const providerSignature = "testSignature";
			const userSignature = "testTimestampSignature";
			const nonce = 12345;
			const timeout = 1000;
			const ipAddress = getIPAddress("1.1.1.1");
			const headers: RequestHeaders = { a: "1", b: "2", c: "3" };
			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty,
				dappAccount: pair.address,
				userAccount,
				requestedAtTimestamp: new Date(requestedAtTimestamp),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.pending },
				userSubmitted: false,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(ipAddress),
				headers,
				ja4: "ja4",
				providerSignature,
				lastUpdatedTimestamp: new Date(),
			};
			vi.mocked(verifyRecency).mockReturnValue(true);
			vi.mocked(checkPowSignature).mockImplementation(() => undefined);
			vi.mocked(validateSolution).mockReturnValue(true);
			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as unknown as PoWCaptchaRecord,
			);
			vi.mocked(db.updatePowCaptchaRecordResult).mockResolvedValue(undefined);

			const result = await powCaptchaManager.verifyPowCaptchaSolution({
				challenge,
				providerChallengeSignature: providerSignature,
				nonce,
				timeout,
				userTimestampSignature: userSignature,
				ipAddress,
			});

			expect(result.verified).toBe(true);
			expect(result.routingOutput).toBeUndefined();
		});

		/**
		 * The IP that asked for the challenge against the IP that solved it.
		 * A challenge carries no binding to where it came from, so a solved
		 * one can be handed to any host that wants a free pass; escalating
		 * rather than denying keeps a mid-solve mobile handoff working.
		 */
		describe("solve from a different address", () => {
			const requestedAtTimestamp = 123456789;
			const userAccount = "testUserAccount";
			const difficulty = 4;
			const providerSignature = "testSignature";
			const userSignature = "testTimestampSignature";
			const nonce = 12345;
			const timeout = 1000;
			const headers: RequestHeaders = { a: "1", b: "2", c: "3" };
			// Real widget salts carry the checkbox click position; without one
			// the missing-coords rule would escalate on its own and these
			// tests would prove nothing.
			const saltWithCoords = embedData(
				"0x0101010101010101010101010101010101010101010101010101010101010101",
				[120, 45],
			);

			const solveFrom = async (
				issuedIp: string,
				solvedIp: string,
				// null, not undefined: an explicit undefined would fall back to
				// the default and quietly link a session anyway.
				sessionId: string | null = "linked-session-id",
			) => {
				const challenge: PoWChallengeId = `${requestedAtTimestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${pair.address}`;
				const challengeRecord: PoWCaptchaStored = {
					challenge,
					difficulty,
					dappAccount: pair.address,
					userAccount,
					requestedAtTimestamp: new Date(requestedAtTimestamp),
					submittedAtTimestamp: new Date(),
					result: { status: CaptchaStatus.pending },
					userSubmitted: false,
					serverChecked: false,
					ipAddress: getCompositeIpAddress(getIPAddress(issuedIp)),
					headers,
					ja4: "ja4",
					providerSignature,
					lastUpdatedTimestamp: new Date(),
					...(sessionId ? { sessionId } : {}),
				};
				vi.mocked(verifyRecency).mockReturnValue(true);
				vi.mocked(checkPowSignature).mockImplementation(() => undefined);
				vi.mocked(validateSolution).mockReturnValue(true);
				vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
					challengeRecord as unknown as PoWCaptchaRecord,
				);
				vi.mocked(db.updatePowCaptchaRecordResult).mockResolvedValue(undefined);
				vi.mocked(db.getSessionRecordBySessionId).mockResolvedValue(undefined);

				// A salt carrying coords, so the missing-coords rule cannot be
				// what produces the escalation under test.
				return powCaptchaManager.verifyPowCaptchaSolution({
					challenge,
					providerChallengeSignature: providerSignature,
					nonce,
					timeout,
					userTimestampSignature: userSignature,
					ipAddress: getIPAddress(solvedIp),
					salt: saltWithCoords,
				});
			};

			it("escalates to an image captcha when the address changed", async () => {
				const result = await solveFrom("1.1.1.1", "2.2.2.2");

				expect(result.verified).toBe(true);
				expect(result.routingOutput).toEqual({
					captchaType: CaptchaType.image,
					reason: FrictionlessReason.IP_CHANGED,
				});
			});

			it("passes a solve from the address that was issued the challenge", async () => {
				const result = await solveFrom("1.1.1.1", "1.1.1.1");

				expect(result.verified).toBe(true);
				expect(result.routingOutput).toBeUndefined();
			});

			it("passes an IPv6 client whose interface identifier rotated", async () => {
				// RFC 8981 privacy extensions change the low 64 bits on an
				// otherwise unchanged connection; only the /64 is compared.
				const result = await solveFrom(
					"2001:db8:abcd:1234::1",
					"2001:db8:abcd:1234:9f3a:2b01:cc:77",
				);

				expect(result.verified).toBe(true);
				expect(result.routingOutput).toBeUndefined();
			});

			it("escalates an IPv6 client that moved to a different /64", async () => {
				const result = await solveFrom(
					"2001:db8:abcd:1234::1",
					"2001:db8:abcd:5678::1",
				);

				expect(result.routingOutput).toEqual({
					captchaType: CaptchaType.image,
					reason: FrictionlessReason.IP_CHANGED,
				});
			});

			it("does not escalate when no session is linked", async () => {
				// Escalation carries the originating session forward; without
				// one there is nothing to escalate into.
				const result = await solveFrom("1.1.1.1", "2.2.2.2", null);

				expect(result.verified).toBe(true);
				expect(result.routingOutput).toBeUndefined();
			});

			it("reports missing coords ahead of a changed address when both fire", async () => {
				const challenge: PoWChallengeId = `${requestedAtTimestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${pair.address}`;
				const challengeRecord: PoWCaptchaStored = {
					challenge,
					difficulty,
					dappAccount: pair.address,
					userAccount,
					requestedAtTimestamp: new Date(requestedAtTimestamp),
					submittedAtTimestamp: new Date(),
					result: { status: CaptchaStatus.pending },
					userSubmitted: false,
					serverChecked: false,
					ipAddress: getCompositeIpAddress(getIPAddress("1.1.1.1")),
					headers,
					ja4: "ja4",
					providerSignature,
					lastUpdatedTimestamp: new Date(),
					sessionId: "linked-session-id",
				};
				vi.mocked(verifyRecency).mockReturnValue(true);
				vi.mocked(checkPowSignature).mockImplementation(() => undefined);
				vi.mocked(validateSolution).mockReturnValue(true);
				vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
					challengeRecord as unknown as PoWCaptchaRecord,
				);
				vi.mocked(db.updatePowCaptchaRecordResult).mockResolvedValue(undefined);
				vi.mocked(db.getSessionRecordBySessionId).mockResolvedValue(undefined);

				const result = await powCaptchaManager.verifyPowCaptchaSolution({
					challenge,
					providerChallengeSignature: providerSignature,
					nonce,
					timeout,
					userTimestampSignature: userSignature,
					ipAddress: getIPAddress("2.2.2.2"),
				});

				expect(result.routingOutput).toEqual({
					captchaType: CaptchaType.image,
					reason: FrictionlessReason.MISSING_COORDINATES,
				});
			});
		});

		describe("missing coords after routing already chose a visual challenge", () => {
			it.each([
				CaptchaType.image,
				CaptchaType.puzzle,
				CaptchaType.iconOrder,
			] as const)(
				"keeps the %s challenge routing chose",
				async (routedType) => {
					const requestedAtTimestamp = 123456789;
					const userAccount = "testUserAccount";
					const providerSignature = "testSignature";
					const headers: RequestHeaders = { a: "1", b: "2", c: "3" };
					const ipAddress = getIPAddress("1.1.1.1");
					const challenge: PoWChallengeId = `${requestedAtTimestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${pair.address}`;
					const challengeRecord: PoWCaptchaStored = {
						challenge,
						difficulty: 4,
						dappAccount: pair.address,
						userAccount,
						requestedAtTimestamp: new Date(requestedAtTimestamp),
						submittedAtTimestamp: new Date(),
						result: { status: CaptchaStatus.pending },
						userSubmitted: false,
						serverChecked: false,
						ipAddress: getCompositeIpAddress(ipAddress),
						headers,
						ja4: "ja4",
						providerSignature,
						lastUpdatedTimestamp: new Date(),
						sessionId: "linked-session-id",
					};
					const sessionRecord: Partial<Session> = {
						sessionId: "linked-session-id",
						scoreComponents: { baseScore: 0.5 },
					};
					vi.mocked(verifyRecency).mockReturnValue(true);
					vi.mocked(checkPowSignature).mockImplementation(() => undefined);
					vi.mocked(validateSolution).mockReturnValue(true);
					vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
						challengeRecord as unknown as PoWCaptchaRecord,
					);
					vi.mocked(db.updatePowCaptchaRecordResult).mockResolvedValue(
						undefined,
					);
					vi.mocked(db.getSessionRecordBySessionId).mockResolvedValue(
						sessionRecord as Session,
					);
					vi.mocked(applyRouter).mockResolvedValueOnce({
						captchaType: routedType,
					});
					powCaptchaManager.setPostPowContext({
						ip: "1.1.1.1",
						device: { userAgent: "", headers },
						raw: { headers, userAgent: "" },
					});

					const result = await powCaptchaManager.verifyPowCaptchaSolution({
						challenge,
						providerChallengeSignature: providerSignature,
						nonce: 12345,
						timeout: 1000,
						userTimestampSignature: "testTimestampSignature",
						ipAddress,
					});

					expect(result.verified).toBe(true);
					expect(result.routingOutput).toEqual({ captchaType: routedType });
				},
			);
		});
	});

	describe("post-PoW routing detector data", () => {
		it("hands the router the bag with any data the submission carried", async () => {
			const requestedAtTimestamp = 123456789;
			const userAccount = "testUserAccount";
			const providerSignature = "testSignature";
			const headers: RequestHeaders = { a: "1" };
			const ipAddress = getIPAddress("1.1.1.1");
			const challenge: PoWChallengeId = `${requestedAtTimestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${pair.address}`;
			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty: 4,
				dappAccount: pair.address,
				userAccount,
				requestedAtTimestamp: new Date(requestedAtTimestamp),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.pending },
				userSubmitted: false,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(ipAddress),
				headers,
				ja4: "ja4",
				providerSignature,
				lastUpdatedTimestamp: new Date(),
				sessionId: "linked-session-id",
			};
			const sessionRecord: Partial<Session> = {
				sessionId: "linked-session-id",
				scoreComponents: { baseScore: 0.5 },
				d: { b: { first: ["x"] } },
				dSubmit: { b: { second: ["y"] } },
			};
			vi.mocked(verifyRecency).mockReturnValue(true);
			vi.mocked(checkPowSignature).mockImplementation(() => undefined);
			vi.mocked(validateSolution).mockReturnValue(true);
			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as unknown as PoWCaptchaRecord,
			);
			vi.mocked(db.updatePowCaptchaRecordResult).mockResolvedValue(undefined);
			vi.mocked(db.getSessionRecordBySessionId).mockResolvedValue(
				sessionRecord as Session,
			);
			vi.mocked(applyRouter).mockResolvedValueOnce({
				captchaType: CaptchaType.pow,
			});
			powCaptchaManager.setPostPowContext({
				ip: "1.1.1.1",
				device: { userAgent: "", headers },
				raw: { headers, userAgent: "" },
			});

			await powCaptchaManager.verifyPowCaptchaSolution({
				challenge,
				providerChallengeSignature: providerSignature,
				nonce: 12345,
				timeout: 1000,
				userTimestampSignature: "testTimestampSignature",
				ipAddress,
			});

			expect(vi.mocked(applyRouter).mock.lastCall?.[0]).toMatchObject({
				ctx: { d: { b: { first: ["x"], second: ["y"] } } },
			});
		});

		it("hands the router the solve's coords, the frame flag and the site's profile", async () => {
			const requestedAtTimestamp = 123456789;
			const userAccount = "testUserAccount";
			const providerSignature = "testSignature";
			const headers: RequestHeaders = { a: "1" };
			const ipAddress = getIPAddress("1.1.1.1");
			const challenge: PoWChallengeId = `${requestedAtTimestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${pair.address}`;
			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty: 4,
				dappAccount: pair.address,
				userAccount,
				requestedAtTimestamp: new Date(requestedAtTimestamp),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.pending },
				userSubmitted: false,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(ipAddress),
				headers,
				ja4: "ja4",
				providerSignature,
				lastUpdatedTimestamp: new Date(),
				sessionId: "linked-session-id",
			};
			const sessionRecord: Partial<Session> = {
				sessionId: "linked-session-id",
				scoreComponents: { baseScore: 0.5 },
				iFrame: false,
			};
			const siteProfile: Record<string, unknown> = { a: { b: 1 } };
			vi.mocked(verifyRecency).mockReturnValue(true);
			vi.mocked(checkPowSignature).mockImplementation(() => undefined);
			vi.mocked(validateSolution).mockReturnValue(true);
			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as unknown as PoWCaptchaRecord,
			);
			vi.mocked(db.updatePowCaptchaRecordResult).mockResolvedValue(undefined);
			vi.mocked(db.getSessionRecordBySessionId).mockResolvedValue(
				sessionRecord as Session,
			);
			vi.mocked(applyRouter).mockResolvedValueOnce({
				captchaType: CaptchaType.pow,
			});
			powCaptchaManager.setPostPowContext({
				ip: "1.1.1.1",
				device: { userAgent: "", headers },
				raw: { headers, userAgent: "", siteProfile },
			});

			await powCaptchaManager.verifyPowCaptchaSolution({
				challenge,
				providerChallengeSignature: providerSignature,
				nonce: 12345,
				timeout: 1000,
				userTimestampSignature: "testTimestampSignature",
				ipAddress,
				salt: embedData(
					"0x0101010101010101010101010101010101010101010101010101010101010101",
					[120, 45],
				),
			});

			expect(vi.mocked(applyRouter).mock.lastCall?.[0]).toMatchObject({
				ctx: {
					raw: { coords: [[[120, 45]]], iFrame: false, siteProfile },
				},
			});
		});
	});

	describe("serverVerifyPowCaptchaSolution", () => {
		it("should verify a valid PoW captcha solution on the server", async () => {
			const dappAccount = "dappAccount";
			const timestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;
			const timeout = 1000;
			const challengeRecord: Partial<PoWCaptchaStored> = {
				challenge,
				dappAccount,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(),
				serverChecked: false,
				result: { status: CaptchaStatus.approved },
				ipAddress: getCompositeIpAddress(getIPAddress("1.1.1.1")),
			};
			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as PoWCaptchaRecord,
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);

			const result = await powCaptchaManager.serverVerifyPowCaptchaSolution({
				dappAccount,
				challenge,
				env: mockEnv,
				settings: { verifiedTimeout: timeout },
			});

			expect(result.verified).toBe(true);
			expect(db.getPowCaptchaRecordByChallenge).toHaveBeenCalledWith(challenge);

			const markDappUserPoWCommitmentsCheckedArgs: Parameters<
				typeof db.markDappUserPoWCommitmentsChecked
			> = [[challenge]];

			expect(db.markDappUserPoWCommitmentsChecked).toHaveBeenCalledWith(
				...markDappUserPoWCommitmentsCheckedArgs,
			);
		});

		it("should return the record's sessionId, on both the verified and already-checked paths", async () => {
			const dappAccount = "dappAccount";
			const timestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;
			const timeout = 1000;
			const challengeRecord: Partial<PoWCaptchaStored> = {
				challenge,
				dappAccount,
				userAccount,
				sessionId: "session-abc",
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(),
				serverChecked: false,
				result: { status: CaptchaStatus.approved },
				ipAddress: getCompositeIpAddress(getIPAddress("1.1.1.1")),
			};
			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as PoWCaptchaRecord,
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);

			const verified = await powCaptchaManager.serverVerifyPowCaptchaSolution({
				dappAccount,
				challenge,
				env: mockEnv,
				settings: { verifiedTimeout: timeout },
			});
			expect(verified.verified).toBe(true);
			expect(verified.sessionId).toBe("session-abc");

			// A replay exits before the session is ever loaded, but the record
			// it read still carries the id.
			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue({
				...challengeRecord,
				serverChecked: true,
			} as PoWCaptchaRecord);
			const replayed = await powCaptchaManager.serverVerifyPowCaptchaSolution({
				dappAccount,
				challenge,
				env: mockEnv,
				settings: { verifiedTimeout: timeout },
			});
			expect(replayed.verified).toBe(false);
			expect(replayed.sessionId).toBe("session-abc");
		});

		it("answers without waiting for the bookkeeping writes", async () => {
			const dappAccount = "dappAccount";
			const timestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;
			const challengeRecord: Partial<PoWCaptchaStored> = {
				challenge,
				dappAccount,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(),
				serverChecked: false,
				result: { status: CaptchaStatus.approved },
				ipAddress: getCompositeIpAddress(getIPAddress("1.1.1.1")),
			};
			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as PoWCaptchaRecord,
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);
			vi.mocked(db.updatePowCaptchaRecord).mockReturnValue(
				new Promise<void>(() => {}),
			);

			const result = await powCaptchaManager.serverVerifyPowCaptchaSolution({
				dappAccount,
				challenge,
				env: mockEnv,
				settings: { verifiedTimeout: 1000 },
				ip: "1.1.1.1",
			});

			expect(result.verified).toBe(true);
			expect(db.updatePowCaptchaRecord).toHaveBeenCalledWith(challenge, {
				providedIp: getCompositeIpAddress("1.1.1.1"),
			});
		});

		it("refuses a verify that lost the server-check claim to a concurrent verify", async () => {
			const dappAccount = "dappAccount";
			const timestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;
			// Both verifies read the record before either marked it checked.
			const challengeRecord: Partial<PoWCaptchaStored> = {
				challenge,
				dappAccount,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(),
				serverChecked: false,
				result: { status: CaptchaStatus.approved },
				ipAddress: getCompositeIpAddress(getIPAddress("1.1.1.1")),
			};
			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as PoWCaptchaRecord,
			);
			vi.mocked(db.markDappUserPoWCommitmentsChecked).mockResolvedValue(0);

			const result = await powCaptchaManager.serverVerifyPowCaptchaSolution({
				dappAccount,
				challenge,
				env: mockEnv,
				settings: { verifiedTimeout: 1000 },
			});

			expect(result.verified).toBe(false);
			expect(result.reason).toBe("API.USER_ALREADY_VERIFIED");
		});

		it("should return verified:false if a challenge cannot be found", async () => {
			const dappAccount = "dappAccount";
			const timestamp = 123456678;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;
			const timeout = 1000;
			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(null);

			const result = await powCaptchaManager.serverVerifyPowCaptchaSolution({
				dappAccount,
				challenge,
				env: mockEnv,
				settings: { verifiedTimeout: timeout },
			});
			expect(result.verified).toBe(false);

			expect(db.getPowCaptchaRecordByChallenge).toHaveBeenCalledWith(challenge);
		});

		it("returns verified:false, not an error, when the challenge was never approved", async () => {
			const dappAccount = "dappAccount";
			const timestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;
			const challengeRecord: Partial<PoWCaptchaStored> = {
				challenge,
				dappAccount,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				serverChecked: false,
				result: {
					status: CaptchaStatus.disapproved,
					reason: ResultReason.CAPTCHA_INVALID_SOLUTION,
				},
				sessionId: "unapproved-session",
			};
			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as PoWCaptchaRecord,
			);

			const result = await powCaptchaManager.serverVerifyPowCaptchaSolution({
				dappAccount,
				challenge,
				env: mockEnv,
				settings: { verifiedTimeout: 1000 },
			});

			expect(result).toEqual({
				verified: false,
				reason: "CAPTCHA.INVALID_SOLUTION",
				sessionId: "unapproved-session",
			});
			expect(db.markDappUserPoWCommitmentsChecked).not.toHaveBeenCalled();
		});

		it("returns a score of exactly 0 rather than dropping it", async () => {
			const dappAccount = "dappAccount";
			const timestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;
			const sessionId = "zero-score-session";
			const challengeRecord: Partial<PoWCaptchaStored> = {
				challenge,
				dappAccount,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(),
				serverChecked: false,
				result: { status: CaptchaStatus.approved },
				ipAddress: getCompositeIpAddress(getIPAddress("1.1.1.1")),
				sessionId,
			};
			const sessionRecord: Session = {
				sessionId,
				createdAt: new Date(),
				token: "test-token",
				score: 0,
				threshold: 0.5,
				scoreComponents: { baseScore: 0 },
				ipAddress: getCompositeIpAddress(getIPAddress("1.1.1.1")),
				captchaType: CaptchaType.pow,
				webView: false,
				iFrame: false,
				decryptedHeadHash: "h".repeat(16),
			};
			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as PoWCaptchaRecord,
			);
			vi.mocked(db.getSessionRecordBySessionId).mockResolvedValue(
				sessionRecord,
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);

			const result = await powCaptchaManager.serverVerifyPowCaptchaSolution({
				dappAccount,
				challenge,
				env: mockEnv,
				settings: { verifiedTimeout: 1000 },
			});

			expect(result).toEqual({ verified: true, score: 0, sessionId });
		});

		it("should return verified:false when user is blocked by access policy", async () => {
			const dappAccount = "dappAccount";
			const timestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;
			const timeout = 1000;
			const ipAddress = getIPAddress("1.1.1.1");
			const headers: RequestHeaders = { a: "1", b: "2", c: "3" };
			const sessionId = "test-session-id";
			const decryptedHeadHash = "abc123def456";

			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty: 4,
				dappAccount,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.approved },
				userSubmitted: true,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(ipAddress),
				headers,
				ja4: "ja4",
				providerSignature: "testSignature",
				lastUpdatedTimestamp: new Date(),
				sessionId,
			};

			const sessionRecord: Session = {
				sessionId,
				createdAt: new Date(),
				token: "test-token",
				score: 0.5,
				threshold: 0.5,
				scoreComponents: { baseScore: 0.5 },
				ipAddress: getCompositeIpAddress(ipAddress),
				captchaType: CaptchaType.pow,
				webView: false,
				iFrame: false,
				decryptedHeadHash,
			};

			// Mock the user access rules storage with a Block policy (no captchaType = hard block)
			const mockAccessRulesStorage: AccessRulesStorage = {
				findRules: vi.fn().mockResolvedValue([
					{
						type: AccessPolicyType.Block,
						headHash: decryptedHeadHash,
						// No captchaType - this should be treated as hard block
					},
				]),
				insertRules: vi.fn(),
				deleteRules: vi.fn(),
				deleteAllRules: vi.fn(),
				fetchRules: vi.fn(),
				getMissingRuleIds: vi.fn(),
				findRuleIds: vi.fn(),
				fetchAllRuleIds: vi.fn(),
			};

			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as PoWCaptchaRecord,
			);
			vi.mocked(db.getSessionRecordBySessionId).mockResolvedValue(
				sessionRecord,
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);

			const result = await powCaptchaManager.serverVerifyPowCaptchaSolution({
				dappAccount,
				challenge,
				env: mockEnv,
				settings: { verifiedTimeout: timeout },
				userAccessRulesStorage: mockAccessRulesStorage,
			});

			expect(result.verified).toBe(false);
			// The rule that did it is stamped onto the session, so the audit
			// row for this verify-time block can name the policy rather than
			// just showing ACCESS_POLICY_BLOCK. This is the `deferToVerify`
			// landing site, where "why was I rejected?" is least obvious.
			expect(db.updateSessionRecord).toHaveBeenCalledWith(
				sessionId,
				expect.objectContaining({
					blocked: true,
					matchedRule: expect.objectContaining({
						policyType: AccessPolicyType.Block,
						conditions: [{ field: "headHash", value: decryptedHeadHash }],
					}),
				}),
				true,
			);
		});

		it("should not block when access policy has captchaType (not a hard block)", async () => {
			const dappAccount = "dappAccount";
			const timestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;
			const timeout = 1000;
			const ipAddress = getIPAddress("1.1.1.1");
			const headers: RequestHeaders = { a: "1", b: "2", c: "3" };
			const sessionId = "test-session-id";
			const decryptedHeadHash = "abc123def456";

			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty: 4,
				dappAccount,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.approved },
				userSubmitted: true,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(ipAddress),
				headers,
				ja4: "ja4",
				providerSignature: "testSignature",
				lastUpdatedTimestamp: new Date(),
				sessionId,
			};

			const sessionRecord: Session = {
				sessionId,
				createdAt: new Date(),
				token: "test-token",
				score: 0.5,
				threshold: 0.5,
				scoreComponents: { baseScore: 0.5 },
				ipAddress: getCompositeIpAddress(ipAddress),
				captchaType: CaptchaType.pow,
				webView: false,
				iFrame: false,
				decryptedHeadHash,
			};

			// Mock the user access rules storage with a Block policy that has captchaType
			// This should NOT be treated as a hard block
			const mockAccessRulesStorage: AccessRulesStorage = {
				findRules: vi.fn().mockResolvedValue([
					{
						type: AccessPolicyType.Block,
						headHash: decryptedHeadHash,
						captchaType: CaptchaType.image, // Has captchaType - should be ignored for hard blocking
					},
				]),
				insertRules: vi.fn(),
				deleteRules: vi.fn(),
				deleteAllRules: vi.fn(),
				fetchRules: vi.fn(),
				getMissingRuleIds: vi.fn(),
				findRuleIds: vi.fn(),
				fetchAllRuleIds: vi.fn(),
			};

			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as PoWCaptchaRecord,
			);
			vi.mocked(db.getSessionRecordBySessionId).mockResolvedValue(
				sessionRecord,
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);

			const result = await powCaptchaManager.serverVerifyPowCaptchaSolution({
				dappAccount,
				challenge,
				env: mockEnv,
				settings: { verifiedTimeout: timeout },
				userAccessRulesStorage: mockAccessRulesStorage,
			});

			// Should pass since the Block policy has captchaType (not a hard block)
			expect(result.verified).toBe(true);
		});

		it("should verify successfully when no blocking access policy exists", async () => {
			const dappAccount = "dappAccount";
			const timestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;
			const timeout = 1000;
			const ipAddress = getIPAddress("1.1.1.1");
			const headers: RequestHeaders = { a: "1", b: "2", c: "3" };

			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty: 4,
				dappAccount,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.approved },
				userSubmitted: true,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(ipAddress),
				headers,
				ja4: "ja4",
				providerSignature: "testSignature",
				lastUpdatedTimestamp: new Date(),
			};

			// Mock the user access rules storage with empty rules (no blocking policy)
			const mockAccessRulesStorage: AccessRulesStorage = {
				findRules: vi.fn().mockResolvedValue([]),
				insertRules: vi.fn(),
				deleteRules: vi.fn(),
				deleteAllRules: vi.fn(),
				fetchRules: vi.fn(),
				getMissingRuleIds: vi.fn(),
				findRuleIds: vi.fn(),
				fetchAllRuleIds: vi.fn(),
			};

			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as PoWCaptchaRecord,
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);

			const result = await powCaptchaManager.serverVerifyPowCaptchaSolution({
				dappAccount,
				challenge,
				env: mockEnv,
				settings: { verifiedTimeout: timeout },
				userAccessRulesStorage: mockAccessRulesStorage,
			});

			expect(result.verified).toBe(true);
		});
	});

	describe("serverVerifyPowCaptchaSolution with decision machine", () => {
		it("passes the site's profile to the machine", async () => {
			const dappAccount = "dappAccount";
			const timestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;
			const ipAddress = getIPAddress("1.1.1.1");
			const headers: RequestHeaders = { a: "1" };
			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty: 4,
				dappAccount,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.approved },
				userSubmitted: true,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(ipAddress),
				headers,
				ja4: "ja4",
				providerSignature: "testSignature",
				lastUpdatedTimestamp: new Date(),
			};
			const siteProfile: Record<string, unknown> = { a: { b: 1 } };
			const decide = vi.fn().mockResolvedValue({
				decision: DecisionMachineDecision.Allow,
			});
			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as PoWCaptchaRecord,
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);
			mockDecisionMachine(decide);

			try {
				await powCaptchaManager.serverVerifyPowCaptchaSolution({
					dappAccount,
					challenge,
					env: mockEnv,
					settings: { verifiedTimeout: 1000, siteProfile },
				});
			} finally {
				restoreDecisionMachine();
			}

			expect(decide.mock.lastCall?.[0]?.siteProfile).toEqual(siteProfile);
		});

		it("passes the site's rule actions to the machine and records its shadow matches on the session", async () => {
			const dappAccount = "dappAccount";
			const timestamp = 123456789;
			const userAccount = "testUserAccount";
			const sessionId = "shadow-session";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;
			const ipAddress = getIPAddress("1.1.1.1");
			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty: 4,
				dappAccount,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.approved },
				userSubmitted: true,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(ipAddress),
				headers: { a: "1" },
				ja4: "ja4",
				providerSignature: "testSignature",
				lastUpdatedTimestamp: new Date(),
				sessionId,
			};
			const detectionRuleActions: DetectionRuleActions = {
				ruleA: DetectionRuleAction.Shadow,
			};
			const decide = vi.fn().mockResolvedValue({
				decision: DecisionMachineDecision.Allow,
				shadowRules: ["rule-a"],
			});
			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as PoWCaptchaRecord,
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);
			mockDecisionMachine(decide);

			let result: Awaited<
				ReturnType<typeof powCaptchaManager.serverVerifyPowCaptchaSolution>
			>;
			try {
				result = await powCaptchaManager.serverVerifyPowCaptchaSolution({
					dappAccount,
					challenge,
					env: mockEnv,
					settings: { verifiedTimeout: 1000, detectionRuleActions },
				});
			} finally {
				restoreDecisionMachine();
			}

			expect(result.verified).toBe(true);
			expect(decide.mock.lastCall?.[0]?.detectionRuleActions).toEqual(
				detectionRuleActions,
			);
			await vi.waitFor(() =>
				expect(db.updateSessionRecord).toHaveBeenCalledWith(
					sessionId,
					expect.objectContaining({
						result: { status: CaptchaStatus.approved },
						shadowRules: ["rule-a"],
					}),
					true,
				),
			);
		});

		it("should allow when decision machine returns allow", async () => {
			const dappAccount = "dappAccount";
			const timestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;
			const timeout = 1000;
			const ipAddress = getIPAddress("1.1.1.1");
			const headers: RequestHeaders = { a: "1", b: "2", c: "3" };
			const behavioralDataPacked: BehavioralDataPacked = {
				c1: [1, 2, 3],
				c2: [4, 5, 6],
				c3: [7, 8, 9],
				d: "test-device",
			};

			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty: 4,
				dappAccount,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.approved },
				userSubmitted: true,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(ipAddress),
				headers,
				ja4: "ja4",
				providerSignature: "testSignature",
				lastUpdatedTimestamp: new Date(),
				behavioralDataPacked,
				deviceCapability: "test-device",
			};

			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as PoWCaptchaRecord,
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);

			const result = await powCaptchaManager.serverVerifyPowCaptchaSolution({
				dappAccount,
				challenge,
				env: mockEnv,
				settings: { verifiedTimeout: timeout },
			});

			expect(result.verified).toBe(true);
		});

		it("should deny when decision machine returns deny", async () => {
			const dappAccount = "dappAccount";
			const timestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;
			const timeout = 1000;
			const ipAddress = getIPAddress("1.1.1.1");
			const headers: RequestHeaders = { a: "1", b: "2", c: "3" };
			const behavioralDataPacked: BehavioralDataPacked = {
				c1: [1, 2, 3],
				c2: [4, 5, 6],
				c3: [7, 8, 9],
				d: "suspicious-device",
			};

			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty: 4,
				dappAccount,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.approved },
				userSubmitted: true,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(ipAddress),
				headers,
				ja4: "ja4",
				providerSignature: "testSignature",
				lastUpdatedTimestamp: new Date(),
				behavioralDataPacked,
				deviceCapability: "suspicious-device",
			};

			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as PoWCaptchaRecord,
			);
			vi.mocked(db.updatePowCaptchaRecord).mockResolvedValue(undefined);
			vi.mocked(verifyRecency).mockImplementation(() => true);

			// Mock decision machine to deny based on device capability
			mockDecisionMachine(
				vi.fn().mockResolvedValue({
					decision: "deny",
					reason: "Suspicious device detected",
					score: 0,
				}),
			);

			try {
				const result = await powCaptchaManager.serverVerifyPowCaptchaSolution({
					dappAccount,
					challenge,
					env: mockEnv,
					settings: { verifiedTimeout: timeout },
				});

				expect(result.verified).toBe(false);
				// The DM's reason string must land on the commitment record.
				// Without this assertion the /pow/verify wire response could
				// change reasons and no test would catch it — critical for the
				// "punish the bot but don't tip them off" pattern where the
				// dApp needs to distinguish CAPTCHA.BOT_DETECTED from
				// ACCESS_POLICY_BLOCK from DM-defined reasons on the audit
				// trail. Cast to any because the DM's `reason` string is
				// looser than the typed ResultReason enum by design.
				// biome-ignore lint/suspicious/noExplicitAny: reason enum widened at DM boundary
				expect(db.updatePowCaptchaRecord as any).toHaveBeenCalledWith(
					challenge,
					expect.objectContaining({
						result: expect.objectContaining({
							status: CaptchaStatus.disapproved,
							reason: "Suspicious device detected",
						}),
					}),
				);
			} finally {
				restoreDecisionMachine();
			}
		});

		it("should allow when no behavioral data is present (no decision machine run)", async () => {
			const dappAccount = "dappAccount";
			const timestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;
			const timeout = 1000;
			const ipAddress = getIPAddress("1.1.1.1");
			const headers: RequestHeaders = { a: "1", b: "2", c: "3" };

			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty: 4,
				dappAccount,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.approved },
				userSubmitted: true,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(ipAddress),
				headers,
				ja4: "ja4",
				providerSignature: "testSignature",
				lastUpdatedTimestamp: new Date(),
				// No behavioralDataPacked - decision machine should not run
			};

			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as PoWCaptchaRecord,
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);

			const result = await powCaptchaManager.serverVerifyPowCaptchaSolution({
				dappAccount,
				challenge,
				env: mockEnv,
				settings: { verifiedTimeout: timeout },
			});

			expect(result.verified).toBe(true);
		});

		it("should default to allow if decision machine fails", async () => {
			const dappAccount = "dappAccount";
			const timestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;
			const timeout = 1000;
			const ipAddress = getIPAddress("1.1.1.1");
			const headers: RequestHeaders = { a: "1", b: "2", c: "3" };
			const behavioralDataPacked: BehavioralDataPacked = {
				c1: [1, 2, 3],
				c2: [4, 5, 6],
				c3: [7, 8, 9],
				d: "test-device",
			};

			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty: 4,
				dappAccount,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.approved },
				userSubmitted: true,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(ipAddress),
				headers,
				ja4: "ja4",
				providerSignature: "testSignature",
				lastUpdatedTimestamp: new Date(),
				behavioralDataPacked,
				deviceCapability: "test-device",
			};

			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as PoWCaptchaRecord,
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);

			// Mock decision machine to throw an error
			mockDecisionMachine(
				vi.fn().mockRejectedValue(new Error("Decision machine error")),
			);

			try {
				const result = await powCaptchaManager.serverVerifyPowCaptchaSolution({
					dappAccount,
					challenge,
					env: mockEnv,
					settings: { verifiedTimeout: timeout },
				});

				// Should default to allow on error
				expect(result.verified).toBe(true);
			} finally {
				restoreDecisionMachine();
			}
		});

		it("forwards every session-derived field into the decide() input", async () => {
			const dappAccount = "dappAccount";
			const timestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;
			const timeout = 1000;
			const ipAddress = getIPAddress("1.1.1.1");
			const headers: RequestHeaders = { a: "1" };
			const sessionId = "test-session-id";
			const behavioralDataPacked: BehavioralDataPacked = {
				c1: [1],
				c2: [2],
				c3: [3],
				d: "d",
			};

			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty: 4,
				dappAccount,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.approved },
				userSubmitted: true,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(ipAddress),
				headers,
				ja4: "ja4",
				providerSignature: "sig",
				lastUpdatedTimestamp: new Date(),
				behavioralDataPacked,
				deviceCapability: "dc",
				sessionId,
			};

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
				captchaType: CaptchaType.pow,
				webView: false,
				iFrame: true,
				currentUrl: "https://example.com/checkout",
				iframeUrl: "https://embed.example.org/captcha/abc",
				webrtc: WEBRTC_MISMATCH,
				webBotAuthAgent: "https://chatgpt.com",
				matchedRule: {
					ruleHash: "rule-hash",
					policyType: "restrict",
					conditions: [
						{ field: "webBotAuthAgent", value: "https://chatgpt.com" },
					],
				},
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

			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as PoWCaptchaRecord,
			);
			vi.mocked(db.getSessionRecordBySessionId).mockResolvedValue(
				sessionRecord,
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);

			const decideSpy = vi
				.fn()
				.mockResolvedValue({ decision: "allow" } as const);
			mockDecisionMachine(decideSpy);

			try {
				await powCaptchaManager.serverVerifyPowCaptchaSolution({
					dappAccount,
					challenge,
					env: mockEnv,
					settings: { verifiedTimeout: timeout },
				});

				expect(decideSpy).toHaveBeenCalledOnce();
				const input = decideSpy.mock.calls[0]?.[0];
				expect(input.captchaType).toBe(CaptchaType.pow);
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
				expect(input.webBotAuthAgent).toBe(sessionRecord.webBotAuthAgent);
				expect(input.matchedRule).toEqual(sessionRecord.matchedRule);
				expect(typeof input.score).toBe("number");
			} finally {
				restoreDecisionMachine();
			}
		});
	});

	describe("IP Validation Guard Conditions", () => {
		const verifyWithIpRules = (
			dappAccount: string,
			challenge: PoWChallengeId,
			ip: string | undefined,
			ipValidationRules: IIPValidationRules | undefined,
		) =>
			powCaptchaManager.serverVerifyPowCaptchaSolution({
				dappAccount,
				challenge,
				env: mockEnv,
				settings: {
					verifiedTimeout: 1000,
					spamEmailDomainCheckEnabled: false,
					storeMetadata: false,
					ipValidationRules,
				},
				ip,
			});

		it("should skip IP validation when ipValidationRules is undefined", async () => {
			const dappAccount = "testDappAccount";
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `123456789${POW_SEPARATOR}userAccount${POW_SEPARATOR}${pair.address}`;
			const timeout = 1000;
			const ip = "1.1.1.1";

			const challengeRecord: PoWCaptchaStored = {
				dappAccount,
				userAccount,
				result: { status: CaptchaStatus.approved },
				userSubmitted: true,
				challenge,
				serverChecked: false,
				difficulty: 4,
				requestedAtTimestamp: new Date(),
				submittedAtTimestamp: new Date(),
				ipAddress: getCompositeIpAddress(ip),
				headers: { a: "1", b: "2", c: "3" },
				ja4: "ja4",
				providerSignature: "testSignature",
				lastUpdatedTimestamp: new Date(),
			};

			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as PoWCaptchaRecord,
			);
			vi.mocked(checkPowSignature).mockReturnValue(undefined);
			vi.mocked(validateSolution).mockReturnValue(true);
			vi.mocked(verifyRecency).mockImplementation(() => true);

			const result = await powCaptchaManager.serverVerifyPowCaptchaSolution({
				dappAccount,
				challenge,
				env: mockEnv,
				settings: { verifiedTimeout: timeout },
				ip,
			});

			// Should succeed without IP validation
			expect(result.verified).toBe(true);
			// updatePowCaptchaRecord should only be called once for providedIp, not for IP validation failure
			expect(db.updatePowCaptchaRecord).toHaveBeenCalledWith(challenge, {
				providedIp: getCompositeIpAddress(ip),
			});
		});

		it("should skip IP validation when ipValidationRules.enabled is false", async () => {
			const dappAccount = pair.address;
			const challenge: PoWChallengeId = `123456789${POW_SEPARATOR}userAccount${POW_SEPARATOR}${pair.address}`;
			const timeout = 1000;
			const ip = "1.1.1.1";

			const challengeRecord: PoWCaptchaStored = {
				userAccount: "userAccount",
				challenge,
				serverChecked: false,
				difficulty: 4,
				dappAccount,
				result: {
					status: CaptchaStatus.approved,
				},
				requestedAtTimestamp: new Date(),
				submittedAtTimestamp: new Date(),
				ipAddress: getCompositeIpAddress(ip),
				headers: { a: "1", b: "2", c: "3" },
				ja4: "ja4",
				providerSignature: "testSignature",
				userSubmitted: true,
				lastUpdatedTimestamp: new Date(),
			};

			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as PoWCaptchaRecord,
			);
			vi.mocked(checkPowSignature).mockReturnValue(undefined);
			vi.mocked(validateSolution).mockReturnValue(true);
			vi.mocked(verifyRecency).mockImplementation(() => true);

			const result = await verifyWithIpRules(dappAccount, challenge, ip, {
				enabled: false, // Explicitly disabled
				actions: {
					countryChangeAction: IPValidationAction.Reject,
					cityChangeAction: IPValidationAction.Reject,
				},
			} as IIPValidationRules);

			// Should succeed without IP validation even though rules are configured
			expect(result.verified).toBe(true);
			expect(db.updatePowCaptchaRecord).toHaveBeenCalledWith(challenge, {
				providedIp: getCompositeIpAddress(ip),
			});
		});

		it("should skip IP validation when ipValidationRules.enabled is undefined", async () => {
			const dappAccount = pair.address;
			const challenge: PoWChallengeId = `123456789${POW_SEPARATOR}userAccount${POW_SEPARATOR}${pair.address}`;
			const timeout = 1000;
			const ip = "1.1.1.1";

			const challengeRecord: PoWCaptchaStored = {
				dappAccount,
				challenge,
				serverChecked: false,
				difficulty: 4,
				result: {
					status: CaptchaStatus.approved,
				},
				requestedAtTimestamp: new Date(),
				submittedAtTimestamp: new Date(),
				ipAddress: getCompositeIpAddress(ip),
				userAccount: "userAccount",
				headers: { a: "1", b: "2", c: "3" },
				ja4: "ja4",
				providerSignature: "testSignature",
				userSubmitted: true,
				lastUpdatedTimestamp: new Date(),
			};

			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as PoWCaptchaRecord,
			);
			vi.mocked(checkPowSignature).mockReturnValue(undefined);
			vi.mocked(validateSolution).mockReturnValue(true);
			vi.mocked(verifyRecency).mockImplementation(() => true);

			const result = await verifyWithIpRules(dappAccount, challenge, ip, {
				// enabled field is missing/undefined
				actions: {
					countryChangeAction: IPValidationAction.Reject,
					cityChangeAction: IPValidationAction.Reject,
				},
			} as IIPValidationRules);

			// Should succeed without IP validation when enabled is undefined
			expect(result.verified).toBe(true);
			expect(db.updatePowCaptchaRecord).toHaveBeenCalledWith(challenge, {
				providedIp: getCompositeIpAddress(ip),
			});
		});

		it("takes the site's rules from the caller instead of reading the client record again", async () => {
			const dappAccount = pair.address;
			const challenge: PoWChallengeId = `123456789${POW_SEPARATOR}userAccount${POW_SEPARATOR}${pair.address}`;
			const timeout = 1000;
			const ip = "1.1.1.1";

			const challengeRecord: PoWCaptchaStored = {
				dappAccount,
				challenge,
				serverChecked: false,
				difficulty: 4,
				result: {
					status: CaptchaStatus.approved,
				},
				requestedAtTimestamp: new Date(),
				submittedAtTimestamp: new Date(),
				ipAddress: getCompositeIpAddress(ip),
				userAccount: "userAccount",
				headers: { a: "1", b: "2", c: "3" },
				ja4: "ja4",
				providerSignature: "testSignature",
				userSubmitted: true,
				lastUpdatedTimestamp: new Date(),
			};

			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as PoWCaptchaRecord,
			);
			// Rules that would reject, so reading them would fail the verify.
			vi.mocked(db.getClientRecord).mockResolvedValue({
				settings: {
					ipValidationRules: {
						enabled: true,
						actions: {
							countryChangeAction: IPValidationAction.Reject,
						},
					},
				},
			} as ClientRecord);
			vi.mocked(checkPowSignature).mockReturnValue(undefined);
			vi.mocked(validateSolution).mockReturnValue(true);
			vi.mocked(verifyRecency).mockImplementation(() => true);

			const result = await verifyWithIpRules(
				dappAccount,
				challenge,
				ip,
				undefined,
			);

			expect(result.verified).toBe(true);
			expect(db.getClientRecord).not.toHaveBeenCalled();
		});

		it("should skip IP validation when no IP is provided", async () => {
			const dappAccount = pair.address;
			const challenge: PoWChallengeId = `123456789${POW_SEPARATOR}userAccount${POW_SEPARATOR}${pair.address}`;
			const timeout = 1000;

			const challengeRecord: PoWCaptchaStored = {
				dappAccount,
				challenge,
				serverChecked: false,
				difficulty: 4,
				result: {
					status: CaptchaStatus.approved,
				},
				requestedAtTimestamp: new Date(),
				submittedAtTimestamp: new Date(),
				ipAddress: getCompositeIpAddress("1.1.1.1"),
				userAccount: "userAccount",
				headers: { a: "1", b: "2", c: "3" },
				ja4: "ja4",
				providerSignature: "testSignature",
				userSubmitted: true,
				lastUpdatedTimestamp: new Date(),
			};

			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as PoWCaptchaRecord,
			);
			vi.mocked(checkPowSignature).mockReturnValue(undefined);
			vi.mocked(validateSolution).mockReturnValue(true);
			vi.mocked(verifyRecency).mockImplementation(() => true);

			// No IP provided
			const result = await verifyWithIpRules(
				dappAccount,
				challenge,
				undefined,
				{
					enabled: true,
					actions: {
						countryChangeAction: IPValidationAction.Reject,
					},
				} as IIPValidationRules,
			);

			// Should succeed - no IP provided means IP validation is skipped
			expect(result.verified).toBe(true);
		});
	});

	describe("Decision machine with no-cache header and no behavioral data", () => {
		it("should deny when no-cache header is present and no behavioral data exists", async () => {
			const dappAccount = "5EZVvsHMrKCFKp5NYNoTyDjTjetoVo1Z4UNNbTwJf1GfN6Xm";
			const timestamp = 1770650564052;
			const userAccount = "5CBFuSD5rgzhwVLLtDsA1WbLVkfrrAMEHdbiBBuZ78QvcEpv";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}${POW_SEPARATOR}351147`;
			const timeout = 1000;
			const ipAddress = getIPAddress("81.159.254.145");

			// Headers matching the user's real-world scenario
			const headers: RequestHeaders = {
				host: "pronode2.prosopo.io",
				"user-agent":
					"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
				"content-length": "182",
				accept: "*/*",
				"accept-encoding": "gzip, deflate, br, zstd",
				"accept-language": "de,de-DE;q=0.9,en;q=0.8",
				"cache-control": "no-cache", // This is the key header
				"content-type": "application/json",
				dnt: "1",
				origin: "https://www.twickets.live",
				pragma: "no-cache",
				priority: "u=1, i",
				"prosopo-site-key": dappAccount,
				"prosopo-user": userAccount,
				referer: "https://www.twickets.live/",
				"sec-ch-ua":
					'"Google Chrome";v="126", "Chromium";v="126", "Not_A Brand";v="24"',
				"sec-ch-ua-mobile": "?0",
				"sec-ch-ua-platform": '"Windows"',
				"sec-fetch-dest": "empty",
				"sec-fetch-mode": "cors",
				"sec-fetch-site": "cross-site",
			};

			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty: 4,
				dappAccount,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.approved },
				userSubmitted: true,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(ipAddress),
				headers,
				ja4: "t13d1516h2_8daaf6152771_02713d6af862",
				providerSignature: "testSignature",
				lastUpdatedTimestamp: new Date(),
				sessionId: "pronode2-6d5deeee-78f1-4af0-97b3-f070037438dd",
				// NOTE: No behavioralDataPacked - this is key to the test
			};

			// Decision machine source code matching the user's actual decision machine
			const decisionMachineSource = `
/**
 * Decision machine for blocking German requests with no-cache header
 */

function checkNoCacheNoBehavioural(headers, behavioralDataPacked) {
	const cacheControl =
		"cache-control" in headers ? headers["cache-control"] : "";

	const hasNoCache = cacheControl.toLowerCase().includes("no-cache");

	const hasNoBehavioralData =
		!behavioralDataPacked || behavioralDataPacked === "0";

	if (hasNoCache && hasNoBehavioralData) {
		return {
			decision: "deny",
			reason: "no-cache request with no behavioral data",
			score: 0,
			tags: ["blocked"],
		};
	}

	return null;
}

module.exports = (input) => {
	const {
		userAccount,
		dappAccount,
		captchaResult,
		headers,
		captchaType,
		countryCode,
		behavioralDataPacked,
	} = input;

	const noCacheNoBehavioural = checkNoCacheNoBehavioural(
		headers,
		behavioralDataPacked,
	);
	if (noCacheNoBehavioural) {
		return noCacheNoBehavioural;
	}

	if (captchaResult === "passed") {
		return {
			decision: "allow",
			reason: "Captcha verification successful",
			score: 100,
			tags: [\`captcha-type:\${captchaType || "unknown"}\`],
		};
	}

	return {
		decision: "deny",
		reason: "Captcha verification failed",
		score: 0,
		tags: ["blocked"],
	};
};
`;

			vi.mocked(db.getSessionRecordBySessionId).mockResolvedValue(undefined);

			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as PoWCaptchaRecord,
			);
			vi.mocked(db.updatePowCaptchaRecord).mockResolvedValue(undefined);
			vi.mocked(verifyRecency).mockImplementation(() => true);

			// Mock the decision machine runner to use the real decision machine source
			// Create a mock that executes the actual decision machine code
			// biome-ignore lint/suspicious/noExplicitAny: Test mock needs flexibility
			mockDecisionMachine(async (input: any) => {
				// Execute the decision machine source code
				// biome-ignore lint/security/noGlobalEval: This is a test
				const decideFn = eval(
					`(function() { const module = { exports: {} }; ${decisionMachineSource}; return module.exports; })()`,
				);
				return decideFn(input);
			});

			try {
				const result = await powCaptchaManager.serverVerifyPowCaptchaSolution({
					dappAccount,
					challenge,
					env: mockEnv,
					settings: { verifiedTimeout: timeout },
				});

				// The captcha should be DENIED because:
				// 1. cache-control header contains "no-cache"
				// 2. No behavioral data is present (behavioralDataPacked is undefined)
				expect(result.verified).toBe(false);
				expect(db.updatePowCaptchaRecord).toHaveBeenCalledWith(challenge, {
					blocked: true,
					result: {
						status: CaptchaStatus.disapproved,
						reason: "no-cache request with no behavioral data",
					},
				});
			} finally {
				restoreDecisionMachine();
			}
		});

		it("should allow when no-cache header is present but behavioral data exists", async () => {
			const dappAccount = "5EZVvsHMrKCFKp5NYNoTyDjTjetoVo1Z4UNNbTwJf1GfN6Xm";
			const timestamp = 1770650564052;
			const userAccount = "5CBFuSD5rgzhwVLLtDsA1WbLVkfrrAMEHdbiBBuZ78QvcEpv";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}${POW_SEPARATOR}351147`;
			const timeout = 1000;
			const ipAddress = getIPAddress("81.159.254.145");

			const headers: RequestHeaders = {
				"cache-control": "no-cache",
				"user-agent": "Mozilla/5.0",
			};

			const behavioralDataPacked: BehavioralDataPacked = {
				c1: [1, 2, 3],
				c2: [4, 5, 6],
				c3: [7, 8, 9],
				d: "test-device",
			};

			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty: 4,
				dappAccount,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.approved },
				userSubmitted: true,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(ipAddress),
				headers,
				ja4: "t13d1516h2_8daaf6152771_02713d6af862",
				providerSignature: "testSignature",
				lastUpdatedTimestamp: new Date(),
				behavioralDataPacked, // Has behavioral data
				deviceCapability: "test-device",
			};

			const decisionMachineSource = `
function checkNoCacheNoBehavioural(headers, behavioralDataPacked) {
	const cacheControl =
		"cache-control" in headers ? headers["cache-control"] : "";
	const hasNoCache = cacheControl.toLowerCase().includes("no-cache");
	const hasNoBehavioralData =
		!behavioralDataPacked || behavioralDataPacked === "0";

	if (hasNoCache && hasNoBehavioralData) {
		return {
			decision: "deny",
			reason: "no-cache request with no behavioral data",
			score: 0,
			tags: ["blocked"],
		};
	}
	return null;
}

module.exports = (input) => {
	const noCacheNoBehavioural = checkNoCacheNoBehavioural(
		input.headers,
		input.behavioralDataPacked,
	);
	if (noCacheNoBehavioural) {
		return noCacheNoBehavioural;
	}

	if (input.captchaResult === "passed") {
		return {
			decision: "allow",
			reason: "Captcha verification successful",
			score: 100,
			tags: [\`captcha-type:\${input.captchaType || "unknown"}\`],
		};
	}

	return {
		decision: "deny",
		reason: "Captcha verification failed",
		score: 0,
		tags: ["blocked"],
	};
};
`;

			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as PoWCaptchaRecord,
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);

			// biome-ignore lint/suspicious/noExplicitAny: Test mock needs flexibility
			mockDecisionMachine(async (input: any) => {
				// biome-ignore lint/security/noGlobalEval: This is a test
				const decideFn = eval(
					`(function() { const module = { exports: {} }; ${decisionMachineSource}; return module.exports; })()`,
				);
				return decideFn(input);
			});

			try {
				const result = await powCaptchaManager.serverVerifyPowCaptchaSolution({
					dappAccount,
					challenge,
					env: mockEnv,
					settings: { verifiedTimeout: timeout },
				});

				// Should be allowed because behavioral data exists
				expect(result.verified).toBe(true);
			} finally {
				restoreDecisionMachine();
			}
		});

		it("should allow when behavioral data is missing but no no-cache header", async () => {
			const dappAccount = "5EZVvsHMrKCFKp5NYNoTyDjTjetoVo1Z4UNNbTwJf1GfN6Xm";
			const timestamp = 1770650564052;
			const userAccount = "5CBFuSD5rgzhwVLLtDsA1WbLVkfrrAMEHdbiBBuZ78QvcEpv";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}${POW_SEPARATOR}351147`;
			const timeout = 1000;
			const ipAddress = getIPAddress("81.159.254.145");

			const headers: RequestHeaders = {
				"user-agent": "Mozilla/5.0",
				// No cache-control header
			};

			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty: 4,
				dappAccount,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.approved },
				userSubmitted: true,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(ipAddress),
				headers,
				ja4: "t13d1516h2_8daaf6152771_02713d6af862",
				providerSignature: "testSignature",
				lastUpdatedTimestamp: new Date(),
				// No behavioralDataPacked
			};

			const decisionMachineSource = `
function checkNoCacheNoBehavioural(headers, behavioralDataPacked) {
	const cacheControl =
		"cache-control" in headers ? headers["cache-control"] : "";
	const hasNoCache = cacheControl.toLowerCase().includes("no-cache");
	const hasNoBehavioralData =
		!behavioralDataPacked || behavioralDataPacked === "0";

	if (hasNoCache && hasNoBehavioralData) {
		return {
			decision: "deny",
			reason: "no-cache request with no behavioral data",
			score: 0,
			tags: ["blocked"],
		};
	}
	return null;
}

module.exports = (input) => {
	const noCacheNoBehavioural = checkNoCacheNoBehavioural(
		input.headers,
		input.behavioralDataPacked,
	);
	if (noCacheNoBehavioural) {
		return noCacheNoBehavioural;
	}

	if (input.captchaResult === "passed") {
		return {
			decision: "allow",
			reason: "Captcha verification successful",
			score: 100,
			tags: [\`captcha-type:\${input.captchaType || "unknown"}\`],
		};
	}

	return {
		decision: "deny",
		reason: "Captcha verification failed",
		score: 0,
		tags: ["blocked"],
	};
};
`;

			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				challengeRecord as PoWCaptchaRecord,
			);
			vi.mocked(verifyRecency).mockImplementation(() => true);

			// biome-ignore lint/suspicious/noExplicitAny: Test mock needs flexibility
			mockDecisionMachine(async (input: any) => {
				// biome-ignore lint/security/noGlobalEval: This is a test
				const decideFn = eval(
					`(function() { const module = { exports: {} }; ${decisionMachineSource}; return module.exports; })()`,
				);
				return decideFn(input);
			});

			try {
				const result = await powCaptchaManager.serverVerifyPowCaptchaSolution({
					dappAccount,
					challenge,
					env: mockEnv,
					settings: { verifiedTimeout: timeout },
				});

				// Should be allowed because no-cache header is missing
				expect(result.verified).toBe(true);
			} finally {
				restoreDecisionMachine();
			}
		});
	});

	describe("serverVerifyPowCaptchaSolution with spam email domain checking", () => {
		it("should disapprove when email domain is found in spam list", async () => {
			const dappAccount = "dappAccount";
			const timestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;
			const timeout = 1000;
			const spamEmail = "user@spammydomain.com";

			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty: 4,
				dappAccount,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.approved },
				userSubmitted: true,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(getIPAddress("1.1.1.1")),
				headers: {},
				ja4: "ja4",
				providerSignature: "testSignature",
				lastUpdatedTimestamp: new Date(),
			};

			// biome-ignore lint/suspicious/noExplicitAny: Test mock
			(db.getPowCaptchaRecordByChallenge as any).mockResolvedValue(
				challengeRecord,
			);
			// biome-ignore lint/suspicious/noExplicitAny: Test mock
			(verifyRecency as any).mockImplementation(() => true);
			// biome-ignore lint/suspicious/noExplicitAny: Test mock
			(db.markDappUserPoWCommitmentsChecked as any).mockResolvedValue(1);
			// biome-ignore lint/suspicious/noExplicitAny: Test mock
			(db.updatePowCaptchaRecord as any).mockResolvedValue(undefined);
			// Mock spam email domain found
			// biome-ignore lint/suspicious/noExplicitAny: Test mock
			(db.getSpamEmailDomain as any).mockResolvedValue({
				domain: "spammydomain.com",
			});

			const result = await powCaptchaManager.serverVerifyPowCaptchaSolution({
				dappAccount,
				challenge,
				env: mockEnv,
				settings: {
					verifiedTimeout: timeout,
					spamEmailDomainCheckEnabled: true,
				},
				email: spamEmail,
			});

			expect(result.verified).toBe(false);
			expect(db.getSpamEmailDomain).toHaveBeenCalledWith("spammydomain.com");
			expect(db.updatePowCaptchaRecord).toHaveBeenCalledWith(
				challengeRecord.challenge,
				{
					blocked: true,
					result: {
						status: CaptchaStatus.disapproved,
						reason: "API.SPAM_EMAIL_DOMAIN",
					},
				},
			);
		});

		it("should allow when email domain is not in spam list", async () => {
			const dappAccount = "dappAccount";
			const timestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;
			const timeout = 1000;
			const legitimateEmail = "user@legitimate.com";

			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty: 4,
				dappAccount,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.approved },
				userSubmitted: true,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(getIPAddress("1.1.1.1")),
				headers: {},
				ja4: "ja4",
				providerSignature: "testSignature",
				lastUpdatedTimestamp: new Date(),
			};

			// biome-ignore lint/suspicious/noExplicitAny: Test mock
			(db.getPowCaptchaRecordByChallenge as any).mockResolvedValue(
				challengeRecord,
			);
			// biome-ignore lint/suspicious/noExplicitAny: Test mock
			(verifyRecency as any).mockImplementation(() => true);
			// biome-ignore lint/suspicious/noExplicitAny: Test mock
			(db.markDappUserPoWCommitmentsChecked as any).mockResolvedValue(1);
			// Mock spam email domain not found (legitimate)
			// biome-ignore lint/suspicious/noExplicitAny: Test mock
			(db.getSpamEmailDomain as any).mockResolvedValue(null);

			// Mock decision machine to allow
			mockDecisionMachine(async () => ({
				decision: "allow",
				reason: "Passed all checks",
				score: 1,
				tags: [],
			}));

			try {
				const result = await powCaptchaManager.serverVerifyPowCaptchaSolution({
					dappAccount,
					challenge,
					env: mockEnv,
					settings: {
						verifiedTimeout: timeout,
						spamEmailDomainCheckEnabled: true,
					},
					email: legitimateEmail,
				});

				expect(result.verified).toBe(true);
				expect(db.getSpamEmailDomain).toHaveBeenCalledWith("legitimate.com");
				expect(db.updatePowCaptchaRecord).not.toHaveBeenCalledWith(
					challengeRecord.challenge,
					expect.objectContaining({
						result: expect.objectContaining({
							reason: "API.SPAM_EMAIL_DOMAIN",
						}),
					}),
				);
			} finally {
				restoreDecisionMachine();
			}
		});

		it("should skip spam check when no email is provided", async () => {
			const dappAccount = "dappAccount";
			const timestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;
			const timeout = 1000;

			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty: 4,
				dappAccount,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.approved },
				userSubmitted: true,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(getIPAddress("1.1.1.1")),
				headers: {},
				ja4: "ja4",
				providerSignature: "testSignature",
				lastUpdatedTimestamp: new Date(),
			};

			// biome-ignore lint/suspicious/noExplicitAny: Test mock
			(db.getPowCaptchaRecordByChallenge as any).mockResolvedValue(
				challengeRecord,
			);
			// biome-ignore lint/suspicious/noExplicitAny: Test mock
			(verifyRecency as any).mockImplementation(() => true);
			// biome-ignore lint/suspicious/noExplicitAny: Test mock
			(db.markDappUserPoWCommitmentsChecked as any).mockResolvedValue(1);

			// Mock decision machine to allow
			mockDecisionMachine(async () => ({
				decision: "allow",
				reason: "Passed all checks",
				score: 1,
				tags: [],
			}));

			try {
				const result = await powCaptchaManager.serverVerifyPowCaptchaSolution({
					dappAccount,
					challenge,
					env: mockEnv,
					settings: { verifiedTimeout: timeout },
				});

				expect(result.verified).toBe(true);
				expect(db.getSpamEmailDomain).not.toHaveBeenCalled();
			} finally {
				restoreDecisionMachine();
			}
		});

		it("should handle @domain.com email format correctly", async () => {
			const dappAccount = "dappAccount";
			const timestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;
			const timeout = 1000;
			const atDomainEmail = "@spammydomain.com";

			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty: 4,
				dappAccount,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.approved },
				userSubmitted: true,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(getIPAddress("1.1.1.1")),
				headers: {},
				ja4: "ja4",
				providerSignature: "testSignature",
				lastUpdatedTimestamp: new Date(),
			};

			// biome-ignore lint/suspicious/noExplicitAny: Test mock
			(db.getPowCaptchaRecordByChallenge as any).mockResolvedValue(
				challengeRecord,
			);
			// biome-ignore lint/suspicious/noExplicitAny: Test mock
			(verifyRecency as any).mockImplementation(() => true);
			// biome-ignore lint/suspicious/noExplicitAny: Test mock
			(db.markDappUserPoWCommitmentsChecked as any).mockResolvedValue(1);
			// biome-ignore lint/suspicious/noExplicitAny: Test mock
			(db.updatePowCaptchaRecord as any).mockResolvedValue(undefined);
			// Mock spam email domain found
			// biome-ignore lint/suspicious/noExplicitAny: Test mock
			(db.getSpamEmailDomain as any).mockResolvedValue({
				domain: "spammydomain.com",
			});

			const result = await powCaptchaManager.serverVerifyPowCaptchaSolution({
				dappAccount,
				challenge,
				env: mockEnv,
				settings: {
					verifiedTimeout: timeout,
					spamEmailDomainCheckEnabled: true,
				},
				email: atDomainEmail,
			});

			expect(result.verified).toBe(false);
			expect(db.getSpamEmailDomain).toHaveBeenCalledWith("spammydomain.com");
			expect(db.updatePowCaptchaRecord).toHaveBeenCalledWith(
				challengeRecord.challenge,
				{
					blocked: true,
					result: {
						status: CaptchaStatus.disapproved,
						reason: "API.SPAM_EMAIL_DOMAIN",
					},
				},
			);
		});

		it("should handle domain-only format correctly", async () => {
			const dappAccount = "dappAccount";
			const timestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;
			const timeout = 1000;
			const domainOnly = "spammydomain.com";

			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty: 4,
				dappAccount,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.approved },
				userSubmitted: true,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(getIPAddress("1.1.1.1")),
				headers: {},
				ja4: "ja4",
				providerSignature: "testSignature",
				lastUpdatedTimestamp: new Date(),
			};

			// biome-ignore lint/suspicious/noExplicitAny: Test mock
			(db.getPowCaptchaRecordByChallenge as any).mockResolvedValue(
				challengeRecord,
			);
			// biome-ignore lint/suspicious/noExplicitAny: Test mock
			(verifyRecency as any).mockImplementation(() => true);
			// biome-ignore lint/suspicious/noExplicitAny: Test mock
			(db.markDappUserPoWCommitmentsChecked as any).mockResolvedValue(1);
			// biome-ignore lint/suspicious/noExplicitAny: Test mock
			(db.updatePowCaptchaRecord as any).mockResolvedValue(undefined);
			// Mock spam email domain found
			// biome-ignore lint/suspicious/noExplicitAny: Test mock
			(db.getSpamEmailDomain as any).mockResolvedValue({
				domain: "spammydomain.com",
			});

			const result = await powCaptchaManager.serverVerifyPowCaptchaSolution({
				dappAccount,
				challenge,
				env: mockEnv,
				settings: {
					verifiedTimeout: timeout,
					spamEmailDomainCheckEnabled: true,
				},
				email: domainOnly,
			});

			expect(result.verified).toBe(false);
			expect(db.getSpamEmailDomain).toHaveBeenCalledWith("spammydomain.com");
		});

		it("should continue verification if spam check fails (fail-safe)", async () => {
			const dappAccount = "dappAccount";
			const timestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;
			const timeout = 1000;
			const email = "user@example.com";

			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty: 4,
				dappAccount,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.approved },
				userSubmitted: true,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(getIPAddress("1.1.1.1")),
				headers: {},
				ja4: "ja4",
				providerSignature: "testSignature",
				lastUpdatedTimestamp: new Date(),
			};

			// biome-ignore lint/suspicious/noExplicitAny: Test mock
			(db.getPowCaptchaRecordByChallenge as any).mockResolvedValue(
				challengeRecord,
			);
			// biome-ignore lint/suspicious/noExplicitAny: Test mock
			(verifyRecency as any).mockImplementation(() => true);
			// biome-ignore lint/suspicious/noExplicitAny: Test mock
			(db.markDappUserPoWCommitmentsChecked as any).mockResolvedValue(1);
			// Mock database error when checking spam
			// biome-ignore lint/suspicious/noExplicitAny: Test mock
			(db.getSpamEmailDomain as any).mockRejectedValue(
				new Error("Database connection error"),
			);

			// Mock decision machine to allow
			mockDecisionMachine(async () => ({
				decision: "allow",
				reason: "Passed all checks",
				score: 1,
				tags: [],
			}));

			try {
				const result = await powCaptchaManager.serverVerifyPowCaptchaSolution({
					dappAccount,
					challenge,
					env: mockEnv,
					settings: {
						verifiedTimeout: timeout,
						spamEmailDomainCheckEnabled: true,
					},
					email,
				});

				// Should continue and verify successfully despite spam check error
				expect(result.verified).toBe(true);
				expect(db.getSpamEmailDomain).toHaveBeenCalled();
			} finally {
				restoreDecisionMachine();
			}
		});
	});

	describe("session result tracking", () => {
		const ipAddress = getIPAddress("1.1.1.1");
		const headers: RequestHeaders = { a: "1", b: "2", c: "3" };
		const sessionId = "test-session-for-result";

		it("should update session with approved result after successful user submission", async () => {
			const timestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${pair.address}`;
			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty: 4,
				dappAccount: pair.address,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.pending },
				userSubmitted: false,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(ipAddress),
				headers,
				ja4: "ja4",
				providerSignature: "sig",
				lastUpdatedTimestamp: new Date(),
				sessionId,
			};

			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(verifyRecency as any).mockImplementation(() => true);
			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(checkPowSignature as any).mockImplementation(() => true);
			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(validateSolution as any).mockImplementation(() => true);
			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(db.getPowCaptchaRecordByChallenge as any).mockResolvedValue(
				challengeRecord,
			);
			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(db.updatePowCaptchaRecordResult as any).mockResolvedValue(undefined);
			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(db.updateSessionRecord as any) = vi.fn().mockResolvedValue(undefined);

			await powCaptchaManager.verifyPowCaptchaSolution({
				challenge,
				providerChallengeSignature: "sig",
				nonce: 12345,
				timeout: 1000,
				userTimestampSignature: "userSig",
				ipAddress,
				salt: embedData(
					"0x0101010101010101010101010101010101010101010101010101010101010101",
					[120, 45],
				),
			});

			expect(db.updateSessionRecord).toHaveBeenCalledWith(sessionId, {
				userSubmitted: true,
				result: { status: CaptchaStatus.approved },
			});
		});

		const linkedRecord = (challenge: PoWChallengeId): PoWCaptchaStored => ({
			challenge,
			difficulty: 4,
			dappAccount: pair.address,
			userAccount: "testUserAccount",
			requestedAtTimestamp: new Date(123456789),
			submittedAtTimestamp: new Date(),
			result: { status: CaptchaStatus.pending },
			userSubmitted: false,
			serverChecked: false,
			ipAddress: getCompositeIpAddress(ipAddress),
			headers,
			ja4: "ja4",
			providerSignature: "sig",
			lastUpdatedTimestamp: new Date(),
			sessionId,
		});

		const solve = (
			challenge: PoWChallengeId,
		): ReturnType<PowCaptchaManager["verifyPowCaptchaSolution"]> =>
			powCaptchaManager.verifyPowCaptchaSolution({
				challenge,
				providerChallengeSignature: "sig",
				nonce: 12345,
				timeout: 1000,
				userTimestampSignature: "userSig",
				ipAddress,
			});

		const armCorrectSolve = (record: PoWCaptchaStored): void => {
			vi.mocked(verifyRecency).mockReturnValue(true);
			vi.mocked(checkPowSignature).mockImplementation(() => undefined);
			vi.mocked(validateSolution).mockReturnValue(true);
			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				record as PoWCaptchaRecord,
			);
			vi.mocked(db.updatePowCaptchaRecordResult).mockResolvedValue(undefined);
			vi.mocked(db.updateSessionRecord).mockResolvedValue(undefined);
		};

		it("stores an escalated solve as escalated on the record and session, never as approved", async () => {
			const challenge: PoWChallengeId = `123456789${POW_SEPARATOR}testUserAccount${POW_SEPARATOR}${pair.address}`;
			armCorrectSolve(linkedRecord(challenge));

			// No click coordinates with a linked session: escalated to an image.
			const result = await solve(challenge);

			expect(result.verified).toBe(true);
			expect(result.routingOutput?.captchaType).toBe(CaptchaType.image);
			expect(result.escalationRecorded).toBe(true);
			const recordWrites = vi.mocked(db.updatePowCaptchaRecordResult).mock
				.calls;
			expect(recordWrites).toHaveLength(1);
			expect(recordWrites[0]?.[0].result).toEqual({
				status: CaptchaStatus.disapproved,
				reason: ResultReason.CAPTCHA_DECISION_MACHINE_DENIED,
			});
			expect(db.updateSessionRecord).toHaveBeenCalledWith(sessionId, {
				userSubmitted: true,
				result: {
					status: CaptchaStatus.disapproved,
					reason: ResultReason.CAPTCHA_DECISION_MACHINE_DENIED,
				},
			});
		});

		it("stands an escalated solve as approved when no escalation is served", async () => {
			const challenge: PoWChallengeId = `123456789${POW_SEPARATOR}testUserAccount${POW_SEPARATOR}${pair.address}`;
			const record: PoWCaptchaStored = {
				...linkedRecord(challenge),
				userSubmitted: true,
				userSignature: "userSig",
				result: {
					status: CaptchaStatus.disapproved,
					reason: ResultReason.CAPTCHA_DECISION_MACHINE_DENIED,
				},
			};
			armCorrectSolve(record);

			await powCaptchaManager.standEscalatedSolve(challenge);

			expect(db.updatePowCaptchaRecordResult).toHaveBeenCalledWith({
				challenge,
				result: { status: CaptchaStatus.approved },
				serverChecked: false,
				userSubmitted: true,
				userSignature: "userSig",
				coords: undefined,
			});
			expect(db.updateSessionRecord).toHaveBeenCalledWith(sessionId, {
				userSubmitted: true,
				result: { status: CaptchaStatus.approved },
			});
		});

		it("does not grade a submit that lost the single-use claim", async () => {
			const challenge: PoWChallengeId = `123456789${POW_SEPARATOR}testUserAccount${POW_SEPARATOR}${pair.address}`;
			armCorrectSolve(linkedRecord(challenge));
			vi.mocked(db.claimPowCaptchaSubmission).mockResolvedValueOnce(false);

			const result = await solve(challenge);

			expect(result).toEqual({ verified: false });
			expect(db.claimPowCaptchaSubmission).toHaveBeenCalledWith(challenge);
			expect(validateSolution).not.toHaveBeenCalled();
			expect(db.updatePowCaptchaRecordResult).not.toHaveBeenCalled();
			expect(db.updateSessionRecord).not.toHaveBeenCalled();
		});

		it("should update session with disapproved result on invalid solution", async () => {
			const timestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${pair.address}`;
			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty: 4,
				dappAccount: pair.address,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.pending },
				userSubmitted: false,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(ipAddress),
				headers,
				ja4: "ja4",
				providerSignature: "sig",
				lastUpdatedTimestamp: new Date(),
				sessionId,
			};

			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(verifyRecency as any).mockImplementation(() => true);
			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(checkPowSignature as any).mockImplementation(() => true);
			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(validateSolution as any).mockImplementation(() => false);
			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(db.getPowCaptchaRecordByChallenge as any).mockResolvedValue(
				challengeRecord,
			);
			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(db.updatePowCaptchaRecordResult as any).mockResolvedValue(undefined);
			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(db.updateSessionRecord as any) = vi.fn().mockResolvedValue(undefined);

			await powCaptchaManager.verifyPowCaptchaSolution({
				challenge,
				providerChallengeSignature: "sig",
				nonce: 12345,
				timeout: 1000,
				userTimestampSignature: "userSig",
				ipAddress,
			});

			expect(db.updateSessionRecord).toHaveBeenCalledWith(sessionId, {
				userSubmitted: true,
				blocked: true,
				result: {
					status: CaptchaStatus.disapproved,
					reason: "CAPTCHA.INVALID_SOLUTION",
				},
			});
		});

		it("should update session with disapproved result on timeout during user submission", async () => {
			const timestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${pair.address}`;
			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty: 4,
				dappAccount: pair.address,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(0),
				result: { status: CaptchaStatus.pending },
				userSubmitted: false,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(ipAddress),
				headers,
				ja4: "ja4",
				providerSignature: "sig",
				lastUpdatedTimestamp: new Date(),
				sessionId,
			};

			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(verifyRecency as any).mockImplementation(() => false);
			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(checkPowSignature as any).mockImplementation(() => true);
			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(db.getPowCaptchaRecordByChallenge as any).mockResolvedValue(
				challengeRecord,
			);
			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(db.updatePowCaptchaRecordResult as any).mockResolvedValue(undefined);
			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(db.updateSessionRecord as any) = vi.fn().mockResolvedValue(undefined);

			await powCaptchaManager.verifyPowCaptchaSolution({
				challenge,
				providerChallengeSignature: "sig",
				nonce: 12345,
				timeout: 1000,
				userTimestampSignature: "userSig",
				ipAddress,
			});

			expect(db.updateSessionRecord).toHaveBeenCalledWith(sessionId, {
				userSubmitted: true,
				blocked: true,
				result: {
					status: CaptchaStatus.disapproved,
					reason: "CAPTCHA.INVALID_TIMESTAMP",
				},
			});
		});

		it("should not update session when challengeRecord has no sessionId", async () => {
			const timestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${pair.address}`;
			const challengeRecord: PoWCaptchaStored = {
				challenge,
				difficulty: 4,
				dappAccount: pair.address,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(),
				result: { status: CaptchaStatus.pending },
				userSubmitted: false,
				serverChecked: false,
				ipAddress: getCompositeIpAddress(ipAddress),
				headers,
				ja4: "ja4",
				providerSignature: "sig",
				lastUpdatedTimestamp: new Date(),
				// No sessionId
			};

			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(verifyRecency as any).mockImplementation(() => true);
			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(checkPowSignature as any).mockImplementation(() => true);
			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(validateSolution as any).mockImplementation(() => true);
			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(db.getPowCaptchaRecordByChallenge as any).mockResolvedValue(
				challengeRecord,
			);
			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(db.updatePowCaptchaRecordResult as any).mockResolvedValue(undefined);
			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(db.updateSessionRecord as any) = vi.fn().mockResolvedValue(undefined);

			await powCaptchaManager.verifyPowCaptchaSolution({
				challenge,
				providerChallengeSignature: "sig",
				nonce: 12345,
				timeout: 1000,
				userTimestampSignature: "userSig",
				ipAddress,
			});

			expect(db.updateSessionRecord).not.toHaveBeenCalled();
		});

		it("should update session as serverChecked and approved on successful server verification", async () => {
			const dappAccount = "dappAccount";
			const timestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;
			const challengeRecord: Partial<PoWCaptchaStored> = {
				challenge,
				dappAccount,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(),
				serverChecked: false,
				result: { status: CaptchaStatus.approved },
				sessionId,
				ipAddress: getCompositeIpAddress(getIPAddress("1.1.1.1")),
			};

			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(db.getPowCaptchaRecordByChallenge as any).mockResolvedValue(
				challengeRecord,
			);
			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(verifyRecency as any).mockImplementation(() => true);
			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(db.updateSessionRecord as any) = vi.fn().mockResolvedValue(undefined);

			const result = await powCaptchaManager.serverVerifyPowCaptchaSolution({
				dappAccount,
				challenge,
				env: mockEnv,
				settings: { verifiedTimeout: 1000 },
			});

			expect(result.verified).toBe(true);
			expect(db.updateSessionRecord).toHaveBeenCalledWith(
				sessionId,
				{
					serverChecked: true,
					result: { status: CaptchaStatus.approved },
				},
				true,
			);
		});

		it("should update session as serverChecked and disapproved on recency failure", async () => {
			const dappAccount = "dappAccount";
			const timestamp = 123456789;
			const userAccount = "testUserAccount";
			const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;
			const challengeRecord: Partial<PoWCaptchaStored> = {
				challenge,
				dappAccount,
				userAccount,
				requestedAtTimestamp: new Date(timestamp),
				submittedAtTimestamp: new Date(0),
				serverChecked: false,
				result: { status: CaptchaStatus.approved },
				sessionId,
			};

			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(db.getPowCaptchaRecordByChallenge as any).mockResolvedValue(
				challengeRecord,
			);
			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(verifyRecency as any).mockImplementation(() => false);
			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(db.updatePowCaptchaRecord as any).mockResolvedValue(undefined);
			// biome-ignore lint/suspicious/noExplicitAny: test mock
			(db.updateSessionRecord as any) = vi.fn().mockResolvedValue(undefined);

			const result = await powCaptchaManager.serverVerifyPowCaptchaSolution({
				dappAccount,
				challenge,
				env: mockEnv,
				settings: { verifiedTimeout: 1000 },
			});

			expect(result.verified).toBe(false);
			expect(db.updateSessionRecord).toHaveBeenCalledWith(
				sessionId,
				{
					serverChecked: true,
					blocked: true,
					result: {
						status: CaptchaStatus.disapproved,
						reason: "API.TIMESTAMP_TOO_OLD",
					},
				},
				true,
			);
		});
	});

	describe("Write batching optimizations", () => {
		describe("verifyPowCaptchaSolution parallel writes", () => {
			it("should write result and session update for valid solution with session", async () => {
				const timestamp = Date.now();
				const userAccount = "testUserAccount";
				const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${pair.address}`;
				const sessionId = "test-session-id";
				const ipAddress = getIPAddress("1.1.1.1");
				const headers: RequestHeaders = { a: "1" };
				const challengeRecord: PoWCaptchaStored = {
					challenge,
					difficulty: 4,
					dappAccount: pair.address,
					userAccount,
					requestedAtTimestamp: new Date(timestamp),
					submittedAtTimestamp: new Date(),
					result: { status: CaptchaStatus.pending },
					userSubmitted: false,
					serverChecked: false,
					ipAddress: getCompositeIpAddress(ipAddress),
					headers,
					ja4: "ja4",
					providerSignature: "sig",
					lastUpdatedTimestamp: new Date(),
					sessionId,
				};

				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(verifyRecency as any).mockReturnValue(true);
				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(checkPowSignature as any).mockImplementation(() => {});
				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(validateSolution as any).mockReturnValue(true);
				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(db.getPowCaptchaRecordByChallenge as any).mockResolvedValue(
					challengeRecord,
				);
				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(db.updatePowCaptchaRecordResult as any).mockResolvedValue(undefined);
				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(db.updateSessionRecord as any).mockResolvedValue(undefined);

				await powCaptchaManager.verifyPowCaptchaSolution({
					challenge,
					providerChallengeSignature: "sig",
					nonce: 12345,
					timeout: 1000,
					userTimestampSignature: "userSig",
					ipAddress,
					salt: embedData(
						"0x0101010101010101010101010101010101010101010101010101010101010101",
						[120, 45],
					),
				});

				// Both record result and session should be updated
				expect(db.updatePowCaptchaRecordResult).toHaveBeenCalledOnce();
				expect(db.updateSessionRecord).toHaveBeenCalledWith(sessionId, {
					userSubmitted: true,
					result: { status: CaptchaStatus.approved },
				});
			});

			it("should write timeout result and session for timed-out solution with session", async () => {
				const timestamp = Date.now();
				const userAccount = "testUserAccount";
				const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${pair.address}`;
				const sessionId = "test-session-id";
				const ipAddress = getIPAddress("1.1.1.1");
				const headers: RequestHeaders = {};
				const challengeRecord: PoWCaptchaStored = {
					challenge,
					difficulty: 4,
					dappAccount: pair.address,
					userAccount,
					requestedAtTimestamp: new Date(timestamp),
					submittedAtTimestamp: new Date(0),
					result: { status: CaptchaStatus.pending },
					userSubmitted: false,
					serverChecked: false,
					ipAddress: getCompositeIpAddress(ipAddress),
					headers,
					ja4: "ja4",
					providerSignature: "sig",
					lastUpdatedTimestamp: new Date(),
					sessionId,
				};

				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(verifyRecency as any).mockReturnValue(false);
				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(checkPowSignature as any).mockImplementation(() => {});
				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(db.getPowCaptchaRecordByChallenge as any).mockResolvedValue(
					challengeRecord,
				);
				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(db.updatePowCaptchaRecordResult as any).mockResolvedValue(undefined);
				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(db.updateSessionRecord as any).mockResolvedValue(undefined);

				const result = await powCaptchaManager.verifyPowCaptchaSolution({
					challenge,
					providerChallengeSignature: "sig",
					nonce: 12345,
					timeout: 1000,
					userTimestampSignature: "userSig",
					ipAddress,
				});

				expect(result.verified).toBe(false);
				expect(db.updatePowCaptchaRecordResult).toHaveBeenCalledOnce();
				expect(db.updateSessionRecord).toHaveBeenCalledWith(sessionId, {
					userSubmitted: true,
					blocked: true,
					result: {
						status: CaptchaStatus.disapproved,
						reason: "CAPTCHA.INVALID_TIMESTAMP",
					},
				});
			});
		});

		describe("serverVerifyPowCaptchaSolution batched writes", () => {
			it("should accumulate pow record updates and write once on success", async () => {
				const dappAccount = "dappAccount";
				const timestamp = Date.now();
				const userAccount = "testUserAccount";
				const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;
				const sessionId = "test-session-id";
				const ipAddress = getIPAddress("1.1.1.1");

				const challengeRecord: PoWCaptchaStored = {
					challenge,
					difficulty: 4,
					dappAccount,
					userAccount,
					requestedAtTimestamp: new Date(timestamp),
					submittedAtTimestamp: new Date(),
					result: { status: CaptchaStatus.approved },
					userSubmitted: true,
					serverChecked: false,
					ipAddress: getCompositeIpAddress(ipAddress),
					headers: {},
					ja4: "ja4",
					providerSignature: "sig",
					lastUpdatedTimestamp: new Date(),
					sessionId,
				};

				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(db.getPowCaptchaRecordByChallenge as any).mockResolvedValue(
					challengeRecord,
				);
				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(verifyRecency as any).mockReturnValue(true);
				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(db.markDappUserPoWCommitmentsChecked as any).mockResolvedValue(1);
				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(db.updatePowCaptchaRecord as any).mockResolvedValue(undefined);
				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(db.updateSessionRecord as any).mockResolvedValue(undefined);
				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(db.getSessionRecordBySessionId as any).mockResolvedValue(undefined);

				const result = await powCaptchaManager.serverVerifyPowCaptchaSolution({
					dappAccount,
					challenge,
					env: mockEnv,
					settings: { verifiedTimeout: 1000 },
				});

				expect(result.verified).toBe(true);
				// markChecked is always written first (anti-replay)
				expect(db.markDappUserPoWCommitmentsChecked).toHaveBeenCalledWith([
					challenge,
				]);
				// Session should be updated with approved result
				expect(db.updateSessionRecord).toHaveBeenCalledWith(
					sessionId,
					{
						serverChecked: true,
						result: { status: CaptchaStatus.approved },
					},
					true,
				);
			});

			it("should accumulate providedIp and write in single batch on success with IP", async () => {
				const dappAccount = "dappAccount";
				const timestamp = Date.now();
				const userAccount = "testUserAccount";
				const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;
				const sessionId = "test-session-id";
				const ipAddress = getIPAddress("1.1.1.1");

				const challengeRecord: PoWCaptchaStored = {
					challenge,
					difficulty: 4,
					dappAccount,
					userAccount,
					requestedAtTimestamp: new Date(timestamp),
					submittedAtTimestamp: new Date(),
					result: { status: CaptchaStatus.approved },
					userSubmitted: true,
					serverChecked: false,
					ipAddress: getCompositeIpAddress(ipAddress),
					headers: {},
					ja4: "ja4",
					providerSignature: "sig",
					lastUpdatedTimestamp: new Date(),
					sessionId,
				};

				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(db.getPowCaptchaRecordByChallenge as any).mockResolvedValue(
					challengeRecord,
				);
				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(verifyRecency as any).mockReturnValue(true);
				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(db.markDappUserPoWCommitmentsChecked as any).mockResolvedValue(1);
				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(db.getClientRecord as any).mockResolvedValue(undefined);
				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(db.updatePowCaptchaRecord as any).mockResolvedValue(undefined);
				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(db.updateSessionRecord as any).mockResolvedValue(undefined);
				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(db.getSessionRecordBySessionId as any).mockResolvedValue(undefined);

				await powCaptchaManager.serverVerifyPowCaptchaSolution({
					dappAccount,
					challenge,
					env: mockEnv,
					settings: { verifiedTimeout: 1000 },
					ip: "2.2.2.2",
				});

				// Should write providedIp in single batch call
				expect(db.updatePowCaptchaRecord).toHaveBeenCalledOnce();
				const updateCall = vi.mocked(db.updatePowCaptchaRecord).mock
					.calls[0] as unknown[];
				expect(updateCall[0]).toBe(challenge);
				expect(updateCall[1]).toHaveProperty("providedIp");
			});

			it("should not run subsequent checks after first failure (recency)", async () => {
				const dappAccount = "dappAccount";
				const timestamp = Date.now();
				const userAccount = "testUserAccount";
				const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;

				const challengeRecord: PoWCaptchaStored = {
					challenge,
					difficulty: 4,
					dappAccount,
					userAccount,
					requestedAtTimestamp: new Date(timestamp),
					submittedAtTimestamp: new Date(0),
					result: { status: CaptchaStatus.approved },
					userSubmitted: true,
					serverChecked: false,
					ipAddress: getCompositeIpAddress(getIPAddress("1.1.1.1")),
					headers: {},
					ja4: "ja4",
					providerSignature: "sig",
					lastUpdatedTimestamp: new Date(),
				};

				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(db.getPowCaptchaRecordByChallenge as any).mockResolvedValue(
					challengeRecord,
				);
				// First check fails: recency
				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(verifyRecency as any).mockReturnValue(false);
				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(db.markDappUserPoWCommitmentsChecked as any).mockResolvedValue(1);
				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(db.updatePowCaptchaRecord as any).mockResolvedValue(undefined);

				const result = await powCaptchaManager.serverVerifyPowCaptchaSolution({
					dappAccount,
					challenge,
					env: mockEnv,
					settings: {
						verifiedTimeout: 1000,
						spamEmailDomainCheckEnabled: true,
					},
					email: "user@spam.com",
				});

				expect(result.verified).toBe(false);
				expect(result.reason).toBe("API.TIMESTAMP_TOO_OLD");
				// Spam email check should NOT have been called since recency already failed
				expect(db.getSpamEmailDomain).not.toHaveBeenCalled();
			});

			it("reads the session but does not look up the ip once recency has failed", async () => {
				const dappAccount = "dappAccount";
				const userAccount = "testUserAccount";
				const challenge: PoWChallengeId = `${Date.now()}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;
				const challengeRecord: Partial<PoWCaptchaStored> = {
					challenge,
					dappAccount,
					userAccount,
					sessionId: "session-abc",
					requestedAtTimestamp: new Date(),
					submittedAtTimestamp: new Date(0),
					result: { status: CaptchaStatus.approved },
					serverChecked: false,
					ipAddress: getCompositeIpAddress(getIPAddress("1.1.1.1")),
				};
				vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
					challengeRecord as PoWCaptchaRecord,
				);

				const result = await powCaptchaManager.serverVerifyPowCaptchaSolution({
					dappAccount,
					challenge,
					env: mockEnv,
					settings: { verifiedTimeout: 1000 },
					ip: "1.1.1.1",
				});

				expect(result.reason).toBe("API.TIMESTAMP_TOO_OLD");
				expect(db.getSessionRecordBySessionId).toHaveBeenCalledWith(
					"session-abc",
				);
				expect(mockEnv.ipInfoService.lookup).not.toHaveBeenCalled();
			});

			it("should write accumulated failure result in single batch", async () => {
				const dappAccount = "dappAccount";
				const timestamp = Date.now();
				const userAccount = "testUserAccount";
				const challenge: PoWChallengeId = `${timestamp}${POW_SEPARATOR}${userAccount}${POW_SEPARATOR}${dappAccount}`;

				const challengeRecord: PoWCaptchaStored = {
					challenge,
					difficulty: 4,
					dappAccount,
					userAccount,
					requestedAtTimestamp: new Date(timestamp),
					submittedAtTimestamp: new Date(0),
					result: { status: CaptchaStatus.approved },
					userSubmitted: true,
					serverChecked: false,
					ipAddress: getCompositeIpAddress(getIPAddress("1.1.1.1")),
					headers: {},
					ja4: "ja4",
					providerSignature: "sig",
					lastUpdatedTimestamp: new Date(),
				};

				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(db.getPowCaptchaRecordByChallenge as any).mockResolvedValue(
					challengeRecord,
				);
				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(verifyRecency as any).mockReturnValue(false);
				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(db.markDappUserPoWCommitmentsChecked as any).mockResolvedValue(1);
				// biome-ignore lint/suspicious/noExplicitAny: test mock
				(db.updatePowCaptchaRecord as any).mockResolvedValue(undefined);

				await powCaptchaManager.serverVerifyPowCaptchaSolution({
					dappAccount,
					challenge,
					env: mockEnv,
					settings: { verifiedTimeout: 1000 },
				});

				// Should batch the failure result into a single write
				expect(db.updatePowCaptchaRecord).toHaveBeenCalledOnce();
				expect(db.updatePowCaptchaRecord).toHaveBeenCalledWith(challenge, {
					blocked: true,
					result: {
						status: CaptchaStatus.disapproved,
						reason: "API.TIMESTAMP_TOO_OLD",
					},
				});
			});
		});
	});

	describe("serverVerifyPowCaptchaSolution with maxEmailSubmissionCount", () => {
		// Full positional call — the count check block sits between the
		// pattern rules and the traffic filter and needs `storeMetadata`
		// on to be evaluated (same gating as img/puzzle).
		const invoke = async ({
			challenge,
			dappAccount,
			email,
			maxEmailSubmissionCount,
			storeMetadata,
		}: {
			challenge: PoWChallengeId;
			dappAccount: string;
			email: string | undefined;
			maxEmailSubmissionCount: number | undefined;
			storeMetadata: boolean;
		}) =>
			powCaptchaManager.serverVerifyPowCaptchaSolution({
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

		const seedApprovedChallenge = (
			challenge: PoWChallengeId,
			dappAccount: string,
		): PoWCaptchaStored => {
			const record: PoWCaptchaStored = {
				challenge,
				difficulty: 4,
				dappAccount,
				userAccount: "user",
				requestedAtTimestamp: new Date(),
				submittedAtTimestamp: new Date(),
				serverChecked: false,
				result: { status: CaptchaStatus.approved },
				ipAddress: getCompositeIpAddress(getIPAddress("1.1.1.1")),
				providerSignature: "sig",
				userSubmitted: true,
				headers: {},
				ja4: "j",
			};
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getPowCaptchaRecordByChallenge as any).mockResolvedValue(record);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.markDappUserPoWCommitmentsChecked as any).mockResolvedValue(1);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.updatePowCaptchaRecord as any).mockResolvedValue(undefined);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(verifyRecency as any).mockImplementation(() => true);
			return record;
		};

		it("rejects with SPAM_EMAIL_COUNT_EXCEEDED at the cap", async () => {
			const dappAccount = "dappAccount";
			const challenge: PoWChallengeId =
				`1${POW_SEPARATOR}u${POW_SEPARATOR}${dappAccount}` as PoWChallengeId;
			seedApprovedChallenge(challenge, dappAccount);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.countCommitmentsByNormalisedEmail as any).mockResolvedValue(3);

			const result = await invoke({
				challenge,
				dappAccount,
				email: "alice+promo@gmail.com",
				maxEmailSubmissionCount: 3,
				storeMetadata: true,
			});

			expect(result.verified).toBe(false);
			expect(result.reason).toBe("API.SPAM_EMAIL_COUNT_EXCEEDED");
			expect(db.countCommitmentsByNormalisedEmail).toHaveBeenCalledWith(
				dappAccount,
				"alice@gmail.com",
			);
			// Failure result is batched into a single write.
			expect(db.updatePowCaptchaRecord).toHaveBeenCalledWith(
				challenge,
				expect.objectContaining({
					result: expect.objectContaining({
						status: CaptchaStatus.disapproved,
						reason: ResultReason.SPAM_EMAIL_COUNT_EXCEEDED,
					}),
				}),
			);
		});

		it("allows when the prior count is below the cap and writes emailNormalised", async () => {
			const dappAccount = "dappAccount";
			const challenge: PoWChallengeId =
				`2${POW_SEPARATOR}u${POW_SEPARATOR}${dappAccount}` as PoWChallengeId;
			seedApprovedChallenge(challenge, dappAccount);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.countCommitmentsByNormalisedEmail as any).mockResolvedValue(0);

			const result = await invoke({
				challenge,
				dappAccount,
				email: "alice+a@googlemail.com",
				maxEmailSubmissionCount: 3,
				storeMetadata: true,
			});

			expect(result.verified).toBe(true);
			// The stored metadata must carry the normalised email — this
			// is what a subsequent count check will read.
			expect(db.updatePowCaptchaRecord).toHaveBeenCalledWith(
				challenge,
				expect.objectContaining({
					metadata: expect.objectContaining({
						email: "alice+a@googlemail.com",
						emailNormalised: "alice@gmail.com",
					}),
				}),
			);
		});

		it("skips the count query when storeMetadata is off", async () => {
			const dappAccount = "dappAccount";
			const challenge: PoWChallengeId =
				`3${POW_SEPARATOR}u${POW_SEPARATOR}${dappAccount}` as PoWChallengeId;
			seedApprovedChallenge(challenge, dappAccount);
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
			const challenge: PoWChallengeId =
				`4${POW_SEPARATOR}u${POW_SEPARATOR}${dappAccount}` as PoWChallengeId;
			seedApprovedChallenge(challenge, dappAccount);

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

	describe("serverVerifyPowCaptchaSolution client session correlation", () => {
		// Positional call — clientSessionId is the last argument, after
		// storeMetadata.
		const invoke = async (
			challenge: PoWChallengeId,
			dappAccount: string,
			clientSessionId: string | undefined,
		) =>
			powCaptchaManager.serverVerifyPowCaptchaSolution({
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

		const seedApprovedChallenge = (
			challenge: PoWChallengeId,
			dappAccount: string,
			clientMetaData?: ClientMetaData,
		): PoWCaptchaStored => {
			const record: PoWCaptchaStored = {
				challenge,
				difficulty: 4,
				dappAccount,
				userAccount: "user",
				requestedAtTimestamp: new Date(),
				submittedAtTimestamp: new Date(),
				serverChecked: false,
				result: { status: CaptchaStatus.approved },
				ipAddress: getCompositeIpAddress(getIPAddress("1.1.1.1")),
				providerSignature: "sig",
				userSubmitted: true,
				headers: {},
				ja4: "j",
				...(clientMetaData && { clientMetaData }),
			};
			vi.mocked(db.getPowCaptchaRecordByChallenge).mockResolvedValue(
				// PoWCaptchaRecord = mongoose.Document & PoWCaptchaStored; the
				// verify path only reads the stored fields (same widening as
				// the mocks above).
				record as unknown as PoWCaptchaRecord,
			);
			vi.mocked(db.markDappUserPoWCommitmentsChecked).mockResolvedValue(1);
			vi.mocked(db.updatePowCaptchaRecord).mockResolvedValue(undefined);
			vi.mocked(verifyRecency).mockImplementation(() => true);
			return record;
		};

		it("verifies when the recorded session id matches", async () => {
			const dappAccount = "dappAccount";
			const challenge: PoWChallengeId =
				`1${POW_SEPARATOR}u${POW_SEPARATOR}${dappAccount}` as PoWChallengeId;
			seedApprovedChallenge(challenge, dappAccount, {
				clientSessionId: "jti-1",
			});

			const result = await invoke(challenge, dappAccount, "jti-1");

			expect(result.verified).toBe(true);
		});

		it("rejects with CLIENT_SESSION_MISMATCH when the ids differ", async () => {
			const dappAccount = "dappAccount";
			const challenge: PoWChallengeId =
				`2${POW_SEPARATOR}u${POW_SEPARATOR}${dappAccount}` as PoWChallengeId;
			seedApprovedChallenge(challenge, dappAccount, {
				clientSessionId: "jti-1",
			});

			const result = await invoke(challenge, dappAccount, "jti-2");

			expect(result.verified).toBe(false);
			expect(result.reason).toBe("API.CLIENT_SESSION_MISMATCH");
			expect(db.updatePowCaptchaRecord).toHaveBeenCalledWith(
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
			const challenge: PoWChallengeId =
				`3${POW_SEPARATOR}u${POW_SEPARATOR}${dappAccount}` as PoWChallengeId;
			seedApprovedChallenge(challenge, dappAccount);

			const result = await invoke(challenge, dappAccount, "jti-1");

			expect(result.verified).toBe(false);
			expect(result.reason).toBe("API.CLIENT_SESSION_MISMATCH");
		});

		it("does not correlate when the dapp server sends no session id", async () => {
			const dappAccount = "dappAccount";
			const challenge: PoWChallengeId =
				`4${POW_SEPARATOR}u${POW_SEPARATOR}${dappAccount}` as PoWChallengeId;
			seedApprovedChallenge(challenge, dappAccount, {
				clientSessionId: "jti-1",
			});

			const result = await invoke(challenge, dappAccount, undefined);

			expect(result.verified).toBe(true);
		});
	});
});
