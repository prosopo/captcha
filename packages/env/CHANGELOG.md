# @prosopo/env

## 3.7.24
### Patch Changes

- Updated dependencies [7b8e109]
- Updated dependencies [355efd3]
- Updated dependencies [070a7ed]
  - @prosopo/types@5.42.5
  - @prosopo/common@3.3.2
  - @prosopo/database@4.8.10
  - @prosopo/ipinfo@0.7.31
  - @prosopo/keyring@2.10.53
  - @prosopo/types-env@2.12.32
  - @prosopo/logger@2.1.17

## 3.7.23
### Patch Changes

- 3a23616: A provider can now serve image challenges from several datasets. `PROSOPO_IMAGE_DATASET_IDS` lists them, comma separated, and each challenge is drawn from one picked at random. A listed dataset this provider has not loaded is left out. With nothing listed, the provider serves its default dataset as before. A dataset named by the site key or the request still wins.
  
  A provider can also add ungraded rounds to an image challenge. `PROSOPO_IMAGE_UNSOLVED_COUNT` sets how many, and `PROSOPO_UNLABELLED_DATASET_ID` names the dataset of unsolved captchas they come from. They are added on top of the site's graded rounds. Only the graded rounds decide pass or fail, and the user's answers to every round are stored as before. Before this, a challenge with an unsolved round could not be submitted, because the provider looked for a solution to it. If no unsolved captchas are available, the challenge is now served with its graded rounds only, instead of failing.
  
  `provider_set_data_set` now loads a dataset whose captchas are all unsolved, so the unlabelled dataset can be loaded like any other. A dataset with some solved captchas still needs as many as the provider is configured to serve.
- Updated dependencies [8656ae9]
- Updated dependencies [3a23616]
- Updated dependencies [37ff30a]
  - @prosopo/database@4.8.9
  - @prosopo/types@5.42.4
  - @prosopo/types-env@2.12.31
  - @prosopo/common@3.3.2
  - @prosopo/ipinfo@0.7.30
  - @prosopo/keyring@2.10.52

## 3.7.22
### Patch Changes

- Updated dependencies [51f4c10]
  - @prosopo/database@4.8.8

## 3.7.21
### Patch Changes

- Updated dependencies [aef11df]
- Updated dependencies [a0a331a]
  - @prosopo/types@5.42.3
  - @prosopo/database@4.8.7
  - @prosopo/common@3.3.2
  - @prosopo/ipinfo@0.7.29
  - @prosopo/keyring@2.10.51
  - @prosopo/types-env@2.12.30

## 3.7.20
### Patch Changes

- Updated dependencies [a6d46e1]
- Updated dependencies [0d40796]
  - @prosopo/database@4.8.6
  - @prosopo/types@5.42.2
  - @prosopo/common@3.3.2
  - @prosopo/ipinfo@0.7.28
  - @prosopo/keyring@2.10.50
  - @prosopo/types-env@2.12.29

## 3.7.19
### Patch Changes

- Updated dependencies [de615ad]
- Updated dependencies [4d89269]
  - @prosopo/types@5.42.1
  - @prosopo/common@3.3.2
  - @prosopo/database@4.8.5
  - @prosopo/ipinfo@0.7.27
  - @prosopo/keyring@2.10.49
  - @prosopo/types-env@2.12.28

## 3.7.18
### Patch Changes

- Updated dependencies [abda5b1]
  - @prosopo/types@5.42.0
  - @prosopo/common@3.3.2
  - @prosopo/database@4.8.4
  - @prosopo/ipinfo@0.7.26
  - @prosopo/keyring@2.10.48
  - @prosopo/types-env@2.12.27

## 3.7.17
### Patch Changes

- Updated dependencies [81c3d08]
  - @prosopo/types@5.41.0
  - @prosopo/common@3.3.2
  - @prosopo/database@4.8.3
  - @prosopo/ipinfo@0.7.25
  - @prosopo/keyring@2.10.47
  - @prosopo/types-env@2.12.26

## 3.7.16
### Patch Changes

- Updated dependencies [7737f83]
  - @prosopo/types@5.40.0
  - @prosopo/common@3.3.2
  - @prosopo/database@4.8.2
  - @prosopo/ipinfo@0.7.24
  - @prosopo/keyring@2.10.46
  - @prosopo/types-env@2.12.25

## 3.7.15
### Patch Changes

- Updated dependencies [262ec41]
- Updated dependencies [a7b2c42]
- Updated dependencies [f5d1c3d]
- Updated dependencies [9aca715]
  - @prosopo/database@4.8.1
  - @prosopo/types@5.39.0
  - @prosopo/types-env@2.12.24
  - @prosopo/common@3.3.2
  - @prosopo/ipinfo@0.7.23
  - @prosopo/keyring@2.10.45

## 3.7.14
### Patch Changes

- Updated dependencies [cd7675f]
- Updated dependencies [dab9014]
- Updated dependencies [0d590bc]
- Updated dependencies [555198b]
- Updated dependencies [7c8754d]
  - @prosopo/types@5.38.0
  - @prosopo/database@4.8.0
  - @prosopo/common@3.3.2
  - @prosopo/ipinfo@0.7.22
  - @prosopo/keyring@2.10.44
  - @prosopo/types-env@2.12.23

## 3.7.13
### Patch Changes

- Updated dependencies [26150e5]
- Updated dependencies [256d73d]
- Updated dependencies [4e10911]
  - @prosopo/types@5.37.0
  - @prosopo/common@3.3.2
  - @prosopo/database@4.7.3
  - @prosopo/ipinfo@0.7.21
  - @prosopo/keyring@2.10.43
  - @prosopo/types-env@2.12.22
  - @prosopo/logger@2.1.16

## 3.7.12
### Patch Changes

- Updated dependencies [fbf5921]
- Updated dependencies [663539c]
  - @prosopo/types@5.36.0
  - @prosopo/common@3.3.2
  - @prosopo/database@4.7.2
  - @prosopo/ipinfo@0.7.20
  - @prosopo/keyring@2.10.42
  - @prosopo/types-env@2.12.21
  - @prosopo/logger@2.1.15

## 3.7.11
### Patch Changes

- Updated dependencies [c4b5647]
- Updated dependencies [1e3f6c3]
- Updated dependencies [def6204]
- Updated dependencies [91be3de]
- Updated dependencies [acdbc58]
- Updated dependencies [db707a9]
  - @prosopo/util-crypto@13.7.0
  - @prosopo/types@5.35.0
  - @prosopo/database@4.7.1
  - @prosopo/keyring@2.10.41
  - @prosopo/common@3.3.2
  - @prosopo/ipinfo@0.7.19
  - @prosopo/types-env@2.12.20
  - @prosopo/logger@2.1.14

## 3.7.10
### Patch Changes

- Updated dependencies [b1c88ca]
- Updated dependencies [efd8f27]
- Updated dependencies [1f0cf4f]
- Updated dependencies [45944f7]
- Updated dependencies [5998160]
- Updated dependencies [793fe2a]
  - @prosopo/types@5.34.0
  - @prosopo/database@4.7.0
  - @prosopo/common@3.3.2
  - @prosopo/ipinfo@0.7.18
  - @prosopo/keyring@2.10.40
  - @prosopo/types-env@2.12.19
  - @prosopo/logger@2.1.13

## 3.7.9
### Patch Changes

- Updated dependencies [8ae0d52]
- Updated dependencies [2259e3a]
- Updated dependencies [32fe779]
- Updated dependencies [2d029db]
  - @prosopo/types@5.33.0
  - @prosopo/common@3.3.2
  - @prosopo/database@4.6.20
  - @prosopo/ipinfo@0.7.17
  - @prosopo/keyring@2.10.39
  - @prosopo/types-env@2.12.18

## 3.7.8
### Patch Changes

- Updated dependencies [820cfb4]
  - @prosopo/types@5.32.7
  - @prosopo/common@3.3.2
  - @prosopo/database@4.6.19
  - @prosopo/ipinfo@0.7.16
  - @prosopo/keyring@2.10.38
  - @prosopo/types-env@2.12.17

## 3.7.7
### Patch Changes

- Updated dependencies [869afe9]
  - @prosopo/types@5.32.6
  - @prosopo/common@3.3.2
  - @prosopo/database@4.6.18
  - @prosopo/ipinfo@0.7.15
  - @prosopo/keyring@2.10.37
  - @prosopo/types-env@2.12.16

## 3.7.6
### Patch Changes

- Updated dependencies [4cea38c]
  - @prosopo/database@4.6.17

## 3.7.5
### Patch Changes

- Updated dependencies [39f7f5d]
- Updated dependencies [72a65e0]
  - @prosopo/types@5.32.5
  - @prosopo/common@3.3.2
  - @prosopo/database@4.6.16
  - @prosopo/ipinfo@0.7.14
  - @prosopo/keyring@2.10.36
  - @prosopo/types-env@2.12.15

## 3.7.4
### Patch Changes

- Updated dependencies [84cc501]
- Updated dependencies [73f2e14]
  - @prosopo/types@5.32.4
  - @prosopo/common@3.3.2
  - @prosopo/database@4.6.15
  - @prosopo/ipinfo@0.7.13
  - @prosopo/keyring@2.10.35
  - @prosopo/types-env@2.12.14

## 3.7.3
### Patch Changes

- Updated dependencies [2fa0548]
- Updated dependencies [1a51d8b]
  - @prosopo/types@5.32.3
  - @prosopo/common@3.3.2
  - @prosopo/database@4.6.14
  - @prosopo/ipinfo@0.7.12
  - @prosopo/keyring@2.10.34
  - @prosopo/types-env@2.12.13

## 3.7.2
### Patch Changes

- Updated dependencies [da603f4]
  - @prosopo/types@5.32.2
  - @prosopo/common@3.3.2
  - @prosopo/database@4.6.13
  - @prosopo/ipinfo@0.7.11
  - @prosopo/keyring@2.10.33
  - @prosopo/types-env@2.12.12

## 3.7.1
### Patch Changes

- Updated dependencies [a06ca60]
  - @prosopo/types@5.32.1
  - @prosopo/common@3.3.2
  - @prosopo/database@4.6.12
  - @prosopo/ipinfo@0.7.10
  - @prosopo/keyring@2.10.32
  - @prosopo/types-env@2.12.11

## 3.7.0
### Minor Changes

- 55da81f: Site keys can name their own image dataset, and the provider's default dataset can be pinned with `PROSOPO_DEFAULT_DATASET_ID`.

### Patch Changes

- Updated dependencies [55da81f]
  - @prosopo/types@5.32.0
  - @prosopo/common@3.3.2
  - @prosopo/database@4.6.11
  - @prosopo/ipinfo@0.7.9
  - @prosopo/keyring@2.10.31
  - @prosopo/types-env@2.12.10

## 3.6.99
### Patch Changes

- Updated dependencies [1f29d99]
- Updated dependencies [adabe50]
  - @prosopo/types@5.31.0
  - @prosopo/database@4.6.10
  - @prosopo/common@3.3.2
  - @prosopo/ipinfo@0.7.8
  - @prosopo/keyring@2.10.30
  - @prosopo/types-env@2.12.9

## 3.6.98
### Patch Changes

