# @prosopo/types-env

## 2.12.32
### Patch Changes

- Updated dependencies [7b8e109]
- Updated dependencies [355efd3]
- Updated dependencies [070a7ed]
  - @prosopo/types@5.42.5
  - @prosopo/types-database@5.26.8
  - @prosopo/keyring@2.10.53
  - @prosopo/logger@2.1.17

## 2.12.31
### Patch Changes

- 3a23616: A provider can now serve image challenges from several datasets. `PROSOPO_IMAGE_DATASET_IDS` lists them, comma separated, and each challenge is drawn from one picked at random. A listed dataset this provider has not loaded is left out. With nothing listed, the provider serves its default dataset as before. A dataset named by the site key or the request still wins.
  
  A provider can also add ungraded rounds to an image challenge. `PROSOPO_IMAGE_UNSOLVED_COUNT` sets how many, and `PROSOPO_UNLABELLED_DATASET_ID` names the dataset of unsolved captchas they come from. They are added on top of the site's graded rounds. Only the graded rounds decide pass or fail, and the user's answers to every round are stored as before. Before this, a challenge with an unsolved round could not be submitted, because the provider looked for a solution to it. If no unsolved captchas are available, the challenge is now served with its graded rounds only, instead of failing.
  
  `provider_set_data_set` now loads a dataset whose captchas are all unsolved, so the unlabelled dataset can be loaded like any other. A dataset with some solved captchas still needs as many as the provider is configured to serve.
- Updated dependencies [8656ae9]
- Updated dependencies [37ff30a]
  - @prosopo/types@5.42.4
  - @prosopo/types-database@5.26.7
  - @prosopo/keyring@2.10.52

## 2.12.30
### Patch Changes

- Updated dependencies [aef11df]
- Updated dependencies [a0a331a]
  - @prosopo/types@5.42.3
  - @prosopo/types-database@5.26.6
  - @prosopo/keyring@2.10.51

## 2.12.29
### Patch Changes

- Updated dependencies [0d40796]
  - @prosopo/types@5.42.2
  - @prosopo/types-database@5.26.5
  - @prosopo/keyring@2.10.50

## 2.12.28
### Patch Changes

- Updated dependencies [de615ad]
- Updated dependencies [4d89269]
  - @prosopo/types@5.42.1
  - @prosopo/keyring@2.10.49
  - @prosopo/types-database@5.26.4

## 2.12.27
### Patch Changes

- Updated dependencies [abda5b1]
  - @prosopo/types@5.42.0
  - @prosopo/keyring@2.10.48
  - @prosopo/types-database@5.26.3

## 2.12.26
### Patch Changes

- Updated dependencies [81c3d08]
  - @prosopo/types@5.41.0
  - @prosopo/keyring@2.10.47
  - @prosopo/types-database@5.26.2

## 2.12.25
### Patch Changes

- Updated dependencies [7737f83]
  - @prosopo/types@5.40.0
  - @prosopo/keyring@2.10.46
  - @prosopo/types-database@5.26.1

## 2.12.24
### Patch Changes

- Updated dependencies [262ec41]
- Updated dependencies [a7b2c42]
- Updated dependencies [f5d1c3d]
- Updated dependencies [9aca715]
  - @prosopo/types-database@5.26.0
  - @prosopo/types@5.39.0
  - @prosopo/keyring@2.10.45

## 2.12.23
### Patch Changes

- Updated dependencies [cd7675f]
- Updated dependencies [dab9014]
- Updated dependencies [0d590bc]
- Updated dependencies [555198b]
- Updated dependencies [7c8754d]
  - @prosopo/types@5.38.0
  - @prosopo/types-database@5.25.0
  - @prosopo/keyring@2.10.44

## 2.12.22
### Patch Changes

- Updated dependencies [26150e5]
- Updated dependencies [256d73d]
- Updated dependencies [4e10911]
  - @prosopo/types@5.37.0
  - @prosopo/types-database@5.24.0
  - @prosopo/keyring@2.10.43
  - @prosopo/logger@2.1.16

## 2.12.21
### Patch Changes

- Updated dependencies [fbf5921]
- Updated dependencies [663539c]
  - @prosopo/types@5.36.0
  - @prosopo/types-database@5.23.1
  - @prosopo/keyring@2.10.42
  - @prosopo/logger@2.1.15

## 2.12.20
### Patch Changes

- Updated dependencies [1e3f6c3]
- Updated dependencies [def6204]
- Updated dependencies [91be3de]
- Updated dependencies [acdbc58]
- Updated dependencies [db707a9]
  - @prosopo/types@5.35.0
  - @prosopo/types-database@5.23.0
  - @prosopo/keyring@2.10.41
  - @prosopo/logger@2.1.14

## 2.12.19
### Patch Changes

- Updated dependencies [b1c88ca]
- Updated dependencies [efd8f27]
- Updated dependencies [1f0cf4f]
- Updated dependencies [45944f7]
- Updated dependencies [5998160]
- Updated dependencies [793fe2a]
  - @prosopo/types@5.34.0
  - @prosopo/types-database@5.22.0
  - @prosopo/keyring@2.10.40
  - @prosopo/logger@2.1.13

## 2.12.18
### Patch Changes

- Updated dependencies [8ae0d52]
- Updated dependencies [2259e3a]
- Updated dependencies [32fe779]
- Updated dependencies [2d029db]
  - @prosopo/types@5.33.0
  - @prosopo/types-database@5.21.0
  - @prosopo/keyring@2.10.39

## 2.12.17
### Patch Changes

- Updated dependencies [820cfb4]
  - @prosopo/types@5.32.7
  - @prosopo/keyring@2.10.38
  - @prosopo/types-database@5.20.9

## 2.12.16
### Patch Changes

- Updated dependencies [869afe9]
  - @prosopo/types@5.32.6
  - @prosopo/keyring@2.10.37
  - @prosopo/types-database@5.20.8

## 2.12.15
### Patch Changes

- Updated dependencies [39f7f5d]
- Updated dependencies [72a65e0]
  - @prosopo/types@5.32.5
  - @prosopo/types-database@5.20.7
  - @prosopo/keyring@2.10.36

## 2.12.14
### Patch Changes

- Updated dependencies [84cc501]
- Updated dependencies [73f2e14]
  - @prosopo/types@5.32.4
  - @prosopo/types-database@5.20.6
  - @prosopo/keyring@2.10.35

## 2.12.13
### Patch Changes

- Updated dependencies [2fa0548]
- Updated dependencies [1a51d8b]
  - @prosopo/types@5.32.3
  - @prosopo/types-database@5.20.5
  - @prosopo/keyring@2.10.34

## 2.12.12
### Patch Changes

- Updated dependencies [da603f4]
  - @prosopo/types@5.32.2
  - @prosopo/types-database@5.20.4
  - @prosopo/keyring@2.10.33

## 2.12.11
### Patch Changes

- Updated dependencies [a06ca60]
  - @prosopo/types@5.32.1
  - @prosopo/types-database@5.20.3
  - @prosopo/keyring@2.10.32

## 2.12.10
### Patch Changes

- Updated dependencies [55da81f]
  - @prosopo/types@5.32.0
  - @prosopo/types-database@5.20.2
  - @prosopo/keyring@2.10.31

## 2.12.9
### Patch Changes

- Updated dependencies [1f29d99]
- Updated dependencies [adabe50]
  - @prosopo/types@5.31.0
  - @prosopo/types-database@5.20.1
  - @prosopo/keyring@2.10.30

## 2.12.8
### Patch Changes

- Updated dependencies [a7a60f4]
- Updated dependencies [b877bd4]
  - @prosopo/types@5.30.0
  - @prosopo/types-database@5.20.0
  - @prosopo/keyring@2.10.29

## 2.12.7
### Patch Changes

- Updated dependencies [93620d4]
  - @prosopo/types@5.29.1
  - @prosopo/types-database@5.19.1
  - @prosopo/keyring@2.10.28

## 2.12.6
### Patch Changes

