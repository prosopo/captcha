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

import type { Languages } from "@prosopo/locale";
import type { ProviderRegion } from "../config/config.js";
import type { StartMode } from "../config/startMode.js";

export * from "./integration.js";

export type ProcaptchaShape = "rounded" | "square";

export const HEX_COLOUR = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

// The font lands inside a stylesheet, so anything that could close the
// declaration or pull in a resource (`;`, `{`, `(`, `\`) is refused.
export const FONT_FAMILY_LIST = /^[\w\s,'"-]+$/;

// Colours are hex strings ("#4e439f" or "#fff"). Anything else is ignored and
// the default for the chosen light/dark theme is used instead.
export interface ProcaptchaPalette {
	// Buttons, the ticked checkbox, focus rings and selected image tiles.
	primary?: string;
	// The widget and the image, puzzle and audio panels.
	surface?: string;
	// The challenge dialog.
	background?: string;
	text?: string;
	textSecondary?: string;
	border?: string;
	error?: string;
}

// The `data-*` attribute that sets each palette colour on implicit render.
export const PALETTE_DATA_ATTRIBUTES: Record<keyof ProcaptchaPalette, string> =
	{
		primary: "data-palette-primary",
		surface: "data-palette-surface",
		background: "data-palette-background",
		text: "data-palette-text",
		textSecondary: "data-palette-text-secondary",
		border: "data-palette-border",
		error: "data-palette-error",
	};

export interface ProcaptchaAppearance {
	palette?: ProcaptchaPalette;
	shape?: ProcaptchaShape;
	// A CSS font-family list. The font must already be loaded on the page.
	font?: string;
}

// The look a site saves in the portal. Code on the page wins over it field by
// field, and it wins over the default.
export interface ProcaptchaSiteAppearance extends ProcaptchaAppearance {
	theme?: "light" | "dark";
}

// Each site has a folder beside the hosted bundle, e.g.
// https://js.prosopo.io/sites/<siteKey>/appearance.json
export const SITE_APPEARANCE_FILE = "appearance.json";

export const siteFilePath = (siteKey: string, file: string): string =>
	`sites/${encodeURIComponent(siteKey)}/${file}`;

// note: do not use any Zod-related types inside the interface,
// as this interface is re-exported by '@prosopo/procaptcha-wrapper' to external customers
export interface ProcaptchaRenderOptions {
	siteKey: string;
	theme?: "light" | "dark";
	// Equivalent to one `data-palette-*` attribute per colour, e.g.
	// `data-palette-primary` or `data-palette-text-secondary`.
	palette?: ProcaptchaPalette;
	// Equivalent to the `data-shape` attribute.
	shape?: ProcaptchaShape;
	// Equivalent to the `data-font` attribute.
	font?: string;
	callback?: string | ((token: string) => void);
	"challenge-valid-length"?: string; // seconds for successful challenge to be valid
	"chalexpired-callback"?: string | (() => void);
	"expired-callback"?: string | (() => void);
	"open-callback"?: string | (() => void);
	"close-callback"?: string | (() => void);
	"error-callback"?: string | ((error: Error) => void);
	"failed-callback"?: string | (() => void);
	"reset-callback"?: string | (() => void);
	language?: (typeof Languages)[keyof typeof Languages];
	size?: "invisible";
	// "popup" (default) centres the challenge over the page; "float" anchors
	// it to the widget. An invisible widget always uses popup.
	placement?: "popup" | "float";
	// CSS selector for a host-page button that triggers this widget.
	bind?: string;
	web3?: boolean;
	userAccountAddress?: string;
	// When true, restrict provider DNS resolution to A records only. Mutually
	// exclusive with `ipv6`; if both are set, `ipv4` wins (dual-stack is the
	// default when neither is set).
	ipv4?: boolean;
	// When true, restrict provider DNS resolution to AAAA records only.
	ipv6?: boolean;
	// Keep this site's captcha traffic on provider nodes in one region. "eu"
	// uses only nodes in the EU, including when the widget retries after an
	// error. Equivalent to the `data-region` attribute.
	region?: ProviderRegion;
	// The site's own session identifier for this user (Protect's JTI, or any
	// per-session id the site already holds). Equivalent to the
	// `data-sessionid` attribute. The widget attaches it to the captcha
	// solution; pass the same value to the server-side verify call and the
	// provider will reject the token unless the two agree.
	sessionId?: string;
	startMode?: StartMode;
	// The platform embedding the widget, e.g. "mc4wp". Equivalent to the
	// `data-integration` attribute. Sent to the provider in the
	// x-prosopo-integration header.
	integration?: string;
	// The page's Content Security Policy nonce, stamped on every stylesheet the
	// widget adds so a policy restricting `style-src` to a nonce applies them.
	// Equivalent to the `data-nonce` attribute; when neither is set, the nonce
	// of a nonced script on the page is used.
	nonce?: string;
}
export * from "./headers.js";
