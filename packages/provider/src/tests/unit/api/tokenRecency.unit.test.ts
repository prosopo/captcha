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

import { describe, expect, it } from "vitest";
import {
	CAPTCHA_TOKEN_FUTURE_SKEW_MS,
	isRecent,
} from "../../../api/tokenRecency.js";

describe("siteverify token recency", () => {
	const timeoutMs = 60_000;

	it("accepts a timestamp just inside the future skew", () => {
		expect(
			isRecent(Date.now() + CAPTCHA_TOKEN_FUTURE_SKEW_MS - 5_000, timeoutMs),
		).toBe(true);
	});

	it("rejects a timestamp just outside the future skew", () => {
		expect(
			isRecent(Date.now() + CAPTCHA_TOKEN_FUTURE_SKEW_MS + 5_000, timeoutMs),
		).toBe(false);
	});

	it("rejects a timestamp older than the timeout", () => {
		expect(isRecent(Date.now() - timeoutMs - 5_000, timeoutMs)).toBe(false);
	});
});
