---
"@prosopo/provider": patch
"@prosopo/database": patch
"@prosopo/types": patch
"@prosopo/types-database": patch
"@prosopo/api": patch
"@prosopo/procaptcha-frictionless": patch
"@prosopo/procaptcha-bundle": patch
---

Tighten how solves are recorded and how tokens are verified.

- A PoW solve that is sent on to a further challenge is now stored as escalated, so its token no longer verifies. It is only marked approved if no further challenge is served after all.
- A PoW challenge can now be submitted only once, even when several submits arrive at the same moment, and a late submit can no longer mark an already verified token as unverified again.
- An image challenge now remembers which site it was issued for, and a solution sent in for a different site is refused. Challenges issued before this release are still accepted.
- PoW, puzzle, icon-order and audio submits are refused when the site key in the request is not the one the challenge was issued for.
- Verifying an authenticated session now applies the site's block-at-verify access rules, like the other token types, and refuses sessions older than 10 minutes. In invisible mode the widget gets a fresh session instead of issuing a token from an old one, and still hands the site its token.
- When a provider is in maintenance mode, verify still checks the site's signature before approving.
- Self-hosted siteverify now gives a forwarded verify a deadline inside its own time budget, and answers not verified, instead of approving, when the provider it forwarded to does not answer in time.
