# @prosopo/procaptcha-pow

## 2.14.47
### Patch Changes

- Updated dependencies [7b8e109]
- Updated dependencies [355efd3]
- Updated dependencies [070a7ed]
  - @prosopo/types@5.42.5
  - @prosopo/api@4.13.7
  - @prosopo/util@3.8.3
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.45
  - @prosopo/procaptcha-common@2.25.6
  - @prosopo/widget-skeleton@2.11.14
  - @prosopo/locale@3.14.9

## 2.14.46
### Patch Changes

- Updated dependencies [8656ae9]
- Updated dependencies [37ff30a]
  - @prosopo/types@5.42.4
  - @prosopo/api@4.13.6
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.44
  - @prosopo/procaptcha-common@2.25.5
  - @prosopo/widget-skeleton@2.11.13

## 2.14.45
### Patch Changes

- Updated dependencies [aef11df]
- Updated dependencies [a0a331a]
  - @prosopo/types@5.42.3
  - @prosopo/api@4.13.5
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.43
  - @prosopo/procaptcha-common@2.25.4
  - @prosopo/widget-skeleton@2.11.12

## 2.14.44
### Patch Changes

- Updated dependencies [0d40796]
  - @prosopo/types@5.42.2
  - @prosopo/api@4.13.4
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.42
  - @prosopo/procaptcha-common@2.25.3
  - @prosopo/widget-skeleton@2.11.11

## 2.14.43
### Patch Changes

- Updated dependencies [de615ad]
- Updated dependencies [4d89269]
  - @prosopo/types@5.42.1
  - @prosopo/api@4.13.3
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.41
  - @prosopo/procaptcha-common@2.25.2
  - @prosopo/widget-skeleton@2.11.10

## 2.14.42
### Patch Changes

- Updated dependencies [abda5b1]
  - @prosopo/types@5.42.0
  - @prosopo/api@4.13.2
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.40
  - @prosopo/procaptcha-common@2.25.1
  - @prosopo/widget-skeleton@2.11.9

## 2.14.41
### Patch Changes

- 81c3d08: Every captcha widget now notes in the page's input record when a challenge opens and when its answer is sent. The puzzle also notes when the piece is picked up, moved by a key and let go. So the provider can read a puzzle or icon-order trail from that record, and it stops storing the separate trail when the record already has it. Widgets still send the separate trail for now, so older providers keep working.
  
  The provider now stores only the part of the input record that an earlier answer from the same page has not already sent.
- Updated dependencies [81c3d08]
  - @prosopo/types@5.41.0
  - @prosopo/procaptcha-common@2.25.0
  - @prosopo/api@4.13.1
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.39
  - @prosopo/widget-skeleton@2.11.8

## 2.14.40
### Patch Changes

- Updated dependencies [8ca5d33]
  - @prosopo/procaptcha-common@2.24.3

## 2.14.39
### Patch Changes

- Updated dependencies [7737f83]
  - @prosopo/types@5.40.0
  - @prosopo/api@4.13.0
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.38
  - @prosopo/procaptcha-common@2.24.2
  - @prosopo/widget-skeleton@2.11.7

## 2.14.38
### Patch Changes

- Updated dependencies [a7b2c42]
- Updated dependencies [f5d1c3d]
- Updated dependencies [9aca715]
  - @prosopo/types@5.39.0
  - @prosopo/api@4.12.1
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.37
  - @prosopo/procaptcha-common@2.24.1
  - @prosopo/widget-skeleton@2.11.6

## 2.14.37
### Patch Changes

- 7c8754d: Add a `region` widget option (`data-region="eu"`) that keeps a site's captcha traffic on provider nodes in one region.
  
  With `region: "eu"` the widget finds its provider through `eu.pronode.prosopo.io`, which only resolves to EU nodes, and a retry after an error picks only from providers the provider list marks as EU. If the list marks none, the retry goes back to the EU name rather than the whole network. The detector prefetch follows the same rule. Without the option nothing changes.
- Updated dependencies [cd7675f]
- Updated dependencies [dab9014]
- Updated dependencies [0d590bc]
- Updated dependencies [555198b]
- Updated dependencies [7c8754d]
  - @prosopo/types@5.38.0
  - @prosopo/api@4.12.0
  - @prosopo/procaptcha-common@2.24.0
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.36
  - @prosopo/widget-skeleton@2.11.5

## 2.14.36
### Patch Changes

- Updated dependencies [a030b7b]
  - @prosopo/fingerprint@2.8.35
  - @prosopo/procaptcha-common@2.23.28

## 2.14.35
### Patch Changes

- Updated dependencies [7735f1b]
- Updated dependencies [26150e5]
- Updated dependencies [256d73d]
- Updated dependencies [4e10911]
- Updated dependencies [d313dc4]
  - @prosopo/procaptcha-common@2.23.27
  - @prosopo/types@5.37.0
  - @prosopo/util@3.8.2
  - @prosopo/widget-skeleton@2.11.4
  - @prosopo/api@4.11.14
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.34
  - @prosopo/locale@3.14.8

## 2.14.34
### Patch Changes

- Updated dependencies [175bdf0]
- Updated dependencies [fbf5921]
- Updated dependencies [4f0039f]
- Updated dependencies [663539c]
  - @prosopo/fingerprint@2.8.33
  - @prosopo/types@5.36.0
  - @prosopo/util@3.8.1
  - @prosopo/api@4.11.13
  - @prosopo/common@3.3.2
  - @prosopo/procaptcha-common@2.23.26
  - @prosopo/widget-skeleton@2.11.3
  - @prosopo/locale@3.14.7

## 2.14.33
### Patch Changes

- Updated dependencies [c4b5647]
- Updated dependencies [121fe70]
- Updated dependencies [1e3f6c3]
- Updated dependencies [91be3de]
- Updated dependencies [acdbc58]
- Updated dependencies [db707a9]
  - @prosopo/util-crypto@13.7.0
  - @prosopo/widget-skeleton@2.11.2
  - @prosopo/types@5.35.0
  - @prosopo/util@3.8.0
  - @prosopo/fingerprint@2.8.32
  - @prosopo/procaptcha-common@2.23.25
  - @prosopo/api@4.11.12
  - @prosopo/common@3.3.2
  - @prosopo/locale@3.14.6

## 2.14.32
### Patch Changes

- Updated dependencies [b1c88ca]
- Updated dependencies [efd8f27]
- Updated dependencies [1f0cf4f]
- Updated dependencies [45944f7]
- Updated dependencies [5998160]
- Updated dependencies [793fe2a]
- Updated dependencies [05c784b]
- Updated dependencies [ce42739]
  - @prosopo/types@5.34.0
  - @prosopo/util@3.7.2
  - @prosopo/procaptcha-common@2.23.24
  - @prosopo/api@4.11.11
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.31
  - @prosopo/widget-skeleton@2.11.1
  - @prosopo/locale@3.14.5

## 2.14.31
### Patch Changes

- 2d029db: Sites can now style the widget with their own colours, square or rounded corners, and their own font. Set `palette`, `shape` and `font` in the render options, or use the `data-palette-*` (for example `data-palette-primary`), `data-shape` and `data-font` attributes. All the other colours the widget needs are worked out from the primary colour. Colours that are not hex and fonts that could break the stylesheet are ignored, and the default look is used instead. The Prosopo logo changes to a shade of purple that is easy to read on the chosen background, or to black or white if no purple is.
- Updated dependencies [8ae0d52]
- Updated dependencies [2259e3a]
- Updated dependencies [32fe779]
- Updated dependencies [2d029db]
  - @prosopo/types@5.33.0
  - @prosopo/widget-skeleton@2.11.0
  - @prosopo/procaptcha-common@2.23.23
  - @prosopo/api@4.11.10
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.30

## 2.14.30
### Patch Changes

- 820cfb4: The widget now works on sites whose Content Security Policy only allows stylesheets carrying a nonce. Pass the nonce as `nonce` in the render options or as `data-nonce` on the widget element; if neither is set, the widget uses the nonce from a script on the page. Before, such a policy blocked the widget's styles and it rendered unstyled.
- Updated dependencies [820cfb4]
  - @prosopo/types@5.32.7
  - @prosopo/widget-skeleton@2.10.7
  - @prosopo/procaptcha-common@2.23.22
  - @prosopo/api@4.11.9
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.29

## 2.14.29
### Patch Changes

- Updated dependencies [869afe9]
  - @prosopo/types@5.32.6
  - @prosopo/api@4.11.8
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.28
  - @prosopo/procaptcha-common@2.23.21

## 2.14.28
### Patch Changes

- Updated dependencies [39f7f5d]
- Updated dependencies [72a65e0]
  - @prosopo/types@5.32.5
  - @prosopo/api@4.11.7
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.27
  - @prosopo/procaptcha-common@2.23.20

## 2.14.27
### Patch Changes

- Updated dependencies [4d2a7fc]
- Updated dependencies [84cc501]
- Updated dependencies [73f2e14]
  - @prosopo/procaptcha-common@2.23.19
  - @prosopo/types@5.32.4
  - @prosopo/api@4.11.6
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.26

## 2.14.26
### Patch Changes

- Updated dependencies [b4e427e]
  - @prosopo/procaptcha-common@2.23.18

## 2.14.25
### Patch Changes

- Updated dependencies [3162109]
- Updated dependencies [2fa0548]
- Updated dependencies [1a51d8b]
  - @prosopo/procaptcha-common@2.23.17
  - @prosopo/types@5.32.3
  - @prosopo/api@4.11.5
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.25

## 2.14.24
### Patch Changes

- Updated dependencies [b0d6c75]
  - @prosopo/procaptcha-common@2.23.16

## 2.14.23
### Patch Changes

- b818c48: The widget logo links to prosopo.io/captcha-help/, and the logo and error links carry the site's hostname, site key, language and which one was clicked.
- Updated dependencies [b818c48]
  - @prosopo/widget-skeleton@2.10.6
  - @prosopo/procaptcha-common@2.23.15

## 2.14.22
### Patch Changes

- Updated dependencies [da603f4]
  - @prosopo/types@5.32.2
  - @prosopo/api@4.11.4
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.24
  - @prosopo/procaptcha-common@2.23.14

## 2.14.21
### Patch Changes

- Updated dependencies [a06ca60]
  - @prosopo/types@5.32.1
  - @prosopo/api@4.11.3
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.23
  - @prosopo/procaptcha-common@2.23.13

## 2.14.20
### Patch Changes

- Updated dependencies [aa3afc2]
  - @prosopo/procaptcha-common@2.23.12

## 2.14.19
### Patch Changes

- Updated dependencies [55da81f]
  - @prosopo/types@5.32.0
  - @prosopo/api@4.11.2
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.22
  - @prosopo/procaptcha-common@2.23.11

## 2.14.18
### Patch Changes

- 43aa3df: The checkbox reports where and how it was activated instead of passing on the raw event.
- 43aa3df: Optionally draw the widget checkbox in a frame served beside the bundle (build flag PROSOPO_FRAMED_CHECKBOX).
- Updated dependencies [43aa3df]
- Updated dependencies [43aa3df]
- Updated dependencies [1f29d99]
- Updated dependencies [adabe50]
  - @prosopo/procaptcha-common@2.23.10
  - @prosopo/types@5.31.0
  - @prosopo/api@4.11.1
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.21

## 2.14.17
### Patch Changes

- Updated dependencies [a7a60f4]
- Updated dependencies [b877bd4]
  - @prosopo/types@5.30.0
  - @prosopo/api@4.11.0
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.20
  - @prosopo/procaptcha-common@2.23.9

## 2.14.16
### Patch Changes

- Updated dependencies [93620d4]
  - @prosopo/types@5.29.1
  - @prosopo/api@4.10.4
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.19
  - @prosopo/procaptcha-common@2.23.8

## 2.14.15
### Patch Changes

- Updated dependencies [8473b14]
- Updated dependencies [88aa878]
- Updated dependencies [41af027]
- Updated dependencies [89c3078]
- Updated dependencies [206235c]
- Updated dependencies [5345619]
- Updated dependencies [2e606df]
- Updated dependencies [f7e7ea0]
- Updated dependencies [8c68a26]
- Updated dependencies [c677fb6]
  - @prosopo/util-crypto@13.6.6
  - @prosopo/types@5.29.0
  - @prosopo/procaptcha-common@2.23.7
  - @prosopo/api@4.10.3
  - @prosopo/util@3.7.1
  - @prosopo/fingerprint@2.8.18
  - @prosopo/common@3.3.2
  - @prosopo/locale@3.14.4
  - @prosopo/widget-skeleton@2.10.5

## 2.14.14
### Patch Changes

- Updated dependencies [624db1a]
  - @prosopo/types@5.28.2
  - @prosopo/api@4.10.2
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.17
  - @prosopo/procaptcha-common@2.23.6

## 2.14.13
### Patch Changes

- Updated dependencies [b2e3f27]
  - @prosopo/types@5.28.1
  - @prosopo/api@4.10.1
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.16
  - @prosopo/procaptcha-common@2.23.5

## 2.14.12
### Patch Changes

- Updated dependencies [2732f63]
- Updated dependencies [fc89f02]
  - @prosopo/util@3.7.0
  - @prosopo/types@5.28.0
  - @prosopo/api@4.10.0
  - @prosopo/locale@3.14.3
  - @prosopo/procaptcha-common@2.23.4
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.15

