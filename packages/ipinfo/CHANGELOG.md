# @prosopo/ipinfo

## 0.7.31
### Patch Changes

- Updated dependencies [7b8e109]
- Updated dependencies [355efd3]
- Updated dependencies [070a7ed]
  - @prosopo/types@5.42.5
  - @prosopo/logger@2.1.17

## 0.7.30
### Patch Changes

- Updated dependencies [8656ae9]
- Updated dependencies [37ff30a]
  - @prosopo/types@5.42.4

## 0.7.29
### Patch Changes

- Updated dependencies [aef11df]
- Updated dependencies [a0a331a]
  - @prosopo/types@5.42.3

## 0.7.28
### Patch Changes

- Updated dependencies [0d40796]
  - @prosopo/types@5.42.2

## 0.7.27
### Patch Changes

- Updated dependencies [de615ad]
- Updated dependencies [4d89269]
  - @prosopo/types@5.42.1

## 0.7.26
### Patch Changes

- Updated dependencies [abda5b1]
  - @prosopo/types@5.42.0

## 0.7.25
### Patch Changes

- Updated dependencies [81c3d08]
  - @prosopo/types@5.41.0

## 0.7.24
### Patch Changes

- Updated dependencies [7737f83]
  - @prosopo/types@5.40.0

## 0.7.23
### Patch Changes

- Updated dependencies [a7b2c42]
- Updated dependencies [f5d1c3d]
- Updated dependencies [9aca715]
  - @prosopo/types@5.39.0

## 0.7.22
### Patch Changes

- Updated dependencies [cd7675f]
- Updated dependencies [dab9014]
- Updated dependencies [0d590bc]
- Updated dependencies [555198b]
- Updated dependencies [7c8754d]
  - @prosopo/types@5.38.0

## 0.7.21
### Patch Changes

- Updated dependencies [26150e5]
- Updated dependencies [256d73d]
- Updated dependencies [4e10911]
  - @prosopo/types@5.37.0
  - @prosopo/logger@2.1.16

## 0.7.20
### Patch Changes

- Updated dependencies [fbf5921]
- Updated dependencies [663539c]
  - @prosopo/types@5.36.0
  - @prosopo/logger@2.1.15

## 0.7.19
### Patch Changes

- Updated dependencies [1e3f6c3]
- Updated dependencies [91be3de]
- Updated dependencies [acdbc58]
- Updated dependencies [db707a9]
  - @prosopo/types@5.35.0
  - @prosopo/logger@2.1.14

## 0.7.18
### Patch Changes

- Updated dependencies [b1c88ca]
- Updated dependencies [efd8f27]
- Updated dependencies [1f0cf4f]
- Updated dependencies [45944f7]
- Updated dependencies [5998160]
- Updated dependencies [793fe2a]
  - @prosopo/types@5.34.0
  - @prosopo/logger@2.1.13

## 0.7.17
### Patch Changes

- Updated dependencies [8ae0d52]
- Updated dependencies [2259e3a]
- Updated dependencies [32fe779]
- Updated dependencies [2d029db]
  - @prosopo/types@5.33.0

## 0.7.16
### Patch Changes

- Updated dependencies [820cfb4]
  - @prosopo/types@5.32.7

## 0.7.15
### Patch Changes

- Updated dependencies [869afe9]
  - @prosopo/types@5.32.6

## 0.7.14
### Patch Changes

- Updated dependencies [39f7f5d]
- Updated dependencies [72a65e0]
  - @prosopo/types@5.32.5

## 0.7.13
### Patch Changes

- Updated dependencies [84cc501]
- Updated dependencies [73f2e14]
  - @prosopo/types@5.32.4

## 0.7.12
### Patch Changes

- Updated dependencies [2fa0548]
- Updated dependencies [1a51d8b]
  - @prosopo/types@5.32.3

## 0.7.11
### Patch Changes

- Updated dependencies [da603f4]
  - @prosopo/types@5.32.2

## 0.7.10
### Patch Changes

- Updated dependencies [a06ca60]
  - @prosopo/types@5.32.1

## 0.7.9
### Patch Changes

- Updated dependencies [55da81f]
  - @prosopo/types@5.32.0

## 0.7.8
### Patch Changes

- Updated dependencies [1f29d99]
- Updated dependencies [adabe50]
  - @prosopo/types@5.31.0

## 0.7.7
### Patch Changes

