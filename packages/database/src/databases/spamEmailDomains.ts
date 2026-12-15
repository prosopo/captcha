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

import type {
	SpamEmailDomain,
	SpamEmailDomainChanges,
	SpamEmailDomainRecord,
	SpamEmailDomainUpdate,
	StoredSpamEmailDomain,
} from "@prosopo/types-database";
import type { Model, Types } from "mongoose";

const SPAM_EMAIL_DOMAIN_WRITE_BATCH = 1000;

export async function* readSpamEmailDomains(
	table: Model<SpamEmailDomainRecord>,
): AsyncIterable<StoredSpamEmailDomain> {
	const records = table
		.find(
			{},
			{
				_id: 1,
				domain: 1,
				sources: 1,
				firstSeenAt: 1,
				missingSince: 1,
				manual: 1,
				allow: 1,
			},
		)
		.lean<SpamEmailDomain & { _id: Types.ObjectId }>()
		.cursor();
	for await (const { _id, firstSeenAt, ...record } of records) {
		// Rows written before firstSeenAt existed were inserted when first seen.
		yield { ...record, firstSeenAt: firstSeenAt ?? _id.getTimestamp() };
	}
}

/**
 * Applies a spam email domain sync in small unordered batches, so the first
 * sync after a schema change, which touches every row, never holds write
 * locks for long. Hand-added rows are excluded in the filter as well, in
 * case one was added between planning and writing.
 */
export const writeSpamEmailDomainChanges = async (
	table: Model<SpamEmailDomainRecord>,
	changes: SpamEmailDomainChanges,
): Promise<void> => {
	const notHandAdded = { manual: { $ne: true }, allow: { $ne: true } };
	const toOp = (change: SpamEmailDomainUpdate, upsert: boolean) => ({
		updateOne: {
			filter: upsert
				? { domain: change.domain }
				: { domain: change.domain, ...notHandAdded },
			update:
				change.missingSince === null
					? {
							$set: {
								sources: change.sources,
								firstSeenAt: change.firstSeenAt,
							},
							$unset: { missingSince: "" },
						}
					: {
							$set: {
								sources: change.sources,
								firstSeenAt: change.firstSeenAt,
								missingSince: change.missingSince,
							},
						},
			upsert,
		},
	});
	const ops = [
		...changes.inserts.map((change) => toOp(change, true)),
		...changes.updates.map((change) => toOp(change, false)),
	];
	for (let i = 0; i < ops.length; i += SPAM_EMAIL_DOMAIN_WRITE_BATCH) {
		await table.bulkWrite(ops.slice(i, i + SPAM_EMAIL_DOMAIN_WRITE_BATCH), {
			ordered: false,
		});
	}
	for (
		let i = 0;
		i < changes.deletes.length;
		i += SPAM_EMAIL_DOMAIN_WRITE_BATCH
	) {
		await table.deleteMany({
			domain: {
				$in: changes.deletes.slice(i, i + SPAM_EMAIL_DOMAIN_WRITE_BATCH),
			},
			...notHandAdded,
		});
	}
};
