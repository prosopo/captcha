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

import type { Ti18n } from "@prosopo/locale";
import { clearElement } from "@prosopo/procaptcha-common";
import {
	type Callbacks,
	type PlacementType,
	type ProcaptchaClientConfigOutput,
	type ProcaptchaRenderOptions,
	isPlacement,
} from "@prosopo/types";
import { setClientSessionId } from "../clientSession.js";
import { createConfig } from "../configCreator.js";
import { setIntegration } from "../integration.js";
import { resolveLanguage, setLanguage } from "../language.js";
import { setNonce } from "../nonce.js";
import { siteRegion } from "../region.js";
import { setStartMode } from "../startMode.js";
import { setValidChallengeLength } from "../timeout.js";
import {
	type BundleCaptchaHandle,
	mountBundleCaptcha,
} from "./components/bundleCaptcha.js";

const resolveRequestedPlacement = (
	element: Element,
	renderOptions: ProcaptchaRenderOptions,
): PlacementType | undefined => {
	const requested =
		renderOptions.placement ?? element.getAttribute("data-placement");
	if (!requested) return undefined;

	return isPlacement(requested) ? requested : undefined;
};

class CaptchaRenderer {
	public renderCaptcha(
		container: HTMLElement,
		renderOptions: ProcaptchaRenderOptions,
		callbacks: Callbacks,
		isWeb2: boolean,
		i18n: Ti18n,
		invisible: boolean,
		widgetContainer: HTMLElement,
		sourceElement?: Element,
	): BundleCaptchaHandle {
		const config = createConfig({
			siteKey: renderOptions.siteKey,
			theme: renderOptions.theme,
			palette: renderOptions.palette,
			shape: renderOptions.shape,
			font: renderOptions.font,
			// Validated here, not only in readAndValidateSettings: an unsupported
			// code (e.g. "he") otherwise fails the config schema and leaves the
			// skeleton spinning.
			language: resolveLanguage(renderOptions, sourceElement || container),
			web2: isWeb2,
			invisible,
			placement: resolveRequestedPlacement(
				sourceElement || container,
				renderOptions,
			),
			userAccountAddress: renderOptions.userAccountAddress,
			ipv4: renderOptions.ipv4,
			ipv6: renderOptions.ipv6,
			region: siteRegion(renderOptions, sourceElement || container),
		});
		this.readAndValidateSettings(
			sourceElement || container,
			config,
			renderOptions,
		);

		// `createRoot(container).render(...)` used to empty the mount point on its
		// first commit, which is what removed the widget skeleton's placeholder
		// spinner. Mounting appends, so the clear has to be explicit — without it
		// the skeleton's spinner sits alongside the real checkbox.
		clearElement(container);

		return mountBundleCaptcha(container, {
			config,
			callbacks,
			i18n,
			container: widgetContainer,
		});
	}

	protected readAndValidateSettings(
		element: Element,
		config: ProcaptchaClientConfigOutput,
		renderOptions: ProcaptchaRenderOptions,
	): void {
		setValidChallengeLength(renderOptions, element, config);
		setLanguage(renderOptions, element, config);
		setClientSessionId(renderOptions, element, config);
		setIntegration(renderOptions, element, config);
		setStartMode(renderOptions, element, config);
		setNonce(renderOptions, element, config);
	}
}

export { CaptchaRenderer };
