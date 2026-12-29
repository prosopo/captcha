# @prosopo/server

## 2.15.14
### Patch Changes

- Updated dependencies [7b8e109]
- Updated dependencies [355efd3]
- Updated dependencies [070a7ed]
  - @prosopo/types@5.42.5
  - @prosopo/api@4.13.7
  - @prosopo/util@3.8.3
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.53
  - @prosopo/load-balancer@2.13.9
  - @prosopo/locale@3.14.9
  - @prosopo/logger@2.1.17

## 2.15.13
### Patch Changes

- Updated dependencies [8656ae9]
- Updated dependencies [37ff30a]
  - @prosopo/types@5.42.4
  - @prosopo/api@4.13.6
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.52
  - @prosopo/load-balancer@2.13.8

## 2.15.12
### Patch Changes

- Updated dependencies [aef11df]
- Updated dependencies [a0a331a]
  - @prosopo/types@5.42.3
  - @prosopo/api@4.13.5
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.51
  - @prosopo/load-balancer@2.13.7

## 2.15.11
### Patch Changes

- Updated dependencies [0d40796]
  - @prosopo/types@5.42.2
  - @prosopo/api@4.13.4
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.50
  - @prosopo/load-balancer@2.13.6

## 2.15.10
### Patch Changes

- Updated dependencies [de615ad]
- Updated dependencies [4d89269]
  - @prosopo/types@5.42.1
  - @prosopo/api@4.13.3
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.49
  - @prosopo/load-balancer@2.13.5

## 2.15.9
### Patch Changes

- Updated dependencies [abda5b1]
  - @prosopo/types@5.42.0
  - @prosopo/api@4.13.2
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.48
  - @prosopo/load-balancer@2.13.4

## 2.15.8
### Patch Changes

- Updated dependencies [81c3d08]
  - @prosopo/types@5.41.0
  - @prosopo/api@4.13.1
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.47
  - @prosopo/load-balancer@2.13.3

## 2.15.7
### Patch Changes

- Updated dependencies [7737f83]
  - @prosopo/types@5.40.0
  - @prosopo/api@4.13.0
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.46
  - @prosopo/load-balancer@2.13.2

## 2.15.6
### Patch Changes

- Updated dependencies [a7b2c42]
- Updated dependencies [f5d1c3d]
- Updated dependencies [9aca715]
  - @prosopo/types@5.39.0
  - @prosopo/api@4.12.1
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.45
  - @prosopo/load-balancer@2.13.1

## 2.15.5
### Patch Changes

- Updated dependencies [cd7675f]
- Updated dependencies [dab9014]
- Updated dependencies [0d590bc]
- Updated dependencies [555198b]
- Updated dependencies [7c8754d]
  - @prosopo/types@5.38.0
  - @prosopo/api@4.12.0
  - @prosopo/load-balancer@2.13.0
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.44

## 2.15.4
### Patch Changes

- Updated dependencies [26150e5]
- Updated dependencies [256d73d]
- Updated dependencies [4e10911]
- Updated dependencies [d313dc4]
  - @prosopo/types@5.37.0
  - @prosopo/util@3.8.2
  - @prosopo/api@4.11.14
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.43
  - @prosopo/load-balancer@2.12.4
  - @prosopo/locale@3.14.8
  - @prosopo/logger@2.1.16

## 2.15.3
### Patch Changes

- Updated dependencies [fbf5921]
- Updated dependencies [4f0039f]
- Updated dependencies [663539c]
  - @prosopo/types@5.36.0
  - @prosopo/util@3.8.1
  - @prosopo/api@4.11.13
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.42
  - @prosopo/load-balancer@2.12.3
  - @prosopo/locale@3.14.7
  - @prosopo/logger@2.1.15

## 2.15.2
### Patch Changes

- c4b5647: JWT verification now allows 5 seconds of clock skew on `nbf`, `iat` and `exp` (exported as `CLOCK_SKEW_LEEWAY_SECONDS`), so a token from a machine whose clock is slightly ahead or behind is no longer rejected. The provider's client record sync also tolerates that skew. The 30 second allowance for future-dated captcha tokens is kept for now under a named constant, and drops to the shared value once a fleet clock-drift alert exists.
- Updated dependencies [1e3f6c3]
- Updated dependencies [91be3de]
- Updated dependencies [acdbc58]
- Updated dependencies [db707a9]
  - @prosopo/types@5.35.0
  - @prosopo/util@3.8.0
  - @prosopo/keyring@2.10.41
  - @prosopo/api@4.11.12
  - @prosopo/common@3.3.2
  - @prosopo/load-balancer@2.12.2
  - @prosopo/locale@3.14.6
  - @prosopo/logger@2.1.14

## 2.15.1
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
  - @prosopo/api@4.11.11
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.40
  - @prosopo/load-balancer@2.12.1
  - @prosopo/locale@3.14.5
  - @prosopo/logger@2.1.13

## 2.15.0
### Minor Changes

- 32fe779: `isVerified` still answers `verified: false` when the provider or the provider list times out, and now also sets `timedOut: true` so a caller that fails open on an unanswered verify can tell a timeout from a rejection. A new optional `providerListTimeoutMs` server setting bounds the provider-list fetch, and `findProvider` / `getProviders` accept a timeout for it.
  
  The self-hosted `/siteverify` now answers a timed-out verify with `timedOut: true` and a neutral score of 0.5 (`TIMED_OUT_VERIFY_SCORE`) instead of 0, which read as a confident human.

### Patch Changes

- Updated dependencies [8ae0d52]
- Updated dependencies [2259e3a]
- Updated dependencies [32fe779]
- Updated dependencies [2d029db]
  - @prosopo/types@5.33.0
  - @prosopo/load-balancer@2.12.0
  - @prosopo/api@4.11.10
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.39

## 2.14.27
### Patch Changes

- Updated dependencies [820cfb4]
  - @prosopo/types@5.32.7
  - @prosopo/api@4.11.9
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.38
  - @prosopo/load-balancer@2.11.42

## 2.14.26
### Patch Changes

- Updated dependencies [869afe9]
  - @prosopo/types@5.32.6
  - @prosopo/api@4.11.8
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.37
  - @prosopo/load-balancer@2.11.41

## 2.14.25
### Patch Changes

- Updated dependencies [39f7f5d]
- Updated dependencies [72a65e0]
  - @prosopo/types@5.32.5
  - @prosopo/api@4.11.7
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.36
  - @prosopo/load-balancer@2.11.40

## 2.14.24
### Patch Changes

- Updated dependencies [84cc501]
- Updated dependencies [73f2e14]
  - @prosopo/types@5.32.4
  - @prosopo/api@4.11.6
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.35
  - @prosopo/load-balancer@2.11.39

## 2.14.23
### Patch Changes

- Updated dependencies [2fa0548]
- Updated dependencies [1a51d8b]
  - @prosopo/types@5.32.3
  - @prosopo/api@4.11.5
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.34
  - @prosopo/load-balancer@2.11.38

## 2.14.22
### Patch Changes

- Updated dependencies [da603f4]
  - @prosopo/types@5.32.2
  - @prosopo/api@4.11.4
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.33
  - @prosopo/load-balancer@2.11.37

## 2.14.21
### Patch Changes

- Updated dependencies [a06ca60]
  - @prosopo/types@5.32.1
  - @prosopo/api@4.11.3
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.32
  - @prosopo/load-balancer@2.11.36

## 2.14.20
### Patch Changes

- Updated dependencies [55da81f]
  - @prosopo/types@5.32.0
  - @prosopo/api@4.11.2
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.31
  - @prosopo/load-balancer@2.11.35

## 2.14.19
### Patch Changes

- Updated dependencies [1f29d99]
- Updated dependencies [adabe50]
  - @prosopo/types@5.31.0
  - @prosopo/api@4.11.1
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.30
  - @prosopo/load-balancer@2.11.34

## 2.14.18
### Patch Changes

- Updated dependencies [a7a60f4]
- Updated dependencies [b877bd4]
  - @prosopo/types@5.30.0
  - @prosopo/api@4.11.0
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.29
  - @prosopo/load-balancer@2.11.33

## 2.14.17
### Patch Changes

- Updated dependencies [93620d4]
  - @prosopo/types@5.29.1
  - @prosopo/api@4.10.4
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.28
  - @prosopo/load-balancer@2.11.32

## 2.14.16
### Patch Changes

- Updated dependencies [88aa878]
- Updated dependencies [89c3078]
- Updated dependencies [f868427]
- Updated dependencies [206235c]
- Updated dependencies [5345619]
- Updated dependencies [2e606df]
- Updated dependencies [f7e7ea0]
- Updated dependencies [8c68a26]
- Updated dependencies [c677fb6]
- Updated dependencies [818c669]
  - @prosopo/types@5.29.0
  - @prosopo/api@4.10.3
  - @prosopo/keyring@2.10.27
  - @prosopo/logger@2.1.12
  - @prosopo/util@3.7.1
  - @prosopo/load-balancer@2.11.31
  - @prosopo/common@3.3.2
  - @prosopo/locale@3.14.4

## 2.14.15
### Patch Changes

- Updated dependencies [624db1a]
  - @prosopo/types@5.28.2
  - @prosopo/api@4.10.2
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.26
  - @prosopo/load-balancer@2.11.30

## 2.14.14
### Patch Changes

- Updated dependencies [b2e3f27]
  - @prosopo/types@5.28.1
  - @prosopo/api@4.10.1
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.25
  - @prosopo/load-balancer@2.11.29

## 2.14.13
### Patch Changes

- Updated dependencies [2732f63]
- Updated dependencies [fc89f02]
  - @prosopo/util@3.7.0
  - @prosopo/types@5.28.0
  - @prosopo/api@4.10.0
  - @prosopo/keyring@2.10.24
  - @prosopo/load-balancer@2.11.28
  - @prosopo/locale@3.14.3
  - @prosopo/logger@2.1.11
  - @prosopo/common@3.3.2

## 2.14.12
### Patch Changes