- Updated dependencies [f9540f2]
- Updated dependencies [88aa878]
- Updated dependencies [32075aa]
- Updated dependencies [8e1ce57]
- Updated dependencies [a676f91]
- Updated dependencies [89c3078]
- Updated dependencies [eb5b4ae]
- Updated dependencies [f868427]
- Updated dependencies [206235c]
- Updated dependencies [5345619]
- Updated dependencies [2e606df]
- Updated dependencies [f7e7ea0]
- Updated dependencies [c8f0b16]
- Updated dependencies [8c68a26]
- Updated dependencies [c677fb6]
  - @prosopo/types-database@5.19.0
  - @prosopo/types@5.29.0
  - @prosopo/keyring@2.10.27
  - @prosopo/logger@2.1.12

## 2.12.5
### Patch Changes

- Updated dependencies [7a4767d]
- Updated dependencies [624db1a]
  - @prosopo/types-database@5.18.4
  - @prosopo/types@5.28.2
  - @prosopo/keyring@2.10.26

## 2.12.4
### Patch Changes

- Updated dependencies [b2e3f27]
  - @prosopo/types@5.28.1
  - @prosopo/keyring@2.10.25
  - @prosopo/types-database@5.18.3

## 2.12.3
### Patch Changes

- Updated dependencies [fc89f02]
  - @prosopo/types@5.28.0
  - @prosopo/keyring@2.10.24
  - @prosopo/logger@2.1.11
  - @prosopo/types-database@5.18.2

## 2.12.2
### Patch Changes

- Updated dependencies [e1cb7f4]
- Updated dependencies [7caad4c]
- Updated dependencies [6b96e77]
  - @prosopo/types@5.27.0
  - @prosopo/types-database@5.18.1
  - @prosopo/keyring@2.10.23
  - @prosopo/logger@2.1.10

## 2.12.1
### Patch Changes

- Updated dependencies [a85559d]
- Updated dependencies [d9520ea]
  - @prosopo/types-database@5.18.0
  - @prosopo/types@5.26.0
  - @prosopo/keyring@2.10.22
  - @prosopo/logger@2.1.9

## 2.12.0
### Minor Changes

- b80b627: Decision machines can now act on repeated wild guesses at an interactive captcha.
  
  - Usage counters gain a `farMiss` kind. It is written per user account and per address when a puzzle answer lands well away from the slot, as opposed to a near miss.
  - A decision machine can export `requiredDecideCounters()` (named apart from the routing `requiredCounters()`, since one bundle serves both) and `requiresAccountSighting()`. At verification the provider reads what it asked for into `input.counters` and `input.accountSighting`. Anything that cannot be read is left out rather than passed as zero.
  - The reputation DB client reads `reputation.shared_reason` onto `IPInfoResult.sharedReason`. `IIpInfoService` gains `accountSighting(siteKey, account)`, which reads `GET /v1/account/{siteKey}/{account}` and has no answer for an unknown account, a 404 or an error.

### Patch Changes

- Updated dependencies [b80b627]
- Updated dependencies [007f43c]
- Updated dependencies [ec54f21]
  - @prosopo/types@5.25.0
  - @prosopo/types-database@5.17.0
  - @prosopo/keyring@2.10.21

## 2.11.35
### Patch Changes

- Updated dependencies [91ef450]
- Updated dependencies [7c58be4]
- Updated dependencies [cdea91f]
- Updated dependencies [f679760]
- Updated dependencies [cf9a1bb]
- Updated dependencies [ec4ed10]
  - @prosopo/types@5.24.0
  - @prosopo/logger@2.1.8
  - @prosopo/types-database@5.16.2
  - @prosopo/keyring@2.10.20

## 2.11.34
### Patch Changes

- Updated dependencies [bea67d6]
  - @prosopo/types@5.23.1
  - @prosopo/types-database@5.16.1
  - @prosopo/keyring@2.10.19

## 2.11.33
### Patch Changes

- Updated dependencies [ae0fc8d]
- Updated dependencies [77fdb57]
  - @prosopo/types@5.23.0
  - @prosopo/types-database@5.16.0
  - @prosopo/keyring@2.10.18

## 2.11.32
### Patch Changes

- Updated dependencies [8bf0957]
  - @prosopo/types@5.22.0
  - @prosopo/types-database@5.15.0
  - @prosopo/keyring@2.10.17

## 2.11.31
### Patch Changes

- Updated dependencies [b18a733]
- Updated dependencies [fb7e3ec]
- Updated dependencies [25a151e]
  - @prosopo/types@5.21.0
  - @prosopo/types-database@5.14.0
  - @prosopo/keyring@2.10.16

## 2.11.30
### Patch Changes

- Updated dependencies [23ef59a]
- Updated dependencies [b52263f]
  - @prosopo/types@5.20.2
  - @prosopo/keyring@2.10.15
  - @prosopo/types-database@5.13.2
  - @prosopo/logger@2.1.7

## 2.11.29
### Patch Changes

- Updated dependencies [f019ec4]
  - @prosopo/types@5.20.1
  - @prosopo/keyring@2.10.14
  - @prosopo/types-database@5.13.1

## 2.11.28
### Patch Changes

- Updated dependencies [1966fc1]
- Updated dependencies [c69b636]
- Updated dependencies [78107d9]
- Updated dependencies [d6cc6fe]
- Updated dependencies [77bd891]
- Updated dependencies [76b6edd]
  - @prosopo/keyring@2.10.13
  - @prosopo/logger@2.1.7
  - @prosopo/types@5.20.0
  - @prosopo/types-database@5.13.0

## 2.11.27
### Patch Changes

- 2086040: Each kind of build now writes to its own folder under dist: dist/esm (vite ESM), dist/cjs (vite CommonJS), dist/types (declarations), dist/tsc (plain tsc), dist/bundle and dist/bundle-webpack (bundles) and dist/native (the Rust addons). Turbo caches each folder separately, so building one variant no longer overwrites or invalidates another. Package exports point at the new folders; anything importing a file from dist by path has to add the variant folder.
  
  The Rust addons are no longer committed. They are built into dist/native, in debug for development and tests and fully optimised when NODE_ENV=production, so building them now needs a Rust toolchain.
  
  Code that found the repo root or its certificates by climbing a fixed number of folders up from its own file now starts from its package's folder instead (new `packageDir` in @prosopo/util/node). The fixed count stopped working once the build output moved one folder deeper.
- Updated dependencies [2086040]
- Updated dependencies [915f30b]
  - @prosopo/keyring@2.10.12
  - @prosopo/logger@2.1.6
  - @prosopo/types-database@5.12.0
  - @prosopo/types@5.19.0

## 2.11.26
### Patch Changes

- Updated dependencies [159766a]
  - @prosopo/types@5.18.0
  - @prosopo/types-database@5.11.2
  - @prosopo/keyring@2.10.11

## 2.11.25
### Patch Changes

  - @prosopo/types@5.17.1
  - @prosopo/types-database@5.11.1
  - @prosopo/keyring@2.10.10

## 2.11.24
### Patch Changes

- 46b97b7: Roll up the open Dependabot updates: express 5 (with `@types/express` 5), dotenv 18, undici 8, geolib 4, vitest 5, vite 8.1.6 everywhere, 17 minor and patch bumps (Babel, mongoose, i18next, ip-address, turbo and others), `@angular/router` in the Angular demo, and a GitHub Actions bump.
  
  The whole vitest family moves to 5.0.4, including `@vitest/coverage-v8`, because `@vitest/browser-playwright` 5 only works with vitest 5. The `@types/express-serve-static-core` override moves to 5.1.3 to match `@types/express` 5.
  
  `@prosopo/dotenv` now loads env files with `quiet: true`. Since dotenv 17, every load prints an "injected env" line to stderr unless told not to.
- Updated dependencies [46b97b7]
- Updated dependencies [d2148c8]
- Updated dependencies [2bcf2fe]
  - @prosopo/keyring@2.10.9
  - @prosopo/logger@2.1.5
  - @prosopo/types@5.17.0
  - @prosopo/types-database@5.11.0

## 2.11.23
### Patch Changes

  - @prosopo/types@5.16.3
  - @prosopo/types-database@5.10.6
  - @prosopo/keyring@2.10.8
  - @prosopo/logger@2.1.4

