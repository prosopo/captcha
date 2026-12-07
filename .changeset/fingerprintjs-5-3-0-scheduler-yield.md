---
"@prosopo/fingerprint": patch
---

Bump the `@prosopo/fingerprintjs` submodule to 5.3.0 (prosopo/fingerprintjs#13, #14, #15). Fingerprint collection on a page that is still loading now takes about 55 ms instead of about 325 ms, and about 0.6 s instead of 1.2 s with a 10x-slowed CPU.

- Collection pauses with `scheduler.yield()` where the browser has it, so it no longer waits behind the page's own work between sources.
- In Chromium, the font measurements no longer wait for the page's `<body>`: the measuring iframe goes straight into `<html>`. Other browsers still wait, because Firefox doesn't lay out an iframe outside `<body>`.
- The idle wait before collection is shorter (`delayFallback` 3 instead of 50), and the `userAgentData` request starts before it.
- Merges upstream FingerprintJS 5.3.0, including its `isAndroid()` detection fix. That detection feeds the `fontPreferences`, `domBlockers` and `audioBaseLatency` components, so an Android browser the old check misclassified gets a new `visitorId`. It was unchanged on desktop Chrome and on Android Chrome 158. The speed changes leave `visitorId` unchanged in Chromium, Firefox and WebKit.
