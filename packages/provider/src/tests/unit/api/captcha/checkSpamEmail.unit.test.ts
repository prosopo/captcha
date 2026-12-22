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
import { getPair } from "@prosopo/keyring";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockGetMaintenanceMode } = vi.hoisted(() => ({
	mockGetMaintenanceMode: vi.fn(() => true),
}));

vi.mock("../../../../api/admin/apiToggleMaintenanceModeEndpoint.js", () => ({
	getMaintenanceMode: mockGetMaintenanceMode,
}));

// The Tasks constructor calls env.getDb(); stub it out so the maintenance-mode
// happy path never touches a real database.
vi.mock("../../../../tasks/index.js", () => ({
	Tasks: vi.fn(),
}));

vi.mock("../../../../tasks/spam/checkSpamEmail.js", () => ({
	checkSpamEmail: vi.fn(),
}));

import checkSpamEmailHandler from "../../../../api/captcha/checkSpamEmail.js";

const buildReqRes = (body: unknown) => {
	const req = {
		body,
		path: "/checkSpamEmail",
		method: "POST",
		logger: {
			info: vi.fn(),
			warn: vi.fn(),
			error: vi.fn(),
			debug: vi.fn(),
		},
		i18n: { t: (s: string): string => s, exists: (): boolean => false },
	};
	const res = {
		json: vi.fn().mockReturnValue(undefined),
		status: vi.fn().mockReturnThis(),
	};
	return { req, res, next: vi.fn() };
};

describe("checkSpamEmail handler", () => {
	beforeEach(() => {
		mockGetMaintenanceMode.mockReturnValue(true);
	});

	it("returns a 400 PARSE_ERROR for a malformed request body", async () => {
		const handler = checkSpamEmailHandler({} as never);
		// Has neither `siteKey` nor `dapp`.
		const { req, res, next } = buildReqRes({ email: "user@example.com" });
		await handler(req as never, res as never, next);

		expect(res.json).not.toHaveBeenCalled();
		expect(next).toHaveBeenCalledTimes(1);
		const err = next.mock.calls[0]?.[0] as ProsopoError;
		expect(err).toBeInstanceOf(ProsopoError);
		expect(err.status).toBe(400);
		// Guard against regressing to the outer 500 catch.
		expect(err.status).not.toBe(500);
	});

	it("accepts a valid body and proceeds past parsing (maintenance short-circuit)", async () => {
		const handler = checkSpamEmailHandler({} as never);
		const { req, res, next } = buildReqRes({
			email: "user@example.com",
			dapp: "5CQ3QeyY82R8h8VWFKTic3FMB3WsbSJExZgbaUqfVJtAFPnb",
		});
		await handler(req as never, res as never, next);

		expect(next).not.toHaveBeenCalled();
		expect(res.json).toHaveBeenCalledTimes(1);
		expect(res.json.mock.calls[0]?.[0]).toMatchObject({ isSpam: false });
	});

	describe("site key field", () => {
		const SITE_SECRET = "//Alice";
		const siteKey: string = getPair(SITE_SECRET).address;

		it("reads the site key from `siteKey`", async () => {
			const handler = checkSpamEmailHandler({} as never);
			const { req, res, next } = buildReqRes({
				email: "user@example.com",
				siteKey,
				secret: SITE_SECRET,
			});
			await handler(req as never, res as never, next);

			expect(next).not.toHaveBeenCalled();
			expect(res.json.mock.calls[0]?.[0]).toMatchObject({ isSpam: false });
		});

		it("checks the secret against `siteKey`", async () => {
			const handler = checkSpamEmailHandler({} as never);
			const { req, res, next } = buildReqRes({
				email: "user@example.com",
				siteKey,
				secret: "//Charlie",
			});
			await handler(req as never, res as never, next);

			expect(res.json).not.toHaveBeenCalled();
			expect((next.mock.calls[0]?.[0] as ProsopoError).errorId).toBe(
				"SITE_KEY_INVALID:PROV-103",
			);
		});

		it("accepts `siteKey` and `dapp` together when they match", async () => {
			const handler = checkSpamEmailHandler({} as never);
			const { req, res, next } = buildReqRes({
				email: "user@example.com",
				siteKey,
				dapp: siteKey,
			});
			await handler(req as never, res as never, next);

			expect(next).not.toHaveBeenCalled();
			expect(res.json).toHaveBeenCalledTimes(1);
		});

		it("refuses `siteKey` and `dapp` that differ", async () => {
			const handler = checkSpamEmailHandler({} as never);
			const { req, res, next } = buildReqRes({
				email: "user@example.com",
				siteKey,
				dapp: "5CQ3QeyY82R8h8VWFKTic3FMB3WsbSJExZgbaUqfVJtAFPnb",
				secret: SITE_SECRET,
			});
			await handler(req as never, res as never, next);

			expect(res.json).not.toHaveBeenCalled();
			expect((next.mock.calls[0]?.[0] as ProsopoError).status).toBe(400);
		});
	});

	describe("secret key", () => {
		const SITE_SECRET = "//Alice";
		const siteKey: string = getPair(SITE_SECRET).address;

		it("refuses a secret that does not belong to the site key", async () => {
			const handler = checkSpamEmailHandler({} as never);
			const { req, res, next } = buildReqRes({
				email: "user@example.com",
				dapp: siteKey,
				secret: "//Charlie",
			});
			await handler(req as never, res as never, next);

			expect(res.json).not.toHaveBeenCalled();
			const err = next.mock.calls[0]?.[0] as ProsopoError;
			expect(err).toBeInstanceOf(ProsopoError);
			expect(err.errorId).toBe("SITE_KEY_INVALID:PROV-103");
		});

		it("refuses a secret that is not a key", async () => {
			const handler = checkSpamEmailHandler({} as never);
			const { req, res, next } = buildReqRes({
				email: "user@example.com",
				dapp: siteKey,
				secret: "not a secret",
			});
			await handler(req as never, res as never, next);

			expect(res.json).not.toHaveBeenCalled();
			expect((next.mock.calls[0]?.[0] as ProsopoError).errorId).toBe(
				"SITE_KEY_INVALID:PROV-103",
			);
		});

		it("answers when the secret belongs to the site key", async () => {
			const handler = checkSpamEmailHandler({} as never);
			const { req, res, next } = buildReqRes({
				email: "user@example.com",
				dapp: siteKey,
				secret: SITE_SECRET,
			});
			await handler(req as never, res as never, next);

			expect(next).not.toHaveBeenCalled();
			expect(res.json.mock.calls[0]?.[0]).toMatchObject({ isSpam: false });
			expect(req.logger.warn).not.toHaveBeenCalled();
		});

		it("still answers without a secret but logs the site key", async () => {
			const handler = checkSpamEmailHandler({} as never);
			const { req, res, next } = buildReqRes({
				email: "user@example.com",
				dapp: siteKey,
			});
			await handler(req as never, res as never, next);

			expect(next).not.toHaveBeenCalled();
			expect(res.json).toHaveBeenCalledTimes(1);
			const logged = (req.logger.warn.mock.calls[0]?.[0] as () => unknown)();
			expect(logged).toMatchObject({ data: { siteKey } });
		});
	});
});
