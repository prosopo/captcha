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

import { getLanguageDirection, loadI18next } from "@prosopo/locale";
import type { Ti18n } from "@prosopo/locale";
import {
	getDefaultCallbacks,
	sendUsageBeacon,
	setUserCallbacks,
} from "@prosopo/procaptcha-common";
import type {
	Callbacks,
	ProcaptchaRenderOptions,
	ProcaptchaSiteAppearance,
} from "@prosopo/types";
import { createTheme, createWidgetSkeleton } from "@prosopo/widget-skeleton";
import type { CaptchaRenderer } from "./captcha/captchaRenderer.js";
import type { BundleCaptchaHandle } from "./captcha/components/bundleCaptcha.js";
import { EXPIRED_NOTICE_KEY, FAILED_NOTICE_KEY } from "./failedNoticeKey.js";
import { resolveLanguage } from "./language.js";
import { resolveNonce } from "./nonce.js";
import { SiteAppearanceSource } from "./siteAppearance.js";
import type { WidgetThemeResolver } from "./widgetThemeResolver.js";

// Long enough for the file to come from a nearby CDN edge over the connection
// the bundle has just used; any longer and the empty space is noticeable.
const SITE_APPEARANCE_WAIT_MS = 150;

function settledWithin<T>(
	promise: Promise<T>,
	ms: number,
): Promise<T | undefined> {
	return Promise.race([
		promise,
		new Promise<undefined>((resolve) => setTimeout(resolve, ms)),
	]);
}

/** A mounted widget and the element it listens on for `procaptcha:execute`. */
interface CreatedWidget {
	handle: BundleCaptchaHandle;
	container: HTMLElement;
}

class WidgetFactory {
	private captchaRenderer: CaptchaRenderer | null = null;
	private _i18n: Ti18n | null = null;

	public constructor(
		private readonly widgetThemeResolver: WidgetThemeResolver,
		private readonly siteAppearances: SiteAppearanceSource = new SiteAppearanceSource(),
	) {}

	get i18n(): Ti18n {
		if (this._i18n === null) {
			throw new Error("I18n is not initialized");
		}
		return this._i18n;
	}

	public async createWidgets(
		containers: Element[],
		renderOptions: ProcaptchaRenderOptions,
		isWeb2 = true,
		invisible = false,
	): Promise<CreatedWidget[]> {
		return Promise.all(
			containers.map((container) => {
				const callbacks = getDefaultCallbacks(
					container,
					() => this._i18n?.t(FAILED_NOTICE_KEY),
					() => this._i18n?.t(EXPIRED_NOTICE_KEY),
				);
				setUserCallbacks(renderOptions, callbacks, container);
				return this.createWidget(
					container,
					renderOptions,
					callbacks,
					isWeb2,
					invisible,
				);
			}),
		);
	}

