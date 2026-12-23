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

import { gradeClicks } from "@prosopo/icon-order-assets";
import {
	type CaptchaResult,
	CaptchaType,
	type DecisionMachineInput,
	type IconClick,
	type IconOrderEvent,
	type IconOrderRenderRecord,
	type PoWChallengeId,
	type StoredIconTarget,
	iconOrderToleranceDefault,
	iconOrderTrail,
} from "@prosopo/types";
import type { IconOrderCaptchaRecord } from "@prosopo/types-database";
import {
	type RenderedIconOrderImages,
	toStoredTargets,
} from "../iconOrder/iconOrderRenderer.js";
import {
	InteractiveCaptchaManager,
	type InteractiveCaptchaRecordUpdate,
	type InteractiveSolutionSubmission,
	type InteractiveSubmissionOutcome,
	type MintedChallenge,
	trailInBatch,
} from "../interactiveCaptcha/interactiveCaptchaManager.js";
import type { PostSolveRequest } from "../postSolveRouting.js";

/** `targets` is the answer: persist it, never put it in a response. */
export interface IconOrderCaptchaChallenge extends MintedChallenge {
	targets: StoredIconTarget[];
	tolerance: number;
	render: IconOrderRenderRecord;
	images: Omit<RenderedIconOrderImages, "targets" | "render">;
}

export class IconOrderCaptchaManager extends InteractiveCaptchaManager<IconOrderCaptchaRecord> {
	protected readonly captchaType = CaptchaType.iconOrder;
	protected readonly logLabel = "icon-order";

	protected getRecordByChallenge(
		challenge: string,
	): Promise<IconOrderCaptchaRecord | null> {
		return this.db.getIconOrderCaptchaRecordByChallenge(challenge);
	}

	protected updateRecord(
		challenge: PoWChallengeId,
		updates: InteractiveCaptchaRecordUpdate,
	): Promise<void> {
		return this.db.updateIconOrderCaptchaRecord(challenge, updates);
	}

	protected updateSubmissionResult(
		challenge: PoWChallengeId,
		result: CaptchaResult,
		userSignature: string,
		coords: [number, number][][] | undefined,
	): Promise<void> {
		return this.db.updateIconOrderCaptchaRecordResult({
			challenge,
			result,
			serverChecked: false,
			userSubmitted: true,
			userSignature,
			coords,
		});
	}

	/**
	 * An atomic claim rather than a read of `userSubmitted`: concurrent
	 * submissions would all read it unset and each get a verdict, enough to
	 * enumerate the ordering of a handful of icons.
	 */
	protected claimSubmission(record: IconOrderCaptchaRecord): Promise<boolean> {
		return this.db.claimIconOrderCaptchaSubmission(record.challenge);
	}

	protected markRecordChecked(challenge: PoWChallengeId): Promise<boolean> {
		return this.db.markIconOrderCaptchaRecordChecked(challenge);
	}

	protected decisionMachineEventFields(
		record: IconOrderCaptchaRecord,
	): Partial<DecisionMachineInput> {
		return {
			iconOrderEvents: record.iconOrderEvents?.length
				? record.iconOrderEvents
				: (trailInBatch(record.input, record.challenge, iconOrderTrail) ??
					record.iconOrderEvents),
			iconOrderClicks: record.clicks,
		};
	}

	/**
	 * The renderer decides where the icons land, so the answer only exists
	 * once the imagery does; the caller must store `targets` before responding.
	 */
	async getIconOrderCaptchaChallenge(
		userAccount: string,
		dappAccount: string,
		tolerance: number | undefined,
		renderImages: () => Promise<RenderedIconOrderImages>,
	): Promise<IconOrderCaptchaChallenge> {
		const minted = this.mintChallenge(userAccount, dappAccount);
		const { targets, render, ...images } = await renderImages();
		return {
			...minted,
			targets: toStoredTargets(targets),
			tolerance: tolerance ?? iconOrderToleranceDefault,
			render,
			images,
		};
	}

	/**
	 * Grades the clicks and, when `postSolve` is given, has the routing machine
	 * judge a correct solve's trail before a token is issued.
	 */
	async verifyIconOrderCaptchaSolution({
		clicks,
		iconOrderEvents,
		postSolve,
		...submission
	}: InteractiveSolutionSubmission & {
		clicks: IconClick[];
		iconOrderEvents: IconOrderEvent[];
		postSolve?: PostSolveRequest;
	}): Promise<InteractiveSubmissionOutcome> {
		return this.submitInteractiveCaptchaSolution({
			...submission,
			isCorrect: (record) =>
				gradeClicks(record.targets, clicks, record.tolerance),
			persistInteraction: (_record, input) =>
				this.db.updateIconOrderCaptchaRecord(submission.challenge, {
					clicks,
					...(!trailInBatch(input, submission.challenge, iconOrderTrail) && {
						iconOrderEvents,
					}),
				}),
			...(postSolve && {
				postSolve: {
					...postSolve,
					phase: "postIconOrder",
					baselineFor: () => ({ captchaType: CaptchaType.iconOrder }),
					rawFor: (_record, input) => ({
						iconOrderEvents:
							trailInBatch(input, submission.challenge, iconOrderTrail) ??
							iconOrderEvents,
						iconOrderClicks: clicks,
					}),
				},
			}),
		});
	}
}
