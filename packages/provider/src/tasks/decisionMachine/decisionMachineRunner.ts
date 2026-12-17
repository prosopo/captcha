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
	type CounterSpec,
	CounterSpecSchema,
	type DecisionMachineArtifact,
	type DecisionMachineCaptchaType,
	DecisionMachineDecision,
	type DecisionMachineInput,
	DecisionMachineKind,
	type DecisionMachineOutput,
	DecisionMachineOutputSchema,
	type DecisionMachineRequirements,
	DecisionMachineRuntime,
	DecisionMachineScope,
	type RoutingMachineInput,
	type RoutingMachineInputBase,
	type RoutingMachineOutput,
	RoutingMachineOutputSchema,
} from "@prosopo/types";
import type { IProviderDatabase } from "@prosopo/types-database";
import { parseInteger } from "@prosopo/util";
import { z } from "zod";
import { recordSyncSpan } from "../../api/metrics.js";
import { isDnsSidecarHealthy } from "../dnsEvent/dnsSidecarHealth.js";
import {
	type DecisionMachineCode,
	type DecisionMachineModuleRef,
	clearDecisionMachineWorkers,
	runDecisionMachine,
} from "./decisionMachinePool.js";
import { type WasmMachineRef, loadWasmMachine } from "./wasmMachine.js";

/** The runtimes this provider runs. It reports them in its public details. */
export const SUPPORTED_DECISION_MACHINE_RUNTIMES: readonly DecisionMachineRuntime[] =
	[DecisionMachineRuntime.Node, DecisionMachineRuntime.Wasm];

const isSupportedRuntime = (artifact: DecisionMachineArtifact): boolean =>
	SUPPORTED_DECISION_MACHINE_RUNTIMES.includes(artifact.runtime);

/**
 * Decoded once per cached artifact, so a call doesn't decode and hash the
 * whole module again. A module that can't be loaded keeps its error.
 */
const wasmMachines = new WeakMap<
	DecisionMachineArtifact,
	WasmMachineRef | Error
>();

const wasmMachineFor = (artifact: DecisionMachineArtifact): WasmMachineRef => {
	let machine = wasmMachines.get(artifact);
	if (!machine) {
		try {
			machine = loadWasmMachine(artifact.source);
		} catch (error) {
			machine = error instanceof Error ? error : new Error(String(error));
		}
		wasmMachines.set(artifact, machine);
	}
	if (machine instanceof Error) throw machine;
	return machine;
};

// Unset, malformed or non-positive values fall back to the default; a
// negative timeout would make vm abort every run.
const LOAD_TIMEOUT_MS = parseInteger(
	process.env.DECISION_MACHINE_LOAD_TIMEOUT_MS,
	{ min: 1 },
).unwrapOr(1000);
const EXEC_TIMEOUT_MS = parseInteger(
	process.env.DECISION_MACHINE_EXEC_TIMEOUT_MS,
	{ min: 1 },
).unwrapOr(2000);

/**
 * Clear the workers' compiled machines. Call after any decision-machine
 * artifact upload so the new source is executed on the next request instead
 * of waiting for the artifact TTL. Also clear every `DecisionMachineRunner`
 * instance's artifact cache — see {@link DecisionMachineRunner.invalidateAllArtifactCaches}.
 */
export const invalidateDecisionMachineScriptCache = (): void => {
	clearDecisionMachineWorkers();
};

/** How long cached artifacts are considered fresh (ms). */
const ARTIFACT_CACHE_TTL_MS = parseInteger(
	process.env.DECISION_MACHINE_ARTIFACT_CACHE_TTL_MS,
	{ min: 1 },
).unwrapOr(5 * 60 * 1000); // 5 minutes

const DEFAULT_DECISION: DecisionMachineOutput = {
	decision: DecisionMachineDecision.Allow,
};

const RequiredCountersSchema = z.array(CounterSpecSchema);

