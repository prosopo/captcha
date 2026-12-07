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
import { type Logger, getLogger } from "@prosopo/logger";
import {
	CaptchaType,
	DecisionMachineLanguage,
	DecisionMachineRuntime,
	DecisionMachineScope,
	type PoWCaptchaStored,
	type ProsopoConfigOutput,
	ScheduledTaskNames,
	type ScheduledTaskResult,
	ScheduledTaskStatus,
	Tier,
	type UserCommitment,
} from "@prosopo/types";
import {
	type IProviderDatabase,
	type IconOrderCaptchaRecord,
	type PoWCaptchaRecord,
	type ScheduledTaskRecord,
	ScheduledTaskSchema,
	type UserCommitmentRecord,
} from "@prosopo/types-database";
import { Types } from "mongoose";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	ClientTaskManager,
	isRecordUpdated,
	matchesGlob,
	toDecisionMachineTarget,
} from "../../../../tasks/client/clientTasks.js";
import {
	invalidateAllDecisionMachineArtifactCaches,
	invalidateDecisionMachineScriptCache,
} from "../../../../tasks/decisionMachine/decisionMachineRunner.js";

vi.mock(
	"../../../../tasks/decisionMachine/decisionMachineRunner.js",
	async (
		importOriginal: () => Promise<
			typeof import("../../../../tasks/decisionMachine/decisionMachineRunner.js")
		>,
	) => {
		const actual = await importOriginal();
		return {
			...actual,
			invalidateAllDecisionMachineArtifactCaches: vi.fn(
				actual.invalidateAllDecisionMachineArtifactCaches,
			),
			invalidateDecisionMachineScriptCache: vi.fn(
				actual.invalidateDecisionMachineScriptCache,
			),
		};
	},
);

const loggerOuter = getLogger("info", "test:client-tasks");

type TestScheduledTaskRecord = Pick<
	ScheduledTaskRecord,
	"updated" | "_id" | "status" | "processName"
>;

vi.mock(
	"@prosopo/database",
	async (
		importOriginal: () => // biome-ignore lint/suspicious/noExplicitAny: <explanation>
			| Record<string, any>
			// biome-ignore lint/suspicious/noExplicitAny: <explanation>
			| PromiseLike<Record<string, any>>,
	) => {
		// biome-ignore lint/suspicious/noExplicitAny: <explanation>
		const actual = (await importOriginal()) as Record<string, any>;

		class MockCaptchaDatabase {
			// biome-ignore lint/suspicious/noExplicitAny: <explanation>
			logger: any;

			constructor() {
				const mockLogger = {
					debug: vi
						.fn()
						.mockImplementation(loggerOuter.debug.bind(loggerOuter)),
					log: vi.fn().mockImplementation(loggerOuter.log.bind(loggerOuter)),
					info: vi.fn().mockImplementation(loggerOuter.info.bind(loggerOuter)),
					error: vi
						.fn()
						.mockImplementation(loggerOuter.error.bind(loggerOuter)),
					trace: vi
						.fn()
						.mockImplementation(loggerOuter.trace.bind(loggerOuter)),
					fatal: vi
						.fn()
						.mockImplementation(loggerOuter.fatal.bind(loggerOuter)),
					warn: vi.fn().mockImplementation(loggerOuter.warn.bind(loggerOuter)),
				} as unknown as Logger;
				this.logger = mockLogger;
			}

			connect() {
				return vi.fn();
			}

			saveCaptchas() {
				return vi.fn(() => {
					console.log("mock of savecaptchas");
				});
			}

			async close(): Promise<void> {}
		}

		return {
			...actual,
			CaptchaDatabase: MockCaptchaDatabase,
		};
	},
);

