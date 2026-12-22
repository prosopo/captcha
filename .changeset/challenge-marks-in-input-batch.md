---
"@prosopo/types": minor
"@prosopo/procaptcha-common": minor
"@prosopo/procaptcha-frictionless": patch
"@prosopo/procaptcha-puzzle": patch
"@prosopo/procaptcha-icon-order": patch
"@prosopo/procaptcha-pow": patch
"@prosopo/procaptcha": patch
"@prosopo/procaptcha-audio": patch
"@prosopo/procaptcha-bundle": patch
"@prosopo/provider": patch
"@prosopo/cli": patch
---

Every captcha widget now notes in the page's input record when a challenge opens and when its answer is sent. The puzzle also notes when the piece is picked up, moved by a key and let go. So the provider can read a puzzle or icon-order trail from that record, and it stops storing the separate trail when the record already has it. Widgets still send the separate trail for now, so older providers keep working.

The provider now stores only the part of the input record that an earlier answer from the same page has not already sent.
