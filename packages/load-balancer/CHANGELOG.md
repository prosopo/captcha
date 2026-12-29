# @prosopo/load-balancer

## 2.13.9
### Patch Changes

- Updated dependencies [7b8e109]
- Updated dependencies [355efd3]
- Updated dependencies [070a7ed]
  - @prosopo/types@5.42.5
  - @prosopo/util@3.8.3
  - @prosopo/common@3.3.2

## 2.13.8
### Patch Changes

- Updated dependencies [8656ae9]
- Updated dependencies [37ff30a]
  - @prosopo/types@5.42.4
  - @prosopo/common@3.3.2

## 2.13.7
### Patch Changes

- Updated dependencies [aef11df]
- Updated dependencies [a0a331a]
  - @prosopo/types@5.42.3
  - @prosopo/common@3.3.2

## 2.13.6
### Patch Changes

- Updated dependencies [0d40796]
  - @prosopo/types@5.42.2
  - @prosopo/common@3.3.2

## 2.13.5
### Patch Changes

- Updated dependencies [de615ad]
- Updated dependencies [4d89269]
  - @prosopo/types@5.42.1
  - @prosopo/common@3.3.2

## 2.13.4
### Patch Changes

- Updated dependencies [abda5b1]
  - @prosopo/types@5.42.0
  - @prosopo/common@3.3.2

## 2.13.3
### Patch Changes

- Updated dependencies [81c3d08]
  - @prosopo/types@5.41.0
  - @prosopo/common@3.3.2

## 2.13.2
### Patch Changes

- Updated dependencies [7737f83]
  - @prosopo/types@5.40.0
  - @prosopo/common@3.3.2

## 2.13.1
### Patch Changes

- Updated dependencies [a7b2c42]
- Updated dependencies [f5d1c3d]
- Updated dependencies [9aca715]
  - @prosopo/types@5.39.0
  - @prosopo/common@3.3.2

## 2.13.0
### Minor Changes

- 7c8754d: Add a `region` widget option (`data-region="eu"`) that keeps a site's captcha traffic on provider nodes in one region.
  
  With `region: "eu"` the widget finds its provider through `eu.pronode.prosopo.io`, which only resolves to EU nodes, and a retry after an error picks only from providers the provider list marks as EU. If the list marks none, the retry goes back to the EU name rather than the whole network. The detector prefetch follows the same rule. Without the option nothing changes.

### Patch Changes

- Updated dependencies [cd7675f]
- Updated dependencies [dab9014]
- Updated dependencies [0d590bc]
- Updated dependencies [555198b]
- Updated dependencies [7c8754d]
  - @prosopo/types@5.38.0
  - @prosopo/common@3.3.2

## 2.12.4
### Patch Changes

- Updated dependencies [26150e5]
- Updated dependencies [256d73d]
- Updated dependencies [4e10911]
- Updated dependencies [d313dc4]
  - @prosopo/types@5.37.0
  - @prosopo/util@3.8.2
  - @prosopo/common@3.3.2

## 2.12.3
### Patch Changes

- Updated dependencies [fbf5921]
- Updated dependencies [4f0039f]
- Updated dependencies [663539c]
  - @prosopo/types@5.36.0
  - @prosopo/util@3.8.1
  - @prosopo/common@3.3.2

## 2.12.2
### Patch Changes

- Updated dependencies [1e3f6c3]
- Updated dependencies [91be3de]
- Updated dependencies [acdbc58]
- Updated dependencies [db707a9]
  - @prosopo/types@5.35.0
  - @prosopo/util@3.8.0
  - @prosopo/common@3.3.2

## 2.12.1
### Patch Changes

- Updated dependencies [b1c88ca]
- Updated dependencies [efd8f27]
- Updated dependencies [1f0cf4f]
- Updated dependencies [45944f7]
- Updated dependencies [5998160]
- Updated dependencies [793fe2a]
- Updated dependencies [05c784b]
  - @prosopo/types@5.34.0
  - @prosopo/util@3.7.2
  - @prosopo/common@3.3.2

## 2.12.0
### Minor Changes

- 32fe779: `isVerified` still answers `verified: false` when the provider or the provider list times out, and now also sets `timedOut: true` so a caller that fails open on an unanswered verify can tell a timeout from a rejection. A new optional `providerListTimeoutMs` server setting bounds the provider-list fetch, and `findProvider` / `getProviders` accept a timeout for it.
  
  The self-hosted `/siteverify` now answers a timed-out verify with `timedOut: true` and a neutral score of 0.5 (`TIMED_OUT_VERIFY_SCORE`) instead of 0, which read as a confident human.

### Patch Changes

- Updated dependencies [8ae0d52]
- Updated dependencies [2259e3a]
- Updated dependencies [32fe779]
- Updated dependencies [2d029db]
  - @prosopo/types@5.33.0
  - @prosopo/common@3.3.2

## 2.11.42
### Patch Changes

- Updated dependencies [820cfb4]
  - @prosopo/types@5.32.7
  - @prosopo/common@3.3.2

## 2.11.41
### Patch Changes

- Updated dependencies [869afe9]
  - @prosopo/types@5.32.6
  - @prosopo/common@3.3.2

## 2.11.40
### Patch Changes

- Updated dependencies [39f7f5d]
- Updated dependencies [72a65e0]
  - @prosopo/types@5.32.5
  - @prosopo/common@3.3.2

## 2.11.39
### Patch Changes

- Updated dependencies [84cc501]
- Updated dependencies [73f2e14]
  - @prosopo/types@5.32.4
  - @prosopo/common@3.3.2

## 2.11.38
### Patch Changes

- Updated dependencies [2fa0548]
- Updated dependencies [1a51d8b]
  - @prosopo/types@5.32.3
  - @prosopo/common@3.3.2

## 2.11.37
### Patch Changes

- Updated dependencies [da603f4]
  - @prosopo/types@5.32.2
  - @prosopo/common@3.3.2

## 2.11.36
### Patch Changes

- Updated dependencies [a06ca60]
  - @prosopo/types@5.32.1
  - @prosopo/common@3.3.2

## 2.11.35
### Patch Changes

- Updated dependencies [55da81f]
  - @prosopo/types@5.32.0
  - @prosopo/common@3.3.2

## 2.11.34
### Patch Changes

- Updated dependencies [1f29d99]
- Updated dependencies [adabe50]
  - @prosopo/types@5.31.0
  - @prosopo/common@3.3.2

## 2.11.33
### Patch Changes

- Updated dependencies [a7a60f4]
- Updated dependencies [b877bd4]
  - @prosopo/types@5.30.0
  - @prosopo/common@3.3.2

## 2.11.32
### Patch Changes

- Updated dependencies [93620d4]
  - @prosopo/types@5.29.1
  - @prosopo/common@3.3.2

## 2.11.31
### Patch Changes

- 818c669: A provider verifying a token it issued itself no longer fetches the provider list first. That fetch was only needed to decide whether to forward the request elsewhere, and when the list endpoint was slow every such verify waited for the full fetch timeout.
  
  Once the provider list has loaded, callers no longer wait on it again. An expired list is refreshed in the background while the previous one keeps being served, and a failed refresh keeps serving the previous list and tries again 30 seconds later, instead of discarding it so the next caller has to fetch from scratch.
- Updated dependencies [88aa878]
- Updated dependencies [89c3078]
- Updated dependencies [206235c]
- Updated dependencies [5345619]
- Updated dependencies [2e606df]
- Updated dependencies [f7e7ea0]
- Updated dependencies [8c68a26]
- Updated dependencies [c677fb6]
  - @prosopo/types@5.29.0
  - @prosopo/util@3.7.1
  - @prosopo/common@3.3.2

## 2.11.30
### Patch Changes

- Updated dependencies [624db1a]
  - @prosopo/types@5.28.2
  - @prosopo/common@3.3.2

## 2.11.29
### Patch Changes

- Updated dependencies [b2e3f27]
  - @prosopo/types@5.28.1
  - @prosopo/common@3.3.2

