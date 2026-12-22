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

import { ProsopoError } from "@prosopo/common";
import { type Logger, getLogger } from "@prosopo/logger";
import {
	type AudioCaptchaRecord,
	type CaptchaProperties,
	type ICaptchaDatabase,
	type IconOrderCaptchaRecord,
	type PoWCaptchaRecord,
	type PuzzleCaptchaRecord,
	type SaveCaptchasArgs,
	StoredAudioCaptchaRecordSchema,
	StoredIconOrderCaptchaRecordSchema,
	StoredPoWCaptchaRecordSchema,
	StoredPuzzleCaptchaRecordSchema,
	type StoredSession,
	StoredSessionRecordSchema,
	StoredUserCommitmentRecordSchema,
	type Tables,
	type UserCommitmentRecord,
} from "@prosopo/types-database";
import { Decimal128, Long } from "bson";

// Duck-typed check for BSON Long. Avoids `instanceof Long` because the
// MongoDB driver uses its bundled `bson` copy when deserialising, and
// hoisting differences across npm trees can put the `Long` class from
// this file's import on a different identity than the one stamped on
// the lean-doc values — which would silently skip the normalisation.
const isBsonLong = (value: unknown): boolean =>
	typeof value === "object" &&
	value !== null &&
	"_bsontype" in value &&
	(value as { _bsontype: string })._bsontype === "Long";
import type { AnyBulkWriteOperation, QueryFilter } from "mongoose";
import {
	type MongoConnectionTimeouts,
	MongoDatabase,
	reconcileIndexes,
} from "../base/index.js";

const logger = getLogger("info", "database:captcha");

enum TableNames {
	frictionlessToken = "frictionlessToken",
	session = "session",
	commitment = "commitment",
	powcaptcha = "powcaptcha",
	puzzlecaptcha = "puzzlecaptcha",
	audiocaptcha = "audiocaptcha",
	iconordercaptcha = "iconordercaptcha",
}

const CAPTCHA_TABLES = [
	{
		collectionName: TableNames.session,
		modelName: "Session",
		schema: StoredSessionRecordSchema,
	},
	{
		collectionName: TableNames.powcaptcha,
		modelName: "PowCaptcha",
		schema: StoredPoWCaptchaRecordSchema,
	},
	{
		collectionName: TableNames.commitment,
		modelName: "UserCommitment",
		schema: StoredUserCommitmentRecordSchema,
	},
	{
		collectionName: TableNames.puzzlecaptcha,
		modelName: "PuzzleCaptcha",
		schema: StoredPuzzleCaptchaRecordSchema,
	},
	{
		collectionName: TableNames.audiocaptcha,
		modelName: "AudioCaptcha",
		schema: StoredAudioCaptchaRecordSchema,
	},
	{
		collectionName: TableNames.iconordercaptcha,
		modelName: "IconOrderCaptcha",
		schema: StoredIconOrderCaptchaRecordSchema,
	},
];

export const toCentralRecord = <
	T extends { _id?: unknown; storedAtTimestamp?: Date },
>(
	record: T,
): Omit<T, "_id" | "storedAtTimestamp"> => {
	const { _id, storedAtTimestamp, ...centralRecord } = record;
	return centralRecord;
};

export const toCentralSession = (
	record: StoredSession,
): Omit<StoredSession, "_id" | "storedAtTimestamp" | "token"> => {
	const { token, ...centralSession } = toCentralRecord(record);
	return centralSession;
};

/**
 * Bulk ops that write a provider snapshot of an interactive captcha record
 * without letting an older snapshot replace a newer one.
 *
 * A provider streams a snapshot after every write to a record without waiting
 * for the last one to land, and the sweep may resend it later, so snapshots
 * arrive in any order. The first op only creates the document; the second
 * applies the snapshot only if it is at least as new as the stored copy.
 */
export const interactiveRecordWrites = <
	T extends { challenge: string; lastUpdatedTimestamp?: Date },
