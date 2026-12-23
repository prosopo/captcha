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

// Writes challenge-marks-vectors.json: challengeMarks.ts's puzzleTrail, iconOrderTrail and
// trimBatch, and the provider's trailInBatch, over input batches whose marks open, grab, step,
// release and submit puzzle and icon-order challenges, with pointer, touch and scroll paths,
// releases and panel moves, some trimmed at a `from`, and most with one malformation a client
// could send (a mark that is null or not an object, a grab without its rect, a board that cannot
// be destructured, an event without its name, a path without its deltas), recording the
// TypeError where the TS throws one. Numbers NaN cannot cross JSON, so the
// batches hold none.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
	type BatchEvent,
	type BatchPath,
	type ChallengeMark,
	type InputBatch,
	iconOrderTrail,
	puzzleTrail,
	trimBatch,
} from "@prosopo/types";
import { trailInBatch } from "../../src/tasks/interactiveCaptcha/interactiveCaptchaManager.js";

if (!process.version.startsWith("v24.")) {
	throw new Error(`this generator must run on Node 24 (the production runtime), not ${process.version}`);
}

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

// mulberry32: consecutive draws of a plain LCG correlate, which left some malformations only
// on batches that could never reach them.
const random = ((seed: number) => () => {
	seed = (seed + 0x6d2b79f5) | 0;
	let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
	t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
	return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
})(20261223);
const int = (min: number, max: number): number => min + Math.floor(random() * (max - min + 1));
const pick = <T>(items: readonly T[]): T => items[Math.floor(random() * items.length)] as T;
const maybe = (chance: number): boolean => random() < chance;
const coordinate = (): number => (maybe(0.3) ? int(50, 400) + int(0, 99) / 100 : int(50, 400));

const path = (start: number): BatchPath => {
	const steps = int(0, 12);
	return {
		x: coordinate(),
		y: coordinate(),
		t: start,
		dx: Array.from({ length: steps }, () => int(-40, 40)),
		dy: Array.from({ length: steps }, () => int(-40, 40)),
		dt: Array.from({ length: steps }, () => int(1, 40)),
		pk: pick([0, 0, 1, 2]),
		sr: 0,
		...(maybe(0.2) && { pt: 3 }),
	} as BatchPath;
};

const rect = () => ({ x: int(0, 200), y: int(0, 200), w: int(150, 350), h: int(100, 250) });

const marksFor = (cid: string, ck: string, start: number): ChallengeMark[] => {
	const out: ChallengeMark[] = [];
	let t = start;
	const board: [number, number] = [int(200, 320), int(150, 220)];
	const open = { t, cid, e: "open", ck, ...(maybe(0.9) && { rect: rect() }), ...(maybe(0.9) && { board }) } as ChallengeMark;
	out.push(open);
	if (ck === "puzzle") {
		for (let i = int(0, 2); i > 0; i--) {
			t += int(10, 200);
			out.push({ t, cid, e: "grab", rect: rect(), piece: [int(0, 300), int(0, 200)], offset: [int(0, 40), int(0, 40)] } as ChallengeMark);
			if (maybe(0.3)) {
				for (let j = int(1, 3); j > 0; j--) {
					t += int(5, 50);
					out.push({ t, cid, e: "step", piece: [int(0, 300), int(0, 200)] } as ChallengeMark);
				}
			}
			if (maybe(0.7)) {
				t += int(10, 300);
				out.push({ t, cid, e: "release", piece: [int(0, 300), int(0, 200)] } as ChallengeMark);
			}
		}
	}
	if (maybe(0.85)) {
		t += int(10, 400);
		out.push({ t, cid, e: "submit" } as ChallengeMark);
	}
	return out;
};

const EVENT_NAMES = ["mouseup0", "mouseup2", "mousedown0", "touchend", "touchstart", "keydown", "click0"];

const batchCase = (): InputBatch => {
	const base = 1000;
	const movements: BatchPath[] = Array.from({ length: int(1, 10) }, () => path(base + int(0, 1300)));
	const events: BatchEvent[] = Array.from({ length: int(0, 6) }, () => ({ x: coordinate(), y: coordinate(), t: base + int(0, 1500), e: pick(EVENT_NAMES) }) as BatchEvent);
	for (let i = int(0, 3); i > 0; i--) events.push({ x: int(-50, 50), y: int(-50, 50), t: base + int(0, 1500), e: "layout", tgt: pick(["panel", "panel", "page"]) } as BatchEvent);
	const marks: ChallengeMark[] = [];
	for (let i = int(0, 3); i > 0; i--) {
		marks.push(...marksFor(pick(["c-1", "c-2", "c-3"]), pick(["puzzle", "puzzle", "iconOrder", "iconOrder", "pow"]), base + int(0, 1200)));
	}
	marks.sort((a, b) => a.t - b.t);
	return {
		v: 2,
		movements,
		events,
		...(maybe(0.9) && { marks }),
		...(maybe(0.4) && { rid: "rec-1" }),
		...(maybe(0.5) && { from: base + int(0, 1500) }),
	} as InputBatch;
};

