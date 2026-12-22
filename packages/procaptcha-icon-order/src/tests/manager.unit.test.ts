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

import type { pickIpMode } from "@prosopo/procaptcha-common";
import {
	ApiParams,
	BUNDLE_VERSION_HEADER,
	CaptchaType,
	type ChallengeMarkInput,
	type ClientMetaData,
	type EnvironmentTypes,
	type FrictionlessState,
	type GetIconOrderCaptchaResponse,
	type IconClick,
	type IconOrderCaptchaSolutionResponse,
	type IconOrderEvent,
	type PackedBehavioralData,
	type ProcaptchaCallbacks,
	type ProcaptchaClientConfigInput,
	type ProcaptchaEscalationHandler,
	type ProcaptchaState,
	type ProviderRegion,
	type ProviderSelectRetryContext,
	type RandomProvider,
	decodeProcaptchaOutput,
} from "@prosopo/types";
import { extractData } from "@prosopo/util";
import {
	type Mock,
	afterEach,
	beforeEach,
	describe,
	expect,
	test,
	vi,
} from "vitest";
import { type IconOrderSubmitOutcome, Manager } from "../services/Manager.js";
import {
	OTHER_PROVIDER_URL,
	PROVIDER_URL,
	SITE_KEY,
	USER_ADDRESS,
	account,
	accountWithoutExtension,
	callbacks,
	challengeResponse,
	clicks,
	collector,
	config,
	frictionless,
	iconOrderEvents,
	randomProvider,
	signRawMock,
	solutionResponse,
	state,
	timerHandle,
} from "./managerHarness.js";

type IpMode = ReturnType<typeof pickIpMode>;

/**
 * The manager is a closure over its imports, so the module boundary is the
 * seam: each mock keeps the real exports and swaps only what the manager calls.
 */
const mocks = vi.hoisted(() => {
	const providerApiConstructions: { url: string; siteKey: string }[] = [];
	const providerApiHeaders: (Readonly<Record<string, string>> | undefined)[] =
		[];
	const getIconOrderCaptchaChallenge =
		vi.fn<
			(
				user: string,
				dapp: string,
				sessionId?: string,
				simdReadings?: string,
			) => Promise<GetIconOrderCaptchaResponse>
		>();
	const submitIconOrderCaptchaSolution =
		vi.fn<
			(
				challenge: GetIconOrderCaptchaResponse,
				userAccount: string,
				dappAccount: string,
				clicks: IconClick[],
				iconOrderEvents: IconOrderEvent[],
				userTimestampSignature: string,
				behavioralData?: string,
				salt?: string,
				simdReadings?: string,
				clientMetaData?: ClientMetaData,
			) => Promise<IconOrderCaptchaSolutionResponse>
		>();

	class ProviderApiMock {
		public getIconOrderCaptchaChallenge = getIconOrderCaptchaChallenge;
		public submitIconOrderCaptchaSolution = submitIconOrderCaptchaSolution;
		constructor(
			url: string,
			siteKey: string,
			_timeoutMs?: number,
			defaultHeaders?: Readonly<Record<string, string>>,
		) {
			providerApiConstructions.push({ url, siteKey });
			providerApiHeaders.push(defaultHeaders);
		}
	}

	const getAccount = vi.fn<() => Promise<unknown>>();
	class ExtensionMock {
		public getAccount = getAccount;
	}
	const extensionLoader = vi.fn<(web2: boolean) => Promise<unknown>>();
	const getProcaptchaRandomActiveProvider =
		vi.fn<
			(
				defaultEnvironment: EnvironmentTypes,
				ipMode?: IpMode,
				retryContext?: ProviderSelectRetryContext,
				region?: ProviderRegion,
			) => Promise<RandomProvider>
		>();
	const getSimdReadingsForSubmit =
		vi.fn<(frictionlessState?: FrictionlessState) => Promise<string>>();
	const sleep = vi.fn<(ms: number) => Promise<void>>();

	return {
		providerApiConstructions,
		providerApiHeaders,
		getIconOrderCaptchaChallenge,
		submitIconOrderCaptchaSolution,
		ProviderApiMock,
		getAccount,
		ExtensionMock,
		extensionLoader,
		getProcaptchaRandomActiveProvider,
		getSimdReadingsForSubmit,
		sleep,
	};
});

