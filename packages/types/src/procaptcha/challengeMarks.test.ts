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
import { iconOrderTrail, puzzleTrail, trimBatch } from "./challengeMarks.js";
import {
	type BatchPath,
	type ChallengeMark,
	type InputBatch,
	POINTER_KIND_MOUSE,
	POINTER_KIND_SCROLL,
	type PathPoint,
	decodePath,
} from "./inputBatch.js";

const path = (
	points: PathPoint[],
	extra: Partial<BatchPath> = {},
): BatchPath => {
	const first = points[0] as PathPoint;
	const rest = points.slice(1);
	return {
		x: first.x,
		y: first.y,
		t: first.t,
		dx: rest.map((p, i) => p.x - (points[i] as PathPoint).x),
		dy: rest.map((p, i) => p.y - (points[i] as PathPoint).y),
		dt: rest.map((p, i) => p.t - (points[i] as PathPoint).t),
		pk: POINTER_KIND_MOUSE,
		sr: 0,
		...extra,
	};
};

const batch = (
	movements: BatchPath[],
	marks: ChallengeMark[],
	extra: Partial<InputBatch> = {},
): InputBatch => ({ v: 2, movements, events: [], marks, ...extra });

const board = { x: 100, y: 50, w: 300, h: 200 };

describe("trimBatch", () => {
	it("keeps only what came after `from`, splitting a path that crosses it", () => {
		const trimmed = trimBatch(
			batch(
				[
					path([
						{ x: 0, y: 0, t: 10 },
						{ x: 5, y: 1, t: 20 },
						{ x: 9, y: 4, t: 30 },
					]),
					path([{ x: 1, y: 1, t: 5 }]),
				],
				[
					{ e: "open", t: 15, cid: "a", ck: "pow" },
					{ e: "submit", t: 25, cid: "a" },
				],
				{
					events: [
						{ x: 0, y: 0, t: 20, e: "keydown" },
						{ x: 0, y: 0, t: 21, e: "keyup" },
					],
					from: 20,
				},
			),
		);
		expect(trimmed.movements.map(decodePath)).toEqual([
			[{ x: 9, y: 4, t: 30 }],
		]);
		expect(trimmed.events.map((e) => e.e)).toEqual(["keyup"]);
		expect(trimmed.marks?.map((m) => m.e)).toEqual(["submit"]);
	});

	it("starts a trimmed scroll path at the origin, as scroll paths always start", () => {
		const trimmed = trimBatch(
			batch(
				[
					path(
						[
							{ x: 0, y: 0, t: 10 },
							{ x: 0, y: 40, t: 20 },
							{ x: 0, y: 90, t: 30 },
						],
						{ pk: POINTER_KIND_SCROLL },
					),
				],
				[],
				{ from: 15 },
			),
		);
		expect(trimmed.movements.map(decodePath)).toEqual([
			[
				{ x: 0, y: 0, t: 20 },
				{ x: 0, y: 50, t: 30 },
			],
		]);
	});

	it("returns a batch with no `from` unchanged", () => {
		const whole = batch([path([{ x: 1, y: 1, t: 1 }])], []);
		expect(trimBatch(whole)).toBe(whole);
	});
});

