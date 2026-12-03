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

import { ProviderEnvironment } from "@prosopo/env";
import type { Logger } from "@prosopo/logger";
import type { KeyringPair } from "@prosopo/types";
import { type ProsopoConfigOutput, ScheduledTaskNames } from "@prosopo/types";
import { CronJob } from "cron";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { storeCaptchasExternally } from "../../../schedulers/captchaScheduler.js";
import { Tasks } from "../../../tasks/tasks.js";

const leaseDb = vi.hoisted(() => {
	const holders = new Map<string, string>();
	return {
		holders,
		acquireScheduledTaskLease: vi.fn(
			async (task: string, holder: string, _ttlMs: number) => {
				const current = holders.get(task);
				if (current !== undefined && current !== holder) {
					return false;
				}
				holders.set(task, holder);
				return true;
			},
		),
		releaseScheduledTaskLease: vi.fn(async (task: string, holder: string) => {
			if (holders.get(task) === holder) {
				holders.delete(task);
			}
		}),
	};
});

vi.mock("@prosopo/env", async () => {
	const { getLogger } = await import("@prosopo/logger");
	const loggerOuter = getLogger("info", "test:captcha-scheduler");
	const mockLogger = {
		debug: vi.fn().mockImplementation(loggerOuter.debug.bind(loggerOuter)),
		log: vi.fn().mockImplementation(loggerOuter.log.bind(loggerOuter)),
		info: vi.fn().mockImplementation(loggerOuter.info.bind(loggerOuter)),
		error: vi.fn().mockImplementation(loggerOuter.error.bind(loggerOuter)),
		trace: vi.fn().mockImplementation(loggerOuter.trace.bind(loggerOuter)),
		fatal: vi.fn().mockImplementation(loggerOuter.fatal.bind(loggerOuter)),
		warn: vi.fn().mockImplementation(loggerOuter.warn.bind(loggerOuter)),
	} as unknown as Logger;
	return {
		ProviderEnvironment: vi.fn().mockImplementation(function () {
			return {
				isReady: vi.fn().mockResolvedValue(true),
				logger: mockLogger,
				getDb: vi.fn().mockReturnValue(leaseDb),
			};
		}),
	};
});

vi.mock("../../../tasks/tasks.js", () => ({
	Tasks: vi.fn().mockImplementation(function () {
		return {
			clientTaskManager: {
				storeCommitmentsExternal: vi.fn().mockResolvedValue(undefined),
			},
		};
	}),
}));

vi.mock("cron", () => ({
	CronJob: vi.fn().mockImplementation(function (
		cronTime: string,
		onTick: () => Promise<void>,
	) {
		return {
			start: vi.fn().mockImplementation(onTick),
			onTick,
		};
	}),
}));

describe("storeCaptchasExternally", () => {
	let mockPair: KeyringPair;
	let mockConfig: ProsopoConfigOutput;

	beforeEach(() => {
		leaseDb.holders.clear();
		mockPair = {} as KeyringPair;
		mockConfig = {
			scheduledTasks: {
				captchaScheduler: {
					schedule: "0 * * * *",
				},
			},
		} as ProsopoConfigOutput;
	});

	it("should initialize environment and start cron job", async () => {
		await storeCaptchasExternally(mockPair, "0 * * * *", mockConfig);

		expect(ProviderEnvironment).toHaveBeenCalledWith(mockConfig, mockPair);
		expect(Tasks).toHaveBeenCalled();
		expect(CronJob).toHaveBeenCalledWith("0 * * * *", expect.any(Function));
	});

	it("does not sweep while another container holds the lease", async () => {
		leaseDb.holders.set(
			ScheduledTaskNames.StoreCommitmentsExternal,
			"other-container",
		);
		const storeCommitmentsExternal = vi.fn(
			(): Promise<void> => Promise.resolve(),
		);
		vi.mocked(Tasks).mockImplementationOnce(function () {
			return {
				clientTaskManager: { storeCommitmentsExternal },
			} as unknown as Tasks;
		});

		await storeCaptchasExternally(mockPair, "0 * * * *", mockConfig);
		const job = vi.mocked(CronJob).mock.results.at(-1)?.value as {
			onTick: () => Promise<void>;
		};
		await job.onTick();

		expect(storeCommitmentsExternal).not.toHaveBeenCalled();
		expect(
			leaseDb.holders.get(ScheduledTaskNames.StoreCommitmentsExternal),
		).toBe("other-container");
	});

	it("does not start a second sweep while one is still running in this process", async () => {
		let finishSweep: () => void = () => {};
		const storeCommitmentsExternal = vi
			.fn((): Promise<void> => Promise.resolve())
			.mockImplementationOnce(
				(): Promise<void> =>
					new Promise<void>((resolve) => {
						finishSweep = resolve;
					}),
			);
		vi.mocked(Tasks).mockImplementationOnce(function () {
			return {
				clientTaskManager: { storeCommitmentsExternal },
			} as unknown as Tasks;
		});

		await storeCaptchasExternally(mockPair, "0 * * * *", mockConfig);
		const job = vi.mocked(CronJob).mock.results.at(-1)?.value as {
			start: ReturnType<typeof vi.fn>;
			onTick: () => Promise<void>;
		};
		const firstTick = job.start.mock.results[0]?.value as Promise<void>;
		await vi.waitFor(() =>
			expect(storeCommitmentsExternal).toHaveBeenCalledTimes(1),
		);

		await job.onTick();
		expect(storeCommitmentsExternal).toHaveBeenCalledTimes(1);

		finishSweep();
		await firstTick;
		await job.onTick();
		expect(storeCommitmentsExternal).toHaveBeenCalledTimes(2);
	});
});
