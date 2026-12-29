# @prosopo/dotenv

## 3.0.74
### Patch Changes

  - @prosopo/logger@2.1.17

## 3.0.73
### Patch Changes

  - @prosopo/logger@2.1.16

## 3.0.72
### Patch Changes

  - @prosopo/logger@2.1.15

## 3.0.71
### Patch Changes

  - @prosopo/logger@2.1.14

## 3.0.70
### Patch Changes

  - @prosopo/logger@2.1.13

## 3.0.69
### Patch Changes

- Updated dependencies [206235c]
  - @prosopo/logger@2.1.12

## 3.0.68
### Patch Changes

  - @prosopo/logger@2.1.11

## 3.0.67
### Patch Changes

  - @prosopo/logger@2.1.10

## 3.0.66
### Patch Changes

  - @prosopo/logger@2.1.9

## 3.0.65
### Patch Changes

- Updated dependencies [cdea91f]
  - @prosopo/logger@2.1.8

## 3.0.64
### Patch Changes

- 1966fc1: Bump the npm-minor-and-patch group across 1 directory with 15 updates
- Updated dependencies [1966fc1]
  - @prosopo/logger@2.1.7

## 3.0.63
### Patch Changes

- 2086040: Each kind of build now writes to its own folder under dist: dist/esm (vite ESM), dist/cjs (vite CommonJS), dist/types (declarations), dist/tsc (plain tsc), dist/bundle and dist/bundle-webpack (bundles) and dist/native (the Rust addons). Turbo caches each folder separately, so building one variant no longer overwrites or invalidates another. Package exports point at the new folders; anything importing a file from dist by path has to add the variant folder.
  
  The Rust addons are no longer committed. They are built into dist/native, in debug for development and tests and fully optimised when NODE_ENV=production, so building them now needs a Rust toolchain.
  
  Code that found the repo root or its certificates by climbing a fixed number of folders up from its own file now starts from its package's folder instead (new `packageDir` in @prosopo/util/node). The fixed count stopped working once the build output moved one folder deeper.
- Updated dependencies [2086040]
  - @prosopo/logger@2.1.6

## 3.0.62
### Patch Changes

- 46b97b7: Roll up the open Dependabot updates: express 5 (with `@types/express` 5), dotenv 18, undici 8, geolib 4, vitest 5, vite 8.1.6 everywhere, 17 minor and patch bumps (Babel, mongoose, i18next, ip-address, turbo and others), `@angular/router` in the Angular demo, and a GitHub Actions bump.
  
  The whole vitest family moves to 5.0.4, including `@vitest/coverage-v8`, because `@vitest/browser-playwright` 5 only works with vitest 5. The `@types/express-serve-static-core` override moves to 5.1.3 to match `@types/express` 5.
  
  `@prosopo/dotenv` now loads env files with `quiet: true`. Since dotenv 17, every load prints an "injected env" line to stderr unless told not to.
- Updated dependencies [46b97b7]
- Updated dependencies [d2148c8]
  - @prosopo/logger@2.1.5

## 3.0.61
### Patch Changes

  - @prosopo/logger@2.1.4

## 3.0.60
### Patch Changes

  - @prosopo/logger@2.1.3

## 3.0.59
### Patch Changes

  - @prosopo/logger@2.1.2

## 3.0.58
### Patch Changes

  - @prosopo/logger@2.1.1

## 3.0.57
### Patch Changes

- Updated dependencies [a9141c3]
  - @prosopo/logger@2.1.0

## 3.0.56
### Patch Changes

  - @prosopo/logger@2.0.10

## 3.0.55
### Patch Changes

  - @prosopo/logger@2.0.9

## 3.0.54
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

## 3.0.53
### Patch Changes

  - @prosopo/logger@2.0.7

## 3.0.52
### Patch Changes

  - @prosopo/logger@2.0.6

## 3.0.51
### Patch Changes

- Updated dependencies [2aabe73]
  - @prosopo/logger@2.0.5

## 3.0.50
### Patch Changes

- 4cd9035: test(dotenv): add vitest type tests for the env API
  
  Runtime tests cannot catch a published signature that silently widens. These
  pin the parts consumers depend on: `getEnv` and `getEnvFile` returning a plain
  `string` rather than `string | undefined` (both already default the absent
  case away, so a nullable return would push work back onto every caller),
  `loadEnv` returning the resolved path rather than void, and the optional
  positional arguments of `loadEnv`/`getEnvFile` in order.
- 8fba211: test(dotenv): add unit test suite covering env discovery and loading
  
  Adds 47 unit tests for `getEnv`, `getEnvFile` and `loadEnv`, reaching 100%
  statement, branch, function and line coverage, and wires the package into
  `turbo run test` so it runs in CI.
  
  Also fixes `getEnvFile` so that a `NODE_ENV` sanitising to the empty string
  (e.g. `"!!!"`) falls back to the unsuffixed `.env` rather than searching for
  the never-created `.env.` filename.
- e14fce6: chore(deps): bump vite to 6.4.3 and mongoose to 8.24.1, and adjust types for the mongoose 8.24 Document/ObjectId changes
  - @prosopo/logger@2.0.4

