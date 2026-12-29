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
import { Keyring } from "@prosopo/keyring";
import { getLogger } from "@prosopo/logger";
import {
	ApiParams,
	ClientApiPaths,
	type ProcaptchaToken,
	encodeProcaptchaOutput,
} from "@prosopo/types";
import type { ProviderEnvironment } from "@prosopo/types-env";
import { u8aToHex } from "@prosopo/util";
import express, {
	type NextFunction,
	type Request,
	type Response,
} from "express";
import i18next from "i18next";
import {
	afterAll,
	beforeAll,
	beforeEach,
	describe,
	expect,
	it,
	vi,
} from "vitest";

const { mockGetMaintenanceMode } = vi.hoisted(() => ({
	mockGetMaintenanceMode: vi.fn((): boolean => true),
}));

vi.mock("../../../api/admin/apiToggleMaintenanceModeEndpoint.js", () => ({
	getMaintenanceMode: mockGetMaintenanceMode,
	isSiteKeyInMaintenanceMode: (): boolean => false,
}));

// The Tasks constructor calls `env.getDb()`, which throws while the DB is
// unavailable. Mocking it lets a miss of the maintenance short-circuit show up
// as a wrong response body rather than a constructor throw.
vi.mock("../../../tasks/tasks.js", () => ({
	Tasks: vi.fn().mockImplementation(function () {
		return { db: { getClientRecord: vi.fn() } };
	}),
}));

import { prosopoVerifyRouter } from "../../../api/verify.js";

const TIMESTAMP = "1700000000000";

const keyring = new Keyring({ type: "sr25519", ss58Format: 42 });
const site = keyring.addFromUri("//Alice");
const otherSite = keyring.addFromUri("//Charlie");
const user = keyring.addFromUri("//Bob");

const logger = getLogger("fatal", "verifyMaintenanceMode.test");
const i18n = i18next.createInstance();
let baseUrl = "";
let server: ReturnType<ReturnType<typeof express>["listen"]> | undefined;

const tokenFor = (dapp: string): ProcaptchaToken =>
	encodeProcaptchaOutput({
		dapp,
		user: user.address,
		timestamp: TIMESTAMP,
		commitmentId: "0x01",
		challenge: "challenge",
		signature: { provider: {}, user: {} },
	});

beforeAll(async () => {
	await i18n.init({ lng: "en", resources: {} });
	const env = {
		keyring,
		logger,
		getDb: () => {
			throw new Error("db not setup! Please call isReady() first");
		},
	} as unknown as ProviderEnvironment;
	const app = express();
	app.use(express.json());
	app.use((req: Request, _res: Response, next: NextFunction) => {
		req.i18n = i18n;
		req.logger = logger;
		next();
	});
	app.use(prosopoVerifyRouter(env));
	await new Promise<void>((resolve) => {
		server = app.listen(0, "127.0.0.1", () => resolve());
	});
	const address = server?.address() as AddressInfo;
	baseUrl = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
	await new Promise<void>((resolve) => server?.close(() => resolve()));
});

type VerifyResult = { status: number; body: Record<string, unknown> };

const post = async (
	path: ClientApiPaths,
	body: Record<string, unknown>,
): Promise<VerifyResult> => {
	const res = await fetch(`${baseUrl}${path}`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(body),
	});
	return {
		status: res.status,
		body: (await res.json()) as Record<string, unknown>,
	};
};

const signedBy = (
	signer: typeof site,
	dapp: string,
): Record<string, unknown> => ({
	token: tokenFor(dapp),
	dappSignature: u8aToHex(signer.sign(TIMESTAMP)),
});

describe("verify routes in maintenance mode", () => {
	beforeEach(() => {
		mockGetMaintenanceMode.mockReturnValue(true);
	});

	const routes: [string, ClientApiPaths][] = [
		["image", ClientApiPaths.VerifyImageCaptchaSolutionDapp],
		["pow", ClientApiPaths.VerifyPowCaptchaSolution],
		["puzzle", ClientApiPaths.VerifyPuzzleCaptchaSolution],
		["audio", ClientApiPaths.VerifyAudioCaptchaSolution],
		["iconOrder", ClientApiPaths.VerifyIconOrderCaptchaSolution],
		["authenticated", ClientApiPaths.VerifyAuthenticatedSession],
	];

	for (const [name, path] of routes) {
		it(`${name}: a site-signed request gets the same field set a real verify returns`, async () => {
			const { status, body } = await post(path, signedBy(site, site.address));

			expect(status).toBe(200);
			expect(body[ApiParams.verified]).toBe(true);
			// Not the bare "ok" the short-circuit used to send: integrations read
			// this field and a real verify never returns "ok" here.
			expect(body[ApiParams.status]).toBe("API.USER_VERIFIED");
			// Sent unconditionally — the tier gate needs a client record from the
			// DB, which is exactly what is unavailable in maintenance mode.
			expect(body[ApiParams.score]).toBe(0);
			// Failure-only field; maintenance mode always passes.
			expect(body).not.toHaveProperty(ApiParams.reason);
			// No commitment exists to reference.
			expect(body).not.toHaveProperty(ApiParams.commitmentId);
		});

		it(`${name}: a token not signed by its site key is refused`, async () => {
			const { status, body } = await post(
				path,
				signedBy(otherSite, site.address),
			);

			expect(status).toBe(400);
			expect(body[ApiParams.verified]).not.toBe(true);
		});

		it(`${name}: a request with no token is refused`, async () => {
			const { status, body } = await post(path, {});

			expect(status).toBe(400);
			expect(body[ApiParams.verified]).not.toBe(true);
		});
	}
});

describe("spam-email check route", () => {
	it("is served by the verify router, ahead of the block middleware", async () => {
		mockGetMaintenanceMode.mockReturnValue(true);

		const { body } = await post(ClientApiPaths.CheckSpamEmail, {
			email: "user@example.com",
			dapp: "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY",
			secret: "//Alice",
		});

		expect(body).toEqual({ isSpam: false, emailDomain: "example.com" });
	});
});
