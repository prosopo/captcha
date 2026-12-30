# @prosopo/lint

## 2.8.62
### Patch Changes

- Updated dependencies [355efd3]
  - @prosopo/util@3.8.3

## 2.8.61
### Patch Changes

- Updated dependencies [256d73d]
- Updated dependencies [d313dc4]
  - @prosopo/util@3.8.2

## 2.8.60
### Patch Changes

- Updated dependencies [4f0039f]
  - @prosopo/util@3.8.1

## 2.8.59
### Patch Changes

- Updated dependencies [91be3de]
  - @prosopo/util@3.8.0

## 2.8.58
### Patch Changes

- Updated dependencies [05c784b]
  - @prosopo/util@3.7.2

## 2.8.57
### Patch Changes

- Updated dependencies [206235c]
  - @prosopo/util@3.7.1
  - @prosopo/workspace@3.2.6

## 2.8.56
### Patch Changes

- Updated dependencies [2732f63]
  - @prosopo/util@3.7.0

## 2.8.55
### Patch Changes

- a191c21: Move TODO and FIXME comments into GitHub issues. Comments that still help a reader now state the fact plainly and link the issue; lint suppressions give a real reason. No behaviour changes.
- Updated dependencies [a191c21]
  - @prosopo/util@3.6.1
  - @prosopo/workspace@3.2.6

## 2.8.54
### Patch Changes

- Updated dependencies [1ba238e]
  - @prosopo/util@3.6.0

## 2.8.53
### Patch Changes

- Updated dependencies [cdea91f]
  - @prosopo/util@3.5.0

## 2.8.52
### Patch Changes

- Updated dependencies [1966fc1]
- Updated dependencies [f13677e]
  - @prosopo/util@3.4.0
  - @prosopo/workspace@3.2.6

## 2.8.51
### Patch Changes

- 2086040: Each kind of build now writes to its own folder under dist: dist/esm (vite ESM), dist/cjs (vite CommonJS), dist/types (declarations), dist/tsc (plain tsc), dist/bundle and dist/bundle-webpack (bundles) and dist/native (the Rust addons). Turbo caches each folder separately, so building one variant no longer overwrites or invalidates another. Package exports point at the new folders; anything importing a file from dist by path has to add the variant folder.
  
  The Rust addons are no longer committed. They are built into dist/native, in debug for development and tests and fully optimised when NODE_ENV=production, so building them now needs a Rust toolchain.
  
  Code that found the repo root or its certificates by climbing a fixed number of folders up from its own file now starts from its package's folder instead (new `packageDir` in @prosopo/util/node). The fixed count stopped working once the build output moved one folder deeper.
- Updated dependencies [2086040]
  - @prosopo/util@3.3.17
  - @prosopo/workspace@3.2.5

## 2.8.50
### Patch Changes

- 46b97b7: Roll up the open Dependabot updates: express 5 (with `@types/express` 5), dotenv 18, undici 8, geolib 4, vitest 5, vite 8.1.6 everywhere, 17 minor and patch bumps (Babel, mongoose, i18next, ip-address, turbo and others), `@angular/router` in the Angular demo, and a GitHub Actions bump.
  
  The whole vitest family moves to 5.0.4, including `@vitest/coverage-v8`, because `@vitest/browser-playwright` 5 only works with vitest 5. The `@types/express-serve-static-core` override moves to 5.1.3 to match `@types/express` 5.
  
  `@prosopo/dotenv` now loads env files with `quiet: true`. Since dotenv 17, every load prints an "injected env" line to stderr unless told not to.
- Updated dependencies [46b97b7]
- Updated dependencies [d2148c8]
  - @prosopo/util@3.3.16
  - @prosopo/workspace@3.2.4

## 2.8.49
### Patch Changes

- Updated dependencies [1f36456]
  - @prosopo/util@3.3.15
  - @prosopo/workspace@3.2.3

## 2.8.48
### Patch Changes

- Updated dependencies [a17e8eb]
  - @prosopo/workspace@3.2.2
  - @prosopo/util@3.3.14

## 2.8.47
### Patch Changes

- Updated dependencies [de6bb08]
- Updated dependencies [8d7ba8c]
- Updated dependencies [995e954]
  - @prosopo/util@3.3.13