- Updated dependencies [a7a60f4]
- Updated dependencies [b877bd4]
  - @prosopo/types@5.30.0
  - @prosopo/common@3.3.2
  - @prosopo/database@4.6.9
  - @prosopo/ipinfo@0.7.7
  - @prosopo/keyring@2.10.29
  - @prosopo/types-env@2.12.8

## 3.6.97
### Patch Changes

- Updated dependencies [93620d4]
  - @prosopo/types@5.29.1
  - @prosopo/common@3.3.2
  - @prosopo/database@4.6.8
  - @prosopo/ipinfo@0.7.6
  - @prosopo/keyring@2.10.28
  - @prosopo/types-env@2.12.7

## 3.6.96
### Patch Changes

- Updated dependencies [8473b14]
- Updated dependencies [f9540f2]
- Updated dependencies [45ddb28]
- Updated dependencies [88aa878]
- Updated dependencies [39eeef9]
- Updated dependencies [32075aa]
- Updated dependencies [8e1ce57]
- Updated dependencies [a676f91]
- Updated dependencies [89c3078]
- Updated dependencies [eb5b4ae]
- Updated dependencies [898f642]
- Updated dependencies [f868427]
- Updated dependencies [206235c]
- Updated dependencies [5345619]
- Updated dependencies [2e606df]
- Updated dependencies [f7e7ea0]
- Updated dependencies [c8f0b16]
- Updated dependencies [8c68a26]
- Updated dependencies [c677fb6]
  - @prosopo/util-crypto@13.6.6
  - @prosopo/database@4.6.7
  - @prosopo/types@5.29.0
  - @prosopo/keyring@2.10.27
  - @prosopo/logger@2.1.12
  - @prosopo/types-env@2.12.6
  - @prosopo/common@3.3.2
  - @prosopo/ipinfo@0.7.5

## 3.6.95
### Patch Changes

- Updated dependencies [7a4767d]
- Updated dependencies [624db1a]
  - @prosopo/database@4.6.6
  - @prosopo/types@5.28.2
  - @prosopo/types-env@2.12.5
  - @prosopo/common@3.3.2
  - @prosopo/ipinfo@0.7.4
  - @prosopo/keyring@2.10.26

## 3.6.94
### Patch Changes

- Updated dependencies [b2e3f27]
  - @prosopo/types@5.28.1
  - @prosopo/common@3.3.2
  - @prosopo/database@4.6.5
  - @prosopo/ipinfo@0.7.3
  - @prosopo/keyring@2.10.25
  - @prosopo/types-env@2.12.4

## 3.6.93
### Patch Changes

- Updated dependencies [fc89f02]
  - @prosopo/types@5.28.0
  - @prosopo/database@4.6.4
  - @prosopo/keyring@2.10.24
  - @prosopo/logger@2.1.11
  - @prosopo/common@3.3.2
  - @prosopo/ipinfo@0.7.2
  - @prosopo/types-env@2.12.3

## 3.6.92
### Patch Changes

- Updated dependencies [e1cb7f4]
- Updated dependencies [7caad4c]
- Updated dependencies [6b96e77]
- Updated dependencies [a191c21]
  - @prosopo/types@5.27.0
  - @prosopo/database@4.6.3
  - @prosopo/util-crypto@13.6.5
  - @prosopo/common@3.3.2
  - @prosopo/ipinfo@0.7.1
  - @prosopo/keyring@2.10.23
  - @prosopo/types-env@2.12.2
  - @prosopo/logger@2.1.10

## 3.6.91
### Patch Changes

- Updated dependencies [a85559d]
- Updated dependencies [d9520ea]
  - @prosopo/database@4.6.2
  - @prosopo/types@5.26.0
  - @prosopo/ipinfo@0.7.0
  - @prosopo/types-env@2.12.1
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.22
  - @prosopo/logger@2.1.9

## 3.6.90
### Patch Changes

- Updated dependencies [b80b627]
- Updated dependencies [007f43c]
- Updated dependencies [ec54f21]
  - @prosopo/types@5.25.0
  - @prosopo/ipinfo@0.6.0
  - @prosopo/types-env@2.12.0
  - @prosopo/database@4.6.1
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.21

## 3.6.89
### Patch Changes

- Updated dependencies [91ef450]
- Updated dependencies [f31105a]
- Updated dependencies [7c58be4]
- Updated dependencies [c12d199]
- Updated dependencies [cdea91f]
- Updated dependencies [f679760]
- Updated dependencies [cf9a1bb]
- Updated dependencies [ec4ed10]
  - @prosopo/types@5.24.0
  - @prosopo/database@4.6.0
  - @prosopo/ipinfo@0.5.3
  - @prosopo/logger@2.1.8
  - @prosopo/util-crypto@13.6.4
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.20
  - @prosopo/types-env@2.11.35

## 3.6.88
### Patch Changes

- Updated dependencies [bea67d6]
  - @prosopo/types@5.23.1
  - @prosopo/common@3.3.2
  - @prosopo/database@4.5.1
  - @prosopo/ipinfo@0.5.2
  - @prosopo/keyring@2.10.19
  - @prosopo/types-env@2.11.34

## 3.6.87
### Patch Changes

- Updated dependencies [ae0fc8d]
- Updated dependencies [77fdb57]
  - @prosopo/types@5.23.0
  - @prosopo/database@4.5.0
  - @prosopo/common@3.3.2
  - @prosopo/ipinfo@0.5.1
  - @prosopo/keyring@2.10.18
  - @prosopo/types-env@2.11.33

## 3.6.86
### Patch Changes

- Updated dependencies [8bf0957]
- Updated dependencies [11a38cc]
  - @prosopo/types@5.22.0
  - @prosopo/ipinfo@0.5.0
  - @prosopo/database@4.4.4
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.17
  - @prosopo/types-env@2.11.32

## 3.6.85
### Patch Changes

- Updated dependencies [b18a733]
- Updated dependencies [fb7e3ec]
- Updated dependencies [25a151e]
  - @prosopo/types@5.21.0
  - @prosopo/common@3.3.2
  - @prosopo/database@4.4.3
  - @prosopo/ipinfo@0.4.29
  - @prosopo/keyring@2.10.16
  - @prosopo/types-env@2.11.31

## 3.6.84
### Patch Changes

- Updated dependencies [23ef59a]
- Updated dependencies [b52263f]
  - @prosopo/types@5.20.2
  - @prosopo/common@3.3.2
  - @prosopo/database@4.4.2
  - @prosopo/ipinfo@0.4.28
  - @prosopo/keyring@2.10.15
  - @prosopo/types-env@2.11.30
  - @prosopo/logger@2.1.7
  - @prosopo/util-crypto@13.6.3

## 3.6.83
### Patch Changes

- Updated dependencies [f019ec4]
  - @prosopo/types@5.20.1
  - @prosopo/common@3.3.2
  - @prosopo/database@4.4.1
  - @prosopo/ipinfo@0.4.27
  - @prosopo/keyring@2.10.14
  - @prosopo/types-env@2.11.29

## 3.6.82
### Patch Changes

- Updated dependencies [1966fc1]
- Updated dependencies [c69b636]
- Updated dependencies [78107d9]
- Updated dependencies [d6cc6fe]
- Updated dependencies [77bd891]
- Updated dependencies [76b6edd]
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.13
  - @prosopo/logger@2.1.7
  - @prosopo/types@5.20.0
  - @prosopo/util-crypto@13.6.3
  - @prosopo/database@4.4.0
  - @prosopo/ipinfo@0.4.26
  - @prosopo/types-env@2.11.28

## 3.6.81
### Patch Changes

- 2086040: Each kind of build now writes to its own folder under dist: dist/esm (vite ESM), dist/cjs (vite CommonJS), dist/types (declarations), dist/tsc (plain tsc), dist/bundle and dist/bundle-webpack (bundles) and dist/native (the Rust addons). Turbo caches each folder separately, so building one variant no longer overwrites or invalidates another. Package exports point at the new folders; anything importing a file from dist by path has to add the variant folder.
  
  The Rust addons are no longer committed. They are built into dist/native, in debug for development and tests and fully optimised when NODE_ENV=production, so building them now needs a Rust toolchain.
  
  Code that found the repo root or its certificates by climbing a fixed number of folders up from its own file now starts from its package's folder instead (new `packageDir` in @prosopo/util/node). The fixed count stopped working once the build output moved one folder deeper.
- Updated dependencies [2086040]
- Updated dependencies [915f30b]
  - @prosopo/common@3.3.1
  - @prosopo/database@4.3.0
  - @prosopo/ipinfo@0.4.25
  - @prosopo/keyring@2.10.12
  - @prosopo/logger@2.1.6
  - @prosopo/types-env@2.11.27
  - @prosopo/types@5.19.0
  - @prosopo/util-crypto@13.6.2

## 3.6.80
### Patch Changes

- Updated dependencies [d02b3bc]
- Updated dependencies [159766a]
  - @prosopo/database@4.2.10
  - @prosopo/types@5.18.0
  - @prosopo/common@3.3.0
  - @prosopo/ipinfo@0.4.24
  - @prosopo/keyring@2.10.11
  - @prosopo/types-env@2.11.26

## 3.6.79
### Patch Changes

  - @prosopo/types@5.17.1
  - @prosopo/common@3.3.0
  - @prosopo/database@4.2.9
  - @prosopo/ipinfo@0.4.23
  - @prosopo/keyring@2.10.10
  - @prosopo/types-env@2.11.25

## 3.6.78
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
- 860948c: Server-side verify (what siteverify calls) now does far less waiting. A PoW verify used to make about 19 database and ip-lookup calls one after another; it now makes about 6, and a rejected verify fewer. Changes:
  
  - The ip lookup that runs on every request is skipped on verify routes. Nothing on verify used it, and the caller there is the site's server, not the user.
  - The session record is read once instead of twice, and the client record once instead of twice.
  - DNS enrichment and the user's ip lookup run alongside the access-rule check instead of after it. The ip lookup is skipped once a check has already failed.
  - The verify answers without waiting for its two bookkeeping writes, unless 500 are already waiting, so a slow database cannot pile them up in memory. The single-use claim is still made before anything else, so a token still verifies only once.
  - Decision-machine artifacts are cached per process. They were cached per request, so every verify read them from Mongo. Saving or deleting a machine clears the cache.
  - Client records are cached for 30 seconds and the cache is cleared by every client-record write in the process.
  - Successful ip lookups are cached for 10 minutes, so an address is not looked up twice in one verify, or again at verify after the challenge looked it up.
- Updated dependencies [46b97b7]
- Updated dependencies [d2148c8]
- Updated dependencies [2bcf2fe]
- Updated dependencies [860948c]
  - @prosopo/common@3.3.0
  - @prosopo/database@4.2.8
  - @prosopo/ipinfo@0.4.22
  - @prosopo/keyring@2.10.9
  - @prosopo/logger@2.1.5
  - @prosopo/types@5.17.0
  - @prosopo/types-env@2.11.24
  - @prosopo/util-crypto@13.6.1

## 3.6.77
### Patch Changes

  - @prosopo/common@3.2.3
  - @prosopo/types@5.16.3
  - @prosopo/database@4.2.7
  - @prosopo/ipinfo@0.4.21
  - @prosopo/keyring@2.10.8
  - @prosopo/logger@2.1.4
  - @prosopo/types-env@2.11.23
  - @prosopo/util-crypto@13.6.0