vi.mock("@prosopo/api", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@prosopo/api")>();
	return { ...actual, ProviderApi: mocks.ProviderApiMock };
});

vi.mock("@prosopo/procaptcha-common", async (importOriginal) => {
	const actual =
		await importOriginal<typeof import("@prosopo/procaptcha-common")>();
	return {
		...actual,
		ExtensionLoader: mocks.extensionLoader,
		getProcaptchaRandomActiveProvider: mocks.getProcaptchaRandomActiveProvider,
		getSimdReadingsForSubmit: mocks.getSimdReadingsForSubmit,
		// The real retry minus its backoff, which procaptcha-common covers.
		providerRetry: (
			currentFn: () => Promise<void>,
			retryFn: () => Promise<void>,
			stateReset: () => void,
			attemptCount: number,
			retryMax: number,
		) =>
			actual.providerRetry(
				currentFn,
				retryFn,
				stateReset,
				attemptCount,
				retryMax,
				0,
			),
	};
});

vi.mock("@prosopo/util", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@prosopo/util")>();
	return { ...actual, sleep: mocks.sleep };
});

interface Harness {
	manager: ReturnType<typeof Manager>;
	state: ProcaptchaState;
	updates: Partial<ProcaptchaState>[];
	events: {
		onHuman: Mock<(token: string) => void>;
		onFailed: Mock<() => void>;
		onExpired: Mock<() => void>;
		onReset: Mock<() => void>;
		onOpen: Mock<() => void>;
	};
	restart: Mock<() => void>;
}

interface HarnessOptions {
	configInput?: ProcaptchaClientConfigInput;
	initialState?: Partial<ProcaptchaState>;
	frictionlessState?: FrictionlessState;
	withFrictionless?: boolean;
	honeypot?: () => string | undefined;
	onEscalate?: ProcaptchaEscalationHandler;
}

const build = (options: HarnessOptions = {}): Harness => {
	const currentState = state(options.initialState);
	const updates: Partial<ProcaptchaState>[] = [];
	const events = {
		onHuman: vi.fn<(token: string) => void>(),
		onFailed: vi.fn<() => void>(),
		onExpired: vi.fn<() => void>(),
		onReset: vi.fn<() => void>(),
		onOpen: vi.fn<() => void>(),
	};
	const restart = vi.fn<() => void>();
	const callbackInput: ProcaptchaCallbacks = callbacks(events);
	const frictionlessState =
		options.frictionlessState ??
		(options.withFrictionless === false
			? undefined
			: frictionless({ restart }));
	const manager = Manager(
		options.configInput ?? config(),
		currentState,
		(next: Partial<ProcaptchaState>) => {
			updates.push({ ...next });
		},
		callbackInput,
		frictionlessState,
		options.honeypot,
		options.onEscalate,
	);
	return { manager, state: currentState, updates, events, restart };
};

const lastUpdate = <K extends keyof ProcaptchaState>(
	harness: Harness,
	key: K,
): ProcaptchaState[K] | undefined => {
	const withKey = harness.updates.filter((update) => key in update);
	return withKey.length === 0 ? undefined : withKey[withKey.length - 1]?.[key];
};

const submitArgs = (
	callIndex = 0,
): Parameters<typeof mocks.submitIconOrderCaptchaSolution> => {
	const call = mocks.submitIconOrderCaptchaSolution.mock.calls[callIndex];
	if (!call) throw new Error("expected a solution to have been submitted");
	return call;
};

const solve = async (harness: Harness): Promise<IconOrderSubmitOutcome> => {
	await harness.manager.start(11, 22);
	return harness.manager.submitSolution(clicks(), iconOrderEvents());
};

const signRaw = signRawMock;

