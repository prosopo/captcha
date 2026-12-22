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

import { originOf, scriptUrlFromStack } from "@prosopo/procaptcha-common";
import {
	PALETTE_DATA_ATTRIBUTES,
	type ProcaptchaPalette,
	type ProcaptchaSiteAppearance,
	SITE_APPEARANCE_FILE,
	siteFilePath,
} from "@prosopo/types";
import { isHexColour, isSafeFontFamily } from "@prosopo/widget-skeleton";

const FETCH_TIMEOUT_MS = 10_000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null && !Array.isArray(value);

/** Keeps only the fields the widget understands, with values it can use. */
export const parseSiteAppearance = (
	body: unknown,
): ProcaptchaSiteAppearance => {
	if (!isRecord(body)) {
		return {};
	}
	const appearance: ProcaptchaSiteAppearance = {};
	if (body.theme === "light" || body.theme === "dark") {
		appearance.theme = body.theme;
	}
	if (body.shape === "rounded" || body.shape === "square") {
		appearance.shape = body.shape;
	}
	if (typeof body.font === "string" && isSafeFontFamily(body.font)) {
		appearance.font = body.font.trim();
	}
	if (isRecord(body.palette)) {
		const palette: ProcaptchaPalette = {};
		for (const key of Object.keys(
			PALETTE_DATA_ATTRIBUTES,
		) as (keyof ProcaptchaPalette)[]) {
			const colour = body.palette[key];
			if (typeof colour === "string" && isHexColour(colour)) {
				palette[key] = colour;
			}
		}
		if (Object.keys(palette).length > 0) {
			appearance.palette = palette;
		}
	}
	return appearance;
};

/**
 * Only the hosted bundle has site files beside it. A copy served by the site
 * itself, or built from the npm packages, is styled in the site's own code.
 */
export const siteFilesBase = (bundleUrl: string | undefined): string | null => {
	const origin = originOf(bundleUrl);
	if (!origin) {
		return null;
	}
	const { protocol, hostname } = new URL(origin);
	return "https:" === protocol && hostname.endsWith(".prosopo.io")
		? origin
		: null;
};

/** localStorage, where the page lets us use it: sandboxed frames throw. */
const browserStorage = (): Storage | null => {
	try {
		return window.localStorage;
	} catch {
		return null;
	}
};

export interface SiteAppearanceLookup {
	/** What this browser read for the site last time, if it has read it before. */
	remembered: ProcaptchaSiteAppearance | undefined;
	/** The published file, `{}` when the site saved none. */
	latest: Promise<ProcaptchaSiteAppearance>;
}

export class SiteAppearanceSource {
	private readonly lookups = new Map<string, SiteAppearanceLookup>();

	public constructor(
		private readonly base: string | null = siteFilesBase(import.meta.url) ??
			siteFilesBase(scriptUrlFromStack(new Error().stack)),
		private readonly storage: Storage | null = browserStorage(),
	) {}

	/** Null when no file can exist for this widget, so there is nothing to wait for. */
	public lookup(siteKey: string): SiteAppearanceLookup | null {
		if (!this.base || !siteKey) {
			return null;
		}
		const existing = this.lookups.get(siteKey);
		if (existing) {
			return existing;
		}
		const path = siteFilePath(siteKey, SITE_APPEARANCE_FILE);
		const remembered = this.recall(path);
		const lookup: SiteAppearanceLookup = {
			remembered,
			latest: this.fetchFile(`${this.base}/${path}`).then((appearance) => {
				if (appearance === undefined) {
					return remembered ?? {};
				}
				this.remember(path, appearance);
				return appearance;
			}),
		};
		this.lookups.set(siteKey, lookup);
		return lookup;
	}

	/** Undefined when the file could not be read, as opposed to not existing. */
	private async fetchFile(
		url: string,
	): Promise<ProcaptchaSiteAppearance | undefined> {
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
		try {
			const response = await fetch(url, {
				credentials: "omit",
				referrerPolicy: "no-referrer",
				signal: controller.signal,
			});
			if (404 === response.status) {
				return {};
			}
			return response.ok
				? parseSiteAppearance(await response.json())
				: undefined;
		} catch {
			return undefined;
		} finally {
			clearTimeout(timer);
		}
	}

	private recall(path: string): ProcaptchaSiteAppearance | undefined {
		try {
			const stored = this.storage?.getItem(`prosopo:${path}`);
			return stored ? parseSiteAppearance(JSON.parse(stored)) : undefined;
		} catch {
			return undefined;
		}
	}

	private remember(path: string, appearance: ProcaptchaSiteAppearance): void {
		try {
			this.storage?.setItem(`prosopo:${path}`, JSON.stringify(appearance));
		} catch {
			// Storage full or blocked: the next view waits for the file again.
		}
	}
}
