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

export interface PuzzlePoint {
	x: number;
	y: number;
}

export const PUZZLE_BOARD_WIDTH = 300;
export const PUZZLE_BOARD_HEIGHT = 200;

export const PUZZLE_BOARD_CENTRE: PuzzlePoint = {
	x: PUZZLE_BOARD_WIDTH / 2,
	y: PUZZLE_BOARD_HEIGHT / 2,
};

export const PUZZLE_BACKGROUND_DRIFT = 0.08;
export const PUZZLE_BACKGROUND_ZOOM = 1.03;

export interface PuzzleBackgroundMotion {
	translateX: number;
	translateY: number;
	scale: number;
}

export const puzzleBackgroundMotion = (
	piece: PuzzlePoint,
	origin: PuzzlePoint,
): PuzzleBackgroundMotion => ({
	translateX: -(piece.x - origin.x) * PUZZLE_BACKGROUND_DRIFT,
	translateY: -(piece.y - origin.y) * PUZZLE_BACKGROUND_DRIFT,
	scale: PUZZLE_BACKGROUND_ZOOM,
});

export const displayedPuzzlePoint = ({
	point,
	piece,
	origin,
}: {
	point: PuzzlePoint;
	piece: PuzzlePoint;
	origin: PuzzlePoint;
}): PuzzlePoint => {
	const { translateX, translateY, scale } = puzzleBackgroundMotion(
		piece,
		origin,
	);
	return {
		x:
			PUZZLE_BOARD_CENTRE.x +
			scale * (point.x - PUZZLE_BOARD_CENTRE.x) +
			translateX,
		y:
			PUZZLE_BOARD_CENTRE.y +
			scale * (point.y - PUZZLE_BOARD_CENTRE.y) +
			translateY,
	};
};

export const puzzleDistance = (a: PuzzlePoint, b: PuzzlePoint): number =>
	Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2);

/** The background (and the hole in it) moves with the piece, so a drop is judged against the hole as drawn. */
export const distanceToDrawnTarget = ({
	piece,
	target,
	origin,
}: {
	piece: PuzzlePoint;
	target: PuzzlePoint;
	origin: PuzzlePoint;
}): number =>
	puzzleDistance(piece, displayedPuzzlePoint({ point: target, piece, origin }));
