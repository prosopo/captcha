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
import { ScheduledTaskNames, ScheduledTaskStatus } from "@prosopo/types";
import type { IProviderDatabase } from "@prosopo/types-database";

export const EXTERNAL_STORE_STATUS_CACHE_MS = 60 * 1000;

/**
 * When this node last finished sending its records to the central database,
 * as an ISO string, or null if no completed run is on record. Cached because
 * the details endpoint it serves is public and not rate limited.
 */
export const createExternalStoreCompletedAtReader = (
	getDb: () => IProviderDatabase,
	now: () => number = Date.now,
): (() => Promise<string | null>) => {
	let cached: { readAt: number; value: string | null } | undefined;
	return async (): Promise<string | null> => {
		if (cached && now() - cached.readAt < EXTERNAL_STORE_STATUS_CACHE_MS) {
			return cached.value;
		}
		const lastCompleted = await getDb().getLastScheduledTaskStatus(
			ScheduledTaskNames.StoreCommitmentsExternal,
			ScheduledTaskStatus.Completed,
		);
		const completedAt = lastCompleted?.updated ?? lastCompleted?.datetime;
		const value = completedAt ? new Date(completedAt).toISOString() : null;
		cached = { readAt: now(), value };
		return value;
	};
};
