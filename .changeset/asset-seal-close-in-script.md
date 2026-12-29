---
"@prosopo/provider": patch
---

The image CDN edge script now refuses unsealed image paths itself, when `PROSOPO_ASSET_SEAL_CLOSED` is `true`, instead of relying on a CDN edge rule. The CDN began checking edge rules after the script rewrites a sealed URL, so the rule blocked every captcha image. The script also loads the stable 0.13.0 edge SDK instead of the release candidate.
