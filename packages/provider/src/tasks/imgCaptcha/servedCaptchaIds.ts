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

import { randomBytes } from "node:crypto";
import type {
	Captcha,
	CaptchaSolution,
	ServedImageCaptcha,
} from "@prosopo/types";

const SERVED_ID_BYTES = 32;

export const mintServedId = (): string =>
	`0x${randomBytes(SERVED_ID_BYTES).toString("hex")}`;

export interface ServedImageChallenge {
	captchas: Captcha[];
	servedCaptchas: ServedImageCaptcha[];
}

/**
 * Gives every id in the challenge a fresh value, so the widget sees nothing
 * that is the same across two challenges for the same dataset captcha. The
 * widget needs a dataset id to be present but never sends it back, so one
 * fresh value stands in for it across the whole challenge.
 */
export const serveUnderFreshIds = (
	captchas: Captcha[],
	mint: () => string = mintServedId,
): ServedImageChallenge => {
	const servedDatasetId = mint();
	const servedCaptchas: ServedImageCaptcha[] = [];
	const served = captchas.map((captcha): Captcha => {
		const { datasetContentId: _datasetContentId, ...rest } = captcha;
		const items = captcha.items.map((item) => ({
			hash: item.hash,
			servedHash: mint(),
			data: item.data,
			type: item.type,
		}));
		const entry: ServedImageCaptcha = {
			servedCaptchaId: mint(),
			servedCaptchaContentId: mint(),
			captchaId: captcha.captchaId,
			captchaContentId: captcha.captchaContentId,
			items: items.map(({ hash, servedHash }) => ({ hash, servedHash })),
		};
		servedCaptchas.push(entry);
		return {
			...rest,
			captchaId: entry.servedCaptchaId,
			captchaContentId: entry.servedCaptchaContentId,
			datasetId: servedDatasetId,
			items: items.map(({ servedHash, data, type }) => ({
				hash: servedHash,
				data,
				type,
			})),
		};
	});
	return { captchas: served, servedCaptchas };
};

/**
 * Maps a submission made under served ids back to the dataset ids, in the
 * order it was submitted. Anything that was not served in this challenge —
 * an id from another challenge, a dataset id, a captcha answered twice or
 * left out — refuses the whole submission.
 */
export const toDatasetIds = (
	submitted: CaptchaSolution[],
	servedCaptchas: ServedImageCaptcha[],
): CaptchaSolution[] | undefined => {
	if (submitted.length !== servedCaptchas.length) {
		return undefined;
	}
	const byServedId = new Map(
		servedCaptchas.map((entry) => [entry.servedCaptchaId, entry]),
	);
	const answered = new Set<string>();
	const mapped: CaptchaSolution[] = [];
	for (const solution of submitted) {
		const entry = byServedId.get(solution.captchaId);
		if (
			!entry ||
			answered.has(solution.captchaId) ||
			entry.servedCaptchaContentId !== solution.captchaContentId
		) {
			return undefined;
		}
		answered.add(solution.captchaId);
		const hashes = new Map(
			entry.items.map((item) => [item.servedHash, item.hash]),
		);
		const selected: string[] = [];
		for (const servedHash of solution.solution) {
			const hash = hashes.get(servedHash);
			if (undefined === hash) {
				return undefined;
			}
			selected.push(hash);
		}
		mapped.push({
			...solution,
			captchaId: entry.captchaId,
			captchaContentId: entry.captchaContentId,
			solution: selected.sort(),
		});
	}
	return mapped;
};
