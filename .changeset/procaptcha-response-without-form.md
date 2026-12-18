---
"@prosopo/procaptcha-common": patch
"@prosopo/procaptcha-bundle": patch
---

A widget that is not inside a `<form>` no longer logs "Parent form not found" after a solve. It keeps the `procaptcha-response` input in its own element instead, so the token can still be read from the page. Widgets inside a form behave as before.
