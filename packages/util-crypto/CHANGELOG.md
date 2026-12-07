# @prosopo/util-crypto

## 13.7.0
### Minor Changes

- c4b5647: JWT verification now allows 5 seconds of clock skew on `nbf`, `iat` and `exp` (exported as `CLOCK_SKEW_LEEWAY_SECONDS`), so a token from a machine whose clock is slightly ahead or behind is no longer rejected. The provider's client record sync also tolerates that skew. The 30 second allowance for future-dated captcha tokens is kept for now under a named constant, and drops to the shared value once a fleet clock-drift alert exists.

## 13.6.6
### Patch Changes

- 8473b14: When an admin token is turned away only because it lives longer than the allowed maximum, the provider now logs a warning with the token's subject, its lifetime and the maximum. Such a token can never pass, so it is a setup mistake on the caller's side, but until now it looked the same in the logs as a wrong password. The warning is logged once per subject, and only after the token's signature has been checked, so nothing from a forged token reaches the logs. The request is still answered 401.

## 13.6.5
### Patch Changes

- a191c21: Move TODO and FIXME comments into GitHub issues. Comments that still help a reader now state the fact plainly and link the issue; lint suppressions give a real reason. No behaviour changes.

## 13.6.4
### Patch Changes

- cdea91f: Stop malformed input from turning into silent wrong values or unhandled throws. Numbers from env vars, headers, request fields and CLI flags are now parsed strictly: "12abc" is no longer read as 12, and an empty string is no longer read as 0. A bad request timestamp now gets a 400 response instead of a 500 or NaN. JSON reads name the file or source that was bad, and JSON writes no longer throw on bigints. Composite IP addresses and dates that cannot be read are now rejected instead of crashing or slipping through as an Invalid Date.

## 13.6.3
### Patch Changes

- 1966fc1: Bump the npm-minor-and-patch group across 1 directory with 15 updates

## 13.6.2
### Patch Changes

- 2086040: Each kind of build now writes to its own folder under dist: dist/esm (vite ESM), dist/cjs (vite CommonJS), dist/types (declarations), dist/tsc (plain tsc), dist/bundle and dist/bundle-webpack (bundles) and dist/native (the Rust addons). Turbo caches each folder separately, so building one variant no longer overwrites or invalidates another. Package exports point at the new folders; anything importing a file from dist by path has to add the variant folder.
  
  The Rust addons are no longer committed. They are built into dist/native, in debug for development and tests and fully optimised when NODE_ENV=production, so building them now needs a Rust toolchain.
  
  Code that found the repo root or its certificates by climbing a fixed number of folders up from its own file now starts from its package's folder instead (new `packageDir` in @prosopo/util/node). The fixed count stopped working once the build output moved one folder deeper.

## 13.6.1
### Patch Changes

- 46b97b7: Roll up the open Dependabot updates: express 5 (with `@types/express` 5), dotenv 18, undici 8, geolib 4, vitest 5, vite 8.1.6 everywhere, 17 minor and patch bumps (Babel, mongoose, i18next, ip-address, turbo and others), `@angular/router` in the Angular demo, and a GitHub Actions bump.
  
  The whole vitest family moves to 5.0.4, including `@vitest/coverage-v8`, because `@vitest/browser-playwright` 5 only works with vitest 5. The `@types/express-serve-static-core` override moves to 5.1.3 to match `@types/express` 5.
  
  `@prosopo/dotenv` now loads env files with `quiet: true`. Since dotenv 17, every load prints an "injected env" line to stderr unless told not to.

## 13.6.0
### Minor Changes

- ede4352: Admin tokens can now be bound to one provider and used only once. `jwtVerify` takes optional checks for the `aud` claim and for the longest allowed lifetime, and the provider's admin check uses them. A token that names an audience must name this provider: its host, `https://` plus its host, or one of the values in `PROSOPO_ADMIN_JWT_AUDIENCE`. A token that carries a `jti` is accepted once per provider process. Tokens may live at most one hour (`PROSOPO_ADMIN_JWT_MAX_LIFETIME_SECONDS`).
  
  Migration: tokens without `aud` or `jti` are still accepted, so current callers keep working. Callers should add both, for example `pair.jwtIssue({ expiresIn }, { aud: provider.url, jti: randomUUID() })`, minting one token per provider and per request. Callers that reuse one token for several requests to the same provider must mint a new one per request before they add `jti`. Once every caller sends `aud`, set `PROSOPO_ADMIN_JWT_REQUIRE_AUDIENCE=true` to refuse tokens without it.

