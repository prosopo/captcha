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

import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
	type CaptchaPolicySeverityInput,
	MAX_AUTO_ESCALATION_LEVEL,
	MAX_HOLE_DARKEN,
	MAX_AUTO_ESCALATION_LEVEL_TOUCH,
	MAX_STALE_PAYLOAD_LEVEL,
	MIN_DECOY_HOLE_DARKEN_MARGIN,
	PUZZLE_DIFFICULTY_LEVELS,
	PUZZLE_ROUNDS_PER_DIFFICULTY_LEVEL,
	TOUCH_MIN_PIECE_SCALE,
	TOUCH_MIN_TOLERANCE_PX,
	captchaPolicySeverity,
	clampDifficultyLevel,
	clampToleranceToLadder,
	easePieceScaleForTouch,
	easeToleranceForTouch,
	harshestPolicy,
	isStricterCaptchaPolicy,
	isStricterCaptchaType,
	policyHarshness,
	puzzleDifficultyToSeverity,
	rankCaptchaType,
	resolveMaxEscalationLevel,
	severityToPuzzleDifficulty,
} from "../../src/index.js";

// The vectors are what Node 24, the production runtime, produces.
if (!process.version.startsWith("v24.")) {
	throw new Error(`this generator must run on Node 24 (the production runtime), not ${process.version}`);
}

// JSON cannot carry NaN, the infinities, -0 or undefined, and those are the
// edge cases worth pinning, so they travel as strings and null.
type EncodedNumber = number | "NaN" | "Infinity" | "-Infinity" | "-0" | null;

const encode = (value: number | undefined): EncodedNumber => {
	if (value === undefined) return null;
	if (Number.isNaN(value)) return "NaN";
	if (value === Number.POSITIVE_INFINITY) return "Infinity";
	if (value === Number.NEGATIVE_INFINITY) return "-Infinity";
	if (Object.is(value, -0)) return "-0";
	return value;
};

const decode = (value: EncodedNumber): number | undefined => {
	switch (value) {
		case null:
			return undefined;
		case "NaN":
			return Number.NaN;
		case "Infinity":
			return Number.POSITIVE_INFINITY;
		case "-Infinity":
			return Number.NEGATIVE_INFINITY;
		case "-0":
			return -0;
		default:
			return value;
	}
};

const SPECIAL_NUMBERS: EncodedNumber[] = ["NaN", "Infinity", "-Infinity", "-0"];

const CAPTCHA_TYPES: (string | null)[] = [
	null,
	"",
	"image",
	"pow",
	"frictionless",
	"puzzle",
	"audio",
	"iconOrder",
	"authenticated",
	"not-a-captcha-type",
	"constructor",
	"toString",
	"__proto__",
	"hasOwnProperty",
	"Image",
	"IMAGE",
	" image",
	"image ",
];

const POLICY_TYPES: (string | null)[] = [
	null,
	"",
	"image",
	"pow",
	"frictionless",
	"puzzle",
	"audio",
	"iconOrder",
	"authenticated",
	"not-a-captcha-type",
	"constructor",
];

const POLICY_NUMBERS: EncodedNumber[] = [
	null,
	...SPECIAL_NUMBERS,
	0,
	-1,
	0.5,
	2,
	9,
	9998.5,
	9999,
	10_000,
	100_000,
	Number.MAX_VALUE,
];

const LEVEL_NUMBERS: EncodedNumber[] = [
	null,
	...SPECIAL_NUMBERS,
	-5,
	-1,
	-0.5,
	0,
	0.5,
	1,
	2,
	2.5,
	3,
	3.7,
	4,
	5,
	99,
];

const REQUESTED_ROUNDS: EncodedNumber[] = [
	null,
	...SPECIAL_NUMBERS,
	-1,
	0,
	1,
	2,
	2.5,
	3,
	4,
	5,
	6,
	7,
	8,
	9,
	10,
	12,
	100,
];

