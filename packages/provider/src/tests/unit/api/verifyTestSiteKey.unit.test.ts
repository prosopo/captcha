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
	ALWAYS_FAIL_SITE_KEY,
	ALWAYS_PASS_SITE_KEY,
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
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("../../../api/admin/apiToggleMaintenanceModeEndpoint.js", () => ({
	getMaintenanceMode: (): boolean => false,
}));

import { prosopoVerifyRouter } from "../../../api/verify.js";

const TIMESTAMP = "1700000000000";

const keyring = new Keyring({ type: "sr25519", ss58Format: 42 });
let baseUrl = "";
let siteSignature = "";
let server: ReturnType<ReturnType<typeof express>["listen"]> | undefined;

const logger = getLogger("fatal", "verifyTestSiteKey.test");
const i18n = i18next.createInstance();

const testKeyToken = (dapp: string): ProcaptchaToken =>
	encodeProcaptchaOutput({
		dapp,
		user: keyring.addFromUri("//Bob").address,
		timestamp: TIMESTAMP,
		commitmentId: "0x01",
		challenge: "challenge",
		signature: { provider: {}, user: {} },
	});

beforeAll(async () => {
	await i18n.init({ lng: "en", resources: {} });
	siteSignature = u8aToHex(keyring.addFromUri("//Alice").sign(TIMESTAMP));

	const env: Pick<ProviderEnvironment, "keyring" | "logger"> = {
		keyring,
		logger,
	};
	const app = express();
	app.use(express.json());
	app.use((req: Request, _res: Response, next: NextFunction) => {
		req.i18n = i18n;
		req.logger = logger;
		next();
	});
	app.use(prosopoVerifyRouter(env as ProviderEnvironment));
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
	dapp: string,
	dappSignature: string,
): Promise<VerifyResult> => {
	const res = await fetch(`${baseUrl}${path}`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({ token: testKeyToken(dapp), dappSignature }),
	});
	return { status: res.status, body: await res.json() };
};

const routes: [string, ClientApiPaths][] = [
	["image", ClientApiPaths.VerifyImageCaptchaSolutionDapp],
	["pow", ClientApiPaths.VerifyPowCaptchaSolution],
	["puzzle", ClientApiPaths.VerifyPuzzleCaptchaSolution],
	["authenticated", ClientApiPaths.VerifyAuthenticatedSession],
];

describe("verify routes with reserved site keys", () => {
	for (const [name, path] of routes) {
		it(`${name}: always-pass key, no signature`, async () => {
			expect(await post(path, ALWAYS_PASS_SITE_KEY, "")).toEqual({
				status: 200,
				body: { status: "ok", verified: true, testKey: true },
			});
		});

		it(`${name}: always-fail key, no signature`, async () => {
			expect(await post(path, ALWAYS_FAIL_SITE_KEY, "")).toEqual({
				status: 200,
				body: { status: "ok", verified: false, testKey: true },
			});
		});

		it(`${name}: always-pass key, with signature`, async () => {
			expect(await post(path, ALWAYS_PASS_SITE_KEY, siteSignature)).toEqual({
				status: 200,
				body: { status: "ok", verified: false, testKey: true },
			});
		});
	}
});
