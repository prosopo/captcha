---
"@prosopo/provider": patch
"@prosopo/web-bot-auth": patch
"@prosopo/cli": patch
---

Only verify an allow-listed (authenticated) session for the site it was issued on, the same check every other captcha type already makes. Only fetch Web Bot Auth signer keys from public addresses: a signer name that resolves to a private, loopback or link-local address is refused when connecting, and a trailing dot no longer gets `localhost` past the host check.
