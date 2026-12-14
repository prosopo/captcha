# @prosopo/provider-compose

## 1.1.1
### Patch Changes

- 8928656: Every response from the provider's Caddy now carries `Access-Control-Allow-Origin`, including the ones Caddy writes itself (the crawler 403, rate-limit 429s and upstream errors). Before, those had no CORS header, so the browser hid the real status and the captcha widget only saw a CORS error with status 0. Rate limits are unchanged.

## 1.1.0
### Minor Changes

- dd3c8d0: Group the provider, provider-mock, oo, client-example-server, redis and mongo compose files and Caddyfiles into one versioned package per stack, so a deploy can pin the exact bundle it runs. Each package lints its own files.
