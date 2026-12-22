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

/**
 * Reading a challenge's input back out of the page's input batch. A widget
 * marks each challenge it shows (`InputBatch.marks`): when it opened, where
 * its board was, when a puzzle piece was picked up, stepped and let go, and
 * when the answer was sent. The pointer path between those marks is the
 * challenge's trail, so the trail is not sent or stored a second time.
 */

import {
	type BatchEvent,
	type BatchPath,
	type BoardRect,
	type ChallengeMark,
	type GrabMark,
	type InputBatch,
	type OpenMark,
	POINTER_KIND_SCROLL,
	type PathPoint,
	type StepMark,
	type SubmitMark,
	decodePath,
} from "./inputBatch.js";

/** The last item matching, without `findLast`, which older browsers lack. */
const lastOf = <T, S extends T>(
	items: readonly T[],
	match: (item: T) => item is S,
): S | undefined => {
	for (let i = items.length - 1; i >= 0; i--) {
		const item = items[i] as T;
		if (match(item)) return item;
	}
	return undefined;
};

const repath = (points: PathPoint[], path: BatchPath): BatchPath => {
	const origin = points[0] as PathPoint;
	const anchor =
		path.pk === POINTER_KIND_SCROLL ? origin : { x: 0, y: 0, t: origin.t };
	const anchored = points.map((p) => ({
		x: p.x - anchor.x,
		y: p.y - anchor.y,
		t: p.t,
	}));
	const first = anchored[0] as PathPoint;
	const steps = anchored.slice(1);
	return {
		...path,
		x: first.x,
		y: first.y,
		t: first.t,
		dx: steps.map((p, i) => p.x - (anchored[i] as PathPoint).x),
		dy: steps.map((p, i) => p.y - (anchored[i] as PathPoint).y),
		dt: steps.map((p, i) => p.t - (anchored[i] as PathPoint).t),
	};
};

/**
 * The part of a batch an earlier submit from the same page did not already
 * send: everything after `from`. A path that crosses `from` keeps its later
 * points and its fraction set, which then covers a little more than they do.
 */
export const trimBatch = (batch: InputBatch): InputBatch => {
	const { from } = batch;
	if (from === undefined) return batch;
	const movements = batch.movements.flatMap((path) => {
		const points = decodePath(path);
		const kept = points.filter((p) => p.t > from);
		if (kept.length === points.length) return [path];
		return kept.length === 0 ? [] : [repath(kept, path)];
	});
	return {
		...batch,
		movements,
		events: batch.events.filter((e) => e.t > from),
		...(batch.marks && { marks: batch.marks.filter((m) => m.t > from) }),
	};
};

interface Window {
	cid: string;
	open: OpenMark;
	/** When the answer was sent, or the batch's end if it has not been. */
	end: number;
}

/**
 * The challenge `cid` names, or the latest one of kind `ck` that was
 * answered, from its last opening to its answer.
 */
const challengeWindow = (
	marks: ChallengeMark[],
	ck: string,
	cid: string | undefined,
): Window | undefined => {
	const opens = marks.filter(
		(m): m is OpenMark => m.e === "open" && m.ck === ck,
	);
	const kindIds = new Set(opens.map((m) => m.cid));
	const id =
		cid ??
		lastOf(
			marks,
			(m): m is SubmitMark => m.e === "submit" && kindIds.has(m.cid),
		)?.cid;
	if (id === undefined) return undefined;
	const submit = lastOf(
		marks,
		(m): m is SubmitMark => m.e === "submit" && m.cid === id,
	);
	const end = submit?.t ?? Number.POSITIVE_INFINITY;
	const open = lastOf(opens, (m): m is OpenMark => m.cid === id && m.t <= end);
	return open ? { cid: id, open, end } : undefined;
};

/** Every pointer position the page recorded, scripted or not, in time order. */
const pointerPoints = (batch: InputBatch): PathPoint[] =>
	batch.movements
		.filter((path) => path.pk !== POINTER_KIND_SCROLL)
		.flatMap(decodePath)
		.sort((a, b) => a.t - b.t);

const clamp = (value: number, max: number): number =>
	Math.min(Math.max(value, 0), max);