## 3.0.49
### Patch Changes

- Updated dependencies [6abff15]
  - @prosopo/logger@2.0.3

## 3.0.48
### Patch Changes

  - @prosopo/logger@2.0.2

## 3.0.47
### Patch Changes

  - @prosopo/logger@2.0.1

## 3.0.46
### Patch Changes

- 11f1e8c: Replace vague logger scopes (empty strings, import.meta.url, generic "CLI") with structured colon-delimited names following the convention package:subsystem:action.
- Updated dependencies [7ebb78f]
- Updated dependencies [948d36b]
- Updated dependencies [41e0e11]
- Updated dependencies [3c80664]
  - @prosopo/logger@2.0.0

## 3.0.45
### Patch Changes

  - @prosopo/logger@1.0.4

## 3.0.44
### Patch Changes

  - @prosopo/logger@1.0.3

## 3.0.43
### Patch Changes

- Updated dependencies [97cf7bd]
- Updated dependencies [6ca1125]
- Updated dependencies [32a591b]
  - @prosopo/logger@1.0.2

## 3.0.42
### Patch Changes

- 0fd81af: Extract the logger into its own `@prosopo/logger` package, out of `@prosopo/common`. Consumers now import logger symbols from `@prosopo/logger`; `@prosopo/common` no longer re-exports them. Unused `@prosopo/common` dependencies pruned where the only usage was the logger.
- Updated dependencies [0fd81af]
  - @prosopo/logger@1.0.1

## 3.0.41
### Patch Changes

  - @prosopo/common@3.1.36

## 3.0.40
### Patch Changes

  - @prosopo/common@3.1.35

## 3.0.39
### Patch Changes

- Updated dependencies [4993813]
  - @prosopo/common@3.1.34

## 3.0.38
### Patch Changes

  - @prosopo/common@3.1.33

## 3.0.37
### Patch Changes

  - @prosopo/common@3.1.32

## 3.0.36
### Patch Changes

- Updated dependencies [4a9c518]
  - @prosopo/common@3.1.31

## 3.0.35
### Patch Changes

  - @prosopo/common@3.1.30

## 3.0.34
### Patch Changes

- Updated dependencies [c5ee492]
  - @prosopo/common@3.1.29

## 3.0.33
### Patch Changes

- 0a38892: feat/cross-os-testing
- a8faa9a: bump license year
- 3acc333: Release 3.3.0
- Updated dependencies [0a38892]
- Updated dependencies [a8faa9a]
- Updated dependencies [3acc333]
  - @prosopo/common@3.1.28

## 3.0.32
### Patch Changes

  - @prosopo/common@3.1.27

## 3.0.31
### Patch Changes

- 7d5eb3f: bump
- Updated dependencies [7d5eb3f]
  - @prosopo/common@3.1.26

## 3.0.30
### Patch Changes

- 93d92a7: little bump for publish all
- Updated dependencies [93d92a7]
  - @prosopo/common@3.1.25

## 3.0.29
### Patch Changes

- 8ee8434: bump node engines to 24 and npm version to 11
- cfee479: make @prosopo/config a dev dep
- Updated dependencies [8ee8434]
- Updated dependencies [cfee479]
  - @prosopo/common@3.1.24

## 3.0.28
### Patch Changes

- e926831: mega mini bump for all to trigger publish all
- Updated dependencies [e926831]
  - @prosopo/config@3.1.23
  - @prosopo/common@3.1.23

## 3.0.27
### Patch Changes

- 8ce9205: Change engine requirements
- b6e98b2: Run npm audit
- Updated dependencies [8ce9205]
- Updated dependencies [df79c03]
- Updated dependencies [b6e98b2]
  - @prosopo/common@3.1.22
  - @prosopo/config@3.1.22

## 3.0.26
### Patch Changes

- Updated dependencies [c9d8fdf]
- Updated dependencies [b8185a4]
  - @prosopo/common@3.1.21
  - @prosopo/config@3.1.21

## 3.0.25
### Patch Changes

- Updated dependencies [1e3a838]
  - @prosopo/config@3.1.20
  - @prosopo/common@3.1.20

## 3.0.24
### Patch Changes

- 5659b24: Release 3.4.4
- Updated dependencies [f912439]
- Updated dependencies [5659b24]
  - @prosopo/common@3.1.19
  - @prosopo/config@3.1.19

## 3.0.23
### Patch Changes

- c72ecbd: Reduce noisy logs
- 50c4120: Release 3.4.3
- Updated dependencies [50c4120]
  - @prosopo/common@3.1.18
  - @prosopo/config@3.1.18

## 3.0.22
### Patch Changes

- 618703f: Release 3.4.2
- Updated dependencies [618703f]
  - @prosopo/common@3.1.17
  - @prosopo/config@3.1.17

## 3.0.21
### Patch Changes

- 11303d9: Release 3.4.0
- 18cb28b: Release 3.4.1
- Updated dependencies [11303d9]
- Updated dependencies [18cb28b]
  - @prosopo/common@3.1.16
  - @prosopo/config@3.1.16