const BASE_ROUNDS: EncodedNumber[] = [...SPECIAL_NUMBERS, 0, 1, 2, 2.5, 6];

const MAX_LEVELS: EncodedNumber[] = [
	null,
	"NaN",
	"Infinity",
	"-Infinity",
	"-0",
	-1,
	0,
	1.5,
	2,
	4,
	5,
];

const optionalString = (value: string | null): string | undefined =>
	value === null ? undefined : value;

const toPolicy = (
	captchaType: string | null,
	solvedImagesCount: EncodedNumber,
	powDifficulty: EncodedNumber,
): CaptchaPolicySeverityInput => ({
	captchaType: optionalString(captchaType),
	solvedImagesCount: decode(solvedImagesCount),
	powDifficulty: decode(powDifficulty),
});

interface EncodedPolicy {
	captchaType: string | null;
	solvedImagesCount: EncodedNumber;
	powDifficulty: EncodedNumber;
}

const PAIR_POLICIES: EncodedPolicy[] = [
	null,
	"image",
	"pow",
	"frictionless",
	"puzzle",
	"audio",
	"iconOrder",
	"constructor",
].flatMap((captchaType: string | null): EncodedPolicy[] =>
	[null, 2, 9].flatMap((solvedImagesCount: EncodedNumber): EncodedPolicy[] =>
		[null, 10].map(
			(powDifficulty: EncodedNumber): EncodedPolicy => ({
				captchaType,
				solvedImagesCount,
				powDifficulty,
			}),
		),
	),
);

const requireNumber = (value: EncodedNumber): number => {
	const decoded = decode(value);
	if (decoded === undefined) throw new Error("expected a number");
	return decoded;
};

const LEVEL_ARGUMENTS: EncodedNumber[] = LEVEL_NUMBERS.filter(
	(value: EncodedNumber): boolean => value !== null,
);

const TOLERANCES: EncodedNumber[] = [
	...SPECIAL_NUMBERS,
	-12,
	0,
	1,
	5,
	8,
	11.999999999999998,
	12,
	12.5,
	15,
	20,
	1000,
];

const PIECE_SCALE_ENDS: EncodedNumber[] = [
	...SPECIAL_NUMBERS,
	0,
	0.05,
	0.1,
	0.19999999999999998,
	0.2,
	0.28,
	0.45,
	1,
];

interface HarshPolicy {
	captchaType: string | null;
	solvedImagesCount: EncodedNumber;
	severity: EncodedNumber;
	powDifficulty: EncodedNumber;
	blocks: boolean;
}

const toSeverityPolicy = (policy: HarshPolicy): CaptchaPolicySeverityInput => ({
	captchaType: optionalString(policy.captchaType),
	solvedImagesCount: decode(policy.solvedImagesCount),
	severity: decode(policy.severity),
	powDifficulty: decode(policy.powDifficulty),
});

const HARSH_POLICIES: HarshPolicy[] = [
	null,
	"image",
	"pow",
	"puzzle",
	"frictionless",
	"constructor",
].flatMap((captchaType: string | null): HarshPolicy[] =>
	[null, 2, 9, "NaN"].flatMap((severity: EncodedNumber): HarshPolicy[] =>
		[null, 9].flatMap((solvedImagesCount: EncodedNumber): HarshPolicy[] =>
			[false, true].map(
				(blocks: boolean): HarshPolicy => ({
					captchaType,
					solvedImagesCount,
					severity,
					powDifficulty: captchaType === "pow" ? 7 : null,
					blocks,
				}),
			),
		),
	),
);

// A fixed LCG so the random lists are the same on every run.
let seed = 0x5eed;
const nextRandom = (bound: number): number => {
	seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
	return (seed >>> 8) % bound;
};

const HARSHEST_LISTS: number[][] = [
	[],
	...HARSH_POLICIES.flatMap((_a: HarshPolicy, a: number): number[][] =>
		HARSH_POLICIES.map((_b: HarshPolicy, b: number): number[] => [a, b]),
	),
	...Array.from({ length: 1000 }, (): number[] =>
		Array.from({ length: 1 + nextRandom(6) }, (): number =>
			nextRandom(HARSH_POLICIES.length),
		),
	),
];