## 3.6.76
### Patch Changes

- Updated dependencies [03df637]
  - @prosopo/types@5.16.2
  - @prosopo/common@3.2.2
  - @prosopo/database@4.2.6
  - @prosopo/ipinfo@0.4.20
  - @prosopo/keyring@2.10.7
  - @prosopo/types-env@2.11.22

## 3.6.75
### Patch Changes

  - @prosopo/common@3.2.1
  - @prosopo/types@5.16.1
  - @prosopo/database@4.2.5
  - @prosopo/keyring@2.10.6
  - @prosopo/ipinfo@0.4.19
  - @prosopo/types-env@2.11.21

## 3.6.74
### Patch Changes

- Updated dependencies [f8eddf7]
- Updated dependencies [0bd0230]
  - @prosopo/types@5.16.0
  - @prosopo/common@3.2.0
  - @prosopo/database@4.2.4
  - @prosopo/ipinfo@0.4.18
  - @prosopo/keyring@2.10.5
  - @prosopo/types-env@2.11.20

## 3.6.73
### Patch Changes

  - @prosopo/database@4.2.3
  - @prosopo/types-env@2.11.19

## 3.6.72
### Patch Changes

- Updated dependencies [1f36456]
- Updated dependencies [0e02b4b]
  - @prosopo/database@4.2.2
  - @prosopo/types@5.15.1
  - @prosopo/common@3.1.65
  - @prosopo/ipinfo@0.4.17
  - @prosopo/keyring@2.10.4
  - @prosopo/logger@2.1.4
  - @prosopo/types-env@2.11.18
  - @prosopo/util-crypto@13.6.0

## 3.6.71
### Patch Changes

- Updated dependencies [4570692]
  - @prosopo/types@5.15.0
  - @prosopo/common@3.1.64
  - @prosopo/database@4.2.1
  - @prosopo/ipinfo@0.4.16
  - @prosopo/keyring@2.10.3
  - @prosopo/types-env@2.11.17

## 3.6.70
### Patch Changes

- Updated dependencies [b299a91]
- Updated dependencies [e13d7a8]
- Updated dependencies [270395d]
  - @prosopo/types@5.14.0
  - @prosopo/database@4.2.0
  - @prosopo/keyring@2.10.2
  - @prosopo/common@3.1.63
  - @prosopo/ipinfo@0.4.15
  - @prosopo/types-env@2.11.16

## 3.6.69
### Patch Changes

- Updated dependencies [1c13037]
- Updated dependencies [f961dab]
- Updated dependencies [7d57d2a]
- Updated dependencies [dcb691b]
- Updated dependencies [80b7780]
- Updated dependencies [dd4c27c]
  - @prosopo/types@5.13.0
  - @prosopo/common@3.1.62
  - @prosopo/database@4.1.4
  - @prosopo/ipinfo@0.4.14
  - @prosopo/keyring@2.10.1
  - @prosopo/types-env@2.11.15
  - @prosopo/logger@2.1.3
  - @prosopo/util-crypto@13.6.0

## 3.6.68
### Patch Changes

- Updated dependencies [ede4352]
- Updated dependencies [f53ddb2]
- Updated dependencies [2145922]
- Updated dependencies [b017dfb]
- Updated dependencies [8ed0eb8]
- Updated dependencies [06784d0]
- Updated dependencies [06784d0]
- Updated dependencies [97a799e]
- Updated dependencies [9fc1e8a]
  - @prosopo/util-crypto@13.6.0
  - @prosopo/keyring@2.10.0
  - @prosopo/types@5.12.0
  - @prosopo/database@4.1.3
  - @prosopo/common@3.1.61
  - @prosopo/types-env@2.11.14
  - @prosopo/ipinfo@0.4.13
  - @prosopo/logger@2.1.2

## 3.6.67
### Patch Changes

  - @prosopo/database@4.1.2
  - @prosopo/types-env@2.11.13

## 3.6.66
### Patch Changes

- Updated dependencies [254bc05]
  - @prosopo/types@5.11.1
  - @prosopo/database@4.1.1
  - @prosopo/ipinfo@0.4.12
  - @prosopo/keyring@2.9.99
  - @prosopo/types-env@2.11.12

## 3.6.65
### Patch Changes

- Updated dependencies [f650c66]
- Updated dependencies [59b7e87]
- Updated dependencies [b5e55a6]
- Updated dependencies [0c8678e]
- Updated dependencies [b77c5f4]
- Updated dependencies [7065689]
- Updated dependencies [dab0338]
- Updated dependencies [dffecf0]
- Updated dependencies [fa316d6]
  - @prosopo/database@4.1.0
  - @prosopo/types@5.11.0
  - @prosopo/common@3.1.60
  - @prosopo/types-env@2.11.11
  - @prosopo/ipinfo@0.4.11
  - @prosopo/keyring@2.9.98
  - @prosopo/logger@2.1.1

## 3.6.64
### Patch Changes

- Updated dependencies [fda0eba]
- Updated dependencies [1728cd0]
- Updated dependencies [20542d8]
- Updated dependencies [eebe6ee]
  - @prosopo/types@5.10.2
  - @prosopo/database@4.0.41
  - @prosopo/ipinfo@0.4.10
  - @prosopo/keyring@2.9.97
  - @prosopo/types-env@2.11.10

## 3.6.63
### Patch Changes

- Updated dependencies [4c9b84b]
  - @prosopo/types@5.10.1
  - @prosopo/database@4.0.40
  - @prosopo/ipinfo@0.4.9
  - @prosopo/keyring@2.9.96
  - @prosopo/types-env@2.11.9

## 3.6.62
### Patch Changes

- Updated dependencies [a9141c3]
- Updated dependencies [a9141c3]
- Updated dependencies [a9141c3]
  - @prosopo/common@3.1.59
  - @prosopo/types@5.10.0
  - @prosopo/logger@2.1.0
  - @prosopo/util-crypto@13.5.33
  - @prosopo/keyring@2.9.95
  - @prosopo/database@4.0.39
  - @prosopo/ipinfo@0.4.8
  - @prosopo/types-env@2.11.8

## 3.6.61
### Patch Changes

  - @prosopo/common@3.1.58
  - @prosopo/types@5.9.2
  - @prosopo/database@4.0.38
  - @prosopo/keyring@2.9.94
  - @prosopo/ipinfo@0.4.7
  - @prosopo/types-env@2.11.7

## 3.6.60
### Patch Changes

- Updated dependencies [a22069d]
  - @prosopo/types@5.9.1
  - @prosopo/database@4.0.37
  - @prosopo/common@3.1.57
  - @prosopo/ipinfo@0.4.6
  - @prosopo/keyring@2.9.93
  - @prosopo/types-env@2.11.6

## 3.6.59
### Patch Changes

- Updated dependencies [a606f54]
- Updated dependencies [0f23010]
  - @prosopo/types@5.9.0
  - @prosopo/database@4.0.36
  - @prosopo/ipinfo@0.4.5
  - @prosopo/keyring@2.9.92
  - @prosopo/types-env@2.11.5

## 3.6.58
### Patch Changes

- Updated dependencies [be25974]
  - @prosopo/types@5.8.5
  - @prosopo/database@4.0.35
  - @prosopo/ipinfo@0.4.4
  - @prosopo/keyring@2.9.91
  - @prosopo/types-env@2.11.4

## 3.6.57
### Patch Changes

- Updated dependencies [f4e4a83]
- Updated dependencies [c386199]
- Updated dependencies [d4e9425]
- Updated dependencies [0be8838]
  - @prosopo/common@3.1.56
  - @prosopo/database@4.0.34
  - @prosopo/keyring@2.9.90
  - @prosopo/types@5.8.4
  - @prosopo/util-crypto@13.5.32
  - @prosopo/ipinfo@0.4.3
  - @prosopo/logger@2.0.10
  - @prosopo/types-env@2.11.3

## 3.6.56
### Patch Changes

- Updated dependencies [98ab052]
- Updated dependencies [028a158]
- Updated dependencies [1f0598c]
- Updated dependencies [3958046]
- Updated dependencies [028a158]
  - @prosopo/database@4.0.33
  - @prosopo/types@5.8.3
  - @prosopo/types-env@2.11.2
  - @prosopo/common@3.1.55
  - @prosopo/ipinfo@0.4.2
  - @prosopo/keyring@2.9.89

## 3.6.55
### Patch Changes

- Updated dependencies [477b4e7]
- Updated dependencies [e4d6f06]
  - @prosopo/types@5.8.2
  - @prosopo/database@4.0.32
  - @prosopo/ipinfo@0.4.1
  - @prosopo/keyring@2.9.88
  - @prosopo/types-env@2.11.1

## 3.6.54
### Patch Changes

- Updated dependencies [886b664]
- Updated dependencies [0c1f301]
- Updated dependencies [32d286d]
  - @prosopo/ipinfo@0.4.0
  - @prosopo/types-env@2.11.0
  - @prosopo/types@5.8.1
  - @prosopo/database@4.0.31
  - @prosopo/keyring@2.9.87

## 3.6.53
### Patch Changes

- Updated dependencies [929d99b]
- Updated dependencies [934fa5d]
- Updated dependencies [b2183f9]
- Updated dependencies [27f525e]
- Updated dependencies [af267c2]
  - @prosopo/types@5.8.0
  - @prosopo/database@4.0.30
  - @prosopo/ipinfo@0.3.25
  - @prosopo/keyring@2.9.86
  - @prosopo/types-env@2.10.46

## 3.6.52
### Patch Changes

- Updated dependencies [8a63ea3]
- Updated dependencies [162f591]
  - @prosopo/database@4.0.29
  - @prosopo/ipinfo@0.3.24

## 3.6.51
### Patch Changes

- Updated dependencies [f8a41fe]
- Updated dependencies [6f57ee9]
- Updated dependencies [6f57ee9]
- Updated dependencies [d288371]
  - @prosopo/database@4.0.28
  - @prosopo/types@5.7.0
  - @prosopo/common@3.1.54
  - @prosopo/ipinfo@0.3.23
  - @prosopo/keyring@2.9.85
  - @prosopo/logger@2.0.9
  - @prosopo/types-env@2.10.45

## 3.6.50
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
- Updated dependencies [1b77849]
- Updated dependencies [89dd38a]
- Updated dependencies [80f73c1]
- Updated dependencies [8a670d3]
  - @prosopo/util-crypto@13.5.31
  - @prosopo/common@3.1.53
  - @prosopo/database@4.0.27
  - @prosopo/ipinfo@0.3.22
  - @prosopo/keyring@2.9.84
  - @prosopo/logger@2.0.8
  - @prosopo/types@5.6.0
  - @prosopo/types-env@2.10.44

## 3.6.49
### Patch Changes

- Updated dependencies [a62b994]
- Updated dependencies [a447afa]
  - @prosopo/types@5.5.3
  - @prosopo/database@4.0.26
  - @prosopo/ipinfo@0.3.21
  - @prosopo/keyring@2.9.83
  - @prosopo/types-env@2.10.43

## 3.6.48
### Patch Changes

- Updated dependencies [458cf17]
  - @prosopo/types@5.5.2
  - @prosopo/database@4.0.25
  - @prosopo/ipinfo@0.3.20
  - @prosopo/keyring@2.9.82
  - @prosopo/types-env@2.10.42