## 2.14.11
### Patch Changes

- 213678a: A routing machine that sends a user from PoW to icon-order now actually serves them icon-order. Before, the provider dropped that escalation and let the PoW solve pass on its own, and the PoW widget ignored an icon-order escalation if one arrived. A site without the icon-order flag gets puzzle (or image) instead, as with any other disabled type.
  
  The missing-click and changed-IP checks also no longer replace a routed icon-order challenge with an image one.
- Updated dependencies [e1cb7f4]
- Updated dependencies [7caad4c]
- Updated dependencies [6b96e77]
- Updated dependencies [a191c21]
  - @prosopo/types@5.27.0
  - @prosopo/util@3.6.1
  - @prosopo/util-crypto@13.6.5
  - @prosopo/api@4.9.2
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.14
  - @prosopo/procaptcha-common@2.23.3
  - @prosopo/locale@3.14.2
  - @prosopo/widget-skeleton@2.10.5

## 2.14.10
### Patch Changes

- Updated dependencies [d9520ea]
- Updated dependencies [1ba238e]
  - @prosopo/types@5.26.0
  - @prosopo/util@3.6.0
  - @prosopo/api@4.9.1
  - @prosopo/procaptcha-common@2.23.2
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.13
  - @prosopo/locale@3.14.1

## 2.14.9
### Patch Changes

- Updated dependencies [b80b627]
- Updated dependencies [007f43c]
  - @prosopo/types@5.25.0
  - @prosopo/api@4.9.0
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.12
  - @prosopo/procaptcha-common@2.23.1

## 2.14.8
### Patch Changes

- Updated dependencies [91ef450]
- Updated dependencies [7c58be4]
- Updated dependencies [cdea91f]
- Updated dependencies [f679760]
- Updated dependencies [cf9a1bb]
- Updated dependencies [cdea91f]
- Updated dependencies [ec4ed10]
  - @prosopo/types@5.24.0
  - @prosopo/api@4.8.7
  - @prosopo/procaptcha-common@2.23.0
  - @prosopo/locale@3.14.0
  - @prosopo/util-crypto@13.6.4
  - @prosopo/util@3.5.0
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.11

## 2.14.7
### Patch Changes

- Updated dependencies [bea67d6]
  - @prosopo/types@5.23.1
  - @prosopo/api@4.8.6
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.10
  - @prosopo/procaptcha-common@2.22.5

## 2.14.6
### Patch Changes

- Updated dependencies [186debd]
  - @prosopo/procaptcha-common@2.22.4

## 2.14.5
### Patch Changes

- Updated dependencies [ae0fc8d]
- Updated dependencies [77fdb57]
  - @prosopo/types@5.23.0
  - @prosopo/api@4.8.5
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.9
  - @prosopo/procaptcha-common@2.22.3

## 2.14.4
### Patch Changes

- Updated dependencies [8bf0957]
  - @prosopo/types@5.22.0
  - @prosopo/api@4.8.4
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.8
  - @prosopo/procaptcha-common@2.22.2

## 2.14.3
### Patch Changes

- Updated dependencies [b18a733]
- Updated dependencies [fb7e3ec]
- Updated dependencies [25a151e]
  - @prosopo/types@5.21.0
  - @prosopo/api@4.8.3
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.7
  - @prosopo/procaptcha-common@2.22.1

## 2.14.2
### Patch Changes

- Updated dependencies [23ef59a]
- Updated dependencies [b52263f]
- Updated dependencies [f53d027]
  - @prosopo/types@5.20.2
  - @prosopo/procaptcha-common@2.22.0
  - @prosopo/api@4.8.2
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.6
  - @prosopo/locale@3.13.2
  - @prosopo/util@3.4.0
  - @prosopo/util-crypto@13.6.3
  - @prosopo/widget-skeleton@2.10.5

## 2.14.1
### Patch Changes

- f019ec4: The widget now tells the provider which platform embedded it, in an `x-prosopo-integration` header. It reports `mc4wp` for Mailchimp for WordPress and `procaptcha-wordpress` for the Procaptcha WordPress plugin, recognised from the markup each one renders the widget into, so existing installs report without an update. Other sites can name themselves with the `integration` render option or a `data-integration` attribute.
- Updated dependencies [6fa6155]
- Updated dependencies [f019ec4]
  - @prosopo/procaptcha-common@2.21.11
  - @prosopo/types@5.20.1
  - @prosopo/api@4.8.1
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.5

## 2.14.0
### Minor Changes

- f13677e: Solve PoW captchas across a pool of web workers. The nonce space is divided and conquered across the pool (worker `i` tries nonces `i, i+N, i+2N, …`), keeping the UI responsive on higher-difficulty challenges, with a synchronous fallback when web workers are unavailable. The pool defaults to 4 workers (`PROSOPO_POW_WORKERS`) and never uses more than one fewer than the device's cores, so the page keeps a core free. Adds the `solvePoWOffset` helper to `@prosopo/util`; `@prosopo/procaptcha-pow` now solves PoW challenges on a worker pool internally.

### Patch Changes

- 76b6edd: The widget now tells the provider which bundle it is and where it was loaded from, on every request:
  
  - `X-Prosopo-Bundle-Version`: the release the bundle was built from, or `dev` for a local build.
  - `X-Prosopo-Bundle-Origin`: the origin the widget's code came from. `https://js.prosopo.io` is the hosted bundle. Anything else is a site serving its own copy, or building our npm packages into its app.
  
  Providers store request headers on the session and in the request logs, so together with the site key these show which sites self-host and which version each one runs.
  
  The provider now allows both headers in CORS. Every provider must run this version before the new bundle is published to the CDN: a widget sending these headers to an older provider fails the browser's preflight check and cannot load a captcha.
- Updated dependencies [1966fc1]
- Updated dependencies [c69b636]
- Updated dependencies [78107d9]
- Updated dependencies [d6cc6fe]
- Updated dependencies [f13677e]
- Updated dependencies [77bd891]
- Updated dependencies [76b6edd]
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.4
  - @prosopo/locale@3.13.2
  - @prosopo/procaptcha-common@2.21.10
  - @prosopo/types@5.20.0
  - @prosopo/util@3.4.0
  - @prosopo/util-crypto@13.6.3
  - @prosopo/widget-skeleton@2.10.5
  - @prosopo/api@4.8.0

## 2.13.19
### Patch Changes

- 2086040: Each kind of build now writes to its own folder under dist: dist/esm (vite ESM), dist/cjs (vite CommonJS), dist/types (declarations), dist/tsc (plain tsc), dist/bundle and dist/bundle-webpack (bundles) and dist/native (the Rust addons). Turbo caches each folder separately, so building one variant no longer overwrites or invalidates another. Package exports point at the new folders; anything importing a file from dist by path has to add the variant folder.
  
  The Rust addons are no longer committed. They are built into dist/native, in debug for development and tests and fully optimised when NODE_ENV=production, so building them now needs a Rust toolchain.
  
  Code that found the repo root or its certificates by climbing a fixed number of folders up from its own file now starts from its package's folder instead (new `packageDir` in @prosopo/util/node). The fixed count stopped working once the build output moved one folder deeper.
- Updated dependencies [2086040]
- Updated dependencies [915f30b]
  - @prosopo/api@4.7.7
  - @prosopo/common@3.3.1
  - @prosopo/fingerprint@2.8.3
  - @prosopo/locale@3.13.1
  - @prosopo/procaptcha-common@2.21.9
  - @prosopo/types@5.19.0
  - @prosopo/util-crypto@13.6.2
  - @prosopo/util@3.3.17
  - @prosopo/widget-skeleton@2.10.4

## 2.13.18
### Patch Changes

- Updated dependencies [b460b0b]
- Updated dependencies [159766a]
- Updated dependencies [96dbf9a]
  - @prosopo/locale@3.13.0
  - @prosopo/types@5.18.0
  - @prosopo/procaptcha-common@2.21.8
  - @prosopo/api@4.7.6
  - @prosopo/common@3.3.0
  - @prosopo/fingerprint@2.8.2

## 2.13.17
### Patch Changes

- Updated dependencies [49892fc]
  - @prosopo/locale@3.12.1
  - @prosopo/types@5.17.1
  - @prosopo/api@4.7.5
  - @prosopo/common@3.3.0
  - @prosopo/fingerprint@2.8.1
  - @prosopo/procaptcha-common@2.21.7

## 2.13.16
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
- Updated dependencies [f31f0d5]
- Updated dependencies [46b97b7]
- Updated dependencies [d2148c8]
- Updated dependencies [2bcf2fe]
  - @prosopo/widget-skeleton@2.10.3
  - @prosopo/api@4.7.4
  - @prosopo/common@3.3.0
  - @prosopo/fingerprint@2.8.0
  - @prosopo/locale@3.12.0
  - @prosopo/procaptcha-common@2.21.6
  - @prosopo/types@5.17.0
  - @prosopo/util@3.3.16
  - @prosopo/util-crypto@13.6.1

## 2.13.15
### Patch Changes

- Updated dependencies [b6e9459]
- Updated dependencies [a5c953d]
  - @prosopo/locale@3.11.1
  - @prosopo/widget-skeleton@2.10.2
  - @prosopo/common@3.2.3
  - @prosopo/types@5.16.3
  - @prosopo/procaptcha-common@2.21.5
  - @prosopo/api@4.7.3
  - @prosopo/fingerprint@2.7.65
  - @prosopo/util@3.3.15
  - @prosopo/util-crypto@13.6.0

## 2.13.14
### Patch Changes

- Updated dependencies [49e9385]
- Updated dependencies [03df637]
  - @prosopo/locale@3.11.0
  - @prosopo/types@5.16.2
  - @prosopo/common@3.2.2
  - @prosopo/api@4.7.2
  - @prosopo/fingerprint@2.7.64
  - @prosopo/procaptcha-common@2.21.4

## 2.13.13
### Patch Changes

- Updated dependencies [e841741]
  - @prosopo/locale@3.10.1
  - @prosopo/common@3.2.1
  - @prosopo/types@5.16.1
  - @prosopo/api@4.7.1
  - @prosopo/fingerprint@2.7.63
  - @prosopo/procaptcha-common@2.21.3

## 2.13.12
### Patch Changes

- 6b11b15: The widget now tells the provider which language to use, so the challenge text comes back in the user's language.
  
  - The widget sends its language in a `Prosopo-Lang` header on every provider request. It uses the site's `data-language` if set, otherwise the browser's languages. The browser's own `Accept-Language` is left untouched, so bot detection still sees the real value.
  - `data-language` may list several codes (`"xx, tr"`). The first one we support wins. If none are supported, the widget uses the browser's language instead of English.
  - The provider picks `?lng=`, then `Prosopo-Lang`, then `Accept-Language`, then English.
  - A variant uses its parent's catalogue (`zh-SG` → `zh`, `pt-PT` → `pt`). Traditional Chinese (`zh-TW`, `zh-HK`, `zh-Hant`) skips the Simplified `zh` catalogue and moves on to the reader's next language. `nb`/`nn` map to `no`, `in` to `id` and `jw` to `jv`.
  - The widget no longer reads or writes an `i18next` cookie or local storage key on the host site.
  - `ApiClient`/`ProviderApi` take optional default headers as a 4th constructor argument.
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
  - @prosopo/fingerprint@2.7.62
  - @prosopo/procaptcha-common@2.21.2

## 2.13.11
### Patch Changes

- aab71a1: On a slow device the proof-of-work can take longer than the provider's one-minute window, and the provider then rejects it. The widget reported that as a failed captcha. It now reports it as an expired challenge, which shows the "captcha solution has expired" message, and resets so the user can tick the box again for a new challenge.
- Updated dependencies [1f36456]
- Updated dependencies [0e02b4b]
  - @prosopo/types@5.15.1
  - @prosopo/util@3.3.15
  - @prosopo/procaptcha-common@2.21.1
  - @prosopo/api@4.6.1
  - @prosopo/common@3.1.65
  - @prosopo/fingerprint@2.7.61
  - @prosopo/locale@3.9.1
  - @prosopo/util-crypto@13.6.0
  - @prosopo/widget-skeleton@2.10.1

## 2.13.10
### Patch Changes

- Updated dependencies [4570692]
  - @prosopo/procaptcha-common@2.21.0
  - @prosopo/api@4.6.0
  - @prosopo/types@5.15.0
  - @prosopo/locale@3.9.0
  - @prosopo/common@3.1.64
  - @prosopo/fingerprint@2.7.60

## 2.13.9
### Patch Changes

- Updated dependencies [b299a91]
- Updated dependencies [e13d7a8]
- Updated dependencies [270395d]
  - @prosopo/types@5.14.0
  - @prosopo/api@4.5.0
  - @prosopo/procaptcha-common@2.20.0
  - @prosopo/locale@3.8.0
  - @prosopo/common@3.1.63
  - @prosopo/fingerprint@2.7.59

## 2.13.8
### Patch Changes

