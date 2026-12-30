# @prosopo/util

## 3.8.3
### Patch Changes

- 355efd3: Puzzle board geometry now lives in `@prosopo/util` (`puzzleGeometry`) instead of `@prosopo/types`, which is meant for types only. It gains two helpers so every consumer measures a puzzle drop the same way: `puzzleDistance` (straight-line distance between two points) and `distanceToDrawnTarget` (distance from the dropped piece to the target hole where the widget actually drew it, after the background slid and zoomed during the drag). The board centre is now exported as `PUZZLE_BOARD_CENTRE`.
  
  The widget and the provider import the geometry from `@prosopo/util`, and the provider's puzzle grading uses the new helpers instead of its own copy of the maths. Grading is unchanged. `@prosopo/types` still re-exports the geometry, marked deprecated, so existing imports keep working.

## 3.8.2
### Patch Changes

- 256d73d: Add a `redactedUrlParameters` client setting that empties the named query parameters in the stored referer.
- d313dc4: Build the `@prosopo/util/node` entry for CommonJS consumers.

## 3.8.1
### Patch Changes

- 4f0039f: The spam-email check follows an email domain's HTTPS redirect. It now refuses to connect when the domain resolves to a private or reserved address. Before, only the domain name itself was checked, so a public domain pointing at an internal address was still requested. `@prosopo/util` exports `isReservedIPAddress` for this check.

## 3.8.0
### Minor Changes

- 91be3de: Verified responses now include `hostname`, the host of the page the captcha was solved on, and test site key responses include `testKey: true`.

## 3.7.2
### Patch Changes

- 05c784b: `prependProtocolToUrl` and `parseUrl` now trim input and handle scheme and `www.` in any case.

## 3.7.1
### Patch Changes

- 206235c: Redact credential fields and connection-string passwords from log output.

## 3.7.0
### Minor Changes

- 2732f63: Traffic filter name lists now match provider names whatever their punctuation, spacing or accents. An allowlist entry of `Example Hosting,Inc.` used to miss IPs that upstream reports as `Example Hosting , Inc.`, so users on one range of a provider were let through while users on another range of the same provider were still blocked. Names are now reduced to their letters and digits before comparing, with accents and full-width characters folded, so both spellings match. Names in non-Latin scripts still compare as before.
  
  `@prosopo/util` now exports `normaliseForMatching`, the helper that does this, so other code that compares free-text names can use the same rules.

## 3.6.1
### Patch Changes

- a191c21: Move TODO and FIXME comments into GitHub issues. Comments that still help a reader now state the fact plainly and link the issue; lint suppressions give a real reason. No behaviour changes.

## 3.6.0
### Minor Changes

- 1ba238e: Add `joinUrl` and `stripTrailingSlashes` to `@prosopo/util` and use them instead of each package's own slash handling, so a base URL ending in `/` no longer produces a `//` path.

## 3.5.0
### Minor Changes

- cdea91f: Add `parseJson`, `stringifyJson`, `parseInteger`, `parseNumber`, `parseBigInt` and `parseDate`. Each returns a `@prosopo/result` `Result` instead of throwing or quietly producing `NaN`, an Invalid Date or a rounded number. `parseJson` keeps integers past 2^53 exact as `bigint`, and `stringifyJson` writes bigints as strings instead of throwing.

## 3.4.0
### Minor Changes

- f13677e: Solve PoW captchas across a pool of web workers. The nonce space is divided and conquered across the pool (worker `i` tries nonces `i, i+N, i+2N, …`), keeping the UI responsive on higher-difficulty challenges, with a synchronous fallback when web workers are unavailable. The pool defaults to 4 workers (`PROSOPO_POW_WORKERS`) and never uses more than one fewer than the device's cores, so the page keeps a core free. Adds the `solvePoWOffset` helper to `@prosopo/util`; `@prosopo/procaptcha-pow` now solves PoW challenges on a worker pool internally.

### Patch Changes

- 1966fc1: Bump the npm-minor-and-patch group across 1 directory with 15 updates

## 3.3.17
### Patch Changes

