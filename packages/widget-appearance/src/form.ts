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
	type ISiteAppearance,
	PALETTE_DATA_ATTRIBUTES,
	type ProcaptchaAppearance,
	type ProcaptchaPalette,
	type ProcaptchaShape,
} from "@prosopo/types";
import { isHexColour, isSafeFontFamily } from "@prosopo/widget-skeleton";

export type WidgetMode = "light" | "dark";

export interface WidgetAppearanceForm {
	theme: WidgetMode;
	shape: ProcaptchaShape;
	font: string;
	palette: Required<Record<keyof ProcaptchaPalette, string>>;
}

export const PALETTE_FIELDS: readonly {
	key: keyof ProcaptchaPalette;
	label: string;
	description: string;
}[] = [
	{
		key: "primary",
		label: "Primary",
		description: "Ticked checkbox, buttons, focus rings, selected images",
	},
	{
		key: "surface",
		label: "Widget background",
		description: "The widget and challenge panels",
	},
	{
		key: "background",
		label: "Dialog background",
		description: "The challenge dialog",
	},
	{ key: "text", label: "Text", description: "Labels and headings" },
	{
		key: "textSecondary",
		label: "Secondary text",
		description: "Hints under the challenge prompt",
	},
	{
		key: "border",
		label: "Border",
		description: "Widget outline and image tiles",
	},
	{ key: "error", label: "Error", description: "Error messages" },
];

export const emptyAppearanceForm = (): WidgetAppearanceForm => ({
	theme: "light",
	shape: "rounded",
	font: "",
	palette: {
		primary: "",
		surface: "",
		background: "",
		text: "",
		textSecondary: "",
		border: "",
		error: "",
	},
});

export const isColourValid = (value: string): boolean =>
	"" === value.trim() || isHexColour(value.trim());

export const isFontValid = (value: string): boolean =>
	"" === value.trim() || isSafeFontFamily(value);

// Only what the site actually changed, and only values the widget will accept:
// a snippet carrying a value the widget ignores would be a silent no-op.
export const appearanceOf = (
	form: WidgetAppearanceForm,
): ProcaptchaAppearance => {
	const palette: ProcaptchaPalette = {};
	for (const { key } of PALETTE_FIELDS) {
		const colour = form.palette[key].trim();
		if ("" !== colour && isHexColour(colour)) {
			palette[key] = colour;
		}
	}
	const font = form.font.trim();
	return {
		...(Object.keys(palette).length > 0 && { palette }),
		...("square" === form.shape && { shape: form.shape }),
		...("" !== font && isSafeFontFamily(font) && { font }),
	};
};

export const appearanceToForm = (
	appearance: ISiteAppearance | undefined,
): WidgetAppearanceForm => {
	const form = emptyAppearanceForm();
	return {
		theme: appearance?.theme ?? form.theme,
		shape: appearance?.shape ?? form.shape,
		font: appearance?.font ?? form.font,
		palette: { ...form.palette, ...appearance?.palette },
	};
};

// What the site's settings store, and the widget reads from the site's file.
// Light is the widget's default, so only dark is worth saving.
export const siteAppearanceOf = (
	form: WidgetAppearanceForm,
): ISiteAppearance => ({
	...("dark" === form.theme && { theme: form.theme }),
	...appearanceOf(form),
});

export interface AppearancePreset {
	name: string;
	appearance: ISiteAppearance;
}

// The looks the docs show as examples, offered as starting points.
export const APPEARANCE_PRESETS: readonly AppearancePreset[] = [
	{ name: "Default", appearance: {} },
	{
		name: "Green and square",
		appearance: { shape: "square", palette: { primary: "#0a7d3b" } },
	},
	{
		name: "Dark with orange",
		appearance: {
			theme: "dark",
			font: "Georgia, serif",
			palette: { primary: "#f97316" },
		},
	},
	{
		name: "Pink",
		appearance: {
			palette: {
				primary: "#e11d48",
				surface: "#ffe4e6",
				border: "#fda4af",
				text: "#4c0519",
			},
		},
	},
	{
		name: "Dark navy",
		appearance: {
			palette: {
				primary: "#60a5fa",
				surface: "#111827",
				text: "#f9fafb",
				border: "#374151",
			},
		},
	},
];

/** Whether the form is exactly this preset, with nothing changed on top. */
export const isPreset = (
	form: WidgetAppearanceForm,
	preset: AppearancePreset,
): boolean =>
	JSON.stringify(siteAppearanceOf(form)) ===
	JSON.stringify(siteAppearanceOf(appearanceToForm(preset.appearance)));

const escapeAttribute = (value: string): string =>
	value.replace(/&/g, "&amp;").replace(/"/g, "&quot;");

export const htmlSnippet = (
	siteKey: string,
	form: WidgetAppearanceForm,
): string => {
	const appearance = appearanceOf(form);
	const attributes: [string, string][] = [
		["data-sitekey", siteKey],
		["data-theme", form.theme],
		...PALETTE_FIELDS.flatMap(({ key }): [string, string][] => {
			const colour = appearance.palette?.[key];
			return colour ? [[PALETTE_DATA_ATTRIBUTES[key], colour]] : [];
		}),
		...(appearance.shape
			? [["data-shape", appearance.shape] as [string, string]]
			: []),
		...(appearance.font
			? [["data-font", appearance.font] as [string, string]]
			: []),
	];
	const lines = attributes.map(
		([name, value]) => `     ${name}="${escapeAttribute(value)}"`,
	);
	return `<div class="procaptcha"\n${lines.join("\n")}>\n</div>`;
};

export const jsSnippet = (
	siteKey: string,
	form: WidgetAppearanceForm,
): string => {
	const appearance = appearanceOf(form);
	const lines = [
		`  siteKey: ${JSON.stringify(siteKey)},`,
		`  theme: ${JSON.stringify(form.theme)},`,
	];
	if (appearance.palette) {
		lines.push("  palette: {");
		for (const [key, colour] of Object.entries(appearance.palette)) {
			lines.push(`    ${key}: ${JSON.stringify(colour)},`);
		}
		lines.push("  },");
	}
	if (appearance.shape) {
		lines.push(`  shape: ${JSON.stringify(appearance.shape)},`);
	}
	if (appearance.font) {
		lines.push(`  font: ${JSON.stringify(appearance.font)},`);
	}
	return `window.procaptcha.render(document.getElementById("procaptcha-container"), {\n${lines.join("\n")}\n});`;
};
