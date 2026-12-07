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

import { WIDGET_LINK_PATH, WIDGET_URL } from "../constants.js";
import type { Theme } from "../theme.js";
import { type WidgetLinkContext, widgetLinkUrl } from "../widgetLink.js";
import { createStyleElement } from "./style.js";

/**
 * Creates a logo element with appropriate styling
 * @param theme - The theme to apply to the logo
 * @param link - What the logo link tells the page it opens
 * @param nonce - The page's CSP nonce, for the logo's stylesheet
 * @returns An HTMLElement representing the logo
 */
export function createLogoElement(
	theme: Theme,
	link: WidgetLinkContext = {},
	nonce?: string,
): HTMLElement {
	const widgetLogo = document.createElement("div");
	widgetLogo.className = "prosopo-logo-container";
	widgetLogo.innerHTML = getLogoMarkup();
	widgetLogo.prepend(createStyleElement(LOGO_STYLES, nonce));
	// Set through the CSSOM rather than as style attributes in the markup,
	// which a site's `style-src` without 'unsafe-inline' would block.
	const anchor = widgetLogo.querySelector("a");
	anchor?.style.setProperty("color", theme.palette.logoFill);
	widgetLogo
		.querySelector("svg")
		?.style.setProperty("fill", theme.palette.logoFill);
	anchor?.setAttribute(
		"href",
		widgetLinkUrl(`${WIDGET_URL}${WIDGET_LINK_PATH}`, "logo", {
			host: window.location.hostname,
			...link,
			language: link.language ?? navigator.language,
		}),
	);
	return widgetLogo;
}

const LOGO_STYLES = `
.prosopo-logo-container {
    display: flex !important;
    width: auto !important;
    flex-shrink: 0 !important;
    align-items: center !important;
    justify-content: center !important;
    margin-inline-start: auto !important;
}

.prosopo-logo-container a {
    display: flex !important;
    flex-direction: column !important;
    align-items: center !important;
    justify-content: center !important;
    text-decoration: none !important;
    gap: 2px !important;
    padding: 0 8px !important;
}

.prosopo-logo-text {
    all: unset;
    display: block !important;
    font-size: 9px !important;
    font-weight: bold !important;
    font-family: Helvetica Neue, Helvetica, Arial, sans-serif !important;
    line-height: 1 !important;
    text-align: center !important;
}

#prosopo-logo {
    width: 28px !important;
    height: 28px !important;
    display: block !important;
}
`;

/**
 * Generates the HTML markup for the logo
 */
function getLogoMarkup(): string {
	return `
<a href="${WIDGET_URL}${WIDGET_LINK_PATH}" target="_blank" rel="noopener">
    <svg id="prosopo-logo" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 49.010001 49.009997" aria-hidden="true">
        <g transform="matrix(0.11319331,0,0,0.11319331,6.504999,-2.2052113e-4)">
            <g>
                <path d="m 119.79,50.5 a 147.75,147.75 0 0 1 147.75,147.75 h 50.5 C 318.04,88.76 229.28,0 119.79,0 Z"></path>
                <path d="m 53.6,116.7 a 147.74,147.74 0 0 1 147.74,147.74 h 50.5 C 251.84,154.95 163.09,66.2 53.6,66.2 Z"></path>
                <path d="M 198.24,382.48 A 147.75,147.75 0 0 1 50.5,234.74 H 0 c 0,109.49 88.75,198.24 198.24,198.24 z"></path>
                <path d="M 264.41,316.31 A 147.74,147.74 0 0 1 116.67,168.56 H 66.16 c 0,109.49 88.76,198.25 198.25,198.25 z"></path>
            </g>
        </g>
    </svg>
    <span class="prosopo-logo-text">Prosopo</span>
</a>
`;
}
