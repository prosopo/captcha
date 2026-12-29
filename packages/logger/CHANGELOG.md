# @prosopo/logger

## 2.1.17
### Patch Changes

- Updated dependencies [355efd3]
  - @prosopo/util@3.8.3

## 2.1.16
### Patch Changes

- Updated dependencies [256d73d]
- Updated dependencies [d313dc4]
  - @prosopo/util@3.8.2

## 2.1.15
### Patch Changes

- Updated dependencies [4f0039f]
  - @prosopo/util@3.8.1

## 2.1.14
### Patch Changes

- Updated dependencies [91be3de]
  - @prosopo/util@3.8.0

## 2.1.13
### Patch Changes

- Updated dependencies [05c784b]
  - @prosopo/util@3.7.2

## 2.1.12
### Patch Changes

- 206235c: Redact credential fields and connection-string passwords from log output.
- Updated dependencies [206235c]
  - @prosopo/util@3.7.1

## 2.1.11
### Patch Changes

- Updated dependencies [2732f63]
  - @prosopo/util@3.7.0

## 2.1.10
### Patch Changes

- Updated dependencies [a191c21]
  - @prosopo/util@3.6.1

## 2.1.9
### Patch Changes

- Updated dependencies [1ba238e]
  - @prosopo/util@3.6.0

## 2.1.8
### Patch Changes

- cdea91f: Stop malformed input from turning into silent wrong values or unhandled throws. Numbers from env vars, headers, request fields and CLI flags are now parsed strictly: "12abc" is no longer read as 12, and an empty string is no longer read as 0. A bad request timestamp now gets a 400 response instead of a 500 or NaN. JSON reads name the file or source that was bad, and JSON writes no longer throw on bigints. Composite IP addresses and dates that cannot be read are now rejected instead of crashing or slipping through as an Invalid Date.
- Updated dependencies [cdea91f]
  - @prosopo/util@3.5.0

## 2.1.7
### Patch Changes

- 1966fc1: Bump the npm-minor-and-patch group across 1 directory with 15 updates
- Updated dependencies [1966fc1]
- Updated dependencies [f13677e]
  - @prosopo/util@3.4.0

## 2.1.6
### Patch Changes

- 2086040: Each kind of build now writes to its own folder under dist: dist/esm (vite ESM), dist/cjs (vite CommonJS), dist/types (declarations), dist/tsc (plain tsc), dist/bundle and dist/bundle-webpack (bundles) and dist/native (the Rust addons). Turbo caches each folder separately, so building one variant no longer overwrites or invalidates another. Package exports point at the new folders; anything importing a file from dist by path has to add the variant folder.
  
  The Rust addons are no longer committed. They are built into dist/native, in debug for development and tests and fully optimised when NODE_ENV=production, so building them now needs a Rust toolchain.
  
  Code that found the repo root or its certificates by climbing a fixed number of folders up from its own file now starts from its package's folder instead (new `packageDir` in @prosopo/util/node). The fixed count stopped working once the build output moved one folder deeper.
- Updated dependencies [2086040]
  - @prosopo/util@3.3.17

## 2.1.5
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
  - @prosopo/util@3.3.16

## 2.1.4
### Patch Changes

- Updated dependencies [1f36456]
  - @prosopo/util@3.3.15

## 2.1.3
### Patch Changes

- Updated dependencies [a17e8eb]
  - @prosopo/util@3.3.14

## 2.1.2
### Patch Changes

- Updated dependencies [de6bb08]
- Updated dependencies [8d7ba8c]
- Updated dependencies [995e954]
  - @prosopo/util@3.3.13

## 2.1.1
### Patch Changes

- Updated dependencies [0d29dde]
  - @prosopo/util@3.3.12

## 2.1.0
### Minor Changes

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

### Patch Changes

- Updated dependencies [a9141c3]
  - @prosopo/util@3.3.11

## 2.0.10
### Patch Changes

- Updated dependencies [ae121df]
  - @prosopo/util@3.3.10

## 2.0.9
### Patch Changes

- Updated dependencies [6f57ee9]
  - @prosopo/util@3.3.9

## 2.0.8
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
  - @prosopo/util@3.3.8

## 2.0.7
### Patch Changes

- Updated dependencies [68a9b41]
  - @prosopo/util@3.3.7

## 2.0.6
### Patch Changes

- Updated dependencies [16dbab0]
- Updated dependencies [d5e104b]
  - @prosopo/util@3.3.6

## 2.0.5
### Patch Changes

- 2aabe73: Remove the client-controlled `detectorUnavailable` frictionless bypass. A client could set the flag and be handed a PoW challenge without any detection running. The flag is gone from the wire format, the API client and the widget; the only remaining bypasses are provider-side (maintenance mode, empty detector bundle pool).
  
  The frictionless decision machine now gates on payload presence after the access-rule ladder: no token serves a 3-round image captcha, a token without its head hash serves a 2-round one.

## 2.0.4
### Patch Changes

