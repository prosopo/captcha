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

import { widgetLanguageHeaders } from "@prosopo/locale";
import type { BehavioralDataSource } from "@prosopo/procaptcha-common";
import { beforeEach, describe, expect, it, vi } from "vitest";

// `vi.mock` is hoisted; share state via `vi.hoisted` so the factories can
// reference the same spies the tests assert against.
const mocks = vi.hoisted(() => ({
	getFrictionlessCaptcha: vi.fn(),
	getProcaptchaRandomActiveProvider: vi.fn(),
	assignDetectorBundle: vi.fn(),
	detect: vi.fn(),
}));

vi.mock("@prosopo/api", () => ({
	// customDetectBot does `new ProviderApi(...)`, so the implementation has to
	// be constructible. vitest 3 tolerated an arrow function here; under vitest 4
	// it throws "is not a constructor" — arrows have no [[Construct]] slot.
	ProviderApi: vi.fn(function () {
		return {
			getFrictionlessCaptcha: mocks.getFrictionlessCaptcha,
			assignDetectorBundle: mocks.assignDetectorBundle,
		};
	}),
}));

vi.mock("@prosopo/procaptcha-common", () => ({
	PAGE_BEHAVIOUR_LIMITS: { mouse: 1000, touch: 500, press: 200, scroll: 500 },
	getPageBehaviour: vi.fn(() => undefined),
	mergeBehaviourPoints: vi.fn(
		<T>(early: readonly T[], tracked: readonly T[]): T[] => [
			...early,
			...tracked,
		],
	),
	stopPageBehaviourCapture: vi.fn(),
	encryptBehavioralDataForSubmit: vi.fn(
		async (_source?: BehavioralDataSource): Promise<string | undefined> =>
			undefined,
	),
	widgetRequestHeaders: (
		siteLanguage: string | undefined,
	): Record<string, string> => widgetLanguageHeaders(siteLanguage),
	ExtensionLoader: vi.fn(async () => {
		return class FakeExtension {
			getAccount() {
				return Promise.resolve({
					account: { address: "5FakeUserAccountAddress" },
				});
			}
		};
	}),
	getProcaptchaRandomActiveProvider: mocks.getProcaptchaRandomActiveProvider,
	pickIpMode: vi.fn(() => undefined),
	pickRegion: vi.fn(() => undefined),
	// Nothing here runs Protect, so the real function would return the site's
	// own value unchanged.
	resolveClientSessionId: vi.fn(
		(clientSessionId?: string): string | undefined => clientSessionId,
	),
}));

vi.mock("../detectorLoader.js", () => ({
	DetectorLoaderFromScript: vi.fn(async () => mocks.detect),
}));

import customDetectBot from "../customDetectBot.js";

const baseConfig = {
	account: { address: "5FakeSiteKey" },
	defaultEnvironment: "production" as const,
	web2: true,
	mode: "frictionless" as const,
} as unknown as Parameters<typeof customDetectBot>[0];

const makeDetectionResult = (
	getSimdReadings?: (timeoutMs: number) => Promise<string | undefined>,
) => ({
	token: "TOKEN",
	encryptHeadHash: "HASH",
	userAccount: { account: { address: "5FakeUserAccountAddress" } },
	getSimdReadings,
	mouseTracker: undefined,
	touchTracker: undefined,
	clickTracker: undefined,
});

const captchaResponse = {
	captchaType: "pow",
	sessionId: "SID",
	status: "ok",
};

beforeEach(() => {
	mocks.getFrictionlessCaptcha.mockReset();
	mocks.getProcaptchaRandomActiveProvider.mockReset();
	mocks.assignDetectorBundle.mockReset();
	mocks.detect.mockReset();
	mocks.getProcaptchaRandomActiveProvider.mockResolvedValue({
		providerAccount: "dns-routed",
		provider: { url: "https://provider.test" },
	});
	// Provider serves a per-session detector bundle (the only detector source).
	mocks.assignDetectorBundle.mockResolvedValue({
		useProviderBundle: true,
		detectorSessionId: "det-1",
		detectorScript: "SELF_CONTAINED_ESM",
		status: "ok",
	});
	mocks.getFrictionlessCaptcha.mockResolvedValue(captchaResponse);
});

describe("customDetectBot SIMD deferral", () => {
	it("passes simdReadings as undefined to the frictionless POST even when getSimdReadings would return a value", async () => {
		const getSimdReadings = vi.fn().mockResolvedValue("ENCODED_SIMD");
		mocks.detect.mockResolvedValue(makeDetectionResult(getSimdReadings));

		await customDetectBot(baseConfig, undefined, () => undefined);

		expect(mocks.getFrictionlessCaptcha).toHaveBeenCalledTimes(1);
		const args = mocks.getFrictionlessCaptcha.mock.calls[0];
		// args: token, headHash, dappAccount, userAccount, mode, simdReadings, currentUrl, iframeUrl
		expect(args?.[5]).toBeUndefined();
	});

	it("fires getSimdReadings after the frictionless POST is initiated (fire-and-forget)", async () => {
		const callOrder: string[] = [];
		mocks.getFrictionlessCaptcha.mockImplementation(() => {
			callOrder.push("captcha-call");
			return Promise.resolve(captchaResponse);
		});
		const getSimdReadings = vi.fn().mockImplementation(() => {
			callOrder.push("simd-call");
			return Promise.resolve("ENCODED_SIMD");
		});
		mocks.detect.mockResolvedValue(makeDetectionResult(getSimdReadings));

		await customDetectBot(baseConfig, undefined, () => undefined);

		expect(getSimdReadings).toHaveBeenCalledTimes(1);
		// SIMD trigger must come AFTER the frictionless POST is initiated.
		expect(callOrder.indexOf("captcha-call")).toBeLessThan(
			callOrder.indexOf("simd-call"),
		);
	});

	it("does not block the frictionless POST on a slow getSimdReadings", async () => {
		let simdResolve!: (v: string) => void;
		const simdPromise = new Promise<string>((resolve) => {
			simdResolve = resolve;
		});
		const getSimdReadings = vi.fn().mockReturnValue(simdPromise);
		mocks.detect.mockResolvedValue(makeDetectionResult(getSimdReadings));

		// If the POST awaited getSimdReadings, this would hang forever.
		const result = await customDetectBot(
			baseConfig,
			undefined,
			() => undefined,
		);

		expect(result.sessionId).toBe("SID");
		// Resolve afterwards so the unhandled promise doesn't leak.
		simdResolve("ENCODED_SIMD");
	});

	it("skips the SIMD trigger when the detector doesn't expose getSimdReadings", async () => {
		mocks.detect.mockResolvedValue(makeDetectionResult(undefined));

		const result = await customDetectBot(
			baseConfig,
			undefined,
			() => undefined,
		);

		expect(result.sessionId).toBe("SID");
		expect(mocks.getFrictionlessCaptcha).toHaveBeenCalledTimes(1);
	});
});
