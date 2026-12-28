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

import { u8aToHex } from "@polkadot/util";
import {
	compareCaptchaSolutions,
	computePendingRequestHash,
	parseAndSortCaptchaSolutions,
} from "@prosopo/datasets";
import { type Logger, getLogger } from "@prosopo/logger";
import type { KeyringPair } from "@prosopo/types";
import {
	type Captcha,
	type CaptchaSolution,
	CaptchaStatus,
	CaptchaType,
	type ClientMetaData,
	FrictionlessReason,
	InputMethod,
	IpAddressType,
	type PendingImageCaptchaRequest,
	type RequestHeaders,
	ResultReason,
	type Session,
	type UserCommitment,
	WebRtcClientStatus,
	WebRtcOutcome,
	type WebRtcSignal,
} from "@prosopo/types";
import type { IProviderDatabase } from "@prosopo/types-database";
import type { ProviderEnvironment } from "@prosopo/types-env";
import type { AccessRulesStorage } from "@prosopo/user-access-policy";
import { embedData, getIPAddress } from "@prosopo/util";
import { randomAsHex, signatureVerify } from "@prosopo/util-crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { applyRouter } from "../../../../tasks/frictionless/routingMachine.js";
import { ImgCaptchaManager } from "../../../../tasks/imgCaptcha/imgCaptchaTasks.js";
import { buildTreeAndGetCommitmentId } from "../../../../tasks/imgCaptcha/imgCaptchaTasksUtils.js";
import type {
	PostSolveRequest,
	PostSolveRouting,
} from "../../../../tasks/postSolveRouting.js";
import { shuffleArray } from "../../../../util.js";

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

const loggerOuter = getLogger("info", "test:img-captcha-tasks");

// Mock dependencies
vi.mock("@prosopo/datasets", () => ({
	computePendingRequestHash: vi.fn(),
	compareCaptchaSolutions: vi.fn(),
	parseAndSortCaptchaSolutions: vi.fn(),
}));
vi.mock("@prosopo/util-crypto", () => ({
	randomAsHex: vi.fn(),
	signatureVerify: vi.fn(),
}));
vi.mock("@polkadot/util", () => ({
	u8aToHex: vi.fn(),
	stringToHex: vi.fn(),
}));
vi.mock("../../../../util.js", async (importOriginal) => {
	return {
		...(await importOriginal<typeof import("../../../../util.js")>()),
		shuffleArray: vi.fn(),
	};
});
vi.mock("../../../../tasks/imgCaptcha/imgCaptchaTasksUtils.js", () => ({
	buildTreeAndGetCommitmentId: vi.fn(),
}));
vi.mock("../../../../tasks/frictionless/routingMachine.js", () => ({
	applyRouter: vi.fn(),
}));

const mockCaptchas = [
	{
		captchaId: "captcha1",
		solution: "solution1",
		question: "question1",
		options: ["option1"],
		datasetId: "datasetId",
		solved: true,
	},
	{
		captchaId: "captcha2",
		solution: "solution2",
		question: "question2",
		options: ["option2"],
		datasetId: "datasetId",
		solved: true,
	},
	{
		captchaId: "captcha3",
		solution: "solution3",
		question: "question3",
		options: ["option3"],
		datasetId: "datasetId",
		solved: true,
	},
	{
		captchaId: "captcha4",
		solution: "solution4",
		question: "question4",
		options: ["option4"],
		datasetId: "datasetId",
		solved: true,
	},
	{
		captchaId: "captcha5",
		solution: "solution5",
		question: "question5",
		options: ["option5"],
		datasetId: "datasetId",
		solved: true,
	},
	{
		captchaId: "captcha6",
		solution: "solution6",
		question: "question6",
		options: ["option6"],
		datasetId: "datasetId",
		solved: false,
	},
	{
		captchaId: "captcha7",
		solution: "solution7",
		question: "question7",
		options: ["option7"],
		datasetId: "datasetId",
		solved: false,
	},
	{
		captchaId: "captcha8",
		solution: "solution8",
		question: "question8",
		options: ["option8"],
		datasetId: "datasetId",
		solved: false,
	},
	{
		captchaId: "captcha9",
		solution: "solution9",
		question: "question9",
		options: ["option9"],
		datasetId: "datasetId",
		solved: false,
	},
] as unknown as Captcha[];