describe("puzzleTrail", () => {
	it("turns a drag's pointer path into piece positions on the board", () => {
		const input = batch(
			[
				path([
					{ x: 120, y: 80, t: 990 },
					{ x: 130, y: 85, t: 1010 },
					{ x: 160, y: 90, t: 1020 },
					{ x: 600, y: 90, t: 1030 },
					{ x: 700, y: 90, t: 1100 },
				]),
			],
			[
				{
					e: "open",
					t: 900,
					cid: "p1",
					ck: "puzzle",
					rect: board,
					board: [300, 200],
				},
				{
					e: "grab",
					t: 1000,
					cid: "p1",
					rect: board,
					piece: [10, 20],
					offset: [10, 10],
				},
				{ e: "release", t: 1030, cid: "p1", piece: [300, 30] },
				{ e: "submit", t: 1031, cid: "p1" },
			],
		);
		expect(puzzleTrail(input)).toEqual([
			{ x: 20, y: 25, t: 1010 },
			{ x: 50, y: 30, t: 1020 },
			{ x: 300, y: 30, t: 1030 },
		]);
	});

	it("scales by the board's measured size when the page has resized the widget", () => {
		const half = { x: 0, y: 0, w: 150, h: 100 };
		const input = batch(
			[path([{ x: 50, y: 50, t: 20 }])],
			[
				{
					e: "open",
					t: 0,
					cid: "p1",
					ck: "puzzle",
					rect: half,
					board: [300, 200],
				},
				{
					e: "grab",
					t: 10,
					cid: "p1",
					rect: half,
					piece: [0, 0],
					offset: [0, 0],
				},
				{ e: "submit", t: 30, cid: "p1" },
			],
		);
		expect(puzzleTrail(input)).toEqual([{ x: 100, y: 100, t: 20 }]);
	});

	it("gives a keyboard answer's steps", () => {
		const input = batch(
			[],
			[
				{
					e: "open",
					t: 0,
					cid: "p1",
					ck: "puzzle",
					rect: board,
					board: [300, 200],
				},
				{ e: "step", t: 10, cid: "p1", piece: [10, 0] },
				{ e: "step", t: 20, cid: "p1", piece: [20, 0] },
				{ e: "submit", t: 30, cid: "p1" },
			],
		);
		expect(puzzleTrail(input)).toEqual([
			{ x: 10, y: 0, t: 10 },
			{ x: 20, y: 0, t: 20 },
		]);
	});

	it("reads a failed puzzle and its replacement from one batch, each on its own", () => {
		const input = batch(
			[
				path([
					{ x: 110, y: 60, t: 15 },
					{ x: 140, y: 60, t: 18 },
				]),
				path([
					{ x: 200, y: 100, t: 55 },
					{ x: 230, y: 100, t: 58 },
				]),
			],
			[
				{
					e: "open",
					t: 0,
					cid: "p1",
					ck: "puzzle",
					rect: board,
					board: [300, 200],
				},
				{
					e: "grab",
					t: 10,
					cid: "p1",
					rect: board,
					piece: [0, 0],
					offset: [10, 10],
				},
				{ e: "release", t: 20, cid: "p1", piece: [30, 0] },
				{ e: "submit", t: 21, cid: "p1" },
				{
					e: "open",
					t: 40,
					cid: "p2",
					ck: "puzzle",
					rect: board,
					board: [300, 200],
				},
				{
					e: "grab",
					t: 50,
					cid: "p2",
					rect: board,
					piece: [90, 40],
					offset: [10, 10],
				},
				{ e: "release", t: 60, cid: "p2", piece: [120, 40] },
				{ e: "submit", t: 61, cid: "p2" },
			],
		);
		expect(puzzleTrail(input, "p1")).toEqual([
			{ x: 0, y: 0, t: 15 },
			{ x: 30, y: 0, t: 18 },
		]);
		expect(puzzleTrail(input, "p2")).toEqual([
			{ x: 90, y: 40, t: 55 },
			{ x: 120, y: 40, t: 58 },
		]);
		expect(puzzleTrail(input)).toEqual(puzzleTrail(input, "p2"));
	});

	it("gives nothing for a batch without marks, as a widget that sends its own trail leaves it", () => {
		expect(puzzleTrail(batch([path([{ x: 1, y: 1, t: 1 }])], []))).toEqual([]);
	});
});

describe("iconOrderTrail", () => {
	it("gives the moves and releases over the board, timed from when it opened", () => {
		const input = batch(
			[
				path([
					{ x: 90, y: 60, t: 1005 },
					{ x: 130, y: 80, t: 1010 },
					{ x: 250, y: 150, t: 1020 },
				]),
			],
			[
				{ e: "open", t: 990, cid: "pow1", ck: "pow" },
				{ e: "submit", t: 995, cid: "pow1" },
				{
					e: "open",
					t: 1000,
					cid: "i1",
					ck: "iconOrder",
					rect: board,
					board: [300, 200],
				},
				{ e: "submit", t: 1030, cid: "i1" },
			],
			{ events: [{ x: 250, y: 150, t: 1021, e: "mouseup0", b: 0 }] },
		);
		expect(iconOrderTrail(input)).toEqual([
			{ x: 30, y: 30, t: 10 },
			{ x: 150, y: 100, t: 20 },
			{ x: 150, y: 100, t: 21 },
		]);
	});

	it("follows a floating board that scrolled with the page while open", () => {
		const input = batch(
			[path([{ x: 130, y: 30, t: 1010 }])],
			[
				{
					e: "open",
					t: 1000,
					cid: "i1",
					ck: "iconOrder",
					rect: board,
					board: [300, 200],
				},
				{ e: "submit", t: 1030, cid: "i1" },
			],
			{
				events: [
					{ x: 90, y: 40, t: 999, e: "layout", tgt: "panel", w: 320, h: 300 },
					{ x: 90, y: 20, t: 1005, e: "layout", tgt: "panel", w: 320, h: 300 },
				],
			},
		);
		expect(iconOrderTrail(input)).toEqual([{ x: 30, y: 0, t: 10 }]);
	});
});
