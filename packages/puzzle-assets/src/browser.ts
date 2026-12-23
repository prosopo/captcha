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

// Browser-safe surface: same drawing pipeline as the provider, minus the
// sharp-based WebP encoder. Consumers paint the returned RGBA buffers onto
// a <canvas> directly.

import { generateBackground } from "./background.js";
import { PUZZLE_RENDERER_VERSION, drawPuzzle } from "./draw.js";
import { createPrng, createSeed } from "./prng.js";
import type {
	NotchPlacement,
	PuzzleGeometry,
	PuzzleRenderSettings,
	PuzzleRendererVersion,
	RgbaImage,
} from "./types.js";

export { createPrng, createSeed, SEED_BYTES } from "./prng.js";
export type { Prng } from "./prng.js";
export { hslToRgb } from "./palette.js";
export { generateBackground } from "./background.js";
export { paintDecoys, paintDecoyPiece } from "./decoys.js";
export { PUZZLE_RENDERER_VERSION } from "./draw.js";
export type {
	NotchPlacement,
	PuzzleGeometry,
	PuzzleRenderSettings,
	PuzzleRendererVersion,
	RenderedPuzzle,
	RgbaImage,
} from "./types.js";

export const DEFAULT_GEOMETRY: PuzzleGeometry = {
	width: 300,
	height: 200,
	notchSize: 44,
};

export const DEFAULT_RENDER_SETTINGS: PuzzleRenderSettings = {
	decoyCount: 3,
	decoyEdgeDarkness: 12,
	decoyBodyBrightness: 4,
	holeDarken: 0.55,
	decoyHoleDarken: 0.84,
	lookalikeDecoys: 0,
};

export interface RenderedPuzzleRgba {
	background: RgbaImage;
	piece: RgbaImage;
	pieceSize: number;
	/** See `RenderedPuzzle.seed` and the secrecy note in prng.ts. */
	seed: Buffer;
}

/**
 * Same pipeline as `renderPuzzle` in index.ts but returns raw RGBA rather
 * than WebP-encoded buffers, so browser consumers can `putImageData` onto
 * a canvas without needing sharp.
 */
export const renderPuzzleToRgba = ({
	background,
	placement,
	geometry = DEFAULT_GEOMETRY,
	settings = DEFAULT_RENDER_SETTINGS,
	seed = createSeed(),
	rendererVersion = PUZZLE_RENDERER_VERSION,
	start,
}: {
	background: RgbaImage;
	placement: NotchPlacement;
	geometry?: PuzzleGeometry;
	settings?: PuzzleRenderSettings;
	seed?: Buffer;
	rendererVersion?: PuzzleRendererVersion;
	/** The piece's start position, which a served board from version 3 has a decoy under. */
	start?: { x: number; y: number };
}): RenderedPuzzleRgba => {
	const pieceSize = geometry.pieceSize ?? geometry.notchSize;
	const { background: cut, piece } = drawPuzzle({
		background,
		placement,
		pieceSize,
		settings,
		prng: createPrng(seed),
		version: rendererVersion,
		start,
	});
	return { background: cut, piece, pieceSize, seed };
};

export const createBackground = (
	geometry: PuzzleGeometry = DEFAULT_GEOMETRY,
	seed: Buffer = createSeed(),
): RgbaImage =>
	generateBackground(createPrng(seed), geometry.width, geometry.height);