beforeEach(() => {
	vi.clearAllMocks();
	mocks.providerApiConstructions.length = 0;
	mocks.providerApiHeaders.length = 0;
	signRaw.mockResolvedValue({ id: 1, signature: "0xuser-signature" });
	mocks.getAccount.mockResolvedValue(account(signRaw));
	mocks.extensionLoader.mockResolvedValue(mocks.ExtensionMock);
	mocks.getProcaptchaRandomActiveProvider.mockResolvedValue(randomProvider());
	mocks.getIconOrderCaptchaChallenge.mockResolvedValue(challengeResponse());
	mocks.submitIconOrderCaptchaSolution.mockResolvedValue(solutionResponse());
	mocks.getSimdReadingsForSubmit.mockResolvedValue("simd-readings");
	mocks.sleep.mockResolvedValue(undefined);
	// providerRetry logs every failure it swallows, which would bury real ones.
	vi.spyOn(console, "error").mockImplementation(() => undefined);
	vi.spyOn(console, "log").mockImplementation(() => undefined);
});

afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
});

describe("start: the cases it refuses to run", () => {
	test("a solve already in flight is left alone", async () => {
		const harness = build({ initialState: { loading: true } });
		await harness.manager.start();
		expect(mocks.getIconOrderCaptchaChallenge).not.toHaveBeenCalled();
		expect(harness.updates).toHaveLength(0);
	});

	test("a user already proven human is not asked again", async () => {
		const harness = build({ initialState: { isHuman: true } });
		await harness.manager.start();
		expect(mocks.getIconOrderCaptchaChallenge).not.toHaveBeenCalled();
		expect(harness.events.onHuman).not.toHaveBeenCalled();
	});

	test("a refused start still resolves, with no challenge to hand back", async () => {
		const harness = build({ initialState: { isHuman: true } });
		await expect(harness.manager.start()).resolves.toBeUndefined();
	});
});

describe("start: getting to a challenge", () => {
	// Host pages poll execute() until open-callback fires, as they do for the
	// image captcha; without it they never stop asking for a new challenge.
	test("tells the host page the challenge is opening", async () => {
		const harness = build();
		await harness.manager.start();
		expect(harness.events.onOpen).toHaveBeenCalledTimes(1);
	});

	test("resets the widget first, so a stale challenge cannot linger", async () => {
		const harness = build({ initialState: { index: 3, showModal: true } });
		await harness.manager.start();
		const resetAt = harness.updates.findIndex(
			(update) => "showModal" in update,
		);
		expect(harness.updates[resetAt]).toMatchObject({
			showModal: false,
			loading: false,
			index: 0,
			isHuman: false,
		});
		expect(harness.events.onReset).toHaveBeenCalled();
	});

	test("counts the attempt, so provider selection can rotate on a retry", async () => {
		const harness = build({ initialState: { attemptCount: 2 } });
		await harness.manager.start();
		expect(lastUpdate(harness, "attemptCount")).toBe(3);
	});

	test("sends the site's language to the provider", async () => {
		vi.stubGlobal("navigator", { languages: ["de"] });
		const harness = build({ configInput: config({ language: "tr" }) });
		await harness.manager.start();
		vi.unstubAllGlobals();
		expect(mocks.providerApiHeaders).toEqual([
			{ "Prosopo-Lang": "tr", [BUNDLE_VERSION_HEADER]: expect.any(String) },
		]);
	});

	test("sends the browser's languages when the site set none", async () => {
		vi.stubGlobal("navigator", { languages: ["tr-TR", "en"] });
		const harness = build();
		await harness.manager.start();
		vi.unstubAllGlobals();
		expect(mocks.providerApiHeaders).toEqual([
			{
				"Prosopo-Lang": "tr-TR,en",
				[BUNDLE_VERSION_HEADER]: expect.any(String),
			},
		]);
	});

	test("asks the provider named by the frictionless state, when there is one", async () => {
		const harness = build();
		await harness.manager.start();
		expect(mocks.getProcaptchaRandomActiveProvider).not.toHaveBeenCalled();
		expect(mocks.providerApiConstructions).toEqual([
			{ url: PROVIDER_URL, siteKey: SITE_KEY },
		]);
	});

	test("picks a provider itself when the frictionless state has none", async () => {
		const harness = build({
			frictionlessState: frictionless({ provider: undefined }),
		});
		await harness.manager.start();
		expect(mocks.getProcaptchaRandomActiveProvider).toHaveBeenCalledWith(
			"production",
			undefined,
			{ attempt: 1, excludeUrl: undefined },
			undefined,
		);
	});

	test("passes the region through to selection", async () => {
		const harness = build({
			frictionlessState: frictionless({ provider: undefined }),
			configInput: config({ region: "eu" }),
		});
		await harness.manager.start();
		expect(mocks.getProcaptchaRandomActiveProvider).toHaveBeenCalledWith(
			"production",
			undefined,
			expect.anything(),
			"eu",
		);
	});

	test("excludes the provider that just failed from the next pick", async () => {
		const harness = build({
			frictionlessState: frictionless({ provider: undefined }),
		});
		await harness.manager.start();
		await harness.manager.start();
		expect(mocks.getProcaptchaRandomActiveProvider).toHaveBeenLastCalledWith(
			"production",
			undefined,
			expect.objectContaining({ excludeUrl: PROVIDER_URL }),
			undefined,
		);
	});

	test("loads an extension account when there is no frictionless state", async () => {
		const harness = build({ withFrictionless: false });
		await harness.manager.start();
		expect(mocks.extensionLoader).toHaveBeenCalled();
		expect(lastUpdate(harness, "account")).toEqual({
			account: { address: USER_ADDRESS },
		});
	});

	test("records the site key it was configured with as the dapp account", async () => {
		const harness = build();
		await harness.manager.start();
		expect(lastUpdate(harness, "dappAccount")).toBe(SITE_KEY);
	});

	test("passes the session id and prefetched SIMD readings to the challenge call", async () => {
		const getSimdReadings =
			vi.fn<(timeoutMs?: number) => Promise<string | undefined>>();
		getSimdReadings.mockResolvedValue("prefetched");
		const harness = build({
			frictionlessState: frictionless({
				sessionId: "session-1",
				getSimdReadings,
			}),
		});
		await harness.manager.start();
		expect(mocks.getIconOrderCaptchaChallenge).toHaveBeenCalledWith(
			USER_ADDRESS,
			SITE_KEY,
			"session-1",
			"prefetched",
		);
		expect(getSimdReadings).toHaveBeenCalledWith(0);
	});

	test("omits SIMD readings when the frictionless state cannot supply them", async () => {
		const harness = build();
		await harness.manager.start();
		expect(mocks.getIconOrderCaptchaChallenge).toHaveBeenCalledWith(
			USER_ADDRESS,
			SITE_KEY,
			undefined,
			undefined,
		);
	});

	test("hands the challenge back and drops the loading flag", async () => {
		const harness = build();
		await expect(harness.manager.start()).resolves.toEqual(challengeResponse());
		expect(lastUpdate(harness, "loading")).toBe(false);
	});
});

