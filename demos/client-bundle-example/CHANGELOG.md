# @prosopo/client-bundle-example

## 2.11.12
### Patch Changes

- 0ca4013: Demo pages now carry weighted intent tags and report a solved captcha and a switch of captcha type, so demo use counts as buying intent like the website, docs and portal.
- 9b6f3bd: Every demo page now loads Prosopo Protect in passive mode from the website's shared script, so a demo visitor's session id follows them to the other prosopo.io sites. Local development loads nothing.

## 2.11.11
### Patch Changes

- f0d9aa6: The demo sends analytics events to `prosopo.io/k/nawwIDqpWXow`.

## 2.11.10
### Patch Changes

- 769a882: The icon-order demo pages get a production and staging site key, so demo.prosopo.io can serve them. Production and staging demo builds now also refuse to run without `PROSOPO_SITE_KEY_ICONORDER`, like the other four demo keys, so those pages can't ship with `data-sitekey="undefined"`.
- a191c21: Move TODO and FIXME comments into GitHub issues. Comments that still help a reader now state the fact plainly and link the issue; lint suppressions give a real reason. No behaviour changes.

## 2.11.9
### Patch Changes

- d71fdc6: The production and staging demo sites now send their form to `https://client-example-server.prosopo.io` instead of `https://localhost:9228`. Since the 6 October redeploy, every demo submit failed with "Failed to fetch", and Chrome asked visitors for permission to reach devices on their local network. A production or staging build of the demos now fails if `PROSOPO_SERVER_URL` is missing or points at localhost.

## 2.11.8
### Patch Changes

- 1966fc1: Bump the npm-minor-and-patch group across 1 directory with 15 updates

## 2.11.7
### Patch Changes

- 2086040: Each kind of build now writes to its own folder under dist: dist/esm (vite ESM), dist/cjs (vite CommonJS), dist/types (declarations), dist/tsc (plain tsc), dist/bundle and dist/bundle-webpack (bundles) and dist/native (the Rust addons). Turbo caches each folder separately, so building one variant no longer overwrites or invalidates another. Package exports point at the new folders; anything importing a file from dist by path has to add the variant folder.
  
  The Rust addons are no longer committed. They are built into dist/native, in debug for development and tests and fully optimised when NODE_ENV=production, so building them now needs a Rust toolchain.
  
  Code that found the repo root or its certificates by climbing a fixed number of folders up from its own file now starts from its package's folder instead (new `packageDir` in @prosopo/util/node). The fixed count stopped working once the build output moved one folder deeper.

## 2.11.6
### Patch Changes

- fdfa732: The demo's "Fill form" button now fills only the form's own fields. Before,
  it also changed the "Widget language" picker away from "Browser default" to its
  second option. That reloaded the page with the widget in Arabic.
- 46b97b7: Roll up the open Dependabot updates: express 5 (with `@types/express` 5), dotenv 18, undici 8, geolib 4, vitest 5, vite 8.1.6 everywhere, 17 minor and patch bumps (Babel, mongoose, i18next, ip-address, turbo and others), `@angular/router` in the Angular demo, and a GitHub Actions bump.
  
  The whole vitest family moves to 5.0.4, including `@vitest/coverage-v8`, because `@vitest/browser-playwright` 5 only works with vitest 5. The `@types/express-serve-static-core` override moves to 5.1.3 to match `@types/express` 5.
  
  `@prosopo/dotenv` now loads env files with `quiet: true`. Since dotenv 17, every load prints an "injected env" line to stderr unless told not to.

## 2.11.5
### Patch Changes

- 710995a: The demo site has a "Widget language" picker. Add `?language=fr` (or any language tag, or an Accept-Language style list) to a demo page URL to show the widget in that language. The choice carries over when you switch demo pages.

## 2.11.4
### Patch Changes

- b299a91: An audio challenge, offered only as an accessibility alternative, like reCAPTCHA's audio option. The user hears a short sequence of spoken digits and types them in.
  
  It is off by default and needs two switches. Prosopo has to turn on the `captchaTypeFeatureFlags.audio` feature flag for the site, which the site owner cannot do, and the site owner has to set `audioAccessibilityEnabled`. When both are on, image, puzzle and icon-order challenges show a "Use audio instead" button. Pressing it swaps the visual challenge for the audio one. After a wrong answer the user stays on audio and gets a fresh clip.
  
  Audio is never a captcha type that can be selected or routed to. A site's `captchaType`, traffic-filter categories, Restrict rules and the site-key CLI all reject it, and routing, PoW escalation and the severity tiers leave it out. The provider only serves audio against the visual session the user was already given, and only on a site with both switches on; any other audio request is refused before the session is used up, and a request without a session is always refused.
  
  The spoken digits are synthesised by `@prosopo/audio-assets`, so there is no recorded set of clips to collect. The answer never leaves the provider, and a challenge can be submitted and verified only once, even under concurrent requests. `@prosopo/procaptcha-audio` is the widget. It and the "Use audio instead" button are built on the shared widget code in `@prosopo/procaptcha-common`, and the provider side is built on the shared interactive-captcha code that puzzle and icon-order use.
  
  The demo playground has audio pages, and there is an end-to-end test for it.
