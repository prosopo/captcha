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
import {
	ClientApiPaths,
	SiteverifyTimeoutAction,
	type VerificationResponse,
	timedOutVerificationResponse,
} from "@prosopo/types";
import type { ProviderEnvironment } from "@prosopo/types-env";
import { type Mock, beforeEach, describe, expect, it, vi } from "vitest";
import {
	SITEVERIFY_FORWARD_MARGIN_MS,
	type SiteverifyForwardBudget,
	forwardVerifyIfNotIssuer,
} from "../../../api/forwardVerify.js";

const SELF_ADDRESS = "5GrwvaEF5zXb26Fz9rcQpDWS57CtERHpNehXCPcNoHGKutQY";
const SELF_URL = "https://self.provider";
const OTHER_ADDRESS = "5EjTA28bKSbFPPyMbUjNtArxyqjwq38r1BapVmLZShaqEedV";
const OTHER_URL = "https://other.provider";

const PROVIDERS = [
	{ address: SELF_ADDRESS, url: SELF_URL, datasetId: "0x01", weight: 1 },
	{ address: OTHER_ADDRESS, url: OTHER_URL, datasetId: "0x02", weight: 1 },
];

// Mock the provider list lookup.
const getProviders = vi.fn();
vi.mock("@prosopo/load-balancer", () => ({
	getProviders: (...args: unknown[]) => getProviders(...args),
}));

// Mock the forwarding HTTP client.
const forwardVerify =
	vi.fn<
		(
			path: ClientApiPaths,
			body: object,
			user: string,
			signal?: AbortSignal,
		) => Promise<VerificationResponse>
	>();
vi.mock("@prosopo/api", () => ({
	ProviderApi: vi.fn().mockImplementation(function () {
		return { forwardVerify };
	}),
}));

const mockEnv = (host?: string): ProviderEnvironment =>
	({
		defaultEnvironment: "development",
		pair: { address: SELF_ADDRESS },
		config: { host },
	}) as unknown as ProviderEnvironment;

