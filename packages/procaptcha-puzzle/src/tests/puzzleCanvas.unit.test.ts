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

import { type Translator, createUntranslatedI18n } from "@prosopo/locale";
import type { Component } from "@prosopo/procaptcha-common";
import type { ChallengeMarkInput, PuzzleEvent } from "@prosopo/types";
import { lightTheme } from "@prosopo/widget-skeleton";
import {
	type Mock,
	afterEach,
	beforeEach,
	describe,
	expect,
	test,
	vi,
} from "vitest";
import {
	type PuzzleCanvasProps,
	mountPuzzleCanvas,
} from "../components/puzzleCanvas.js";

/**
 * The canvas is the only piece of the puzzle flow the user actually touches:
 * it owns the drag, the clamping that keeps the piece inside the board, and the
 * trail of positions the provider scores. Every test drives real DOM events
 * against a real render rather than calling the handlers directly.
 */

const CONTAINER_WIDTH = 300;
const CONTAINER_HEIGHT = 200;
const PIECE_SIZE = 44;

/**
 * The real translator reaches for an http backend the moment it is asked for a
 * string, which jsdom refuses. The English defaults the canvas ships stand in
 * instead, interpolated the way i18next would, so the assertions below read as
 * the copy a user is actually given.
 */
const translator = (): Translator => ({
	t: (key: string, options?: Record<string, unknown>): string => {
		const template = (options?.defaultValue as string | undefined) ?? key;
		return template.replace(
			/{{(\w+)}}/g,
			(placeholder: string, name: string) =>
				options && name in options ? String(options[name]) : placeholder,
		);
	},
	isReady: () => true,
	subscribe: () => () => undefined,
	i18n: createUntranslatedI18n(),
});

let canvas: Component<PuzzleCanvasProps> | undefined;
let onComplete: Mock<
	(finalX: number, finalY: number, puzzleEvents: PuzzleEvent[]) => void
>;

const props = (
	overrides: Partial<PuzzleCanvasProps> = {},
): PuzzleCanvasProps => ({
	originX: 20,
	originY: 100,
	background: "data:image/webp;base64,UklGRg==",
	piece: "data:image/webp;base64,UklGRg==",
	pieceSize: PIECE_SIZE,
	onComplete,
	showRetry: false,
	submitting: false,
	theme: lightTheme,
	translator: translator(),
	...overrides,
});

const render = (canvasProps: PuzzleCanvasProps): void => {
	if (canvas) {
		canvas.update(canvasProps);
	} else {
		canvas = mountPuzzleCanvas(canvasProps);
	}
};

const destroy = (): void => {
	canvas?.destroy();
	canvas = undefined;
};

/**
 * The canvas puts itself on the body — it has to escape the query container
 * the widget skeleton wraps it in — so everything that reads the rendered
 * output reads the body.
 */
const overlay = (): HTMLElement => document.body;

const piece = (): HTMLElement => {
	const element = overlay().querySelector<HTMLElement>(
		'[data-cy="prosopo-puzzle-piece"]',
	);
	if (!element) throw new Error("expected the puzzle piece to be rendered");
	return element;
};

/** The piece is positioned by its centre, so undo the offset the style adds. */
const piecePosition = (): { x: number; y: number } => ({
	x: Number.parseFloat(piece().style.left) + PIECE_SIZE / 2,
	y: Number.parseFloat(piece().style.top) + PIECE_SIZE / 2,
});

const backgroundLayer = (): HTMLElement =>
	required(
		Array.from(overlay().querySelectorAll<HTMLElement>("div")).find(
			(element) => element.style.willChange === "transform, filter",
		) ?? null,
		"the background layer",
	);

const mouseDown = (clientX: number, clientY: number): void => {
	piece().dispatchEvent(
		new MouseEvent("mousedown", { bubbles: true, clientX, clientY }),
	);
};

const mouseMove = (clientX: number, clientY: number): void => {
	document.dispatchEvent(
		new MouseEvent("mousemove", { bubbles: true, clientX, clientY }),
	);
};