- Updated dependencies [a7a60f4]
- Updated dependencies [b877bd4]
  - @prosopo/types@5.30.0

## 0.7.6
### Patch Changes

- Updated dependencies [93620d4]
  - @prosopo/types@5.29.1

## 0.7.5
### Patch Changes

- Updated dependencies [88aa878]
- Updated dependencies [89c3078]
- Updated dependencies [206235c]
- Updated dependencies [5345619]
- Updated dependencies [2e606df]
- Updated dependencies [f7e7ea0]
- Updated dependencies [8c68a26]
- Updated dependencies [c677fb6]
  - @prosopo/types@5.29.0
  - @prosopo/logger@2.1.12

## 0.7.4
### Patch Changes

- Updated dependencies [624db1a]
  - @prosopo/types@5.28.2

## 0.7.3
### Patch Changes

- Updated dependencies [b2e3f27]
  - @prosopo/types@5.28.1

## 0.7.2
### Patch Changes

- Updated dependencies [fc89f02]
  - @prosopo/types@5.28.0
  - @prosopo/logger@2.1.11

## 0.7.1
### Patch Changes

- Updated dependencies [e1cb7f4]
- Updated dependencies [7caad4c]
- Updated dependencies [6b96e77]
  - @prosopo/types@5.27.0
  - @prosopo/logger@2.1.10

## 0.7.0
### Minor Changes

- d9520ea: The traffic filter's `abuser` category, its exceptions, the DNS-path signal and the IP validation rules now use the IP lookup's reputation score.
  
  - The IP lookup carries `reputationScore` and `reputationBand`. An address without a score never meets a threshold.
  - New settings: `trafficFilter.reputationScoreThreshold`, exception `minReputationScore`, and `ipValidationRules.reputationScoreThreshold`.
  - `abuserScoreThreshold`, `minAbuserScore` and `ipValidationRules.abuseScoreThreshold` are deprecated. Stored records still parse, and an exception that has only `minAbuserScore` keeps its current behaviour until it is updated.

### Patch Changes

- Updated dependencies [d9520ea]
  - @prosopo/types@5.26.0
  - @prosopo/logger@2.1.9

## 0.6.0
### Minor Changes

- b80b627: Decision machines can now act on repeated wild guesses at an interactive captcha.
  
  - Usage counters gain a `farMiss` kind. It is written per user account and per address when a puzzle answer lands well away from the slot, as opposed to a near miss.
  - A decision machine can export `requiredDecideCounters()` (named apart from the routing `requiredCounters()`, since one bundle serves both) and `requiresAccountSighting()`. At verification the provider reads what it asked for into `input.counters` and `input.accountSighting`. Anything that cannot be read is left out rather than passed as zero.
  - The reputation DB client reads `reputation.shared_reason` onto `IPInfoResult.sharedReason`. `IIpInfoService` gains `accountSighting(siteKey, account)`, which reads `GET /v1/account/{siteKey}/{account}` and has no answer for an unknown account, a 404 or an error.

### Patch Changes

- Updated dependencies [b80b627]
- Updated dependencies [007f43c]
  - @prosopo/types@5.25.0

## 0.5.3
### Patch Changes

- cdea91f: Stop malformed input from turning into silent wrong values or unhandled throws. Numbers from env vars, headers, request fields and CLI flags are now parsed strictly: "12abc" is no longer read as 12, and an empty string is no longer read as 0. A bad request timestamp now gets a 400 response instead of a 500 or NaN. JSON reads name the file or source that was bad, and JSON writes no longer throw on bigints. Composite IP addresses and dates that cannot be read are now rejected instead of crashing or slipping through as an Invalid Date.
- Updated dependencies [91ef450]
- Updated dependencies [7c58be4]
- Updated dependencies [cdea91f]
- Updated dependencies [f679760]
- Updated dependencies [cf9a1bb]
- Updated dependencies [ec4ed10]
  - @prosopo/types@5.24.0
  - @prosopo/logger@2.1.8

## 0.5.2
### Patch Changes

- Updated dependencies [bea67d6]
  - @prosopo/types@5.23.1

## 0.5.1
### Patch Changes

- Updated dependencies [ae0fc8d]
- Updated dependencies [77fdb57]
  - @prosopo/types@5.23.0

## 0.5.0
### Minor Changes

