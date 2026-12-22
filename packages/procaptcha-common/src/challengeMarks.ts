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

import type {
	BoardRect,
	ChallengeMarkInput,
	FrictionlessState,
} from "@prosopo/types";

export type ChallengeMarker = NonNullable<FrictionlessState["markChallenge"]>;

/**
 * Hands a mark to the page's input recorder, when the page has one that
 * takes marks. Recording must never stop a challenge being answered.
 */
export const sendChallengeMark = (
	marker: ChallengeMarker | undefined,
	mark: ChallengeMarkInput,
): void => {
	try {
		marker?.(mark);
	} catch {
		return;
	}
};

export const elementRect = (element: Element): BoardRect => {
	const rect = element.getBoundingClientRect();
	return { x: rect.left, y: rect.top, w: rect.width, h: rect.height };
};

const MATRIX_SCALE = /^matrix\(\s*([^,]+),[^,]+,[^,]+,\s*([^,]+),/;

const ownScale = (element: HTMLElement): [number, number] => {
	const match = MATRIX_SCALE.exec(getComputedStyle(element).transform);
	const sx = Number(match?.[1] ?? 1);
	const sy = Number(match?.[2] ?? 1);
	return [sx > 0 ? sx : 1, sy > 0 ? sy : 1];
};

/**
 * Where `board` will sit once `panel`, which scales about its centre as it
 * opens, has finished growing: a board measured as it opens is otherwise
 * smaller than the one the user plays on.
 */
export const settledBoardRect = (
	board: Element,
	panel: HTMLElement,
): BoardRect => {
	const rect = elementRect(board);
	const outer = elementRect(panel);
	const [sx, sy] = ownScale(panel);
	const cx = outer.x + outer.w / 2;
	const cy = outer.y + outer.h / 2;
	return {
		x: cx + (rect.x - cx) / sx,
		y: cy + (rect.y - cy) / sy,
		w: rect.w / sx,
		h: rect.h / sy,
	};
};
