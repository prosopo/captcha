# @prosopo/widget-skeleton

## 2.11.14
### Patch Changes

- Updated dependencies [7b8e109]
- Updated dependencies [355efd3]
- Updated dependencies [070a7ed]
  - @prosopo/types@5.42.5

## 2.11.13
### Patch Changes

- Updated dependencies [8656ae9]
- Updated dependencies [37ff30a]
  - @prosopo/types@5.42.4

## 2.11.12
### Patch Changes

- Updated dependencies [aef11df]
- Updated dependencies [a0a331a]
  - @prosopo/types@5.42.3

## 2.11.11
### Patch Changes

- Updated dependencies [0d40796]
  - @prosopo/types@5.42.2

## 2.11.10
### Patch Changes

- Updated dependencies [de615ad]
- Updated dependencies [4d89269]
  - @prosopo/types@5.42.1

## 2.11.9
### Patch Changes

- Updated dependencies [abda5b1]
  - @prosopo/types@5.42.0

## 2.11.8
### Patch Changes

- Updated dependencies [81c3d08]
  - @prosopo/types@5.41.0

## 2.11.7
### Patch Changes

- Updated dependencies [7737f83]
  - @prosopo/types@5.40.0

## 2.11.6
### Patch Changes

- Updated dependencies [a7b2c42]
- Updated dependencies [f5d1c3d]
- Updated dependencies [9aca715]
  - @prosopo/types@5.39.0

## 2.11.5
### Patch Changes

- Updated dependencies [cd7675f]
- Updated dependencies [dab9014]
- Updated dependencies [0d590bc]
- Updated dependencies [555198b]
- Updated dependencies [7c8754d]
  - @prosopo/types@5.38.0

## 2.11.4
### Patch Changes

- 4e10911: The hosted widget now picks up the colours, corners, font and light/dark theme a site saved in the portal. It reads them from `sites/<siteKey>/appearance.json` next to the bundle on js.prosopo.io. Sites whose widget is added by a plugin (Mailchimp for WordPress, Contact Form 7 and so on) can now change its look without editing any code.
  
  Code on the page still wins: `data-*` attributes and render options override the saved look field by field. A browser remembers the file for each site, so later page views draw straight away. On a first view the widget keeps its space but stays hidden for up to 150 ms while the file arrives, then shows the default look if it hasn't. A copy of the bundle served by the site itself, or built from npm, never fetches the file.
  
  Site settings gain an optional `appearance` field, validated with the same colour and font checks the widget uses.
- Updated dependencies [26150e5]
- Updated dependencies [256d73d]
- Updated dependencies [4e10911]
  - @prosopo/types@5.37.0

## 2.11.3
### Patch Changes

- Updated dependencies [fbf5921]
- Updated dependencies [663539c]
  - @prosopo/types@5.36.0

## 2.11.2
### Patch Changes

- 121fe70: The logo's colour is now set from script instead of inline style attributes, so a site whose `style-src` has no `'unsafe-inline'` no longer logs CSP violations or loses the logo colour.
- Updated dependencies [1e3f6c3]
- Updated dependencies [91be3de]
- Updated dependencies [acdbc58]
- Updated dependencies [db707a9]
  - @prosopo/types@5.35.0

## 2.11.1
### Patch Changes

- Updated dependencies [b1c88ca]
- Updated dependencies [efd8f27]
- Updated dependencies [1f0cf4f]
- Updated dependencies [45944f7]
- Updated dependencies [5998160]
- Updated dependencies [793fe2a]
  - @prosopo/types@5.34.0

## 2.11.0
### Minor Changes

- 2d029db: Sites can now style the widget with their own colours, square or rounded corners, and their own font. Set `palette`, `shape` and `font` in the render options, or use the `data-palette-*` (for example `data-palette-primary`), `data-shape` and `data-font` attributes. All the other colours the widget needs are worked out from the primary colour. Colours that are not hex and fonts that could break the stylesheet are ignored, and the default look is used instead. The Prosopo logo changes to a shade of purple that is easy to read on the chosen background, or to black or white if no purple is.

### Patch Changes

- Updated dependencies [8ae0d52]
- Updated dependencies [2259e3a]
- Updated dependencies [32fe779]
- Updated dependencies [2d029db]
  - @prosopo/types@5.33.0

## 2.10.7
### Patch Changes

- 820cfb4: The widget now works on sites whose Content Security Policy only allows stylesheets carrying a nonce. Pass the nonce as `nonce` in the render options or as `data-nonce` on the widget element; if neither is set, the widget uses the nonce from a script on the page. Before, such a policy blocked the widget's styles and it rendered unstyled.