- 2086040: Each kind of build now writes to its own folder under dist: dist/esm (vite ESM), dist/cjs (vite CommonJS), dist/types (declarations), dist/tsc (plain tsc), dist/bundle and dist/bundle-webpack (bundles) and dist/native (the Rust addons). Turbo caches each folder separately, so building one variant no longer overwrites or invalidates another. Package exports point at the new folders; anything importing a file from dist by path has to add the variant folder.
  
  The Rust addons are no longer committed. They are built into dist/native, in debug for development and tests and fully optimised when NODE_ENV=production, so building them now needs a Rust toolchain.
  
  Code that found the repo root or its certificates by climbing a fixed number of folders up from its own file now starts from its package's folder instead (new `packageDir` in @prosopo/util/node). The fixed count stopped working once the build output moved one folder deeper.

## 3.3.16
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

## 3.3.15
### Patch Changes

- 1f36456: Roll up the open Dependabot updates: 25 minor and patch bumps, sharp 0.35.5, pbkdf2 3.1.7, smoldot 3.6.0, and two GitHub Actions bumps.
  
  Babel moves to 8. Its plugins and babel-loader move with it, because Babel 8 refuses to load v7 plugins. The import-attributes syntax plugin is gone: Babel 8 parses `with { type: "json" }` by default. The unused `@rollup/plugin-babel` is removed.
  
  `@polkadot/types` and `@polkadot/types-codec` move to 17.0.2. Without that, `@polkadot/extension-*` 0.64 pulls in a second copy of the types and the widget packages stop typechecking.

## 3.3.14
### Patch Changes

- a17e8eb: Move the repo from npm to pnpm 11.
  
  - `pnpm-workspace.yaml` replaces the `workspaces` field and `.npmrc`, and `pnpm-lock.yaml` replaces `package-lock.json` (converted with `pnpm import`, so versions are unchanged).
  - Internal `@prosopo/*` dependencies use `workspace:*`. `pnpm publish` (which `changeset publish` now runs) swaps each for the exact version, so published manifests are the same as before. Member packages no longer declare an npm engine.
  - `@prosopo/config`'s `getDependencies` walks the installed `node_modules` tree instead of parsing `npm ls`, so bundle externals are computed the same way under any package manager.
  - `@prosopo/workspace` exports `getWorkspacePatterns`, which builds glob patterns from the workspace's `pnpm-workspace.yaml` (keeping its exclusions); the lint commands use it instead of `package.json`'s `workspaces`.
  - `verifyDepsBeforeRun` is off, because inside captcha-private a script run here would otherwise install captcha standalone over the parent's `node_modules`.
  - Packages that relied on npm hoisting for types or tools now declare them.
  - `@prosopo/util` declares the `url` package. `isMain` imports `url`, which Node serves from its built-in module and browser bundlers resolve to this package; npm used to provide it by hoisting.

## 3.3.13
### Patch Changes

- de6bb08: `embedData` no longer corrupts the click coordinates it hides in a captcha salt. Positions are stored as one byte, but the values were written at the end of the salt, so once the salt passed 256 hex characters (about nine selected image tiles) the positions were cut to two hex digits and the provider read back the wrong numbers. Values are now packed below position 256, and anything that genuinely cannot fit (more than 255 values, a salt that is too short, or a value that is negative or not a finite number) throws. Fractional values, such as sub-pixel click coordinates, are rounded to the nearest integer; before, their hex digits (including the `.`) were written into the salt and read back as the wrong number instead of being silently mangled. The size check also no longer counts the `0x` prefix or ignores the count byte. The format is unchanged, so existing providers decode the output as before.
  
  Procaptcha now sizes each salt with room for the count byte, so a later captcha with no tiles selected still gets a salt `embedData` can write into instead of an empty one that the new size check rejects.
- 8d7ba8c: The "constructs async with no args" test passed arguments and checked nothing, so it could not fail. It now constructs with no arguments and checks that the async constructor ran to completion and received no arguments. It fails if `anew` stops waiting for the async constructor.
- 995e954: `at()` now does what its type signature already promised. Without `optional: true` it throws when the element it finds is `undefined` (its return type already excluded `undefined`, so callers were never checking), and it throws on a non-integer index instead of quietly returning `undefined`. The comment now describes the default wrap-around behaviour correctly.

