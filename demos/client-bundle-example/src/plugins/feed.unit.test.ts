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

import { describe, expect, it } from "vitest";
import { type FeedEntry, feedEntries } from "./feed-entries.js";
import {
	SITE_URL,
	entryUrl,
	escapeXml,
	feedFiles,
	feedFooter,
	feedHeadLinks,
	lastUpdated,
	renderAtom,
	renderFeedForwardPage,
	renderJsonFeed,
	renderRss,
} from "./feed.js";
import layoutInjector from "./layout-injector.js";

const entries: FeedEntry[] = [
	{
		id: "new-page",
		title: "A & B <page>",
		summary: 'Says "hi"',
		published: "2026-12-05T00:00:00Z",
		paths: ["pow-explicit.html"],
	},
	{
		id: "playground",
		title: "Playground",
		summary: "Whole site",
		published: "2026-12-01T00:00:00Z",
		paths: [],
	},
];

describe("feed", () => {
	it("escapes XML special characters", () => {
		expect(escapeXml(`<a href="x">&'</a>`)).toBe(
			"&lt;a href=&quot;x&quot;&gt;&amp;&apos;&lt;/a&gt;",
		);
	});

	it("links an entry to its first page, or the site root", () => {
		expect(entryUrl(entries[0] as FeedEntry)).toBe(
			`${SITE_URL}pow-explicit.html`,
		);
		expect(entryUrl(entries[1] as FeedEntry)).toBe(SITE_URL);
	});

	it("dates the feed by its newest entry", () => {
		expect(lastUpdated(entries)).toBe("2026-12-05T00:00:00Z");
	});

	it("renders Atom with escaped entries", () => {
		const atom = renderAtom(entries);
		expect(atom).toContain('<feed xmlns="http://www.w3.org/2005/Atom">');
		expect(atom).toContain("<title>A &amp; B &lt;page&gt;</title>");
		expect(atom).toContain(`href="${SITE_URL}feed.xml"`);
		expect(atom.match(/<entry>/g)).toHaveLength(2);
	});

	it("renders RSS 2.0 with RFC 822 dates", () => {
		const rss = renderRss(entries);
		expect(rss).toContain('<rss version="2.0"');
		expect(rss).toContain("<pubDate>Sat, 05 Dec 2026 00:00:00 GMT</pubDate>");
		expect(rss.match(/<item>/g)).toHaveLength(2);
	});

	it("renders valid JSON Feed", () => {
		const feed = JSON.parse(renderJsonFeed(entries));
		expect(feed.version).toBe("https://jsonfeed.org/version/1.1");
		expect(feed.feed_url).toBe(`${SITE_URL}feed.json`);
		expect(feed.items).toHaveLength(2);
		expect(feed.items[0].title).toBe("A & B <page>");
	});

	it("serves every conventional feed path", () => {
		const files = feedFiles(entries);
		expect(Object.keys(files).sort()).toEqual([
			"atom.xml",
			"feed.html",
			"feed.json",
			"feed.xml",
			"index.xml",
			"rss.html",
			"rss.xml",
		]);
		expect(files["atom.xml"]).toBe(files["feed.xml"]);
		expect(files["index.xml"]).toBe(files["rss.xml"]);
	});

	it("forwards extensionless paths to a real feed", () => {
		const page = renderFeedForwardPage("rss.xml");
		expect(page).toContain(`url=${SITE_URL}rss.xml`);
		expect(page).toContain('rel="canonical"');
	});

	it("ships entries with unique ids and valid dates", () => {
		const ids = feedEntries.map(({ id }) => id);
		expect(new Set(ids).size).toBe(ids.length);
		for (const { published } of feedEntries) {
			expect(Number.isNaN(Date.parse(published))).toBe(false);
		}
	});

	it("builds discovery links and an RSS footer relative to the page", () => {
		const links = feedHeadLinks("../");
		expect(links).toContain('type="application/atom+xml"');
		expect(links).toContain('href="../rss.xml"');
		expect(links).toContain('type="application/feed+json"');
		expect(feedFooter("")).toContain('href="rss.xml"');
	});

	it("puts the discovery links and footer on every wrapped page", () => {
		const plugin = layoutInjector();
		const hook = plugin.transformIndexHtml;
		if (typeof hook !== "object" || hook === null || !("handler" in hook)) {
			throw new Error("layout injector has no transformIndexHtml handler");
		}
		const html = hook.handler.call(
			{} as never,
			"<html><head></head><body></body></html>",
			{ filename: "/src/pow-explicit.html" } as never,
		);
		expect(html).toContain('rel="alternate" type="application/rss+xml"');
		expect(html).toContain("demo-footer__feed");
	});
});