- 8bf0957: The IP lookup now reads a detector risk for the address (a number from 0 to 1, or nothing when there is no evidence) and keeps it on the lookup result, so it is saved with the session's IP info and written to the frictionless decision log next to the session's own bot score.
  
  Sites get a new setting, `ipDetectorRiskWeight` (0 to 1, default 0). When it is above 0, the frictionless flow adds weight × risk to the bot score, capped at 1, before comparing it with the site's thresholds. It can only change which challenge is served; it never blocks. The amount added is recorded in the session's score components, and the log shows the score before and after. At the default of 0 nothing changes.

### Patch Changes

- Updated dependencies [8bf0957]
  - @prosopo/types@5.22.0

## 0.4.29
### Patch Changes

- Updated dependencies [b18a733]
- Updated dependencies [fb7e3ec]
- Updated dependencies [25a151e]
  - @prosopo/types@5.21.0

## 0.4.28
### Patch Changes

- Updated dependencies [23ef59a]
- Updated dependencies [b52263f]
  - @prosopo/types@5.20.2
  - @prosopo/logger@2.1.7

## 0.4.27
### Patch Changes

- Updated dependencies [f019ec4]
  - @prosopo/types@5.20.1

## 0.4.26
### Patch Changes

- Updated dependencies [1966fc1]
- Updated dependencies [c69b636]
- Updated dependencies [78107d9]
- Updated dependencies [d6cc6fe]
- Updated dependencies [77bd891]
- Updated dependencies [76b6edd]
  - @prosopo/logger@2.1.7
  - @prosopo/types@5.20.0

## 0.4.25
### Patch Changes

- 2086040: Each kind of build now writes to its own folder under dist: dist/esm (vite ESM), dist/cjs (vite CommonJS), dist/types (declarations), dist/tsc (plain tsc), dist/bundle and dist/bundle-webpack (bundles) and dist/native (the Rust addons). Turbo caches each folder separately, so building one variant no longer overwrites or invalidates another. Package exports point at the new folders; anything importing a file from dist by path has to add the variant folder.
  
  The Rust addons are no longer committed. They are built into dist/native, in debug for development and tests and fully optimised when NODE_ENV=production, so building them now needs a Rust toolchain.
  
  Code that found the repo root or its certificates by climbing a fixed number of folders up from its own file now starts from its package's folder instead (new `packageDir` in @prosopo/util/node). The fixed count stopped working once the build output moved one folder deeper.
- Updated dependencies [2086040]
- Updated dependencies [915f30b]
  - @prosopo/logger@2.1.6
  - @prosopo/types@5.19.0

## 0.4.24
### Patch Changes

- Updated dependencies [159766a]
  - @prosopo/types@5.18.0

## 0.4.23
### Patch Changes

  - @prosopo/types@5.17.1

## 0.4.22
### Patch Changes

- 46b97b7: Roll up the open Dependabot updates: express 5 (with `@types/express` 5), dotenv 18, undici 8, geolib 4, vitest 5, vite 8.1.6 everywhere, 17 minor and patch bumps (Babel, mongoose, i18next, ip-address, turbo and others), `@angular/router` in the Angular demo, and a GitHub Actions bump.
  
  The whole vitest family moves to 5.0.4, including `@vitest/coverage-v8`, because `@vitest/browser-playwright` 5 only works with vitest 5. The `@types/express-serve-static-core` override moves to 5.1.3 to match `@types/express` 5.
  
  `@prosopo/dotenv` now loads env files with `quiet: true`. Since dotenv 17, every load prints an "injected env" line to stderr unless told not to.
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
  - @prosopo/logger@2.1.5
  - @prosopo/types@5.17.0

## 0.4.21
### Patch Changes

  - @prosopo/types@5.16.3
  - @prosopo/logger@2.1.4

## 0.4.20
### Patch Changes

- Updated dependencies [03df637]
  - @prosopo/types@5.16.2

## 0.4.19
### Patch Changes

  - @prosopo/types@5.16.1

## 0.4.18
### Patch Changes

- Updated dependencies [f8eddf7]
  - @prosopo/types@5.16.0

## 0.4.17
### Patch Changes

- Updated dependencies [1f36456]
- Updated dependencies [0e02b4b]
  - @prosopo/types@5.15.1
  - @prosopo/logger@2.1.4

## 0.4.16
### Patch Changes

- Updated dependencies [4570692]
  - @prosopo/types@5.15.0