- 6b96e77: Name the captcha-type sets, and serve or verify each type from one table.
  
  `@prosopo/types` now exports three named sets in place of the unions that were
  spelled out by hand across the codebase:
  
  - `ChallengeCaptchaType`: pow, image, puzzle, icon-order and audio. Anything a
    user can be asked to solve.
  - `ConcreteCaptchaType`: the same minus audio. What a session can be minted
    as (moved here from the provider).
  - `InteractiveCaptchaType`: image, puzzle and icon-order. What a PoW solve can
    escalate into.
  
  Each has a constant array, a schema and an `is…` guard.
  `DecisionMachineCaptchaTypeSchema` and `DecisionMachineCaptchaType` stay as
  aliases.
  
  The provider serves a chosen type through one `sendChallenge` table, used by
  the configured-type short-circuit and the access-policy handler. The server
  verifies through one table keyed on `ChallengeCaptchaType`. A new type that is
  missing from either table is a compile error.
  
  Behaviour changes:
  
  - An access rule that pins icon-order now serves icon-order. Before, the
    access-policy handler only knew image, pow and puzzle, so the rule was
    ignored and the request fell through to the decision machine.
  - A blocked session is recorded against the type the request would have been
    served instead of always `image`. Per-type session counts already exclude
    blocked sessions, so traffic figures do not move.
  
  Sessions also store `challengeParams`, the type-specific knobs grouped under
  the type the session was minted as. It is written alongside the existing flat
  fields, which stay the source of truth, so no reader or backfill changes are
  needed.
- Updated dependencies [e1cb7f4]
- Updated dependencies [7caad4c]
- Updated dependencies [6b96e77]
- Updated dependencies [a191c21]
  - @prosopo/types@5.27.0
  - @prosopo/util@3.6.1
  - @prosopo/api@4.9.2
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.23
  - @prosopo/load-balancer@2.11.27
  - @prosopo/locale@3.14.2
  - @prosopo/logger@2.1.10

## 2.14.11
### Patch Changes

- Updated dependencies [d9520ea]
- Updated dependencies [1ba238e]
  - @prosopo/types@5.26.0
  - @prosopo/util@3.6.0
  - @prosopo/api@4.9.1
  - @prosopo/load-balancer@2.11.26
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.22
  - @prosopo/locale@3.14.1
  - @prosopo/logger@2.1.9

## 2.14.10
### Patch Changes

- Updated dependencies [b80b627]
- Updated dependencies [007f43c]
  - @prosopo/types@5.25.0
  - @prosopo/api@4.9.0
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.21
  - @prosopo/load-balancer@2.11.25

## 2.14.9
### Patch Changes

- cdea91f: Stop malformed input from turning into silent wrong values or unhandled throws. Numbers from env vars, headers, request fields and CLI flags are now parsed strictly: "12abc" is no longer read as 12, and an empty string is no longer read as 0. A bad request timestamp now gets a 400 response instead of a 500 or NaN. JSON reads name the file or source that was bad, and JSON writes no longer throw on bigints. Composite IP addresses and dates that cannot be read are now rejected instead of crashing or slipping through as an Invalid Date.
- Updated dependencies [91ef450]
- Updated dependencies [7c58be4]
- Updated dependencies [cdea91f]
- Updated dependencies [f679760]
- Updated dependencies [cf9a1bb]
- Updated dependencies [cdea91f]
- Updated dependencies [ec4ed10]
  - @prosopo/types@5.24.0
  - @prosopo/api@4.8.7
  - @prosopo/locale@3.14.0
  - @prosopo/logger@2.1.8
  - @prosopo/util@3.5.0
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.20
  - @prosopo/load-balancer@2.11.24

## 2.14.8
### Patch Changes

- Updated dependencies [bea67d6]
  - @prosopo/types@5.23.1
  - @prosopo/api@4.8.6
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.19
  - @prosopo/load-balancer@2.11.23

## 2.14.7
### Patch Changes

- Updated dependencies [ae0fc8d]
- Updated dependencies [77fdb57]
  - @prosopo/types@5.23.0
  - @prosopo/api@4.8.5
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.18
  - @prosopo/load-balancer@2.11.22

## 2.14.6
### Patch Changes

- Updated dependencies [8bf0957]
  - @prosopo/types@5.22.0
  - @prosopo/api@4.8.4
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.17
  - @prosopo/load-balancer@2.11.21

## 2.14.5
### Patch Changes

- Updated dependencies [b18a733]
- Updated dependencies [fb7e3ec]
- Updated dependencies [25a151e]
  - @prosopo/types@5.21.0
  - @prosopo/api@4.8.3
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.16
  - @prosopo/load-balancer@2.11.20

## 2.14.4
### Patch Changes

- Updated dependencies [23ef59a]
- Updated dependencies [b52263f]
  - @prosopo/types@5.20.2
  - @prosopo/api@4.8.2
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.15
  - @prosopo/load-balancer@2.11.19
  - @prosopo/locale@3.13.2
  - @prosopo/logger@2.1.7
  - @prosopo/util@3.4.0

## 2.14.3
### Patch Changes

- Updated dependencies [f019ec4]
  - @prosopo/types@5.20.1
  - @prosopo/api@4.8.1
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.14
  - @prosopo/load-balancer@2.11.18

## 2.14.2
### Patch Changes

- 1966fc1: Bump the npm-minor-and-patch group across 1 directory with 15 updates
- Updated dependencies [1966fc1]
- Updated dependencies [c69b636]
- Updated dependencies [78107d9]
- Updated dependencies [d6cc6fe]
- Updated dependencies [f13677e]
- Updated dependencies [77bd891]
- Updated dependencies [76b6edd]
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.13
  - @prosopo/load-balancer@2.11.17
  - @prosopo/locale@3.13.2
  - @prosopo/logger@2.1.7
  - @prosopo/types@5.20.0
  - @prosopo/util@3.4.0
  - @prosopo/api@4.8.0

## 2.14.1
### Patch Changes

- 2086040: Each kind of build now writes to its own folder under dist: dist/esm (vite ESM), dist/cjs (vite CommonJS), dist/types (declarations), dist/tsc (plain tsc), dist/bundle and dist/bundle-webpack (bundles) and dist/native (the Rust addons). Turbo caches each folder separately, so building one variant no longer overwrites or invalidates another. Package exports point at the new folders; anything importing a file from dist by path has to add the variant folder.
  
  The Rust addons are no longer committed. They are built into dist/native, in debug for development and tests and fully optimised when NODE_ENV=production, so building them now needs a Rust toolchain.
  
  Code that found the repo root or its certificates by climbing a fixed number of folders up from its own file now starts from its package's folder instead (new `packageDir` in @prosopo/util/node). The fixed count stopped working once the build output moved one folder deeper.
- Updated dependencies [2086040]
- Updated dependencies [915f30b]
  - @prosopo/api@4.7.7
  - @prosopo/common@3.3.1
  - @prosopo/keyring@2.10.12
  - @prosopo/load-balancer@2.11.16
  - @prosopo/locale@3.13.1
  - @prosopo/logger@2.1.6
  - @prosopo/types@5.19.0
  - @prosopo/util@3.3.17

## 2.14.0
### Minor Changes

- f695b3a: `ProsopoServer.isVerified` now resolves `{ verified: false }` when verification cannot be completed — a malformed token, an unreachable provider list or provider, a provider request that times out, or a signing failure — instead of throwing. A timed-out provider request used to reject with a 504 error; it now answers "not verified" too. The outcome is still fail-closed, but site owners who did not wrap the call in `try`/`catch` no longer return a 500 from their own endpoint. The underlying error, with its 504 or 500 status, is still logged.

### Patch Changes

- Updated dependencies [b460b0b]
- Updated dependencies [159766a]
  - @prosopo/locale@3.13.0
  - @prosopo/types@5.18.0
  - @prosopo/api@4.7.6
  - @prosopo/common@3.3.0
  - @prosopo/keyring@2.10.11
  - @prosopo/load-balancer@2.11.15

## 2.13.8
### Patch Changes

- Updated dependencies [49892fc]
  - @prosopo/locale@3.12.1
  - @prosopo/types@5.17.1
  - @prosopo/api@4.7.5
  - @prosopo/common@3.3.0
  - @prosopo/keyring@2.10.10
  - @prosopo/load-balancer@2.11.14

## 2.13.7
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
  - @prosopo/api@4.7.4
  - @prosopo/common@3.3.0
  - @prosopo/keyring@2.10.9
  - @prosopo/load-balancer@2.11.13
  - @prosopo/locale@3.12.0
  - @prosopo/logger@2.1.5
  - @prosopo/types@5.17.0
  - @prosopo/util@3.3.16

## 2.13.6
### Patch Changes

- Updated dependencies [b6e9459]
  - @prosopo/locale@3.11.1
  - @prosopo/common@3.2.3
  - @prosopo/types@5.16.3
  - @prosopo/api@4.7.3
  - @prosopo/keyring@2.10.8
  - @prosopo/load-balancer@2.11.12
  - @prosopo/logger@2.1.4
  - @prosopo/util@3.3.15

## 2.13.5
### Patch Changes

- Updated dependencies [49e9385]
- Updated dependencies [03df637]
  - @prosopo/locale@3.11.0
  - @prosopo/types@5.16.2
  - @prosopo/common@3.2.2
  - @prosopo/api@4.7.2
  - @prosopo/keyring@2.10.7
  - @prosopo/load-balancer@2.11.11

## 2.13.4
### Patch Changes

- Updated dependencies [e841741]
  - @prosopo/locale@3.10.1
  - @prosopo/common@3.2.1
  - @prosopo/types@5.16.1
  - @prosopo/keyring@2.10.6
  - @prosopo/load-balancer@2.11.10
  - @prosopo/api@4.7.1

## 2.13.3
### Patch Changes

- aec7857: Type-check translation keys on the server and every language file.
  
  - `req.t` and `req.i18n.t` only accept keys from the English catalogue, so a typo fails to compile.
  - New `TargetKey`, `targetKeys` and `isTargetKey` for image labels. An image label with no translation now shows the English label (and logs a warning) instead of the raw `TARGET.<label>` key.
  - Every language file must have the English file's keys, checked by `typecheck`.
  - `@prosopo/server` returns the key instead of `undefined` for its status text when i18next is not initialised.
  - Removed the last `@ts-ignore` in `@prosopo/locale`.
- Updated dependencies [eb99b3d]
- Updated dependencies [f3f7243]
- Updated dependencies [cbb6a10]
- Updated dependencies [4961a7e]
- Updated dependencies [b351896]
- Updated dependencies [f8eddf7]
- Updated dependencies [aec7857]
- Updated dependencies [0bd0230]
- Updated dependencies [6b11b15]
- Updated dependencies [f8eddf7]
- Updated dependencies [1634139]
  - @prosopo/locale@3.10.0
  - @prosopo/types@5.16.0
  - @prosopo/common@3.2.0
  - @prosopo/api@4.7.0
  - @prosopo/keyring@2.10.5
  - @prosopo/load-balancer@2.11.9

