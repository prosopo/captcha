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
	CaptchaMerkleTree,
	computeCaptchaSolutionHash,
} from "@prosopo/datasets";
import { getLogger } from "@prosopo/logger";
import {
	type Captcha,
	CaptchaItemTypes,
	type CaptchaSolution,
	type KeyringPair,
	type PendingImageCaptchaRequest,
	type ProsopoConfigOutput,
	type SolutionRecord,
	type UserCommitment,
} from "@prosopo/types";
import type {
	IProviderDatabase,
	StorePendingImageCommitmentArgs,
} from "@prosopo/types-database";
import { at, embedData, getIPAddress } from "@prosopo/util";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ImgCaptchaManager } from "../../../../tasks/imgCaptcha/imgCaptchaTasks.js";

vi.mock("../../../../tasks/signatureCheck.js", () => ({
	isSignatureValid: (): boolean => true,
}));

const DATASET_ID = "0xd47a5e7";
const USER = "userAccount";
const DAPP = "dappAccount";

const datasetCaptcha = (n: number): Captcha => ({
	captchaId: `0x${n}c`,
	captchaContentId: `0x${n}cc`,
	datasetId: DATASET_ID,
	datasetContentId: "0xdc",
	salt: "",
	target: "dog",
	solved: true,
	items: [1, 2, 3, 4].map((i) => ({
		hash: `0x${n}${i}`,
		data: `https://images.example/${n}${i}.webp`,
		type: CaptchaItemTypes.Image,
	})),
});

const DATASET: Captcha[] = [datasetCaptcha(1), datasetCaptcha(2)];

// The dataset's answer to each captcha: its first two items.
const SOLUTIONS: SolutionRecord[] = DATASET.map((captcha) => ({
	captchaId: captcha.captchaId,
	captchaContentId: captcha.captchaContentId,
	datasetId: DATASET_ID,
	datasetContentId: "0xdc",
	salt: "",
	solution: captcha.items.slice(0, 2).map((item) => item.hash),
}));

const byId = <T extends { captchaId: string }>(
	list: T[],
	id: string,
): T | undefined => list.find((entry) => entry.captchaId === id);

interface Harness {
	manager: ImgCaptchaManager;
	db: IProviderDatabase;
	pending: Map<string, PendingImageCaptchaRequest>;
	stored: { captchas: CaptchaSolution[]; commit: UserCommitment }[];
	consumed: string[];
}

const harness = (): Harness => {
	const pending = new Map<string, PendingImageCaptchaRequest>();
	const stored: Harness["stored"] = [];
	const consumed: string[] = [];
	const db = {
		getDatasetDetails: vi.fn(async () => ({ datasetId: DATASET_ID })),
		getRandomCaptcha: vi.fn(
			async (solved: boolean): Promise<Captcha[]> =>
				solved ? structuredClone(DATASET) : [],
		),
		storePendingImageCommitment: vi.fn(
			async (args: StorePendingImageCommitmentArgs): Promise<void> => {
				pending.set(args.requestHash, {
					dappAccount: args.dappAccount,
					pending: true,
					salt: args.salt,
					requestHash: args.requestHash,
					deadlineTimestamp: args.deadlineTimestamp,
					requestedAtTimestamp: args.requestedAtTimestamp,
					ipAddress: args.ipAddress,
					threshold: args.threshold,
					...(args.servedCaptchas && { servedCaptchas: args.servedCaptchas }),
				});
			},
		),
		getPendingImageCommitment: vi.fn(
			async (
				requestHash: string,
			): Promise<PendingImageCaptchaRequest | undefined> =>
				pending.get(requestHash),
		),
		updatePendingImageCommitmentStatus: vi.fn(
			async (requestHash: string): Promise<boolean> => {
				consumed.push(requestHash);
				return pending.delete(requestHash);
			},
		),
		getCaptchaById: vi.fn(
			async (ids: string[]): Promise<Captcha[]> =>
				DATASET.filter((captcha) => ids.includes(captcha.captchaId)),
		),
		getSolutionByCaptchaId: vi.fn(
			async (id: string): Promise<SolutionRecord | undefined> =>
				byId(SOLUTIONS, id),
		),
		storeUserImageCaptchaSolution: vi.fn(
			async (
				captchas: CaptchaSolution[],
				commit: UserCommitment,
			): Promise<void> => {
				stored.push({ captchas: structuredClone(captchas), commit });
			},
		),
		approveDappUserCommitment: vi.fn(async (): Promise<void> => {}),
		disapproveDappUserCommitment: vi.fn(async (): Promise<void> => {}),
	} as unknown as IProviderDatabase;
	const pair = {
		address: "providerAccount",
		sign: (): Uint8Array => new Uint8Array(64),
	} as unknown as KeyringPair;
	const manager = new ImgCaptchaManager({
		db,
		pair,
		config: {} as ProsopoConfigOutput,
		logger: getLogger("error", "test:img-served-ids"),
	});
	return { manager, db, pending, stored, consumed };
};

