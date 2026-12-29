# @prosopo/procaptcha-icon-order

## 0.4.29
### Patch Changes

- Updated dependencies [7b8e109]
- Updated dependencies [355efd3]
- Updated dependencies [070a7ed]
  - @prosopo/types@5.42.5
  - @prosopo/api@4.13.7
  - @prosopo/util@3.8.3
  - @prosopo/common@3.3.2
  - @prosopo/procaptcha-common@2.25.6
  - @prosopo/widget-skeleton@2.11.14
  - @prosopo/locale@3.14.9

## 0.4.28
### Patch Changes

- Updated dependencies [8656ae9]
- Updated dependencies [37ff30a]
  - @prosopo/types@5.42.4
  - @prosopo/api@4.13.6
  - @prosopo/common@3.3.2
  - @prosopo/procaptcha-common@2.25.5
  - @prosopo/widget-skeleton@2.11.13

## 0.4.27
### Patch Changes

- Updated dependencies [aef11df]
- Updated dependencies [a0a331a]
  - @prosopo/types@5.42.3
  - @prosopo/api@4.13.5
  - @prosopo/common@3.3.2
  - @prosopo/procaptcha-common@2.25.4
  - @prosopo/widget-skeleton@2.11.12

## 0.4.26
### Patch Changes

- Updated dependencies [0d40796]
  - @prosopo/types@5.42.2
  - @prosopo/api@4.13.4
  - @prosopo/common@3.3.2
  - @prosopo/procaptcha-common@2.25.3
  - @prosopo/widget-skeleton@2.11.11

## 0.4.25
### Patch Changes

- Updated dependencies [de615ad]
- Updated dependencies [4d89269]
  - @prosopo/types@5.42.1
  - @prosopo/api@4.13.3
  - @prosopo/common@3.3.2
  - @prosopo/procaptcha-common@2.25.2
  - @prosopo/widget-skeleton@2.11.10

## 0.4.24
### Patch Changes

- Updated dependencies [abda5b1]
  - @prosopo/types@5.42.0
  - @prosopo/api@4.13.2
  - @prosopo/common@3.3.2
  - @prosopo/procaptcha-common@2.25.1
  - @prosopo/widget-skeleton@2.11.9

## 0.4.23
### Patch Changes

- 81c3d08: Every captcha widget now notes in the page's input record when a challenge opens and when its answer is sent. The puzzle also notes when the piece is picked up, moved by a key and let go. So the provider can read a puzzle or icon-order trail from that record, and it stops storing the separate trail when the record already has it. Widgets still send the separate trail for now, so older providers keep working.
  
  The provider now stores only the part of the input record that an earlier answer from the same page has not already sent.
- Updated dependencies [81c3d08]
  - @prosopo/types@5.41.0
  - @prosopo/procaptcha-common@2.25.0
  - @prosopo/api@4.13.1
  - @prosopo/common@3.3.2
  - @prosopo/widget-skeleton@2.11.8

## 0.4.22
### Patch Changes

- b97a415: The puzzle and icon-order captchas now fire `open-callback` when a challenge opens, as the image captcha already did. In invisible mode they also ignore `execute()` while a challenge is on screen.
  
  Pages that call `execute()` repeatedly until `open-callback` fires used to get a new puzzle every time, so users saw it swap out under them and could never finish it.
- Updated dependencies [8ca5d33]
  - @prosopo/procaptcha-common@2.24.3

## 0.4.21
### Patch Changes

- Updated dependencies [7737f83]
  - @prosopo/types@5.40.0
  - @prosopo/api@4.13.0
  - @prosopo/common@3.3.2
  - @prosopo/procaptcha-common@2.24.2
  - @prosopo/widget-skeleton@2.11.7

## 0.4.20
### Patch Changes

- Updated dependencies [a7b2c42]
- Updated dependencies [f5d1c3d]
- Updated dependencies [9aca715]
  - @prosopo/types@5.39.0
  - @prosopo/api@4.12.1
  - @prosopo/common@3.3.2
  - @prosopo/procaptcha-common@2.24.1
  - @prosopo/widget-skeleton@2.11.6

## 0.4.19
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
  - @prosopo/widget-skeleton@2.11.5

## 0.4.18
### Patch Changes

  - @prosopo/procaptcha-common@2.23.28

## 0.4.17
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
  - @prosopo/locale@3.14.8