>(
	doc: T,
): AnyBulkWriteOperation<T>[] => {
	const { challenge, lastUpdatedTimestamp } = doc;
	if (!lastUpdatedTimestamp) {
		return [
			{
				updateOne: {
					filter: { challenge },
					update: { $set: doc },
					upsert: true,
				},
			},
		];
	}
	return [
		{
			updateOne: {
				filter: { challenge },
				update: { $setOnInsert: doc },
				upsert: true,
			},
		},
		{
			updateOne: {
				filter: {
					challenge,
					$or: [
						{ lastUpdatedTimestamp: { $exists: false } },
						{ lastUpdatedTimestamp: { $lte: lastUpdatedTimestamp } },
					],
				},
				update: { $set: doc },
			},
		},
	];
};

export class CaptchaDatabase extends MongoDatabase implements ICaptchaDatabase {
	tables: Tables<TableNames>;
	private indexesEnsured = false;

	constructor(
		url: string,
		dbname?: string,
		authSource?: string,
		logger?: Logger,
		timeouts?: MongoConnectionTimeouts,
	) {
		super(url, dbname, authSource, logger, timeouts);
		this.tables = {} as Tables<TableNames>;
	}

	override async connect(): Promise<void> {
		await super.connect();

		CAPTCHA_TABLES.map(({ collectionName, modelName, schema }) => {
			if (this.connection) {
				this.tables[collectionName] = this.connection.model(modelName, schema);
			}
		});
	}

	getTables(): Tables<TableNames> {
		if (!this.tables) {
			throw new ProsopoError({
				code: "DB_UNAVAILABLE",
				errorSite: "DBSE-2",
				message: "Tables undefined",
				context: { failedFuncName: this.getTables.name },
			});
		}
		return this.tables;
	}

	async ensureIndexes(): Promise<void> {
		if (!this.indexesEnsured && this.connected) {
			await Promise.all(
				CAPTCHA_TABLES.map(async ({ collectionName }) => {
					try {
						const result = await reconcileIndexes(this.tables[collectionName], {
							dropUndeclared: false,
						});
						if (result.failed.length > 0) {
							this.logger.warn(() => ({
								msg: `Error creating indexes for collection ${collectionName}`,
								data: result,
							}));
						} else {
							this.logger.info(() => ({
								msg: `Indexes ensured for collection ${collectionName}`,
								data: result,
							}));
						}
					} catch (err) {
						this.logger.warn(() => ({
							err,
							msg: `Error creating indexes for collection ${collectionName}`,
						}));
					}
				}),
			);
		} else if (!this.connected) {
			this.logger.info(() => ({
				msg: "Skipping index creation as not connected",
			}));
		}
		this.indexesEnsured = true;
	}

	/**
	 * Convert a BSON `Long` (which Mongoose's Decimal128 caster rejects)
	 * into a Decimal128 with the *unsigned* numeric value — so a Long
	 * representing an IPv6 lower half with bit 63 set (signed Long shows
	 * as a negative integer) converts to a positive Decimal128 that
	 * matches what `bigint→string→Decimal128` would have produced if the
	 * schema setter had run on the original write.
	 *
	 * Production background: pipeline-form updates (`updateOne(filter,
	 * [{ $set: ... }])`) bypass Mongoose schema casting, so a `bigint`
	 * passed for an IP half is serialised by the driver as BSON Int64
	 * (Long) instead of going through the `Decimal128` setter. The
	 * central-streaming sweep below reads those docs via `.lean()` and
	 * tries to replay them with `bulkWrite`, but `bulkWrite` also skips
	 * setters — so the cast fires raw and throws. Normalising the lean
	 * doc here is the only place that's guaranteed to run before the
	 * bulkWrite sees it.
	 */
	private static normaliseCompositeIp<
		T extends { lower?: unknown; upper?: unknown } | undefined,
	>(ip: T): T {
		if (!ip) return ip;
		const normaliseHalf = (v: unknown): unknown => {
			if (isBsonLong(v)) {
				const lng = v as { low: number; high: number };
				return Decimal128.fromString(
					Long.fromBits(lng.low, lng.high, true).toString(),
				);
			}
			return v;
		};
		return {
			...ip,
			lower: normaliseHalf(ip.lower),
			upper: normaliseHalf(ip.upper),
		};
	}