## 0.4.15
### Patch Changes

- Updated dependencies [b299a91]
- Updated dependencies [e13d7a8]
- Updated dependencies [270395d]
  - @prosopo/types@5.14.0

## 0.4.14
### Patch Changes

- Updated dependencies [1c13037]
- Updated dependencies [f961dab]
- Updated dependencies [7d57d2a]
- Updated dependencies [dcb691b]
- Updated dependencies [80b7780]
- Updated dependencies [dd4c27c]
  - @prosopo/types@5.13.0
  - @prosopo/logger@2.1.3

## 0.4.13
### Patch Changes

- Updated dependencies [ede4352]
- Updated dependencies [2145922]
  - @prosopo/types@5.12.0
  - @prosopo/logger@2.1.2

## 0.4.12
### Patch Changes

- Updated dependencies [254bc05]
  - @prosopo/types@5.11.1

## 0.4.11
### Patch Changes

- Updated dependencies [59b7e87]
- Updated dependencies [0c8678e]
- Updated dependencies [b77c5f4]
- Updated dependencies [dab0338]
  - @prosopo/types@5.11.0
  - @prosopo/logger@2.1.1

## 0.4.10
### Patch Changes

- Updated dependencies [fda0eba]
- Updated dependencies [1728cd0]
- Updated dependencies [20542d8]
- Updated dependencies [eebe6ee]
  - @prosopo/types@5.10.2

## 0.4.9
### Patch Changes

- Updated dependencies [4c9b84b]
  - @prosopo/types@5.10.1

## 0.4.8
### Patch Changes

- Updated dependencies [a9141c3]
  - @prosopo/types@5.10.0
  - @prosopo/logger@2.1.0

## 0.4.7
### Patch Changes

  - @prosopo/types@5.9.2

## 0.4.6
### Patch Changes

- Updated dependencies [a22069d]
  - @prosopo/types@5.9.1

## 0.4.5
### Patch Changes

- Updated dependencies [a606f54]
- Updated dependencies [0f23010]
  - @prosopo/types@5.9.0

## 0.4.4
### Patch Changes

- Updated dependencies [be25974]
  - @prosopo/types@5.8.5

## 0.4.3
### Patch Changes

- Updated dependencies [f4e4a83]
- Updated dependencies [c386199]
- Updated dependencies [d4e9425]
- Updated dependencies [0be8838]
  - @prosopo/types@5.8.4
  - @prosopo/logger@2.0.10

## 0.4.2
### Patch Changes

- Updated dependencies [028a158]
- Updated dependencies [3958046]
- Updated dependencies [028a158]
  - @prosopo/types@5.8.3

## 0.4.1
### Patch Changes

- Updated dependencies [477b4e7]
- Updated dependencies [e4d6f06]
  - @prosopo/types@5.8.2

## 0.4.0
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

## 0.3.25
### Patch Changes

- Updated dependencies [929d99b]
- Updated dependencies [934fa5d]
- Updated dependencies [27f525e]
- Updated dependencies [af267c2]
  - @prosopo/types@5.8.0

## 0.3.24
### Patch Changes

- 162f591: Make the MaxMind fallback answer lookups instead of silently failing all of them.
  
  `MaxMindBackend` was configured with `cityDbPath` pointing at `GeoLite2-Country.mmdb` (`MAXMIND_DB_PATH`), and only ever called `city()`. `Reader.open()` accepts any valid `.mmdb`, so the reader opened, `isAvailable()` reported `true`, and the backend advertised itself as a working fallback — but `city()` checks `metadata.databaseType` and throws `BadMethodCallError` against a Country database. The throw was swallowed at `debug` level, `asnReader` was never configured because nothing read a path for it, and every lookup fell through to `{ isValid: false, error: "No MaxMind data available for IP" }`.
  
  The failure was invisible for as long as ipapi.is was up, because `IpInfoService` only reaches MaxMind when the ipapi.is lookup fails. When the self-hosted ipapi.is sidecar went down on five production provider nodes, IP lookups did not degrade to MaxMind — they failed outright, and `compareIPs` returned "Failed to lookup both IP addresses" for every request whose challenge IP differed from its solution IP.
  
  Three changes:
  
  - `MaxMindBackend` latches the database kind on the first `BadMethodCallError` and uses `country()` from then on, so a Country database yields country and country code rather than nothing. The latch means the rejection is constructed once per process, not once per request, and a genuine City database never pays for a second lookup. The mismatch is logged once at `warn` with the offending path, because silent degradation is what let this sit unnoticed.
  - `maxmindAsnDbPath` is read from `MAXMIND_ASN_DB_PATH`. The image has downloaded `GeoLite2-ASN.mmdb` alongside City and Country since the Dockerfile was written, but nothing ever opened it, so the fallback could not name a provider or an AS number.
  - `deepValidateIpAddress` logs `ip1Error` and `ip2Error` alongside the top-level comparison error. "Failed to lookup both IP addresses" on its own does not distinguish an IP that is absent from the database from a backend that is down, and diagnosing the difference meant going onto the host.
  
  Deployments should also point `MAXMIND_DB_PATH` at `GeoLite2-City.mmdb`, which the image already ships: country-level data is enough for geoblocking but carries no coordinates, so the IP distance rule cannot run against it.

