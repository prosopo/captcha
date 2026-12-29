# @prosopo/fingerprint

## 2.8.45
### Patch Changes

- Updated dependencies [7b8e109]
- Updated dependencies [355efd3]
- Updated dependencies [070a7ed]
  - @prosopo/types@5.42.5

## 2.8.44
### Patch Changes

- Updated dependencies [8656ae9]
- Updated dependencies [37ff30a]
  - @prosopo/types@5.42.4

## 2.8.43
### Patch Changes

- Updated dependencies [aef11df]
- Updated dependencies [a0a331a]
  - @prosopo/types@5.42.3

## 2.8.42
### Patch Changes

- Updated dependencies [0d40796]
  - @prosopo/types@5.42.2

## 2.8.41
### Patch Changes

- Updated dependencies [de615ad]
- Updated dependencies [4d89269]
  - @prosopo/types@5.42.1

## 2.8.40
### Patch Changes

- Updated dependencies [abda5b1]
  - @prosopo/types@5.42.0

## 2.8.39
### Patch Changes

- Updated dependencies [81c3d08]
  - @prosopo/types@5.41.0

## 2.8.38
### Patch Changes

- Updated dependencies [7737f83]
  - @prosopo/types@5.40.0

## 2.8.37
### Patch Changes

- Updated dependencies [a7b2c42]
- Updated dependencies [f5d1c3d]
- Updated dependencies [9aca715]
  - @prosopo/types@5.39.0

## 2.8.36
### Patch Changes

- Updated dependencies [cd7675f]
- Updated dependencies [dab9014]
- Updated dependencies [0d590bc]
- Updated dependencies [555198b]
- Updated dependencies [7c8754d]
  - @prosopo/types@5.38.0

## 2.8.35
### Patch Changes

- a030b7b: `@prosopo/fingerprintjs`, our fork of FingerprintJS, is now published to npm. `@prosopo/fingerprint` depends on it, so until now `@prosopo/procaptcha-react`, `procaptcha-bundle`, `account`, `procaptcha-common` and `widget-appearance` all failed to install from npm with a 404 on `@prosopo/fingerprintjs@5.3.0`. The private-dependency allowlist in the release preflight check is now empty.

## 2.8.34
### Patch Changes

- Updated dependencies [26150e5]
- Updated dependencies [256d73d]
- Updated dependencies [4e10911]
  - @prosopo/types@5.37.0

## 2.8.33
### Patch Changes

