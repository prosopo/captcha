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

import { ProsopoError, isProsopoError } from "@prosopo/common";
import { ProviderDatabase } from "@prosopo/database";
import { DEFAULT_LOOKUP_CACHE, IpInfoService } from "@prosopo/ipinfo";
import { Keyring, getPair } from "@prosopo/keyring";
import { type Logger, getLogger, parseLogLevel } from "@prosopo/logger";
import type { KeyringPair } from "@prosopo/types";
import type { AssetsResolver, EnvironmentTypes } from "@prosopo/types";
import type { ProsopoConfigOutput } from "@prosopo/types";
import type { IIpInfoService, ProsopoEnvironment } from "@prosopo/types-env";
import { randomAsHex } from "@prosopo/util-crypto";

export class Environment implements ProsopoEnvironment {
	config: ProsopoConfigOutput;
	db: ProviderDatabase | undefined;
	defaultEnvironment: EnvironmentTypes;
	logger: Logger;
	assetsResolver: AssetsResolver | undefined;
	keyring: Keyring;
	pair: KeyringPair | undefined;
	authAccount: KeyringPair | undefined;
	envId: string | undefined;
	ipInfoService: IIpInfoService;
	ready = false;
	datasetId: string | undefined;
	imageDatasetIds: string[] = [];
	unlabelledDatasetId: string | undefined;

	constructor(
		config: ProsopoConfigOutput,
		pair?: KeyringPair,
		authAccount?: KeyringPair,
	) {
		this.config = config;
		this.defaultEnvironment = this.config.defaultEnvironment;
		this.pair = pair || getPair(config.account.secret);
		this.authAccount = authAccount;
		this.logger = getLogger(
			parseLogLevel(this.config.logLevel),
			"ProsopoEnvironment",
		);

		this.keyring = new Keyring({
			type: "sr25519",
		});
		if (this.pair) this.keyring.addPair(this.pair);
		this.envId = randomAsHex(32).slice(0, 32);

		// Initialize IpInfoService
		this.ipInfoService = new IpInfoService({
			maxmindCityDbPath:
				this.config.maxmindCityDbPath ?? this.config.maxmindDbPath,
			maxmindAsnDbPath: this.config.maxmindAsnDbPath,
			ipapiUrl: this.config.ipApi?.baseUrl,
			ipapiKey: this.config.ipApi?.apiKey,
			logger: this.logger,
			lookupCache: DEFAULT_LOOKUP_CACHE,
		});

		this.logger.info(() => ({
			msg: "Environment initialized",
			data: {
				envId: this.envId,
				defaultEnvironment: this.defaultEnvironment,
				logLevel: this.config.logLevel,
				maxmindDbPath: this.config.maxmindDbPath || "not configured",
			},
		}));
	}

	async getSigner(): Promise<KeyringPair> {
		if (!this.pair) {
			throw new ProsopoError({
				code: "CONFIG_INVALID",
				errorSite: "ENV-1",
				message: "Signer undefined",
				context: { failedFuncName: this.getSigner.name },
			});
		}

		try {
			this.pair = this.keyring.addPair(this.pair);
		} catch (error) {
			throw new ProsopoError({
				code: "CONFIG_INVALID",
				errorSite: "ENV-2",
				message: "Signer undefined",
				cause: error,
				context: { failedFuncName: this.getSigner.name },
			});
		}

		return this.pair;
	}

	getDb(): ProviderDatabase {
		if (this.db === undefined) {
			throw new ProsopoError({
				code: "UNEXPECTED",
				errorSite: "ENV-3",
				message: "db not setup! Please call isReady() first",
			});
		}
		return this.db;
	}

	getAssetsResolver(): AssetsResolver {
		if (this.assetsResolver === undefined) {
			throw new ProsopoError({
				code: "UNEXPECTED",
				errorSite: "ENV-4",
				message: "assetsResolver not setup! Please call isReady() first",
			});
		}
		return this.assetsResolver;
	}

	getPair(): KeyringPair {
		if (this.pair === undefined) {
			throw new ProsopoError({
				code: "UNEXPECTED",
				errorSite: "ENV-5",
				message: "pair not setup! Please call isReady() first",
			});
		}
		return this.pair;
	}

