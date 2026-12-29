---
"@prosopo/provider": patch
"@prosopo/types": patch
"@prosopo/types-database": patch
"@prosopo/database": patch
"@prosopo/cli": patch
---

Serve every image captcha under ids made for that one challenge.

The captcha ids, content ids and image hashes a browser receives are now fresh random values each time, and the dataset id it receives is too. The provider keeps the link back to the real ids with the pending challenge and maps a submitted answer back before grading it. Answers are still stored under the real ids, so labelling and reporting are unchanged. An id that was not served in that challenge is refused and uses the challenge up.

Sealed image URLs can also carry a small image-processing instruction (a slight crop, brightness and contrast change, and re-encode), picked from a fixed number of variants per image so the CDN still caches them. It is off by default; `PROSOPO_ASSET_SEAL_VARIANTS` turns it on once the matching edge script is deployed. URLs sealed in the old format keep opening.
