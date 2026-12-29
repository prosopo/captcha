# @prosopo/web-bot-auth

## 0.1.18
### Patch Changes

- Updated dependencies [355efd3]
  - @prosopo/util@3.8.3

## 0.1.17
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

## 0.1.16
### Patch Changes

- d3c4e90: Only verify an allow-listed (authenticated) session for the site it was issued on, the same check every other captcha type already makes. Only fetch Web Bot Auth signer keys from public addresses: a signer name that resolves to a private, loopback or link-local address is refused when connecting, and a trailing dot no longer gets `localhost` past the host check.

## 0.1.15
### Patch Changes

- Updated dependencies [256d73d]
- Updated dependencies [d313dc4]
  - @prosopo/util@3.8.2

## 0.1.14
### Patch Changes

- Updated dependencies [4f0039f]
  - @prosopo/util@3.8.1

## 0.1.13
### Patch Changes

- Updated dependencies [91be3de]
  - @prosopo/util@3.8.0

## 0.1.12
### Patch Changes

- Updated dependencies [05c784b]
  - @prosopo/util@3.7.2

## 0.1.11
### Patch Changes

- 12c3097: `verifyWebBotAuth` now returns a failure reason instead of throwing in two cases: a `Signature-Agent` header whose URL cannot be parsed (`unparseable-signature-agent`), and a key directory that lists a `null` or non-object entry before the matching key (such entries are now skipped). Both come from outside, so they should be ordinary verification failures like every other bad input.
- Updated dependencies [206235c]
  - @prosopo/util@3.7.1

## 0.1.10
### Patch Changes

- Updated dependencies [2732f63]
  - @prosopo/util@3.7.0

## 0.1.9
### Patch Changes

- Updated dependencies [a191c21]
  - @prosopo/util@3.6.1

## 0.1.8
### Patch Changes

- 1ba238e: Add `joinUrl` and `stripTrailingSlashes` to `@prosopo/util` and use them instead of each package's own slash handling, so a base URL ending in `/` no longer produces a `//` path.
- Updated dependencies [1ba238e]
  - @prosopo/util@3.6.0

## 0.1.7
### Patch Changes

- cdea91f: Stop malformed input from turning into silent wrong values or unhandled throws. Numbers from env vars, headers, request fields and CLI flags are now parsed strictly: "12abc" is no longer read as 12, and an empty string is no longer read as 0. A bad request timestamp now gets a 400 response instead of a 500 or NaN. JSON reads name the file or source that was bad, and JSON writes no longer throw on bigints. Composite IP addresses and dates that cannot be read are now rejected instead of crashing or slipping through as an Invalid Date.

## 0.1.6
### Patch Changes

- cb7db6c: Accept the Web Bot Auth signatures that ChatGPT and Google's agents actually send. ChatGPT signs `@method` as well as `@authority`, and Google signs `@target-uri`, `@method` and one member of its `Signature-Agent` dictionary (`"signature-agent";key="g"`). The verifier only knew `@authority` and the whole `signature-agent` header, so every request from both was rejected as `bad-signature` — about 1,300 in the week to 2026-10-27 — and went through the ordinary captcha instead of the site's agent rules.
  
  The verifier now handles `@method`, `@target-uri`, `@path` and the `key` parameter. A signature covering anything else is rejected as `unsupported-component` rather than `bad-signature`, so the log says which it was.

## 0.1.5
### Patch Changes

- 2086040: Each kind of build now writes to its own folder under dist: dist/esm (vite ESM), dist/cjs (vite CommonJS), dist/types (declarations), dist/tsc (plain tsc), dist/bundle and dist/bundle-webpack (bundles) and dist/native (the Rust addons). Turbo caches each folder separately, so building one variant no longer overwrites or invalidates another. Package exports point at the new folders; anything importing a file from dist by path has to add the variant folder.
  
  The Rust addons are no longer committed. They are built into dist/native, in debug for development and tests and fully optimised when NODE_ENV=production, so building them now needs a Rust toolchain.
  
  Code that found the repo root or its certificates by climbing a fixed number of folders up from its own file now starts from its package's folder instead (new `packageDir` in @prosopo/util/node). The fixed count stopped working once the build output moved one folder deeper.

## 0.1.4
### Patch Changes

- 5bc4eba: Bump vite from 8.1.5 to 8.1.6 in /packages/web-bot-auth
- 46b97b7: Roll up the open Dependabot updates: express 5 (with `@types/express` 5), dotenv 18, undici 8, geolib 4, vitest 5, vite 8.1.6 everywhere, 17 minor and patch bumps (Babel, mongoose, i18next, ip-address, turbo and others), `@angular/router` in the Angular demo, and a GitHub Actions bump.
  
  The whole vitest family moves to 5.0.4, including `@vitest/coverage-v8`, because `@vitest/browser-playwright` 5 only works with vitest 5. The `@types/express-serve-static-core` override moves to 5.1.3 to match `@types/express` 5.
  
  `@prosopo/dotenv` now loads env files with `quiet: true`. Since dotenv 17, every load prints an "injected env" line to stderr unless told not to.

## 0.1.3
### Patch Changes

- 9ed0ac5: Web Bot Auth signatures are now held to the replay window the spec requires. A signature must carry `created`, `expires` and `tag="web-bot-auth"`. It is rejected if it was created in the future (allowing 5s of clock skew) or if it stays valid for more than 24 hours. Before this, a signature with no `expires` could be replayed forever.
  
  The signer key directory is fetched more carefully, since its URL comes from a request header:
  - The URL must be https and a public hostname. IP literals, localhost and dotless hosts are refused, except in test and development.
  - The fetch times out after 3s and does not follow redirects.
  - The body is capped at 64KiB.
  - The cache holds at most 1000 entries, each for at most 24 hours.