## 2.13.2
### Patch Changes

- Updated dependencies [1f36456]
- Updated dependencies [0e02b4b]
  - @prosopo/types@5.15.1
  - @prosopo/util@3.3.15
  - @prosopo/api@4.6.1
  - @prosopo/common@3.1.65
  - @prosopo/keyring@2.10.4
  - @prosopo/load-balancer@2.11.8
  - @prosopo/logger@2.1.4

## 2.13.1
### Patch Changes

- Updated dependencies [4570692]
  - @prosopo/api@4.6.0
  - @prosopo/types@5.15.0
  - @prosopo/common@3.1.64
  - @prosopo/keyring@2.10.3
  - @prosopo/load-balancer@2.11.7

## 2.13.0
### Minor Changes

- b299a91: An audio challenge, offered only as an accessibility alternative, like reCAPTCHA's audio option. The user hears a short sequence of spoken digits and types them in.
  
  It is off by default and needs two switches. Prosopo has to turn on the `captchaTypeFeatureFlags.audio` feature flag for the site, which the site owner cannot do, and the site owner has to set `audioAccessibilityEnabled`. When both are on, image, puzzle and icon-order challenges show a "Use audio instead" button. Pressing it swaps the visual challenge for the audio one. After a wrong answer the user stays on audio and gets a fresh clip.
  
  Audio is never a captcha type that can be selected or routed to. A site's `captchaType`, traffic-filter categories, Restrict rules and the site-key CLI all reject it, and routing, PoW escalation and the severity tiers leave it out. The provider only serves audio against the visual session the user was already given, and only on a site with both switches on; any other audio request is refused before the session is used up, and a request without a session is always refused.
  
  The spoken digits are synthesised by `@prosopo/audio-assets`, so there is no recorded set of clips to collect. The answer never leaves the provider, and a challenge can be submitted and verified only once, even under concurrent requests. `@prosopo/procaptcha-audio` is the widget. It and the "Use audio instead" button are built on the shared widget code in `@prosopo/procaptcha-common`, and the provider side is built on the shared interactive-captcha code that puzzle and icon-order use.
  
  The demo playground has audio pages, and there is an end-to-end test for it.
- e13d7a8: New captcha type: `iconOrder`. The user is shown a frame of icons and a legend, and clicks the legend's icons in the order given.
  
  Icon-order is off by default. Only Prosopo can switch it on for a site, with the `captchaTypeFeatureFlags.iconOrder` feature flag; the site owner cannot. A site without the flag is never served icon-order by any route, and the challenge endpoint refuses it. Once the flag is on, the owner can still keep icon-order out of the frictionless flow with `frictionlessTypes.iconOrder`, the same way as image and puzzle.
  
  The answer never leaves the provider. Icon positions are stored on the challenge record, and the widget receives only the rendered frame and legend. Grading checks order as well as position, and each icon's hit radius scales with its size. Verifying a token is single-use under concurrent requests.
  
  `@prosopo/icon-order-assets` draws the imagery, and `@prosopo/procaptcha-icon-order` is the widget. Its text is translated into every supported language.
  
  Puzzle and icon-order now share their server code: challenge and solution handlers, the verify route, the submit and verify pipeline, and the database record methods. The widget code they have in common moves into `@prosopo/procaptcha-common`: the lazy mount wrapper, manager expiry and dispose, spent-session handling, behavioural data encryption and trusted click coordinates. Puzzle's behaviour is unchanged.
  
  The demo playground has icon-order pages, and there is an end-to-end test for it.

### Patch Changes

- Updated dependencies [b299a91]
- Updated dependencies [e13d7a8]
- Updated dependencies [270395d]
  - @prosopo/types@5.14.0
  - @prosopo/api@4.5.0
  - @prosopo/keyring@2.10.2
  - @prosopo/common@3.1.63
  - @prosopo/load-balancer@2.11.6

## 2.12.15
### Patch Changes

- Updated dependencies [1c13037]
- Updated dependencies [f961dab]
- Updated dependencies [a17e8eb]
- Updated dependencies [7d57d2a]
- Updated dependencies [dcb691b]
- Updated dependencies [80b7780]
- Updated dependencies [dd4c27c]
  - @prosopo/types@5.13.0
  - @prosopo/util@3.3.14
  - @prosopo/api@4.4.0
  - @prosopo/common@3.1.62
  - @prosopo/keyring@2.10.1
  - @prosopo/load-balancer@2.11.5
  - @prosopo/logger@2.1.3

## 2.12.14
### Patch Changes

- Updated dependencies [ede4352]
- Updated dependencies [de6bb08]
- Updated dependencies [2145922]
- Updated dependencies [70fcefd]
- Updated dependencies [06784d0]
- Updated dependencies [06784d0]
- Updated dependencies [8d7ba8c]
- Updated dependencies [995e954]
  - @prosopo/keyring@2.10.0
  - @prosopo/types@5.12.0
  - @prosopo/util@3.3.13
  - @prosopo/load-balancer@2.11.4
  - @prosopo/common@3.1.61
  - @prosopo/api@4.3.8
  - @prosopo/logger@2.1.2

## 2.12.13
### Patch Changes

- Updated dependencies [254bc05]
  - @prosopo/types@5.11.1
  - @prosopo/api@4.3.7
  - @prosopo/keyring@2.9.99
  - @prosopo/load-balancer@2.11.3

## 2.12.12
### Patch Changes

- e5aefc6: Stop re-downloading the provider list on every server-side verification.
  
  `ProsopoServer.isVerified` only needs the list to find the one provider that minted the token, but it called `loadBalancer` directly, which fetches the list fresh every time. The package already had a cached `getProviders`, and the verify path was the one caller not using it.
  
  That fetch was measured at 201 ms (p50, and flat — 216 ms at p90) inside the production `siteverify` lambda, on a total invocation of 376 ms. It is a 5.6 KB file listing eight providers that changes when the fleet does, and it was being downloaded roughly 360,000 times a day.
  
  `getProviders` is now keyed by environment *and* ipMode — the `ipv4`/`ipv6` sections of the list carry different urls to the dual-stack default, so they can't share a cache entry — and it ages entries out after five minutes, matching the `cache-control: max-age=300` the list is served with.
  
  A new `findProvider` does the lookup. On a miss it reloads the list once before giving up, so a pronode added part-way through the TTL still verifies the tokens it has already minted. That reload is rate-limited to once every ten seconds, because `providerUrl` is read from the token and an unknown url is a miss too — without the floor, a caller could put the fetch back on every request.
- dab0338: A site owner's `isVerified` call no longer hangs when the provider stops answering. Requests from `@prosopo/api` clients can now carry a timeout, and `@prosopo/server` sets one of 10 seconds for its verify calls. You can change it with the new `providerRequestTimeoutMs` config option. When the timeout fires, `isVerified` throws `API.BAD_REQUEST` with code 504 and the user is not verified. Before, the call waited for the platform default of about 300 seconds. Browser clients keep their current behaviour.
- 2cd89a9: Reject captcha tokens whose timestamp is dated in the future when the server-side SDK runs its local freshness pre-check. Previously the check only compared `now - timestamp` against the timeout, so any timestamp ahead of the verifier's clock was treated as recent and passed straight through to the provider. A small clock-skew allowance is kept for honest drift between the issuing provider and the verifier.
- Updated dependencies [59b7e87]
- Updated dependencies [b5e55a6]
- Updated dependencies [e5aefc6]
- Updated dependencies [5375d10]
- Updated dependencies [0c8678e]
- Updated dependencies [b77c5f4]
- Updated dependencies [dab0338]
- Updated dependencies [0d29dde]
  - @prosopo/types@5.11.0
  - @prosopo/common@3.1.60
  - @prosopo/load-balancer@2.11.2
  - @prosopo/api@4.3.6
  - @prosopo/util@3.3.12
  - @prosopo/keyring@2.9.98
  - @prosopo/logger@2.1.1

## 2.12.11
### Patch Changes

- Updated dependencies [fda0eba]
- Updated dependencies [1728cd0]
- Updated dependencies [20542d8]
- Updated dependencies [eebe6ee]
  - @prosopo/types@5.10.2
  - @prosopo/api@4.3.5
  - @prosopo/keyring@2.9.97
  - @prosopo/load-balancer@2.11.1

## 2.12.10
### Patch Changes

- Updated dependencies [4c9b84b]
- Updated dependencies [f13bea8]
  - @prosopo/types@5.10.1
  - @prosopo/load-balancer@2.11.0
  - @prosopo/api@4.3.4
  - @prosopo/keyring@2.9.96

## 2.12.9
### Patch Changes

- Updated dependencies [a9141c3]
- Updated dependencies [a9141c3]
- Updated dependencies [a9141c3]
  - @prosopo/common@3.1.59
  - @prosopo/types@5.10.0
  - @prosopo/logger@2.1.0
  - @prosopo/load-balancer@2.10.50
  - @prosopo/util@3.3.11
  - @prosopo/keyring@2.9.95
  - @prosopo/api@4.3.3

## 2.12.8
### Patch Changes

  - @prosopo/common@3.1.58
  - @prosopo/types@5.9.2
  - @prosopo/keyring@2.9.94
  - @prosopo/load-balancer@2.10.49
  - @prosopo/api@4.3.2

## 2.12.7
### Patch Changes

- Updated dependencies [a22069d]
  - @prosopo/types@5.9.1
  - @prosopo/api@4.3.1
  - @prosopo/common@3.1.57
  - @prosopo/keyring@2.9.93
  - @prosopo/load-balancer@2.10.48

## 2.12.6
### Patch Changes

- Updated dependencies [a606f54]
- Updated dependencies [0f23010]
  - @prosopo/types@5.9.0
  - @prosopo/api@4.3.0
  - @prosopo/keyring@2.9.92
  - @prosopo/load-balancer@2.10.47

## 2.12.5
### Patch Changes

- Updated dependencies [be25974]
  - @prosopo/types@5.8.5
  - @prosopo/api@4.2.5
  - @prosopo/keyring@2.9.91
  - @prosopo/load-balancer@2.10.46

## 2.12.4
### Patch Changes

