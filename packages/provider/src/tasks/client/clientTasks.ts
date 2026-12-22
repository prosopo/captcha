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

import { createHash, createPrivateKey } from "node:crypto";
import { ProsopoError } from "@prosopo/common";
import { CaptchaDatabase, ClientDatabase } from "@prosopo/database";
import type { Logger } from "@prosopo/logger";
import {
	CaptchaType,
	type DecisionMachineCaptchaType,
	type DecisionMachineKind,
	type DecisionMachineLanguage,
	type DecisionMachineModuleSummary,
	DecisionMachineRuntime,
	DecisionMachineScope,
	type IUserSettings,
	type ProsopoConfigOutput,
	ScheduledTaskNames,
	ScheduledTaskStatus,
	type Tier,
	type UpdateDecisionMachineModuleResponseType,
} from "@prosopo/types";
import type {
	AudioCaptchaRecord,
	ClientRecord,
	DecisionMachineTarget,
	IProviderDatabase,
	IconOrderCaptchaRecord,
	PuzzleCaptchaRecord,
} from "@prosopo/types-database";
import { parseUrl } from "@prosopo/util";
import { CLOCK_SKEW_LEEWAY_SECONDS } from "@prosopo/util-crypto";
import { validateSiteKey } from "../../api/validateAddress.js";
import {
	invalidateAllDecisionMachineArtifactCaches,
	invalidateDecisionMachineScriptCache,
} from "../decisionMachine/decisionMachineRunner.js";
import { wasmMachineProblem } from "../decisionMachine/wasmMachine.js";

/**
 * How far back the sweep looks for interactive captcha records the streamer
 * failed to land. Older pending records were streamed at least once and age
 * out of the provider DB on their own.
 */
const INTERACTIVE_RESYNC_WINDOW_MS = 48 * 60 * 60 * 1000;

const isValidPrivateKey = (privateKeyString: string) => {
	const privateKey = Buffer.from(privateKeyString, "base64").toString("ascii");
	try {
		createPrivateKey({
			key: privateKey,
			format: "pem",
			type: "pkcs8",
		});
		return true;
	} catch (error) {
		return false;
	}
};

/**
 * Matches `text` against a pattern where `*` matches any run of characters.
 * Greedy two-pointer match, retrying from the last `*` on mismatch, so time
 * is bounded by pattern length times text length.
 */
export const matchesGlob = (pattern: string, text: string): boolean => {
	let p = 0;
	let t = 0;
	let starP = -1;
	let starT = 0;
	while (t < text.length) {
		if (p < pattern.length && pattern[p] === "*") {
			starP = p++;
			starT = t;
		} else if (p < pattern.length && pattern[p] === text[t]) {
			p++;
			t++;
		} else if (starP !== -1) {
			p = starP + 1;
			t = ++starT;
		} else {
			return false;
		}
	}
	while (p < pattern.length && pattern[p] === "*") p++;
	return p === pattern.length;
};

export const toDecisionMachineTarget = (
	scope: DecisionMachineScope,
	dappAccount?: string,
): DecisionMachineTarget => {
	if (scope === DecisionMachineScope.Global) {
		return { scope, dappAccount };
	}
	if (!dappAccount) {
		throw new ProsopoError({
			code: "INVALID_REQUEST",
			errorSite: "PROV-52",
			message: "BadRequest",
			context: { scope, dappAccount },
		});
	}
	return { scope, dappAccount };
};

interface RecordTimestamps {
	lastUpdatedTimestamp?: Date;
	storedAtTimestamp?: Date;
}

// lastUpdatedTimestamp and storedAtTimestamp are stamped by different machines;
// counting an update within the skew of the store as new only re-saves a record
// (idempotent), whereas a missed one would never be synced.
export const isRecordUpdated = (record: RecordTimestamps): boolean => {
	const { lastUpdatedTimestamp, storedAtTimestamp } = record;
	return (
		!lastUpdatedTimestamp ||
		!storedAtTimestamp ||
		lastUpdatedTimestamp.getTime() >
			storedAtTimestamp.getTime() - CLOCK_SKEW_LEEWAY_SECONDS * 1000
	);
};

