---
"@prosopo/types": patch
"@prosopo/types-database": patch
"@prosopo/api": patch
"@prosopo/procaptcha-frictionless": patch
"@prosopo/provider": patch
---

When the widget cannot start its bot detector, it now says why. The frictionless request that goes out with an empty token carries the step that failed (the bundle request, a response with no bundle, or the page refusing to run the bundle), the error message, and any Content-Security-Policy directive the page reported blocking it. The provider stores this on the session.

Before this, a site whose page stopped the detector loading looked the same as a client that skipped it on purpose. Its visitors got an image captcha on every visit with no behaviour data, and the only trace of the cause was in each visitor's browser console.
