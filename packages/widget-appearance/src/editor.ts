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

import {
	type CheckboxProps,
	type Component,
	injectStyle,
	mountCheckbox,
} from "@prosopo/procaptcha-common";
import type { ProcaptchaPalette, ProcaptchaShape } from "@prosopo/types";
import {
	type Theme,
	createTheme,
	createWidgetSkeleton,
} from "@prosopo/widget-skeleton";
import {
	APPEARANCE_PRESETS,
	PALETTE_FIELDS,
	type WidgetAppearanceForm,
	type WidgetMode,
	appearanceOf,
	appearanceToForm,
	emptyAppearanceForm,
	htmlSnippet,
	isColourValid,
	isFontValid,
	isPreset,
	jsSnippet,
} from "./form.js";
import { EDITOR_CSS } from "./style.js";

export interface AppearanceEditorOptions {
	siteKey: string;
	value?: WidgetAppearanceForm;
	/** Called after every edit the user makes, not after `setValue`. */
	onChange?: (form: WidgetAppearanceForm) => void;
	/** The CSP nonce for the editor's and the preview's stylesheets. */
	nonce?: string;
}

export interface AppearanceEditor {
	setValue(form: WidgetAppearanceForm): void;
	destroy(): void;
}

type SnippetKind = "html" | "js";

interface Preview {
	host: HTMLDivElement;
	checked: boolean;
	drawn: Theme | null;
}

const defaultColour = (theme: Theme, key: keyof ProcaptchaPalette): string =>
	({
		primary: theme.palette.primary.main,
		surface: theme.palette.surface,
		background: theme.palette.background.default,
		text: theme.palette.onSurface,
		textSecondary: theme.palette.onSurfaceVariant,
		border: theme.palette.border,
		error: theme.palette.error.main,
	})[key];

// `<input type="color">` only takes six-digit lowercase hex.
const swatchValue = (value: string, fallback: string): string => {
	const hex =
		isColourValid(value) && "" !== value.trim() ? value.trim() : fallback;
	const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(hex);
	return (
		short
			? `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`
			: hex
	).toLowerCase();
};

const element = <K extends keyof HTMLElementTagNameMap>(
	tag: K,
	className: string,
	text?: string,
): HTMLElementTagNameMap[K] => {
	const node = document.createElement(tag);
	node.className = className;
	if (undefined !== text) {
		node.textContent = text;
	}
	return node;
};

interface Choice<T extends string> {
	root: HTMLFieldSetElement;
	update: (value: T) => void;
}

const choice = <T extends string>(
	legend: string,
	options: readonly { value: T; label: string }[],
	onPick: (value: T) => void,
): Choice<T> => {
	const root = element("fieldset", "pa-field");
	root.append(element("legend", "pa-label", legend));
	const group = element("div", "pa-segmented");
	const buttons = options.map(({ value, label }) => {
		const button = element("button", "pa-segment", label);
		button.type = "button";
		button.addEventListener("click", () => onPick(value));
		group.append(button);
		return { value, button };
	});
	root.append(group);
	return {
		root,
		update: (current) => {
			for (const { value, button } of buttons) {
				button.setAttribute("aria-pressed", String(value === current));
			}
		},
	};
};

const setIfChanged = (input: HTMLInputElement, value: string): void => {
	if (input.value !== value) {
		input.value = value;
	}
};

/**
 * The appearance editor the portal and the docs share: theme, colours, corners
 * and font, a preview drawn with the widget's own skeleton and checkbox, and
 * the embed code for the chosen look.
 */