## 0.3.23
### Patch Changes

- Updated dependencies [6f57ee9]
- Updated dependencies [d288371]
  - @prosopo/types@5.7.0
  - @prosopo/logger@2.0.9

## 0.3.22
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
  - @prosopo/logger@2.0.8
  - @prosopo/types@5.6.0

## 0.3.21
### Patch Changes

- Updated dependencies [a62b994]
- Updated dependencies [a447afa]
  - @prosopo/types@5.5.3

## 0.3.20
### Patch Changes

- Updated dependencies [458cf17]
  - @prosopo/types@5.5.2

## 0.3.19
### Patch Changes

- Updated dependencies [0a88895]
  - @prosopo/types@5.5.1

## 0.3.18
### Patch Changes

- Updated dependencies [eb34de6]
  - @prosopo/types@5.5.0

## 0.3.17
### Patch Changes

- Updated dependencies [4b1cb19]
  - @prosopo/types@5.4.0

## 0.3.16
### Patch Changes

- Updated dependencies [b30ad41]
  - @prosopo/types@5.3.0

## 0.3.15
### Patch Changes

- 68a9b41: chore(deps): bump @maxmind/geoip2-node from 5.0.0 to 7.1.0
- Updated dependencies [68a9b41]
- Updated dependencies [ce5a3d7]
  - @prosopo/types@5.2.6
  - @prosopo/logger@2.0.7

## 0.3.14
### Patch Changes

- Updated dependencies [6411f64]
  - @prosopo/types@5.2.5

## 0.3.13
### Patch Changes

- Updated dependencies [c629c01]
  - @prosopo/types@5.2.4

## 0.3.12
### Patch Changes

- Updated dependencies [7faca4d]
- Updated dependencies [c971ef7]
  - @prosopo/types@5.2.3

## 0.3.11
### Patch Changes

- Updated dependencies [ae475a5]
  - @prosopo/types@5.2.2

## 0.3.10
### Patch Changes

- Updated dependencies [35f640f]
  - @prosopo/types@5.2.1

## 0.3.9
### Patch Changes

- Updated dependencies [234c737]
  - @prosopo/types@5.2.0

## 0.3.8
### Patch Changes

- Updated dependencies [ee5d250]
  - @prosopo/types@5.1.2

## 0.3.7
### Patch Changes

- Updated dependencies [cec44bb]
  - @prosopo/types@5.1.1

## 0.3.6
### Patch Changes

- Updated dependencies [0def557]
  - @prosopo/types@5.1.0

## 0.3.5
### Patch Changes

- Updated dependencies [216f8cd]
  - @prosopo/types@5.0.4

## 0.3.4
### Patch Changes

- Updated dependencies [16dbab0]
- Updated dependencies [063e69d]
  - @prosopo/types@5.0.3
  - @prosopo/logger@2.0.6

## 0.3.3
### Patch Changes

- Updated dependencies [d6cb841]
  - @prosopo/types@5.0.2

## 0.3.2
### Patch Changes

- Updated dependencies [2aabe73]
- Updated dependencies [bcef918]
  - @prosopo/types@5.0.1
  - @prosopo/logger@2.0.5

## 0.3.1
### Patch Changes

- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [6f19cde]
  - @prosopo/types@5.0.0

## 0.3.0
### Minor Changes

