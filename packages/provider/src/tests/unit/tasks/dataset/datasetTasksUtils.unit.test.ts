import { buildDataset } from "@prosopo/datasets";
import { CaptchaTypes, type Dataset, type DatasetRaw } from "@prosopo/types";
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
import { beforeEach, describe, expect, it, vi } from "vitest";
import { providerValidateDataset } from "../../../../tasks/dataset/datasetTasksUtils.js";

// Mock buildDataset function
vi.mock("@prosopo/datasets", () => ({
	buildDataset: vi.fn(),
}));

describe("providerValidateDataset", () => {
	beforeEach(() => {
		vi.clearAllMocks();
	});

	it("should throw an error if captchas count is less than configured", async () => {
		const datasetRaw = {
			captchas: [],
		} as unknown as DatasetRaw;
		const minSolvedCaptchas = 5;
		const minUnsolvedCaptchas = 5;

		await expect(
			providerValidateDataset(
				datasetRaw,
				minSolvedCaptchas,
				minUnsolvedCaptchas,
			),
		).rejects.toMatchObject({
			code: "DATASET_INVALID",
			errorId: "DATASET_INVALID:PROV-55",
			message:
				"Number of captchas in dataset is less than configured number of captchas",
		});
	});

	it("should throw an error if solved captchas count is less than configured", async () => {
		const datasetRaw = {
			captchas: [{ solution: ["a"] }, { solution: null }, { solution: null }],
		} as unknown as DatasetRaw;
		const minSolvedCaptchas = 2;
		const minUnsolvedCaptchas = 1;

		await expect(
			providerValidateDataset(
				datasetRaw,
				minSolvedCaptchas,
				minUnsolvedCaptchas,
			),
		).rejects.toMatchObject({
			code: "DATASET_INVALID",
			errorId: "DATASET_INVALID:PROV-56",
			message:
				"Number of solutions in dataset is less than configured number of solutions",
		});
	});

	it("should throw an error if unsolved captchas count is less than configured", async () => {
		const datasetRaw = {
			captchas: [{ solution: "sol1" }, { solution: "sol2" }],
		} as unknown as DatasetRaw;
		const minSolvedCaptchas = 1;
		const minUnsolvedCaptchas = 2;

		await expect(
			providerValidateDataset(
				datasetRaw,
				minSolvedCaptchas,
				minUnsolvedCaptchas,
			),
		).rejects.toMatchObject({
			code: "DATASET_INVALID",
			errorId: "DATASET_INVALID:PROV-55",
			message:
				"Number of captchas in dataset is less than configured number of captchas",
		});
	});

	it("should throw an error if every captcha is solved but unsolved captchas are required", async () => {
		const datasetRaw = {
			captchas: [
				{ solution: "sol1" },
				{ solution: "sol2" },
				{ solution: "sol3" },
			],
		} as unknown as DatasetRaw;

		await expect(
			providerValidateDataset(datasetRaw, 1, 1),
		).rejects.toMatchObject({
			code: "DATASET_INVALID",
			errorId: "DATASET_INVALID:PROV-57",
			message:
				"Number of captchas in dataset is less than configured number of captchas",
		});
		expect(buildDataset).not.toHaveBeenCalled();
	});

	it("should not count an empty solution as solved", async () => {
		const datasetRaw = {
			captchas: [{ solution: ["a"] }, { solution: [] }, { solution: [] }],
		} as unknown as DatasetRaw;

		await expect(
			providerValidateDataset(datasetRaw, 2, 0),
		).rejects.toMatchObject({
			code: "DATASET_INVALID",
			errorId: "DATASET_INVALID:PROV-56",
		});
		expect(buildDataset).not.toHaveBeenCalled();
	});

	it("should accept a dataset of only unsolved captchas as an unlabelled one", async () => {
		const datasetRaw = {
			captchas: [{ solution: [] }, { solution: [] }, { solution: [] }],
		} as unknown as DatasetRaw;
		const mockDataset: Dataset = {
			datasetId: "datasetId",
			datasetContentId: "datasetContentId",
			captchas: [],
			format: CaptchaTypes.SelectAll,
		};
		vi.mocked(buildDataset).mockResolvedValue(mockDataset);

		await expect(providerValidateDataset(datasetRaw, 2, 0)).resolves.toBe(
			mockDataset,
		);
	});

	it("should count captchas with an empty solution as unsolved", async () => {
		const datasetRaw = {
			captchas: [
				{ solution: ["a"] },
				{ solution: ["b"] },
				{ solution: [] },
				{ solution: [] },
			],
		} as unknown as DatasetRaw;
		const mockDataset: Dataset = {
			datasetId: "datasetId",
			datasetContentId: "datasetContentId",
			captchas: [],
			format: CaptchaTypes.SelectAll,
		};
		vi.mocked(buildDataset).mockResolvedValue(mockDataset);

		await expect(providerValidateDataset(datasetRaw, 2, 2)).resolves.toEqual(
			mockDataset,
		);
	});

	it("should throw an error if datasetId or datasetContentId is undefined", async () => {
		const datasetRaw = {
			captchas: [{ solution: "sol1" }, {}],
		} as unknown as DatasetRaw;
		const minSolvedCaptchas = 1;
		const minUnsolvedCaptchas = 1;
		vi.mocked(buildDataset).mockResolvedValue({
			datasetId: undefined,
			datasetContentId: undefined,
			captchas: [],
			format: CaptchaTypes.SelectAll,
		});

		await expect(
			providerValidateDataset(
				datasetRaw,
				minSolvedCaptchas,
				minUnsolvedCaptchas,
			),
		).rejects.toMatchObject({
			code: "DATASET_INVALID",
			errorId: "DATASET_INVALID:PROV-58",
			message: "Dataset id undefined",
		});
	});

	it("should return the dataset if validation is successful", async () => {
		const datasetRaw = {
			captchas: [{ solution: "solution" }, {}],
		} as unknown as DatasetRaw;
		const minSolvedCaptchas = 1;
		const minUnsolvedCaptchas = 1;

		const mockDataset: Dataset = {
			datasetId: "datasetId",
			datasetContentId: "datasetContentId",
			captchas: [],
			format: CaptchaTypes.SelectAll,
		};
		vi.mocked(buildDataset).mockResolvedValue(mockDataset);

		const result = await providerValidateDataset(
			datasetRaw,
			minSolvedCaptchas,
			minUnsolvedCaptchas,
		);

		expect(result).toEqual(mockDataset);
	});
});