	async isReady() {
		if (this.ready) {
			this.logger.debug(() => ({ msg: "Environment is already ready" }));
			return;
		}
		try {
			if (this.pair && this.config.account.password && this.pair.isLocked) {
				this.pair.unlock(this.config.account.password);
			}
			await this.getSigner();

			const maintenanceMode = isMaintenanceMode();

			// In maintenance mode the captcha request path is kept DB-free (the
			// handlers short-circuit before touching the DB), but the admin
			// endpoints — access rules, detector keys, site keys, decision
			// machines — still need a DB. So we create the DB handle and connect
			// in the BACKGROUND: env.getDb() returns a usable handle (admin
			// routes register and keep working), while a slow or unavailable
			// Mongo/Redis socket still can't gate boot because we never await
			// the connection here.
			if (maintenanceMode) {
				this.logger.warn(() => ({
					msg: "MAINTENANCE_MODE=true — connecting to DB in the background so admin endpoints stay available; captcha path short-circuits",
				}));
				if (!this.db) {
					this.connectDatabaseInBackground();
				}
			} else if (!this.db) {
				await this.importDatabase();
			} else if (this.db && !this.db.connected) {
				this.logger.warn(() => ({
					msg: `Database connection is not ready (state: ${this.db?.connection?.readyState}), reconnecting...`,
				}));
				await this.db.connect();
				this.logger.info(() => ({ msg: "Connected to db" }));
			}
			// Resolve the default datasetId from the DB. Clients no longer
			// send one — providers pick from this fallback for image challenges.
			// Skip in maintenance mode: the connection is still settling in the
			// background and this is a DB read we don't want to gate boot on.
			if (!maintenanceMode && this.db && !this.datasetId) {
				try {
					this.datasetId = await resolveDefaultDatasetId(this.db);
					if (this.datasetId) {
						this.logger.info(() => ({
							msg: "Default dataset ID set",
							data: { datasetId: this.datasetId },
						}));
					} else {
						this.logger.warn(() => ({
							msg: "No default dataset found in database. Image captchas will not work until it is uploaded.",
							data: {
								pinnedDatasetId: process.env.PROSOPO_DEFAULT_DATASET_ID,
							},
						}));
					}
				} catch (err) {
					this.logger.warn(() => ({
						msg: "Failed to get default dataset ID",
						data: { error: err },
					}));
				}
			}
			if (!maintenanceMode && this.db) {
				await this.resolveImageDatasets(this.db);
			}
			// Initialize IP info service (MaxMind + optional ipapi.is)
			await this.ipInfoService.initialize();
			this.ready = true;
		} catch (err) {
			throw new ProsopoError({
				code: "SERVICE_NOT_READY",
				errorSite: "ENV-6",
				message: "Environment not ready",
				cause: err,
			});
		}
	}

	private async resolveImageDatasets(db: ProviderDatabase): Promise<void> {
		try {
			const [unlabelled] = await resolveUsableDatasetIds(
				db,
				parseDatasetIdList(process.env.PROSOPO_UNLABELLED_DATASET_ID),
				false,
				this.logger,
			);
			this.unlabelledDatasetId = unlabelled;
			this.imageDatasetIds = await resolveUsableDatasetIds(
				db,
				parseDatasetIdList(process.env.PROSOPO_IMAGE_DATASET_IDS).filter(
					(datasetId) => datasetId !== unlabelled,
				),
				true,
				this.logger,
			);
			this.logger.info(() => ({
				msg: "Image datasets resolved",
				data: {
					imageDatasetIds: this.imageDatasetIds,
					unlabelledDatasetId: this.unlabelledDatasetId,
				},
			}));
		} catch (err) {
			this.logger.warn(() => ({
				msg: "Failed to resolve the image dataset rotation; serving the default dataset",
				data: { error: err },
			}));
		}
	}