### Patch Changes

- b017dfb: `sr25519jwtIssue` now writes the standard claims (`sub`, `iat`, `nbf`, `exp`) after any extra message fields, so a message can no longer replace them. Before, a message carrying `exp` or `nbf` could extend a token's lifetime or switch off its not-before check.
- 97a799e: `jwtVerify` now only accepts tokens whose header says `"alg": "sr25519"`, which is what `sr25519jwtIssue` writes. Before, the header was never checked, so a signed token claiming `none`, `HS256` or anything else was still accepted. The signature is also now checked as a plain sr25519 signature over `header.payload`. Before, it also accepted a signature over the `<Bytes>`-wrapped text (the form a wallet produces when it signs a message) and a 65-byte signature with a crypto-type prefix byte. Tokens issued by `jwtIssue` are unaffected. A signature of the wrong length now returns an invalid result instead of throwing.
- 9fc1e8a: `jwtVerify` is now strict about the time claims in a token. `nbf` (not before) must be a number if it is present; before, a string, `true`, `null` or an object was silently ignored, so a token could skip its not-before check. `exp`, `iat` and `nbf` must also be finite, so an `exp` of `1e400` (which JSON reads as Infinity) no longer makes a token that never expires. A payload that is not a JSON object, or a `sub` that is not a string, now returns an invalid result instead of throwing. Tokens issued by `jwtIssue` are unaffected.

## 13.5.33
### Patch Changes

- a9141c3: Ship one copy of each crypto library in the widget instead of two or three.
  
  The bundle contained three separate copies of `@noble/hashes` and two of `@polkadot/util`, because different packages asked for different major versions and npm installed each one in its own folder. Same code, bundled repeatedly. The widget's eager payload drops by about 6KB gzipped.
  
  Two stale version pins caused it:
  
  - `@prosopo/util-crypto` asked for `@noble/hashes` 1.8.0 while its own dependencies `@noble/curves` and `@scure/sr25519` asked for 2.4.0, so npm installed both majors. Everything is now on 2.4.0. The v2 import paths changed (`@noble/hashes/sha256` is now `@noble/hashes/sha2.js`, `blake2b` is `blake2.js`); the functions themselves are unchanged.
  - `@prosopo/util-crypto` asked for `@polkadot/x-randomvalues` 13.5.7, which in turn demands exactly `@polkadot/util` 13.5.7. Every other package in the repo asks for 14.0.3, so npm put the old one in the shared folder and gave each package its own private copy of the new one. Bumping that single pin to 14.0.3 leaves one shared copy. As a side effect `@prosopo/util-crypto` now gets the `@scure/base` 2.4.0 it always asked for, rather than the 1.2.6 it was silently given.
  
  `@prosopo/keyring` no longer depends on `@polkadot/util-crypto`. It was used for one type, which `@prosopo/util-crypto` already exports.
  
  The repo root now names the versions the workspace standardises on (`@noble/hashes`, `@noble/curves`, `@scure/base`, `@scure/sr25519`), which is what keeps npm putting them in the shared folder. Older majors are still installed for the Polkadot web3 packages that require them; those load only in web3 mode and are unaffected.
  
  Covered by the existing test suites for each package, all passing unchanged.

## 13.5.32
### Patch Changes

- f4e4a83: chore(deps): roll up the open dependabot bumps (react 19.3, mongoose 9.10, @polkadot/util 14, redis 6, cron-parser 5, react-i18next 17 with i18next 26, @scure/base 2, cypress 16, rollup/babel plugin majors, vitest 4.1.11, angular 20.3.28, js-yaml)

## 13.5.31
### Patch Changes

- 1b77849: chore(deps): bump @scure/sr25519 from 0.2.0 to 2.4.0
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

## 13.5.30
### Patch Changes

- b9f5eca: chore(deps-dev): bump vitest from 3.2.4 to 3.2.6 in /packages/util-crypto
- d1fbde3: chore(deps-dev): bump vite from 6.4.1 to 6.4.3 in /packages/util-crypto
- a26e9d0: ci: add pinned-versions supply-chain workflow and pin existing dependency ranges to their already-resolved exact versions.
  
  The installed tree is unchanged (package-lock.json already resolved to these versions), but pinning a published package's runtime dependency narrows the range its consumers resolve. `@prosopo/util-crypto` is the only published library whose `dependencies` changed (`@scure/base` -> exact), so it gets a patch bump. Other pins are dev-only or in demo apps that nothing depends on, so they need no release.