## 2.11.22
### Patch Changes

- Updated dependencies [03df637]
  - @prosopo/types@5.16.2
  - @prosopo/types-database@5.10.5
  - @prosopo/keyring@2.10.7

## 2.11.21
### Patch Changes

  - @prosopo/types@5.16.1
  - @prosopo/types-database@5.10.4
  - @prosopo/keyring@2.10.6

## 2.11.20
### Patch Changes

- Updated dependencies [f8eddf7]
  - @prosopo/types@5.16.0
  - @prosopo/types-database@5.10.3
  - @prosopo/keyring@2.10.5

## 2.11.19
### Patch Changes

  - @prosopo/types-database@5.10.2

## 2.11.18
### Patch Changes

- Updated dependencies [1f36456]
- Updated dependencies [0e02b4b]
  - @prosopo/types@5.15.1
  - @prosopo/types-database@5.10.1
  - @prosopo/keyring@2.10.4
  - @prosopo/logger@2.1.4

## 2.11.17
### Patch Changes

- Updated dependencies [4570692]
  - @prosopo/types@5.15.0
  - @prosopo/types-database@5.10.0
  - @prosopo/keyring@2.10.3

## 2.11.16
### Patch Changes

- Updated dependencies [b299a91]
- Updated dependencies [e13d7a8]
- Updated dependencies [270395d]
  - @prosopo/types@5.14.0
  - @prosopo/types-database@5.9.0
  - @prosopo/keyring@2.10.2

## 2.11.15
### Patch Changes

- Updated dependencies [1c13037]
- Updated dependencies [f961dab]
- Updated dependencies [7d57d2a]
- Updated dependencies [dcb691b]
- Updated dependencies [80b7780]
- Updated dependencies [dd4c27c]
  - @prosopo/types@5.13.0
  - @prosopo/types-database@5.8.0
  - @prosopo/keyring@2.10.1
  - @prosopo/logger@2.1.3

## 2.11.14
### Patch Changes

- Updated dependencies [ede4352]
- Updated dependencies [2145922]
- Updated dependencies [06784d0]
  - @prosopo/keyring@2.10.0
  - @prosopo/types@5.12.0
  - @prosopo/types-database@5.7.3
  - @prosopo/logger@2.1.2

## 2.11.13
### Patch Changes

- Updated dependencies [bcf59f1]
  - @prosopo/types-database@5.7.2

## 2.11.12
### Patch Changes

- Updated dependencies [254bc05]
  - @prosopo/types@5.11.1
  - @prosopo/keyring@2.9.99
  - @prosopo/types-database@5.7.1

## 2.11.11
### Patch Changes

- Updated dependencies [f650c66]
- Updated dependencies [59b7e87]
- Updated dependencies [0c8678e]
- Updated dependencies [b77c5f4]
- Updated dependencies [dab0338]
- Updated dependencies [fa316d6]
  - @prosopo/types-database@5.7.0
  - @prosopo/types@5.11.0
  - @prosopo/keyring@2.9.98
  - @prosopo/logger@2.1.1

## 2.11.10
### Patch Changes

- Updated dependencies [fda0eba]
- Updated dependencies [1728cd0]
- Updated dependencies [20542d8]
- Updated dependencies [eebe6ee]
  - @prosopo/types@5.10.2
  - @prosopo/types-database@5.6.5
  - @prosopo/keyring@2.9.97

## 2.11.9
### Patch Changes

- Updated dependencies [4c9b84b]
  - @prosopo/types@5.10.1
  - @prosopo/keyring@2.9.96
  - @prosopo/types-database@5.6.4

## 2.11.8
### Patch Changes

- Updated dependencies [a9141c3]
- Updated dependencies [a9141c3]
  - @prosopo/types@5.10.0
  - @prosopo/logger@2.1.0
  - @prosopo/types-database@5.6.3
  - @prosopo/keyring@2.9.95

## 2.11.7
### Patch Changes

  - @prosopo/types@5.9.2
  - @prosopo/types-database@5.6.2
  - @prosopo/keyring@2.9.94

## 2.11.6
### Patch Changes

- Updated dependencies [a22069d]
  - @prosopo/types@5.9.1
  - @prosopo/types-database@5.6.1
  - @prosopo/keyring@2.9.93

## 2.11.5
### Patch Changes

- Updated dependencies [a606f54]
- Updated dependencies [ce2500b]
- Updated dependencies [0f23010]
  - @prosopo/types@5.9.0
  - @prosopo/types-database@5.6.0
  - @prosopo/keyring@2.9.92

## 2.11.4
### Patch Changes

- Updated dependencies [be25974]
  - @prosopo/types@5.8.5
  - @prosopo/keyring@2.9.91
  - @prosopo/types-database@5.5.5

## 2.11.3
### Patch Changes

- Updated dependencies [f4e4a83]
- Updated dependencies [c386199]
- Updated dependencies [d4e9425]
- Updated dependencies [0be8838]
  - @prosopo/keyring@2.9.90
  - @prosopo/types-database@5.5.4
  - @prosopo/types@5.8.4
  - @prosopo/logger@2.0.10

## 2.11.2
### Patch Changes

- Updated dependencies [028a158]
- Updated dependencies [3958046]
- Updated dependencies [028a158]
  - @prosopo/types-database@5.5.3
  - @prosopo/types@5.8.3
  - @prosopo/keyring@2.9.89

## 2.11.1
### Patch Changes

- Updated dependencies [477b4e7]
- Updated dependencies [e4d6f06]
  - @prosopo/types-database@5.5.2
  - @prosopo/types@5.8.2
  - @prosopo/keyring@2.9.88

## 2.11.0
### Minor Changes

- 886b664: Optionally answer `/healthz` with the node nearest the caller.
  
  `/healthz` tells a client which node to pin its captcha calls to, and a node has always answered with its own name — so the pin is whatever the DNS layer picked. The DNS layer only sees the client's address when the client's resolver forwards it, which many do not. The provider always sees it, because the connection is already open.
  
  Behind `PROSOPO_HEALTHZ_GEO_STEERING`, off by default. With it off nothing in this change runs and the response is unchanged, headers included.
  
  - `IpInfoService.country(ip)` is a new MaxMind-only fast path: an in-process, synchronous read of the memory-mapped database, returning an ISO 3166-1 alpha-2 code or `undefined`. `lookup()` is unchanged and still prefers ipapi.is for its threat data; a country lookup does not need that data and must not pay a network call for it. Added to `IIpInfoService` in `@prosopo/ipinfo` and `@prosopo/types-env`.
  - The country → host map is configuration, supplied by the deployment as JSON in `PROSOPO_HEALTHZ_GEO_ROUTES`. It is also the candidate set: a host that must not receive traffic simply does not appear in it. An unparseable or empty map leaves steering off rather than failing startup.
  - A background poller (`PROSOPO_HEALTHZ_GEO_PROBE_INTERVAL_MS`, `PROSOPO_HEALTHZ_GEO_PROBE_TIMEOUT_MS`) tracks each candidate's health. Every candidate starts down and only becomes up on a successful probe, so a poller that has not run or is failing leaves steering off. The request path reads a boolean and never awaits a probe.
  - The handler never awaits readiness. It reads `ipInfoService.isAvailable()`, which is false before the environment is ready, and answers with its own name. Loopback and private-range callers — deploy gates, container health checks — short-circuit the same way. `/healthz` stays dependency-free.
  - `Cache-Control: no-store, private` is set whenever steering is on, before the decision, so it covers every branch. The answer varies per caller and no intermediary may cache and replay it.
  - `prosopo_healthz_geo_outcomes_total{outcome}` on `/metrics` counts `steered`, `not_steered`, `target_down` and `geo_unavailable`. Every outcome but the first falls back to the node's own name, which is also the behaviour with steering off, so nothing else would show that steering had stopped working.
  
  No client-side change: the load balancer already pins to whatever `host` the response carries.

### Patch Changes

- Updated dependencies [0c1f301]
- Updated dependencies [32d286d]
  - @prosopo/types@5.8.1
  - @prosopo/types-database@5.5.1
  - @prosopo/keyring@2.9.87

