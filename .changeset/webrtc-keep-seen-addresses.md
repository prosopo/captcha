---
"@prosopo/types": patch
"@prosopo/types-database": patch
"@prosopo/provider": patch
---

The WebRTC check now keeps the addresses the STUN probe saw, on every outcome, in a new `seenIps` field on the session. Before, it saved an address only when it differed from the HTTP request's address, so a match, or a STUN request of the other IP family, left no record of where the traffic came from.