export const mountAppearanceEditor = (
	container: HTMLElement,
	options: AppearanceEditorOptions,
): AppearanceEditor => {
	let form = options.value ?? emptyAppearanceForm();
	let snippetKind: SnippetKind = "html";

	const edit = (next: WidgetAppearanceForm): void => {
		form = next;
		render();
		options.onChange?.(form);
	};

	const root = element("div", "pa-editor");
	const removeStyle = injectStyle(
		root,
		"prosopo-appearance-editor",
		EDITOR_CSS,
		options.nonce,
	);
	const controls = element("div", "pa-controls");
	const output = element("div", "pa-output");

	const reset = element("button", "pa-reset", "Reset");
	reset.type = "button";
	reset.addEventListener("click", () => edit(emptyAppearanceForm()));
	const toolbar = element("div", "pa-toolbar");
	toolbar.append(reset);

	const presetField = element("fieldset", "pa-field");
	presetField.append(element("legend", "pa-label", "Start from"));
	const presetList = element("div", "pa-presets");
	const presetButtons = APPEARANCE_PRESETS.map((preset) => {
		const button = element("button", "pa-preset");
		button.type = "button";
		const presetTheme = createTheme(preset.appearance.theme, preset.appearance);
		const swatch = element("span", "pa-preset-swatch");
		swatch.style.background = presetTheme.palette.surface;
		swatch.style.borderColor = presetTheme.palette.border;
		const dot = element("span", "pa-preset-dot");
		dot.style.background = presetTheme.palette.primary.main;
		swatch.append(dot);
		button.append(swatch, element("span", "", preset.name));
		button.addEventListener("click", () =>
			edit(appearanceToForm(preset.appearance)),
		);
		presetList.append(button);
		return { preset, button };
	});
	presetField.append(presetList);

	const theme = choice<WidgetMode>(
		"Theme",
		[
			{ value: "light", label: "Light" },
			{ value: "dark", label: "Dark" },
		],
		(value) => edit({ ...form, theme: value }),
	);
	const corners = choice<ProcaptchaShape>(
		"Corners",
		[
			{ value: "rounded", label: "Rounded" },
			{ value: "square", label: "Square" },
		],
		(value) => edit({ ...form, shape: value }),
	);

	const fontField = element("label", "pa-field");
	fontField.append(element("span", "pa-label", "Font"));
	const fontInput = element("input", "pa-input");
	fontInput.type = "text";
	fontInput.placeholder = "Default system font";
	fontInput.addEventListener("input", () =>
		edit({ ...form, font: fontInput.value }),
	);
	const fontError = element(
		"span",
		"pa-error",
		"Use font names only: letters, numbers, spaces, commas, quotes and hyphens.",
	);
	fontField.append(fontInput, fontError);

	const colours = element("div", "pa-colours");
	const colourRows = PALETTE_FIELDS.map(({ key, label, description }) => {
		const row = element("div", "pa-colour");
		const swatch = element("input", "pa-swatch");
		swatch.type = "color";
		swatch.setAttribute("aria-label", `${label} colour picker`);
		const text = element("div", "pa-colour-text");
		text.append(
			element("div", "pa-colour-name", label),
			element("div", "pa-hint", description),
		);
		const hex = element("input", "pa-input pa-hex");
		hex.type = "text";
		hex.setAttribute("aria-label", `${label} colour`);
		const setColour = (value: string): void =>
			edit({ ...form, palette: { ...form.palette, [key]: value } });
		swatch.addEventListener("input", () => setColour(swatch.value));
		hex.addEventListener("input", () => setColour(hex.value));
		row.append(swatch, text, hex);
		colours.append(row);
		return { key, swatch, hex };
	});

	controls.append(
		toolbar,
		presetField,
		theme.root,
		corners.root,
		fontField,
		colours,
	);

	const stage = element("div", "pa-stage");
	const previews = [false, true].map((checked): Preview => {
		const host = element("div", "pa-preview");
		host.setAttribute("aria-hidden", "true");
		host.dataset.testid = `widget-preview-${checked ? "ticked" : "unticked"}`;
		stage.append(host);
		return { host, checked, drawn: null };
	});
	let checkboxes: Component<CheckboxProps>[] = [];

	const codeIntro = element(
		"p",
		"pa-hint",
		"The same look in your page's code:",
	);
	const codeBar = element("div", "pa-code-bar");
	const tabs = element("div", "pa-segmented");
	const tabButtons = (["html", "js"] as const).map((kind) => {
		const button = element(
			"button",
			"pa-segment",
			"html" === kind ? "HTML" : "JavaScript",
		);
		button.type = "button";
		button.addEventListener("click", () => {
			snippetKind = kind;
			render();
		});
		tabs.append(button);
		return { kind, button };
	});
	const copy = element("button", "pa-copy", "Copy code");
	copy.type = "button";
	let copiedTimer: ReturnType<typeof setTimeout> | undefined;
	copy.addEventListener("click", () => {
		void navigator.clipboard?.writeText(code.textContent ?? "").then(() => {
			copy.textContent = "Copied";
			clearTimeout(copiedTimer);
			copiedTimer = setTimeout(() => {
				copy.textContent = "Copy code";
			}, 2000);
		});
	});
	codeBar.append(tabs, copy);
	const pre = element("pre", "pa-code");
	pre.dataset.testid = "widget-appearance-snippet";
	const code = element("code", "");
	pre.append(code);

	output.append(stage, codeIntro, codeBar, pre);
	root.append(controls, output);
	container.append(root);

	const drawPreviews = (widgetTheme: Theme): void => {
		for (const checkbox of checkboxes) {
			checkbox.destroy();
		}
		checkboxes = previews.map((preview) => {
			const { widgetInteractiveArea } = createWidgetSkeleton(
				preview.host,
				widgetTheme,
				"prosopo-procaptcha",
				undefined,
				undefined,
				options.nonce,
			);
			widgetInteractiveArea.replaceChildren();
			preview.drawn = widgetTheme;
			return mountCheckbox(widgetInteractiveArea, {
				theme: widgetTheme,
				checked: preview.checked,
				onChange: () => undefined,
				labelText: "I am human",
				loading: false,
			});
		});
	};

	function render(): void {
		const appearance = appearanceOf(form);
		const baseTheme = createTheme(form.theme);
		const widgetTheme = createTheme(form.theme, appearance);

		for (const { preset, button } of presetButtons) {
			button.setAttribute("aria-pressed", String(isPreset(form, preset)));
		}
		theme.update(form.theme);
		corners.update(form.shape);

		setIfChanged(fontInput, form.font);
		const fontValid = isFontValid(form.font);
		fontInput.setAttribute("aria-invalid", String(!fontValid));
		fontError.hidden = fontValid;

		for (const { key, swatch, hex } of colourRows) {
			const value = form.palette[key];
			const fallback = defaultColour(baseTheme, key);
			setIfChanged(swatch, swatchValue(value, fallback));
			setIfChanged(hex, value);
			hex.placeholder = fallback.toLowerCase();
			hex.setAttribute("aria-invalid", String(!isColourValid(value)));
		}

		stage.dataset.mode = form.theme;
		if (previews.some((preview) => preview.drawn !== widgetTheme)) {
			drawPreviews(widgetTheme);
		}

		for (const { kind, button } of tabButtons) {
			button.setAttribute("aria-pressed", String(kind === snippetKind));
		}
		code.textContent =
			"html" === snippetKind
				? htmlSnippet(options.siteKey, form)
				: jsSnippet(options.siteKey, form);
	}

	render();

	return {
		setValue: (next) => {
			form = next;
			render();
		},
		destroy: () => {
			clearTimeout(copiedTimer);
			for (const checkbox of checkboxes) {
				checkbox.destroy();
			}
			removeStyle();
			root.remove();
		},
	};
};