## 3.6.47
### Patch Changes

- Updated dependencies [0a88895]
  - @prosopo/database@4.0.24
  - @prosopo/types@5.5.1
  - @prosopo/types-env@2.10.41
  - @prosopo/ipinfo@0.3.19
  - @prosopo/keyring@2.9.81

## 3.6.46
### Patch Changes

  - @prosopo/database@4.0.23
  - @prosopo/types-env@2.10.40

## 3.6.45
### Patch Changes

- Updated dependencies [eb34de6]
  - @prosopo/types@5.5.0
  - @prosopo/database@4.0.22
  - @prosopo/types-env@2.10.39
  - @prosopo/ipinfo@0.3.18
  - @prosopo/keyring@2.9.80

## 3.6.44
### Patch Changes

- Updated dependencies [5a17a65]
  - @prosopo/database@4.0.21

## 3.6.43
### Patch Changes

- Updated dependencies [4b1cb19]
  - @prosopo/types@5.4.0
  - @prosopo/common@3.1.52
  - @prosopo/database@4.0.20
  - @prosopo/ipinfo@0.3.17
  - @prosopo/keyring@2.9.79
  - @prosopo/types-env@2.10.38

## 3.6.42
### Patch Changes

- Updated dependencies [b30ad41]
  - @prosopo/types@5.3.0
  - @prosopo/database@4.0.19
  - @prosopo/ipinfo@0.3.16
  - @prosopo/keyring@2.9.78
  - @prosopo/types-env@2.10.37

## 3.6.41
### Patch Changes

- Updated dependencies [a2f4b13]
- Updated dependencies [68a9b41]
- Updated dependencies [68a9b41]
- Updated dependencies [ce5a3d7]
- Updated dependencies [179a2b0]
  - @prosopo/database@4.0.18
  - @prosopo/types@5.2.6
  - @prosopo/ipinfo@0.3.15
  - @prosopo/common@3.1.51
  - @prosopo/keyring@2.9.77
  - @prosopo/logger@2.0.7
  - @prosopo/types-env@2.10.36

## 3.6.40
### Patch Changes

- Updated dependencies [dfc1fa6]
  - @prosopo/database@4.0.17
  - @prosopo/types-env@2.10.35

## 3.6.39
### Patch Changes

- Updated dependencies [127985f]
  - @prosopo/database@4.0.16

## 3.6.38
### Patch Changes

- Updated dependencies [1afe466]
  - @prosopo/database@4.0.15
  - @prosopo/types-env@2.10.34

## 3.6.37
### Patch Changes

- Updated dependencies [6411f64]
  - @prosopo/types@5.2.5
  - @prosopo/database@4.0.14
  - @prosopo/ipinfo@0.3.14
  - @prosopo/keyring@2.9.76
  - @prosopo/types-env@2.10.33

## 3.6.36
### Patch Changes

- Updated dependencies [c629c01]
  - @prosopo/types@5.2.4
  - @prosopo/database@4.0.13
  - @prosopo/ipinfo@0.3.13
  - @prosopo/keyring@2.9.75
  - @prosopo/types-env@2.10.32

## 3.6.35
### Patch Changes

- Updated dependencies [7faca4d]
- Updated dependencies [c971ef7]
  - @prosopo/types@5.2.3
  - @prosopo/database@4.0.12
  - @prosopo/types-env@2.10.31
  - @prosopo/ipinfo@0.3.12
  - @prosopo/keyring@2.9.74

## 3.6.34
### Patch Changes

- Updated dependencies [ae475a5]
  - @prosopo/types@5.2.2
  - @prosopo/database@4.0.11
  - @prosopo/ipinfo@0.3.11
  - @prosopo/keyring@2.9.73
  - @prosopo/types-env@2.10.30

## 3.6.33
### Patch Changes

- Updated dependencies [35f640f]
  - @prosopo/types@5.2.1
  - @prosopo/database@4.0.10
  - @prosopo/ipinfo@0.3.10
  - @prosopo/keyring@2.9.72
  - @prosopo/types-env@2.10.29

## 3.6.32
### Patch Changes

- Updated dependencies [234c737]
  - @prosopo/types@5.2.0
  - @prosopo/database@4.0.9
  - @prosopo/ipinfo@0.3.9
  - @prosopo/keyring@2.9.71
  - @prosopo/types-env@2.10.28

## 3.6.31
### Patch Changes

- Updated dependencies [ee5d250]
  - @prosopo/types@5.1.2
  - @prosopo/database@4.0.8
  - @prosopo/ipinfo@0.3.8
  - @prosopo/keyring@2.9.70
  - @prosopo/types-env@2.10.27

## 3.6.30
### Patch Changes

- Updated dependencies [cec44bb]
  - @prosopo/types@5.1.1
  - @prosopo/database@4.0.7
  - @prosopo/ipinfo@0.3.7
  - @prosopo/keyring@2.9.69
  - @prosopo/types-env@2.10.26

## 3.6.29
### Patch Changes

- Updated dependencies [0def557]
  - @prosopo/types@5.1.0
  - @prosopo/database@4.0.6
  - @prosopo/ipinfo@0.3.6
  - @prosopo/keyring@2.9.68
  - @prosopo/types-env@2.10.25

## 3.6.28
### Patch Changes

- Updated dependencies [216f8cd]
  - @prosopo/types@5.0.4
  - @prosopo/database@4.0.5
  - @prosopo/types-env@2.10.24
  - @prosopo/ipinfo@0.3.5
  - @prosopo/keyring@2.9.67

## 3.6.27
### Patch Changes

- 9ec6cc4: Bind repeated log context once with `Logger.with` instead of re-attaching the same data on every log call (mongo `mongoUrl`, redis `url`/`name`, provider startup-cleanup `failedFuncName`, and IP validation `challengeIp`/`providedIp`).
- Updated dependencies [16dbab0]
- Updated dependencies [69c6982]
- Updated dependencies [9ec6cc4]
- Updated dependencies [063e69d]
- Updated dependencies [4c8114d]
  - @prosopo/types@5.0.3
  - @prosopo/database@4.0.4
  - @prosopo/types-env@2.10.23
  - @prosopo/common@3.1.50
  - @prosopo/ipinfo@0.3.4
  - @prosopo/keyring@2.9.66
  - @prosopo/logger@2.0.6

## 3.6.26
### Patch Changes

- Updated dependencies [d6cb841]
  - @prosopo/database@4.0.3
  - @prosopo/types@5.0.2
  - @prosopo/types-env@2.10.22
  - @prosopo/ipinfo@0.3.3
  - @prosopo/keyring@2.9.65

## 3.6.25
### Patch Changes

- Updated dependencies [1fba42e]
  - @prosopo/database@4.0.2

## 3.6.24
### Patch Changes

- 38396b4: test(env): cover environment accessors, readiness paths and provider cleanup
- Updated dependencies [9fec7bd]
- Updated dependencies [2aabe73]
- Updated dependencies [bcef918]
  - @prosopo/common@3.1.49
  - @prosopo/types@5.0.1
  - @prosopo/logger@2.0.5
  - @prosopo/database@4.0.1
  - @prosopo/ipinfo@0.3.2
  - @prosopo/keyring@2.9.64
  - @prosopo/types-env@2.10.21

## 3.6.23
### Patch Changes

- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [6f19cde]
  - @prosopo/database@4.0.0
  - @prosopo/types@5.0.0
  - @prosopo/ipinfo@0.3.1
  - @prosopo/keyring@2.9.63
  - @prosopo/types-env@2.10.20

## 3.6.22
### Patch Changes

- Updated dependencies [71a5952]
  - @prosopo/keyring@2.9.62
  - @prosopo/types-env@2.10.19

## 3.6.21
### Patch Changes

- Updated dependencies [69f8dcd]
  - @prosopo/database@3.15.21
  - @prosopo/types-env@2.10.18

## 3.6.20
### Patch Changes

- e14fce6: chore(deps): bump vite to 6.4.3 and mongoose to 8.24.1, and adjust types for the mongoose 8.24 Document/ObjectId changes
- Updated dependencies [103318c]
- Updated dependencies [270a8d8]
- Updated dependencies [e14fce6]
  - @prosopo/types@4.10.0
  - @prosopo/ipinfo@0.3.0
  - @prosopo/common@3.1.48
  - @prosopo/database@3.15.20
  - @prosopo/keyring@2.9.61
  - @prosopo/types-env@2.10.17
  - @prosopo/logger@2.0.4

## 3.6.19
### Patch Changes

  - @prosopo/database@3.15.19
  - @prosopo/types-env@2.10.16

## 3.6.18
### Patch Changes

- Updated dependencies [a0cb39e]
  - @prosopo/types@4.9.12
  - @prosopo/database@3.15.18
  - @prosopo/ipinfo@0.2.40
  - @prosopo/keyring@2.9.60
  - @prosopo/types-env@2.10.15

## 3.6.17
### Patch Changes

- Updated dependencies [b9ca0e7]
- Updated dependencies [fde6896]
  - @prosopo/types@4.9.11
  - @prosopo/common@3.1.47
  - @prosopo/database@3.15.17
  - @prosopo/ipinfo@0.2.39
  - @prosopo/keyring@2.9.59
  - @prosopo/types-env@2.10.14

## 3.6.16
### Patch Changes

- Updated dependencies [a41c1b5]
  - @prosopo/database@3.15.16

## 3.6.15
### Patch Changes

- Updated dependencies [0a4f902]
  - @prosopo/types@4.9.10
  - @prosopo/database@3.15.15
  - @prosopo/ipinfo@0.2.38
  - @prosopo/keyring@2.9.58
  - @prosopo/types-env@2.10.13

## 3.6.14
### Patch Changes

- Updated dependencies [446f53b]
  - @prosopo/database@3.15.14

## 3.6.13
### Patch Changes

- Updated dependencies [2bba03a]
  - @prosopo/database@3.15.13
  - @prosopo/types-env@2.10.12
  - @prosopo/common@3.1.46
  - @prosopo/types@4.9.9
  - @prosopo/keyring@2.9.57
  - @prosopo/ipinfo@0.2.37

## 3.6.12
### Patch Changes

- Updated dependencies [6abff15]
- Updated dependencies [29b5c6a]
  - @prosopo/logger@2.0.3
  - @prosopo/database@3.15.12
  - @prosopo/common@3.1.45
  - @prosopo/ipinfo@0.2.36
  - @prosopo/types-env@2.10.11
  - @prosopo/keyring@2.9.56

## 3.6.11
### Patch Changes

- 550d20a: Keep the provider admin endpoints working while `MAINTENANCE_MODE` is on. Previously the admin/access-rule router was skipped entirely at boot in maintenance mode — `Environment.isReady()` never connected the DB, so `env.getDb()` threw and the DB-backed `Tasks` couldn't be constructed — which meant adding/removing site keys (access rules), detector keys and decision machines all 404'd on a node in maintenance mode.
  
  Now, in maintenance mode `Environment.isReady()` creates the `ProviderDatabase` handle and connects in the **background** (without awaiting), so a slow or unavailable Mongo/Redis socket still can't gate boot, but `env.getDb()` returns a usable handle and the admin endpoints register and function. The captcha request path is unchanged — it still short-circuits to a maintenance "pass" before touching the DB. `blockMiddleware` now has an explicit maintenance-mode skip (it previously relied on `env.getDb()` throwing to no-op) so the blocklist/Redis lookup stays off the captcha hot path.