## 2.8.46
### Patch Changes

- Updated dependencies [0d29dde]
  - @prosopo/util@3.3.12

## 2.8.45
### Patch Changes

- Updated dependencies [a9141c3]
  - @prosopo/util@3.3.11

## 2.8.44
### Patch Changes

- Updated dependencies [ae121df]
  - @prosopo/util@3.3.10

## 2.8.43
### Patch Changes

- Updated dependencies [6f57ee9]
  - @prosopo/util@3.3.9

## 2.8.42
### Patch Changes

- Updated dependencies [89dd38a]
  - @prosopo/workspace@3.2.1
  - @prosopo/util@3.3.8

## 2.8.41
### Patch Changes

- Updated dependencies [68a9b41]
  - @prosopo/util@3.3.7

## 2.8.40
### Patch Changes

- Updated dependencies [16dbab0]
- Updated dependencies [d5e104b]
  - @prosopo/util@3.3.6

## 2.8.39
### Patch Changes

- Updated dependencies [2c47bb7]
- Updated dependencies [0e1171c]
- Updated dependencies [89effc8]
  - @prosopo/util@3.3.5
  - @prosopo/workspace@3.2.0

## 2.8.38
### Patch Changes

- Updated dependencies [85e8857]
  - @prosopo/util@3.3.4

## 2.8.37
### Patch Changes

- Updated dependencies [970bca2]
  - @prosopo/util@3.3.3

## 2.8.36
### Patch Changes

- Updated dependencies [849af99]
- Updated dependencies [a5ba27b]
  - @prosopo/util@3.3.2

## 2.8.35
### Patch Changes

- Updated dependencies [edcd450]
  - @prosopo/util@3.3.1

## 2.8.34
### Patch Changes

- Updated dependencies [55b1388]
  - @prosopo/util@3.3.0

## 2.8.33
### Patch Changes

- Updated dependencies [6ca1125]
  - @prosopo/util@3.2.15

## 2.8.32
### Patch Changes

- Updated dependencies [6567ce0]
  - @prosopo/util@3.2.14

## 2.8.31
### Patch Changes

- Updated dependencies [72a1218]
  - @prosopo/util@3.2.13

## 2.8.30
### Patch Changes

- 7075948: fix/lint redirects now enforces trailing slashes on templated URLs and stops false-positiving on third-party hosts that contain "prosopo.io" in the path
  
  - `isInternalLink` switched from substring matching to hostname matching via `new URL(url).hostname`, so URLs like `https://uk.trustpilot.com/review/prosopo.io` are correctly classified as external.
  - New `extractMarkdownUrl` helper splits the parenthesised content of a markdown link `[text](url ...)` on whitespace while tracking `{{ ... }}` depth, fixing the previous `split(" ")[0]` that mangled templated URLs.
  - `needsTrailingSlash` now only short-circuits when the URL **ends** in `}}`. URLs with templated middles (e.g. `{{ site.url }}/products/foo`) are audited — appending a slash to the static suffix is always safe and avoids a 301 hop that costs crawl budget.
  - Extracted the inline replacement logic into a pure `buildReplacementText` helper and added 25 unit tests covering all four functions.
- 5f1ae53: Small CSS change and test file change
- Updated dependencies [4aae4e6]
  - @prosopo/util@3.2.12

## 2.8.29
### Patch Changes

- Updated dependencies [a25dffa]
  - @prosopo/util@3.2.11

## 2.8.28
### Patch Changes

- Updated dependencies [346edd7]
  - @prosopo/util@3.2.10

## 2.8.27
### Patch Changes

- Updated dependencies [22bfee7]
  - @prosopo/util@3.2.9

## 2.8.26
### Patch Changes

- Updated dependencies [e0fb3d6]
- Updated dependencies [f3f23e3]
  - @prosopo/util@3.2.8

## 2.8.25
### Patch Changes

- Updated dependencies [e1ea65f]
  - @prosopo/util@3.2.7

## 2.8.24
### Patch Changes

- Updated dependencies [adb89a6]
  - @prosopo/util@3.2.6

## 2.8.23
### Patch Changes