- Updated dependencies [1c13037]
- Updated dependencies [2e69b83]
- Updated dependencies [f961dab]
- Updated dependencies [a17e8eb]
- Updated dependencies [7d57d2a]
- Updated dependencies [dcb691b]
- Updated dependencies [80b7780]
- Updated dependencies [dd4c27c]
  - @prosopo/types@5.13.0
  - @prosopo/procaptcha-common@2.19.0
  - @prosopo/util@3.3.14
  - @prosopo/api@4.4.0
  - @prosopo/locale@3.7.0
  - @prosopo/common@3.1.62
  - @prosopo/fingerprint@2.7.58
  - @prosopo/util-crypto@13.6.0
  - @prosopo/widget-skeleton@2.10.1

## 2.13.7
### Patch Changes

- af4a7e7: Stop two stale-state bugs in the challenge widgets.
  
  - The image, PoW and puzzle widgets no longer call the site's success or failure callback when a solve comes back after the widget was destroyed.
  - Resetting the image widget now clears the earlier solve's two-minute expiry timer, so it can no longer fire `expired` against the new session.
- 54a07f3: Provider errors shown in the widget now use the widget's configured language. The provider translates errors into the browser's language, so a German widget in an English browser showed English errors. The widget now translates the error key itself and keeps the provider's text only for errors its catalogue does not know.
- 082346b: Removing or resetting a widget now stops its expiry timers. Before, a widget torn down after a solve (by `procaptcha.reset()`, `procaptcha.remove()` or a frictionless escalation) still fired `onExpired` two minutes later. That removed the token the replacement widget had just put into the form and reset the page's own state. The image challenge's timeout could also fire `onChallengeExpired` after the widget was gone.
- Updated dependencies [ede4352]
- Updated dependencies [4ea2ca9]
- Updated dependencies [de6bb08]
- Updated dependencies [2145922]
- Updated dependencies [b017dfb]
- Updated dependencies [8ed0eb8]
- Updated dependencies [06784d0]
- Updated dependencies [06784d0]
- Updated dependencies [8d7ba8c]
- Updated dependencies [995e954]
- Updated dependencies [97a799e]
- Updated dependencies [9fc1e8a]
- Updated dependencies [4461043]
- Updated dependencies [92edebd]
- Updated dependencies [7b65240]
- Updated dependencies [54a07f3]
- Updated dependencies [b38d55f]
- Updated dependencies [b75e9b7]
- Updated dependencies [6d5b7f5]
  - @prosopo/util-crypto@13.6.0
  - @prosopo/types@5.12.0
  - @prosopo/procaptcha-common@2.18.2
  - @prosopo/util@3.3.13
  - @prosopo/locale@3.6.2
  - @prosopo/common@3.1.61
  - @prosopo/widget-skeleton@2.10.1
  - @prosopo/fingerprint@2.7.57
  - @prosopo/api@4.3.8

## 2.13.6
### Patch Changes

- Updated dependencies [254bc05]
  - @prosopo/types@5.11.1
  - @prosopo/api@4.3.7
  - @prosopo/fingerprint@2.7.56
  - @prosopo/procaptcha-common@2.18.1

## 2.13.5
### Patch Changes

- Updated dependencies [59b7e87]
- Updated dependencies [b5e55a6]
- Updated dependencies [294b480]
- Updated dependencies [0c8678e]
- Updated dependencies [b77c5f4]
- Updated dependencies [caabd39]
- Updated dependencies [dab0338]
- Updated dependencies [0d29dde]
  - @prosopo/types@5.11.0
  - @prosopo/common@3.1.60
  - @prosopo/locale@3.6.1
  - @prosopo/procaptcha-common@2.18.0
  - @prosopo/api@4.3.6
  - @prosopo/util@3.3.12
  - @prosopo/fingerprint@2.7.55

## 2.13.4
### Patch Changes

- 20542d8: Send page scroll events with the captcha's behavioural data.
  
  The widget now passes a fourth collector, the page's scroll position and the
  time of each scroll, alongside mouse, touch and click data, and the provider
  stores it as `c4` on the captcha record. People scroll in uneven bursts while
  bots tend to scroll at a steady rate, so this gives detection something to
  work with. Detector bundles that predate the scroll tracker simply send no
  `c4`.
- eebe6ee: Stop re-sending a consumed sessionId, and keep `CAPTCHA.NO_SESSION_FOUND` off the checkbox.
  
  A provider consumes a session when it issues a challenge against it, so a second challenge fetch carrying the same id cannot succeed. Three changes follow from that:
  
  - The puzzle widget's wrong-answer path called `manager.start()` again on the same session. It now hands back to the frictionless wrapper through `onReload`, which mints a new session and re-mounts the widget with `autoStart` — the same route the reload button already took. `onReload` gains an options argument, and `ProcaptchaProps` gains `startShowRetry`, so the replacement challenge still carries the retry prompt across the re-mount.
  - The puzzle manager tracks the id it has already exchanged for a challenge and short-circuits rather than re-sending it, covering the other paths that re-enter `start()`. The id is marked once the provider has answered, not before the request goes out, so a throw still falls over onto another provider.
  - `CAPTCHA.NO_SESSION_FOUND` is now treated as an internal recovery signal in the puzzle, PoW and image widgets and in the frictionless wrapper: where a re-mint is going to happen the widget holds its loading state instead of rendering the error. With no recovery route available the error is still shown.
  
  The wrapper's restart is no longer a flat ten seconds. `getRestartDelayMs` in `@prosopo/procaptcha-common` doubles it to a two-minute ceiling, jittered over the top half of each interval, so a client that keeps losing its session retries indefinitely at a bounded rate.
- Updated dependencies [fda0eba]
- Updated dependencies [1728cd0]
- Updated dependencies [20542d8]
- Updated dependencies [eebe6ee]
  - @prosopo/types@5.10.2
  - @prosopo/procaptcha-common@2.17.3
  - @prosopo/api@4.3.5
  - @prosopo/fingerprint@2.7.54

## 2.13.3
### Patch Changes

- Updated dependencies [4c9b84b]
  - @prosopo/types@5.10.1
  - @prosopo/api@4.3.4
  - @prosopo/fingerprint@2.7.53
  - @prosopo/procaptcha-common@2.17.2

## 2.13.2
### Patch Changes

- Updated dependencies [3d45c37]
- Updated dependencies [4cc28db]
- Updated dependencies [d3b3286]
  - @prosopo/widget-skeleton@2.10.0
  - @prosopo/procaptcha-common@2.17.1

## 2.13.1
### Patch Changes

- Updated dependencies [94929c3]
- Updated dependencies [a9141c3]
- Updated dependencies [a9141c3]
- Updated dependencies [a9141c3]
- Updated dependencies [e180281]
- Updated dependencies [5e5fb9e]
  - @prosopo/procaptcha-common@2.17.0
  - @prosopo/locale@3.6.0
  - @prosopo/common@3.1.59
  - @prosopo/types@5.10.0
  - @prosopo/util-crypto@13.5.33
  - @prosopo/util@3.3.11
  - @prosopo/widget-skeleton@2.9.0
  - @prosopo/api@4.3.3
  - @prosopo/fingerprint@2.7.52

## 2.13.0
### Minor Changes

- 59c02da: Replace React with vanilla TS/DOM in the widget.
  
  The widget packages no longer depend on react, react-dom, @emotion or
  react-i18next: every component is now a `mount*` function returning a handle
  with `update`/`destroy`. `useTranslation` is replaced by `createTranslator`,
  which exposes i18next's `t` plus the events that used to trigger a re-render.
  The rendered markup, styling and behaviour are unchanged — only the
  implementation is.
  
  Everything the widget has gained since this rewrite started is carried over,
  so nothing is lost by dropping React: the shared challenge surface (popup and
  float placement, escape/outside-click dismissal and the dialog focus trap),
  the image-tile and puzzle-piece keyboard paths, the checkbox's focus handover
  across the loading swap, the server-rendered puzzle imagery, `startMode:
  "manual"` with `window.procaptcha.start()`, `data-bind` / targeted
  `execute(widgetId)`, the Web Bot Auth "authenticated" badge, the client
  session id, and the bounded session re-mint and reload handling in the
  frictionless wrapper.

### Patch Changes

- Updated dependencies [59c02da]
  - @prosopo/procaptcha-common@2.16.0
  - @prosopo/locale@3.5.0
  - @prosopo/common@3.1.58
  - @prosopo/types@5.9.2
  - @prosopo/api@4.3.2
  - @prosopo/fingerprint@2.7.51

## 2.12.8
### Patch Changes

- Updated dependencies [a22069d]
  - @prosopo/types@5.9.1
  - @prosopo/locale@3.4.4
  - @prosopo/api@4.3.1
  - @prosopo/common@3.1.57
  - @prosopo/fingerprint@2.7.50
  - @prosopo/procaptcha-common@2.15.1

## 2.12.7
### Patch Changes

- Updated dependencies [a606f54]
- Updated dependencies [0f23010]
  - @prosopo/types@5.9.0
  - @prosopo/procaptcha-common@2.15.0
  - @prosopo/api@4.3.0
  - @prosopo/fingerprint@2.7.49

## 2.12.6
### Patch Changes

- Updated dependencies [be25974]
  - @prosopo/types@5.8.5
  - @prosopo/api@4.2.5
  - @prosopo/fingerprint@2.7.48
  - @prosopo/procaptcha-common@2.14.2

## 2.12.5
### Patch Changes

- f4e4a83: chore(deps): roll up the open dependabot bumps (react 19.3, mongoose 9.10, @polkadot/util 14, redis 6, cron-parser 5, react-i18next 17 with i18next 26, @scure/base 2, cypress 16, rollup/babel plugin majors, vitest 4.1.11, angular 20.3.28, js-yaml)
- Updated dependencies [f4e4a83]
- Updated dependencies [c386199]
- Updated dependencies [d710b7f]
- Updated dependencies [d4e9425]
- Updated dependencies [ae121df]
- Updated dependencies [0be8838]
  - @prosopo/common@3.1.56
  - @prosopo/locale@3.4.3
  - @prosopo/procaptcha-common@2.14.1
  - @prosopo/types@5.8.4
  - @prosopo/util-crypto@13.5.32
  - @prosopo/util@3.3.10
  - @prosopo/api@4.2.4
  - @prosopo/fingerprint@2.7.47

## 2.12.4
### Patch Changes

- 864ddde: Make the challenges usable with a keyboard and a screen reader.
  
  The puzzle could only be solved by dragging with a mouse or a finger. The piece
  was a plain `div`, so it could not be tabbed to, had no name or role, and a
  screen reader announced nothing at all — a user on assistive tech could tick "I
  am human", get a silent overlay, and have no way forward. The image captcha had
  the same problem in its tiles.
  
  What changed:
  
  - The puzzle piece can now be focused and moved with the arrow keys (hold shift
    for smaller steps, Home to start over, Enter or Space to submit). It has a
    name, a role, and a visible focus ring.
  - The puzzle announces its state as you go: where the piece is, as a percentage
    across and down the board; that an answer is being checked; and that a failed
    go has been replaced by a fresh puzzle.
  - The image captcha tiles are now buttons rather than clickable `div`s, so they
    can be tabbed to and activated with Enter or Space, and they report whether
    they are selected instead of only looking selected.
  - Both challenges now open as a proper dialog: it takes focus when it opens,
    keeps Tab inside itself, and gives focus back to the checkbox on close.
  - The spinner that replaces the checkbox while a check runs used to drop focus
    to the top of the page without saying why. It now takes focus in the
    checkbox's place, names itself, and hands focus back when the check finishes.
    This affects the pow, image and puzzle flows.
  - The puzzle's on-screen text was hardcoded English. It now goes through the
    locale package, and the new strings are translated into all 32 locales.
  
  A visual puzzle still cannot be solved by someone who cannot see it — the widget
  is never told where the target is, so there is nothing it could describe. Sites
  that need a challenge a blind user can complete should use the pow captcha type,
  which needs no interaction beyond the checkbox.
- Updated dependencies [028a158]
- Updated dependencies [028a158]
- Updated dependencies [3958046]
- Updated dependencies [864ddde]
- Updated dependencies [028a158]
  - @prosopo/procaptcha-common@2.14.0
  - @prosopo/types@5.8.3
  - @prosopo/locale@3.4.2
  - @prosopo/api@4.2.3
  - @prosopo/common@3.1.55
  - @prosopo/fingerprint@2.7.46

## 2.12.3
### Patch Changes

- Updated dependencies [124784f]
- Updated dependencies [477b4e7]
- Updated dependencies [e4d6f06]
  - @prosopo/procaptcha-common@2.13.3
  - @prosopo/types@5.8.2
  - @prosopo/api@4.2.2
  - @prosopo/fingerprint@2.7.45

## 2.12.2
### Patch Changes

- Updated dependencies [0c1f301]
- Updated dependencies [32d286d]
  - @prosopo/types@5.8.1
  - @prosopo/api@4.2.1
  - @prosopo/fingerprint@2.7.44
  - @prosopo/procaptcha-common@2.13.2

## 2.12.1
### Patch Changes

- Updated dependencies [929d99b]
- Updated dependencies [934fa5d]
- Updated dependencies [27f525e]
- Updated dependencies [af267c2]
  - @prosopo/types@5.8.0
  - @prosopo/api@4.2.0
  - @prosopo/fingerprint@2.7.43
  - @prosopo/procaptcha-common@2.13.1

## 2.12.0
### Minor Changes

