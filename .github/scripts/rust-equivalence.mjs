#!/usr/bin/env node
// Runs the Rust port's equivalence generators: each package's rust/equivalence/*.ts scripts that
// write the vectors the cargo tests compare the Rust against. They run this checkout's TS on the
// current Node, against MongoDB on 127.0.0.1:${PROSOPO_TEST_MONGO_PORT:-27999} (root/root), a
// second MongoDB with no users on 127.0.0.1:${PROSOPO_EQUIVALENCE_MONGO_PORT:-27998}, and Redis
// Stack on ${PROSOPO_TEST_REDIS_URL:-redis://localhost:6379} (password root).
//
//   node .github/scripts/rust-equivalence.mjs
//        [--packages packages/util,packages/provider | --changed-files list.txt]
//        [--repeat] [--json out.json] [--summary out.md] [--print generators|packages|crates]
//
// --changed-files picks the ported packages those files can affect, dependents included.
// A package's own `equivalence` script fixes the order of the generators it names; any other
// generator in its rust/equivalence/ runs after them, by name. Exits 1 if a generator fails.

import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..", "..");
const GENERATOR = /^(generate[^/]*|methods|redis)\.ts$/;
const TIMEOUT_MS = 20 * 60 * 1000;
const TAIL_LINES = 40;

const option = (name) => {
	const at = process.argv.indexOf(`--${name}`);
	return at >= 0 ? process.argv[at + 1] : undefined;
};

const git = (...args) =>
	spawnSync("git", args, { cwd: ROOT, encoding: "utf8", maxBuffer: 1 << 28 })
		.stdout;

const portedPackages = () =>
	[
		...new Set(
			git("ls-files", "*/rust/equivalence/*.ts")
				.split("\n")
				.filter(Boolean)
				.map((file) => file.slice(0, file.indexOf("/rust/equivalence/"))),
		),
	].sort();

const walk = (dir) =>
	readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
		const path = join(dir, entry.name);
		if (entry.isDirectory())
			return entry.name === "node_modules" ? [] : walk(path);
		return GENERATOR.test(entry.name) ? [path] : [];
	});

const privateFixturesMissing = (path) =>
	path.endsWith("generate-decision-machines-private.ts") &&
	!existsSync(
		join(ROOT, "packages/provider/fixtures/decision-machines/machines"),
	);

// Each generator as { file, cwd }: the package's equivalence scripts name theirs either relative to
// the package or, through `pnpm --workspace-root exec`, relative to the root, and run from there.
const generatorsOf = (pkg) => {
	const pkgDir = join(ROOT, pkg);
	const scripts =
		JSON.parse(readFileSync(join(pkgDir, "package.json"), "utf8")).scripts ??
		{};
	const named = Object.entries(scripts)
		.filter(
			([name]) => name === "equivalence" || name.startsWith("equivalence:"),
		)
		.flatMap(([, command]) =>
			[...command.matchAll(/\btsx\s+(\S+\.ts)\b/g)].map((m) => m[1]),
		)
		.map((path) =>
			existsSync(join(pkgDir, path))
				? { file: join(pkgDir, path), cwd: pkgDir }
				: { file: join(ROOT, path), cwd: ROOT },
		)
		.filter(({ file }) => GENERATOR.test(file.split("/").pop()));
	const seen = new Set(named.map(({ file }) => file));
	const rest = walk(join(pkgDir, "rust", "equivalence"))
		.filter((file) => !seen.has(file))
		.sort()
		.map((file) => ({ file, cwd: pkgDir }));
	return [...named, ...rest].filter(
		({ file }) => !privateFixturesMissing(file),
	);
};

// The live generators and tests use a mongod with a root/root user; database's methods.ts records
// every command a fresh connection sends, so it takes one with no users at all.
const storeEnv = () => {
	const mongoPort = process.env.PROSOPO_TEST_MONGO_PORT ?? "27999";
	const bareMongoUrl = `mongodb://127.0.0.1:${process.env.PROSOPO_EQUIVALENCE_MONGO_PORT ?? "27998"}`;
	return {
		PROSOPO_TEST_MONGO_PORT: mongoPort,
		PROSOPO_TEST_MONGO_URL: process.env.PROSOPO_TEST_MONGO_URL ?? bareMongoUrl,
		PROSOPO_EQUIVALENCE_MONGO_URL:
			process.env.PROSOPO_EQUIVALENCE_MONGO_URL ?? bareMongoUrl,
		PROSOPO_TEST_REDIS_URL:
			process.env.PROSOPO_TEST_REDIS_URL ?? "redis://localhost:6379",
	};
};

const tail = (text) => text.split("\n").slice(-TAIL_LINES).join("\n");

const workspacePackages = () => {
	const listed = spawnSync("pnpm", ["ls", "-r", "--depth", "-1", "--json"], {
		cwd: ROOT,
		encoding: "utf8",
		maxBuffer: 1 << 28,
	});
	if (listed.status !== 0) throw new Error(`pnpm ls failed: ${listed.stderr}`);
	return JSON.parse(listed.stdout).map(({ name, path }) => {
		const manifest = JSON.parse(
			readFileSync(join(path, "package.json"), "utf8"),
		);
		const uses = Object.keys({
			...manifest.dependencies,
			...manifest.devDependencies,
		});
		return { name, dir: relative(ROOT, path), uses };
	});
};