	public async createWidget(
		container: Element,
		renderOptions: ProcaptchaRenderOptions,
		callbacks: Callbacks,
		isWeb2 = true,
		invisible = false,
	): Promise<CreatedWidget> {
		const site = this.siteAppearances.lookup(renderOptions.siteKey);
		// A copy, not a write-back: one options object is shared by every
		// element of an implicit render, and each element has its own attributes.
		const optionsWith = (
			siteAppearance: ProcaptchaSiteAppearance,
		): ProcaptchaRenderOptions => ({
			...renderOptions,
			theme: this.widgetThemeResolver.resolveWidgetTheme(
				container,
				renderOptions,
				siteAppearance,
			),
			...this.widgetThemeResolver.resolveWidgetAppearance(
				container,
				renderOptions,
				siteAppearance,
			),
		});
		let options = optionsWith(site?.remembered ?? {});
		// A browser that has read the site's file before draws with that copy
		// at once; one that has not waits briefly for the file.
		let awaitingSite = site !== null && site.remembered === undefined;
		let arrived: ProcaptchaSiteAppearance | undefined;
		void site?.latest.then((appearance) => {
			arrived = appearance;
		});

		// Resolve the site-owner language BEFORE lazy-loading the renderer so
		// i18n can boot (or reconcile) with the correct language on first init,
		// rather than starting in the browser-detected language and swapping to
		// the site-owner language via a post-mount effect (which caused mixed-
		// language flashes visible to end users).
		const language = resolveLanguage(renderOptions, container);

		let drawnTheme = createTheme(options.theme, options);
		const drawSkeleton = (): {
			widgetInteractiveArea: HTMLElement;
			webComponent: HTMLElement;
		} =>
			createWidgetSkeleton(
				container,
				drawnTheme,
				"prosopo-procaptcha",
				this.loadingLabel(language),
				{ language, siteKey: renderOptions.siteKey },
				resolveNonce(renderOptions, container),
			);

		let widgetInteractiveArea: HTMLElement;
		let widgetContainer: HTMLElement;

		// The skeleton is only redrawn when the file changes how it looks.
		const applySite = (siteAppearance: ProcaptchaSiteAppearance): void => {
			awaitingSite = false;
			options = optionsWith(siteAppearance);
			const theme = createTheme(options.theme, options);
			if (theme !== drawnTheme && !invisible) {
				drawnTheme = theme;
				const redrawn = drawSkeleton();
				widgetInteractiveArea = redrawn.widgetInteractiveArea;
				widgetContainer = redrawn.webComponent;
			}
		};

		// Don't create the widget skeleton if the mode is invisible
		if (invisible) {
			//Create new div inside the container
			const newDiv = document.createElement("div");
			container.appendChild(newDiv);
			widgetInteractiveArea = newDiv as HTMLElement;
			widgetContainer = newDiv;
		} else {
			const drawn = drawSkeleton();
			widgetInteractiveArea = drawn.widgetInteractiveArea;
			widgetContainer = drawn.webComponent;
			if (site && awaitingSite) {
				// Hidden rather than absent, so the page keeps the widget's space.
				drawn.webComponent.style.visibility = "hidden";
				const appearance = await settledWithin(
					site.latest,
					SITE_APPEARANCE_WAIT_MS,
				);
				if (appearance) {
					applySite(appearance);
				}
				widgetContainer.style.visibility = "";
			}
		}

		// all the captcha-rendering logic is lazy-loaded, so zod and the provider
		// API don't delay the initial widget creation.

		const captchaRenderer = await this.getCaptchaRenderer(language);

		// A file that missed the wait but beat the renderer still applies;
		// later than that it is only remembered for the next page.
		if (awaitingSite && arrived) {
			applySite(arrived);
		}

		const i18n = this.i18n;
		const host = widgetContainer;
		host.dir = getLanguageDirection(language ?? i18n.language);
		// Every widget's text follows the page-wide i18n instance, so a later
		// widget switching its language re-labels this one too; keep the
		// direction in step with the text.
		const followLanguage = () => {
			host.dir = getLanguageDirection(i18n.language);
		};
		i18n.on("languageChanged", followLanguage);

		const captchaRoot = captchaRenderer.renderCaptcha(
			widgetInteractiveArea,
			options,
			callbacks,
			isWeb2,
			this.i18n,
			invisible,
			widgetContainer,
			container,
		);

		sendUsageBeacon(options.siteKey);

		const handle: BundleCaptchaHandle = {
			destroy: () => {
				i18n.off("languageChanged", followLanguage);
				captchaRoot.destroy();
			},
		};
		return { handle, container: widgetContainer };
	}

	/** The first widget is drawn before i18n loads, so its spinner keeps the default label. */
	protected get loadedI18n(): Ti18n | null {
		return this._i18n;
	}

	private loadingLabel(language: string | undefined): string | undefined {
		const i18n = this.loadedI18n;
		if (!i18n?.isInitialized) {
			return undefined;
		}
		if (language !== undefined && i18n.language !== language) {
			return undefined;
		}
		return i18n.t("WIDGET.LOADING");
	}

	protected async getCaptchaRenderer(
		language?: string,
	): Promise<CaptchaRenderer> {
		if (this._i18n === null) {
			this._i18n = await loadI18next(false, language);
		} else if (language && this._i18n.language !== language) {
			// A subsequent widget on the same page requested a different
			// language than the cached singleton — reconcile before rendering
			// so all widgets on the page share one consistent language state.
			await this._i18n.changeLanguage(language);
		}

		if (this.captchaRenderer === null) {
			this.captchaRenderer = await this.createCaptchaRenderer();
		}

		return this.captchaRenderer;
	}

	protected async createCaptchaRenderer(): Promise<CaptchaRenderer> {
		const CaptchaRenderer = (await import("./captcha/captchaRenderer.js"))
			.CaptchaRenderer;

		return new CaptchaRenderer();
	}
}

export { WidgetFactory };
export type { CreatedWidget };