## 2.10.46
### Patch Changes

- Updated dependencies [929d99b]
- Updated dependencies [934fa5d]
- Updated dependencies [b2183f9]
- Updated dependencies [27f525e]
- Updated dependencies [af267c2]
  - @prosopo/types@5.8.0
  - @prosopo/types-database@5.5.0
  - @prosopo/keyring@2.9.86

## 2.10.45
### Patch Changes

- Updated dependencies [6f57ee9]
- Updated dependencies [b6918c0]
- Updated dependencies [d288371]
  - @prosopo/types@5.7.0
  - @prosopo/types-database@5.4.1
  - @prosopo/keyring@2.9.85
  - @prosopo/logger@2.0.9

## 2.10.44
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
  - @prosopo/keyring@2.9.84
  - @prosopo/logger@2.0.8
  - @prosopo/types@5.6.0
  - @prosopo/types-database@5.4.0

## 2.10.43
### Patch Changes

- Updated dependencies [a62b994]
- Updated dependencies [a447afa]
  - @prosopo/types@5.5.3
  - @prosopo/types-database@5.3.4
  - @prosopo/keyring@2.9.83

## 2.10.42
### Patch Changes

- Updated dependencies [458cf17]
  - @prosopo/types@5.5.2
  - @prosopo/keyring@2.9.82
  - @prosopo/types-database@5.3.3

## 2.10.41
### Patch Changes

- Updated dependencies [0a88895]
- Updated dependencies [360b737]
  - @prosopo/types-database@5.3.2
  - @prosopo/types@5.5.1
  - @prosopo/keyring@2.9.81

## 2.10.40
### Patch Changes

  - @prosopo/types-database@5.3.1

## 2.10.39
### Patch Changes

- Updated dependencies [eb34de6]
  - @prosopo/types-database@5.3.0
  - @prosopo/types@5.5.0
  - @prosopo/keyring@2.9.80

## 2.10.38
### Patch Changes

- Updated dependencies [4b1cb19]
  - @prosopo/types@5.4.0
  - @prosopo/types-database@5.2.0
  - @prosopo/keyring@2.9.79

## 2.10.37
### Patch Changes

- Updated dependencies [b30ad41]
  - @prosopo/types@5.3.0
  - @prosopo/keyring@2.9.78
  - @prosopo/types-database@5.1.12

## 2.10.36
### Patch Changes

- Updated dependencies [68a9b41]
- Updated dependencies [ce5a3d7]
  - @prosopo/types@5.2.6
  - @prosopo/keyring@2.9.77
  - @prosopo/logger@2.0.7
  - @prosopo/types-database@5.1.11

## 2.10.35
### Patch Changes

- Updated dependencies [dfc1fa6]
  - @prosopo/types-database@5.1.10

## 2.10.34
### Patch Changes

- Updated dependencies [1afe466]
  - @prosopo/types-database@5.1.9

## 2.10.33
### Patch Changes

- Updated dependencies [6411f64]
  - @prosopo/types@5.2.5
  - @prosopo/keyring@2.9.76
  - @prosopo/types-database@5.1.8

## 2.10.32
### Patch Changes

- Updated dependencies [c629c01]
  - @prosopo/types@5.2.4
  - @prosopo/keyring@2.9.75
  - @prosopo/types-database@5.1.7

## 2.10.31
### Patch Changes

- Updated dependencies [7faca4d]
- Updated dependencies [c971ef7]
- Updated dependencies [3c88239]
  - @prosopo/types-database@5.1.6
  - @prosopo/types@5.2.3
  - @prosopo/keyring@2.9.74

## 2.10.30
### Patch Changes

- Updated dependencies [ae475a5]
  - @prosopo/types@5.2.2
  - @prosopo/types-database@5.1.5
  - @prosopo/keyring@2.9.73

## 2.10.29
### Patch Changes

- Updated dependencies [35f640f]
  - @prosopo/types@5.2.1
  - @prosopo/keyring@2.9.72
  - @prosopo/types-database@5.1.4

## 2.10.28
### Patch Changes

- Updated dependencies [234c737]
  - @prosopo/types@5.2.0
  - @prosopo/keyring@2.9.71
  - @prosopo/types-database@5.1.3

## 2.10.27
### Patch Changes

- Updated dependencies [ee5d250]
  - @prosopo/types@5.1.2
  - @prosopo/keyring@2.9.70
  - @prosopo/types-database@5.1.2

## 2.10.26
### Patch Changes

- Updated dependencies [cec44bb]
  - @prosopo/types@5.1.1
  - @prosopo/types-database@5.1.1
  - @prosopo/keyring@2.9.69

## 2.10.25
### Patch Changes

- Updated dependencies [0def557]
  - @prosopo/types@5.1.0
  - @prosopo/types-database@5.1.0
  - @prosopo/keyring@2.9.68

## 2.10.24
### Patch Changes

- Updated dependencies [216f8cd]
  - @prosopo/types-database@5.0.4
  - @prosopo/types@5.0.4
  - @prosopo/keyring@2.9.67

## 2.10.23
### Patch Changes

- 4c8114d: Add type tests for the environment interfaces, and a unit test asserting the
  package stays free of runtime exports. No behaviour changes: the package declares
  types only.
- Updated dependencies [16dbab0]
- Updated dependencies [063e69d]
  - @prosopo/types@5.0.3
  - @prosopo/types-database@5.0.3
  - @prosopo/keyring@2.9.66
  - @prosopo/logger@2.0.6

## 2.10.22
### Patch Changes

- Updated dependencies [d6cb841]
  - @prosopo/types-database@5.0.2
  - @prosopo/types@5.0.2
  - @prosopo/keyring@2.9.65

## 2.10.21
### Patch Changes

- Updated dependencies [2aabe73]
- Updated dependencies [bcef918]
  - @prosopo/types@5.0.1
  - @prosopo/logger@2.0.5
  - @prosopo/types-database@5.0.1
  - @prosopo/keyring@2.9.64

## 2.10.20
### Patch Changes

- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [d107d65]
- Updated dependencies [6f19cde]
  - @prosopo/types@5.0.0
  - @prosopo/types-database@5.0.0
  - @prosopo/keyring@2.9.63

## 2.10.19
### Patch Changes

- Updated dependencies [71a5952]
  - @prosopo/keyring@2.9.62

## 2.10.18
### Patch Changes

  - @prosopo/types-database@4.11.18

## 2.10.17
### Patch Changes

- e14fce6: chore(deps): bump vite to 6.4.3 and mongoose to 8.24.1, and adjust types for the mongoose 8.24 Document/ObjectId changes
- Updated dependencies [103318c]
- Updated dependencies [270a8d8]
- Updated dependencies [e14fce6]
  - @prosopo/types@4.10.0
  - @prosopo/types-database@4.11.17
  - @prosopo/keyring@2.9.61
  - @prosopo/logger@2.0.4

## 2.10.16
### Patch Changes

  - @prosopo/types-database@4.11.16

## 2.10.15
### Patch Changes

- Updated dependencies [a0cb39e]
  - @prosopo/types@4.9.12
  - @prosopo/types-database@4.11.15
  - @prosopo/keyring@2.9.60

## 2.10.14
### Patch Changes

- Updated dependencies [b9ca0e7]
  - @prosopo/types@4.9.11
  - @prosopo/keyring@2.9.59
  - @prosopo/types-database@4.11.14

## 2.10.13
### Patch Changes

- Updated dependencies [0a4f902]
  - @prosopo/types@4.9.10
  - @prosopo/keyring@2.9.58
  - @prosopo/types-database@4.11.13

## 2.10.12
### Patch Changes

- Updated dependencies [2bba03a]
  - @prosopo/types-database@4.11.12
  - @prosopo/types@4.9.9
  - @prosopo/keyring@2.9.57

## 2.10.11
### Patch Changes

- Updated dependencies [6abff15]
  - @prosopo/logger@2.0.3
  - @prosopo/types-database@4.11.11
  - @prosopo/keyring@2.9.56

## 2.10.10
### Patch Changes