describe("start: a session that has already bought a challenge", () => {
	test("short-circuits instead of re-requesting on the spent id", async () => {
		const harness = build({
			frictionlessState: frictionless({ sessionId: "session-1" }),
		});
		await harness.manager.start();
		await harness.manager.start();
		expect(mocks.getIconOrderCaptchaChallenge).toHaveBeenCalledTimes(1);
		expect(lastUpdate(harness, "error")).toMatchObject({
			code: "NO_SESSION_FOUND",
			errorId: "NO_SESSION_FOUND:ICON-6",
			message: "No session found",
		});
		expect(lastUpdate(harness, "loading")).toBe(false);
	});

	// A throw may mean the request never landed, so the id may still be live.
	test("still fails over to another provider when the request throws", async () => {
		mocks.getIconOrderCaptchaChallenge
			.mockRejectedValueOnce(new Error("transport"))
			.mockResolvedValue(challengeResponse());
		const harness = build({
			frictionlessState: frictionless({ sessionId: "session-1" }),
		});
		await harness.manager.start();
		expect(mocks.getIconOrderCaptchaChallenge).toHaveBeenCalledTimes(2);
		expect(lastUpdate(harness, "error")).toBeUndefined();
	});

	// A 4xx means the provider saw the id, so it is gone even though no
	// challenge came back.
	test("counts the id as spent when the provider answers with an error", async () => {
		mocks.getIconOrderCaptchaChallenge.mockResolvedValue({
			...challengeResponse(),
			error: {
				code: "INVALID_REQUEST",
				errorId: "INVALID_REQUEST:PROV-1",
				status: 400,
				message: "nope",
			},
		});
		const harness = build({
			frictionlessState: frictionless({ sessionId: "session-1" }),
		});
		await harness.manager.start();
		mocks.getIconOrderCaptchaChallenge.mockClear();
		await harness.manager.start();
		expect(mocks.getIconOrderCaptchaChallenge).not.toHaveBeenCalled();
	});

	test("leaves a sessionless manager free to ask again", async () => {
		const harness = build({ withFrictionless: false });
		await harness.manager.start();
		await harness.manager.start();
		expect(mocks.getIconOrderCaptchaChallenge).toHaveBeenCalledTimes(2);
	});
});

