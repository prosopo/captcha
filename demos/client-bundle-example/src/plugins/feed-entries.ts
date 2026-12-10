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

export interface FeedEntry {
	id: string;
	title: string;
	summary: string;
	// ISO 8601 date the entry was published.
	published: string;
	// Demo page paths (relative to the site root) the entry is about; empty
	// means the entry is about the whole playground.
	paths: string[];
}

// Newest first. Add an entry whenever a demo page is added or its behaviour
// changes in a way a visitor would notice. This is a hand-kept list rather
// than `git log` output: deploys run from checkouts of varying depth, and
// most commits under this package (plugin refactors, dependency bumps) change
// no page a visitor sees.
export const feedEntries: FeedEntry[] = [
	{
		id: "feeds",
		title: "Subscribe to demo updates",
		summary:
			"The playground now publishes an Atom, RSS and JSON feed announcing new and changed demo pages.",
		published: "2026-12-10T00:00:00Z",
		paths: [],
	},
	{
		id: "protect-passive",
		title: "Every demo page loads Protect in passive mode",
		summary:
			"All demo pages now load Protect alongside the captcha widget, so you can see the combined behaviour on any setup.",
		published: "2026-12-03T00:00:00Z",
		paths: [],
	},
	{
		id: "icon-order-production-key",
		title: "Icon order demo works on the public demo",
		summary:
			"The icon order demo pages now use a production site key, so the challenge runs on demo.prosopo.io.",
		published: "2026-11-04T00:00:00Z",
		paths: ["icon-order-implicit.html", "icon-order-explicit.html"],
	},
];