const trailJson = (points: { x: number; y: number; t: number }[] | undefined): Json => (points === undefined ? null : (points as unknown as Json));

// What the TS gives, or the TypeError it throws.
const outcome = (run: () => Json): Json => {
	try {
		return { value: run() };
	} catch (err) {
		return { throws: err instanceof Error ? `${err.name}: ${err.message}` : String(err) };
	}
};

type Loose = Record<string, unknown>;
const marksOf = (batch: Loose): Loose[] => (Array.isArray(batch.marks) ? (batch.marks as Loose[]) : []);

// One malformation of the kind a client could send, or none.
const malform = (batch: Loose): string => {
	const kind = pick([
		"none", "none", "nullMark", "marksObject", "marksString", "marksNumber", "marksTrue", "numberMark",
		"grabNoRect", "grabRectNull", "grabNoOffset", "stepNoPiece", "stepPieceNull", "boardObject", "boardNumber", "boardTrue", "boardString",
		"eventNoE", "eventNumberE", "eventNullE", "pathNoDx", "pathNoDt", "pathDxNull", "pathArray", "openRectZero",
	]);
	const marks = marksOf(batch);
	const movements = batch.movements as Loose[];
	const events = batch.events as Loose[];
	switch (kind) {
		case "nullMark":
			marks.splice(int(0, marks.length), 0, null as unknown as Loose);
			break;
		case "marksObject":
			batch.marks = { 0: marks[0] ?? null };
			break;
		case "marksString":
			batch.marks = "marks";
			break;
		case "marksNumber":
			batch.marks = 5;
			break;
		case "marksTrue":
			batch.marks = true;
			break;
		case "numberMark":
			marks.push(7 as unknown as Loose, "x" as unknown as Loose);
			break;
		case "grabNoRect":
			for (const m of marks) if (m && m.e === "grab") delete m.rect;
			break;
		case "grabRectNull":
			for (const m of marks) if (m && m.e === "grab") m.rect = null;
			break;
		case "grabNoOffset":
			for (const m of marks) if (m && m.e === "grab") delete m.offset;
			break;
		case "stepNoPiece":
			for (const m of marks) if (m && m.e === "step") delete m.piece;
			break;
		case "stepPieceNull":
			for (const m of marks) if (m && m.e === "step") m.piece = null;
			break;
		case "boardObject":
		case "boardNumber":
		case "boardTrue":
		case "boardString":
			for (const m of marks) {
				if (m && m.e === "open") m.board = { boardObject: { w: 1 }, boardNumber: 5, boardTrue: true, boardString: "ab" }[kind];
			}
			break;
		case "eventNoE":
			if (events[0]) delete events[0].e;
			else events.push({ x: 1, y: 1, t: 1100 });
			break;
		case "eventNumberE":
			events.push({ x: 1, y: 1, t: 1100, e: 3 });
			break;
		case "eventNullE":
			events.push({ x: 1, y: 1, t: 1100, e: null });
			break;
		case "pathNoDx":
			if (movements[0]) delete movements[0].dx;
			break;
		case "pathNoDt":
			if (movements[0]) delete movements[0].dt;
			break;
		case "pathDxNull":
			if (movements[0]) movements[0].dx = null;
			break;
		case "pathArray":
			movements.push([] as unknown as Loose);
			break;
		case "openRectZero":
			for (const m of marks) if (m && m.e === "open") m.rect = 0;
			break;
	}
	return kind;
};

const cases: Json[] = [];
for (let i = 0; i < 4000; i++) {
	const batch = batchCase();
	const malformation = malform(batch as unknown as Loose);
	const cid = pick([undefined, undefined, "c-1", "c-2", "c-3", "c-4"]);
	cases.push({
		malformation,
		batch: batch as unknown as Json,
		cid: cid ?? null,
		puzzleTrail: outcome(() => trailJson(puzzleTrail(batch, cid))),
		iconOrderTrail: outcome(() => trailJson(iconOrderTrail(batch, cid))),
		trimmed: outcome(() => trimBatch(batch) as unknown as Json),
		puzzleInBatch: outcome(() => trailJson(trailInBatch(batch, cid ?? "c-1", puzzleTrail))),
		iconOrderInBatch: outcome(() => trailJson(trailInBatch(batch, cid ?? "c-1", iconOrderTrail))),
	});
}

const file = fileURLToPath(new URL("./challenge-marks-vectors.json", import.meta.url));
writeFileSync(file, `${JSON.stringify({ cases }, null, "\t")}\n`);
console.log(`wrote ${cases.length} cases to ${file}`);