- Updated dependencies [85e8857]
  - @prosopo/types@4.9.8
  - @prosopo/common@3.1.44
  - @prosopo/database@3.15.11
  - @prosopo/ipinfo@0.2.35
  - @prosopo/keyring@2.9.55
  - @prosopo/types-env@2.10.10
  - @prosopo/logger@2.0.2

## 3.6.10
### Patch Changes

- Updated dependencies [494883f]
- Updated dependencies [8bde5df]
  - @prosopo/database@3.15.10
  - @prosopo/types@4.9.7
  - @prosopo/types-env@2.10.9
  - @prosopo/ipinfo@0.2.34
  - @prosopo/keyring@2.9.54

## 3.6.9
### Patch Changes

- Updated dependencies [b3f351b]
- Updated dependencies [17bc76e]
  - @prosopo/types@4.9.6
  - @prosopo/database@3.15.9
  - @prosopo/ipinfo@0.2.33
  - @prosopo/keyring@2.9.53
  - @prosopo/types-env@2.10.8

## 3.6.8
### Patch Changes

- Updated dependencies [6cb3218]
  - @prosopo/types@4.9.5
  - @prosopo/database@3.15.8
  - @prosopo/ipinfo@0.2.32
  - @prosopo/keyring@2.9.52
  - @prosopo/types-env@2.10.7

## 3.6.7
### Patch Changes

- Updated dependencies [de12b31]
- Updated dependencies [770954b]
  - @prosopo/types@4.9.4
  - @prosopo/database@3.15.7
  - @prosopo/ipinfo@0.2.31
  - @prosopo/keyring@2.9.51
  - @prosopo/types-env@2.10.6

## 3.6.6
### Patch Changes

- Updated dependencies [18d0287]
  - @prosopo/types@4.9.3
  - @prosopo/database@3.15.6
  - @prosopo/ipinfo@0.2.30
  - @prosopo/keyring@2.9.50
  - @prosopo/types-env@2.10.5

## 3.6.5
### Patch Changes

  - @prosopo/database@3.15.5
  - @prosopo/types-env@2.10.4

## 3.6.4
### Patch Changes

- Updated dependencies [7a434e0]
  - @prosopo/types@4.9.2
  - @prosopo/common@3.1.43
  - @prosopo/database@3.15.4
  - @prosopo/ipinfo@0.2.29
  - @prosopo/keyring@2.9.49
  - @prosopo/types-env@2.10.3

## 3.6.3
### Patch Changes

- Updated dependencies [3e0ef08]
- Updated dependencies [8986976]
- Updated dependencies [970bca2]
  - @prosopo/database@3.15.3
  - @prosopo/types@4.9.1
  - @prosopo/common@3.1.42
  - @prosopo/ipinfo@0.2.28
  - @prosopo/keyring@2.9.48
  - @prosopo/types-env@2.10.2
  - @prosopo/logger@2.0.1

## 3.6.2
### Patch Changes

- Updated dependencies [ec363e9]
  - @prosopo/database@3.15.2

## 3.6.1
### Patch Changes

- Updated dependencies [dfb0c53]
- Updated dependencies [7ebb78f]
- Updated dependencies [b9f5eca]
- Updated dependencies [48612cd]
- Updated dependencies [d1fbde3]
- Updated dependencies [9fe3c06]
- Updated dependencies [948d36b]
- Updated dependencies [41e0e11]
- Updated dependencies [11f1e8c]
- Updated dependencies [3c80664]
- Updated dependencies [a26e9d0]
- Updated dependencies [b166037]
- Updated dependencies [1111ff2]
  - @prosopo/common@3.1.41
  - @prosopo/logger@2.0.0
  - @prosopo/util-crypto@13.5.30
  - @prosopo/types-env@2.10.1
  - @prosopo/database@3.15.1
  - @prosopo/types@4.9.0
  - @prosopo/ipinfo@0.2.27
  - @prosopo/keyring@2.9.47

## 3.6.0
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

### Patch Changes

- Updated dependencies [12cd0a6]
- Updated dependencies [12cd0a6]
  - @prosopo/types@4.8.0
  - @prosopo/types-env@2.10.0
  - @prosopo/database@3.15.0
  - @prosopo/ipinfo@0.2.26
  - @prosopo/keyring@2.9.46

## 3.5.20
### Patch Changes

- Updated dependencies [bb98af1]
  - @prosopo/types@4.7.4
  - @prosopo/database@3.14.7
  - @prosopo/ipinfo@0.2.25
  - @prosopo/keyring@2.9.45
  - @prosopo/types-env@2.9.29

## 3.5.19
### Patch Changes

- Updated dependencies [89ab6fc]
- Updated dependencies [0f3750b]
  - @prosopo/types@4.7.3
  - @prosopo/database@3.14.6
  - @prosopo/ipinfo@0.2.24
  - @prosopo/keyring@2.9.44
  - @prosopo/types-env@2.9.28

## 3.5.18
### Patch Changes

- Updated dependencies [edcd450]
- Updated dependencies [5295c4b]
  - @prosopo/database@3.14.5
  - @prosopo/types@4.7.2
  - @prosopo/keyring@2.9.43
  - @prosopo/logger@1.0.4
  - @prosopo/common@3.1.40
  - @prosopo/ipinfo@0.2.23
  - @prosopo/types-env@2.9.27

## 3.5.17
### Patch Changes

- Updated dependencies [46fedf4]
  - @prosopo/types@4.7.1
  - @prosopo/database@3.14.4
  - @prosopo/ipinfo@0.2.22
  - @prosopo/keyring@2.9.42
  - @prosopo/types-env@2.9.26

## 3.5.16
### Patch Changes

- Updated dependencies [3a46191]
- Updated dependencies [dde23e8]
  - @prosopo/ipinfo@0.2.21
  - @prosopo/types@4.7.0
  - @prosopo/database@3.14.3
  - @prosopo/keyring@2.9.41
  - @prosopo/types-env@2.9.25

## 3.5.15
### Patch Changes

- Updated dependencies [4626340]
- Updated dependencies [5f47c42]
  - @prosopo/database@3.14.2
  - @prosopo/types@4.6.1
  - @prosopo/ipinfo@0.2.20
  - @prosopo/keyring@2.9.40
  - @prosopo/types-env@2.9.24

## 3.5.14
### Patch Changes

- Updated dependencies [55b1388]
- Updated dependencies [44eaebf]
  - @prosopo/types@4.6.0
  - @prosopo/database@3.14.1
  - @prosopo/keyring@2.9.39
  - @prosopo/logger@1.0.3
  - @prosopo/common@3.1.39
  - @prosopo/ipinfo@0.2.19
  - @prosopo/types-env@2.9.23

## 3.5.13
### Patch Changes

- Updated dependencies [9b91e85]
- Updated dependencies [c80a05b]
  - @prosopo/database@3.14.0
  - @prosopo/types@4.5.0
  - @prosopo/ipinfo@0.2.18
  - @prosopo/keyring@2.9.38
  - @prosopo/types-env@2.9.22

## 3.5.12
### Patch Changes

  - @prosopo/database@3.13.12
  - @prosopo/types-env@2.9.21

## 3.5.11
### Patch Changes

- Updated dependencies [f69724f]
- Updated dependencies [3973078]
  - @prosopo/types@4.4.1
  - @prosopo/database@3.13.11
  - @prosopo/ipinfo@0.2.17
  - @prosopo/keyring@2.9.37
  - @prosopo/types-env@2.9.20

## 3.5.10
### Patch Changes

- Updated dependencies [bc3813d]
- Updated dependencies [4d05e3f]
  - @prosopo/types@4.4.0
  - @prosopo/database@3.13.10
  - @prosopo/types-env@2.9.19
  - @prosopo/ipinfo@0.2.16
  - @prosopo/keyring@2.9.36

## 3.5.9
### Patch Changes

  - @prosopo/database@3.13.9
  - @prosopo/types-env@2.9.18

## 3.5.8
### Patch Changes

- Updated dependencies [9b18b31]
- Updated dependencies [b03dad1]
  - @prosopo/ipinfo@0.2.15
  - @prosopo/types@4.3.1
  - @prosopo/database@3.13.8
  - @prosopo/keyring@2.9.35
  - @prosopo/types-env@2.9.17

## 3.5.7
### Patch Changes

- Updated dependencies [a1d60db]
- Updated dependencies [2392aaf]
- Updated dependencies [97cf7bd]
- Updated dependencies [6ca1125]
- Updated dependencies [32a591b]
  - @prosopo/types@4.3.0
  - @prosopo/logger@1.0.2
  - @prosopo/common@3.1.38
  - @prosopo/database@3.13.7
  - @prosopo/ipinfo@0.2.14
  - @prosopo/keyring@2.9.34
  - @prosopo/types-env@2.9.16

## 3.5.6
### Patch Changes

- Updated dependencies [6c26669]
- Updated dependencies [f7f9ec5]
  - @prosopo/types@4.2.1
  - @prosopo/database@3.13.6
  - @prosopo/ipinfo@0.2.13
  - @prosopo/keyring@2.9.33
  - @prosopo/types-env@2.9.15

## 3.5.5
### Patch Changes

- 0fd81af: Extract the logger into its own `@prosopo/logger` package, out of `@prosopo/common`. Consumers now import logger symbols from `@prosopo/logger`; `@prosopo/common` no longer re-exports them. Unused `@prosopo/common` dependencies pruned where the only usage was the logger.
- Updated dependencies [0fd81af]
  - @prosopo/common@3.1.37
  - @prosopo/database@3.13.5
  - @prosopo/ipinfo@0.2.12
  - @prosopo/logger@1.0.1
  - @prosopo/types-env@2.9.14
  - @prosopo/keyring@2.9.32

## 3.5.4
### Patch Changes

- Updated dependencies [20cae63]
- Updated dependencies [b2e1a5d]
- Updated dependencies [4d9923e]
  - @prosopo/types@4.2.0
  - @prosopo/database@3.13.4
  - @prosopo/types-env@2.9.13
  - @prosopo/ipinfo@0.2.11
  - @prosopo/keyring@2.9.31

## 3.5.3
### Patch Changes

- Updated dependencies [d351362]
  - @prosopo/types@4.1.4
  - @prosopo/database@3.13.3
  - @prosopo/ipinfo@0.2.10
  - @prosopo/keyring@2.9.30
  - @prosopo/types-env@2.9.12

## 3.5.2
### Patch Changes

- Updated dependencies [e2711ae]
- Updated dependencies [5786629]
  - @prosopo/types@4.1.3
  - @prosopo/database@3.13.2
  - @prosopo/keyring@2.9.29
  - @prosopo/common@3.1.36
  - @prosopo/ipinfo@0.2.9
  - @prosopo/types-env@2.9.11

## 3.5.1
### Patch Changes

  - @prosopo/database@3.13.1
  - @prosopo/keyring@2.9.28
  - @prosopo/types@4.1.2
  - @prosopo/types-env@2.9.10
  - @prosopo/ipinfo@0.2.8

## 3.5.0
### Minor Changes

