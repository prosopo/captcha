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
import { computePendingRequestHash } from "@prosopo/datasets";
import { getLogger } from "@prosopo/logger";
import {
	type Captcha,
	CaptchaItemTypes,
	type CaptchaSolution,
	CaptchaTypes,
	type DatasetBase,
	type Hash,
	IpAddressType,
	type KeyringPair,
	type PendingImageCaptchaRequest,
	type ProsopoConfigOutput,
	type SolutionRecord,
	type UserCommitment,
} from "@prosopo/types";
import type { IProviderDatabase } from "@prosopo/types-database";
import { getIPAddress } from "@prosopo/util";
import { type Mock, beforeEach, describe, expect, it, vi } from "vitest";
import { ImgCaptchaManager } from "../../../../tasks/imgCaptcha/imgCaptchaTasks.js";

declare module "@prosopo/common" {
	interface ErrorSites {
		"DBSE-12": true;
	}
}

vi.mock("../../../../tasks/signatureCheck.js", () => ({
	isSignatureValid: (
		_message: string,
		_signature: string,
		_address: string,
	): boolean => true,
}));

const GRADED_DATASET = `0x${"aa".repeat(32)}`;
const OTHER_GRADED_DATASET = `0x${"bb".repeat(32)}`;
const UNLABELLED_DATASET = `0x${"cc".repeat(32)}`;
const USER = "userAccount";
const DAPP = "dappAccount";
const SALT = "0x00";

const hashes = (prefix: string): string[] =>
	Array.from({ length: 4 }, (_, i) => `0x${prefix}${i}`);

const captcha = (
	captchaId: string,
	datasetId: string,
	solved: boolean,
): Captcha => ({
	captchaId,
	captchaContentId: `${captchaId}-content`,
	datasetId,
	datasetContentId: `${datasetId}-content`,
	solved,
	salt: SALT,
	target: "dog",
	items: hashes(captchaId).map((hash) => ({
		hash,
		data: `https://example.com/${hash}.webp`,
		type: CaptchaItemTypes.Image,
	})),
});

const answer = (stored: Captcha, solution: string[]): CaptchaSolution => ({
	captchaId: stored.captchaId,
	captchaContentId: stored.captchaContentId,
	solution,
	salt: SALT,
});

type DbStub = {
	getRandomCaptcha: Mock<IProviderDatabase["getRandomCaptcha"]>;
	getDatasetDetails: Mock<IProviderDatabase["getDatasetDetails"]>;
	storePendingImageCommitment: Mock<
		IProviderDatabase["storePendingImageCommitment"]
	>;
	getPendingImageCommitment: Mock<
		IProviderDatabase["getPendingImageCommitment"]
	>;
	updatePendingImageCommitmentStatus: Mock<
		IProviderDatabase["updatePendingImageCommitmentStatus"]
	>;
	getCaptchaById: Mock<IProviderDatabase["getCaptchaById"]>;
	getSolutionByCaptchaId: Mock<IProviderDatabase["getSolutionByCaptchaId"]>;
	storeUserImageCaptchaSolution: Mock<
		IProviderDatabase["storeUserImageCaptchaSolution"]
	>;
	approveDappUserCommitment: Mock<
		IProviderDatabase["approveDappUserCommitment"]
	>;
	disapproveDappUserCommitment: Mock<
		IProviderDatabase["disapproveDappUserCommitment"]
	>;
};

const logger = getLogger("fatal", "imgCaptchaUngradedRounds.test");

let db: DbStub;
let manager: ImgCaptchaManager;
let storedById: Map<string, Captcha>;
let solutions: Map<string, string[]>;

const noCaptchas = (datasetId: string): ProsopoError =>
	new ProsopoError({
		code: "DB_QUERY_FAILED",
		errorSite: "DBSE-12",
		context: { datasetId },
	});

