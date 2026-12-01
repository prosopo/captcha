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
import { nativeEnum, number, object, type output } from "zod";

// What siteverify answers when the provider gives no verdict within the
// site's budget.
export enum SiteverifyTimeoutAction {
	// Verified, with a neutral score, so a Prosopo outage does not lock the
	// site's users out.
	Approve = "approve",
	// Not verified, so an overloaded provider cannot turn bot tokens into
	// passes.
	Reject = "reject",
}

export const siteverifyTimeoutActionDefault = SiteverifyTimeoutAction.Approve;
export const siteverifyBudgetMsDefault = 5_000;
// The hosted siteverify Lambda is killed at 10s, and needs ~1s for the
// provider list and its own overhead below the budget.
export const siteverifyBudgetMsMin = 2_000;
export const siteverifyBudgetMsMax = 8_000;

export const siteverifyBudgetMsFieldSchema = number()
	.int()
	.min(siteverifyBudgetMsMin)
	.max(siteverifyBudgetMsMax);

export const SiteverifySettingsSchema = object({
	onTimeout: nativeEnum(SiteverifyTimeoutAction).optional(),
	budgetMs: siteverifyBudgetMsFieldSchema.optional(),
});

export type ISiteverifySettings = output<typeof SiteverifySettingsSchema>;

export type SiteverifyPolicy = Required<ISiteverifySettings>;

export const siteverifyPolicyDefault: SiteverifyPolicy = {
	onTimeout: siteverifyTimeoutActionDefault,
	budgetMs: siteverifyBudgetMsDefault,
};

export const resolveSiteverifyPolicy = (
	settings: ISiteverifySettings | undefined | null,
): SiteverifyPolicy => ({
	onTimeout: settings?.onTimeout ?? siteverifyPolicyDefault.onTimeout,
	budgetMs: settings?.budgetMs ?? siteverifyPolicyDefault.budgetMs,
});

const SITEVERIFY_POLICY_CACHE_LIMIT = 1_000;

/**
 * The last policy each site key's provider sent back, so siteverify can
 * apply it when the provider is the thing not answering. A site key not seen
 * yet gets the default. Bounded because siteverify is public: evicts the
 * least recently stored key.
 */
export class SiteverifyPolicyCache {
	private readonly policies = new Map<string, SiteverifyPolicy>();

	constructor(private readonly limit: number = SITEVERIFY_POLICY_CACHE_LIMIT) {}

	get(siteKey: string): SiteverifyPolicy {
		return this.policies.get(siteKey) ?? siteverifyPolicyDefault;
	}

	set(siteKey: string, settings: ISiteverifySettings | undefined): void {
		if (settings === undefined) return;
		const parsed = SiteverifySettingsSchema.safeParse(settings);
		if (!parsed.success) return;
		this.policies.delete(siteKey);
		this.policies.set(siteKey, resolveSiteverifyPolicy(parsed.data));
		if (this.policies.size > this.limit) {
			const oldest = this.policies.keys().next().value;
			if (oldest !== undefined) this.policies.delete(oldest);
		}
	}

	get size(): number {
		return this.policies.size;
	}
}
