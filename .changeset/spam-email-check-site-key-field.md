---
"@prosopo/provider": patch
---

The spam-email check (`POST /v1/prosopo/provider/client/spam/email`) now takes the site key as `siteKey`, matching the rest of the API. `dapp` is still accepted so existing callers keep working. A request that sends both with different values is refused.