- f4e4a83: chore(deps): roll up the open dependabot bumps (react 19.3, mongoose 9.10, @polkadot/util 14, redis 6, cron-parser 5, react-i18next 17 with i18next 26, @scure/base 2, cypress 16, rollup/babel plugin majors, vitest 4.1.11, angular 20.3.28, js-yaml)
- Updated dependencies [f4e4a83]
- Updated dependencies [c386199]
- Updated dependencies [d4e9425]
- Updated dependencies [ae121df]
- Updated dependencies [0be8838]
  - @prosopo/common@3.1.56
  - @prosopo/keyring@2.9.90
  - @prosopo/types@5.8.4
  - @prosopo/util@3.3.10
  - @prosopo/api@4.2.4
  - @prosopo/load-balancer@2.10.45
  - @prosopo/logger@2.0.10

## 2.12.3
### Patch Changes

- Updated dependencies [028a158]
- Updated dependencies [3958046]
- Updated dependencies [028a158]
  - @prosopo/types@5.8.3
  - @prosopo/api@4.2.3
  - @prosopo/common@3.1.55
  - @prosopo/keyring@2.9.89
  - @prosopo/load-balancer@2.10.44

## 2.12.2
### Patch Changes

- Updated dependencies [0d479f9]
- Updated dependencies [477b4e7]
- Updated dependencies [e4d6f06]
  - @prosopo/load-balancer@2.10.43
  - @prosopo/types@5.8.2
  - @prosopo/api@4.2.2
  - @prosopo/keyring@2.9.88

## 2.12.1
### Patch Changes

- Updated dependencies [0c1f301]
- Updated dependencies [32d286d]
  - @prosopo/types@5.8.1
  - @prosopo/api@4.2.1
  - @prosopo/keyring@2.9.87
  - @prosopo/load-balancer@2.10.42

## 2.12.0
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

### Patch Changes

- Updated dependencies [929d99b]
- Updated dependencies [934fa5d]
- Updated dependencies [27f525e]
- Updated dependencies [af267c2]
  - @prosopo/types@5.8.0
  - @prosopo/api@4.2.0
  - @prosopo/keyring@2.9.86
  - @prosopo/load-balancer@2.10.41

## 2.11.7
### Patch Changes

- Updated dependencies [6f57ee9]
- Updated dependencies [d288371]
  - @prosopo/types@5.7.0
  - @prosopo/util@3.3.9
  - @prosopo/api@4.1.6
  - @prosopo/common@3.1.54
  - @prosopo/keyring@2.9.85
  - @prosopo/load-balancer@2.10.40
  - @prosopo/logger@2.0.9

## 2.11.6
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
  - @prosopo/api@4.1.5
  - @prosopo/common@3.1.53
  - @prosopo/keyring@2.9.84
  - @prosopo/load-balancer@2.10.39
  - @prosopo/logger@2.0.8
  - @prosopo/types@5.6.0
  - @prosopo/util@3.3.8

## 2.11.5
### Patch Changes

- Updated dependencies [a62b994]
- Updated dependencies [a447afa]
  - @prosopo/types@5.5.3
  - @prosopo/api@4.1.4
  - @prosopo/keyring@2.9.83
  - @prosopo/load-balancer@2.10.38

## 2.11.4
### Patch Changes

- Updated dependencies [458cf17]
  - @prosopo/types@5.5.2
  - @prosopo/api@4.1.3
  - @prosopo/keyring@2.9.82
  - @prosopo/load-balancer@2.10.37

## 2.11.3
### Patch Changes

- Updated dependencies [0a88895]
  - @prosopo/types@5.5.1
  - @prosopo/api@4.1.2
  - @prosopo/keyring@2.9.81
  - @prosopo/load-balancer@2.10.36

## 2.11.2
### Patch Changes

- d7a0a64: Fix provider URL matcher
- Updated dependencies [d7a0a64]
  - @prosopo/load-balancer@2.10.35

## 2.11.1
### Patch Changes

- Updated dependencies [eb34de6]
  - @prosopo/types@5.5.0
  - @prosopo/api@4.1.1
  - @prosopo/keyring@2.9.80
  - @prosopo/load-balancer@2.10.34

## 2.11.0
### Minor Changes

- 4b1cb19: Correlate a site-supplied session id across render and verify.
  
  A site can now hand the widget its own session identifier — Protect's JTI, or any per-user session id it already holds — and have the provider confirm at verify time that the token was earned in that same session. Render it with `data-sessionid="..."` or `renderOptions.sessionId`, resolved the same way `mode` and `language` already are, so implicit, explicit and invisible-button renders all pick it up. Pass the same value as the new trailing `clientSessionId` argument to `ProsopoServer.isVerified`.
  
  The widget attaches it to the solution as `clientMetaData.clientSessionId`. It is persisted on the captcha record (PoW, puzzle and image alike) and mirrored to a new top-level `clientMetaData` key on the session record — an object rather than a flat field, because more render-time metadata is expected to land there. It survives the PoW→image/puzzle escalation handoff, since the escalated widget is mounted with the same config.
  
  At verify, when the value is supplied and the solve does not carry exactly that value — including carrying none at all, which is what a token minted outside the site's session looks like — the token is disapproved with the new `ResultReason.CLIENT_SESSION_MISMATCH` (`API.CLIENT_SESSION_MISMATCH`, translated in all 31 locales), recorded on both the captcha record and the session.
  
  Omitting the id preserves existing behaviour, so this is opt-in and backward compatible. The verify request field is `clientSessionId` rather than `sessionId` because `VerificationResponse.sessionId` already means the provider's own frictionless session; same-named request and response fields meaning different things would be a trap for integrators.

### Patch Changes

- Updated dependencies [4b1cb19]
  - @prosopo/types@5.4.0
  - @prosopo/api@4.1.0
  - @prosopo/common@3.1.52
  - @prosopo/keyring@2.9.79
  - @prosopo/load-balancer@2.10.33

## 2.10.59
### Patch Changes

- Updated dependencies [b30ad41]
  - @prosopo/types@5.3.0
  - @prosopo/api@4.0.15
  - @prosopo/keyring@2.9.78
  - @prosopo/load-balancer@2.10.32

## 2.10.58
### Patch Changes

- Updated dependencies [68a9b41]
- Updated dependencies [ce5a3d7]
  - @prosopo/types@5.2.6
  - @prosopo/util@3.3.7
  - @prosopo/api@4.0.14
  - @prosopo/common@3.1.51
  - @prosopo/keyring@2.9.77
  - @prosopo/load-balancer@2.10.31
  - @prosopo/logger@2.0.7

## 2.10.57
### Patch Changes

- Updated dependencies [6411f64]
  - @prosopo/types@5.2.5
  - @prosopo/api@4.0.13
  - @prosopo/keyring@2.9.76
  - @prosopo/load-balancer@2.10.30

## 2.10.56
### Patch Changes

- Updated dependencies [c629c01]
  - @prosopo/types@5.2.4
  - @prosopo/api@4.0.12
  - @prosopo/keyring@2.9.75
  - @prosopo/load-balancer@2.10.29

## 2.10.55
### Patch Changes

- Updated dependencies [7faca4d]
- Updated dependencies [c971ef7]
  - @prosopo/types@5.2.3
  - @prosopo/api@4.0.11
  - @prosopo/keyring@2.9.74
  - @prosopo/load-balancer@2.10.28

## 2.10.54
### Patch Changes

- Updated dependencies [ae475a5]
  - @prosopo/types@5.2.2
  - @prosopo/api@4.0.10
  - @prosopo/keyring@2.9.73
  - @prosopo/load-balancer@2.10.27

## 2.10.53
### Patch Changes

- Updated dependencies [35f640f]
  - @prosopo/types@5.2.1
  - @prosopo/api@4.0.9
  - @prosopo/keyring@2.9.72
  - @prosopo/load-balancer@2.10.26

## 2.10.52
### Patch Changes

- Updated dependencies [234c737]
  - @prosopo/types@5.2.0
  - @prosopo/api@4.0.8
  - @prosopo/keyring@2.9.71
  - @prosopo/load-balancer@2.10.25

## 2.10.51
### Patch Changes

- Updated dependencies [ee5d250]
  - @prosopo/types@5.1.2
  - @prosopo/api@4.0.7
  - @prosopo/keyring@2.9.70
  - @prosopo/load-balancer@2.10.24

## 2.10.50
### Patch Changes

- Updated dependencies [cec44bb]
  - @prosopo/types@5.1.1
  - @prosopo/api@4.0.6
  - @prosopo/keyring@2.9.69
  - @prosopo/load-balancer@2.10.23

## 2.10.49
### Patch Changes

- Updated dependencies [0def557]
  - @prosopo/types@5.1.0
  - @prosopo/api@4.0.5
  - @prosopo/keyring@2.9.68
  - @prosopo/load-balancer@2.10.22

## 2.10.48
### Patch Changes

- Updated dependencies [216f8cd]
  - @prosopo/types@5.0.4
  - @prosopo/api@4.0.4
  - @prosopo/keyring@2.9.67
  - @prosopo/load-balancer@2.10.21

## 2.10.47
### Patch Changes

- Updated dependencies [16dbab0]
- Updated dependencies [d5e104b]
- Updated dependencies [063e69d]
  - @prosopo/types@5.0.3
  - @prosopo/util@3.3.6
  - @prosopo/api@4.0.3
  - @prosopo/common@3.1.50
  - @prosopo/keyring@2.9.66
  - @prosopo/load-balancer@2.10.20
  - @prosopo/logger@2.0.6

## 2.10.46
### Patch Changes

- Updated dependencies [d6cb841]
  - @prosopo/types@5.0.2
  - @prosopo/api@4.0.2
  - @prosopo/keyring@2.9.65
  - @prosopo/load-balancer@2.10.19

## 2.10.45
### Patch Changes

- 858dbaa: test(server): cover config env resolution and server edge paths
- Updated dependencies [9fec7bd]
- Updated dependencies [2aabe73]
- Updated dependencies [bcef918]
  - @prosopo/common@3.1.49
  - @prosopo/types@5.0.1
  - @prosopo/api@4.0.1
  - @prosopo/logger@2.0.5
  - @prosopo/keyring@2.9.64
  - @prosopo/load-balancer@2.10.18

## 2.10.44
### Patch Changes

- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [6f19cde]
  - @prosopo/types@5.0.0
  - @prosopo/api@4.0.0
  - @prosopo/keyring@2.9.63
  - @prosopo/load-balancer@2.10.17

## 2.10.43
### Patch Changes

- Updated dependencies [71a5952]
  - @prosopo/keyring@2.9.62

## 2.10.42
### Patch Changes

- Updated dependencies [1e0cf14]
  - @prosopo/api@3.5.21

## 2.10.41
### Patch Changes

