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

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { getLogger } from "@prosopo/logger";
import type {
	SpamEmailDomainChanges,
	SpamEmailDomainSyncStore,
	StoredSpamEmailDomain,
} from "@prosopo/types-database";
import { describe, expect, it, vi } from "vitest";
import { syncSpamEmailDomains } from "../../../../tasks/spam/updateSpamEmailDomains.js";

const lists = new Map<string, string>([
	["https://lists.test/block", "listed.test\nstill-listed.test\n"],
	["https://lists.test/allow", "allowed.test\n"],
]);

vi.mock("@prosopo/util/node", () => ({
	cacheFile: async (
		cacheDir: string,
		url: string,
		_logger: unknown,
		prefix: string,
		suffix: string,
	): Promise<string> => {
		const file = path.join(cacheDir, `${prefix}${suffix}`);
		fs.writeFileSync(file, lists.get(url) ?? "");
		return file;
	},
}));

const NOW = new Date("2026-12-15T00:00:00Z");
const DAY_MS = 24 * 60 * 60 * 1000;

const storeWith = (
	rows: StoredSpamEmailDomain[],
): SpamEmailDomainSyncStore & { written: SpamEmailDomainChanges[] } => {
	const written: SpamEmailDomainChanges[] = [];
	return {
		written,
		async *getAllSpamEmailDomains(): AsyncIterable<StoredSpamEmailDomain> {
			yield* rows;
		},
		async writeSpamEmailDomainChanges(
			changes: SpamEmailDomainChanges,
		): Promise<void> {
			written.push(changes);
		},
	};
};

const options = (dryRun: boolean) => ({
	blocklistUrls: ["https://lists.test/block"],
	allowlistUrls: ["https://lists.test/allow"],
	expiryDays: 14,
	dryRun,
	cacheDir: fs.mkdtempSync(path.join(os.tmpdir(), "spam-sync-")),
	now: NOW,
});

const rows: StoredSpamEmailDomain[] = [
	{
		domain: "still-listed.test",
		sources: ["https://lists.test/block"],
		firstSeenAt: NOW,
	},
	{
		domain: "dropped.test",
		sources: [],
		firstSeenAt: NOW,
		missingSince: new Date(NOW.getTime() - 15 * DAY_MS),
	},
	{
		domain: "allowed.test",
		sources: ["https://lists.test/block"],
		firstSeenAt: NOW,
	},
];

describe("syncSpamEmailDomains", () => {
	it("writes the plan to any store that can read and write its domains", async () => {
		const store = storeWith(rows);
		const plan = await syncSpamEmailDomains(
			store,
			getLogger("error", import.meta.url),
			options(false),
		);
		expect(store.written).toHaveLength(1);
		expect(plan.inserts.map((change) => change.domain)).toEqual([
			"listed.test",
		]);
		expect([...plan.deletes].sort()).toEqual(["allowed.test", "dropped.test"]);
	});

	it("writes nothing on a dry run", async () => {
		const store = storeWith(rows);
		const plan = await syncSpamEmailDomains(
			store,
			getLogger("error", import.meta.url),
			options(true),
		);
		expect(store.written).toHaveLength(0);
		expect(plan.deletes).toHaveLength(2);
	});
});
