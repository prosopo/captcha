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

import { describe, expect, it } from "vitest";
import {
	APPEARANCE_PRESETS,
	type WidgetAppearanceForm,
	appearanceOf,
	appearanceToForm,
	emptyAppearanceForm,
	htmlSnippet,
	isColourValid,
	isFontValid,
	isPreset,
	jsSnippet,
	siteAppearanceOf,
} from "../form.js";

const SITE_KEY = "5SiteKey";

const formWith = (
	overrides: Partial<Omit<WidgetAppearanceForm, "palette">> & {
		palette?: Partial<WidgetAppearanceForm["palette"]>;
	} = {},
): WidgetAppearanceForm => {
	const empty = emptyAppearanceForm();
	return {
		...empty,
		...overrides,
		palette: { ...empty.palette, ...overrides.palette },
	};
};

describe("appearanceOf", () => {
	it("is empty when nothing was changed", () => {
		expect(appearanceOf(emptyAppearanceForm())).toEqual({});
	});

	it("keeps only valid colours, a square shape and a safe font", () => {
		expect(
			appearanceOf(
				formWith({
					shape: "square",
					font: " Inter ",
					palette: { primary: "#0a7d3b", surface: "red", text: "" },
				}),
			),
		).toEqual({
			palette: { primary: "#0a7d3b" },
			shape: "square",
			font: "Inter",
		});
	});

	it("drops a font the widget would refuse", () => {
		expect(appearanceOf(formWith({ font: "x; } body {" }))).toEqual({});
	});
});

describe("validation", () => {
	it("accepts empty and hex colours only", () => {
		expect(isColourValid("")).toBe(true);
		expect(isColourValid("#abc")).toBe(true);
		expect(isColourValid("#a1b2c3")).toBe(true);
		expect(isColourValid("blue")).toBe(false);
		expect(isColourValid("#12345")).toBe(false);
	});

	it("accepts plain font lists only", () => {
		expect(isFontValid("")).toBe(true);
		expect(isFontValid('"Inter", Arial, sans-serif')).toBe(true);
		expect(isFontValid("url(x)")).toBe(false);
	});
});

describe("htmlSnippet", () => {
	it("writes the site key and theme even with no customisation", () => {
		expect(htmlSnippet(SITE_KEY, emptyAppearanceForm())).toBe(
			'<div class="procaptcha"\n     data-sitekey="5SiteKey"\n     data-theme="light">\n</div>',
		);
	});

	it("writes one attribute per colour, then shape and font", () => {
		const snippet = htmlSnippet(
			SITE_KEY,
			formWith({
				theme: "dark",
				shape: "square",
				font: '"Inter"',
				palette: { primary: "#0a7d3b", textSecondary: "#555" },
			}),
		);
		expect(snippet).toContain('data-theme="dark"');
		expect(snippet).toContain('data-palette-primary="#0a7d3b"');
		expect(snippet).toContain('data-palette-text-secondary="#555"');
		expect(snippet).toContain('data-shape="square"');
		expect(snippet).toContain('data-font="&quot;Inter&quot;"');
	});
});

describe("jsSnippet", () => {
	it("writes the same settings as render options", () => {
		const snippet = jsSnippet(
			SITE_KEY,
			formWith({
				shape: "square",
				font: "Georgia, serif",
				palette: { primary: "#2563eb", border: "#93c5fd" },
			}),
		);
		expect(snippet).toBe(
			[
				'window.procaptcha.render(document.getElementById("procaptcha-container"), {',
				'  siteKey: "5SiteKey",',
				'  theme: "light",',
				"  palette: {",
				'    primary: "#2563eb",',
				'    border: "#93c5fd",',
				"  },",
				'  shape: "square",',
				'  font: "Georgia, serif",',
				"});",
			].join("\n"),
		);
	});
});

describe("siteAppearanceOf", () => {
	it("saves nothing for the default look", () => {
		expect(siteAppearanceOf(emptyAppearanceForm())).toEqual({});
	});

	it("saves the dark theme and every valid change", () => {
		expect(
			siteAppearanceOf(
				formWith({
					theme: "dark",
					shape: "square",
					font: " Inter ",
					palette: { primary: "#0a7d3b", border: "nope" },
				}),
			),
		).toEqual({
			theme: "dark",
			shape: "square",
			font: "Inter",
			palette: { primary: "#0a7d3b" },
		});
	});

	it("is read back into the same form", () => {
		const form = formWith({
			theme: "dark",
			shape: "square",
			font: "Inter",
			palette: { surface: "#123456" },
		});
		expect(appearanceToForm(siteAppearanceOf(form))).toEqual(form);
	});

	it("reads a site with no saved look as the empty form", () => {
		expect(appearanceToForm(undefined)).toEqual(emptyAppearanceForm());
	});
});

describe("APPEARANCE_PRESETS", () => {
	it("starts with the default look", () => {
		expect(APPEARANCE_PRESETS[0]).toEqual({ name: "Default", appearance: {} });
	});

	it.each(APPEARANCE_PRESETS.map((preset) => [preset.name, preset] as const))(
		"%s survives the form unchanged",
		(_name, preset) => {
			expect(siteAppearanceOf(appearanceToForm(preset.appearance))).toEqual(
				preset.appearance,
			);
		},
	);

	it("names each look once", () => {
		const names = APPEARANCE_PRESETS.map((preset) => preset.name);
		expect(new Set(names).size).toBe(names.length);
	});
});

describe("isPreset", () => {
	const pink = APPEARANCE_PRESETS.find((preset) => preset.name === "Pink");
	if (!pink) throw new Error("no Pink preset");

	it("matches a form that is exactly the preset", () => {
		expect(isPreset(appearanceToForm(pink.appearance), pink)).toBe(true);
	});

	it("stops matching once anything changes on top", () => {
		const form = appearanceToForm(pink.appearance);
		expect(isPreset({ ...form, shape: "square" }, pink)).toBe(false);
	});
});
