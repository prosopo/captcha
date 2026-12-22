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
import type { Logger } from "@prosopo/logger";
import type { IUserSettings } from "@prosopo/types";
import type { IUserDataSlim } from "@prosopo/types-database";
import type { NextFunction, Request, Response } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	type ClientRecordLookup,
	redactUrlParametersMiddleware,
} from "../../../api/redactUrlParametersMiddleware.js";

const { mockGetMaintenanceMode } = vi.hoisted(() => ({
	mockGetMaintenanceMode: vi.fn((): boolean => false),
}));

vi.mock("../../../api/admin/apiToggleMaintenanceModeEndpoint.js", () => ({
	getMaintenanceMode: mockGetMaintenanceMode,
}));

const SITE_KEY = "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY";
const REFERER = "https://example.com/account?accountId=123&page=2";

const recordWith = (
	redactedUrlParameters: string[] | undefined,
): Pick<IUserDataSlim, "settings"> => ({
	settings: { redactedUrlParameters } as IUserSettings,
});

const run = async (
	lookup: ClientRecordLookup,
	headers: Record<string, string>,
): Promise<{ req: Request; next: NextFunction; logger: Logger }> => {
	const logger = { warn: vi.fn() } as unknown as Logger;
	const req = { headers: { ...headers }, logger } as unknown as Request;
	const next: NextFunction = vi.fn();
	await redactUrlParametersMiddleware(lookup)(req, {} as Response, next);
	return { req, next, logger };
};

describe("redactUrlParametersMiddleware", () => {
	beforeEach(() => {
		mockGetMaintenanceMode.mockReturnValue(false);
	});

	it("empties the configured parameters in the referer", async () => {
		const lookup = vi.fn<ClientRecordLookup>(async () =>
			recordWith(["accountid"]),
		);
		const { req, next } = await run(lookup, {
			referer: REFERER,
			"prosopo-site-key": SITE_KEY,
		});
		expect(lookup).toHaveBeenCalledWith(SITE_KEY);
		expect(req.headers.referer).toBe(
			"https://example.com/account?accountId=&page=2",
		);
		expect(next).toHaveBeenCalledOnce();
	});

	it.each<[string, Pick<IUserDataSlim, "settings"> | undefined]>([
		["no names configured", recordWith(undefined)],
		["an empty list", recordWith([])],
		["no client record", undefined],
	])("leaves the referer alone with %s", async (_label, record) => {
		const lookup = vi.fn<ClientRecordLookup>(async () => record);
		const { req, next } = await run(lookup, {
			referer: REFERER,
			"prosopo-site-key": SITE_KEY,
		});
		expect(req.headers.referer).toBe(REFERER);
		expect(next).toHaveBeenCalledOnce();
	});

	it("skips the lookup when there is no referer", async () => {
		const lookup = vi.fn<ClientRecordLookup>(async () => recordWith(["a"]));
		const { next } = await run(lookup, { "prosopo-site-key": SITE_KEY });
		expect(lookup).not.toHaveBeenCalled();
		expect(next).toHaveBeenCalledOnce();
	});

	it("skips the lookup in maintenance mode", async () => {
		mockGetMaintenanceMode.mockReturnValue(true);
		const lookup = vi.fn<ClientRecordLookup>(async () => recordWith(["a"]));
		const { req, next } = await run(lookup, {
			referer: REFERER,
			"prosopo-site-key": SITE_KEY,
		});
		expect(lookup).not.toHaveBeenCalled();
		expect(req.headers.referer).toBe(REFERER);
		expect(next).toHaveBeenCalledOnce();
	});

	it("continues when the lookup fails", async () => {
		const lookup = vi.fn<ClientRecordLookup>(async () => {
			throw new Error("db down");
		});
		const { req, next, logger } = await run(lookup, {
			referer: REFERER,
			"prosopo-site-key": SITE_KEY,
		});
		expect(req.headers.referer).toBe(REFERER);
		expect(logger.warn).toHaveBeenCalledOnce();
		expect(next).toHaveBeenCalledOnce();
	});
});