- d288371: Let a site choose where a challenge opens, and which button triggers it.
  
  - `placement: "popup" | "float"`, also `data-placement`. `popup` is the default and unchanged. `float` opens the challenge directly above the widget and keeps it pinned there as the page scrolls, leaves the page usable behind it, and dismisses on Escape or an outside click. An invisible widget always uses popup.
  - `bind: "#selector"`, also `data-bind`. The matching host-page button triggers that one widget, in visible or invisible mode. The click's default action is prevented so a submit button does not post the form before a token exists.
  - `execute(widgetId?)`. Called with no argument every widget responds, as before. Called with the id `render()` returns, only that widget runs. Implicitly rendered invisible buttons now trigger only their own widget.
  
  Behaviour changes for existing widgets:
  
  - Escape now closes the image and puzzle challenge in both placements. For the image captcha this runs the cancel path, which fires `onClose` and restarts frictionless.
  - Image and puzzle now present on one shared `ChallengeSurface`. Both were already portalled to `document.body`, so neither moves in the page, but the markup around them changed: the outer layer keeps `prosopo-modalOuter` for the image captcha and also carries `prosopo-challenge-surface`, and a new `prosopo-challenge-content` element sits between it and `prosopo-modalInner`. A direct-child selector such as `.prosopo-modalOuter > .prosopo-modalInner` no longer matches, and the centring transform now lives on `prosopo-challenge-content` rather than on `prosopo-modalInner`.
  
  `createConfig` takes a named options object.

### Patch Changes

- Updated dependencies [6f57ee9]
- Updated dependencies [d288371]
  - @prosopo/types@5.7.0
  - @prosopo/util@3.3.9
  - @prosopo/procaptcha-common@2.13.0
  - @prosopo/api@4.1.6
  - @prosopo/common@3.1.54
  - @prosopo/fingerprint@2.7.42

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
- Updated dependencies [1b77849]
- Updated dependencies [89dd38a]
- Updated dependencies [80f73c1]
- Updated dependencies [8a670d3]
  - @prosopo/util-crypto@13.5.31
  - @prosopo/api@4.1.5
  - @prosopo/common@3.1.53
  - @prosopo/fingerprint@2.7.41
  - @prosopo/locale@3.4.1
  - @prosopo/procaptcha-common@2.12.6
  - @prosopo/types@5.6.0
  - @prosopo/util@3.3.8
  - @prosopo/widget-skeleton@2.8.7

## 2.11.5
### Patch Changes

- Updated dependencies [a62b994]
- Updated dependencies [a447afa]
  - @prosopo/types@5.5.3
  - @prosopo/api@4.1.4
  - @prosopo/fingerprint@2.7.40
  - @prosopo/procaptcha-common@2.12.5

## 2.11.4
### Patch Changes

- Updated dependencies [458cf17]
  - @prosopo/types@5.5.2
  - @prosopo/api@4.1.3
  - @prosopo/fingerprint@2.7.39
  - @prosopo/procaptcha-common@2.12.4

## 2.11.3
### Patch Changes

- Updated dependencies [0a88895]
  - @prosopo/types@5.5.1
  - @prosopo/api@4.1.2
  - @prosopo/fingerprint@2.7.38
  - @prosopo/procaptcha-common@2.12.3

## 2.11.2
### Patch Changes

  - @prosopo/procaptcha-common@2.12.2

## 2.11.1
### Patch Changes

- Updated dependencies [eb34de6]
  - @prosopo/types@5.5.0
  - @prosopo/api@4.1.1
  - @prosopo/fingerprint@2.7.37
  - @prosopo/procaptcha-common@2.12.1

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
  - @prosopo/locale@3.4.0
  - @prosopo/procaptcha-common@2.12.0
  - @prosopo/api@4.1.0
  - @prosopo/common@3.1.52
  - @prosopo/fingerprint@2.7.36

## 2.10.42
### Patch Changes

- Updated dependencies [b30ad41]
  - @prosopo/types@5.3.0
  - @prosopo/api@4.0.15
  - @prosopo/fingerprint@2.7.35
  - @prosopo/procaptcha-common@2.11.35

## 2.10.41
### Patch Changes

- 68a9b41: chore(deps): bump the npm-minor-and-patch group across 1 directory with 36 updates
- 68a9b41: chore(deps): bump react and @types/react
- Updated dependencies [68a9b41]
- Updated dependencies [68a9b41]
- Updated dependencies [ce5a3d7]
  - @prosopo/locale@3.3.1
  - @prosopo/procaptcha-common@2.11.34
  - @prosopo/types@5.2.6
  - @prosopo/util@3.3.7
  - @prosopo/api@4.0.14
  - @prosopo/common@3.1.51
  - @prosopo/fingerprint@2.7.34

## 2.10.40
### Patch Changes

- Updated dependencies [6411f64]
  - @prosopo/types@5.2.5
  - @prosopo/api@4.0.13
  - @prosopo/fingerprint@2.7.33
  - @prosopo/procaptcha-common@2.11.33

## 2.10.39
### Patch Changes

- Updated dependencies [c629c01]
  - @prosopo/types@5.2.4
  - @prosopo/api@4.0.12
  - @prosopo/fingerprint@2.7.32
  - @prosopo/procaptcha-common@2.11.32

## 2.10.38
### Patch Changes

- Updated dependencies [7faca4d]
- Updated dependencies [c971ef7]
  - @prosopo/types@5.2.3
  - @prosopo/api@4.0.11
  - @prosopo/fingerprint@2.7.31
  - @prosopo/procaptcha-common@2.11.31

## 2.10.37
### Patch Changes

- Updated dependencies [ae475a5]
  - @prosopo/types@5.2.2
  - @prosopo/api@4.0.10
  - @prosopo/fingerprint@2.7.30
  - @prosopo/procaptcha-common@2.11.30

## 2.10.36
### Patch Changes

- Updated dependencies [35f640f]
  - @prosopo/types@5.2.1
  - @prosopo/api@4.0.9
  - @prosopo/fingerprint@2.7.29
  - @prosopo/procaptcha-common@2.11.29

## 2.10.35
### Patch Changes

- Updated dependencies [234c737]
  - @prosopo/types@5.2.0
  - @prosopo/api@4.0.8
  - @prosopo/fingerprint@2.7.28
  - @prosopo/procaptcha-common@2.11.28

## 2.10.34
### Patch Changes

- Updated dependencies [ee5d250]
  - @prosopo/types@5.1.2
  - @prosopo/api@4.0.7
  - @prosopo/fingerprint@2.7.27
  - @prosopo/procaptcha-common@2.11.27

## 2.10.33
### Patch Changes

- Updated dependencies [cec44bb]
  - @prosopo/types@5.1.1
  - @prosopo/api@4.0.6
  - @prosopo/fingerprint@2.7.26
  - @prosopo/procaptcha-common@2.11.26

## 2.10.32
### Patch Changes

- Updated dependencies [0def557]
  - @prosopo/types@5.1.0
  - @prosopo/api@4.0.5
  - @prosopo/fingerprint@2.7.25
  - @prosopo/procaptcha-common@2.11.25

## 2.10.31
### Patch Changes

- Updated dependencies [216f8cd]
- Updated dependencies [cc3ffe3]
  - @prosopo/types@5.0.4
  - @prosopo/procaptcha-common@2.11.24
  - @prosopo/api@4.0.4
  - @prosopo/fingerprint@2.7.24

## 2.10.30
### Patch Changes

- 729349e: Run the cypress suite in firefox as well as chrome whenever the PR is a release
  PR, via a new cypress-firefox workflow. cypress.yml is untouched.
  
  The trusted-event checks scattered across the widget components now go through a
  single `isEventTrusted()` helper in `@prosopo/procaptcha-common`. Behaviour is
  unchanged: it still returns early for synthetic input, unless the bundle was
  built with `PROSOPO_ALLOW_UNTRUSTED_EVENTS=1`, which only the firefox CI leg
  sets. Production builds pin the define to `false`, so the branch is folded away
  at build time and the allowance cannot reach a shipped bundle.
  
  The allowance exists because cypress-real-events dispatches input over the chrome
  devtools protocol, which cypress exposes for chromium browsers only — on firefox
  the specs fall back to cypress' own synthetic clicks.
- Updated dependencies [729349e]
- Updated dependencies [16dbab0]
- Updated dependencies [b525956]
- Updated dependencies [9091a78]
- Updated dependencies [d5e104b]
- Updated dependencies [063e69d]
- Updated dependencies [8a4d6ad]
  - @prosopo/procaptcha-common@2.11.23
  - @prosopo/types@5.0.3
  - @prosopo/util@3.3.6
  - @prosopo/widget-skeleton@2.8.6
  - @prosopo/locale@3.3.0
  - @prosopo/api@4.0.3
  - @prosopo/common@3.1.50
  - @prosopo/fingerprint@2.7.23

## 2.10.29
### Patch Changes

- Updated dependencies [d6cb841]
  - @prosopo/types@5.0.2
  - @prosopo/api@4.0.2
  - @prosopo/fingerprint@2.7.22
  - @prosopo/procaptcha-common@2.11.22

## 2.10.28
### Patch Changes

- Updated dependencies [9fec7bd]
- Updated dependencies [2aabe73]
- Updated dependencies [bcef918]
  - @prosopo/common@3.1.49
  - @prosopo/types@5.0.1
  - @prosopo/api@4.0.1
  - @prosopo/locale@3.2.9
  - @prosopo/fingerprint@2.7.21
  - @prosopo/procaptcha-common@2.11.21

## 2.10.27
### Patch Changes

- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [6f19cde]
- Updated dependencies [2bc8e73]
  - @prosopo/types@5.0.0
  - @prosopo/api@4.0.0
  - @prosopo/widget-skeleton@2.8.5
  - @prosopo/fingerprint@2.7.20
  - @prosopo/procaptcha-common@2.11.20

## 2.10.26
### Patch Changes

  - @prosopo/procaptcha-common@2.11.19

## 2.10.25
### Patch Changes

- 34f902a: Remove the undeclared `@prosopo/load-balancer` import from the manager unit test, deriving `IpMode` from `procaptcha-common`'s `pickIpMode` instead so `lint:refs` passes.
- 9c55bcb: Add unit and type tests for the PoW widget and Manager, and fix the defects they exposed:
  
  - a retried solve restarted at coordinates (0, 0), losing the real click telemetry an escalated widget depends on
  - three paths in `ProcaptchaWidget` (checkbox change, autoStart effect, `procaptcha:execute` handler) let a rejected `manager.start()` escape as an unhandled rejection, leaving the spinner running
- Updated dependencies [1e0cf14]
  - @prosopo/api@3.5.21

## 2.10.24
### Patch Changes

- ab3499c: feat(procaptcha): block on SIMD readings at solution submit
  
  Solution submit is the last hop the client controls, so it's the last chance to
  attach the catcher's WASM SIMD readings for a session. The image, PoW and puzzle
  managers now wait for the benchmark there via a shared
  `getSimdReadingsForSubmit` helper, capped at 5s, instead of attaching only
  whatever the prefetch happened to have resolved.
  
  The helper passes the budget down to the detector *and* races it locally — the
  detector ships prebuilt, so a bundle that ignores `timeoutMs` (or a benchmark
  wedged on a busy main thread) can't hang the submission. It never rejects: a
  missing accessor, a rejection, a synchronous throw and a timeout all resolve to
  `undefined` and the solution is submitted without readings, so a user is never
  failed over telemetry.
  
  The earlier frictionless POST and challenge GET hops are unchanged and remain
  non-blocking.
- e14fce6: chore(deps): bump vite to 6.4.3 and mongoose to 8.24.1, and adjust types for the mongoose 8.24 Document/ObjectId changes
- Updated dependencies [2c47bb7]
- Updated dependencies [ab3499c]
- Updated dependencies [0e1171c]
- Updated dependencies [103318c]
- Updated dependencies [270a8d8]
- Updated dependencies [e14fce6]
  - @prosopo/util@3.3.5
  - @prosopo/procaptcha-common@2.11.18
  - @prosopo/locale@3.2.8
  - @prosopo/types@4.10.0
  - @prosopo/api@3.5.20
  - @prosopo/common@3.1.48
  - @prosopo/fingerprint@2.7.19

## 2.10.23
### Patch Changes

- Updated dependencies [a0cb39e]
  - @prosopo/types@4.9.12
  - @prosopo/api@3.5.19
  - @prosopo/fingerprint@2.7.18
  - @prosopo/procaptcha-common@2.11.17

## 2.10.22
### Patch Changes

- b9ca0e7: feat(decision-machine): thread puzzle fields and forward checkbox coords on escalation
  
  - Add optional `coords` and `puzzleEvents` to `DecisionMachineInput` so decision machines can gate on entry-point telemetry and puzzle drag trails.
  - Populate `coords` on the pow, puzzle and image `decide()` inputs. Puzzle also passes `puzzleEvents`. Image gains `behavioralDataPacked` / `deviceCapability` — previously always undefined, which silently disabled the global synthetic-mouse-timing check on the one captcha type it targets.
  - Extend `ProcaptchaEscalationHandler` with an optional `coords` argument so the PoW widget can forward its trusted checkbox click through the PoW→image/puzzle escalation. The frictionless wrapper prefers escalation coords over pending retry coords. Puzzle and image widgets already accept `startCoords`, so the escalated widget now seeds the salt with the real (x, y) instead of (0, 0).