const REQUIRED_MODULE_EXPORTS: ReadonlyArray<
	[string, WebAssembly.ImportExportKind]
> = [
	["memory", "memory"],
	["dm_alloc", "function"],
	["dm_evaluate", "function"],
	["dm_free", "function"],
];

/** Why a module can't be called by machines, or undefined if it can. */
const missingModuleExports = (bytes: Uint8Array): string | undefined => {
	let compiled: WebAssembly.Module;
	try {
		compiled = new WebAssembly.Module(bytes);
	} catch (error) {
		return error instanceof Error ? error.message : String(error);
	}
	const exported = WebAssembly.Module.exports(compiled);
	const missing = REQUIRED_MODULE_EXPORTS.filter(
		([name, kind]) =>
			!exported.some((entry) => entry.name === name && entry.kind === kind),
	).map(([name]) => name);
	return missing.length > 0
		? `Missing exports: ${missing.join(", ")}`
		: undefined;
};

export class ClientTaskManager {
	config: ProsopoConfigOutput;
	logger: Logger;
	providerDB: IProviderDatabase;
	captchaDB: CaptchaDatabase | undefined;
	constructor(
		config: ProsopoConfigOutput,
		logger: Logger,
		db: IProviderDatabase,
	) {
		this.config = config;
		this.logger = logger;
		this.providerDB = db;
	}

	/**
	 * @description Get the captcha database connection or create a new one
	 * @returns CaptchaDatabase
	 */
	getCaptchaDB(mongoCaptchaUri: string): CaptchaDatabase {
		if (this.captchaDB) {
			return this.captchaDB;
		}
		if (!this.captchaDB) {
			this.captchaDB = new CaptchaDatabase(
				mongoCaptchaUri,
				undefined,
				undefined,
				this.logger,
			);
		}
		return this.captchaDB;
	}