describe("start: when the provider will not issue a challenge", () => {
	test("surfaces the provider's error to the widget", async () => {
		mocks.getIconOrderCaptchaChallenge.mockResolvedValue(
			challengeResponse({
				error: {
					code: "NO_SESSION_FOUND",
					errorId: "NO_SESSION_FOUND:PROV-1",
					status: 400,
					message: "no session",
				},
			}),
		);
		const harness = build();
		await harness.manager.start();
		expect(lastUpdate(harness, "error")).toMatchObject({
			code: "NO_SESSION_FOUND",
			errorId: "NO_SESSION_FOUND:PROV-1",
			message: "no session",
		});
		expect(lastUpdate(harness, "loading")).toBe(false);
	});

	test("passes a hidden provider error through with its errorId", async () => {
		mocks.getIconOrderCaptchaChallenge.mockResolvedValue(
			challengeResponse({
				error: {
					code: "BACKEND_ERROR",
					errorId: "BACKEND_ERROR:PROV-1",
					status: 500,
					message: "something broke",
				},
			}),
		);
		const harness = build();
		await harness.manager.start();
		expect(lastUpdate(harness, "error")).toMatchObject({
			code: "BACKEND_ERROR",
			errorId: "BACKEND_ERROR:PROV-1",
			message: "something broke",
		});
	});

	test("keeps no challenge, so a submit afterwards cannot pretend one exists", async () => {
		mocks.getIconOrderCaptchaChallenge.mockResolvedValue(
			challengeResponse({
				error: {
					code: "BACKEND_ERROR",
					errorId: "BACKEND_ERROR:PROV-1",
					status: 400,
					message: "no session",
				},
			}),
		);
		const harness = build();
		await expect(harness.manager.start()).resolves.toBeUndefined();
		await expect(
			harness.manager.submitSolution(clicks(), []),
		).rejects.toThrow();
	});

	test("web3 mode without a configured account address refuses to continue", async () => {
		const harness = build({
			configInput: config({ web2: false, userAccountAddress: "" }),
			frictionlessState: frictionless({ provider: undefined }),
		});
		await harness.manager.start();
		expect(mocks.getIconOrderCaptchaChallenge).not.toHaveBeenCalled();
	});

	test("retries against a fresh provider when the challenge call throws", async () => {
		mocks.getIconOrderCaptchaChallenge
			.mockRejectedValueOnce(new Error("provider down"))
			.mockResolvedValue(challengeResponse());
		mocks.getProcaptchaRandomActiveProvider
			.mockResolvedValueOnce(randomProvider())
			.mockResolvedValue(randomProvider(OTHER_PROVIDER_URL));
		const harness = build({
			frictionlessState: frictionless({ provider: undefined }),
		});
		await harness.manager.start();
		expect(mocks.getIconOrderCaptchaChallenge).toHaveBeenCalledTimes(2);
		expect(mocks.providerApiConstructions.map((c) => c.url)).toEqual([
			PROVIDER_URL,
			OTHER_PROVIDER_URL,
		]);
	});

	test("gives up once the retry budget is spent", async () => {
		mocks.getIconOrderCaptchaChallenge.mockRejectedValue(new Error("down"));
		const harness = build({
			frictionlessState: frictionless({ provider: undefined }),
		});
		await harness.manager.start();
		expect(mocks.getIconOrderCaptchaChallenge.mock.calls.length).toBeLessThan(
			5,
		);
		expect(harness.events.onReset).toHaveBeenCalled();
	});
});