- e14fce6: chore(deps): bump vite to 6.4.3 and mongoose to 8.24.1, and adjust types for the mongoose 8.24 Document/ObjectId changes
- Updated dependencies [2c47bb7]
- Updated dependencies [0e1171c]
- Updated dependencies [103318c]
- Updated dependencies [270a8d8]
- Updated dependencies [e14fce6]
  - @prosopo/util@3.3.5
  - @prosopo/types@4.10.0
  - @prosopo/api@3.5.20
  - @prosopo/common@3.1.48
  - @prosopo/keyring@2.9.61
  - @prosopo/load-balancer@2.10.16
  - @prosopo/logger@2.0.4

## 2.10.40
### Patch Changes

- Updated dependencies [a0cb39e]
  - @prosopo/types@4.9.12
  - @prosopo/api@3.5.19
  - @prosopo/keyring@2.9.60
  - @prosopo/load-balancer@2.10.15

## 2.10.39
### Patch Changes

- Updated dependencies [b9ca0e7]
- Updated dependencies [fde6896]
  - @prosopo/types@4.9.11
  - @prosopo/common@3.1.47
  - @prosopo/api@3.5.18
  - @prosopo/keyring@2.9.59
  - @prosopo/load-balancer@2.10.14

## 2.10.38
### Patch Changes

- Updated dependencies [a39c4ec]
  - @prosopo/load-balancer@2.10.13

## 2.10.37
### Patch Changes

- 0a4f902: fix(server): dispatch verify by captchaType so puzzle tokens hit the puzzle endpoint
  
  Puzzle tokens were silently failing server-side verification. `ProsopoServer.verifyProvider` only had two branches — `challenge` present → PoW verify, absent → image verify — but puzzle tokens carry a challenge too, so they were routed to `/VerifyPowCaptchaSolution` and 404'd on the pow record lookup (`captchastorage.puzzlecaptchas.serverChecked` stayed 0/N in prod). Customers using the puzzle flow got `verified: false` on legitimate solvers.
  
  Fix in two parts:
  
  - `@prosopo/types`: adds `captchaType?: CaptchaType` to `ProcaptchaOutputSchema` and appends `Option(str)` to `ProcaptchaTokenCodec`. The pre-existing binary layout is preserved in a frozen `ProcaptchaTokenCodecV1`, and `decodeProcaptchaOutput` falls back to it for tokens minted by client bundles that predate this field.
  - `@prosopo/server`: `verifyProvider` now dispatches on `captchaType` (puzzle → `submitPuzzleCaptchaVerify`, pow → `submitPowCaptchaVerify`, image → `verifyDappUser`) with per-type `cachedTimeout` recency checks. The legacy challenge heuristic is kept as a fallback for old tokens with a `warn`-level log so ops can see the tail-off.
  - `@prosopo/procaptcha-pow` / `procaptcha-puzzle` / `procaptcha`: each Manager now sets the correct `captchaType` on the object passed to `encodeProcaptchaOutput`.
  
  Backwards compatibility: pow and image tokens minted by any prior client bundle continue to verify. Puzzle tokens minted by old bundles still fall through to the pow branch and 404 — same behaviour as before — until the customer upgrades both the client bundle and `@prosopo/server` together.
- Updated dependencies [0a4f902]
  - @prosopo/types@4.9.10
  - @prosopo/api@3.5.17
  - @prosopo/keyring@2.9.58
  - @prosopo/load-balancer@2.10.12

## 2.10.36
### Patch Changes

  - @prosopo/common@3.1.46
  - @prosopo/types@4.9.9
  - @prosopo/keyring@2.9.57
  - @prosopo/load-balancer@2.10.11
  - @prosopo/api@3.5.16

## 2.10.35
### Patch Changes

- Updated dependencies [6abff15]
  - @prosopo/logger@2.0.3
  - @prosopo/common@3.1.45
  - @prosopo/keyring@2.9.56
  - @prosopo/load-balancer@2.10.10

## 2.10.34
### Patch Changes

- Updated dependencies [85e8857]
  - @prosopo/api@3.5.15
  - @prosopo/types@4.9.8
  - @prosopo/util@3.3.4
  - @prosopo/common@3.1.44
  - @prosopo/keyring@2.9.55
  - @prosopo/load-balancer@2.10.9
  - @prosopo/logger@2.0.2

## 2.10.33
### Patch Changes

- Updated dependencies [8bde5df]
  - @prosopo/types@4.9.7
  - @prosopo/api@3.5.14
  - @prosopo/keyring@2.9.54
  - @prosopo/load-balancer@2.10.8

## 2.10.32
### Patch Changes

- Updated dependencies [b3f351b]
- Updated dependencies [17bc76e]
  - @prosopo/load-balancer@2.10.7
  - @prosopo/types@4.9.6
  - @prosopo/api@3.5.13
  - @prosopo/keyring@2.9.53

## 2.10.31
### Patch Changes

- Updated dependencies [6cb3218]
  - @prosopo/types@4.9.5
  - @prosopo/api@3.5.12
  - @prosopo/keyring@2.9.52
  - @prosopo/load-balancer@2.10.6

## 2.10.30
### Patch Changes

- Updated dependencies [de12b31]
- Updated dependencies [770954b]
  - @prosopo/types@4.9.4
  - @prosopo/api@3.5.11
  - @prosopo/keyring@2.9.51
  - @prosopo/load-balancer@2.10.5

## 2.10.29
### Patch Changes

- Updated dependencies [18d0287]
  - @prosopo/types@4.9.3
  - @prosopo/api@3.5.10
  - @prosopo/keyring@2.9.50
  - @prosopo/load-balancer@2.10.4

## 2.10.28
### Patch Changes

- Updated dependencies [8814425]
  - @prosopo/api@3.5.9

## 2.10.27
### Patch Changes

- Updated dependencies [7a434e0]
  - @prosopo/types@4.9.2
  - @prosopo/common@3.1.43
  - @prosopo/api@3.5.8
  - @prosopo/keyring@2.9.49
  - @prosopo/load-balancer@2.10.3

## 2.10.26
### Patch Changes

- Updated dependencies [8986976]
- Updated dependencies [970bca2]
  - @prosopo/types@4.9.1
  - @prosopo/util@3.3.3
  - @prosopo/api@3.5.7
  - @prosopo/common@3.1.42
  - @prosopo/keyring@2.9.48
  - @prosopo/load-balancer@2.10.2
  - @prosopo/logger@2.0.1

## 2.10.25
### Patch Changes

- Updated dependencies [dfb0c53]
- Updated dependencies [7ebb78f]
- Updated dependencies [849af99]
- Updated dependencies [a5ba27b]
- Updated dependencies [948d36b]
- Updated dependencies [41e0e11]
- Updated dependencies [11f1e8c]
- Updated dependencies [3c80664]
- Updated dependencies [b166037]
- Updated dependencies [1111ff2]
- Updated dependencies [6a7b122]
  - @prosopo/common@3.1.41
  - @prosopo/logger@2.0.0
  - @prosopo/util@3.3.2
  - @prosopo/types@4.9.0
  - @prosopo/api@3.5.6
  - @prosopo/load-balancer@2.10.1
  - @prosopo/keyring@2.9.47

## 2.10.24
### Patch Changes

- Updated dependencies [12cd0a6]
- Updated dependencies [12cd0a6]
  - @prosopo/load-balancer@2.10.0
  - @prosopo/api@3.5.5
  - @prosopo/types@4.8.0
  - @prosopo/keyring@2.9.46

## 2.10.23
### Patch Changes

- Updated dependencies [bb98af1]
  - @prosopo/types@4.7.4
  - @prosopo/api@3.5.4
  - @prosopo/keyring@2.9.45
  - @prosopo/load-balancer@2.9.21

## 2.10.22
### Patch Changes

- Updated dependencies [89ab6fc]
- Updated dependencies [0f3750b]
  - @prosopo/types@4.7.3
  - @prosopo/api@3.5.3
  - @prosopo/keyring@2.9.44
  - @prosopo/load-balancer@2.9.20

## 2.10.21
### Patch Changes

- Updated dependencies [edcd450]
- Updated dependencies [5295c4b]
  - @prosopo/util@3.3.1
  - @prosopo/types@4.7.2
  - @prosopo/keyring@2.9.43
  - @prosopo/logger@1.0.4
  - @prosopo/api@3.5.2
  - @prosopo/common@3.1.40
  - @prosopo/load-balancer@2.9.19

## 2.10.20
### Patch Changes

- Updated dependencies [46fedf4]
  - @prosopo/types@4.7.1
  - @prosopo/api@3.5.1
  - @prosopo/keyring@2.9.42
  - @prosopo/load-balancer@2.9.18

## 2.10.19
### Patch Changes

- Updated dependencies [3a46191]
- Updated dependencies [dde23e8]
  - @prosopo/types@4.7.0
  - @prosopo/api@3.5.0
  - @prosopo/keyring@2.9.41
  - @prosopo/load-balancer@2.9.17

## 2.10.18
### Patch Changes

- Updated dependencies [4626340]
  - @prosopo/types@4.6.1
  - @prosopo/api@3.4.14
  - @prosopo/keyring@2.9.40
  - @prosopo/load-balancer@2.9.16

## 2.10.17
### Patch Changes

- Updated dependencies [55b1388]
  - @prosopo/util@3.3.0
  - @prosopo/types@4.6.0
  - @prosopo/keyring@2.9.39
  - @prosopo/logger@1.0.3
  - @prosopo/api@3.4.13
  - @prosopo/common@3.1.39
  - @prosopo/load-balancer@2.9.15

## 2.10.16
### Patch Changes

- Updated dependencies [9b91e85]
- Updated dependencies [c80a05b]
  - @prosopo/types@4.5.0
  - @prosopo/api@3.4.12
  - @prosopo/keyring@2.9.38
  - @prosopo/load-balancer@2.9.14

## 2.10.15
### Patch Changes

- Updated dependencies [f69724f]
- Updated dependencies [3973078]
  - @prosopo/types@4.4.1
  - @prosopo/api@3.4.11
  - @prosopo/keyring@2.9.37
  - @prosopo/load-balancer@2.9.13

## 2.10.14
### Patch Changes

- Updated dependencies [bc3813d]
- Updated dependencies [4d05e3f]
  - @prosopo/types@4.4.0
  - @prosopo/api@3.4.10
  - @prosopo/keyring@2.9.36
  - @prosopo/load-balancer@2.9.12

## 2.10.13
### Patch Changes

- Updated dependencies [b03dad1]
  - @prosopo/types@4.3.1
  - @prosopo/api@3.4.9
  - @prosopo/keyring@2.9.35
  - @prosopo/load-balancer@2.9.11