type Challenge = Awaited<
	ReturnType<ImgCaptchaManager["getRandomCaptchasAndRequestHash"]>
>;

const issue = (h: Harness): Promise<Challenge> =>
	h.manager.getRandomCaptchasAndRequestHash({
		datasetId: DATASET_ID,
		userAccount: USER,
		dappAccount: DAPP,
		ipAddress: getIPAddress("1.1.1.1"),
		captchaConfig: { solved: { count: 2 }, unsolved: { count: 0 } },
		threshold: 1,
	});

// What the widget sends: the served ids, and the served hashes of the tiles
// that show the dataset's answer. A solver has to find those by looking.
const widgetAnswer = (
	h: Harness,
	challenge: Challenge,
	choose: (datasetHash: string, captchaId: string) => boolean,
): CaptchaSolution[] => {
	const record = h.pending.get(challenge.requestHash);
	return challenge.captchas.map((captcha) => {
		const entry = record?.servedCaptchas?.find(
			(served) => served.servedCaptchaId === captcha.captchaId,
		);
		if (!entry) throw new Error("served captcha not recorded");
		return {
			captchaId: captcha.captchaId,
			captchaContentId: captcha.captchaContentId,
			salt: embedData(`0x${"a".repeat(64)}`, [10, 20, 30, 40]),
			solution: entry.items
				.filter((item) => choose(item.hash, entry.captchaId))
				.map((item) => item.servedHash),
		};
	});
};

const datasetAnswer = (hash: string, captchaId: string): boolean =>
	byId(SOLUTIONS, captchaId)?.solution.includes(hash) ?? false;

const submit = (
	h: Harness,
	requestHash: string,
	captchas: CaptchaSolution[],
): ReturnType<ImgCaptchaManager["dappUserSolution"]> =>
	h.manager.dappUserSolution({
		userAccount: USER,
		dappAccount: DAPP,
		requestHash,
		captchas,
		userTimestampSignature: "0x00",
		timestamp: Date.now(),
		providerRequestHashSignature: "0x00",
		ipAddress: getIPAddress("1.1.1.1"),
		headers: {},
		ja4: "ja4",
	});

const widgetCommitmentId = (captchas: CaptchaSolution[]): string => {
	const tree = new CaptchaMerkleTree();
	tree.build(captchas.map((captcha) => computeCaptchaSolutionHash(captcha)));
	return tree.root?.hash ?? "";
};