- Updated dependencies [85e8857]
  - @prosopo/types@4.9.8
  - @prosopo/types-database@4.11.10
  - @prosopo/keyring@2.9.55
  - @prosopo/logger@2.0.2

## 2.10.9
### Patch Changes

- Updated dependencies [494883f]
- Updated dependencies [8bde5df]
  - @prosopo/types-database@4.11.9
  - @prosopo/types@4.9.7
  - @prosopo/keyring@2.9.54

## 2.10.8
### Patch Changes

- Updated dependencies [b3f351b]
- Updated dependencies [17bc76e]
  - @prosopo/types@4.9.6
  - @prosopo/types-database@4.11.8
  - @prosopo/keyring@2.9.53

## 2.10.7
### Patch Changes

- Updated dependencies [6cb3218]
  - @prosopo/types@4.9.5
  - @prosopo/keyring@2.9.52
  - @prosopo/types-database@4.11.7

## 2.10.6
### Patch Changes

- Updated dependencies [de12b31]
- Updated dependencies [770954b]
  - @prosopo/types@4.9.4
  - @prosopo/types-database@4.11.6
  - @prosopo/keyring@2.9.51

## 2.10.5
### Patch Changes

- Updated dependencies [18d0287]
  - @prosopo/types@4.9.3
  - @prosopo/keyring@2.9.50
  - @prosopo/types-database@4.11.5

## 2.10.4
### Patch Changes

  - @prosopo/types-database@4.11.4

## 2.10.3
### Patch Changes

- Updated dependencies [7a434e0]
  - @prosopo/types@4.9.2
  - @prosopo/types-database@4.11.3
  - @prosopo/keyring@2.9.49

## 2.10.2
### Patch Changes

- Updated dependencies [8986976]
- Updated dependencies [970bca2]
  - @prosopo/types@4.9.1
  - @prosopo/types-database@4.11.2
  - @prosopo/keyring@2.9.48
  - @prosopo/logger@2.0.1

## 2.10.1
### Patch Changes

- 48612cd: chore(deps-dev): bump vitest from 3.2.4 to 3.2.6 in /packages/types-env
- Updated dependencies [7ebb78f]
- Updated dependencies [948d36b]
- Updated dependencies [41e0e11]
- Updated dependencies [3c80664]
- Updated dependencies [b166037]
- Updated dependencies [1111ff2]
  - @prosopo/logger@2.0.0
  - @prosopo/types@4.9.0
  - @prosopo/keyring@2.9.47
  - @prosopo/types-database@4.11.1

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

### Patch Changes

- Updated dependencies [12cd0a6]
- Updated dependencies [12cd0a6]
  - @prosopo/types@4.8.0
  - @prosopo/types-database@4.11.0
  - @prosopo/keyring@2.9.46

## 2.9.29
### Patch Changes

- Updated dependencies [bb98af1]
  - @prosopo/types@4.7.4
  - @prosopo/types-database@4.10.7
  - @prosopo/keyring@2.9.45

## 2.9.28
### Patch Changes

- Updated dependencies [89ab6fc]
- Updated dependencies [0f3750b]
  - @prosopo/types@4.7.3
  - @prosopo/types-database@4.10.6
  - @prosopo/keyring@2.9.44

## 2.9.27
### Patch Changes

- Updated dependencies [edcd450]
- Updated dependencies [5295c4b]
  - @prosopo/types@4.7.2
  - @prosopo/types-database@4.10.5
  - @prosopo/keyring@2.9.43
  - @prosopo/logger@1.0.4

## 2.9.26
### Patch Changes

- Updated dependencies [46fedf4]
  - @prosopo/types@4.7.1
  - @prosopo/keyring@2.9.42
  - @prosopo/types-database@4.10.4

## 2.9.25
### Patch Changes

- Updated dependencies [3a46191]
- Updated dependencies [dde23e8]
  - @prosopo/types@4.7.0
  - @prosopo/types-database@4.10.3
  - @prosopo/keyring@2.9.41

## 2.9.24
### Patch Changes

- Updated dependencies [4626340]
  - @prosopo/types@4.6.1
  - @prosopo/types-database@4.10.2
  - @prosopo/keyring@2.9.40

## 2.9.23
### Patch Changes

- Updated dependencies [55b1388]
- Updated dependencies [44eaebf]
  - @prosopo/types@4.6.0
  - @prosopo/types-database@4.10.1
  - @prosopo/keyring@2.9.39
  - @prosopo/logger@1.0.3

## 2.9.22
### Patch Changes

- Updated dependencies [9b91e85]
- Updated dependencies [c80a05b]
  - @prosopo/types@4.5.0
  - @prosopo/types-database@4.10.0
  - @prosopo/keyring@2.9.38

## 2.9.21
### Patch Changes

  - @prosopo/types-database@4.9.2

## 2.9.20
### Patch Changes

- Updated dependencies [f69724f]
- Updated dependencies [3973078]
  - @prosopo/types@4.4.1
  - @prosopo/types-database@4.9.1
  - @prosopo/keyring@2.9.37

## 2.9.19
### Patch Changes

- Updated dependencies [2972def]
- Updated dependencies [bc3813d]
- Updated dependencies [4d05e3f]
  - @prosopo/types-database@4.9.0
  - @prosopo/types@4.4.0
  - @prosopo/keyring@2.9.36

## 2.9.18
### Patch Changes

  - @prosopo/types-database@4.8.2

## 2.9.17
### Patch Changes

- Updated dependencies [b03dad1]
  - @prosopo/types@4.3.1
  - @prosopo/types-database@4.8.1
  - @prosopo/keyring@2.9.35

## 2.9.16
### Patch Changes

- Updated dependencies [a1d60db]
- Updated dependencies [2392aaf]
- Updated dependencies [97cf7bd]
- Updated dependencies [6ca1125]
- Updated dependencies [32a591b]
  - @prosopo/types@4.3.0
  - @prosopo/types-database@4.8.0
  - @prosopo/logger@1.0.2
  - @prosopo/keyring@2.9.34

## 2.9.15
### Patch Changes

- Updated dependencies [6c26669]
- Updated dependencies [f7f9ec5]
  - @prosopo/types@4.2.1
  - @prosopo/types-database@4.7.8
  - @prosopo/keyring@2.9.33

## 2.9.14
### Patch Changes

- 0fd81af: Extract the logger into its own `@prosopo/logger` package, out of `@prosopo/common`. Consumers now import logger symbols from `@prosopo/logger`; `@prosopo/common` no longer re-exports them. Unused `@prosopo/common` dependencies pruned where the only usage was the logger.
- Updated dependencies [0fd81af]
  - @prosopo/logger@1.0.1
  - @prosopo/types-database@4.7.7
  - @prosopo/keyring@2.9.32

## 2.9.13
### Patch Changes

- Updated dependencies [cdbc5ed]
- Updated dependencies [4d9923e]
- Updated dependencies [20cae63]
- Updated dependencies [4d9923e]
  - @prosopo/types-database@4.7.6
  - @prosopo/types@4.2.0
  - @prosopo/keyring@2.9.31

## 2.9.12
### Patch Changes

- Updated dependencies [d351362]
  - @prosopo/types@4.1.4
  - @prosopo/types-database@4.7.5
  - @prosopo/keyring@2.9.30

## 2.9.11
### Patch Changes

- Updated dependencies [e2711ae]
- Updated dependencies [5786629]
- Updated dependencies [7e8cbb7]
  - @prosopo/types@4.1.3
  - @prosopo/types-database@4.7.4
  - @prosopo/keyring@2.9.29
  - @prosopo/common@3.1.36

## 2.9.10
### Patch Changes

  - @prosopo/keyring@2.9.28
  - @prosopo/types@4.1.2
  - @prosopo/types-database@4.7.3

## 2.9.9
### Patch Changes

- Updated dependencies [91958da]
  - @prosopo/types@4.1.1
  - @prosopo/common@3.1.35
  - @prosopo/types-database@4.7.2
  - @prosopo/keyring@2.9.27

## 2.9.8
### Patch Changes

