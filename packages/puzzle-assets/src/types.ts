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

/** Straight (non-premultiplied) RGBA, row-major, 4 bytes per pixel. */
export interface RgbaImage {
	data: Buffer;
	width: number;
	height: number;
}

/** Where the notch was cut, in background pixel coordinates (centre point). */
export interface NotchPlacement {
	targetX: number;
	targetY: number;
}

/**
 * Which drawing pipeline produced a puzzle. Stored with each challenge so a
 * replay redraws it the way it was served.
 */
export type PuzzleRendererVersion = 1 | 2 | 3;

export interface RenderedPuzzle {
	/** Background with the notch cut into it, WebP. */
	background: Buffer;
	/** The draggable piece on transparency, WebP. */
	piece: Buffer;
	/** Piece bounding-box size in px; the widget centres it on the cursor. */
	pieceSize: number;
	/**
	 * The seed that drove decoy placement and the notch cut. Returned so the
	 * caller can persist it and replay this exact render later; see the
	 * secrecy note in prng.ts before putting it anywhere else.
	 */
	seed: Buffer;
	rendererVersion: PuzzleRendererVersion;
}

export interface RenderedPuzzleBoard {
	/** Board with the notch cut and the piece drawn at its start position, WebP. */
	board: Buffer;
	/** The piece's alpha, one byte per pixel, row-major, `pieceSize` square. */
	mask: Buffer;
	/** The board under the piece at its start position, `pieceSize` square, WebP. */
	underlay: Buffer;
	pieceSize: number;
	/** See `RenderedPuzzle.seed`. */
	seed: Buffer;
	rendererVersion: PuzzleRendererVersion;
}

export interface PuzzleGeometry {
	width: number;
	height: number;
	/**
	 * Bounding box of the decoy notches, in px. Kept fixed so decoys read as
	 * a consistent field of small distractions even when the real piece is
	 * randomised to a large size.
	 */
	notchSize: number;
	/**
	 * Bounding box of the real piece, in px. Defaults to `notchSize` when
	 * unset; the provider randomises this per challenge within a scale
	 * range configured on the client's puzzle settings. May exceed the
	 * background dimensions — the cut is clipped at the edge.
	 */
	pieceSize?: number;
}

/**
 * Per-render tunables. Every field is a number with sensible bounds enforced
 * upstream in `packages/types/src/client/settings.ts` — this interface just
 * carries the resolved effective values through to the pixel pipeline.
 */
export interface PuzzleRenderSettings {
	/**
	 * Number of decoy jigsaw silhouettes to scatter on the background. They
	 * sit on top of the base gradient and are drawn as shallow indents so
	 * a CV solver looking for "a jigsaw-shaped region" gets many candidates
	 * to disambiguate. Set 0 to disable.
	 */
	decoyCount: number;
	/**
	 * Amplitude of the dark inner rim on each decoy, in 0-255 units. Higher
	 * makes decoys more prominent (harder to distinguish from the real cut
	 * at a glance); lower makes them fade into the background.
	 */
	decoyEdgeDarkness: number;
	/**
	 * Uniform brightness lift/dim on the decoy body, in 0-255 units.
	 * Positive lifts the interior (decoy reads as raised), negative dims
	 * it (decoy reads as indented). Small values keep decoys subtle.
	 */
	decoyBodyBrightness: number;
	/**
	 * How many decoys copy the real piece's outline (renderer 2+); the rest
	 * each draw their own. Unique outlines let a human — and a solver — match
	 * the piece to the one hole of its shape, so the count rises with
	 * difficulty. Unset means none.
	 */
	lookalikeDecoys?: number;
	/**
	 * Multiplier applied to the real cutout's pixels. Lower is darker (a
	 * more obvious target for the human user); higher lets the cutout
	 * blend closer to the decoys. Bounded 0..1 by the schema.
	 */
	holeDarken: number;
	/**
	 * Multiplier applied to decoy pixels, mirroring `holeDarken`. Kept
	 * looser than `holeDarken` so the real hole is still the deepest
	 * region on the frame — otherwise humans can't tell target from decoy.
	 * Bounded 0..1 by the schema.
	 */
	decoyHoleDarken: number;
}
