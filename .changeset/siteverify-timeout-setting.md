---
"@prosopo/types": minor
"@prosopo/types-database": minor
"@prosopo/provider": minor
---

New per-site `siteverify` setting: what siteverify answers when the provider does not reply in time (`onTimeout`: `approve` or `reject`) and how long it waits (`budgetMs`, 2000–8000). Defaults are unchanged: approve after 5000 ms. A rejected timeout answers `verified: false, timedOut: true, score: 0`. Verify replies now carry the site's policy for siteverify to apply, and the provider's own `/siteverify` uses it.
