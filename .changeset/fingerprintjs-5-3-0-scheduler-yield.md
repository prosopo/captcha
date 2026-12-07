---
"@prosopo/fingerprint": patch
---

Bump the `@prosopo/fingerprintjs` submodule to 5.3.0 (prosopo/fingerprintjs#13, #14).

- Fingerprint collection pauses with `scheduler.yield()` where the browser has it, falling back to the old `MessageChannel` pause elsewhere. On a busy page it no longer waits behind the page's own work between sources: about 2.6 s down to 1.2 s with a 10x-slowed CPU, with no longer main-thread blocks.
- Merges upstream FingerprintJS 5.3.0, including its `isAndroid()` detection fix. That detection feeds the `fontPreferences`, `domBlockers` and `audioBaseLatency` components, so an Android browser the old check misclassified gets a new `visitorId`. It was unchanged on desktop Chrome and on Android Chrome 158.