- 112e14c: The demo site build now reads its site keys from the committed `env.production` / `env.staging` files whenever no local `.env.<mode>` sets them, and refuses to build if any of the frictionless, PoW, image or puzzle keys is still missing.
  
  From the 29 September deploy until 6 October, every page on demo.prosopo.io shipped `data-sitekey="undefined"`. The build only looked for a `.env.production` file. In the private repo, that search finds the root `.env.production`, which has no demo keys. `env.production` also gains the puzzle key it was missing, and `env.staging` now holds the keys the staging demo is actually deployed with.
- e13d7a8: New captcha type: `iconOrder`. The user is shown a frame of icons and a legend, and clicks the legend's icons in the order given.
  
  Icon-order is off by default. Only Prosopo can switch it on for a site, with the `captchaTypeFeatureFlags.iconOrder` feature flag; the site owner cannot. A site without the flag is never served icon-order by any route, and the challenge endpoint refuses it. Once the flag is on, the owner can still keep icon-order out of the frictionless flow with `frictionlessTypes.iconOrder`, the same way as image and puzzle.
  
  The answer never leaves the provider. Icon positions are stored on the challenge record, and the widget receives only the rendered frame and legend. Grading checks order as well as position, and each icon's hit radius scales with its size. Verifying a token is single-use under concurrent requests.
  
  `@prosopo/icon-order-assets` draws the imagery, and `@prosopo/procaptcha-icon-order` is the widget. Its text is translated into every supported language.
  
  Puzzle and icon-order now share their server code: challenge and solution handlers, the verify route, the submit and verify pipeline, and the database record methods. The widget code they have in common moves into `@prosopo/procaptcha-common`: the lazy mount wrapper, manager expiry and dispose, spent-session handling, behavioural data encryption and trusted click coordinates. Puzzle's behaviour is unchanged.
  
  The demo playground has icon-order pages, and there is an end-to-end test for it.

## 2.11.3
### Patch Changes

- 8178ab2: The explicit-render demo pages now wait for `render()` before logging, so they show the real widget id instead of `widget ID: [object Promise]`. The two frictionless explicit pages log the id as well. A test checks that every demo page waits for `render()`.

## 2.11.2
### Patch Changes

- d4c1fa2: Make the explicit-render demo pages show a widget again. The status-log helper was defined in a module script that Vite placed after the page's own entry module, so `window.updateCaptchaStatus(...)` threw at the top of frictionless-, image-, puzzle- and puzzle-bind-explicit before `render()` was called. The helper is now defined by a classic script at the start of `<head>`, and only the callback wrapping stays in a module after the entry.

## 2.11.1
### Patch Changes

- 495c016: The public demo at demo.prosopo.io now reports page views to Plausible under the `demo.prosopo.io` site, so we can see who uses it. The tracker only loads on that exact host, so local runs, staging and the Cypress suite send nothing.

## 2.11.0
### Minor Changes

- 2256f94: Redesign the demo site as a Prosopo-branded playground. Every demo page now has the prosopo.io header, a sidebar to switch captcha type, mode, rendering and challenge placement, the event log and the code for the current setup side by side, and sign-up links. The home page is now the frictionless captcha instead of the image captcha, which moves to `/image-implicit.html`; the cypress configs that opened the home page for the image captcha now open that page. The MUI stylesheet and the float-label script are gone.

### Patch Changes

- 7291d30: Fix the demo pages' status log dropping the captcha token. Its `onActionHandler` wrapper took no arguments, so invisible implicit pages (image and frictionless) called the real handler without a token, showed "Must complete captcha" and never submitted the form.
- 2fc615d: Restore the `frictionless-implicit.html` demo page.
  
  The playground redesign renamed it to `image-implicit.html` and switched it to
  an image site key, which left nothing serving that path. Suites outside this
  repo navigate to it directly and were being answered by the dev server's
  fallback to the index page — which happens to render a frictionless widget, so
  they passed by luck rather than because the page they asked for existed.

## 2.10.24
### Patch Changes

- f4e4a83: chore(deps): roll up the open dependabot bumps (react 19.3, mongoose 9.10, @polkadot/util 14, redis 6, cron-parser 5, react-i18next 17 with i18next 26, @scure/base 2, cypress 16, rollup/babel plugin majors, vitest 4.1.11, angular 20.3.28, js-yaml)