## 2.10.6
### Patch Changes

- b818c48: The widget logo links to prosopo.io/captcha-help/, and the logo and error links carry the site's hostname, site key, language and which one was clicked.

## 2.10.5
### Patch Changes

- 1966fc1: Bump the npm-minor-and-patch group across 1 directory with 15 updates

## 2.10.4
### Patch Changes

- 2086040: Each kind of build now writes to its own folder under dist: dist/esm (vite ESM), dist/cjs (vite CommonJS), dist/types (declarations), dist/tsc (plain tsc), dist/bundle and dist/bundle-webpack (bundles) and dist/native (the Rust addons). Turbo caches each folder separately, so building one variant no longer overwrites or invalidates another. Package exports point at the new folders; anything importing a file from dist by path has to add the variant folder.
  
  The Rust addons are no longer committed. They are built into dist/native, in debug for development and tests and fully optimised when NODE_ENV=production, so building them now needs a Rust toolchain.
  
  Code that found the repo root or its certificates by climbing a fixed number of folders up from its own file now starts from its package's folder instead (new `packageDir` in @prosopo/util/node). The fixed count stopped working once the build output moved one folder deeper.

## 2.10.3
### Patch Changes

- f31f0d5: Bump vite from 8.1.5 to 8.1.6 in /packages/widget-skeleton
- 46b97b7: Roll up the open Dependabot updates: express 5 (with `@types/express` 5), dotenv 18, undici 8, geolib 4, vitest 5, vite 8.1.6 everywhere, 17 minor and patch bumps (Babel, mongoose, i18next, ip-address, turbo and others), `@angular/router` in the Angular demo, and a GitHub Actions bump.
  
  The whole vitest family moves to 5.0.4, including `@vitest/coverage-v8`, because `@vitest/browser-playwright` 5 only works with vitest 5. The `@types/express-serve-static-core` override moves to 5.1.3 to match `@types/express` 5.
  
  `@prosopo/dotenv` now loads env files with `quiet: true`. Since dotenv 17, every load prints an "injected env" line to stderr unless told not to.

## 2.10.2
### Patch Changes

- a5c953d: Lay the widget out at its natural width in hosts that size it by measuring it.
  
  Size containment on the widget's container-query element left it with no
  intrinsic width, so an inline-block, float, `fit-content` box, table cell,
  flex item, auto grid track or absolutely positioned host found nothing to
  shrink-wrap and fell back to the widget's 170px minimum — rendering it in its
  smallest breakpoint on pages with room for all 302px. A zero-height measuring
  row now states both intrinsic widths, so the widget fills its natural width
  where there is room and still shrinks into parents narrower than it.
  
  `@prosopo/config` gains a `browser` test type, which keeps vitest browser-mode
  suites out of jsdom runs.

## 2.10.1
### Patch Changes

- 92edebd: The widget's loading spinner and the reload icon no longer announce hard-coded English. The spinner is a progress indicator labelled from the new `WIDGET.LOADING` string (in all 32 languages) once translations are loaded, and the reload icon's tooltip uses the same translated label as the button.
- 6d5b7f5: The widget now lays itself out right to left when its language is written right to left (Arabic today). The bundle sets `dir` on the widget from its language, and the checkbox, spinner and logo use start/end spacing so they mirror. The widget still ignores the page's own direction, so an English widget on an Arabic page stays left to right. `@prosopo/locale` gains `getLanguageDirection` for this.

## 2.10.0
### Minor Changes

- 3d45c37: Stop the widget's hover highlights costing a phone user their first tap.
  
  Tapping the checkbox on an iPhone did nothing the first time. The second tap worked. The cause is a rule iOS applies to every page: if the first tap on a control changes what is under the finger, Safari treats it as "show me the hover state" rather than "activate this", and withholds the click. Every control in the widget that lights up on hover was therefore asking to be tapped twice.
  
  Hover feedback is now drawn only where a pointer can actually rest on something. On a desktop nothing changes. On a touch screen the highlight never appears and the first tap activates the control, which is what a visitor expects.
  
  Four places had it, and only one of them was the checkbox:
  
  - the **checkbox** — a state layer around the box
  - the **reload button** in the challenge dialog — a fill change
  - the dialog's **action buttons**, Cancel, Next and Submit — a state layer
  - the **widget container** itself, via a CSS `:hover` rule. This one is easy to miss and matters most: the box that lights up is the one the checkbox sits inside, so it repaints under the finger even when the tap never touches a control with its own hover.
  
  The first three ask `matchMedia("(hover: hover)")` before listening for the pointer at all; the fourth is wrapped in the matching media query. The image tiles never had hover feedback and are unchanged.
  
  None of this came from the recent randomisation work — the React components these replaced carried the same handlers, so it has been there as long as the widget has.
  
  Covered by a test per control asserting no state layer is drawn when the device reports it cannot hover, plus tests for the check itself, including that it assumes a pointer when the environment cannot answer — which is what keeps the existing desktop behaviour, and every existing hover test, intact.