beforeEach(() => {
	storedById = new Map();
	solutions = new Map();
	db = {
		getRandomCaptcha: vi.fn(
			async (
				solved: boolean,
				datasetId: string | number[],
				size?: number,
			): Promise<Captcha[] | undefined> => {
				const matching = [...storedById.values()].filter(
					(c) => c.solved === solved && c.datasetId === datasetId,
				);
				if (matching.length === 0) {
					throw noCaptchas(String(datasetId));
				}
				return matching.slice(0, size ?? 1);
			},
		),
		getDatasetDetails: vi.fn(
			async (datasetId: Hash | Uint8Array): Promise<DatasetBase> => ({
				datasetId: String(datasetId),
				format: CaptchaTypes.SelectAll,
			}),
		),
		storePendingImageCommitment: vi.fn(async (): Promise<void> => undefined),
		getPendingImageCommitment: vi.fn(),
		updatePendingImageCommitmentStatus: vi.fn(
			async (): Promise<boolean> => true,
		),
		getCaptchaById: vi.fn(
			async (captchaIds: string[]): Promise<Captcha[] | undefined> =>
				captchaIds.flatMap((id) => {
					const stored = storedById.get(id);
					return stored ? [stored] : [];
				}),
		),
		getSolutionByCaptchaId: vi.fn(
			async (captchaId: string): Promise<SolutionRecord | null> => {
				const solution = solutions.get(captchaId);
				const stored = storedById.get(captchaId);
				return solution && stored
					? {
							captchaId,
							captchaContentId: stored.captchaContentId,
							salt: SALT,
							solution,
							datasetId: String(stored.datasetId),
							datasetContentId: `${stored.datasetId}-content`,
						}
					: null;
			},
		),
		storeUserImageCaptchaSolution: vi.fn(async (): Promise<void> => undefined),
		approveDappUserCommitment: vi.fn(async (): Promise<void> => undefined),
		disapproveDappUserCommitment: vi.fn(async (): Promise<void> => undefined),
	};
	const pair = {
		address: "providerAddress",
		sign: (): Uint8Array => new Uint8Array(64),
	} as unknown as KeyringPair;
	manager = new ImgCaptchaManager({
		db: db as unknown as IProviderDatabase,
		pair,
		config: {} as ProsopoConfigOutput,
		logger,
	});
});

const store = (...captchas: Captcha[]): void => {
	for (const c of captchas) storedById.set(c.captchaId, c);
};

const issue = (unlabelledDatasetId: string | undefined, unsolved: number) =>
	manager.getRandomCaptchasAndRequestHash({
		datasetId: GRADED_DATASET,
		unlabelledDatasetId,
		userAccount: USER,
		dappAccount: DAPP,
		ipAddress: getIPAddress("1.1.1.1"),
		captchaConfig: { solved: { count: 2 }, unsolved: { count: unsolved } },
		threshold: 1,
	});

const issuedDatasetIds = (): string[] => {
	const record = db.storePendingImageCommitment.mock.calls[0]?.[0];
	return (record?.servedCaptchas ?? []).map((entry) => entry.captchaId).sort();
};

describe("ungraded rounds at issue time", () => {
	beforeEach(() => {
		store(
			captcha("g1", GRADED_DATASET, true),
			captcha("g2", GRADED_DATASET, true),
			captcha("u1", UNLABELLED_DATASET, false),
		);
	});

	it("draws the unsolved rounds from the unlabelled dataset", async () => {
		await issue(UNLABELLED_DATASET, 1);
		expect(issuedDatasetIds()).toEqual(["g1", "g2", "u1"]);
		expect(db.getRandomCaptcha).toHaveBeenCalledWith(
			false,
			UNLABELLED_DATASET,
			1,
		);
	});

	it("serves the ungraded rounds under the same dataset id as the graded ones", async () => {
		const { captchas } = await issue(UNLABELLED_DATASET, 1);
		expect(new Set(captchas.map((c) => c.datasetId)).size).toBe(1);
		expect(captchas.map((c) => c.datasetId)).not.toContain(UNLABELLED_DATASET);
		expect(captchas.every((c) => c.datasetContentId === undefined)).toBe(true);
	});

	it("keeps the graded round count the site asked for", async () => {
		const { captchas } = await issue(UNLABELLED_DATASET, 1);
		expect(captchas).toHaveLength(3);
		expect(db.getRandomCaptcha).toHaveBeenCalledWith(true, GRADED_DATASET, 2);
	});

	it("serves the graded rounds alone when there is nothing unsolved to mix in", async () => {
		await issue(undefined, 1);
		expect(issuedDatasetIds()).toEqual(["g1", "g2"]);
		expect(db.storePendingImageCommitment).toHaveBeenCalledTimes(1);
	});

	it("does not ask for unsolved captchas when none are configured", async () => {
		await issue(UNLABELLED_DATASET, 0);
		expect(db.getRandomCaptcha).toHaveBeenCalledTimes(1);
		expect(db.getRandomCaptcha).toHaveBeenCalledWith(true, GRADED_DATASET, 2);
	});
});

