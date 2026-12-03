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

// Vite plugin that loads Prosopo Protect in passive mode on every demo page.
// The script is built once by the website and shared with the docs and portal;
// it sets the prosopo_session cookie on .prosopo.io, so a visitor's session
// follows them from the demo to the other sites. Without a website base (local
// development) nothing is injected.
import type { Plugin } from "vite";

export const protectScriptUrl = (websiteBase: string): string =>
	new URL("assets/scripts/protect.js", websiteBase).href;

export default function protectInjector(websiteBase?: string): Plugin {
	return {
		name: "protect-injector",
		transformIndexHtml: {
			order: "post",
			handler(html: string): string {
				if (!websiteBase) {
					return html;
				}
				const tag = `<script defer src="${protectScriptUrl(websiteBase)}"></script>`;
				return html.replace(/<\/head>/i, `${tag}\n</head>`);
			},
		},
	};
}