## 0.4.16
### Patch Changes

- Updated dependencies [fbf5921]
- Updated dependencies [4f0039f]
- Updated dependencies [663539c]
  - @prosopo/types@5.36.0
  - @prosopo/util@3.8.1
  - @prosopo/api@4.11.13
  - @prosopo/common@3.3.2
  - @prosopo/procaptcha-common@2.23.26
  - @prosopo/widget-skeleton@2.11.3
  - @prosopo/locale@3.14.7

## 0.4.15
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
  - @prosopo/procaptcha-common@2.23.25
  - @prosopo/api@4.11.12
  - @prosopo/common@3.3.2
  - @prosopo/locale@3.14.6

## 0.4.14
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
  - @prosopo/widget-skeleton@2.11.1
  - @prosopo/locale@3.14.5

## 0.4.13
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

## 0.4.12
### Patch Changes

- 820cfb4: The widget now works on sites whose Content Security Policy only allows stylesheets carrying a nonce. Pass the nonce as `nonce` in the render options or as `data-nonce` on the widget element; if neither is set, the widget uses the nonce from a script on the page. Before, such a policy blocked the widget's styles and it rendered unstyled.
- Updated dependencies [820cfb4]
  - @prosopo/types@5.32.7
  - @prosopo/widget-skeleton@2.10.7
  - @prosopo/procaptcha-common@2.23.22
  - @prosopo/api@4.11.9
  - @prosopo/common@3.3.2

## 0.4.11
### Patch Changes

- Updated dependencies [869afe9]
  - @prosopo/types@5.32.6
  - @prosopo/api@4.11.8
  - @prosopo/common@3.3.2
  - @prosopo/procaptcha-common@2.23.21

## 0.4.10
### Patch Changes

- Updated dependencies [39f7f5d]
- Updated dependencies [72a65e0]
  - @prosopo/types@5.32.5
  - @prosopo/api@4.11.7
  - @prosopo/common@3.3.2
  - @prosopo/procaptcha-common@2.23.20

## 0.4.9
### Patch Changes

- Updated dependencies [4d2a7fc]
- Updated dependencies [84cc501]
- Updated dependencies [73f2e14]
  - @prosopo/procaptcha-common@2.23.19
  - @prosopo/types@5.32.4
  - @prosopo/api@4.11.6
  - @prosopo/common@3.3.2

## 0.4.8
### Patch Changes

- Updated dependencies [b4e427e]
  - @prosopo/procaptcha-common@2.23.18

## 0.4.7
### Patch Changes

- 1a51d8b: A correct image, puzzle or audio solve can now be escalated to another captcha type by the routing machine, as PoW and icon order solves already could. The provider runs a second routing pass on the new `postImage`, `postPuzzle` and `postAudio` phases, and the widget hands the user on to the follow-up challenge instead of issuing a token. Audio is judged against the visual type of the session it was served on.
  
  Escalations are capped at two in a row per visit (`escalationDepth` on the session), so a machine cannot bounce a user between two types for as long as they keep solving.
- Updated dependencies [3162109]
- Updated dependencies [2fa0548]
- Updated dependencies [1a51d8b]
  - @prosopo/procaptcha-common@2.23.17
  - @prosopo/types@5.32.3
  - @prosopo/api@4.11.5
  - @prosopo/common@3.3.2

## 0.4.6
### Patch Changes

- Updated dependencies [b0d6c75]
  - @prosopo/procaptcha-common@2.23.16

## 0.4.5
### Patch Changes

- Updated dependencies [b818c48]
  - @prosopo/widget-skeleton@2.10.6
  - @prosopo/procaptcha-common@2.23.15

## 0.4.4
### Patch Changes

- Updated dependencies [da603f4]
  - @prosopo/types@5.32.2
  - @prosopo/api@4.11.4
  - @prosopo/common@3.3.2
  - @prosopo/procaptcha-common@2.23.14

## 0.4.3
### Patch Changes

- Updated dependencies [a06ca60]
  - @prosopo/types@5.32.1
  - @prosopo/api@4.11.3
  - @prosopo/common@3.3.2
  - @prosopo/procaptcha-common@2.23.13

## 0.4.2
### Patch Changes

- Updated dependencies [aa3afc2]
  - @prosopo/procaptcha-common@2.23.12

## 0.4.1
### Patch Changes

