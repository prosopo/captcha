# @prosopo/api

## 4.13.7
### Patch Changes

- 7b8e109: When the widget cannot start its bot detector, it now says why. The frictionless request that goes out with an empty token carries the step that failed (the bundle request, a response with no bundle, or the page refusing to run the bundle), the error message, and any Content-Security-Policy directive the page reported blocking it. The provider stores this on the session.
  
  Before this, a site whose page stopped the detector loading looked the same as a client that skipped it on purpose. Its visitors got an image captcha on every visit with no behaviour data, and the only trace of the cause was in each visitor's browser console.
- Updated dependencies [7b8e109]
- Updated dependencies [355efd3]
- Updated dependencies [070a7ed]
  - @prosopo/types@5.42.5
  - @prosopo/util@3.8.3

## 4.13.6
### Patch Changes

- Updated dependencies [8656ae9]
- Updated dependencies [37ff30a]
  - @prosopo/types@5.42.4

## 4.13.5
### Patch Changes

- a0a331a: Tighten how solves are recorded and how tokens are verified.
  
  - A PoW solve that is sent on to a further challenge is now stored as escalated, so its token no longer verifies. It is only marked approved if no further challenge is served after all.
  - A PoW challenge can now be submitted only once, even when several submits arrive at the same moment, and a late submit can no longer mark an already verified token as unverified again.
  - An image challenge now remembers which site it was issued for, and a solution sent in for a different site is refused. Challenges issued before this release are still accepted.
  - PoW, puzzle, icon-order and audio submits are refused when the site key in the request is not the one the challenge was issued for.
  - Verifying an authenticated session now applies the site's block-at-verify access rules, like the other token types, and refuses sessions older than 10 minutes. In invisible mode the widget gets a fresh session instead of issuing a token from an old one, and still hands the site its token.
  - When a provider is in maintenance mode, verify still checks the site's signature before approving.
  - Self-hosted siteverify now gives a forwarded verify a deadline inside its own time budget, and answers not verified, instead of approving, when the provider it forwarded to does not answer in time.
- Updated dependencies [aef11df]
- Updated dependencies [a0a331a]
  - @prosopo/types@5.42.3

## 4.13.4
### Patch Changes

- Updated dependencies [0d40796]
  - @prosopo/types@5.42.2

## 4.13.3
### Patch Changes

- Updated dependencies [de615ad]
- Updated dependencies [4d89269]
  - @prosopo/types@5.42.1

## 4.13.2
### Patch Changes

- Updated dependencies [abda5b1]
  - @prosopo/types@5.42.0

## 4.13.1
### Patch Changes

- Updated dependencies [81c3d08]
  - @prosopo/types@5.41.0

## 4.13.0
### Minor Changes

- 7737f83: Providers run `wasm` decision machines and report which runtimes they support.

### Patch Changes

- Updated dependencies [7737f83]
  - @prosopo/types@5.40.0

## 4.12.1
### Patch Changes

- Updated dependencies [a7b2c42]
- Updated dependencies [f5d1c3d]
- Updated dependencies [9aca715]
  - @prosopo/types@5.39.0

## 4.12.0
### Minor Changes

- cd7675f: Decision machines can call WebAssembly modules uploaded through the admin API.

### Patch Changes

- Updated dependencies [cd7675f]
- Updated dependencies [dab9014]
- Updated dependencies [0d590bc]
- Updated dependencies [555198b]
- Updated dependencies [7c8754d]
  - @prosopo/types@5.38.0

## 4.11.14
### Patch Changes

- Updated dependencies [26150e5]
- Updated dependencies [256d73d]
- Updated dependencies [4e10911]
- Updated dependencies [d313dc4]
  - @prosopo/types@5.37.0
  - @prosopo/util@3.8.2

## 4.11.13
### Patch Changes

- Updated dependencies [fbf5921]
- Updated dependencies [4f0039f]
- Updated dependencies [663539c]
  - @prosopo/types@5.36.0
  - @prosopo/util@3.8.1

## 4.11.12
### Patch Changes

- Updated dependencies [1e3f6c3]
- Updated dependencies [91be3de]
- Updated dependencies [acdbc58]
- Updated dependencies [db707a9]
  - @prosopo/types@5.35.0
  - @prosopo/util@3.8.0

## 4.11.11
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

## 4.11.10
### Patch Changes

- Updated dependencies [8ae0d52]
- Updated dependencies [2259e3a]
- Updated dependencies [32fe779]
- Updated dependencies [2d029db]
  - @prosopo/types@5.33.0

## 4.11.9
### Patch Changes

- Updated dependencies [820cfb4]
  - @prosopo/types@5.32.7

## 4.11.8
### Patch Changes

- Updated dependencies [869afe9]
  - @prosopo/types@5.32.6

## 4.11.7
### Patch Changes

- Updated dependencies [39f7f5d]
- Updated dependencies [72a65e0]
  - @prosopo/types@5.32.5

## 4.11.6
### Patch Changes

- Updated dependencies [84cc501]
- Updated dependencies [73f2e14]
  - @prosopo/types@5.32.4

## 4.11.5
### Patch Changes

- Updated dependencies [2fa0548]
- Updated dependencies [1a51d8b]
  - @prosopo/types@5.32.3

## 4.11.4
### Patch Changes

- Updated dependencies [da603f4]
  - @prosopo/types@5.32.2

## 4.11.3
### Patch Changes

- Updated dependencies [a06ca60]
  - @prosopo/types@5.32.1

## 4.11.2
### Patch Changes

- Updated dependencies [55da81f]
  - @prosopo/types@5.32.0

## 4.11.1
### Patch Changes

- Updated dependencies [1f29d99]
- Updated dependencies [adabe50]
  - @prosopo/types@5.31.0

## 4.11.0
### Minor Changes

- b877bd4: Check where a browser's WebRTC traffic comes from. When a provider runs the stun-probe sidecar, it gives the widget a STUN address. The widget gathers WebRTC candidates while detection runs and sends them with the frictionless request. The provider asks stun-probe whether the STUN request really arrived and from which address, and stores the result on the session. A mismatch with the HTTP address means the HTTP traffic went through a proxy that the UDP traffic skipped. Only the outcome and the leaked address's network are stored, never the address. Nothing routes on it yet.

### Patch Changes

- Updated dependencies [a7a60f4]
- Updated dependencies [b877bd4]
  - @prosopo/types@5.30.0

## 4.10.4
### Patch Changes

- Updated dependencies [93620d4]
  - @prosopo/types@5.29.1

## 4.10.3
### Patch Changes

- 89c3078: The widget now sends the behavioural readings it has already gathered with the frictionless request, not only with the solution. The provider reads them with the same detector bundle it uses at submit and stores the device readings on the session, so a phone's first puzzle gets the touch sizing instead of waiting for a solve to report the touch screen. Readings that are missing or cannot be read leave the session as it was, and never fail the request.
- f7e7ea0: Add puzzle renderer version 2, record the renderer version on each puzzle, and deliver the puzzle piece inside the board image.
- Updated dependencies [88aa878]
- Updated dependencies [89c3078]
- Updated dependencies [206235c]
- Updated dependencies [5345619]
- Updated dependencies [2e606df]
- Updated dependencies [f7e7ea0]
- Updated dependencies [8c68a26]
- Updated dependencies [c677fb6]
  - @prosopo/types@5.29.0
  - @prosopo/util@3.7.1

## 4.10.2
### Patch Changes

- Updated dependencies [624db1a]
  - @prosopo/types@5.28.2

## 4.10.1
### Patch Changes

- Updated dependencies [b2e3f27]
  - @prosopo/types@5.28.1

## 4.10.0
### Minor Changes

- fc89f02: Site bypass keys: a browser carrying a site's bypass key skips the CAPTCHA on that site.
  
  The widget reads a `prosopo_bypass_key` cookie from the page and sends it with the frictionless request. The provider
  hashes it (SHA-256) and adds the hash to the request's user scope as `bypassKeyHash`, a new access-rule field. A
  site-scoped Allow rule carrying that hash then takes the existing authenticated fast path, so the visitor gets an
  `authenticated` token without a challenge, and verification still requires the visitor's IP. Rules only ever hold the
  hash, never the key.
  
  A reused frictionless session is now also evicted when an Allow rule matches and the cached session is not already
  authenticated, so a visitor who loaded the page before adding a key, or before an IP Allow rule was created, is not
  left on the old challenge.