## 2.11.28
### Patch Changes

- Updated dependencies [2732f63]
- Updated dependencies [fc89f02]
  - @prosopo/util@3.7.0
  - @prosopo/types@5.28.0
  - @prosopo/common@3.3.2

## 2.11.27
### Patch Changes

- Updated dependencies [e1cb7f4]
- Updated dependencies [7caad4c]
- Updated dependencies [6b96e77]
- Updated dependencies [a191c21]
  - @prosopo/types@5.27.0
  - @prosopo/util@3.6.1
  - @prosopo/common@3.3.2

## 2.11.26
### Patch Changes

- 1ba238e: Add `joinUrl` and `stripTrailingSlashes` to `@prosopo/util` and use them instead of each package's own slash handling, so a base URL ending in `/` no longer produces a `//` path.
- Updated dependencies [d9520ea]
- Updated dependencies [1ba238e]
  - @prosopo/types@5.26.0
  - @prosopo/util@3.6.0
  - @prosopo/common@3.3.2

## 2.11.25
### Patch Changes

- Updated dependencies [b80b627]
- Updated dependencies [007f43c]
  - @prosopo/types@5.25.0
  - @prosopo/common@3.3.2

## 2.11.24
### Patch Changes

- Updated dependencies [91ef450]
- Updated dependencies [7c58be4]
- Updated dependencies [cdea91f]
- Updated dependencies [f679760]
- Updated dependencies [cf9a1bb]
- Updated dependencies [ec4ed10]
  - @prosopo/types@5.24.0
  - @prosopo/common@3.3.2

## 2.11.23
### Patch Changes

- Updated dependencies [bea67d6]
  - @prosopo/types@5.23.1
  - @prosopo/common@3.3.2

## 2.11.22
### Patch Changes

- Updated dependencies [ae0fc8d]
- Updated dependencies [77fdb57]
  - @prosopo/types@5.23.0
  - @prosopo/common@3.3.2

## 2.11.21
### Patch Changes

- Updated dependencies [8bf0957]
  - @prosopo/types@5.22.0
  - @prosopo/common@3.3.2

## 2.11.20
### Patch Changes

- Updated dependencies [b18a733]
- Updated dependencies [fb7e3ec]
- Updated dependencies [25a151e]
  - @prosopo/types@5.21.0
  - @prosopo/common@3.3.2

## 2.11.19
### Patch Changes

- Updated dependencies [23ef59a]
- Updated dependencies [b52263f]
  - @prosopo/types@5.20.2
  - @prosopo/common@3.3.2

## 2.11.18
### Patch Changes

- Updated dependencies [f019ec4]
  - @prosopo/types@5.20.1
  - @prosopo/common@3.3.2

## 2.11.17
### Patch Changes

- 1966fc1: Bump the npm-minor-and-patch group across 1 directory with 15 updates
- Updated dependencies [1966fc1]
- Updated dependencies [c69b636]
- Updated dependencies [78107d9]
- Updated dependencies [d6cc6fe]
- Updated dependencies [77bd891]
- Updated dependencies [76b6edd]
  - @prosopo/common@3.3.2
  - @prosopo/types@5.20.0

## 2.11.16
### Patch Changes

- 2086040: Each kind of build now writes to its own folder under dist: dist/esm (vite ESM), dist/cjs (vite CommonJS), dist/types (declarations), dist/tsc (plain tsc), dist/bundle and dist/bundle-webpack (bundles) and dist/native (the Rust addons). Turbo caches each folder separately, so building one variant no longer overwrites or invalidates another. Package exports point at the new folders; anything importing a file from dist by path has to add the variant folder.
  
  The Rust addons are no longer committed. They are built into dist/native, in debug for development and tests and fully optimised when NODE_ENV=production, so building them now needs a Rust toolchain.
  
  Code that found the repo root or its certificates by climbing a fixed number of folders up from its own file now starts from its package's folder instead (new `packageDir` in @prosopo/util/node). The fixed count stopped working once the build output moved one folder deeper.
- Updated dependencies [2086040]
- Updated dependencies [915f30b]
  - @prosopo/common@3.3.1
  - @prosopo/types@5.19.0

## 2.11.15
### Patch Changes

- Updated dependencies [159766a]
  - @prosopo/types@5.18.0
  - @prosopo/common@3.3.0

## 2.11.14
### Patch Changes

  - @prosopo/types@5.17.1
  - @prosopo/common@3.3.0

## 2.11.13
### Patch Changes

- 46b97b7: Roll up the open Dependabot updates: express 5 (with `@types/express` 5), dotenv 18, undici 8, geolib 4, vitest 5, vite 8.1.6 everywhere, 17 minor and patch bumps (Babel, mongoose, i18next, ip-address, turbo and others), `@angular/router` in the Angular demo, and a GitHub Actions bump.
  
  The whole vitest family moves to 5.0.4, including `@vitest/coverage-v8`, because `@vitest/browser-playwright` 5 only works with vitest 5. The `@types/express-serve-static-core` override moves to 5.1.3 to match `@types/express` 5.
  
  `@prosopo/dotenv` now loads env files with `quiet: true`. Since dotenv 17, every load prints an "injected env" line to stderr unless told not to.
- d2148c8: Errors now carry a fixed code and a site instead of a translation key.
  
  Every error is a `ProsopoError` with a `code` from one list in
  `@prosopo/common` (`ERROR_CODES`) and an `errorSite` such as `PROV-12`, which
  names the one place it was thrown. Together they make the `errorId`, e.g.
  `SITE_KEY_INVALID:PROV-31`, which the widget shows after the message so a
  screenshot is enough to find the throw.
  
  What a client sees:
  
  - A public error (bad site key, blocked network, and so on) sends its code,
    English message, data and errorId.
  - Anything else sends only `BACKEND_ERROR:<site>` (or `FRONTEND_ERROR:<site>`
    from the widget) and a status. Internal details never leave the server.
  
  The provider no longer translates errors. The widget looks up
  `ERRORS.<CODE>` in its catalogue and falls back to the English message. The
  old error classes (`ProsopoApiError`, `ProsopoEnvError` and the rest), the
  `key`/`messageEn` fields and `localiseErrorMessage` are gone.
  
  Other changes in behaviour:
  
  - An error with no specific code is a hidden 500.
  - Errors no longer log themselves when they are created. The server logs each
    unhandled one once: 5xx as errors, 4xx at debug.
  - An invalid PoW signature is a 401 instead of a 500.
  - `stringifyBigInts` returns a copy instead of changing its input, so frozen
    error context can be logged.
  - The provider's last hand-written error replies now use the same error body.
    These were the missing-header 401s, the access-policy block, autoBan, the
    metrics 401/403 and the rate limiter. The rate limiter answers with a new
    public `RATE_LIMITED` (429) code.
- Updated dependencies [46b97b7]
- Updated dependencies [d2148c8]
- Updated dependencies [2bcf2fe]
  - @prosopo/common@3.3.0
  - @prosopo/types@5.17.0

## 2.11.12
### Patch Changes

  - @prosopo/common@3.2.3
  - @prosopo/types@5.16.3

## 2.11.11
### Patch Changes

- Updated dependencies [03df637]
  - @prosopo/types@5.16.2
  - @prosopo/common@3.2.2

## 2.11.10
### Patch Changes

  - @prosopo/common@3.2.1
  - @prosopo/types@5.16.1

## 2.11.9
### Patch Changes

- Updated dependencies [f8eddf7]
- Updated dependencies [0bd0230]
  - @prosopo/types@5.16.0
  - @prosopo/common@3.2.0

## 2.11.8
### Patch Changes

- Updated dependencies [1f36456]
- Updated dependencies [0e02b4b]
  - @prosopo/types@5.15.1
  - @prosopo/common@3.1.65

## 2.11.7
### Patch Changes

- Updated dependencies [4570692]
  - @prosopo/types@5.15.0
  - @prosopo/common@3.1.64

## 2.11.6
### Patch Changes

