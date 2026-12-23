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

import type { Logger } from "@prosopo/logger";
import type {
	CounterDimension,
	CounterSpec,
	DetectorData,
	RoutingMachineBaseline,
	RoutingMachineInput,
	RoutingMachineInputBase,
	RoutingMachineOutput,
	RoutingMachinePhase,
	RoutingMachinePlatform,
	RoutingMachineRawSignals,
	RoutingMachineRefresh,
	Tier,
} from "@prosopo/types";
import type {
	CounterIncrement,
	UsageCounters,
} from "../../util/usageCounters.js";
import type { DecisionMachineRunner } from "../decisionMachine/decisionMachineRunner.js";

export interface RoutingContext {
	dappAccount: string;
	userAccount: string;
	tier?: Tier;
	ip: string;
	countryCode?: string;
	score: number;
	platform: RoutingMachinePlatform;
	raw: RoutingMachineRawSignals;
	// Everything the detector reported, forwarded to the machine as
	// `input.d`. See RoutingMachineInputBase.d.
	d?: DetectorData;
	// Forwarded as `input.refresh`. See RoutingMachineInputBase.refresh.
	refresh?: RoutingMachineRefresh;
	// The sitekey's image-round bounds, so a router-supplied
	// `solvedImagesCount` can be held to the same floor and ceiling every
	// other path respects. Optional because the dedup replay only asks the
	// router which captchaType it would pick and never creates a session from
	// the answer.
	imageMaxRounds?: number;
	imageMinRounds?: number;
	// The site's ordinary image round count (`captchas.solved.count`). Used
	// as the zero point when translating a requested round count into a
	// puzzle difficulty level — severity is "rounds above normal", which
	// means the same thing across sites where an absolute count does not.
	baseImageRounds?: number;
	// Ceiling on that difficulty level, from the sitekey's
	// `puzzleMaxDifficulty`. Same rationale as `imageMaxRounds` above: this is
	// the site's own bound on how far a rule may escalate it, and 0 keeps the
	// site's configured puzzle settings on every challenge. Optional for the
	// dedup replay; absent falls back to `puzzleMaxDifficultyDefault`.
	puzzleMaxDifficulty?: number;
}

/**
 * Look up the configured routing machine for this dapp (falling back to global),
 * pre-fetch any counters it declares, run it, and return the chosen captcha
 * type. Returns the supplied baseline on any failure (no machine, machine
 * throws/times out, output fails validation, Redis unavailable).
 */
export const applyRouter = async ({
	runner,
	counters,
	baseline,
	ctx,
	logger,
	phase = "route",
}: {
	runner: DecisionMachineRunner;
	counters: UsageCounters | null;
	baseline: RoutingMachineBaseline;
	ctx: RoutingContext;
	logger: Logger;
	phase?: RoutingMachinePhase;
}): Promise<RoutingMachineOutput> => {
	try {
		const partial: RoutingMachineInputBase = {
			phase,
			dappAccount: ctx.dappAccount,
			userAccount: ctx.userAccount,
			...(ctx.tier !== undefined && { tier: ctx.tier }),
			ip: ctx.ip,
			countryCode: ctx.countryCode,
			baseline,
			score: ctx.score,
			platform: ctx.platform,
			raw: ctx.raw,
			...(ctx.d !== undefined && { d: ctx.d }),
			...(ctx.refresh !== undefined && { refresh: ctx.refresh }),
			now: Date.now(),
			random: Math.random(),
		};

		const specs = await runner.getRequiredCounters(partial, logger);
		let counterMap: Record<string, number> = {};
		if (specs.length > 0) {
			if (!counters) {
				logger.warn(() => ({
					msg: "Routing machine requires counters but UsageCounters is unavailable; falling back to baseline",
					data: { dappAccount: ctx.dappAccount },
				}));
				return baseline;
			}
			const reads = specsToReads(specs, ctx);
			const fetched = await counters.batchGet(ctx.dappAccount, reads);
			if (!fetched) {
				logger.warn(() => ({
					msg: "Counter batch fetch failed; falling back to baseline",
					data: { dappAccount: ctx.dappAccount },
				}));
				return baseline;
			}
			counterMap = fetched;
		}

		const input: RoutingMachineInput = { ...partial, counters: counterMap };
		const output = await runner.route(input, logger);
		return output ?? baseline;
	} catch (error) {
		logger.error(() => ({
			msg: "applyRouter threw, falling back to baseline",
			err: error,
			data: { dappAccount: ctx.dappAccount },
		}));
		return baseline;
	}
};

/**
 * Map machine-declared CounterSpecs onto the values that the provider knows
 * how to read. Specs whose dimension we cannot resolve are silently skipped,
 * so a rule naming `deviceBucket` on a request that disclosed no proof of
 * fingerprint simply does not get that key.
 */
const specsToReads = (
	specs: CounterSpec[],
	ctx: RoutingContext,
): CounterIncrement[] => {
	const out: CounterIncrement[] = [];
	for (const spec of specs) {
		const value = resolveDimension(spec.dimension, ctx);
		if (value === undefined || value === "") continue;
		out.push({ spec, value });
	}
	return out;
};

const resolveDimension = (
	dimension: CounterDimension,
	ctx: RoutingContext,
): string | undefined => {
	switch (dimension) {
		case "ip":
			return ctx.ip;
		case "userAccount":
			return ctx.userAccount;
		case "deviceBucket":
			return ctx.raw.fingerprintSummary?.bucketId;
		// peerIp is not resolvable here: the routing machine runs on the
		// provider's own request, which has no peer hop.
		case "peerIp":
			return undefined;
	}
};