- Updated dependencies [55da81f]
  - @prosopo/types@5.32.0
  - @prosopo/api@4.11.2
  - @prosopo/common@3.3.2
  - @prosopo/procaptcha-common@2.23.11

## 0.4.0
### Minor Changes

- 1f29d99: Let the routing machine escalate a correct icon order solve to a follow-up challenge, the same way it can escalate a PoW solve.
  
  After a correct icon order submission, the provider runs the site's routing machine again with the new `postIconOrder` phase. The machine sees the pointer trail, the clicks and the behavioural data (`raw.iconOrderEvents`, `raw.iconOrderClicks`, `raw.deviceCapability`). If it routes to image or puzzle, the provider creates the follow-up session and answers `{ verified: false, escalation: { captchaType, sessionId } }`. The icon order record is disapproved with `CAPTCHA_DECISION_MACHINE_DENIED`, so its token can never verify. The session is not marked blocked, because the user is still being challenged.
  
  The icon order widget hands an escalation to the frictionless wrapper's `onEscalate`, which opens the follow-up challenge straight away. `submitSolution` now returns `"verified"`, `"escalated"` or `"failed"`. Without a wrapper, an escalation fails like a rejected solve.
  
  A machine that doesn't handle the new phase returns its baseline, so nothing changes until a machine opts in. Session minting for escalations moved out of the PoW handler into `mintEscalation`, which PoW and icon order share.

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

## 0.3.9
### Patch Changes

- Updated dependencies [a7a60f4]
- Updated dependencies [b877bd4]
  - @prosopo/types@5.30.0
  - @prosopo/api@4.11.0
  - @prosopo/common@3.3.2
  - @prosopo/procaptcha-common@2.23.9

## 0.3.8
### Patch Changes

- Updated dependencies [93620d4]
  - @prosopo/types@5.29.1
  - @prosopo/api@4.10.4
  - @prosopo/common@3.3.2
  - @prosopo/procaptcha-common@2.23.8

## 0.3.7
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
  - @prosopo/common@3.3.2
  - @prosopo/locale@3.14.4
  - @prosopo/widget-skeleton@2.10.5

## 0.3.6
### Patch Changes

- Updated dependencies [624db1a]
  - @prosopo/types@5.28.2
  - @prosopo/api@4.10.2
  - @prosopo/common@3.3.2
  - @prosopo/procaptcha-common@2.23.6

## 0.3.5
### Patch Changes

- Updated dependencies [b2e3f27]
  - @prosopo/types@5.28.1
  - @prosopo/api@4.10.1
  - @prosopo/common@3.3.2
  - @prosopo/procaptcha-common@2.23.5

## 0.3.4
### Patch Changes

- Updated dependencies [2732f63]
- Updated dependencies [fc89f02]
  - @prosopo/util@3.7.0
  - @prosopo/types@5.28.0
  - @prosopo/api@4.10.0
  - @prosopo/locale@3.14.3
  - @prosopo/procaptcha-common@2.23.4
  - @prosopo/common@3.3.2

## 0.3.3
### Patch Changes

- Updated dependencies [e1cb7f4]
- Updated dependencies [7caad4c]
- Updated dependencies [6b96e77]
- Updated dependencies [a191c21]
  - @prosopo/types@5.27.0
  - @prosopo/util@3.6.1
  - @prosopo/util-crypto@13.6.5
  - @prosopo/api@4.9.2
  - @prosopo/common@3.3.2
  - @prosopo/procaptcha-common@2.23.3
  - @prosopo/locale@3.14.2
  - @prosopo/widget-skeleton@2.10.5

## 0.3.2
### Patch Changes

- Updated dependencies [d9520ea]
- Updated dependencies [1ba238e]
  - @prosopo/types@5.26.0
  - @prosopo/util@3.6.0
  - @prosopo/api@4.9.1
  - @prosopo/procaptcha-common@2.23.2
  - @prosopo/common@3.3.2
  - @prosopo/locale@3.14.1

## 0.3.1
### Patch Changes

- Updated dependencies [b80b627]
- Updated dependencies [007f43c]
  - @prosopo/types@5.25.0
  - @prosopo/api@4.9.0
  - @prosopo/common@3.3.2
  - @prosopo/procaptcha-common@2.23.1

## 0.3.0
### Minor Changes