- Updated dependencies [6a741ce]
  - @prosopo/types@4.1.0
  - @prosopo/keyring@2.9.26
  - @prosopo/types-database@4.7.1

## 2.9.7
### Patch Changes

- Updated dependencies [3c0be68]
- Updated dependencies [f9ea09d]
- Updated dependencies [d865319]
- Updated dependencies [753304b]
- Updated dependencies [8bb7286]
- Updated dependencies [f9ea09d]
- Updated dependencies [4aae4e6]
- Updated dependencies [4993813]
  - @prosopo/types@4.0.0
  - @prosopo/types-database@4.7.0
  - @prosopo/keyring@2.9.25
  - @prosopo/common@3.1.34

## 2.9.6
### Patch Changes

- Updated dependencies [819ed95]
  - @prosopo/types-database@4.6.2
  - @prosopo/types@3.16.1
  - @prosopo/keyring@2.9.24

## 2.9.5
### Patch Changes

  - @prosopo/types-database@4.6.1

## 2.9.4
### Patch Changes

- Updated dependencies [74092d0]
  - @prosopo/types-database@4.6.0

## 2.9.3
### Patch Changes

- Updated dependencies [f6a4402]
- Updated dependencies [99dfb44]
  - @prosopo/types-database@4.5.3
  - @prosopo/types@3.16.0
  - @prosopo/keyring@2.9.23

## 2.9.2
### Patch Changes

- Updated dependencies [3e54c0a]
  - @prosopo/types@3.15.0
  - @prosopo/keyring@2.9.22
  - @prosopo/types-database@4.5.2

## 2.9.1
### Patch Changes

- Updated dependencies [946a8ba]
- Updated dependencies [5614814]
  - @prosopo/types-database@4.5.1
  - @prosopo/types@3.14.1
  - @prosopo/common@3.1.33
  - @prosopo/keyring@2.9.21

## 2.9.0
### Minor Changes

- 42650db: Add better spam rules and move ipinfo service to local instead of external

### Patch Changes

- Updated dependencies [fc514dd]
- Updated dependencies [42650db]
  - @prosopo/types-database@4.5.0
  - @prosopo/types@3.14.0
  - @prosopo/common@3.1.32
  - @prosopo/keyring@2.9.20

## 2.8.15
### Patch Changes

- Updated dependencies [4a9c518]
  - @prosopo/common@3.1.31
  - @prosopo/keyring@2.9.19
  - @prosopo/types-database@4.4.14

## 2.8.14
### Patch Changes

  - @prosopo/keyring@2.9.18
  - @prosopo/types@3.13.3
  - @prosopo/types-database@4.4.13

## 2.8.13
### Patch Changes

  - @prosopo/keyring@2.9.17
  - @prosopo/types@3.13.2
  - @prosopo/types-database@4.4.12

## 2.8.12
### Patch Changes

  - @prosopo/keyring@2.9.16
  - @prosopo/types@3.13.1
  - @prosopo/types-database@4.4.11

## 2.8.11
### Patch Changes

- Updated dependencies [e6d9553]
  - @prosopo/types@3.13.0
  - @prosopo/keyring@2.9.15
  - @prosopo/types-database@4.4.10

## 2.8.10
### Patch Changes

- Updated dependencies [d5082a9]
- Updated dependencies [e1ea65f]
- Updated dependencies [c316257]
  - @prosopo/types@3.12.3
  - @prosopo/types-database@4.4.9
  - @prosopo/keyring@2.9.14

## 2.8.9
### Patch Changes

- Updated dependencies [adb89a6]
  - @prosopo/types-database@4.4.8
  - @prosopo/types@3.12.2
  - @prosopo/common@3.1.30
  - @prosopo/keyring@2.9.13

## 2.8.8
### Patch Changes

- Updated dependencies [c5ee492]
- Updated dependencies [a90eb54]
  - @prosopo/common@3.1.29
  - @prosopo/types-database@4.4.7
  - @prosopo/types@3.12.1
  - @prosopo/keyring@2.9.12

## 2.8.7
### Patch Changes

- Updated dependencies [676c5f2]
- Updated dependencies [feaca02]
  - @prosopo/keyring@2.9.11
  - @prosopo/types@3.12.0
  - @prosopo/types-database@4.4.6

## 2.8.6
### Patch Changes

- Updated dependencies [8148587]
  - @prosopo/types-database@4.4.5
  - @prosopo/types@3.11.1
  - @prosopo/keyring@2.9.10

## 2.8.5
### Patch Changes

- Updated dependencies [90033e9]
  - @prosopo/types-database@4.4.4

## 2.8.4
### Patch Changes

- Updated dependencies [7f6ffc5]
  - @prosopo/types@3.11.0
  - @prosopo/keyring@2.9.9
  - @prosopo/types-database@4.4.3

## 2.8.3
### Patch Changes

- Updated dependencies [93fa086]
  - @prosopo/types-database@4.4.2
  - @prosopo/types@3.10.2
  - @prosopo/keyring@2.9.8

## 2.8.2
### Patch Changes

- Updated dependencies [cde7550]
  - @prosopo/types-database@4.4.1
  - @prosopo/types@3.10.1
  - @prosopo/keyring@2.9.7

## 2.8.1
### Patch Changes

- Updated dependencies [ad6d622]
- Updated dependencies [fa95c5f]
  - @prosopo/types-database@4.4.0
  - @prosopo/types@3.10.0
  - @prosopo/keyring@2.9.6

## 2.8.0
### Minor Changes

- ff58a70: Load the geolocation service at startup only

### Patch Changes

- Updated dependencies [ff58a70]
  - @prosopo/types@3.9.0
  - @prosopo/keyring@2.9.5
  - @prosopo/types-database@4.3.1

## 2.7.66
### Patch Changes

- Updated dependencies [3feeea4]
  - @prosopo/types-database@4.3.0

## 2.7.65
### Patch Changes

- Updated dependencies [4c08158]
- Updated dependencies [d2431cd]
  - @prosopo/types-database@4.2.4
  - @prosopo/types@3.8.4
  - @prosopo/keyring@2.9.4

## 2.7.64
### Patch Changes

- Updated dependencies [8dad7f3]
  - @prosopo/types-database@4.2.3

## 2.7.63
### Patch Changes

- Updated dependencies [bd6995b]
  - @prosopo/types@3.8.3
  - @prosopo/types-database@4.2.2
  - @prosopo/keyring@2.9.3

## 2.7.62
### Patch Changes

- Updated dependencies [9633e58]
  - @prosopo/types-database@4.2.1
  - @prosopo/types@3.8.2
  - @prosopo/keyring@2.9.2

## 2.7.61
### Patch Changes

- Updated dependencies [f52a5c1]
- Updated dependencies [4299cae]
  - @prosopo/types-database@4.2.0
  - @prosopo/types@3.8.1
  - @prosopo/keyring@2.9.1

## 2.7.60
### Patch Changes

  - @prosopo/types-database@4.1.6

## 2.7.59
### Patch Changes

- 0a38892: feat/cross-os-testing
- a8faa9a: bump license year
- 3acc333: Release 3.3.0
- Updated dependencies [3acc333]
- Updated dependencies [3acc333]
- Updated dependencies [3acc333]
- Updated dependencies [0a38892]
- Updated dependencies [1ee3d80]
- Updated dependencies [a8faa9a]
- Updated dependencies [7543d17]
- Updated dependencies [fe9fe22]
- Updated dependencies [3acc333]
  - @prosopo/types-database@4.1.5
  - @prosopo/keyring@2.9.0
  - @prosopo/types@3.8.0
  - @prosopo/common@3.1.28

## 2.7.58
### Patch Changes

  - @prosopo/types-database@4.1.4

## 2.7.57
### Patch Changes

  - @prosopo/types-database@4.1.3

## 2.7.56
### Patch Changes

- Updated dependencies [141e462]
  - @prosopo/types@3.7.2
  - @prosopo/keyring@2.8.43
  - @prosopo/types-database@4.1.2

## 2.7.55
### Patch Changes

- Updated dependencies [345b25b]
  - @prosopo/types-database@4.1.1
  - @prosopo/types@3.7.1
  - @prosopo/keyring@2.8.42