const mouseUp = (): void => {
	document.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
};

/**
 * jsdom has no touch constructors, so the event carries a plain object shaped
 * like the single Touch the component reads.
 */
const touchEvent = (
	type: string,
	touches: { clientX: number; clientY: number }[],
): Event => {
	const event = new Event(type, { bubbles: true });
	Object.defineProperty(event, "touches", { value: touches });
	return event;
};

const touchStart = (touches: { clientX: number; clientY: number }[]): void => {
	piece().dispatchEvent(touchEvent("touchstart", touches));
};

const touchMove = (touches: { clientX: number; clientY: number }[]): void => {
	document.dispatchEvent(touchEvent("touchmove", touches));
};

const touchEnd = (): void => {
	document.dispatchEvent(touchEvent("touchend", []));
};

const keyDown = (key: string, options: { shiftKey?: boolean } = {}): void => {
	piece().dispatchEvent(
		new KeyboardEvent("keydown", {
			key,
			bubbles: true,
			cancelable: true,
			shiftKey: options.shiftKey ?? false,
		}),
	);
};

/**
 * `isTrusted` is unforgeable, so jsdom can only ever produce the synthetic
 * events the canvas refuses. Opening the allowance is how the firefox cypress
 * leg drives the widget too; the gate itself is covered by the one test that
 * shuts it again.
 */
const allowSyntheticEvents = (allowed: boolean): void => {
	vi.stubGlobal("__PROSOPO_ALLOW_UNTRUSTED_EVENTS__", allowed);
};

const required = (element: HTMLElement | null, what: string): HTMLElement => {
	if (!element) throw new Error(`expected ${what} to be rendered`);
	return element;
};

const dialog = (): HTMLElement =>
	required(
		overlay().querySelector<HTMLElement>('[role="dialog"]'),
		"the dialog",
	);

/** An `output` element carries the implicit `status` role a live region needs. */
const liveRegion = (): HTMLElement =>
	required(overlay().querySelector<HTMLElement>("output"), "the live region");

/** The text a screen reader reads out when the piece takes focus. */
const pieceDescription = (): string =>
	(piece().getAttribute("aria-describedby") ?? "")
		.split(" ")
		.map((id) => document.getElementById(id)?.textContent ?? "")
		.join(" ");

beforeEach(() => {
	allowSyntheticEvents(true);
	onComplete =
		vi.fn<
			(finalX: number, finalY: number, puzzleEvents: PuzzleEvent[]) => void
		>();
	canvas = undefined;
});