- ec4ed10: A site's error-callback now gets an Error that also has `code` and `errorId`, so sites can branch on the code and log the id. `message` still works as before.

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

## 0.2.18
### Patch Changes

- Updated dependencies [bea67d6]
  - @prosopo/types@5.23.1
  - @prosopo/api@4.8.6
  - @prosopo/common@3.3.2
  - @prosopo/procaptcha-common@2.22.5

## 0.2.17
### Patch Changes

- Updated dependencies [186debd]
  - @prosopo/procaptcha-common@2.22.4

## 0.2.16
### Patch Changes

- Updated dependencies [ae0fc8d]
- Updated dependencies [77fdb57]
  - @prosopo/types@5.23.0
  - @prosopo/api@4.8.5
  - @prosopo/common@3.3.2
  - @prosopo/procaptcha-common@2.22.3

## 0.2.15
### Patch Changes

- Updated dependencies [8bf0957]
  - @prosopo/types@5.22.0
  - @prosopo/api@4.8.4
  - @prosopo/common@3.3.2
  - @prosopo/procaptcha-common@2.22.2

## 0.2.14
### Patch Changes

- Updated dependencies [b18a733]
- Updated dependencies [fb7e3ec]
- Updated dependencies [25a151e]
  - @prosopo/types@5.21.0
  - @prosopo/api@4.8.3
  - @prosopo/common@3.3.2
  - @prosopo/procaptcha-common@2.22.1

## 0.2.13
### Patch Changes

- Updated dependencies [23ef59a]
- Updated dependencies [b52263f]
- Updated dependencies [f53d027]
  - @prosopo/types@5.20.2
  - @prosopo/procaptcha-common@2.22.0
  - @prosopo/api@4.8.2
  - @prosopo/common@3.3.2
  - @prosopo/locale@3.13.2
  - @prosopo/util@3.4.0
  - @prosopo/util-crypto@13.6.3
  - @prosopo/widget-skeleton@2.10.5

## 0.2.12
### Patch Changes

- f019ec4: The widget now tells the provider which platform embedded it, in an `x-prosopo-integration` header. It reports `mc4wp` for Mailchimp for WordPress and `procaptcha-wordpress` for the Procaptcha WordPress plugin, recognised from the markup each one renders the widget into, so existing installs report without an update. Other sites can name themselves with the `integration` render option or a `data-integration` attribute.
- Updated dependencies [6fa6155]
- Updated dependencies [f019ec4]
  - @prosopo/procaptcha-common@2.21.11
  - @prosopo/types@5.20.1
  - @prosopo/api@4.8.1
  - @prosopo/common@3.3.2

## 0.2.11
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
  - @prosopo/locale@3.13.2
  - @prosopo/procaptcha-common@2.21.10
  - @prosopo/types@5.20.0
  - @prosopo/util@3.4.0
  - @prosopo/util-crypto@13.6.3
  - @prosopo/widget-skeleton@2.10.5
  - @prosopo/api@4.8.0

## 0.2.10
### Patch Changes

- 2086040: Each kind of build now writes to its own folder under dist: dist/esm (vite ESM), dist/cjs (vite CommonJS), dist/types (declarations), dist/tsc (plain tsc), dist/bundle and dist/bundle-webpack (bundles) and dist/native (the Rust addons). Turbo caches each folder separately, so building one variant no longer overwrites or invalidates another. Package exports point at the new folders; anything importing a file from dist by path has to add the variant folder.
  
  The Rust addons are no longer committed. They are built into dist/native, in debug for development and tests and fully optimised when NODE_ENV=production, so building them now needs a Rust toolchain.
  
  Code that found the repo root or its certificates by climbing a fixed number of folders up from its own file now starts from its package's folder instead (new `packageDir` in @prosopo/util/node). The fixed count stopped working once the build output moved one folder deeper.
- Updated dependencies [2086040]
- Updated dependencies [915f30b]
  - @prosopo/api@4.7.7
  - @prosopo/common@3.3.1
  - @prosopo/locale@3.13.1
  - @prosopo/procaptcha-common@2.21.9
  - @prosopo/types@5.19.0
  - @prosopo/util-crypto@13.6.2
  - @prosopo/util@3.3.17
  - @prosopo/widget-skeleton@2.10.4

## 0.2.9
### Patch Changes

