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

// Captures the inputs the private repo's own test suite feeds to the bundled machines, into the
// gitignored fixtures/decision-machines/captured-calls.json. Run build-private-decision-machines.ts
// first. The suite runs in a scratch copy under /tmp of the archived decision-machines package,
// against the machines built there, with `loadBundledMachine` patched to record every call to a
// bundle's exports. A defaults test is added that records each machine's five runner-facing
// exports with the suite's default inputs, whether or not the machine has them.
//
//   CAPTCHA_PRIVATE_REPO=<path> npx tsx rust/equivalence/capture-private-decision-machine-inputs.ts
import { spawnSync } from "node:child_process";
import {
	cpSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	readdirSync,
	realpathSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
	FIXTURE_DIR,
	MACHINES_DIR,
	PRIVATE_REPO,
	SRC_PRIVATE_DIR,
	WORKTREE_ROOT,
} from "./build-private-decision-machines.js";

export interface CapturedCall {
	machine: string;
	export: string;
	input: unknown;
}

const CAPTURE_ENV = "DM_CAPTURE_DIR";

const replaceOnce = (
	text: string,
	from: string,
	to: string,
	file: string,
): string => {
	const at = text.indexOf(from);
	if (at < 0 || text.indexOf(from, at + from.length) >= 0) {
		throw new Error(
			`${file}: expected exactly one occurrence of ${JSON.stringify(from)}`,
		);
	}
	return text.slice(0, at) + to + text.slice(at + from.length);
};

const RECORDER = `
import { appendFileSync as __captureAppend } from "node:fs";
import { basename as __captureBasename, join as __captureJoin } from "node:path";
import { threadId as __captureThreadId } from "node:worker_threads";

export const __recordMachineCall = (machine: string, name: string, input: unknown): void => {
	const dir = process.env.${CAPTURE_ENV};
	if (!dir) return;
	let line: string;
	try {
		line = JSON.stringify({ machine, export: name, input });
	} catch {
		return;
	}
	__captureAppend(
		__captureJoin(dir, \`\${process.pid}-\${__captureThreadId}.jsonl\`),
		\`\${line}\\n\`,
	);
};

const __recordingExports = <T extends object>(cjsPath: string, exported: T): T => {
	const machine = __captureBasename(cjsPath).replace(/\\.cjs$/, "");
	const wrapped: T = { ...exported };
	for (const [name, value] of Object.entries(exported)) {
		if (typeof value !== "function") continue;
		Object.assign(wrapped, {
			[name]: (...args: unknown[]): unknown => {
				__recordMachineCall(machine, name, args[0]);
				return value(...args);
			},
		});
	}
	return wrapped;
};
`;

const DEFAULTS_TEST = `
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { CaptchaType } from "@prosopo/types";
import { it } from "vitest";
import { __recordMachineCall, buildDecideInput, buildInput } from "../test-utils.js";

const distDir = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "dist", "sources");

it("records the default calls", () => {
	const routeInputs = [buildInput(), buildInput({ score: 0.9, countryCode: "US" })];
	const decideInputs = [
		buildDecideInput(),
		buildDecideInput({ captchaType: CaptchaType.image }),
		buildDecideInput({ captchaType: CaptchaType.puzzle }),
		buildDecideInput({ captchaResult: "failed" }),
	];
	for (const file of readdirSync(distDir).filter((f) => f.endsWith(".cjs"))) {
		const machine = file.replace(/\\.cjs$/, "");
		for (const input of routeInputs) {
			__recordMachineCall(machine, "route", input);
			__recordMachineCall(machine, "requiredCounters", input);
		}
		for (const input of decideInputs) {
			__recordMachineCall(machine, "decide", input);
			__recordMachineCall(machine, "requiredDecideCounters", input);
			__recordMachineCall(machine, "requiresAccountSighting", input);
		}
	}
});
`;

const GLOBAL_SETUP = `
import { cpSync, mkdirSync } from "node:fs";

export default async function setup(): Promise<void> {
	mkdirSync("dist/sources", { recursive: true });
	cpSync(${JSON.stringify(MACHINES_DIR)}, "dist/sources", { recursive: true });
}
`;

const TSCONFIG = {
	compilerOptions: {
		target: "ES2022",
		module: "NodeNext",
		moduleResolution: "NodeNext",
		strict: true,
		skipLibCheck: true,
	},
	include: ["src"],
};

