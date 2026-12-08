---
"@prosopo/provider": patch
"@prosopo/util": patch
---

The spam-email check follows an email domain's HTTPS redirect. It now refuses to connect when the domain resolves to a private or reserved address. Before, only the domain name itself was checked, so a public domain pointing at an internal address was still requested. `@prosopo/util` exports `isReservedIPAddress` for this check.