const NO_REQUIREMENTS: DecisionMachineRequirements = {
	counters: [],
	accountSighting: false,
};

interface CachedArtifact {
	artifact: DecisionMachineArtifact | undefined;
	cachedAt: number;
}

/**
 * Bumped by {@link invalidateAllDecisionMachineArtifactCaches}. Each cache
 * records the generation it was filled under and is discarded once the two
 * diverge, which flushes every cache without holding a reference to any of
 * them.
 */
let artifactCacheGeneration = 0;

type ArtifactCache = {
	generation: number;
	entries: Map<string, CachedArtifact>;
};

/**
 * Runners are built per request, so a cache owned by the runner never served
 * a second lookup and every decision paid two Mongo reads. The cache lives
 * with the database the runner reads from instead: one per process in
 * production, and still isolated between test doubles.
 */
const artifactCaches = new WeakMap<IProviderDatabase, ArtifactCache>();

type ModuleCache = {
	generation: number;
	cachedAt: number;
	modules: Promise<DecisionMachineModuleRef[]>;
};

const moduleCaches = new WeakMap<IProviderDatabase, ModuleCache>();

const moduleLogger = getLogger("info", "provider:decision-machine-modules");

/**
 * Flush every runner's in-memory artifact and module caches. Companion to
 * {@link invalidateDecisionMachineScriptCache}. Call both after any
 * artifact or module upload.
 */
export const invalidateAllDecisionMachineArtifactCaches = (): void => {
	artifactCacheGeneration++;
};

export class DecisionMachineRunner {
	constructor(private readonly db: IProviderDatabase) {}

	/** Drop every cached artifact read from this runner's database. */
	public invalidateArtifactCache(): void {
		this.artifactCache.clear();
	}

	private get artifactCache(): Map<string, CachedArtifact> {
		const cache = artifactCaches.get(this.db);
		if (cache && cache.generation === artifactCacheGeneration) {
			return cache.entries;
		}
		const fresh: ArtifactCache = {
			generation: artifactCacheGeneration,
			entries: new Map(),
		};
		artifactCaches.set(this.db, fresh);
		return fresh.entries;
	}

	/**
	 * Every stored module, read once per cache period. A failed read gives
	 * none: a machine must never fail because a module is missing.
	 */
	private loadModules(): Promise<DecisionMachineModuleRef[]> {
		const cached = moduleCaches.get(this.db);
		if (
			cached &&
			cached.generation === artifactCacheGeneration &&
			Date.now() - cached.cachedAt <= ARTIFACT_CACHE_TTL_MS
		) {
			return cached.modules;
		}
		const modules = Promise.resolve()
			.then(() => this.db.getAllDecisionMachineModules())
			.then((stored) =>
				stored.map(({ name, sha256, wasm }) => ({ name, sha256, wasm })),
			)
			.catch((error: unknown) => {
				moduleLogger.warn(() => ({
					msg: "Decision machine modules could not be read",
					err: error,
				}));
				return [];
			});
		moduleCaches.set(this.db, {
			generation: artifactCacheGeneration,
			cachedAt: Date.now(),
			modules,
		});
		return modules;
	}

	/** Build a cache key for a given scope + kind + dappAccount tuple. */
	private static cacheKey(
		scope: DecisionMachineScope,
		kind: DecisionMachineKind,
		dappAccount?: string,
	): string {
		return `${scope}:${kind}:${dappAccount ?? ""}`;
	}

	/** Return a cached artifact if still fresh, or undefined. */
	private getCachedArtifact(
		scope: DecisionMachineScope,
		kind: DecisionMachineKind,
		dappAccount?: string,
	): DecisionMachineArtifact | undefined | null {
		const entry = this.artifactCache.get(
			DecisionMachineRunner.cacheKey(scope, kind, dappAccount),
		);
		if (!entry) return null; // cache miss
		if (Date.now() - entry.cachedAt > ARTIFACT_CACHE_TTL_MS) {
			this.artifactCache.delete(
				DecisionMachineRunner.cacheKey(scope, kind, dappAccount),
			);
			return null; // expired
		}
		return entry.artifact; // may be undefined (negative cache)
	}

