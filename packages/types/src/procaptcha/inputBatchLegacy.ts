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
 * The c1–c4 behavioural streams worked out from an input batch, for code that
 * reads c1–c4: records that store a batch no longer store them. Positions,
 * times, event types, buttons, modifiers, target tags, touch fields and hover
 * time are filled in, and the detector's readings go on the latest point as
 * they always have. Values derived from these (velocity, pauses, swipes, force
 * deltas) are not rebuilt.
 */

import type {
	ClickEventPoint,
	MouseMovementPoint,
	ScrollEventPoint,
	TouchEventPoint,
} from "./behavioral.js";
import {
	type BatchEvent,
	type InputBatch,
	MODIFIER_ALT,
	MODIFIER_CTRL,
	MODIFIER_SHIFT,
	POINTER_KIND_MOUSE,
	POINTER_KIND_SCROLL,
	POINTER_KIND_TOUCH,
	type PathPoint,
	decodePath,
} from "./inputBatch.js";

/** The old trackers' buffer sizes, so a reader sees no more than it used to. */
export const LEGACY_LIMITS = {
	moves: 1000,
	touches: 500,
	presses: 200,
	scrolls: 500,
} as const;

export interface LegacyCollectors {
	collector1: MouseMovementPoint[];
	collector2: TouchEventPoint[];
	collector3: ClickEventPoint[];
	collector4: ScrollEventPoint[];
}

/** Readings the detector puts on the latest c1–c3 point. */
export interface LegacyReadings {
	/** On the latest press, else touch, else move. */
	p?: number;
	/** On the latest press. */
	n?: number;
}

const PRESS_TYPES: Readonly<Record<string, ClickEventPoint["eventType"]>> = {
	mousedown: "mousedown",
	mouseup: "mouseup",
	click: "click",
	dblclick: "dblclick",
	contextmenu: "contextmenu",
};

const TOUCH_TYPES: Readonly<Record<string, TouchEventPoint["eventType"]>> = {
	touchstart: "touchstart",
	touchend: "touchend",
	touchcancel: "touchcancel",
};

/** `mousedown0` → `["mousedown", "0"]`: the name and the button it ends with. */
const splitButton = (name: string): [string, string] => {
	let end = name.length;
	while (
		end > 0 &&
		name.charCodeAt(end - 1) >= 48 &&
		name.charCodeAt(end - 1) <= 57
	)
		end -= 1;
	return [name.slice(0, end), name.slice(end)];
};

const pressType = (name: string): ClickEventPoint["eventType"] | undefined =>
	PRESS_TYPES[splitButton(name)[0]];

const latest = <T>(points: T[], limit: number): T[] =>
	points.length > limit ? points.slice(points.length - limit) : points;

const pathPoints = (batch: InputBatch, pointerKind: number): PathPoint[] =>
	batch.movements
		.filter((path) => path.pk === pointerKind)
		.flatMap(decodePath)
		.sort((a, b) => a.t - b.t);

const byTime = <T extends { timestamp: number }>(a: T, b: T): number =>
	a.timestamp - b.timestamp;

const pressesOf = (events: BatchEvent[]): ClickEventPoint[] => {
	const enteredAt = new Map<string, number>();
	const presses: ClickEventPoint[] = [];
	for (const event of [...events].sort((a, b) => a.t - b.t)) {
		if (event.e === "mouseenter" && event.tgt) {
			enteredAt.set(event.tgt, event.t);
			continue;
		}
		if (event.e === "mouseleave" && event.tgt) {
			enteredAt.delete(event.tgt);
			continue;
		}
		const eventType = pressType(event.e);
		if (!eventType) continue;
		const modifiers = event.m ?? 0;
		const entered = event.tgt ? enteredAt.get(event.tgt) : undefined;
		if (event.tgt) enteredAt.delete(event.tgt);
		presses.push({
			x: event.x,
			y: event.y,
			timestamp: event.t,
			eventType,
			button: event.b ?? Number(splitButton(event.e)[1] || 0),
			...(event.tgt !== undefined && { targetElement: event.tgt }),
			ctrlKey: (modifiers & MODIFIER_CTRL) !== 0,
			shiftKey: (modifiers & MODIFIER_SHIFT) !== 0,
			altKey: (modifiers & MODIFIER_ALT) !== 0,
			...(entered !== undefined && { hoverDuration: event.t - entered }),
		});
	}
	return presses;
};

const touchesOf = (batch: InputBatch): TouchEventPoint[] => {
	const contacts: TouchEventPoint[] = batch.events.flatMap((event) => {
		const eventType = TOUCH_TYPES[event.e];
		if (!eventType) return [];
		return [
			{
				x: event.x,
				y: event.y,
				timestamp: event.t,
				eventType,
				touchCount: event.tc ?? 0,
				...(event.f !== undefined && { force: event.f }),
				...(event.tid !== undefined && { touchId: event.tid }),
				...(event.rx !== undefined && { radiusX: event.rx }),
				...(event.ry !== undefined && { radiusY: event.ry }),
				...(event.rot !== undefined && { rotationAngle: event.rot }),
			},
		];
	});
	const moves: TouchEventPoint[] = pathPoints(batch, POINTER_KIND_TOUCH).map(
		(point) => ({
			x: point.x,
			y: point.y,
			timestamp: point.t,
			eventType: "touchmove",
			touchCount: 1,
		}),
	);
	return [...contacts, ...moves].sort(byTime);
};

const withReading = <T extends object>(
	points: T[],
	key: "p" | "n",
	reading: number | undefined,
): T[] => {
	const last = points[points.length - 1];
	if (!reading || !last) return points;
	return [...points.slice(0, -1), { ...last, [key]: reading }];
};

export const legacyCollectors = (
	batch: InputBatch,
	readings: LegacyReadings = {},
): LegacyCollectors => {
	const moves: MouseMovementPoint[] = latest(
		pathPoints(batch, POINTER_KIND_MOUSE).map((point) => ({
			x: point.x,
			y: point.y,
			timestamp: point.t,
		})),
		LEGACY_LIMITS.moves,
	);
	const touches = latest(touchesOf(batch), LEGACY_LIMITS.touches);
	const presses = latest(pressesOf(batch.events), LEGACY_LIMITS.presses);
	const scrolls: ScrollEventPoint[] = latest(
		pathPoints(batch, POINTER_KIND_SCROLL).map((point) => ({
			x: point.x,
			y: point.y,
			timestamp: point.t,
		})),
		LEGACY_LIMITS.scrolls,
	);
	const p = readings.p;
	return {
		collector1:
			presses.length > 0 || touches.length > 0
				? moves
				: withReading(moves, "p", p),
		collector2: presses.length > 0 ? touches : withReading(touches, "p", p),
		collector3: withReading(withReading(presses, "p", p), "n", readings.n),
		collector4: scrolls,
	};
};
