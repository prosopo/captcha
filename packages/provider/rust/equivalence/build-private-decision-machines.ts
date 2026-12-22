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

// Builds the production decision machines from the private repo's origin/main into the
// gitignored fixtures/decision-machines/, the way its scripts/buildMachines.ts does, plus the
// input-behaviour wasm module they call. Everything written here is private: this repo is
// public, so none of it may be committed.
//
// Public @prosopo/* packages resolve to this worktree's dist/esm builds
// (`pnpm exec turbo run build:esm --filter='@prosopo/provider...'`), @prosopo/types-private to
// the archived private source, anything else from the private repo's node_modules.
//
//   CAPTCHA_PRIVATE_REPO=<path> npx tsx rust/equivalence/build-private-decision-machines.ts [--skip-module]
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
	copyFileSync,
	existsSync,
	mkdirSync,
	readFileSync,
	readdirSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import vm from "node:vm";
import type { OnResolveArgs, OnResolveResult, Plugin } from "esbuild";

type Esbuild = typeof import("esbuild");

const here = dirname(fileURLToPath(import.meta.url));
export const WORKTREE_ROOT = resolve(here, "..", "..", "..", "..");
export const FIXTURE_DIR = resolve(
	here,
	"..",
	"..",
	"fixtures",
	"decision-machines",
);
export const SRC_PRIVATE_DIR = join(FIXTURE_DIR, "src-private");
export const MACHINES_DIR = join(FIXTURE_DIR, "machines");
export const MODULES_DIR = join(FIXTURE_DIR, "modules");
export const INPUT_BEHAVIOUR_WASM = join(MODULES_DIR, "input-behaviour.wasm");
export const PRIVATE_REPO = resolve(
	process.env.CAPTCHA_PRIVATE_REPO ?? "/home/chris/dev/prosopo/captcha-private",
);
const PRIVATE_REF = "origin/main";
const ARCHIVED_PATHS = ["packages/decision-machines", "packages/types-private"];
const DM_PACKAGE = join(SRC_PRIVATE_DIR, "packages", "decision-machines");
const SOURCES_DIR = join(DM_PACKAGE, "src", "sources");
const PUBLISH_LIMIT_CHARS = 65_536;

// Must stay byte-identical to `gatedEntry` in the private scripts/buildMachines.ts; the build
// refuses to run if the archived script no longer contains it.
const gatedEntry = (): string =>
	`import * as machine from "./index.js";
import { gateMachine } from "../../shared/gatedMachine.js";

export * from "./index.js";

export const { route, decide } = gateMachine(machine);
`;

const git = (repo: string, args: string[]): Buffer =>
	execFileSync("git", ["-C", repo, ...args], { maxBuffer: 1 << 30 });

const extractArchive = (repo: string, paths: string[], into: string): void => {
	rmSync(into, { recursive: true, force: true });
	mkdirSync(into, { recursive: true });
	const tar = join(
		into,
		"..",
		`${createHash("sha256").update(into).digest("hex").slice(0, 8)}.tar`,
	);
	git(repo, ["archive", "-o", tar, PRIVATE_REF, ...paths]);
	execFileSync("tar", ["-xf", tar, "-C", into]);
	rmSync(tar);
};

const loadEsbuild = async (): Promise<{ esbuild: Esbuild; from: string }> => {
	const candidates = [
		import.meta.url,
		pathToFileURL(
			join(PRIVATE_REPO, "packages", "decision-machines", "package.json"),
		).href,
	];
	for (const from of candidates) {
		try {
			const path = createRequire(from).resolve("esbuild");
			const esbuild: Esbuild = await import(pathToFileURL(path).href);
			return { esbuild, from: path };
		} catch {}
	}
	throw new Error(
		"esbuild resolves from neither this worktree nor the private repo",
	);
};

interface PackageJson {
	main?: string;
	sideEffects?: boolean | string[];
	exports?: Record<string, string | { import?: string; default?: string }>;
}

const readPackageJson = (dir: string): PackageJson =>
	JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));

const exportTarget = (
	pkg: PackageJson,
	subpath: string,
): string | undefined => {
	const entry = pkg.exports?.[subpath];
	if (typeof entry === "string") return entry;
	if (entry) return entry.import ?? entry.default;
	return subpath === "." ? pkg.main : undefined;
};

