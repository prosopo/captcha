# @prosopo/provider-compose

## 1.1.2
### Patch Changes

- aef11df: Tighten how the provider handles untrusted input.
  
  - Access rules and the not-found filter now look at the request path only, ignoring case, the same way Express picks a route. Before, a path in a different case, or a query string mentioning the health check, could skip access rules.
  - Custom email spam patterns now run on V8's linear-time regex engine, so no email address can make a pattern hang the server. Settings refuse patterns that engine cannot run (backreferences, large repeat counts), and the provider ignores any such stored pattern and logs a warning.
  - The spam email domain check now has an overall time limit, covering DNS lookups and a website that answers slowly, and it closes the connection as soon as response headers arrive.
  - Per-IP rate limits count every IPv6 address in one /64 as one client, and IPv4-mapped addresses as their IPv4 address.
  - Web Bot Auth signatures must cover `@authority` or `@target-uri`, so a signature cannot be reused on another host. Signer key fetches also refuse site-local and Teredo IPv6 addresses.
  - The cached access-rule lookup now keys on the Web Bot Auth agent and bypass key, so a request with one can no longer get the cached result of a request without it.
  - The JA4 fingerprint is ignored when the ClientHello header arrives more than once.
  - The nested frame document is not served as a top-level page, may only be framed by the inner page's own origin, and refuses inner URLs whose host is not a plain host name.
  - Caddy's per-site-key rate limit now counts each site key per client IP, so requests carrying another site's public key cannot use up that site's allowance.

## 1.1.1
### Patch Changes

- 8928656: Every response from the provider's Caddy now carries `Access-Control-Allow-Origin`, including the ones Caddy writes itself (the crawler 403, rate-limit 429s and upstream errors). Before, those had no CORS header, so the browser hid the real status and the captcha widget only saw a CORS error with status 0. Rate limits are unchanged.

## 1.1.0
### Minor Changes

- dd3c8d0: Group the provider, provider-mock, oo, client-example-server, redis and mongo compose files and Caddyfiles into one versioned package per stack, so a deploy can pin the exact bundle it runs. Each package lints its own files.
