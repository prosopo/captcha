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

import {
	mkdtempSync,
	readdirSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	DetectorBundlePool,
	getDetectorBundlePool,
	initDetectorBundlePool,
	persistDetectorBundlePool,
	replaceDetectorBundlePool,
} from "./bundlePool.js";

const writeBundle = (
	dir: string,
	id: string,
	js: string,
	secrets:
		| {
				privateKey?: string;
				innerConfig?: string;
				format?: string;
				release?: string;
				payloadLayout?: string;
				keyMap?: string;
		  }
		| string,
): void => {
	writeFileSync(join(dir, `${id}.js`), js);
	writeFileSync(
		join(dir, `${id}.json`),
		typeof secrets === "string" ? secrets : JSON.stringify(secrets),
	);
};

describe("DetectorBundlePool", () => {
	let dir: string;

	beforeEach(() => {
		dir = mkdtempSync(join(tmpdir(), "pool-"));
	});

	afterEach(() => {
		rmSync(dir, { recursive: true, force: true });
	});

	it("loads paired js/json bundles", () => {
		writeBundle(dir, "bundle-0", "JS0", {
			privateKey: "PK0",
			innerConfig: "C0",
		});
		writeBundle(dir, "bundle-1", "JS1", {
			privateKey: "PK1",
			innerConfig: "C1",
		});

		const pool = new DetectorBundlePool();
		pool.loadFromDir({ dir });

		expect(pool.size()).toBe(2);
		expect(pool.get("bundle-0")).toEqual({
			js: "JS0",
			privateKey: "PK0",
			innerConfig: "C0",
		});
		expect(pool.get("bundle-1")?.js).toBe("JS1");
		expect(pool.get("missing")).toBeUndefined();
	});

	it("skips a js file with no json sibling", () => {
		writeFileSync(join(dir, "orphan.js"), "JS");
		writeBundle(dir, "ok", "JS", { privateKey: "PK", innerConfig: "C" });

		const pool = new DetectorBundlePool();
		pool.loadFromDir({ dir });

		expect(pool.size()).toBe(1);
		expect(pool.get("ok")).toBeDefined();
		expect(pool.get("orphan")).toBeUndefined();
	});

	it("skips malformed secrets and invalid json", () => {
		writeBundle(dir, "bad-shape", "JS", { privateKey: "PK" }); // missing innerConfig
		writeBundle(dir, "bad-json", "JS", "{not json");
		writeBundle(dir, "good", "JS", { privateKey: "PK", innerConfig: "C" });

		const pool = new DetectorBundlePool();
		pool.loadFromDir({ dir });

		expect(pool.size()).toBe(1);
		expect(pool.get("good")).toBeDefined();
	});

	it("ignores non-js files", () => {
		writeFileSync(join(dir, "manifest.json"), JSON.stringify({ count: 1 }));
		writeBundle(dir, "b", "JS", { privateKey: "PK", innerConfig: "C" });

		const pool = new DetectorBundlePool();
		pool.loadFromDir({ dir });
		expect(pool.size()).toBe(1);
	});

	it("yields an empty pool for a missing directory", () => {
		const pool = new DetectorBundlePool();
		pool.loadFromDir({ dir: join(dir, "does-not-exist") });
		expect(pool.size()).toBe(0);
		expect(() => pool.at(0)).toThrow(/empty/);
	});

	it("at returns valid pool members and is stable for a given index", () => {
		for (let i = 0; i < 5; i++) {
			writeBundle(dir, `bundle-${i}`, `JS${i}`, {
				privateKey: `PK${i}`,
				innerConfig: `C${i}`,
			});
		}
		const pool = new DetectorBundlePool();
		pool.loadFromDir({ dir });

		const seen = new Set<string>();
		for (let i = 0; i < 500; i++) {
			const { bundleId, bundle } = pool.at(i);
			expect(pool.get(bundleId)).toBe(bundle);
			expect(pool.at(i).bundleId).toBe(bundleId);
			seen.add(bundleId);
		}
		// Successive indices walk the whole pool.
		expect(seen.size).toBe(5);
	});

	it("replace hot-swaps the pool", () => {
		writeBundle(dir, "old", "JS", { privateKey: "PK", innerConfig: "C" });
		const pool = new DetectorBundlePool();
		pool.loadFromDir({ dir });
		expect(pool.get("old")).toBeDefined();

		pool.replace(
			new Map([["new", { js: "NJS", privateKey: "NPK", innerConfig: "NC" }]]),
		);
		expect(pool.get("old")).toBeUndefined();
		expect(pool.get("new")?.js).toBe("NJS");
		expect(pool.size()).toBe(1);
	});

	it("initialises and exposes the global singleton", () => {
		writeBundle(dir, "b", "JS", { privateKey: "PK", innerConfig: "C" });
		const pool = initDetectorBundlePool({ dir });
		expect(getDetectorBundlePool()).toBe(pool);
		expect(getDetectorBundlePool()?.size()).toBe(1);
	});
	it("skips bundles stamped with a different release", () => {
		writeBundle(dir, "match", "JS", {
			privateKey: "PK",
			innerConfig: "C",
			release: "3.6.64",
		});
		writeBundle(dir, "stale", "JS", {
			privateKey: "PK",
			innerConfig: "C",
			release: "3.6.10",
		});
		const pool = new DetectorBundlePool();
		pool.loadFromDir({ dir, logger: {}, expectedRelease: "3.6.64" });
		expect(pool.get("match")).toBeDefined();
		expect(pool.get("stale")).toBeUndefined();
		expect(pool.size()).toBe(1);
	});

	it("loads every bundle when no expected release is given", () => {
		writeBundle(dir, "a", "JS", {
			privateKey: "PK",
			innerConfig: "C",
			release: "3.6.10",
		});
		writeBundle(dir, "b", "JS", { privateKey: "PK", innerConfig: "C" });
		const pool = new DetectorBundlePool();
		pool.loadFromDir({ dir });
		expect(pool.size()).toBe(2);
	});

	it("keeps unstamped bundles when a release is expected", () => {
		// Pools built before stamping existed still load — warned about, not dropped.
		writeBundle(dir, "legacy", "JS", { privateKey: "PK", innerConfig: "C" });
		const pool = new DetectorBundlePool();
		pool.loadFromDir({ dir, logger: {}, expectedRelease: "3.6.64" });
		expect(pool.get("legacy")).toBeDefined();
	});

	it("persists a pushed pool so it reloads after a restart", () => {
		initDetectorBundlePool({ dir });
		const { count, persisted } = replaceDetectorBundlePool(
			new Map([
				[
					"pushed",
					{
						js: "PJS",
						privateKey: "PPK",
						innerConfig: "PC",
						release: "3.6.64",
					},
				],
			]),
		);
		expect(count).toBe(1);
		expect(persisted).toBe(true);

		// Simulate a restart: fresh pool, same directory.
		const reloaded = new DetectorBundlePool();
		reloaded.loadFromDir({ dir });
		expect(reloaded.get("pushed")?.js).toBe("PJS");
		expect(reloaded.get("pushed")?.privateKey).toBe("PPK");
		expect(reloaded.get("pushed")?.release).toBe("3.6.64");
	});

	it("carries a bundle's payload layout through load and persist", () => {
		// The decoder cannot read a bundle's payload without it, so losing it
		// anywhere on this path silently fails every session on that bundle.
		writeBundle(dir, "laid-out", "JS", {
			privateKey: "PK",
			innerConfig: "C",
			payloadLayout: "TFY=",
		});
		const pool = new DetectorBundlePool();
		pool.loadFromDir({ dir });
		expect(pool.get("laid-out")?.payloadLayout).toBe("TFY=");

		const persistDir = mkdtempSync(join(tmpdir(), "pool-persist-"));
		try {
			persistDetectorBundlePool(
				new Map([
					[
						"laid-out",
						{
							js: "JS",
							privateKey: "PK",
							innerConfig: "C",
							payloadLayout: "TFY=",
						},
					],
				]),
				persistDir,
			);
			const reloaded = new DetectorBundlePool();
			reloaded.loadFromDir({ dir: persistDir });
			expect(reloaded.get("laid-out")?.payloadLayout).toBe("TFY=");
		} finally {
			rmSync(persistDir, { recursive: true, force: true });
		}
	});

	it("carries a bundle's second decode parameter through load and persist", () => {
		// Same contract as payloadLayout: the bundle still loads and serves
		// without it, so losing it anywhere on this path fails silently.
		writeBundle(dir, "mapped", "JS", {
			privateKey: "PK",
			innerConfig: "C",
			keyMap: "S00=",
		});
		const pool = new DetectorBundlePool();
		pool.loadFromDir({ dir });
		expect(pool.get("mapped")?.keyMap).toBe("S00=");

		const persistDir = mkdtempSync(join(tmpdir(), "pool-persist-"));
		try {
			persistDetectorBundlePool(
				new Map([
					[
						"mapped",
						{
							js: "JS",
							privateKey: "PK",
							innerConfig: "C",
							keyMap: "S00=",
						},
					],
				]),
				persistDir,
			);
			const reloaded = new DetectorBundlePool();
			reloaded.loadFromDir({ dir: persistDir });
			expect(reloaded.get("mapped")?.keyMap).toBe("S00=");
		} finally {
			rmSync(persistDir, { recursive: true, force: true });
		}
	});

	it("loads a bundle with no payload layout, which decodes canonically", () => {
		writeBundle(dir, "legacy", "JS", { privateKey: "PK", innerConfig: "C" });
		const pool = new DetectorBundlePool();
		pool.loadFromDir({ dir });
		expect(pool.get("legacy")?.payloadLayout).toBeUndefined();
	});

	it("persists without replacing the pool directory itself", () => {
		// In the container the pool dir is a bind-mount point: removing or
		// renaming over it fails with EBUSY. Pin the property that makes this
		// safe — the directory we were given must survive the write untouched.
		const before = statSync(dir).ino;
		persistDetectorBundlePool(
			new Map([["b", { js: "JS", privateKey: "PK", innerConfig: "C" }]]),
			dir,
		);
		expect(statSync(dir).ino).toBe(before);
		const reloaded = new DetectorBundlePool();
		reloaded.loadFromDir({ dir });
		expect(reloaded.get("b")?.js).toBe("JS");
	});

	it("leaves no temp files behind", () => {
		persistDetectorBundlePool(
			new Map([["b", { js: "JS", privateKey: "PK", innerConfig: "C" }]]),
			dir,
		);
		expect(readdirSync(dir).filter((f) => f.includes(".tmp"))).toEqual([]);
	});

	it("persist replaces the previous pool rather than merging into it", () => {
		writeBundle(dir, "old", "JS", { privateKey: "PK", innerConfig: "C" });
		persistDetectorBundlePool(
			new Map([["new", { js: "NJS", privateKey: "NPK", innerConfig: "NC" }]]),
			dir,
		);
		const reloaded = new DetectorBundlePool();
		reloaded.loadFromDir({ dir });
		expect(reloaded.get("old")).toBeUndefined();
		expect(reloaded.size()).toBe(1);
	});

	describe("open-format bundles", () => {
		afterEach(() => {
			vi.unstubAllEnvs();
		});

		it("are skipped unless the node opts in", () => {
			writeBundle(dir, "open", "JS", { privateKey: "PK", format: "open-v1" });
			writeBundle(dir, "sealed", "JS", { privateKey: "PK", innerConfig: "C" });

			const pool = new DetectorBundlePool();
			pool.loadFromDir({ dir });

			expect(pool.get("open")).toBeUndefined();
			expect(pool.get("sealed")).toBeDefined();
		});

		it("load without an innerConfig once the node opts in", () => {
			vi.stubEnv("PROSOPO_DETECTOR_OPEN_FORMAT", "1");
			writeBundle(dir, "open", "JS", { privateKey: "PK", format: "open-v1" });

			const pool = new DetectorBundlePool();
			pool.loadFromDir({ dir });

			expect(pool.get("open")).toEqual({
				js: "JS",
				privateKey: "PK",
				format: "open-v1",
			});
		});

		it("do not exempt a sealed bundle from needing an innerConfig", () => {
			vi.stubEnv("PROSOPO_DETECTOR_OPEN_FORMAT", "1");
			writeBundle(dir, "sealed", "JS", { privateKey: "PK" });

			const pool = new DetectorBundlePool();
			pool.loadFromDir({ dir });

			expect(pool.size()).toBe(0);
		});

		it("reject an unknown format", () => {
			vi.stubEnv("PROSOPO_DETECTOR_OPEN_FORMAT", "1");
			writeBundle(dir, "future", "JS", { privateKey: "PK", format: "open-v2" });

			const pool = new DetectorBundlePool();
			pool.loadFromDir({ dir });

			expect(pool.size()).toBe(0);
		});

		it("are dropped from a push to a node that has not opted in", () => {
			initDetectorBundlePool({ dir });

			const { count } = replaceDetectorBundlePool(
				new Map([
					["open", { js: "JS", privateKey: "PK", format: "open-v1" }],
					["sealed", { js: "JS", privateKey: "PK", innerConfig: "C" }],
				]),
			);

			expect(count).toBe(1);
			expect(getDetectorBundlePool()?.get("open")).toBeUndefined();
			expect(readdirSync(dir).sort()).toEqual([
				".assign-secret",
				"sealed.js",
				"sealed.json",
			]);
		});

		it("persist their format so they reload after a restart", () => {
			vi.stubEnv("PROSOPO_DETECTOR_OPEN_FORMAT", "1");
			persistDetectorBundlePool(
				new Map([["open", { js: "JS", privateKey: "PK", format: "open-v1" }]]),
				dir,
			);

			const reloaded = new DetectorBundlePool();
			reloaded.loadFromDir({ dir });

			expect(reloaded.get("open")?.format).toBe("open-v1");
		});
	});
});
