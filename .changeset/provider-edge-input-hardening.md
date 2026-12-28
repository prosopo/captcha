---
"@prosopo/provider": patch
"@prosopo/types": patch
"@prosopo/web-bot-auth": patch
"@prosopo/provider-compose": patch
---

Tighten how the provider handles untrusted input.

- Access rules and the not-found filter now look at the request path only, ignoring case, the same way Express picks a route. Before, a path in a different case, or a query string mentioning the health check, could skip access rules.
- Custom email spam patterns now run on V8's linear-time regex engine, so no email address can make a pattern hang the server. Settings refuse patterns that engine cannot run (backreferences, large repeat counts), and the provider ignores any such stored pattern and logs a warning.
- The spam email domain check now has an overall time limit, covering DNS lookups and a website that answers slowly, and it closes the connection as soon as response headers arrive.
- Per-IP rate limits count every IPv6 address in one /64 as one client, and IPv4-mapped addresses as their IPv4 address.
- Web Bot Auth signatures must cover `@authority` or `@target-uri`, so a signature cannot be reused on another host. Signer key fetches also refuse site-local and Teredo IPv6 addresses.
- The cached access-rule lookup now keys on the Web Bot Auth agent and bypass key, so a request with one can no longer get the cached result of a request without it.
- The JA4 fingerprint is ignored when the ClientHello header arrives more than once.
- The nested frame document is not served as a top-level page, may only be framed by the inner page's own origin, and refuses inner URLs whose host is not a plain host name.
- Caddy's per-site-key rate limit now counts each site key per client IP, so requests carrying another site's public key cannot use up that site's allowance.