- Updated dependencies [b299a91]
- Updated dependencies [e13d7a8]
- Updated dependencies [270395d]
  - @prosopo/types@5.14.0
  - @prosopo/common@3.1.63

## 2.11.5
### Patch Changes

- Updated dependencies [1c13037]
- Updated dependencies [f961dab]
- Updated dependencies [7d57d2a]
- Updated dependencies [dcb691b]
- Updated dependencies [80b7780]
- Updated dependencies [dd4c27c]
  - @prosopo/types@5.13.0
  - @prosopo/common@3.1.62

## 2.11.4
### Patch Changes

- 70fcefd: `retryWithBackoff` now fails straight away with a clear "maxAttempts must be a positive integer" error when `maxAttempts` is 0, negative, fractional or NaN. Before, it never ran the function and threw a confusing `Error("undefined")`.
- Updated dependencies [ede4352]
- Updated dependencies [2145922]
- Updated dependencies [06784d0]
- Updated dependencies [06784d0]
  - @prosopo/types@5.12.0
  - @prosopo/common@3.1.61

## 2.11.3
### Patch Changes

- Updated dependencies [254bc05]
  - @prosopo/types@5.11.1

## 2.11.2
### Patch Changes

- e5aefc6: Stop re-downloading the provider list on every server-side verification.
  
  `ProsopoServer.isVerified` only needs the list to find the one provider that minted the token, but it called `loadBalancer` directly, which fetches the list fresh every time. The package already had a cached `getProviders`, and the verify path was the one caller not using it.
  
  That fetch was measured at 201 ms (p50, and flat — 216 ms at p90) inside the production `siteverify` lambda, on a total invocation of 376 ms. It is a 5.6 KB file listing eight providers that changes when the fleet does, and it was being downloaded roughly 360,000 times a day.
  
  `getProviders` is now keyed by environment *and* ipMode — the `ipv4`/`ipv6` sections of the list carry different urls to the dual-stack default, so they can't share a cache entry — and it ages entries out after five minutes, matching the `cache-control: max-age=300` the list is served with.
  
  A new `findProvider` does the lookup. On a miss it reloads the list once before giving up, so a pronode added part-way through the TTL still verifies the tokens it has already minted. That reload is rate-limited to once every ten seconds, because `providerUrl` is read from the token and an unknown url is a miss too — without the floor, a caller could put the fetch back on every request.
- 5375d10: The provider-list fetch in `loadBalancer` now gives up after 10 seconds (overridable via a new optional third argument). `@prosopo/server` calls it on every `isVerified`, so a stalled provider-list endpoint used to hold the site owner's verification request open for the runtime's default timeout (about five minutes in Node). Browsers without `AbortSignal.timeout` keep the old unbounded behaviour.
- Updated dependencies [59b7e87]
- Updated dependencies [b5e55a6]
- Updated dependencies [0c8678e]
- Updated dependencies [b77c5f4]
- Updated dependencies [dab0338]
  - @prosopo/types@5.11.0
  - @prosopo/common@3.1.60

## 2.11.1
### Patch Changes

- Updated dependencies [fda0eba]
- Updated dependencies [1728cd0]
- Updated dependencies [20542d8]
- Updated dependencies [eebe6ee]
  - @prosopo/types@5.10.2

## 2.11.0
### Minor Changes

- f13bea8: Let a deployment supply its own provider list with `PROSOPO_PROVIDER_LIST`.
  
  There was no supported way to point the widget at providers you run. The only lever was
  `PROSOPO_PROVIDER_URL_DEVELOPMENT`, which is read solely when the environment is `development`, and the widget takes
  that environment from `NODE_ENV` at build time. So redirecting a bundle meant building it as a development bundle:
  unminified, ~1.9 MB across chunks instead of ~1.4 MB, with rate limiting implications if anyone copied the same setting
  onto their provider. Building with `NODE_ENV=production` silently ignored the variable and sent the widget back to
  Prosopo's fleet, with nothing in the output to say so.
  
  `PROSOPO_PROVIDER_LIST` is environment-independent, so `production` stays correct everywhere. It short-circuits both
  halves of discovery — the `/healthz` call that picks a node, and the list `@prosopo/server` matches a token against —
  so a self-hosted deployment makes no request to Prosopo at all.
  
  Two forms, because one node and several have different needs:
  
  ```bash
  PROSOPO_PROVIDER_LIST=https://captcha1.example.com,https://captcha2.example.com
  PROSOPO_PROVIDER_LIST='{"one":{"address":"5Abc...","url":"https://captcha1.example.com","datasetId":"","weight":3}}'
  ```
  
  The JSON form is the exact shape `provider-list.prosopo.io` serves, parsed by the same `convertHostedProvider`, so
  weights and the `ipv4` / `ipv6` sub-lists behave identically. The bare-URL form fills in placeholder `address` and
  `datasetId`, neither of which is load-bearing on this path — the DNS-routed production path already passes a constant
  for `address`, and clients stopped sending `datasetId`.
  
  Because it returns a list rather than one URL, a multi-provider override gets weighted selection and real failover:
  `getRandomProviderFromList` can now exclude a node that just errored and pick a different one, which with a single
  development URL degraded to retrying the same node.
  
  Details worth knowing:
  
  - Trailing slashes are stripped. A token embeds the provider URL it was minted against and the verifier matches by
    exact string, so `https://host/` and `https://host` must not disagree.
  - A malformed value is ignored and normal discovery resumes rather than throwing, so a deployment-time typo cannot
    take every captcha on a page down with it.
  - The env read lives in its own module holding nothing else. Parsing needs `convertHostedProvider` from `balancer.ts`,
    and `balancer.ts` needs the read — putting both in one file would create an import cycle, which this package has
    already lost a release to when a cycle between chunks broke the widget at load.
  - `PROSOPO_PROVIDER_URL_DEVELOPMENT` is untouched and still works for local development.
  
  Verified by building a production bundle with the override set: `defaultEnvironment` stays `production`, the bundle is
  minified, and the override is baked in.

### Patch Changes

- Updated dependencies [4c9b84b]
  - @prosopo/types@5.10.1

## 2.10.50
### Patch Changes

