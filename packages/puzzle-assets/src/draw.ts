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

import { cutNotch } from "./compose.js";
import {
	DECOY_CLEARANCE,
	DECOY_PLACEMENT_ATTEMPTS,
	paintDecoys,
} from "./decoys.js";
import { createNotchShape } from "./notch.js";
import {
	type Regrain,
	applyEffects,
	drawRegrainSeed,
	regrain as regrainInJs,
	samplePresentation,
} from "./presentation.js";
import type { Prng } from "./prng.js";
import type {
	NotchPlacement,
	PuzzleRenderSettings,
	PuzzleRendererVersion,
	RgbaImage,
} from "./types.js";

// Version 3 boards (a decoy centred under the piece's start) were served for a
// short while and are still redrawn for replay, but are no longer served: the
// piece covers that decoy completely, so the widget cannot show it.
export const PUZZLE_RENDERER_VERSION: PuzzleRendererVersion = 4;

/**
 * From version 4, on a board with lookalike decoys one of them is placed where
 * the piece overlaps it at its start: offset from the start by this share of the
 * piece's size, so part of it shows around the piece on the board and the rest
 * once the piece is lifted.
 */
const START_DECOY_OFFSET = { min: 0.5, max: 0.75 };

const overlappingStart = (
	prng: Prng,
	start: { x: number; y: number },
	pieceSize: number,
	width: number,
	height: number,
): { cx: number; cy: number } => {
	const angle = prng.range(0, 2 * Math.PI);
	const distance =
		pieceSize * prng.range(START_DECOY_OFFSET.min, START_DECOY_OFFSET.max);
	const clamp = (value: number, max: number): number =>
		Math.min(Math.max(value, 0), max);
	return {
		cx: clamp(start.x + Math.cos(angle) * distance, width),
		cy: clamp(start.y + Math.sin(angle) * distance, height),
	};
};

export interface DrawnPuzzle {
	background: RgbaImage;
	piece: RgbaImage;
}

/**
 * Paint the decoys and cut the notch. Mutates `background`.
 *
 * Each version consumes `prng` in its own order, so a stored seed only
 * reproduces a puzzle when redrawn with the version that served it.
 */
export const drawPuzzle = ({
	background,
	placement,
	pieceSize,
	settings,
	prng,
	version,
	start,
	regrain = regrainInJs,
}: {
	background: RgbaImage;
	placement: NotchPlacement;
	pieceSize: number;
	settings: PuzzleRenderSettings;
	prng: Prng;
	version: PuzzleRendererVersion;
	/** The piece's start position. Version 3 drew a decoy under it; version 4 overlaps one with it. */
	start?: { x: number; y: number };
	regrain?: Regrain;
}): DrawnPuzzle => {
	const presentation =
		version >= 2
			? samplePresentation(prng, background.width, background.height)
			: undefined;
	const sharedShape =
		version >= 2 ? createNotchShape(prng, pieceSize) : undefined;
	const startDecoy =
		!start || version < 3
			? undefined
			: version === 3
				? { cx: start.x, cy: start.y }
				: (settings.lookalikeDecoys ?? 0) > 0
					? overlappingStart(
							prng,
							start,
							pieceSize,
							background.width,
							background.height,
						)
					: undefined;
	// Decoys go on first so the real cut sits on top of any overlap and
	// always reads as the deepest, darkest region on the board.
	paintDecoys({
		background,
		prng,
		targetCount: settings.decoyCount,
		shape: sharedShape,
		notchSize: pieceSize,
		notch: placement,
		edgeDarkness: settings.decoyEdgeDarkness,
		bodyBrightness: settings.decoyBodyBrightness,
		holeDarken: settings.decoyHoleDarken,
		style: presentation?.recess,
		...(startDecoy && { start: startDecoy }),
		...(version >= 2 && {
			layout: {
				lookalikes: settings.lookalikeDecoys ?? 0,
				clearance: DECOY_CLEARANCE,
				attempts: DECOY_PLACEMENT_ATTEMPTS,
			},
		}),
	});
	const shape = sharedShape ?? createNotchShape(prng, pieceSize);
	const cut = cutNotch({
		prng,
		background,
		shape,
		size: pieceSize,
		placement,
		holeDarken: settings.holeDarken,
		style: presentation?.recess,
	});
	if (!presentation) return cut;

	regrain(cut.background, drawRegrainSeed(prng));
	const { effects, pieceOffset } = presentation;
	applyEffects(cut.background, effects, 0, 0);
	applyEffects(cut.piece, effects, pieceOffset.x, pieceOffset.y);
	return cut;
};
