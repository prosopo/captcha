# @prosopo/redis-client

## 1.0.54
### Patch Changes

  - @prosopo/logger@2.1.17

## 1.0.53
### Patch Changes

  - @prosopo/logger@2.1.16

## 1.0.52
### Patch Changes

  - @prosopo/logger@2.1.15

## 1.0.51
### Patch Changes

  - @prosopo/logger@2.1.14

## 1.0.50
### Patch Changes

  - @prosopo/logger@2.1.13

## 1.0.49
### Patch Changes

- Updated dependencies [206235c]
  - @prosopo/logger@2.1.12

## 1.0.48
### Patch Changes

  - @prosopo/logger@2.1.11

## 1.0.47
### Patch Changes

  - @prosopo/logger@2.1.10

## 1.0.46
### Patch Changes

  - @prosopo/logger@2.1.9

## 1.0.45
### Patch Changes

- Updated dependencies [cdea91f]
  - @prosopo/logger@2.1.8

## 1.0.44
### Patch Changes

- 1966fc1: Bump the npm-minor-and-patch group across 1 directory with 15 updates
- Updated dependencies [1966fc1]
  - @prosopo/logger@2.1.7

## 1.0.43
### Patch Changes

- 2086040: Each kind of build now writes to its own folder under dist: dist/esm (vite ESM), dist/cjs (vite CommonJS), dist/types (declarations), dist/tsc (plain tsc), dist/bundle and dist/bundle-webpack (bundles) and dist/native (the Rust addons). Turbo caches each folder separately, so building one variant no longer overwrites or invalidates another. Package exports point at the new folders; anything importing a file from dist by path has to add the variant folder.
  
  The Rust addons are no longer committed. They are built into dist/native, in debug for development and tests and fully optimised when NODE_ENV=production, so building them now needs a Rust toolchain.
  
  Code that found the repo root or its certificates by climbing a fixed number of folders up from its own file now starts from its package's folder instead (new `packageDir` in @prosopo/util/node). The fixed count stopped working once the build output moved one folder deeper.
- Updated dependencies [2086040]
  - @prosopo/logger@2.1.6

## 1.0.42
### Patch Changes

- 46b97b7: Roll up the open Dependabot updates: express 5 (with `@types/express` 5), dotenv 18, undici 8, geolib 4, vitest 5, vite 8.1.6 everywhere, 17 minor and patch bumps (Babel, mongoose, i18next, ip-address, turbo and others), `@angular/router` in the Angular demo, and a GitHub Actions bump.
  
  The whole vitest family moves to 5.0.4, including `@vitest/coverage-v8`, because `@vitest/browser-playwright` 5 only works with vitest 5. The `@types/express-serve-static-core` override moves to 5.1.3 to match `@types/express` 5.
  
  `@prosopo/dotenv` now loads env files with `quiet: true`. Since dotenv 17, every load prints an "injected env" line to stderr unless told not to.
- Updated dependencies [46b97b7]
- Updated dependencies [d2148c8]
  - @prosopo/logger@2.1.5

## 1.0.41
### Patch Changes

- 1f36456: Roll up the open Dependabot updates: 25 minor and patch bumps, sharp 0.35.5, pbkdf2 3.1.7, smoldot 3.6.0, and two GitHub Actions bumps.
  
  Babel moves to 8. Its plugins and babel-loader move with it, because Babel 8 refuses to load v7 plugins. The import-attributes syntax plugin is gone: Babel 8 parses `with { type: "json" }` by default. The unused `@rollup/plugin-babel` is removed.
  
  `@polkadot/types` and `@polkadot/types-codec` move to 17.0.2. Without that, `@polkadot/extension-*` 0.64 pulls in a second copy of the types and the widget packages stop typechecking.
  - @prosopo/logger@2.1.4

## 1.0.40
### Patch Changes

  - @prosopo/logger@2.1.3

## 1.0.39
### Patch Changes

  - @prosopo/logger@2.1.2

## 1.0.38
### Patch Changes

- 4109641: The Redis client no longer writes the Redis password to the logs. It used to attach the full connection URL, including any `user:password@`, to every log line, and now the credentials show as `redacted`. A failed first connect or a failed index setup, for example on a Redis server without the search module, is now logged as an error. Before, the failure became an unhandled promise rejection, which crashes Node by default. Callers of `getClient()` still receive the error.
  - @prosopo/logger@2.1.1

## 1.0.37
### Patch Changes

- Updated dependencies [a9141c3]
  - @prosopo/logger@2.1.0

## 1.0.36
### Patch Changes

- f4e4a83: chore(deps): roll up the open dependabot bumps (react 19.3, mongoose 9.10, @polkadot/util 14, redis 6, cron-parser 5, react-i18next 17 with i18next 26, @scure/base 2, cypress 16, rollup/babel plugin majors, vitest 4.1.11, angular 20.3.28, js-yaml)
  - @prosopo/logger@2.0.10

## 1.0.35
### Patch Changes

  - @prosopo/logger@2.0.9

## 1.0.34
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
  - @prosopo/logger@2.0.8

## 1.0.33
### Patch Changes

  - @prosopo/logger@2.0.7