## 2.10.23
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
- 80f73c1: Sites can now control when the widget starts working.
  
  By default the widget runs bot detection, starts the behavioural collectors and calls `/frictionless` as soon as it mounts. Rendering with `data-start-mode="manual"` (or `startMode: "manual"` in the render options) keeps all of that off the page load: the checkbox still appears immediately, at its final size, so nothing shifts, but the widget does nothing else until one of two things happens.
  
  - The site calls `window.procaptcha.start()`, optionally with a widget id, or dispatches a `procaptcha:start` event on `document`. The frictionless flow runs and the widget then waits for a click exactly as it does today.
  - The visitor clicks the checkbox. The frictionless flow runs and whichever challenge the provider chooses opens straight away, carrying that click's position, so the visitor is never asked to click twice.
  
  Both triggers are one-shot: whichever comes first wins and the other is ignored. `window.procaptcha.execute()` also starts a manual widget, opening its challenge immediately. Widgets in the default `auto` mode are unaffected.

## 2.10.22
### Patch Changes

- 68a9b41: chore(deps): bump the npm-minor-and-patch group across 1 directory with 36 updates
- 68a9b41: chore(deps): bump react and @types/react

## 2.10.21
### Patch Changes

- 2a07421: Make the puzzle CAPTCHA usable on mobile.
  
  - `procaptcha-puzzle`: add `touch-action: none` to the puzzle piece. Without
    it, on a zoomed-in mobile viewport the browser claims the touch as a pan
    gesture before the `touchmove` handler runs, so the page scrolls instead
    of the piece moving.
  - `client-bundle-example`: inject a viewport meta tag on every demo page and
    fix the collapsible page-picker nav on ≤480px screens (a media-query max
    height was clamping the bar even when expanded).

## 2.10.20
### Patch Changes

- acb1671: test(client-bundle-example): add vitest setup and cover the demo vite plugins

## 2.10.19
### Patch Changes

- e14fce6: chore(deps): bump vite to 6.4.3 and mongoose to 8.24.1, and adjust types for the mongoose 8.24 Document/ObjectId changes

## 2.10.18
### Patch Changes

- 5d87beb: chore(client-bundle-example): register invisible-puzzle explicit/implicit pages as Vite build entries so they are emitted in `dist` and reachable from the demo navigation.

## 2.10.17
### Patch Changes

- 273926d: Fix `/captcha/{type}` endpoints looping with "No session found" when the
  Redis session cache and Mongo diverge: on a session lookup miss the cache
  entry is now invalidated, so the next `/frictionless` falls through and
  creates a fresh session instead of resurrecting the dead one.
  
  Add invisible-mode support to the puzzle captcha widget: the
  execute-event handler now drives the full phase transition
  (`start` → `setChallengeData` → `dragging`), and the puzzle overlay is
  rendered in invisible mode so the user can still solve the (inherently
  interactive) drag challenge — only the checkbox UI is hidden.
  
  Add `invisible-puzzle-implicit.html` / `invisible-puzzle-explicit.html`
  demo pages, and surface both standard and invisible puzzle entries in
  the client-bundle-example navbar.
- 5335647: Remove the obsolete `captchaType` render option from the client-bundle-example
  demos; captcha type is now server-driven per site key, so the prop was a no-op.

## 2.10.16
### Patch Changes

- dbcd098: Fix bug with chrome on ios

## 2.10.15
### Patch Changes

- f5c8725: Fix bug with chrome on ios

## 2.10.14
### Patch Changes

- 676c5f2: Use HTTPS in developmentwq
- c1d738f: Update env for tests

## 2.10.13
### Patch Changes

- 8148587: Clustering

## 2.10.12
### Patch Changes

- 0a38892: feat/cross-os-testing
- a8faa9a: bump license year
- 3acc333: Release 3.3.0

## 2.10.11
### Patch Changes

- 7d5eb3f: bump

## 2.10.10
### Patch Changes

- 93d92a7: little bump for publish all

## 2.10.9
### Patch Changes

- 8ee8434: bump node engines to 24 and npm version to 11
- 9a853c3: missing deps
- cfee479: make @prosopo/config a dev dep

## 2.10.8
### Patch Changes

- e926831: mega mini bump for all to trigger publish all
- Updated dependencies [e926831]
  - @prosopo/config@3.1.23

## 2.10.7
### Patch Changes

- 8ce9205: Change engine requirements
- b6e98b2: Run npm audit
- Updated dependencies [8ce9205]
- Updated dependencies [df79c03]
- Updated dependencies [b6e98b2]
  - @prosopo/config@3.1.22

## 2.10.6
### Patch Changes

- Updated dependencies [b8185a4]
  - @prosopo/config@3.1.21

## 2.10.5
### Patch Changes

- Updated dependencies [1e3a838]
  - @prosopo/config@3.1.20