### Patch Changes

- Updated dependencies [2732f63]
- Updated dependencies [fc89f02]
  - @prosopo/util@3.7.0
  - @prosopo/types@5.28.0

## 4.9.2
### Patch Changes

- Updated dependencies [e1cb7f4]
- Updated dependencies [7caad4c]
- Updated dependencies [6b96e77]
- Updated dependencies [a191c21]
  - @prosopo/types@5.27.0
  - @prosopo/util@3.6.1

## 4.9.1
### Patch Changes

- 1ba238e: Add `joinUrl` and `stripTrailingSlashes` to `@prosopo/util` and use them instead of each package's own slash handling, so a base URL ending in `/` no longer produces a `//` path.
- Updated dependencies [d9520ea]
- Updated dependencies [1ba238e]
  - @prosopo/types@5.26.0
  - @prosopo/util@3.6.0

## 4.9.0
### Minor Changes

- 007f43c: A puzzle served after a wrong answer is now judged on the device the failed solve showed, and an escalation's solve readings are no longer dropped.
  
  - After a wrong puzzle answer, the widget names the failed challenge in a new `retryOf` field on the next `/frictionless` request. `BotDetectionFunction` and `ProviderApi.getFrictionlessCaptcha` take it as a new trailing argument.
  - The provider carries the failed solve's device readings onto the new session only when its own record of that puzzle shows the same client: same site, user account and exact IP address, identical user agent and TLS fingerprint, and a solve that was submitted and failed. The readings come from that solve's own behavioural payload, and each failed puzzle can be followed once (`claimPuzzleCaptchaRetry`). Anything else is ignored.
  - `createSession` now persists `solveDevice`. It was missing from the session's field list, so a PoW escalation's solve readings never reached the challenge they were meant to size.

### Patch Changes

- Updated dependencies [b80b627]
- Updated dependencies [007f43c]
  - @prosopo/types@5.25.0

## 4.8.7
### Patch Changes

- 7c58be4: Finish the puzzle refresh and switch-to-image work.
  
  - A user who switched their puzzle to an image now keeps the image when they refresh it. Before, a plain refresh handed the puzzle straight back.
  - That image now has a puzzle-piece button to go back to the puzzle. It is only offered on an image the user chose themselves, and only while going back would not run into the three-refresh limit. Going back only drops the user's choice: if routing would serve an image anyway, they still get the image.
  - A refresh only extends a chain started by the same user, IP and site, so nobody can borrow someone else's refresh count or switch.
  - Sites pinned to puzzle now record refreshes too. The three-refresh switch to image applies to them only when the superadmin puzzle-to-image switch is on, since they chose puzzle on purpose.
  - Routing machines now receive `input.refresh` (`count` and `afterMs`) on a refresh, so rules can act on how often and how fast a user refreshes.
  - New widget string `WIDGET.SWITCH_TO_PUZZLE`, translated into every locale. The puzzle's switch button is now a shared `mountChallengeSwitchButton` with an image or puzzle icon.
- cdea91f: Stop malformed input from turning into silent wrong values or unhandled throws. Numbers from env vars, headers, request fields and CLI flags are now parsed strictly: "12abc" is no longer read as 12, and an empty string is no longer read as 0. A bad request timestamp now gets a 400 response instead of a 500 or NaN. JSON reads name the file or source that was bad, and JSON writes no longer throw on bigints. Composite IP addresses and dates that cannot be read are now rejected instead of crashing or slipping through as an Invalid Date.
- Updated dependencies [91ef450]
- Updated dependencies [7c58be4]
- Updated dependencies [cdea91f]
- Updated dependencies [f679760]
- Updated dependencies [cf9a1bb]
- Updated dependencies [cdea91f]
- Updated dependencies [ec4ed10]
  - @prosopo/types@5.24.0
  - @prosopo/util@3.5.0

## 4.8.6
### Patch Changes

- Updated dependencies [bea67d6]
  - @prosopo/types@5.23.1

## 4.8.5
### Patch Changes

- Updated dependencies [ae0fc8d]
- Updated dependencies [77fdb57]
  - @prosopo/types@5.23.0

## 4.8.4
### Patch Changes

- Updated dependencies [8bf0957]
  - @prosopo/types@5.22.0

## 4.8.3
### Patch Changes

- Updated dependencies [b18a733]
- Updated dependencies [fb7e3ec]
- Updated dependencies [25a151e]
  - @prosopo/types@5.21.0

## 4.8.2
### Patch Changes

- Updated dependencies [23ef59a]
- Updated dependencies [b52263f]
  - @prosopo/types@5.20.2

## 4.8.1
### Patch Changes

- Updated dependencies [f019ec4]
  - @prosopo/types@5.20.1

## 4.8.0
### Minor Changes

- 78107d9: Record the fingerprint summary, and with it the device bucket, for every captcha type rather than only PoW.
  
  The proof of fingerprint was only built by the PoW widget and only read when a PoW solution was submitted, so sessions served a puzzle or an image never had a bucket. About half of puzzle drags could only be given one by finding a PoW the same account had solved.
  
  The widget now sends the proof with the frictionless request, best-effort and capped at a second so it never delays the captcha. The provider verifies and summarises it once, stores the summary on the session, and the PoW, puzzle and image records copy it from there. Escalation sessions inherit it. A proof sent with a PoW solution still replaces the one from the frictionless request.
  
  The summary is only recorded at the frictionless step, not passed to the routing machine there, so existing `deviceBucket` counter rules keep firing where they did before.

### Patch Changes

- d6cc6fe: Pages with more than one widget no longer make every widget after the first fail with `No session found`. The provider hands the same live session to every /frictionless call from one user, IP and site key, and the first challenge used it up, so each later widget got a 400 and had to fetch a new session; clicking several at once could run a widget out of retries and reset it. Each widget now sends a slot number (0, 1, 2, … in page order, capped at 15) and the provider keeps one session per slot. The first widget keeps the old dedup key, so single-widget pages are unchanged, and a reload still reuses each widget's own session.
- Updated dependencies [1966fc1]
- Updated dependencies [c69b636]
- Updated dependencies [78107d9]
- Updated dependencies [d6cc6fe]
- Updated dependencies [77bd891]
- Updated dependencies [76b6edd]
  - @prosopo/types@5.20.0

## 4.7.7
### Patch Changes

- 2086040: Each kind of build now writes to its own folder under dist: dist/esm (vite ESM), dist/cjs (vite CommonJS), dist/types (declarations), dist/tsc (plain tsc), dist/bundle and dist/bundle-webpack (bundles) and dist/native (the Rust addons). Turbo caches each folder separately, so building one variant no longer overwrites or invalidates another. Package exports point at the new folders; anything importing a file from dist by path has to add the variant folder.
  
  The Rust addons are no longer committed. They are built into dist/native, in debug for development and tests and fully optimised when NODE_ENV=production, so building them now needs a Rust toolchain.
  
  Code that found the repo root or its certificates by climbing a fixed number of folders up from its own file now starts from its package's folder instead (new `packageDir` in @prosopo/util/node). The fixed count stopped working once the build output moved one folder deeper.
- Updated dependencies [2086040]
- Updated dependencies [915f30b]
  - @prosopo/types@5.19.0

## 4.7.6
### Patch Changes

- Updated dependencies [159766a]
  - @prosopo/types@5.18.0

## 4.7.5
### Patch Changes

  - @prosopo/types@5.17.1

## 4.7.4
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
  - @prosopo/types@5.17.0

## 4.7.3
### Patch Changes

  - @prosopo/types@5.16.3

## 4.7.2
### Patch Changes

- Updated dependencies [03df637]
  - @prosopo/types@5.16.2

## 4.7.1
### Patch Changes

  - @prosopo/types@5.16.1