## 3.3.12
### Patch Changes

- 0d29dde: `merge` no longer lets a source object write to `Object.prototype`. A source parsed from JSON with a `__proto__` or `constructor.prototype` key used to be merged into the shared prototype of every object; those keys are now skipped or copied as plain own properties, and merging only descends into values the destination owns.

## 3.3.11
### Patch Changes

- a9141c3: Ship one copy of each crypto library in the widget instead of two or three.
  
  The bundle contained three separate copies of `@noble/hashes` and two of `@polkadot/util`, because different packages asked for different major versions and npm installed each one in its own folder. Same code, bundled repeatedly. The widget's eager payload drops by about 6KB gzipped.
  
  Two stale version pins caused it:
  
  - `@prosopo/util-crypto` asked for `@noble/hashes` 1.8.0 while its own dependencies `@noble/curves` and `@scure/sr25519` asked for 2.4.0, so npm installed both majors. Everything is now on 2.4.0. The v2 import paths changed (`@noble/hashes/sha256` is now `@noble/hashes/sha2.js`, `blake2b` is `blake2.js`); the functions themselves are unchanged.
  - `@prosopo/util-crypto` asked for `@polkadot/x-randomvalues` 13.5.7, which in turn demands exactly `@polkadot/util` 13.5.7. Every other package in the repo asks for 14.0.3, so npm put the old one in the shared folder and gave each package its own private copy of the new one. Bumping that single pin to 14.0.3 leaves one shared copy. As a side effect `@prosopo/util-crypto` now gets the `@scure/base` 2.4.0 it always asked for, rather than the 1.2.6 it was silently given.
  
  `@prosopo/keyring` no longer depends on `@polkadot/util-crypto`. It was used for one type, which `@prosopo/util-crypto` already exports.
  
  The repo root now names the versions the workspace standardises on (`@noble/hashes`, `@noble/curves`, `@scure/base`, `@scure/sr25519`), which is what keeps npm putting them in the shared folder. Older majors are still installed for the Polkadot web3 packages that require them; those load only in web3 mode and are unaffected.
  
  Covered by the existing test suites for each package, all passing unchanged.

## 3.3.10
### Patch Changes

- ae121df: Type the internal hex encoding helper's input as `Uint8Array` instead of `any`.

## 3.3.9
### Patch Changes

- 6f57ee9: chore(deps): bump the npm-minor-and-patch group across 1 directory with 3 updates

## 3.3.8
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

## 3.3.7
### Patch Changes

- 68a9b41: chore(deps): bump the npm-minor-and-patch group across 1 directory with 36 updates

## 3.3.6
### Patch Changes

- 16dbab0: chore(deps): bump ip-address from 10.0.1 to 10.5.0
  
  The @angular/core and @angular/common bumps in the angular integration demo are
  not listed here: that demo sits below the root `integration/*` workspace glob, so
  changesets does not know it and errors on a changeset naming it.
- d5e104b: Optimise the `solvePoW` hot loop by removing per-iteration allocations: reuse a single message buffer and rewrite only the nonce digits in place, and replace the per-candidate 256-bit comparison with an early-exit byte check.

## 3.3.5
### Patch Changes

- 2c47bb7: feat(util): add arrayBufferToBase64
  
  Protect's telemetry bundle imports this helper from `@prosopo/util` when built
  in encrypted mode. It only ever existed in the published `3.3.3` tarball, never
  on `main`, so building the bundle against the workspace copy failed with
  `"arrayBufferToBase64" is not exported`.
- 0e1171c: chore(deps): combined dependabot bumps (lodash, webpack-dev-server, sharp, i18next-http-middleware, actions/setup-node and transitive security updates)

## 3.3.4
### Patch Changes

