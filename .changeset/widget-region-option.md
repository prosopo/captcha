---
"@prosopo/types": minor
"@prosopo/load-balancer": minor
"@prosopo/procaptcha-common": minor
"@prosopo/procaptcha-bundle": minor
"@prosopo/procaptcha-frictionless": patch
"@prosopo/procaptcha": patch
"@prosopo/procaptcha-pow": patch
"@prosopo/procaptcha-puzzle": patch
"@prosopo/procaptcha-icon-order": patch
"@prosopo/procaptcha-audio": patch
---

Add a `region` widget option (`data-region="eu"`) that keeps a site's captcha traffic on provider nodes in one region.

With `region: "eu"` the widget finds its provider through `eu.pronode.prosopo.io`, which only resolves to EU nodes, and a retry after an error picks only from providers the provider list marks as EU. If the list marks none, the retry goes back to the EU name rather than the whole network. The detector prefetch follows the same rule. Without the option nothing changes.
