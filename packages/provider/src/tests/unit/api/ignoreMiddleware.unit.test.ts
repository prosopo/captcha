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

import { ApiPrefix, PublicApiPaths } from "@prosopo/types";
import type { NextFunction, Request, Response } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ignoreMiddleware } from "../../../api/ignoreMiddleware.js";

describe("ignoreMiddleware", () => {
	let mockReq: Request;
	let mockRes: Response;
	let mockNext: NextFunction;

	beforeEach(() => {
		vi.clearAllMocks();

		mockReq = {
			originalUrl: "",
		} as Request;

		mockRes = {
			statusCode: 200,
			send: vi.fn(),
		} as unknown as Response;

		mockNext = vi.fn() as NextFunction;
	});

	it("should return a middleware function", () => {
		const middleware = ignoreMiddleware();

		expect(middleware).toBeDefined();
		expect(typeof middleware).toBe("function");
	});

	it("should allow health check requests to pass through", () => {
		const middleware = ignoreMiddleware();

		mockReq.originalUrl = PublicApiPaths.Healthz;

		middleware(mockReq, mockRes, mockNext);

		expect(mockNext).toHaveBeenCalledWith();
		expect(mockNext).toHaveBeenCalledTimes(1);
		expect(mockRes.send).not.toHaveBeenCalled();
	});

	it("should allow health check requests with query parameters", () => {
		const middleware = ignoreMiddleware();

		mockReq.originalUrl = `${PublicApiPaths.Healthz}?param=value`;

		middleware(mockReq, mockRes, mockNext);

		expect(mockNext).toHaveBeenCalledWith();
		expect(mockRes.send).not.toHaveBeenCalled();
	});

	it("should allow a non-API path it was told to allow", () => {
		const middleware = ignoreMiddleware(new Set(["/siteverify"]));

		mockReq.originalUrl = "/siteverify?x=1";

		middleware(mockReq, mockRes, mockNext);

		expect(mockNext).toHaveBeenCalledWith();
		expect(mockRes.send).not.toHaveBeenCalled();
	});

	it("should still return 404 for other non-API paths when some are allowed", () => {
		const middleware = ignoreMiddleware(new Set(["/siteverify"]));

		mockReq.originalUrl = "/siteverify-not";

		middleware(mockReq, mockRes, mockNext);

		expect(mockRes.statusCode).toBe(404);
		expect(mockNext).not.toHaveBeenCalled();
	});

	it("should return 404 for non-API routes", () => {
		const middleware = ignoreMiddleware();

		mockReq.originalUrl = "/some-other-route";

		middleware(mockReq, mockRes, mockNext);

		expect(mockRes.statusCode).toBe(404);
		expect(mockRes.send).toHaveBeenCalledWith("Not Found");
		expect(mockNext).not.toHaveBeenCalled();
	});

	it("should return 404 for routes not starting with API prefix", () => {
		const middleware = ignoreMiddleware();

		mockReq.originalUrl = "/api-but-not-proper-prefix/something";

		middleware(mockReq, mockRes, mockNext);

		expect(mockRes.statusCode).toBe(404);
		expect(mockRes.send).toHaveBeenCalledWith("Not Found");
		expect(mockNext).not.toHaveBeenCalled();
	});

	it("should allow API routes to pass through", () => {
		const middleware = ignoreMiddleware();

		mockReq.originalUrl = `${ApiPrefix}/some-endpoint`;

		middleware(mockReq, mockRes, mockNext);

		expect(mockNext).toHaveBeenCalledWith();
		expect(mockRes.send).not.toHaveBeenCalled();
	});

	it("should allow API routes with query parameters", () => {
		const middleware = ignoreMiddleware();

		mockReq.originalUrl = `${ApiPrefix}/endpoint?param=value&another=123`;

		middleware(mockReq, mockRes, mockNext);

		expect(mockNext).toHaveBeenCalledWith();
		expect(mockRes.send).not.toHaveBeenCalled();
	});

	it("should allow API routes with complex paths", () => {
		const middleware = ignoreMiddleware();

		mockReq.originalUrl = `${ApiPrefix}/v1/captcha/challenge/image`;

		middleware(mockReq, mockRes, mockNext);

		expect(mockNext).toHaveBeenCalledWith();
		expect(mockRes.send).not.toHaveBeenCalled();
	});

	it("should handle root path requests", () => {
		const middleware = ignoreMiddleware();

		mockReq.originalUrl = "/";

		middleware(mockReq, mockRes, mockNext);

		expect(mockRes.statusCode).toBe(404);
		expect(mockRes.send).toHaveBeenCalledWith("Not Found");
		expect(mockNext).not.toHaveBeenCalled();
	});

	it("should handle empty path requests", () => {
		const middleware = ignoreMiddleware();

		mockReq.originalUrl = "";

		middleware(mockReq, mockRes, mockNext);

		expect(mockRes.statusCode).toBe(404);
		expect(mockRes.send).toHaveBeenCalledWith("Not Found");
		expect(mockNext).not.toHaveBeenCalled();
	});

	it("should handle undefined originalUrl", () => {
		const middleware = ignoreMiddleware();

		// biome-ignore lint/suspicious/noExplicitAny: tests
		(mockReq as any).originalUrl = undefined;

		expect(() => middleware(mockReq, mockRes, mockNext)).toThrow();
	});

	it("should be case sensitive for API prefix matching", () => {
		const middleware = ignoreMiddleware();

		mockReq.originalUrl = "/API/some-endpoint"; // uppercase API

		middleware(mockReq, mockRes, mockNext);

		expect(mockRes.statusCode).toBe(404);
		expect(mockRes.send).toHaveBeenCalledWith("Not Found");
		expect(mockNext).not.toHaveBeenCalled();
	});

	it("should return 404 when the API prefix is not a whole path segment", () => {
		const middleware = ignoreMiddleware();

		mockReq.originalUrl = `${ApiPrefix}endpoint`;

		middleware(mockReq, mockRes, mockNext);

		expect(mockRes.statusCode).toBe(404);
		expect(mockNext).not.toHaveBeenCalled();
	});

	it("should treat an upper-case API path as an API route, as Express routes it", () => {
		const middleware = ignoreMiddleware();

		mockReq.originalUrl = `${ApiPrefix.toUpperCase()}/PROVIDER/CLIENT/DETECTOR/ASSIGN`;

		middleware(mockReq, mockRes, mockNext);

		expect(mockNext).toHaveBeenCalledWith();
		expect(mockRes.send).not.toHaveBeenCalled();
	});

	it("should match the health route on the path, not the query string", () => {
		const middleware = ignoreMiddleware();

		mockReq.originalUrl = `/not-api?x=${PublicApiPaths.Healthz}`;

		middleware(mockReq, mockRes, mockNext);

		expect(mockRes.statusCode).toBe(404);
		expect(mockNext).not.toHaveBeenCalled();
	});

	it("should not let a path that merely contains the health route through", () => {
		const middleware = ignoreMiddleware();

		mockReq.originalUrl = `/other${PublicApiPaths.Healthz}`;

		middleware(mockReq, mockRes, mockNext);

		expect(mockRes.statusCode).toBe(404);
		expect(mockNext).not.toHaveBeenCalled();
	});

	it("should match the health route case-insensitively", () => {
		const middleware = ignoreMiddleware();

		mockReq.originalUrl = PublicApiPaths.Healthz.toUpperCase();

		middleware(mockReq, mockRes, mockNext);

		expect(mockNext).toHaveBeenCalledWith();
	});

	it("should match allowed paths case-insensitively", () => {
		const middleware = ignoreMiddleware(new Set(["/siteverify"]));

		mockReq.originalUrl = "/SiteVerify";

		middleware(mockReq, mockRes, mockNext);

		expect(mockNext).toHaveBeenCalledWith();
	});
});