	/**
	 * @description Store commitments externally in the database (Sends image captcha data to the big Mongo Cloud DB)
	 * @param signal Aborted when the run has outlived its time limit; the sweep
	 * then stops, records the run as failed and drops its central DB client so
	 * an operation stuck on it is interrupted.
	 * @returns Promise<void>
	 */
	async storeCommitmentsExternal(signal?: AbortSignal): Promise<void> {
		if (!this.config.mongoCaptchaUri) {
			this.logger.info(() => ({ msg: "Mongo env not set" }));
			return;
		}

		const lastTask = await this.providerDB.getLastScheduledTaskStatus(
			ScheduledTaskNames.StoreCommitmentsExternal,
			ScheduledTaskStatus.Completed,
		);

		const taskID = await this.providerDB.createScheduledTaskStatus(
			ScheduledTaskNames.StoreCommitmentsExternal,
			ScheduledTaskStatus.Running,
		);

		const abandon = () => {
			this.logger.error(() => ({
				err: signal?.reason,
				msg: "Abandoning the external captcha storage sweep",
			}));
			this.captchaDB?.close().catch((err: unknown) => {
				this.logger.error(() => ({
					err,
					msg: "Failed to close the central DB client of an abandoned sweep",
				}));
			});
			this.captchaDB = undefined;
			this.providerDB
				.updateScheduledTaskStatus(taskID, ScheduledTaskStatus.Failed, {
					error: String(signal?.reason),
				})
				.catch((err: unknown) => {
					this.logger.error(() => ({
						err,
						msg: "Failed to record an abandoned sweep as failed",
					}));
				});
		};
		signal?.addEventListener("abort", abandon, { once: true });

		try {
			const BATCH_SIZE = 1000;
			const captchaDB = this.getCaptchaDB(this.config.mongoCaptchaUri);
			// Captured once at sweep start. Passed through to markXxxStored as
			// the guard cutoff so any record mutated after this point keeps
			// `pendingStage: true` and is picked up on the next sweep.
			const sweepStartedAt = new Date();

			// Process image commitments with cursor
			let processedCommitments = 0;

			await this.processBatchesWithCursor(
				async (afterId?: unknown) =>
					await this.providerDB.getUnstoredDappUserCommitments({
						limit: BATCH_SIZE,
						afterId,
					}),
				async (batch) => {
					const filteredBatch = (
						lastTask?.updated
							? batch.filter((commitment) => this.isRecordUpdated(commitment))
							: batch
					).filter((commitment) => commitment.id !== "");
					// Skip placeholder records — `storePendingImageCommitment`
					// inserts with `id: ""` until the user submits a solution.
					// Defense in depth: even if a stray placeholder slips into
					// the partial index, never pass `id: ""` to
					// markDappUserCommitmentsStored — Mongo collapses
					// `{ id: { $in: ["", "", ...] } }` to a single empty-string
					// bound and the IXSCAN on `id_-1` then walks every
					// empty-id document on the node (~100K rows).

					if (filteredBatch.length > 0) {
						await captchaDB.saveCaptchas({ imageCaptchaEvents: filteredBatch });
						await this.providerDB.markDappUserCommitmentsStored(
							filteredBatch.map((commitment) => commitment.id),
							sweepStartedAt,
						);
					}
					processedCommitments += filteredBatch.length;
				},
				(row) => (row as { _id?: unknown })._id,
				BATCH_SIZE,
				signal,
			);

			// Process PoW records with cursor
			let processedPowRecords = 0;
			await this.processBatchesWithCursor(
				async (afterId?: unknown) =>
					await this.providerDB.getUnstoredDappUserPoWCommitments({
						limit: BATCH_SIZE,
						afterId,
					}),
				async (batch) => {
					const filteredBatch = lastTask?.updated
						? batch.filter((record) => this.isRecordUpdated(record))
						: batch;

					if (filteredBatch.length > 0) {
						await captchaDB.saveCaptchas({ powCaptchaEvents: filteredBatch });
						await this.providerDB.markDappUserPoWCommitmentsStored(
							filteredBatch.map((record) => record.challenge),
							sweepStartedAt,
						);
					}
					processedPowRecords += filteredBatch.length;
				},
				(row) => (row as { _id?: unknown })._id,
				BATCH_SIZE,
				signal,
			);

			// process session records with cursor
			let processedSessionRecords = 0;
			await this.processBatchesWithCursor(
				async (afterId?: unknown) =>
					await this.providerDB.getUnstoredSessionRecords({
						limit: BATCH_SIZE,
						afterId,
					}),
				async (batch) => {
					const filteredBatch = lastTask?.updated
						? batch.filter((record) => this.isRecordUpdated(record))
						: batch;

					if (filteredBatch.length > 0) {
						await captchaDB.saveCaptchas({ sessionEvents: filteredBatch });
						await this.providerDB.markSessionRecordsStored(
							filteredBatch.map((record) => record.sessionId),
							sweepStartedAt,
						);
					}
					processedSessionRecords += filteredBatch.length;
				},
				(row) => (row as { _id?: unknown })._id,
				BATCH_SIZE,
				signal,
			);

			const interactiveSince = new Date(
				sweepStartedAt.getTime() - INTERACTIVE_RESYNC_WINDOW_MS,
			);
			const onlyUpdated = Boolean(lastTask?.updated);
			const processedPuzzleRecords = await this.resyncInteractiveRecords({
				captchaType: CaptchaType.puzzle,
				fetchBatch: (afterId) =>
					this.providerDB.getUnstoredPuzzleCaptchaRecords({
						limit: BATCH_SIZE,
						afterId,
						since: interactiveSince,
					}),
				save: (batch) => captchaDB.saveCaptchas({ puzzleCaptchaEvents: batch }),
				sweepStartedAt,
				onlyUpdated,
				batchSize: BATCH_SIZE,
				signal,
			});
			const processedIconOrderRecords = await this.resyncInteractiveRecords({
				captchaType: CaptchaType.iconOrder,
				fetchBatch: (afterId) =>
					this.providerDB.getUnstoredIconOrderCaptchaRecords({
						limit: BATCH_SIZE,
						afterId,
						since: interactiveSince,
					}),
				save: (batch) =>
					captchaDB.saveCaptchas({ iconOrderCaptchaEvents: batch }),
				sweepStartedAt,
				onlyUpdated,
				batchSize: BATCH_SIZE,
				signal,
			});
			const processedAudioRecords = await this.resyncInteractiveRecords({
				captchaType: CaptchaType.audio,
				fetchBatch: (afterId) =>
					this.providerDB.getUnstoredAudioCaptchaRecords({
						limit: BATCH_SIZE,
						afterId,
						since: interactiveSince,
					}),
				save: (batch) => captchaDB.saveCaptchas({ audioCaptchaEvents: batch }),
				sweepStartedAt,
				onlyUpdated,
				batchSize: BATCH_SIZE,
				signal,
			});

			await this.providerDB.updateScheduledTaskStatus(
				taskID,
				ScheduledTaskStatus.Completed,
				{
					data: {
						processedSessionRecords,
						processedCommitments,
						processedPowRecords,
						processedPuzzleRecords,
						processedIconOrderRecords,
						processedAudioRecords,
					},
				},
			);
			this.captchaDB?.close();
		} catch (e: unknown) {
			if (signal?.aborted) {
				return;
			}
			this.logger.error(() => ({
				err: e,
				msg: "Error processing client tasks",
			}));
			this.captchaDB?.close();
			await this.providerDB.updateScheduledTaskStatus(
				taskID,
				ScheduledTaskStatus.Failed,
				{ error: String(e) },
			);
		} finally {
			signal?.removeEventListener("abort", abandon);
		}
	}