## 3.0.20
### Patch Changes

- f3f7aec: Release 3.4.0
- Updated dependencies [f3f7aec]
  - @prosopo/common@3.1.15
  - @prosopo/config@3.1.15

## 3.0.19
### Patch Changes

- Release 3.3.1
- 0824221: Release 3.2.4
- Updated dependencies
- Updated dependencies [0824221]
  - @prosopo/common@3.1.14
  - @prosopo/config@3.1.14

## 3.0.18
### Patch Changes

- 008d112: Release 3.3.0
- Updated dependencies [008d112]
  - @prosopo/common@3.1.13
  - @prosopo/config@3.1.13

## 3.0.17
### Patch Changes

- 0824221: Release 3.2.4
- Updated dependencies [0824221]
  - @prosopo/common@3.1.12
  - @prosopo/config@3.1.12

## 3.0.16
### Patch Changes

- 1a23649: Release 3.2.3
- Updated dependencies [1a23649]
  - @prosopo/common@3.1.11
  - @prosopo/config@3.1.11

## 3.0.15
### Patch Changes

- 657a827: Release 3.2.2
- Updated dependencies [657a827]
  - @prosopo/common@3.1.10
  - @prosopo/config@3.1.10

## 3.0.14
### Patch Changes

- 4440947: fix type-only tsc compilation
- 7bdaca6: Release 3.2.1
- Updated dependencies [4440947]
- Updated dependencies [7bdaca6]
- Updated dependencies [809b984]
- Updated dependencies [809b984]
  - @prosopo/common@3.1.9
  - @prosopo/config@3.1.9

## 3.0.13
### Patch Changes

- 6fe8570: Release 3.2.0
- Updated dependencies [6fe8570]
  - @prosopo/common@3.1.8
  - @prosopo/config@3.1.8

## 3.0.12
### Patch Changes

- f304be9: Release 3.1.13
- Updated dependencies [f304be9]
  - @prosopo/common@3.1.7
  - @prosopo/config@3.1.7

## 3.0.11
### Patch Changes

- Updated dependencies [9eed772]
  - @prosopo/config@3.1.6
  - @prosopo/common@3.1.6

## 3.0.10
### Patch Changes

- 6960643: lint detect missing and unneccessary imports
- Updated dependencies [6960643]
  - @prosopo/common@3.1.5

## 3.0.9
### Patch Changes

- Updated dependencies [30e7d4d]
  - @prosopo/config@3.1.5
  - @prosopo/common@3.1.4

## 3.0.8
### Patch Changes

- Updated dependencies [44ffda2]
- Updated dependencies [a49b538]
  - @prosopo/config@3.1.4
  - @prosopo/common@3.1.3

## 3.0.7
### Patch Changes

- 828066d: remove empty test npm scripts, add missing npm test scripts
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
  - @prosopo/common@3.1.2
  - @prosopo/config@3.1.3

## 3.0.6
### Patch Changes

- eb71691: configure typecheck before bundle for vue packages
- eb71691: make typecheck script always recompile
- Updated dependencies [eb71691]
- Updated dependencies [eb71691]
  - @prosopo/common@3.1.1
  - @prosopo/config@3.1.2

## 3.0.5
### Patch Changes

- 3573f0b: fix npm scripts bundle command
- 3573f0b: build using vite, typecheck using tsc
- efd8102: Add tests for unwrap error helper
- 3573f0b: standardise all vite based npm scripts for bundling
- Updated dependencies [3573f0b]
- Updated dependencies [3573f0b]
- Updated dependencies [efd8102]
- Updated dependencies [f29fc7e]
- Updated dependencies [3573f0b]
- Updated dependencies [2d0dd8a]
  - @prosopo/common@3.1.0
  - @prosopo/config@3.1.1

## 3.0.4
### Patch Changes

- Updated dependencies [745cc89]
  - @prosopo/config@3.1.0

## 3.0.3
### Patch Changes

- Updated dependencies [5619b4b]
  - @prosopo/config@3.0.1

## 3.0.2
### Patch Changes

  - @prosopo/common@3.0.2

## 3.0.1
### Patch Changes

  - @prosopo/common@3.0.1

## 3.0.0
### Major Changes

- 64b5bcd: Access Controls

### Patch Changes

- Updated dependencies [64b5bcd]
  - @prosopo/common@3.0.0
  - @prosopo/config@3.0.0

## 2.6.4
### Patch Changes

- 86c22b8: structured logging
- Updated dependencies [86c22b8]
  - @prosopo/common@2.7.2
  - @prosopo/config@2.6.1

## 2.6.3
### Patch Changes

  - @prosopo/common@2.7.1

## 2.6.2
### Patch Changes

- Updated dependencies [8f0644a]
  - @prosopo/common@2.7.0

## 2.6.1

### Patch Changes

- Updated dependencies [04cc7ee]
  - @prosopo/common@2.6.1

## 2.6.0

### Minor Changes

- a0bfc8a: bump all pkg versions since independent versioning applied

### Patch Changes

- Updated dependencies [a0bfc8a]
  - @prosopo/config@2.6.0
  - @prosopo/common@2.6.0
