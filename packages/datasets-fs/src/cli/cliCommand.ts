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

import { getLogger } from "@prosopo/logger";
import { kebabCase } from "@prosopo/util";
import type { Options } from "yargs";
import type * as z from "zod";

export type CliArgs<T extends z.ZodType> = T["_zod"]["output"];

export abstract class CliCommand<T extends z.ZodType> {
	logger = getLogger("info", "datasets-fs:cli");

	// get the options for the CLI
	public getOptions(): {
		[key: string]: Options;
	} {
		return {};
	}

	// get the schema for the args to this command
	public abstract getArgSchema(): T;

	// parse args using the schema
	// use this when you have an args object but not sure if it's in the right format / contains the correct fields, e.g. args from cmdline
	public async parse(args: unknown): Promise<CliArgs<T>> {
		const argsSchema = this.getArgSchema();
		const parsed = await argsSchema.parse(args);
		this.logger.debug(() => ({ data: { parsed }, msg: "parsed args:" }));
		return parsed;
	}

	// run any checks before the main run function. This function should have no side effects, i.e. not write to disk. It's purely for conducting checks / setting up
	public async _check(args: CliArgs<T>) {
		this.logger.debug(() => ({ msg: "runChecks", args }));
	}

	// the main run function. This should be the function that does the work
	public async _run(args: CliArgs<T>) {
		this.logger.debug(() => ({ msg: "run", args }));
	}

	// exec is a public facing function that should be called by the CLI. It will run the preRun, run, and postRun functions in order
	public async exec(args: CliArgs<T>) {
		this.logger.debug(() => ({ msg: "exec", args }));
		// run any checks
		await this._check(args);
		// then run the command
		await this._run(args);
	}

	public getCommandName() {
		return kebabCase(this.constructor.name);
	}

	public abstract getDescription(): string;
}

export type CliCommandAny = CliCommand<z.ZodType>;