## 4.7.0
### Minor Changes

- 6b11b15: The widget now tells the provider which language to use, so the challenge text comes back in the user's language.
  
  - The widget sends its language in a `Prosopo-Lang` header on every provider request. It uses the site's `data-language` if set, otherwise the browser's languages. The browser's own `Accept-Language` is left untouched, so bot detection still sees the real value.
  - `data-language` may list several codes (`"xx, tr"`). The first one we support wins. If none are supported, the widget uses the browser's language instead of English.
  - The provider picks `?lng=`, then `Prosopo-Lang`, then `Accept-Language`, then English.
  - A variant uses its parent's catalogue (`zh-SG` → `zh`, `pt-PT` → `pt`). Traditional Chinese (`zh-TW`, `zh-HK`, `zh-Hant`) skips the Simplified `zh` catalogue and moves on to the reader's next language. `nb`/`nn` map to `no`, `in` to `id` and `jw` to `jv`.
  - The widget no longer reads or writes an `i18next` cookie or local storage key on the host site.
  - `ApiClient`/`ProviderApi` take optional default headers as a 4th constructor argument.

### Patch Changes

- Updated dependencies [f8eddf7]
  - @prosopo/types@5.16.0

## 4.6.1
### Patch Changes

- Updated dependencies [1f36456]
- Updated dependencies [0e02b4b]
  - @prosopo/types@5.15.1

## 4.6.0
### Minor Changes

- 4570692: Let a user swap the puzzle captcha for an image challenge, on sites where Prosopo has switched it on.
  
  Sites get a new staff-only setting, `widgetFeatureFlags.puzzleImageSwitch`. It is off by default and has no stored default. When it is on and the site allows image challenges, the puzzle response says `imageSwitchAvailable: true`. The puzzle then shows a small grid icon next to its title, with a "Switch to an image challenge" tooltip on hover or keyboard focus. After two wrong answers or refreshes in a row, the icon fills with the primary colour and its tooltip shows without a hover, because a touch screen has no hover. The tooltip goes away once the user starts moving the piece.
  
  Pressing it re-mints the session the same way refresh does, with `switchToImage: true`. The provider only honours that when the request is a refresh of a puzzle session on the same site and the switch is on. The new session is then an image challenge with reason `PUZZLE_USER_SWITCH`. Like the refresh limit, it only ever moves from puzzle to image, so a client that fakes the request can only make its own challenge harder.
  
  Also fixes a wrong puzzle answer restarting the whole widget. The user was sent back to the checkbox instead of getting a new puzzle with "Not quite — try again", and a wasted `/frictionless` request went out. The puzzle now retries in place.

### Patch Changes

- Updated dependencies [4570692]
  - @prosopo/types@5.15.0

## 4.5.0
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

## 4.4.0
### Minor Changes

- dcb691b: Add a refresh control to the puzzle captcha.
  
  A user who can't solve the puzzle they were given can now ask for a different one, from a button in the puzzle's header. The replacement comes through a new frictionless session, like a wrong answer already does.
  
  The widget tells the provider which session was refreshed (`refreshOf`). The provider then records `refreshOf`, `refreshCount` and `refreshedAfterMs` on the new session, so refresh behaviour can be scored later. After three refreshes in a row it serves an image challenge instead, with reason `PUZZLE_REFRESH_LIMIT`. It only does this if the site has image enabled. The switch only goes from puzzle to image, so a client that lies about its refreshes can only make its own challenge harder. A client that leaves the field out gets a normal session, the same as reloading the page.
  
  The image widget's reload button now reports itself as a refresh too. That way a user who was moved onto image isn't sent back to the puzzle by their next reload.

### Patch Changes

- Updated dependencies [1c13037]
- Updated dependencies [f961dab]
- Updated dependencies [7d57d2a]
- Updated dependencies [dcb691b]
- Updated dependencies [80b7780]
- Updated dependencies [dd4c27c]
  - @prosopo/types@5.13.0

## 4.3.8
### Patch Changes

- Updated dependencies [ede4352]
- Updated dependencies [2145922]
  - @prosopo/types@5.12.0

## 4.3.7
### Patch Changes

- Updated dependencies [254bc05]
  - @prosopo/types@5.11.1

## 4.3.6
### Patch Changes

- dab0338: A site owner's `isVerified` call no longer hangs when the provider stops answering. Requests from `@prosopo/api` clients can now carry a timeout, and `@prosopo/server` sets one of 10 seconds for its verify calls. You can change it with the new `providerRequestTimeoutMs` config option. When the timeout fires, `isVerified` throws `API.BAD_REQUEST` with code 504 and the user is not verified. Before, the call waited for the platform default of about 300 seconds. Browser clients keep their current behaviour.
- Updated dependencies [59b7e87]
- Updated dependencies [0c8678e]
- Updated dependencies [b77c5f4]
- Updated dependencies [dab0338]
  - @prosopo/types@5.11.0

## 4.3.5
### Patch Changes

- Updated dependencies [fda0eba]
- Updated dependencies [1728cd0]
- Updated dependencies [20542d8]
- Updated dependencies [eebe6ee]
  - @prosopo/types@5.10.2

## 4.3.4
### Patch Changes

- Updated dependencies [4c9b84b]
  - @prosopo/types@5.10.1

## 4.3.3
### Patch Changes

- Updated dependencies [a9141c3]
  - @prosopo/types@5.10.0

## 4.3.2
### Patch Changes

  - @prosopo/types@5.9.2

## 4.3.1
### Patch Changes

- Updated dependencies [a22069d]
  - @prosopo/types@5.9.1

## 4.3.0
### Minor Changes

- 0f23010: Correlate captcha sessions with Prosopo Protect sessions on sites that run both.
  
  Protect's challenge page already renders the widget with `data-sessionid=<its session id>`, so captchas served from the interstitial can be matched back to the Protect session. A widget the site embeds itself — on its own pages — had no way to know that id, so those sessions could not be matched to anything.
  
  The widget now falls back to reading Protect's session id from the page (`window.prosopo_protect.jti`, or the `prosopo_session` cookie Protect sets on the site's domain) when the site has not supplied a session id of its own. A session id the site does supply always wins, so nothing changes for sites that use the field themselves, and sites without Protect are unaffected. Only the id is read — the session token that shares the cookie never leaves the page.
  
  Two gaps in the existing field are closed alongside it: the widget now sends the session id when it first asks for a captcha rather than only when submitting a solution, and the provider records it on the session at that point. Previously a session that was allowed without a challenge, or abandoned before the user solved one, carried no session id at all. An escalated session now inherits the id from the session it escalated from.

### Patch Changes

- Updated dependencies [a606f54]
- Updated dependencies [0f23010]
  - @prosopo/types@5.9.0

## 4.2.5
### Patch Changes

- Updated dependencies [be25974]
  - @prosopo/types@5.8.5

## 4.2.4
### Patch Changes

- Updated dependencies [f4e4a83]
- Updated dependencies [c386199]
- Updated dependencies [d4e9425]
- Updated dependencies [0be8838]
  - @prosopo/types@5.8.4

## 4.2.3
### Patch Changes

- Updated dependencies [028a158]
- Updated dependencies [3958046]
- Updated dependencies [028a158]
  - @prosopo/types@5.8.3

## 4.2.2
### Patch Changes

- Updated dependencies [477b4e7]
- Updated dependencies [e4d6f06]
  - @prosopo/types@5.8.2

## 4.2.1
### Patch Changes

- Updated dependencies [0c1f301]
- Updated dependencies [32d286d]
  - @prosopo/types@5.8.1

## 4.2.0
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

## 4.1.6
### Patch Changes

- Updated dependencies [6f57ee9]
- Updated dependencies [d288371]
  - @prosopo/types@5.7.0

## 4.1.5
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
  - @prosopo/types@5.6.0

## 4.1.4
### Patch Changes

- Updated dependencies [a62b994]
- Updated dependencies [a447afa]
  - @prosopo/types@5.5.3

## 4.1.3
### Patch Changes

- Updated dependencies [458cf17]
  - @prosopo/types@5.5.2

## 4.1.2
### Patch Changes