## 2.9.0
### Minor Changes

- e180281: Give the checkbox a different set of class names and a different DOM shape on every page load, so a solver script cannot hardcode a way to find it.
  
  Until now the widget rendered the same markup for every user, forever. The control was always `input.prosopo-checkbox__box`, the label was always `.prosopo-checkbox__label`, and the box always sat inside the same four nested divs at the same pixel offset. Anyone writing a script to click it only had to work that out once. The element `id` was already randomised per render, which bought nothing while everything around it stayed fixed.
  
  Two things change, both generated fresh each time a widget mounts:
  
  - **The names.** Every class inside the checkbox's shadow root is now an 8-character token drawn at mount, in both the loading skeleton and the live control. Selectors scraped from one page load are dead on the next.
  - **The shape.** The fixed four-div nest is now between two and five wrappers, each randomly a `div` or a `span`, so structural and `nth-child` selectors do not hold either. Only elements with no accessible role are used, so no landmark is introduced for a screen reader.
  
  Two related fixes come with it:
  
  - `procaptcha-common`'s checkbox set `data-cy="captcha-checkbox"` on the real input unconditionally, shipping an end-to-end test hook to production. The widget skeleton has always withheld that attribute outside development; the component now does the same.
  - Finding the checkbox's interactive area was itself done by class lookup across two shadow boundaries. `createCheckboxElement` and `createWidgetSkeletonElement` now return the node directly, which is what allows the names to change at all, and removes a lookup that could silently return `null`.
  
  The spinner rules that `procaptcha-common` renders used to live in `widget-skeleton`'s stylesheet — an undeclared dependency that only worked because the component happened to render inside that shadow root. Each package now carries its own, so the two can name things independently.
  
  Breaking for direct API consumers: `WIDGET_CHECKBOX_SPINNER_CSS_CLASS` is gone, since no such class exists any more, and `createWidgetSkeletonElement` returns `{ element, interactiveArea }` rather than a bare element. `createWidgetSkeleton` — what the bundle actually calls — is unchanged.
  
  The one class still fixed is `prosopo-checkbox` on the host element, which sits in the embedding page's light DOM where a site's own CSS may target it. Note also what this does not do: the control is still a real `<input type="checkbox">` in an open shadow root, so a script that looks for it by role or type rather than by name will still find it. Closing the shadow root, or making the real input harder to tell from decoys, is a separate decision with accessibility and testability costs to weigh.

## 2.8.7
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

## 2.8.6
### Patch Changes

- b525956: Refresh the captcha widget appearance with a Material 3 theme across the widget-skeleton, procaptcha-common, procaptcha-react and procaptcha-puzzle packages.
  
  - Split the single tinted surface into M3 surface roles: the widget now sits on a white `surface` (surfaceContainerLowest) and the challenge dialog on `surfaceContainerHigh`.
  - Removed all drop shadows. Separation comes from surface roles and outlines; hover and drag feedback use M3 state layers and outline rings instead.
  - Added shared `typography` (label large / title medium / body medium) and `stateLayer` (8%/10%/10%) tokens, and aligned the shape scale to M3 steps.
  - Buttons: M3 label-large type, 40dp height, spec padding, state-layer hover in place of a brightness filter, and no resting elevation on the filled variant.
  - Added the missing focus indicators (3dp outline, 2dp offset, keyboard-only) to the checkbox, buttons and reload control.
  - Secondary dialog text now uses the `onSurfaceVariant` role rather than reduced opacity.
- 8a4d6ad: Add unit and type tests for the widget skeleton, and harden the two places a
  silent failure was possible:
  
  - The checkbox and logo placeholders were swapped in with an optional chain, so
    renaming a class in the markup produced a widget missing one of them with no
    error at all. `replacePlaceholder` now throws.
  - The build mode was read straight from `process.env` / `import.meta.env`.
    Neither exists everywhere the widget runs, so reading it is now isolated
    behind `readEnvironmentSources`, an unset `NODE_ENV` falls back to the
    bundler's mode rather than defaulting to development, and a bundler shim that
    fails to resolve no longer stops the widget rendering.

## 2.8.5
### Patch Changes

- 2bc8e73: test(widget-skeleton): unit and type tests for the widget shell

## 2.8.4
### Patch Changes

