---
"@prosopo/client-bundle-example": minor
---

The demo site now publishes a feed of new and changed demo pages as Atom (`/feed.xml`, `/atom.xml`), RSS 2.0 (`/rss.xml`, `/index.xml`) and JSON Feed (`/feed.json`). Every page links the feeds from its head and shows an RSS icon in a new footer. `/rss` and `/feed` forward to the RSS and Atom feeds, because the CDN serves extensionless paths as `.html` pages. Feed entries are listed by hand in `src/plugins/feed-entries.ts`, since git history on a shallow deploy checkout cannot tell which commits changed a visible page.