## 1.0.32
### Patch Changes

- 9ec6cc4: Bind repeated log context once with `Logger.with` instead of re-attaching the same data on every log call (mongo `mongoUrl`, redis `url`/`name`, provider startup-cleanup `failedFuncName`, and IP validation `challengeIp`/`providedIp`).
  - @prosopo/logger@2.0.6

## 1.0.31
### Patch Changes

- Updated dependencies [2aabe73]
  - @prosopo/logger@2.0.5

## 1.0.30
### Patch Changes

- e14fce6: chore(deps): bump vite to 6.4.3 and mongoose to 8.24.1, and adjust types for the mongoose 8.24 Document/ObjectId changes
  - @prosopo/logger@2.0.4

## 1.0.29
### Patch Changes

- Updated dependencies [6abff15]
  - @prosopo/logger@2.0.3

## 1.0.28
### Patch Changes

  - @prosopo/logger@2.0.2

## 1.0.27
### Patch Changes

  - @prosopo/logger@2.0.1

## 1.0.26
### Patch Changes

- Updated dependencies [7ebb78f]
- Updated dependencies [948d36b]
- Updated dependencies [41e0e11]
- Updated dependencies [3c80664]
  - @prosopo/logger@2.0.0

## 1.0.25
### Patch Changes

  - @prosopo/logger@1.0.4

## 1.0.24
### Patch Changes

  - @prosopo/logger@1.0.3

## 1.0.23
### Patch Changes

- Updated dependencies [97cf7bd]
- Updated dependencies [6ca1125]
- Updated dependencies [32a591b]
  - @prosopo/logger@1.0.2

## 1.0.22
### Patch Changes

- 0fd81af: Extract the logger into its own `@prosopo/logger` package, out of `@prosopo/common`. Consumers now import logger symbols from `@prosopo/logger`; `@prosopo/common` no longer re-exports them. Unused `@prosopo/common` dependencies pruned where the only usage was the logger.
- Updated dependencies [0fd81af]
  - @prosopo/logger@1.0.1

## 1.0.21
### Patch Changes

  - @prosopo/common@3.1.36

## 1.0.20
### Patch Changes

  - @prosopo/common@3.1.35

## 1.0.19
### Patch Changes

- Updated dependencies [4993813]
  - @prosopo/common@3.1.34

## 1.0.18
### Patch Changes

  - @prosopo/common@3.1.33

## 1.0.17
### Patch Changes

  - @prosopo/common@3.1.32

## 1.0.16
### Patch Changes

- Updated dependencies [4a9c518]
  - @prosopo/common@3.1.31

## 1.0.15
### Patch Changes

  - @prosopo/common@3.1.30

## 1.0.14
### Patch Changes

- Updated dependencies [c5ee492]
  - @prosopo/common@3.1.29

## 1.0.13
### Patch Changes

- 0a38892: feat/cross-os-testing
- a8faa9a: bump license year
- Updated dependencies [0a38892]
- Updated dependencies [a8faa9a]
- Updated dependencies [3acc333]
  - @prosopo/common@3.1.28

## 1.0.12
### Patch Changes

  - @prosopo/common@3.1.27

## 1.0.11
### Patch Changes

- 7d5eb3f: bump
- Updated dependencies [7d5eb3f]
  - @prosopo/common@3.1.26

## 1.0.10
### Patch Changes

- 93d92a7: little bump for publish all
- Updated dependencies [93d92a7]
  - @prosopo/common@3.1.25

## 1.0.9
### Patch Changes

- 8ee8434: bump node engines to 24 and npm version to 11
- Updated dependencies [8ee8434]
- Updated dependencies [cfee479]
  - @prosopo/common@3.1.24

## 1.0.8
### Patch Changes

- e926831: mega mini bump for all to trigger publish all
- Updated dependencies [e926831]
  - @prosopo/common@3.1.23

## 1.0.7
### Patch Changes

- 8ce9205: Change engine requirements
- b6e98b2: Run npm audit
- Updated dependencies [8ce9205]
- Updated dependencies [b6e98b2]
  - @prosopo/common@3.1.22

## 1.0.6
### Patch Changes

- Updated dependencies [c9d8fdf]
- Updated dependencies [b8185a4]
  - @prosopo/common@3.1.21

## 1.0.5
### Patch Changes

  - @prosopo/common@3.1.20

## 1.0.4
### Patch Changes

- 5659b24: Release 3.4.4
- Updated dependencies [f912439]
- Updated dependencies [5659b24]
  - @prosopo/common@3.1.19

## 1.0.3
### Patch Changes

- 50c4120: Release 3.4.3
- Updated dependencies [50c4120]
  - @prosopo/common@3.1.18

## 1.0.2
### Patch Changes

- 618703f: Release 3.4.2
- Updated dependencies [618703f]
  - @prosopo/common@3.1.17

## 1.0.1
### Patch Changes

- 11303d9: feat/pluggable-redis
- 11303d9: feat/pluggable-redis
- Updated dependencies [11303d9]
- Updated dependencies [18cb28b]
  - @prosopo/common@3.1.16