- Updated dependencies [0a88895]
  - @prosopo/types@5.5.1

## 4.1.1
### Patch Changes

- Updated dependencies [eb34de6]
  - @prosopo/types@5.5.0

## 4.1.0
### Minor Changes

- 4b1cb19: Correlate a site-supplied session id across render and verify.
  
  A site can now hand the widget its own session identifier — Protect's JTI, or any per-user session id it already holds — and have the provider confirm at verify time that the token was earned in that same session. Render it with `data-sessionid="..."` or `renderOptions.sessionId`, resolved the same way `mode` and `language` already are, so implicit, explicit and invisible-button renders all pick it up. Pass the same value as the new trailing `clientSessionId` argument to `ProsopoServer.isVerified`.
  
  The widget attaches it to the solution as `clientMetaData.clientSessionId`. It is persisted on the captcha record (PoW, puzzle and image alike) and mirrored to a new top-level `clientMetaData` key on the session record — an object rather than a flat field, because more render-time metadata is expected to land there. It survives the PoW→image/puzzle escalation handoff, since the escalated widget is mounted with the same config.
  
  At verify, when the value is supplied and the solve does not carry exactly that value — including carrying none at all, which is what a token minted outside the site's session looks like — the token is disapproved with the new `ResultReason.CLIENT_SESSION_MISMATCH` (`API.CLIENT_SESSION_MISMATCH`, translated in all 31 locales), recorded on both the captcha record and the session.
  
  Omitting the id preserves existing behaviour, so this is opt-in and backward compatible. The verify request field is `clientSessionId` rather than `sessionId` because `VerificationResponse.sessionId` already means the provider's own frictionless session; same-named request and response fields meaning different things would be a trap for integrators.

### Patch Changes

- Updated dependencies [4b1cb19]
  - @prosopo/types@5.4.0

## 4.0.15
### Patch Changes

- Updated dependencies [b30ad41]
  - @prosopo/types@5.3.0

## 4.0.14
### Patch Changes

- Updated dependencies [68a9b41]
- Updated dependencies [ce5a3d7]
  - @prosopo/types@5.2.6

## 4.0.13
### Patch Changes

- Updated dependencies [6411f64]
  - @prosopo/types@5.2.5

## 4.0.12
### Patch Changes

- Updated dependencies [c629c01]
  - @prosopo/types@5.2.4

## 4.0.11
### Patch Changes

- Updated dependencies [7faca4d]
- Updated dependencies [c971ef7]
  - @prosopo/types@5.2.3

## 4.0.10
### Patch Changes

- Updated dependencies [ae475a5]
  - @prosopo/types@5.2.2

## 4.0.9
### Patch Changes

- Updated dependencies [35f640f]
  - @prosopo/types@5.2.1

## 4.0.8
### Patch Changes

- Updated dependencies [234c737]
  - @prosopo/types@5.2.0

## 4.0.7
### Patch Changes

- Updated dependencies [ee5d250]
  - @prosopo/types@5.1.2

## 4.0.6
### Patch Changes

- Updated dependencies [cec44bb]
  - @prosopo/types@5.1.1

## 4.0.5
### Patch Changes

- Updated dependencies [0def557]
  - @prosopo/types@5.1.0

## 4.0.4
### Patch Changes

- Updated dependencies [216f8cd]
  - @prosopo/types@5.0.4

## 4.0.3
### Patch Changes

- Updated dependencies [16dbab0]
- Updated dependencies [063e69d]
  - @prosopo/types@5.0.3

## 4.0.2
### Patch Changes

- Updated dependencies [d6cb841]
  - @prosopo/types@5.0.2

## 4.0.1
### Patch Changes

- 2aabe73: Remove the client-controlled `detectorUnavailable` frictionless bypass. A client could set the flag and be handed a PoW challenge without any detection running. The flag is gone from the wire format, the API client and the widget; the only remaining bypasses are provider-side (maintenance mode, empty detector bundle pool).
  
  The frictionless decision machine now gates on payload presence after the access-rule ladder: no token serves a 3-round image captcha, a token without its head hash serves a 2-round one.
- Updated dependencies [2aabe73]
- Updated dependencies [bcef918]
  - @prosopo/types@5.0.1

## 4.0.0
### Major Changes

- 787017b: chore(detector): remove the legacy detector-key rotation machinery
  
  Nothing has read these keys since the detector moved to per-session provider
  bundles — the decrypt paths resolve a bundle's own keypair instead. Rotating
  them was already a no-op, so the whole surface is removed rather than left
  looking live.
  
  **Breaking — the admin API loses two endpoints:**
  
  - `POST /v1/prosopo/provider/admin/detector/update` (`AdminApiPaths.UpdateDetectorKey`)
  - `POST /v1/prosopo/provider/admin/detector/remove` (`AdminApiPaths.RemoveDetectorKey`)
  
  Also removed: `ProviderApi.updateDetectorKey` / `.removeDetectorKey`;
  `ClientTaskManager.updateDetectorKey` / `.removeDetectorKey`;
  `IProviderDatabase.storeDetectorKey` / `.getDetectorKeys` / `.removeDetectorKey`;
  the `detector` Mongo collection and its `DetectorRecordSchema` / `DetectorSchema`
  / `DetectorKey` types; the `UpdateDetectorKeyBody` / `RemoveDetectorKeyBodySpec`
  / `UpdateDetectorKeyResponse` API types; and the rate-limit config for both
  paths.
  
  The `detector` collection itself is left in place on existing deployments — no
  migration drops it. It can be dropped manually once the pool rollout is
  confirmed.

### Minor Changes

- 787017b: feat(detector): serve the detector only from per-session provider bundles; PoW fallback
  
  The detector now lives ONLY in the provider-served, precomputed pool bundles — there is no detector bundled into the widget and no legacy detector-key pool. Each session's bundle encrypts everything it produces (bot score, SIMD readings, behavioural data) with its own RSA keypair + inner ChaCha20-Poly1305 cipher; the provider decrypts each payload with that exact bundle, resolved per session.
  
  - `DetectorBundlePool`: loads precomputed `{id}.js`/`{id}.json` bundle pairs from disk, uniform-random per-session selection, hot-swap `replace()` for the admin push channel.
  - The pool is ALWAYS initialised at boot (a missing/empty dir yields an empty pool), collapsing the old three states into two: bundles present ⇒ per-session serving; no bundles ⇒ always PoW.
  - Redis short-TTL `detectorSessionId → bundleId` binding; the resolved `bundleId` is promoted onto the durable session record so later hops (SIMD attach, PoW/puzzle/image solution submit) decrypt with the same bundle.
  - Client: removed the inlined `@prosopo/detector` runtime import (now type-only). When no provider bundle can be obtained/run, the client signals `detectorUnavailable` and the provider serves a PoW challenge.
  - All server decrypt paths (score, SIMD readings, behavioural data) resolve the session's bundle and pass its inner cipher; the legacy key-pool brute force and its env fallback are removed from the detection paths. Decrypt failures fail closed (treated as bot ⇒ PoW).

### Patch Changes

- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [6f19cde]
  - @prosopo/types@5.0.0

## 3.5.21
### Patch Changes

- 1e0cf14: Add unit and type tests for the provider API client: transport behaviour (JSON error bodies vs transport errors, 400 handling, parse failures, header merging), the in-flight challenge de-duplication, every client and admin endpoint's path, body and headers, and the frictionless honeypot meta header. 128 tests, 100% statement, branch, function and line coverage. No behaviour changes.

## 3.5.20
### Patch Changes

- e14fce6: chore(deps): bump vite to 6.4.3 and mongoose to 8.24.1, and adjust types for the mongoose 8.24 Document/ObjectId changes
- Updated dependencies [103318c]
- Updated dependencies [270a8d8]
- Updated dependencies [e14fce6]
  - @prosopo/types@4.10.0

## 3.5.19
### Patch Changes

- Updated dependencies [a0cb39e]
  - @prosopo/types@4.9.12

## 3.5.18
### Patch Changes

- Updated dependencies [b9ca0e7]
  - @prosopo/types@4.9.11

