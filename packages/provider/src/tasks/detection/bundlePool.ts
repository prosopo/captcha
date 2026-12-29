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

/**
 * Detector bundle pool (provider side).
 *
 * Loads a pool of precomputed, obfuscated detector bundles from disk and caches
 * them in memory — the Node analogue of the Rust "bumblebee" `bundle_manager`.
 * Each bundle is a `{id}.js` (served to the browser) paired with a `{id}.json`
 * (`{ privateKey, innerConfig, payloadLayout, keyMap }`, kept server-side)
 * produced by the catcher `bundle:pool` build script.
 *
 * A bundle is assigned per detector session by {@link DetectorBundlePool.at},
 * served by id, and resolved again at decryption time so the provider uses the
 * single correct keypair + inner config rather than brute-forcing a key pool.
 * The session→bundle binding lives in Redis (short TTL); this module only holds
 * the immutable pool.
 *
 * A bundle stamped `format: "open-v1"` is a detector built outside Prosopo
 * (see `demos/detector-botd`). It carries only a private key and is read by
 * the open decoder. Those bundles are dropped unless
 * `PROSOPO_DETECTOR_OPEN_FORMAT=1`, so a node that never opted in cannot be
 * made to trust one by a pushed or mounted pool.
 */

import {
	existsSync,
	mkdirSync,
	readFileSync,
	readdirSync,
	renameSync,
	rmSync,
	writeFileSync,
} from "node:fs";
import { extname, join } from "node:path";
import { OPEN_DETECTOR_FORMAT, type OpenDetectorFormat } from "@prosopo/types";
import { rotateAssignSecret } from "./assignSecret.js";

/**
 * Default on-disk location of the pool inside the provider container. Backed by
 * a host volume (see docker-compose.provider.yml) so a pushed pool survives
 * container restarts — nothing is baked into the image, which matters because
 * `prosopo/provider` is a public Docker Hub image and each bundle ships with its
 * own RSA private key.
 */
export const DEFAULT_DETECTOR_POOL_DIR = "/app/data/detector-pool";

/** One precomputed pool bundle: browser JS + its paired server secrets. */
export interface PoolBundle {
	/** The obfuscated browser detector bundle (self-contained ESM). */
	readonly js: string;
	/** Base64-encoded PKCS8 PEM RSA private key (outer transport). */
	readonly privateKey: string;
	/**
	 * Base64-encoded InnerCipherConfig (inner symmetric layer). Present on every
	 * sealed bundle; open-format bundles have no inner layer.
	 */
	readonly innerConfig?: string;
	readonly format?: OpenDetectorFormat;
	/**
	 * The release the bundle was built from (e.g. "3.6.64"), stamped by the
	 * catcher `bundle:pool` script. The widget no longer carries a detector — it
	 * runs whatever the provider serves — so the only guard against serving a
	 * detector built from a different release is this field. Optional for pools
	 * built before stamping existed; those load with a warning.
	 */
	readonly release?: string;
	/**
	 * Opaque per-bundle parameter the decoder needs to read what this bundle's
	 * detector produces. Built with the bundle and only meaningful with it.
	 * Absent for pools built before it existed, which decode without it.
	 */
	readonly payloadLayout?: string;
	/**
	 * Second opaque per-bundle parameter, with the same contract as
	 * {@link payloadLayout}: built with the bundle, meaningless without it,
	 * forwarded to the decoder unread. Absent for pools built before it
	 * existed, which decode without it.
	 */
	readonly keyMap?: string;
}

interface LoadLogger {
	info?: (msg: string, data?: Record<string, unknown>) => void;
	warn?: (msg: string, data?: Record<string, unknown>) => void;
}

export const isOpenDetectorFormatEnabled = (): boolean =>
	process.env.PROSOPO_DETECTOR_OPEN_FORMAT === "1";

/**
 * Why a bundle cannot be loaded, or `undefined` if it can. Shared by the disk
 * loader and the admin push so the two cannot disagree about what is trusted.
 */
