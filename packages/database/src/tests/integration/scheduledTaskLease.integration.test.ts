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

import { LogLevel, getLogger } from "@prosopo/logger";
import { ScheduledTaskNames } from "@prosopo/types";
import { MongoMemoryServer } from "mongodb-memory-server";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { ProviderDatabase } from "../../databases/provider.js";

const logger = getLogger(LogLevel.enum.error, "scheduledTaskLease.test");
const task = ScheduledTaskNames.StoreCommitmentsExternal;
const TTL_MS = 60_000;

class TestProviderDatabase extends ProviderDatabase {
	protected override async setupRedis(): Promise<void> {
		// intentionally empty
	}
}

describe("ProviderDatabase scheduled task lease", () => {
	let mongod: MongoMemoryServer;
	let db: TestProviderDatabase;

	beforeAll(async () => {
		mongod = await MongoMemoryServer.create({
			instance: { launchTimeout: 60_000 },
		});
		db = new TestProviderDatabase({
			mongo: { url: mongod.getUri(), dbname: "prosopo" },
			logger,
		});
		await db.connect();
		await db.getTables().schedulerLease.init();
	}, 90_000);

	afterAll(async () => {
		await db.close();
		await mongod.stop();
	}, 30_000);

	beforeEach(async () => {
		await db.getTables().schedulerLease.deleteMany({});
	});

	it("lets exactly one of many simultaneous callers take the lease", async () => {
		const holders = Array.from({ length: 20 }, (_, i) => `container-${i}`);
		const results = await Promise.all(
			holders.map((holder) =>
				db.acquireScheduledTaskLease(task, holder, TTL_MS),
			),
		);

		expect(results.filter(Boolean)).toHaveLength(1);
		const winner = holders[results.indexOf(true)];
		const stored = await db
			.getTables()
			.schedulerLease.findById(task)
			.lean<{ holder: string }>();
		expect(stored?.holder).toBe(winner);
	});

	it("lets the holder renew and refuses everyone else until it expires or is released", async () => {
		expect(await db.acquireScheduledTaskLease(task, "a", TTL_MS)).toBe(true);
		expect(await db.acquireScheduledTaskLease(task, "a", TTL_MS)).toBe(true);
		expect(await db.acquireScheduledTaskLease(task, "b", TTL_MS)).toBe(false);

		await db.releaseScheduledTaskLease(task, "b");
		expect(await db.acquireScheduledTaskLease(task, "b", TTL_MS)).toBe(false);

		await db.releaseScheduledTaskLease(task, "a");
		expect(await db.acquireScheduledTaskLease(task, "b", TTL_MS)).toBe(true);
	});

	it("hands an expired lease to the next caller", async () => {
		expect(await db.acquireScheduledTaskLease(task, "a", 1)).toBe(true);
		await new Promise((resolve) => setTimeout(resolve, 20));
		expect(await db.acquireScheduledTaskLease(task, "b", TTL_MS)).toBe(true);
		expect(await db.acquireScheduledTaskLease(task, "a", TTL_MS)).toBe(false);
	});

	it("keeps leases on different tasks independent", async () => {
		expect(await db.acquireScheduledTaskLease(task, "a", TTL_MS)).toBe(true);
		expect(
			await db.acquireScheduledTaskLease(
				ScheduledTaskNames.GetClientList,
				"b",
				TTL_MS,
			),
		).toBe(true);
	});
});