## 3.5.17
### Patch Changes

- Updated dependencies [0a4f902]
  - @prosopo/types@4.9.10

## 3.5.16
### Patch Changes

  - @prosopo/types@4.9.9

## 3.5.15
### Patch Changes

- 85e8857: Record both the top-frame URL and the widget's own iframe URL on frictionless sessions.
  
  Previously the client only sent one field (`currentUrl`), which for embedded widgets resolved to the top-frame URL — so we lost visibility into which iframe endpoint the session was actually loaded through. Now the client sends both:
  
  - `currentUrl`: the top-frame URL (same resolution rules as before — same-origin iframes read `window.top.location.href` directly; cross-origin iframes fall back to `document.referrer`).
  - `iframeUrl`: the widget's own frame URL when embedded. Undefined when the widget IS the top frame (nothing to distinguish).
  
  Both fields are sanitised client- and server-side (origin + path only; query string, fragment and any embedded credentials stripped). The provider persists both on the `Session` record and re-uses them on post-PoW escalation sessions. Only `currentUrl` is gated in the frictionless decision machine (unchanged — missing `currentUrl` still forces an image captcha); `iframeUrl` is recorded for analytics.
  
  Both fields are also surfaced to the decision machines as raw signals: `RoutingMachineRawSignals` gains an optional `iframeUrl` populated from the freshly decrypted frictionless payload on the `route` phase, from the persisted Session record on the `postPow` phase, and from the cached Session in the dedup replay path — matching how `currentUrl` is already threaded through.
  
  Additionally, sessions carry a new computed boolean `isProtect`, set at session-creation time when the widget iframe was served from `protect.<tenant>` and embedded in a page on the same tenant (subdomain-of matching, dot-boundary safe — see `isProtectDeployment` in `@prosopo/util`). Persisted only when true (same pattern as `isEscalation`) and backed by a sparse `{isProtect, createdAt}` index so analytics can cheaply retrieve Protect sessions without re-parsing URLs. Post-PoW escalation sessions inherit the flag from the origin session.
- Updated dependencies [85e8857]
  - @prosopo/types@4.9.8

## 3.5.14
### Patch Changes

- Updated dependencies [8bde5df]
  - @prosopo/types@4.9.7

## 3.5.13
### Patch Changes

- Updated dependencies [b3f351b]
- Updated dependencies [17bc76e]
  - @prosopo/types@4.9.6

## 3.5.12
### Patch Changes

- Updated dependencies [6cb3218]
  - @prosopo/types@4.9.5

## 3.5.11
### Patch Changes

- Updated dependencies [de12b31]
- Updated dependencies [770954b]
  - @prosopo/types@4.9.4

## 3.5.10
### Patch Changes

- Updated dependencies [18d0287]
  - @prosopo/types@4.9.3

## 3.5.9
### Patch Changes

- 8814425: fix(api,procaptcha-frictionless): collapse the WKWebView "No session found" mount storm. Two independent client-side amplifiers were stacking to produce a cascade of `CAPTCHA.NO_SESSION_FOUND` errors during the frictionless → PoW hand-off in iPhone WKWebView.
  
  - `ProcaptchaFrictionless`'s outer `useEffect` depended on `[config, callbacks, detectBot, config.language]`. Host pages that recreate the `callbacks` object on every render (the common React pattern) refired the effect on each parent re-render and triggered a fresh `/frictionless` call each time. Deps are now the primitive widget identity (`config.account?.address`, `config.language`, `config.mode`) plus a `startedForKeyRef` guard, so React StrictMode double-invocation and same-identity re-renders are idempotent. `callbacks` and `detectBot` are still read live via the closure captured by `start()`.
  - `ProviderApi` had no in-flight guard on the three challenge-fetch calls, so a WKWebView duplicate POST (microseconds-apart) would race for the atomic `checkAndRemoveSession` on the same sessionId; the loser saw `NO_SESSION_FOUND`. A per-`(path, sessionId)` in-flight dedupe now attaches duplicate calls to the same Promise. Entry drops on settle, so a genuine retry after a real network error still fires a fresh POST; skipped when there's no sessionId to race on.

## 3.5.8
### Patch Changes

- Updated dependencies [7a434e0]
  - @prosopo/types@4.9.2

## 3.5.7
### Patch Changes

- 970bca2: feat(provider): record the page URL a frictionless session originated from and require it
  
  The frictionless client now reports the page it was rendered on (built from `window.location.origin + pathname`) in the challenge request, and the provider stores it on the session as `currentUrl`. The value is reduced to scheme + host + path on both the client and the provider (`sanitisePageUrl`): the query string, fragment and any embedded `user:pass@` credentials are stripped so URL-borne secrets (tokens, reset codes, session ids) are never persisted. A session whose request carries no usable page URL is treated as a bot signal and forced down the image-captcha path (`FrictionlessReason.MISSING_CURRENT_URL`).
- Updated dependencies [8986976]
- Updated dependencies [970bca2]
  - @prosopo/types@4.9.1

## 3.5.6
### Patch Changes

