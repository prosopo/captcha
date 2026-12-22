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
	TIMED_OUT_VERIFY_SCORE,
	timedOutVerificationResponse,
} from "../provider/api.js";
import { ClientSettingsSchema } from "./settings.js";
import {
	SiteverifyPolicyCache,
	SiteverifySettingsSchema,
	SiteverifyTimeoutAction,
	resolveSiteverifyPolicy,
	siteverifyBudgetMsMax,
	siteverifyBudgetMsMin,
	siteverifyPolicyDefault,
} from "./siteverify.js";

describe("siteverify settings", () => {
	it("defaults to approving after 5 seconds, today's behaviour", () => {
		expect(siteverifyPolicyDefault).toEqual({
			onTimeout: SiteverifyTimeoutAction.Approve,
			budgetMs: 5_000,
		});
		expect(resolveSiteverifyPolicy(undefined)).toEqual(siteverifyPolicyDefault);
		expect(
			resolveSiteverifyPolicy({ onTimeout: SiteverifyTimeoutAction.Reject }),
		).toEqual({ onTimeout: SiteverifyTimeoutAction.Reject, budgetMs: 5_000 });
	});

	it("bounds the budget to what the hosted Lambda can wait", () => {
		expect(
			SiteverifySettingsSchema.safeParse({
				budgetMs: siteverifyBudgetMsMin - 1,
			}).success,
		).toBe(false);
		expect(
			SiteverifySettingsSchema.safeParse({
				budgetMs: siteverifyBudgetMsMax + 1,
			}).success,
		).toBe(false);
		expect(
			SiteverifySettingsSchema.safeParse({ onTimeout: "maybe" }).success,
		).toBe(false);
	});

	it("is carried on the client settings", () => {
		const parsed = ClientSettingsSchema.parse({
			domains: ["example.com"],
			siteverify: { onTimeout: "reject", budgetMs: 3_000 },
		});
		expect(parsed.siteverify).toEqual({
			onTimeout: SiteverifyTimeoutAction.Reject,
			budgetMs: 3_000,
		});
	});
});

describe("timedOutVerificationResponse", () => {
	it("approves with a neutral score", () => {
		expect(
			timedOutVerificationResponse(SiteverifyTimeoutAction.Approve),
		).toEqual({
			status: "ok",
			verified: true,
			score: TIMED_OUT_VERIFY_SCORE,
			timedOut: true,
		});
	});

	it("rejects with a zero score", () => {
		expect(
			timedOutVerificationResponse(SiteverifyTimeoutAction.Reject),
		).toEqual({ status: "ok", verified: false, score: 0, timedOut: true });
	});
});

describe("SiteverifyPolicyCache", () => {
	const reject = {
		onTimeout: SiteverifyTimeoutAction.Reject,
		budgetMs: 3_000,
	};

	it("answers the default for a site key it has not seen", () => {
		expect(new SiteverifyPolicyCache().get("site")).toEqual(
			siteverifyPolicyDefault,
		);
	});

	it("keeps the last policy stored for a site key", () => {
		const cache = new SiteverifyPolicyCache();
		cache.set("site", reject);
		expect(cache.get("site")).toEqual(reject);
		cache.set("site", { onTimeout: SiteverifyTimeoutAction.Approve });
		expect(cache.get("site")).toEqual({
			onTimeout: SiteverifyTimeoutAction.Approve,
			budgetMs: 5_000,
		});
	});

	it("ignores a reply with no policy or an invalid one", () => {
		const cache = new SiteverifyPolicyCache();
		cache.set("site", reject);
		cache.set("site", undefined);
		cache.set("site", { budgetMs: 1 });
		expect(cache.get("site")).toEqual(reject);
	});

	it("evicts the least recently stored site key past its limit", () => {
		const cache = new SiteverifyPolicyCache(2);
		cache.set("a", reject);
		cache.set("b", reject);
		cache.set("a", reject);
		cache.set("c", reject);
		expect(cache.size).toBe(2);
		expect(cache.get("b")).toEqual(siteverifyPolicyDefault);
		expect(cache.get("a")).toEqual(reject);
		expect(cache.get("c")).toEqual(reject);
	});
});