- 0a38892: feat/cross-os-testing
- a8faa9a: bump license year
- 3acc333: Release 3.3.0
- Updated dependencies [a53526b]
- Updated dependencies [0a38892]
- Updated dependencies [a8faa9a]
- Updated dependencies [3acc333]
  - @prosopo/util@3.2.5

## 2.8.22
### Patch Changes

- 7d5eb3f: bump
- Updated dependencies [7d5eb3f]
  - @prosopo/util@3.2.4

## 2.8.21
### Patch Changes

- 93d92a7: little bump for publish all
- Updated dependencies [93d92a7]
  - @prosopo/util@3.2.3

## 2.8.20
### Patch Changes

- 8ee8434: bump node engines to 24 and npm version to 11
- cfee479: make @prosopo/config a dev dep
- Updated dependencies [8ee8434]
- Updated dependencies [cfee479]
  - @prosopo/util@3.2.2

## 2.8.19
### Patch Changes

- e926831: mega mini bump for all to trigger publish all
- Updated dependencies [e926831]
  - @prosopo/config@3.1.23
  - @prosopo/util@3.2.1

## 2.8.18
### Patch Changes

- 8ce9205: Change engine requirements
- b6e98b2: Run npm audit
- Updated dependencies [bb5f41c]
- Updated dependencies [8ce9205]
- Updated dependencies [df79c03]
- Updated dependencies [b6e98b2]
  - @prosopo/util@3.2.0
  - @prosopo/config@3.1.22

## 2.8.17
### Patch Changes

- Updated dependencies [005ce66]
  - @prosopo/util@3.1.7

## 2.8.16
### Patch Changes

- Updated dependencies [b8185a4]
  - @prosopo/config@3.1.21
  - @prosopo/util@3.1.6

## 2.8.15
### Patch Changes

- Updated dependencies [1e3a838]
  - @prosopo/config@3.1.20
  - @prosopo/util@3.1.5

## 2.8.14
### Patch Changes

- 5659b24: Release 3.4.4
- Updated dependencies [5659b24]
  - @prosopo/util@3.1.4
  - @prosopo/config@3.1.19

## 2.8.13
### Patch Changes

- 50c4120: Release 3.4.3
- Updated dependencies [50c4120]
  - @prosopo/util@3.1.3
  - @prosopo/config@3.1.18

## 2.8.12
### Patch Changes

- 618703f: Release 3.4.2
- Updated dependencies [618703f]
  - @prosopo/util@3.1.2
  - @prosopo/config@3.1.17

## 2.8.11
### Patch Changes

- 11303d9: Release 3.4.0
- 18cb28b: Release 3.4.1
- Updated dependencies [11303d9]
- Updated dependencies [18cb28b]
  - @prosopo/util@3.1.1
  - @prosopo/config@3.1.16

## 2.8.10
### Patch Changes

- f3f7aec: Release 3.4.0
- Updated dependencies [f3f7aec]
- Updated dependencies [6768f14]
  - @prosopo/util@3.1.0
  - @prosopo/config@3.1.15

## 2.8.9
### Patch Changes

- Release 3.3.1
- 0824221: Release 3.2.4
- Updated dependencies
- Updated dependencies [0824221]
  - @prosopo/util@3.0.17
  - @prosopo/config@3.1.14

## 2.8.8
### Patch Changes

- 008d112: Release 3.3.0
- Updated dependencies [008d112]
  - @prosopo/util@3.0.16
  - @prosopo/config@3.1.13

## 2.8.7
### Patch Changes

- 0824221: Release 3.2.4
- Updated dependencies [0824221]
  - @prosopo/util@3.0.15
  - @prosopo/config@3.1.12

## 2.8.6
### Patch Changes

- 1a23649: Release 3.2.3
- Updated dependencies [1a23649]
  - @prosopo/util@3.0.14
  - @prosopo/config@3.1.11

## 2.8.5
### Patch Changes

- 657a827: Release 3.2.2
- Updated dependencies [657a827]
  - @prosopo/util@3.0.13
  - @prosopo/config@3.1.10

## 2.8.4
### Patch Changes