export const rejectPoolBundle = (
	bundle: Pick<PoolBundle, "innerConfig" | "format">,
): string | undefined => {
	if (bundle.format === OPEN_DETECTOR_FORMAT) {
		return isOpenDetectorFormatEnabled()
			? undefined
			: "open-format bundle on a node without PROSOPO_DETECTOR_OPEN_FORMAT=1";
	}
	return bundle.innerConfig ? undefined : "sealed bundle has no innerConfig";
};

/** Drop the bundles {@link rejectPoolBundle} refuses, logging each one. */
export const filterPoolBundles = (
	bundles: Map<string, PoolBundle>,
	logger: LoadLogger = {},
): Map<string, PoolBundle> => {
	const accepted = new Map<string, PoolBundle>();
	for (const [bundleId, bundle] of bundles) {
		const reason = rejectPoolBundle(bundle);
		if (reason) {
			logger.warn?.("bundle pool entry rejected", { bundleId, reason });
			continue;
		}
		accepted.set(bundleId, bundle);
	}
	return accepted;
};

/**
 * In-memory pool of detector bundles. Immutable after {@link loadFromDir} except
 * via {@link replace} (used by the admin "emergency push" endpoint to hot-swap
 * the pool without a redeploy).
 */
export class DetectorBundlePool {
	private bundles: Map<string, PoolBundle> = new Map();
	private ids: string[] = [];

	/**
	 * Load every `{id}.js`/`{id}.json` pair from `dir` into memory. A `.js`
	 * without a readable, well-formed `.json` sibling is skipped (logged). Safe
	 * to call on a missing directory (yields an empty pool).
	 */
	loadFromDir({
		dir,
		logger = {},
		expectedRelease,
	}: {
		dir: string;
		logger?: LoadLogger;
		expectedRelease?: string;
	}): void {
		const next = new Map<string, PoolBundle>();
		if (!existsSync(dir)) {
			logger.warn?.("bundle pool directory does not exist", { dir });
			this.bundles = next;
			this.ids = [];
			return;
		}

		let mismatched = 0;
		let unstamped = 0;
		for (const entry of readdirSync(dir)) {
			if (extname(entry) !== ".js") {
				continue;
			}
			const bundleId = entry.slice(0, -3);
			const jsPath = join(dir, entry);
			const jsonPath = join(dir, `${bundleId}.json`);
			try {
				const js = readFileSync(jsPath, "utf8");
				const secrets = JSON.parse(readFileSync(jsonPath, "utf8")) as {
					privateKey?: unknown;
					innerConfig?: unknown;
					format?: unknown;
					release?: unknown;
					payloadLayout?: unknown;
					keyMap?: unknown;
				};
				if (
					typeof secrets.privateKey !== "string" ||
					(secrets.innerConfig !== undefined &&
						typeof secrets.innerConfig !== "string") ||
					(secrets.format !== undefined &&
						secrets.format !== OPEN_DETECTOR_FORMAT)
				) {
					logger.warn?.("bundle pool entry has malformed secrets", {
						bundleId,
					});
					continue;
				}
				const release =
					typeof secrets.release === "string" ? secrets.release : undefined;
				// Reject bundles built from a different release. The widget runs
				// whatever we serve and the two only agree by convention, so a
				// mismatched detector fails at runtime with no build-time signal.
				if (expectedRelease && release && release !== expectedRelease) {
					mismatched++;
					continue;
				}
				if (expectedRelease && !release) {
					unstamped++;
				}
				const payloadLayout =
					typeof secrets.payloadLayout === "string"
						? secrets.payloadLayout
						: undefined;
				const keyMap =
					typeof secrets.keyMap === "string" ? secrets.keyMap : undefined;
				next.set(bundleId, {
					js,
					privateKey: secrets.privateKey,
					...(typeof secrets.innerConfig === "string" && {
						innerConfig: secrets.innerConfig,
					}),
					...(secrets.format === OPEN_DETECTOR_FORMAT && {
						format: OPEN_DETECTOR_FORMAT,
					}),
					...(release && { release }),
					...(payloadLayout && { payloadLayout }),
					...(keyMap && { keyMap }),
				});
			} catch (error) {
				logger.warn?.("failed to load bundle pool entry", {
					bundleId,
					error: error instanceof Error ? error.message : String(error),
				});
			}
		}

		if (mismatched > 0) {
			logger.warn?.("skipped bundle pool entries built for another release", {
				skipped: mismatched,
				expectedRelease,
			});
		}
		if (unstamped > 0) {
			logger.warn?.("bundle pool entries have no release stamp", {
				count: unstamped,
				expectedRelease,
			});
		}

		this.replace(filterPoolBundles(next, logger));
		logger.info?.("bundle pool loaded", { count: this.ids.length, dir });
	}