- Updated dependencies [b9ca0e7]
- Updated dependencies [fde6896]
  - @prosopo/types@4.9.11
  - @prosopo/common@3.1.47
  - @prosopo/api@3.5.18
  - @prosopo/fingerprint@2.7.17
  - @prosopo/procaptcha-common@2.11.16

## 2.10.21
### Patch Changes

  - @prosopo/procaptcha-common@2.11.15

## 2.10.20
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
  - @prosopo/fingerprint@2.7.16
  - @prosopo/procaptcha-common@2.11.14

## 2.10.19
### Patch Changes

- b500d56: fix(widget): enforce single language across widget, kill browser/config race
  
  `WidgetFactory.getCaptchaRenderer()` booted the i18n singleton with the
  browser-detected language before the site-owner `renderOptions.language` /
  `data-language` had been resolved, and each widget then called
  `i18n.changeLanguage(config.language)` from a post-mount effect. Any child
  component that read `useTranslation()` between first render and the async
  `changeLanguage` resolution rendered in the browser language, then re-rendered
  in the site-owner language — the multi-language flash customers reported.
  
  Resolve the site-owner language in `WidgetFactory.createWidget()` before the
  lazy renderer load and thread it into `loadI18next(false, lng)`, so the
  singleton boots (or reconciles via `changeLanguage` + await) with the correct
  language before React mounts. Site-owner language wins; falls back to browser
  detection only when no `language` / `data-language` is set.
- Updated dependencies [b500d56]
  - @prosopo/locale@3.2.7
  - @prosopo/common@3.1.46
  - @prosopo/types@4.9.9
  - @prosopo/api@3.5.16
  - @prosopo/fingerprint@2.7.15
  - @prosopo/procaptcha-common@2.11.13

## 2.10.18
### Patch Changes

  - @prosopo/procaptcha-common@2.11.12

## 2.10.17
### Patch Changes

  - @prosopo/procaptcha-common@2.11.11

## 2.10.16
### Patch Changes

  - @prosopo/common@3.1.45
  - @prosopo/procaptcha-common@2.11.10

## 2.10.15
### Patch Changes

- Updated dependencies [85e8857]
  - @prosopo/api@3.5.15
  - @prosopo/types@4.9.8
  - @prosopo/util@3.3.4
  - @prosopo/common@3.1.44
  - @prosopo/fingerprint@2.7.14
  - @prosopo/procaptcha-common@2.11.9

## 2.10.14
### Patch Changes

- Updated dependencies [8bde5df]
  - @prosopo/types@4.9.7
  - @prosopo/api@3.5.14
  - @prosopo/fingerprint@2.7.13
  - @prosopo/procaptcha-common@2.11.8

## 2.10.13
### Patch Changes

- b3f351b: fix(procaptcha): random provider re-selection + backoff on error fallback
  
  When a provider errored, the widget retried the same DNS-routed endpoint immediately and in a tight loop. A fleet of widgets whose provider was unhealthy could therefore accidentally DDoS the provider fleet — retrying the same (possibly-down) endpoint as fast as the event loop allowed.
  
  The error-fallback path now:
  
  - **Re-selects a different provider on retry.** The first attempt still hits the DNS-routed endpoint (unchanged happy path, preserves session stickiness). On a retry the widget picks a random provider straight from the provider list (`getRandomProviderFromList`), weighted by provider capacity and excluding the URL that just failed. In development the list holds only the single local provider, so a retry simply re-targets that provider.
  - **Backs off between retries.** `providerRetry` now waits an exponential-backoff-with-full-jitter delay (0.5s → 1s → 2s → 4s …, capped at 10s) before retrying, so a down provider is no longer hammered and a fleet of clients that all errored at once don't reconverge into a thundering herd.
  
  Applies to the image, PoW and puzzle managers and the frictionless detection flow. New shared `ProviderSelectRetryContext` type; `BotDetectionFunction` gains an optional retry-context argument.
- Updated dependencies [b3f351b]
- Updated dependencies [17bc76e]
  - @prosopo/procaptcha-common@2.11.7
  - @prosopo/types@4.9.6
  - @prosopo/api@3.5.13
  - @prosopo/fingerprint@2.7.12

## 2.10.12
### Patch Changes

- Updated dependencies [6cb3218]
  - @prosopo/types@4.9.5
  - @prosopo/api@3.5.12
  - @prosopo/fingerprint@2.7.11
  - @prosopo/procaptcha-common@2.11.6

## 2.10.11
### Patch Changes

- Updated dependencies [de12b31]
- Updated dependencies [770954b]
  - @prosopo/types@4.9.4
  - @prosopo/api@3.5.11
  - @prosopo/fingerprint@2.7.10
  - @prosopo/procaptcha-common@2.11.5

## 2.10.10
### Patch Changes

