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

import type { PuzzleRenderSettings } from "@prosopo/puzzle-assets";
import type { IPuzzleSettings } from "@prosopo/types";
import type { ClientRecord, ProjectedSession } from "@prosopo/types-database";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock(
	"../../../../tasks/puzzle/puzzleRenderer.js",
	async (importOriginal) => {
		const actual =
			await importOriginal<
				typeof import("../../../../tasks/puzzle/puzzleRenderer.js")
			>();
		const renderPuzzleBoardImages: typeof actual.renderPuzzleBoardImages = vi
			.fn<typeof actual.renderPuzzleBoardImages>()
			.mockResolvedValue({
				background: "bg",
				mask: Buffer.alloc(4),
				underlay: "underlay",
				pieceSize: 60,
				backgroundSeed: "seed",
				renderSeed: "seed",
				rendererVersion: 2,
			});
		return { ...actual, renderPuzzleBoardImages };
	},
);

import { issuePuzzleChallenge } from "../../../../api/captcha/getPuzzleCaptchaChallenge.js";
import type { ChallengeIssueContext } from "../../../../api/captcha/interactiveCaptchaChallenge.js";
import { getCompositeIpAddress } from "../../../../compositeIpAddress.js";
import type { Tasks } from "../../../../tasks/index.js";
import {
	renderPuzzleBoardImages,
	resolveEscalatedPuzzleRenderSettings,
	tightestPuzzleTolerance,
} from "../../../../tasks/puzzle/puzzleRenderer.js";

const WINDOWS_CHROME_UA =
	"Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36";

let getPuzzleCaptchaChallenge: ReturnType<typeof vi.fn>;

// Small pieces, so the decoy coverage cap leaves the counts alone.
const SMALL_PIECES: IPuzzleSettings = { pieceScale: { min: 0.14, max: 0.14 } };

interface Served {
	tolerance: number | undefined;
	settings: PuzzleRenderSettings | undefined;
}

const issue = async (input: {
	site?: { tolerance?: number; puzzle?: IPuzzleSettings };
	session?: { tolerance?: number; puzzle?: IPuzzleSettings };
	traffic?: { tolerance?: number; puzzle?: IPuzzleSettings };
}): Promise<Served> => {
	const context: ChallengeIssueContext = {
		tasks: {
			puzzleCaptchaManager: { getPuzzleCaptchaChallenge },
			db: {
				storePuzzleCaptchaRecord: vi.fn().mockResolvedValue(undefined),
				updatePuzzleCaptchaRecord: vi.fn().mockResolvedValue(undefined),
			},
			logger: { warn: vi.fn() },
			pair: { encodePkcs8: (): Uint8Array => new Uint8Array(32) },
		} as unknown as Tasks,
		user: "user",
		dapp: "5EjTA28bKSbFPPyMbUjNtArxyqjwq38r1BapVmLZShaqEedV",
		origin: "https://example.com",
		clientSettings: {
			settings: {
				...(input.site?.tolerance !== undefined && {
					puzzleTolerance: input.site.tolerance,
				}),
				puzzle: { ...SMALL_PIECES, ...input.site?.puzzle },
			},
		} as unknown as ClientRecord,
		sessionRecord: {
			...(input.session?.tolerance !== undefined && {
				puzzleTolerance: input.session.tolerance,
			}),
			...(input.session?.puzzle && { puzzle: input.session.puzzle }),
		} as unknown as ProjectedSession,
		trafficVerdict: input.traffic
			? {
					kind: "challenge",
					captchaType: undefined,
					puzzleTolerance: input.traffic.tolerance,
					puzzleSettings: input.traffic.puzzle,
					sourceCategories: ["datacenter"],
				}
			: { kind: "pass" },
		provenance: {
			ipAddress: getCompositeIpAddress("203.0.113.5"),
			headers: {
				"user-agent": WINDOWS_CHROME_UA,
				"x-prosopo-bundle-version": "3.12.9",
			},
			ja4: "ja4",
			sessionId: "session",
			ipInfo: { isValid: true, isMobile: false } as never,
		},
	};
	await issuePuzzleChallenge(context);
	const minted = getPuzzleCaptchaChallenge.mock.calls.at(-1);
	const rendered = vi.mocked(renderPuzzleBoardImages).mock.calls.at(-1);
	return {
		tolerance: minted?.[3] as number | undefined,
		settings: rendered?.[0].settings,
	};
};

describe("an escalated puzzle is never easier than the site's own", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		getPuzzleCaptchaChallenge = vi.fn().mockResolvedValue({
			challenge: "challenge",
			requestedAtTimestamp: 0,
			targetX: 200,
			targetY: 100,
			originX: 50,
			originY: 100,
			tolerance: 10,
			providerSignature: "sig",
		});
	});

	it("keeps the site's decoys when a light escalation asks for fewer", async () => {
		const { settings } = await issue({
			site: { puzzle: { decoyCount: 8 } },
			session: { tolerance: 13, puzzle: { decoyCount: 4 } },
		});
		expect(settings?.decoyCount).toBe(8);
	});

	it("keeps the ladder's decoys when the traffic policy only sets their look", async () => {
		const { settings } = await issue({
			site: { puzzle: { decoyCount: 8 } },
			session: { tolerance: 9, puzzle: { decoyCount: 20, lookalikeDecoys: 2 } },
			traffic: { puzzle: { lookalikeDecoys: 3, holeDarken: 0.55 } },
		});
		expect(settings?.decoyCount).toBe(20);
		expect(settings?.lookalikeDecoys).toBe(3);
		expect(settings?.holeDarken).toBe(0.55);
	});

	it("serves the tightest tolerance any source asked for", async () => {
		expect(
			(await issue({ site: { tolerance: 8 }, session: { tolerance: 13 } }))
				.tolerance,
		).toBe(8);
		expect(
			(await issue({ site: { tolerance: 13 }, session: { tolerance: 9 } }))
				.tolerance,
		).toBe(9);
	});

	it("leaves an unescalated session on the site's settings", async () => {
		const { tolerance, settings } = await issue({
			site: { tolerance: 13, puzzle: { decoyCount: 8 } },
		});
		expect(tolerance).toBe(13);
		expect(settings?.decoyCount).toBe(8);
	});
});

describe("the hardest-of helpers", () => {
	it("takes the largest decoy counts and later sources for the rest", () => {
		const resolved = resolveEscalatedPuzzleRenderSettings(
			{ decoyCount: 8, holeDarken: 1, decoyHoleDarken: 1 },
			{ decoyCount: 3, lookalikeDecoys: 1 },
			{ lookalikeDecoys: 0, holeDarken: 0.55, decoyHoleDarken: 0.7 },
		);
		expect(resolved.decoyCount).toBe(8);
		expect(resolved.lookalikeDecoys).toBe(1);
		expect(resolved.holeDarken).toBe(0.55);
		expect(resolved.decoyHoleDarken).toBe(0.7);
	});

	it("falls back to the defaults when no source sets a count", () => {
		expect(resolveEscalatedPuzzleRenderSettings(undefined).decoyCount).toBe(
			resolveEscalatedPuzzleRenderSettings().decoyCount,
		);
	});

	it("picks the smallest tolerance and ignores missing ones", () => {
		expect(tightestPuzzleTolerance(undefined, 12, 9, undefined)).toBe(9);
		expect(tightestPuzzleTolerance(undefined)).toBeUndefined();
	});
});