- 6ecc576: chore(deps-dev): bump vitest from 3.2.4 to 3.2.6 in /packages/widget-skeleton
- 619dc9f: chore(deps-dev): bump vite from 6.4.1 to 6.4.3 in /packages/widget-skeleton

## 2.8.3
### Patch Changes

- 566c1f6: Emit a classic-script IIFE build of the procaptcha bundle
  (`procaptcha.bundle.iife.js`, ~1.5 MB / 634 KB gzipped) alongside the
  existing ES-module bundle, so customer integrations can pair
  `<script type="module">` with `<script nomodule>`. Crawlers and runtimes
  that do not execute module scripts (notably Ahrefs' renderer) currently
  skip the bundle entirely and never see the rendered widget link;
  shipping a `nomodule` fallback restores backlink discoverability.
  
  Runtime bundle-name lookup now takes a list of candidate filenames so
  each variant finds its own `<script>` tag in the DOM. The IIFE config
  disables `manualChunks`, sets `inlineDynamicImports: true`, and uses
  `emptyOutDir: false` to co-exist with the ESM build in `dist/bundle/`.
  
  Widget logo anchor hygiene: drop the `#widget` URL fragment, the
  visually-hidden 10000px-offset marketing span, the SVG `<title>`, the
  `aria-label`, and the redundant `prosopo-logo` wrapper. Visible logo
  and "Prosopo" text are unchanged.

## 2.8.2
### Patch Changes

- 5f1ae53: Small CSS change and test file change

## 2.8.1
### Patch Changes

- 06970d2: Missed review comments
- dd3e06e: CSS hot fix

## 2.8.0
### Minor Changes

- 73df23c: Stop widget css from being overriden

### Patch Changes

- 8139819: prosopo namespacing for css

## 2.7.14
### Patch Changes

- 20192d2: Move widget html out of shadow dom

## 2.7.13
### Patch Changes

- 0a38892: feat/cross-os-testing
- a8faa9a: bump license year
- 3acc333: Release 3.3.0

## 2.7.12
### Patch Changes

- 7d5eb3f: bump

## 2.7.11
### Patch Changes

- 93d92a7: little bump for publish all

## 2.7.10
### Patch Changes

- 8ee8434: bump node engines to 24 and npm version to 11
- cfee479: make @prosopo/config a dev dep

## 2.7.9
### Patch Changes

- e926831: mega mini bump for all to trigger publish all
- Updated dependencies [e926831]
  - @prosopo/config@3.1.23

## 2.7.8
### Patch Changes

- 8ce9205: Change engine requirements
- b6e98b2: Run npm audit
- Updated dependencies [8ce9205]
- Updated dependencies [df79c03]
- Updated dependencies [b6e98b2]
  - @prosopo/config@3.1.22

## 2.7.7
### Patch Changes

- Updated dependencies [b8185a4]
  - @prosopo/config@3.1.21

## 2.7.6
### Patch Changes

- Updated dependencies [1e3a838]
  - @prosopo/config@3.1.20

## 2.7.5
### Patch Changes

- 5659b24: Release 3.4.4
- Updated dependencies [5659b24]
  - @prosopo/config@3.1.19

## 2.7.4
### Patch Changes

- 50c4120: Release 3.4.3
- Updated dependencies [50c4120]
  - @prosopo/config@3.1.18

## 2.7.3
### Patch Changes

- 618703f: Release 3.4.2
- Updated dependencies [618703f]
  - @prosopo/config@3.1.17

## 2.7.2
### Patch Changes

- 11303d9: Release 3.4.0
- 18cb28b: Release 3.4.1
- Updated dependencies [11303d9]
- Updated dependencies [18cb28b]
  - @prosopo/config@3.1.16

## 2.7.1
### Patch Changes

- f3f7aec: Release 3.4.0
- Updated dependencies [f3f7aec]
  - @prosopo/config@3.1.15

## 2.7.0
### Minor Changes

- 97edf3f: Adding dom manip checks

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

- 93d5e50: ensure packages have @prosopo/config as dep for vite configs
- 3573f0b: fix npm scripts bundle command
- 3573f0b: build using vite, typecheck using tsc
- efd8102: Add tests for unwrap error helper
- 93d5e50: fix missing dep for @prosopo/config
- 3573f0b: standardise all vite based npm scripts for bundling
- Updated dependencies [3573f0b]
- Updated dependencies [3573f0b]
- Updated dependencies [3573f0b]
- Updated dependencies [2d0dd8a]
  - @prosopo/config@3.1.1

## 2.6.0

### Minor Changes

- a0bfc8a: bump all pkg versions since independent versioning applied