	private static normaliseDocCompositeIps<
		T extends {
			ipAddress?: { lower?: unknown; upper?: unknown };
			providedIp?: { lower?: unknown; upper?: unknown };
		},
	>(doc: T): T {
		return {
			...doc,
			ipAddress: CaptchaDatabase.normaliseCompositeIp(doc.ipAddress),
			providedIp: CaptchaDatabase.normaliseCompositeIp(doc.providedIp),
		};
	}

	async saveCaptchas({
		sessionEvents = [],
		imageCaptchaEvents = [],
		powCaptchaEvents = [],
		puzzleCaptchaEvents = [],
		iconOrderCaptchaEvents = [],
		audioCaptchaEvents = [],
	}: SaveCaptchasArgs) {
		await this.connect();
		if (sessionEvents.length) {
			// Upsert by sessionId (same pattern as image/pow/puzzle below).
			// Was intentionally swapped to `insertOne` in #1811 back when
			// sessionIds were bare UUIDs: two pronodes could roll the same
			// id, and an upsert-by-sessionId would let the second pronode's
			// `$set` clobber the first pronode's session record. Insert-only
			// preserved both docs at the cost of accepting duplicates.
			//
			// Now every sessionId is `pronode<N>-<uuidv4>` (see
			// `getSessionIDPrefix` in frictionlessTasks.ts), so cross-pronode
			// collision is impossible and within a single pronode the uuidv4
			// collision probability is 2^-122 — the only doc this upsert
			// can `$set` over is one the same pronode wrote earlier for the
			// same session. Safe to restore.
			//
			// The bug this actually fixes: `saveCaptchas` is called from the
			// sweep in `clientTasks.storeCommitmentsExternal`, which drains
			// records marked "unstored" from local Mongo. The same central
			// collection is also written fire-and-forget by
			// `CentralDbStreamer.streamSessionRecord` from
			// `ProviderDatabase.storeSessionRecord`. Every time the sweep
			// picked up a record the streamer had already landed on central,
			// the old `insertOne` wrote a duplicate. In a live 1h snapshot
			// of `captchastorage.sessions` ~64% of sessionIds have 2+ docs
			// and up to 7 have been observed on a single sessionId.
			const result = await this.tables.session.bulkWrite(
				sessionEvents.map((document) => {
					const normalised = CaptchaDatabase.normaliseDocCompositeIps(
						toCentralSession(document),
					);
					return {
						updateOne: {
							filter: { sessionId: normalised.sessionId },
							update: { $set: normalised },
							upsert: true,
						},
					};
				}),
			);
			logger.info(() => ({
				data: {
					upsertedCount: result.upsertedCount,
					matchedCount: result.matchedCount,
					modifiedCount: result.modifiedCount,
					totalProcessed: sessionEvents.length,
				},
				msg: "Mongo Saved Session Events",
			}));
		}

		if (imageCaptchaEvents.length) {
			const result = await this.tables.commitment.bulkWrite(
				imageCaptchaEvents.map((doc) => {
					const normalised = CaptchaDatabase.normaliseDocCompositeIps(
						toCentralRecord(doc),
					);
					return {
						updateOne: {
							filter: { id: normalised.id },
							update: { $set: normalised },
							upsert: true,
						},
					};
				}),
			);
			logger.info(() => ({
				data: {
					upsertedCount: result.upsertedCount,
					matchedCount: result.matchedCount,
					modifiedCount: result.modifiedCount,
					totalProcessed: imageCaptchaEvents.length,
				},
				msg: "Mongo Saved Image Events",
			}));
		}
		if (powCaptchaEvents.length) {
			const result = await this.tables.powcaptcha.bulkWrite(
				powCaptchaEvents.map((doc) => {
					const normalised = CaptchaDatabase.normaliseDocCompositeIps(
						toCentralRecord(doc),
					);
					return {
						updateOne: {
							filter: { challenge: normalised.challenge },
							update: { $set: normalised },
							upsert: true,
						},
					};
				}),
			);
			logger.info(() => ({
				data: {
					upsertedCount: result.upsertedCount,
					matchedCount: result.matchedCount,
					modifiedCount: result.modifiedCount,
					totalProcessed: powCaptchaEvents.length,
				},
				msg: "Mongo Saved PoW Events",
			}));
		}

		await this.upsertChallengeRecords(
			TableNames.puzzlecaptcha,
			puzzleCaptchaEvents,
			"Mongo Saved Puzzle Events",
		);
		await this.upsertChallengeRecords(
			TableNames.audiocaptcha,
			audioCaptchaEvents,
			"Mongo Saved Audio Events",
		);
		await this.upsertChallengeRecords(
			TableNames.iconordercaptcha,
			iconOrderCaptchaEvents,
			"Mongo Saved Icon Order Events",
		);

		await this.close();
	}

