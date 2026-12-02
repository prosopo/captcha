---
"@prosopo/util-crypto": minor
"@prosopo/provider": patch
"@prosopo/server": patch
---

JWT verification now allows 5 seconds of clock skew on `nbf`, `iat` and `exp` (exported as `CLOCK_SKEW_LEEWAY_SECONDS`), so a token from a machine whose clock is slightly ahead or behind is no longer rejected. The provider's task lock and the client record sync also tolerate that skew. The 30 second allowance for future-dated captcha tokens is kept for now under a named constant, and drops to the shared value once a fleet clock-drift alert exists.
