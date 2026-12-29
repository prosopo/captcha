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

import type { AddressInfo } from "node:net";
import { handleErrors } from "@prosopo/api-express-router";
import { Keyring } from "@prosopo/keyring";
import { getLogger } from "@prosopo/logger";
import type { AssetsResolver } from "@prosopo/types";
import type { ProviderEnvironment } from "@prosopo/types-env";
import type { AccessRulesStorage } from "@prosopo/user-access-policy";
import express, {
	type NextFunction,
	type Request,
	type RequestHandler,
	type Response,
} from "express";
import i18next from "i18next";
import {
	type Mock,
	afterAll,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vitest";
import type { ImgCaptchaManager } from "../../../../tasks/imgCaptcha/imgCaptchaTasks.js";

type IssueArgs = Parameters<
	ImgCaptchaManager["getRandomCaptchasAndRequestHash"]
>[0];

type TasksStub = {
	db: {
		getClientRecord: Mock<() => Promise<{ settings: { datasetId?: string } }>>;
		getDatasetDetails: Mock<(datasetId: string) => Promise<object>>;
	};
	imgCaptchaManager: {
		getPrioritisedAccessPolicies: Mock<() => Promise<[]>>;
		isValidRequest: Mock<() => Promise<{ valid: boolean }>>;
		getRandomCaptchasAndRequestHash: Mock<
			(
				args: IssueArgs,
			) => Promise<{ captchas: []; requestHash: string; timestamp: number }>
		>;
	};
};

const holder = vi.hoisted((): { tasks: TasksStub | undefined } => ({
	tasks: undefined,
}));

vi.mock("../../../../api/admin/apiToggleMaintenanceModeEndpoint.js", () => ({
	getMaintenanceMode: (): boolean => false,
}));

vi.mock("../../../../api/captcha/sealedAssetsResolver.js", () => ({
	getSealedAssetsResolver: (): AssetsResolver | undefined => undefined,
}));

vi.mock("../../../../tasks/index.js", () => ({
	Tasks: vi.fn().mockImplementation(function (): TasksStub | undefined {
		return holder.tasks;
	}),
}));

import getImageCaptchaChallenge from "../../../../api/captcha/getImageCaptchaChallenge.js";

const DEFAULT_DATASET = `0x${"aa".repeat(32)}`;
const ROTATION_A = `0x${"bb".repeat(32)}`;
const ROTATION_B = `0x${"cc".repeat(32)}`;
const SITE_DATASET = `0x${"dd".repeat(32)}`;
const UNLABELLED_DATASET = `0x${"ee".repeat(32)}`;

const keyring = new Keyring({ type: "sr25519", ss58Format: 42 });
const dapp = keyring.addFromUri("//Alice").address;
const user = keyring.addFromUri("//Bob").address;

const logger = getLogger("fatal", "imageChallengeDatasetRotation.test");
const i18n = i18next.createInstance();
const env = {
	logger,
	datasetId: DEFAULT_DATASET,
	imageDatasetIds: [ROTATION_A, ROTATION_B],
	unlabelledDatasetId: UNLABELLED_DATASET,
	config: { captchas: { solved: { count: 2 }, unsolved: { count: 1 } } },
} as unknown as ProviderEnvironment;
let baseUrl = "";
let server: ReturnType<ReturnType<typeof express>["listen"]> | undefined;

beforeAll(async () => {
	await i18n.init({ lng: "en", resources: {} });
	const app = express();
	app.use(express.json());
	app.use((req: Request, _res: Response, next: NextFunction) => {
		req.i18n = i18n;
		req.logger = logger;
		next();
	});
	const handler = getImageCaptchaChallenge(env, {} as AccessRulesStorage);
	const wrapped: RequestHandler = (req, res, next) => {
		handler(req, res, next).catch(next);
	};
	app.post("/image", wrapped);
	app.use(handleErrors);
	await new Promise<void>((resolve) => {
		server = app.listen(0, "127.0.0.1", () => resolve());
	});
	const address = server?.address() as AddressInfo;
	baseUrl = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
	await new Promise<void>((resolve) => server?.close(() => resolve()));
});

beforeEach(() => {
	env.imageDatasetIds = [ROTATION_A, ROTATION_B];
	holder.tasks = {
		db: {
			getClientRecord: vi.fn(
				async (): Promise<{ settings: { datasetId?: string } }> => ({
					settings: {},
				}),
			),
			getDatasetDetails: vi.fn(async (datasetId: string) => ({ datasetId })),
		},
		imgCaptchaManager: {
			getPrioritisedAccessPolicies: vi.fn(async (): Promise<[]> => []),
			isValidRequest: vi.fn(async () => ({ valid: true })),
			getRandomCaptchasAndRequestHash: vi.fn(async (_args: IssueArgs) => ({
				captchas: [] as [],
				requestHash: "0xrequesthash",
				timestamp: 0,
			})),
		},
	};
});

const issuedWith = async (body: object): Promise<IssueArgs> => {
	const res = await fetch(`${baseUrl}/image`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ user, dapp, ...body }),
	});
	expect(res.status).toBe(200);
	const call =
		holder.tasks?.imgCaptchaManager.getRandomCaptchasAndRequestHash.mock
			.calls[0];
	if (!call) throw new Error("no challenge issued");
	return call[0];
};

describe("image challenge dataset rotation", () => {
	it("draws a challenge from the rotation, not the default", async () => {
		const seen = new Set<string | number[]>();
		for (let i = 0; i < 40; i++) {
			holder.tasks?.imgCaptchaManager.getRandomCaptchasAndRequestHash.mockClear();
			seen.add((await issuedWith({})).datasetId);
		}
		expect([...seen].sort()).toEqual([ROTATION_A, ROTATION_B]);
	});

	it("serves the default when the rotation is empty", async () => {
		env.imageDatasetIds = [];
		expect((await issuedWith({})).datasetId).toBe(DEFAULT_DATASET);
	});

	it("lets the site key's own dataset win over the rotation", async () => {
		holder.tasks?.db.getClientRecord.mockResolvedValueOnce({
			settings: { datasetId: SITE_DATASET },
		});
		expect((await issuedWith({})).datasetId).toBe(SITE_DATASET);
	});

	it("lets a client-supplied dataset win over the rotation", async () => {
		expect((await issuedWith({ datasetId: SITE_DATASET })).datasetId).toBe(
			SITE_DATASET,
		);
	});

	it("passes the unlabelled dataset and keeps the graded count", async () => {
		const args = await issuedWith({});
		expect(args.unlabelledDatasetId).toBe(UNLABELLED_DATASET);
		expect(args.captchaConfig.solved.count).toBe(2);
		expect(args.captchaConfig.unsolved.count).toBe(1);
	});
});