	/**
	 * @description Get a list of client accounts and their settings from the client database
	 * @returns Promise<void>
	 */
	async getClientList(): Promise<void> {
		if (!this.config.mongoClientUri) {
			this.logger.info(() => ({ msg: "Mongo env not set" }));
			return;
		}

		const lastTask = await this.providerDB.getLastScheduledTaskStatus(
			ScheduledTaskNames.GetClientList,
			ScheduledTaskStatus.Completed,
		);

		const taskID = await this.providerDB.createScheduledTaskStatus(
			ScheduledTaskNames.GetClientList,
			ScheduledTaskStatus.Running,
		);

		try {
			const clientDB = new ClientDatabase(
				this.config.mongoClientUri,
				undefined, // expected to come from URI
				undefined, // expected to come from URI
				this.logger,
			);

			// Get updated client records within a ten minute window of the last completed task
			const tenMinuteWindow = 10 * 60 * 1000;

			// Handle non-existent or invalid last updated times (were previously numbers). Delete this code after a few runs.
			const updatedAtTimestamp = (() => {
				const raw = lastTask?.updated;
				if (!raw) return 0;
				const ts =
					raw instanceof Date ? raw.getTime() : Date.parse(String(raw));
				if (Number.isNaN(ts)) return 0;
				return Math.max(ts - tenMinuteWindow, 0);
			})();

			this.logger.info(() => ({
				msg: `Getting updated client records since ${new Date(updatedAtTimestamp).toDateString()}`,
			}));

			const newClientRecords =
				await clientDB.getUpdatedClients(updatedAtTimestamp);

			if (newClientRecords) {
				await this.providerDB.updateClientRecords(newClientRecords);
			}

			const revokedSiteKeys = await clientDB.getRevokedSiteKeys();
			await this.providerDB.removeClientRecords(revokedSiteKeys);

			await this.providerDB.updateScheduledTaskStatus(
				taskID,
				ScheduledTaskStatus.Completed,
				{
					data: {
						clientRecords: newClientRecords.length,
						revokedClientRecords: revokedSiteKeys.length,
					},
				},
			);
		} catch (e: unknown) {
			const getClientListError = new ProsopoError({
				code: "DB_QUERY_FAILED",
				errorSite: "PROV-51",
				message: "Unknown database error",
				cause: e,
			});
			this.logger.error(() => ({
				err: getClientListError,
				msg: "Error getting client list",
			}));
			await this.providerDB.updateScheduledTaskStatus(
				taskID,
				ScheduledTaskStatus.Failed,
				{ error: String(e) },
			);
		}
	}

	async registerSiteKey(
		siteKey: string,
		tier: Tier,
		settings: IUserSettings,
	): Promise<void> {
		validateSiteKey(siteKey);
		await this.providerDB.updateClientRecords([
			{
				account: siteKey,
				tier: tier,
				settings: settings,
			} as ClientRecord,
		]);
	}