describe("validating the stored captchas of a submission", () => {
	it("accepts graded rounds from one dataset mixed with ungraded rounds from another", async () => {
		const g1 = captcha("g1", GRADED_DATASET, true);
		const u1 = captcha("u1", UNLABELLED_DATASET, false);
		store(g1, u1);
		const result = await manager.validateReceivedCaptchasAgainstStoredCaptchas([
			answer(g1, []),
			answer(u1, []),
		]);
		expect(result.captchaIds.sort()).toEqual(["g1", "u1"]);
	});

	it("rejects graded rounds from two datasets", async () => {
		const g1 = captcha("g1", GRADED_DATASET, true);
		const g2 = captcha("g2", OTHER_GRADED_DATASET, true);
		store(g1, g2);
		await expect(
			manager.validateReceivedCaptchasAgainstStoredCaptchas([
				answer(g1, []),
				answer(g2, []),
			]),
		).rejects.toMatchObject({ errorId: "INVALID_DATA:PROV-67" });
	});

	it("rejects a submission with no graded round", async () => {
		const u1 = captcha("u1", UNLABELLED_DATASET, false);
		store(u1);
		await expect(
			manager.validateReceivedCaptchasAgainstStoredCaptchas([answer(u1, [])]),
		).rejects.toMatchObject({ errorId: "INVALID_DATA:PROV-67" });
	});

	it("treats a captcha stored without a solved flag as graded", async () => {
		const { solved: _solved, ...legacy } = captcha("g1", GRADED_DATASET, true);
		store(legacy);
		const result = await manager.validateReceivedCaptchasAgainstStoredCaptchas([
			answer(legacy, []),
		]);
		expect(result.captchaIds).toEqual(["g1"]);
	});
});