- 91958da: Puzzle captcha + maintenance mode hardening, plus a refactor of the
  frictionless handler into focused modules.
  
  - **Puzzle captcha now records checkbox-click coordinates like POW.** Adds an
    optional `salt` field to `SubmitPuzzleCaptchaSolutionBody`; the puzzle
    widget hashes the click coords into the salt and the server decodes them
    into the puzzle record's `coords` field on submit. New `start(x, y)`
    parameters on `procaptcha-puzzle` Manager + widget.
  - **Fix puzzle "No session found" caused by stale Redis dedup.** The
    `/frictionless` dedup path is now Mongo-authoritative — Redis is no
    longer consulted as a session source. A concurrent `/captcha/{type}`
    invalidation could previously race a fire-and-forget Redis repopulation
    in the `/frictionless` dedup branch, leaving Redis pointing at a
    Mongo-deleted session for the full 1-hour TTL. Stale pointers are now
    evicted lazily.
  - **Maintenance mode operates without MongoDB.** `/frictionless` and
    `/captcha/{pow,puzzle}` short-circuit to dummy responses before any DB
    call, and `Environment.isReady()` tolerates a Mongo connect failure when
    `MAINTENANCE_MODE=true` so the provider can start with Mongo down.
  - **Refactor `getFrictionlessCaptchaChallenge.ts` into focused modules** under
    `getFrictionlessCaptchaChallenge/` (handler, sessionDedup, shortCircuit,
    accessPolicy, decisionMachine, decryptSimdReadings, constants). Original
    import path preserved via a re-export shim.
  - **Move `RedisWriteQueue` from `@prosopo/provider` to `@prosopo/database`**
    (where the Redis connection itself lives), and clear residual Redis
    session keys at provider startup via `Environment.cleanup()` so a
    previously-crashed run can't leak stale dedup pointers.
  - Adds puzzle-type branch to access-policy handling in `/frictionless`.

### Patch Changes

- Updated dependencies [91958da]
  - @prosopo/database@3.13.0
  - @prosopo/types@4.1.1
  - @prosopo/common@3.1.35
  - @prosopo/ipinfo@0.2.7
  - @prosopo/keyring@2.9.27
  - @prosopo/types-env@2.9.9

## 3.4.9
### Patch Changes

- Updated dependencies [6a741ce]
  - @prosopo/types@4.1.0
  - @prosopo/database@3.12.1
  - @prosopo/ipinfo@0.2.6
  - @prosopo/keyring@2.9.26
  - @prosopo/types-env@2.9.8

## 3.4.8
### Patch Changes

- Updated dependencies [f9ea09d]
- Updated dependencies [3c0be68]
- Updated dependencies [f9ea09d]
- Updated dependencies [d865319]
- Updated dependencies [753304b]
- Updated dependencies [8bb7286]
- Updated dependencies [f9ea09d]
- Updated dependencies [4aae4e6]
- Updated dependencies [4993813]
  - @prosopo/database@3.12.0
  - @prosopo/types@4.0.0
  - @prosopo/keyring@2.9.25
  - @prosopo/common@3.1.34
  - @prosopo/ipinfo@0.2.5
  - @prosopo/types-env@2.9.7

## 3.4.7
### Patch Changes

- Updated dependencies [819ed95]
- Updated dependencies [33a6c57]
  - @prosopo/types@3.16.1
  - @prosopo/database@3.11.0
  - @prosopo/types-env@2.9.6
  - @prosopo/ipinfo@0.2.4
  - @prosopo/keyring@2.9.24

## 3.4.6
### Patch Changes

  - @prosopo/database@3.10.2
  - @prosopo/types-env@2.9.5

## 3.4.5
### Patch Changes

- Updated dependencies [942701b]
  - @prosopo/database@3.10.1

## 3.4.4
### Patch Changes

- Updated dependencies [74092d0]
  - @prosopo/database@3.10.0
  - @prosopo/types-env@2.9.4

## 3.4.3
### Patch Changes

- Updated dependencies [f6a4402]
- Updated dependencies [99dfb44]
  - @prosopo/database@3.9.18
  - @prosopo/types@3.16.0
  - @prosopo/types-env@2.9.3
  - @prosopo/ipinfo@0.2.3
  - @prosopo/keyring@2.9.23

## 3.4.2
### Patch Changes

- Updated dependencies [3e54c0a]
  - @prosopo/types@3.15.0
  - @prosopo/database@3.9.17
  - @prosopo/ipinfo@0.2.2
  - @prosopo/keyring@2.9.22
  - @prosopo/types-env@2.9.2

## 3.4.1
### Patch Changes

- Updated dependencies [946a8ba]
- Updated dependencies [5614814]
  - @prosopo/types@3.14.1
  - @prosopo/database@3.9.16
  - @prosopo/types-env@2.9.1
  - @prosopo/common@3.1.33
  - @prosopo/ipinfo@0.2.1
  - @prosopo/keyring@2.9.21

## 3.4.0
### Minor Changes

- 42650db: Add better spam rules and move ipinfo service to local instead of external

### Patch Changes

- Updated dependencies [fc514dd]
- Updated dependencies [42650db]
  - @prosopo/ipinfo@0.2.0
  - @prosopo/types@3.14.0
  - @prosopo/types-env@2.9.0
  - @prosopo/database@3.9.15
  - @prosopo/common@3.1.32
  - @prosopo/keyring@2.9.20

## 3.3.15
### Patch Changes

- Updated dependencies [4a9c518]
  - @prosopo/common@3.1.31
  - @prosopo/database@3.9.14
  - @prosopo/keyring@2.9.19
  - @prosopo/types-env@2.8.15

## 3.3.14
### Patch Changes

  - @prosopo/database@3.9.13
  - @prosopo/keyring@2.9.18
  - @prosopo/types@3.13.3
  - @prosopo/types-env@2.8.14

## 3.3.13
### Patch Changes

  - @prosopo/database@3.9.12
  - @prosopo/keyring@2.9.17
  - @prosopo/types@3.13.2
  - @prosopo/types-env@2.8.13

## 3.3.12
### Patch Changes

  - @prosopo/database@3.9.11
  - @prosopo/keyring@2.9.16
  - @prosopo/types@3.13.1
  - @prosopo/types-env@2.8.12

## 3.3.11
### Patch Changes

- Updated dependencies [e6d9553]
  - @prosopo/types@3.13.0
  - @prosopo/database@3.9.10
  - @prosopo/keyring@2.9.15
  - @prosopo/types-env@2.8.11

## 3.3.10
### Patch Changes

- Updated dependencies [d5082a9]
- Updated dependencies [e1ea65f]
- Updated dependencies [c316257]
  - @prosopo/types@3.12.3
  - @prosopo/database@3.9.9
  - @prosopo/keyring@2.9.14
  - @prosopo/types-env@2.8.10

## 3.3.9
### Patch Changes

- Updated dependencies [adb89a6]
  - @prosopo/database@3.9.8
  - @prosopo/types@3.12.2
  - @prosopo/types-env@2.8.9
  - @prosopo/common@3.1.30
  - @prosopo/keyring@2.9.13

## 3.3.8
### Patch Changes

- Updated dependencies [c5ee492]
- Updated dependencies [a90eb54]
  - @prosopo/common@3.1.29
  - @prosopo/types@3.12.1
  - @prosopo/database@3.9.7
  - @prosopo/keyring@2.9.12
  - @prosopo/types-env@2.8.8

## 3.3.7
### Patch Changes

- Updated dependencies [676c5f2]
- Updated dependencies [feaca02]
  - @prosopo/keyring@2.9.11
  - @prosopo/types@3.12.0
  - @prosopo/types-env@2.8.7
  - @prosopo/database@3.9.6

## 3.3.6
### Patch Changes

- Updated dependencies [8148587]
  - @prosopo/types@3.11.1
  - @prosopo/database@3.9.5
  - @prosopo/types-env@2.8.6
  - @prosopo/keyring@2.9.10

## 3.3.5
### Patch Changes

  - @prosopo/database@3.9.4
  - @prosopo/types-env@2.8.5

## 3.3.4
### Patch Changes

- Updated dependencies [7f6ffc5]
  - @prosopo/types@3.11.0
  - @prosopo/database@3.9.3
  - @prosopo/keyring@2.9.9
  - @prosopo/types-env@2.8.4

## 3.3.3
### Patch Changes

- Updated dependencies [93fa086]
  - @prosopo/database@3.9.2
  - @prosopo/types@3.10.2
  - @prosopo/types-env@2.8.3
  - @prosopo/keyring@2.9.8

## 3.3.2
### Patch Changes

- Updated dependencies [cde7550]
  - @prosopo/types@3.10.1
  - @prosopo/database@3.9.1
  - @prosopo/types-env@2.8.2
  - @prosopo/keyring@2.9.7

## 3.3.1
### Patch Changes

- Updated dependencies [ad6d622]
- Updated dependencies [ced9f41]
- Updated dependencies [fa95c5f]
  - @prosopo/database@3.9.0
  - @prosopo/types@3.10.0
  - @prosopo/types-env@2.8.1
  - @prosopo/keyring@2.9.6

## 3.3.0
### Minor Changes

- ff58a70: Load the geolocation service at startup only

### Patch Changes

- Updated dependencies [ff58a70]
- Updated dependencies [d329e63]
  - @prosopo/types-env@2.8.0
  - @prosopo/types@3.9.0
  - @prosopo/database@3.8.0
  - @prosopo/keyring@2.9.5

## 3.2.42
### Patch Changes

- Updated dependencies [3feeea4]
  - @prosopo/database@3.7.0
  - @prosopo/types-env@2.7.66

## 3.2.41
### Patch Changes

- Updated dependencies [d2431cd]
  - @prosopo/types@3.8.4
  - @prosopo/database@3.6.12
  - @prosopo/types-env@2.7.65
  - @prosopo/keyring@2.9.4

## 3.2.40
### Patch Changes

  - @prosopo/database@3.6.11
  - @prosopo/types-env@2.7.64

## 3.2.39
### Patch Changes

- Updated dependencies [bd6995b]
  - @prosopo/types@3.8.3
  - @prosopo/database@3.6.10
  - @prosopo/keyring@2.9.3
  - @prosopo/types-env@2.7.63

## 3.2.38
### Patch Changes

- Updated dependencies [9633e58]
  - @prosopo/types@3.8.2
  - @prosopo/database@3.6.9
  - @prosopo/types-env@2.7.62
  - @prosopo/keyring@2.9.2

## 3.2.37
### Patch Changes

- Updated dependencies [f52a5c1]
  - @prosopo/database@3.6.8
  - @prosopo/types@3.8.1
  - @prosopo/types-env@2.7.61
  - @prosopo/keyring@2.9.1

## 3.2.36
### Patch Changes

  - @prosopo/database@3.6.7
  - @prosopo/types-env@2.7.60

## 3.2.35
### Patch Changes

- 0a38892: feat/cross-os-testing
- a8faa9a: bump license year
- 3acc333: Release 3.3.0
- Updated dependencies [3acc333]
- Updated dependencies [3acc333]
- Updated dependencies [0a38892]
- Updated dependencies [1ee3d80]
- Updated dependencies [a8faa9a]
- Updated dependencies [7543d17]
- Updated dependencies [3acc333]
  - @prosopo/database@3.6.6
  - @prosopo/util-crypto@13.5.29
  - @prosopo/keyring@2.9.0
  - @prosopo/types@3.8.0
  - @prosopo/types-env@2.7.59
  - @prosopo/common@3.1.28