describe("forwardVerifyIfNotIssuer", () => {
	let logger: Logger;

	beforeEach(() => {
		vi.clearAllMocks();
		getProviders.mockResolvedValue(PROVIDERS);
		logger = {
			error: vi.fn(),
			info: vi.fn(),
			debug: vi.fn(),
			warn: vi.fn(),
		} as unknown as Logger;
	});

	it("returns null (verify locally) when the token has no providerUrl", async () => {
		const result = await forwardVerifyIfNotIssuer({
			env: mockEnv(),
			logger,
			path: ClientApiPaths.VerifyPowCaptchaSolution,
			providerUrl: undefined,
			dapp: "dapp",
			user: "user",
			body: {},
		});
		expect(result).toBeNull();
		expect(forwardVerify).not.toHaveBeenCalled();
	});

	it("returns null when this node is the issuing provider", async () => {
		const result = await forwardVerifyIfNotIssuer({
			env: mockEnv(),
			logger,
			path: ClientApiPaths.VerifyPowCaptchaSolution,
			providerUrl: SELF_URL,
			dapp: "dapp",
			user: "user",
			body: {},
		});
		expect(result).toBeNull();
		expect(forwardVerify).not.toHaveBeenCalled();
	});

	it("verifies a token this node minted without loading the provider list", async () => {
		getProviders.mockRejectedValue(new Error("list endpoint down"));

		for (const providerUrl of [
			SELF_URL,
			"https://ipv4.self.provider",
			"https://SELF.provider/",
		]) {
			const result = await forwardVerifyIfNotIssuer({
				env: mockEnv("self.provider"),
				logger,
				path: ClientApiPaths.VerifyPowCaptchaSolution,
				providerUrl,
				dapp: "dapp",
				user: "user",
				body: {},
			});
			expect(result).toBeNull();
		}

		expect(getProviders).not.toHaveBeenCalled();
		expect(forwardVerify).not.toHaveBeenCalled();
		expect(logger.warn).not.toHaveBeenCalled();
	});

	it("still forwards another provider's token when this node's host is known", async () => {
		const response = { status: "ok", verified: true };
		forwardVerify.mockResolvedValue(response);

		const result = await forwardVerifyIfNotIssuer({
			env: mockEnv("self.provider"),
			logger,
			path: ClientApiPaths.VerifyPowCaptchaSolution,
			providerUrl: OTHER_URL,
			dapp: "dapp",
			user: "user",
			body: {},
		});

		expect(result).toBe(response);
		expect(getProviders).toHaveBeenCalledTimes(1);
	});

	it("returns null when the providerUrl is not a known provider (SSRF guard)", async () => {
		const result = await forwardVerifyIfNotIssuer({
			env: mockEnv(),
			logger,
			path: ClientApiPaths.VerifyPowCaptchaSolution,
			providerUrl: "https://evil.example",
			dapp: "dapp",
			user: "user",
			body: {},
		});
		expect(result).toBeNull();
		expect(forwardVerify).not.toHaveBeenCalled();
	});

	it("returns null (verify locally) when the provider list fails to load", async () => {
		getProviders.mockRejectedValue(new Error("network error"));

		const result = await forwardVerifyIfNotIssuer({
			env: mockEnv(),
			logger,
			path: ClientApiPaths.VerifyPowCaptchaSolution,
			providerUrl: OTHER_URL,
			dapp: "dapp",
			user: "user",
			body: {},
		});

		expect(result).toBeNull();
		expect(forwardVerify).not.toHaveBeenCalled();
		expect(logger.warn).toHaveBeenCalled();
	});

	it("forwards to the issuing provider and returns its response", async () => {
		const response = { status: "ok", verified: true };
		forwardVerify.mockResolvedValue(response);
		const body = { token: "0xabc", dappSignature: "0xsig" };

		const result = await forwardVerifyIfNotIssuer({
			env: mockEnv(),
			logger,
			path: ClientApiPaths.VerifyPowCaptchaSolution,
			providerUrl: OTHER_URL,
			dapp: "dapp",
			user: "user",
			body,
		});

		expect(result).toBe(response);
		expect(forwardVerify).toHaveBeenCalledWith(
			ClientApiPaths.VerifyPowCaptchaSolution,
			body,
			"user",
		);
	});

	it("matches a single-stack (ipv4./ipv6.-labelled) issuer url to its dual-stack provider entry", async () => {
		const response = { status: "ok", verified: true };
		forwardVerify.mockResolvedValue(response);

		// Token minted with the single-stack hostname; provider list only holds
		// the canonical dual-stack `OTHER_URL`. Normalisation should still match.
		const result = await forwardVerifyIfNotIssuer({
			env: mockEnv(),
			logger,
			path: ClientApiPaths.VerifyPowCaptchaSolution,
			providerUrl: "https://ipv4.other.provider",
			dapp: "dapp",
			user: "user",
			body: {},
		});

		expect(result).toBe(response);
		expect(forwardVerify).toHaveBeenCalledTimes(1);
	});

	it("treats a single-stack url for this node as self (verifies locally, no forward)", async () => {
		const result = await forwardVerifyIfNotIssuer({
			env: mockEnv(),
			logger,
			path: ClientApiPaths.VerifyPowCaptchaSolution,
			providerUrl: "https://ipv6.self.provider",
			dapp: "dapp",
			user: "user",
			body: {},
		});

		expect(result).toBeNull();
		expect(forwardVerify).not.toHaveBeenCalled();
	});

	it("does not forward an already-forwarded request (loop breaker, independent of env.pair)", async () => {
		// env.pair is absent, so the address-based self-check can't fire. The
		// alreadyForwarded marker must still stop a second forward hop even when
		// the token points at another known provider.
		const result = await forwardVerifyIfNotIssuer({
			env: {
				defaultEnvironment: "development",
			} as unknown as ProviderEnvironment,
			logger,
			path: ClientApiPaths.VerifyPowCaptchaSolution,
			providerUrl: OTHER_URL,
			dapp: "dapp",
			user: "user",
			body: {},
			alreadyForwarded: true,
		});

		expect(result).toBeNull();
		expect(forwardVerify).not.toHaveBeenCalled();
	});

	describe("inside a siteverify budget", () => {
		const budget = (
			msLeft: number,
		): SiteverifyForwardBudget & { markForwarding: Mock<() => void> } => ({
			deadlineAt: Date.now() + msLeft,
			markForwarding: vi.fn<() => void>(),
		});

		const forward = (
			siteverifyBudget: SiteverifyForwardBudget,
		): Promise<VerificationResponse | null> =>
			forwardVerifyIfNotIssuer({
				env: mockEnv(),
				logger,
				path: ClientApiPaths.VerifyPowCaptchaSolution,
				providerUrl: OTHER_URL,
				dapp: "dapp",
				user: "user",
				body: {},
				siteverifyBudget,
			});

		it("marks the request as forwarded and hands the forward a signal", async () => {
			const response: VerificationResponse = { status: "ok", verified: true };
			forwardVerify.mockResolvedValue(response);
			const siteverifyBudget = budget(5_000);

			expect(await forward(siteverifyBudget)).toBe(response);
			expect(siteverifyBudget.markForwarding).toHaveBeenCalledOnce();
			const signal = forwardVerify.mock.calls[0]?.[3];
			expect(signal).toBeInstanceOf(AbortSignal);
			expect(signal?.aborted).toBe(false);
		});

		it("answers not verified when the issuer does not answer before the deadline", async () => {
			forwardVerify.mockImplementation(
				(_path, _body, _user, signal) =>
					new Promise<VerificationResponse>((_resolve, reject) => {
						signal?.addEventListener("abort", () =>
							reject(new Error("aborted")),
						);
					}),
			);
			const startedAt = Date.now();

			const result = await forward(budget(SITEVERIFY_FORWARD_MARGIN_MS + 100));

			expect(result).toEqual(
				timedOutVerificationResponse(SiteverifyTimeoutAction.Reject),
			);
			expect(Date.now() - startedAt).toBeLessThan(
				SITEVERIFY_FORWARD_MARGIN_MS + 100,
			);
		});

		it("still surfaces a forward that failed for another reason", async () => {
			forwardVerify.mockRejectedValue(new Error("connection refused"));

			await expect(forward(budget(5_000))).rejects.toThrow(
				"connection refused",
			);
		});
	});
});