- 85e8857: Record both the top-frame URL and the widget's own iframe URL on frictionless sessions.
  
  Previously the client only sent one field (`currentUrl`), which for embedded widgets resolved to the top-frame URL — so we lost visibility into which iframe endpoint the session was actually loaded through. Now the client sends both:
  
  - `currentUrl`: the top-frame URL (same resolution rules as before — same-origin iframes read `window.top.location.href` directly; cross-origin iframes fall back to `document.referrer`).
  - `iframeUrl`: the widget's own frame URL when embedded. Undefined when the widget IS the top frame (nothing to distinguish).
  
  Both fields are sanitised client- and server-side (origin + path only; query string, fragment and any embedded credentials stripped). The provider persists both on the `Session` record and re-uses them on post-PoW escalation sessions. Only `currentUrl` is gated in the frictionless decision machine (unchanged — missing `currentUrl` still forces an image captcha); `iframeUrl` is recorded for analytics.
  
  Both fields are also surfaced to the decision machines as raw signals: `RoutingMachineRawSignals` gains an optional `iframeUrl` populated from the freshly decrypted frictionless payload on the `route` phase, from the persisted Session record on the `postPow` phase, and from the cached Session in the dedup replay path — matching how `currentUrl` is already threaded through.
  
  Additionally, sessions carry a new computed boolean `isProtect`, set at session-creation time when the widget iframe was served from `protect.<tenant>` and embedded in a page on the same tenant (subdomain-of matching, dot-boundary safe — see `isProtectDeployment` in `@prosopo/util`). Persisted only when true (same pattern as `isEscalation`) and backed by a sparse `{isProtect, createdAt}` index so analytics can cheaply retrieve Protect sessions without re-parsing URLs. Post-PoW escalation sessions inherit the flag from the origin session.

## 3.3.3
### Patch Changes

- 970bca2: feat(provider): record the page URL a frictionless session originated from and require it
  
  The frictionless client now reports the page it was rendered on (built from `window.location.origin + pathname`) in the challenge request, and the provider stores it on the session as `currentUrl`. The value is reduced to scheme + host + path on both the client and the provider (`sanitisePageUrl`): the query string, fragment and any embedded `user:pass@` credentials are stripped so URL-borne secrets (tokens, reset codes, session ids) are never persisted. A session whose request carries no usable page URL is treated as a bot signal and forced down the image-captcha path (`FrictionlessReason.MISSING_CURRENT_URL`).

## 3.3.2
### Patch Changes

- 849af99: chore(deps-dev): bump vitest from 3.2.4 to 3.2.6 in /packages/util
- a5ba27b: chore(deps-dev): bump vite from 6.4.1 to 6.4.3 in /packages/util

## 3.3.1
### Patch Changes

- edcd450: Validate salt-encoded coords in PoW and puzzle verification and add a `CAPTCHA_INVALID_SALT` result reason. Invalid input now produces a disapproval rather than a partial write.

## 3.3.0
### Minor Changes

- 55b1388: Bit-level granular PoW difficulty via target-threshold check. `solvePoW` (client) and `validateSolution` (server) now compare the hash as a 256-bit big-endian integer against `target = 2^(256 - round(4 * difficulty))`, shared via `targetForDifficulty` / `hashMeetsDifficulty` in `@prosopo/util`. Integer difficulties produce *identical* behaviour to the legacy hex-prefix check (d=4 ≡ 16 leading zero bits ≡ threshold 2^240), so existing clients, configs, anomaly detectors, and stored records are unchanged. Fractional values quantise to bit-level granularity: each 0.25 step ≡ 1 bit ≡ 2× work, so providers can tune d=4.25, d=4.5, d=4.75 to fill the 16× gap between today's d=4 and d=5 — useful for landing on a sensible mobile UX. `powDifficulty` in `ClientSettingsSchema` and `RoutingMachineOutputSchema` drops `.int()`; wire format (nonce as `u32`, difficulty as `number`) is unchanged.

## 3.2.15
### Patch Changes

- 6ca1125: Move stringifyBigInts to @prosopo/util where generic utilities belong. Re-exported from @prosopo/logger for backward compatibility.

## 3.2.14
### Patch Changes

- 6567ce0: feat(provider): allow Google Translate proxy domains through the domain check middleware
  
  Google Translate proxies a site under `<encoded>.translate.goog` (e.g.
  `prosopo-io.translate.goog`), encoding `.` as `-` and `-` as `--`. With the
  previous implementation the proxied host never matched a site's allowed
  domains and the captcha widget broke on translated pages.
  
  Add `decodeGoogleTranslateHost` to `@prosopo/util` which reverses the
  encoding, and update the provider's `domainMiddleware` so that when the
  request origin is a `*.translate.goog` URL it also tries the decoded
  origin against the site's allowed domains.
  
  Closes #2585.

