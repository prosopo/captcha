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
import { getClientList } from "../../../schedulers/getClientList.js";
import { Tasks } from "../../../tasks/tasks.js";

const leaseDb = vi.hoisted(() => ({
	acquireScheduledTaskLease:
		vi.fn<(task: string, holder: string, ttlMs: number) => Promise<boolean>>(),
	releaseScheduledTaskLease:
		vi.fn<(task: string, holder: string) => Promise<void>>(),
}));

vi.mock("@prosopo/env", async () => {
	const { getLogger } = await import("@prosopo/logger");
	const loggerOuter = getLogger("info", "test:get-client-list");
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
	Tasks: vi.fn(),
}));

vi.mock("cron", () => ({
	CronJob: vi.fn(),
}));

describe("getClientList", () => {
	let mockPair: KeyringPair;
	let mockConfig: ProsopoConfigOutput;
	let mockTasks: {
		clientTaskManager: {
			getClientList: ReturnType<typeof vi.fn>;
		};
	};
	let mockCronJob: {
		start: ReturnType<typeof vi.fn>;
	};

	beforeEach(() => {
		vi.clearAllMocks();
		mockPair = {} as KeyringPair;
		mockConfig = {} as ProsopoConfigOutput;
		mockTasks = {
			clientTaskManager: {
				getClientList: vi.fn().mockResolvedValue(undefined),
			},
		};
		mockCronJob = {
			start: vi.fn(),
		};

		vi.mocked(Tasks).mockImplementation(function () {
			return mockTasks as unknown as Tasks;
		});
		leaseDb.acquireScheduledTaskLease.mockResolvedValue(true);
		leaseDb.releaseScheduledTaskLease.mockResolvedValue(undefined);
		vi.mocked(CronJob).mockImplementation(function (cronSchedule, onTick) {
			return {
				start: mockCronJob.start,
				cronSchedule,
				onTick,
			} as unknown as CronJob;
		});
	});

	it("creates ProviderEnvironment and waits for readiness", async () => {
		await getClientList(mockPair, "0 0 * * *", mockConfig);

		expect(ProviderEnvironment).toHaveBeenCalledWith(mockConfig, mockPair);
		const envInstance = vi.mocked(ProviderEnvironment).mock.results[0]?.value;
		expect(envInstance?.isReady).toHaveBeenCalled();
	});

	it("creates Tasks instance", async () => {
		await getClientList(mockPair, "0 0 * * *", mockConfig);

		expect(Tasks).toHaveBeenCalled();
	});

	it("creates CronJob with correct schedule", async () => {
		await getClientList(mockPair, "0 0 * * *", mockConfig);

		expect(CronJob).toHaveBeenCalledWith("0 0 * * *", expect.any(Function));
	});

	it("starts the cron job", async () => {
		await getClientList(mockPair, "0 0 * * *", mockConfig);

		expect(mockCronJob.start).toHaveBeenCalled();
	});

	it("takes the client list lease before executing and releases it after", async () => {
		await getClientList(mockPair, "0 0 * * *", mockConfig);

		const cronJobCall = vi.mocked(CronJob).mock.calls[0];
		const onTick = cronJobCall?.[1] as () => Promise<void>;
		await onTick();

		expect(leaseDb.acquireScheduledTaskLease).toHaveBeenCalledWith(
			ScheduledTaskNames.GetClientList,
			expect.any(String),
			expect.any(Number),
		);
		const holder = leaseDb.acquireScheduledTaskLease.mock.calls[0]?.[1];
		expect(leaseDb.releaseScheduledTaskLease).toHaveBeenCalledWith(
			ScheduledTaskNames.GetClientList,
			holder,
		);
	});

	it("executes getClientList when task is not running", async () => {
		await getClientList(mockPair, "0 0 * * *", mockConfig);

		const cronJobCall = vi.mocked(CronJob).mock.calls[0];
		const onTick = cronJobCall?.[1] as () => Promise<void>;
		await onTick();

		expect(mockTasks.clientTaskManager.getClientList).toHaveBeenCalled();
	});

	it("does not execute getClientList while another container holds the lease", async () => {
		leaseDb.acquireScheduledTaskLease.mockResolvedValue(false);

		await getClientList(mockPair, "0 0 * * *", mockConfig);

		const cronJobCall = vi.mocked(CronJob).mock.calls[0];
		const onTick = cronJobCall?.[1] as () => Promise<void>;
		await onTick();

		expect(mockTasks.clientTaskManager.getClientList).not.toHaveBeenCalled();
	});

	it("handles errors in getClientList", async () => {
		const error = new Error("Test error");
		mockTasks.clientTaskManager.getClientList.mockRejectedValue(error);

		await getClientList(mockPair, "0 0 * * *", mockConfig);

		const cronJobCall = vi.mocked(CronJob).mock.calls[0];
		const onTick = cronJobCall?.[1] as () => Promise<void>;
		await onTick();

		expect(mockTasks.clientTaskManager.getClientList).toHaveBeenCalled();
		expect(leaseDb.releaseScheduledTaskLease).toHaveBeenCalled();
	});
});