describe("submitSolution: refusing to submit without a challenge", () => {
	test("throws when start was never called", async () => {
		const harness = build();
		await expect(
			harness.manager.submitSolution(clicks(), iconOrderEvents()),
		).rejects.toThrow();
	});

	test("throws again after a reset has cleared the stored challenge", async () => {
		const harness = build();
		await harness.manager.start();
		harness.manager.resetState();
		await expect(
			harness.manager.submitSolution(clicks(), iconOrderEvents()),
		).rejects.toThrow();
	});

	test("refuses when the account carries no signer", async () => {
		const harness = build({
			frictionlessState: frictionless({ userAccount: account() }),
		});
		await harness.manager.start();
		await expect(
			harness.manager.submitSolution(clicks(), iconOrderEvents()),
		).rejects.toThrow();
		expect(lastUpdate(harness, "loading")).toBe(false);
	});

	test("refuses when the account has no extension at all", async () => {
		const harness = build({
			frictionlessState: frictionless({
				userAccount: accountWithoutExtension(),
			}),
		});
		await harness.manager.start();
		await expect(
			harness.manager.submitSolution(clicks(), iconOrderEvents()),
		).rejects.toThrow();
	});

	test("clears loading and rethrows when the provider call fails", async () => {
		mocks.submitIconOrderCaptchaSolution.mockRejectedValue(new Error("boom"));
		const harness = build();
		await harness.manager.start();
		await expect(
			harness.manager.submitSolution(clicks(), iconOrderEvents()),
		).rejects.toThrow("boom");
		expect(lastUpdate(harness, "loading")).toBe(false);
	});
});

describe("submitSolution: what it sends", () => {
	test("sends the ordered clicks and the event trail as given", async () => {
		const harness = build();
		const events = iconOrderEvents();
		await harness.manager.start();
		await harness.manager.submitSolution(clicks(), events);
		const args = submitArgs();
		expect(args[3]).toEqual(clicks());
		expect(args[4]).toEqual(events);
	});

	test("an empty event trail is submitted rather than rejected", async () => {
		const harness = build();
		await harness.manager.start();
		await harness.manager.submitSolution(clicks(), []);
		expect(submitArgs()[4]).toEqual([]);
	});

	test("signs the challenge timestamp with the user's key", async () => {
		const harness = build();
		await harness.manager.start();
		await harness.manager.submitSolution(clicks(), iconOrderEvents());
		expect(signRaw).toHaveBeenCalledWith(
			expect.objectContaining({ address: USER_ADDRESS, type: "bytes" }),
		);
		expect(submitArgs()[5]).toBe("0xuser-signature");
	});

	test("embeds the checkbox coordinates in the salt", async () => {
		const harness = build();
		await solve(harness);
		const salt = submitArgs()[7];
		if (!salt) throw new Error("expected a salt");
		expect(extractData(salt)).toEqual([11, 22]);
	});

	test("attaches the SIMD readings gathered at submit time", async () => {
		const harness = build();
		await solve(harness);
		expect(submitArgs()[8]).toBe("simd-readings");
	});

	test("sends the honeypot value when the input was filled", async () => {
		const harness = build({ honeypot: () => "trap" });
		await solve(harness);
		expect(submitArgs()[9]).toEqual({ hp: "trap" });
	});

	test("sends no client metadata when the honeypot is empty", async () => {
		const harness = build({ honeypot: () => undefined });
		await solve(harness);
		expect(submitArgs()[9]).toBeUndefined();
	});

	test("sends no client metadata when there is no honeypot at all", async () => {
		const harness = build();
		await solve(harness);
		expect(submitArgs()[9]).toBeUndefined();
	});
});

