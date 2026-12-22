---
"@prosopo/provider": patch
"@prosopo/cli": patch
---

Rebuild the provider's behaviour decoder so it keeps the challenge marks, the page id and the "already sent up to" time in a solve's input batch. The previous build dropped them, so the provider stored the batch without marks and kept storing the separate puzzle and icon-order trails.