## 3.2.34
### Patch Changes

  - @prosopo/database@3.6.5
  - @prosopo/types-env@2.7.58

## 3.2.33
### Patch Changes

  - @prosopo/database@3.6.4
  - @prosopo/types-env@2.7.57

## 3.2.32
### Patch Changes

- Updated dependencies [9ab5f11]
  - @prosopo/database@3.6.3

## 3.2.31
### Patch Changes

- Updated dependencies [141e462]
  - @prosopo/types@3.7.2
  - @prosopo/database@3.6.2
  - @prosopo/keyring@2.8.43
  - @prosopo/types-env@2.7.56

## 3.2.30
### Patch Changes

- Updated dependencies [345b25b]
  - @prosopo/database@3.6.1
  - @prosopo/types@3.7.1
  - @prosopo/types-env@2.7.55
  - @prosopo/keyring@2.8.42

## 3.2.29
### Patch Changes

- Updated dependencies [ce70a2b]
- Updated dependencies [c2b940f]
- Updated dependencies [f6b5094]
  - @prosopo/types@3.7.0
  - @prosopo/database@3.6.0
  - @prosopo/common@3.1.27
  - @prosopo/keyring@2.8.41
  - @prosopo/types-env@2.7.54

## 3.2.28
### Patch Changes

- 7d5eb3f: bump
- Updated dependencies [7d5eb3f]
  - @prosopo/common@3.1.26
  - @prosopo/database@3.5.6
  - @prosopo/keyring@2.8.40
  - @prosopo/types@3.6.4
  - @prosopo/types-env@2.7.53
  - @prosopo/util-crypto@13.5.28

## 3.2.27
### Patch Changes

- 93d92a7: little bump for publish all
- Updated dependencies [93d92a7]
  - @prosopo/common@3.1.25
  - @prosopo/database@3.5.5
  - @prosopo/keyring@2.8.39
  - @prosopo/types@3.6.3
  - @prosopo/types-env@2.7.52
  - @prosopo/util-crypto@13.5.27

## 3.2.26
### Patch Changes

- 8ee8434: bump node engines to 24 and npm version to 11
- cfee479: make @prosopo/config a dev dep
- Updated dependencies [8ee8434]
- Updated dependencies [cfee479]
  - @prosopo/util-crypto@13.5.26
  - @prosopo/types-env@2.7.51
  - @prosopo/database@3.5.4
  - @prosopo/keyring@2.8.38
  - @prosopo/common@3.1.24
  - @prosopo/types@3.6.2

## 3.2.25
### Patch Changes

- e926831: mega mini bump for all to trigger publish all
- Updated dependencies [e926831]
  - @prosopo/config@3.1.23
  - @prosopo/common@3.1.23
  - @prosopo/database@3.5.3
  - @prosopo/keyring@2.8.37
  - @prosopo/types@3.6.1
  - @prosopo/types-env@2.7.50
  - @prosopo/util-crypto@13.5.25

## 3.2.24
### Patch Changes

  - @prosopo/database@3.5.2
  - @prosopo/types-env@2.7.49

## 3.2.23
### Patch Changes

  - @prosopo/database@3.5.1
  - @prosopo/types-env@2.7.48

## 3.2.22
### Patch Changes

- 8ce9205: Change engine requirements
- b6e98b2: Run npm audit
- Updated dependencies [15ae7cf]
- Updated dependencies [bb5f41c]
- Updated dependencies [55a64c6]
- Updated dependencies [8ce9205]
- Updated dependencies [df79c03]
- Updated dependencies [b6e98b2]
- Updated dependencies [55a64c6]
  - @prosopo/types@3.6.0
  - @prosopo/database@3.5.0
  - @prosopo/util-crypto@13.5.24
  - @prosopo/types-env@2.7.47
  - @prosopo/keyring@2.8.36
  - @prosopo/common@3.1.22
  - @prosopo/config@3.1.22

## 3.2.21
### Patch Changes

- Updated dependencies [8f1773a]
  - @prosopo/types@3.5.11
  - @prosopo/database@3.4.13
  - @prosopo/keyring@2.8.35
  - @prosopo/types-env@2.7.46

## 3.2.20
### Patch Changes

- Updated dependencies [cb8ab85]
  - @prosopo/types@3.5.10
  - @prosopo/database@3.4.12
  - @prosopo/types-env@2.7.45
  - @prosopo/keyring@2.8.34

## 3.2.19
### Patch Changes

- Updated dependencies [43907e8]
- Updated dependencies [b4639ec]
- Updated dependencies [7101036]
  - @prosopo/types@3.5.9
  - @prosopo/database@3.4.11
  - @prosopo/types-env@2.7.44
  - @prosopo/keyring@2.8.33

## 3.2.18
### Patch Changes

- Updated dependencies [e5c259d]
  - @prosopo/types@3.5.8
  - @prosopo/database@3.4.10
  - @prosopo/types-env@2.7.43
  - @prosopo/keyring@2.8.32

## 3.2.17
### Patch Changes

- Updated dependencies [c9d8fdf]
- Updated dependencies [b8185a4]
  - @prosopo/common@3.1.21
  - @prosopo/database@3.4.9
  - @prosopo/config@3.1.21
  - @prosopo/keyring@2.8.31
  - @prosopo/types-env@2.7.42
  - @prosopo/types@3.5.7
  - @prosopo/util-crypto@13.5.23

## 3.2.16
### Patch Changes

- Updated dependencies [5d11a81]
  - @prosopo/types@3.5.6
  - @prosopo/database@3.4.8
  - @prosopo/keyring@2.8.30
  - @prosopo/types-env@2.7.41

## 3.2.15
### Patch Changes

- Updated dependencies [494c5a8]
  - @prosopo/types@3.5.5
  - @prosopo/database@3.4.7
  - @prosopo/types-env@2.7.40
  - @prosopo/keyring@2.8.29

## 3.2.14
### Patch Changes

- Updated dependencies [08ff50f]
  - @prosopo/types@3.5.4
  - @prosopo/database@3.4.6
  - @prosopo/types-env@2.7.39
  - @prosopo/keyring@2.8.28

## 3.2.13
### Patch Changes

- Updated dependencies [1e3a838]
  - @prosopo/config@3.1.20
  - @prosopo/common@3.1.20
  - @prosopo/database@3.4.5
  - @prosopo/keyring@2.8.27
  - @prosopo/types@3.5.3
  - @prosopo/types-env@2.7.38
  - @prosopo/util-crypto@13.5.22

## 3.2.12
### Patch Changes

- 5659b24: Release 3.4.4
- Updated dependencies [f912439]
- Updated dependencies [5659b24]
  - @prosopo/common@3.1.19
  - @prosopo/util-crypto@13.5.21
  - @prosopo/types-env@2.7.37
  - @prosopo/database@3.4.4
  - @prosopo/keyring@2.8.26
  - @prosopo/types@3.5.2
  - @prosopo/config@3.1.19

## 3.2.11
### Patch Changes

- 50c4120: Release 3.4.3
- Updated dependencies [52cd544]
- Updated dependencies [c72ecbd]
- Updated dependencies [b117ba3]
- Updated dependencies [50c4120]
  - @prosopo/types@3.5.1
  - @prosopo/database@3.4.3
  - @prosopo/util-crypto@13.5.20
  - @prosopo/types-env@2.7.36
  - @prosopo/keyring@2.8.25
  - @prosopo/common@3.1.18
  - @prosopo/config@3.1.18

## 3.2.10
### Patch Changes

- 618703f: Release 3.4.2
- Updated dependencies [618703f]
- Updated dependencies [e20ad6b]
  - @prosopo/util-crypto@13.5.19
  - @prosopo/types-env@2.7.35
  - @prosopo/database@3.4.2
  - @prosopo/keyring@2.8.24
  - @prosopo/common@3.1.17
  - @prosopo/types@3.5.0
  - @prosopo/config@3.1.17

## 3.2.9
### Patch Changes

- 11303d9: Release 3.4.0
- 18cb28b: Release 3.4.1
- Updated dependencies [11303d9]
- Updated dependencies [11303d9]
- Updated dependencies [18cb28b]
- Updated dependencies [11303d9]
  - @prosopo/database@3.4.1
  - @prosopo/util-crypto@13.5.18
  - @prosopo/types-env@2.7.34
  - @prosopo/keyring@2.8.23
  - @prosopo/common@3.1.16
  - @prosopo/types@3.4.1
  - @prosopo/config@3.1.16

## 3.2.8
### Patch Changes

- f3f7aec: Release 3.4.0
- Updated dependencies [f3f7aec]
- Updated dependencies [6768f14]
  - @prosopo/util-crypto@13.5.17
  - @prosopo/types-env@2.7.33
  - @prosopo/database@3.4.0
  - @prosopo/keyring@2.8.22
  - @prosopo/common@3.1.15
  - @prosopo/types@3.4.0
  - @prosopo/config@3.1.15

## 3.2.7
### Patch Changes

- Release 3.3.1
- 0824221: Release 3.2.4
- Updated dependencies [97edf3f]
- Updated dependencies
- Updated dependencies [0824221]
  - @prosopo/types@3.3.0
  - @prosopo/util-crypto@13.5.16
  - @prosopo/types-env@2.7.32
  - @prosopo/database@3.3.2
  - @prosopo/keyring@2.8.21
  - @prosopo/common@3.1.14
  - @prosopo/config@3.1.14

## 3.2.6
### Patch Changes

- 008d112: Release 3.3.0
- Updated dependencies [5137f01]
- Updated dependencies [509be28]
- Updated dependencies [008d112]
  - @prosopo/database@3.3.1
  - @prosopo/types@3.2.1
  - @prosopo/util-crypto@13.5.15
  - @prosopo/types-env@2.7.31
  - @prosopo/keyring@2.8.20
  - @prosopo/common@3.1.13
  - @prosopo/config@3.1.13

## 3.2.5
### Patch Changes

- 0824221: Release 3.2.4
- Updated dependencies [cf48565]
- Updated dependencies [0824221]
- Updated dependencies [260de39]
  - @prosopo/database@3.3.0
  - @prosopo/types@3.2.0
  - @prosopo/util-crypto@13.5.14
  - @prosopo/types-env@2.7.30
  - @prosopo/keyring@2.8.19
  - @prosopo/common@3.1.12
  - @prosopo/config@3.1.12

## 3.2.4
### Patch Changes

- 1a23649: Release 3.2.3
- Updated dependencies [0d1a33e]
- Updated dependencies [0d1a33e]
- Updated dependencies [1a23649]
  - @prosopo/types@3.1.4
  - @prosopo/util-crypto@13.5.13
  - @prosopo/types-env@2.7.29
  - @prosopo/database@3.2.4
  - @prosopo/keyring@2.8.18
  - @prosopo/common@3.1.11
  - @prosopo/config@3.1.11

## 3.2.3
### Patch Changes

- 657a827: Release 3.2.2
- Updated dependencies [657a827]
  - @prosopo/util-crypto@13.5.12
  - @prosopo/types-env@2.7.28
  - @prosopo/database@3.2.3
  - @prosopo/keyring@2.8.17
  - @prosopo/common@3.1.10
  - @prosopo/types@3.1.3
  - @prosopo/config@3.1.10