	async registerSiteKeys(
		siteKeys: Array<{ siteKey: string; tier: Tier; settings: IUserSettings }>,
	): Promise<void> {
		const records: ClientRecord[] = [];
		for (const { siteKey, tier, settings } of siteKeys) {
			validateSiteKey(siteKey);
			records.push({
				account: siteKey,
				tier,
				settings,
			} as ClientRecord);
		}
		await this.providerDB.updateClientRecords(records);
	}

	async removeSiteKey(siteKey: string): Promise<void> {
		validateSiteKey(siteKey);
		await this.providerDB.removeClientRecords([siteKey]);
	}

	async removeSiteKeys(siteKeys: Array<{ siteKey: string }>): Promise<void> {
		const accounts: string[] = [];
		for (const { siteKey } of siteKeys) {
			validateSiteKey(siteKey);
			accounts.push(siteKey);
		}
		await this.providerDB.removeClientRecords(accounts);
	}

	async updateDecisionMachine({
		scope,
		dappAccount,
		runtime,
		source,
		language,
		name,
		version,
		captchaType,
		kind,
	}: DecisionMachineTarget & {
		runtime: DecisionMachineRuntime;
		source: string;
		language?: DecisionMachineLanguage;
		name?: string;
		version?: string;
		captchaType?: DecisionMachineCaptchaType;
		kind?: DecisionMachineKind;
	}): Promise<{
		scope: DecisionMachineScope;
		dappAccount?: string;
		kind?: DecisionMachineKind;
		updatedAt: string;
	}> {
		if (runtime === DecisionMachineRuntime.Wasm) {
			const problem = wasmMachineProblem(
				new Uint8Array(Buffer.from(source, "base64")),
				kind,
			);
			if (problem !== undefined) {
				throw new ProsopoError({
					code: "INVALID_REQUEST",
					errorSite: "PROV-105",
					message: "BadRequest",
					context: { scope, dappAccount, message: problem },
				});
			}
		}
		const now = new Date();
		await this.providerDB.upsertDecisionMachineArtifact({
			scope,
			dappAccount,
			kind,
			runtime,
			language,
			source,
			name,
			version,
			captchaType,
			createdAt: now,
			updatedAt: now,
		});

		// Flush both DM caches so the new artifact + source take effect on the
		// next request instead of waiting for TTL. Script cache is content-
		// addressed (a new source gets a new key) so `clear()` is defensive
		// against a source that reuses a prior SHA; the artifact cache is
		// keyed by (scope, kind, dappAccount) so a same-key overwrite would
		// otherwise return stale for up to 5 minutes.
		invalidateAllDecisionMachineArtifactCaches();
		invalidateDecisionMachineScriptCache();

		return {
			scope,
			dappAccount,
			kind,
			updatedAt: now.toISOString(),
		};
	}

	async getAllDecisionMachines(): Promise<
		{
			_id: string;
			scope: DecisionMachineScope;
			dappAccount?: string;
			kind?: DecisionMachineKind;
			runtime: DecisionMachineRuntime;
			language?: DecisionMachineLanguage;
			name?: string;
			version?: string;
			captchaType?: DecisionMachineCaptchaType;
			source: string;
			createdAt: string;
			updatedAt: string;
		}[]
	> {
		const artifacts = await this.providerDB.getAllDecisionMachineArtifacts();
		return artifacts.map((artifact) => ({
			_id: artifact._id.toString(),
			scope: artifact.scope,
			dappAccount: artifact.dappAccount,
			kind: artifact.kind,
			runtime: artifact.runtime,
			language: artifact.language,
			name: artifact.name,
			version: artifact.version,
			captchaType: artifact.captchaType,
			source: artifact.source,
			createdAt: artifact.createdAt.toISOString(),
			updatedAt: artifact.updatedAt.toISOString(),
		}));
	}