afterEach(() => {
	destroy();
	vi.useRealTimers();
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe("what it puts on screen", () => {
	test("stamps the page's CSP nonce on its stylesheet", () => {
		render(props({ nonce: "page-nonce" }));
		const styles: HTMLStyleElement[] = Array.from(
			document.querySelectorAll("style"),
		);
		expect(styles.length).toBeGreaterThan(0);
		for (const style of styles) {
			expect(style.getAttribute("nonce")).toBe("page-nonce");
		}
	});

	test("the piece starts at the origin the challenge named", () => {
		render(props());
		expect(piecePosition()).toEqual({ x: 20, y: 100 });
	});

	test("a new challenge moves the piece back to its new origin", () => {
		render(props());
		mouseDown(20, 100);
		mouseMove(120, 120);
		render(props({ originX: 50, originY: 60 }));
		expect(piecePosition()).toEqual({ x: 50, y: 60 });
	});

	test("re-rendering with the same origin leaves a dragged piece alone", () => {
		render(props());
		mouseDown(20, 100);
		mouseMove(120, 120);
		render(props());
		expect(piecePosition()).toEqual({ x: 120, y: 120 });
	});

	test("the first go asks the user to drag the piece", () => {
		render(props());
		expect(overlay().textContent).toContain("Drag the piece to the target");
	});

	test("a retry says so instead", () => {
		render(props({ showRetry: true }));
		expect(overlay().textContent).toContain("Not quite");
	});

	test("the piece cannot be grabbed while a solution is in flight", () => {
		render(props({ submitting: true }));
		mouseDown(20, 100);
		mouseMove(120, 120);
		mouseUp();
		expect(piecePosition()).toEqual({ x: 20, y: 100 });
		expect(onComplete).not.toHaveBeenCalled();
	});

	test("a tap cannot be started while a solution is in flight either", () => {
		render(props({ submitting: true }));
		touchStart([{ clientX: 20, clientY: 100 }]);
		touchMove([{ clientX: 120, clientY: 120 }]);
		touchEnd();
		expect(onComplete).not.toHaveBeenCalled();
	});

	test("the shake on a retry stops on its own", () => {
		vi.useFakeTimers();
		render(props({ showRetry: true }));
		vi.advanceTimersByTime(600);
		// Nothing to assert beyond survival: the timer fires into a live
		// component rather than leaking past the shake.
		expect(piecePosition()).toEqual({ x: 20, y: 100 });
	});

	test("unmounting mid-shake cancels the timer", () => {
		vi.useFakeTimers();
		render(props({ showRetry: true }));
		destroy();
		vi.advanceTimersByTime(600);
		expect(
			overlay().querySelector('[data-cy="prosopo-puzzle-piece"]'),
		).toBeNull();
	});
});

describe("the refresh control", () => {
	const refreshControl = (): HTMLElement | null =>
		overlay().querySelector<HTMLElement>(
			'[aria-label="Show a different puzzle"]',
		);

	test("is not drawn when nothing can refresh the puzzle", () => {
		render(props());
		expect(refreshControl()).toBeNull();
	});

	test("asks for a different puzzle when pressed", () => {
		const onRefresh = vi.fn<() => void>();
		render(props({ onRefresh }));
		required(refreshControl(), "the refresh control").click();
		expect(onRefresh).toHaveBeenCalledTimes(1);
		expect(onComplete).not.toHaveBeenCalled();
	});

	test("is hidden and inert while a solution is in flight", () => {
		const onRefresh = vi.fn<() => void>();
		render(props({ onRefresh, submitting: true }));
		const control = required(refreshControl(), "the refresh control");
		expect(control.parentElement?.style.visibility).toBe("hidden");
		control.click();
		expect(onRefresh).not.toHaveBeenCalled();
	});

	test("is ignored mid-drag", () => {
		const onRefresh = vi.fn<() => void>();
		render(props({ onRefresh }));
		mouseDown(20, 100);
		required(refreshControl(), "the refresh control").click();
		expect(onRefresh).not.toHaveBeenCalled();
	});

	test("stays out of what a screen reader reads for the piece", () => {
		render(props({ onRefresh: vi.fn<() => void>() }));
		expect(pieceDescription()).not.toContain("different puzzle");
	});
});

describe("the switch to an image challenge", () => {
	const switchControl = (): HTMLElement | null =>
		overlay().querySelector<HTMLElement>(
			'[aria-label="Switch to an image challenge"]',
		);

	test("is not drawn when the puzzle cannot be switched", () => {
		render(props());
		expect(switchControl()).toBeNull();
	});

	test("asks for an image challenge when pressed", () => {
		const onSwitchToImage = vi.fn<() => void>();
		render(props({ onSwitchToImage }));
		required(switchControl(), "the switch control").click();
		expect(onSwitchToImage).toHaveBeenCalledTimes(1);
		expect(onComplete).not.toHaveBeenCalled();
	});

	const switchTooltip = (): HTMLElement =>
		required(
			overlay().querySelector<HTMLElement>('[role="tooltip"]'),
			"the switch tooltip",
		);

	// Refresh always comes with the switch, and the dialog opens with focus on
	// it; without it the switch would take focus and show its tooltip.
	const withRefresh = { onRefresh: vi.fn<() => void>() };

	test("keeps its tooltip for hover until the user looks to be struggling", () => {
		render(props({ ...withRefresh, onSwitchToImage: vi.fn<() => void>() }));
		expect(switchTooltip().style.display).toBe("none");
	});

	test("shows its tooltip unprompted once the user looks to be struggling", () => {
		render(
			props({
				onSwitchToImage: vi.fn<() => void>(),
				imageSwitchHighlighted: true,
			}),
		);
		expect(switchTooltip().style.display).toBe("block");
		expect(switchTooltip().textContent).toBe("Switch to an image challenge");
	});

	test("puts the tooltip away once the user starts dragging", () => {
		render(
			props({
				...withRefresh,
				onSwitchToImage: vi.fn<() => void>(),
				imageSwitchHighlighted: true,
			}),
		);
		mouseDown(20, 100);
		expect(switchTooltip().style.display).toBe("none");
	});

	test("is hidden and inert while a solution is in flight", () => {
		const onSwitchToImage = vi.fn<() => void>();
		render(props({ onSwitchToImage, submitting: true }));
		required(switchControl(), "the switch control").click();
		expect(onSwitchToImage).not.toHaveBeenCalled();
	});

	test("is ignored mid-drag", () => {
		const onSwitchToImage = vi.fn<() => void>();
		render(props({ onSwitchToImage }));
		mouseDown(20, 100);
		required(switchControl(), "the switch control").click();
		expect(onSwitchToImage).not.toHaveBeenCalled();
	});

	test("is offered to a screen reader after a miss once highlighted", () => {
		render(
			props({
				onSwitchToImage: vi.fn<() => void>(),
				imageSwitchHighlighted: true,
				showRetry: true,
			}),
		);
		expect(document.body.querySelector("output")?.textContent).toContain(
			"You can also switch to an image challenge.",
		);
	});
});

describe("dragging with a mouse", () => {
	test("the piece follows the pointer", () => {
		render(props());
		mouseDown(20, 100);
		mouseMove(150, 90);
		expect(piecePosition()).toEqual({ x: 150, y: 90 });
	});

	test("grabbing the piece off-centre keeps the offset", () => {
		render(props());
		// Grabbed 5px right of the centre, so the centre trails the pointer by 5.
		mouseDown(25, 100);
		mouseMove(150, 100);
		expect(piecePosition()).toEqual({ x: 145, y: 100 });
	});

	test("a pointer moving before the piece is grabbed is ignored", () => {
		render(props());
		mouseMove(150, 90);
		expect(piecePosition()).toEqual({ x: 20, y: 100 });
	});

	test("the piece cannot be dragged off the left or top of the board", () => {
		render(props());
		mouseDown(20, 100);
		mouseMove(-500, -500);
		expect(piecePosition()).toEqual({ x: 0, y: 0 });
	});

	test("nor off the right or bottom", () => {
		render(props());
		mouseDown(20, 100);
		mouseMove(5000, 5000);
		expect(piecePosition()).toEqual({
			x: CONTAINER_WIDTH,
			y: CONTAINER_HEIGHT,
		});
	});

	test("letting go reports where the piece landed, with the trail", () => {
		render(props());
		mouseDown(20, 100);
		mouseMove(100, 95);
		mouseMove(200, 80);
		mouseUp();
		expect(onComplete).toHaveBeenCalledTimes(1);
		const [finalX, finalY, events] = onComplete.mock.calls[0] ?? [];
		expect(finalX).toBe(200);
		expect(finalY).toBe(80);
		expect(events?.map((event: PuzzleEvent) => [event.x, event.y])).toEqual([
			[100, 95],
			[200, 80],
		]);
	});

	// Reporting the origin here spent the challenge on a position that cannot be
	// correct, and the provider rejects the replacement fetch — so a single
	// click that never moved ended the attempt outright.
	test("a grab released without moving reports nothing", () => {
		render(props());
		mouseDown(20, 100);
		mouseUp();
		expect(onComplete).not.toHaveBeenCalled();
	});

	test("letting go without having grabbed anything reports nothing", () => {
		render(props());
		mouseUp();
		expect(onComplete).not.toHaveBeenCalled();
	});

	test("a second release after the drop is ignored", () => {
		render(props());
		mouseDown(20, 100);
		mouseMove(200, 80);
		mouseUp();
		mouseUp();
		expect(onComplete).toHaveBeenCalledTimes(1);
	});

	test("moving after the drop no longer moves the piece", () => {
		render(props());
		mouseDown(20, 100);
		mouseMove(200, 80);
		mouseUp();
		mouseMove(50, 50);
		expect(piecePosition()).toEqual({ x: 200, y: 80 });
	});

	test("a second drag starts from a clean trail", () => {
		render(props());
		mouseDown(20, 100);
		mouseMove(100, 95);
		mouseUp();
		mouseDown(100, 95);
		mouseMove(200, 80);
		mouseUp();
		const events = onComplete.mock.calls[1]?.[2];
		expect(events?.map((event: PuzzleEvent) => [event.x, event.y])).toEqual([
			[200, 80],
		]);
	});

	test("the trail is timestamped in order", () => {
		render(props());
		mouseDown(20, 100);
		mouseMove(100, 95);
		mouseMove(200, 80);
		mouseUp();
		const events = onComplete.mock.calls[0]?.[2] ?? [];
		expect(events).toHaveLength(2);
		expect(events[1]?.t).toBeGreaterThanOrEqual(events[0]?.t ?? 0);
	});

	test("the trail is timestamped in epoch milliseconds", () => {
		vi.useFakeTimers();
		vi.setSystemTime(1_765_700_000_000);
		render(props());
		mouseDown(20, 100);
		vi.advanceTimersByTime(40);
		mouseMove(100, 95);
		mouseUp();
		const events = onComplete.mock.calls[0]?.[2] ?? [];
		expect(events.map((event: PuzzleEvent) => event.t)).toEqual([
			1_765_700_000_040,
		]);
	});

	test("the trail handed over is a copy, safe from the next drag", () => {
		render(props());
		mouseDown(20, 100);
		mouseMove(200, 80);
		mouseUp();
		const events = onComplete.mock.calls[0]?.[2] ?? [];
		mouseDown(200, 80);
		mouseMove(10, 10);
		expect(events).toHaveLength(1);
	});
});

describe("dragging with a finger", () => {
	test("the piece follows the touch", () => {
		render(props());
		touchStart([{ clientX: 20, clientY: 100 }]);
		touchMove([{ clientX: 150, clientY: 90 }]);
		expect(piecePosition()).toEqual({ x: 150, y: 90 });
	});

	test("lifting the finger reports the drop", () => {
		render(props());
		touchStart([{ clientX: 20, clientY: 100 }]);
		touchMove([{ clientX: 200, clientY: 80 }]);
		touchEnd();
		expect(onComplete).toHaveBeenCalledWith(200, 80, [
			expect.objectContaining({ x: 200, y: 80 }),
		]);
	});

	test("a touchstart carrying no touches does not start a drag", () => {
		render(props());
		touchStart([]);
		touchMove([{ clientX: 150, clientY: 90 }]);
		touchEnd();
		expect(piecePosition()).toEqual({ x: 20, y: 100 });
		expect(onComplete).not.toHaveBeenCalled();
	});

	// The panel opens centred, under the finger that just pressed the checkbox,
	// so tapping the piece instead of dragging it is the easy mistake to make on
	// a phone. It used to submit the untouched origin, which fails, and the
	// widget then reset — indistinguishable to the user from the challenge
	// never having worked.
	test("tapping the piece without dragging reports nothing", () => {
		render(props());
		touchStart([{ clientX: 20, clientY: 100 }]);
		touchEnd();
		expect(onComplete).not.toHaveBeenCalled();
		expect(piecePosition()).toEqual({ x: 20, y: 100 });
	});

	test("a touchmove carrying no touches is ignored mid-drag", () => {
		render(props());
		touchStart([{ clientX: 20, clientY: 100 }]);
		touchMove([]);
		expect(piecePosition()).toEqual({ x: 20, y: 100 });
	});

	test("a finger drag is clamped to the board like a mouse drag", () => {
		render(props());
		touchStart([{ clientX: 20, clientY: 100 }]);
		touchMove([{ clientX: 9999, clientY: -9999 }]);
		expect(piecePosition()).toEqual({ x: CONTAINER_WIDTH, y: 0 });
	});
});

describe("the board behind the piece", () => {
	test("follows a mouse drag", () => {
		render(props());
		mouseDown(20, 100);
		mouseMove(220, 100);
		expect(backgroundLayer().style.transform).toBe(
			"translate(-16.00px, 0.00px) scale(1.030)",
		);
	});

	test("follows arrow-key moves too", () => {
		render(props());
		keyDown("ArrowRight");
		keyDown("ArrowDown");
		expect(backgroundLayer().style.transform).toBe(
			"translate(-0.80px, -0.80px) scale(1.030)",
		);
	});

	test("settles back once a keyboard answer is submitted", () => {
		render(props());
		keyDown("ArrowRight");
		keyDown("Enter");
		expect(backgroundLayer().style.transform).toBe(
			"translate(0.00px, 0.00px) scale(1.000)",
		);
	});

	test("settles back when a new challenge resets a keyboard run", () => {
		render(props());
		keyDown("ArrowRight");
		render(props({ originX: 40 }));
		expect(backgroundLayer().style.transform).toBe(
			"translate(0.00px, 0.00px) scale(1.000)",
		);
	});
});

describe("driving it from the keyboard", () => {
	test("the piece takes focus as soon as the puzzle opens", () => {
		render(props());
		expect(document.activeElement).toBe(piece());
	});

	test("an arrow key walks the piece a step across the board", () => {
		render(props());
		keyDown("ArrowRight");
		expect(piecePosition()).toEqual({ x: 30, y: 100 });
	});

	test("holding shift walks it a finer step", () => {
		render(props());
		keyDown("ArrowRight", { shiftKey: true });
		expect(piecePosition()).toEqual({ x: 22, y: 100 });
	});

	test("all four arrows move the piece the way they point", () => {
		render(props());
		keyDown("ArrowRight");
		keyDown("ArrowDown");
		keyDown("ArrowLeft");
		keyDown("ArrowUp");
		expect(piecePosition()).toEqual({ x: 20, y: 100 });
	});

	test("the board's edge stops the piece just as a drag does", () => {
		render(props());
		for (let press = 0; press < 5; press++) keyDown("ArrowLeft");
		expect(piecePosition()).toEqual({ x: 0, y: 100 });
	});

	test("home puts the piece back where it started", () => {
		render(props());
		keyDown("ArrowRight");
		keyDown("ArrowDown");
		keyDown("Home");
		expect(piecePosition()).toEqual({ x: 20, y: 100 });
	});

	test("enter hands over where the piece is, with the trail", () => {
		render(props());
		keyDown("ArrowRight");
		keyDown("ArrowRight");
		keyDown("Enter");
		expect(onComplete).toHaveBeenCalledTimes(1);
		const [finalX, finalY, events] = onComplete.mock.calls[0] ?? [];
		expect(finalX).toBe(40);
		expect(finalY).toBe(100);
		expect(events?.map((event) => [event.x, event.y])).toEqual([
			[30, 100],
			[40, 100],
		]);
	});

	test("space submits too", () => {
		render(props());
		keyDown("ArrowRight");
		keyDown(" ");
		expect(onComplete).toHaveBeenCalledWith(30, 100, [
			expect.objectContaining({ x: 30, y: 100 }),
		]);
	});

	test("a second keyboard go starts from a clean trail", () => {
		render(props());
		keyDown("ArrowRight");
		keyDown("Enter");
		keyDown("ArrowDown");
		keyDown("Enter");
		const events = onComplete.mock.calls[1]?.[2];
		expect(events?.map((event) => [event.x, event.y])).toEqual([[30, 110]]);
	});

	test("a key press no user made is ignored", () => {
		allowSyntheticEvents(false);
		render(props());
		keyDown("ArrowRight");
		keyDown("Enter");
		expect(piecePosition()).toEqual({ x: 20, y: 100 });
		expect(onComplete).not.toHaveBeenCalled();
	});

	test("keys that mean nothing here are left to the page", () => {
		render(props());
		keyDown("a");
		expect(piecePosition()).toEqual({ x: 20, y: 100 });
		expect(onComplete).not.toHaveBeenCalled();
	});

	test("the piece cannot be moved or submitted while a solution is in flight", () => {
		render(props({ submitting: true }));
		keyDown("ArrowRight");
		keyDown("Enter");
		expect(piecePosition()).toEqual({ x: 20, y: 100 });
		expect(onComplete).not.toHaveBeenCalled();
	});

	test("nor can it be tabbed to while a solution is in flight", () => {
		render(props({ submitting: true }));
		expect(piece().tabIndex).toBe(-1);
	});

	test("tab cannot leave the dialog for the page behind it", () => {
		render(props());
		document.dispatchEvent(
			new KeyboardEvent("keydown", { key: "Tab", bubbles: true }),
		);
		expect(document.activeElement).toBe(piece());
	});

	test("closing hands focus back to whatever opened the puzzle", () => {
		const opener = document.createElement("button");
		document.body.appendChild(opener);
		opener.focus();

		render(props());
		expect(document.activeElement).toBe(piece());

		destroy();
		expect(document.activeElement).toBe(opener);

		opener.remove();
	});
});

describe("what it says to a screen reader", () => {
	test("the panel announces itself as a named dialog", () => {
		render(props());
		expect(dialog().getAttribute("aria-label")).toBe("Puzzle challenge");
		expect(dialog().getAttribute("aria-modal")).toBe("true");
	});

	test("the piece carries a name and says it can be dragged", () => {
		render(props());
		expect(piece().getAttribute("aria-label")).toBe("Puzzle piece");
		expect(piece().getAttribute("aria-roledescription")).toBe(
			"draggable puzzle piece",
		);
	});

	test("the piece is described by the instruction and the key help", () => {
		render(props());
		expect(pieceDescription()).toContain("Drag the piece to the target");
		expect(pieceDescription()).toContain("arrow keys");
		expect(pieceDescription()).toContain("Escape");
	});

	test("taking focus reports where the piece is, in proportions", () => {
		render(props());
		expect(liveRegion().textContent).toBe("7 percent across, 50 percent down");
	});

	test("a move is reported once the keys stop, not on every press", () => {
		vi.useFakeTimers();
		render(props());
		keyDown("ArrowRight");
		keyDown("ArrowRight");
		expect(liveRegion().textContent).toBe("7 percent across, 50 percent down");
		vi.advanceTimersByTime(500);
		expect(liveRegion().textContent).toBe("13 percent across, 50 percent down");
	});

	test("a solution in flight is announced", () => {
		render(props({ submitting: true }));
		expect(liveRegion().textContent).toBe("Checking your answer");
	});

	test("a retry says the puzzle has been replaced", () => {
		render(props({ showRetry: true }));
		expect(liveRegion().textContent).toContain("A new puzzle has loaded");
	});

	test("the background tiles are left out of the reading order", () => {
		render(props());
		const images = Array.from(overlay().querySelectorAll("img"));
		expect(images.length).toBeGreaterThan(0);
		expect(images.every((image) => image.getAttribute("alt") === "")).toBe(
			true,
		);
	});
});

describe("after it goes away", () => {
	test("its document listeners go with it", () => {
		render(props());
		mouseDown(20, 100);
		destroy();
		mouseMove(150, 90);
		mouseUp();
		expect(onComplete).not.toHaveBeenCalled();
	});
});

describe("the audio alternative", () => {
	const onRequestAudio = vi.fn<() => void>();
	const offer = { onRequestAudio, label: "Use audio instead" };

	const audioControl = (): HTMLElement | null =>
		overlay().querySelector<HTMLElement>(
			'[data-cy="prosopo-audio-alternative"]',
		);

	const board = (): HTMLElement => required(piece().parentElement, "the board");

	test("is absent when the site has not offered it", () => {
		render(props());
		expect(audioControl()).toBeNull();
		expect(board().style.borderRadius).toBe("0 0 20px 20px");
	});

	test("sits below the board, which squares off its corners for it", () => {
		render(props({ audioAlternative: offer }));
		const control = required(audioControl(), "the audio alternative");
		expect(control.textContent).toBe("Use audio instead");
		expect(
			board().compareDocumentPosition(control) &
				Node.DOCUMENT_POSITION_FOLLOWING,
		).toBeTruthy();
		expect(board().style.borderRadius).toBe("0");
	});

	test("asks for audio without submitting the puzzle", () => {
		render(props({ audioAlternative: offer }));
		required(audioControl(), "the audio alternative").click();
		expect(onRequestAudio).toHaveBeenCalledTimes(1);
		expect(onComplete).not.toHaveBeenCalled();
	});

	test("goes away when a later render withdraws the offer", () => {
		render(props({ audioAlternative: offer }));
		render(props());
		expect(audioControl()).toBeNull();
		expect(board().style.borderRadius).toBe("0 0 20px 20px");
	});

	test("is removed with the canvas", () => {
		render(props({ audioAlternative: offer }));
		destroy();
		expect(audioControl()).toBeNull();
	});
});

describe("what it marks in the page's input batch", () => {
	let markChallenge: Mock<(mark: ChallengeMarkInput) => void>;

	beforeEach(() => {
		markChallenge = vi.fn<(mark: ChallengeMarkInput) => void>();
	});

	const marked = (): ChallengeMarkInput[] =>
		markChallenge.mock.calls.map(([mark]) => mark);

	test("marks the board open as the puzzle appears", () => {
		render(props({ challengeId: "c1", markChallenge }));
		expect(marked()).toEqual([
			{
				e: "open",
				cid: "c1",
				ck: "puzzle",
				rect: { x: 0, y: 0, w: 0, h: 0 },
				board: [CONTAINER_WIDTH, CONTAINER_HEIGHT],
			},
		]);
	});

	test("marks where a drag took hold of the piece and where it let go", () => {
		render(props({ challengeId: "c1", markChallenge }));
		mouseDown(30, 110);
		mouseMove(110, 60);
		mouseUp();
		expect(marked().slice(1)).toEqual([
			{
				e: "grab",
				cid: "c1",
				rect: { x: 0, y: 0, w: 0, h: 0 },
				piece: [20, 100],
				offset: [10, 10],
			},
			{ e: "release", cid: "c1", piece: [100, 50] },
		]);
	});

	test("marks each key press with where it moved the piece", () => {
		render(props({ challengeId: "c1", markChallenge }));
		keyDown("ArrowRight");
		keyDown("ArrowDown");
		expect(marked().slice(1)).toEqual([
			{ e: "step", cid: "c1", piece: [30, 100] },
			{ e: "step", cid: "c1", piece: [30, 110] },
		]);
	});

	test("marks a replacement puzzle open again", () => {
		render(props({ challengeId: "c1", markChallenge }));
		render(props({ challengeId: "c2", markChallenge, originX: 40 }));
		expect(
			marked()
				.filter((mark) => "open" === mark.e)
				.map((mark) => mark.cid),
		).toEqual(["c1", "c2"]);
	});

	test("marks nothing when it does not know the challenge", () => {
		render(props({ markChallenge }));
		keyDown("ArrowRight");
		expect(markChallenge).not.toHaveBeenCalled();
	});

	test("a recorder that fails does not stop the answer going in", () => {
		markChallenge.mockImplementation(() => {
			throw new Error("recorder broke");
		});
		render(props({ challengeId: "c1", markChallenge }));
		mouseDown(30, 110);
		mouseMove(110, 60);
		mouseUp();
		expect(onComplete).toHaveBeenCalledWith(100, 50, expect.any(Array));
	});
});
