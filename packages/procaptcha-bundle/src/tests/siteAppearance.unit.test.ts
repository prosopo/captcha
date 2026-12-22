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

import {
	FONT_FAMILY_LIST,
	HEX_COLOUR,
	type ProcaptchaSiteAppearance,
} from "@prosopo/types";
import * as skeleton from "@prosopo/widget-skeleton";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
	SiteAppearanceSource,
	parseSiteAppearance,
	siteFilesBase,
} from "../util/siteAppearance.js";

const BASE = "https://js.prosopo.io";
const FILE_URL = `${BASE}/sites/site-key/appearance.json`;
const STORAGE_KEY = "prosopo:sites/site-key/appearance.json";

const respond = (status: number, body?: unknown): Response =>
	new Response(body === undefined ? null : JSON.stringify(body), { status });

// The portal saves what the settings schema accepts and the widget draws what
// the skeleton accepts, so a value one takes and the other drops would be
// saved and then silently ignored.
describe("the colour and font rules", () => {
	test("are the same for the settings schema and the widget", () => {
		expect(skeleton.HEX_COLOUR).toEqual(HEX_COLOUR);
		expect(skeleton.FONT_FAMILY_LIST).toEqual(FONT_FAMILY_LIST);
	});
});

describe("parseSiteAppearance", () => {
	test("keeps every field the widget understands", () => {
		const appearance: ProcaptchaSiteAppearance = {
			theme: "dark",
			shape: "square",
			font: "Inter, sans-serif",
			palette: { primary: "#0a7d3b", textSecondary: "#555" },
		};
		expect(parseSiteAppearance(appearance)).toEqual(appearance);
	});

	test("drops values that are not real colours, shapes, themes or safe fonts", () => {
		expect(
			parseSiteAppearance({
				theme: "blue",
				shape: "blob",
				font: "x;}body{display:none",
				palette: { primary: "red", surface: 4, border: "#fff" },
				extra: true,
			}),
		).toEqual({ palette: { border: "#fff" } });
	});

	test("reads anything that is not an object as no appearance", () => {
		expect(parseSiteAppearance(null)).toEqual({});
		expect(parseSiteAppearance([])).toEqual({});
		expect(parseSiteAppearance("square")).toEqual({});
	});
});

describe("siteFilesBase", () => {
	test("is the origin of a bundle hosted by Prosopo", () => {
		expect(siteFilesBase(`${BASE}/js/procaptcha.bundle.js`)).toBe(BASE);
		expect(
			siteFilesBase("https://staging-js.prosopo.io/js/procaptcha.bundle.js"),
		).toBe("https://staging-js.prosopo.io");
	});

	test("is null for a bundle the site serves itself", () => {
		expect(siteFilesBase("https://example.com/procaptcha.bundle.js")).toBe(
			null,
		);
		expect(siteFilesBase("https://prosopo.io.example.com/a.js")).toBe(null);
		expect(siteFilesBase("http://js.prosopo.io/a.js")).toBe(null);
		expect(siteFilesBase(undefined)).toBe(null);
	});
});

describe("SiteAppearanceSource", () => {
	const fetchMock = vi.fn<typeof fetch>();

	beforeEach(() => {
		vi.stubGlobal("fetch", fetchMock);
		localStorage.clear();
	});

	afterEach(() => {
		fetchMock.mockReset();
		vi.unstubAllGlobals();
	});

	test("looks nothing up for a self-hosted bundle", () => {
		expect(
			new SiteAppearanceSource(null, localStorage).lookup("site-key"),
		).toBe(null);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	test("fetches the site's file and remembers it", async () => {
		fetchMock.mockResolvedValue(respond(200, { shape: "square" }));
		const lookup = new SiteAppearanceSource(BASE, localStorage).lookup(
			"site-key",
		);

		expect(lookup?.remembered).toBeUndefined();
		expect(await lookup?.latest).toEqual({ shape: "square" });
		expect(fetchMock.mock.calls[0]?.[0]).toBe(FILE_URL);
		expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "")).toEqual({
			shape: "square",
		});
	});

	test("remembers a missing file as no appearance", async () => {
		fetchMock.mockResolvedValue(respond(404));
		const lookup = new SiteAppearanceSource(BASE, localStorage).lookup(
			"site-key",
		);

		expect(await lookup?.latest).toEqual({});
		expect(localStorage.getItem(STORAGE_KEY)).toBe("{}");
	});

	test("offers the remembered copy and keeps it when the file cannot be read", async () => {
		localStorage.setItem(STORAGE_KEY, JSON.stringify({ shape: "square" }));
		fetchMock.mockRejectedValue(new TypeError("offline"));
		const lookup = new SiteAppearanceSource(BASE, localStorage).lookup(
			"site-key",
		);

		expect(lookup?.remembered).toEqual({ shape: "square" });
		expect(await lookup?.latest).toEqual({ shape: "square" });
		expect(localStorage.getItem(STORAGE_KEY)).toBe('{"shape":"square"}');
	});

	test("fetches once for every widget with the same site key", async () => {
		fetchMock.mockResolvedValue(respond(404));
		const source = new SiteAppearanceSource(BASE, localStorage);

		await source.lookup("site-key")?.latest;
		await source.lookup("site-key")?.latest;

		expect(fetchMock).toHaveBeenCalledTimes(1);
	});

	test("works without storage", async () => {
		fetchMock.mockResolvedValue(respond(200, { font: "Inter" }));
		const lookup = new SiteAppearanceSource(BASE, null).lookup("site-key");

		expect(lookup?.remembered).toBeUndefined();
		expect(await lookup?.latest).toEqual({ font: "Inter" });
	});
});