## 2.10.4
### Patch Changes

- 5659b24: Release 3.4.4
- Updated dependencies [5659b24]
  - @prosopo/config@3.1.19

## 2.10.3
### Patch Changes

- 50c4120: Release 3.4.3
- Updated dependencies [50c4120]
  - @prosopo/config@3.1.18

## 2.10.2
### Patch Changes

- 618703f: Release 3.4.2
- Updated dependencies [618703f]
  - @prosopo/config@3.1.17

## 2.10.1
### Patch Changes

- 11303d9: Release 3.4.0
- 18cb28b: Release 3.4.1
- Updated dependencies [11303d9]
- Updated dependencies [18cb28b]
  - @prosopo/config@3.1.16

## 2.10.0
### Minor Changes

- 6768f14: Update salt

### Patch Changes

- f3f7aec: Release 3.4.0
- Updated dependencies [f3f7aec]
  - @prosopo/config@3.1.15

## 2.9.17
### Patch Changes

- Release 3.3.1
- 0824221: Release 3.2.4
- Updated dependencies
- Updated dependencies [0824221]
  - @prosopo/config@3.1.14

## 2.9.16
### Patch Changes

- 008d112: Release 3.3.0
- Updated dependencies [008d112]
  - @prosopo/config@3.1.13

## 2.9.15
### Patch Changes

- 0824221: Release 3.2.4
- Updated dependencies [0824221]
  - @prosopo/config@3.1.12

## 2.9.14
### Patch Changes

- 1a23649: Release 3.2.3
- Updated dependencies [1a23649]
  - @prosopo/config@3.1.11

## 2.9.13
### Patch Changes

- 657a827: Release 3.2.2
- Updated dependencies [657a827]
  - @prosopo/config@3.1.10

## 2.9.12
### Patch Changes

- 4440947: fix type-only tsc compilation
- 7bdaca6: Release 3.2.1
- Updated dependencies [4440947]
- Updated dependencies [7bdaca6]
- Updated dependencies [809b984]
- Updated dependencies [809b984]
  - @prosopo/config@3.1.9

## 2.9.11
### Patch Changes

- 6fe8570: Release 3.2.0
- Updated dependencies [6fe8570]
  - @prosopo/config@3.1.8

## 2.9.10
### Patch Changes

- 181e0f5: Hot fix migrate Ips script
- f304be9: Release 3.1.13
- Updated dependencies [f304be9]
  - @prosopo/config@3.1.7

## 2.9.9
### Patch Changes

- Updated dependencies [9eed772]
  - @prosopo/config@3.1.6

## 2.9.8
### Patch Changes

- 6960643: lint detect missing and unneccessary imports

## 2.9.7
### Patch Changes

- Updated dependencies [30e7d4d]
  - @prosopo/config@3.1.5

## 2.9.6
### Patch Changes

- Updated dependencies [44ffda2]
- Updated dependencies [a49b538]
  - @prosopo/config@3.1.4

## 2.9.5
### Patch Changes

- 91d56e7: enable nx caching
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

## 2.9.4
### Patch Changes

- eb71691: configure typecheck before bundle for vue packages
- eb71691: make typecheck script always recompile
- Updated dependencies [eb71691]
- Updated dependencies [eb71691]
  - @prosopo/config@3.1.2

## 2.9.3
### Patch Changes

- 3573f0b: fix npm scripts bundle command
- 3573f0b: build using vite, typecheck using tsc
- 3573f0b: standardise all vite based npm scripts for bundling
- Updated dependencies [3573f0b]
- Updated dependencies [3573f0b]
- Updated dependencies [3573f0b]
- Updated dependencies [2d0dd8a]
  - @prosopo/config@3.1.1

## 2.9.2
### Patch Changes

- 5705cfb: use build+bundle npm scripts

## 2.9.1
### Patch Changes

- 86c22b8: structured logging

## 2.9.0
### Minor Changes

- 8f0644a: Taking required functions from polkadot/keyring and polkadot/util-crypto in-house and removing WASM dependencies. Adding @scure JS-based sr25519 function instead.

## 2.8.3
### Patch Changes

- cf26d7e: Prevents the translation key (WIDGET.I_AM_HUMAN) to be shown until the translation is loaded

## 2.8.2

### Patch Changes

- bc892fa: lint

## 2.8.1

### Patch Changes

- 84fc39f: async defer and proper frictionless implicit
- 84fc39f: lint

## 2.8.0

### Minor Changes

- 5656b0c: Adding all client examples to bundle example

### Patch Changes

- 5656b0c: Adding cypress tests for invisible

## 2.7.0

### Minor Changes

- cae05fd: Turning async defer on for cypress test suite

## 2.6.0

### Minor Changes

- a0bfc8a: bump all pkg versions since independent versioning applied