describe("ClientTaskManager", () => {
	let config: ProsopoConfigOutput;
	let logger: Logger;
	let providerDB: IProviderDatabase;
	let clientTaskManager: ClientTaskManager;
	// biome-ignore lint/suspicious/noExplicitAny: <explanation>
	const collections: Record<string, any> = {};

	beforeEach(() => {
		const mockLogger = {
			info: vi.fn().mockImplementation(console.info),
			debug: vi.fn().mockImplementation(console.debug),
			error: vi.fn().mockImplementation(console.error),
		};

		config = {
			mongoEventsUri: "mongodb://localhost:27017/events",
			mongoCaptchaUri: "mongodb://localhost:27017/captchas",
		} as ProsopoConfigOutput;

		logger = mockLogger as unknown as Logger;

		collections.schedulers = {} as {
			records: Record<string, TestScheduledTaskRecord>;
			nextID: number;
			time: number;
		};
		collections.schedulers.records = {} as {
			number: TestScheduledTaskRecord;
		};
		collections.schedulers.nextID = 0;
		collections.schedulers.time = 0;

		providerDB = {
			storeDataset: vi.fn(),
			getUnstoredFrictionlessTokenRecords: vi.fn().mockResolvedValue([]),
			markFrictionlessTokenRecordsStored: vi.fn(),
			getUnstoredSessionRecords: vi.fn().mockResolvedValue([]),
			markSessionRecordsStored: vi.fn(),
			getUnstoredDappUserCommitments: vi.fn().mockResolvedValue([]),
			markDappUserCommitmentsStored: vi.fn(),
			markDappUserPoWCommitmentsStored: vi.fn(),
			getUnstoredDappUserPoWCommitments: vi.fn().mockResolvedValue([]),
			getUnstoredPuzzleCaptchaRecords: vi.fn().mockResolvedValue([]),
			getUnstoredIconOrderCaptchaRecords: vi.fn().mockResolvedValue([]),
			getUnstoredAudioCaptchaRecords: vi.fn().mockResolvedValue([]),
			markInteractiveCaptchaRecordsStored: vi.fn(),
			createScheduledTaskStatus: vi.fn(
				(taskName: ScheduledTaskNames, status: ScheduledTaskStatus) => {
					const _id = collections.schedulers.nextID;
					collections.schedulers.records[_id] = ScheduledTaskSchema.parse({
						_id,
						processName: taskName,
						status,
						datetime: new Date(collections.schedulers.time),
					});
					collections.schedulers.nextID += 1;
					collections.schedulers.time += 1;
					return _id;
				},
			),
			updateScheduledTaskStatus: vi.fn(
				async (
					// biome-ignore lint/suspicious/noExplicitAny: <explanation>
					taskID: any,
					status: ScheduledTaskStatus,
					result?: ScheduledTaskResult,
				): Promise<void> => {
					const task = collections.schedulers.records[taskID];
					task.status = status;
					task.result = result;
					task.updated = new Date(collections.schedulers.time);
					collections.schedulers.time += 1;
				},
			),
			getLastScheduledTaskStatus: vi.fn(
				// biome-ignore lint/suspicious/noExplicitAny: <explanation>
				(taskID: any, status: ScheduledTaskStatus) => {
					return (
						Object.keys(collections.schedulers.records)
							// biome-ignore lint/suspicious/noExplicitAny: <explanation>
							.map((key: any) => collections.schedulers.records[key])
							.find(
								(task: ScheduledTaskRecord) =>
									task.processName === taskID && task.status === status,
							)
					);
				},
			),
			getAllClientRecords: vi.fn().mockResolvedValue([
				{
					account: "mockClientRecord1",
					tier: Tier.Professional,
					settings: {},
				},
				{
					account: "mockClientRecord2",
					tier: Tier.Professional,
					settings: {},
				},
			]),
			upsertDecisionMachineArtifact: vi.fn(),
			removeDecisionMachineArtifact: vi.fn().mockResolvedValue(true),
			removeAllDecisionMachineArtifacts: vi.fn().mockResolvedValue(2),
		} as unknown as IProviderDatabase;

		// captchaDB = {
		//   saveCaptchas: vi.fn(() => {
		//     console.log("hey im a mock of savecaptchas");
		//   }),
		//   logger: mockLogger,
		//   super: {
		//     connect: vi.fn(async (resolve) => resolve()),
		//   },
		// } as unknown as ICaptchaDatabase;

		clientTaskManager = new ClientTaskManager(config, logger, providerDB);
		vi.clearAllMocks();
	});
	it("should not store commitments externally if mongoCaptchaUri is not set", async () => {
		config.mongoCaptchaUri = undefined;

		await clientTaskManager.storeCommitmentsExternal();

		// biome-ignore lint/suspicious/noExplicitAny: <explanation>
		const logFn = (logger.info as any).mock.calls[0][0];
		const logObj = logFn();
		expect(logObj).toMatchObject({
			msg: "Mongo env not set",
		});

		expect(providerDB.getUnstoredDappUserCommitments).not.toHaveBeenCalled();
	});

	const commitmentPage = (
		from: number,
		count: number,
	): UserCommitmentRecord[] =>
		Array.from(
			{ length: count },
			(_, i): Pick<UserCommitment, "id"> & { _id: string } => ({
				id: `c${from + i}`,
				_id: `id-${from + i}`,
			}),
		) as unknown as UserCommitmentRecord[];

	it("stops at the next batch and records the run as failed when aborted", async () => {
		const controller = new AbortController();
		const commMock = vi.mocked(providerDB.getUnstoredDappUserCommitments);
		commMock
			.mockResolvedValueOnce(commitmentPage(1, 1000))
			.mockImplementationOnce(async (): Promise<UserCommitmentRecord[]> => {
				controller.abort(new Error("time limit"));
				return commitmentPage(1001, 1000);
			});

		await clientTaskManager.storeCommitmentsExternal(controller.signal);

		expect(commMock).toHaveBeenCalledTimes(2);
		expect(providerDB.getUnstoredDappUserPoWCommitments).not.toHaveBeenCalled();
		expect(clientTaskManager.captchaDB).toBeUndefined();
		const record = collections.schedulers.records[0] as ScheduledTaskRecord;
		expect(record.status).toBe(ScheduledTaskStatus.Failed);
		expect(record.result).toEqual({ error: "Error: time limit" });
	});

	it("records a run stuck on a call that never returns as failed when aborted", async () => {
		const controller = new AbortController();
		vi.mocked(providerDB.getUnstoredDappUserCommitments).mockImplementationOnce(
			(): Promise<UserCommitmentRecord[]> => new Promise(() => {}),
		);

		void clientTaskManager.storeCommitmentsExternal(controller.signal);
		await vi.waitFor(() =>
			expect(providerDB.getUnstoredDappUserCommitments).toHaveBeenCalled(),
		);
		controller.abort(new Error("time limit"));

		await vi.waitFor(() =>
			expect(
				(collections.schedulers.records[0] as ScheduledTaskRecord).status,
			).toBe(ScheduledTaskStatus.Failed),
		);
		expect(clientTaskManager.captchaDB).toBeUndefined();
	});

	it("paginates unstored commitments by `_id` keyset — subsequent fetches carry the last _id", async () => {
		const commMock = vi.mocked(providerDB.getUnstoredDappUserCommitments);
		commMock
			.mockResolvedValueOnce(commitmentPage(1, 1000))
			.mockResolvedValueOnce(commitmentPage(1001, 1000))
			.mockResolvedValueOnce([]);

		await clientTaskManager.storeCommitmentsExternal();

		expect(commMock).toHaveBeenCalledTimes(3);
		expect(commMock).toHaveBeenNthCalledWith(1, {
			limit: 1000,
			afterId: undefined,
		});
		expect(commMock).toHaveBeenNthCalledWith(2, {
			limit: 1000,
			afterId: "id-1000",
		});
		expect(commMock).toHaveBeenNthCalledWith(3, {
			limit: 1000,
			afterId: "id-2000",
		});
	});

	it("stops a phase at the first short page instead of chasing rows that arrive during the sweep", async () => {
		const commMock = vi.mocked(providerDB.getUnstoredDappUserCommitments);
		commMock
			.mockResolvedValueOnce(commitmentPage(1, 1000))
			.mockResolvedValueOnce(commitmentPage(1001, 3))
			.mockResolvedValueOnce(commitmentPage(1004, 2));

		await clientTaskManager.storeCommitmentsExternal();

		expect(commMock).toHaveBeenCalledTimes(2);
		expect(providerDB.markDappUserCommitmentsStored).toHaveBeenCalledTimes(2);
		expect(providerDB.getUnstoredSessionRecords).toHaveBeenCalled();
	});

	it("should store commitments externally if mongoCaptchaUri is set", async () => {
		const mockCommitments: Pick<UserCommitment, "id">[] = [
			{ id: "commitment1" },
		];
		const mockPoWCommitments: Pick<PoWCaptchaStored, "challenge">[] = [
			{
				challenge: "1234567___userAccount___dappAccount",
			},
		];

		vi.mocked(providerDB.getUnstoredDappUserCommitments).mockResolvedValueOnce(
			mockCommitments as UserCommitmentRecord[],
		);

		vi.mocked(providerDB.createScheduledTaskStatus).mockResolvedValueOnce(
			new Types.ObjectId(),
		);

		vi.mocked(providerDB.updateScheduledTaskStatus).mockResolvedValueOnce(
			undefined,
		);

		vi.mocked(
			providerDB.getUnstoredDappUserPoWCommitments,
		).mockResolvedValueOnce(mockPoWCommitments as PoWCaptchaRecord[]);

		await clientTaskManager.storeCommitmentsExternal();

		expect(providerDB.getUnstoredDappUserCommitments).toHaveBeenCalled();
		expect(providerDB.getUnstoredDappUserPoWCommitments).toHaveBeenCalled();

		expect(providerDB.markDappUserCommitmentsStored).toHaveBeenCalledWith(
			mockCommitments.map((c) => c.id),
			expect.any(Date),
		);
		expect(providerDB.markDappUserPoWCommitmentsStored).toHaveBeenCalledWith(
			mockPoWCommitments.map((c) => c.challenge),
			expect.any(Date),
		);
	});

	it("should not store commitments externally if they have been stored", async () => {
		const mockCommitments: Pick<
			UserCommitment,
			"id" | "lastUpdatedTimestamp" | "storedAtTimestamp"
		>[] = [
			{
				id: "commitment1",
				// Image commitments were stored well after their last update
				lastUpdatedTimestamp: new Date(1),
				storedAtTimestamp: new Date(60_000),
			},
		];

		const mockPoWCommitments: Pick<
			PoWCaptchaStored,
			"challenge" | "lastUpdatedTimestamp" | "storedAtTimestamp"
		>[] = [
			{
				challenge: "1234567___userAccount___dappAccount",
				// PoW commitments were stored at time 3
				lastUpdatedTimestamp: new Date(3),
				storedAtTimestamp: new Date(1),
			},
		];

		// Create a mock last scheduled task
		const mockLastScheduledTask: Pick<
			ScheduledTaskRecord,
			"updated" | "_id" | "status" | "processName"
		> = {
			_id: 0 as unknown as Types.ObjectId,
			status: ScheduledTaskStatus.Completed,
			processName: ScheduledTaskNames.StoreCommitmentsExternal,
			// Last task ran at time 1
			updated: new Date(1),
		};

		// Put the mock last scheduled task in the collection
		collections.schedulers.records[0] = mockLastScheduledTask;

		// Update the next ID and time (time is used as a timestamp)
		collections.schedulers.nextID += 1;
		collections.schedulers.time = 2;
		logger.info(() => ({
			data: {
				nextID: collections.schedulers.nextID,
				currentTime: collections.schedulers.time,
			},
			msg: "Test: Collections state updated",
		}));

		vi.mocked(providerDB.getUnstoredDappUserCommitments).mockResolvedValueOnce(
			mockCommitments as UserCommitmentRecord[],
		);
		vi.mocked(
			providerDB.getUnstoredDappUserPoWCommitments,
		).mockResolvedValueOnce(mockPoWCommitments as PoWCaptchaRecord[]);
		logger.info(() => ({ msg: "Test: Mock DB responses configured" }));

		await clientTaskManager.storeCommitmentsExternal();
		logger.info(() => ({ msg: "Test: storeCommitmentsExternal completed" }));

		// Verification steps with logging
		expect(providerDB.getUnstoredDappUserCommitments).toHaveBeenCalled();
		expect(providerDB.getUnstoredDappUserPoWCommitments).toHaveBeenCalled();
		logger.info(() => ({ msg: "Test: Verified DB queries were made" }));

		expect(providerDB.getLastScheduledTaskStatus).toHaveReturnedWith(
			mockLastScheduledTask,
		);
		logger.info(() => ({ msg: "Test: Verified last scheduled task status" }));

		expect(providerDB.createScheduledTaskStatus).toHaveBeenCalledWith(
			ScheduledTaskNames.StoreCommitmentsExternal,
			ScheduledTaskStatus.Running,
		);
		logger.info(() => ({ msg: "Test: Verified task status creation" }));

		expect(providerDB.markDappUserCommitmentsStored).not.toHaveBeenCalled();
		logger.info(() => ({
			msg: "Test: Verified no image commitments were marked as stored (expected as they're old)",
		}));

		const expectedPoWChallenges = mockPoWCommitments.map((c) => c.challenge);
		expect(providerDB.markDappUserPoWCommitmentsStored).toHaveBeenCalledWith(
			expectedPoWChallenges,
			expect.any(Date),
		);
		logger.info(() => ({
			msg: "Test: Verified PoW commitments were marked as stored",
			data: { expectedPoWChallenges },
		}));

		expect(providerDB.updateScheduledTaskStatus).toHaveBeenCalledWith(
			Number.parseInt(String(mockLastScheduledTask._id)) + 1,
			ScheduledTaskStatus.Completed,
			{
				data: {
					processedSessionRecords: 0,
					processedCommitments: 0,
					processedPowRecords: 1,
					processedPuzzleRecords: 0,
					processedIconOrderRecords: 0,
					processedAudioRecords: 0,
				},
			},
		);
	});

	it("re-sends pending interactive records from the last 48 hours and marks them stored", async () => {
		const pendingIconOrder: Pick<IconOrderCaptchaRecord, "challenge">[] = [
			{ challenge: "1794190728920___user___dapp___1" },
		];
		vi.mocked(
			providerDB.getUnstoredIconOrderCaptchaRecords,
		).mockResolvedValueOnce(pendingIconOrder as IconOrderCaptchaRecord[]);

		const before = Date.now();
		await clientTaskManager.storeCommitmentsExternal();

		const since = vi.mocked(providerDB.getUnstoredIconOrderCaptchaRecords).mock
			.calls[0]?.[0]?.since;
		expect(since).toBeInstanceOf(Date);
		const windowMs = before - (since?.getTime() ?? 0);
		expect(windowMs).toBeGreaterThanOrEqual(48 * 60 * 60 * 1000 - 1000);
		expect(windowMs).toBeLessThanOrEqual(48 * 60 * 60 * 1000 + 1000);
		expect(providerDB.getUnstoredPuzzleCaptchaRecords).toHaveBeenCalledWith({
			limit: 1000,
			since,
		});
		expect(providerDB.getUnstoredAudioCaptchaRecords).toHaveBeenCalledWith({
			limit: 1000,
			since,
		});
		expect(
			providerDB.markInteractiveCaptchaRecordsStored,
		).toHaveBeenCalledTimes(1);
		expect(providerDB.markInteractiveCaptchaRecordsStored).toHaveBeenCalledWith(
			CaptchaType.iconOrder,
			pendingIconOrder.map((record) => record.challenge),
			expect.any(Date),
		);
	});

	it("should not call saveCaptchas if there is nothing to save", async () => {
		// Create a mock last scheduled task
		const mockLastScheduledTask: Pick<
			ScheduledTaskRecord,
			"updated" | "_id" | "status" | "processName"
		> = {
			_id: 0 as unknown as Types.ObjectId,
			status: ScheduledTaskStatus.Completed,
			processName: ScheduledTaskNames.StoreCommitmentsExternal,
			// Last task ran at time 1
			updated: new Date(1),
		};

		// Put the mock last scheduled task in the collection
		collections.schedulers.records[0] = mockLastScheduledTask;

		// Update the next ID and time (time is used as a timestamp)
		collections.schedulers.nextID += 1;
		collections.schedulers.time = 2;

		vi.mocked(providerDB.getUnstoredDappUserCommitments).mockResolvedValueOnce(
			[],
		);

		vi.mocked(
			providerDB.getUnstoredDappUserPoWCommitments,
		).mockResolvedValueOnce([]);

		await clientTaskManager.storeCommitmentsExternal();

		expect(providerDB.markDappUserCommitmentsStored).not.toHaveBeenCalled();
		expect(providerDB.markDappUserPoWCommitmentsStored).not.toHaveBeenCalled();

		expect(providerDB.updateScheduledTaskStatus).toHaveBeenCalledWith(
			// biome-ignore lint/suspicious/noExplicitAny: <explanation>
			Number.parseInt(mockLastScheduledTask._id as any) + 1,
			ScheduledTaskStatus.Completed,
			{
				data: {
					processedSessionRecords: 0,

					processedCommitments: 0,
					processedPowRecords: 0,
					processedPuzzleRecords: 0,
					processedIconOrderRecords: 0,
					processedAudioRecords: 0,
				},
			},
		);
	});

	describe("domainPatternMatcher", () => {
		it("should match exact domains", () => {
			expect(
				clientTaskManager.domainPatternMatcher(
					"example.com",
					"https://example.com",
				),
			).toBe(true);
			expect(
				clientTaskManager.domainPatternMatcher(
					"example.com",
					"http://example.com",
				),
			).toBe(true);
			expect(
				clientTaskManager.domainPatternMatcher(
					"example.com",
					"https://example.com/",
				),
			).toBe(true);
		});

		it("should match subdomains", () => {
			expect(
				clientTaskManager.domainPatternMatcher(
					"test.example.com",
					"example.com",
				),
			).toBe(true);
			expect(
				clientTaskManager.domainPatternMatcher(
					"a.b.example.com",
					"example.com",
				),
			).toBe(true);
			expect(
				clientTaskManager.domainPatternMatcher(
					"dev.test.example.com",
					"test.example.com",
				),
			).toBe(true);
			expect(
				clientTaskManager.domainPatternMatcher(
					"0.0.0.0",
					"http://0.0.0.0:9230",
				),
			).toBe(true);
		});

		it("should not match different domains", () => {
			expect(
				clientTaskManager.domainPatternMatcher("example.com", "example.org"),
			).toBe(false);
			expect(
				clientTaskManager.domainPatternMatcher(
					"test.example.com",
					"testexample.com",
				),
			).toBe(false);
			expect(
				clientTaskManager.domainPatternMatcher(
					"example.com",
					"malicious-example.com",
				),
			).toBe(false);
		});

		it("should handle localhost specially", () => {
			// Valid localhost cases
			expect(
				clientTaskManager.domainPatternMatcher("localhost", "localhost"),
			).toBe(true);
			expect(
				clientTaskManager.domainPatternMatcher("localhost:3000", "localhost"),
			).toBe(true);

			// Invalid localhost cases
			expect(
				clientTaskManager.domainPatternMatcher(
					"localhost.test.com",
					"localhost",
				),
			).toBe(false);
			expect(
				clientTaskManager.domainPatternMatcher(
					"malicious.com/localhost",
					"localhost",
				),
			).toBe(false);
			expect(
				clientTaskManager.domainPatternMatcher(
					"evil.com?localhost",
					"localhost",
				),
			).toBe(false);
			expect(
				clientTaskManager.domainPatternMatcher(
					"localhost.malicious.com",
					"localhost",
				),
			).toBe(false);
		});

		it("should match glob patterns", () => {
			expect(
				clientTaskManager.domainPatternMatcher("shop.example.com", "shop*.com"),
			).toBe(true);
			expect(
				clientTaskManager.domainPatternMatcher("a.b.example.com", "*example*"),
			).toBe(true);
			expect(
				clientTaskManager.domainPatternMatcher("example.org", "*example*.com"),
			).toBe(false);
			// "." in a pattern is literal, not any character.
			expect(
				clientTaskManager.domainPatternMatcher(
					"shopxexample.com",
					"shop.*.com",
				),
			).toBe(false);
		});

		it("should match a many-star glob pattern in linear time", () => {
			// A customer-controlled pattern like this backtracks exponentially
			// when compiled to `.*a.*a...` and blocks the event loop.
			const pattern = `${"*a".repeat(10)}*b`;
			const host = "a".repeat(32);
			const started = performance.now();
			expect(clientTaskManager.domainPatternMatcher(host, pattern)).toBe(false);
			expect(performance.now() - started).toBeLessThan(500);
		});

		it("should handle edge cases", () => {
			expect(clientTaskManager.domainPatternMatcher("", "example.com")).toBe(
				false,
			);
			expect(clientTaskManager.domainPatternMatcher("example.com", "")).toBe(
				false,
			);
			expect(
				clientTaskManager.domainPatternMatcher("example.com.", "example.com"),
			).toBe(true); // trailing dot
			expect(
				clientTaskManager.domainPatternMatcher("example.com", "example.com."),
			).toBe(true); // trailing dot
		});

		it("should handle URLs with paths and protocols", () => {
			expect(
				clientTaskManager.domainPatternMatcher(
					"test.example.com",
					"https://example.com/path",
				),
			).toBe(true);
			expect(
				clientTaskManager.domainPatternMatcher(
					"example.com",
					"https://example.com:3000",
				),
			).toBe(true);
			expect(
				clientTaskManager.domainPatternMatcher(
					"example.com",
					"example.com:3000",
				),
			).toBe(true);
		});

		it("should handle exotic domain names", () => {
			expect(
				clientTaskManager.domainPatternMatcher("⭐⭐⭐⭐.com", "⭐⭐⭐⭐.com"),
			).toBe(true);
			expect(
				clientTaskManager.domainPatternMatcher(
					"test.⭐⭐⭐⭐.com",
					"⭐⭐⭐⭐.com",
				),
			).toBe(true);

			expect(
				clientTaskManager.domainPatternMatcher(
					"漢字漢字漢字.com",
					"漢字漢字漢字.com",
				),
			).toBe(true);
			expect(
				clientTaskManager.domainPatternMatcher(
					"test.漢字漢字漢字.com",
					"漢字漢字漢字.com",
				),
			).toBe(true);

			expect(
				clientTaskManager.domainPatternMatcher(
					"🦄.⭐.漢字.test.com",
					"test.com",
				),
			).toBe(true);

			expect(
				clientTaskManager.domainPatternMatcher(
					`${"a".repeat(63)}.example.com`,
					"example.com",
				),
			).toBe(true);

			expect(
				clientTaskManager.domainPatternMatcher(
					"xn--h28h.com", // 🌟.com in punycode
					"xn--h28h.com",
				),
			).toBe(true);

			expect(
				clientTaskManager.domainPatternMatcher(
					"café.漢字.⭐.example.com",
					"example.com",
				),
			).toBe(true);

			expect(
				clientTaskManager.domainPatternMatcher(
					"123-456.⭐-漢字.com",
					"⭐-漢字.com",
				),
			).toBe(true);

			expect(
				clientTaskManager.domainPatternMatcher(
					"🦄.xn--h28h.café.123-456.⭐.漢字.test.com",
					"test.com",
				),
			).toBe(true);

			expect(
				clientTaskManager.domainPatternMatcher(
					"..⭐⭐⭐⭐..com",
					"⭐⭐⭐⭐.com",
				),
			).toBe(false);
		});

		it("should handle URLs that are preceedded with www", () => {
			expect(
				clientTaskManager.domainPatternMatcher(
					"https://www.example.com",
					"example.com",
				),
			).toBe(true);
			expect(
				clientTaskManager.domainPatternMatcher(
					"www.example.com",
					"example.com",
				),
			).toBe(true);
		});

		it("should support subdomain wildcard patterns", () => {
			expect(
				clientTaskManager.domainPatternMatcher(
					"a.b.example.com",
					"*.example.com",
				),
			).toBe(true);
			expect(
				clientTaskManager.domainPatternMatcher("example.com", "*.example.com"),
			).toBe(true);
			expect(
				clientTaskManager.domainPatternMatcher(
					"dev.test.example.com",
					"*.test.example.com",
				),
			).toBe(true);
		});

		it("should support simple glob patterns with * anywhere", () => {
			expect(
				clientTaskManager.domainPatternMatcher(
					"fooexamplebar.com",
					"*example*",
				),
			).toBe(true);
			expect(
				clientTaskManager.domainPatternMatcher("example.net", "*example*"),
			).toBe(true);
			expect(
				clientTaskManager.domainPatternMatcher("mysite.org", "*example*"),
			).toBe(false);
		});

		it("should allow global star * pattern", () => {
			expect(clientTaskManager.domainPatternMatcher("anything.com", "*")).toBe(
				true,
			);
		});
	});
	describe("Decision machine updates", () => {
		it("should store decision machine artifacts with global scope", async () => {
			const result = await clientTaskManager.updateDecisionMachine({
				scope: DecisionMachineScope.Global,
				runtime: DecisionMachineRuntime.Node,
				source: 'module.exports = () => ({ decision: "allow" });',
				language: DecisionMachineLanguage.JavaScript,
				name: "dm",
				version: "1.0.0",
			});

			expect(providerDB.upsertDecisionMachineArtifact).toHaveBeenCalled();
			expect(result.scope).toBe(DecisionMachineScope.Global);
		});

		it("should reject dapp scope without dapp account", () => {
			expect(() => toDecisionMachineTarget(DecisionMachineScope.Dapp)).toThrow(
				expect.objectContaining({ code: "INVALID_REQUEST" }),
			);
		});

		it("should accept dapp scope with a dapp account", () => {
			expect(
				toDecisionMachineTarget(DecisionMachineScope.Dapp, "dapp"),
			).toEqual({ scope: DecisionMachineScope.Dapp, dappAccount: "dapp" });
		});

		it("flushes the decision machine caches when one is removed", async () => {
			vi.mocked(invalidateAllDecisionMachineArtifactCaches).mockClear();
			vi.mocked(invalidateDecisionMachineScriptCache).mockClear();

			await clientTaskManager.removeDecisionMachine("dm-id");

			expect(invalidateAllDecisionMachineArtifactCaches).toHaveBeenCalledOnce();
			expect(invalidateDecisionMachineScriptCache).toHaveBeenCalledOnce();
		});

		it("flushes the decision machine caches when all are removed", async () => {
			vi.mocked(invalidateAllDecisionMachineArtifactCaches).mockClear();
			vi.mocked(invalidateDecisionMachineScriptCache).mockClear();

			await clientTaskManager.removeAllDecisionMachines();

			expect(invalidateAllDecisionMachineArtifactCaches).toHaveBeenCalledOnce();
			expect(invalidateDecisionMachineScriptCache).toHaveBeenCalledOnce();
		});
	});
});

