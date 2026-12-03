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
const RENEWALS_PER_TTL = 3;

/**
 * Runs `task` only if this run takes the node-wide lease on `taskName`, so
 * provider containers sharing one Mongo never run the same job at once. The
 * lease is renewed while the task runs and expires on its own if the process
 * dies. Each run holds its own lease, so overlapping ticks in one process
 * exclude each other too. Resolves whether the task ran.
 */
export async function runUnderScheduledTaskLease(
	db: IProviderDatabase,
	logger: Logger,
	taskName: ScheduledTaskNames,
	task: () => Promise<unknown>,
	ttlMs: number = SCHEDULED_TASK_LEASE_TTL_MS,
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

	try {
		await task();
	} finally {
		clearInterval(renewal);
		await db.releaseScheduledTaskLease(taskName, holder).catch((err) => {
			logger.error(() => ({ err, msg: `${taskName} lease release failed` }));
		});
	}
	return true;
}