	async getDecisionMachine(id: string): Promise<{
		_id: string;
		scope: DecisionMachineScope;
		dappAccount?: string;
		kind?: DecisionMachineKind;
		runtime: DecisionMachineRuntime;
		language?: DecisionMachineLanguage;
		source: string;
		name?: string;
		version?: string;
		captchaType?: DecisionMachineCaptchaType;
		createdAt: string;
		updatedAt: string;
	}> {
		const artifact = await this.providerDB.getDecisionMachineArtifactById(id);
		if (!artifact) {
			throw new ProsopoError({
				code: "INVALID_REQUEST",
				errorSite: "PROV-53",
				message: "BadRequest",
				context: { id },
			});
		}
		return {
			_id: artifact._id.toString(),
			scope: artifact.scope,
			dappAccount: artifact.dappAccount,
			kind: artifact.kind,
			runtime: artifact.runtime,
			language: artifact.language,
			source: artifact.source,
			name: artifact.name,
			version: artifact.version,
			captchaType: artifact.captchaType,
			createdAt: artifact.createdAt.toISOString(),
			updatedAt: artifact.updatedAt.toISOString(),
		};
	}

	async removeDecisionMachine(id: string): Promise<{
		success: boolean;
		deletedId: string;
	}> {
		const success = await this.providerDB.removeDecisionMachineArtifact(id);
		if (!success) {
			throw new ProsopoError({
				code: "INVALID_REQUEST",
				errorSite: "PROV-54",
				message: "BadRequest",
				context: { id, message: "Decision machine not found" },
			});
		}
		invalidateAllDecisionMachineArtifactCaches();
		invalidateDecisionMachineScriptCache();
		return {
			success,
			deletedId: id,
		};
	}

	async updateDecisionMachineModule({
		name,
		version,
		wasm,
	}: {
		name: string;
		version: string;
		wasm: string;
	}): Promise<UpdateDecisionMachineModuleResponseType> {
		const bytes = new Uint8Array(Buffer.from(wasm, "base64"));
		const missing = missingModuleExports(bytes);
		if (missing !== undefined) {
			throw new ProsopoError({
				code: "INVALID_REQUEST",
				errorSite: "PROV-104",
				message: "BadRequest",
				context: { name, message: missing },
			});
		}
		const sha256 = createHash("sha256").update(bytes).digest("hex");
		await this.providerDB.upsertDecisionMachineModule({
			name,
			version,
			sha256,
			wasm: bytes,
		});
		invalidateAllDecisionMachineArtifactCaches();
		return {
			name,
			version,
			sha256,
			bytes: bytes.byteLength,
			updatedAt: new Date().toISOString(),
		};
	}

	async getAllDecisionMachineModules(): Promise<
		DecisionMachineModuleSummary[]
	> {
		const modules = await this.providerDB.getAllDecisionMachineModules();
		return modules.map(
			({ name, version, sha256, wasm, createdAt, updatedAt }) => ({
				name,
				version,
				sha256,
				bytes: wasm.byteLength,
				createdAt: createdAt.toISOString(),
				updatedAt: updatedAt.toISOString(),
			}),
		);
	}

	async removeDecisionMachineModule(name: string): Promise<{
		success: boolean;
		name: string;
	}> {
		const success = await this.providerDB.removeDecisionMachineModule(name);
		invalidateAllDecisionMachineArtifactCaches();
		return { success, name };
	}

	async removeAllDecisionMachines(): Promise<{
		success: boolean;
		deletedCount: number;
	}> {
		const deletedCount =
			await this.providerDB.removeAllDecisionMachineArtifacts();
		invalidateAllDecisionMachineArtifactCaches();
		invalidateDecisionMachineScriptCache();
		return {
			success: true,
			deletedCount,
		};
	}
	/**
	 * Matches a request referrer against an allowed domain pattern.
	 * Supports global '*', subdomain '*.example.com', glob '*example*',
	 * plain domains (exact or subdomain), and 'localhost'.
	 */
	domainPatternMatcher(referrer: string, clientDomain: string): boolean {
		if (!referrer || !clientDomain) return false;
		try {
			const referrerHost = parseUrl(referrer).hostname.replace(/\.$/, "");
			const pattern = clientDomain.trim().toLowerCase();

			// Global wildcard
			if (pattern === "*") return true;

			// Localhost allowance
			if (pattern === "localhost") {
				return (
					referrerHost === "localhost" || referrerHost.startsWith("localhost:")
				);
			}

			// Subdomain wildcard: *.example.com
			if (pattern.startsWith("*.")) {
				const suffix = pattern.slice(2);
				const allowed = parseUrl(suffix).hostname.replace(/\.$/, "");
				return referrerHost.endsWith(`.${allowed}`) || referrerHost === allowed;
			}

			// General glob pattern. Matched without a regex: patterns are
			// customer-controlled and `.*` runs backtrack exponentially.
			if (pattern.includes("*")) {
				return matchesGlob(pattern, referrerHost.toLowerCase());
			}

			// Exact or subdomain match for plain domains
			const allowedHost = parseUrl(pattern).hostname.replace(/\.$/, "");
			return (
				referrerHost === allowedHost || referrerHost.endsWith(`.${allowedHost}`)
			);
		} catch (e) {
			this.logger.error(() => ({
				msg: "Error in domainPatternMatcher",
				data: { referrer, clientDomain },
			}));
			return false;
		}
	}

