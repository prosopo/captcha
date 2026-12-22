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
import { randomUUID } from "node:crypto";
import { hostname } from "node:os";
import type { Logger } from "@prosopo/logger";
import type { ScheduledTaskNames } from "@prosopo/types";
import type { IProviderDatabase } from "@prosopo/types-database";

export const SCHEDULED_TASK_LEASE_TTL_MS = 2 * 60 * 1000;
export const SCHEDULED_TASK_MAX_RUN_MS = 30 * 60 * 1000;
const RENEWALS_PER_TTL = 3;

export class ScheduledTaskTimeoutError extends Error {
	constructor(taskName: ScheduledTaskNames, maxRunMs: number) {
		super(`${taskName} did not finish within ${maxRunMs}ms`);
		this.name = "ScheduledTaskTimeoutError";
	}
}

/**
 * Runs `task` only if this run takes the node-wide lease on `taskName`, so
 * provider containers sharing one Mongo never run the same job at once. The
 * lease is renewed while the task runs and expires on its own if the process
 * dies. Each run holds its own lease, so overlapping ticks in one process
 * exclude each other too. Resolves whether the task ran.
 *
 * A run is given at most `maxRunMs`. Renewal alone would keep a task that
 * never settles holding the lease forever, so after the limit the signal
 * passed to `task` is aborted, the lease is released and this resolves
 * without waiting further; the task is expected to stop at the abort.
 */
export async function runUnderScheduledTaskLease(
	db: IProviderDatabase,
	logger: Logger,
	taskName: ScheduledTaskNames,
	task: (signal: AbortSignal) => Promise<unknown>,
	ttlMs: number = SCHEDULED_TASK_LEASE_TTL_MS,
	maxRunMs: number = SCHEDULED_TASK_MAX_RUN_MS,
): Promise<boolean> {
	const holder = `${hostname()}:${process.pid}:${randomUUID()}`;
	if (!(await db.acquireScheduledTaskLease(taskName, holder, ttlMs))) {
		logger.info(() => ({
			msg: `${taskName} lease held elsewhere, skipping`,
		}));
		return false;
	}

	const renewal = setInterval(() => {
		db.acquireScheduledTaskLease(taskName, holder, ttlMs)
			.then((held) => {
				if (!held) {
					logger.warn(() => ({
						msg: `${taskName} lease lost while running`,
						data: { holder },
					}));
				}
			})
			.catch((err) => {
				logger.error(() => ({ err, msg: `${taskName} lease renewal failed` }));
			});
	}, ttlMs / RENEWALS_PER_TTL);

	const controller = new AbortController();
	let deadline: ReturnType<typeof setTimeout> | undefined;
	const timedOut = new Promise<void>((resolve) => {
		deadline = setTimeout(() => {
			logger.error(() => ({
				msg: `${taskName} exceeded its time limit, abandoning the run`,
				data: { holder, maxRunMs },
			}));
			controller.abort(new ScheduledTaskTimeoutError(taskName, maxRunMs));
			resolve();
		}, maxRunMs);
	});
	const running = task(controller.signal);
	// An abandoned task may still reject later; that must not go unhandled.
	running.catch(() => undefined);

	try {
		await Promise.race([running, timedOut]);
	} finally {
		clearTimeout(deadline);
		clearInterval(renewal);
		await db.releaseScheduledTaskLease(taskName, holder).catch((err) => {
			logger.error(() => ({ err, msg: `${taskName} lease release failed` }));
		});
	}
	return true;
}