## 2.7.54
### Patch Changes

- Updated dependencies [ce70a2b]
- Updated dependencies [c2b940f]
- Updated dependencies [f6b5094]
  - @prosopo/types@3.7.0
  - @prosopo/types-database@4.1.0
  - @prosopo/common@3.1.27
  - @prosopo/keyring@2.8.41

## 2.7.53
### Patch Changes

- 7d5eb3f: bump
- Updated dependencies [7d5eb3f]
  - @prosopo/common@3.1.26
  - @prosopo/keyring@2.8.40
  - @prosopo/types@3.6.4
  - @prosopo/types-database@4.0.6

## 2.7.52
### Patch Changes

- 93d92a7: little bump for publish all
- Updated dependencies [93d92a7]
  - @prosopo/common@3.1.25
  - @prosopo/keyring@2.8.39
  - @prosopo/types@3.6.3
  - @prosopo/types-database@4.0.5

## 2.7.51
### Patch Changes

- 8ee8434: bump node engines to 24 and npm version to 11
- cfee479: make @prosopo/config a dev dep
- Updated dependencies [8ee8434]
- Updated dependencies [cfee479]
  - @prosopo/types-database@4.0.4
  - @prosopo/keyring@2.8.38
  - @prosopo/common@3.1.24
  - @prosopo/types@3.6.2

## 2.7.50
### Patch Changes

- e926831: mega mini bump for all to trigger publish all
- Updated dependencies [e926831]
  - @prosopo/config@3.1.23
  - @prosopo/common@3.1.23
  - @prosopo/keyring@2.8.37
  - @prosopo/types@3.6.1
  - @prosopo/types-database@4.0.3

## 2.7.49
### Patch Changes

- Updated dependencies [0a9887c]
  - @prosopo/types-database@4.0.2

## 2.7.48
### Patch Changes

- Updated dependencies [3e5d80a]
  - @prosopo/types-database@4.0.1

## 2.7.47
### Patch Changes

- 8ce9205: Change engine requirements
- b6e98b2: Run npm audit
- Updated dependencies [15ae7cf]
- Updated dependencies [bb5f41c]
- Updated dependencies [55a64c6]
- Updated dependencies [8ce9205]
- Updated dependencies [df79c03]
- Updated dependencies [8f22479]
- Updated dependencies [b6e98b2]
- Updated dependencies [55a64c6]
  - @prosopo/types@3.6.0
  - @prosopo/types-database@4.0.0
  - @prosopo/keyring@2.8.36
  - @prosopo/common@3.1.22
  - @prosopo/config@3.1.22

## 2.7.46
### Patch Changes

- Updated dependencies [8f1773a]
  - @prosopo/types@3.5.11
  - @prosopo/keyring@2.8.35
  - @prosopo/types-database@3.3.13

## 2.7.45
### Patch Changes

- Updated dependencies [cb8ab85]
  - @prosopo/types-database@3.3.12
  - @prosopo/types@3.5.10
  - @prosopo/keyring@2.8.34

## 2.7.44
### Patch Changes

- Updated dependencies [43907e8]
- Updated dependencies [b4639ec]
- Updated dependencies [7101036]
  - @prosopo/types-database@3.3.11
  - @prosopo/types@3.5.9
  - @prosopo/keyring@2.8.33

## 2.7.43
### Patch Changes

- Updated dependencies [b10a65f]
- Updated dependencies [e5c259d]
- Updated dependencies [6420187]
  - @prosopo/types-database@3.3.10
  - @prosopo/types@3.5.8
  - @prosopo/keyring@2.8.32

## 2.7.42
### Patch Changes

- Updated dependencies [c9d8fdf]
- Updated dependencies [b8185a4]
- Updated dependencies [3a027ef]
- Updated dependencies [3a027ef]
  - @prosopo/common@3.1.21
  - @prosopo/config@3.1.21
  - @prosopo/types-database@3.3.9
  - @prosopo/keyring@2.8.31
  - @prosopo/types@3.5.7

## 2.7.41
### Patch Changes

- Updated dependencies [5d11a81]
  - @prosopo/types@3.5.6
  - @prosopo/keyring@2.8.30
  - @prosopo/types-database@3.3.8

## 2.7.40
### Patch Changes

- Updated dependencies [494c5a8]
  - @prosopo/types-database@3.3.7
  - @prosopo/types@3.5.5
  - @prosopo/keyring@2.8.29

## 2.7.39
### Patch Changes

- Updated dependencies [08ff50f]
- Updated dependencies [08ff50f]
  - @prosopo/types-database@3.3.6
  - @prosopo/types@3.5.4
  - @prosopo/keyring@2.8.28

## 2.7.38
### Patch Changes

- Updated dependencies [1e3a838]
  - @prosopo/config@3.1.20
  - @prosopo/common@3.1.20
  - @prosopo/keyring@2.8.27
  - @prosopo/types@3.5.3
  - @prosopo/types-database@3.3.5

## 2.7.37
### Patch Changes

- 5659b24: Release 3.4.4
- Updated dependencies [f912439]
- Updated dependencies [5659b24]
  - @prosopo/common@3.1.19
  - @prosopo/types-database@3.3.4
  - @prosopo/keyring@2.8.26
  - @prosopo/types@3.5.2
  - @prosopo/config@3.1.19

## 2.7.36
### Patch Changes

- 50c4120: Release 3.4.3
- Updated dependencies [52cd544]
- Updated dependencies [b117ba3]
- Updated dependencies [50c4120]
  - @prosopo/types@3.5.1
  - @prosopo/types-database@3.3.3
  - @prosopo/keyring@2.8.25
  - @prosopo/common@3.1.18
  - @prosopo/config@3.1.18

## 2.7.35
### Patch Changes

- 618703f: Release 3.4.2
- Updated dependencies [618703f]
- Updated dependencies [e20ad6b]
  - @prosopo/types-database@3.3.2
  - @prosopo/keyring@2.8.24
  - @prosopo/common@3.1.17
  - @prosopo/types@3.5.0
  - @prosopo/config@3.1.17

## 2.7.34
### Patch Changes

- 11303d9: Release 3.4.0
- 18cb28b: Release 3.4.1
- Updated dependencies [b6794f8]
- Updated dependencies [11303d9]
- Updated dependencies [bac2d91]
- Updated dependencies [18cb28b]
- Updated dependencies [11303d9]
  - @prosopo/types-database@3.3.1
  - @prosopo/keyring@2.8.23
  - @prosopo/common@3.1.16
  - @prosopo/types@3.4.1
  - @prosopo/config@3.1.16

## 2.7.33
### Patch Changes

- f3f7aec: Release 3.4.0
- Updated dependencies [f3f7aec]
- Updated dependencies [6768f14]
  - @prosopo/types-database@3.3.0
  - @prosopo/keyring@2.8.22
  - @prosopo/common@3.1.15
  - @prosopo/types@3.4.0
  - @prosopo/config@3.1.15

## 2.7.32
### Patch Changes

- Release 3.3.1
- 0824221: Release 3.2.4
- Updated dependencies [97edf3f]
- Updated dependencies
- Updated dependencies [0824221]
  - @prosopo/types@3.3.0
  - @prosopo/types-database@3.2.2
  - @prosopo/keyring@2.8.21
  - @prosopo/common@3.1.14
  - @prosopo/config@3.1.14

## 2.7.31
### Patch Changes

- 008d112: Release 3.3.0
- Updated dependencies [5137f01]
- Updated dependencies [0555cd8]
- Updated dependencies [509be28]
- Updated dependencies [008d112]
  - @prosopo/types-database@3.2.1
  - @prosopo/types@3.2.1
  - @prosopo/keyring@2.8.20
  - @prosopo/common@3.1.13
  - @prosopo/config@3.1.13

## 2.7.30
### Patch Changes

- 0824221: Release 3.2.4
- Updated dependencies [cf48565]
- Updated dependencies [d644c04]
- Updated dependencies [0824221]
- Updated dependencies [260de39]
  - @prosopo/types-database@3.2.0
  - @prosopo/types@3.2.0
  - @prosopo/keyring@2.8.19
  - @prosopo/common@3.1.12
  - @prosopo/config@3.1.12

