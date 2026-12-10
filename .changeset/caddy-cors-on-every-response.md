---
"@prosopo/provider-compose": patch
---

Every response from the provider's Caddy now carries `Access-Control-Allow-Origin`, including the ones Caddy writes itself (the crawler 403, rate-limit 429s and upstream errors). Before, those had no CORS header, so the browser hid the real status and the captcha widget only saw a CORS error with status 0. Rate limits are unchanged.
