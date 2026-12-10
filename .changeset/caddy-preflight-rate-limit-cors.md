---
"@prosopo/provider-compose": patch
---

Provider Caddy no longer counts CORS preflights against the per-IP rate limit. Browsers never send the site key on a preflight, so every client preflight fell into the 30-per-6-seconds per-IP zone. Users sharing a mobile carrier IP were turned away with a 429 before the captcha could load. Caddy's own refusals on client routes (the crawler 403 and any 429) now carry `Access-Control-Allow-Origin`, so the browser shows the real status instead of a CORS error.