	private async upsertChallengeRecords(
		table:
			| TableNames.puzzlecaptcha
			| TableNames.iconordercaptcha
			| TableNames.audiocaptcha,
		records: (
			| PuzzleCaptchaRecord
			| IconOrderCaptchaRecord
			| AudioCaptchaRecord
		)[],
		msg: string,
	): Promise<void> {
		if (!records.length) {
			return;
		}
		const result = await this.tables[table].bulkWrite(
			records.flatMap((doc) =>
				interactiveRecordWrites(
					CaptchaDatabase.normaliseDocCompositeIps(toCentralRecord(doc)),
				),
			),
		);
		logger.info(() => ({
			data: {
				upsertedCount: result.upsertedCount,
				matchedCount: result.matchedCount,
				modifiedCount: result.modifiedCount,
				totalProcessed: records.length,
			},
			msg,
		}));
	}

	async getCaptchas(
		filter: QueryFilter<CaptchaProperties> = {},
		limit = 100,
	): Promise<{
		userCommitmentRecords: UserCommitmentRecord[];
		powCaptchaRecords: PoWCaptchaRecord[];
		puzzleCaptchaRecords: PuzzleCaptchaRecord[];
		audioCaptchaRecords: AudioCaptchaRecord[];
		iconOrderCaptchaRecords: IconOrderCaptchaRecord[];
	}> {
		await this.connect();

		try {
			const commitmentResults = await this.tables.commitment
				.find(filter)
				.limit(limit)
				.lean<UserCommitmentRecord[]>();

			const powCaptchaResults = await this.tables.powcaptcha
				.find(filter)
				.limit(limit)
				.lean<PoWCaptchaRecord[]>();

			const puzzleCaptchaResults = await this.tables.puzzlecaptcha
				.find(filter)
				.limit(limit)
				.lean<PuzzleCaptchaRecord[]>();

			const audioCaptchaResults = await this.tables.audiocaptcha
				.find(filter)
				.limit(limit)
				.lean<AudioCaptchaRecord[]>();

			const iconOrderCaptchaResults = await this.tables.iconordercaptcha
				.find(filter)
				.limit(limit)
				.lean<IconOrderCaptchaRecord[]>();

			return {
				userCommitmentRecords: commitmentResults,
				powCaptchaRecords: powCaptchaResults,
				puzzleCaptchaRecords: puzzleCaptchaResults,
				audioCaptchaRecords: audioCaptchaResults,
				iconOrderCaptchaRecords: iconOrderCaptchaResults,
			};
		} catch (error) {
			throw new ProsopoError({
				code: "DB_QUERY_FAILED",
				errorSite: "DBSE-3",
				cause: error,
				context: { filter, limit, failedFuncName: this.getCaptchas.name },
			});
		} finally {
			await this.close();
		}
	}
}