- a9141c3: Stop loading zod before the widget can draw itself. Takes another 13KB gzipped off the critical path.
  
  zod is 14KB gzipped and it was being downloaded and parsed before the checkbox appeared, because six small things on the startup path happened to use it:
  
  - two lists of strings in `@prosopo/logger` (log levels, output format)
  - two lists of strings in `@prosopo/locale` (language codes, translation keys)
  - two lists of two strings in `@prosopo/types` (start mode, challenge placement)
  - one four-field object in `@prosopo/load-balancer` (a provider entry)
  - an `instanceof ZodError` check in `@prosopo/common`
  - `INPUT_LIMITS`, a plain table of numbers, that happened to live in the same file as zod-based string builders
  
  None of these need a validation library. They are now plain TypeScript: a list, a type, and where input is untrusted, a one-line guard. `INPUT_LIMITS` moved to its own file so reading it no longer drags the builders along.
  
  zod has not gone anywhere — the real request and response schemas in `@prosopo/types` still use it, and still validate exactly as before. It now arrives with the code that needs it, after the widget is on screen, rather than in front of it.
  
  Two API changes for anyone importing these directly:
  
  - `LanguageSchema`, `TranslationKeysSchema`, `StartModeSchema` and `Placement` are no longer exported as zod schemas. Use `isLanguage()`, `isStartMode()`, `isPlacement()` to check a value, and `LanguageCodes`, `translationKeys`, `StartModes`, `Placements` for the lists.
  - `isZodError()` now recognises a zod error by its name rather than `instanceof`. That is strictly more tolerant: the name still matches when an error crosses a realm boundary or comes from a second copy of zod, which `instanceof` misses — it was already the fallback arm of the same check.
  
  Two behaviour notes: a malformed entry in the fetched provider list now throws a plain `Error` naming the entry, where it used to throw an untranslated zod error; and the language codes accepted are unchanged.
  
  Covered by the existing suites for every package touched (types, types-database, locale, logger, common, load-balancer, all five procaptcha packages, api, cli, api-express-router, server, and the provider's 1322 unit tests), all passing. The built bundle was also loaded in a real browser: the widget renders from the first eight chunks, zod arrives in the second wave, and the provider's error came back translated into German.
- Updated dependencies [a9141c3]
- Updated dependencies [a9141c3]
  - @prosopo/common@3.1.59
  - @prosopo/types@5.10.0

## 2.10.49
### Patch Changes

  - @prosopo/common@3.1.58
  - @prosopo/types@5.9.2

## 2.10.48
### Patch Changes

- Updated dependencies [a22069d]
  - @prosopo/types@5.9.1
  - @prosopo/common@3.1.57

## 2.10.47
### Patch Changes

- Updated dependencies [a606f54]
- Updated dependencies [0f23010]
  - @prosopo/types@5.9.0

## 2.10.46
### Patch Changes

- Updated dependencies [be25974]
  - @prosopo/types@5.8.5

## 2.10.45
### Patch Changes

- Updated dependencies [f4e4a83]
- Updated dependencies [c386199]
- Updated dependencies [d4e9425]
- Updated dependencies [0be8838]
  - @prosopo/common@3.1.56
  - @prosopo/types@5.8.4

## 2.10.44
### Patch Changes

- Updated dependencies [028a158]
- Updated dependencies [3958046]
- Updated dependencies [028a158]
  - @prosopo/types@5.8.3
  - @prosopo/common@3.1.55

## 2.10.43
### Patch Changes

- 0d479f9: Let the development provider URL be set with an environment variable.
  
  In development the widget looked for its provider at a hardcoded
  `https://localhost:9229`. That is right when the page and the provider share a
  machine and wrong as soon as they do not: a phone or an iOS simulator loading
  the demo over the LAN resolves `localhost` to itself, never reaches the
  provider, and reports the site key as unregistered — which is a confusing way
  to be told the request went nowhere.
  
  `PROSOPO_PROVIDER_URL_DEVELOPMENT` now overrides it, so that case can be
  pointed at the host actually running the provider. Unset, it still defaults to
  `https://localhost:9229`, so existing setups are unaffected. Staging and
  production resolve through their DNS-routed endpoints and ignore it.
- Updated dependencies [477b4e7]
- Updated dependencies [e4d6f06]
  - @prosopo/types@5.8.2

## 2.10.42
### Patch Changes

- Updated dependencies [0c1f301]
- Updated dependencies [32d286d]
  - @prosopo/types@5.8.1

## 2.10.41
### Patch Changes

- Updated dependencies [929d99b]
- Updated dependencies [934fa5d]
- Updated dependencies [27f525e]
- Updated dependencies [af267c2]
  - @prosopo/types@5.8.0

## 2.10.40
### Patch Changes

- Updated dependencies [6f57ee9]
- Updated dependencies [d288371]
  - @prosopo/types@5.7.0
  - @prosopo/common@3.1.54

## 2.10.39
### Patch Changes

- 89dd38a: chore(deps): batch the outstanding dependabot bumps into one upgrade
  
  Rolls up dependabot PRs #3112, #3127-#3134 and #3159. Majors: `mongoose`
  8 -> 9, `bson` 6 -> 7, `@noble/curves` 1 -> 2, `@polkadot/util-crypto`
  13 -> 14, `@typegoose/auto-increment` 4 -> 5, `@babel/preset-env` 7 -> 8,
  `@types/jsdom` 21 -> 30, `@types/bcrypt` 5 -> 6, `@actions/github` 6 -> 9,
  `testcontainers` 11 -> 12. The rest are minor/patch.
  
  Code changes the majors forced:
  - `@noble/curves` v2 requires `.js` specifiers and renamed the point API,
    so `secp256k1.ProjectivePoint.fromHex(...).toRawBytes()` becomes
    `secp256k1.Point.fromBytes(...).toBytes()`, `RistrettoPoint` becomes
    `ristretto255.Point`, and `abstract/utils` moves to `utils.js`.
  - mongoose 9 drops `RootFilterQuery` (now `QueryFilter`), no longer sets
    `background: true` on schema indexes by default, and no longer declares
    `id` on `Document`, which un-hid a mismatch between
    `updateDappUserCommitment`'s `Hash` parameter and the `string` `id` it
    filters on.
  - mongoose 9 rejects an aggregation-pipeline update (an array) unless the
    call passes `updatePipeline: true`, so the six pipeline writes in
    `ProviderDatabase` now opt in explicitly.
  - mongoose 9's `castUpdate` throws on a `$setOnInsert` key inside `$set`.
    `storeUserImageCaptchaSolution` passed its record straight in as the
    update, and mongoose's `moveImmutableProperties` mutates that object on
    an upsert -- adding the very `$setOnInsert` key the record then carried
    into `CentralDbStreamer.streamImageRecord`. Image records stopped
    reaching the central DB (the streamer is fire-and-forget, so it only
    logged) and signup verification returned 500. The update is now an
    explicit `$set` over a shallow copy.
  - `@prosopo/database` moves from mongodb 6.20 to 7.5 to match the driver
    mongoose 9 pulls, so bson 7 is the only copy resolvable in the package.
  - `vitest`/`@vitest/coverage-v8` go to 4.1.11 alongside dependabot's
    `@vitest/spy` bump; leaving them at 4.1.10 installed a second copy of
    `@vitest/spy` and broke type inference in the provider test utils.
- Updated dependencies [89dd38a]
- Updated dependencies [80f73c1]
- Updated dependencies [8a670d3]
  - @prosopo/common@3.1.53
  - @prosopo/types@5.6.0

## 2.10.38
### Patch Changes

- Updated dependencies [a62b994]
- Updated dependencies [a447afa]
  - @prosopo/types@5.5.3

## 2.10.37
### Patch Changes

- Updated dependencies [458cf17]
  - @prosopo/types@5.5.2

## 2.10.36
### Patch Changes

- Updated dependencies [0a88895]
  - @prosopo/types@5.5.1

## 2.10.35
### Patch Changes

- d7a0a64: Fix provider URL matcher

## 2.10.34
### Patch Changes

- Updated dependencies [eb34de6]
  - @prosopo/types@5.5.0

## 2.10.33
### Patch Changes

- Updated dependencies [4b1cb19]
  - @prosopo/types@5.4.0
  - @prosopo/common@3.1.52

## 2.10.32
### Patch Changes

- Updated dependencies [b30ad41]
  - @prosopo/types@5.3.0

## 2.10.31
### Patch Changes

- Updated dependencies [68a9b41]
- Updated dependencies [ce5a3d7]
  - @prosopo/types@5.2.6
  - @prosopo/common@3.1.51

## 2.10.30
### Patch Changes

- Updated dependencies [6411f64]
  - @prosopo/types@5.2.5

## 2.10.29
### Patch Changes

- Updated dependencies [c629c01]
  - @prosopo/types@5.2.4

## 2.10.28
### Patch Changes

- Updated dependencies [7faca4d]
- Updated dependencies [c971ef7]
  - @prosopo/types@5.2.3

## 2.10.27
### Patch Changes

- Updated dependencies [ae475a5]
  - @prosopo/types@5.2.2

## 2.10.26
### Patch Changes

- Updated dependencies [35f640f]
  - @prosopo/types@5.2.1

## 2.10.25
### Patch Changes

- Updated dependencies [234c737]
  - @prosopo/types@5.2.0

## 2.10.24
### Patch Changes

- Updated dependencies [ee5d250]
  - @prosopo/types@5.1.2

## 2.10.23
### Patch Changes

- Updated dependencies [cec44bb]
  - @prosopo/types@5.1.1

## 2.10.22
### Patch Changes

- Updated dependencies [0def557]
  - @prosopo/types@5.1.0

## 2.10.21
### Patch Changes

- Updated dependencies [216f8cd]
  - @prosopo/types@5.0.4

## 2.10.20
### Patch Changes

- Updated dependencies [16dbab0]
- Updated dependencies [063e69d]
  - @prosopo/types@5.0.3
  - @prosopo/common@3.1.50

## 2.10.19
### Patch Changes

- Updated dependencies [d6cb841]
  - @prosopo/types@5.0.2

## 2.10.18
### Patch Changes

- Updated dependencies [9fec7bd]
- Updated dependencies [2aabe73]
- Updated dependencies [bcef918]
  - @prosopo/common@3.1.49
  - @prosopo/types@5.0.1

## 2.10.17
### Patch Changes

- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [6f19cde]
  - @prosopo/types@5.0.0

## 2.10.16
### Patch Changes

- e14fce6: chore(deps): bump vite to 6.4.3 and mongoose to 8.24.1, and adjust types for the mongoose 8.24 Document/ObjectId changes
- Updated dependencies [103318c]
- Updated dependencies [270a8d8]
- Updated dependencies [e14fce6]
  - @prosopo/types@4.10.0
  - @prosopo/common@3.1.48

## 2.10.15
### Patch Changes

- Updated dependencies [a0cb39e]
  - @prosopo/types@4.9.12

## 2.10.14
### Patch Changes

- Updated dependencies [b9ca0e7]
- Updated dependencies [fde6896]
  - @prosopo/types@4.9.11
  - @prosopo/common@3.1.47

## 2.10.13
### Patch Changes

- a39c4ec: fix(load-balancer): retry healthz with exponential backoff and stop falling back to the load-balanced hostname
  
  `resolvePinnedUrl` previously swallowed any healthz failure (network error, non-2xx, malformed body) and returned the load-balanced hostname (`pronode.prosopo.io`). That hostname isn't a registered on-chain provider, so the verify path rejected every token minted through this fallback with `Provider not found`. The tab-scoped promise cache made it worse: one healthz blip at page load poisoned every subsequent captcha attempt in that tab.
  
  Now:
  
  - Healthz is retried with full-jitter exponential backoff (3 attempts total, 250ms/500ms base, 2s cap) before surfacing the error.
  - On terminal failure the pin cache entry is evicted and the error is thrown, so `providerRetry` in `@prosopo/procaptcha-common` can fall through to `getRandomProviderFromList` (which picks a specific on-chain provider and bypasses healthz entirely).
  - Extracted a small `retryWithBackoff` helper in the same package for the backoff maths.

## 2.10.12
### Patch Changes

- Updated dependencies [0a4f902]
  - @prosopo/types@4.9.10

## 2.10.11
### Patch Changes

  - @prosopo/common@3.1.46
  - @prosopo/types@4.9.9

## 2.10.10
### Patch Changes

  - @prosopo/common@3.1.45

## 2.10.9
### Patch Changes

- Updated dependencies [85e8857]
  - @prosopo/types@4.9.8
  - @prosopo/common@3.1.44

## 2.10.8
### Patch Changes

- Updated dependencies [8bde5df]
  - @prosopo/types@4.9.7

## 2.10.7
### Patch Changes

- b3f351b: fix(procaptcha): random provider re-selection + backoff on error fallback
  
  When a provider errored, the widget retried the same DNS-routed endpoint immediately and in a tight loop. A fleet of widgets whose provider was unhealthy could therefore accidentally DDoS the provider fleet — retrying the same (possibly-down) endpoint as fast as the event loop allowed.
  
  The error-fallback path now:
  
  - **Re-selects a different provider on retry.** The first attempt still hits the DNS-routed endpoint (unchanged happy path, preserves session stickiness). On a retry the widget picks a random provider straight from the provider list (`getRandomProviderFromList`), weighted by provider capacity and excluding the URL that just failed. In development the list holds only the single local provider, so a retry simply re-targets that provider.
  - **Backs off between retries.** `providerRetry` now waits an exponential-backoff-with-full-jitter delay (0.5s → 1s → 2s → 4s …, capped at 10s) before retrying, so a down provider is no longer hammered and a fleet of clients that all errored at once don't reconverge into a thundering herd.
  
  Applies to the image, PoW and puzzle managers and the frictionless detection flow. New shared `ProviderSelectRetryContext` type; `BotDetectionFunction` gains an optional retry-context argument.
- Updated dependencies [b3f351b]
- Updated dependencies [17bc76e]
  - @prosopo/types@4.9.6

## 2.10.6
### Patch Changes

- Updated dependencies [6cb3218]
  - @prosopo/types@4.9.5

## 2.10.5
### Patch Changes

- Updated dependencies [de12b31]
- Updated dependencies [770954b]
  - @prosopo/types@4.9.4

## 2.10.4
### Patch Changes

- Updated dependencies [18d0287]
  - @prosopo/types@4.9.3

## 2.10.3
### Patch Changes

- Updated dependencies [7a434e0]
  - @prosopo/types@4.9.2
  - @prosopo/common@3.1.43

## 2.10.2
### Patch Changes

- Updated dependencies [8986976]
- Updated dependencies [970bca2]
  - @prosopo/types@4.9.1
  - @prosopo/common@3.1.42

## 2.10.1
### Patch Changes

- 6a7b122: Allow a client to send a captcha verify request to any pronode: a provider that did not issue the token now forwards the verification to the issuing provider (decoded from the token's providerUrl, SSRF-guarded against the known provider list) and returns its response, mirroring the AWS Lambda verify endpoint. Falls back to local verification when this node is the issuer, the provider list can't be loaded, or the issuer can't be determined.
- Updated dependencies [dfb0c53]
- Updated dependencies [11f1e8c]
- Updated dependencies [b166037]
- Updated dependencies [1111ff2]
  - @prosopo/common@3.1.41
  - @prosopo/types@4.9.0

## 2.10.0
### Minor Changes

- 12cd0a6: Replace client-side weighted-random provider selection with static DNS endpoints.
  
  - Removed the `providerSelectEntropy` field from `DetectorResult`, `Session`, the
    Mongoose `SessionRecordSchema` (including its standalone index), and every
    call-site that threaded it through frictionless / image / pow / puzzle flows.
  - Removed `FrictionlessManager.hostVerified` and its decision-machine call site
    — there's nothing to verify when the DNS layer picks the host.
  - `getRandomActiveProvider(env)` now returns the per-environment static DNS
    endpoint (`pronode.prosopo.io` family) instead of fetching the provider list
    and weighted-selecting. The entropy parameter is gone.
  - `getProcaptchaRandomActiveProvider` is now a thin re-export so widget packages
    keep importing from `procaptcha-common`.
  - `FrontendProvider.datasetId` is dropped; `CaptchaRequestBody.datasetId` is
    optional. The server falls back to its own most-recently-uploaded dataset
    (`env.datasetId`, populated from `db.getMostRecentDatasetId()` at startup) —
    clients can't pin a dataset under DNS routing because they don't know which
    pronode they'll hit.
  - Removed dead `setProviderLoader` / `prefetchProviders` / `selectWeightedProvider`
    plumbing from `@prosopo/load-balancer`. The server's cacheFile-based loader
    setup in `startProviderApi` goes with them.
  - `getRandomActiveProvider` now hits `/healthz` on the global hostname once per
    page load, reads the responding pronode's identity from the JSON body, and
    pins subsequent captcha calls to that pronode (`https://pronodeN.prosopo.io`)
    so session creation and submission land on the same backend. Falls back to
    the dual-stack global hostname when `/healthz` is unreachable.
  - `/healthz` now returns `{ ok: true, host: <pronode-identity> }` instead of
    `"OK"` to support the above pinning.
  - CORS preflight is now cached for 24h (`maxAge: 86400`) — previously the
    browser refired an OPTIONS preflight before every captcha call because
    the custom `Prosopo-Site-Key` / `Prosopo-User` headers make the request
    non-simple and the default `maxAge` is 5s.
- 12cd0a6: Add ipv4-only / ipv6-only provider DNS routing via `data-ipv4` / `data-ipv6`.
  
  Dapps that need to pin captcha traffic to a single IP stack can now do so:
  
  ```html
  <div class="procaptcha" data-sitekey="..." data-ipv4="true"></div>
  ```
  
  What happens under the hood:
  
  - The widget reads `data-ipv4` / `data-ipv6` (or the matching `ipv4` / `ipv6`
    booleans on `ProcaptchaRenderOptions` / explicit `render(...)`) and threads
    them through `ProcaptchaConfigSchema`.
  - `pickIpMode(config)` resolves them into an `IpMode` (`"ipv4"` / `"ipv6"` /
    `undefined`); `ipv4` wins if both are set.
  - The frictionless / image / pow / puzzle managers pass the `IpMode` into
    `getProcaptchaRandomActiveProvider`, which calls `/healthz` on the matching
    single-stack global hostname (`ipv4.pronode.prosopo.io` or
    `ipv6.pronode.prosopo.io`) and pins subsequent captcha calls to
    `ipv4.pronodeN.prosopo.io` / `ipv6.pronodeN.prosopo.io`. The dual-stack
    cache and the single-stack caches are kept separate.
  - `convertHostedProvider` now accepts an optional `IpMode` and, when set,
    selects the matching `ipv4` / `ipv6` sub-object from the provider-list JSON.
    Top-level `ipv4` / `ipv6` keys are skipped by default so existing dual-stack
    callers keep working.
  - New helpers in `@prosopo/load-balancer`: `IpMode`, `stripIpModeLabel`,
    `getProviderHostname`.
  
  Coordinated with the matching `captcha-private` change that publishes the
  `ipv4` / `ipv6` sub-objects to S3.

### Patch Changes

- Updated dependencies [12cd0a6]
- Updated dependencies [12cd0a6]
  - @prosopo/types@4.8.0

## 2.9.21
### Patch Changes

- Updated dependencies [bb98af1]
  - @prosopo/types@4.7.4

## 2.9.20
### Patch Changes

- Updated dependencies [89ab6fc]
- Updated dependencies [0f3750b]
  - @prosopo/types@4.7.3

## 2.9.19
### Patch Changes

- Updated dependencies [edcd450]
- Updated dependencies [5295c4b]
  - @prosopo/types@4.7.2
  - @prosopo/common@3.1.40

## 2.9.18
### Patch Changes

- Updated dependencies [46fedf4]
  - @prosopo/types@4.7.1

## 2.9.17
### Patch Changes

- Updated dependencies [3a46191]
- Updated dependencies [dde23e8]
  - @prosopo/types@4.7.0

## 2.9.16
### Patch Changes

- Updated dependencies [4626340]
  - @prosopo/types@4.6.1

## 2.9.15
### Patch Changes

- Updated dependencies [55b1388]
  - @prosopo/types@4.6.0
  - @prosopo/common@3.1.39

## 2.9.14
### Patch Changes

- Updated dependencies [9b91e85]
- Updated dependencies [c80a05b]
  - @prosopo/types@4.5.0

## 2.9.13
### Patch Changes

- Updated dependencies [f69724f]
- Updated dependencies [3973078]
  - @prosopo/types@4.4.1

## 2.9.12
### Patch Changes

- Updated dependencies [bc3813d]
- Updated dependencies [4d05e3f]
  - @prosopo/types@4.4.0

## 2.9.11
### Patch Changes

- Updated dependencies [b03dad1]
  - @prosopo/types@4.3.1

## 2.9.10
### Patch Changes

- Updated dependencies [a1d60db]
- Updated dependencies [2392aaf]
  - @prosopo/types@4.3.0
  - @prosopo/common@3.1.38

## 2.9.9
### Patch Changes

- Updated dependencies [6c26669]
- Updated dependencies [f7f9ec5]
  - @prosopo/types@4.2.1

## 2.9.8
### Patch Changes

- Updated dependencies [0fd81af]
  - @prosopo/common@3.1.37

## 2.9.7
### Patch Changes

- Updated dependencies [20cae63]
- Updated dependencies [4d9923e]
  - @prosopo/types@4.2.0

## 2.9.6
### Patch Changes

- Updated dependencies [d351362]
  - @prosopo/types@4.1.4

## 2.9.5
### Patch Changes

- Updated dependencies [e2711ae]
- Updated dependencies [5786629]
  - @prosopo/types@4.1.3
  - @prosopo/common@3.1.36

## 2.9.4
### Patch Changes

  - @prosopo/types@4.1.2

## 2.9.3
### Patch Changes

- Updated dependencies [91958da]
  - @prosopo/types@4.1.1
  - @prosopo/common@3.1.35

## 2.9.2
### Patch Changes

- Updated dependencies [6a741ce]
  - @prosopo/types@4.1.0

## 2.9.1
### Patch Changes

- 4aae4e6: Pull the frictionless POST critical path down by ~340ms on the test
  hardware via four focused changes:
  
  - **Inline Signer.** `@polkadot/extension-base/page/Signer` is now a
    static import in `ExtensionWeb2`. It's 0.5KB on disk but its dynamic
    import was costing ~190ms of network round-trip; inlining removes
    one separate chunk fetch + parse from the critical path.
  
  - **Pre-warm the CryptoWorker.** `CryptoWorkerManager` gains a public
    `prewarm()` that actually spawns the Worker and lets its script
    parse during chunk-load time. Previously the call at module load
    only instantiated the manager class; the worker itself spun up
    lazily on the first `runTask`, putting the ~500ms worker module-eval
    inside the first `createAccount()` call. Now it overlaps with chunk
    loading and is hot by the time it's needed.
  
  - **Prefetch providers at module load with an env-keyed cache.**
    `prefetchProviders` and `getRandomActiveProvider` share an in-flight
    `Promise<HardcodedProvider[]>` keyed by environment, so a module-load
    prefetch and the later `customDetectBot` Promise.all reuse the same
    network call. `procaptcha-frictionless` triggers the prefetch from
    module-import time using `PROSOPO_DEFAULT_ENVIRONMENT` (browser-safe
    `typeof process` guard + `EnvironmentTypesSchema.safeParse`), so the
    HTTP fetch overlaps with chunk download instead of running as part
    of the detection Promise.all.
  
  - **Lazy-load the three captcha solvers.** `ProcaptchaFrictionless`
    no longer statically imports `Procaptcha`, `ProcaptchaPuzzle`, and
    `ProcaptchaPow`; each is `await import(...)` at the point the
    frictionless response picks a type. Two of the three wrappers used
    to be dead weight in the initial bundle; now only the chosen solver
    is downloaded, after the frictionless POST has fired. Pulls ~64KB
    of solver UI (chosen wrapper + Emotion dev runtime + builder + lazy
    shim) out of the initial captchaRenderer chunk.
  
  Combined with the earlier worker-related changes, the frictionless POST
  on the puzzle-implicit test page is now ~1290ms vs ~1630ms before this
  batch, and ~6500ms in the original baseline. The remaining floor is
  dominated by the BotScoreWorker's obfuscated bundle parse + run.
- Updated dependencies [3c0be68]
- Updated dependencies [f9ea09d]
- Updated dependencies [d865319]
- Updated dependencies [753304b]
- Updated dependencies [8bb7286]
- Updated dependencies [f9ea09d]
- Updated dependencies [4aae4e6]
- Updated dependencies [4993813]
  - @prosopo/types@4.0.0
  - @prosopo/common@3.1.34

## 2.9.0
### Minor Changes

- 33a6c57: Provider speed ups

### Patch Changes

- Updated dependencies [819ed95]
  - @prosopo/types@3.16.1

## 2.8.40
### Patch Changes

- Updated dependencies [f6a4402]
- Updated dependencies [99dfb44]
  - @prosopo/types@3.16.0

## 2.8.39
### Patch Changes

- Updated dependencies [3e54c0a]
  - @prosopo/types@3.15.0

## 2.8.38
### Patch Changes

- Updated dependencies [946a8ba]
- Updated dependencies [5614814]
  - @prosopo/types@3.14.1
  - @prosopo/common@3.1.33

## 2.8.37
### Patch Changes

- Updated dependencies [fc514dd]
- Updated dependencies [42650db]
  - @prosopo/types@3.14.0
  - @prosopo/common@3.1.32

## 2.8.36
### Patch Changes

- Updated dependencies [4a9c518]
  - @prosopo/common@3.1.31

## 2.8.35
### Patch Changes

  - @prosopo/types@3.13.3

## 2.8.34
### Patch Changes

  - @prosopo/types@3.13.2

## 2.8.33
### Patch Changes

  - @prosopo/types@3.13.1

## 2.8.32
### Patch Changes

- Updated dependencies [e6d9553]
  - @prosopo/types@3.13.0

## 2.8.31
### Patch Changes

- 730c61e: Speed up captcha
- Updated dependencies [d5082a9]
- Updated dependencies [e1ea65f]
- Updated dependencies [c316257]
  - @prosopo/types@3.12.3

## 2.8.30
### Patch Changes

- Updated dependencies [adb89a6]
  - @prosopo/types@3.12.2
  - @prosopo/common@3.1.30

## 2.8.29
### Patch Changes

- Updated dependencies [c5ee492]
- Updated dependencies [a90eb54]
  - @prosopo/common@3.1.29
  - @prosopo/types@3.12.1

## 2.8.28
### Patch Changes

- 676c5f2: Use HTTPS in developmentwq
- Updated dependencies [676c5f2]
- Updated dependencies [feaca02]
  - @prosopo/types@3.12.0

## 2.8.27
### Patch Changes

- Updated dependencies [8148587]
  - @prosopo/types@3.11.1

## 2.8.26
### Patch Changes

- Updated dependencies [7f6ffc5]
  - @prosopo/types@3.11.0

## 2.8.25
### Patch Changes

- Updated dependencies [93fa086]
  - @prosopo/types@3.10.2

## 2.8.24
### Patch Changes

- Updated dependencies [cde7550]
  - @prosopo/types@3.10.1

## 2.8.23
### Patch Changes

- Updated dependencies [ad6d622]
  - @prosopo/types@3.10.0

## 2.8.22
### Patch Changes

- Updated dependencies [ff58a70]
  - @prosopo/types@3.9.0

## 2.8.21
### Patch Changes

- Updated dependencies [d2431cd]
  - @prosopo/types@3.8.4

## 2.8.20
### Patch Changes

- Updated dependencies [bd6995b]
  - @prosopo/types@3.8.3

## 2.8.19
### Patch Changes

- Updated dependencies [9633e58]
  - @prosopo/types@3.8.2

## 2.8.18
### Patch Changes

- Updated dependencies [f52a5c1]
  - @prosopo/types@3.8.1

## 2.8.17
### Patch Changes

- 0a38892: feat/cross-os-testing
- a8faa9a: bump license year
- 3acc333: Release 3.3.0
- Updated dependencies [3acc333]
- Updated dependencies [0a38892]
- Updated dependencies [1ee3d80]
- Updated dependencies [a8faa9a]
- Updated dependencies [7543d17]
- Updated dependencies [3acc333]
  - @prosopo/types@3.8.0
  - @prosopo/common@3.1.28

## 2.8.16
### Patch Changes

- Updated dependencies [141e462]
  - @prosopo/types@3.7.2

## 2.8.15
### Patch Changes

- Updated dependencies [345b25b]
  - @prosopo/types@3.7.1

## 2.8.14
### Patch Changes

- Updated dependencies [ce70a2b]
- Updated dependencies [c2b940f]
- Updated dependencies [f6b5094]
  - @prosopo/types@3.7.0
  - @prosopo/common@3.1.27

## 2.8.13
### Patch Changes

- 7d5eb3f: bump
- Updated dependencies [7d5eb3f]
  - @prosopo/common@3.1.26
  - @prosopo/types@3.6.4

## 2.8.12
### Patch Changes

- 93d92a7: little bump for publish all
- Updated dependencies [93d92a7]
  - @prosopo/common@3.1.25
  - @prosopo/types@3.6.3

## 2.8.11
### Patch Changes

- 8ee8434: bump node engines to 24 and npm version to 11
- cfee479: make @prosopo/config a dev dep
- Updated dependencies [8ee8434]
- Updated dependencies [cfee479]
  - @prosopo/common@3.1.24
  - @prosopo/types@3.6.2

## 2.8.10
### Patch Changes

- e926831: mega mini bump for all to trigger publish all
- Updated dependencies [e926831]
  - @prosopo/config@3.1.23
  - @prosopo/common@3.1.23
  - @prosopo/types@3.6.1

## 2.8.9
### Patch Changes

- 8ce9205: Change engine requirements
- b6e98b2: Run npm audit
- Updated dependencies [15ae7cf]
- Updated dependencies [bb5f41c]
- Updated dependencies [8ce9205]
- Updated dependencies [df79c03]
- Updated dependencies [b6e98b2]
  - @prosopo/types@3.6.0
  - @prosopo/common@3.1.22
  - @prosopo/config@3.1.22

## 2.8.8
### Patch Changes

- Updated dependencies [8f1773a]
  - @prosopo/types@3.5.11

## 2.8.7
### Patch Changes

- Updated dependencies [cb8ab85]
  - @prosopo/types@3.5.10

## 2.8.6
### Patch Changes

- 005ce66: Split load balancer into URL fn and getter fn for private repo
- b58046d: Export fn
  
   #Please enter a summary for your changes.
- Updated dependencies [43907e8]
- Updated dependencies [7101036]
  - @prosopo/types@3.5.9

## 2.8.5
### Patch Changes

- Updated dependencies [e5c259d]
  - @prosopo/types@3.5.8

## 2.8.4
### Patch Changes

- Updated dependencies [c9d8fdf]
- Updated dependencies [b8185a4]
  - @prosopo/common@3.1.21
  - @prosopo/config@3.1.21
  - @prosopo/types@3.5.7

## 2.8.3
### Patch Changes

- Updated dependencies [5d11a81]
  - @prosopo/types@3.5.6

## 2.8.2
### Patch Changes

- Updated dependencies [494c5a8]
  - @prosopo/types@3.5.5

## 2.8.1
### Patch Changes

- Updated dependencies [08ff50f]
  - @prosopo/types@3.5.4

## 2.8.0
### Minor Changes

- 04d0f1a: weighted random provider selection

### Patch Changes

- Updated dependencies [1e3a838]
  - @prosopo/config@3.1.20
  - @prosopo/common@3.1.20
  - @prosopo/types@3.5.3

## 2.7.12
### Patch Changes

- 5659b24: Release 3.4.4
- Updated dependencies [f912439]
- Updated dependencies [5659b24]
  - @prosopo/common@3.1.19
  - @prosopo/types@3.5.2
  - @prosopo/util@3.1.4
  - @prosopo/config@3.1.19

## 2.7.11
### Patch Changes

- 50c4120: Release 3.4.3
- Updated dependencies [52cd544]
- Updated dependencies [b117ba3]
- Updated dependencies [50c4120]
  - @prosopo/types@3.5.1
  - @prosopo/common@3.1.18
  - @prosopo/util@3.1.3
  - @prosopo/config@3.1.18

## 2.7.10
### Patch Changes

- 618703f: Release 3.4.2
- Updated dependencies [618703f]
- Updated dependencies [e20ad6b]
  - @prosopo/common@3.1.17
  - @prosopo/types@3.5.0
  - @prosopo/util@3.1.2
  - @prosopo/config@3.1.17

## 2.7.9
### Patch Changes

- 11303d9: Release 3.4.0
- 18cb28b: Release 3.4.1
- Updated dependencies [11303d9]
- Updated dependencies [18cb28b]
- Updated dependencies [11303d9]
  - @prosopo/common@3.1.16
  - @prosopo/types@3.4.1
  - @prosopo/util@3.1.1
  - @prosopo/config@3.1.16

## 2.7.8
### Patch Changes

- f3f7aec: Release 3.4.0
- Updated dependencies [f3f7aec]
- Updated dependencies [6768f14]
  - @prosopo/common@3.1.15
  - @prosopo/types@3.4.0
  - @prosopo/util@3.1.0
  - @prosopo/config@3.1.15

## 2.7.7
### Patch Changes

- Release 3.3.1
- 0824221: Release 3.2.4
- Updated dependencies [97edf3f]
- Updated dependencies
- Updated dependencies [0824221]
  - @prosopo/types@3.3.0
  - @prosopo/common@3.1.14
  - @prosopo/util@3.0.17
  - @prosopo/config@3.1.14

## 2.7.6
### Patch Changes

- 008d112: Release 3.3.0
- Updated dependencies [509be28]
- Updated dependencies [008d112]
  - @prosopo/types@3.2.1
  - @prosopo/common@3.1.13
  - @prosopo/util@3.0.16
  - @prosopo/config@3.1.13

## 2.7.5
### Patch Changes

- 0824221: Release 3.2.4
- Updated dependencies [cf48565]
- Updated dependencies [0824221]
  - @prosopo/types@3.2.0
  - @prosopo/common@3.1.12
  - @prosopo/util@3.0.15
  - @prosopo/config@3.1.12

## 2.7.4
### Patch Changes

- 1a23649: Release 3.2.3
- Updated dependencies [0d1a33e]
- Updated dependencies [0d1a33e]
- Updated dependencies [1a23649]
  - @prosopo/types@3.1.4
  - @prosopo/common@3.1.11
  - @prosopo/util@3.0.14
  - @prosopo/config@3.1.11

## 2.7.3
### Patch Changes

- 657a827: Release 3.2.2
- Updated dependencies [657a827]
  - @prosopo/common@3.1.10
  - @prosopo/types@3.1.3
  - @prosopo/util@3.0.13
  - @prosopo/config@3.1.10

## 2.7.2
### Patch Changes

- 4440947: fix type-only tsc compilation
- 7bdaca6: Release 3.2.1
- Updated dependencies [4440947]
- Updated dependencies [7bdaca6]
- Updated dependencies [809b984]
- Updated dependencies [1249ce0]
- Updated dependencies [809b984]
  - @prosopo/common@3.1.9
  - @prosopo/types@3.1.2
  - @prosopo/util@3.0.12
  - @prosopo/config@3.1.9

## 2.7.1
### Patch Changes

- 1f980c4: Fix types mismatch in decryption
- 6fe8570: Release 3.2.0
- Updated dependencies [1f980c4]
- Updated dependencies [6fe8570]
  - @prosopo/types@3.1.1
  - @prosopo/common@3.1.8
  - @prosopo/util@3.0.11
  - @prosopo/config@3.1.8

## 2.7.0
### Minor Changes

- 8bdc7f0: Using detector to select provider

### Patch Changes

- f304be9: Release 3.1.13
- Updated dependencies [f304be9]
- Updated dependencies [8bdc7f0]
  - @prosopo/common@3.1.7
  - @prosopo/types@3.1.0
  - @prosopo/util@3.0.10
  - @prosopo/config@3.1.7

## 2.6.21
### Patch Changes

- Updated dependencies [9eed772]
  - @prosopo/config@3.1.6
  - @prosopo/common@3.1.6
  - @prosopo/types@3.0.10

## 2.6.20
### Patch Changes

- 6960643: lint detect missing and unneccessary imports
- Updated dependencies [6960643]
  - @prosopo/common@3.1.5
  - @prosopo/types@3.0.9

## 2.6.19
### Patch Changes

- Updated dependencies [30e7d4d]
  - @prosopo/config@3.1.5
  - @prosopo/common@3.1.4
  - @prosopo/types@3.0.8

## 2.6.18
### Patch Changes

- Updated dependencies [44ffda2]
- Updated dependencies [a49b538]
  - @prosopo/config@3.1.4
  - @prosopo/common@3.1.3
  - @prosopo/types@3.0.7

## 2.6.17
### Patch Changes

- 828066d: remove empty test npm scripts, add missing npm test scripts
- 91bbe87: configure typecheck before bundle for vue packages
- 91bbe87: make typecheck script always recompile
- 346e092: NODE_ENV default to "development"
- 5d36e05: remove tsc --force
- Updated dependencies [828066d]
- Updated dependencies [df4e030]
- Updated dependencies [91bbe87]
- Updated dependencies [3ef4fd2]
- Updated dependencies [91bbe87]
- Updated dependencies [346e092]
- Updated dependencies [5d36e05]
  - @prosopo/common@3.1.2
  - @prosopo/types@3.0.6
  - @prosopo/config@3.1.3

## 2.6.16
### Patch Changes

- eb71691: configure typecheck before bundle for vue packages
- eb71691: make typecheck script always recompile
- Updated dependencies [eb71691]
- Updated dependencies [eb71691]
  - @prosopo/common@3.1.1
  - @prosopo/types@3.0.5
  - @prosopo/config@3.1.2

## 2.6.15
### Patch Changes

- 3573f0b: fix npm scripts bundle command
- 3573f0b: build using vite, typecheck using tsc
- efd8102: Add tests for unwrap error helper
- 3573f0b: standardise all vite based npm scripts for bundling
- Updated dependencies [93d5e50]
- Updated dependencies [3573f0b]
- Updated dependencies [3573f0b]
- Updated dependencies [efd8102]
- Updated dependencies [93d5e50]
- Updated dependencies [63519d7]
- Updated dependencies [f29fc7e]
- Updated dependencies [3573f0b]
- Updated dependencies [2d0dd8a]
  - @prosopo/types@3.0.4
  - @prosopo/common@3.1.0
  - @prosopo/config@3.1.1

## 2.6.14
### Patch Changes

- Updated dependencies [b0d7207]
  - @prosopo/types@3.0.3

## 2.6.13
### Patch Changes

- Updated dependencies [745cc89]
  - @prosopo/config@3.1.0

## 2.6.12
### Patch Changes

- Updated dependencies [5619b4b]
  - @prosopo/config@3.0.1

## 2.6.11
### Patch Changes

- Updated dependencies [f682f0c]
  - @prosopo/types@3.0.2
  - @prosopo/common@3.0.2

## 2.6.10
### Patch Changes

  - @prosopo/common@3.0.1
  - @prosopo/types@3.0.1

## 2.6.9
### Patch Changes

- Updated dependencies [64b5bcd]
  - @prosopo/common@3.0.0
  - @prosopo/types@3.0.0
  - @prosopo/config@3.0.0

## 2.6.8
### Patch Changes

- Updated dependencies [aee3efe]
  - @prosopo/types@2.10.0

## 2.6.7
### Patch Changes

- 86c22b8: structured logging
- Updated dependencies [86c22b8]
  - @prosopo/common@2.7.2
  - @prosopo/types@2.9.1
  - @prosopo/config@2.6.1

## 2.6.6
### Patch Changes

- Updated dependencies [30bb383]
  - @prosopo/types@2.9.0
  - @prosopo/common@2.7.1

## 2.6.5
### Patch Changes

- Updated dependencies [8f0644a]
  - @prosopo/common@2.7.0
  - @prosopo/types@2.8.0

## 2.6.4

### Patch Changes

- Updated dependencies [04cc7ee]
  - @prosopo/common@2.6.1
  - @prosopo/types@2.7.1

## 2.6.3

### Patch Changes

- Updated dependencies [6e1aef6]
  - @prosopo/types@2.7.0

## 2.6.2

### Patch Changes

- Updated dependencies [6ff193a]
  - @prosopo/types@2.6.2

## 2.6.1

### Patch Changes

- Updated dependencies [52feffc]
  - @prosopo/types@2.6.1

## 2.6.0

### Minor Changes

- a0bfc8a: bump all pkg versions since independent versioning applied

### Patch Changes

- Updated dependencies [a0bfc8a]
  - @prosopo/config@2.6.0
  - @prosopo/common@2.6.0
  - @prosopo/types@2.6.0