	// Build the ProviderDatabase handle from config WITHOUT connecting. Returns
	// undefined when no database is configured for the current environment.
	buildDatabase(): ProviderDatabase | undefined {
		if (!this.config.database) {
			return undefined;
		}
		const dbConfig = this.config.database[this.defaultEnvironment];
		if (!dbConfig) {
			return undefined;
		}
		return new ProviderDatabase({
			mongo: {
				url: dbConfig.endpoint,
				dbname: dbConfig.dbname,
				authSource: dbConfig.authSource,
			},
			redis: {
				url: this.config.redisConnection.url,
				password: this.config.redisConnection.password,
			},
			logger: this.logger,
		});
	}

	async importDatabase(): Promise<void> {
		try {
			const db = this.buildDatabase();
			if (db) {
				this.db = db;
				await this.db.connect();
			}
		} catch (error) {
			throw new ProsopoError({
				code: "DB_QUERY_FAILED",
				errorSite: "ENV-7",
				message: "Failed to import database engine",
				cause: error,
				context: {
					environment: this.config.database
						? this.config.database[this.defaultEnvironment]
							? this.config.database[this.defaultEnvironment]?.type
							: undefined
						: undefined,
				},
			});
		}
	}

	// Create the DB handle and kick off the connection WITHOUT awaiting it, so
	// startup is never gated on the DB socket. Used in maintenance mode: the
	// captcha request path never touches the DB (it short-circuits), but the
	// admin endpoints do, so the handle must exist. A failed connection is
	// logged rather than thrown — admin queries will surface the error (or
	// succeed once the socket recovers) when they actually run.
	connectDatabaseInBackground(): void {
		try {
			const db = this.buildDatabase();
			if (!db) {
				return;
			}
			this.db = db;
			db.connect().catch((error: unknown) => {
				this.logger.warn(() => ({
					msg: "Background DB connection failed in maintenance mode; admin endpoints will retry on demand",
					data: { error },
				}));
			});
		} catch (error) {
			this.logger.warn(() => ({
				msg: "Failed to create DB handle in maintenance mode; admin endpoints will be unavailable until restart",
				data: { error },
			}));
		}
	}
}

// The most recent upload is the default unless one is pinned, so loading a
// dataset meant for one site key does not move every other key onto it at the
// next restart. A pinned dataset that is not stored serves nothing rather than
// silently falling back to whatever was uploaded last.
const resolveDefaultDatasetId = async (
	db: Pick<ProviderDatabase, "getMostRecentDatasetId" | "getDatasetDetails">,
): Promise<string | undefined> => {
	const pinned = process.env.PROSOPO_DEFAULT_DATASET_ID;
	if (!pinned) {
		return db.getMostRecentDatasetId();
	}
	try {
		await db.getDatasetDetails(pinned);
		return pinned;
	} catch (err) {
		if (isProsopoError(err, "RECORD_NOT_FOUND")) {
			return undefined;
		}
		throw err;
	}
};

export const parseDatasetIdList = (raw: string | undefined): string[] => [
	...new Set(
		(raw ?? "")
			.split(",")
			.map((datasetId) => datasetId.trim())
			.filter((datasetId) => datasetId.length > 0),
	),
];

// A configured dataset this provider cannot serve from is left out rather than
// failing every challenge that picks it, so a dataset can be named in the
// config before every pronode has loaded it. A graded dataset must hold solved
// captchas and an unlabelled one unsolved captchas.
export const resolveUsableDatasetIds = async (
	db: {
		getRandomCaptcha: (
			solved: boolean,
			datasetId: string,
			size?: number,
		) => Promise<unknown>;
	},
	datasetIds: string[],
	solved: boolean,
	logger: Logger,
): Promise<string[]> => {
	const usable: string[] = [];
	for (const datasetId of datasetIds) {
		try {
			await db.getRandomCaptcha(solved, datasetId, 1);
			usable.push(datasetId);
		} catch (err) {
			if (!isProsopoError(err, "DB_QUERY_FAILED", "INVALID_DATA")) {
				throw err;
			}
			logger.warn(() => ({
				msg: "Configured image dataset has no usable captchas on this provider, leaving it out",
				data: { datasetId, solved },
			}));
		}
	}
	return usable;
};

// Read directly from process.env to avoid a cyclic dep on the provider
// package (which owns the runtime toggle endpoint). Same env var name.
export const isMaintenanceMode = (): boolean =>
	process.env.MAINTENANCE_MODE?.toLowerCase() === "true";