## 13.5.29
### Patch Changes

- 3acc333: Add JWT issuance to keypairs
- 0a38892: feat/cross-os-testing
- a8faa9a: bump license year
- 3acc333: Release 3.3.0

## 13.5.28
### Patch Changes

- 7d5eb3f: bump

## 13.5.27
### Patch Changes

- 93d92a7: little bump for publish all

## 13.5.26
### Patch Changes

- 8ee8434: bump node engines to 24 and npm version to 11
- cfee479: make @prosopo/config a dev dep

## 13.5.25
### Patch Changes

- e926831: mega mini bump for all to trigger publish all
- Updated dependencies [e926831]
  - @prosopo/config@3.1.23

## 13.5.24
### Patch Changes

- 8ce9205: Change engine requirements
- b6e98b2: Run npm audit
- Updated dependencies [8ce9205]
- Updated dependencies [df79c03]
- Updated dependencies [b6e98b2]
  - @prosopo/config@3.1.22

## 13.5.23
### Patch Changes

- Updated dependencies [b8185a4]
  - @prosopo/config@3.1.21

## 13.5.22
### Patch Changes

- Updated dependencies [1e3a838]
  - @prosopo/config@3.1.20

## 13.5.21
### Patch Changes

- 5659b24: Release 3.4.4
- Updated dependencies [5659b24]
  - @prosopo/config@3.1.19

## 13.5.20
### Patch Changes

- 50c4120: Release 3.4.3
- Updated dependencies [50c4120]
  - @prosopo/config@3.1.18

## 13.5.19
### Patch Changes

- 618703f: Release 3.4.2
- Updated dependencies [618703f]
  - @prosopo/config@3.1.17

## 13.5.18
### Patch Changes

- 11303d9: Release 3.4.0
- 18cb28b: Release 3.4.1
- Updated dependencies [11303d9]
- Updated dependencies [18cb28b]
  - @prosopo/config@3.1.16

## 13.5.17
### Patch Changes

- f3f7aec: Release 3.4.0
- Updated dependencies [f3f7aec]
  - @prosopo/config@3.1.15

## 13.5.16
### Patch Changes

- Release 3.3.1
- 0824221: Release 3.2.4
- Updated dependencies
- Updated dependencies [0824221]
  - @prosopo/config@3.1.14

## 13.5.15
### Patch Changes

- 008d112: Release 3.3.0
- Updated dependencies [008d112]
  - @prosopo/config@3.1.13

## 13.5.14
### Patch Changes

- 0824221: Release 3.2.4
- Updated dependencies [0824221]
  - @prosopo/config@3.1.12

## 13.5.13
### Patch Changes

- 1a23649: Release 3.2.3
- Updated dependencies [1a23649]
  - @prosopo/config@3.1.11

## 13.5.12
### Patch Changes

- 657a827: Release 3.2.2
- Updated dependencies [657a827]
  - @prosopo/config@3.1.10

## 13.5.11
### Patch Changes

- 4440947: fix type-only tsc compilation
- 7bdaca6: Release 3.2.1
- Updated dependencies [4440947]
- Updated dependencies [7bdaca6]
- Updated dependencies [809b984]
- Updated dependencies [809b984]
  - @prosopo/config@3.1.9

## 13.5.10
### Patch Changes

- 6fe8570: Release 3.2.0
- Updated dependencies [6fe8570]
  - @prosopo/config@3.1.8

## 13.5.9
### Patch Changes

- f304be9: Release 3.1.13
- Updated dependencies [f304be9]
  - @prosopo/config@3.1.7

## 13.5.8
### Patch Changes

- Updated dependencies [9eed772]
  - @prosopo/config@3.1.6

## 13.5.7
### Patch Changes

- 6960643: lint detect missing and unneccessary imports

## 13.5.6
### Patch Changes

- Updated dependencies [30e7d4d]
  - @prosopo/config@3.1.5

## 13.5.5
### Patch Changes

- Updated dependencies [44ffda2]
- Updated dependencies [a49b538]
  - @prosopo/config@3.1.4

## 13.5.4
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