## 2.10.12
### Patch Changes

- Updated dependencies [a1d60db]
- Updated dependencies [2392aaf]
- Updated dependencies [97cf7bd]
- Updated dependencies [6ca1125]
- Updated dependencies [32a591b]
  - @prosopo/types@4.3.0
  - @prosopo/logger@1.0.2
  - @prosopo/util@3.2.15
  - @prosopo/api@3.4.8
  - @prosopo/common@3.1.38
  - @prosopo/keyring@2.9.34
  - @prosopo/load-balancer@2.9.10

## 2.10.11
### Patch Changes

- Updated dependencies [6c26669]
- Updated dependencies [f7f9ec5]
  - @prosopo/types@4.2.1
  - @prosopo/api@3.4.7
  - @prosopo/keyring@2.9.33
  - @prosopo/load-balancer@2.9.9

## 2.10.10
### Patch Changes

- 0fd81af: Extract the logger into its own `@prosopo/logger` package, out of `@prosopo/common`. Consumers now import logger symbols from `@prosopo/logger`; `@prosopo/common` no longer re-exports them. Unused `@prosopo/common` dependencies pruned where the only usage was the logger.
- Updated dependencies [0fd81af]
  - @prosopo/common@3.1.37
  - @prosopo/logger@1.0.1
  - @prosopo/keyring@2.9.32
  - @prosopo/load-balancer@2.9.8

## 2.10.9
### Patch Changes

- Updated dependencies [20cae63]
- Updated dependencies [4d9923e]
  - @prosopo/types@4.2.0
  - @prosopo/api@3.4.6
  - @prosopo/keyring@2.9.31
  - @prosopo/load-balancer@2.9.7

## 2.10.8
### Patch Changes

- Updated dependencies [d351362]
  - @prosopo/types@4.1.4
  - @prosopo/api@3.4.5
  - @prosopo/keyring@2.9.30
  - @prosopo/load-balancer@2.9.6

## 2.10.7
### Patch Changes

- Updated dependencies [6567ce0]
- Updated dependencies [e2711ae]
- Updated dependencies [5786629]
  - @prosopo/util@3.2.14
  - @prosopo/types@4.1.3
  - @prosopo/keyring@2.9.29
  - @prosopo/api@3.4.4
  - @prosopo/common@3.1.36
  - @prosopo/load-balancer@2.9.5

## 2.10.6
### Patch Changes

- Updated dependencies [72a1218]
  - @prosopo/util@3.2.13
  - @prosopo/keyring@2.9.28
  - @prosopo/types@4.1.2
  - @prosopo/api@3.4.3
  - @prosopo/load-balancer@2.9.4

## 2.10.5
### Patch Changes

- Updated dependencies [91958da]
  - @prosopo/api@3.4.2
  - @prosopo/types@4.1.1
  - @prosopo/common@3.1.35
  - @prosopo/keyring@2.9.27
  - @prosopo/load-balancer@2.9.3

## 2.10.4
### Patch Changes

- Updated dependencies [6a741ce]
  - @prosopo/types@4.1.0
  - @prosopo/api@3.4.1
  - @prosopo/keyring@2.9.26
  - @prosopo/load-balancer@2.9.2

## 2.10.3
### Patch Changes

- Updated dependencies [3c0be68]
- Updated dependencies [f9ea09d]
- Updated dependencies [4aae4e6]
- Updated dependencies [4aae4e6]
- Updated dependencies [d865319]
- Updated dependencies [753304b]
- Updated dependencies [8bb7286]
- Updated dependencies [f9ea09d]
- Updated dependencies [4aae4e6]
- Updated dependencies [4993813]
  - @prosopo/types@4.0.0
  - @prosopo/api@3.4.0
  - @prosopo/load-balancer@2.9.1
  - @prosopo/util@3.2.12
  - @prosopo/keyring@2.9.25
  - @prosopo/common@3.1.34

## 2.10.2
### Patch Changes

- Updated dependencies [819ed95]
- Updated dependencies [33a6c57]
  - @prosopo/types@3.16.1
  - @prosopo/api@3.3.2
  - @prosopo/load-balancer@2.9.0
  - @prosopo/keyring@2.9.24

## 2.10.1
### Patch Changes

- Updated dependencies [f6a4402]
- Updated dependencies [99dfb44]
  - @prosopo/types@3.16.0
  - @prosopo/api@3.3.1
  - @prosopo/keyring@2.9.23
  - @prosopo/load-balancer@2.8.40

## 2.10.0
### Minor Changes

- 3e54c0a: Rate limits by client

### Patch Changes

- Updated dependencies [3e54c0a]
  - @prosopo/types@3.15.0
  - @prosopo/api@3.3.0
  - @prosopo/keyring@2.9.22
  - @prosopo/load-balancer@2.8.39

## 2.9.73
### Patch Changes

- Updated dependencies [946a8ba]
- Updated dependencies [5614814]
  - @prosopo/types@3.14.1
  - @prosopo/api@3.2.11
  - @prosopo/common@3.1.33
  - @prosopo/keyring@2.9.21
  - @prosopo/load-balancer@2.8.38

## 2.9.72
### Patch Changes

- Updated dependencies [fc514dd]
- Updated dependencies [7be39c4]
- Updated dependencies [42650db]
  - @prosopo/types@3.14.0
  - @prosopo/api@3.2.10
  - @prosopo/common@3.1.32
  - @prosopo/keyring@2.9.20
  - @prosopo/load-balancer@2.8.37

## 2.9.71
### Patch Changes

- Updated dependencies [4a9c518]
  - @prosopo/common@3.1.31
  - @prosopo/keyring@2.9.19
  - @prosopo/load-balancer@2.8.36

## 2.9.70
### Patch Changes

- Updated dependencies [a25dffa]
  - @prosopo/util@3.2.11
  - @prosopo/keyring@2.9.18
  - @prosopo/types@3.13.3
  - @prosopo/api@3.2.9
  - @prosopo/load-balancer@2.8.35

## 2.9.69
### Patch Changes

- Updated dependencies [346edd7]
  - @prosopo/util@3.2.10
  - @prosopo/keyring@2.9.17
  - @prosopo/types@3.13.2
  - @prosopo/api@3.2.8
  - @prosopo/load-balancer@2.8.34

## 2.9.68
### Patch Changes

- Updated dependencies [22bfee7]
  - @prosopo/util@3.2.9
  - @prosopo/keyring@2.9.16
  - @prosopo/types@3.13.1
  - @prosopo/api@3.2.7
  - @prosopo/load-balancer@2.8.33

## 2.9.67
### Patch Changes

- Updated dependencies [e0fb3d6]
- Updated dependencies [e6d9553]
- Updated dependencies [f3f23e3]
  - @prosopo/util@3.2.8
  - @prosopo/types@3.13.0
  - @prosopo/keyring@2.9.15
  - @prosopo/api@3.2.6
  - @prosopo/load-balancer@2.8.32

## 2.9.66
### Patch Changes

- Updated dependencies [730c61e]
- Updated dependencies [d5082a9]
- Updated dependencies [e1ea65f]
- Updated dependencies [c316257]
  - @prosopo/load-balancer@2.8.31
  - @prosopo/types@3.12.3
  - @prosopo/util@3.2.7
  - @prosopo/api@3.2.5
  - @prosopo/keyring@2.9.14

## 2.9.65
### Patch Changes

- adb89a6: Disposable email checking
- Updated dependencies [adb89a6]
  - @prosopo/types@3.12.2
  - @prosopo/util@3.2.6
  - @prosopo/api@3.2.4
  - @prosopo/common@3.1.30
  - @prosopo/keyring@2.9.13
  - @prosopo/load-balancer@2.8.30

## 2.9.64
### Patch Changes

- Updated dependencies [c5ee492]
- Updated dependencies [a90eb54]
  - @prosopo/common@3.1.29
  - @prosopo/types@3.12.1
  - @prosopo/keyring@2.9.12
  - @prosopo/load-balancer@2.8.29
  - @prosopo/api@3.2.3

## 2.9.63
### Patch Changes

- 676c5f2: Use HTTPS in developmentwq
- Updated dependencies [676c5f2]
- Updated dependencies [feaca02]
  - @prosopo/load-balancer@2.8.28
  - @prosopo/keyring@2.9.11
  - @prosopo/types@3.12.0
  - @prosopo/api@3.2.2

## 2.9.62
### Patch Changes

- Updated dependencies [8148587]
  - @prosopo/types@3.11.1
  - @prosopo/api@3.2.1
  - @prosopo/keyring@2.9.10
  - @prosopo/load-balancer@2.8.27

## 2.9.61
### Patch Changes

- Updated dependencies [7f6ffc5]
  - @prosopo/types@3.11.0
  - @prosopo/api@3.2.0
  - @prosopo/keyring@2.9.9
  - @prosopo/load-balancer@2.8.26

## 2.9.60
### Patch Changes

- Updated dependencies [93fa086]
  - @prosopo/types@3.10.2
  - @prosopo/api@3.1.49
  - @prosopo/keyring@2.9.8
  - @prosopo/load-balancer@2.8.25

## 2.9.59
### Patch Changes

- Updated dependencies [cde7550]
  - @prosopo/types@3.10.1
  - @prosopo/api@3.1.48
  - @prosopo/keyring@2.9.7
  - @prosopo/load-balancer@2.8.24

## 2.9.58
### Patch Changes

- Updated dependencies [ad6d622]
  - @prosopo/types@3.10.0
  - @prosopo/api@3.1.47
  - @prosopo/keyring@2.9.6
  - @prosopo/load-balancer@2.8.23

## 2.9.57
### Patch Changes

- Updated dependencies [ff58a70]
  - @prosopo/types@3.9.0
  - @prosopo/api@3.1.46
  - @prosopo/keyring@2.9.5
  - @prosopo/load-balancer@2.8.22

## 2.9.56
### Patch Changes

- Updated dependencies [d2431cd]
  - @prosopo/types@3.8.4
  - @prosopo/api@3.1.45
  - @prosopo/keyring@2.9.4
  - @prosopo/load-balancer@2.8.21

## 2.9.55
### Patch Changes

- Updated dependencies [bd6995b]
  - @prosopo/types@3.8.3
  - @prosopo/api@3.1.44
  - @prosopo/keyring@2.9.3
  - @prosopo/load-balancer@2.8.20

## 2.9.54
### Patch Changes