## 2.7.29
### Patch Changes

- 1a23649: Release 3.2.3
- Updated dependencies [0d1a33e]
- Updated dependencies [0d1a33e]
- Updated dependencies [1a23649]
  - @prosopo/types-database@3.1.5
  - @prosopo/types@3.1.4
  - @prosopo/keyring@2.8.18
  - @prosopo/common@3.1.11
  - @prosopo/config@3.1.11

## 2.7.28
### Patch Changes

- 657a827: Release 3.2.2
- Updated dependencies [a8a9251]
- Updated dependencies [657a827]
  - @prosopo/types-database@3.1.4
  - @prosopo/keyring@2.8.17
  - @prosopo/common@3.1.10
  - @prosopo/types@3.1.3
  - @prosopo/config@3.1.10

## 2.7.27
### Patch Changes

- 4440947: fix type-only tsc compilation
- 7bdaca6: Release 3.2.1
- Updated dependencies [4440947]
- Updated dependencies [7bdaca6]
- Updated dependencies [809b984]
- Updated dependencies [1249ce0]
- Updated dependencies [809b984]
  - @prosopo/types-database@3.1.3
  - @prosopo/keyring@2.8.16
  - @prosopo/common@3.1.9
  - @prosopo/types@3.1.2
  - @prosopo/config@3.1.9

## 2.7.26
### Patch Changes

- 6fe8570: Release 3.2.0
- Updated dependencies [1f980c4]
- Updated dependencies [6fe8570]
  - @prosopo/types@3.1.1
  - @prosopo/types-database@3.1.2
  - @prosopo/keyring@2.8.15
  - @prosopo/common@3.1.8
  - @prosopo/config@3.1.8

## 2.7.25
### Patch Changes

- f304be9: Release 3.1.13
- Updated dependencies [f304be9]
- Updated dependencies [8bdc7f0]
  - @prosopo/types-database@3.1.1
  - @prosopo/keyring@2.8.14
  - @prosopo/common@3.1.7
  - @prosopo/types@3.1.0
  - @prosopo/config@3.1.7

## 2.7.24
### Patch Changes

- a07db04: Release 3.1.12
- Updated dependencies [9b92339]
- Updated dependencies [9eed772]
- Updated dependencies [a07db04]
  - @prosopo/types-database@3.1.0
  - @prosopo/config@3.1.6
  - @prosopo/common@3.1.6
  - @prosopo/keyring@2.8.13
  - @prosopo/types@3.0.10

## 2.7.23
### Patch Changes

  - @prosopo/types-database@3.0.19

## 2.7.22
### Patch Changes

- 6960643: lint detect missing and unneccessary imports
- Updated dependencies [d8e855c]
- Updated dependencies [6960643]
  - @prosopo/types-database@3.0.18
  - @prosopo/keyring@2.8.12
  - @prosopo/common@3.1.5
  - @prosopo/types@3.0.9

## 2.7.21
### Patch Changes

- Updated dependencies [30e7d4d]
  - @prosopo/config@3.1.5
  - @prosopo/common@3.1.4
  - @prosopo/types@3.0.8
  - @prosopo/types-database@3.0.17

## 2.7.20
### Patch Changes

- 1f3a02f: Release 3.1.8
- Updated dependencies [1f3a02f]
  - @prosopo/types-database@3.0.16

## 2.7.19
### Patch Changes

  - @prosopo/types-database@3.0.15

## 2.7.18
### Patch Changes

- Updated dependencies [44ffda2]
- Updated dependencies [a49b538]
  - @prosopo/config@3.1.4
  - @prosopo/common@3.1.3
  - @prosopo/types@3.0.7
  - @prosopo/types-database@3.0.14

## 2.7.17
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
  - @prosopo/types-database@3.0.13
  - @prosopo/common@3.1.2
  - @prosopo/types@3.0.6
  - @prosopo/config@3.1.3

## 2.7.16
### Patch Changes

- eb71691: configure typecheck before bundle for vue packages
- eb71691: make typecheck script always recompile
- Updated dependencies [eb71691]
- Updated dependencies [eb71691]
  - @prosopo/types-database@3.0.12
  - @prosopo/common@3.1.1
  - @prosopo/types@3.0.5
  - @prosopo/config@3.1.2

## 2.7.15
### Patch Changes

- Updated dependencies [625fef8]
  - @prosopo/types-database@3.0.11

## 2.7.14
### Patch Changes

- 93d5e50: ensure packages have @prosopo/config as dep for vite configs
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
  - @prosopo/types-database@3.0.10
  - @prosopo/common@3.1.0
  - @prosopo/config@3.1.1

## 2.7.13
### Patch Changes

  - @prosopo/types-database@3.0.9

## 2.7.12
### Patch Changes

  - @prosopo/types-database@3.0.8

## 2.7.11
### Patch Changes

  - @prosopo/types-database@3.0.7

## 2.7.10
### Patch Changes

- Updated dependencies [b0d7207]
  - @prosopo/types-database@3.0.6
  - @prosopo/types@3.0.3

## 2.7.9
### Patch Changes

  - @prosopo/types-database@3.0.5

## 2.7.8
### Patch Changes

  - @prosopo/types-database@3.0.4

## 2.7.7
### Patch Changes

- Updated dependencies [f682f0c]
  - @prosopo/types-database@3.0.3
  - @prosopo/types@3.0.2
  - @prosopo/common@3.0.2

## 2.7.6
### Patch Changes

  - @prosopo/common@3.0.1
  - @prosopo/types@3.0.1
  - @prosopo/types-database@3.0.2

## 2.7.5
### Patch Changes

- Updated dependencies [913f2a6]
  - @prosopo/types-database@3.0.1

## 2.7.4
### Patch Changes

- Updated dependencies [64b5bcd]
  - @prosopo/types-database@3.0.0
  - @prosopo/common@3.0.0
  - @prosopo/types@3.0.0

## 2.7.3
### Patch Changes

- Updated dependencies [aee3efe]
  - @prosopo/types@2.10.0
  - @prosopo/types-database@2.7.6

## 2.7.2
### Patch Changes

- 86c22b8: structured logging
- Updated dependencies [86c22b8]
  - @prosopo/types-database@2.7.5
  - @prosopo/common@2.7.2
  - @prosopo/types@2.9.1

## 2.7.1
### Patch Changes

- Updated dependencies [30bb383]
  - @prosopo/types@2.9.0
  - @prosopo/common@2.7.1
  - @prosopo/types-database@2.7.4

## 2.7.0
### Minor Changes

- 8f0644a: Taking required functions from polkadot/keyring and polkadot/util-crypto in-house and removing WASM dependencies. Adding @scure JS-based sr25519 function instead.

### Patch Changes

- Updated dependencies [8f0644a]
  - @prosopo/common@2.7.0
  - @prosopo/types@2.8.0
  - @prosopo/types-database@2.7.3

## 2.6.5

### Patch Changes

- Updated dependencies [04cc7ee]
  - @prosopo/common@2.6.1
  - @prosopo/types@2.7.1
  - @prosopo/types-database@2.7.2

## 2.6.4

### Patch Changes

- Updated dependencies [6e1aef6]
  - @prosopo/types@2.7.0
  - @prosopo/types-database@2.7.1

## 2.6.3

### Patch Changes

- Updated dependencies [cf59998]
  - @prosopo/types-database@2.7.0

## 2.6.2

### Patch Changes

- Updated dependencies [6ff193a]
  - @prosopo/types@2.6.2
  - @prosopo/types-database@2.6.2

## 2.6.1

### Patch Changes

- Updated dependencies [52feffc]
  - @prosopo/types-database@2.6.1
  - @prosopo/types@2.6.1

## 2.6.0

### Minor Changes

- a0bfc8a: bump all pkg versions since independent versioning applied

### Patch Changes

- Updated dependencies [a0bfc8a]
  - @prosopo/common@2.6.0
  - @prosopo/types@2.6.0
  - @prosopo/types-database@2.6.0