describe("submitSolution: behavioural data", () => {
	const withCollectors = (
		encryptBehavioralData: (data: string) => Promise<string>,
	): FrictionlessState =>
		frictionless({
			encryptBehavioralData,
			behaviorCollector1: collector([{ x: 1, y: 2, timestamp: 3 }]),
			deviceCapability: "high",
		});

	test("encrypts and attaches what the collectors gathered", async () => {
		const encrypt = vi.fn<(data: string) => Promise<string>>();
		encrypt.mockResolvedValue("encrypted");
		const harness = build({ frictionlessState: withCollectors(encrypt) });
		await solve(harness);
		expect(submitArgs()[6]).toBe("encrypted");
		const payload: unknown = JSON.parse(encrypt.mock.calls[0]?.[0] ?? "null");
		expect(payload).toMatchObject({
			collector1: [{ x: 1, y: 2, timestamp: 3 }],
			collector2: [],
			collector3: [],
			deviceCapability: "high",
		});
	});

	test("submits without behavioural data when encryption fails", async () => {
		const encrypt = vi.fn<(data: string) => Promise<string>>();
		encrypt.mockRejectedValue(new Error("no key"));
		const harness = build({ frictionlessState: withCollectors(encrypt) });
		await expect(solve(harness)).resolves.toBe("verified");
		expect(submitArgs()[6]).toBeUndefined();
	});

	test("packs the data first when a packer is provided", async () => {
		const packed: PackedBehavioralData = {
			c1: [],
			c2: [],
			c3: [],
			d: "high",
		};
		const encrypt = vi.fn<(data: string) => Promise<string>>();
		encrypt.mockResolvedValue("encrypted");
		const base = withCollectors(encrypt);
		const harness = build({
			frictionlessState: {
				...base,
				packBehavioralData: (): PackedBehavioralData => packed,
			},
		});
		await solve(harness);
		expect(encrypt).toHaveBeenCalledWith(JSON.stringify(packed));
	});

	test("skips the whole step when no collector is attached", async () => {
		const encrypt = vi.fn<(data: string) => Promise<string>>();
		const harness = build({
			frictionlessState: frictionless({ encryptBehavioralData: encrypt }),
		});
		await solve(harness);
		expect(encrypt).not.toHaveBeenCalled();
		expect(submitArgs()[6]).toBeUndefined();
	});

	test("marks the answer sent before encrypting, so the mark goes with it", async () => {
		const encrypt = vi.fn<(data: string) => Promise<string>>();
		encrypt.mockResolvedValue("encrypted");
		const markChallenge = vi.fn<(mark: ChallengeMarkInput) => void>();
		const harness = build({
			frictionlessState: { ...withCollectors(encrypt), markChallenge },
		});
		await solve(harness);
		const cid = challengeResponse().challenge;
		const marks = markChallenge.mock.calls.map(([mark]) => mark);
		expect(marks.filter((mark) => "submit" === mark.e)).toEqual([
			{ e: "submit", cid },
		]);
		expect(markChallenge.mock.invocationCallOrder.at(-1)).toBeLessThan(
			encrypt.mock.invocationCallOrder[0] ?? 0,
		);
	});

	test("skips the whole step when nothing can encrypt", async () => {
		const harness = build({
			frictionlessState: frictionless({
				behaviorCollector1: collector([]),
			}),
		});
		await solve(harness);
		expect(submitArgs()[6]).toBeUndefined();
	});
});

describe("submitSolution: an escalated solve", () => {
	const escalated = (): IconOrderCaptchaSolutionResponse =>
		solutionResponse({
			verified: false,
			escalation: {
				captchaType: CaptchaType.image,
				sessionId: "escalated-session",
			},
		});

	test("hands the follow-up challenge to the wrapper instead of a token", async () => {
		mocks.submitIconOrderCaptchaSolution.mockResolvedValue(escalated());
		const onEscalate = vi.fn<ProcaptchaEscalationHandler>();
		const harness = build({ onEscalate });
		await expect(solve(harness)).resolves.toBe("escalated");
		expect(onEscalate).toHaveBeenCalledWith(
			CaptchaType.image,
			"escalated-session",
			{ x: 11, y: 22 },
		);
		expect(harness.events.onHuman).not.toHaveBeenCalled();
		expect(harness.events.onFailed).not.toHaveBeenCalled();
		expect(harness.restart).not.toHaveBeenCalled();
		expect(lastUpdate(harness, "loading")).toBe(false);
	});

	test("does not pass on a (0, 0) checkbox click", async () => {
		mocks.submitIconOrderCaptchaSolution.mockResolvedValue(escalated());
		const onEscalate = vi.fn<ProcaptchaEscalationHandler>();
		const harness = build({ onEscalate });
		await harness.manager.start(0, 0);
		await harness.manager.submitSolution(clicks(), iconOrderEvents());
		expect(onEscalate).toHaveBeenCalledWith(
			CaptchaType.image,
			"escalated-session",
			undefined,
		);
	});

	test("without a wrapper to hand it to, fails like a rejected solve", async () => {
		mocks.submitIconOrderCaptchaSolution.mockResolvedValue(escalated());
		const harness = build();
		await expect(solve(harness)).resolves.toBe("failed");
		expect(harness.events.onFailed).toHaveBeenCalled();
		expect(harness.events.onHuman).not.toHaveBeenCalled();
	});
});