const sourceFor = (pkgDir: string, distTarget: string): string | undefined => {
	const stem = distTarget
		.replace(/^\.?\/?dist\/esm\//, "src/")
		.replace(/\.js$/, "");
	return [`${stem}.ts`, `${stem}.tsx`, join(stem, "index.ts")]
		.map((candidate) => join(pkgDir, candidate))
		.find((candidate) => existsSync(candidate));
};

const isUnder = (path: string, dir: string): boolean => {
	const rel = relative(dir, path);
	return rel !== "" && !rel.startsWith("..");
};

const resolutionPlugin = (): Plugin => ({
	name: "private-decision-machines",
	setup(build) {
		const fromPrivateArchive = (args: OnResolveArgs): boolean =>
			args.resolveDir !== "" && isUnder(args.resolveDir, SRC_PRIVATE_DIR);

		build.onResolve(
			{ filter: /^@prosopo\// },
			(args): OnResolveResult | undefined => {
				if (!fromPrivateArchive(args)) return undefined;
				const [, name, ...rest] = args.path.split("/");
				if (!name) return undefined;
				const subpath = rest.length > 0 ? `./${rest.join("/")}` : ".";
				const isPrivate = name === "types-private";
				const pkgDir = isPrivate
					? join(SRC_PRIVATE_DIR, "packages", name)
					: join(WORKTREE_ROOT, "packages", name);
				if (!existsSync(join(pkgDir, "package.json"))) {
					throw new Error(`${args.path}: no package at ${pkgDir}`);
				}
				const pkg = readPackageJson(pkgDir);
				const target = exportTarget(pkg, subpath);
				if (!target)
					throw new Error(`${args.path}: ${pkgDir} does not export ${subpath}`);
				const path = isPrivate
					? sourceFor(pkgDir, target)
					: join(pkgDir, target);
				if (!path || !existsSync(path)) {
					throw new Error(
						`${args.path}: ${path ?? target} is missing; run pnpm exec turbo run build:esm --filter='@prosopo/provider...'`,
					);
				}
				return {
					path,
					...(pkg.sideEffects === false && { sideEffects: false }),
				};
			},
		);

		build.onResolve(
			{ filter: /^[^./]/ },
			async (args): Promise<OnResolveResult | undefined> => {
				if (!fromPrivateArchive(args) || args.path.startsWith("node:"))
					return undefined;
				const resolved = await build.resolve(args.path, {
					kind: args.kind,
					resolveDir: join(
						PRIVATE_REPO,
						relative(SRC_PRIVATE_DIR, args.resolveDir),
					),
				});
				if (resolved.errors.length > 0) {
					return { errors: resolved.errors };
				}
				return { path: resolved.path, sideEffects: resolved.sideEffects };
			},
		);
	},
});

const listSourceMachines = (): string[] =>
	readdirSync(SOURCES_DIR)
		.filter((name) => statSync(join(SOURCES_DIR, name)).isDirectory())
		.sort();

const buildOne = async (esbuild: Esbuild, name: string): Promise<boolean> => {
	const outfile = join(MACHINES_DIR, `${name}.cjs`);
	const bundle = (minifyIdentifiers: boolean) =>
		esbuild.build({
			stdin: {
				contents: gatedEntry(),
				resolveDir: join(SOURCES_DIR, name),
				sourcefile: `${name}.gated-entry.ts`,
				loader: "ts",
			},
			bundle: true,
			platform: "node",
			format: "cjs",
			target: "node18",
			minifyWhitespace: true,
			minifySyntax: true,
			minifyIdentifiers,
			outfile,
			legalComments: "none",
			treeShaking: true,
			plugins: [resolutionPlugin()],
			logLevel: "silent",
		});
	await bundle(false);
	if (statSync(outfile).size > PUBLISH_LIMIT_CHARS) {
		await bundle(true);
		return true;
	}
	return false;
};

type MachineExports = Record<string, unknown>;

const exportedFunctions = (source: string): string[] => {
	const sandbox = {
		module: { exports: {} as MachineExports },
		exports: {},
		callModule: (): undefined => undefined,
	};
	new vm.Script(source, { filename: "decision-machine.js" }).runInContext(
		vm.createContext(sandbox),
		{ timeout: 1000 },
	);
	const exported: unknown = sandbox.module.exports;
	if (typeof exported === "function") return ["default"];
	if (!exported || typeof exported !== "object") return [];
	return Object.entries(exported)
		.filter(([, value]) => typeof value === "function")
		.map(([key]) => key)
		.sort();
};

const buildInputBehaviourModule = (): void => {
	const protect = join(PRIVATE_REPO, "protect");
	const scratch = join(tmpdir(), "dm-input-behaviour-build");
	extractArchive(
		protect,
		[
			"crates/input-behaviour",
			"crates/input-trace",
			"crates/telemetry",
			"crates/types/schemas",
		],
		scratch,
	);
	const target = join(tmpdir(), "dm-input-behaviour-target");
	execFileSync(
		"cargo",
		["build", "--release", "--lib", "--target", "wasm32-unknown-unknown"],
		{
			cwd: join(scratch, "crates", "input-behaviour"),
			stdio: "inherit",
			env: { ...process.env, CARGO_TARGET_DIR: target },
		},
	);
	mkdirSync(MODULES_DIR, { recursive: true });
	copyFileSync(
		join(
			target,
			"wasm32-unknown-unknown",
			"release",
			"prosopo_input_behaviour.wasm",
		),
		INPUT_BEHAVIOUR_WASM,
	);
	const sha = git(protect, ["rev-parse", PRIVATE_REF]).toString().trim();
	console.log(`Built input-behaviour.wasm from protect ${sha}`);
};

const main = async (): Promise<void> => {
	const privateSha = git(PRIVATE_REPO, ["rev-parse", PRIVATE_REF])
		.toString()
		.trim();
	const captchaPin = git(PRIVATE_REPO, ["rev-parse", `${PRIVATE_REF}:captcha`])
		.toString()
		.trim();
	const worktreeHead = git(WORKTREE_ROOT, ["rev-parse", "HEAD"])
		.toString()
		.trim();
	try {
		git(WORKTREE_ROOT, ["merge-base", "--is-ancestor", captchaPin, "HEAD"]);
	} catch {
		console.warn(
			`warning: this worktree does not contain the private repo's captcha pin ${captchaPin}`,
		);
	}

	extractArchive(PRIVATE_REPO, ARCHIVED_PATHS, SRC_PRIVATE_DIR);
	const archivedBuildScript = readFileSync(
		join(DM_PACKAGE, "scripts", "buildMachines.ts"),
		"utf8",
	);
	if (!archivedBuildScript.includes(gatedEntry())) {
		throw new Error(
			"the private buildMachines.ts gated entry changed; update gatedEntry here to match",
		);
	}

	const { esbuild, from } = await loadEsbuild();
	console.log(`esbuild ${esbuild.version} (${from})`);
	rmSync(MACHINES_DIR, { recursive: true, force: true });
	mkdirSync(MACHINES_DIR, { recursive: true });

	const failed: string[] = [];
	const built: string[] = [];
	for (const name of listSourceMachines()) {
		try {
			const shortened = await buildOne(esbuild, name);
			const source = readFileSync(join(MACHINES_DIR, `${name}.cjs`), "utf8");
			const names = exportedFunctions(source);
			built.push(name);
			console.log(
				`${name}: ${source.length} chars${shortened ? " (identifiers shortened)" : ""}; exports ${names.join(", ")}`,
			);
		} catch (error) {
			failed.push(name);
			console.error(`${name}: FAILED`, error);
		}
	}

	if (!process.argv.includes("--skip-module")) {
		try {
			buildInputBehaviourModule();
		} catch (error) {
			console.error("input-behaviour module build failed", error);
		}
	}

	writeFileSync(
		join(FIXTURE_DIR, "build-info.json"),
		`${JSON.stringify(
			{
				privateRepoSha: privateSha,
				captchaPin,
				worktreeHead,
				esbuild: esbuild.version,
				machines: built,
				failed,
				inputBehaviourModule: existsSync(INPUT_BEHAVIOUR_WASM),
			},
			null,
			2,
		)}\n`,
	);
	console.log(`Built ${built.length} machines, ${failed.length} failed`);
	if (failed.length > 0) process.exitCode = 1;
};

const invokedDirectly =
	process.argv[1] !== undefined &&
	resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (invokedDirectly) {
	main().catch((error: unknown) => {
		console.error(error);
		process.exit(1);
	});
}
