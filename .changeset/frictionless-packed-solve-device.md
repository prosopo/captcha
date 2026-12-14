---
"@prosopo/provider": patch
"@prosopo/types": patch
"@prosopo/procaptcha-puzzle": patch
---

The provider now reads the behavioural data sent with the frictionless request in its packed form (`d`, `c2`) as well as the unpacked form, so the device reading on that request is no longer empty.

Type comments corrected: a puzzle event's `t` is epoch milliseconds, an icon-order event's `t` is milliseconds since the board was shown, and stored `behavioralDataPacked` holds unpacked collector arrays.