describe("ImgCaptchaManager", () => {
	let db: IProviderDatabase;
	let pair: KeyringPair;
	let logger: Logger; // biome-ignore lint/suspicious/noExplicitAny: tests
	let captchaConfig: any;
	let imgCaptchaManager: ImgCaptchaManager;
	let mockEnv: ProviderEnvironment;

	beforeEach(() => {
		db = {
			getRandomCaptcha: vi.fn(
				(solved: boolean, datasetId: string, size: number) => {
					console.log("solved", solved, "datasetId", datasetId, "size", size);
					return mockCaptchas
						.filter(
							(captcha) =>
								captcha.solved === solved && captcha.datasetId === datasetId,
						)
						.splice(0, size);
				},
			),
			getDatasetDetails: vi.fn(),
			storePendingImageCommitment: vi.fn(),
			getPendingImageCommitment: vi.fn(),
			updatePendingImageCommitmentStatus: vi.fn().mockResolvedValue(true),
			storeDappUserSolution: vi.fn(),
			approveDappUserCommitment: vi.fn(),
			disapproveDappUserCommitment: vi.fn(),
			updateDappUserCommitment: vi.fn(),
			getCaptchaById: vi.fn(),
			getDappUserCommitmentById: vi.fn(),
			getDappUserCommitmentByAccount: vi.fn(),
			markDappUserCommitmentsChecked: vi.fn().mockResolvedValue(1),
			getSessionRecordBySessionId: vi.fn(),
			updateSessionRecord: vi.fn(),
			getSpamEmailDomain: vi.fn(),
			getClientRecord: vi.fn(),
			getSolutionByCaptchaId: vi.fn(),
			storeUserImageCaptchaSolution: vi.fn(),
			countCommitmentsByNormalisedEmail: vi.fn(),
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
			// Child logger binds context but routes to the same spies so
			// existing `.mock.calls` assertions keep working. Mirrors the
			// real `Logger.with(obj)` signature.
			with(_obj: object) {
				return this;
			},
		} as unknown as Logger;
		logger = mockLogger;

		captchaConfig = {
			solved: { count: 5 },
			unsolved: { count: 4 },
		};

		imgCaptchaManager = new ImgCaptchaManager({
			db,
			pair,
			config: captchaConfig,
			logger,
		});

		mockEnv = {
			config: {
				ipApi: {
					apiKey: "testKey",
					baseUrl: "https://api.ipapi.is",
				},
			},
			// `verifyImageCaptchaSolution` calls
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

		vi.clearAllMocks();
	});

	describe("getCaptchaWithProof", () => {
		it("should get captcha with proof", async () => {
			const datasetId = "datasetId";
			const size = 3;
			const solved = true;
			const captchaDocs = [
				{
					captchaId: "captcha1",
					solution: "solution1",
					question: "question1",
					options: ["option1"],
					datasetId,
				},
			] as unknown as Captcha[];

			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getRandomCaptcha as any).mockResolvedValue(captchaDocs);

			const result = await imgCaptchaManager.getCaptchaWithProof(
				datasetId,
				solved,
				size,
			);

			expect(result).toEqual(captchaDocs);
			expect(db.getRandomCaptcha).toHaveBeenCalledWith(solved, datasetId, size);
		});

		it("should throw an error if get captcha with proof fails", async () => {
			const datasetId = "datasetId";
			const size = 3;
			const solved = true;
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getRandomCaptcha as any).mockResolvedValue(null);

			await expect(
				imgCaptchaManager.getCaptchaWithProof(datasetId, solved, size),
			).rejects.toMatchObject({
				code: "DB_QUERY_FAILED",
				errorId: "DB_QUERY_FAILED:PROV-59",
				message: "Failed to get captcha",
			});
		});

		it("should getCaptchaWithProof of specific size", async () => {
			const datasetId = "datasetId";
			const size = 3;

			const solvedResult = await imgCaptchaManager.getCaptchaWithProof(
				datasetId,
				true,
				size,
			);

			expect(solvedResult.length).toBe(size);

			const unsolvedResult = await imgCaptchaManager.getCaptchaWithProof(
				datasetId,
				false,
				size,
			);

			expect(unsolvedResult.length).toBe(size);
		});
	});

	describe("getRandomCaptchasAndRequestHash", () => {
		it("should get random captchas and request hash", async () => {
			const datasetId = "datasetId";
			const userAccount = "userAccount";
			const dataset = { datasetId, captchas: [] };
			const ipAddress = getIPAddress("1.1.1.1");
			const headers: RequestHeaders = { a: "1", b: "2", c: "3" };
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getDatasetDetails as any).mockResolvedValue(dataset); // biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getRandomCaptcha as any).mockResolvedValue([]); // biome-ignore lint/suspicious/noExplicitAny: tests
			(randomAsHex as any).mockReturnValue("randomSalt"); // biome-ignore lint/suspicious/noExplicitAny: tests
			(computePendingRequestHash as any).mockReturnValue("computedHash"); // biome-ignore lint/suspicious/noExplicitAny: tests
			(pair.sign as any).mockReturnValue("hexSignedRequestHash"); // biome-ignore lint/suspicious/noExplicitAny: tests
			(u8aToHex as any).mockReturnValue("hexSignedRequestHash"); // biome-ignore lint/suspicious/noExplicitAny: tests
			(shuffleArray as any).mockReturnValue([]);

			const result = await imgCaptchaManager.getRandomCaptchasAndRequestHash({
				datasetId,
				userAccount,
				dappAccount: "dappAccount",
				ipAddress,
				captchaConfig,
				threshold: 0.8,
			});

			expect(result).toEqual({
				captchas: [],
				requestHash: "computedHash",
				timestamp: expect.any(Number),
				signedRequestHash: "hexSignedRequestHash",
			});
			expect(db.storePendingImageCommitment).toHaveBeenCalledWith(
				expect.objectContaining({ userAccount, dappAccount: "dappAccount" }),
			);
		});

		it("should throw an error if dataset details are not found", async () => {
			const datasetId = "datasetId";
			const userAccount = "userAccount";
			const ipAddress = getIPAddress("1.1.1.1");
			const headers: RequestHeaders = { a: "1", b: "2", c: "3" };

			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getDatasetDetails as any).mockResolvedValue(null);

			await expect(
				imgCaptchaManager.getRandomCaptchasAndRequestHash({
					datasetId,
					userAccount,
					dappAccount: "dappAccount",
					ipAddress,
					captchaConfig: { solved: { count: 1 }, unsolved: { count: 1 } },
					threshold: 0.8,
				}),
			).rejects.toMatchObject({
				code: "DB_QUERY_FAILED",
				errorId: "DB_QUERY_FAILED:PROV-60",
				message: "Failed to get dataset",
			});
		});
	});

	it("should validate received captchas against stored captchas", async () => {
		const captchas = [
			{ captchaId: "captcha1", solution: "solution1", salt: "salt1" },
		] as unknown as CaptchaSolution[];
		const storedCaptchas = [
			{
				captchaId: "captcha1",
				solution: "solution1",
				question: "question1",
				options: ["option1"],
				datasetId: "dataset1",
			},
		] as unknown as Captcha[];
		// biome-ignore lint/suspicious/noExplicitAny: tests
		(parseAndSortCaptchaSolutions as any).mockReturnValue(captchas); // biome-ignore lint/suspicious/noExplicitAny: tests
		(db.getCaptchaById as any).mockResolvedValue(storedCaptchas);

		const result =
			await imgCaptchaManager.validateReceivedCaptchasAgainstStoredCaptchas(
				captchas,
			);

		expect(result).toEqual({
			storedCaptchas,
			receivedCaptchas: captchas,
			captchaIds: ["captcha1"],
		});
	});

	it("should throw an error if received captchas length does not match stored captchas", async () => {
		const captchas = [
			{ captchaId: "captcha1", solution: "solution1", salt: "salt1" },
		] as unknown as CaptchaSolution[];
		// biome-ignore lint/suspicious/noExplicitAny: tests
		(parseAndSortCaptchaSolutions as any).mockReturnValue(captchas); // biome-ignore lint/suspicious/noExplicitAny: tests
		(db.getCaptchaById as any).mockResolvedValue([]);

		await expect(
			imgCaptchaManager.validateReceivedCaptchasAgainstStoredCaptchas(captchas),
		).rejects.toMatchObject({
			code: "INVALID_DATA",
			errorId: "INVALID_DATA:PROV-66",
			message: "Invalid captcha id",
		});
	});

	it("should validate dapp user solution request is pending", async () => {
		const requestHash = "requestHash";
		const deadlineTimestamp = new Date(Date.now() + 10000);
		const pendingRecord = {
			requestHash: "requestHash",
			userAccount: "userAccount",
			datasetId: "datasetId",
			salt: "salt",
			deadlineTimestamp: deadlineTimestamp,
			currentBlockNumber: 0,
		} as unknown as PendingImageCaptchaRequest;
		const userAccount = "userAccount";
		const captchaIds = ["captcha1"];
		// biome-ignore lint/suspicious/noExplicitAny: tests
		(computePendingRequestHash as any).mockReturnValue("requestHash");

		const result =
			await imgCaptchaManager.validateDappUserSolutionRequestIsPending(
				requestHash,
				pendingRecord,
				userAccount,
				captchaIds,
			);

		expect(result).toBe(true);
	});

	it("should return false if deadline has expired", async () => {
		const requestHash = "requestHash";
		const deadline = new Date(Date.now() - 10000);
		const pendingRecord = {
			requestHash: "requestHash",
			userAccount: "userAccount",
			datasetId: "datasetId",
			salt: "salt",
			deadlineTimestamp: deadline,
			currentBlockNumber: 0,
		} as unknown as PendingImageCaptchaRequest;
		const userAccount = "userAccount";
		const captchaIds = ["captcha1"];

		const result =
			await imgCaptchaManager.validateDappUserSolutionRequestIsPending(
				requestHash,
				pendingRecord,
				userAccount,
				captchaIds,
			);

		expect(result).toBe(false);

		// biome-ignore lint/suspicious/noExplicitAny: <explanation>
		const logFn = (logger.info as any).mock.calls[0][0];
		const logObj = logFn();
		expect(logObj).toMatchObject({
			msg: "Deadline for responding to captcha has expired",
		});
	});

	describe("dappUserSolution — failed challenge", () => {
		const submitIncorrectSolution = async (
			issuedTo?: string,
		): Promise<Awaited<ReturnType<ImgCaptchaManager["dappUserSolution"]>>> => {
			const userAccount = "userAccount";
			const dappAccount = "dappAccount";
			const requestHash = "requestHash";
			// salt "0x00" decodes (via extractData) to an empty pair list, so the
			// real pair-construction helpers run without needing fixture crypto.
			const captchas = [
				{ captchaId: "captcha1", solution: ["a"], salt: "0x00" },
			] as unknown as CaptchaSolution[];
			const timestamp = Date.now();
			const ipAddress = getIPAddress("1.1.1.1");
			const headers: RequestHeaders = { a: "1", b: "2", c: "3" };

			// Both signatures are mocked valid so the flow reaches the
			// solution-comparison branch instead of throwing on a bad signature.
			vi.mocked(signatureVerify).mockReturnValue({
				crypto: "sr25519",
				isValid: true,
				isWrapped: false,
				publicKey: new Uint8Array(),
			});

			// No sessionId on the pending record: the session-update write is
			// skipped, keeping the assertion focused on commitment disapproval.
			const pendingRecord = {
				requestHash,
				salt: "0x00",
				threshold: 0.8,
				deadlineTimestamp: new Date(timestamp + 10_000),
				...(issuedTo !== undefined && { dappAccount: issuedTo }),
			} as unknown as PendingImageCaptchaRequest;
			vi.mocked(db.getPendingImageCommitment).mockResolvedValue(pendingRecord);

			// The pending/received validators have their own tests; stub them here
			// to inject controlled stored/received captchas for the comparison.
			vi.spyOn(
				imgCaptchaManager,
				"validateDappUserSolutionRequestIsPending",
			).mockResolvedValue(true);
			const storedCaptchas = [
				{ captchaId: "captcha1", datasetId: "datasetId", items: [{}, {}] },
			] as unknown as Captcha[];
			vi.spyOn(
				imgCaptchaManager,
				"validateReceivedCaptchasAgainstStoredCaptchas",
			).mockResolvedValue({
				storedCaptchas,
				receivedCaptchas: captchas,
				captchaIds: ["captcha1"],
			});

			vi.mocked(buildTreeAndGetCommitmentId).mockReturnValue({
				tree: { proof: vi.fn() },
				commitmentId: "commitmentId",
			} as unknown as ReturnType<typeof buildTreeAndGetCommitmentId>);

			vi.mocked(db.getSolutionByCaptchaId).mockResolvedValue({
				captchaId: "captcha1",
				solution: ["a"],
			} as unknown as Awaited<ReturnType<typeof db.getSolutionByCaptchaId>>);

			// The user selected the wrong images: the comparison fails.
			vi.mocked(compareCaptchaSolutions).mockReturnValue(false);

			const result = await imgCaptchaManager.dappUserSolution({
				userAccount,
				dappAccount,
				requestHash,
				captchas,
				userTimestampSignature: "userTimestampSignature",
				timestamp,
				providerRequestHashSignature: "providerRequestHashSignature",
				ipAddress,
				headers,
				ja4: "ja4",
			});
			return result;
		};

		it("disapproves the commitment and returns verified:false when the submitted solution is incorrect", async () => {
			const result = await submitIncorrectSolution();

			expect(result.verified).toBe(false);
			expect(compareCaptchaSolutions).toHaveBeenCalled();
			expect(db.disapproveDappUserCommitment).toHaveBeenCalledWith({
				commitmentId: "commitmentId",
				reason: "CAPTCHA.INVALID_SOLUTION",
				coords: expect.anything(),
			});
			expect(db.approveDappUserCommitment).not.toHaveBeenCalled();
		});

		it("does not evaluate a solution submitted for a site the challenge was not issued to", async () => {
			const result = await submitIncorrectSolution("otherDappAccount");

			expect(result.verified).toBe(false);
			expect(db.updatePendingImageCommitmentStatus).not.toHaveBeenCalled();
			expect(compareCaptchaSolutions).not.toHaveBeenCalled();
			expect(db.storeUserImageCaptchaSolution).not.toHaveBeenCalled();
			expect(db.approveDappUserCommitment).not.toHaveBeenCalled();
		});

		it("evaluates a solution submitted for the site the challenge was issued to", async () => {
			await submitIncorrectSolution("dappAccount");

			expect(compareCaptchaSolutions).toHaveBeenCalled();
		});

		it("evaluates a challenge issued before the issuing site was recorded", async () => {
			await submitIncorrectSolution("");

			expect(compareCaptchaSolutions).toHaveBeenCalled();
		});

		it("does not evaluate a submission whose request hash a concurrent submission already consumed", async () => {
			vi.mocked(db.updatePendingImageCommitmentStatus).mockResolvedValue(false);

			const result = await submitIncorrectSolution();

			expect(result.verified).toBe(false);
			expect(compareCaptchaSolutions).not.toHaveBeenCalled();
			expect(db.approveDappUserCommitment).not.toHaveBeenCalled();
			expect(db.disapproveDappUserCommitment).not.toHaveBeenCalled();
		});
	});

	describe("verifyImageCaptchaSolution concurrent verifies", () => {
		it("refuses a verify that lost the server-check claim to a concurrent verify", async () => {
			const commitmentId = "commitmentIdRace";
			const ipAddress = getIPAddress("1.1.1.1");
			// Both verifies read the commitment before either marked it checked.
			const commitment: UserCommitment = {
				id: commitmentId,
				userAccount: "userAccount",
				dappAccount: "dappAccount",
				providerAccount: "providerAccount",
				datasetId: "datasetId",
				result: { status: CaptchaStatus.approved },
				userSignature: "",
				userSubmitted: true,
				serverChecked: false,
				requestedAtTimestamp: new Date(),
				submittedAtTimestamp: new Date(),
				ipAddress: {
					lower: ipAddress.bigInt(),
					upper: 0n,
					type: IpAddressType.v4,
				},
				headers: { a: "1" },
				ja4: "ja4",
				lastUpdatedTimestamp: new Date(),
				pending: false,
				salt: "0x00",
				requestHash: "requestHash",
				threshold: 0.8,
				deadlineTimestamp: new Date(),
			};
			vi.mocked(db.getDappUserCommitmentById).mockResolvedValue(commitment);
			vi.mocked(db.markDappUserCommitmentsChecked).mockResolvedValue(0);

			const result = await imgCaptchaManager.verifyImageCaptchaSolution({
				settings: {},
				user: "userAccount",
				dappAccount: "dappAccount",
				commitmentId,
				env: mockEnv,
			});

			expect(result.verified).toBe(false);
			expect(result.status).toBe("API.USER_ALREADY_VERIFIED");
			expect(db.approveDappUserCommitment).not.toHaveBeenCalled();
		});
	});

	describe("verifyImageCaptchaSolution binds the commitment to its site and user", () => {
		const approvedCommitment = (): UserCommitment => ({
			id: "commitmentIdBound",
			userAccount: "userAccount",
			dappAccount: "dappAccount",
			providerAccount: "providerAccount",
			datasetId: "datasetId",
			result: { status: CaptchaStatus.approved },
			userSignature: "",
			userSubmitted: true,
			serverChecked: false,
			requestedAtTimestamp: new Date(),
			submittedAtTimestamp: new Date(),
			ipAddress: {
				lower: getIPAddress("1.1.1.1").bigInt(),
				upper: 0n,
				type: IpAddressType.v4,
			},
			headers: { a: "1" },
			ja4: "ja4",
			lastUpdatedTimestamp: new Date(),
			pending: false,
			salt: "0x00",
			requestHash: "requestHash",
			threshold: 0.8,
			deadlineTimestamp: new Date(),
		});

		it.each([
			{ name: "site", user: "userAccount", dappAccount: "otherDapp" },
			{ name: "user", user: "otherUser", dappAccount: "dappAccount" },
		])(
			"consumes and refuses a commitment solved for another $name",
			async ({ user, dappAccount }: { user: string; dappAccount: string }) => {
				vi.mocked(db.getDappUserCommitmentById).mockResolvedValue(
					approvedCommitment(),
				);
				vi.mocked(db.markDappUserCommitmentsChecked).mockResolvedValue(1);

				const result = await imgCaptchaManager.verifyImageCaptchaSolution({
					settings: {},
					user,
					dappAccount,
					commitmentId: "commitmentIdBound",
					env: mockEnv,
				});

				expect(result).toEqual({
					status: "API.USER_NOT_VERIFIED_NO_SOLUTION",
					verified: false,
				});
				expect(db.markDappUserCommitmentsChecked).toHaveBeenCalledWith([
					"commitmentIdBound",
				]);
				expect(db.approveDappUserCommitment).not.toHaveBeenCalled();
			},
		);

		it.each([
			{ name: "already checked", serverChecked: true, claimed: 0 },
			{ name: "claimed concurrently", serverChecked: false, claimed: 0 },
		])(
			"gives another site the same answer for a commitment $name",
			async ({
				serverChecked,
				claimed,
			}: { serverChecked: boolean; claimed: number }) => {
				vi.mocked(db.getDappUserCommitmentById).mockResolvedValue({
					...approvedCommitment(),
					serverChecked,
					sessionId: "sessionId",
				});
				vi.mocked(db.markDappUserCommitmentsChecked).mockResolvedValue(claimed);

				const result = await imgCaptchaManager.verifyImageCaptchaSolution({
					settings: {},
					user: "userAccount",
					dappAccount: "otherDapp",
					commitmentId: "commitmentIdBound",
					env: mockEnv,
				});

				expect(result).toEqual({
					status: "API.USER_NOT_VERIFIED_NO_SOLUTION",
					verified: false,
				});
			},
		);

		it("claims the commitment when the site and user match", async () => {
			vi.mocked(db.getDappUserCommitmentById).mockResolvedValue(
				approvedCommitment(),
			);
			vi.mocked(db.markDappUserCommitmentsChecked).mockResolvedValue(0);

			await imgCaptchaManager.verifyImageCaptchaSolution({
				settings: {},
				user: "userAccount",
				dappAccount: "dappAccount",
				commitmentId: "commitmentIdBound",
				env: mockEnv,
			});

			expect(db.markDappUserCommitmentsChecked).toHaveBeenCalledWith([
				"commitmentIdBound",
			]);
		});
	});

	describe("dappUserSolution — how selections were made", () => {
		const saltWith = (coords: number[]): string =>
			embedData(`0x${"a".repeat(128)}`, coords);

		// Two rounds, one tile each, plus the checkbox on the first round.
		const submit = async (
			first: { coords: number[]; inputMethods?: InputMethod[] },
			second: { coords: number[]; inputMethods?: InputMethod[] },
		) => {
			const captchas: CaptchaSolution[] = [
				{
					captchaId: "captcha1",
					captchaContentId: "content1",
					solution: ["a"],
					salt: saltWith(first.coords),
					...(first.inputMethods && { inputMethods: first.inputMethods }),
				},
				{
					captchaId: "captcha2",
					captchaContentId: "content2",
					solution: ["b"],
					salt: saltWith(second.coords),
					...(second.inputMethods && { inputMethods: second.inputMethods }),
				},
			];
			vi.mocked(signatureVerify).mockReturnValue({
				crypto: "sr25519",
				isValid: true,
				isWrapped: false,
				publicKey: new Uint8Array(),
			});
			vi.mocked(db.getPendingImageCommitment).mockResolvedValue({
				requestHash: "requestHash",
				salt: "0x00",
				threshold: 0.8,
				deadlineTimestamp: new Date(Date.now() + 10_000),
				sessionId: "session-1",
			} as unknown as PendingImageCaptchaRequest);
			vi.spyOn(
				imgCaptchaManager,
				"validateDappUserSolutionRequestIsPending",
			).mockResolvedValue(true);
			vi.spyOn(
				imgCaptchaManager,
				"validateReceivedCaptchasAgainstStoredCaptchas",
			).mockResolvedValue({
				storedCaptchas: [
					{ captchaId: "captcha1", datasetId: "datasetId", items: [{}, {}] },
					{ captchaId: "captcha2", datasetId: "datasetId", items: [{}, {}] },
				] as unknown as Captcha[],
				receivedCaptchas: captchas,
				captchaIds: ["captcha1", "captcha2"],
			});
			vi.mocked(buildTreeAndGetCommitmentId).mockReturnValue({
				// Two captchaIds, so dappUserSolution indexes leaves 0 and 1 when
				// building the Merkle proof. Without them `at(tree.leaves, i)`
				// throws before these tests reach what they assert on.
				tree: {
					leaves: [{ hash: "leaf1" }, { hash: "leaf2" }],
					proof: vi.fn(),
				},
				commitmentId: "commitmentId",
			} as unknown as ReturnType<typeof buildTreeAndGetCommitmentId>);
			vi.mocked(db.getSolutionByCaptchaId).mockResolvedValue({
				captchaId: "captcha1",
				solution: ["a"],
			} as unknown as Awaited<ReturnType<typeof db.getSolutionByCaptchaId>>);
			vi.mocked(compareCaptchaSolutions).mockReturnValue(true);

			return imgCaptchaManager.dappUserSolution({
				userAccount: "userAccount",
				dappAccount: "dappAccount",
				requestHash: "requestHash",
				captchas,
				userTimestampSignature: "userTimestampSignature",
				timestamp: Date.now(),
				providerRequestHashSignature: "providerRequestHashSignature",
				ipAddress: getIPAddress("1.1.1.1"),
				headers: {},
				ja4: "ja4",
			});
		};

		const storedCommitment = (): UserCommitment | undefined =>
			vi.mocked(db.storeUserImageCaptchaSolution).mock.calls[0]?.[1];

		beforeEach(() => {
			// The check is skipped under NODE_ENV=test, which vitest sets.
			vi.stubEnv("NODE_ENV", "production");
			return () => {
				vi.unstubAllEnvs();
			};
		});

		it("accepts a keyboard-only solve, whose every position is (0, 0)", async () => {
			const result = await submit(
				{
					coords: [0, 0, 0, 0],
					inputMethods: [InputMethod.keyboard, InputMethod.keyboard],
				},
				{ coords: [0, 0], inputMethods: [InputMethod.keyboard] },
			);

			expect(result.verified).toBe(true);
			expect(db.approveDappUserCommitment).toHaveBeenCalled();
		});

		it("stores how each selection was made, in the shape of the coordinates", async () => {
			await submit(
				{
					coords: [0, 0, 15, 25],
					inputMethods: [InputMethod.keyboard, InputMethod.pointer],
				},
				{ coords: [0, 0], inputMethods: [InputMethod.keyboard] },
			);

			expect(storedCommitment()?.inputMethods).toEqual([
				[InputMethod.keyboard],
				[InputMethod.pointer],
				[InputMethod.keyboard],
			]);
			expect(db.approveDappUserCommitment).toHaveBeenCalledWith(
				"commitmentId",
				[[[0, 0]], [[15, 25]], [[0, 0]]],
			);
		});

		it("stores no input methods for a widget that does not declare them", async () => {
			await submit({ coords: [3, 4, 15, 25] }, { coords: [16, 26] });

			expect(storedCommitment()).toBeDefined();
			expect(storedCommitment()?.inputMethods).toBeUndefined();
		});

		it("copies the session's fingerprint summary onto the commitment", async () => {
			const fingerprintSummary = {
				root: "0xroot",
				groupHash: "0xgroup",
				bucketId: "9f1c3a0e7b2d4c6a8e0f1a2b3c4d5e6f",
			};
			vi.mocked(db.getSessionRecordBySessionId).mockResolvedValue({
				sessionId: "session-1",
				fingerprintSummary,
			} as unknown as Awaited<
				ReturnType<typeof db.getSessionRecordBySessionId>
			>);

			await submit({ coords: [3, 4, 15, 25] }, { coords: [16, 26] });

			expect(db.getSessionRecordBySessionId).toHaveBeenCalledWith("session-1");
			expect(storedCommitment()?.fingerprintSummary).toStrictEqual(
				fingerprintSummary,
			);
		});

		it("stores no fingerprint summary when the session has none", async () => {
			await submit({ coords: [3, 4, 15, 25] }, { coords: [16, 26] });

			expect(storedCommitment()).toBeDefined();
			expect(storedCommitment()).not.toHaveProperty("fingerprintSummary");
		});

		it("still rejects repeated (0, 0) from a widget that does not declare input methods", async () => {
			const result = await submit({ coords: [0, 0, 0, 0] }, { coords: [0, 0] });

			expect(result.verified).toBe(false);
			expect(db.disapproveDappUserCommitment).toHaveBeenCalledWith({
				commitmentId: "commitmentId",
				reason: "CAPTCHA.INVALID_SOLUTION",
				coords: expect.anything(),
			});
			expect(compareCaptchaSolutions).not.toHaveBeenCalled();
		});

		it("rejects a repeated pointer position", async () => {
			const result = await submit(
				{
					coords: [0, 0, 15, 25],
					inputMethods: [InputMethod.keyboard, InputMethod.pointer],
				},
				{ coords: [15, 25], inputMethods: [InputMethod.pointer] },
			);

			expect(result.verified).toBe(false);
			expect(db.approveDappUserCommitment).not.toHaveBeenCalled();
		});

		it("rejects a keyboard selection that carries a pointer position", async () => {
			const result = await submit(
				{
					coords: [3, 4, 15, 25],
					inputMethods: [InputMethod.pointer, InputMethod.keyboard],
				},
				{ coords: [0, 0], inputMethods: [InputMethod.keyboard] },
			);

			expect(result.verified).toBe(false);
			expect(db.approveDappUserCommitment).not.toHaveBeenCalled();
		});

		it("rejects input methods that do not line up with the coordinates", async () => {
			const result = await submit(
				{ coords: [0, 0, 0, 0], inputMethods: [InputMethod.keyboard] },
				{ coords: [0, 0], inputMethods: [InputMethod.keyboard] },
			);

			expect(result.verified).toBe(false);
			expect(db.approveDappUserCommitment).not.toHaveBeenCalled();
		});
	});

	describe("dappUserSolution — no pending request", () => {
		it("answers not verified when the request was already answered or never existed", async () => {
			const captchas = [
				{ captchaId: "captcha1", solution: ["a"], salt: "0x00" },
			] as unknown as CaptchaSolution[];
			vi.mocked(signatureVerify).mockReturnValue({
				crypto: "sr25519",
				isValid: true,
				isWrapped: false,
				publicKey: new Uint8Array(),
			});
			vi.mocked(db.getPendingImageCommitment).mockResolvedValue(undefined);

			const result = await imgCaptchaManager.dappUserSolution({
				userAccount: "userAccount",
				dappAccount: "dappAccount",
				requestHash: "0xanswered",
				captchas,
				userTimestampSignature: "userTimestampSignature",
				timestamp: Date.now(),
				providerRequestHashSignature: "providerRequestHashSignature",
				ipAddress: getIPAddress("1.1.1.1"),
				headers: { a: "1" },
				ja4: "ja4",
			});

			expect(result).toEqual({ captchas: [], verified: false });
			expect(db.updatePendingImageCommitmentStatus).not.toHaveBeenCalled();
			expect(db.storeUserImageCaptchaSolution).not.toHaveBeenCalled();
		});
	});

	describe("dappUserSolution — passed challenge", () => {
		it("builds each captcha's proof from its solution leaf, not its captcha id", async () => {
			const captchas = [
				{ captchaId: "captcha1", solution: ["a"], salt: "0x00" },
				{ captchaId: "captcha2", solution: ["b"], salt: "0x00" },
			] as unknown as CaptchaSolution[];
			const timestamp = Date.now();

			vi.mocked(signatureVerify).mockReturnValue({
				crypto: "sr25519",
				isValid: true,
				isWrapped: false,
				publicKey: new Uint8Array(),
			});
			const pendingRecord = {
				requestHash: "requestHash",
				salt: "0x00",
				threshold: 0.8,
				deadlineTimestamp: new Date(timestamp + 10_000),
			} as unknown as PendingImageCaptchaRequest;
			vi.mocked(db.getPendingImageCommitment).mockResolvedValue(pendingRecord);
			vi.spyOn(
				imgCaptchaManager,
				"validateDappUserSolutionRequestIsPending",
			).mockResolvedValue(true);
			vi.spyOn(
				imgCaptchaManager,
				"validateReceivedCaptchasAgainstStoredCaptchas",
			).mockResolvedValue({
				storedCaptchas: [
					{ captchaId: "captcha1", datasetId: "datasetId", items: [{}, {}] },
					{ captchaId: "captcha2", datasetId: "datasetId", items: [{}, {}] },
				] as unknown as Captcha[],
				receivedCaptchas: captchas,
				captchaIds: ["captcha1", "captcha2"],
			});

			const proof = vi.fn((leaf: string): string[][] => [[leaf], ["root"]]);
			vi.mocked(buildTreeAndGetCommitmentId).mockReturnValue({
				tree: {
					leaves: [{ hash: "leaf1" }, { hash: "leaf2" }],
					proof,
				},
				commitmentId: "commitmentId",
			} as unknown as ReturnType<typeof buildTreeAndGetCommitmentId>);
			vi.mocked(db.getSolutionByCaptchaId).mockResolvedValue({
				captchaId: "captcha1",
				solution: ["a"],
			} as unknown as Awaited<ReturnType<typeof db.getSolutionByCaptchaId>>);
			vi.mocked(compareCaptchaSolutions).mockReturnValue(true);

			const result = await imgCaptchaManager.dappUserSolution({
				userAccount: "userAccount",
				dappAccount: "dappAccount",
				requestHash: "requestHash",
				captchas,
				userTimestampSignature: "userTimestampSignature",
				timestamp,
				providerRequestHashSignature: "providerRequestHashSignature",
				ipAddress: getIPAddress("1.1.1.1"),
				headers: { a: "1" },
				ja4: "ja4",
			});

			expect(result.verified).toBe(true);
			expect(proof.mock.calls).toEqual([["leaf1"], ["leaf2"]]);
			expect(result.captchas).toEqual([
				{ captchaId: "captcha1", proof: [["leaf1"], ["root"]] },
				{ captchaId: "captcha2", proof: [["leaf2"], ["root"]] },
			]);
		});
	});

	describe("dappUserSolution — post-solve routing", () => {
		const SESSION_ID = "session-1";
		const ESCALATION = {
			captchaType: CaptchaType.puzzle,
			sessionId: "escalated-session",
		} as const;
		const escalate = vi.fn<PostSolveRouting["escalate"]>();
		const postSolve: PostSolveRequest = {
			context: {
				ip: "1.1.1.1",
				device: { userAgent: "Mozilla/5.0", headers: {} },
				raw: { headers: {}, userAgent: "Mozilla/5.0" },
			},
			escalate,
		};

		const submit = async (correct: boolean) => {
			const captchas = [
				{ captchaId: "captcha1", solution: ["a"], salt: "0x00" },
			] as unknown as CaptchaSolution[];
			const timestamp = Date.now();
			vi.mocked(signatureVerify).mockReturnValue({
				crypto: "sr25519",
				isValid: true,
				isWrapped: false,
				publicKey: new Uint8Array(),
			});
			vi.mocked(db.getPendingImageCommitment).mockResolvedValue({
				requestHash: "requestHash",
				salt: "0x00",
				threshold: 0.8,
				deadlineTimestamp: new Date(timestamp + 10_000),
				sessionId: SESSION_ID,
			} as unknown as PendingImageCaptchaRequest);
			vi.mocked(db.getSessionRecordBySessionId).mockResolvedValue({
				sessionId: SESSION_ID,
				captchaType: CaptchaType.image,
				solvedImagesCount: 2,
				scoreComponents: { baseScore: 0 },
				webView: false,
			} as unknown as Awaited<
				ReturnType<typeof db.getSessionRecordBySessionId>
			>);
			vi.spyOn(
				imgCaptchaManager,
				"validateDappUserSolutionRequestIsPending",
			).mockResolvedValue(true);
			vi.spyOn(
				imgCaptchaManager,
				"validateReceivedCaptchasAgainstStoredCaptchas",
			).mockResolvedValue({
				storedCaptchas: [
					{ captchaId: "captcha1", datasetId: "datasetId", items: [{}, {}] },
				] as unknown as Captcha[],
				receivedCaptchas: captchas,
				captchaIds: ["captcha1"],
			});
			vi.mocked(buildTreeAndGetCommitmentId).mockReturnValue({
				tree: {
					leaves: [{ hash: "leaf1" }],
					proof: vi.fn((): string[][] => [["leaf1"]]),
				},
				commitmentId: "commitmentId",
			} as unknown as ReturnType<typeof buildTreeAndGetCommitmentId>);
			vi.mocked(db.getSolutionByCaptchaId).mockResolvedValue({
				captchaId: "captcha1",
				solution: ["a"],
			} as unknown as Awaited<ReturnType<typeof db.getSolutionByCaptchaId>>);
			vi.mocked(compareCaptchaSolutions).mockReturnValue(correct);

			return imgCaptchaManager.dappUserSolution({
				userAccount: "userAccount",
				dappAccount: "dappAccount",
				requestHash: "requestHash",
				captchas,
				userTimestampSignature: "userTimestampSignature",
				timestamp,
				providerRequestHashSignature: "providerRequestHashSignature",
				ipAddress: getIPAddress("1.1.1.1"),
				headers: { a: "1" },
				ja4: "ja4",
				postSolve,
			});
		};

		beforeEach(() => {
			escalate.mockResolvedValue(ESCALATION);
		});

		it("escalates a correct solve the routing machine sends on, and never approves its commitment", async () => {
			vi.mocked(applyRouter).mockResolvedValue({
				captchaType: CaptchaType.puzzle,
			});

			const result = await submit(true);

			expect(result.verified).toBe(false);
			expect(result.escalation).toEqual(ESCALATION);
			expect(vi.mocked(applyRouter).mock.calls[0]?.[0]).toMatchObject({
				phase: "postImage",
				baseline: { captchaType: CaptchaType.image, solvedImagesCount: 2 },
				ctx: { dappAccount: "dappAccount", userAccount: "userAccount" },
			});
			expect(escalate.mock.calls[0]?.[0].origin).toMatchObject({
				sessionId: SESSION_ID,
				captchaType: CaptchaType.image,
			});
			expect(db.approveDappUserCommitment).not.toHaveBeenCalled();
			expect(db.disapproveDappUserCommitment).toHaveBeenCalledWith(
				expect.objectContaining({
					commitmentId: "commitmentId",
					reason: ResultReason.CAPTCHA_DECISION_MACHINE_DENIED,
				}),
			);
		});

		it("approves a correct solve the machine keeps on image", async () => {
			vi.mocked(applyRouter).mockResolvedValue({
				captchaType: CaptchaType.image,
			});

			const result = await submit(true);

			expect(result.verified).toBe(true);
			expect(result.escalation).toBeUndefined();
			expect(escalate).not.toHaveBeenCalled();
			expect(db.approveDappUserCommitment).toHaveBeenCalled();
		});

		it("approves the solve when the site cannot serve the escalation", async () => {
			vi.mocked(applyRouter).mockResolvedValue({
				captchaType: CaptchaType.puzzle,
			});
			escalate.mockResolvedValue(undefined);

			const result = await submit(true);

			expect(result.verified).toBe(true);
			expect(db.approveDappUserCommitment).toHaveBeenCalled();
		});

		it("never asks the machine about a wrong answer", async () => {
			const result = await submit(false);

			expect(result.verified).toBe(false);
			expect(applyRouter).not.toHaveBeenCalled();
		});
	});

	it("answers not verified for a commitment id that does not exist", async () => {
		vi.mocked(db.getDappUserCommitmentById).mockResolvedValue(undefined);

		const result = await imgCaptchaManager.verifyImageCaptchaSolution({
			settings: {},
			user: "userAccount",
			dappAccount: "dappAccount",
			commitmentId: "0xunknown",
			env: mockEnv,
		});

		expect(result).toEqual({
			status: "API.USER_NOT_VERIFIED_NO_SOLUTION",
			verified: false,
		});
		expect(db.markDappUserCommitmentsChecked).not.toHaveBeenCalled();
	});

	// Regression seen in production: image captchas produced
	// CLIENT_SESSION_MISMATCH at scale while PoW saw effectively none of it.
	// Verify used to fall back to an account-wide search
	// for any approved commitment when the token carried no id. That fallback
	// predates the Procaptcha token (#1263, 2024-06-06) — which has carried
	// `commitmentId` on every image solve since — and could only return the
	// wrong record, so the session correlation compared a live id against the
	// `undefined` on some earlier visit's commitment.
	it("should not verify when the token carries no commitmentId", async () => {
		const result = await imgCaptchaManager.verifyImageCaptchaSolution({
			settings: {},
			user: "userAccount",
			dappAccount: "dappAccount",
			env: {} as ProviderEnvironment,
		});

		expect(result.verified).toBe(false);
		expect(result.status).toBe("API.USER_NOT_VERIFIED_NO_SOLUTION");
	});

	it("should never search the account's history when no commitmentId is given", async () => {
		await imgCaptchaManager.verifyImageCaptchaSolution({
			settings: {},
			user: "userAccount",
			dappAccount: "dappAccount",
			env: {} as ProviderEnvironment,
		});

		expect(db.getDappUserCommitmentByAccount).not.toHaveBeenCalled();
	});

	describe("verifyImageCaptchaSolution with decision machine", () => {
		it("should deny and disapprove commitment when decision machine returns Deny", async () => {
			const userAccount = "userAccount";
			const dappAccount = "dappAccount";
			const commitmentId = "commitmentId123";
			const ipAddress = getIPAddress("1.1.1.1");
			const headers: RequestHeaders = { a: "1", b: "2", c: "3" };

			const commitment: Partial<UserCommitment> = {
				id: commitmentId,
				userAccount,
				dappAccount,
				providerAccount: "providerAccount",
				datasetId: "datasetId",
				result: { status: CaptchaStatus.approved },
				userSignature: "",
				userSubmitted: true,
				serverChecked: false,
				requestedAtTimestamp: new Date(),
				submittedAtTimestamp: new Date(),
				ipAddress: {
					lower: ipAddress.bigInt(),
					upper: 0n,
					type: IpAddressType.v4,
				},
				headers,
				ja4: "ja4",
				lastUpdatedTimestamp: new Date(),
			};

			// Mock database calls
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getDappUserCommitmentById as any).mockResolvedValue(commitment);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.disapproveDappUserCommitment as any).mockResolvedValue(undefined);

			// Mock decision machine to return Deny
			const originalDecide =
				// biome-ignore lint/suspicious/noExplicitAny: tests
				(imgCaptchaManager as any).decisionMachineRunner.decide;
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(imgCaptchaManager as any).decisionMachineRunner.decide = vi
				.fn()
				.mockResolvedValue({
					decision: "deny",
					reason: "Suspicious behavior detected",
					score: 10,
					tags: ["suspicious"],
				});

			const result = await imgCaptchaManager.verifyImageCaptchaSolution({
				settings: {},
				user: userAccount,
				dappAccount,
				commitmentId,
				env: mockEnv,
			});

			// Verify result is not verified
			expect(result.verified).toBe(false);
			expect(result.status).toBe("Suspicious behavior detected");

			// Verify commitment was disapproved via streaming-aware method
			expect(db.disapproveDappUserCommitment).toHaveBeenCalledWith({
				commitmentId,
				reason: expect.stringContaining("Suspicious behavior"),
			});

			// Restore original decision machine
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(imgCaptchaManager as any).decisionMachineRunner.decide = originalDecide;
		});

		it("should still approve when decision machine throws an error (fail-safe)", async () => {
			const userAccount = "userAccount";
			const dappAccount = "dappAccount";
			const commitmentId = "commitmentId123";
			const ipAddress = getIPAddress("1.1.1.1");
			const headers: RequestHeaders = { a: "1", b: "2", c: "3" };

			const commitment: Partial<UserCommitment> = {
				id: commitmentId,
				userAccount,
				dappAccount,
				providerAccount: "providerAccount",
				datasetId: "datasetId",
				result: { status: CaptchaStatus.approved },
				userSignature: "",
				userSubmitted: true,
				serverChecked: false,
				requestedAtTimestamp: new Date(),
				submittedAtTimestamp: new Date(),
				ipAddress: {
					lower: ipAddress.bigInt(),
					upper: 0n,
					type: IpAddressType.v4,
				},
				headers,
				ja4: "ja4",
				lastUpdatedTimestamp: new Date(),
			};

			// Mock database calls
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getDappUserCommitmentById as any).mockResolvedValue(commitment);

			// Mock decision machine to throw an error
			const originalDecide =
				// biome-ignore lint/suspicious/noExplicitAny: tests
				(imgCaptchaManager as any).decisionMachineRunner.decide;
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(imgCaptchaManager as any).decisionMachineRunner.decide = vi
				.fn()
				.mockRejectedValue(new Error("Decision machine error"));

			const result = await imgCaptchaManager.verifyImageCaptchaSolution({
				settings: {},
				user: userAccount,
				dappAccount,
				commitmentId,
				env: mockEnv,
			});

			// Should still be verified (fail-safe behavior)
			expect(result.verified).toBe(true);
			expect(result.status).toBe("API.USER_VERIFIED");

			// Restore original decision machine
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(imgCaptchaManager as any).decisionMachineRunner.decide = originalDecide;
		});

		it("should maintain existing behavior when decision machine returns Allow", async () => {
			const userAccount = "userAccount";
			const dappAccount = "dappAccount";
			const commitmentId = "commitmentId123";
			const ipAddress = getIPAddress("1.1.1.1");
			const headers: RequestHeaders = { a: "1", b: "2", c: "3" };

			const commitment: Partial<UserCommitment> = {
				id: commitmentId,
				userAccount,
				dappAccount,
				providerAccount: "providerAccount",
				datasetId: "datasetId",
				result: { status: CaptchaStatus.approved },
				userSignature: "",
				userSubmitted: true,
				serverChecked: false,
				requestedAtTimestamp: new Date(),
				submittedAtTimestamp: new Date(),
				ipAddress: {
					lower: ipAddress.bigInt(),
					upper: 0n,
					type: IpAddressType.v4,
				},
				headers,
				ja4: "ja4",
				lastUpdatedTimestamp: new Date(),
			};

			// Mock database calls
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getDappUserCommitmentById as any).mockResolvedValue(commitment);

			// Mock decision machine to return Allow
			const originalDecide =
				// biome-ignore lint/suspicious/noExplicitAny: tests
				(imgCaptchaManager as any).decisionMachineRunner.decide;
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(imgCaptchaManager as any).decisionMachineRunner.decide = vi
				.fn()
				.mockResolvedValue({
					decision: "allow",
					reason: "Legitimate user",
					score: 95,
				});

			const result = await imgCaptchaManager.verifyImageCaptchaSolution({
				settings: {},
				user: userAccount,
				dappAccount,
				commitmentId,
				env: mockEnv,
			});

			// Should be verified
			expect(result.verified).toBe(true);
			expect(result.status).toBe("API.USER_VERIFIED");

			// Verify decision machine was called with correct input
			expect(
				// biome-ignore lint/suspicious/noExplicitAny: tests
				(imgCaptchaManager as any).decisionMachineRunner.decide,
			).toHaveBeenCalledWith(
				expect.objectContaining({
					userAccount,
					dappAccount,
					captchaResult: "passed",
					headers,
					captchaType: "image",
				}),
				expect.any(Object),
			);

			// Restore original decision machine
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(imgCaptchaManager as any).decisionMachineRunner.decide = originalDecide;
		});

		it("forwards every session-derived field into the decide() input", async () => {
			const userAccount = "userAccount";
			const dappAccount = "dappAccount";
			const commitmentId = "commitmentId-fields";
			const ipAddress = getIPAddress("1.1.1.1");
			const headers: RequestHeaders = { a: "1" };
			const sessionId = "session-fields";

			const commitment: Partial<UserCommitment> = {
				id: commitmentId,
				userAccount,
				dappAccount,
				providerAccount: "providerAccount",
				datasetId: "datasetId",
				result: { status: CaptchaStatus.approved },
				userSignature: "",
				userSubmitted: true,
				serverChecked: false,
				requestedAtTimestamp: new Date(),
				submittedAtTimestamp: new Date(),
				ipAddress: {
					lower: ipAddress.bigInt(),
					upper: 0n,
					type: IpAddressType.v4,
				},
				headers,
				ja4: "ja4",
				lastUpdatedTimestamp: new Date(),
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
				ipAddress: {
					lower: ipAddress.bigInt(),
					upper: 0n,
					type: IpAddressType.v4,
				},
				captchaType: CaptchaType.image,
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

			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getDappUserCommitmentById as any).mockResolvedValue(commitment);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getSessionRecordBySessionId as any) = vi
				.fn()
				.mockResolvedValue(sessionRecord);

			const originalDecide =
				// biome-ignore lint/suspicious/noExplicitAny: tests
				(imgCaptchaManager as any).decisionMachineRunner.decide;
			const decideSpy = vi
				.fn()
				.mockResolvedValue({ decision: "allow" } as const);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(imgCaptchaManager as any).decisionMachineRunner.decide = decideSpy;

			try {
				await imgCaptchaManager.verifyImageCaptchaSolution({
					settings: {},
					user: userAccount,
					dappAccount,
					commitmentId,
					env: mockEnv,
				});

				expect(decideSpy).toHaveBeenCalledOnce();
				const input = decideSpy.mock.calls[0]?.[0];
				expect(input.captchaType).toBe(CaptchaType.image);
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
			} finally {
				// biome-ignore lint/suspicious/noExplicitAny: tests
				(imgCaptchaManager as any).decisionMachineRunner.decide =
					originalDecide;
			}
		});
	});

	describe("verifyImageCaptchaSolution score", () => {
		it("returns a score of exactly 0 rather than dropping it", async () => {
			const commitmentId = "zeroScoreCommitmentId";
			const sessionId = "zero-score-session";
			const ipAddress = getIPAddress("1.1.1.1");
			const commitment: Partial<UserCommitment> = {
				id: commitmentId,
				userAccount: "userAccount",
				dappAccount: "dappAccount",
				providerAccount: "providerAccount",
				datasetId: "datasetId",
				result: { status: CaptchaStatus.approved },
				userSignature: "",
				userSubmitted: true,
				serverChecked: false,
				requestedAtTimestamp: new Date(),
				submittedAtTimestamp: new Date(),
				ipAddress: {
					lower: ipAddress.bigInt(),
					upper: 0n,
					type: IpAddressType.v4,
				},
				headers: { a: "1" },
				ja4: "ja4",
				lastUpdatedTimestamp: new Date(),
				sessionId,
			};
			const sessionRecord: Session = {
				sessionId,
				createdAt: new Date(),
				token: "test-token",
				score: 0,
				threshold: 0.5,
				scoreComponents: { baseScore: 0 },
				ipAddress: {
					lower: ipAddress.bigInt(),
					upper: 0n,
					type: IpAddressType.v4,
				},
				captchaType: CaptchaType.image,
				webView: false,
				iFrame: false,
				decryptedHeadHash: "h".repeat(16),
			};
			vi.mocked(db.getDappUserCommitmentById).mockResolvedValue(
				commitment as UserCommitment,
			);
			vi.mocked(db.getSessionRecordBySessionId).mockResolvedValue(
				sessionRecord,
			);

			const result = await imgCaptchaManager.verifyImageCaptchaSolution({
				settings: {},
				user: "userAccount",
				dappAccount: "dappAccount",
				commitmentId,
				env: mockEnv,
			});

			expect(result).toEqual(
				expect.objectContaining({ verified: true, score: 0, sessionId }),
			);
		});
	});

	describe("session result tracking for verifyImageCaptchaSolution", () => {
		const ipAddress = getIPAddress("1.1.1.1");
		const headers: RequestHeaders = { a: "1", b: "2", c: "3" };
		const sessionId = "test-session-for-result";

		it("should update session as serverChecked and approved on successful verification", async () => {
			const userAccount = "userAccount";
			const dappAccount = "dappAccount";
			const commitmentId = "commitmentId";

			const commitment: Partial<UserCommitment> = {
				id: commitmentId,
				userAccount,
				dappAccount,
				result: { status: CaptchaStatus.approved },
				userSubmitted: true,
				serverChecked: false,
				requestedAtTimestamp: new Date(),
				submittedAtTimestamp: new Date(),
				ipAddress: {
					lower: ipAddress.bigInt(),
					upper: 0n,
					type: IpAddressType.v4,
				},
				headers,
				ja4: "ja4",
				lastUpdatedTimestamp: new Date(),
				sessionId,
			};

			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getDappUserCommitmentById as any).mockResolvedValue(commitment);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getSessionRecordBySessionId as any).mockResolvedValue(undefined);

			// Mock decision machine to allow
			const originalDecide =
				// biome-ignore lint/suspicious/noExplicitAny: tests
				(imgCaptchaManager as any).decisionMachineRunner.decide;
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(imgCaptchaManager as any).decisionMachineRunner.decide = vi
				.fn()
				.mockResolvedValue({ decision: "allow" });

			const result = await imgCaptchaManager.verifyImageCaptchaSolution({
				settings: {},
				user: userAccount,
				dappAccount,
				commitmentId,
				env: mockEnv,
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

			// biome-ignore lint/suspicious/noExplicitAny: tests
			(imgCaptchaManager as any).decisionMachineRunner.decide = originalDecide;
		});

		it("should update session as serverChecked and disapproved when decision machine denies", async () => {
			const userAccount = "userAccount";
			const dappAccount = "dappAccount";
			const commitmentId = "commitmentId";

			const commitment: Partial<UserCommitment> = {
				id: commitmentId,
				userAccount,
				dappAccount,
				result: { status: CaptchaStatus.approved },
				userSubmitted: true,
				serverChecked: false,
				requestedAtTimestamp: new Date(),
				submittedAtTimestamp: new Date(),
				ipAddress: {
					lower: ipAddress.bigInt(),
					upper: 0n,
					type: IpAddressType.v4,
				},
				headers,
				ja4: "ja4",
				lastUpdatedTimestamp: new Date(),
				sessionId,
			};

			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getDappUserCommitmentById as any).mockResolvedValue(commitment);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getSessionRecordBySessionId as any).mockResolvedValue(undefined);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.disapproveDappUserCommitment as any).mockResolvedValue(undefined);

			// Mock decision machine to deny
			const originalDecide =
				// biome-ignore lint/suspicious/noExplicitAny: tests
				(imgCaptchaManager as any).decisionMachineRunner.decide;
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(imgCaptchaManager as any).decisionMachineRunner.decide = vi
				.fn()
				.mockResolvedValue({
					decision: "deny",
					reason: "Suspicious",
				});

			const result = await imgCaptchaManager.verifyImageCaptchaSolution({
				settings: {},
				user: userAccount,
				dappAccount,
				commitmentId,
				env: mockEnv,
			});

			expect(result.verified).toBe(false);
			expect(db.updateSessionRecord).toHaveBeenCalledWith(
				sessionId,
				{
					serverChecked: true,
					blocked: true,
					result: {
						status: CaptchaStatus.disapproved,
						reason: "Suspicious",
					},
				},
				true,
			);

			// biome-ignore lint/suspicious/noExplicitAny: tests
			(imgCaptchaManager as any).decisionMachineRunner.decide = originalDecide;
		});

		it("should not update session when commitment has no sessionId", async () => {
			const userAccount = "userAccount";
			const dappAccount = "dappAccount";
			const commitmentId = "commitmentId";

			const commitment: Partial<UserCommitment> = {
				id: commitmentId,
				userAccount,
				dappAccount,
				result: { status: CaptchaStatus.approved },
				userSubmitted: true,
				serverChecked: false,
				requestedAtTimestamp: new Date(),
				submittedAtTimestamp: new Date(),
				ipAddress: {
					lower: ipAddress.bigInt(),
					upper: 0n,
					type: IpAddressType.v4,
				},
				headers,
				ja4: "ja4",
				lastUpdatedTimestamp: new Date(),
				// No sessionId
			};

			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getDappUserCommitmentById as any).mockResolvedValue(commitment);

			// Mock decision machine to allow
			const originalDecide =
				// biome-ignore lint/suspicious/noExplicitAny: tests
				(imgCaptchaManager as any).decisionMachineRunner.decide;
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(imgCaptchaManager as any).decisionMachineRunner.decide = vi
				.fn()
				.mockResolvedValue({ decision: "allow" });

			const result = await imgCaptchaManager.verifyImageCaptchaSolution({
				settings: {},
				user: userAccount,
				dappAccount,
				commitmentId,
				env: mockEnv,
			});

			expect(result.verified).toBe(true);
			expect(db.updateSessionRecord).not.toHaveBeenCalled();

			// biome-ignore lint/suspicious/noExplicitAny: tests
			(imgCaptchaManager as any).decisionMachineRunner.decide = originalDecide;
		});

		it("stamps the matched rule onto the session so the audit row can name it", async () => {
			const userAccount = "userAccount";
			const dappAccount = "dappAccount";
			const commitmentId = "commitmentId";

			const commitment: Partial<UserCommitment> = {
				id: commitmentId,
				userAccount,
				dappAccount,
				result: { status: CaptchaStatus.approved },
				userSubmitted: true,
				serverChecked: false,
				requestedAtTimestamp: new Date(),
				submittedAtTimestamp: new Date(),
				ipAddress: {
					lower: ipAddress.bigInt(),
					upper: 0n,
					type: IpAddressType.v4,
				},
				headers,
				ja4: "ja4",
				lastUpdatedTimestamp: new Date(),
				sessionId,
			};

			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getDappUserCommitmentById as any).mockResolvedValue(commitment);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getSessionRecordBySessionId as any).mockResolvedValue(undefined);

			// Stub the hard-block lookup rather than rebuilding the Redis
			// fixture behind it — the assertion here is about what gets
			// persisted, not about how the rule was found.
			const originalCheckForHardBlock = imgCaptchaManager.checkForHardBlock;
			imgCaptchaManager.checkForHardBlock = vi.fn().mockResolvedValue({
				type: "block",
				description: "deferred solver block",
				deferToVerify: true,
				asn: 205016,
			});

			try {
				const result = await imgCaptchaManager.verifyImageCaptchaSolution({
					settings: {},
					user: userAccount,
					dappAccount,
					commitmentId,
					env: mockEnv,
					userAccessRulesStorage: {} as AccessRulesStorage,
				});

				expect(result.verified).toBe(false);
				expect(db.updateSessionRecord).toHaveBeenCalledWith(
					sessionId,
					expect.objectContaining({
						blocked: true,
						matchedRule: expect.objectContaining({
							policyType: "block",
							description: "deferred solver block",
							deferToVerify: true,
							conditions: [{ field: "asn", value: "205016" }],
						}),
					}),
					true,
				);
			} finally {
				imgCaptchaManager.checkForHardBlock = originalCheckForHardBlock;
			}
		});
	});

	describe("verifyImageCaptchaSolution with spam email domain checking", () => {
		it("should disapprove when email domain is found in spam list", async () => {
			const userAccount = "userAccount";
			const dappAccount = "dappAccount";
			const commitmentId = "commitmentId123";
			const spamEmail = "user@spammydomain.com";
			const ipAddress = getIPAddress("1.1.1.1");
			const headers: RequestHeaders = { a: "1", b: "2", c: "3" };

			const commitment: Partial<UserCommitment> = {
				id: commitmentId,
				userAccount,
				dappAccount,
				providerAccount: "providerAccount",
				datasetId: "datasetId",
				result: { status: CaptchaStatus.approved },
				userSignature: "",
				userSubmitted: true,
				serverChecked: false,
				requestedAtTimestamp: new Date(),
				submittedAtTimestamp: new Date(),
				ipAddress: {
					lower: ipAddress.bigInt(),
					upper: 0n,
					type: IpAddressType.v4,
				},
				headers,
				ja4: "ja4",
				lastUpdatedTimestamp: new Date(),
			};

			// Mock database calls
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getDappUserCommitmentById as any).mockResolvedValue(commitment);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.markDappUserCommitmentsChecked as any).mockResolvedValue(1);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getSpamEmailDomain as any).mockResolvedValue({
				domain: "spammydomain.com",
			});
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.disapproveDappUserCommitment as any).mockResolvedValue(undefined);

			const result = await imgCaptchaManager.verifyImageCaptchaSolution({
				user: userAccount,
				dappAccount,
				commitmentId,
				settings: { spamEmailDomainCheckEnabled: true },
				env: mockEnv,
				email: spamEmail,
			});

			expect(result.verified).toBe(false);
			expect(result.status).toBe("API.SPAM_EMAIL_DOMAIN");
			expect(db.getSpamEmailDomain).toHaveBeenCalledWith("spammydomain.com");
			expect(db.disapproveDappUserCommitment).toHaveBeenCalledWith({
				commitmentId,
				reason: "API.SPAM_EMAIL_DOMAIN",
			});
		});

		it("should allow when email domain is not in spam list", async () => {
			const userAccount = "userAccount";
			const dappAccount = "dappAccount";
			const commitmentId = "commitmentId123";
			const legitimateEmail = "user@legitimate.com";
			const ipAddress = getIPAddress("1.1.1.1");
			const headers: RequestHeaders = { a: "1", b: "2", c: "3" };

			const commitment: Partial<UserCommitment> = {
				id: commitmentId,
				userAccount,
				dappAccount,
				providerAccount: "providerAccount",
				datasetId: "datasetId",
				result: { status: CaptchaStatus.approved },
				userSignature: "",
				userSubmitted: true,
				serverChecked: false,
				requestedAtTimestamp: new Date(),
				submittedAtTimestamp: new Date(),
				ipAddress: {
					lower: ipAddress.bigInt(),
					upper: 0n,
					type: IpAddressType.v4,
				},
				headers,
				ja4: "ja4",
				lastUpdatedTimestamp: new Date(),
			};

			// Mock database calls
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getDappUserCommitmentById as any).mockResolvedValue(commitment);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.markDappUserCommitmentsChecked as any).mockResolvedValue(1);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getSpamEmailDomain as any).mockResolvedValue(null);
			// Reset disapproveDappUserCommitment mock
			db.disapproveDappUserCommitment = vi
				.fn()
				// biome-ignore lint/suspicious/noExplicitAny: tests
				.mockResolvedValue(undefined) as any;

			// Mock decision machine to allow
			const originalDecide =
				// biome-ignore lint/suspicious/noExplicitAny: tests
				(imgCaptchaManager as any).decisionMachineRunner.decide;
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(imgCaptchaManager as any).decisionMachineRunner.decide = vi
				.fn()
				.mockResolvedValue({
					decision: "allow",
					reason: "Passed all checks",
					score: 95,
				});

			try {
				const result = await imgCaptchaManager.verifyImageCaptchaSolution({
					user: userAccount,
					dappAccount,
					commitmentId,
					settings: { spamEmailDomainCheckEnabled: true },
					env: mockEnv,
					email: legitimateEmail,
				});

				expect(result.verified).toBe(true);
				expect(result.status).toBe("API.USER_VERIFIED");
				expect(db.getSpamEmailDomain).toHaveBeenCalledWith("legitimate.com");
				expect(db.disapproveDappUserCommitment).not.toHaveBeenCalledWith(
					commitmentId,
					"API.SPAM_EMAIL_DOMAIN",
				);
			} finally {
				// Restore original decision machine
				// biome-ignore lint/suspicious/noExplicitAny: tests
				(imgCaptchaManager as any).decisionMachineRunner.decide =
					originalDecide;
			}
		});

		it("should skip spam check when no email is provided and email checking is enabled", async () => {
			const userAccount = "userAccount";
			const dappAccount = "dappAccount";
			const commitmentId = "commitmentId123";
			const ipAddress = getIPAddress("1.1.1.1");
			const headers: RequestHeaders = { a: "1", b: "2", c: "3" };

			const commitment: Partial<UserCommitment> = {
				id: commitmentId,
				userAccount,
				dappAccount,
				providerAccount: "providerAccount",
				datasetId: "datasetId",
				result: { status: CaptchaStatus.approved },
				userSignature: "",
				userSubmitted: true,
				serverChecked: false,
				requestedAtTimestamp: new Date(),
				submittedAtTimestamp: new Date(),
				ipAddress: {
					lower: ipAddress.bigInt(),
					upper: 0n,
					type: IpAddressType.v4,
				},
				headers,
				ja4: "ja4",
				lastUpdatedTimestamp: new Date(),
			};

			// Mock database calls
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getDappUserCommitmentById as any).mockResolvedValue(commitment);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.markDappUserCommitmentsChecked as any).mockResolvedValue(1);

			// Mock decision machine to allow
			const originalDecide =
				// biome-ignore lint/suspicious/noExplicitAny: tests
				(imgCaptchaManager as any).decisionMachineRunner.decide;
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(imgCaptchaManager as any).decisionMachineRunner.decide = vi
				.fn()
				.mockResolvedValue({
					decision: "allow",
					reason: "Passed all checks",
					score: 95,
				});

			try {
				const result = await imgCaptchaManager.verifyImageCaptchaSolution({
					user: userAccount,
					dappAccount,
					commitmentId,
					settings: { spamEmailDomainCheckEnabled: true },
					env: mockEnv,
				});

				expect(result.verified).toBe(true);
				expect(result.status).toBe("API.USER_VERIFIED");
				expect(db.getSpamEmailDomain).not.toHaveBeenCalled();
			} finally {
				// Restore original decision machine
				// biome-ignore lint/suspicious/noExplicitAny: tests
				(imgCaptchaManager as any).decisionMachineRunner.decide =
					originalDecide;
			}
		});

		it("should handle @domain.com email format correctly", async () => {
			const userAccount = "userAccount";
			const dappAccount = "dappAccount";
			const commitmentId = "commitmentId123";
			const atDomainEmail = "@spammydomain.com";
			const ipAddress = getIPAddress("1.1.1.1");
			const headers: RequestHeaders = { a: "1", b: "2", c: "3" };

			const commitment: Partial<UserCommitment> = {
				id: commitmentId,
				userAccount,
				dappAccount,
				providerAccount: "providerAccount",
				datasetId: "datasetId",
				result: { status: CaptchaStatus.approved },
				userSignature: "",
				userSubmitted: true,
				serverChecked: false,
				requestedAtTimestamp: new Date(),
				submittedAtTimestamp: new Date(),
				ipAddress: {
					lower: ipAddress.bigInt(),
					upper: 0n,
					type: IpAddressType.v4,
				},
				headers,
				ja4: "ja4",
				lastUpdatedTimestamp: new Date(),
			};

			// Mock database calls
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getDappUserCommitmentById as any).mockResolvedValue(commitment);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.markDappUserCommitmentsChecked as any).mockResolvedValue(1);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getSpamEmailDomain as any).mockResolvedValue({
				domain: "spammydomain.com",
			});
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.disapproveDappUserCommitment as any).mockResolvedValue(undefined);

			const result = await imgCaptchaManager.verifyImageCaptchaSolution({
				user: userAccount,
				dappAccount,
				commitmentId,
				settings: { spamEmailDomainCheckEnabled: true },
				env: mockEnv,
				email: atDomainEmail,
			});

			expect(result.verified).toBe(false);
			expect(result.status).toBe("API.SPAM_EMAIL_DOMAIN");
			expect(db.getSpamEmailDomain).toHaveBeenCalledWith("spammydomain.com");
			expect(db.disapproveDappUserCommitment).toHaveBeenCalledWith({
				commitmentId,
				reason: "API.SPAM_EMAIL_DOMAIN",
			});
		});

		it("should handle domain-only format correctly", async () => {
			const userAccount = "userAccount";
			const dappAccount = "dappAccount";
			const commitmentId = "commitmentId123";
			const domainOnly = "spammydomain.com";
			const ipAddress = getIPAddress("1.1.1.1");
			const headers: RequestHeaders = { a: "1", b: "2", c: "3" };

			const commitment: Partial<UserCommitment> = {
				id: commitmentId,
				userAccount,
				dappAccount,
				providerAccount: "providerAccount",
				datasetId: "datasetId",
				result: { status: CaptchaStatus.approved },
				userSignature: "",
				userSubmitted: true,
				serverChecked: false,
				requestedAtTimestamp: new Date(),
				submittedAtTimestamp: new Date(),
				ipAddress: {
					lower: ipAddress.bigInt(),
					upper: 0n,
					type: IpAddressType.v4,
				},
				headers,
				ja4: "ja4",
				lastUpdatedTimestamp: new Date(),
			};

			// Mock database calls
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getDappUserCommitmentById as any).mockResolvedValue(commitment);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.markDappUserCommitmentsChecked as any).mockResolvedValue(1);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getSpamEmailDomain as any).mockResolvedValue({
				domain: "spammydomain.com",
			});
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.disapproveDappUserCommitment as any).mockResolvedValue(undefined);

			const result = await imgCaptchaManager.verifyImageCaptchaSolution({
				user: userAccount,
				dappAccount,
				commitmentId,
				settings: { spamEmailDomainCheckEnabled: true },
				env: mockEnv,
				email: domainOnly,
			});

			expect(result.verified).toBe(false);
			expect(result.status).toBe("API.SPAM_EMAIL_DOMAIN");
			expect(db.getSpamEmailDomain).toHaveBeenCalledWith("spammydomain.com");
		});

		it("should continue verification if spam check fails (fail-safe)", async () => {
			const userAccount = "userAccount";
			const dappAccount = "dappAccount";
			const commitmentId = "commitmentId123";
			const email = "user@example.com";
			const ipAddress = getIPAddress("1.1.1.1");
			const headers: RequestHeaders = { a: "1", b: "2", c: "3" };

			const commitment: Partial<UserCommitment> = {
				id: commitmentId,
				userAccount,
				dappAccount,
				providerAccount: "providerAccount",
				datasetId: "datasetId",
				result: { status: CaptchaStatus.approved },
				userSignature: "",
				userSubmitted: true,
				serverChecked: false,
				requestedAtTimestamp: new Date(),
				submittedAtTimestamp: new Date(),
				ipAddress: {
					lower: ipAddress.bigInt(),
					upper: 0n,
					type: IpAddressType.v4,
				},
				headers,
				ja4: "ja4",
				lastUpdatedTimestamp: new Date(),
			};

			// Mock database calls
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getDappUserCommitmentById as any).mockResolvedValue(commitment);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.markDappUserCommitmentsChecked as any).mockResolvedValue(1);
			// Mock database error when checking spam
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getSpamEmailDomain as any).mockRejectedValue(
				new Error("Database connection error"),
			);

			// Mock decision machine to allow
			const originalDecide =
				// biome-ignore lint/suspicious/noExplicitAny: tests
				(imgCaptchaManager as any).decisionMachineRunner.decide;
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(imgCaptchaManager as any).decisionMachineRunner.decide = vi
				.fn()
				.mockResolvedValue({
					decision: "allow",
					reason: "Passed all checks",
					score: 95,
				});

			try {
				const result = await imgCaptchaManager.verifyImageCaptchaSolution({
					user: userAccount,
					dappAccount,
					commitmentId,
					settings: { spamEmailDomainCheckEnabled: true },
					env: mockEnv,
					email,
				});

				// Should continue and verify successfully despite spam check error
				expect(result.verified).toBe(true);
				expect(result.status).toBe("API.USER_VERIFIED");
				expect(db.getSpamEmailDomain).toHaveBeenCalled();
			} finally {
				// Restore original decision machine
				// biome-ignore lint/suspicious/noExplicitAny: tests
				(imgCaptchaManager as any).decisionMachineRunner.decide =
					originalDecide;
			}
		});

		it("should not call disapproveDappUserCommitment when commitmentId is undefined", async () => {
			const userAccount = "userAccount";
			const dappAccount = "dappAccount";
			const spamEmail = "user@spammydomain.com";
			const ipAddress = getIPAddress("1.1.1.1");
			const headers: RequestHeaders = { a: "1", b: "2", c: "3" };

			const commitment: Partial<UserCommitment> = {
				id: "someId",
				userAccount,
				dappAccount,
				providerAccount: "providerAccount",
				datasetId: "datasetId",
				result: { status: CaptchaStatus.approved },
				userSignature: "",
				userSubmitted: true,
				serverChecked: false,
				requestedAtTimestamp: new Date(),
				submittedAtTimestamp: new Date(),
				ipAddress: {
					lower: ipAddress.bigInt(),
					upper: 0n,
					type: IpAddressType.v4,
				},
				headers,
				ja4: "ja4",
				lastUpdatedTimestamp: new Date(),
			};

			// Mock database calls to find commitment by account
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getDappUserCommitmentByAccount as any).mockResolvedValue([
				commitment,
			]);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.markDappUserCommitmentsChecked as any).mockResolvedValue(1);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getSpamEmailDomain as any).mockResolvedValue({
				domain: "spammydomain.com",
			});
			db.disapproveDappUserCommitment = vi
				.fn()
				// biome-ignore lint/suspicious/noExplicitAny: tests
				.mockResolvedValue(undefined) as any;

			const result = await imgCaptchaManager.verifyImageCaptchaSolution({
				user: userAccount,
				dappAccount,
				env: mockEnv,
				settings: { spamEmailDomainCheckEnabled: true },
				email: spamEmail,
			});

			expect(result.verified).toBe(false);
			// Was API.SPAM_EMAIL_DOMAIN: without a commitmentId this used to
			// search the account's history, find *some* approved commitment and
			// carry on into the spam check. That search is gone — a token that
			// names no commitment cannot be verified against one, so the answer
			// is now simply "no solution". Either way the caller is told the user
			// is not verified; only the reason is more honest.
			expect(result.status).toBe("API.USER_NOT_VERIFIED_NO_SOLUTION");
			// The point of the test, unchanged: nothing gets disapproved when
			// there is no commitment to disapprove.
			expect(db.disapproveDappUserCommitment).not.toHaveBeenCalled();
		});
	});

	describe("verifyImageCaptchaSolution with disallowWebView", () => {
		const ipAddress = getIPAddress("1.1.1.1");
		const headers: RequestHeaders = { a: "1", b: "2", c: "3" };
		const sessionId = "test-session-webview";

		const baseCommitment = (commitmentId: string): Partial<UserCommitment> => ({
			id: commitmentId,
			userAccount: "userAccount",
			dappAccount: "dappAccount",
			providerAccount: "providerAccount",
			datasetId: "datasetId",
			result: { status: CaptchaStatus.approved },
			userSignature: "",
			userSubmitted: true,
			serverChecked: false,
			requestedAtTimestamp: new Date(),
			submittedAtTimestamp: new Date(),
			ipAddress: {
				lower: ipAddress.bigInt(),
				upper: 0n,
				type: IpAddressType.v4,
			},
			headers,
			ja4: "ja4",
			lastUpdatedTimestamp: new Date(),
			sessionId,
		});

		it("should disapprove and persist DISALLOWED_WEBVIEW when scoreComponents.webView > 0", async () => {
			const commitmentId = "webviewScoreCommitmentId";

			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getDappUserCommitmentById as any).mockResolvedValue(
				baseCommitment(commitmentId),
			);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.markDappUserCommitmentsChecked as any).mockResolvedValue(1);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getSessionRecordBySessionId as any).mockResolvedValue({
				sessionId,
				scoreComponents: { baseScore: 1, webView: 0.1 },
				webView: true,
				reason: "WEBVIEW_DETECTED",
			});
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.disapproveDappUserCommitment as any).mockResolvedValue(undefined);

			const result = await imgCaptchaManager.verifyImageCaptchaSolution({
				user: "userAccount",
				dappAccount: "dappAccount",
				commitmentId,
				settings: { disallowWebView: true },
				env: mockEnv,
			});

			expect(result.verified).toBe(false);
			expect(result.status).toBe("API.DISALLOWED_WEBVIEW");
			expect(db.disapproveDappUserCommitment).toHaveBeenCalledWith({
				commitmentId,
				reason: "API.DISALLOWED_WEBVIEW",
			});
			expect(db.updateSessionRecord).toHaveBeenCalledWith(
				sessionId,
				{
					serverChecked: true,
					blocked: true,
					result: {
						status: CaptchaStatus.disapproved,
						reason: "API.DISALLOWED_WEBVIEW",
					},
				},
				true,
			);
			// Decision machine must not be consulted once the request is blocked.
			expect(db.approveDappUserCommitment).not.toHaveBeenCalled();
		});

		it("should disapprove when session.webView is true even if scoreComponents.webView is unset", async () => {
			const commitmentId = "webviewBoolCommitmentId";

			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getDappUserCommitmentById as any).mockResolvedValue(
				baseCommitment(commitmentId),
			);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.markDappUserCommitmentsChecked as any).mockResolvedValue(1);
			// Webview detected but reached image captcha via a non-webview
			// frictionless branch (UA mismatch, context-aware, etc.), so
			// `scoreComponents.webView` is absent.
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getSessionRecordBySessionId as any).mockResolvedValue({
				sessionId,
				scoreComponents: { baseScore: 1 },
				webView: true,
				reason: "USER_AGENT_MISMATCH",
			});
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.disapproveDappUserCommitment as any).mockResolvedValue(undefined);

			const result = await imgCaptchaManager.verifyImageCaptchaSolution({
				user: "userAccount",
				dappAccount: "dappAccount",
				commitmentId,
				settings: { disallowWebView: true },
				env: mockEnv,
			});

			expect(result.verified).toBe(false);
			expect(result.status).toBe("API.DISALLOWED_WEBVIEW");
			expect(db.disapproveDappUserCommitment).toHaveBeenCalledWith({
				commitmentId,
				reason: "API.DISALLOWED_WEBVIEW",
			});
		});

		it("should not block when disallowWebView is false even if webview is detected", async () => {
			const commitmentId = "webviewAllowedCommitmentId";

			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getDappUserCommitmentById as any).mockResolvedValue(
				baseCommitment(commitmentId),
			);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.markDappUserCommitmentsChecked as any).mockResolvedValue(1);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getSessionRecordBySessionId as any).mockResolvedValue({
				sessionId,
				scoreComponents: { baseScore: 1, webView: 0.1 },
				webView: true,
			});

			const originalDecide =
				// biome-ignore lint/suspicious/noExplicitAny: tests
				(imgCaptchaManager as any).decisionMachineRunner.decide;
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(imgCaptchaManager as any).decisionMachineRunner.decide = vi
				.fn()
				.mockResolvedValue({ decision: "allow" });

			try {
				const result = await imgCaptchaManager.verifyImageCaptchaSolution({
					user: "userAccount",
					dappAccount: "dappAccount",
					commitmentId,
					settings: { disallowWebView: false },
					env: mockEnv,
				});

				expect(result.verified).toBe(true);
				expect(result.status).toBe("API.USER_VERIFIED");
				expect(db.approveDappUserCommitment).toHaveBeenCalledWith(commitmentId);
			} finally {
				// biome-ignore lint/suspicious/noExplicitAny: tests
				(imgCaptchaManager as any).decisionMachineRunner.decide =
					originalDecide;
			}
		});
	});

	describe("verifyImageCaptchaSolution with maxEmailSubmissionCount", () => {
		// Full param positions for verifyImageCaptchaSolution — the count
		// check runs after the pattern rules and needs storeMetadata=true.
		// Local helper keeps each test focused on the count semantics rather
		// than the 14-argument call site.
		const invoke = async ({
			email,
			maxEmailSubmissionCount,
			storeMetadata,
			commitmentId,
		}: {
			email: string | undefined;
			maxEmailSubmissionCount: number | undefined;
			storeMetadata: boolean;
			commitmentId: string;
		}) =>
			imgCaptchaManager.verifyImageCaptchaSolution({
				user: "userAccount",
				dappAccount: "dappAccount",
				commitmentId,
				settings: {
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
				env: mockEnv,
				email,
			});

		// Seeds a solved-image commitment in-memory. The count-check block
		// runs before the decisionMachine, so it fires regardless of
		// whether the DM would approve, but a stubbed "allow" DM keeps
		// the happy path assertions clean.
		const seedApprovedCommitment = (commitmentId: string) => {
			const ipAddress = getIPAddress("1.1.1.1");
			const commitment: Partial<UserCommitment> = {
				id: commitmentId,
				userAccount: "userAccount",
				dappAccount: "dappAccount",
				providerAccount: "providerAccount",
				datasetId: "datasetId",
				result: { status: CaptchaStatus.approved },
				userSignature: "",
				userSubmitted: true,
				serverChecked: false,
				requestedAtTimestamp: new Date(),
				submittedAtTimestamp: new Date(),
				ipAddress: {
					lower: ipAddress.bigInt(),
					upper: 0n,
					type: IpAddressType.v4,
				},
				headers: { a: "1", b: "2", c: "3" },
				ja4: "ja4",
				lastUpdatedTimestamp: new Date(),
			};
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getDappUserCommitmentById as any).mockResolvedValue(commitment);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.markDappUserCommitmentsChecked as any).mockResolvedValue(1);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.approveDappUserCommitment as any).mockResolvedValue(undefined);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.updateDappUserCommitment as any).mockResolvedValue(undefined);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(imgCaptchaManager as any).decisionMachineRunner.decide = vi
				.fn()
				.mockResolvedValue({ decision: "allow" });
		};

		it("rejects with SPAM_EMAIL_COUNT_EXCEEDED when the prior count equals the cap", async () => {
			seedApprovedCommitment("cmt-reject");
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.countCommitmentsByNormalisedEmail as any).mockResolvedValue(3);

			const result = await invoke({
				email: "alice+promo@gmail.com",
				maxEmailSubmissionCount: 3,
				storeMetadata: true,
				commitmentId: "cmt-reject",
			});

			expect(result.verified).toBe(false);
			expect(result.status).toBe("API.SPAM_EMAIL_COUNT_EXCEEDED");
			// Count query must have run against the normalised form
			// (dots collapsed + `+tag` stripped for gmail).
			expect(db.countCommitmentsByNormalisedEmail).toHaveBeenCalledWith(
				"dappAccount",
				"alice@gmail.com",
			);
		});

		it("allows when the prior count is below the cap", async () => {
			seedApprovedCommitment("cmt-allow");
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.countCommitmentsByNormalisedEmail as any).mockResolvedValue(2);

			const result = await invoke({
				email: "alice+news@gmail.com",
				maxEmailSubmissionCount: 3,
				storeMetadata: true,
				commitmentId: "cmt-allow",
			});

			expect(result.verified).toBe(true);
			// The metadata write must include both the raw and normalised
			// email so subsequent count checks can find this record.
			expect(db.updateDappUserCommitment).toHaveBeenCalledWith(
				"cmt-allow",
				expect.objectContaining({
					metadata: expect.objectContaining({
						email: "alice+news@gmail.com",
						emailNormalised: "alice@gmail.com",
					}),
				}),
			);
		});

		it("skips the count query when storeMetadata is off", async () => {
			// Guardrail: `metadata.emailNormalised` only gets written when
			// storeMetadata is on, so querying it without that gate would
			// always return 0 and give operators a false sense of
			// protection. The task must not even run the query in that
			// case — this test locks that in.
			seedApprovedCommitment("cmt-no-store");
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.countCommitmentsByNormalisedEmail as any).mockResolvedValue(9);

			const result = await invoke({
				email: "alice@gmail.com",
				maxEmailSubmissionCount: 3,
				storeMetadata: false,
				commitmentId: "cmt-no-store",
			});

			expect(result.verified).toBe(true);
			expect(db.countCommitmentsByNormalisedEmail).not.toHaveBeenCalled();
		});

		it("skips the count query when maxEmailSubmissionCount is undefined", async () => {
			seedApprovedCommitment("cmt-unset");

			const result = await invoke({
				email: "alice@gmail.com",
				maxEmailSubmissionCount: undefined,
				storeMetadata: true,
				commitmentId: "cmt-unset",
			});

			expect(result.verified).toBe(true);
			expect(db.countCommitmentsByNormalisedEmail).not.toHaveBeenCalled();
		});
	});

	describe("verifyImageCaptchaSolution client session correlation", () => {
		// clientSessionId is the last positional argument, after storeMetadata.
		const invoke = async (
			commitmentId: string,
			clientSessionId: string | undefined,
		) =>
			imgCaptchaManager.verifyImageCaptchaSolution({
				user: "userAccount",
				dappAccount: "dappAccount",
				commitmentId,
				settings: { spamEmailDomainCheckEnabled: false, storeMetadata: false },
				env: mockEnv,
				clientSessionId,
			});

		const seedApprovedCommitment = (
			commitmentId: string,
			clientMetaData?: ClientMetaData,
		) => {
			const ipAddress = getIPAddress("1.1.1.1");
			const commitment: Partial<UserCommitment> = {
				id: commitmentId,
				userAccount: "userAccount",
				dappAccount: "dappAccount",
				providerAccount: "providerAccount",
				datasetId: "datasetId",
				result: { status: CaptchaStatus.approved },
				userSignature: "",
				userSubmitted: true,
				serverChecked: false,
				requestedAtTimestamp: new Date(),
				submittedAtTimestamp: new Date(),
				ipAddress: {
					lower: ipAddress.bigInt(),
					upper: 0n,
					type: IpAddressType.v4,
				},
				headers: { a: "1" },
				ja4: "ja4",
				lastUpdatedTimestamp: new Date(),
				...(clientMetaData && { clientMetaData }),
			};
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.getDappUserCommitmentById as any).mockResolvedValue(commitment);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.markDappUserCommitmentsChecked as any).mockResolvedValue(1);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.approveDappUserCommitment as any).mockResolvedValue(undefined);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(db.updateDappUserCommitment as any).mockResolvedValue(undefined);
			// biome-ignore lint/suspicious/noExplicitAny: tests
			(imgCaptchaManager as any).decisionMachineRunner.decide = vi
				.fn()
				.mockResolvedValue({ decision: "allow" });
		};

		it("verifies when the recorded session id matches", async () => {
			seedApprovedCommitment("cmt-match", { clientSessionId: "jti-1" });

			const result = await invoke("cmt-match", "jti-1");

			expect(result.verified).toBe(true);
		});

		it("rejects with CLIENT_SESSION_MISMATCH when the ids differ", async () => {
			seedApprovedCommitment("cmt-differ", { clientSessionId: "jti-1" });

			const result = await invoke("cmt-differ", "jti-2");

			expect(result.verified).toBe(false);
			expect(result.status).toBe(ResultReason.CLIENT_SESSION_MISMATCH);
		});

		it("rejects when the solve carries no session id at all", async () => {
			seedApprovedCommitment("cmt-absent");

			const result = await invoke("cmt-absent", "jti-1");

			expect(result.verified).toBe(false);
			expect(result.status).toBe(ResultReason.CLIENT_SESSION_MISMATCH);
		});

		it("does not correlate when the dapp server sends no session id", async () => {
			seedApprovedCommitment("cmt-no-expectation", {
				clientSessionId: "jti-1",
			});

			const result = await invoke("cmt-no-expectation", undefined);

			expect(result.verified).toBe(true);
		});
	});
});
