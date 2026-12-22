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

import { getLogger } from "@prosopo/logger";
import { ScheduledTaskNames } from "@prosopo/types";
import type { IProviderDatabase } from "@prosopo/types-database";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	ScheduledTaskTimeoutError,
	runUnderScheduledTaskLease,
} from "../../../schedulers/scheduledTaskLease.js";

const TTL_MS = 3000;
const MAX_RUN_MS = 60_000;
const task = ScheduledTaskNames.GetClientList;
const logger = getLogger("error", "test:scheduled-task-lease");

const leaseDb = () => {
	const acquireScheduledTaskLease = vi.fn<
		IProviderDatabase["acquireScheduledTaskLease"]
	>(async () => true);
	const releaseScheduledTaskLease = vi.fn<
		IProviderDatabase["releaseScheduledTaskLease"]
	>(async () => undefined);
	const db = {
		acquireScheduledTaskLease,
		releaseScheduledTaskLease,
	} as unknown as IProviderDatabase;
	return { db, acquireScheduledTaskLease, releaseScheduledTaskLease };
};

describe("runUnderScheduledTaskLease", () => {
	beforeEach(() => {
		vi.useFakeTimers();
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it("skips the task when the lease is held elsewhere", async () => {
		const { db, acquireScheduledTaskLease, releaseScheduledTaskLease } =
			leaseDb();
		acquireScheduledTaskLease.mockResolvedValue(false);
		const run = vi.fn(async (): Promise<void> => undefined);

		expect(
			await runUnderScheduledTaskLease(db, logger, task, run, TTL_MS),
		).toBe(false);
		expect(run).not.toHaveBeenCalled();
		expect(releaseScheduledTaskLease).not.toHaveBeenCalled();
	});

	it("gives each run its own holder", async () => {
		const { db, acquireScheduledTaskLease } = leaseDb();
		const run = vi.fn(async (): Promise<void> => undefined);

		await runUnderScheduledTaskLease(db, logger, task, run, TTL_MS);
		await runUnderScheduledTaskLease(db, logger, task, run, TTL_MS);

		const holders = acquireScheduledTaskLease.mock.calls.map(([, h]) => h);
		expect(new Set(holders).size).toBe(2);
	});

	it("renews the lease while the task runs and releases it after", async () => {
		const { db, acquireScheduledTaskLease, releaseScheduledTaskLease } =
			leaseDb();
		let finish: () => void = () => {};
		const run = vi.fn(
			(): Promise<void> =>
				new Promise<void>((resolve) => {
					finish = resolve;
				}),
		);

		const result = runUnderScheduledTaskLease(db, logger, task, run, TTL_MS);
		await vi.advanceTimersByTimeAsync(TTL_MS * 2);
		finish();
		expect(await result).toBe(true);

		const holder = acquireScheduledTaskLease.mock.calls[0]?.[1];
		expect(acquireScheduledTaskLease.mock.calls.length).toBeGreaterThanOrEqual(
			6,
		);
		for (const [name, h, ttl] of acquireScheduledTaskLease.mock.calls) {
			expect([name, h, ttl]).toEqual([task, holder, TTL_MS]);
		}
		expect(releaseScheduledTaskLease).toHaveBeenCalledWith(task, holder);

		const callsAfterRelease = acquireScheduledTaskLease.mock.calls.length;
		await vi.advanceTimersByTimeAsync(TTL_MS * 2);
		expect(acquireScheduledTaskLease.mock.calls.length).toBe(callsAfterRelease);
	});

	it("releases the lease when the task throws", async () => {
		const { db, releaseScheduledTaskLease } = leaseDb();
		const run = vi.fn(async (): Promise<void> => {
			throw new Error("boom");
		});

		await expect(
			runUnderScheduledTaskLease(db, logger, task, run, TTL_MS),
		).rejects.toThrow("boom");
		expect(releaseScheduledTaskLease).toHaveBeenCalledTimes(1);
	});
	it("abandons a task that never settles once its time limit passes", async () => {
		const { db, acquireScheduledTaskLease, releaseScheduledTaskLease } =
			leaseDb();
		let received: AbortSignal | undefined;
		const run = vi.fn((signal: AbortSignal): Promise<void> => {
			received = signal;
			return new Promise<void>(() => {});
		});

		const result = runUnderScheduledTaskLease(
			db,
			logger,
			task,
			run,
			TTL_MS,
			MAX_RUN_MS,
		);
		await vi.advanceTimersByTimeAsync(MAX_RUN_MS - 1);
		expect(received?.aborted).toBe(false);

		await vi.advanceTimersByTimeAsync(1);
		expect(await result).toBe(true);
		expect(received?.aborted).toBe(true);
		expect(received?.reason).toBeInstanceOf(ScheduledTaskTimeoutError);
		expect(releaseScheduledTaskLease).toHaveBeenCalledTimes(1);

		const callsAfterAbandon = acquireScheduledTaskLease.mock.calls.length;
		await vi.advanceTimersByTimeAsync(TTL_MS * 2);
		expect(acquireScheduledTaskLease.mock.calls.length).toBe(callsAfterAbandon);
	});

	it("does not abort a task that finishes within its time limit", async () => {
		const { db } = leaseDb();
		let received: AbortSignal | undefined;
		const run = vi.fn(async (signal: AbortSignal): Promise<void> => {
			received = signal;
		});

		expect(
			await runUnderScheduledTaskLease(
				db,
				logger,
				task,
				run,
				TTL_MS,
				MAX_RUN_MS,
			),
		).toBe(true);
		await vi.advanceTimersByTimeAsync(MAX_RUN_MS * 2);
		expect(received?.aborted).toBe(false);
	});
});
