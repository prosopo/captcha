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
import { type PuzzlePoint, displayedPuzzlePoint } from "./puzzleBoard.js";

const CENTRE: PuzzlePoint = { x: 150, y: 100 };

const expectPoint = (actual: PuzzlePoint, expected: PuzzlePoint): void => {
	expect(actual.x).toBeCloseTo(expected.x, 6);
	expect(actual.y).toBeCloseTo(expected.y, 6);
};

describe("displayedPuzzlePoint", () => {
	it("leaves the board centre in place at the origin", () => {
		expectPoint(
			displayedPuzzlePoint({ point: CENTRE, piece: CENTRE, origin: CENTRE }),
			CENTRE,
		);
	});

	it("scales points about the centre", () => {
		const origin: PuzzlePoint = { x: 50, y: 50 };
		expectPoint(
			displayedPuzzlePoint({ point: { x: 250, y: 0 }, piece: origin, origin }),
			{ x: 253, y: -3 },
		);
	});

	it("offsets points by the piece's travel", () => {
		expectPoint(
			displayedPuzzlePoint({
				point: CENTRE,
				piece: { x: 250, y: 50 },
				origin: { x: 50, y: 100 },
			}),
			{ x: 134, y: 104 },
		);
	});
});