type Listed = CaptchaPolicySeverityInput & { position: number; blocks: boolean };

// The position in the list, not the policy, so a tie shows which copy was kept.
const harshestPosition = (list: number[]): number | null => {
	const listed: Listed[] = list.map((index: number, position: number): Listed => {
		const policy = HARSH_POLICIES[index] as HarshPolicy;
		return { ...toSeverityPolicy(policy), position, blocks: policy.blocks };
	});
	const harshest: Listed | undefined = harshestPolicy(
		listed,
		(candidate: Listed): boolean => candidate.blocks,
	);
	return harshest === undefined ? null : harshest.position;
};

const data = {
	constants: {
		MAX_STALE_PAYLOAD_LEVEL: encode(MAX_STALE_PAYLOAD_LEVEL),
		TOUCH_MIN_TOLERANCE_PX: encode(TOUCH_MIN_TOLERANCE_PX),
		TOUCH_MIN_PIECE_SCALE: encode(TOUCH_MIN_PIECE_SCALE),
		MIN_DECOY_HOLE_DARKEN_MARGIN: encode(MIN_DECOY_HOLE_DARKEN_MARGIN),
		MAX_AUTO_ESCALATION_LEVEL: encode(MAX_AUTO_ESCALATION_LEVEL),
		MAX_AUTO_ESCALATION_LEVEL_TOUCH: encode(MAX_AUTO_ESCALATION_LEVEL_TOUCH),
		PUZZLE_ROUNDS_PER_DIFFICULTY_LEVEL: encode(
			PUZZLE_ROUNDS_PER_DIFFICULTY_LEVEL,
		),
		MAX_HOLE_DARKEN: encode(MAX_HOLE_DARKEN),
	},
	puzzleDifficultyLevels: PUZZLE_DIFFICULTY_LEVELS,
	captchaTypes: CAPTCHA_TYPES,
	rankCaptchaType: CAPTCHA_TYPES.map(
		(t: string | null): EncodedNumber =>
			encode(rankCaptchaType(optionalString(t))),
	),
	isStricterCaptchaType: CAPTCHA_TYPES.map(
		(candidate: string | null): boolean[] =>
			CAPTCHA_TYPES.map((incumbent: string | null): boolean =>
				isStricterCaptchaType(
					optionalString(candidate),
					optionalString(incumbent),
				),
			),
	),
	policyTypes: POLICY_TYPES,
	policyNumbers: POLICY_NUMBERS,
	captchaPolicySeverity: POLICY_TYPES.map(
		(captchaType: string | null): EncodedNumber[][] =>
			POLICY_NUMBERS.map((solved: EncodedNumber): EncodedNumber[] =>
				POLICY_NUMBERS.map(
					(pow: EncodedNumber): EncodedNumber =>
						encode(captchaPolicySeverity(toPolicy(captchaType, solved, pow))),
				),
			),
	),
	pairPolicies: PAIR_POLICIES,
	isStricterCaptchaPolicy: PAIR_POLICIES.map(
		(candidate: EncodedPolicy): boolean[] =>
			PAIR_POLICIES.map((incumbent: EncodedPolicy): boolean =>
				isStricterCaptchaPolicy(
					toPolicy(
						candidate.captchaType,
						candidate.solvedImagesCount,
						candidate.powDifficulty,
					),
					toPolicy(
						incumbent.captchaType,
						incumbent.solvedImagesCount,
						incumbent.powDifficulty,
					),
				),
			),
	),
	levelArguments: LEVEL_ARGUMENTS,
	levelNumbers: LEVEL_NUMBERS,
	clampDifficultyLevel: LEVEL_ARGUMENTS.map(
		(level: EncodedNumber): EncodedNumber[] =>
			LEVEL_NUMBERS.map(
				(maxLevel: EncodedNumber): EncodedNumber =>
					encode(clampDifficultyLevel(requireNumber(level), decode(maxLevel))),
			),
	),
	resolveMaxEscalationLevel: {
		touch: LEVEL_NUMBERS.map(
			(site: EncodedNumber): EncodedNumber =>
				encode(resolveMaxEscalationLevel(decode(site), true)),
		),
		pointer: LEVEL_NUMBERS.map(
			(site: EncodedNumber): EncodedNumber =>
				encode(resolveMaxEscalationLevel(decode(site), false)),
		),
	},
	tolerances: TOLERANCES,
	easeToleranceForTouch: TOLERANCES.map(
		(tolerance: EncodedNumber): EncodedNumber =>
			encode(easeToleranceForTouch(requireNumber(tolerance))),
	),
	pieceScaleEnds: PIECE_SCALE_ENDS,
	easePieceScaleForTouch: PIECE_SCALE_ENDS.map(
		(min: EncodedNumber): EncodedNumber[][] =>
			PIECE_SCALE_ENDS.map((max: EncodedNumber): EncodedNumber[] => {
				const eased = easePieceScaleForTouch({
					min: requireNumber(min),
					max: requireNumber(max),
				});
				return [encode(eased.min), encode(eased.max)];
			}),
	),
	requestedRounds: REQUESTED_ROUNDS,
	baseRounds: BASE_ROUNDS,
	maxLevels: MAX_LEVELS,
	severityToPuzzleDifficulty: REQUESTED_ROUNDS.map(
		(requested: EncodedNumber): EncodedNumber[][] =>
			BASE_ROUNDS.map((base: EncodedNumber): EncodedNumber[] =>
				MAX_LEVELS.map(
					(maxLevel: EncodedNumber): EncodedNumber =>
						encode(
							severityToPuzzleDifficulty(
								decode(requested),
								requireNumber(base),
								decode(maxLevel),
							),
						),
				),
			),
	),
	puzzleDifficultyToSeverity: LEVEL_ARGUMENTS.map(
		(level: EncodedNumber): EncodedNumber[][] =>
			BASE_ROUNDS.map((base: EncodedNumber): EncodedNumber[] =>
				MAX_LEVELS.map(
					(maxLevel: EncodedNumber): EncodedNumber =>
						encode(
							puzzleDifficultyToSeverity(
								requireNumber(level),
								requireNumber(base),
								decode(maxLevel),
							),
						),
				),
			),
	),
	captchaPolicySeverityBySeverity: POLICY_TYPES.map(
		(captchaType: string | null): EncodedNumber[][] =>
			POLICY_NUMBERS.map((severity: EncodedNumber): EncodedNumber[] =>
				POLICY_NUMBERS.map(
					(solved: EncodedNumber): EncodedNumber =>
						encode(
							captchaPolicySeverity({
								captchaType: optionalString(captchaType),
								solvedImagesCount: decode(solved),
								severity: decode(severity),
							}),
						),
				),
			),
	),
	harshPolicies: HARSH_POLICIES,
	policyHarshness: HARSH_POLICIES.map(
		(policy: HarshPolicy): EncodedNumber =>
			encode(policyHarshness(toSeverityPolicy(policy), policy.blocks)),
	),
	harshestPolicy: HARSHEST_LISTS.map(
		(list: number[]): { list: number[]; harshest: number | null } => ({
			list,
			harshest: harshestPosition(list),
		}),
	),
	clampToleranceToLadder: TOLERANCES.map(
		(tolerance: EncodedNumber): EncodedNumber[] =>
			LEVEL_ARGUMENTS.map(
				(maxLevel: EncodedNumber): EncodedNumber =>
					encode(
						clampToleranceToLadder(
							requireNumber(tolerance),
							requireNumber(maxLevel),
						),
					),
			),
	),
};

writeFileSync(
	fileURLToPath(new URL("./vectors.json", import.meta.url)),
	`${JSON.stringify(data, null, "\t")}\n`,
);