## 3.2.2
### Patch Changes

- 4440947: fix type-only tsc compilation
- 7bdaca6: Release 3.2.1
- Updated dependencies [4440947]
- Updated dependencies [7bdaca6]
- Updated dependencies [809b984]
- Updated dependencies [1249ce0]
- Updated dependencies [809b984]
  - @prosopo/util-crypto@13.5.11
  - @prosopo/types-env@2.7.27
  - @prosopo/database@3.2.2
  - @prosopo/keyring@2.8.16
  - @prosopo/common@3.1.9
  - @prosopo/types@3.1.2
  - @prosopo/config@3.1.9

## 3.2.1
### Patch Changes

- 6fe8570: Release 3.2.0
- Updated dependencies [1f980c4]
- Updated dependencies [6fe8570]
  - @prosopo/types@3.1.1
  - @prosopo/util-crypto@13.5.10
  - @prosopo/types-env@2.7.26
  - @prosopo/database@3.2.1
  - @prosopo/keyring@2.8.15
  - @prosopo/common@3.1.8
  - @prosopo/config@3.1.8

## 3.2.0
### Minor Changes

- 8bdc7f0: Using detector to select provider

### Patch Changes

- f304be9: Release 3.1.13
- Updated dependencies [f304be9]
- Updated dependencies [8bdc7f0]
  - @prosopo/util-crypto@13.5.9
  - @prosopo/types-env@2.7.25
  - @prosopo/database@3.2.0
  - @prosopo/keyring@2.8.14
  - @prosopo/common@3.1.7
  - @prosopo/types@3.1.0
  - @prosopo/config@3.1.7

## 3.1.11
### Patch Changes

- a07db04: Release 3.1.12
- Updated dependencies [9b92339]
- Updated dependencies [9eed772]
- Updated dependencies [a07db04]
  - @prosopo/database@3.1.0
  - @prosopo/config@3.1.6
  - @prosopo/types-env@2.7.24
  - @prosopo/common@3.1.6
  - @prosopo/keyring@2.8.13
  - @prosopo/types@3.0.10
  - @prosopo/util-crypto@13.5.8

## 3.1.10
### Patch Changes

- Updated dependencies [e64160c]
  - @prosopo/database@3.0.19
  - @prosopo/types-env@2.7.23

## 3.1.9
### Patch Changes

- 6960643: lint detect missing and unneccessary imports
- Updated dependencies [6960643]
  - @prosopo/util-crypto@13.5.7
  - @prosopo/types-env@2.7.22
  - @prosopo/database@3.0.18
  - @prosopo/keyring@2.8.12
  - @prosopo/common@3.1.5
  - @prosopo/types@3.0.9

## 3.1.8
### Patch Changes

- Updated dependencies [30e7d4d]
  - @prosopo/config@3.1.5
  - @prosopo/common@3.1.4
  - @prosopo/database@3.0.17
  - @prosopo/types@3.0.8
  - @prosopo/types-database@3.0.17
  - @prosopo/types-env@2.7.21
  - @prosopo/util@3.0.7

## 3.1.7
### Patch Changes

- 1f3a02f: Release 3.1.8
- Updated dependencies [1f3a02f]
  - @prosopo/types-database@3.0.16
  - @prosopo/types-env@2.7.20
  - @prosopo/database@3.0.16

## 3.1.6
### Patch Changes

  - @prosopo/database@3.0.15
  - @prosopo/types-database@3.0.15
  - @prosopo/types-env@2.7.19

## 3.1.5
### Patch Changes

- Updated dependencies [44ffda2]
- Updated dependencies [a49b538]
  - @prosopo/config@3.1.4
  - @prosopo/common@3.1.3
  - @prosopo/database@3.0.14
  - @prosopo/types@3.0.7
  - @prosopo/types-database@3.0.14
  - @prosopo/types-env@2.7.18
  - @prosopo/util@3.0.6

## 3.1.4
### Patch Changes

- 828066d: remove empty test npm scripts, add missing npm test scripts
- df4e030: Revising UAP rule getters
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
  - @prosopo/types-database@3.0.13
  - @prosopo/types-env@2.7.17
  - @prosopo/database@3.0.13
  - @prosopo/common@3.1.2
  - @prosopo/types@3.0.6
  - @prosopo/config@3.1.3
  - @prosopo/util@3.0.5

## 3.1.3
### Patch Changes

- eb71691: configure typecheck before bundle for vue packages
- eb71691: make typecheck script always recompile
- Updated dependencies [eb71691]
- Updated dependencies [eb71691]
  - @prosopo/types-database@3.0.12
  - @prosopo/types-env@2.7.16
  - @prosopo/database@3.0.12
  - @prosopo/common@3.1.1
  - @prosopo/types@3.0.5
  - @prosopo/util@3.0.4
  - @prosopo/config@3.1.2

## 3.1.2
### Patch Changes

- Updated dependencies [625fef8]
  - @prosopo/types-database@3.0.11
  - @prosopo/database@3.0.11
  - @prosopo/types-env@2.7.15

## 3.1.1
### Patch Changes

- 3573f0b: fix npm scripts bundle command
- 3573f0b: build using vite, typecheck using tsc
- efd8102: Add tests for unwrap error helper
- 3573f0b: standardise all vite based npm scripts for bundling
- Updated dependencies [52dbf21]
- Updated dependencies [93d5e50]
- Updated dependencies [3573f0b]
- Updated dependencies [3573f0b]
- Updated dependencies [efd8102]
- Updated dependencies [93d5e50]
- Updated dependencies [63519d7]
- Updated dependencies [f29fc7e]
- Updated dependencies [3573f0b]
- Updated dependencies [2d0dd8a]
  - @prosopo/util@3.0.3
  - @prosopo/types-env@2.7.14
  - @prosopo/types@3.0.4
  - @prosopo/types-database@3.0.10
  - @prosopo/database@3.0.10
  - @prosopo/common@3.1.0
  - @prosopo/config@3.1.1

## 3.1.0
### Minor Changes

- b7c3258: Add tests for UAPs

### Patch Changes

  - @prosopo/database@3.0.9
  - @prosopo/types-database@3.0.9
  - @prosopo/types-env@2.7.13

## 3.0.8
### Patch Changes

  - @prosopo/database@3.0.8
  - @prosopo/types-database@3.0.8
  - @prosopo/types-env@2.7.12

## 3.0.7
### Patch Changes

  - @prosopo/database@3.0.7
  - @prosopo/types-database@3.0.7
  - @prosopo/types-env@2.7.11

## 3.0.6
### Patch Changes

- Updated dependencies [b0d7207]
  - @prosopo/types-database@3.0.6
  - @prosopo/database@3.0.6
  - @prosopo/types@3.0.3
  - @prosopo/types-env@2.7.10

## 3.0.5
### Patch Changes

  - @prosopo/database@3.0.5
  - @prosopo/types-database@3.0.5
  - @prosopo/types-env@2.7.9
  - @prosopo/util@3.0.2

## 3.0.4
### Patch Changes

  - @prosopo/database@3.0.4
  - @prosopo/types-database@3.0.4
  - @prosopo/types-env@2.7.8
  - @prosopo/util@3.0.1

## 3.0.3
### Patch Changes

- Updated dependencies [f682f0c]
  - @prosopo/types-database@3.0.3
  - @prosopo/database@3.0.3
  - @prosopo/types@3.0.2
  - @prosopo/types-env@2.7.7
  - @prosopo/common@3.0.2

## 3.0.2
### Patch Changes

  - @prosopo/common@3.0.1
  - @prosopo/types@3.0.1
  - @prosopo/database@3.0.2
  - @prosopo/types-database@3.0.2
  - @prosopo/types-env@2.7.6

## 3.0.1
### Patch Changes

- Updated dependencies [913f2a6]
  - @prosopo/types-database@3.0.1
  - @prosopo/database@3.0.1
  - @prosopo/types-env@2.7.5

## 3.0.0
### Major Changes

- 64b5bcd: Access Controls

### Patch Changes

- Updated dependencies [64b5bcd]
  - @prosopo/types-database@3.0.0
  - @prosopo/database@3.0.0
  - @prosopo/common@3.0.0
  - @prosopo/types@3.0.0
  - @prosopo/util@3.0.0
  - @prosopo/types-env@2.7.4

## 2.7.3
### Patch Changes

- Updated dependencies [aee3efe]
  - @prosopo/types@2.10.0
  - @prosopo/database@2.6.9
  - @prosopo/types-database@2.7.6
  - @prosopo/types-env@2.7.3

## 2.7.2
### Patch Changes

- 86c22b8: structured logging
- Updated dependencies [86c22b8]
  - @prosopo/types-database@2.7.5
  - @prosopo/types-env@2.7.2
  - @prosopo/database@2.6.8
  - @prosopo/common@2.7.2
  - @prosopo/types@2.9.1
  - @prosopo/util@2.6.1

## 2.7.1
### Patch Changes

- Updated dependencies [30bb383]
  - @prosopo/types@2.9.0
  - @prosopo/common@2.7.1
  - @prosopo/database@2.6.7
  - @prosopo/types-database@2.7.4
  - @prosopo/types-env@2.7.1

## 2.7.0
### Minor Changes

- 8f0644a: Taking required functions from polkadot/keyring and polkadot/util-crypto in-house and removing WASM dependencies. Adding @scure JS-based sr25519 function instead.

### Patch Changes

- Updated dependencies [8f0644a]
  - @prosopo/types-env@2.7.0
  - @prosopo/common@2.7.0
  - @prosopo/types@2.8.0
  - @prosopo/database@2.6.6
  - @prosopo/types-database@2.7.3

## 2.6.5

### Patch Changes

- Updated dependencies [04cc7ee]
  - @prosopo/common@2.6.1
  - @prosopo/database@2.6.5
  - @prosopo/types@2.7.1
  - @prosopo/types-database@2.7.2
  - @prosopo/types-env@2.6.5

## 2.6.4

### Patch Changes

- Updated dependencies [6e1aef6]
  - @prosopo/types@2.7.0
  - @prosopo/database@2.6.4
  - @prosopo/types-database@2.7.1
  - @prosopo/types-env@2.6.4

## 2.6.3

### Patch Changes

- Updated dependencies [cf59998]
  - @prosopo/types-database@2.7.0
  - @prosopo/database@2.6.3
  - @prosopo/types-env@2.6.3

## 2.6.2

### Patch Changes

- Updated dependencies [6ff193a]
  - @prosopo/types@2.6.2
  - @prosopo/database@2.6.2
  - @prosopo/types-database@2.6.2
  - @prosopo/types-env@2.6.2

## 2.6.1

### Patch Changes

- Updated dependencies [52feffc]
  - @prosopo/types-database@2.6.1
  - @prosopo/database@2.6.1
  - @prosopo/types@2.6.1
  - @prosopo/types-env@2.6.1

## 2.6.0

### Minor Changes

- a0bfc8a: bump all pkg versions since independent versioning applied

### Patch Changes

- Updated dependencies [a0bfc8a]
  - @prosopo/common@2.6.0
  - @prosopo/database@2.6.0
  - @prosopo/types@2.6.0
  - @prosopo/types-database@2.6.0
  - @prosopo/types-env@2.6.0
  - @prosopo/util@2.6.0
