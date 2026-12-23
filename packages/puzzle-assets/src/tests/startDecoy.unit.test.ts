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

import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { renderPuzzleToRgba } from "../browser.js";
import {
	DEFAULT_GEOMETRY,
	DEFAULT_RENDER_SETTINGS,
	createBackground,
	regionUnderPiece,
	renderPuzzleBoard,
} from "../index.js";
import type {
	NotchPlacement,
	PuzzleRendererVersion,
	RgbaImage,
} from "../types.js";

const BACKGROUND_SEED = Buffer.from("00112233445566778899aabbccddeeff", "hex");
const RENDER_SEED = Buffer.from("ffeeddccbbaa99887766554433221100", "hex");
const PLACEMENT: NotchPlacement = { targetX: 220, targetY: 90 };
const START = { x: 60, y: 110 };
const PIECE = DEFAULT_GEOMETRY.notchSize;

const board = (
	rendererVersion: PuzzleRendererVersion,
	start?: { x: number; y: number },
): RgbaImage =>
	renderPuzzleToRgba({
		background: createBackground({
			geometry: DEFAULT_GEOMETRY,
			seed: BACKGROUND_SEED,
		}),
		placement: PLACEMENT,
		settings: DEFAULT_RENDER_SETTINGS,
		seed: RENDER_SEED,
		rendererVersion,
		...(start && { start }),
	}).background;

const brightness = (image: RgbaImage): number => {
	let sum = 0;
	for (let i = 0; i < image.width * image.height; i++) {
		sum += (image.data[i * 4] ?? 0) + (image.data[i * 4 + 1] ?? 0);
	}
	return sum / (image.width * image.height);
};

describe("a decoy under the piece's start", () => {
	it("darkens the board under the start from renderer 3", () => {
		const under = (image: RgbaImage): number =>
			brightness(regionUnderPiece(image, PIECE, START.x, START.y));
		expect(under(board(3, START))).toBeLessThan(under(board(3)));
	});

	it("leaves renderers 1 and 2 as they were served", () => {
		expect(board(2, START).data.equals(board(2).data)).toBe(true);
		expect(board(1, START).data.equals(board(1).data)).toBe(true);
	});

	it("is left out when the start sits on the real hole", () => {
		const onTarget = { x: PLACEMENT.targetX, y: PLACEMENT.targetY };
		expect(board(3, onTarget).data.equals(board(3).data)).toBe(true);
	});

	it("redraws the same board from the same stored inputs", () => {
		expect(board(3, START).data.equals(board(3, START).data)).toBe(true);
	});

	it("serves the board under the piece so the widget can uncover it", async () => {
		const served = await renderPuzzleBoard({
			background: createBackground({ seed: BACKGROUND_SEED }),
			placement: PLACEMENT,
			start: START,
			settings: DEFAULT_RENDER_SETTINGS,
			seed: RENDER_SEED,
			rendererVersion: 3,
		});
		const { info } = await sharp(served.underlay)
			.raw()
			.toBuffer({ resolveWithObject: true });
		expect([info.width, info.height]).toEqual([PIECE, PIECE]);
	});
});