- 6a7b122: Allow a client to send a captcha verify request to any pronode: a provider that did not issue the token now forwards the verification to the issuing provider (decoded from the token's providerUrl, SSRF-guarded against the known provider list) and returns its response, mirroring the AWS Lambda verify endpoint. Falls back to local verification when this node is the issuer, the provider list can't be loaded, or the issuer can't be determined.
- Updated dependencies [b166037]
- Updated dependencies [1111ff2]
  - @prosopo/types@4.9.0

## 3.5.5
### Patch Changes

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
- Updated dependencies [12cd0a6]
- Updated dependencies [12cd0a6]
  - @prosopo/types@4.8.0

## 3.5.4
### Patch Changes

- bb98af1: Add `DecisionMachineKind` (`routing` | `decision`) to separate routing and decision artifacts on the same provider.
  
  - New `DecisionMachineKind` enum in `@prosopo/types`.
  - `DecisionMachineArtifact` and the Mongoose `DecisionMachineArtifactRecordSchema` gain an optional `kind` field; the unique compound index becomes `(scope, dappAccount, kind)` so a routing machine and a decision machine can coexist for the same scope/dapp.
  - `ProviderApi.updateDecisionMachine` accepts an optional `kind` 10th arg; the `apiUpdateDecisionMachineEndpoint` admin handler reads `decisionMachineKind` from the request body and forwards it.
  - `ClientTaskManager.updateDecisionMachine` and the artifact-listing returns include `kind`.
  - `ProviderDatabase.getDecisionMachineArtifact` filters by `kind` when supplied; `upsertDecisionMachineArtifact` defaults missing `kind` to `Routing` for backward compatibility on existing rows.
  - `DecisionMachineRunner` keys its in-memory cache by `(scope, kind, dappAccount)` and selects the appropriate artifact for `runDecisionMachine` (kind=`decision`), `runRoutingMachine` (kind=`routing`) and `runCounterMachine` (kind=`routing`).
  - `DecisionMachineArtifactRecordSchema.captchaType` enum now includes `CaptchaType.puzzle` alongside `pow`/`image`.
- Updated dependencies [bb98af1]
  - @prosopo/types@4.7.4

## 3.5.3
### Patch Changes

- Updated dependencies [89ab6fc]
- Updated dependencies [0f3750b]
  - @prosopo/types@4.7.3

## 3.5.2
### Patch Changes

- Updated dependencies [edcd450]
- Updated dependencies [5295c4b]
  - @prosopo/types@4.7.2

## 3.5.1
### Patch Changes

- Updated dependencies [46fedf4]
  - @prosopo/types@4.7.1

## 3.5.0
### Minor Changes

- dde23e8: Internal bot-detection signal improvements.

### Patch Changes

- Updated dependencies [3a46191]
- Updated dependencies [dde23e8]
  - @prosopo/types@4.7.0

## 3.4.14
### Patch Changes

- Updated dependencies [4626340]
  - @prosopo/types@4.6.1

## 3.4.13
### Patch Changes

- Updated dependencies [55b1388]
  - @prosopo/types@4.6.0

## 3.4.12
### Patch Changes

- Updated dependencies [9b91e85]
- Updated dependencies [c80a05b]
  - @prosopo/types@4.5.0

## 3.4.11
### Patch Changes

- 3973078: Track every lifecycle timestamp on every captcha type, and switch the dapp-verify recency check from issuance→verify to **submit→verify** with the window sourced from per-client settings.
  
  ### Lifecycle timestamps
  
  `StoredCaptcha` (the base shared by PoW, Puzzle, and Image/UserCommitment) gains three new fields:
  
  - `submittedAtTimestamp` — set once on the first user-submission write, never overwritten.
  - `verifiedAtTimestamp` — set once when the dapp first calls /verify, never overwritten.
  - `failedAtTimestamp` — set once on the first non-approved terminal state, never overwritten.
  
  `lastUpdatedTimestamp` keeps its "last write of any kind" meaning. The new fields use `$ifNull` in aggregation-pipeline updates so the stamp lands only on the first transition — concurrent or repeat writes are no-ops on the lifecycle stamps.
  
  ### Submit→verify window
  
  The dapp-verify recency check used to be `now - challengeTimestamp <= timeout`. The window was issuance→verify, which gave bots room to stockpile pre-solved solutions and redeem them many seconds (sometimes minutes) later from the time they reached the provider.
  
  The check is now `now - challengeRecord.submittedAtTimestamp <= clientSettings.verifiedTimeout`. The window measures from the moment the user's solution actually arrived. Combined with the new lifecycle fields, this tightens the stockpile attack surface.
  
  ### Settings move
  
  `verifiedTimeout` moves to `ClientSettingsSchema` (per-client, operator-set via the portal). Default stays at 120000ms for back-compat; auto-submit dapps should set it to ~10000ms.
  
  Removed from request bodies entirely:
  
  - `ServerPowCaptchaVerifyRequestBody`
  - `ServerPuzzleCaptchaVerifyRequestBody`
  - `SubmitPowCaptchaSolutionBody`
  - `SubmitPuzzleCaptchaSolutionBody`
  
  The client field was client-controlled and unsigned — any caller could raise the recency ceiling. It's now server-determined.
  
  `ProviderApiInterface.submitPow/PuzzleCaptchaSolution` lose their `timeout` parameter (no longer forwarded). The verify wrappers keep their `recencyLimit` parameter for caller back-compat but the value is no longer transmitted; server reads from the client settings instead.
  
  ### Migration
  
  Pre-PR records with `userSubmitted=true` but no `submittedAtTimestamp` will fail the new recency check. The submit window is short (120s default verifiedTimeout) so the migration cliff is naturally bounded — records in flight at deploy time expire within ~2 minutes.
  
  348 provider unit tests + 28 database tests pass.
- Updated dependencies [f69724f]
- Updated dependencies [3973078]
  - @prosopo/types@4.4.1

## 3.4.10
### Patch Changes

- Updated dependencies [bc3813d]
- Updated dependencies [4d05e3f]
  - @prosopo/types@4.4.0

## 3.4.9
### Patch Changes

- Updated dependencies [b03dad1]
  - @prosopo/types@4.3.1

## 3.4.8
### Patch Changes

- Updated dependencies [a1d60db]
- Updated dependencies [2392aaf]
  - @prosopo/types@4.3.0

## 3.4.7
### Patch Changes

- 6c26669: Add per-site honeypot trap. When enabled, the provider attaches an encoded question (morse or semaphore, base64-wrapped) in the `x-prosopo-meta` response header on frictionless responses. The widget renders the value into an off-screen hidden input with `name="email_confirm"`; bots that auto-fill text inputs populate it and the value rides back on the solution submit as `clientMetaData.hp`, which is persisted on the `StoredCaptcha` record. Falls back to a random phrase from `PROSOPO_HONEYPOT_PHRASE_BANK_PATH` when no custom question is configured.
- Updated dependencies [6c26669]
- Updated dependencies [f7f9ec5]
  - @prosopo/types@4.2.1

## 3.4.6
### Patch Changes

- Updated dependencies [20cae63]
- Updated dependencies [4d9923e]
  - @prosopo/types@4.2.0

## 3.4.5
### Patch Changes

- Updated dependencies [d351362]
  - @prosopo/types@4.1.4

## 3.4.4
### Patch Changes

- Updated dependencies [e2711ae]
- Updated dependencies [5786629]
  - @prosopo/types@4.1.3

## 3.4.3
### Patch Changes

  - @prosopo/types@4.1.2

## 3.4.2
### Patch Changes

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
- Updated dependencies [91958da]
  - @prosopo/types@4.1.1

## 3.4.1
### Patch Changes

- Updated dependencies [6a741ce]
  - @prosopo/types@4.1.0

## 3.4.0
### Minor Changes

- d865319: Add puzzle captcha (drag-to-target challenge) as a new captcha type:
  provider endpoints, manager + widget package, types, demo pages, and
  a `puzzleTolerance` site setting.

### Patch Changes

- 3c0be68: Add a new admin-only endpoint `POST /v1/prosopo/provider/admin/counters/clear-all`
  for deleting per-sitekey usage counters from Redis. Intended for manual
  testing of routing decision machines and staging-environment resets — not
  part of the hot path.
  
  - `ClearAllCountersBody` (optional `dapp`) and `ClearAllCountersResponse`
    (`success`, `deletedCount`, `scope`) zod schemas in `@prosopo/types`,
    plus `AdminApiPaths.ClearAllCounters` and a 10/60s rate limit.
  - `UsageCounters.clearAll(dappAccount?)` in the provider, using Redis
    `SCAN` + `DEL` in 500-key batches. Returns null on Redis failure so
    callers can surface the underlying error.
  - `ApiClearAllCountersEndpoint` wired through `ApiAdminRoutesProvider`.
  - `ProviderApi.clearAllCounters(jwt, dappAccount?)` client method.
- 4aae4e6: Plumb the WASM SIMD CPU fingerprint readings (collected by the catcher
  client per https://blog.azerpas.com/writing/wasm-simd-fingerprinting/)
  through the captcha flow and onto the linked `Session` record.
  Collection-only — no scoring or classification yet.
  
  The readings are sent at the earliest moment they're available so the
  signal lands on the session as soon as possible:
  
  1. **Captcha-challenge GET** (PoW / Puzzle / Image) — the procaptcha
     Manager calls `frictionlessState.getSimdReadings(0)` (non-blocking
     cache check) and attaches it to the challenge-request body. The
     provider handler decodes and patches the linked session via
     `updateSessionRecord`.
  2. **Solution submission** (PoW / Puzzle / Image) — same non-blocking
     check on the submit body. Acts as a backup if the benchmark wasn't
     ready in time for the challenge GET.
  
  Frictionless init itself stays SIMD-free (benchmark is too slow to gate
  the first hop).
  
  Surface area:
  
  - `SimdReadings` discriminated union + `SimdOpReadingRecord` /
    `SimdOpCategory` in `@prosopo/types`, plus `simdReadingsCodec` shared
    encode/decode helpers so the browser SDK and the provider use the same
    pipe-safe wire format.
  - Optional `simdReadings: string()` on `CaptchaRequestBody`,
    `GetPowCaptchaChallengeRequestBody`, `GetPuzzleCaptchaChallengeRequestBody`,
    `CaptchaSolutionBody`, `SubmitPowCaptchaSolutionBody`, and
    `SubmitPuzzleCaptchaSolutionBody`.
  - `FrictionlessState.getSimdReadings` + `BotDetectionFunctionResult.getSimdReadings`
    so the catcher's prefetched benchmark is consumed at the request sites.
  - `ProcaptchaApiInterface.{getCaptchaChallenge, submitCaptchaSolution}` and
    the `ProviderApi.{getCaptchaChallenge, getPowCaptchaChallenge, getPuzzleCaptchaChallenge,
    submitCaptchaSolution, submitPowCaptchaSolution, submitPuzzleCaptchaSolution}`
    client methods accept the field.
  - Provider challenge + solution handlers decode via `decodeSimdReadings`
    and `updateSessionRecord` (Mongoose `Mixed`, Zod discriminated-union
    validation at the edge). The challenge-GET patch is fire-and-forget.
  
  Backward-compatible: older catcher clients omit the field at every layer;
  the session record omits it in turn.
- Updated dependencies [3c0be68]
- Updated dependencies [f9ea09d]
- Updated dependencies [d865319]
- Updated dependencies [753304b]
- Updated dependencies [8bb7286]
- Updated dependencies [f9ea09d]
- Updated dependencies [4aae4e6]
  - @prosopo/types@4.0.0

## 3.3.2
### Patch Changes

- 819ed95: Adding invisible mode to session data
- Updated dependencies [819ed95]
  - @prosopo/types@3.16.1

## 3.3.1
### Patch Changes

- f6a4402: API endpoint for removing site keys
- Updated dependencies [f6a4402]
- Updated dependencies [99dfb44]
  - @prosopo/types@3.16.0

## 3.3.0
### Minor Changes

- 3e54c0a: Rate limits by client

### Patch Changes

- Updated dependencies [3e54c0a]
  - @prosopo/types@3.15.0

## 3.2.11
### Patch Changes

- Updated dependencies [946a8ba]
- Updated dependencies [5614814]
  - @prosopo/types@3.14.1

## 3.2.10
### Patch Changes

- 7be39c4: Add register site keys endpoint def
- Updated dependencies [fc514dd]
- Updated dependencies [42650db]
  - @prosopo/types@3.14.0

## 3.2.9
### Patch Changes

  - @prosopo/types@3.13.3

## 3.2.8
### Patch Changes

  - @prosopo/types@3.13.2

## 3.2.7
### Patch Changes

  - @prosopo/types@3.13.1

## 3.2.6
### Patch Changes

- Updated dependencies [e6d9553]
  - @prosopo/types@3.13.0

## 3.2.5
### Patch Changes

- Updated dependencies [d5082a9]
- Updated dependencies [e1ea65f]
- Updated dependencies [c316257]
  - @prosopo/types@3.12.3

## 3.2.4
### Patch Changes

- adb89a6: Disposable email checking
- Updated dependencies [adb89a6]
  - @prosopo/types@3.12.2

## 3.2.3
### Patch Changes

- Updated dependencies [a90eb54]
  - @prosopo/types@3.12.1

## 3.2.2
### Patch Changes

- Updated dependencies [676c5f2]
- Updated dependencies [feaca02]
  - @prosopo/types@3.12.0

## 3.2.1
### Patch Changes

- Updated dependencies [8148587]
  - @prosopo/types@3.11.1

## 3.2.0
### Minor Changes

- 7f6ffc5: Store behavioural for image challenges

### Patch Changes

- Updated dependencies [7f6ffc5]
  - @prosopo/types@3.11.0

## 3.1.49
### Patch Changes

- 93fa086: Add decision engine endpoints
- Updated dependencies [93fa086]
  - @prosopo/types@3.10.2

## 3.1.48
### Patch Changes

- Updated dependencies [cde7550]
  - @prosopo/types@3.10.1

## 3.1.47
### Patch Changes

- Updated dependencies [ad6d622]
  - @prosopo/types@3.10.0

## 3.1.46
### Patch Changes

- Updated dependencies [ff58a70]
  - @prosopo/types@3.9.0

## 3.1.45
### Patch Changes

- Updated dependencies [d2431cd]
  - @prosopo/types@3.8.4

## 3.1.44
### Patch Changes

- Updated dependencies [bd6995b]
  - @prosopo/types@3.8.3

## 3.1.43
### Patch Changes

- 9633e58: Add captcha type to decision machine and run on image verification"
- Updated dependencies [9633e58]
  - @prosopo/types@3.8.2

## 3.1.42
### Patch Changes

- f52a5c1: Adding decision machine to provider for behavior detection
- Updated dependencies [f52a5c1]
  - @prosopo/types@3.8.1

## 3.1.41
### Patch Changes

- 0a38892: feat/cross-os-testing
- a8faa9a: bump license year
- 7543d17: mouse movements bot stopping
- 3acc333: Release 3.3.0
- Updated dependencies [3acc333]
- Updated dependencies [0a38892]
- Updated dependencies [1ee3d80]
- Updated dependencies [a8faa9a]
- Updated dependencies [7543d17]
- Updated dependencies [3acc333]
  - @prosopo/types@3.8.0

## 3.1.40
### Patch Changes

- Updated dependencies [141e462]
  - @prosopo/types@3.7.2

## 3.1.39
### Patch Changes

- 345b25b: pow coord
- Updated dependencies [345b25b]
  - @prosopo/types@3.7.1

## 3.1.38
### Patch Changes

- Updated dependencies [ce70a2b]
- Updated dependencies [c2b940f]
- Updated dependencies [f6b5094]
  - @prosopo/types@3.7.0

## 3.1.37
### Patch Changes

- 7d5eb3f: bump
- Updated dependencies [7d5eb3f]
  - @prosopo/types@3.6.4

## 3.1.36
### Patch Changes

- 93d92a7: little bump for publish all
- Updated dependencies [93d92a7]
  - @prosopo/types@3.6.3

## 3.1.35
### Patch Changes

- 8ee8434: bump node engines to 24 and npm version to 11
- cfee479: make @prosopo/config a dev dep
- Updated dependencies [8ee8434]
- Updated dependencies [cfee479]
  - @prosopo/types@3.6.2

## 3.1.34
### Patch Changes

- e926831: mega mini bump for all to trigger publish all
- Updated dependencies [e926831]
  - @prosopo/config@3.1.23
  - @prosopo/types@3.6.1

## 3.1.33
### Patch Changes

- 8ce9205: Change engine requirements
- b6e98b2: Run npm audit
- Updated dependencies [15ae7cf]
- Updated dependencies [bb5f41c]
- Updated dependencies [8ce9205]
- Updated dependencies [df79c03]
- Updated dependencies [b6e98b2]
  - @prosopo/types@3.6.0
  - @prosopo/config@3.1.22

## 3.1.32
### Patch Changes

- Updated dependencies [8f1773a]
  - @prosopo/types@3.5.11

## 3.1.31
### Patch Changes

- cb8ab85: head entropy for bot detection
- Updated dependencies [cb8ab85]
  - @prosopo/types@3.5.10

## 3.1.30
### Patch Changes

- Updated dependencies [43907e8]
- Updated dependencies [7101036]
  - @prosopo/types@3.5.9

## 3.1.29
### Patch Changes

- Updated dependencies [e5c259d]
  - @prosopo/types@3.5.8

## 3.1.28
### Patch Changes

- c9d8fdf: feat/access-policy-group
- Updated dependencies [b8185a4]
  - @prosopo/config@3.1.21
  - @prosopo/types@3.5.7

## 3.1.27
### Patch Changes

- 5d11a81: Adding maintenance mode
- Updated dependencies [5d11a81]
  - @prosopo/types@3.5.6

## 3.1.26
### Patch Changes

- Updated dependencies [494c5a8]
  - @prosopo/types@3.5.5

## 3.1.25
### Patch Changes

- Updated dependencies [08ff50f]
  - @prosopo/types@3.5.4

## 3.1.24
### Patch Changes

- Updated dependencies [1e3a838]
  - @prosopo/config@3.1.20
  - @prosopo/types@3.5.3

## 3.1.23
### Patch Changes

- 5659b24: Release 3.4.4
- Updated dependencies [5659b24]
  - @prosopo/types@3.5.2
  - @prosopo/config@3.1.19

## 3.1.22
### Patch Changes

- 50c4120: Release 3.4.3
- Updated dependencies [52cd544]
- Updated dependencies [b117ba3]
- Updated dependencies [50c4120]
  - @prosopo/types@3.5.1
  - @prosopo/config@3.1.18

## 3.1.21
### Patch Changes

- 618703f: Release 3.4.2
- Updated dependencies [618703f]
- Updated dependencies [e20ad6b]
  - @prosopo/types@3.5.0
  - @prosopo/config@3.1.17

## 3.1.20
### Patch Changes

- 11303d9: Release 3.4.0
- 18cb28b: Release 3.4.1
- 11303d9: feat/pluggable-redis
- Updated dependencies [11303d9]
- Updated dependencies [18cb28b]
- Updated dependencies [11303d9]
  - @prosopo/types@3.4.1
  - @prosopo/config@3.1.16

## 3.1.19
### Patch Changes

- f3f7aec: Release 3.4.0
- Updated dependencies [f3f7aec]
- Updated dependencies [6768f14]
  - @prosopo/user-access-policy@3.5.14
  - @prosopo/types@3.4.0
  - @prosopo/config@3.1.15

## 3.1.18
### Patch Changes

- Release 3.3.1
- 0824221: Release 3.2.4
- Updated dependencies [97edf3f]
- Updated dependencies
- Updated dependencies [0824221]
  - @prosopo/types@3.3.0
  - @prosopo/user-access-policy@3.5.13
  - @prosopo/config@3.1.14

## 3.1.17
### Patch Changes

- 008d112: Release 3.3.0
- Updated dependencies [509be28]
- Updated dependencies [008d112]
  - @prosopo/types@3.2.1
  - @prosopo/user-access-policy@3.5.12
  - @prosopo/config@3.1.13

## 3.1.16
### Patch Changes

- 0824221: Release 3.2.4
- Updated dependencies [cf48565]
- Updated dependencies [0824221]
  - @prosopo/types@3.2.0
  - @prosopo/user-access-policy@3.5.11
  - @prosopo/config@3.1.12

## 3.1.15
### Patch Changes

- 1a23649: Release 3.2.3
- Updated dependencies [0d1a33e]
- Updated dependencies [0d1a33e]
- Updated dependencies [1a23649]
  - @prosopo/types@3.1.4
  - @prosopo/user-access-policy@3.5.10
  - @prosopo/config@3.1.11

## 3.1.14
### Patch Changes

- 36b23e0: Fix entropy. Fix api call. Persist ja4 through logs.
- 657a827: Release 3.2.2
- Updated dependencies [657a827]
  - @prosopo/user-access-policy@3.5.9
  - @prosopo/types@3.1.3
  - @prosopo/config@3.1.10

## 3.1.13
### Patch Changes

- 4440947: fix type-only tsc compilation
- 7bdaca6: Release 3.2.1
- Updated dependencies [4440947]
- Updated dependencies [7bdaca6]
- Updated dependencies [809b984]
- Updated dependencies [1249ce0]
- Updated dependencies [809b984]
  - @prosopo/user-access-policy@3.5.8
  - @prosopo/types@3.1.2
  - @prosopo/config@3.1.9

## 3.1.12
### Patch Changes

- 6fe8570: Release 3.2.0
- Updated dependencies [1f980c4]
- Updated dependencies [6fe8570]
  - @prosopo/types@3.1.1
  - @prosopo/user-access-policy@3.5.7
  - @prosopo/config@3.1.8

## 3.1.11
### Patch Changes

- f304be9: Release 3.1.13
- Updated dependencies [f304be9]
- Updated dependencies [8bdc7f0]
  - @prosopo/user-access-policy@3.5.6
  - @prosopo/types@3.1.0
  - @prosopo/config@3.1.7

## 3.1.10
### Patch Changes

- a07db04: Release 3.1.12
- Updated dependencies [9eed772]
- Updated dependencies [a07db04]
  - @prosopo/config@3.1.6
  - @prosopo/user-access-policy@3.5.5
  - @prosopo/types@3.0.10

## 3.1.9
### Patch Changes

- Updated dependencies [553025d]
  - @prosopo/user-access-policy@3.5.4

## 3.1.8
### Patch Changes

- 6960643: lint detect missing and unneccessary imports
- Updated dependencies [6960643]
  - @prosopo/user-access-policy@3.5.3
  - @prosopo/types@3.0.9

## 3.1.7
### Patch Changes

- Updated dependencies [30e7d4d]
  - @prosopo/config@3.1.5
  - @prosopo/types@3.0.8
  - @prosopo/user-access-policy@3.5.2

## 3.1.6
### Patch Changes

- 1f3a02f: Release 3.1.8
- Updated dependencies [1f3a02f]
  - @prosopo/user-access-policy@3.5.1

## 3.1.5
### Patch Changes

- Updated dependencies [e0628d9]
  - @prosopo/user-access-policy@3.5.0

## 3.1.4
### Patch Changes

- Updated dependencies [44ffda2]
- Updated dependencies [a49b538]
- Updated dependencies [e090e2f]
  - @prosopo/config@3.1.4
  - @prosopo/user-access-policy@3.4.1
  - @prosopo/types@3.0.7

## 3.1.3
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
  - @prosopo/types@3.0.6
  - @prosopo/config@3.1.3
  - @prosopo/user-access-policy@3.4.0

## 3.1.2
### Patch Changes

- eb71691: configure typecheck before bundle for vue packages
- eb71691: make typecheck script always recompile
- Updated dependencies [eb71691]
- Updated dependencies [eb71691]
  - @prosopo/user-access-policy@3.3.2
  - @prosopo/types@3.0.5
  - @prosopo/config@3.1.2

## 3.1.1
### Patch Changes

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
- Updated dependencies [3573f0b]
- Updated dependencies [2d0dd8a]
  - @prosopo/types@3.0.4
  - @prosopo/user-access-policy@3.3.1
  - @prosopo/config@3.1.1

## 3.1.0
### Minor Changes

- b7c3258: Add tests for UAPs

### Patch Changes

- Updated dependencies [b7c3258]
  - @prosopo/user-access-policy@3.3.0

## 3.0.8
### Patch Changes

- Updated dependencies [cdf7c29]
  - @prosopo/user-access-policy@3.2.1

## 3.0.7
### Patch Changes

- Updated dependencies [a7164ce]
  - @prosopo/user-access-policy@3.2.0

## 3.0.6
### Patch Changes

- b0d7207: Types for proper rotation
- Updated dependencies [b0d7207]
  - @prosopo/types@3.0.3
  - @prosopo/user-access-policy@3.1.5

## 3.0.5
### Patch Changes

  - @prosopo/user-access-policy@3.1.4

## 3.0.4
### Patch Changes

  - @prosopo/user-access-policy@3.1.3

## 3.0.3
### Patch Changes

- Updated dependencies [f682f0c]
  - @prosopo/types@3.0.2
  - @prosopo/user-access-policy@3.1.2

## 3.0.2
### Patch Changes

  - @prosopo/types@3.0.1
  - @prosopo/user-access-policy@3.1.1

## 3.0.1
### Patch Changes

- Updated dependencies [913f2a6]
  - @prosopo/user-access-policy@3.1.0

## 3.0.0
### Major Changes

- 64b5bcd: Access Controls

### Patch Changes

- Updated dependencies [64b5bcd]
  - @prosopo/user-access-policy@3.0.0
  - @prosopo/types@3.0.0

## 2.7.2
### Patch Changes

- Updated dependencies [aee3efe]
  - @prosopo/types@2.10.0

## 2.7.1
### Patch Changes

- 86c22b8: structured logging
- Updated dependencies [86c22b8]
  - @prosopo/types@2.9.1

## 2.7.0
### Minor Changes

- d6de900: ip pass through

## 2.6.6
### Patch Changes

- Updated dependencies [30bb383]
  - @prosopo/types@2.9.0

## 2.6.5
### Patch Changes

- Updated dependencies [8f0644a]
  - @prosopo/types@2.8.0

## 2.6.4

### Patch Changes

- @prosopo/types@2.7.1

## 2.6.3

### Patch Changes

- Updated dependencies [6e1aef6]
  - @prosopo/types@2.7.0

## 2.6.2

### Patch Changes

- Updated dependencies [6ff193a]
  - @prosopo/types@2.6.2

## 2.6.1

### Patch Changes

- Updated dependencies [52feffc]
  - @prosopo/types@2.6.1

## 2.6.0

### Minor Changes

- a0bfc8a: bump all pkg versions since independent versioning applied

### Patch Changes

- Updated dependencies [a0bfc8a]
  - @prosopo/types@2.6.0
