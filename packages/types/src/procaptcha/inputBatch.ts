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
 * One session's input as a batch: pointer, touch and scroll paths, and
 * discrete events. The format both Prosopo products send.
 */

/** A fractional part in thousandths of a pixel, and how many coordinates had it. */
export type FractionCount = [part: number, count: number];

/** A path, delta-encoded in whole pixels from its first point. */
export interface BatchPath {
	x: number;
	y: number;
	/** First point's time, epoch ms. */
	t: number;
	dx: number[];
	dy: number[];
	dt: number[];
	/** `POINTER_KIND_*`. */
	pk: number;
	/** `0` raw; otherwise positions were averaged over windows of this many ms. */
	sr: number;
	/** Distinct fractional parts of the raw positions, ascending. */
	fr?: FractionCount[];
	/** A page script dispatched these moves. */
	u?: true;
}

/** A discrete event, with the fields read for its type. */
export interface BatchEvent {
	x: number;
	y: number;
	t: number;
	e: string;
	tgt?: string;
	tc?: number;
	f?: number;
	b?: number;
	bs?: number;
	m?: number;
	pid?: number;
	pt?: number;
	tid?: number;
	rx?: number;
	ry?: number;
	rot?: number;
	w?: number;
	h?: number;
	u?: true;
}

export const INPUT_BATCH_VERSION = 2;

/** Which pointer drew a path. Pinned on the wire and on disk: add, never renumber. */
export const POINTER_KIND_MOUSE = 0;
export const POINTER_KIND_TOUCH = 1;
export const POINTER_KIND_SCROLL = 2;
/** `pt` of a pen. Mouse and touch share the pointer-kind numbers. */
export const POINTER_TYPE_PEN = 3;

/** `m` bits: the modifier keys held. */
export const MODIFIER_ALT = 1;
export const MODIFIER_CTRL = 2;
export const MODIFIER_META = 4;
export const MODIFIER_SHIFT = 8;

/** Where a challenge board is on screen, in viewport CSS pixels. */
export interface BoardRect {
	x: number;
	y: number;
	w: number;
	h: number;
}

/** A position on a challenge board, in board pixels. */
export type BoardPoint = [x: number, y: number];

interface MarkBase {
	/** Epoch ms, on the batch's clock. */
	t: number;
	/** The challenge's id, as its solution is submitted with. */
	cid: string;
}

/** A challenge was shown. A board challenge says where its board is and its size in board pixels. */
export interface OpenMark extends MarkBase {
	e: "open";
	ck: string;
	rect?: BoardRect;
	board?: BoardPoint;
}

/** A puzzle piece was picked up: where the board was, where the piece was, and where on it the pointer took hold. */
export interface GrabMark extends MarkBase {
	e: "grab";
	rect: BoardRect;
	piece: BoardPoint;
	offset: BoardPoint;
}

/** A puzzle piece moved by a key press, to `piece`. */
export interface StepMark extends MarkBase {
	e: "step";
	piece: BoardPoint;
}

/** A held puzzle piece was let go at `piece`. */
export interface ReleaseMark extends MarkBase {
	e: "release";
	piece: BoardPoint;
}

/** A challenge's answer was sent. */
export interface SubmitMark extends MarkBase {
	e: "submit";
}

export type ChallengeMark =
	| OpenMark
	| GrabMark
	| StepMark
	| ReleaseMark
	| SubmitMark;

/** A mark as a widget reports it; the recorder adds the time. */
type WithoutTime<M> = M extends ChallengeMark ? Omit<M, "t"> : never;
export type ChallengeMarkInput = WithoutTime<ChallengeMark>;

export interface InputBatch {
	v: typeof INPUT_BATCH_VERSION;
	movements: BatchPath[];
	events: BatchEvent[];
	/** Each challenge the page showed, and what was done to it, in time order. */
	marks?: ChallengeMark[];
	/** The page's recording, the same on every batch one page load sends. */
	rid?: string;
	/** Input up to and including this epoch ms was sent with an earlier submit. */
	from?: number;
}

const isRecordArray = (value: unknown): boolean =>
	Array.isArray(value) &&
	value.every((item) => typeof item === "object" && item !== null);

/**
 * A batch's version and its two arrays of records. Each record's own fields
 * are not checked, as `BehavioralDataPacked`'s points are not: a stored batch
 * is never re-validated point by point.
 */
export const isInputBatch = (value: unknown): value is InputBatch =>
	typeof value === "object" &&
	value !== null &&
	"v" in value &&
	value.v === INPUT_BATCH_VERSION &&
	"movements" in value &&
	isRecordArray(value.movements) &&
	"events" in value &&
	isRecordArray(value.events);

export interface PathPoint {
	x: number;
	y: number;
	t: number;
}

/** A path's points, as its batch decodes: whole pixels, epoch ms. */
export const decodePath = (path: BatchPath): PathPoint[] => {
	const points: PathPoint[] = [{ x: path.x, y: path.y, t: path.t }];
	const steps = Math.min(path.dx.length, path.dy.length, path.dt.length);
	for (let i = 0; i < steps; i++) {
		const prev = points[points.length - 1] as PathPoint;
		points.push({
			x: prev.x + (path.dx[i] as number),
			y: prev.y + (path.dy[i] as number),
			t: prev.t + (path.dt[i] as number),
		});
	}
	return points;
};