describe("submitSolution: the verdict", () => {
	test("marks the user human and emits a token the provider can verify", async () => {
		const harness = build();
		await expect(solve(harness)).resolves.toBe("verified");
		expect(lastUpdate(harness, "isHuman")).toBe(true);
		const token = harness.events.onHuman.mock.calls[0]?.[0];
		if (!token) throw new Error("expected a token");
		expect(decodeProcaptchaOutput(token)).toMatchObject({
			[ApiParams.providerUrl]: PROVIDER_URL,
			[ApiParams.user]: USER_ADDRESS,
			[ApiParams.dapp]: SITE_KEY,
			[ApiParams.captchaType]: CaptchaType.iconOrder,
		});
	});

	test("expires the human state once the solution timeout elapses", async () => {
		vi.useFakeTimers();
		const harness = build();
		await solve(harness);
		expect(lastUpdate(harness, "successfullChallengeTimeout")).toBeDefined();
		await vi.runOnlyPendingTimersAsync();
		expect(harness.events.onExpired).toHaveBeenCalled();
		expect(lastUpdate(harness, "isHuman")).toBe(false);
	});

	test("a disposed manager never expires the solve", async () => {
		vi.useFakeTimers();
		const harness = build();
		await solve(harness);
		harness.manager.dispose();
		await vi.runOnlyPendingTimersAsync();
		expect(harness.events.onExpired).not.toHaveBeenCalled();
	});

	test("a solve that lands after dispose never reaches the site", async () => {
		const harness = build();
		await harness.manager.start(11, 22);
		harness.manager.dispose();
		await harness.manager.submitSolution(clicks(), iconOrderEvents());
		expect(harness.events.onHuman).not.toHaveBeenCalled();
		expect(harness.events.onFailed).not.toHaveBeenCalled();
	});

	test("a rejected solution fails the widget and restarts frictionless", async () => {
		mocks.submitIconOrderCaptchaSolution.mockResolvedValue(
			solutionResponse({ verified: false }),
		);
		const harness = build();
		await expect(solve(harness)).resolves.toBe("failed");
		expect(harness.events.onFailed).toHaveBeenCalled();
		expect(harness.events.onHuman).not.toHaveBeenCalled();
		expect(harness.restart).toHaveBeenCalled();
		expect(lastUpdate(harness, "isHuman")).toBe(false);
	});

	test("a rejected solution without a frictionless state still resets", async () => {
		mocks.submitIconOrderCaptchaSolution.mockResolvedValue(
			solutionResponse({ verified: false }),
		);
		const harness = build({ withFrictionless: false });
		await expect(solve(harness)).resolves.toBe("failed");
		expect(harness.events.onReset).toHaveBeenCalled();
	});
});

describe("resetState", () => {
	test("clears the widget back to its defaults and announces the reset", () => {
		const harness = build();
		harness.manager.resetState();
		expect(harness.updates).toContainEqual(
			expect.objectContaining({
				showModal: false,
				loading: false,
				index: 0,
				isHuman: false,
			}),
		);
		expect(harness.events.onReset).toHaveBeenCalledTimes(1);
	});

	test("clears both timers so a stale expiry cannot fire later", () => {
		const clear = vi.spyOn(window, "clearTimeout");
		const harness = build({
			initialState: {
				timeout: timerHandle(11),
				successfullChallengeTimeout: timerHandle(22),
			},
		});
		harness.manager.resetState();
		expect(clear).toHaveBeenCalledWith(timerHandle(11));
		expect(clear).toHaveBeenCalledWith(timerHandle(22));
	});

	test("runs the frictionless restart it is handed", () => {
		const restart = vi.fn<() => void>();
		const harness = build();
		harness.manager.resetState(restart);
		expect(restart).toHaveBeenCalledTimes(1);
	});

	test("a start after a reset re-fetches rather than reusing the old challenge", async () => {
		const harness = build();
		await harness.manager.start();
		harness.manager.resetState();
		await harness.manager.start();
		expect(mocks.getIconOrderCaptchaChallenge).toHaveBeenCalledTimes(2);
	});
});
