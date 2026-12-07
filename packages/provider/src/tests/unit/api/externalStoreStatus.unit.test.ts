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
import type {
	IProviderDatabase,
	ScheduledTaskRecord,
} from "@prosopo/types-database";
import { describe, expect, it, vi } from "vitest";
import {
	EXTERNAL_STORE_STATUS_CACHE_MS,
	createExternalStoreCompletedAtReader,
} from "../../../api/externalStoreStatus.js";

const dbReturning = (record: Partial<ScheduledTaskRecord> | undefined) => {
	const getLastScheduledTaskStatus = vi.fn<
		IProviderDatabase["getLastScheduledTaskStatus"]
	>(async () => record as ScheduledTaskRecord | undefined);
	const db = { getLastScheduledTaskStatus } as unknown as IProviderDatabase;
	return { db, getLastScheduledTaskStatus };
};

describe("createExternalStoreCompletedAtReader", () => {
	it("reports when the last completed run finished", async () => {
		const { db, getLastScheduledTaskStatus } = dbReturning({
			datetime: new Date("2026-01-01T10:00:00Z"),
			updated: new Date("2026-01-01T10:00:20Z"),
		});

		const read = createExternalStoreCompletedAtReader(() => db);

		expect(await read()).toBe("2026-01-01T10:00:20.000Z");
		expect(getLastScheduledTaskStatus).toHaveBeenCalledWith(
			ScheduledTaskNames.StoreCommitmentsExternal,
			ScheduledTaskStatus.Completed,
		);
	});

	it("reports null when no completed run is on record", async () => {
		const { db } = dbReturning(undefined);

		expect(await createExternalStoreCompletedAtReader(() => db)()).toBeNull();
	});

	it("reads the database at most once per cache window", async () => {
		const { db, getLastScheduledTaskStatus } = dbReturning({
			datetime: new Date("2026-01-01T10:00:00Z"),
		});
		let now = 0;
		const read = createExternalStoreCompletedAtReader(
			() => db,
			() => now,
		);

		await read();
		now = EXTERNAL_STORE_STATUS_CACHE_MS - 1;
		await read();
		expect(getLastScheduledTaskStatus).toHaveBeenCalledTimes(1);

		now = EXTERNAL_STORE_STATUS_CACHE_MS;
		await read();
		expect(getLastScheduledTaskStatus).toHaveBeenCalledTimes(2);
	});
});