- 175bdf0: Bump the `@prosopo/fingerprintjs` submodule to 5.3.0 (prosopo/fingerprintjs#13, #14, #15). Fingerprint collection on a page that is still loading now takes about 55 ms instead of about 325 ms, and about 0.6 s instead of 1.2 s with a 10x-slowed CPU.
  
  - Collection pauses with `scheduler.yield()` where the browser has it, so it no longer waits behind the page's own work between sources.
  - In Chromium, the font measurements no longer wait for the page's `<body>`: the measuring iframe goes straight into `<html>`. Other browsers still wait, because Firefox doesn't lay out an iframe outside `<body>`.
  - The idle wait before collection is shorter (`delayFallback` 3 instead of 50), and the `userAgentData` request starts before it.
  - Merges upstream FingerprintJS 5.3.0, including its `isAndroid()` detection fix. That detection feeds the `fontPreferences`, `domBlockers` and `audioBaseLatency` components, so an Android browser the old check misclassified gets a new `visitorId`. It was unchanged on desktop Chrome and on Android Chrome 158. The speed changes leave `visitorId` unchanged in Chromium, Firefox and WebKit.
- Updated dependencies [fbf5921]
- Updated dependencies [663539c]
  - @prosopo/types@5.36.0

## 2.8.32
### Patch Changes

- Updated dependencies [c4b5647]
- Updated dependencies [1e3f6c3]
- Updated dependencies [91be3de]
- Updated dependencies [acdbc58]
- Updated dependencies [db707a9]
  - @prosopo/util-crypto@13.7.0
  - @prosopo/types@5.35.0

## 2.8.31
### Patch Changes

- Updated dependencies [b1c88ca]
- Updated dependencies [efd8f27]
- Updated dependencies [1f0cf4f]
- Updated dependencies [45944f7]
- Updated dependencies [5998160]
- Updated dependencies [793fe2a]
  - @prosopo/types@5.34.0

## 2.8.30
### Patch Changes

- Updated dependencies [8ae0d52]
- Updated dependencies [2259e3a]
- Updated dependencies [32fe779]
- Updated dependencies [2d029db]
  - @prosopo/types@5.33.0

## 2.8.29
### Patch Changes

- Updated dependencies [820cfb4]
  - @prosopo/types@5.32.7

## 2.8.28
### Patch Changes

- Updated dependencies [869afe9]
  - @prosopo/types@5.32.6

## 2.8.27
### Patch Changes

- Updated dependencies [39f7f5d]
- Updated dependencies [72a65e0]
  - @prosopo/types@5.32.5

## 2.8.26
### Patch Changes

- Updated dependencies [84cc501]
- Updated dependencies [73f2e14]
  - @prosopo/types@5.32.4

## 2.8.25
### Patch Changes

- Updated dependencies [2fa0548]
- Updated dependencies [1a51d8b]
  - @prosopo/types@5.32.3

## 2.8.24
### Patch Changes

- Updated dependencies [da603f4]
  - @prosopo/types@5.32.2

## 2.8.23
### Patch Changes

- Updated dependencies [a06ca60]
  - @prosopo/types@5.32.1

## 2.8.22
### Patch Changes

- Updated dependencies [55da81f]
  - @prosopo/types@5.32.0

## 2.8.21
### Patch Changes

- Updated dependencies [1f29d99]
- Updated dependencies [adabe50]
  - @prosopo/types@5.31.0

## 2.8.20
### Patch Changes

- Updated dependencies [a7a60f4]
- Updated dependencies [b877bd4]
  - @prosopo/types@5.30.0

## 2.8.19
### Patch Changes

- Updated dependencies [93620d4]
  - @prosopo/types@5.29.1

## 2.8.18
### Patch Changes

- Updated dependencies [8473b14]
- Updated dependencies [88aa878]
- Updated dependencies [89c3078]
- Updated dependencies [5345619]
- Updated dependencies [2e606df]
- Updated dependencies [f7e7ea0]
- Updated dependencies [8c68a26]
- Updated dependencies [c677fb6]
  - @prosopo/util-crypto@13.6.6
  - @prosopo/types@5.29.0
  - @prosopo/fingerprintjs@5.2.0

## 2.8.17
### Patch Changes

- Updated dependencies [624db1a]
  - @prosopo/types@5.28.2

## 2.8.16
### Patch Changes

- Updated dependencies [b2e3f27]
  - @prosopo/types@5.28.1

## 2.8.15
### Patch Changes

- Updated dependencies [fc89f02]
  - @prosopo/types@5.28.0

## 2.8.14
### Patch Changes

- Updated dependencies [e1cb7f4]
- Updated dependencies [7caad4c]
- Updated dependencies [6b96e77]
- Updated dependencies [a191c21]
  - @prosopo/types@5.27.0
  - @prosopo/util-crypto@13.6.5
  - @prosopo/fingerprintjs@5.2.0

## 2.8.13
### Patch Changes

- Updated dependencies [d9520ea]
  - @prosopo/types@5.26.0

## 2.8.12
### Patch Changes

- Updated dependencies [b80b627]
- Updated dependencies [007f43c]
  - @prosopo/types@5.25.0

## 2.8.11
### Patch Changes

- Updated dependencies [91ef450]
- Updated dependencies [7c58be4]
- Updated dependencies [cdea91f]
- Updated dependencies [f679760]
- Updated dependencies [cf9a1bb]
- Updated dependencies [ec4ed10]
  - @prosopo/types@5.24.0
  - @prosopo/util-crypto@13.6.4

## 2.8.10
### Patch Changes

- Updated dependencies [bea67d6]
  - @prosopo/types@5.23.1

## 2.8.9
### Patch Changes

- Updated dependencies [ae0fc8d]
- Updated dependencies [77fdb57]
  - @prosopo/types@5.23.0

## 2.8.8
### Patch Changes

- Updated dependencies [8bf0957]
  - @prosopo/types@5.22.0

## 2.8.7
### Patch Changes

- Updated dependencies [b18a733]
- Updated dependencies [fb7e3ec]
- Updated dependencies [25a151e]
  - @prosopo/types@5.21.0

## 2.8.6
### Patch Changes

- Updated dependencies [23ef59a]
- Updated dependencies [b52263f]
  - @prosopo/types@5.20.2
  - @prosopo/fingerprintjs@5.2.0
  - @prosopo/util-crypto@13.6.3

## 2.8.5
### Patch Changes

- Updated dependencies [f019ec4]
  - @prosopo/types@5.20.1

## 2.8.4
### Patch Changes

- 1966fc1: Bump the npm-minor-and-patch group across 1 directory with 15 updates
- Updated dependencies [1966fc1]
- Updated dependencies [c69b636]
- Updated dependencies [78107d9]
- Updated dependencies [d6cc6fe]
- Updated dependencies [77bd891]
- Updated dependencies [76b6edd]
  - @prosopo/types@5.20.0
  - @prosopo/util-crypto@13.6.3
  - @prosopo/fingerprintjs@5.2.0

## 2.8.3
### Patch Changes

- 2086040: Each kind of build now writes to its own folder under dist: dist/esm (vite ESM), dist/cjs (vite CommonJS), dist/types (declarations), dist/tsc (plain tsc), dist/bundle and dist/bundle-webpack (bundles) and dist/native (the Rust addons). Turbo caches each folder separately, so building one variant no longer overwrites or invalidates another. Package exports point at the new folders; anything importing a file from dist by path has to add the variant folder.
  
  The Rust addons are no longer committed. They are built into dist/native, in debug for development and tests and fully optimised when NODE_ENV=production, so building them now needs a Rust toolchain.
  
  Code that found the repo root or its certificates by climbing a fixed number of folders up from its own file now starts from its package's folder instead (new `packageDir` in @prosopo/util/node). The fixed count stopped working once the build output moved one folder deeper.
- Updated dependencies [2086040]
- Updated dependencies [915f30b]
  - @prosopo/types@5.19.0
  - @prosopo/util-crypto@13.6.2
  - @prosopo/fingerprintjs@5.2.0

## 2.8.2
### Patch Changes

- Updated dependencies [159766a]
  - @prosopo/types@5.18.0

## 2.8.1
### Patch Changes

  - @prosopo/types@5.17.1

## 2.8.0
### Minor Changes

- 2bcf2fe: Store a compact summary of each verified proof of fingerprint on the PoW record,
  and add a device grouping value to the proof.
  
  Until now the proof was checked and discarded, so nothing it disclosed survived
  the request. `summariseFingerprintProof` reduces a proof to its commitment root,
  the values it disclosed, and a hash over the subset of those values listed in
  `GROUP_KEYS`, and the provider writes that onto the captcha record.
  
  The proof now also discloses `deviceBucket`, a new component from
  `@prosopo/fingerprintjs`. It is a 128 bit hash of the device traits that stay the
  same between sessions: platform, screen resolution, colour depth, core count and
  installed fonts. Disclosing it lets us tell that two visits came from the same
  kind of device without being told the platform, the screen size or the font list,
  which disclosing those values individually would have done. It is stored as
  `bucketId`.
  
  `deviceBucket` is excluded from the visitorId. The account address is a pure
  function of the visitorId, so folding a new component in would rotate every
  account on record and orphan its sighting history. `forIdentity` drops it before
  hashing, and there is a test asserting the visitorId does not move.
  
  The summary reaches the decision machines as well as the database. It is
  computed once, at the provider boundary, and handed to both, so the machine and
  the stored record cannot disagree about what a proof disclosed, and a 7.8KB
  proof is parsed and Merkle-checked once per submission instead of twice. Rules
  read it as `input.raw.fingerprintSummary`.
  
  There is also a new counter dimension, `deviceBucket`. One bucket on its own
  says nothing, so counting is the whole point: a rule can now ask how much
  traffic a kind of device has produced in a window, which no per-request field
  can answer. The solve hook writes the counter whenever a proof disclosed a
  bucket, and a rule naming the dimension on a request that disclosed none is
  skipped rather than read as zero, so an `lte` clause does not match every
  client that proved nothing.
  
  The proof itself is still not stored. Each disclosure carries a full Merkle path,
  which is large and spent once verified: at current traffic, retaining proofs
  would add roughly 70GB over the collection's one-month TTL against under 3GB for
  the summary.
  
  A summary is only produced for a proof that passes structural verification, so
  every stored value is one that hashes to the committed root. Bounding what those
  values may be is separate and unchanged.
  
  `@prosopo/fingerprint` gains a `./summary` entry point so server-side callers can
  import this without the browser-only fingerprinting sources. The new field is
  declared on the Mongoose schema: `strict: true` silently drops undeclared paths,
  so omitting it would mean writing the field and never storing it.

### Patch Changes

- 46b97b7: Roll up the open Dependabot updates: express 5 (with `@types/express` 5), dotenv 18, undici 8, geolib 4, vitest 5, vite 8.1.6 everywhere, 17 minor and patch bumps (Babel, mongoose, i18next, ip-address, turbo and others), `@angular/router` in the Angular demo, and a GitHub Actions bump.
  
  The whole vitest family moves to 5.0.4, including `@vitest/coverage-v8`, because `@vitest/browser-playwright` 5 only works with vitest 5. The `@types/express-serve-static-core` override moves to 5.1.3 to match `@types/express` 5.
  
  `@prosopo/dotenv` now loads env files with `quiet: true`. Since dotenv 17, every load prints an "injected env" line to stderr unless told not to.
- Updated dependencies [46b97b7]
- Updated dependencies [d2148c8]
- Updated dependencies [2bcf2fe]
  - @prosopo/types@5.17.0
  - @prosopo/util-crypto@13.6.1
  - @prosopo/fingerprintjs@5.2.0

## 2.7.65
### Patch Changes

  - @prosopo/types@5.16.3
  - @prosopo/fingerprintjs@5.2.0
  - @prosopo/util-crypto@13.6.0

## 2.7.64
### Patch Changes

- Updated dependencies [03df637]
  - @prosopo/types@5.16.2

## 2.7.63
### Patch Changes

  - @prosopo/types@5.16.1

## 2.7.62
### Patch Changes

- Updated dependencies [f8eddf7]
  - @prosopo/types@5.16.0

## 2.7.61
### Patch Changes

- Updated dependencies [1f36456]
- Updated dependencies [0e02b4b]
  - @prosopo/types@5.15.1
  - @prosopo/fingerprintjs@5.2.0
  - @prosopo/util-crypto@13.6.0

## 2.7.60
### Patch Changes

- Updated dependencies [4570692]
  - @prosopo/types@5.15.0

## 2.7.59
### Patch Changes

- Updated dependencies [b299a91]
- Updated dependencies [e13d7a8]
- Updated dependencies [270395d]
  - @prosopo/types@5.14.0

## 2.7.58
### Patch Changes

- Updated dependencies [1c13037]
- Updated dependencies [f961dab]
- Updated dependencies [7d57d2a]
- Updated dependencies [dcb691b]
- Updated dependencies [80b7780]
- Updated dependencies [dd4c27c]
  - @prosopo/types@5.13.0
  - @prosopo/fingerprintjs@5.2.0
  - @prosopo/util-crypto@13.6.0

## 2.7.57
### Patch Changes

- Updated dependencies [ede4352]
- Updated dependencies [2145922]
- Updated dependencies [b017dfb]
- Updated dependencies [97a799e]
- Updated dependencies [9fc1e8a]
  - @prosopo/util-crypto@13.6.0
  - @prosopo/types@5.12.0

## 2.7.56
### Patch Changes

- Updated dependencies [254bc05]
  - @prosopo/types@5.11.1

## 2.7.55
### Patch Changes

- Updated dependencies [59b7e87]
- Updated dependencies [0c8678e]
- Updated dependencies [b77c5f4]
- Updated dependencies [dab0338]
  - @prosopo/types@5.11.0

## 2.7.54
### Patch Changes

- Updated dependencies [fda0eba]
- Updated dependencies [1728cd0]
- Updated dependencies [20542d8]
- Updated dependencies [eebe6ee]
  - @prosopo/types@5.10.2

## 2.7.53
### Patch Changes

- Updated dependencies [4c9b84b]
  - @prosopo/types@5.10.1

## 2.7.52
### Patch Changes

- Updated dependencies [a9141c3]
- Updated dependencies [a9141c3]
  - @prosopo/types@5.10.0
  - @prosopo/util-crypto@13.5.33

## 2.7.51
### Patch Changes

  - @prosopo/types@5.9.2

## 2.7.50
### Patch Changes

- Updated dependencies [a22069d]
  - @prosopo/types@5.9.1

## 2.7.49
### Patch Changes

- Updated dependencies [a606f54]
- Updated dependencies [0f23010]
  - @prosopo/types@5.9.0

## 2.7.48
### Patch Changes

- Updated dependencies [be25974]
  - @prosopo/types@5.8.5

## 2.7.47
### Patch Changes

- Updated dependencies [f4e4a83]
- Updated dependencies [c386199]
- Updated dependencies [d4e9425]
- Updated dependencies [0be8838]
  - @prosopo/types@5.8.4
  - @prosopo/util-crypto@13.5.32

## 2.7.46
### Patch Changes

- Updated dependencies [028a158]
- Updated dependencies [3958046]
- Updated dependencies [028a158]
  - @prosopo/types@5.8.3

## 2.7.45
### Patch Changes

- Updated dependencies [477b4e7]
- Updated dependencies [e4d6f06]
  - @prosopo/types@5.8.2

## 2.7.44
### Patch Changes

- Updated dependencies [0c1f301]
- Updated dependencies [32d286d]
  - @prosopo/types@5.8.1

## 2.7.43
### Patch Changes

- Updated dependencies [929d99b]
- Updated dependencies [934fa5d]
- Updated dependencies [27f525e]
- Updated dependencies [af267c2]
  - @prosopo/types@5.8.0

## 2.7.42
### Patch Changes

- Updated dependencies [6f57ee9]
- Updated dependencies [d288371]
  - @prosopo/types@5.7.0

## 2.7.41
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
  - @prosopo/types@5.6.0

## 2.7.40
### Patch Changes

- Updated dependencies [a62b994]
- Updated dependencies [a447afa]
  - @prosopo/types@5.5.3

## 2.7.39
### Patch Changes

- Updated dependencies [458cf17]
  - @prosopo/types@5.5.2

## 2.7.38
### Patch Changes

- Updated dependencies [0a88895]
  - @prosopo/types@5.5.1

## 2.7.37
### Patch Changes

- Updated dependencies [eb34de6]
  - @prosopo/types@5.5.0

## 2.7.36
### Patch Changes

- Updated dependencies [4b1cb19]
  - @prosopo/types@5.4.0

## 2.7.35
### Patch Changes

- Updated dependencies [b30ad41]
  - @prosopo/types@5.3.0

## 2.7.34
### Patch Changes

- Updated dependencies [68a9b41]
- Updated dependencies [ce5a3d7]
  - @prosopo/types@5.2.6

## 2.7.33
### Patch Changes

- Updated dependencies [6411f64]
  - @prosopo/types@5.2.5

## 2.7.32
### Patch Changes

- Updated dependencies [c629c01]
  - @prosopo/types@5.2.4

## 2.7.31
### Patch Changes

- Updated dependencies [7faca4d]
- Updated dependencies [c971ef7]
  - @prosopo/types@5.2.3

## 2.7.30
### Patch Changes

- Updated dependencies [ae475a5]
  - @prosopo/types@5.2.2

## 2.7.29
### Patch Changes

- Updated dependencies [35f640f]
  - @prosopo/types@5.2.1

## 2.7.28
### Patch Changes

- Updated dependencies [234c737]
  - @prosopo/types@5.2.0

## 2.7.27
### Patch Changes

- Updated dependencies [ee5d250]
  - @prosopo/types@5.1.2

## 2.7.26
### Patch Changes

- Updated dependencies [cec44bb]
  - @prosopo/types@5.1.1

## 2.7.25
### Patch Changes

- Updated dependencies [0def557]
  - @prosopo/types@5.1.0

## 2.7.24
### Patch Changes

- Updated dependencies [216f8cd]
  - @prosopo/types@5.0.4

## 2.7.23
### Patch Changes

- Updated dependencies [16dbab0]
- Updated dependencies [063e69d]
  - @prosopo/types@5.0.3

## 2.7.22
### Patch Changes

- Updated dependencies [d6cb841]
  - @prosopo/types@5.0.2

## 2.7.21
### Patch Changes

- Updated dependencies [2aabe73]
- Updated dependencies [bcef918]
  - @prosopo/types@5.0.1

## 2.7.20
### Patch Changes

- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [6f19cde]
  - @prosopo/types@5.0.0

## 2.7.19
### Patch Changes

- e14fce6: chore(deps): bump vite to 6.4.3 and mongoose to 8.24.1, and adjust types for the mongoose 8.24 Document/ObjectId changes
- Updated dependencies [103318c]
- Updated dependencies [270a8d8]
- Updated dependencies [e14fce6]
  - @prosopo/types@4.10.0

## 2.7.18
### Patch Changes

- Updated dependencies [a0cb39e]
  - @prosopo/types@4.9.12

## 2.7.17
### Patch Changes

- Updated dependencies [b9ca0e7]
  - @prosopo/types@4.9.11

## 2.7.16
### Patch Changes

- Updated dependencies [0a4f902]
  - @prosopo/types@4.9.10

## 2.7.15
### Patch Changes

  - @prosopo/types@4.9.9

## 2.7.14
### Patch Changes

- Updated dependencies [85e8857]
  - @prosopo/types@4.9.8

## 2.7.13
### Patch Changes

- Updated dependencies [8bde5df]
  - @prosopo/types@4.9.7

## 2.7.12
### Patch Changes

- Updated dependencies [b3f351b]
- Updated dependencies [17bc76e]
  - @prosopo/types@4.9.6

## 2.7.11
### Patch Changes

- Updated dependencies [6cb3218]
  - @prosopo/types@4.9.5

## 2.7.10
### Patch Changes

- Updated dependencies [de12b31]
- Updated dependencies [770954b]
  - @prosopo/types@4.9.4

## 2.7.9
### Patch Changes

- Updated dependencies [18d0287]
  - @prosopo/types@4.9.3

## 2.7.8
### Patch Changes

- Updated dependencies [7a434e0]
  - @prosopo/types@4.9.2

## 2.7.7
### Patch Changes

- Updated dependencies [8986976]
- Updated dependencies [970bca2]
  - @prosopo/types@4.9.1

## 2.7.6
### Patch Changes

- Updated dependencies [b9f5eca]
- Updated dependencies [d1fbde3]
- Updated dependencies [a26e9d0]
- Updated dependencies [b166037]
- Updated dependencies [1111ff2]
  - @prosopo/util-crypto@13.5.30
  - @prosopo/types@4.9.0

## 2.7.5
### Patch Changes

- Updated dependencies [12cd0a6]
- Updated dependencies [12cd0a6]
  - @prosopo/types@4.8.0

## 2.7.4
### Patch Changes

- Updated dependencies [bb98af1]
  - @prosopo/types@4.7.4

## 2.7.3
### Patch Changes

- Updated dependencies [89ab6fc]
- Updated dependencies [0f3750b]
  - @prosopo/types@4.7.3

## 2.7.2
### Patch Changes

- Updated dependencies [edcd450]
- Updated dependencies [5295c4b]
  - @prosopo/types@4.7.2

## 2.7.1
### Patch Changes

- Updated dependencies [46fedf4]
  - @prosopo/types@4.7.1

## 2.7.0
### Minor Changes

- dde23e8: Internal bot-detection signal improvements.

### Patch Changes

- Updated dependencies [3a46191]
- Updated dependencies [dde23e8]
  - @prosopo/types@4.7.0

## 2.6.31
### Patch Changes

- 642d064: Bump `@prosopo/fingerprintjs` to 5.2.0 to mirror the upstream v5.2.0
  release brought into the fork by the earlier upstream merge. Also
  aligns the fork's `@prosopo/config` devDependency with the workspace
  pin (3.3.0 → 3.3.1).
- Updated dependencies [642d064]
  - @prosopo/fingerprintjs@5.3.0

## 2.6.30
### Patch Changes

- 4aae4e6: Drop `webGlExtensions` from the FpJS visitorId source list to remove the
  1.5–2s WebGL extension/parameter walk from the account-creation critical
  path. Done at the wrapper level — `@prosopo/fingerprint` now calls
  `loadSources(sources, opts, ['webGlExtensions'])` directly instead of the
  default `FingerprintJS.load().get()`, so the fork's source list is
  unchanged. `webGlBasics` (vendor + `UNMASKED_RENDERER_WEBGL`) is kept
  because that's where most of WebGL's entropy lives; the slow extension
  walk is largely redundant with the basics + canvas signals already in the
  hash. Existing visitorIds will rotate once on first load.
  
  Also merges upstream FpJS v5.2.0 into the fork, picking up the new
  `userAgentData` entropy source, Firefox zoom fix for font preferences,
  and dep bumps.
- Updated dependencies [4aae4e6]
  - @prosopo/fingerprintjs@5.2.0

## 2.6.29
### Patch Changes

- 730c61e: Speed up captcha

## 2.6.28
### Patch Changes

- 0a38892: feat/cross-os-testing
- a8faa9a: bump license year
- 3acc333: Release 3.3.0

## 2.6.27
### Patch Changes

- 7d5eb3f: bump

## 2.6.26
### Patch Changes

- 93d92a7: little bump for publish all

## 2.6.25
### Patch Changes

- 8ee8434: bump node engines to 24 and npm version to 11
- cfee479: make @prosopo/config a dev dep

## 2.6.24
### Patch Changes

- e926831: mega mini bump for all to trigger publish all
- Updated dependencies [e926831]
  - @prosopo/config@3.1.23

## 2.6.23
### Patch Changes

- 8ce9205: Change engine requirements
- b6e98b2: Run npm audit
- Updated dependencies [8ce9205]
- Updated dependencies [df79c03]
- Updated dependencies [b6e98b2]
  - @prosopo/config@3.1.22

## 2.6.22
### Patch Changes

- Updated dependencies [b8185a4]
  - @prosopo/config@3.1.21

## 2.6.21
### Patch Changes

- Updated dependencies [1e3a838]
  - @prosopo/config@3.1.20

## 2.6.20
### Patch Changes

- 5659b24: Release 3.4.4
- Updated dependencies [5659b24]
  - @prosopo/config@3.1.19

## 2.6.19
### Patch Changes

- 50c4120: Release 3.4.3
- Updated dependencies [50c4120]
  - @prosopo/config@3.1.18

## 2.6.18
### Patch Changes

- 618703f: Release 3.4.2
- Updated dependencies [618703f]
  - @prosopo/config@3.1.17

## 2.6.17
### Patch Changes

- 11303d9: Release 3.4.0
- 18cb28b: Release 3.4.1
- Updated dependencies [11303d9]
- Updated dependencies [18cb28b]
  - @prosopo/config@3.1.16

## 2.6.16
### Patch Changes

- f3f7aec: Release 3.4.0
- Updated dependencies [f3f7aec]
  - @prosopo/config@3.1.15

## 2.6.15
### Patch Changes

- Release 3.3.1
- 0824221: Release 3.2.4
- Updated dependencies
- Updated dependencies [0824221]
  - @prosopo/config@3.1.14

## 2.6.14
### Patch Changes

- 008d112: Release 3.3.0
- Updated dependencies [008d112]
  - @prosopo/config@3.1.13

## 2.6.13
### Patch Changes

- 0824221: Release 3.2.4
- Updated dependencies [0824221]
  - @prosopo/config@3.1.12

## 2.6.12
### Patch Changes

- 1a23649: Release 3.2.3
- Updated dependencies [1a23649]
  - @prosopo/config@3.1.11

## 2.6.11
### Patch Changes

- 657a827: Release 3.2.2
- Updated dependencies [657a827]
  - @prosopo/config@3.1.10

## 2.6.10
### Patch Changes

- 4440947: fix type-only tsc compilation
- 7bdaca6: Release 3.2.1
- Updated dependencies [4440947]
- Updated dependencies [7bdaca6]
- Updated dependencies [809b984]
- Updated dependencies [809b984]
  - @prosopo/config@3.1.9

## 2.6.9
### Patch Changes

- 6fe8570: Release 3.2.0
- Updated dependencies [6fe8570]
  - @prosopo/config@3.1.8

## 2.6.8
### Patch Changes

- f304be9: Release 3.1.13
- Updated dependencies [f304be9]
  - @prosopo/config@3.1.7

## 2.6.7
### Patch Changes

- Updated dependencies [9eed772]
  - @prosopo/config@3.1.6

## 2.6.6
### Patch Changes

- 6960643: lint detect missing and unneccessary imports

## 2.6.5
### Patch Changes

- Updated dependencies [30e7d4d]
  - @prosopo/config@3.1.5

## 2.6.4
### Patch Changes

- Updated dependencies [44ffda2]
- Updated dependencies [a49b538]
  - @prosopo/config@3.1.4

## 2.6.3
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
  - @prosopo/config@3.1.3

## 2.6.2
### Patch Changes

- eb71691: configure typecheck before bundle for vue packages
- eb71691: make typecheck script always recompile
- Updated dependencies [eb71691]
- Updated dependencies [eb71691]
  - @prosopo/config@3.1.2

## 2.6.1
### Patch Changes

- 3573f0b: fix npm scripts bundle command
- 3573f0b: build using vite, typecheck using tsc
- efd8102: Add tests for unwrap error helper
- 3573f0b: standardise all vite based npm scripts for bundling
- Updated dependencies [3573f0b]
- Updated dependencies [3573f0b]
- Updated dependencies [3573f0b]
- Updated dependencies [2d0dd8a]
  - @prosopo/config@3.1.1

## 2.6.0

### Minor Changes

- a0bfc8a: bump all pkg versions since independent versioning applied