- Updated dependencies [9633e58]
  - @prosopo/types@3.8.2
  - @prosopo/api@3.1.43
  - @prosopo/keyring@2.9.2
  - @prosopo/load-balancer@2.8.19

## 2.9.53
### Patch Changes

- Updated dependencies [f52a5c1]
  - @prosopo/types@3.8.1
  - @prosopo/api@3.1.42
  - @prosopo/keyring@2.9.1
  - @prosopo/load-balancer@2.8.18

## 2.9.52
### Patch Changes

- 0a38892: feat/cross-os-testing
- a8faa9a: bump license year
- 3acc333: Release 3.3.0
- Updated dependencies [a53526b]
- Updated dependencies [3acc333]
- Updated dependencies [0a38892]
- Updated dependencies [1ee3d80]
- Updated dependencies [a8faa9a]
- Updated dependencies [7543d17]
- Updated dependencies [3acc333]
  - @prosopo/util@3.2.5
  - @prosopo/keyring@2.9.0
  - @prosopo/types@3.8.0
  - @prosopo/load-balancer@2.8.17
  - @prosopo/common@3.1.28
  - @prosopo/api@3.1.41

## 2.9.51
### Patch Changes

- Updated dependencies [141e462]
  - @prosopo/types@3.7.2
  - @prosopo/api@3.1.40
  - @prosopo/keyring@2.8.43
  - @prosopo/load-balancer@2.8.16

## 2.9.50
### Patch Changes

- Updated dependencies [345b25b]
  - @prosopo/types@3.7.1
  - @prosopo/api@3.1.39
  - @prosopo/keyring@2.8.42
  - @prosopo/load-balancer@2.8.15

## 2.9.49
### Patch Changes

- Updated dependencies [ce70a2b]
- Updated dependencies [c2b940f]
- Updated dependencies [f6b5094]
  - @prosopo/types@3.7.0
  - @prosopo/api@3.1.38
  - @prosopo/common@3.1.27
  - @prosopo/keyring@2.8.41
  - @prosopo/load-balancer@2.8.14

## 2.9.48
### Patch Changes

- 7d5eb3f: bump
- Updated dependencies [7d5eb3f]
  - @prosopo/api@3.1.37
  - @prosopo/common@3.1.26
  - @prosopo/keyring@2.8.40
  - @prosopo/load-balancer@2.8.13
  - @prosopo/types@3.6.4
  - @prosopo/util@3.2.4

## 2.9.47
### Patch Changes

- 93d92a7: little bump for publish all
- Updated dependencies [93d92a7]
  - @prosopo/api@3.1.36
  - @prosopo/common@3.1.25
  - @prosopo/keyring@2.8.39
  - @prosopo/load-balancer@2.8.12
  - @prosopo/types@3.6.3
  - @prosopo/util@3.2.3

## 2.9.46
### Patch Changes

- 8ee8434: bump node engines to 24 and npm version to 11
- cfee479: make @prosopo/config a dev dep
- Updated dependencies [8ee8434]
- Updated dependencies [cfee479]
  - @prosopo/load-balancer@2.8.11
  - @prosopo/keyring@2.8.38
  - @prosopo/common@3.1.24
  - @prosopo/types@3.6.2
  - @prosopo/util@3.2.2
  - @prosopo/api@3.1.35

## 2.9.45
### Patch Changes

- e926831: mega mini bump for all to trigger publish all
- Updated dependencies [e926831]
  - @prosopo/config@3.1.23
  - @prosopo/api@3.1.34
  - @prosopo/common@3.1.23
  - @prosopo/keyring@2.8.37
  - @prosopo/load-balancer@2.8.10
  - @prosopo/types@3.6.1
  - @prosopo/util@3.2.1

## 2.9.44
### Patch Changes

- 8ce9205: Change engine requirements
- b6e98b2: Run npm audit
- Updated dependencies [15ae7cf]
- Updated dependencies [bb5f41c]
- Updated dependencies [8ce9205]
- Updated dependencies [df79c03]
- Updated dependencies [b6e98b2]
  - @prosopo/types@3.6.0
  - @prosopo/util@3.2.0
  - @prosopo/load-balancer@2.8.9
  - @prosopo/keyring@2.8.36
  - @prosopo/common@3.1.22
  - @prosopo/api@3.1.33
  - @prosopo/config@3.1.22

## 2.9.43
### Patch Changes

- Updated dependencies [8f1773a]
  - @prosopo/types@3.5.11
  - @prosopo/api@3.1.32
  - @prosopo/keyring@2.8.35
  - @prosopo/load-balancer@2.8.8

## 2.9.42
### Patch Changes

- Updated dependencies [cb8ab85]
  - @prosopo/types@3.5.10
  - @prosopo/api@3.1.31
  - @prosopo/keyring@2.8.34
  - @prosopo/load-balancer@2.8.7

## 2.9.41
### Patch Changes

- Updated dependencies [43907e8]
- Updated dependencies [005ce66]
- Updated dependencies [b58046d]
- Updated dependencies [7101036]
  - @prosopo/types@3.5.9
  - @prosopo/load-balancer@2.8.6
  - @prosopo/util@3.1.7
  - @prosopo/api@3.1.30
  - @prosopo/keyring@2.8.33

## 2.9.40
### Patch Changes

- Updated dependencies [e5c259d]
  - @prosopo/types@3.5.8
  - @prosopo/api@3.1.29
  - @prosopo/keyring@2.8.32
  - @prosopo/load-balancer@2.8.5

## 2.9.39
### Patch Changes

- Updated dependencies [c9d8fdf]
- Updated dependencies [b8185a4]
  - @prosopo/api@3.1.28
  - @prosopo/common@3.1.21
  - @prosopo/config@3.1.21
  - @prosopo/keyring@2.8.31
  - @prosopo/load-balancer@2.8.4
  - @prosopo/types@3.5.7
  - @prosopo/util@3.1.6

## 2.9.38
### Patch Changes

- Updated dependencies [5d11a81]
  - @prosopo/types@3.5.6
  - @prosopo/api@3.1.27
  - @prosopo/keyring@2.8.30
  - @prosopo/load-balancer@2.8.3

## 2.9.37
### Patch Changes

- Updated dependencies [494c5a8]
  - @prosopo/types@3.5.5
  - @prosopo/api@3.1.26
  - @prosopo/keyring@2.8.29
  - @prosopo/load-balancer@2.8.2

## 2.9.36
### Patch Changes

- Updated dependencies [08ff50f]
  - @prosopo/types@3.5.4
  - @prosopo/api@3.1.25
  - @prosopo/keyring@2.8.28
  - @prosopo/load-balancer@2.8.1

## 2.9.35
### Patch Changes

- Updated dependencies [04d0f1a]
- Updated dependencies [1e3a838]
  - @prosopo/load-balancer@2.8.0
  - @prosopo/config@3.1.20
  - @prosopo/api@3.1.24
  - @prosopo/common@3.1.20
  - @prosopo/keyring@2.8.27
  - @prosopo/types@3.5.3
  - @prosopo/util@3.1.5

## 2.9.34
### Patch Changes

- 5659b24: Release 3.4.4
- Updated dependencies [f912439]
- Updated dependencies [5659b24]
  - @prosopo/common@3.1.19
  - @prosopo/load-balancer@2.7.12
  - @prosopo/keyring@2.8.26
  - @prosopo/types@3.5.2
  - @prosopo/util@3.1.4
  - @prosopo/api@3.1.23
  - @prosopo/config@3.1.19

## 2.9.33
### Patch Changes

- 50c4120: Release 3.4.3
- Updated dependencies [52cd544]
- Updated dependencies [b117ba3]
- Updated dependencies [50c4120]
  - @prosopo/types@3.5.1
  - @prosopo/load-balancer@2.7.11
  - @prosopo/keyring@2.8.25
  - @prosopo/common@3.1.18
  - @prosopo/util@3.1.3
  - @prosopo/api@3.1.22
  - @prosopo/config@3.1.18

## 2.9.32
### Patch Changes

- 618703f: Release 3.4.2
- Updated dependencies [618703f]
- Updated dependencies [e20ad6b]
  - @prosopo/load-balancer@2.7.10
  - @prosopo/keyring@2.8.24
  - @prosopo/common@3.1.17
  - @prosopo/types@3.5.0
  - @prosopo/util@3.1.2
  - @prosopo/api@3.1.21
  - @prosopo/config@3.1.17

## 2.9.31
### Patch Changes

- 11303d9: Release 3.4.0
- 18cb28b: Release 3.4.1
- Updated dependencies [11303d9]
- Updated dependencies [18cb28b]
- Updated dependencies [11303d9]
  - @prosopo/load-balancer@2.7.9
  - @prosopo/keyring@2.8.23
  - @prosopo/common@3.1.16
  - @prosopo/types@3.4.1
  - @prosopo/util@3.1.1
  - @prosopo/api@3.1.20
  - @prosopo/config@3.1.16

## 2.9.30
### Patch Changes

- f3f7aec: Release 3.4.0
- Updated dependencies [f3f7aec]
- Updated dependencies [6768f14]
  - @prosopo/load-balancer@2.7.8
  - @prosopo/keyring@2.8.22
  - @prosopo/common@3.1.15
  - @prosopo/types@3.4.0
  - @prosopo/util@3.1.0
  - @prosopo/api@3.1.19
  - @prosopo/config@3.1.15

## 2.9.29
### Patch Changes

- Release 3.3.1
- 0824221: Release 3.2.4
- Updated dependencies [97edf3f]
- Updated dependencies
- Updated dependencies [0824221]
  - @prosopo/types@3.3.0
  - @prosopo/load-balancer@2.7.7
  - @prosopo/keyring@2.8.21
  - @prosopo/common@3.1.14
  - @prosopo/util@3.0.17
  - @prosopo/api@3.1.18
  - @prosopo/config@3.1.14

## 2.9.28
### Patch Changes

- 008d112: Release 3.3.0
- Updated dependencies [509be28]
- Updated dependencies [008d112]
  - @prosopo/types@3.2.1
  - @prosopo/load-balancer@2.7.6
  - @prosopo/keyring@2.8.20
  - @prosopo/common@3.1.13
  - @prosopo/util@3.0.16
  - @prosopo/api@3.1.17
  - @prosopo/config@3.1.13

## 2.9.27
### Patch Changes

- 0824221: Release 3.2.4
- Updated dependencies [cf48565]
- Updated dependencies [0824221]
  - @prosopo/types@3.2.0
  - @prosopo/load-balancer@2.7.5
  - @prosopo/keyring@2.8.19
  - @prosopo/common@3.1.12
  - @prosopo/util@3.0.15
  - @prosopo/api@3.1.16
  - @prosopo/config@3.1.12