- 4440947: fix type-only tsc compilation
- 7bdaca6: Release 3.2.1
- 6339d8e: Allow webp
- Updated dependencies [4440947]
- Updated dependencies [7bdaca6]
- Updated dependencies [809b984]
- Updated dependencies [809b984]
  - @prosopo/util@3.0.12
  - @prosopo/config@3.1.9

## 2.8.3
### Patch Changes

- 6fe8570: Release 3.2.0
- Updated dependencies [6fe8570]
  - @prosopo/util@3.0.11
  - @prosopo/config@3.1.8

## 2.8.2
### Patch Changes

- f304be9: Release 3.1.13
- Updated dependencies [f304be9]
  - @prosopo/util@3.0.10
  - @prosopo/config@3.1.7

## 2.8.1
### Patch Changes

- Updated dependencies [9eed772]
- Updated dependencies [ebb0168]
  - @prosopo/config@3.1.6
  - @prosopo/util@3.0.9

## 2.8.0
### Minor Changes

- 6960643: lint detect missing and unneccessary imports

### Patch Changes

- Updated dependencies [6960643]
  - @prosopo/util@3.0.8

## 2.7.11
### Patch Changes

- a436d90: Add ignore paths to JSON linter
- Updated dependencies [30e7d4d]
  - @prosopo/config@3.1.5
  - @prosopo/util@3.0.7

## 2.7.10
### Patch Changes

- 1f3a02f: Release 3.1.8

## 2.7.9
### Patch Changes

- 8cc6551: x

## 2.7.8
### Patch Changes

- Updated dependencies [44ffda2]
- Updated dependencies [a49b538]
  - @prosopo/config@3.1.4
  - @prosopo/util@3.0.6

## 2.7.7
### Patch Changes

- e5b8b3d: allow tests to be in tsx, not just ts
- 387160a: handle undefined "includes" property on tsconfig files
- 6352635: allow engines to not be set in a package.json when linting
- 828066d: remove empty test npm scripts, add missing npm test scripts
- 91bbe87: configure typecheck before bundle for vue packages
- 91bbe87: make typecheck script always recompile
- 346e092: NODE_ENV default to "development"
- 5d36e05: remove tsc --force
- ae468a6: add json linting
- Updated dependencies [828066d]
- Updated dependencies [91bbe87]
- Updated dependencies [3ef4fd2]
- Updated dependencies [91bbe87]
- Updated dependencies [346e092]
- Updated dependencies [5d36e05]
  - @prosopo/config@3.1.3
  - @prosopo/util@3.0.5

## 2.7.6
### Patch Changes

- eb71691: configure typecheck before bundle for vue packages
- eb71691: make typecheck script always recompile
- Updated dependencies [eb71691]
- Updated dependencies [eb71691]
  - @prosopo/util@3.0.4
  - @prosopo/config@3.1.2

## 2.7.5
### Patch Changes

- 3573f0b: fix npm scripts bundle command
- 3573f0b: build using vite, typecheck using tsc
- efd8102: Add tests for unwrap error helper
- 3573f0b: standardise all vite based npm scripts for bundling
- Updated dependencies [52dbf21]
- Updated dependencies [3573f0b]
- Updated dependencies [3573f0b]
- Updated dependencies [efd8102]
- Updated dependencies [3573f0b]
- Updated dependencies [2d0dd8a]
  - @prosopo/util@3.0.3
  - @prosopo/config@3.1.1

## 2.7.4
### Patch Changes

  - @prosopo/util@3.0.2

## 2.7.3
### Patch Changes

  - @prosopo/util@3.0.1

## 2.7.2
### Patch Changes

- Updated dependencies [64b5bcd]
  - @prosopo/util@3.0.0

## 2.7.1
### Patch Changes

  - @prosopo/util@2.6.1

## 2.7.0
### Minor Changes

- 8f0644a: Taking required functions from polkadot/keyring and polkadot/util-crypto in-house and removing WASM dependencies. Adding @scure JS-based sr25519 function instead.

## 2.6.0

### Minor Changes

- a0bfc8a: bump all pkg versions since independent versioning applied

### Patch Changes

- Updated dependencies [a0bfc8a]
  - @prosopo/util@2.6.0