## 3.2.13
### Patch Changes

- 72a1218: Restore Vite build-time substitution of the package version.
  
  The `process` guard added in #2551 introduced optional chaining
  (`process.env?.PROSOPO_PACKAGE_VERSION`), which Vite's `define` plugin
  no longer matches because the AST node becomes an OptionalMemberExpression
  instead of a plain MemberExpression. As a result the build-time version
  was never inlined and bundled servers reported `version: "dev"` from the
  `/v1/prosopo/provider/public/details` endpoint.
  
  Drop the `?.` while keeping the `typeof process !== "undefined"` guard
  so the guard still protects browser runtimes and Vite's define
  substitution works again.

## 3.2.12
### Patch Changes

- 4aae4e6: Guard the `process.env` reads in `i18nSharedOptions` and `version` so both
  packages are loadable in a plain browser runtime (e.g. Vite dev/preview
  servers) where `process` is undefined. Without the guard, any consumer that
  side-effectfully imports `@prosopo/types` — which transitively reaches
  `@prosopo/locale` via `LanguageSchema` — would crash the page with
  `ReferenceError: process is not defined`.

## 3.2.11
### Patch Changes

- a25dffa: Cache based on last modified

## 3.2.10
### Patch Changes

- 346edd7: Fix exports for browser

## 3.2.9
### Patch Changes

- 22bfee7: Stream large files to avoid loading entire file into RAM

## 3.2.8
### Patch Changes

- e0fb3d6: Invalidate domains with incorrect dots
- f3f23e3: Improve localhost detection

## 3.2.7
### Patch Changes

- e1ea65f: Better spam email domain checking

## 3.2.6
### Patch Changes

- adb89a6: Disposable email checking

## 3.2.5
### Patch Changes

- a53526b: enhance/pow-client-solution
- 0a38892: feat/cross-os-testing
- a8faa9a: bump license year
- 3acc333: Release 3.3.0

## 3.2.4
### Patch Changes

- 7d5eb3f: bump

## 3.2.3
### Patch Changes

- 93d92a7: little bump for publish all

## 3.2.2
### Patch Changes

- 8ee8434: bump node engines to 24 and npm version to 11
- cfee479: make @prosopo/config a dev dep

## 3.2.1
### Patch Changes

- e926831: mega mini bump for all to trigger publish all
- Updated dependencies [e926831]
  - @prosopo/config@3.1.23

## 3.2.0
### Minor Changes

- bb5f41c: Context awareness

### Patch Changes

- 8ce9205: Change engine requirements
- b6e98b2: Run npm audit
- Updated dependencies [8ce9205]
- Updated dependencies [df79c03]
- Updated dependencies [b6e98b2]
  - @prosopo/config@3.1.22

## 3.1.7
### Patch Changes

- 005ce66: Split load balancer into URL fn and getter fn for private repo

## 3.1.6
### Patch Changes

- Updated dependencies [b8185a4]
  - @prosopo/config@3.1.21

## 3.1.5
### Patch Changes

- Updated dependencies [1e3a838]
  - @prosopo/config@3.1.20

## 3.1.4
### Patch Changes

- 5659b24: Release 3.4.4
- Updated dependencies [5659b24]
  - @prosopo/config@3.1.19

## 3.1.3
### Patch Changes

- 50c4120: Release 3.4.3
- Updated dependencies [50c4120]
  - @prosopo/config@3.1.18

## 3.1.2
### Patch Changes

- 618703f: Release 3.4.2
- Updated dependencies [618703f]
  - @prosopo/config@3.1.17

## 3.1.1
### Patch Changes

- 11303d9: Release 3.4.0
- 18cb28b: Release 3.4.1
- Updated dependencies [11303d9]
- Updated dependencies [18cb28b]
  - @prosopo/config@3.1.16

## 3.1.0
### Minor Changes

- 6768f14: Update salt

### Patch Changes

