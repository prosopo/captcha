---
"@prosopo/types": patch
---

Raise the provider's per-IP limit on loading the detector bundle (`/client/detector/assign`) from 120 to 600 a minute. The limit is per client IP, and many real visitors can share one IP (mobile carriers, offices), so the old limit turned them away when about two of them loaded a page with the captcha each second. Measured on staging, one load costs about 20 ms of CPU, so a provider process serves about 50 a second. The new limit still lets one IP use at most a fifth of a process.
