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

import type { Plugin } from "vite";
import { type FeedEntry, feedEntries } from "./feed-entries.js";

export const SITE_URL = "https://demo.prosopo.io/";
export const FEED_TITLE = "Procaptcha playground updates";
export const FEED_DESCRIPTION =
	"New and changed demo pages on the Procaptcha playground.";

const ATOM_PATH = "feed.xml";
const RSS_PATH = "rss.xml";
const JSON_PATH = "feed.json";

export const escapeXml = (text: string): string =>
	text
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&apos;");

export const entryUrl = (entry: FeedEntry): string =>
	new URL(entry.paths[0] ?? "", SITE_URL).toString();

// The feed's own date is its newest entry, so the files only change when an
// entry is added and repeat deploys stay byte-identical.
export const lastUpdated = (entries: FeedEntry[]): string =>
	entries.reduce(
		(latest, { published }) => (published > latest ? published : latest),
		"1970-01-01T00:00:00Z",
	);

const rfc822 = (iso: string): string => new Date(iso).toUTCString();

export const renderAtom = (entries: FeedEntry[] = feedEntries): string => {
	const items = entries
		.map(
			(entry) => `
	<entry>
		<id>${escapeXml(`${SITE_URL}#${entry.id}`)}</id>
		<title>${escapeXml(entry.title)}</title>
		<link href="${escapeXml(entryUrl(entry))}"/>
		<published>${entry.published}</published>
		<updated>${entry.published}</updated>
		<summary>${escapeXml(entry.summary)}</summary>
	</entry>`,
		)
		.join("");
	return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
	<id>${SITE_URL}</id>
	<title>${escapeXml(FEED_TITLE)}</title>
	<subtitle>${escapeXml(FEED_DESCRIPTION)}</subtitle>
	<link rel="self" type="application/atom+xml" href="${SITE_URL}${ATOM_PATH}"/>
	<link rel="alternate" type="text/html" href="${SITE_URL}"/>
	<updated>${lastUpdated(entries)}</updated>${items}
</feed>
`;
};

export const renderRss = (entries: FeedEntry[] = feedEntries): string => {
	const items = entries
		.map(
			(entry) => `
		<item>
			<guid isPermaLink="false">${escapeXml(`${SITE_URL}#${entry.id}`)}</guid>
			<title>${escapeXml(entry.title)}</title>
			<link>${escapeXml(entryUrl(entry))}</link>
			<pubDate>${rfc822(entry.published)}</pubDate>
			<description>${escapeXml(entry.summary)}</description>
		</item>`,
		)
		.join("");
	return `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
	<channel>
		<title>${escapeXml(FEED_TITLE)}</title>
		<link>${SITE_URL}</link>
		<description>${escapeXml(FEED_DESCRIPTION)}</description>
		<atom:link rel="self" type="application/rss+xml" href="${SITE_URL}${RSS_PATH}"/>
		<lastBuildDate>${rfc822(lastUpdated(entries))}</lastBuildDate>${items}
	</channel>
</rss>
`;
};

export const renderJsonFeed = (entries: FeedEntry[] = feedEntries): string =>
	`${JSON.stringify(
		{
			version: "https://jsonfeed.org/version/1.1",
			title: FEED_TITLE,
			description: FEED_DESCRIPTION,
			home_page_url: SITE_URL,
			feed_url: `${SITE_URL}${JSON_PATH}`,
			items: entries.map((entry) => ({
				id: `${SITE_URL}#${entry.id}`,
				url: entryUrl(entry),
				title: entry.title,
				summary: entry.summary,
				date_published: entry.published,
			})),
		},
		null,
		2,
	)}\n`;

// The CDN answers an extensionless path with a redirect to `<path>.html` and
// the deploy uploads only files with a known extension, so /rss and /feed
// cannot hold a feed body. These pages forward readers to the feed and point
// feed readers at the real feed URLs.
export const renderFeedForwardPage = (target: string): string => `<!doctype html>
<html lang="en">
<head>
	<meta charset="utf-8">
	<title>${escapeXml(FEED_TITLE)}</title>
	<meta http-equiv="refresh" content="0; url=${SITE_URL}${target}">
	<link rel="canonical" href="${SITE_URL}${target}">
	<link rel="alternate" type="application/atom+xml" title="${escapeXml(FEED_TITLE)}" href="${SITE_URL}${ATOM_PATH}">
	<link rel="alternate" type="application/rss+xml" title="${escapeXml(FEED_TITLE)}" href="${SITE_URL}${RSS_PATH}">
	<link rel="alternate" type="application/feed+json" title="${escapeXml(FEED_TITLE)}" href="${SITE_URL}${JSON_PATH}">
</head>
<body><a href="${SITE_URL}${target}">${escapeXml(FEED_TITLE)}</a></body>
</html>
`;

export const feedFiles = (
	entries: FeedEntry[] = feedEntries,
): Record<string, string> => {
	const atom = renderAtom(entries);
	const rss = renderRss(entries);
	return {
		[ATOM_PATH]: atom,
		"atom.xml": atom,
		[RSS_PATH]: rss,
		"index.xml": rss,
		[JSON_PATH]: renderJsonFeed(entries),
		"rss.html": renderFeedForwardPage(RSS_PATH),
		"feed.html": renderFeedForwardPage(ATOM_PATH),
	};
};

export const feedHeadLinks = (prefix: string): string => `
    <link rel="alternate" type="application/atom+xml" title="${escapeXml(FEED_TITLE)} (Atom)" href="${prefix}${ATOM_PATH}">
    <link rel="alternate" type="application/rss+xml" title="${escapeXml(FEED_TITLE)} (RSS)" href="${prefix}${RSS_PATH}">
    <link rel="alternate" type="application/feed+json" title="${escapeXml(FEED_TITLE)} (JSON)" href="${prefix}${JSON_PATH}">`;

export const feedFooter = (prefix: string): string => `
<footer class="demo-footer">
	<a class="demo-footer__feed" href="${prefix}${RSS_PATH}" aria-label="RSS feed of demo updates" title="RSS feed of demo updates">
		<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><circle cx="5" cy="19" r="2.5"/><path d="M2.5 9.5v3.4a8.6 8.6 0 0 1 8.6 8.6h3.4A12 12 0 0 0 2.5 9.5z"/><path d="M2.5 2.5v3.4a15.6 15.6 0 0 1 15.6 15.6h3.4A19 19 0 0 0 2.5 2.5z"/></svg>
		<span>RSS</span>
	</a>
</footer>`;

export default function feedEmitter(): Plugin {
	return {
		name: "feed-emitter",
		generateBundle() {
			for (const [fileName, source] of Object.entries(feedFiles())) {
				this.emitFile({ type: "asset", fileName, source });
			}
		},
	};
}