const toBoard = (
	p: PathPoint,
	rect: BoardRect,
	[w, h]: [number, number],
): PathPoint => ({
	x: ((p.x - rect.x) / rect.w) * w,
	y: ((p.y - rect.y) / rect.h) * h,
	t: p.t,
});

/**
 * The puzzle piece's trail for one answer, as the widget used to send it:
 * piece positions in board pixels, epoch ms. A mouse or touch drag gives the
 * piece's position at each pointer move from the last pick-up until it was
 * let go; key presses give each position they stepped the piece to.
 */
export const puzzleTrail = (batch: InputBatch, cid?: string): PathPoint[] => {
	const marks = batch.marks ?? [];
	const window = challengeWindow(marks, "puzzle", cid);
	const board = window?.open.board;
	if (!window || !board) return [];
	const within = (m: ChallengeMark): boolean =>
		m.cid === window.cid && m.t >= window.open.t && m.t <= window.end;
	const grab = lastOf(marks, (m): m is GrabMark => m.e === "grab" && within(m));
	const steps = marks.filter(
		(m): m is StepMark =>
			m.e === "step" && within(m) && (!grab || m.t > grab.t),
	);
	if (steps.length > 0) {
		return steps.map((m) => ({ x: m.piece[0], y: m.piece[1], t: m.t }));
	}
	if (!grab) return [];
	const release =
		marks.find((m) => m.e === "release" && within(m) && m.t >= grab.t)?.t ??
		window.end;
	return pointerPoints(batch)
		.filter((p) => p.t > grab.t && p.t <= release)
		.map((p) => {
			const at = toBoard(p, grab.rect, board);
			return {
				x: clamp(at.x - grab.offset[0], board[0]),
				y: clamp(at.y - grab.offset[1], board[1]),
				t: p.t,
			};
		});
};

const RELEASES: ReadonlySet<string> = new Set(["touchend"]);
const isRelease = (event: BatchEvent): boolean =>
	event.e.startsWith("mouseup") || RELEASES.has(event.e);

/** The panel's on-screen position at each time the recorder saw it move, in time order. */
const panelMoves = (batch: InputBatch): PathPoint[] =>
	batch.events
		.filter((e) => e.e === "layout" && e.tgt === "panel")
		.map((e) => ({ x: e.x, y: e.y, t: e.t }))
		.sort((a, b) => a.t - b.t);

const panelAt = (moves: PathPoint[], t: number): PathPoint | undefined =>
	lastOf(moves, (m): m is PathPoint => m.t <= t);

/**
 * The icon-order board's trail for one answer, as the widget used to send
 * it: every pointer move and release over the board, in board pixels, timed
 * from when the board last opened or was cleared. A board that floats beside
 * the widget scrolls with the page, so its rect at each point is the open
 * rect moved as far as the panel has moved since.
 */
export const iconOrderTrail = (
	batch: InputBatch,
	cid?: string,
): PathPoint[] => {
	const window = challengeWindow(batch.marks ?? [], "iconOrder", cid);
	const opened = window?.open.rect;
	const board = window?.open.board;
	if (!window || !opened || !board) return [];
	const moves = panelMoves(batch);
	const base = panelAt(moves, window.open.t);
	const rectAt = (t: number): BoardRect => {
		const now = panelAt(moves, t);
		return base && now
			? {
					...opened,
					x: opened.x + now.x - base.x,
					y: opened.y + now.y - base.y,
				}
			: opened;
	};
	const releases = batch.events
		.filter(isRelease)
		.map((e) => ({ x: e.x, y: e.y, t: e.t }));
	return [...pointerPoints(batch), ...releases]
		.filter((p) => p.t >= window.open.t && p.t <= window.end)
		.flatMap((p) => {
			const rect = rectAt(p.t);
			const over =
				p.x >= rect.x &&
				p.x <= rect.x + rect.w &&
				p.y >= rect.y &&
				p.y <= rect.y + rect.h;
			if (!over) return [];
			const at = toBoard(p, rect, board);
			return [{ ...at, t: p.t - window.open.t }];
		})
		.sort((a, b) => a.t - b.t);
};
