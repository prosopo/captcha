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

import type { ChallengeMarkInput } from "@prosopo/types";
import { describe, expect, test, vi } from "vitest";
import {
	elementRect,
	sendChallengeMark,
	settledBoardRect,
} from "../challengeMarks.js";

const boxAt = (
	element: HTMLElement,
	left: number,
	top: number,
	width: number,
	height: number,
): void => {
	element.getBoundingClientRect = (): DOMRect => ({
		left,
		top,
		width,
		height,
		right: left + width,
		bottom: top + height,
		x: left,
		y: top,
		toJSON: () => ({}),
	});
};

describe("sendChallengeMark", () => {
	const mark: ChallengeMarkInput = { e: "submit", cid: "c1" };

	test("hands the mark to the recorder", () => {
		const marker = vi.fn<(mark: ChallengeMarkInput) => void>();
		sendChallengeMark(marker, mark);
		expect(marker).toHaveBeenCalledWith(mark);
	});

	test("does nothing for a page whose recorder takes no marks", () => {
		expect(() => sendChallengeMark(undefined, mark)).not.toThrow();
	});

	test("swallows a recorder that throws", () => {
		const marker = vi.fn<(mark: ChallengeMarkInput) => void>(() => {
			throw new Error("broken");
		});
		expect(() => sendChallengeMark(marker, mark)).not.toThrow();
	});
});

describe("settledBoardRect", () => {
	test("is the board's own box when the panel is not scaled", () => {
		const panel = document.createElement("div");
		const board = document.createElement("div");
		panel.appendChild(board);
		boxAt(panel, 0, 0, 400, 300);
		boxAt(board, 50, 60, 300, 200);
		expect(settledBoardRect(board, panel)).toEqual(elementRect(board));
	});

	test("undoes a panel still scaling in about its centre", () => {
		const panel = document.createElement("div");
		const board = document.createElement("div");
		panel.appendChild(board);
		panel.style.transform = "matrix(0.5, 0, 0, 0.5, 0, 0)";
		boxAt(panel, 150, 100, 200, 100);
		boxAt(board, 175, 125, 150, 50);
		expect(settledBoardRect(board, panel)).toEqual({
			x: 100,
			y: 100,
			w: 300,
			h: 100,
		});
	});
});
