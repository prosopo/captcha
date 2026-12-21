---
"@prosopo/procaptcha-puzzle": patch
"@prosopo/procaptcha-icon-order": patch
"@prosopo/procaptcha-bundle": patch
"@prosopo/cli": patch
---

The puzzle and icon-order captchas now fire `open-callback` when a challenge opens, as the image captcha already did. In invisible mode they also ignore `execute()` while a challenge is on screen.

Pages that call `execute()` repeatedly until `open-callback` fires used to get a new puzzle every time, so users saw it swap out under them and could never finish it.
