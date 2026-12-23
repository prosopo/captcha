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
import { validatePuzzleSolution } from "../../../../tasks/puzzleCaptcha/puzzleTasksUtils.js";

const BOARD_CENTRE = { x: 150, y: 100 };

const solution = (
	final: { x: number; y: number },
	target: { x: number; y: number },
	origin: { x: number; y: number },
	tolerance: number,
): boolean =>
	validatePuzzleSolution({
		finalX: final.x,
		finalY: final.y,
		targetX: target.x,
		targetY: target.y,
		originX: origin.x,
		originY: origin.y,
		tolerance,
	});

describe("validatePuzzleSolution", () => {
	it("accepts a solution within tolerance after a long drag", () => {
		expect(
			solution({ x: 238, y: 100 }, { x: 250, y: 100 }, { x: 50, y: 100 }, 5),
		).toBe(true);
	});

	it("rejects a solution outside tolerance after a long drag", () => {
		expect(
			solution({ x: 250, y: 100 }, { x: 250, y: 100 }, { x: 50, y: 100 }, 10),
		).toBe(false);
	});

	it("accepts an exact match at zero tolerance", () => {
		expect(solution(BOARD_CENTRE, BOARD_CENTRE, BOARD_CENTRE, 0)).toBe(true);
	});

	it("measures Euclidean distance against the tolerance", () => {
		// 3-4-5 triangle.
		const final = { x: 153, y: 104 };
		expect(solution(final, BOARD_CENTRE, final, 5)).toBe(true);
		expect(solution(final, BOARD_CENTRE, final, 4)).toBe(false);
	});

	it("handles drags in any direction", () => {
		expect(
			solution({ x: 106, y: 56 }, { x: 100, y: 50 }, { x: 200, y: 150 }, 2),
		).toBe(true);
		expect(
			solution({ x: 100, y: 50 }, { x: 100, y: 50 }, { x: 200, y: 150 }, 2),
		).toBe(false);
	});
});