	/** Store an artifact (or undefined for negative cache) in the cache. */
	private setCachedArtifact(
		scope: DecisionMachineScope,
		kind: DecisionMachineKind,
		dappAccount: string | undefined,
		artifact: DecisionMachineArtifact | undefined,
	): void {
		this.artifactCache.set(
			DecisionMachineRunner.cacheKey(scope, kind, dappAccount),
			{
				artifact,
				cachedAt: Date.now(),
			},
		);
	}

	/**
	 * Evaluates a single decision machine artifact and returns a decision.
	 * Only one decision machine is selected and executed per request based on scope priority.
	 *
	 * @param input - The decision machine input containing user, dapp, and behavioral data
	 * @param logger - Optional logger for warnings and errors
	 * @returns A decision (allow/deny) with optional metadata
	 */
	async decide(
		input: DecisionMachineInput,
		logger?: Logger,
	): Promise<DecisionMachineOutput> {
		try {
			const artifact = await this.selectArtifact(
				input.dappAccount,
				DecisionMachineKind.Decision,
				input.captchaType,
			);
			if (!artifact) {
				return DEFAULT_DECISION;
			}

			if (!isSupportedRuntime(artifact)) {
				logger?.warn?.(() => ({
					msg: "Unsupported decision machine runtime, defaulting to allow",
					data: { runtime: artifact.runtime },
				}));
				return DEFAULT_DECISION;
			}

			const decision = await this.runArtifactExport(
				artifact,
				["decide", "default"],
				{
					input: {
						...input,
						phase: input.phase ?? "verify",
						dnsSidecarHealthy:
							input.dnsSidecarHealthy ?? isDnsSidecarHealthy(new Date()),
					},
				},
				DecisionMachineOutputSchema,
			);
			return decision ?? DEFAULT_DECISION;
		} catch (error) {
			logger?.error?.(() => ({
				msg: "Decision machine failed, defaulting to allow",
				err: error,
				data: { dappAccount: input.dappAccount },
			}));
			return DEFAULT_DECISION;
		}
	}

	/**
	 * Pre-fetch hook for decision machines, the counterpart of
	 * {@link getRequiredCounters}: which counters the machine wants read into
	 * its input (`requiredDecideCounters()`), and whether it wants the account
	 * sighting (`requiresAccountSighting()`). Both exports are optional; a
	 * machine that has neither, or none at all, asks for nothing.
	 *
	 * The counter export is not `requiredCounters()` because one bundle is
	 * published as both the decision and the routing machine, and that name
	 * already belongs to routing.
	 */
	async getDecisionRequirements(
		input: Pick<
			DecisionMachineInput,
			"dappAccount" | "userAccount" | "captchaType"
		>,
		logger?: Logger,
	): Promise<DecisionMachineRequirements> {
		try {
			const artifact = await this.selectArtifact(
				input.dappAccount,
				DecisionMachineKind.Decision,
				input.captchaType,
			);
			if (!artifact || !isSupportedRuntime(artifact)) {
				return NO_REQUIREMENTS;
			}
			const counters = await this.runArtifactExport(
				artifact,
				["requiredDecideCounters"],
				{ input, optional: true },
				RequiredCountersSchema,
			);
			const accountSighting = await this.runArtifactExport(
				artifact,
				["requiresAccountSighting"],
				{ input, optional: true },
				z.boolean(),
			);
			return {
				counters: counters ?? [],
				accountSighting: accountSighting ?? false,
			};
		} catch (error) {
			logger?.warn?.(() => ({
				msg: "Decision machine requirements failed, proceeding with none",
				err: error,
				data: { dappAccount: input.dappAccount },
			}));
			return NO_REQUIREMENTS;
		}
	}

