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

// Vite plugin that makes demo visits count as buying intent. It adds the
// weighted tags as <meta name="prosopo:intent"> and loads the shared
// prospector script, which reports the page view. Key actions are reported
// through window.plausible, which prospector mirrors to the event store: the
// "Demo " prefix gives those events their tags. The tag names must exist in the
// docs intent tag list (src/intentTags.json in prosopo/docs).
import { CaptchaType } from "@prosopo/types";
import type { IndexHtmlTransformContext, Plugin } from "vite";
import { findPageByPath, pagePathFromFilename } from "./pages.js";

export const prospectorScriptUrl = (websiteBase: string): string =>
	new URL("assets/scripts/prospector.js", websiteBase).href;

const BASE_TAGS: Record<string, number> = {
	demo: 1,
	evaluating: 0.8,
	procaptcha: 0.6,
};

const TYPE_TAGS: Record<string, Record<string, number>> = {
	[CaptchaType.frictionless]: {},
	[CaptchaType.pow]: { "proof-of-work": 0.5 },
	[CaptchaType.image]: { "image-captcha": 0.5 },
	[CaptchaType.puzzle]: { "puzzle-captcha": 0.5 },
	[CaptchaType.iconOrder]: { "puzzle-captcha": 0.5 },
};

export const demoIntent = (filename: string): string => {
	const page = findPageByPath(pagePathFromFilename(filename));
	const tags: Record<string, number> = {
		...BASE_TAGS,
		...(page ? TYPE_TAGS[page.captchaType] : {}),
		...(page?.mode === "invisible" ? { "invisible-captcha": 0.6 } : {}),
	};
	return Object.entries(tags)
		.map(([name, weight]) => `${name}:${weight}`)
		.join(", ");
};

export const EVENT_SCRIPT = `<script>
	window.plausible = window.plausible || function () {
		(window.plausible.q = window.plausible.q || []).push(arguments);
	};
</script>
<script type="module">
	const track = (name) => window.plausible(name);
	const verified = window.onCaptchaVerified;
	window.onCaptchaVerified = function (output) {
		track("Demo Captcha Solved");
		if (verified) verified(output);
	};
	document.addEventListener("click", (event) => {
		if (event.target instanceof Element && event.target.closest("a[data-demo-nav]")) {
			track("Demo Type Switched");
		}
	});
</script>`;

export default function intentInjector(websiteBase?: string): Plugin {
	return {
		name: "intent-injector",
		transformIndexHtml: {
			order: "post",
			handler(html: string, ctx: IndexHtmlTransformContext): string {
				if (!websiteBase) {
					return html;
				}
				const meta = `<meta name="prosopo:intent" content="${demoIntent(ctx.filename)}">`;
				const script = `<script defer src="${prospectorScriptUrl(websiteBase)}"></script>`;
				return html.replace(
					/<\/head>/i,
					() => `${meta}\n${EVENT_SCRIPT}\n${script}\n</head>`,
				);
			},
		},
	};
}