- 270a8d8: Add unit and type tests for `@prosopo/ipinfo`, with the injection seams needed to write them.
  
  - `IpapiBackend` accepts an injected `fetch` and a configurable `timeoutMs`; `MaxMindBackend` accepts an injected `openReader`; `IpInfoService` accepts injected backends.
  - `parseAbuserScore` no longer throws when the upstream omits `abuser_score`. The field is declared required by the response type but is not validated on the wire, and a missing value used to turn an otherwise successful lookup into a generic "Network or parsing error".
  - `IPInfoResult.isValid` is now the literal `true` rather than `boolean`, making `IPInfoResponse` an actually discriminated union. Previously `if (!res.isValid)` narrowed to nothing, so `res.error` did not compile and consumers had to cast.
  - The backends, their config types and the injection seams are re-exported from the package entrypoint, along with `isNonRoutable`.

### Patch Changes

- e14fce6: chore(deps): bump vite to 6.4.3 and mongoose to 8.24.1, and adjust types for the mongoose 8.24 Document/ObjectId changes
- Updated dependencies [103318c]
- Updated dependencies [270a8d8]
- Updated dependencies [e14fce6]
  - @prosopo/types@4.10.0
  - @prosopo/logger@2.0.4

## 0.2.40
### Patch Changes

- Updated dependencies [a0cb39e]
  - @prosopo/types@4.9.12

## 0.2.39
### Patch Changes

- Updated dependencies [b9ca0e7]
  - @prosopo/types@4.9.11

## 0.2.38
### Patch Changes

- Updated dependencies [0a4f902]
  - @prosopo/types@4.9.10

## 0.2.37
### Patch Changes

  - @prosopo/types@4.9.9

## 0.2.36
### Patch Changes

- Updated dependencies [6abff15]
  - @prosopo/logger@2.0.3

## 0.2.35
### Patch Changes

- Updated dependencies [85e8857]
  - @prosopo/types@4.9.8
  - @prosopo/logger@2.0.2

## 0.2.34
### Patch Changes

- Updated dependencies [8bde5df]
  - @prosopo/types@4.9.7

## 0.2.33
### Patch Changes

- Updated dependencies [b3f351b]
- Updated dependencies [17bc76e]
  - @prosopo/types@4.9.6

## 0.2.32
### Patch Changes

- Updated dependencies [6cb3218]
  - @prosopo/types@4.9.5

## 0.2.31
### Patch Changes

- Updated dependencies [de12b31]
- Updated dependencies [770954b]
  - @prosopo/types@4.9.4

## 0.2.30
### Patch Changes

- Updated dependencies [18d0287]
  - @prosopo/types@4.9.3

## 0.2.29
### Patch Changes

- Updated dependencies [7a434e0]
  - @prosopo/types@4.9.2

## 0.2.28
### Patch Changes

- Updated dependencies [8986976]
- Updated dependencies [970bca2]
  - @prosopo/types@4.9.1
  - @prosopo/logger@2.0.1

## 0.2.27
### Patch Changes

- Updated dependencies [7ebb78f]
- Updated dependencies [948d36b]
- Updated dependencies [41e0e11]
- Updated dependencies [3c80664]
- Updated dependencies [b166037]
- Updated dependencies [1111ff2]
  - @prosopo/logger@2.0.0
  - @prosopo/types@4.9.0

## 0.2.26
### Patch Changes

- Updated dependencies [12cd0a6]
- Updated dependencies [12cd0a6]
  - @prosopo/types@4.8.0

## 0.2.25
### Patch Changes

- Updated dependencies [bb98af1]
  - @prosopo/types@4.7.4

## 0.2.24
### Patch Changes

- Updated dependencies [89ab6fc]
- Updated dependencies [0f3750b]
  - @prosopo/types@4.7.3

## 0.2.23
### Patch Changes

- Updated dependencies [edcd450]
- Updated dependencies [5295c4b]
  - @prosopo/types@4.7.2
  - @prosopo/logger@1.0.4

## 0.2.22
### Patch Changes

- Updated dependencies [46fedf4]
  - @prosopo/types@4.7.1

## 0.2.21
### Patch Changes