	/**
	 * Routing phase: ask the configured machine which concrete captcha type to
	 * serve. Returns undefined when no machine is configured, the machine has
	 * no route export, the machine throws or times out, or the output fails
	 * schema validation — caller should fall back to its baseline in any of
	 * these cases.
	 */
	async route(
		input: RoutingMachineInput,
		logger?: Logger,
	): Promise<RoutingMachineOutput | undefined> {
		try {
			const artifact = await this.selectArtifact(
				input.dappAccount,
				DecisionMachineKind.Routing,
			);
			if (!artifact) return undefined;
			if (!isSupportedRuntime(artifact)) {
				logger?.warn?.(() => ({
					msg: "Unsupported routing machine runtime, falling back to baseline",
					data: { runtime: artifact.runtime },
				}));
				return undefined;
			}
			return await this.runArtifactExport(
				artifact,
				["route"],
				{ input, optional: true },
				RoutingMachineOutputSchema,
			);
		} catch (error) {
			logger?.error?.(() => ({
				msg: "Routing machine failed, falling back to baseline",
				err: error,
				data: { dappAccount: input.dappAccount },
			}));
			return undefined;
		}
	}

	/**
	 * Pre-fetch hook: ask the configured machine which counters it needs read
	 * into its input before {@link route} is invoked. Returns [] when no machine
	 * is configured or it doesn't declare any.
	 */
	async getRequiredCounters(
		input: RoutingMachineInputBase,
		logger?: Logger,
	): Promise<CounterSpec[]> {
		try {
			const artifact = await this.selectArtifact(
				input.dappAccount,
				DecisionMachineKind.Routing,
			);
			if (!artifact) return [];
			if (!isSupportedRuntime(artifact)) return [];
			const specs = await this.runArtifactExport(
				artifact,
				["requiredCounters"],
				{ input, optional: true },
				RequiredCountersSchema,
			);
			return specs ?? [];
		} catch (error) {
			logger?.warn?.(() => ({
				msg: "requiredCounters() failed, proceeding with no counters",
				err: error,
				data: { dappAccount: input.dappAccount },
			}));
			return [];
		}
	}

	/**
	 * Selects a single decision machine artifact based on scope priority.
	 * Currently supports two scopes with the following priority:
	 *   1. Dapp-specific: Custom decision machine for a specific dapp account
	 *   2. Global: Default decision machine applied to all dapps
	 *
	 * Decision machines can optionally specify a captchaType filter:
	 *   - If artifact has no captchaType: runs on all captcha types
	 *   - If artifact has captchaType: only runs on matching captcha type
	 *
	 * @param dappAccount - The dapp account identifier to check for dapp-specific artifacts
	 * @param captchaType - The captcha type to filter by (optional)
	 * @returns The single highest-priority artifact, or undefined if none exists
	 */
	private async selectArtifact(
		dappAccount: string,
		kind: DecisionMachineKind,
		captchaType?: DecisionMachineCaptchaType,
	): Promise<DecisionMachineArtifact | undefined> {
		// Try cache first for both scopes
		const cachedDapp = this.getCachedArtifact(
			DecisionMachineScope.Dapp,
			kind,
			dappAccount,
		);
		const cachedGlobal = this.getCachedArtifact(
			DecisionMachineScope.Global,
			kind,
		);

		// Both cached (including negative cache) — use priority logic without DB calls
		if (cachedDapp !== null && cachedGlobal !== null) {
			if (cachedDapp && this.matchesCaptchaType(cachedDapp, captchaType)) {
				return cachedDapp;
			}
			if (cachedGlobal && this.matchesCaptchaType(cachedGlobal, captchaType)) {
				return cachedGlobal;
			}
			return undefined;
		}

		// Fetch both scopes in parallel when cache misses
		const [dappArtifact, globalArtifact] = await Promise.all([
			cachedDapp !== null
				? Promise.resolve(cachedDapp)
				: this.db
						.getDecisionMachineArtifact({
							scope: DecisionMachineScope.Dapp,
							dappAccount,
							kind,
						})
						.then((a) => {
							this.setCachedArtifact(
								DecisionMachineScope.Dapp,
								kind,
								dappAccount,
								a ?? undefined,
							);
							return a ?? undefined;
						}),
			cachedGlobal !== null
				? Promise.resolve(cachedGlobal)
				: this.db
						.getDecisionMachineArtifact({
							scope: DecisionMachineScope.Global,
							kind,
						})
						.then((a) => {
							this.setCachedArtifact(
								DecisionMachineScope.Global,
								kind,
								undefined,
								a ?? undefined,
							);
							return a ?? undefined;
						}),
		]);

		// Apply priority: dapp-specific first, then global
		if (dappArtifact && this.matchesCaptchaType(dappArtifact, captchaType)) {
			return dappArtifact;
		}
		if (
			globalArtifact &&
			this.matchesCaptchaType(globalArtifact, captchaType)
		) {
			return globalArtifact;
		}

		return undefined;
	}