	/** Hot-swap the entire pool (used by the admin replace-pool endpoint). */
	replace(bundles: Map<string, PoolBundle>): void {
		this.bundles = bundles;
		this.ids = [...bundles.keys()].sort();
	}

	/** Number of loaded bundles. */
	size(): number {
		return this.ids.length;
	}

	/**
	 * Select by position. `ids` is sorted by {@link replace}, so an index means
	 * the same bundle until the pool contents change. Reduced modulo the size, so
	 * callers need not know how many bundles are loaded.
	 */
	at(index: number): { bundleId: string; bundle: PoolBundle } {
		if (this.ids.length === 0) {
			throw new Error("detector bundle pool is empty");
		}
		const bundleId = this.ids[index % this.ids.length];
		const bundle =
			bundleId !== undefined ? this.bundles.get(bundleId) : undefined;
		if (bundleId === undefined || !bundle) {
			throw new Error("detector bundle pool selection failed");
		}
		return { bundleId, bundle };
	}

	/** Resolve a bundle by id, or `undefined` if it is not (or no longer) in the pool. */
	get(bundleId: string): PoolBundle | undefined {
		return this.bundles.get(bundleId);
	}
}

/** Process-global pool singleton (mirrors bumblebee's OnceCell). */
let globalPool: DetectorBundlePool | null = null;
/** Where {@link initDetectorBundlePool} last loaded from — the persist target. */
let globalPoolDir: string = DEFAULT_DETECTOR_POOL_DIR;

/** Initialise the global pool from `dir`. Idempotent (reloads on each call). */
export function initDetectorBundlePool({
	dir,
	logger = {},
	expectedRelease,
}: {
	dir: string;
	logger?: LoadLogger;
	expectedRelease?: string;
}): DetectorBundlePool {
	const pool = new DetectorBundlePool();
	pool.loadFromDir({ dir, logger, expectedRelease });
	globalPool = pool;
	globalPoolDir = dir;
	return pool;
}

/**
 * Write a pool to `dir` in the same `{id}.js` / `{id}.json` layout
 * {@link DetectorBundlePool.loadFromDir} reads, so a pushed pool is picked up
 * again on the next boot instead of vanishing with the process.
 *
 * Writes *into* `dir` and never replaces the directory itself. In the provider
 * container `dir` is a bind-mount point, and removing or renaming over a mount
 * point from inside the container fails with EBUSY ("Device or resource busy")
 * — which is exactly what an earlier stage-into-a-sibling-and-rename version of
 * this function did on every push.
 *
 * Each file is still written to a temp name and renamed into place, so a reader
 * never observes a partially-written bundle; renames within one directory are
 * atomic and don't touch the mount. Bundles no longer in the pool are then
 * pruned, giving replace semantics rather than an ever-growing merge.
 *
 * Throws on failure — the caller decides whether an unpersisted push is
 * acceptable.
 */