describe("grading a submission with an ungraded round", () => {
	const g1 = captcha("g1", GRADED_DATASET, true);
	const u1 = captcha("u1", UNLABELLED_DATASET, false);
	const g1Solution = [g1.items[0]?.hash ?? "", g1.items[1]?.hash ?? ""];

	const submit = async (g1Answer: string[], u1Answer: string[]) => {
		store(g1, u1);
		solutions.set(g1.captchaId, g1Solution);
		const requestHash = computePendingRequestHash(
			[g1.captchaId, u1.captchaId],
			USER,
			SALT,
		);
		const pending: PendingImageCaptchaRequest = {
			dappAccount: DAPP,
			pending: true,
			salt: SALT,
			requestHash,
			deadlineTimestamp: new Date(Date.now() + 60_000),
			requestedAtTimestamp: new Date(),
			ipAddress: { lower: 0n, type: IpAddressType.v4 },
			threshold: 1,
		};
		db.getPendingImageCommitment.mockResolvedValue(pending);
		return manager.dappUserSolution({
			userAccount: USER,
			dappAccount: DAPP,
			requestHash,
			captchas: [answer(g1, g1Answer), answer(u1, u1Answer)],
			userTimestampSignature: "sig",
			timestamp: Date.now(),
			providerRequestHashSignature: "sig",
			ipAddress: getIPAddress("1.1.1.1"),
			headers: {},
			ja4: "ja4",
		});
	};

	const storedCommitment = (): UserCommitment => {
		const call = db.storeUserImageCaptchaSolution.mock.calls[0];
		if (!call) throw new Error("no commitment stored");
		return call[1];
	};

	it("passes on the graded round whatever is chosen on the ungraded one", async () => {
		const u1Answer = [u1.items[3]?.hash ?? ""];
		const result = await submit([...g1Solution], u1Answer);
		expect(result.verified).toBe(true);
		expect(db.approveDappUserCommitment).toHaveBeenCalledTimes(1);
		expect(db.getSolutionByCaptchaId).toHaveBeenCalledTimes(1);
		expect(db.getSolutionByCaptchaId).toHaveBeenCalledWith("g1");
	});

	it("fails on a wrong graded round", async () => {
		const result = await submit([g1.items[2]?.hash ?? ""], []);
		expect(result.verified).toBe(false);
		expect(db.disapproveDappUserCommitment).toHaveBeenCalledTimes(1);
	});

	it("records the commitment against the graded dataset", async () => {
		await submit([...g1Solution], []);
		expect(storedCommitment().datasetId).toBe(GRADED_DATASET);
	});

	it("stores the answer given on the ungraded round", async () => {
		const u1Answer = [u1.items[1]?.hash ?? "", u1.items[2]?.hash ?? ""];
		await submit([...g1Solution], u1Answer);
		const call = db.storeUserImageCaptchaSolution.mock.calls[0];
		const stored = call?.[0].find((c) => c.captchaId === "u1");
		expect(stored?.solution).toEqual([...u1Answer].sort());
		expect(stored?.captchaContentId).toBe(u1.captchaContentId);
		expect(call?.[1].id).toBeTruthy();
	});
});

describe("a challenge with an ungraded round, answered under the served ids", () => {
	it("grades only the graded rounds and stores the ungraded answer under its real id", async () => {
		const g1 = captcha("g1", GRADED_DATASET, true);
		const g2 = captcha("g2", GRADED_DATASET, true);
		const u1 = captcha("u1", UNLABELLED_DATASET, false);
		store(g1, g2, u1);
		solutions.set("g1", [g1.items[0]?.hash ?? ""]);
		solutions.set("g2", [g2.items[1]?.hash ?? ""]);

		const { captchas: served, requestHash } = await issue(
			UNLABELLED_DATASET,
			1,
		);
		const record = db.storePendingImageCommitment.mock.calls[0]?.[0];
		if (!record?.servedCaptchas) throw new Error("no served ids stored");
		const servedCaptchas = record.servedCaptchas;
		db.getPendingImageCommitment.mockResolvedValue({
			...record,
			pending: true,
		});

		const u1Real = u1.items[2]?.hash ?? "";
		const answers: CaptchaSolution[] = served.map((servedCaptcha) => {
			const entry = servedCaptchas.find(
				(candidate) => candidate.servedCaptchaId === servedCaptcha.captchaId,
			);
			if (!entry) throw new Error("served captcha has no mapping");
			const chosen =
				entry.captchaId === "u1" ? [u1Real] : solutions.get(entry.captchaId);
			return {
				captchaId: servedCaptcha.captchaId,
				captchaContentId: servedCaptcha.captchaContentId,
				solution: (chosen ?? []).map(
					(hash) =>
						entry.items.find((item) => item.hash === hash)?.servedHash ?? "",
				),
				salt: SALT,
			};
		});

		const result = await manager.dappUserSolution({
			userAccount: USER,
			dappAccount: DAPP,
			requestHash,
			captchas: answers,
			userTimestampSignature: "sig",
			timestamp: Date.now(),
			providerRequestHashSignature: "sig",
			ipAddress: getIPAddress("1.1.1.1"),
			headers: {},
			ja4: "ja4",
		});

		expect(result.verified).toBe(true);
		expect(
			db.getSolutionByCaptchaId.mock.calls.map(([id]) => id).sort(),
		).toEqual(["g1", "g2"]);
		const stored = db.storeUserImageCaptchaSolution.mock.calls[0]?.[0];
		expect(stored?.find((c) => c.captchaId === "u1")?.solution).toEqual([
			u1Real,
		]);
	});
});
