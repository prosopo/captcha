---
"@prosopo/types": minor
"@prosopo/types-database": minor
"@prosopo/load-balancer": minor
"@prosopo/procaptcha-common": minor
"@prosopo/procaptcha-frictionless": patch
"@prosopo/procaptcha": patch
"@prosopo/procaptcha-pow": patch
"@prosopo/procaptcha-puzzle": patch
"@prosopo/procaptcha-icon-order": patch
"@prosopo/procaptcha-audio": patch
"@prosopo/provider": minor
---

A site can now be kept to provider nodes in one region with the new `dataResidency` setting.

- A provider node knows its own region from `PROSOPO_PROVIDER_REGION`. It refuses client requests for a site that needs a different region, before it handles them.
- The widget sends its site key with `/healthz`. A node outside the site's region answers with a node inside it, so the widget is pinned there.
- When a widget falls back to another node after an error, it asks that node the same question first. This stops a fallback taking the site out of its region.
- Provider list entries can carry a `region`.