// The ported packages a change to these files can move: the packages the files are in, and every
// workspace package that depends on one of them, directly or not.
const affectedBy = (files) => {
	const all = workspacePackages();
	const touched = new Set(
		all
			.filter(
				({ dir }) => dir && files.some((file) => file.startsWith(`${dir}/`)),
			)
			.map(({ name }) => name),
	);
	for (let grew = true; grew; ) {
		grew = false;
		for (const { name, uses } of all) {
			if (!touched.has(name) && uses.some((used) => touched.has(used))) {
				touched.add(name);
				grew = true;
			}
		}
	}
	const dirs = new Set(
		all.filter(({ name }) => touched.has(name)).map(({ dir }) => dir),
	);
	return portedPackages().filter((pkg) => dirs.has(pkg));
};

const crateOf = (pkg) =>
	readFileSync(join(ROOT, pkg, "Cargo.toml"), "utf8").match(
		/^name\s*=\s*"([^"]+)"/m,
	)?.[1];

const packages = option("packages")
	? option("packages").split(",").filter(Boolean)
	: option("changed-files")
		? affectedBy(
				readFileSync(option("changed-files"), "utf8")
					.split("\n")
					.filter(Boolean),
			)
		: portedPackages();
const plan = packages.flatMap((pkg) =>
	generatorsOf(pkg).map((generator) => ({ pkg, ...generator })),
);

if (option("print")) {
	const print = {
		generators: () => plan.map(({ file }) => relative(ROOT, file)),
		packages: () => packages,
		crates: () => packages.map(crateOf).filter(Boolean),
	}[option("print")];
	if (!print) throw new Error("--print takes generators, packages or crates");
	for (const line of print()) process.stdout.write(`${line}\n`);
	process.exit(0);
}

const tsx = join(ROOT, "node_modules", ".bin", "tsx");
const env = { ...process.env, ...storeEnv() };

const runGenerator = ({ file, cwd }) => {
	const run = spawnSync(tsx, [file], {
		cwd,
		env,
		encoding: "utf8",
		timeout: TIMEOUT_MS,
		maxBuffer: 1 << 28,
	});
	return { run, output: `${run.stdout ?? ""}${run.stderr ?? ""}` };
};

// A generator that fails is run once more before it counts: the live ones drive a real provider
// over real stores, and a stray worker exit or timing slip now and then kills one run.
const runPlan = () =>
	plan.map((generator) => {
		const name = relative(ROOT, generator.file);
		process.stdout.write(`::group::${name}\n`);
		const started = Date.now();
		let { run, output } = runGenerator(generator);
		if (run.status !== 0) {
			process.stdout.write(
				`${output}\n${name} failed (${run.error?.message ?? `exit ${run.status}`}); running it again\n`,
			);
			({ run, output } = runGenerator(generator));
		}
		process.stdout.write(output);
		process.stdout.write("::endgroup::\n");
		const passed = run.status === 0;
		const seconds = Math.round((Date.now() - started) / 1000);
		if (!passed)
			process.stdout.write(
				`::error title=generator failed::${name} (${run.error?.message ?? `exit ${run.status}`})\n`,
			);
		return {
			package: generator.pkg,
			generator: name,
			passed,
			seconds,
			tail: passed ? "" : tail(output),
		};
	});

const changedFiles = () =>
	git("status", "--porcelain", "--untracked-files=all", "--", ...packages)
		.split("\n")
		.filter(Boolean)
		.map((line) => line.slice(3))
		.filter(
			(file) => file.includes("/rust/equivalence/") && !file.endsWith(".ts"),
		);

const digest = (file) =>
	existsSync(join(ROOT, file))
		? createHash("sha256")
				.update(readFileSync(join(ROOT, file)))
				.digest("hex")
		: "";

let results = runPlan();
// --repeat runs every generator a second time: a file whose content differs between the two runs
// records something fresh each run (a date, a timing, a random draw) and says nothing about drift.
let unstable = [];
if (process.argv.includes("--repeat")) {
	const first = new Map(changedFiles().map((file) => [file, digest(file)]));
	const again = runPlan();
	results = results.map((result, i) => (result.passed ? again[i] : result));
	const files = new Set([...first.keys(), ...changedFiles()]);
	unstable = [...files]
		.filter((file) => first.get(file) !== digest(file))
		.sort();
}

const changed = changedFiles().filter((file) => !unstable.includes(file));
const diffStat = changed.length
	? git("diff", "--stat=120", "--", ...changed).trim()
	: "";
const failed = results.filter(({ passed }) => !passed);

if (option("json")) {
	writeFileSync(
		option("json"),
		`${JSON.stringify({ packages, results, changed, unstable, diffStat }, null, "\t")}\n`,
	);
}
if (option("summary")) {
	const lines = [
		`${results.length - failed.length} of ${results.length} generators ran in ${packages.length} packages.`,
		"",
		...(failed.length
			? [
					"Failed generators:",
					"",
					...failed.map(({ generator }) => `- \`${generator}\``),
					"",
				]
			: []),
		changed.length
			? "Vector files the generators changed:"
			: "No vector file changed.",
		...(changed.length
			? ["", "```", diffStat || changed.join("\n"), "```"]
			: []),
		...(unstable.length
			? [
					"",
					`Left out: ${unstable.length} files record something new on every run (${unstable.map((file) => `\`${file.split("/").pop()}\``).join(", ")}).`,
				]
			: []),
	];
	writeFileSync(option("summary"), `${lines.join("\n")}\n`);
}
process.exit(failed.length ? 1 : 0);