- Updated dependencies [2c47bb7]
- Updated dependencies [0e1171c]
  - @prosopo/util@3.3.5

## 2.0.3
### Patch Changes

- 6abff15: Fix request-scoped logger fields leaking across concurrent captcha requests, and give every endpoint a proper request/response envelope in OpenObserve.
  
  Three interlocking changes:
  
  - **`Tasks.setLogger` no longer mutates `db.logger`.** `env.getDb()` returns a
    process-wide singleton; overwriting `db.logger` on every request meant two
    concurrent captcha submits raced, and whichever request landed second
    stamped its `user`/`siteKey`/`sessionId` bindings onto the *other* request's
    DB-level log lines. In practice you'd see a `PuzzleCaptcha record updated
    successfully` for user A's challenge tagged with user B's account and site
    key, breaking log-based forensics. `setLogger` still updates the per-request
    Tasks instance and its per-request manager instances (those are safe —
    they're constructed inside the Tasks constructor) but stops mutating the
    shared DB. Callers in `getPoWCaptchaChallenge` and `getPuzzleCaptchaChallenge`
    now pass `req.logger` directly into `new Tasks(env, req.logger)` and drop
    the redundant `.setLogger(req.logger)` call that followed.
  
  - **`requestLoggerMiddleware` now emits `Request received` and `Response sent`
    envelope lines on every route** (with `method`, `path`, `status`,
    `durationMs`, and the request id). Previously only `/frictionless` had a
    `res.on('finish', ...)` block, so `getPow/PuzzleCaptchaChallenge`,
    `submitPow/PuzzleCaptchaSolution`, `verify.ts` etc. produced no envelope in
    OO — a challenge issued by one endpoint and verified by another shared
    nothing you could group on. Health-probe paths (`/healthz`, `/health`,
    `/readyz`) are excluded so they don't drown the stream. The middleware
    also now mirrors `x-request-id` back on the outbound response so callers
    downstream of the Node process can correlate without depending on Caddy.
  
  - **`requestId` (set on the request logger via `.with({requestId})`) is
    promoted to a top-level `req_id` field on the emitted JSON log record.**
    OpenObserve indexes top-level fields as their own columns, so
    `WHERE req_id = '…'` is now cheap; previously the id only lived inside
    `data.requestId`, which flattened to `data_requestid` in OO's ingestion
    and had no top-level column. `data.requestId` is preserved for backwards
    compatibility with existing dashboards. Two new unit tests in
    `@prosopo/logger` cover the promotion and the "absent when unset" case.

## 2.0.2
### Patch Changes

- Updated dependencies [85e8857]
  - @prosopo/util@3.3.4

## 2.0.1
### Patch Changes

- Updated dependencies [970bca2]
  - @prosopo/util@3.3.3

## 2.0.0
### Major Changes

- 41e0e11: Tighten @prosopo/logger public exports: drop the stringifyBigInts re-export (import it from @prosopo/util instead) and stop exporting internal-only symbols (level/format string constants and LevelMap).

### Minor Changes

- 948d36b: Add directive-based scope filtering via PROSOPO_LOG_LEVEL and subscope support to with(). PROSOPO_LOG_LEVEL now accepts comma-separated directives like "warn,database=trace" to set per-scope log levels. Directives are resolved at print time, so child loggers created via with() pick up directive changes made after construction (e.g. via setGlobalDirectives) instead of having the level resolved at with() time baked in.

### Patch Changes

- 7ebb78f: chore(deps-dev): bump vite from 6.4.1 to 6.4.3 in /packages/logger
- 3c80664: Trim whitespace from subscopes in Logger.with so they match directive keys, and clarify the with() JSDoc to describe the snapshot-at-creation level plus emit-time directive re-resolution.
- Updated dependencies [849af99]
- Updated dependencies [a5ba27b]
  - @prosopo/util@3.3.2

## 1.0.4
### Patch Changes

- Updated dependencies [edcd450]
  - @prosopo/util@3.3.1

## 1.0.3
### Patch Changes

- Updated dependencies [55b1388]
  - @prosopo/util@3.3.0

## 1.0.2
### Patch Changes

- 97cf7bd: Fix log level numeric ordering to use conventional ascending severity (trace=0, fatal=5) matching Winston, Pino, and Log4j. Also fixes the emitted level field which was recording the threshold instead of the message level.
- 6ca1125: Move stringifyBigInts to @prosopo/util where generic utilities belong. Re-exported from @prosopo/logger for backward compatibility.
- 32a591b: Replace hardcoded field allowlist in unpackError with Object.getOwnPropertyNames so all custom subclass fields are captured automatically. Fixes duplicate cause assignment and updates errData type.
- Updated dependencies [6ca1125]
  - @prosopo/util@3.2.15

## 1.0.1
### Patch Changes

- 0fd81af: Extract the logger into its own `@prosopo/logger` package, out of `@prosopo/common`. Consumers now import logger symbols from `@prosopo/logger`; `@prosopo/common` no longer re-exports them. Unused `@prosopo/common` dependencies pruned where the only usage was the logger.