- 3a46191: feat(traffic-filter): allowlist datacenter operators by name
  
  Apple's iCloud Private Relay exits from datacenter IPs, so sites with
  `blockDatacenter: true` were dropping legitimate Safari traffic. ipapi
  already reports the operator name verbatim in `datacenter.datacenter`
  — expose it on `IPInfoResult.datacenterName` and let `TrafficFilter`
  carry an optional `datacenterNameAllowlist` so operators can opt the
  relay traffic through without disabling the rest of the rule. Match
  is case-/whitespace-insensitive; the allowlist only suppresses the
  datacenter check, so a VPN/Tor/Proxy/Abuser hit on the same IP still
  blocks. New field is wired through Zod (capped 50 × 128 chars) and
  the Mongoose client settings schema so it persists.
- Updated dependencies [3a46191]
- Updated dependencies [dde23e8]
  - @prosopo/types@4.7.0

## 0.2.20
### Patch Changes

- Updated dependencies [4626340]
  - @prosopo/types@4.6.1

## 0.2.19
### Patch Changes

- Updated dependencies [55b1388]
  - @prosopo/types@4.6.0
  - @prosopo/logger@1.0.3

## 0.2.18
### Patch Changes

- Updated dependencies [9b91e85]
- Updated dependencies [c80a05b]
  - @prosopo/types@4.5.0

## 0.2.17
### Patch Changes

- Updated dependencies [f69724f]
- Updated dependencies [3973078]
  - @prosopo/types@4.4.1

## 0.2.16
### Patch Changes

- Updated dependencies [bc3813d]
- Updated dependencies [4d05e3f]
  - @prosopo/types@4.4.0

## 0.2.15
### Patch Changes

- 9b18b31: Bump @prosopo/ipinfo so npm accepts the trusted-publishing publish. Version 0.2.14 was previously burned on the registry; this republishes at 0.2.15.
- Updated dependencies [b03dad1]
  - @prosopo/types@4.3.1

## 0.2.14
### Patch Changes

- Updated dependencies [a1d60db]
- Updated dependencies [2392aaf]
- Updated dependencies [97cf7bd]
- Updated dependencies [6ca1125]
- Updated dependencies [32a591b]
  - @prosopo/types@4.3.0
  - @prosopo/logger@1.0.2

## 0.2.13
### Patch Changes

- Updated dependencies [6c26669]
- Updated dependencies [f7f9ec5]
  - @prosopo/types@4.2.1

## 0.2.12
### Patch Changes

- 0fd81af: Extract the logger into its own `@prosopo/logger` package, out of `@prosopo/common`. Consumers now import logger symbols from `@prosopo/logger`; `@prosopo/common` no longer re-exports them. Unused `@prosopo/common` dependencies pruned where the only usage was the logger.
- Updated dependencies [0fd81af]
  - @prosopo/logger@1.0.1

## 0.2.11
### Patch Changes

- Updated dependencies [20cae63]
- Updated dependencies [4d9923e]
  - @prosopo/types@4.2.0

## 0.2.10
### Patch Changes

- Updated dependencies [d351362]
  - @prosopo/types@4.1.4

## 0.2.9
### Patch Changes

- Updated dependencies [e2711ae]
- Updated dependencies [5786629]
  - @prosopo/types@4.1.3
  - @prosopo/common@3.1.36

## 0.2.8
### Patch Changes

  - @prosopo/types@4.1.2

## 0.2.7
### Patch Changes

- Updated dependencies [91958da]
  - @prosopo/types@4.1.1
  - @prosopo/common@3.1.35

## 0.2.6
### Patch Changes

- Updated dependencies [6a741ce]
  - @prosopo/types@4.1.0

## 0.2.5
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
  - @prosopo/common@3.1.34

## 0.2.4
### Patch Changes

- Updated dependencies [819ed95]
  - @prosopo/types@3.16.1

## 0.2.3
### Patch Changes

- Updated dependencies [f6a4402]
- Updated dependencies [99dfb44]
  - @prosopo/types@3.16.0

## 0.2.2
### Patch Changes

- Updated dependencies [3e54c0a]
  - @prosopo/types@3.15.0

## 0.2.1
### Patch Changes

- Updated dependencies [946a8ba]
- Updated dependencies [5614814]
  - @prosopo/types@3.14.1
  - @prosopo/common@3.1.33

## 0.2.0
### Minor Changes

- 42650db: Add better spam rules and move ipinfo service to local instead of external

### Patch Changes

- fc514dd: ability to block different types of traffic
- Updated dependencies [fc514dd]
- Updated dependencies [42650db]
  - @prosopo/types@3.14.0
  - @prosopo/common@3.1.32