// The private repo's installed dependencies, except @prosopo/provider: its local copy can
// predate the `./decisionMachine` export the publish tests import, so this worktree's is used.
const linkNodeModules = (into: string): void => {
	const installed = join(
		PRIVATE_REPO,
		"packages",
		"decision-machines",
		"node_modules",
	);
	if (!existsSync(installed))
		throw new Error(`${installed} is missing; install the private repo`);
	mkdirSync(join(into, "@prosopo"), { recursive: true });
	for (const entry of readdirSync(installed)) {
		if (entry === "@prosopo") continue;
		symlinkSync(join(installed, entry), join(into, entry));
	}
	for (const entry of readdirSync(join(installed, "@prosopo"))) {
		symlinkSync(
			realpathSync(join(installed, "@prosopo", entry)),
			join(into, "@prosopo", entry),
		);
	}
	symlinkSync(
		join(WORKTREE_ROOT, "packages", "provider"),
		join(into, "@prosopo", "provider"),
	);
};

const prepareScratch = (): { pkg: string; captureDir: string } => {
	const scratch = mkdtempSync(join(tmpdir(), "dm-capture-"));
	const pkg = join(scratch, "packages", "decision-machines");
	cpSync(join(SRC_PRIVATE_DIR, "packages", "decision-machines"), pkg, {
		recursive: true,
	});
	linkNodeModules(join(pkg, "node_modules"));

	const testUtilsPath = join(pkg, "src", "test-utils.ts");
	let testUtils = readFileSync(testUtilsPath, "utf8");
	testUtils = replaceOnce(
		testUtils,
		"\treturn sandbox.module.exports;\n};",
		"\treturn __recordingExports(cjsPath, sandbox.module.exports);\n};",
		testUtilsPath,
	);
	writeFileSync(testUtilsPath, `${testUtils}\n${RECORDER}`);
	writeFileSync(
		join(pkg, "src", "tests", "zzCaptureDefaults.test.ts"),
		DEFAULTS_TEST,
	);
	writeFileSync(join(pkg, "vitest.globalSetup.ts"), GLOBAL_SETUP);
	writeFileSync(join(pkg, "tsconfig.json"), JSON.stringify(TSCONFIG, null, 2));

	const captureDir = join(scratch, "captured");
	mkdirSync(captureDir);
	return { pkg, captureDir };
};

const readCaptured = (captureDir: string): CapturedCall[] => {
	const calls: CapturedCall[] = [];
	for (const file of readdirSync(captureDir).sort()) {
		for (const line of readFileSync(join(captureDir, file), "utf8").split(
			"\n",
		)) {
			if (line.trim() === "") continue;
			const call: CapturedCall = JSON.parse(line);
			calls.push(call);
		}
	}
	return calls;
};

const dedupe = (calls: CapturedCall[]): CapturedCall[] => {
	const seen = new Set<string>();
	const unique: CapturedCall[] = [];
	for (const call of calls) {
		const key = `${call.machine}\u0000${call.export}\u0000${JSON.stringify(call.input)}`;
		if (seen.has(key)) continue;
		seen.add(key);
		unique.push(call);
	}
	return unique.sort((a, b) =>
		a.machine === b.machine
			? a.export.localeCompare(b.export)
			: a.machine.localeCompare(b.machine),
	);
};

const main = (): void => {
	if (!existsSync(MACHINES_DIR)) {
		throw new Error(
			"no built machines; run build-private-decision-machines.ts first",
		);
	}
	const { pkg, captureDir } = prepareScratch();
	console.log(`Running the private suite in ${pkg}`);
	const run = spawnSync(
		join(pkg, "node_modules", ".bin", "vitest"),
		["run", "--config", "./vitest.config.ts", "--reporter=dot"],
		{
			cwd: pkg,
			stdio: "inherit",
			env: { ...process.env, NODE_ENV: "test", [CAPTURE_ENV]: captureDir },
		},
	);
	console.log(`vitest exited with ${run.status}`);

	const raw = readCaptured(captureDir);
	const calls = dedupe(raw);
	writeFileSync(
		join(FIXTURE_DIR, "captured-calls.json"),
		`${JSON.stringify(calls)}\n`,
	);

	const counts = new Map<string, number>();
	for (const call of calls) {
		const key = `${call.machine} ${call.export}`;
		counts.set(key, (counts.get(key) ?? 0) + 1);
	}
	for (const [key, count] of [...counts].sort())
		console.log(`${key}: ${count}`);
	console.log(`${raw.length} calls captured, ${calls.length} distinct`);
	rmSync(join(pkg, "..", ".."), { recursive: true, force: true });
};

main();