	/**
	 * Re-send pending interactive captcha records to the central DB. These
	 * phases run last: they only catch what the streamer missed, so they must
	 * not starve the phases above.
	 */
	private async resyncInteractiveRecords<
		T extends PuzzleCaptchaRecord | IconOrderCaptchaRecord | AudioCaptchaRecord,
	>({
		captchaType,
		fetchBatch,
		save,
		sweepStartedAt,
		onlyUpdated,
		batchSize,
		signal,
	}: {
		captchaType: CaptchaType.puzzle | CaptchaType.iconOrder | CaptchaType.audio;
		fetchBatch: (afterId?: unknown) => Promise<T[]>;
		save: (batch: T[]) => Promise<void>;
		sweepStartedAt: Date;
		onlyUpdated: boolean;
		batchSize: number;
		signal?: AbortSignal;
	}): Promise<number> {
		let processed = 0;
		await this.processBatchesWithCursor(
			fetchBatch,
			async (batch) => {
				const filteredBatch = onlyUpdated
					? batch.filter((record) => this.isRecordUpdated(record))
					: batch;
				if (filteredBatch.length > 0) {
					await save(filteredBatch);
					await this.providerDB.markInteractiveCaptchaRecordsStored(
						captchaType,
						filteredBatch.map((record) => record.challenge),
						sweepStartedAt,
					);
				}
				processed += filteredBatch.length;
			},
			(row) => (row as { _id?: unknown })._id,
			batchSize,
			signal,
		);
		return processed;
	}

	private isRecordUpdated(record: RecordTimestamps): boolean {
		return isRecordUpdated(record);
	}

	/**
	 * Drive a keyset-paginated sweep. Each iteration passes the `_id` of the
	 * previous batch's last row to `fetchBatch` so the query resumes from
	 * `_id > afterId` — see `getUnstoredDappUserCommitments` for why we
	 * moved off `skip(N)`. `getLastId` extracts the resumption cursor from
	 * a batch row; both `PoWCaptchaRecord` and `UserCommitmentRecord` are
	 * `mongoose.Document` subtypes so `_id` is always present at runtime
	 * even though our stored types don't spell it out.
	 *
	 * A short page means the sweep has reached the tail, so it stops there.
	 * Rows keep joining the tail while the sweep runs (new records, and
	 * records re-flagged by an update a second after they were streamed).
	 * Chasing them one tiny batch at a time, each paying a full round trip
	 * to the central DB, can keep one phase running for over an hour on a
	 * busy node and starve the phases after it. The next sweep picks them up.
	 */
	private async processBatchesWithCursor<T>(
		fetchBatch: (afterId?: unknown) => Promise<T[]>,
		processBatch: (batch: T[]) => Promise<void>,
		getLastId: (row: T) => unknown,
		batchSize: number,
		signal?: AbortSignal,
	): Promise<void> {
		let afterId: unknown | undefined;
		while (true) {
			signal?.throwIfAborted();
			const batch = await fetchBatch(afterId);
			if (!batch.length) break;

			await processBatch(batch);
			if (batch.length < batchSize) break;
			const last = batch[batch.length - 1];
			if (last === undefined) break;
			const nextId = getLastId(last);
			if (nextId === undefined) break;
			afterId = nextId;
		}
	}
}