	/**
	 * Checks if a decision machine artifact matches the requested captcha type.
	 * - If artifact has no captchaType filter: matches all captcha types
	 * - If artifact has captchaType filter: only matches if types are equal
	 *
	 * @param artifact - The decision machine artifact to check
	 * @param captchaType - The captcha type to match against (optional)
	 * @returns True if the artifact should run for this captcha type
	 */
	private matchesCaptchaType(
		artifact: DecisionMachineArtifact,
		captchaType?: string,
	): boolean {
		// If artifact has no captchaType filter, it runs on all captcha types
		if (!artifact.captchaType) {
			return true;
		}
		// If artifact has captchaType filter, it only runs on matching type
		return artifact.captchaType === captchaType;
	}

	/**
	 * Look up the (cached) module exports for `artifact.source`, locate a
	 * callable matching one of {exportNames} (or the cached `default` slot
	 * if `module.exports` was itself a function), invoke it with {input},
	 * and validate the result with {schema}. Returns undefined when
	 * {options.optional} is true and no matching export exists. Otherwise
	 * throws on missing export, invalid output, or sandbox failure.
	 *
	 * Compilation runs at most once per source blob, inside each worker.
	 */
	private async runArtifactExport<T>(
		artifact: DecisionMachineArtifact,
		exportNames: string[],
		options: { input: unknown; optional?: boolean },
		// `z.ZodType<T, _, unknown>` rather than `z.ZodSchema<T>`: the latter
		// pins Input === Output === T, so a schema with `.default()`s
		// anywhere in its tree (RoutingMachineOutputSchema's puzzle settings)
		// makes T unify with the *input* shape and the parsed result stops
		// matching the declared output type. This says only "a schema that
		// produces T from unknown input", which is what the caller wants.
		schema: z.ZodType<T, z.ZodTypeDef, unknown>,
	): Promise<T | undefined> {
		const machine: DecisionMachineCode =
			artifact.runtime === DecisionMachineRuntime.Wasm
				? { wasm: wasmMachineFor(artifact) }
				: { source: artifact.source };
		const run = await runDecisionMachine({
			...machine,
			exportNames,
			input: options.input,
			timeoutMs: EXEC_TIMEOUT_MS,
			loadTimeoutMs: LOAD_TIMEOUT_MS,
			modules: await this.loadModules(),
		});
		if (!run.found) {
			if (options.optional) return undefined;
			throw new Error(
				`Decision machine must export one of: ${exportNames.join(", ")}`,
			);
		}
		recordSyncSpan("decision_machine_decide", run.runMs / 1000);
		const parsed = schema.safeParse(run.result);
		if (!parsed.success) {
			throw new Error(
				`Decision machine '${run.name}' output failed validation`,
			);
		}
		return parsed.data;
	}
}
