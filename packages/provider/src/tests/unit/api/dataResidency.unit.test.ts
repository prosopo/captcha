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

import type { HardcodedProvider } from "@prosopo/load-balancer";
import type { Logger } from "@prosopo/logger";
import type { DataResidency, IUserSettings } from "@prosopo/types";
import type { IUserDataSlim } from "@prosopo/types-database";
import type { NextFunction, Request, Response } from "express";
import { type Mock, beforeEach, describe, expect, it, vi } from "vitest";
import {
	dataResidencyMiddleware,
	pickHostInRegion,
	readProviderRegion,
	requiredRegionFor,
	servesRegion,
} from "../../../api/dataResidency.js";
import type { ClientRecordLookup } from "../../../api/redactUrlParametersMiddleware.js";

const { mockGetMaintenanceMode } = vi.hoisted(() => ({
	mockGetMaintenanceMode: vi.fn((): boolean => false),
}));

vi.mock("../../../api/admin/apiToggleMaintenanceModeEndpoint.js", () => ({
	getMaintenanceMode: mockGetMaintenanceMode,
}));

const SITE_KEY = "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY";

const recordRequiring = (
	dataResidency: DataResidency | undefined,
): Pick<IUserDataSlim, "settings"> => ({
	settings: { dataResidency } as IUserSettings,
});

const lookupReturning = (
	record: Pick<IUserDataSlim, "settings"> | undefined,
): Mock<ClientRecordLookup> => vi.fn<ClientRecordLookup>(async () => record);

interface MiddlewareRun {
	next: NextFunction;
	status: Mock;
	json: Mock;
}

const run = async (
	lookup: ClientRecordLookup,
	nodeRegion: string | undefined,
	headers: Record<string, string> = { "prosopo-site-key": SITE_KEY },
): Promise<MiddlewareRun> => {
	const json = vi.fn();
	const status = vi.fn();
	const res = { status, json } as unknown as Response;
	status.mockReturnValue(res);
	const req = {
		headers,
		logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
	} as unknown as Request & { logger: Logger };
	const next: NextFunction = vi.fn();
	await dataResidencyMiddleware(lookup, nodeRegion)(req, res, next);
	return { next, status, json };
};

describe("readProviderRegion", () => {
	it("reads the node's region", () => {
		expect(readProviderRegion({ PROSOPO_PROVIDER_REGION: "eu" })).toBe("eu");
	});

	it.each([[undefined], [""], ["  "]])(
		"puts a node with %j in no region",
		(value) => {
			expect(
				readProviderRegion({ PROSOPO_PROVIDER_REGION: value }),
			).toBeUndefined();
		},
	);
});

describe("servesRegion", () => {
	it("serves an unrestricted site anywhere, including a node in no region", () => {
		expect(servesRegion(undefined, undefined)).toBe(true);
		expect(servesRegion(undefined, "eu")).toBe(true);
	});

	it("serves a restricted site only from its own region", () => {
		expect(servesRegion("eu", "eu")).toBe(true);
		expect(servesRegion("eu", "us")).toBe(false);
		expect(servesRegion("eu", undefined)).toBe(false);
	});
});

describe("requiredRegionFor", () => {
	it("reads the region from the site's settings", async () => {
		await expect(
			requiredRegionFor(SITE_KEY, lookupReturning(recordRequiring("eu"))),
		).resolves.toBe("eu");
	});

	it("does not look up something that cannot be a site key", async () => {
		const lookup = lookupReturning(recordRequiring("eu"));
		await expect(requiredRegionFor("not-a-key", lookup)).resolves.toBe(
			undefined,
		);
		expect(lookup).not.toHaveBeenCalled();
	});

	it("treats an unreadable record as unrestricted", async () => {
		const lookup = vi.fn<ClientRecordLookup>(async () => {
			throw new Error("db down");
		});
		await expect(requiredRegionFor(SITE_KEY, lookup)).resolves.toBe(undefined);
	});
});

describe("pickHostInRegion", () => {
	const fleet: HardcodedProvider[] = [
		{ address: "5A", url: "https://a.example.com", datasetId: "", weight: 1 },
		{
			address: "5B",
			url: "https://ipv4.b.example.com",
			datasetId: "",
			weight: 1,
			region: "eu",
		},
	];

	it("picks only from nodes in the region, as a bare hostname", () => {
		expect(pickHostInRegion(fleet, "eu", () => 0)).toBe("b.example.com");
	});

	it("finds nothing when no node is in the region", () => {
		expect(pickHostInRegion(fleet.slice(0, 1), "eu")).toBeUndefined();
	});
});

describe("dataResidencyMiddleware", () => {
	beforeEach(() => {
		mockGetMaintenanceMode.mockReturnValue(false);
	});

	it("refuses a restricted site on a node outside its region", async () => {
		const { next, status, json } = await run(
			lookupReturning(recordRequiring("eu")),
			undefined,
		);
		expect(next).not.toHaveBeenCalled();
		expect(status).toHaveBeenCalledWith(403);
		expect(json).toHaveBeenCalledWith(
			expect.objectContaining({
				error: expect.objectContaining({ code: "FORBIDDEN" }),
			}),
		);
	});

	it("passes a restricted site on a node in its region", async () => {
		const { next, status } = await run(
			lookupReturning(recordRequiring("eu")),
			"eu",
		);
		expect(next).toHaveBeenCalledOnce();
		expect(status).not.toHaveBeenCalled();
	});

	it("passes an unrestricted site on any node", async () => {
		const { next } = await run(
			lookupReturning(recordRequiring(undefined)),
			undefined,
		);
		expect(next).toHaveBeenCalledOnce();
	});

	it("leaves a request without a site key to the checks that follow", async () => {
		const lookup = lookupReturning(recordRequiring("eu"));
		const { next } = await run(lookup, undefined, {});
		expect(next).toHaveBeenCalledOnce();
		expect(lookup).not.toHaveBeenCalled();
	});

	it("does nothing in maintenance mode", async () => {
		mockGetMaintenanceMode.mockReturnValue(true);
		const lookup = lookupReturning(recordRequiring("eu"));
		const { next } = await run(lookup, undefined);
		expect(next).toHaveBeenCalledOnce();
		expect(lookup).not.toHaveBeenCalled();
	});
});