describe("image challenges served under per-challenge ids", () => {
	let h: Harness;

	beforeEach(() => {
		h = harness();
	});

	it("stores the served-to-dataset mapping before the challenge is returned", async () => {
		let release: () => void = () => {};
		vi.mocked(h.db.storePendingImageCommitment).mockImplementationOnce(
			(args: StorePendingImageCommitmentArgs): Promise<void> =>
				new Promise<void>((resolve) => {
					release = () => {
						h.pending.set(args.requestHash, {
							dappAccount: args.dappAccount,
							pending: true,
							salt: args.salt,
							requestHash: args.requestHash,
							deadlineTimestamp: args.deadlineTimestamp,
							requestedAtTimestamp: args.requestedAtTimestamp,
							ipAddress: args.ipAddress,
							threshold: args.threshold,
						});
						resolve();
					};
				}),
		);
		let returned = false;
		const issuing = issue(h).then((challenge) => {
			returned = true;
			return challenge;
		});
		await vi.waitFor(() =>
			expect(h.db.storePendingImageCommitment).toHaveBeenCalled(),
		);
		await new Promise((resolve) => setTimeout(resolve, 10));

		expect(returned).toBe(false);
		release();
		const challenge = await issuing;
		const args = vi.mocked(h.db.storePendingImageCommitment).mock.calls[0]?.[0];
		expect(args?.servedCaptchas?.map((c) => c.servedCaptchaId).sort()).toEqual(
			challenge.captchas.map((c) => c.captchaId).sort(),
		);
	});

	it("serves no dataset id and grades a correct answer as correct", async () => {
		const challenge = await issue(h);
		const served = JSON.stringify(challenge.captchas);
		for (const captcha of DATASET) {
			expect(served).not.toContain(`"${captcha.captchaId}"`);
			for (const item of captcha.items) {
				expect(served).not.toContain(`"${item.hash}"`);
			}
		}

		const answer = widgetAnswer(h, challenge, datasetAnswer);
		const result = await submit(h, challenge.requestHash, answer);

		expect(result.verified).toBe(true);
		expect(result.captchas.map((c) => c.captchaId).sort()).toEqual(
			answer.map((c) => c.captchaId).sort(),
		);
	});

	it("stores the solutions under the dataset ids and the widget's commitment id", async () => {
		const challenge = await issue(h);
		const answer = widgetAnswer(h, challenge, datasetAnswer);
		const commitmentId = widgetCommitmentId(structuredClone(answer));

		await submit(h, challenge.requestHash, answer);

		const write = at(h.stored, 0);
		expect(write.commit.id).toBe(commitmentId);
		expect(write.commit.datasetId).toBe(DATASET_ID);
		expect(
			write.captchas
				.map(({ captchaId, captchaContentId, solution }) => ({
					captchaId,
					captchaContentId,
					solution,
				}))
				.sort((a, b) => a.captchaId.localeCompare(b.captchaId)),
		).toEqual([
			{
				captchaId: "0x1c",
				captchaContentId: "0x1cc",
				solution: ["0x11", "0x12"],
			},
			{
				captchaId: "0x2c",
				captchaContentId: "0x2cc",
				solution: ["0x21", "0x22"],
			},
		]);
		expect(h.db.approveDappUserCommitment).toHaveBeenCalledWith(
			commitmentId,
			expect.anything(),
		);
	});

	it("grades a wrong answer as wrong", async () => {
		const challenge = await issue(h);
		const result = await submit(
			h,
			challenge.requestHash,
			widgetAnswer(h, challenge, (hash, id) => !datasetAnswer(hash, id)),
		);

		expect(result.verified).toBe(false);
		expect(h.db.disapproveDappUserCommitment).toHaveBeenCalled();
	});

	it("refuses the dataset's own ids", async () => {
		const challenge = await issue(h);
		const result = await submit(
			h,
			challenge.requestHash,
			DATASET.map((captcha) => ({
				captchaId: captcha.captchaId,
				captchaContentId: captcha.captchaContentId,
				salt: "0x00",
				solution: at(SOLUTIONS, DATASET.indexOf(captcha)).solution,
			})),
		);

		expect(result.verified).toBe(false);
		expect(h.stored).toEqual([]);
		expect(h.db.approveDappUserCommitment).not.toHaveBeenCalled();
	});

	it("refuses the dataset's item hashes under served captcha ids, and consumes the challenge", async () => {
		const challenge = await issue(h);
		const record = h.pending.get(challenge.requestHash);
		const correct = widgetAnswer(h, challenge, datasetAnswer);
		const answer = correct.map((captcha) => ({
			...captcha,
			solution:
				record?.servedCaptchas
					?.find((entry) => entry.servedCaptchaId === captcha.captchaId)
					?.items.slice(0, 2)
					.map((item) => item.hash) ?? [],
		}));

		const result = await submit(h, challenge.requestHash, answer);

		expect(result.verified).toBe(false);
		expect(h.stored).toEqual([]);
		expect(h.consumed).toEqual([challenge.requestHash]);
		expect((await submit(h, challenge.requestHash, correct)).verified).toBe(
			false,
		);
	});

	it("refuses ids replayed from another challenge", async () => {
		const first = await issue(h);
		const second = await issue(h);
		const replayed = widgetAnswer(h, first, datasetAnswer);

		const result = await submit(h, second.requestHash, replayed);

		expect(result.verified).toBe(false);
		expect(h.stored).toEqual([]);
		expect(h.db.approveDappUserCommitment).not.toHaveBeenCalled();
	});

	it("refuses a second submission of the same challenge", async () => {
		const challenge = await issue(h);
		const answer = widgetAnswer(h, challenge, datasetAnswer);
		await submit(h, challenge.requestHash, answer);

		const again = await submit(h, challenge.requestHash, answer);

		expect(again.verified).toBe(false);
		expect(h.stored).toHaveLength(1);
	});
});
