---
"@prosopo/provider": patch
"@prosopo/database": patch
"@prosopo/types": patch
"@prosopo/cli": patch
"@prosopo/procaptcha-frictionless": patch
---

A detector session handed out by the provider now only works once, and only from the network it was handed to (the same /24 for IPv4, the same /64 for IPv6). Used from anywhere else, the session's detector results are not read and the visitor gets an image challenge, as happens today when a session has expired. Sessions handed out by the previous release are still accepted while it rolls over.

Every detector pool push now also changes which bundle each visitor is given. A push can carry the key for that mapping so every provider agrees; a provider given none makes its own.

The widget now asks for a fresh detector session for each widget on a page and each restart, instead of sharing one.