## 2.9.26
### Patch Changes

- 1a23649: Release 3.2.3
- Updated dependencies [0d1a33e]
- Updated dependencies [0d1a33e]
- Updated dependencies [1a23649]
  - @prosopo/types@3.1.4
  - @prosopo/load-balancer@2.7.4
  - @prosopo/keyring@2.8.18
  - @prosopo/common@3.1.11
  - @prosopo/util@3.0.14
  - @prosopo/api@3.1.15
  - @prosopo/config@3.1.11

## 2.9.25
### Patch Changes

- 657a827: Release 3.2.2
- Updated dependencies [36b23e0]
- Updated dependencies [657a827]
  - @prosopo/api@3.1.14
  - @prosopo/load-balancer@2.7.3
  - @prosopo/keyring@2.8.17
  - @prosopo/common@3.1.10
  - @prosopo/types@3.1.3
  - @prosopo/util@3.0.13
  - @prosopo/config@3.1.10

## 2.9.24
### Patch Changes

- 4440947: fix type-only tsc compilation
- 7bdaca6: Release 3.2.1
- Updated dependencies [4440947]
- Updated dependencies [7bdaca6]
- Updated dependencies [809b984]
- Updated dependencies [1249ce0]
- Updated dependencies [809b984]
  - @prosopo/load-balancer@2.7.2
  - @prosopo/keyring@2.8.16
  - @prosopo/common@3.1.9
  - @prosopo/types@3.1.2
  - @prosopo/util@3.0.12
  - @prosopo/api@3.1.13
  - @prosopo/config@3.1.9

## 2.9.23
### Patch Changes

- 6fe8570: Release 3.2.0
- Updated dependencies [1f980c4]
- Updated dependencies [6fe8570]
  - @prosopo/load-balancer@2.7.1
  - @prosopo/types@3.1.1
  - @prosopo/keyring@2.8.15
  - @prosopo/common@3.1.8
  - @prosopo/util@3.0.11
  - @prosopo/api@3.1.12
  - @prosopo/config@3.1.8

## 2.9.22
### Patch Changes

- f304be9: Release 3.1.13
- Updated dependencies [f304be9]
- Updated dependencies [8bdc7f0]
  - @prosopo/load-balancer@2.7.0
  - @prosopo/keyring@2.8.14
  - @prosopo/common@3.1.7
  - @prosopo/types@3.1.0
  - @prosopo/util@3.0.10
  - @prosopo/api@3.1.11
  - @prosopo/config@3.1.7

## 2.9.21
### Patch Changes

- a07db04: Release 3.1.12
- Updated dependencies [9eed772]
- Updated dependencies [a07db04]
- Updated dependencies [ebb0168]
  - @prosopo/config@3.1.6
  - @prosopo/api@3.1.10
  - @prosopo/util@3.0.9
  - @prosopo/common@3.1.6
  - @prosopo/keyring@2.8.13
  - @prosopo/load-balancer@2.6.21
  - @prosopo/types@3.0.10

## 2.9.20
### Patch Changes

  - @prosopo/api@3.1.9

## 2.9.19
### Patch Changes

- 6960643: lint detect missing and unneccessary imports
- Updated dependencies [6960643]
  - @prosopo/load-balancer@2.6.20
  - @prosopo/keyring@2.8.12
  - @prosopo/common@3.1.5
  - @prosopo/types@3.0.9
  - @prosopo/util@3.0.8
  - @prosopo/api@3.1.8

## 2.9.18
### Patch Changes

- Updated dependencies [30e7d4d]
  - @prosopo/config@3.1.5
  - @prosopo/api@3.1.7
  - @prosopo/common@3.1.4
  - @prosopo/keyring@2.8.11
  - @prosopo/load-balancer@2.6.19
  - @prosopo/types@3.0.8

## 2.9.17
### Patch Changes

- 1f3a02f: Release 3.1.8
- Updated dependencies [1f3a02f]
  - @prosopo/api@3.1.6

## 2.9.16
### Patch Changes

  - @prosopo/api@3.1.5

## 2.9.15
### Patch Changes

- Updated dependencies [44ffda2]
- Updated dependencies [a49b538]
  - @prosopo/config@3.1.4
  - @prosopo/common@3.1.3
  - @prosopo/api@3.1.4
  - @prosopo/keyring@2.8.10
  - @prosopo/load-balancer@2.6.18
  - @prosopo/types@3.0.7

## 2.9.14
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
  - @prosopo/load-balancer@2.6.17
  - @prosopo/common@3.1.2
  - @prosopo/types@3.0.6
  - @prosopo/api@3.1.3
  - @prosopo/config@3.1.3
  - @prosopo/keyring@2.8.9

## 2.9.13
### Patch Changes

- eb71691: configure typecheck before bundle for vue packages
- eb71691: make typecheck script always recompile
- Updated dependencies [eb71691]
- Updated dependencies [eb71691]
  - @prosopo/load-balancer@2.6.16
  - @prosopo/keyring@2.8.8
  - @prosopo/common@3.1.1
  - @prosopo/types@3.0.5
  - @prosopo/api@3.1.2
  - @prosopo/config@3.1.2

## 2.9.12
### Patch Changes

- 93d5e50: ensure packages have @prosopo/config as dep for vite configs
- 3573f0b: fix npm scripts bundle command
- 3573f0b: build using vite, typecheck using tsc
- efd8102: Add tests for unwrap error helper
- 93d5e50: fix missing dep for @prosopo/config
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
  - @prosopo/keyring@2.8.7
  - @prosopo/types@3.0.4
  - @prosopo/load-balancer@2.6.15
  - @prosopo/common@3.1.0
  - @prosopo/api@3.1.1
  - @prosopo/config@3.1.1

## 2.9.11
### Patch Changes

- Updated dependencies [b7c3258]
  - @prosopo/api@3.1.0

## 2.9.10
### Patch Changes

  - @prosopo/api@3.0.8

## 2.9.9
### Patch Changes

  - @prosopo/api@3.0.7

## 2.9.8
### Patch Changes

- Updated dependencies [b0d7207]
  - @prosopo/types@3.0.3
  - @prosopo/api@3.0.6
  - @prosopo/keyring@2.8.6
  - @prosopo/load-balancer@2.6.14

## 2.9.7
### Patch Changes

  - @prosopo/api@3.0.5
  - @prosopo/load-balancer@2.6.13

## 2.9.6
### Patch Changes

  - @prosopo/api@3.0.4
  - @prosopo/load-balancer@2.6.12

## 2.9.5
### Patch Changes

- Updated dependencies [f682f0c]
  - @prosopo/types@3.0.2
  - @prosopo/common@3.0.2
  - @prosopo/api@3.0.3
  - @prosopo/keyring@2.8.5
  - @prosopo/load-balancer@2.6.11

## 2.9.4
### Patch Changes

  - @prosopo/common@3.0.1
  - @prosopo/types@3.0.1
  - @prosopo/keyring@2.8.4
  - @prosopo/load-balancer@2.6.10
  - @prosopo/api@3.0.2

## 2.9.3
### Patch Changes

  - @prosopo/api@3.0.1

## 2.9.2
### Patch Changes

- Updated dependencies [64b5bcd]
  - @prosopo/common@3.0.0
  - @prosopo/types@3.0.0
  - @prosopo/api@3.0.0
  - @prosopo/keyring@2.8.3
  - @prosopo/load-balancer@2.6.9

## 2.9.1
### Patch Changes

- Updated dependencies [aee3efe]
  - @prosopo/types@2.10.0
  - @prosopo/api@2.7.2
  - @prosopo/keyring@2.8.2
  - @prosopo/load-balancer@2.6.8

## 2.9.0
### Minor Changes

- d5f2e95: Fix ip checking logic

## 2.8.1
### Patch Changes

- 86c22b8: structured logging
- Updated dependencies [86c22b8]
  - @prosopo/load-balancer@2.6.7
  - @prosopo/keyring@2.8.1
  - @prosopo/common@2.7.2
  - @prosopo/types@2.9.1
  - @prosopo/api@2.7.1

## 2.8.0
### Minor Changes

- d6de900: ip pass through

### Patch Changes

- Updated dependencies [d6de900]
  - @prosopo/api@2.7.0

## 2.7.1
### Patch Changes

- Updated dependencies [30bb383]
  - @prosopo/keyring@2.8.0
  - @prosopo/types@2.9.0
  - @prosopo/common@2.7.1
  - @prosopo/api@2.6.6
  - @prosopo/load-balancer@2.6.6

## 2.7.0
### Minor Changes

- 8f0644a: Taking required functions from polkadot/keyring and polkadot/util-crypto in-house and removing WASM dependencies. Adding @scure JS-based sr25519 function instead.

### Patch Changes

- Updated dependencies [8f0644a]
  - @prosopo/keyring@2.7.0
  - @prosopo/common@2.7.0
  - @prosopo/types@2.8.0
  - @prosopo/load-balancer@2.6.5
  - @prosopo/api@2.6.5

## 2.6.4

### Patch Changes

- Updated dependencies [04cc7ee]
  - @prosopo/common@2.6.1
  - @prosopo/keyring@2.6.4
  - @prosopo/load-balancer@2.6.4
  - @prosopo/types@2.7.1
  - @prosopo/api@2.6.4

## 2.6.3

### Patch Changes

- Updated dependencies [6e1aef6]
  - @prosopo/types@2.7.0
  - @prosopo/api@2.6.3
  - @prosopo/keyring@2.6.3
  - @prosopo/load-balancer@2.6.3

## 2.6.2

### Patch Changes

- Updated dependencies [6ff193a]
  - @prosopo/types@2.6.2
  - @prosopo/api@2.6.2
  - @prosopo/keyring@2.6.2
  - @prosopo/load-balancer@2.6.2

## 2.6.1

### Patch Changes

- Updated dependencies [52feffc]
  - @prosopo/types@2.6.1
  - @prosopo/api@2.6.1
  - @prosopo/keyring@2.6.1
  - @prosopo/load-balancer@2.6.1

## 2.6.0

### Minor Changes

- a0bfc8a: bump all pkg versions since independent versioning applied

### Patch Changes

- Updated dependencies [a0bfc8a]
  - @prosopo/api@2.6.0
  - @prosopo/common@2.6.0
  - @prosopo/keyring@2.6.0
  - @prosopo/load-balancer@2.6.0
  - @prosopo/types@2.6.0