describe("matchesGlob", () => {
	it.each<[string, string, boolean]>([
		["*", "", true],
		["*", "anything", true],
		["", "", true],
		["", "a", false],
		["a*", "abc", true],
		["*c", "abc", true],
		["a*c", "abc", true],
		["a*c", "abd", false],
		["a**c", "ac", true],
		["*a*b*", "xxaxxbxx", true],
		["*a*b*", "xxbxxaxx", false],
		["abc", "abc", true],
		["abc", "abcd", false],
	])("matchesGlob(%s, %s) is %s", (pattern, text, expected) => {
		expect(matchesGlob(pattern, text)).toBe(expected);
	});
});

describe("isRecordUpdated", () => {
	const storedAt = new Date("2026-01-01T00:00:00Z");
	const updatedAt = (offsetMs: number): Date =>
		new Date(storedAt.getTime() + offsetMs);

	it("treats a record missing either timestamp as updated", () => {
		expect(isRecordUpdated({ storedAtTimestamp: storedAt })).toBe(true);
		expect(isRecordUpdated({ lastUpdatedTimestamp: storedAt })).toBe(true);
	});

	it("treats an update after the store as updated", () => {
		expect(
			isRecordUpdated({
				lastUpdatedTimestamp: updatedAt(1000),
				storedAtTimestamp: storedAt,
			}),
		).toBe(true);
	});

	it("treats an update stamped just before the store, within skew, as updated", () => {
		expect(
			isRecordUpdated({
				lastUpdatedTimestamp: updatedAt(-3000),
				storedAtTimestamp: storedAt,
			}),
		).toBe(true);
	});

	it("treats an update stamped before the store beyond the skew as not updated", () => {
		expect(
			isRecordUpdated({
				lastUpdatedTimestamp: updatedAt(-7000),
				storedAtTimestamp: storedAt,
			}),
		).toBe(false);
	});
});
