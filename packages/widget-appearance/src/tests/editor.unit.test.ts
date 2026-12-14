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
// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import {
	type AppearanceEditor,
	type AppearanceEditorOptions,
	mountAppearanceEditor,
} from "../editor.js";
import { type WidgetAppearanceForm, emptyAppearanceForm } from "../form.js";

const mounted: AppearanceEditor[] = [];

const mount = (options: Partial<AppearanceEditorOptions> = {}): HTMLElement => {
	const container = document.createElement("div");
	document.body.append(container);
	mounted.push(
		mountAppearanceEditor(container, { siteKey: "5SiteKey", ...options }),
	);
	return container;
};

const byLabel = (container: HTMLElement, label: string): HTMLInputElement => {
	const input = container.querySelector<HTMLInputElement>(
		`input[aria-label="${label}"]`,
	);
	if (!input) throw new Error(`no input labelled ${label}`);
	return input;
};

const button = (container: HTMLElement, text: string): HTMLButtonElement => {
	const found = [...container.querySelectorAll("button")].find(
		(candidate) => candidate.textContent === text,
	);
	if (!found) throw new Error(`no button ${text}`);
	return found;
};

const type = (input: HTMLInputElement, value: string): void => {
	input.value = value;
	input.dispatchEvent(new Event("input"));
};

const snippet = (container: HTMLElement): string =>
	container.querySelector('[data-testid="widget-appearance-snippet"]')
		?.textContent ?? "";

const preview = (container: HTMLElement, state: string): Element | null =>
	container.querySelector(`[data-testid="widget-preview-${state}"]`);

const previewStyles = (container: HTMLElement): string =>
	[...(preview(container, "unticked")?.querySelectorAll("style") ?? [])]
		.map((style) => style.textContent ?? "")
		.join("\n");

afterEach(() => {
	for (const editor of mounted.splice(0)) {
		editor.destroy();
	}
	document.body.innerHTML = "";
});

describe("mountAppearanceEditor", () => {
	it("draws the real widget, unticked and ticked", () => {
		const container = mount();
		const boxIn = (state: string): HTMLInputElement | null | undefined =>
			preview(container, state)
				?.querySelector(".prosopo-checkbox")
				?.shadowRoot?.querySelector("input");

		expect(
			preview(container, "unticked")?.querySelector("prosopo-procaptcha"),
		).not.toBeNull();
		expect(boxIn("unticked")?.checked).toBe(false);
		expect(boxIn("ticked")?.checked).toBe(true);
	});

	it("restyles the preview and the code as a colour is typed", () => {
		const container = mount();

		type(byLabel(container, "Widget background colour"), "#123456");

		expect(previewStyles(container)).toContain("#123456");
		expect(snippet(container)).toContain('data-palette-surface="#123456"');
	});

	it("flags a colour the widget would ignore and leaves it out of the code", () => {
		const container = mount();
		const input = byLabel(container, "Primary colour");

		type(input, "purple");

		expect(input.getAttribute("aria-invalid")).toBe("true");
		expect(snippet(container)).not.toContain("data-palette-primary");
	});

	it("flags a font the widget would refuse", () => {
		const container = mount();
		const font = container.querySelector<HTMLInputElement>(
			'input[placeholder="Default system font"]',
		);
		if (!font) throw new Error("no font input");

		type(font, "x;}body{display:none");

		expect(font.getAttribute("aria-invalid")).toBe("true");
		expect(snippet(container)).not.toContain("data-font");
	});

	it("switches between HTML and JavaScript code", () => {
		const container = mount();
		button(container, "Square").click();

		expect(snippet(container)).toContain('data-shape="square"');
		button(container, "JavaScript").click();
		expect(snippet(container)).toContain('shape: "square"');
	});

	it("tells the host page about every edit", () => {
		const onChange = vi.fn<(form: WidgetAppearanceForm) => void>();
		const container = mount({ onChange });

		button(container, "Dark").click();

		expect(onChange).toHaveBeenLastCalledWith(
			expect.objectContaining({ theme: "dark" }),
		);
	});

	it("shows a value it is given, without reporting it as an edit", () => {
		const onChange = vi.fn<(form: WidgetAppearanceForm) => void>();
		const container = document.createElement("div");
		document.body.append(container);
		const editor = mountAppearanceEditor(container, {
			siteKey: "5SiteKey",
			onChange,
		});
		mounted.push(editor);

		editor.setValue({
			...emptyAppearanceForm(),
			shape: "square",
			palette: { ...emptyAppearanceForm().palette, primary: "#0a7d3b" },
		});

		expect(byLabel(container, "Primary colour").value).toBe("#0a7d3b");
		expect(button(container, "Square").getAttribute("aria-pressed")).toBe(
			"true",
		);
		expect(onChange).not.toHaveBeenCalled();
	});

	it("resets every choice", () => {
		const onChange = vi.fn<(form: WidgetAppearanceForm) => void>();
		const container = mount({ onChange });
		button(container, "Dark").click();
		button(container, "Reset").click();

		expect(snippet(container)).toContain('data-theme="light"');
		expect(onChange).toHaveBeenLastCalledWith(emptyAppearanceForm());
	});

	it("offers the docs' looks as starting points, default first", () => {
		const container = mount();
		const presets = [
			...container.querySelectorAll<HTMLButtonElement>(".pa-preset"),
		];

		expect(presets.map((preset) => preset.textContent)).toEqual([
			"Default",
			"Green and square",
			"Dark with orange",
			"Pink",
			"Dark navy",
		]);
		expect(button(container, "Default").getAttribute("aria-pressed")).toBe(
			"true",
		);
	});

	it("applies a preset's whole look and marks it chosen", () => {
		const onChange = vi.fn<(form: WidgetAppearanceForm) => void>();
		const container = mount({ onChange });

		button(container, "Dark with orange").click();

		expect(byLabel(container, "Primary colour").value).toBe("#f97316");
		expect(snippet(container)).toContain('data-theme="dark"');
		expect(snippet(container)).toContain('data-font="Georgia, serif"');
		expect(
			button(container, "Dark with orange").getAttribute("aria-pressed"),
		).toBe("true");
		expect(button(container, "Default").getAttribute("aria-pressed")).toBe(
			"false",
		);
		expect(onChange).toHaveBeenLastCalledWith(
			expect.objectContaining({ theme: "dark", font: "Georgia, serif" }),
		);
	});

	it("unmarks the preset once the look is changed on top of it", () => {
		const container = mount();
		button(container, "Pink").click();

		button(container, "Square").click();

		expect(button(container, "Pink").getAttribute("aria-pressed")).toBe(
			"false",
		);
	});

	it("leaves nothing behind when destroyed", () => {
		const container = document.createElement("div");
		mountAppearanceEditor(container, { siteKey: "5SiteKey" }).destroy();

		expect(container.childElementCount).toBe(0);
	});
});