- 18d0287: fix(procaptcha-frictionless,procaptcha-pow,procaptcha-puzzle,procaptcha-react): auto-recover from `CAPTCHA.NO_SESSION_FOUND` on the inner widget without asking the user to click the checkbox a second time, and without dropping the click coordinates that would otherwise land in the solution salt as `(0, 0)`.
  
  Motivation. The in-flight dedupe added in the previous change only collapses `/captcha/{type}` POSTs that overlap in flight. A duplicate POST that fires ~1 s after the first has already settled (observed on iPhone WKWebView, incident 2026-07-01 21:23 UTC) still lands on a consumed session and returns `NO_SESSION_FOUND`. The pre-existing recovery for that case was a `setTimeout(restart, 100)` that tore the whole widget down and lost the checkbox click position.
  
  - `ProcaptchaProps` gains two optional props: `onSessionInvalidated(x?, y?)` and `startCoords: { x, y }`. Widgets not mounted under a recovery-aware parent still fall back to `frictionlessState.restart()`.
  - `procaptcha-pow`, `procaptcha-puzzle`, and `procaptcha-react` widgets now track the last `manager.start(x, y)` coords in a ref (either from the checkbox click or from `startCoords`) and, on the first `CAPTCHA.NO_SESSION_FOUND`, invoke `onSessionInvalidated(x, y)` instead of calling `restart()`. A per-instance ref makes it strictly one-shot — a second failure falls back to the existing restart path so a persistently broken session doesn't loop.
  - `ProcaptchaFrictionless` wires `onSessionInvalidated` through to each inner widget: it stashes the retry coords in a ref, re-runs its own `start()` (which re-invokes `/frictionless` and mints a fresh sessionId), then re-mounts the inner widget with `autoStart={true}` and `startCoords={x, y}`. The inner widget auto-fires `manager.start(x, y)` on mount so the eventual submit still embeds the real checkbox click position in the salt.
  - The recovery decision (one-shot fire, coord validation — `(0, 0)` and partial pairs are discarded because they're what an `autoStart` mount or an untrusted pointer event emits rather than a real click, and the consume-and-clear pending-coords ref) is extracted into `sessionInvalidatedRecovery.ts` with dedicated unit tests.
- Updated dependencies [18d0287]
  - @prosopo/types@4.9.3
  - @prosopo/api@3.5.10
  - @prosopo/fingerprint@2.7.9
  - @prosopo/procaptcha-common@2.11.4

## 2.10.9
### Patch Changes

- Updated dependencies [8814425]
  - @prosopo/api@3.5.9

## 2.10.8
### Patch Changes

- 0983c51: fix(procaptcha-pow): forward all props through the Suspense wrapper so `onEscalate` and `autoStart` reach the inner widget. The PoW (and puzzle) wrappers were enumerating props by name and silently dropping `onEscalate`, which meant the Manager closure captured `onEscalate=undefined`. When the provider returned a post-PoW escalation envelope, `onEscalate?.()` no-op'd, the frictionless wrapper was never told to swap in the image widget, and the user was left with a spinning PoW checkbox forever. Both wrappers now spread props, matching the image (`Procaptcha`) sibling.
- Updated dependencies [f9e8c94]
- Updated dependencies [7a434e0]
  - @prosopo/locale@3.2.6
  - @prosopo/types@4.9.2
  - @prosopo/common@3.1.43
  - @prosopo/api@3.5.8
  - @prosopo/fingerprint@2.7.8
  - @prosopo/procaptcha-common@2.11.3

## 2.10.7
### Patch Changes

- Updated dependencies [8986976]
- Updated dependencies [970bca2]
  - @prosopo/types@4.9.1
  - @prosopo/util@3.3.3
  - @prosopo/api@3.5.7
  - @prosopo/common@3.1.42
  - @prosopo/fingerprint@2.7.7
  - @prosopo/procaptcha-common@2.11.2

## 2.10.6
### Patch Changes

- Updated dependencies [dfb0c53]
- Updated dependencies [b9f5eca]
- Updated dependencies [849af99]
- Updated dependencies [6ecc576]
- Updated dependencies [a5ba27b]
- Updated dependencies [d1fbde3]
- Updated dependencies [619dc9f]
- Updated dependencies [11f1e8c]
- Updated dependencies [a26e9d0]
- Updated dependencies [b166037]
- Updated dependencies [1111ff2]
- Updated dependencies [6a7b122]
  - @prosopo/common@3.1.41
  - @prosopo/util-crypto@13.5.30
  - @prosopo/util@3.3.2
  - @prosopo/widget-skeleton@2.8.4
  - @prosopo/types@4.9.0
  - @prosopo/api@3.5.6
  - @prosopo/fingerprint@2.7.6
  - @prosopo/procaptcha-common@2.11.1

## 2.10.5
### Patch Changes

- 12cd0a6: Add ipv4-only / ipv6-only provider DNS routing via `data-ipv4` / `data-ipv6`.
  
  Dapps that need to pin captcha traffic to a single IP stack can now do so:
  
  ```html
  <div class="procaptcha" data-sitekey="..." data-ipv4="true"></div>
  ```
  
  What happens under the hood:
  
  - The widget reads `data-ipv4` / `data-ipv6` (or the matching `ipv4` / `ipv6`
    booleans on `ProcaptchaRenderOptions` / explicit `render(...)`) and threads
    them through `ProcaptchaConfigSchema`.
  - `pickIpMode(config)` resolves them into an `IpMode` (`"ipv4"` / `"ipv6"` /
    `undefined`); `ipv4` wins if both are set.
  - The frictionless / image / pow / puzzle managers pass the `IpMode` into
    `getProcaptchaRandomActiveProvider`, which calls `/healthz` on the matching
    single-stack global hostname (`ipv4.pronode.prosopo.io` or
    `ipv6.pronode.prosopo.io`) and pins subsequent captcha calls to
    `ipv4.pronodeN.prosopo.io` / `ipv6.pronodeN.prosopo.io`. The dual-stack
    cache and the single-stack caches are kept separate.
  - `convertHostedProvider` now accepts an optional `IpMode` and, when set,
    selects the matching `ipv4` / `ipv6` sub-object from the provider-list JSON.
    Top-level `ipv4` / `ipv6` keys are skipped by default so existing dual-stack
    callers keep working.
  - New helpers in `@prosopo/load-balancer`: `IpMode`, `stripIpModeLabel`,
    `getProviderHostname`.
  
  Coordinated with the matching `captcha-private` change that publishes the
  `ipv4` / `ipv6` sub-objects to S3.
- Updated dependencies [12cd0a6]
- Updated dependencies [12cd0a6]
  - @prosopo/procaptcha-common@2.11.0
  - @prosopo/api@3.5.5
  - @prosopo/types@4.8.0
  - @prosopo/fingerprint@2.7.5

## 2.10.4
### Patch Changes

- Updated dependencies [bb98af1]
  - @prosopo/types@4.7.4
  - @prosopo/api@3.5.4
  - @prosopo/fingerprint@2.7.4
  - @prosopo/procaptcha-common@2.10.28

## 2.10.3
### Patch Changes

- Updated dependencies [89ab6fc]
- Updated dependencies [0f3750b]
  - @prosopo/types@4.7.3
  - @prosopo/api@3.5.3
  - @prosopo/fingerprint@2.7.3
  - @prosopo/procaptcha-common@2.10.27

## 2.10.2
### Patch Changes

- Updated dependencies [edcd450]
- Updated dependencies [5295c4b]
  - @prosopo/util@3.3.1
  - @prosopo/types@4.7.2
  - @prosopo/locale@3.2.5
  - @prosopo/api@3.5.2
  - @prosopo/common@3.1.40
  - @prosopo/fingerprint@2.7.2
  - @prosopo/procaptcha-common@2.10.26

## 2.10.1
### Patch Changes

- Updated dependencies [46fedf4]
  - @prosopo/types@4.7.1
  - @prosopo/api@3.5.1
  - @prosopo/fingerprint@2.7.1
  - @prosopo/procaptcha-common@2.10.25

## 2.10.0
### Minor Changes

- dde23e8: Internal bot-detection signal improvements.

### Patch Changes

- Updated dependencies [3a46191]
- Updated dependencies [dde23e8]
  - @prosopo/types@4.7.0
  - @prosopo/fingerprint@2.7.0
  - @prosopo/api@3.5.0
  - @prosopo/procaptcha-common@2.10.24

## 2.9.10
### Patch Changes

- Updated dependencies [4626340]
  - @prosopo/types@4.6.1
  - @prosopo/api@3.4.14
  - @prosopo/procaptcha-common@2.10.23

## 2.9.9
### Patch Changes

- Updated dependencies [55b1388]
  - @prosopo/util@3.3.0
  - @prosopo/types@4.6.0
  - @prosopo/api@3.4.13
  - @prosopo/common@3.1.39
  - @prosopo/procaptcha-common@2.10.22

## 2.9.8
### Patch Changes

- Updated dependencies [9b91e85]
- Updated dependencies [c80a05b]
  - @prosopo/types@4.5.0
  - @prosopo/api@3.4.12
  - @prosopo/procaptcha-common@2.10.21

## 2.9.7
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
  - @prosopo/api@3.4.11
  - @prosopo/procaptcha-common@2.10.20

## 2.9.6
### Patch Changes

- Updated dependencies [bc3813d]
- Updated dependencies [4d05e3f]
  - @prosopo/types@4.4.0
  - @prosopo/api@3.4.10
  - @prosopo/procaptcha-common@2.10.19

## 2.9.5
### Patch Changes

- Updated dependencies [b03dad1]
  - @prosopo/types@4.3.1
  - @prosopo/api@3.4.9
  - @prosopo/procaptcha-common@2.10.18

## 2.9.4
### Patch Changes

- Updated dependencies [a1d60db]
- Updated dependencies [2392aaf]
- Updated dependencies [6ca1125]
  - @prosopo/types@4.3.0
  - @prosopo/util@3.2.15
  - @prosopo/api@3.4.8
  - @prosopo/common@3.1.38
  - @prosopo/procaptcha-common@2.10.17

## 2.9.3
### Patch Changes

- d3db08d: feat(widget): bait AI responses with empty input + decoded label, portaled into the dapp's form
  
  Redesigns the honeypot so it can actually catch AI agents instead of being inert:
  
  - Empty input + decoded label: the encoded morse/semaphore question moves from `input.value` to an offscreen `<label>` (base64-decoded at render). Naive form-fillers and humans leave the empty input alone; agents that read the DOM as a prompt write into the empty field, captured as `clientMetaData.hp` on submit.
  - Portaled to light DOM, inside the dapp's `<form>`: widget stays in shadow DOM, but the honeypot portals via `react-dom/createPortal` into the enclosing form (`document.body` fallback). Bots no longer have to traverse `.shadowRoot` to reach it (which was tripping `@prosopo/catcher`'s shadow-DOM guard and wiping the bot's value), and the bait sits where bots actually look — `form.querySelectorAll('input')`.
  - `form="<useId>-d"`: opaque per-instance non-existent form id disassociates the input from native form submission while keeping it DOM-discoverable. Dapp backends don't receive a stray `email_confirm=` field.
  - Shared `<Honeypot />` extracted to `@prosopo/procaptcha-common`.
  - `procaptcha-bundle` Vite config now routes the Honeypot module into a per-build opaque chunk (`c<random8hex>-<hash>.js`) so the URL doesn't identify the component or stay stable across builds for static blocklisting.
- Updated dependencies [d3db08d]
  - @prosopo/procaptcha-common@2.10.16

## 2.9.2
### Patch Changes

- 6c26669: Add per-site honeypot trap. When enabled, the provider attaches an encoded question (morse or semaphore, base64-wrapped) in the `x-prosopo-meta` response header on frictionless responses. The widget renders the value into an off-screen hidden input with `name="email_confirm"`; bots that auto-fill text inputs populate it and the value rides back on the solution submit as `clientMetaData.hp`, which is persisted on the `StoredCaptcha` record. Falls back to a random phrase from `PROSOPO_HONEYPOT_PHRASE_BANK_PATH` when no custom question is configured.
- Updated dependencies [6c26669]
- Updated dependencies [f7f9ec5]
  - @prosopo/types@4.2.1
  - @prosopo/api@3.4.7
  - @prosopo/procaptcha-common@2.10.15

## 2.9.1
### Patch Changes

- Updated dependencies [0fd81af]
  - @prosopo/common@3.1.37
  - @prosopo/procaptcha-common@2.10.14

## 2.9.0
### Minor Changes

- 20cae63: feat(provider): re-route after PoW using decrypted behavioural data
  
  PoW solutions are now re-evaluated by the routing machine after submission.
  Previously the routing decision was made up-front on a thin set of signals;
  behavioural data only becomes available (decrypted server-side) once the
  user submits their PoW solution, so a user with weak behavioural signals
  could still earn a token by solving PoW alone.
  
  The submit endpoint now runs the routing machine a second time in a new
  `postPow` phase, feeding in the decrypted behavioural data, the originating
  session's score, request headers, JA4, and IP info. If the router escalates,
  the provider mints a fresh session (carrying the original session's risk
  profile) and returns `escalation: { captchaType, sessionId }` on the
  `PowCaptchaSolutionResponse`. The `verified` flag is forced to `false` on
  escalation — the user isn't done until they clear the follow-up.
  
  On the client, `ProcaptchaFrictionless` accepts the escalation via a new
  internal `onEscalate` prop on the PoW widget and mounts the chosen image
  or puzzle widget in place, splicing the new sessionId into the
  `FrictionlessState`. The handoff is internal to the frictionless → pow
  flow — dapps integrating Procaptcha see no API change.
  
  `RoutingMachineInputBase.phase` widens from `"route"` to
  `"route" | "postPow"` so decision-machine configs can distinguish the two
  passes.

### Patch Changes

- Updated dependencies [20cae63]
- Updated dependencies [4d9923e]
  - @prosopo/types@4.2.0
  - @prosopo/api@3.4.6
  - @prosopo/procaptcha-common@2.10.13

## 2.8.62
### Patch Changes

- Updated dependencies [d351362]
  - @prosopo/types@4.1.4
  - @prosopo/api@3.4.5
  - @prosopo/procaptcha-common@2.10.12

## 2.8.61
### Patch Changes

- Updated dependencies [6567ce0]
- Updated dependencies [e2711ae]
- Updated dependencies [5786629]
  - @prosopo/util@3.2.14
  - @prosopo/types@4.1.3
  - @prosopo/locale@3.2.4
  - @prosopo/api@3.4.4
  - @prosopo/common@3.1.36
  - @prosopo/procaptcha-common@2.10.11

## 2.8.60
### Patch Changes

- Updated dependencies [72a1218]
- Updated dependencies [566c1f6]
  - @prosopo/util@3.2.13
  - @prosopo/widget-skeleton@2.8.3
  - @prosopo/types@4.1.2
  - @prosopo/procaptcha-common@2.10.10
  - @prosopo/api@3.4.3

## 2.8.59
### Patch Changes

- Updated dependencies [53bfd45]
- Updated dependencies [91958da]
  - @prosopo/procaptcha-common@2.10.9
  - @prosopo/locale@3.2.3
  - @prosopo/api@3.4.2
  - @prosopo/types@4.1.1
  - @prosopo/common@3.1.35

## 2.8.58
### Patch Changes

- Updated dependencies [6a741ce]
  - @prosopo/types@4.1.0
  - @prosopo/api@3.4.1
  - @prosopo/procaptcha-common@2.10.8

## 2.8.57
### Patch Changes

  - @prosopo/procaptcha-common@2.10.7

## 2.8.56
### Patch Changes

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
- Updated dependencies [4aae4e6]
- Updated dependencies [d865319]
- Updated dependencies [753304b]
- Updated dependencies [8bb7286]
- Updated dependencies [f9ea09d]
- Updated dependencies [4aae4e6]
- Updated dependencies [4993813]
- Updated dependencies [5f1ae53]
  - @prosopo/types@4.0.0
  - @prosopo/api@3.4.0
  - @prosopo/locale@3.2.2
  - @prosopo/util@3.2.12
  - @prosopo/common@3.1.34
  - @prosopo/widget-skeleton@2.8.2
  - @prosopo/procaptcha-common@2.10.6

## 2.8.55
### Patch Changes

- Updated dependencies [819ed95]
  - @prosopo/types@3.16.1
  - @prosopo/api@3.3.2
  - @prosopo/procaptcha-common@2.10.5

## 2.8.54
### Patch Changes

- Updated dependencies [f6a4402]
- Updated dependencies [99dfb44]
  - @prosopo/types@3.16.0
  - @prosopo/api@3.3.1
  - @prosopo/procaptcha-common@2.10.4

## 2.8.53
### Patch Changes

- Updated dependencies [3e54c0a]
  - @prosopo/types@3.15.0
  - @prosopo/api@3.3.0
  - @prosopo/procaptcha-common@2.10.3

## 2.8.52
### Patch Changes

- Updated dependencies [946a8ba]
- Updated dependencies [5614814]
- Updated dependencies [b94890c]
  - @prosopo/types@3.14.1
  - @prosopo/locale@3.2.1
  - @prosopo/api@3.2.11
  - @prosopo/common@3.1.33
  - @prosopo/procaptcha-common@2.10.2

## 2.8.51
### Patch Changes

- Updated dependencies [06970d2]
- Updated dependencies [fc514dd]
- Updated dependencies [7be39c4]
- Updated dependencies [42650db]
- Updated dependencies [dd3e06e]
  - @prosopo/procaptcha-common@2.10.1
  - @prosopo/widget-skeleton@2.8.1
  - @prosopo/locale@3.2.0
  - @prosopo/types@3.14.0
  - @prosopo/api@3.2.10
  - @prosopo/common@3.1.32

## 2.8.50
### Patch Changes

- Updated dependencies [73df23c]
- Updated dependencies [8139819]
- Updated dependencies [4a9c518]
  - @prosopo/procaptcha-common@2.10.0
  - @prosopo/widget-skeleton@2.8.0
  - @prosopo/common@3.1.31

## 2.8.49
### Patch Changes

- Updated dependencies [a25dffa]
  - @prosopo/util@3.2.11
  - @prosopo/types@3.13.3
  - @prosopo/procaptcha-common@2.9.41
  - @prosopo/api@3.2.9

## 2.8.48
### Patch Changes

- Updated dependencies [346edd7]
  - @prosopo/util@3.2.10
  - @prosopo/types@3.13.2
  - @prosopo/procaptcha-common@2.9.40
  - @prosopo/api@3.2.8

## 2.8.47
### Patch Changes

- Updated dependencies [22bfee7]
- Updated dependencies [20192d2]
  - @prosopo/util@3.2.9
  - @prosopo/widget-skeleton@2.7.14
  - @prosopo/types@3.13.1
  - @prosopo/procaptcha-common@2.9.39
  - @prosopo/api@3.2.7

## 2.8.46
### Patch Changes

- Updated dependencies [e0fb3d6]
- Updated dependencies [e6d9553]
- Updated dependencies [f3f23e3]
  - @prosopo/util@3.2.8
  - @prosopo/types@3.13.0
  - @prosopo/api@3.2.6
  - @prosopo/procaptcha-common@2.9.38

## 2.8.45
### Patch Changes

- Updated dependencies [d5082a9]
- Updated dependencies [e1ea65f]
- Updated dependencies [c316257]
  - @prosopo/types@3.12.3
  - @prosopo/util@3.2.7
  - @prosopo/procaptcha-common@2.9.37
  - @prosopo/api@3.2.5

## 2.8.44
### Patch Changes

- Updated dependencies [adb89a6]
  - @prosopo/locale@3.1.29
  - @prosopo/types@3.12.2
  - @prosopo/util@3.2.6
  - @prosopo/api@3.2.4
  - @prosopo/common@3.1.30
  - @prosopo/procaptcha-common@2.9.36

## 2.8.43
### Patch Changes

- Updated dependencies [c5ee492]
- Updated dependencies [a90eb54]
  - @prosopo/common@3.1.29
  - @prosopo/types@3.12.1
  - @prosopo/api@3.2.3
  - @prosopo/procaptcha-common@2.9.35

## 2.8.42
### Patch Changes

- Updated dependencies [676c5f2]
- Updated dependencies [feaca02]
  - @prosopo/types@3.12.0
  - @prosopo/procaptcha-common@2.9.34
  - @prosopo/api@3.2.2

## 2.8.41
### Patch Changes

- Updated dependencies [8148587]
  - @prosopo/types@3.11.1
  - @prosopo/api@3.2.1
  - @prosopo/procaptcha-common@2.9.33

## 2.8.40
### Patch Changes

- Updated dependencies [7f6ffc5]
  - @prosopo/types@3.11.0
  - @prosopo/api@3.2.0
  - @prosopo/procaptcha-common@2.9.32

## 2.8.39
### Patch Changes

- Updated dependencies [93fa086]
  - @prosopo/types@3.10.2
  - @prosopo/api@3.1.49
  - @prosopo/procaptcha-common@2.9.31

## 2.8.38
### Patch Changes

- Updated dependencies [cde7550]
  - @prosopo/types@3.10.1
  - @prosopo/api@3.1.48
  - @prosopo/procaptcha-common@2.9.30

## 2.8.37
### Patch Changes

- Updated dependencies [ad6d622]
  - @prosopo/types@3.10.0
  - @prosopo/api@3.1.47
  - @prosopo/procaptcha-common@2.9.29

## 2.8.36
### Patch Changes

- 592adf1: Don't make people wait so long for a new session
- Updated dependencies [ff58a70]
  - @prosopo/types@3.9.0
  - @prosopo/api@3.1.46
  - @prosopo/procaptcha-common@2.9.28

## 2.8.35
### Patch Changes

- Updated dependencies [d2431cd]
  - @prosopo/types@3.8.4
  - @prosopo/api@3.1.45
  - @prosopo/procaptcha-common@2.9.27

## 2.8.34
### Patch Changes

- Updated dependencies [bd6995b]
  - @prosopo/types@3.8.3
  - @prosopo/api@3.1.44
  - @prosopo/procaptcha-common@2.9.26

## 2.8.33
### Patch Changes

- Updated dependencies [9633e58]
  - @prosopo/types@3.8.2
  - @prosopo/api@3.1.43
  - @prosopo/procaptcha-common@2.9.25

## 2.8.32
### Patch Changes

- Updated dependencies [f52a5c1]
  - @prosopo/types@3.8.1
  - @prosopo/api@3.1.42
  - @prosopo/procaptcha-common@2.9.24

## 2.8.31
### Patch Changes

- a53526b: enhance/pow-client-solution
- 0a38892: feat/cross-os-testing
- a8faa9a: bump license year
- 7543d17: mouse movements bot stopping
- 3acc333: Release 3.3.0
- Updated dependencies [a53526b]
- Updated dependencies [f3cf586]
- Updated dependencies [3acc333]
- Updated dependencies [0a38892]
- Updated dependencies [1ee3d80]
- Updated dependencies [a8faa9a]
- Updated dependencies [7543d17]
- Updated dependencies [fe9fe22]
- Updated dependencies [3acc333]
  - @prosopo/util@3.2.5
  - @prosopo/procaptcha-common@2.9.23
  - @prosopo/util-crypto@13.5.29
  - @prosopo/types@3.8.0
  - @prosopo/widget-skeleton@2.7.13
  - @prosopo/common@3.1.28
  - @prosopo/locale@3.1.28
  - @prosopo/api@3.1.41

## 2.8.30
### Patch Changes

- 141e462: Capture correct event
- Updated dependencies [141e462]
  - @prosopo/types@3.7.2
  - @prosopo/api@3.1.40
  - @prosopo/procaptcha-common@2.9.22

## 2.8.29
### Patch Changes

- 345b25b: pow coord
- Updated dependencies [345b25b]
  - @prosopo/types@3.7.1
  - @prosopo/api@3.1.39
  - @prosopo/procaptcha-common@2.9.21

## 2.8.28
### Patch Changes

- Updated dependencies [ce70a2b]
- Updated dependencies [c2b940f]
- Updated dependencies [f6b5094]
- Updated dependencies [e01227b]
  - @prosopo/types@3.7.0
  - @prosopo/locale@3.1.27
  - @prosopo/api@3.1.38
  - @prosopo/common@3.1.27
  - @prosopo/procaptcha-common@2.9.20

## 2.8.27
### Patch Changes

- 7d5eb3f: bump
- Updated dependencies [7d5eb3f]
  - @prosopo/api@3.1.37
  - @prosopo/common@3.1.26
  - @prosopo/locale@3.1.26
  - @prosopo/procaptcha-common@2.9.19
  - @prosopo/types@3.6.4
  - @prosopo/util@3.2.4
  - @prosopo/widget-skeleton@2.7.12

## 2.8.26
### Patch Changes

- 93d92a7: little bump for publish all
- Updated dependencies [93d92a7]
  - @prosopo/api@3.1.36
  - @prosopo/common@3.1.25
  - @prosopo/locale@3.1.25
  - @prosopo/procaptcha-common@2.9.18
  - @prosopo/types@3.6.3
  - @prosopo/util@3.2.3
  - @prosopo/widget-skeleton@2.7.11

## 2.8.25
### Patch Changes

- 8ee8434: bump node engines to 24 and npm version to 11
- cfee479: make @prosopo/config a dev dep
- Updated dependencies [8ee8434]
- Updated dependencies [cfee479]
  - @prosopo/procaptcha-common@2.9.17
  - @prosopo/widget-skeleton@2.7.10
  - @prosopo/common@3.1.24
  - @prosopo/locale@3.1.24
  - @prosopo/types@3.6.2
  - @prosopo/util@3.2.2
  - @prosopo/api@3.1.35

## 2.8.24
### Patch Changes

- e926831: mega mini bump for all to trigger publish all
- Updated dependencies [e926831]
  - @prosopo/config@3.1.23
  - @prosopo/api@3.1.34
  - @prosopo/common@3.1.23
  - @prosopo/locale@3.1.23
  - @prosopo/procaptcha-common@2.9.16
  - @prosopo/types@3.6.1
  - @prosopo/util@3.2.1
  - @prosopo/widget-skeleton@2.7.9

## 2.8.23
### Patch Changes

- Updated dependencies [9128d5e]
- Updated dependencies [9128d5e]
  - @prosopo/procaptcha-common@2.9.15

## 2.8.22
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
  - @prosopo/procaptcha-common@2.9.14
  - @prosopo/widget-skeleton@2.7.8
  - @prosopo/common@3.1.22
  - @prosopo/locale@3.1.22
  - @prosopo/api@3.1.33
  - @prosopo/config@3.1.22

## 2.8.21
### Patch Changes

- Updated dependencies [8f1773a]
  - @prosopo/types@3.5.11
  - @prosopo/api@3.1.32
  - @prosopo/procaptcha-common@2.9.13

## 2.8.20
### Patch Changes

- Updated dependencies [cb8ab85]
  - @prosopo/types@3.5.10
  - @prosopo/api@3.1.31
  - @prosopo/procaptcha-common@2.9.12

## 2.8.19
### Patch Changes

- Updated dependencies [43907e8]
- Updated dependencies [005ce66]
- Updated dependencies [7101036]
  - @prosopo/types@3.5.9
  - @prosopo/util@3.1.7
  - @prosopo/api@3.1.30
  - @prosopo/procaptcha-common@2.9.11

## 2.8.18
### Patch Changes

- Updated dependencies [e5c259d]
  - @prosopo/types@3.5.8
  - @prosopo/api@3.1.29
  - @prosopo/procaptcha-common@2.9.10

## 2.8.17
### Patch Changes

- Updated dependencies [c9d8fdf]
- Updated dependencies [b8185a4]
  - @prosopo/api@3.1.28
  - @prosopo/common@3.1.21
  - @prosopo/config@3.1.21
  - @prosopo/locale@3.1.21
  - @prosopo/procaptcha-common@2.9.9
  - @prosopo/types@3.5.7
  - @prosopo/util@3.1.6
  - @prosopo/widget-skeleton@2.7.7

## 2.8.16
### Patch Changes

- Updated dependencies [5d11a81]
  - @prosopo/types@3.5.6
  - @prosopo/api@3.1.27
  - @prosopo/procaptcha-common@2.9.8

## 2.8.15
### Patch Changes

- Updated dependencies [494c5a8]
  - @prosopo/types@3.5.5
  - @prosopo/api@3.1.26
  - @prosopo/procaptcha-common@2.9.7

## 2.8.14
### Patch Changes

- Updated dependencies [08ff50f]
  - @prosopo/types@3.5.4
  - @prosopo/api@3.1.25
  - @prosopo/procaptcha-common@2.9.6

## 2.8.13
### Patch Changes

- Updated dependencies [1e3a838]
  - @prosopo/config@3.1.20
  - @prosopo/procaptcha-common@2.9.5
  - @prosopo/api@3.1.24
  - @prosopo/common@3.1.20
  - @prosopo/locale@3.1.20
  - @prosopo/types@3.5.3
  - @prosopo/util@3.1.5
  - @prosopo/widget-skeleton@2.7.6

## 2.8.12
### Patch Changes

- 5659b24: Release 3.4.4
- Updated dependencies [f912439]
- Updated dependencies [5659b24]
  - @prosopo/common@3.1.19
  - @prosopo/procaptcha-common@2.9.4
  - @prosopo/widget-skeleton@2.7.5
  - @prosopo/locale@3.1.19
  - @prosopo/types@3.5.2
  - @prosopo/util@3.1.4
  - @prosopo/api@3.1.23
  - @prosopo/config@3.1.19

## 2.8.11
### Patch Changes

- 50c4120: Release 3.4.3
- Updated dependencies [52cd544]
- Updated dependencies [b117ba3]
- Updated dependencies [50c4120]
  - @prosopo/types@3.5.1
  - @prosopo/procaptcha-common@2.9.3
  - @prosopo/widget-skeleton@2.7.4
  - @prosopo/common@3.1.18
  - @prosopo/locale@3.1.18
  - @prosopo/util@3.1.3
  - @prosopo/api@3.1.22
  - @prosopo/config@3.1.18

## 2.8.10
### Patch Changes

- 618703f: Release 3.4.2
- Updated dependencies [618703f]
- Updated dependencies [e20ad6b]
  - @prosopo/procaptcha-common@2.9.2
  - @prosopo/widget-skeleton@2.7.3
  - @prosopo/common@3.1.17
  - @prosopo/locale@3.1.17
  - @prosopo/types@3.5.0
  - @prosopo/util@3.1.2
  - @prosopo/api@3.1.21
  - @prosopo/config@3.1.17

## 2.8.9
### Patch Changes

- 11303d9: Release 3.4.0
- 18cb28b: Release 3.4.1
- Updated dependencies [11303d9]
- Updated dependencies [18cb28b]
- Updated dependencies [11303d9]
  - @prosopo/procaptcha-common@2.9.1
  - @prosopo/widget-skeleton@2.7.2
  - @prosopo/common@3.1.16
  - @prosopo/locale@3.1.16
  - @prosopo/types@3.4.1
  - @prosopo/util@3.1.1
  - @prosopo/api@3.1.20
  - @prosopo/config@3.1.16

## 2.8.8
### Patch Changes

- f3f7aec: Release 3.4.0
- Updated dependencies [f3f7aec]
- Updated dependencies [6768f14]
  - @prosopo/procaptcha-common@2.9.0
  - @prosopo/widget-skeleton@2.7.1
  - @prosopo/common@3.1.15
  - @prosopo/locale@3.1.15
  - @prosopo/types@3.4.0
  - @prosopo/util@3.1.0
  - @prosopo/api@3.1.19
  - @prosopo/config@3.1.15

## 2.8.7
### Patch Changes

- Release 3.3.1
- 0824221: Release 3.2.4
- Updated dependencies [97edf3f]
- Updated dependencies
- Updated dependencies [0824221]
  - @prosopo/widget-skeleton@2.7.0
  - @prosopo/types@3.3.0
  - @prosopo/procaptcha-common@2.8.7
  - @prosopo/common@3.1.14
  - @prosopo/locale@3.1.14
  - @prosopo/util@3.0.17
  - @prosopo/api@3.1.18
  - @prosopo/config@3.1.14

## 2.8.6
### Patch Changes

- 008d112: Release 3.3.0
- Updated dependencies [509be28]
- Updated dependencies [008d112]
  - @prosopo/types@3.2.1
  - @prosopo/procaptcha-common@2.8.6
  - @prosopo/widget-skeleton@2.6.14
  - @prosopo/common@3.1.13
  - @prosopo/locale@3.1.13
  - @prosopo/util@3.0.16
  - @prosopo/api@3.1.17
  - @prosopo/config@3.1.13

## 2.8.5
### Patch Changes

- 0824221: Release 3.2.4
- Updated dependencies [cf48565]
- Updated dependencies [0824221]
  - @prosopo/types@3.2.0
  - @prosopo/procaptcha-common@2.8.5
  - @prosopo/widget-skeleton@2.6.13
  - @prosopo/common@3.1.12
  - @prosopo/locale@3.1.12
  - @prosopo/util@3.0.15
  - @prosopo/api@3.1.16
  - @prosopo/config@3.1.12

## 2.8.4
### Patch Changes

- 1a23649: Release 3.2.3
- Updated dependencies [0d1a33e]
- Updated dependencies [0d1a33e]
- Updated dependencies [1a23649]
  - @prosopo/locale@3.1.11
  - @prosopo/types@3.1.4
  - @prosopo/procaptcha-common@2.8.4
  - @prosopo/widget-skeleton@2.6.12
  - @prosopo/common@3.1.11
  - @prosopo/util@3.0.14
  - @prosopo/api@3.1.15
  - @prosopo/config@3.1.11

## 2.8.3
### Patch Changes

- 657a827: Release 3.2.2
- Updated dependencies [36b23e0]
- Updated dependencies [657a827]
  - @prosopo/api@3.1.14
  - @prosopo/procaptcha-common@2.8.3
  - @prosopo/widget-skeleton@2.6.11
  - @prosopo/common@3.1.10
  - @prosopo/locale@3.1.10
  - @prosopo/types@3.1.3
  - @prosopo/util@3.0.13
  - @prosopo/config@3.1.10

## 2.8.2
### Patch Changes

- 4440947: fix type-only tsc compilation
- 7bdaca6: Release 3.2.1
- Updated dependencies [4440947]
- Updated dependencies [7bdaca6]
- Updated dependencies [809b984]
- Updated dependencies [1249ce0]
- Updated dependencies [809b984]
  - @prosopo/procaptcha-common@2.8.2
  - @prosopo/widget-skeleton@2.6.10
  - @prosopo/common@3.1.9
  - @prosopo/locale@3.1.9
  - @prosopo/types@3.1.2
  - @prosopo/util@3.0.12
  - @prosopo/api@3.1.13
  - @prosopo/config@3.1.9

## 2.8.1
### Patch Changes

- 6fe8570: Release 3.2.0
- Updated dependencies [1f980c4]
- Updated dependencies [6fe8570]
  - @prosopo/types@3.1.1
  - @prosopo/procaptcha-common@2.8.1
  - @prosopo/widget-skeleton@2.6.9
  - @prosopo/common@3.1.8
  - @prosopo/locale@3.1.8
  - @prosopo/util@3.0.11
  - @prosopo/api@3.1.12
  - @prosopo/config@3.1.8

## 2.8.0
### Minor Changes

- 8bdc7f0: Using detector to select provider

### Patch Changes

- f304be9: Release 3.1.13
- Updated dependencies [f304be9]
- Updated dependencies [8bdc7f0]
  - @prosopo/procaptcha-common@2.8.0
  - @prosopo/widget-skeleton@2.6.8
  - @prosopo/common@3.1.7
  - @prosopo/locale@3.1.7
  - @prosopo/types@3.1.0
  - @prosopo/util@3.0.10
  - @prosopo/api@3.1.11
  - @prosopo/config@3.1.7

## 2.7.25
### Patch Changes

- 9eed772: Release 3.1.12
- a07db04: Release 3.1.12
- Updated dependencies [9eed772]
- Updated dependencies [a07db04]
- Updated dependencies [ebb0168]
  - @prosopo/config@3.1.6
  - @prosopo/api@3.1.10
  - @prosopo/util@3.0.9
  - @prosopo/common@3.1.6
  - @prosopo/locale@3.1.6
  - @prosopo/procaptcha-common@2.7.18
  - @prosopo/types@3.0.10
  - @prosopo/widget-skeleton@2.6.7

## 2.7.24
### Patch Changes

  - @prosopo/api@3.1.9

## 2.7.23
### Patch Changes

- 6960643: lint detect missing and unneccessary imports
- Updated dependencies [d8e855c]
- Updated dependencies [6960643]
  - @prosopo/locale@3.1.5
  - @prosopo/procaptcha-common@2.7.17
  - @prosopo/widget-skeleton@2.6.6
  - @prosopo/common@3.1.5
  - @prosopo/types@3.0.9
  - @prosopo/util@3.0.8
  - @prosopo/api@3.1.8

## 2.7.22
### Patch Changes

- 30e7d4d: Fixing coverage report and more damn linting
- Updated dependencies [30e7d4d]
  - @prosopo/procaptcha-common@2.7.16
  - @prosopo/config@3.1.5
  - @prosopo/procaptcha@2.7.22
  - @prosopo/account@2.7.14
  - @prosopo/api@3.1.7
  - @prosopo/common@3.1.4
  - @prosopo/locale@3.1.4
  - @prosopo/types@3.0.8
  - @prosopo/util@3.0.7
  - @prosopo/widget-skeleton@2.6.5

## 2.7.21
### Patch Changes

- 1f3a02f: Release 3.1.8
- Updated dependencies [1f3a02f]
  - @prosopo/procaptcha-common@2.7.15
  - @prosopo/procaptcha@2.7.21
  - @prosopo/api@3.1.6

## 2.7.20
### Patch Changes

- 926df8a: lint
- Updated dependencies [926df8a]
  - @prosopo/procaptcha-common@2.7.14
  - @prosopo/procaptcha@2.7.20
  - @prosopo/api@3.1.5

## 2.7.19
### Patch Changes

- Updated dependencies [44ffda2]
- Updated dependencies [a49b538]
  - @prosopo/config@3.1.4
  - @prosopo/common@3.1.3
  - @prosopo/account@2.7.13
  - @prosopo/api@3.1.4
  - @prosopo/locale@3.1.3
  - @prosopo/procaptcha@2.7.19
  - @prosopo/procaptcha-common@2.7.13
  - @prosopo/types@3.0.7
  - @prosopo/util@3.0.6
  - @prosopo/widget-skeleton@2.6.4

## 2.7.18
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
  - @prosopo/procaptcha-common@2.7.12
  - @prosopo/widget-skeleton@2.6.3
  - @prosopo/procaptcha@2.7.18
  - @prosopo/account@2.7.12
  - @prosopo/common@3.1.2
  - @prosopo/types@3.0.6
  - @prosopo/api@3.1.3
  - @prosopo/config@3.1.3
  - @prosopo/locale@3.1.2
  - @prosopo/util@3.0.5

## 2.7.17
### Patch Changes

- eb71691: configure typecheck before bundle for vue packages
- eb71691: make typecheck script always recompile
- Updated dependencies [eb71691]
- Updated dependencies [eb71691]
  - @prosopo/procaptcha-common@2.7.11
  - @prosopo/widget-skeleton@2.6.2
  - @prosopo/procaptcha@2.7.17
  - @prosopo/account@2.7.11
  - @prosopo/common@3.1.1
  - @prosopo/locale@3.1.1
  - @prosopo/types@3.0.5
  - @prosopo/util@3.0.4
  - @prosopo/api@3.1.2
  - @prosopo/config@3.1.2

## 2.7.16
### Patch Changes

  - @prosopo/procaptcha@2.7.16

## 2.7.15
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
  - @prosopo/widget-skeleton@2.6.1
  - @prosopo/locale@3.1.0
  - @prosopo/types@3.0.4
  - @prosopo/procaptcha-common@2.7.10
  - @prosopo/procaptcha@2.7.15
  - @prosopo/account@2.7.10
  - @prosopo/common@3.1.0
  - @prosopo/api@3.1.1
  - @prosopo/config@3.1.1

## 2.7.14
### Patch Changes

- Updated dependencies [b7c3258]
  - @prosopo/api@3.1.0
  - @prosopo/procaptcha@2.7.14

## 2.7.13
### Patch Changes

  - @prosopo/api@3.0.8
  - @prosopo/procaptcha@2.7.13

## 2.7.12
### Patch Changes

  - @prosopo/api@3.0.7
  - @prosopo/procaptcha@2.7.12

## 2.7.11
### Patch Changes

- Updated dependencies [b0d7207]
  - @prosopo/types@3.0.3
  - @prosopo/api@3.0.6
  - @prosopo/account@2.7.9
  - @prosopo/procaptcha@2.7.11
  - @prosopo/procaptcha-common@2.7.9

## 2.7.10
### Patch Changes

  - @prosopo/account@2.7.8
  - @prosopo/api@3.0.5
  - @prosopo/procaptcha@2.7.10
  - @prosopo/procaptcha-common@2.7.8
  - @prosopo/util@3.0.2

## 2.7.9
### Patch Changes

  - @prosopo/account@2.7.7
  - @prosopo/api@3.0.4
  - @prosopo/procaptcha@2.7.9
  - @prosopo/procaptcha-common@2.7.7
  - @prosopo/util@3.0.1

## 2.7.8
### Patch Changes

- Updated dependencies [f682f0c]
  - @prosopo/locale@3.0.2
  - @prosopo/types@3.0.2
  - @prosopo/common@3.0.2
  - @prosopo/account@2.7.6
  - @prosopo/api@3.0.3
  - @prosopo/procaptcha@2.7.8
  - @prosopo/procaptcha-common@2.7.6

## 2.7.7
### Patch Changes

- Updated dependencies [87bd9bc]
  - @prosopo/locale@3.0.1
  - @prosopo/common@3.0.1
  - @prosopo/types@3.0.1
  - @prosopo/account@2.7.5
  - @prosopo/procaptcha@2.7.7
  - @prosopo/procaptcha-common@2.7.5
  - @prosopo/api@3.0.2

## 2.7.6
### Patch Changes

  - @prosopo/api@3.0.1
  - @prosopo/procaptcha@2.7.6

## 2.7.5
### Patch Changes

- Updated dependencies [64b5bcd]
  - @prosopo/common@3.0.0
  - @prosopo/locale@3.0.0
  - @prosopo/types@3.0.0
  - @prosopo/util@3.0.0
  - @prosopo/api@3.0.0
  - @prosopo/procaptcha@2.7.5
  - @prosopo/account@2.7.4
  - @prosopo/procaptcha-common@2.7.4

## 2.7.4
### Patch Changes

- Updated dependencies [aee3efe]
  - @prosopo/types@2.10.0
  - @prosopo/account@2.7.3
  - @prosopo/api@2.7.2
  - @prosopo/procaptcha@2.7.4
  - @prosopo/procaptcha-common@2.7.3

## 2.7.3
### Patch Changes

- 86c22b8: structured logging
- Updated dependencies [86c22b8]
  - @prosopo/procaptcha-common@2.7.2
  - @prosopo/procaptcha@2.7.3
  - @prosopo/account@2.7.2
  - @prosopo/common@2.7.2
  - @prosopo/types@2.9.1
  - @prosopo/api@2.7.1
  - @prosopo/util@2.6.1

## 2.7.2
### Patch Changes

- Updated dependencies [d6de900]
  - @prosopo/api@2.7.0
  - @prosopo/procaptcha@2.7.2

## 2.7.1
### Patch Changes

- Updated dependencies [30bb383]
  - @prosopo/types@2.9.0
  - @prosopo/account@2.7.1
  - @prosopo/common@2.7.1
  - @prosopo/procaptcha@2.7.1
  - @prosopo/api@2.6.6
  - @prosopo/procaptcha-common@2.7.1

## 2.7.0
### Minor Changes

- 8f0644a: Taking required functions from polkadot/keyring and polkadot/util-crypto in-house and removing WASM dependencies. Adding @scure JS-based sr25519 function instead.

### Patch Changes

- Updated dependencies [8f0644a]
  - @prosopo/procaptcha-common@2.7.0
  - @prosopo/procaptcha@2.7.0
  - @prosopo/account@2.7.0
  - @prosopo/common@2.7.0
  - @prosopo/types@2.8.0
  - @prosopo/api@2.6.5

## 2.6.13
### Patch Changes

- cf26d7e: Prevents the translation key (WIDGET.I_AM_HUMAN) to be shown until the translation is loaded

## 2.6.12

### Patch Changes

- ea38a1c: lint
- Updated dependencies [ea38a1c]
  - @prosopo/procaptcha-common@2.6.11
  - @prosopo/procaptcha@2.6.12

## 2.6.11

### Patch Changes

- b2ae723: lint
- Updated dependencies [b2ae723]
  - @prosopo/procaptcha-common@2.6.10
  - @prosopo/procaptcha@2.6.11

## 2.6.10

### Patch Changes

- d17c67f: lint
- Updated dependencies [d17c67f]
  - @prosopo/procaptcha-common@2.6.9
  - @prosopo/procaptcha@2.6.10

## 2.6.9

### Patch Changes

- 0d194f2: lint
- Updated dependencies [0d194f2]
  - @prosopo/procaptcha-common@2.6.8
  - @prosopo/procaptcha@2.6.9

## 2.6.8

### Patch Changes

- Updated dependencies [04cc7ee]
  - @prosopo/common@2.6.1
  - @prosopo/account@2.6.4
  - @prosopo/procaptcha@2.6.8
  - @prosopo/procaptcha-common@2.6.7
  - @prosopo/types@2.7.1
  - @prosopo/api@2.6.4

## 2.6.7

### Patch Changes

- bc892fa: lint
- Updated dependencies [bc892fa]
  - @prosopo/procaptcha-common@2.6.6
  - @prosopo/procaptcha@2.6.7

## 2.6.6

### Patch Changes

- 84fc39f: lint
- Updated dependencies [84fc39f]
  - @prosopo/procaptcha-common@2.6.5
  - @prosopo/procaptcha@2.6.6

## 2.6.5

### Patch Changes

- 5656b0c: Adding cypress tests for invisible
- 5656b0c: Adding all client examples to bundle example
- Updated dependencies [5656b0c]
- Updated dependencies [5656b0c]
  - @prosopo/procaptcha-common@2.6.4
  - @prosopo/procaptcha@2.6.5

## 2.6.4

### Patch Changes

- Updated dependencies [6e1aef6]
  - @prosopo/types@2.7.0
  - @prosopo/account@2.6.3
  - @prosopo/api@2.6.3
  - @prosopo/procaptcha@2.6.4
  - @prosopo/procaptcha-common@2.6.3

## 2.6.3

### Patch Changes

- @prosopo/procaptcha@2.6.3

## 2.6.2

### Patch Changes

- 6ff193a: Change settings type
- Updated dependencies [6ff193a]
  - @prosopo/procaptcha-common@2.6.2
  - @prosopo/types@2.6.2
  - @prosopo/procaptcha@2.6.2
  - @prosopo/account@2.6.2
  - @prosopo/api@2.6.2

## 2.6.1

### Patch Changes

- Updated dependencies [52feffc]
  - @prosopo/types@2.6.1
  - @prosopo/procaptcha@2.6.1
  - @prosopo/account@2.6.1
  - @prosopo/api@2.6.1
  - @prosopo/procaptcha-common@2.6.1

## 2.6.0

### Minor Changes

- a0bfc8a: bump all pkg versions since independent versioning applied

### Patch Changes

- Updated dependencies [a0bfc8a]
  - @prosopo/account@2.6.0
  - @prosopo/api@2.6.0
  - @prosopo/common@2.6.0
  - @prosopo/locale@2.6.0
  - @prosopo/procaptcha@2.6.0
  - @prosopo/procaptcha-common@2.6.0
  - @prosopo/types@2.6.0
  - @prosopo/util@2.6.0
  - @prosopo/widget-skeleton@2.6.0