## 0.1.2
### Patch Changes

- a9141c3: Ship one copy of each crypto library in the widget instead of two or three.
  
  The bundle contained three separate copies of `@noble/hashes` and two of `@polkadot/util`, because different packages asked for different major versions and npm installed each one in its own folder. Same code, bundled repeatedly. The widget's eager payload drops by about 6KB gzipped.
  
  Two stale version pins caused it:
  
  - `@prosopo/util-crypto` asked for `@noble/hashes` 1.8.0 while its own dependencies `@noble/curves` and `@scure/sr25519` asked for 2.4.0, so npm installed both majors. Everything is now on 2.4.0. The v2 import paths changed (`@noble/hashes/sha256` is now `@noble/hashes/sha2.js`, `blake2b` is `blake2.js`); the functions themselves are unchanged.
  - `@prosopo/util-crypto` asked for `@polkadot/x-randomvalues` 13.5.7, which in turn demands exactly `@polkadot/util` 13.5.7. Every other package in the repo asks for 14.0.3, so npm put the old one in the shared folder and gave each package its own private copy of the new one. Bumping that single pin to 14.0.3 leaves one shared copy. As a side effect `@prosopo/util-crypto` now gets the `@scure/base` 2.4.0 it always asked for, rather than the 1.2.6 it was silently given.
  
  `@prosopo/keyring` no longer depends on `@polkadot/util-crypto`. It was used for one type, which `@prosopo/util-crypto` already exports.
  
  The repo root now names the versions the workspace standardises on (`@noble/hashes`, `@noble/curves`, `@scure/base`, `@scure/sr25519`), which is what keeps npm putting them in the shared folder. Older majors are still installed for the Polkadot web3 packages that require them; those load only in web3 mode and are unaffected.
  
  Covered by the existing test suites for each package, all passing unchanged.

## 0.1.1
### Patch Changes

- f4e4a83: chore(deps): roll up the open dependabot bumps (react 19.3, mongoose 9.10, @polkadot/util 14, redis 6, cron-parser 5, react-i18next 17 with i18next 26, @scure/base 2, cypress 16, rollup/babel plugin majors, vitest 4.1.11, angular 20.3.28, js-yaml)

## 0.1.0
### Minor Changes

- af267c2: Web Bot Auth verifier and an authenticated frictionless flow for pre-verified agents.
  
  **`@prosopo/web-bot-auth`** — a new package: an RFC 9421 HTTP Message Signatures verifier built on `@noble/curves/ed25519`, with no Cloudflare dependency. It parses `Signature-Agent` in both its bare-string and dictionary forms, resolves the signer's JWKS at `/.well-known/http-message-signatures-directory` honouring the response's cache-control TTL, and verifies the Ed25519 signature over the RFC 9421 signature base.
  
  **Provider fast path.** `/captcha/frictionless` returns `captchaType: authenticated` when a non-`deferToVerify` `AccessPolicyType.Allow` rule matches the request's user scope, and writes a session with `serverChecked: false`, `agent: true` and the issuing IP frozen for verify-time binding. Decrypt, bot score and the decision machine are all skipped. A verified `Signature-Agent` is one way to qualify — the userScope gains a `webBotAuthAgent` field, set only when signature verification succeeded so a rule scoped to a signer can never be matched by a spoofed header — but an IP CIDR, JA4, user agent, ASN or country rule qualifies the same way. A `Block` or `Restrict` on the same match set always wins, because severity outranks Allow.
  
  **`/client/authenticated/verify`.** A separate router with mandatory IP binding — the operator must forward the client IP (`API.AUTHENTICATED_IP_REQUIRED`) and it must match the one the session was issued to (`API.AUTHENTICATED_IP_MISMATCH`), so a leaked token cannot be replayed from elsewhere. Single use is enforced through `serverChecked`, and `captchaType` is checked so an ordinary captcha token cannot be redeemed on this route. `clientSessionId` correlation goes through the same `isClientSessionMismatch` helper as pow / image / puzzle, so the authenticated path cannot drift from the others.
  
  **Surface.** `AccessPolicyType.Allow` and `CaptchaType.authenticated`; `webBotAuthAgent` on the user scope (indexed, normalised at parse time to a lowercase scheme+host with no trailing slash); `Session.agent` / `Session.webBotAuthAgent` for the Traffic view's "pre-verified pass" filter; `submitAuthenticatedCaptchaVerify` on `ProviderApi` and the matching branch in `@prosopo/server.verifyProvider`; `AuthenticatedBadge` and a dispatch branch in `procaptcha-frictionless`.
  
  Three fixes the new end-to-end coverage turned up, each of which broke the flow outright:
  
  - `ipMatchesSession` compared the operator's parsed IP against the session's composite halves with `===`. A session read back from Mongo carries BSON (`Decimal128`, or `Long` on pre-migration records), not the `bigint` the type claims, so the comparison was false for every session that had been through the database — every legitimate redemption was rejected as `API.AUTHENTICATED_IP_MISMATCH`. Both halves are now normalised before comparison, and an unparseable half fails closed rather than defaulting to `0n`, so garbage still cannot match garbage.
  - `serverChecked` was never written onto the authenticated session, so "never set" and "consumed" were distinguishable only by an absence. It is now written as `false` at issuance.
  - `serverChecked` was missing from `SESSION_PROJECTION`. Left out, the single-use check reads `undefined` and an authenticated token verifies an unlimited number of times.