- Updated dependencies [b460b0b]
- Updated dependencies [159766a]
- Updated dependencies [96dbf9a]
  - @prosopo/locale@3.13.0
  - @prosopo/types@5.18.0
  - @prosopo/procaptcha-common@2.21.8
  - @prosopo/api@4.7.6
  - @prosopo/common@3.3.0

## 0.2.8
### Patch Changes

- Updated dependencies [49892fc]
  - @prosopo/locale@3.12.1
  - @prosopo/types@5.17.1
  - @prosopo/api@4.7.5
  - @prosopo/common@3.3.0
  - @prosopo/procaptcha-common@2.21.7

## 0.2.7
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
  - @prosopo/locale@3.12.0
  - @prosopo/procaptcha-common@2.21.6
  - @prosopo/types@5.17.0
  - @prosopo/util@3.3.16
  - @prosopo/util-crypto@13.6.1

## 0.2.6
### Patch Changes

- Updated dependencies [b6e9459]
- Updated dependencies [a5c953d]
  - @prosopo/locale@3.11.1
  - @prosopo/widget-skeleton@2.10.2
  - @prosopo/common@3.2.3
  - @prosopo/types@5.16.3
  - @prosopo/procaptcha-common@2.21.5
  - @prosopo/api@4.7.3
  - @prosopo/util@3.3.15
  - @prosopo/util-crypto@13.6.0

## 0.2.5
### Patch Changes

- Updated dependencies [49e9385]
- Updated dependencies [03df637]
  - @prosopo/locale@3.11.0
  - @prosopo/types@5.16.2
  - @prosopo/common@3.2.2
  - @prosopo/api@4.7.2
  - @prosopo/procaptcha-common@2.21.4

## 0.2.4
### Patch Changes

- Updated dependencies [e841741]
  - @prosopo/locale@3.10.1
  - @prosopo/common@3.2.1
  - @prosopo/types@5.16.1
  - @prosopo/api@4.7.1
  - @prosopo/procaptcha-common@2.21.3

## 0.2.3
### Patch Changes

- 6b11b15: The widget now tells the provider which language to use, so the challenge text comes back in the user's language.
  
  - The widget sends its language in a `Prosopo-Lang` header on every provider request. It uses the site's `data-language` if set, otherwise the browser's languages. The browser's own `Accept-Language` is left untouched, so bot detection still sees the real value.
  - `data-language` may list several codes (`"xx, tr"`). The first one we support wins. If none are supported, the widget uses the browser's language instead of English.
  - The provider picks `?lng=`, then `Prosopo-Lang`, then `Accept-Language`, then English.
  - A variant uses its parent's catalogue (`zh-SG` → `zh`, `pt-PT` → `pt`). Traditional Chinese (`zh-TW`, `zh-HK`, `zh-Hant`) skips the Simplified `zh` catalogue and moves on to the reader's next language. `nb`/`nn` map to `no`, `in` to `id` and `jw` to `jv`.
  - The widget no longer reads or writes an `i18next` cookie or local storage key on the host site.
  - `ApiClient`/`ProviderApi` take optional default headers as a 4th constructor argument.
- f8eddf7: Split each language's catalogue into `widget.json`, `target.json` and `translation.json`. The widget bundles English and downloads only the active language's `widget.json`. The provider loads all three. Server i18n now finishes loading every file before it reports ready. Removed two broken, unused scripts (`findUnused`, `testImport`) and the dependencies only they used.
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
  - @prosopo/procaptcha-common@2.21.2

## 0.2.2
### Patch Changes

- Updated dependencies [1f36456]
- Updated dependencies [0e02b4b]
  - @prosopo/types@5.15.1
  - @prosopo/util@3.3.15
  - @prosopo/procaptcha-common@2.21.1
  - @prosopo/api@4.6.1
  - @prosopo/common@3.1.65
  - @prosopo/locale@3.9.1
  - @prosopo/util-crypto@13.6.0
  - @prosopo/widget-skeleton@2.10.1

## 0.2.1
### Patch Changes

- Updated dependencies [4570692]
  - @prosopo/procaptcha-common@2.21.0
  - @prosopo/api@4.6.0
  - @prosopo/types@5.15.0
  - @prosopo/locale@3.9.0
  - @prosopo/common@3.1.64

## 0.2.0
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
  - @prosopo/procaptcha-common@2.20.0
  - @prosopo/locale@3.8.0
  - @prosopo/common@3.1.63