- f3f7aec: Release 3.4.0
- Updated dependencies [f3f7aec]
  - @prosopo/config@3.1.15

## 3.0.17
### Patch Changes

- Release 3.3.1
- 0824221: Release 3.2.4
- Updated dependencies
- Updated dependencies [0824221]
  - @prosopo/config@3.1.14

## 3.0.16
### Patch Changes

- 008d112: Release 3.3.0
- Updated dependencies [008d112]
  - @prosopo/config@3.1.13

## 3.0.15
### Patch Changes

- 0824221: Release 3.2.4
- Updated dependencies [0824221]
  - @prosopo/config@3.1.12

## 3.0.14
### Patch Changes

- 1a23649: Release 3.2.3
- Updated dependencies [1a23649]
  - @prosopo/config@3.1.11

## 3.0.13
### Patch Changes

- 657a827: Release 3.2.2
- Updated dependencies [657a827]
  - @prosopo/config@3.1.10

## 3.0.12
### Patch Changes

- 4440947: fix type-only tsc compilation
- 7bdaca6: Release 3.2.1
- Updated dependencies [4440947]
- Updated dependencies [7bdaca6]
- Updated dependencies [809b984]
- Updated dependencies [809b984]
  - @prosopo/config@3.1.9

## 3.0.11
### Patch Changes

- 6fe8570: Release 3.2.0
- Updated dependencies [6fe8570]
  - @prosopo/config@3.1.8

## 3.0.10
### Patch Changes

- f304be9: Release 3.1.13
- Updated dependencies [f304be9]
  - @prosopo/config@3.1.7

## 3.0.9
### Patch Changes

- ebb0168: Allowing for simple pattern matching with domains
- Updated dependencies [9eed772]
  - @prosopo/config@3.1.6

## 3.0.8
### Patch Changes

- 6960643: lint detect missing and unneccessary imports

## 3.0.7
### Patch Changes

- Updated dependencies [30e7d4d]
  - @prosopo/config@3.1.5

## 3.0.6
### Patch Changes

- Updated dependencies [44ffda2]
- Updated dependencies [a49b538]
  - @prosopo/config@3.1.4

## 3.0.5
### Patch Changes

- 91bbe87: configure typecheck before bundle for vue packages
- 91bbe87: make typecheck script always recompile
- 346e092: NODE_ENV default to "development"
- 5d36e05: remove tsc --force
- Updated dependencies [828066d]
- Updated dependencies [91bbe87]
- Updated dependencies [3ef4fd2]
- Updated dependencies [91bbe87]
- Updated dependencies [346e092]
- Updated dependencies [5d36e05]
  - @prosopo/config@3.1.3

## 3.0.4
### Patch Changes

- eb71691: configure typecheck before bundle for vue packages
- eb71691: make typecheck script always recompile
- Updated dependencies [eb71691]
- Updated dependencies [eb71691]
  - @prosopo/config@3.1.2

## 3.0.3
### Patch Changes

- 52dbf21: bumping deps
- 3573f0b: fix npm scripts bundle command
- 3573f0b: build using vite, typecheck using tsc
- efd8102: Add tests for unwrap error helper
- 3573f0b: standardise all vite based npm scripts for bundling
- Updated dependencies [3573f0b]
- Updated dependencies [3573f0b]
- Updated dependencies [3573f0b]
- Updated dependencies [2d0dd8a]
  - @prosopo/config@3.1.1

## 3.0.2
### Patch Changes

- Updated dependencies [745cc89]
  - @prosopo/config@3.1.0

## 3.0.1
### Patch Changes

- Updated dependencies [5619b4b]
  - @prosopo/config@3.0.1

## 3.0.0
### Major Changes

- 64b5bcd: Access Controls

### Patch Changes

- Updated dependencies [64b5bcd]
  - @prosopo/config@3.0.0

## 2.6.1
### Patch Changes

- Updated dependencies [86c22b8]
  - @prosopo/config@2.6.1

## 2.6.0

### Minor Changes

- a0bfc8a: bump all pkg versions since independent versioning applied

### Patch Changes

- Updated dependencies [a0bfc8a]
  - @prosopo/config@2.6.0
