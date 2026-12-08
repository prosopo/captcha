---
"@prosopo/provider": patch
"@prosopo/types": minor
"@prosopo/types-database": patch
---

A request with a verified Web Bot Auth signature now keeps its signer on the session whatever happens to it next, not only when an Allow rule lets it straight through. Before, a signed agent that a site had set to be challenged lost its signer as soon as the rules had been checked, so the checks at verify time could not tell it apart from an unsigned bot.

Verify-time decision machines now receive two new optional inputs: `webBotAuthAgent`, the verified signer, and `matchedRule`, the access rule that routed the session. Both are also read back from the session at verify and carried onto escalated sessions. A machine can now see when a session came from a signed agent that the site asked to challenge rather than block.
