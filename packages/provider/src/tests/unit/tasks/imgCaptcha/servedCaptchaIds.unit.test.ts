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
	type Captcha,
	CaptchaItemTypes,
	type CaptchaSolution,
	type ServedImageCaptcha,
} from "@prosopo/types";
import { at } from "@prosopo/util";
import { describe, expect, it } from "vitest";
import {
	type ServedImageChallenge,
	serveUnderFreshIds,
	toDatasetIds,
} from "../../../../tasks/imgCaptcha/servedCaptchaIds.js";

const datasetCaptcha = (n: number): Captcha => ({
	captchaId: `0xcaptcha${n}`,
	captchaContentId: `0xcontent${n}`,
	datasetId: "0xdataset",
	datasetContentId: "0xdatasetcontent",
	salt: "",
	target: "dog",
	items: [1, 2, 3].map((i) => ({
		hash: `0xitem${n}${i}`,
		data: `https://images.example/${n}${i}.webp`,
		type: CaptchaItemTypes.Image,
	})),
});

const DATASET: Captcha[] = [datasetCaptcha(1), datasetCaptcha(2)];

const answer = (
	captcha: Captcha,
	pick: (hash: string) => boolean,
): CaptchaSolution => ({
	captchaId: captcha.captchaId,
	captchaContentId: captcha.captchaContentId,
	salt: "0x00",
	solution: captcha.items.map((item) => item.hash).filter(pick),
});

const servedHashFor = (
	challenge: ServedImageChallenge,
	datasetHash: string,
): string => {
	for (const entry of challenge.servedCaptchas) {
		const item = entry.items.find(({ hash }) => hash === datasetHash);
		if (item) return item.servedHash;
	}
	throw new Error(`${datasetHash} was not served`);
};

describe("serving a challenge under fresh ids", () => {
	it("shows the widget none of the dataset's ids", () => {
		const { captchas } = serveUnderFreshIds(DATASET);
		const served = JSON.stringify(captchas);

		for (const captcha of DATASET) {
			expect(served).not.toContain(captcha.captchaId);
			expect(served).not.toContain(captcha.captchaContentId);
			for (const item of captcha.items) {
				expect(served).not.toContain(item.hash);
			}
		}
		expect(served).not.toContain("0xdataset");
		expect(captchas[0]).not.toHaveProperty("datasetContentId");
	});

	it("keeps what the widget draws and the dataset id it requires", () => {
		const { captchas } = serveUnderFreshIds(DATASET);

		expect(captchas.map((c) => c.target)).toEqual(["dog", "dog"]);
		expect(captchas[0]?.items.map((item) => item.data)).toEqual(
			DATASET[0]?.items.map((item) => item.data),
		);
		expect(captchas[0]?.datasetId).toMatch(/^0x[0-9a-f]{64}$/);
		expect(captchas[1]?.datasetId).toBe(captchas[0]?.datasetId);
	});

	it("mints different ids for the same captcha in two challenges", () => {
		const first = serveUnderFreshIds(DATASET).captchas[0];
		const second = serveUnderFreshIds(DATASET).captchas[0];

		expect(first?.captchaId).not.toBe(second?.captchaId);
		expect(first?.captchaContentId).not.toBe(second?.captchaContentId);
		expect(first?.items[0]?.hash).not.toBe(second?.items[0]?.hash);
	});
});

describe("mapping a submission back to dataset ids", () => {
	it("round-trips a submission to the dataset ids, in submitted order", () => {
		const challenge = serveUnderFreshIds(DATASET);
		const [first, second] = challenge.captchas;
		if (!first || !second) throw new Error("two captchas expected");
		const submitted = [
			answer(second, () => true),
			answer(first, (hash) => hash === first.items[0]?.hash),
		];

		const mapped = toDatasetIds(submitted, challenge.servedCaptchas);

		expect(mapped).toEqual([
			{
				captchaId: "0xcaptcha2",
				captchaContentId: "0xcontent2",
				salt: "0x00",
				solution: ["0xitem21", "0xitem22", "0xitem23"],
			},
			{
				captchaId: "0xcaptcha1",
				captchaContentId: "0xcontent1",
				salt: "0x00",
				solution: ["0xitem11"],
			},
		]);
		expect(servedHashFor(challenge, "0xitem11")).toBe(first.items[0]?.hash);
	});

	it("maps an empty selection", () => {
		const challenge = serveUnderFreshIds(DATASET);
		const submitted = challenge.captchas.map((c) => answer(c, () => false));

		expect(
			toDatasetIds(submitted, challenge.servedCaptchas)?.map((c) => c.solution),
		).toEqual([[], []]);
	});

	const refusals: {
		name: string;
		submission: (
			challenge: ServedImageChallenge,
			other: ServedImageChallenge,
		) => CaptchaSolution[];
	}[] = [
		{
			name: "the dataset's own ids",
			submission: () => DATASET.map((c) => answer(c, () => true)),
		},
		{
			name: "ids served in another challenge",
			submission: (_challenge, other) =>
				other.captchas.map((c) => answer(c, () => true)),
		},
		{
			name: "an item hash served in another challenge",
			submission: (challenge, other) => [
				{
					...answer(at(challenge.captchas, 0), () => false),
					solution: [at(at(other.captchas, 0).items, 0).hash],
				},
				answer(at(challenge.captchas, 1), () => true),
			],
		},
		{
			name: "a content id that belongs to another captcha",
			submission: (challenge) => [
				{
					...answer(at(challenge.captchas, 0), () => true),
					captchaContentId: at(challenge.captchas, 1).captchaContentId,
				},
				answer(at(challenge.captchas, 1), () => true),
			],
		},
		{
			name: "one captcha answered twice",
			submission: (challenge) => [
				answer(at(challenge.captchas, 0), () => true),
				answer(at(challenge.captchas, 0), () => false),
			],
		},
		{
			name: "a captcha left out",
			submission: (challenge) => [
				answer(at(challenge.captchas, 0), () => true),
			],
		},
	];

	it.each(refusals)("refuses $name", ({ submission }) => {
		const challenge = serveUnderFreshIds(DATASET);
		const other = serveUnderFreshIds(DATASET);

		expect(
			toDatasetIds(submission(challenge, other), challenge.servedCaptchas),
		).toBeUndefined();
	});

	it("refuses everything against a challenge that served nothing", () => {
		const nothing: ServedImageCaptcha[] = [];

		expect(
			toDatasetIds(
				serveUnderFreshIds(DATASET).captchas.map((c) => answer(c, () => true)),
				nothing,
			),
		).toBeUndefined();
	});
});