export function persistDetectorBundlePool(
	bundles: Map<string, PoolBundle>,
	dir: string = globalPoolDir,
): void {
	// No-op when the directory already exists (the mounted case).
	mkdirSync(dir, { recursive: true });

	const written = new Set<string>();
	for (const [bundleId, bundle] of bundles) {
		const jsName = `${bundleId}.js`;
		const jsonName = `${bundleId}.json`;

		const jsTmp = join(dir, `.${jsName}.tmp`);
		writeFileSync(jsTmp, bundle.js, "utf8");
		renameSync(jsTmp, join(dir, jsName));

		const jsonTmp = join(dir, `.${jsonName}.tmp`);
		writeFileSync(
			jsonTmp,
			JSON.stringify({
				privateKey: bundle.privateKey,
				...(bundle.innerConfig && { innerConfig: bundle.innerConfig }),
				...(bundle.format && { format: bundle.format }),
				...(bundle.release && { release: bundle.release }),
				...(bundle.payloadLayout && {
					payloadLayout: bundle.payloadLayout,
				}),
				...(bundle.keyMap && { keyMap: bundle.keyMap }),
			}),
			// Secrets: owner read/write only. The volume is host-mounted, so this
			// is the only thing standing between the pool and any other process
			// sharing the mount.
			{ encoding: "utf8", mode: 0o600 },
		);
		renameSync(jsonTmp, join(dir, jsonName));

		written.add(jsName);
		written.add(jsonName);
	}

	// Drop bundles that are no longer in the pool so the on-disk set matches
	// memory. Only ever touches `{id}.js` / `{id}.json`, leaving anything else
	// in the directory (manifest.json is matched and removed with them, which is
	// intended — a stale manifest describing a replaced pool is worse than none).
	for (const entry of readdirSync(dir)) {
		if (
			(extname(entry) === ".js" || extname(entry) === ".json") &&
			!written.has(entry)
		) {
			rmSync(join(dir, entry), { force: true });
		}
	}
}

/** Get the global pool, or `null` if {@link initDetectorBundlePool} was never called. */
export function getDetectorBundlePool(): DetectorBundlePool | null {
	return globalPool;
}

/** Where the global pool was last loaded from — the host-mounted volume. */
export function getDetectorBundlePoolDir(): string {
	return globalPoolDir;
}

/**
 * Hot-swap the global pool's contents (admin "emergency push" channel) and
 * write it to the pool directory so it survives a restart. Creates the global
 * pool if it does not exist yet.
 *
 * The in-memory swap happens first and is never rolled back: a running provider
 * serving the new pool is the point of the push, and it is strictly better than
 * a provider serving the old one. A failed persist is reported so the caller can
 * warn — the pool is live but will be lost on the next restart.
 *
 * Every replace also rotates the assign secret, to the one the push carried or
 * else a random one, so no caller keeps the bundle it was mapped to before.
 * Bindings already handed out name their bundle by id, so the rotation does
 * not change whether they still decrypt.
 */
export function replaceDetectorBundlePool(
	bundles: Map<string, PoolBundle>,
	logger: LoadLogger = {},
	assignSecret?: Buffer,
): { count: number; persisted: boolean } {
	if (!globalPool) {
		globalPool = new DetectorBundlePool();
	}
	const accepted = filterPoolBundles(bundles, logger);
	globalPool.replace(accepted);

	let persisted = false;
	try {
		persistDetectorBundlePool(accepted);
		persisted = true;
	} catch (error) {
		logger.warn?.("failed to persist detector bundle pool to disk", {
			dir: globalPoolDir,
			error: error instanceof Error ? error.message : String(error),
		});
	}

	const rotated = rotateAssignSecret(globalPoolDir, assignSecret);
	if (rotated.persistError) {
		persisted = false;
		logger.warn?.("failed to persist the rotated assign secret", {
			dir: globalPoolDir,
			error: rotated.persistError.message,
		});
	}
	logger.info?.("assign secret rotated", {
		source: rotated.generated ? "generated" : "pushed",
	});

	return { count: globalPool.size(), persisted };
}
