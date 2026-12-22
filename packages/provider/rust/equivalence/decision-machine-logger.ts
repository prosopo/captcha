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

// A Logger that keeps the level and message of every line, for the decision machine generators.
import type { Format, LogLevel, LogRecordFn, Logger } from "@prosopo/logger";

export interface LogLine {
	level: string;
	msg: string;
}

export class RecordingLogger implements Logger {
	lines: LogLine[] = [];

	private record(level: string, fn: LogRecordFn): void {
		this.lines.push({ level, msg: fn().msg ?? "" });
	}
	setLogLevel(): void {}
	getLogLevel(): LogLevel {
		return "trace";
	}
	getScope(): string {
		return "equivalence";
	}
	info(fn: LogRecordFn): void {
		this.record("info", fn);
	}
	debug(fn: LogRecordFn): void {
		this.record("debug", fn);
	}
	trace(fn: LogRecordFn): void {
		this.record("trace", fn);
	}
	warn(fn: LogRecordFn): void {
		this.record("warn", fn);
	}
	error(fn: LogRecordFn): void {
		this.record("error", fn);
	}
	fatal(fn: LogRecordFn): void {
		this.record("fatal", fn);
	}
	log(level: LogLevel, fn: LogRecordFn): void {
		this.record(level, fn);
	}
	with(): Logger {
		return this;
	}
	getPretty(): boolean {
		return false;
	}
	setPretty(): void {}
	getPrintStack(): boolean {
		return false;
	}
	setPrintStack(): void {}
	getFormat(): Format {
		return "json";
	}
	setFormat(): void {}
}
