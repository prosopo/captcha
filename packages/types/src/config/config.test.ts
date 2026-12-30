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
	ClientSettingsSchema,
	IPValidationRulesSchema,
	countryChangeActionDefault,
	distanceExceedActionDefault,
} from "../client/settings.js";
import {
	DEFAULT_SOLVED_COUNT,
	DEFAULT_UNSOLVED_COUNT,
} from "../provider/api.js";
import {
	CaptchaTimeoutSchema,
	type ProsopoConfigOutput,
	ProsopoConfigSchema,
} from "./config.js";
import {
	DEFAULT_IMAGE_CAPTCHA_TIMEOUT,
	DEFAULT_POW_CAPTCHA_SOLUTION_TIMEOUT,
} from "./timeouts.js";

const parseMinimalConfig = (): ProsopoConfigOutput =>
	ProsopoConfigSchema.parse({
		host: "http://localhost",
		account: {},
		authAccount: {},
	});

describe("nested defaults", () => {
	it("fills every field of a captcha timeout group that is left out", () => {
		const timeouts = CaptchaTimeoutSchema.parse(undefined);
		expect(timeouts.image.challengeTimeout).toBe(DEFAULT_IMAGE_CAPTCHA_TIMEOUT);
		expect(timeouts.pow.solutionTimeout).toBe(
			DEFAULT_POW_CAPTCHA_SOLUTION_TIMEOUT,
		);
	});

	it("fills the missing fields of a partly given timeout group", () => {
		const timeouts = CaptchaTimeoutSchema.parse({ pow: {} });
		expect(timeouts.pow.solutionTimeout).toBe(
			DEFAULT_POW_CAPTCHA_SOLUTION_TIMEOUT,
		);
	});

	it("fills captcha counts, penalties and redis in a minimal provider config", () => {
		const config = parseMinimalConfig();
		expect(config.captchas.solved.count).toBe(DEFAULT_SOLVED_COUNT);
		expect(config.captchas.unsolved.count).toBe(DEFAULT_UNSOLVED_COUNT);
		expect(config.redisConnection.url).toBe("redis://localhost:6379");
		expect(Object.keys(config.penalties).length).toBeGreaterThan(0);
	});

	it("gives each parse its own default objects", () => {
		const first = parseMinimalConfig();
		first.captchas.solved.count = 99;
		expect(parseMinimalConfig().captchas.solved.count).toBe(
			DEFAULT_SOLVED_COUNT,
		);
	});

	it("fills the default action for each ip validation check", () => {
		const rules = IPValidationRulesSchema.parse({});
		expect(rules.actions.countryChangeAction).toEqual(
			countryChangeActionDefault,
		);
		expect(rules.actions.distanceExceedAction).toEqual(
			distanceExceedActionDefault,
		);
	});

	it("fills the frictionless types and thresholds for client settings", () => {
		const settings = ClientSettingsSchema.parse({ domains: ["example.com"] });
		expect(settings.frictionlessTypes).toEqual({
			image: true,
			puzzle: true,
			iconOrder: true,
		});
		expect(settings.frictionlessThreshold.frictionlessPuzzleThreshold).toEqual(
			expect.any(Number),
		);
	});
});
