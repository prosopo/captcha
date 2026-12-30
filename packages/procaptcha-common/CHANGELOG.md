# @prosopo/procaptcha-common

## 2.25.6
### Patch Changes

- Updated dependencies [7b8e109]
- Updated dependencies [355efd3]
- Updated dependencies [070a7ed]
  - @prosopo/types@5.42.5
  - @prosopo/util@3.8.3
  - @prosopo/account@2.8.157
  - @prosopo/load-balancer@2.13.9
  - @prosopo/widget-skeleton@2.11.14
  - @prosopo/locale@3.14.9

## 2.25.5
### Patch Changes

- Updated dependencies [8656ae9]
- Updated dependencies [37ff30a]
  - @prosopo/types@5.42.4
  - @prosopo/account@2.8.156
  - @prosopo/load-balancer@2.13.8
  - @prosopo/widget-skeleton@2.11.13

## 2.25.4
### Patch Changes

- Updated dependencies [aef11df]
- Updated dependencies [a0a331a]
  - @prosopo/types@5.42.3
  - @prosopo/account@2.8.155
  - @prosopo/load-balancer@2.13.7
  - @prosopo/widget-skeleton@2.11.12

## 2.25.3
### Patch Changes

- Updated dependencies [0d40796]
  - @prosopo/types@5.42.2
  - @prosopo/account@2.8.154
  - @prosopo/load-balancer@2.13.6
  - @prosopo/widget-skeleton@2.11.11

## 2.25.2
### Patch Changes

- Updated dependencies [de615ad]
- Updated dependencies [4d89269]
  - @prosopo/types@5.42.1
  - @prosopo/account@2.8.153
  - @prosopo/load-balancer@2.13.5
  - @prosopo/widget-skeleton@2.11.10

## 2.25.1
### Patch Changes

- Updated dependencies [abda5b1]
  - @prosopo/types@5.42.0
  - @prosopo/account@2.8.152
  - @prosopo/load-balancer@2.13.4
  - @prosopo/widget-skeleton@2.11.9

## 2.25.0
### Minor Changes

- 81c3d08: Every captcha widget now notes in the page's input record when a challenge opens and when its answer is sent. The puzzle also notes when the piece is picked up, moved by a key and let go. So the provider can read a puzzle or icon-order trail from that record, and it stops storing the separate trail when the record already has it. Widgets still send the separate trail for now, so older providers keep working.
  
  The provider now stores only the part of the input record that an earlier answer from the same page has not already sent.

### Patch Changes

- Updated dependencies [81c3d08]
  - @prosopo/types@5.41.0
  - @prosopo/account@2.8.151
  - @prosopo/load-balancer@2.13.3
  - @prosopo/widget-skeleton@2.11.8

## 2.24.3
### Patch Changes

- 8ca5d33: A widget that is not inside a `<form>` no longer logs "Parent form not found" after a solve. It keeps the `procaptcha-response` input in its own element instead, so the token can still be read from the page. Widgets inside a form behave as before.

## 2.24.2
### Patch Changes

- Updated dependencies [7737f83]
  - @prosopo/types@5.40.0
  - @prosopo/account@2.8.150
  - @prosopo/load-balancer@2.13.2
  - @prosopo/widget-skeleton@2.11.7

## 2.24.1
### Patch Changes

- Updated dependencies [a7b2c42]
- Updated dependencies [f5d1c3d]
- Updated dependencies [9aca715]
  - @prosopo/types@5.39.0
  - @prosopo/account@2.8.149
  - @prosopo/load-balancer@2.13.1
  - @prosopo/widget-skeleton@2.11.6

## 2.24.0
### Minor Changes

- 7c8754d: Add a `region` widget option (`data-region="eu"`) that keeps a site's captcha traffic on provider nodes in one region.
  
  With `region: "eu"` the widget finds its provider through `eu.pronode.prosopo.io`, which only resolves to EU nodes, and a retry after an error picks only from providers the provider list marks as EU. If the list marks none, the retry goes back to the EU name rather than the whole network. The detector prefetch follows the same rule. Without the option nothing changes.

### Patch Changes

- Updated dependencies [cd7675f]
- Updated dependencies [dab9014]
- Updated dependencies [0d590bc]
- Updated dependencies [555198b]
- Updated dependencies [7c8754d]
  - @prosopo/types@5.38.0
  - @prosopo/load-balancer@2.13.0
  - @prosopo/account@2.8.148
  - @prosopo/widget-skeleton@2.11.5

## 2.23.28
### Patch Changes

  - @prosopo/account@2.8.147

## 2.23.27
### Patch Changes

- 7735f1b: The checkbox no longer crashes when its module loads on a page with no `process` global. This happened when a site loaded the npm package without our bundler's build-time defines, as the docs appearance editor does. It now reads `PROSOPO_DOCS_URL` the same guarded way as the other build-time settings.
- Updated dependencies [26150e5]
- Updated dependencies [256d73d]
- Updated dependencies [4e10911]
- Updated dependencies [d313dc4]
  - @prosopo/types@5.37.0
  - @prosopo/util@3.8.2
  - @prosopo/widget-skeleton@2.11.4
  - @prosopo/account@2.8.146
  - @prosopo/load-balancer@2.12.4
  - @prosopo/locale@3.14.8

## 2.23.26
### Patch Changes

- Updated dependencies [fbf5921]
- Updated dependencies [4f0039f]
- Updated dependencies [663539c]
  - @prosopo/types@5.36.0
  - @prosopo/util@3.8.1
  - @prosopo/account@2.8.145
  - @prosopo/load-balancer@2.12.3
  - @prosopo/widget-skeleton@2.11.3
  - @prosopo/locale@3.14.7

## 2.23.25
### Patch Changes

- Updated dependencies [121fe70]
- Updated dependencies [1e3f6c3]
- Updated dependencies [91be3de]
- Updated dependencies [acdbc58]
- Updated dependencies [db707a9]
  - @prosopo/widget-skeleton@2.11.2
  - @prosopo/types@5.35.0
  - @prosopo/util@3.8.0
  - @prosopo/account@2.8.144
  - @prosopo/load-balancer@2.12.2
  - @prosopo/locale@3.14.6

## 2.23.24
### Patch Changes

- ce42739: After the widget is reset, the next solve now includes what the visitor did on the page before the reset. The widget also stops the previous detector's listeners when it starts a new one.
- Updated dependencies [b1c88ca]
- Updated dependencies [efd8f27]
- Updated dependencies [1f0cf4f]
- Updated dependencies [45944f7]
- Updated dependencies [5998160]
- Updated dependencies [793fe2a]
- Updated dependencies [05c784b]
  - @prosopo/types@5.34.0
  - @prosopo/util@3.7.2
  - @prosopo/account@2.8.143
  - @prosopo/load-balancer@2.12.1
  - @prosopo/widget-skeleton@2.11.1
  - @prosopo/locale@3.14.5

## 2.23.23
### Patch Changes

- 2d029db: Sites can now style the widget with their own colours, square or rounded corners, and their own font. Set `palette`, `shape` and `font` in the render options, or use the `data-palette-*` (for example `data-palette-primary`), `data-shape` and `data-font` attributes. All the other colours the widget needs are worked out from the primary colour. Colours that are not hex and fonts that could break the stylesheet are ignored, and the default look is used instead. The Prosopo logo changes to a shade of purple that is easy to read on the chosen background, or to black or white if no purple is.
- Updated dependencies [8ae0d52]
- Updated dependencies [2259e3a]
- Updated dependencies [32fe779]
- Updated dependencies [2d029db]
  - @prosopo/types@5.33.0
  - @prosopo/load-balancer@2.12.0
  - @prosopo/widget-skeleton@2.11.0
  - @prosopo/account@2.8.142

## 2.23.22
### Patch Changes

- 820cfb4: The widget now works on sites whose Content Security Policy only allows stylesheets carrying a nonce. Pass the nonce as `nonce` in the render options or as `data-nonce` on the widget element; if neither is set, the widget uses the nonce from a script on the page. Before, such a policy blocked the widget's styles and it rendered unstyled.
- Updated dependencies [820cfb4]
  - @prosopo/types@5.32.7
  - @prosopo/widget-skeleton@2.10.7
  - @prosopo/account@2.8.141
  - @prosopo/load-balancer@2.11.42

## 2.23.21
### Patch Changes

- Updated dependencies [869afe9]
  - @prosopo/types@5.32.6
  - @prosopo/account@2.8.140
  - @prosopo/load-balancer@2.11.41

## 2.23.20
### Patch Changes

- Updated dependencies [39f7f5d]
- Updated dependencies [72a65e0]
  - @prosopo/types@5.32.5
  - @prosopo/account@2.8.139
  - @prosopo/load-balancer@2.11.40

## 2.23.19
### Patch Changes

- 4d2a7fc: The checkbox frame also posts the frame's own coordinates for each forwarded mouse move.
- Updated dependencies [84cc501]
- Updated dependencies [73f2e14]
  - @prosopo/types@5.32.4
  - @prosopo/account@2.8.138
  - @prosopo/load-balancer@2.11.39

## 2.23.18
### Patch Changes

- b4e427e: The checkbox frame also posts its pointer moves to the page, with the moves each event merged.

## 2.23.17
### Patch Changes

- 3162109: The checkbox shows the spinner until its frame has drawn, and a plain checkbox if the frame fails to load.
- 1a51d8b: A correct image, puzzle or audio solve can now be escalated to another captcha type by the routing machine, as PoW and icon order solves already could. The provider runs a second routing pass on the new `postImage`, `postPuzzle` and `postAudio` phases, and the widget hands the user on to the follow-up challenge instead of issuing a token. Audio is judged against the visual type of the session it was served on.
  
  Escalations are capped at two in a row per visit (`escalationDepth` on the session), so a machine cannot bounce a user between two types for as long as they keep solving.
- Updated dependencies [2fa0548]
- Updated dependencies [1a51d8b]
  - @prosopo/types@5.32.3
  - @prosopo/account@2.8.137
  - @prosopo/load-balancer@2.11.38

## 2.23.16
### Patch Changes

- b0d6c75: The checkbox frame includes each event's time in the pointer and mouse messages it posts to the page.

## 2.23.15
### Patch Changes

- b818c48: The widget logo links to prosopo.io/captcha-help/, and the logo and error links carry the site's hostname, site key, language and which one was clicked.
- Updated dependencies [b818c48]
  - @prosopo/widget-skeleton@2.10.6

## 2.23.14
### Patch Changes

- Updated dependencies [da603f4]
  - @prosopo/types@5.32.2
  - @prosopo/account@2.8.136
  - @prosopo/load-balancer@2.11.37

## 2.23.13
### Patch Changes

- Updated dependencies [a06ca60]
  - @prosopo/types@5.32.1
  - @prosopo/account@2.8.135
  - @prosopo/load-balancer@2.11.36

## 2.23.12
### Patch Changes

- aa3afc2: The framed checkbox forwards its mouse, press and touch input to the host page. Input that arrives before the detector is listening, such as a tap the moment the page loads, is kept in the page's early behaviour capture so it is not lost when the frame is redrawn.

## 2.23.11
### Patch Changes

- Updated dependencies [55da81f]
  - @prosopo/types@5.32.0
  - @prosopo/account@2.8.134
  - @prosopo/load-balancer@2.11.35

## 2.23.10
### Patch Changes

- 43aa3df: The checkbox reports where and how it was activated instead of passing on the raw event.
- 43aa3df: Optionally draw the widget checkbox in a frame served beside the bundle (build flag PROSOPO_FRAMED_CHECKBOX).
- Updated dependencies [1f29d99]
- Updated dependencies [adabe50]
  - @prosopo/types@5.31.0
  - @prosopo/account@2.8.133
  - @prosopo/load-balancer@2.11.34

## 2.23.9
### Patch Changes

- Updated dependencies [a7a60f4]
- Updated dependencies [b877bd4]
  - @prosopo/types@5.30.0
  - @prosopo/account@2.8.132
  - @prosopo/load-balancer@2.11.33

## 2.23.8
### Patch Changes

- Updated dependencies [93620d4]
  - @prosopo/types@5.29.1
  - @prosopo/account@2.8.131
  - @prosopo/load-balancer@2.11.32

## 2.23.7
### Patch Changes

- 41af027: In float placement, the challenge panel no longer opens with its top cut off. It still opens above the widget when there is room. When there is not, because the widget is near the top of the screen, it now opens below the widget. If it fits on neither side, it starts at the top of the screen. Before, it always opened above, so a widget near the top of a fixed dialog or a page that cannot scroll hid the panel's instructions with no way to reach them.
- Updated dependencies [88aa878]
- Updated dependencies [89c3078]
- Updated dependencies [206235c]
- Updated dependencies [5345619]
- Updated dependencies [2e606df]
- Updated dependencies [f7e7ea0]
- Updated dependencies [8c68a26]
- Updated dependencies [c677fb6]
- Updated dependencies [818c669]
  - @prosopo/types@5.29.0
  - @prosopo/util@3.7.1
  - @prosopo/load-balancer@2.11.31
  - @prosopo/account@2.8.130
  - @prosopo/locale@3.14.4
  - @prosopo/widget-skeleton@2.10.5

## 2.23.6
### Patch Changes

- Updated dependencies [624db1a]
  - @prosopo/types@5.28.2
  - @prosopo/account@2.8.129
  - @prosopo/load-balancer@2.11.30

## 2.23.5
### Patch Changes

- Updated dependencies [b2e3f27]
  - @prosopo/types@5.28.1
  - @prosopo/account@2.8.128
  - @prosopo/load-balancer@2.11.29

## 2.23.4
### Patch Changes

- Updated dependencies [2732f63]
- Updated dependencies [fc89f02]
  - @prosopo/util@3.7.0
  - @prosopo/types@5.28.0
  - @prosopo/account@2.8.127
  - @prosopo/load-balancer@2.11.28
  - @prosopo/locale@3.14.3

## 2.23.3
### Patch Changes

- Updated dependencies [e1cb7f4]
- Updated dependencies [7caad4c]
- Updated dependencies [6b96e77]
- Updated dependencies [a191c21]
  - @prosopo/types@5.27.0
  - @prosopo/util@3.6.1
  - @prosopo/account@2.8.126
  - @prosopo/load-balancer@2.11.27
  - @prosopo/locale@3.14.2
  - @prosopo/widget-skeleton@2.10.5

## 2.23.2
### Patch Changes

- 1ba238e: Add `joinUrl` and `stripTrailingSlashes` to `@prosopo/util` and use them instead of each package's own slash handling, so a base URL ending in `/` no longer produces a `//` path.
- Updated dependencies [d9520ea]
- Updated dependencies [1ba238e]
  - @prosopo/types@5.26.0
  - @prosopo/util@3.6.0
  - @prosopo/load-balancer@2.11.26
  - @prosopo/account@2.8.125
  - @prosopo/locale@3.14.1

## 2.23.1
### Patch Changes

- Updated dependencies [b80b627]
- Updated dependencies [007f43c]
  - @prosopo/types@5.25.0
  - @prosopo/account@2.8.124
  - @prosopo/load-balancer@2.11.25

## 2.23.0
### Minor Changes

- ec4ed10: A site's error-callback now gets an Error that also has `code` and `errorId`, so sites can branch on the code and log the id. `message` still works as before.

### Patch Changes

- 7c58be4: Finish the puzzle refresh and switch-to-image work.
  
  - A user who switched their puzzle to an image now keeps the image when they refresh it. Before, a plain refresh handed the puzzle straight back.
  - That image now has a puzzle-piece button to go back to the puzzle. It is only offered on an image the user chose themselves, and only while going back would not run into the three-refresh limit. Going back only drops the user's choice: if routing would serve an image anyway, they still get the image.
  - A refresh only extends a chain started by the same user, IP and site, so nobody can borrow someone else's refresh count or switch.
  - Sites pinned to puzzle now record refreshes too. The three-refresh switch to image applies to them only when the superadmin puzzle-to-image switch is on, since they chose puzzle on purpose.
  - Routing machines now receive `input.refresh` (`count` and `afterMs`) on a refresh, so rules can act on how often and how fast a user refreshes.
  - New widget string `WIDGET.SWITCH_TO_PUZZLE`, translated into every locale. The puzzle's switch button is now a shared `mountChallengeSwitchButton` with an image or puzzle icon.
- Updated dependencies [91ef450]
- Updated dependencies [7c58be4]
- Updated dependencies [cdea91f]
- Updated dependencies [f679760]
- Updated dependencies [cf9a1bb]
- Updated dependencies [cdea91f]
- Updated dependencies [ec4ed10]
  - @prosopo/types@5.24.0
  - @prosopo/locale@3.14.0
  - @prosopo/util@3.5.0
  - @prosopo/account@2.8.123
  - @prosopo/load-balancer@2.11.24

## 2.22.5
### Patch Changes

- Updated dependencies [bea67d6]
  - @prosopo/types@5.23.1
  - @prosopo/account@2.8.122
  - @prosopo/load-balancer@2.11.23

## 2.22.4
### Patch Changes

- 186debd: Record what the visitor does on the page from the moment the procaptcha script loads, and add it to the behavioural data sent with each solve.
  
  The detector's trackers only start once a widget renders. On sites that render it late, everything before that was missing. A checkout that mounts the widget when Buy is pressed, for example, loses the visitor's scroll down the page and the tap on Buy. A quick tap on the checkbox before detection finished was lost too. Those visitors were then judged on one or two stray events, or none at all, and sent to an image or puzzle challenge. The script now records mouse, touch, press and scroll events until detection finishes, then puts them in front of the detector's own data, dropping any event both recorded.

## 2.22.3
### Patch Changes

- Updated dependencies [ae0fc8d]
- Updated dependencies [77fdb57]
  - @prosopo/types@5.23.0
  - @prosopo/account@2.8.121
  - @prosopo/load-balancer@2.11.22

## 2.22.2
### Patch Changes

- Updated dependencies [8bf0957]
  - @prosopo/types@5.22.0
  - @prosopo/account@2.8.120
  - @prosopo/load-balancer@2.11.21

## 2.22.1
### Patch Changes

- Updated dependencies [b18a733]
- Updated dependencies [fb7e3ec]
- Updated dependencies [25a151e]
  - @prosopo/types@5.21.0
  - @prosopo/account@2.8.119
  - @prosopo/load-balancer@2.11.20

## 2.22.0
### Minor Changes

- f53d027: A self-hosted widget (one built with `PROSOPO_PROVIDER_LIST`) now sends Prosopo a usage beacon on about one render in a thousand: a single `GET https://beacon.prosopo.io/v1/b.gif` carrying the page hostname, site key, bundle version and sample rate, with no referrer, cookies or visitor data. It lets us count self-hosted installs and the versions they run, so we can tell self-hosters about new releases and critical fixes. Hosted widgets never send it.
  
  Build the bundle with `PROSOPO_USAGE_BEACON=false` to turn it off. The generated self-hosted `.env` now includes the setting, and `SELF_HOSTING.md` documents exactly what is sent.

### Patch Changes

- Updated dependencies [23ef59a]
- Updated dependencies [b52263f]
  - @prosopo/types@5.20.2
  - @prosopo/account@2.8.118
  - @prosopo/load-balancer@2.11.19
  - @prosopo/locale@3.13.2
  - @prosopo/util@3.4.0
  - @prosopo/widget-skeleton@2.10.5

## 2.21.11
### Patch Changes

- 6fa6155: The widget's error state no longer overflows. The message shows as plain text and the error code goes on a smaller line underneath, linking to the FAQ. It used to be one underlined link with the code inline, and the code ran past the widget's edge.
- f019ec4: The widget now tells the provider which platform embedded it, in an `x-prosopo-integration` header. It reports `mc4wp` for Mailchimp for WordPress and `procaptcha-wordpress` for the Procaptcha WordPress plugin, recognised from the markup each one renders the widget into, so existing installs report without an update. Other sites can name themselves with the `integration` render option or a `data-integration` attribute.
- Updated dependencies [f019ec4]
  - @prosopo/types@5.20.1
  - @prosopo/account@2.8.117
  - @prosopo/load-balancer@2.11.18

## 2.21.10
### Patch Changes

- 1966fc1: Bump the npm-minor-and-patch group across 1 directory with 15 updates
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
  - @prosopo/account@2.8.116
  - @prosopo/load-balancer@2.11.17
  - @prosopo/locale@3.13.2
  - @prosopo/types@5.20.0
  - @prosopo/util@3.4.0
  - @prosopo/widget-skeleton@2.10.5

## 2.21.9
### Patch Changes

- 2086040: Each kind of build now writes to its own folder under dist: dist/esm (vite ESM), dist/cjs (vite CommonJS), dist/types (declarations), dist/tsc (plain tsc), dist/bundle and dist/bundle-webpack (bundles) and dist/native (the Rust addons). Turbo caches each folder separately, so building one variant no longer overwrites or invalidates another. Package exports point at the new folders; anything importing a file from dist by path has to add the variant folder.
  
  The Rust addons are no longer committed. They are built into dist/native, in debug for development and tests and fully optimised when NODE_ENV=production, so building them now needs a Rust toolchain.
  
  Code that found the repo root or its certificates by climbing a fixed number of folders up from its own file now starts from its package's folder instead (new `packageDir` in @prosopo/util/node). The fixed count stopped working once the build output moved one folder deeper.
- Updated dependencies [2086040]
- Updated dependencies [915f30b]
  - @prosopo/account@2.8.115
  - @prosopo/load-balancer@2.11.16
  - @prosopo/types@5.19.0
  - @prosopo/widget-skeleton@2.10.4

## 2.21.8
### Patch Changes

- 96dbf9a: The widget's controls were smaller than a fingertip. Tapping the empty space around the "I am human" box now ticks it, so the area that responds is the full 58px row instead of the 28px box. The challenge's Cancel/Next buttons are now at least 44px tall (were 40px) and the reload button is 44px (was 40px).
- Updated dependencies [159766a]
  - @prosopo/types@5.18.0
  - @prosopo/account@2.8.114
  - @prosopo/load-balancer@2.11.15

## 2.21.7
### Patch Changes

  - @prosopo/types@5.17.1
  - @prosopo/account@2.8.113
  - @prosopo/load-balancer@2.11.14

## 2.21.6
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
  - @prosopo/account@2.8.112
  - @prosopo/load-balancer@2.11.13
  - @prosopo/types@5.17.0

## 2.21.5
### Patch Changes

- Updated dependencies [a5c953d]
  - @prosopo/widget-skeleton@2.10.2
  - @prosopo/types@5.16.3
  - @prosopo/account@2.8.111
  - @prosopo/load-balancer@2.11.12

## 2.21.4
### Patch Changes

- Updated dependencies [03df637]
  - @prosopo/types@5.16.2
  - @prosopo/account@2.8.110
  - @prosopo/load-balancer@2.11.11

## 2.21.3
### Patch Changes

  - @prosopo/types@5.16.1
  - @prosopo/account@2.8.109
  - @prosopo/load-balancer@2.11.10

## 2.21.2
### Patch Changes

- Updated dependencies [f8eddf7]
  - @prosopo/types@5.16.0
  - @prosopo/account@2.8.108
  - @prosopo/load-balancer@2.11.9

## 2.21.1
### Patch Changes

- Updated dependencies [1f36456]
- Updated dependencies [0e02b4b]
  - @prosopo/account@2.8.107
  - @prosopo/types@5.15.1
  - @prosopo/load-balancer@2.11.8
  - @prosopo/widget-skeleton@2.10.1

## 2.21.0
### Minor Changes

- 4570692: Let a user swap the puzzle captcha for an image challenge, on sites where Prosopo has switched it on.
  
  Sites get a new staff-only setting, `widgetFeatureFlags.puzzleImageSwitch`. It is off by default and has no stored default. When it is on and the site allows image challenges, the puzzle response says `imageSwitchAvailable: true`. The puzzle then shows a small grid icon next to its title, with a "Switch to an image challenge" tooltip on hover or keyboard focus. After two wrong answers or refreshes in a row, the icon fills with the primary colour and its tooltip shows without a hover, because a touch screen has no hover. The tooltip goes away once the user starts moving the piece.
  
  Pressing it re-mints the session the same way refresh does, with `switchToImage: true`. The provider only honours that when the request is a refresh of a puzzle session on the same site and the switch is on. The new session is then an image challenge with reason `PUZZLE_USER_SWITCH`. Like the refresh limit, it only ever moves from puzzle to image, so a client that fakes the request can only make its own challenge harder.
  
  Also fixes a wrong puzzle answer restarting the whole widget. The user was sent back to the checkbox instead of getting a new puzzle with "Not quite — try again", and a wasted `/frictionless` request went out. The puzzle now retries in place.

### Patch Changes

- Updated dependencies [4570692]
  - @prosopo/types@5.15.0
  - @prosopo/account@2.8.106
  - @prosopo/load-balancer@2.11.7

## 2.20.0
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
  - @prosopo/account@2.8.105
  - @prosopo/load-balancer@2.11.6

## 2.19.0
### Minor Changes

- dcb691b: Add a refresh control to the puzzle captcha.
  
  A user who can't solve the puzzle they were given can now ask for a different one, from a button in the puzzle's header. The replacement comes through a new frictionless session, like a wrong answer already does.
  
  The widget tells the provider which session was refreshed (`refreshOf`). The provider then records `refreshOf`, `refreshCount` and `refreshedAfterMs` on the new session, so refresh behaviour can be scored later. After three refreshes in a row it serves an image challenge instead, with reason `PUZZLE_REFRESH_LIMIT`. It only does this if the site has image enabled. The switch only goes from puzzle to image, so a client that lies about its refreshes can only make its own challenge harder. A client that leaves the field out gets a normal session, the same as reloading the page.
  
  The image widget's reload button now reports itself as a refresh too. That way a user who was moved onto image isn't sent back to the puzzle by their next reload.

### Patch Changes

- 2e69b83: The image challenge now grows to fit the screen it is on. Before, the popup sat at a fixed 322px whatever the device, because the box holding it shrank to wrap its contents and the panel inside could only reach the grid's 300px minimum. That left every image tile at 94.7px — on a phone with 344px of room going spare, and on a 1280px desktop where the panel is allowed to be 500px wide.
  
  Tiles now scale with the viewport: 102px on a Galaxy S22, 119px on an S22 Ultra, 107px on an iPhone SE, 154px on desktop. A screen narrower than the 300px minimum (a folding phone's cover display, say) still scrolls sideways exactly as before, and the floating placement is untouched.
  
  Measured in Chromium at each device's viewport and pixel ratio; the 3x3 grid still lays out as three rows on all of them.
- Updated dependencies [1c13037]
- Updated dependencies [f961dab]
- Updated dependencies [7d57d2a]
- Updated dependencies [dcb691b]
- Updated dependencies [80b7780]
- Updated dependencies [dd4c27c]
  - @prosopo/types@5.13.0
  - @prosopo/account@2.8.104
  - @prosopo/load-balancer@2.11.5
  - @prosopo/widget-skeleton@2.10.1

## 2.18.2
### Patch Changes

- 4ea2ca9: Challenge popups now use the same text direction as the widget that opened them, so an Arabic or Hebrew widget gets a right-to-left popup. When a later widget on the page changes the shared language, earlier widgets now update their direction too instead of keeping the old one.
- 2145922: A wrong image answer no longer just closes the popup. The widget now says "Not quite — try again" beside the checkbox (the same translated line the puzzle uses), and the checkbox stays clickable so the user can have another go. This happens even when the site supplies its own failed callback, and it survives the frictionless widget restarting itself after the failure. The notice clears as soon as the user starts again.
- 4461043: Widget accessibility fixes.
  
  - Screen readers now announce the checkbox's error message, through a polite live region that exists from the moment the widget mounts.
  - The authenticated ("Verified agent" / "Trusted request") badge now follows `theme: "dark"` and the widget's language.
  - The badge no longer carries a fixed `aria-label`, which hid its visible text and said "Verified agent" even for a trusted request.
- 92edebd: The widget's loading spinner and the reload icon no longer announce hard-coded English. The spinner is a progress indicator labelled from the new `WIDGET.LOADING` string (in all 32 languages) once translations are loaded, and the reload icon's tooltip uses the same translated label as the button.
- 7b65240: If a challenge is left open until its time limit runs out, the widget used to close the challenge and untick itself without saying why. It now shows a "captcha solution has expired" message under the widget, in the widget's language, the same way a failed challenge does. The message is removed when the next challenge is solved. Sites that pass a `chalexpired-callback` are unaffected.
- b38d55f: A failed challenge no longer opens a blocking, English-only `alert()`. By default the widget now shows the failure message under itself, in the widget's language and with `role="alert"` so screen readers announce it. For an invisible-mode button the message goes beside the button, so the button's label is left alone. The message is removed when the next challenge is solved. Sites that pass a `failed-callback` are unaffected.
- b75e9b7: Fix the error FAQ link and translate two widget strings.
  
  - The error FAQ link no longer ends in `//` when `PROSOPO_DOCS_URL` is set, and a trailing slash on that variable no longer breaks it.
  - The "Cannot load CAPTCHA" fallback message now shows in the widget's language.
  - The image challenge's reload button now has a translated accessible name instead of always being "Reload".
  - Adds `WIDGET.CANNOT_LOAD` and `WIDGET.RELOAD` to every locale.
- Updated dependencies [ede4352]
- Updated dependencies [2145922]
- Updated dependencies [70fcefd]
- Updated dependencies [92edebd]
- Updated dependencies [6d5b7f5]
  - @prosopo/types@5.12.0
  - @prosopo/load-balancer@2.11.4
  - @prosopo/widget-skeleton@2.10.1
  - @prosopo/account@2.8.103

## 2.18.1
### Patch Changes

- Updated dependencies [254bc05]
  - @prosopo/types@5.11.1
  - @prosopo/account@2.8.102
  - @prosopo/load-balancer@2.11.3

## 2.18.0
### Minor Changes

- b77c5f4: The image captcha widget now tells the provider whether each tile, and the checkbox, was picked with a mouse or finger or with the keyboard. Keyboard presses have no screen position, so they all arrive as (0, 0). The provider used to see those repeats as a script clicking the same pixel and reject people who solve with the keyboard. It now looks for repeated positions among pointer selections only. It rejects a keyboard selection that claims a position. Requests from older widgets, which send no input method, are checked as strictly as before. The input method is stored on the commitment next to the coordinates.

### Patch Changes

- caabd39: On a page with more than one captcha (a login form and a sign-up form, say), solving, expiring, resetting or erroring one widget no longer deletes the token another widget already put into its own form. Each widget now only clears the `procaptcha-response` field in its own form, so submitting the first form after completing the second no longer fails verification.
- Updated dependencies [59b7e87]
- Updated dependencies [e5aefc6]
- Updated dependencies [5375d10]
- Updated dependencies [0c8678e]
- Updated dependencies [b77c5f4]
- Updated dependencies [dab0338]
  - @prosopo/types@5.11.0
  - @prosopo/load-balancer@2.11.2
  - @prosopo/account@2.8.101

## 2.17.3
### Patch Changes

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
  - @prosopo/account@2.8.100
  - @prosopo/load-balancer@2.11.1

## 2.17.2
### Patch Changes

- Updated dependencies [4c9b84b]
- Updated dependencies [f13bea8]
  - @prosopo/types@5.10.1
  - @prosopo/load-balancer@2.11.0
  - @prosopo/account@2.8.99

## 2.17.1
### Patch Changes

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
- 4cc28db: Fix the image challenge laying out two columns instead of three on a phone, which pushed the last images below the screen where they could not be reached.
  
  On a Samsung A52s the image grid is 345.578px wide. Each tile asked for `calc(33.333% - 5.33px)` at an 8px gap, so three tiles and the two gaps between them came to 345.584px — **six thousandths of a pixel too wide**. That is enough for the browser to wrap, so the challenge drew two columns and five rows rather than three and three. The panel went from about 370px tall to about 1080px, and three of the nine images ended up below a 718px viewport.
  
  The tile width is now written as `calc((100% - 16px) / 3)`, leaving both the subtraction and the division to the browser. There is nothing left to round, so three tiles and their gaps come to exactly the width of the row at every gap the grid draws.
  
  This arrived with the dialog randomisation, which replaced a fixed `calc(33.333% - 10px)` with a width derived from the randomised gap. The old value subtracted a whole gap per tile where only two thirds was needed, so it happened to leave about 10px of slack and always fitted. Deriving the width exactly removed the slack, and the rounding then tipped it over. Which gaps break depends on the arithmetic — 8, 11 and 14 round down and overflow, the rest do not — so it looked intermittent.
  
  The panel that holds the images is also `touch-action: pan-y` rather than `touch-action: none` now. It is an `overflow-y: auto` box, so on a phone it is the thing a finger has to drag when the images do not fit, and `none` told the browser not to pan it at all — which is what turned "some images are off-screen" into "some images cannot be reached". Stopping the page behind from scrolling is `overscroll-behavior`'s job and it still does it. That one is older than the randomisation; it came in with the React to vanilla rewrite, and the React component before it had the same thing.
  
  Covered by a test that works out where three tiles and two gaps land for every gap the challenge draws, against a set of panel widths including the A52s' 345.578px. It fails on the old expression with exactly the numbers measured on the device.
- d3b3286: Stop the widget failing to render when it loads before the page's callbacks are defined.
  
  A site names its callbacks by string, either as `data-callback="onCaptchaVerified"` or in the render options. The widget looked those names up on `window` the moment it mounted, and threw if one was not there yet — which took the whole widget down, so the visitor got no captcha at all.
  
  Whether that happened was a race. The documented way to embed the widget is `<script ... async defer>`, and `async` means the bundle runs as soon as it has arrived, which can be before the rest of the page has executed. A page that defines its callback in a module script — as every one of our own demo pages does — is therefore relying on the network to lose that race. It usually does. When it does not, the widget dies, and nothing about the error points at load order.
  
  The name is now looked up when the callback actually fires. By then the page has long since finished loading, so the race is gone. A name that is never defined anywhere still throws the same error, just at the point where it would have been called: the site's own handler breaks instead of the captcha.
  
  This is also what was making the end-to-end suite fail intermittently — the failing spec moved around between runs, because which one lost the race depended on how the bundle happened to be chunked.
- Updated dependencies [3d45c37]
  - @prosopo/widget-skeleton@2.10.0

## 2.17.0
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
- 5e5fb9e: Give the image challenge dialog different class names, a different DOM shape, different element types for its controls and slightly different spacing on every page load, so a solver script cannot hardcode a way to find or click anything inside it.
  
  This is the same treatment the checkbox got. Until now the dialog was identical for every user, forever: the panel was always `.prosopo-modalInner` inside `.prosopo-modalOuter` inside `.prosopo-challenge-content`, every tile and every action was a `<button>`, the grid gap was always 10px, and the whole thing sat at the same offsets. The end-to-end suite was itself finding the images by climbing four parents and stepping sideways from the instruction line — which is the clearest possible evidence that the markup was a reliable handle.
  
  Four things now change, all drawn fresh each time a challenge mounts:
  
  - **The names.** Every class the dialog renders — the two modal layers, the challenge surface and its panel, the reload control — is an 8-character token drawn at mount. Selectors scraped from one page load are dead on the next. The challenge surface is shared with the puzzle, so the puzzle gets this too. Nothing in the widget's own CSS referenced these names, but a site that had written its own rules against `.prosopo-modalOuter`, `.prosopo-modalInner`, `.prosopo-challenge-content` or `.reload-button` will find they no longer match. `image-captcha` on the widget root stays fixed, as `prosopo-checkbox` did, because that one sits in the embedding page's light DOM.
  - **The shape.** The panel, the header, the grid, the action row, each action and each tile sit inside a random number of randomly named `div` or `span` wrappers. The wrappers are `display: contents`, so they generate no boxes and cannot move anything: depth varies, layout does not. Only elements with no accessible role are used, so nothing new is announced to a screen reader.
  - **The element each control is made of.** Every tile and every action is now randomly either a real `<button>` or a `<div role="button" tabindex="0">`, so `button` no longer finds them all. The generic variant is given by hand what the button gave for free: it is in the tab order, it activates on Enter and on Space, Space does not scroll the dialog, and it carries the same `aria-pressed` state. The surface's focus trap already matched `[tabindex]:not([tabindex="-1"])`, so both variants are trapped and tabbable alike.
  - **The spacing.** The grid gap, the grid's and the header's padding, the action row's padding and the panel's own margins are each nudged a few pixels, so tile centres are not where they were last time. Each of these changes the panel's size rather than moving the panel, so the surface still centres it and a panel taller than the viewport still scrolls to its own edges. The tile and action widths are now derived from the gap they were drawn with — three columns fit only if each cell gives up two thirds of a gap, and the old hardcoded basis would have wrapped the row at the wide end of the range.
  
  Three related fixes come with it:
  
  - The tick badge on a selected tile was shipping `data-testid="CheckIcon"` to production, plus an `aria-label` on an `aria-hidden` element that nothing could ever read and a stray `color="#fff"` attribute. All three are gone.
  - The reload button acted on any click, including one a script dispatched. It now takes the same trusted-event gate every other control in the widget has.
  - The end-to-end suite no longer depends on the markup at all. It uses `data-cy` hooks — the instruction line, the challenge panel, the round, the reload control — that are withheld from production builds, exactly as the checkbox withholds `captcha-checkbox`.
  
  Note what this does not do. The dialog still says it is a dialog, the tiles still expose the button role and their pressed state, and the images still carry alt text. A script that looks for what these things mean rather than what they are called will still find them. That is the price of the challenge being usable with a screen reader, and it is the right price; the point here is to kill the cheap selector, not to claim the dialog is unfindable.

### Patch Changes

- 94929c3: Make the checkbox's label part of the target, so pressing the words activates it.
  
  Only the 28px box itself responded to a press. The 15px of space around it is margin, which belongs to no element, and the "I am human" text beside it was a plain `<label>` with nothing tying it to the control — so a press that landed anywhere but the box was silently dropped. On a phone that is most presses, and it reads as the widget ignoring the first tap and working on the second.
  
  The label now names the input, which is what makes the words activate it. The association is refreshed whenever the input's id is regenerated.
- Updated dependencies [a9141c3]
- Updated dependencies [e180281]
  - @prosopo/types@5.10.0
  - @prosopo/load-balancer@2.10.50
  - @prosopo/widget-skeleton@2.9.0
  - @prosopo/account@2.8.98

## 2.16.0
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

  - @prosopo/types@5.9.2
  - @prosopo/account@2.8.97
  - @prosopo/load-balancer@2.10.49

## 2.15.1
### Patch Changes

- Updated dependencies [a22069d]
  - @prosopo/types@5.9.1
  - @prosopo/account@2.8.96
  - @prosopo/load-balancer@2.10.48

## 2.15.0
### Minor Changes

- 0f23010: Correlate captcha sessions with Prosopo Protect sessions on sites that run both.
  
  Protect's challenge page already renders the widget with `data-sessionid=<its session id>`, so captchas served from the interstitial can be matched back to the Protect session. A widget the site embeds itself — on its own pages — had no way to know that id, so those sessions could not be matched to anything.
  
  The widget now falls back to reading Protect's session id from the page (`window.prosopo_protect.jti`, or the `prosopo_session` cookie Protect sets on the site's domain) when the site has not supplied a session id of its own. A session id the site does supply always wins, so nothing changes for sites that use the field themselves, and sites without Protect are unaffected. Only the id is read — the session token that shares the cookie never leaves the page.
  
  Two gaps in the existing field are closed alongside it: the widget now sends the session id when it first asks for a captcha rather than only when submitting a solution, and the provider records it on the session at that point. Previously a session that was allowed without a challenge, or abandoned before the user solved one, carried no session id at all. An escalated session now inherits the id from the session it escalated from.

### Patch Changes

- Updated dependencies [a606f54]
- Updated dependencies [0f23010]
  - @prosopo/types@5.9.0
  - @prosopo/account@2.8.95
  - @prosopo/load-balancer@2.10.47

## 2.14.2
### Patch Changes

- Updated dependencies [be25974]
  - @prosopo/types@5.8.5
  - @prosopo/account@2.8.94
  - @prosopo/load-balancer@2.10.46

## 2.14.1
### Patch Changes

- f4e4a83: chore(deps): roll up the open dependabot bumps (react 19.3, mongoose 9.10, @polkadot/util 14, redis 6, cron-parser 5, react-i18next 17 with i18next 26, @scure/base 2, cypress 16, rollup/babel plugin majors, vitest 4.1.11, angular 20.3.28, js-yaml)
- 0be8838: Look up user callbacks on `window` without `any`, so each callback is type-checked against the arguments it is actually called with. Only a leading `window.` is now stripped from a callback name. The `error-callback` render option type now accepts the `Error` it is called with.
- Updated dependencies [f4e4a83]
- Updated dependencies [c386199]
- Updated dependencies [d4e9425]
- Updated dependencies [0be8838]
  - @prosopo/account@2.8.93
  - @prosopo/types@5.8.4
  - @prosopo/load-balancer@2.10.45

## 2.14.0
### Minor Changes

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

### Patch Changes

- 028a158: Stop the widget taking focus off the form the user is filling in.
  
  While the widget checks a user, its checkbox is replaced by a spinner, and the
  box takes focus back when the check finishes so a keyboard user is not left
  stranded at the top of the page. It did that unconditionally, so if the user
  spent the wait typing into the page's own form, the box grabbed focus off
  whatever field they were in — and the keystroke that arrived with it went
  nowhere. It now only claims focus back when nothing else holds it, which is
  where removing the spinner leaves it.
  
  This is what made the `puzzle` cypress spec flaky: it fills the signup form as
  soon as the puzzle is solved, and lost the race with the widget often enough to
  fail CI.
  
  Covered by a new unit test in `procaptcha-react` that focuses an element outside
  the widget mid-check and asserts focus is still there afterwards.
- Updated dependencies [028a158]
- Updated dependencies [3958046]
- Updated dependencies [028a158]
  - @prosopo/types@5.8.3
  - @prosopo/account@2.8.92
  - @prosopo/load-balancer@2.10.44

## 2.13.3
### Patch Changes

- 124784f: Stop the image captcha losing its instruction line and top row of images on mobile.
  
  On iOS the challenge panel was being shifted up by 100% of its own height, so
  anything taller than half the screen ran off the top with no way to scroll back
  to it. Users saw nine images and a Next button but no "Select all containing
  ..." prompt, which made the challenge unsolvable.
  
  The lift was compensating for the layer underneath it being sized with
  `100vh` — on iOS Safari that is the height the page would have if the browser
  toolbars retracted, so the centring box was taller than the visible area and
  pushed the panel down under the bottom bar. Sizing that box with `100dvh`
  instead centres correctly on its own, so the lift is gone. The panel is now
  centred as a flex item and capped at the viewport height, scrolling when it
  does not fit rather than overflowing off both edges.
- Updated dependencies [0d479f9]
- Updated dependencies [477b4e7]
- Updated dependencies [e4d6f06]
  - @prosopo/load-balancer@2.10.43
  - @prosopo/types@5.8.2
  - @prosopo/account@2.8.91

## 2.13.2
### Patch Changes

- Updated dependencies [0c1f301]
- Updated dependencies [32d286d]
  - @prosopo/types@5.8.1
  - @prosopo/account@2.8.90
  - @prosopo/load-balancer@2.10.42

## 2.13.1
### Patch Changes

- Updated dependencies [929d99b]
- Updated dependencies [934fa5d]
- Updated dependencies [27f525e]
- Updated dependencies [af267c2]
  - @prosopo/types@5.8.0
  - @prosopo/account@2.8.89
  - @prosopo/load-balancer@2.10.41

## 2.13.0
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
  - @prosopo/account@2.8.88
  - @prosopo/load-balancer@2.10.40

## 2.12.6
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
  - @prosopo/account@2.8.87
  - @prosopo/load-balancer@2.10.39
  - @prosopo/types@5.6.0
  - @prosopo/widget-skeleton@2.8.7

## 2.12.5
### Patch Changes

- Updated dependencies [a62b994]
- Updated dependencies [a447afa]
  - @prosopo/types@5.5.3
  - @prosopo/account@2.8.86
  - @prosopo/load-balancer@2.10.38

## 2.12.4
### Patch Changes

- Updated dependencies [458cf17]
  - @prosopo/types@5.5.2
  - @prosopo/account@2.8.85
  - @prosopo/load-balancer@2.10.37

## 2.12.3
### Patch Changes

- Updated dependencies [0a88895]
  - @prosopo/types@5.5.1
  - @prosopo/account@2.8.84
  - @prosopo/load-balancer@2.10.36

## 2.12.2
### Patch Changes

- Updated dependencies [d7a0a64]
  - @prosopo/load-balancer@2.10.35

## 2.12.1
### Patch Changes

- Updated dependencies [eb34de6]
  - @prosopo/types@5.5.0
  - @prosopo/account@2.8.83
  - @prosopo/load-balancer@2.10.34

## 2.12.0
### Minor Changes

- 4b1cb19: Correlate a site-supplied session id across render and verify.
  
  A site can now hand the widget its own session identifier — Protect's JTI, or any per-user session id it already holds — and have the provider confirm at verify time that the token was earned in that same session. Render it with `data-sessionid="..."` or `renderOptions.sessionId`, resolved the same way `mode` and `language` already are, so implicit, explicit and invisible-button renders all pick it up. Pass the same value as the new trailing `clientSessionId` argument to `ProsopoServer.isVerified`.
  
  The widget attaches it to the solution as `clientMetaData.clientSessionId`. It is persisted on the captcha record (PoW, puzzle and image alike) and mirrored to a new top-level `clientMetaData` key on the session record — an object rather than a flat field, because more render-time metadata is expected to land there. It survives the PoW→image/puzzle escalation handoff, since the escalated widget is mounted with the same config.
  
  At verify, when the value is supplied and the solve does not carry exactly that value — including carrying none at all, which is what a token minted outside the site's session looks like — the token is disapproved with the new `ResultReason.CLIENT_SESSION_MISMATCH` (`API.CLIENT_SESSION_MISMATCH`, translated in all 31 locales), recorded on both the captcha record and the session.
  
  Omitting the id preserves existing behaviour, so this is opt-in and backward compatible. The verify request field is `clientSessionId` rather than `sessionId` because `VerificationResponse.sessionId` already means the provider's own frictionless session; same-named request and response fields meaning different things would be a trap for integrators.

### Patch Changes

- Updated dependencies [4b1cb19]
  - @prosopo/types@5.4.0
  - @prosopo/account@2.8.82
  - @prosopo/load-balancer@2.10.33

## 2.11.35
### Patch Changes

- Updated dependencies [b30ad41]
  - @prosopo/types@5.3.0
  - @prosopo/account@2.8.81
  - @prosopo/load-balancer@2.10.32

## 2.11.34
### Patch Changes

- 68a9b41: chore(deps): bump the npm-minor-and-patch group across 1 directory with 36 updates
- 68a9b41: chore(deps): bump react and @types/react
- Updated dependencies [68a9b41]
- Updated dependencies [ce5a3d7]
  - @prosopo/account@2.8.80
  - @prosopo/types@5.2.6
  - @prosopo/load-balancer@2.10.31

## 2.11.33
### Patch Changes

- Updated dependencies [6411f64]
  - @prosopo/types@5.2.5
  - @prosopo/account@2.8.79
  - @prosopo/load-balancer@2.10.30

## 2.11.32
### Patch Changes

- Updated dependencies [c629c01]
  - @prosopo/types@5.2.4
  - @prosopo/account@2.8.78
  - @prosopo/load-balancer@2.10.29

## 2.11.31
### Patch Changes

- Updated dependencies [7faca4d]
- Updated dependencies [c971ef7]
  - @prosopo/types@5.2.3
  - @prosopo/account@2.8.77
  - @prosopo/load-balancer@2.10.28

## 2.11.30
### Patch Changes

- Updated dependencies [ae475a5]
  - @prosopo/types@5.2.2
  - @prosopo/account@2.8.76
  - @prosopo/load-balancer@2.10.27

## 2.11.29
### Patch Changes

- Updated dependencies [35f640f]
  - @prosopo/types@5.2.1
  - @prosopo/account@2.8.75
  - @prosopo/load-balancer@2.10.26

## 2.11.28
### Patch Changes

- Updated dependencies [234c737]
  - @prosopo/types@5.2.0
  - @prosopo/account@2.8.74
  - @prosopo/load-balancer@2.10.25

## 2.11.27
### Patch Changes

- Updated dependencies [ee5d250]
  - @prosopo/types@5.1.2
  - @prosopo/account@2.8.73
  - @prosopo/load-balancer@2.10.24

## 2.11.26
### Patch Changes

- Updated dependencies [cec44bb]
  - @prosopo/types@5.1.1
  - @prosopo/account@2.8.72
  - @prosopo/load-balancer@2.10.23

## 2.11.25
### Patch Changes

- Updated dependencies [0def557]
  - @prosopo/types@5.1.0
  - @prosopo/account@2.8.71
  - @prosopo/load-balancer@2.10.22

## 2.11.24
### Patch Changes

- cc3ffe3: Checkbox: allow selecting the error-label text (and its inner link) so users
  can copy the `Forbidden: <requestId>` reference for support tickets. The
  label's `user-select: none` is a click-to-toggle hint that only makes sense
  when the checkbox is enabled; on the error branch the checkbox is disabled,
  so overriding to `user-select: text` (with a text cursor) is safe.
- Updated dependencies [216f8cd]
  - @prosopo/types@5.0.4
  - @prosopo/account@2.8.70
  - @prosopo/load-balancer@2.10.21

## 2.11.23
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
- b525956: Refresh the captcha widget appearance with a Material 3 theme across the widget-skeleton, procaptcha-common, procaptcha-react and procaptcha-puzzle packages.
  
  - Split the single tinted surface into M3 surface roles: the widget now sits on a white `surface` (surfaceContainerLowest) and the challenge dialog on `surfaceContainerHigh`.
  - Removed all drop shadows. Separation comes from surface roles and outlines; hover and drag feedback use M3 state layers and outline rings instead.
  - Added shared `typography` (label large / title medium / body medium) and `stateLayer` (8%/10%/10%) tokens, and aligned the shape scale to M3 steps.
  - Buttons: M3 label-large type, 40dp height, spec padding, state-layer hover in place of a brightness filter, and no resting elevation on the filled variant.
  - Added the missing focus indicators (3dp outline, 2dp offset, keyboard-only) to the checkbox, buttons and reload control.
  - Secondary dialog text now uses the `onSurfaceVariant` role rather than reduced opacity.
- Updated dependencies [16dbab0]
- Updated dependencies [b525956]
- Updated dependencies [063e69d]
- Updated dependencies [8a4d6ad]
  - @prosopo/types@5.0.3
  - @prosopo/widget-skeleton@2.8.6
  - @prosopo/account@2.8.69
  - @prosopo/load-balancer@2.10.20

## 2.11.22
### Patch Changes

- Updated dependencies [d6cb841]
  - @prosopo/types@5.0.2
  - @prosopo/account@2.8.68
  - @prosopo/load-balancer@2.10.19

## 2.11.21
### Patch Changes

- Updated dependencies [2aabe73]
- Updated dependencies [bcef918]
  - @prosopo/types@5.0.1
  - @prosopo/account@2.8.67
  - @prosopo/load-balancer@2.10.18

## 2.11.20
### Patch Changes

- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [6f19cde]
- Updated dependencies [2bc8e73]
  - @prosopo/types@5.0.0
  - @prosopo/widget-skeleton@2.8.5
  - @prosopo/account@2.8.66
  - @prosopo/load-balancer@2.10.17

## 2.11.19
### Patch Changes

  - @prosopo/account@2.8.65

## 2.11.18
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
- Updated dependencies [103318c]
- Updated dependencies [270a8d8]
- Updated dependencies [e14fce6]
  - @prosopo/types@4.10.0
  - @prosopo/account@2.8.64
  - @prosopo/load-balancer@2.10.16

## 2.11.17
### Patch Changes

- Updated dependencies [a0cb39e]
  - @prosopo/types@4.9.12
  - @prosopo/account@2.8.63
  - @prosopo/load-balancer@2.10.15

## 2.11.16
### Patch Changes

- Updated dependencies [b9ca0e7]
  - @prosopo/types@4.9.11
  - @prosopo/account@2.8.62
  - @prosopo/load-balancer@2.10.14

## 2.11.15
### Patch Changes

- Updated dependencies [a39c4ec]
  - @prosopo/load-balancer@2.10.13

## 2.11.14
### Patch Changes

- Updated dependencies [0a4f902]
  - @prosopo/types@4.9.10
  - @prosopo/account@2.8.61
  - @prosopo/load-balancer@2.10.12

## 2.11.13
### Patch Changes

  - @prosopo/types@4.9.9
  - @prosopo/account@2.8.60
  - @prosopo/load-balancer@2.10.11

## 2.11.12
### Patch Changes

- Updated dependencies [b0d446f]
  - @prosopo/account@2.8.59

## 2.11.11
### Patch Changes

- Updated dependencies [ced80a4]
  - @prosopo/account@2.8.58

## 2.11.10
### Patch Changes

  - @prosopo/account@2.8.57
  - @prosopo/load-balancer@2.10.10

## 2.11.9
### Patch Changes

- Updated dependencies [85e8857]
  - @prosopo/types@4.9.8
  - @prosopo/account@2.8.56
  - @prosopo/load-balancer@2.10.9

## 2.11.8
### Patch Changes

- Updated dependencies [8bde5df]
  - @prosopo/types@4.9.7
  - @prosopo/account@2.8.55
  - @prosopo/load-balancer@2.10.8

## 2.11.7
### Patch Changes

- b3f351b: fix(procaptcha): random provider re-selection + backoff on error fallback
  
  When a provider errored, the widget retried the same DNS-routed endpoint immediately and in a tight loop. A fleet of widgets whose provider was unhealthy could therefore accidentally DDoS the provider fleet — retrying the same (possibly-down) endpoint as fast as the event loop allowed.
  
  The error-fallback path now:
  
  - **Re-selects a different provider on retry.** The first attempt still hits the DNS-routed endpoint (unchanged happy path, preserves session stickiness). On a retry the widget picks a random provider straight from the provider list (`getRandomProviderFromList`), weighted by provider capacity and excluding the URL that just failed. In development the list holds only the single local provider, so a retry simply re-targets that provider.
  - **Backs off between retries.** `providerRetry` now waits an exponential-backoff-with-full-jitter delay (0.5s → 1s → 2s → 4s …, capped at 10s) before retrying, so a down provider is no longer hammered and a fleet of clients that all errored at once don't reconverge into a thundering herd.
  
  Applies to the image, PoW and puzzle managers and the frictionless detection flow. New shared `ProviderSelectRetryContext` type; `BotDetectionFunction` gains an optional retry-context argument.
- Updated dependencies [b3f351b]
- Updated dependencies [17bc76e]
  - @prosopo/load-balancer@2.10.7
  - @prosopo/types@4.9.6
  - @prosopo/account@2.8.54

## 2.11.6
### Patch Changes

- Updated dependencies [6cb3218]
  - @prosopo/types@4.9.5
  - @prosopo/account@2.8.53
  - @prosopo/load-balancer@2.10.6

## 2.11.5
### Patch Changes

- Updated dependencies [de12b31]
- Updated dependencies [770954b]
  - @prosopo/types@4.9.4
  - @prosopo/account@2.8.52
  - @prosopo/load-balancer@2.10.5

## 2.11.4
### Patch Changes

- Updated dependencies [18d0287]
  - @prosopo/types@4.9.3
  - @prosopo/account@2.8.51
  - @prosopo/load-balancer@2.10.4

## 2.11.3
### Patch Changes

- Updated dependencies [7a434e0]
  - @prosopo/types@4.9.2
  - @prosopo/account@2.8.50
  - @prosopo/load-balancer@2.10.3

## 2.11.2
### Patch Changes

- Updated dependencies [8986976]
- Updated dependencies [970bca2]
  - @prosopo/types@4.9.1
  - @prosopo/account@2.8.49
  - @prosopo/load-balancer@2.10.2

## 2.11.1
### Patch Changes

- Updated dependencies [6ecc576]
- Updated dependencies [619dc9f]
- Updated dependencies [b166037]
- Updated dependencies [1111ff2]
- Updated dependencies [6a7b122]
  - @prosopo/widget-skeleton@2.8.4
  - @prosopo/types@4.9.0
  - @prosopo/load-balancer@2.10.1
  - @prosopo/account@2.8.48

## 2.11.0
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

### Patch Changes

- Updated dependencies [12cd0a6]
- Updated dependencies [12cd0a6]
  - @prosopo/load-balancer@2.10.0
  - @prosopo/types@4.8.0
  - @prosopo/account@2.8.47

## 2.10.28
### Patch Changes

- Updated dependencies [bb98af1]
  - @prosopo/types@4.7.4
  - @prosopo/account@2.8.46
  - @prosopo/load-balancer@2.9.21

## 2.10.27
### Patch Changes

- Updated dependencies [89ab6fc]
- Updated dependencies [0f3750b]
  - @prosopo/types@4.7.3
  - @prosopo/account@2.8.45
  - @prosopo/load-balancer@2.9.20

## 2.10.26
### Patch Changes

- Updated dependencies [edcd450]
- Updated dependencies [5295c4b]
  - @prosopo/types@4.7.2
  - @prosopo/account@2.8.44
  - @prosopo/load-balancer@2.9.19

## 2.10.25
### Patch Changes

- Updated dependencies [46fedf4]
  - @prosopo/types@4.7.1
  - @prosopo/account@2.8.43
  - @prosopo/load-balancer@2.9.18

## 2.10.24
### Patch Changes

- Updated dependencies [3a46191]
- Updated dependencies [dde23e8]
  - @prosopo/types@4.7.0
  - @prosopo/account@2.8.42
  - @prosopo/load-balancer@2.9.17

## 2.10.23
### Patch Changes

- Updated dependencies [4626340]
  - @prosopo/types@4.6.1
  - @prosopo/account@2.8.41
  - @prosopo/load-balancer@2.9.16

## 2.10.22
### Patch Changes

- Updated dependencies [55b1388]
  - @prosopo/types@4.6.0
  - @prosopo/account@2.8.40
  - @prosopo/load-balancer@2.9.15

## 2.10.21
### Patch Changes

- Updated dependencies [9b91e85]
- Updated dependencies [c80a05b]
  - @prosopo/types@4.5.0
  - @prosopo/account@2.8.39
  - @prosopo/load-balancer@2.9.14

## 2.10.20
### Patch Changes

- Updated dependencies [f69724f]
- Updated dependencies [3973078]
  - @prosopo/types@4.4.1
  - @prosopo/account@2.8.38
  - @prosopo/load-balancer@2.9.13

## 2.10.19
### Patch Changes

- Updated dependencies [bc3813d]
- Updated dependencies [4d05e3f]
  - @prosopo/types@4.4.0
  - @prosopo/account@2.8.37
  - @prosopo/load-balancer@2.9.12

## 2.10.18
### Patch Changes

- Updated dependencies [b03dad1]
  - @prosopo/types@4.3.1
  - @prosopo/account@2.8.36
  - @prosopo/load-balancer@2.9.11

## 2.10.17
### Patch Changes

- Updated dependencies [a1d60db]
- Updated dependencies [2392aaf]
  - @prosopo/types@4.3.0
  - @prosopo/account@2.8.35
  - @prosopo/load-balancer@2.9.10

## 2.10.16
### Patch Changes

- d3db08d: feat(widget): bait AI responses with empty input + decoded label, portaled into the dapp's form
  
  Redesigns the honeypot so it can actually catch AI agents instead of being inert:
  
  - Empty input + decoded label: the encoded morse/semaphore question moves from `input.value` to an offscreen `<label>` (base64-decoded at render). Naive form-fillers and humans leave the empty input alone; agents that read the DOM as a prompt write into the empty field, captured as `clientMetaData.hp` on submit.
  - Portaled to light DOM, inside the dapp's `<form>`: widget stays in shadow DOM, but the honeypot portals via `react-dom/createPortal` into the enclosing form (`document.body` fallback). Bots no longer have to traverse `.shadowRoot` to reach it (which was tripping `@prosopo/catcher`'s shadow-DOM guard and wiping the bot's value), and the bait sits where bots actually look — `form.querySelectorAll('input')`.
  - `form="<useId>-d"`: opaque per-instance non-existent form id disassociates the input from native form submission while keeping it DOM-discoverable. Dapp backends don't receive a stray `email_confirm=` field.
  - Shared `<Honeypot />` extracted to `@prosopo/procaptcha-common`.
  - `procaptcha-bundle` Vite config now routes the Honeypot module into a per-build opaque chunk (`c<random8hex>-<hash>.js`) so the URL doesn't identify the component or stay stable across builds for static blocklisting.

## 2.10.15
### Patch Changes

- f7f9ec5: feat(provider,widget): reserved always-pass / always-fail test site keys
  
  Add two fixed, well-known reserved site keys (`ALWAYS_PASS_SITE_KEY` /
  `ALWAYS_FAIL_SITE_KEY`) that force a deterministic captcha verdict for CI/CD and
  integration testing, constant across production, staging and development.
  
  - `@prosopo/types`: shared constants + `getTestSiteKeyMode`, imported by both the
    provider and the widget.
  - `@prosopo/provider`: short-circuits the `submit*` and `verify` endpoints (verify
    runs before the signature check, so no dapp secret is needed), serves an
    invisible PoW session from the frictionless handler, and bypasses domain
    middleware. Works in every environment with no DB record.
  - `@prosopo/procaptcha-common` / `-react` / `-frictionless`: render a prominent
    `TestModeBanner` warning (always pass/fail) plus a console warning so a test key
    can never ship to production unnoticed.
  
  always-pass verifies at both the submit and verify layers; always-fail fails at
  both. Safe in production by design: the override only weakens protection for a
  dapp that deliberately opts in, mirroring reCAPTCHA's public test keys.
- Updated dependencies [6c26669]
- Updated dependencies [f7f9ec5]
  - @prosopo/types@4.2.1
  - @prosopo/account@2.8.34
  - @prosopo/load-balancer@2.9.9

## 2.10.14
### Patch Changes

  - @prosopo/account@2.8.33
  - @prosopo/load-balancer@2.9.8

## 2.10.13
### Patch Changes

- Updated dependencies [20cae63]
- Updated dependencies [4d9923e]
  - @prosopo/types@4.2.0
  - @prosopo/account@2.8.32
  - @prosopo/load-balancer@2.9.7

## 2.10.12
### Patch Changes

- Updated dependencies [d351362]
  - @prosopo/types@4.1.4
  - @prosopo/account@2.8.31
  - @prosopo/load-balancer@2.9.6

## 2.10.11
### Patch Changes

- Updated dependencies [e2711ae]
- Updated dependencies [5786629]
  - @prosopo/types@4.1.3
  - @prosopo/account@2.8.30
  - @prosopo/load-balancer@2.9.5

## 2.10.10
### Patch Changes

- Updated dependencies [566c1f6]
  - @prosopo/widget-skeleton@2.8.3
  - @prosopo/account@2.8.29
  - @prosopo/types@4.1.2
  - @prosopo/load-balancer@2.9.4

## 2.10.9
### Patch Changes

- 53bfd45: Detect when the widget is served over plain HTTP (an insecure browser context)
  and show a clear "Procaptcha requires a secure (HTTPS) connection" message
  instead of failing later with a cryptic `Provider Selection Failed` error.
  Procaptcha depends on secure-context-only browser APIs (e.g. SubtleCrypto), so
  the frictionless widget now short-circuits before the provider-selection retry
  loop when `window.isSecureContext` is false. Adds the `WIDGET.INSECURE_CONTEXT`
  translation key across all locales and an `isSecureBrowserContext` helper.
- Updated dependencies [91958da]
  - @prosopo/types@4.1.1
  - @prosopo/account@2.8.28
  - @prosopo/load-balancer@2.9.3

## 2.10.8
### Patch Changes

- Updated dependencies [6a741ce]
  - @prosopo/types@4.1.0
  - @prosopo/account@2.8.27
  - @prosopo/load-balancer@2.9.2

## 2.10.7
### Patch Changes

- Updated dependencies [642d064]
  - @prosopo/account@2.8.26

## 2.10.6
### Patch Changes

- Updated dependencies [3c0be68]
- Updated dependencies [f9ea09d]
- Updated dependencies [4aae4e6]
- Updated dependencies [d865319]
- Updated dependencies [753304b]
- Updated dependencies [8bb7286]
- Updated dependencies [f9ea09d]
- Updated dependencies [4aae4e6]
- Updated dependencies [5f1ae53]
  - @prosopo/types@4.0.0
  - @prosopo/account@2.8.25
  - @prosopo/load-balancer@2.9.1
  - @prosopo/widget-skeleton@2.8.2

## 2.10.5
### Patch Changes

- Updated dependencies [819ed95]
- Updated dependencies [33a6c57]
  - @prosopo/types@3.16.1
  - @prosopo/load-balancer@2.9.0
  - @prosopo/account@2.8.24

## 2.10.4
### Patch Changes

- Updated dependencies [f6a4402]
- Updated dependencies [99dfb44]
  - @prosopo/types@3.16.0
  - @prosopo/account@2.8.23
  - @prosopo/load-balancer@2.8.40

## 2.10.3
### Patch Changes

- Updated dependencies [3e54c0a]
  - @prosopo/types@3.15.0
  - @prosopo/account@2.8.22
  - @prosopo/load-balancer@2.8.39

## 2.10.2
### Patch Changes

- Updated dependencies [946a8ba]
- Updated dependencies [5614814]
  - @prosopo/types@3.14.1
  - @prosopo/account@2.8.21
  - @prosopo/load-balancer@2.8.38

## 2.10.1
### Patch Changes

- 06970d2: Missed review comments
- dd3e06e: CSS hot fix
- Updated dependencies [06970d2]
- Updated dependencies [fc514dd]
- Updated dependencies [42650db]
- Updated dependencies [dd3e06e]
  - @prosopo/widget-skeleton@2.8.1
  - @prosopo/types@3.14.0
  - @prosopo/account@2.8.20
  - @prosopo/load-balancer@2.8.37

## 2.10.0
### Minor Changes

- 73df23c: Stop widget css from being overriden

### Patch Changes

- 8139819: prosopo namespacing for css
- Updated dependencies [73df23c]
- Updated dependencies [8139819]
  - @prosopo/widget-skeleton@2.8.0
  - @prosopo/account@2.8.19
  - @prosopo/load-balancer@2.8.36

## 2.9.41
### Patch Changes

  - @prosopo/account@2.8.18
  - @prosopo/types@3.13.3
  - @prosopo/load-balancer@2.8.35

## 2.9.40
### Patch Changes

  - @prosopo/account@2.8.17
  - @prosopo/types@3.13.2
  - @prosopo/load-balancer@2.8.34

## 2.9.39
### Patch Changes

- Updated dependencies [20192d2]
  - @prosopo/widget-skeleton@2.7.14
  - @prosopo/account@2.8.16
  - @prosopo/types@3.13.1
  - @prosopo/load-balancer@2.8.33

## 2.9.38
### Patch Changes

- Updated dependencies [e6d9553]
  - @prosopo/types@3.13.0
  - @prosopo/account@2.8.15
  - @prosopo/load-balancer@2.8.32

## 2.9.37
### Patch Changes

- Updated dependencies [730c61e]
- Updated dependencies [d5082a9]
- Updated dependencies [e1ea65f]
- Updated dependencies [c316257]
  - @prosopo/load-balancer@2.8.31
  - @prosopo/account@2.8.14
  - @prosopo/types@3.12.3

## 2.9.36
### Patch Changes

- Updated dependencies [adb89a6]
  - @prosopo/types@3.12.2
  - @prosopo/account@2.8.13
  - @prosopo/load-balancer@2.8.30

## 2.9.35
### Patch Changes

- Updated dependencies [a90eb54]
  - @prosopo/types@3.12.1
  - @prosopo/account@2.8.12
  - @prosopo/load-balancer@2.8.29

## 2.9.34
### Patch Changes

- Updated dependencies [676c5f2]
- Updated dependencies [feaca02]
  - @prosopo/load-balancer@2.8.28
  - @prosopo/types@3.12.0
  - @prosopo/account@2.8.11

## 2.9.33
### Patch Changes

- Updated dependencies [8148587]
  - @prosopo/types@3.11.1
  - @prosopo/account@2.8.10
  - @prosopo/load-balancer@2.8.27

## 2.9.32
### Patch Changes

- Updated dependencies [7f6ffc5]
  - @prosopo/types@3.11.0
  - @prosopo/account@2.8.9
  - @prosopo/load-balancer@2.8.26

## 2.9.31
### Patch Changes

- Updated dependencies [93fa086]
  - @prosopo/types@3.10.2
  - @prosopo/account@2.8.8
  - @prosopo/load-balancer@2.8.25

## 2.9.30
### Patch Changes

- Updated dependencies [cde7550]
  - @prosopo/types@3.10.1
  - @prosopo/account@2.8.7
  - @prosopo/load-balancer@2.8.24

## 2.9.29
### Patch Changes

- Updated dependencies [ad6d622]
  - @prosopo/types@3.10.0
  - @prosopo/account@2.8.6
  - @prosopo/load-balancer@2.8.23

## 2.9.28
### Patch Changes

- Updated dependencies [ff58a70]
  - @prosopo/types@3.9.0
  - @prosopo/account@2.8.5
  - @prosopo/load-balancer@2.8.22

## 2.9.27
### Patch Changes

- Updated dependencies [d2431cd]
  - @prosopo/types@3.8.4
  - @prosopo/account@2.8.4
  - @prosopo/load-balancer@2.8.21

## 2.9.26
### Patch Changes

- Updated dependencies [bd6995b]
  - @prosopo/types@3.8.3
  - @prosopo/account@2.8.3
  - @prosopo/load-balancer@2.8.20

## 2.9.25
### Patch Changes

- Updated dependencies [9633e58]
  - @prosopo/types@3.8.2
  - @prosopo/account@2.8.2
  - @prosopo/load-balancer@2.8.19

## 2.9.24
### Patch Changes

- Updated dependencies [f52a5c1]
  - @prosopo/types@3.8.1
  - @prosopo/account@2.8.1
  - @prosopo/load-balancer@2.8.18

## 2.9.23
### Patch Changes

- f3cf586: fix/widget-parent-detection
- 0a38892: feat/cross-os-testing
- a8faa9a: bump license year
- 3acc333: Release 3.3.0
- Updated dependencies [3acc333]
- Updated dependencies [0a38892]
- Updated dependencies [1ee3d80]
- Updated dependencies [a8faa9a]
- Updated dependencies [6a4d57d]
- Updated dependencies [7543d17]
- Updated dependencies [3acc333]
  - @prosopo/types@3.8.0
  - @prosopo/widget-skeleton@2.7.13
  - @prosopo/load-balancer@2.8.17
  - @prosopo/account@2.8.0

## 2.9.22
### Patch Changes

- Updated dependencies [141e462]
  - @prosopo/types@3.7.2
  - @prosopo/account@2.7.46
  - @prosopo/load-balancer@2.8.16

## 2.9.21
### Patch Changes

- Updated dependencies [345b25b]
  - @prosopo/types@3.7.1
  - @prosopo/account@2.7.45
  - @prosopo/load-balancer@2.8.15

## 2.9.20
### Patch Changes

- Updated dependencies [ce70a2b]
- Updated dependencies [c2b940f]
- Updated dependencies [f6b5094]
  - @prosopo/types@3.7.0
  - @prosopo/account@2.7.44
  - @prosopo/load-balancer@2.8.14

## 2.9.19
### Patch Changes

- 7d5eb3f: bump
- Updated dependencies [7d5eb3f]
  - @prosopo/account@2.7.43
  - @prosopo/load-balancer@2.8.13
  - @prosopo/types@3.6.4
  - @prosopo/widget-skeleton@2.7.12

## 2.9.18
### Patch Changes

- 93d92a7: little bump for publish all
- Updated dependencies [93d92a7]
  - @prosopo/account@2.7.42
  - @prosopo/load-balancer@2.8.12
  - @prosopo/types@3.6.3
  - @prosopo/widget-skeleton@2.7.11

## 2.9.17
### Patch Changes

- 8ee8434: bump node engines to 24 and npm version to 11
- cfee479: make @prosopo/config a dev dep
- Updated dependencies [8ee8434]
- Updated dependencies [cfee479]
  - @prosopo/widget-skeleton@2.7.10
  - @prosopo/load-balancer@2.8.11
  - @prosopo/account@2.7.41
  - @prosopo/types@3.6.2

## 2.9.16
### Patch Changes

- e926831: mega mini bump for all to trigger publish all
- Updated dependencies [e926831]
  - @prosopo/config@3.1.23
  - @prosopo/account@2.7.40
  - @prosopo/load-balancer@2.8.10
  - @prosopo/types@3.6.1
  - @prosopo/widget-skeleton@2.7.9

## 2.9.15
### Patch Changes

- 9128d5e: correcting types
- 9128d5e: adding super fun tests

## 2.9.14
### Patch Changes

- 8ce9205: Change engine requirements
- b6e98b2: Run npm audit
- Updated dependencies [15ae7cf]
- Updated dependencies [bb5f41c]
- Updated dependencies [8ce9205]
- Updated dependencies [df79c03]
- Updated dependencies [b6e98b2]
  - @prosopo/types@3.6.0
  - @prosopo/widget-skeleton@2.7.8
  - @prosopo/load-balancer@2.8.9
  - @prosopo/account@2.7.39
  - @prosopo/config@3.1.22

## 2.9.13
### Patch Changes

- Updated dependencies [8f1773a]
  - @prosopo/types@3.5.11
  - @prosopo/account@2.7.38
  - @prosopo/load-balancer@2.8.8

## 2.9.12
### Patch Changes

- Updated dependencies [cb8ab85]
  - @prosopo/types@3.5.10
  - @prosopo/account@2.7.37
  - @prosopo/load-balancer@2.8.7

## 2.9.11
### Patch Changes

- Updated dependencies [43907e8]
- Updated dependencies [005ce66]
- Updated dependencies [b58046d]
- Updated dependencies [7101036]
  - @prosopo/types@3.5.9
  - @prosopo/load-balancer@2.8.6
  - @prosopo/account@2.7.36

## 2.9.10
### Patch Changes

- Updated dependencies [e5c259d]
  - @prosopo/types@3.5.8
  - @prosopo/account@2.7.35
  - @prosopo/load-balancer@2.8.5

## 2.9.9
### Patch Changes

- Updated dependencies [b8185a4]
  - @prosopo/config@3.1.21
  - @prosopo/account@2.7.34
  - @prosopo/load-balancer@2.8.4
  - @prosopo/types@3.5.7
  - @prosopo/widget-skeleton@2.7.7

## 2.9.8
### Patch Changes

- Updated dependencies [5d11a81]
  - @prosopo/types@3.5.6
  - @prosopo/account@2.7.33
  - @prosopo/load-balancer@2.8.3

## 2.9.7
### Patch Changes

- Updated dependencies [494c5a8]
  - @prosopo/types@3.5.5
  - @prosopo/account@2.7.32
  - @prosopo/load-balancer@2.8.2

## 2.9.6
### Patch Changes

- Updated dependencies [08ff50f]
  - @prosopo/types@3.5.4
  - @prosopo/account@2.7.31
  - @prosopo/load-balancer@2.8.1

## 2.9.5
### Patch Changes

- Updated dependencies [04d0f1a]
- Updated dependencies [1e3a838]
  - @prosopo/load-balancer@2.8.0
  - @prosopo/config@3.1.20
  - @prosopo/account@2.7.30
  - @prosopo/types@3.5.3
  - @prosopo/widget-skeleton@2.7.6

## 2.9.4
### Patch Changes

- 5659b24: Release 3.4.4
- Updated dependencies [5659b24]
  - @prosopo/widget-skeleton@2.7.5
  - @prosopo/load-balancer@2.7.12
  - @prosopo/account@2.7.29
  - @prosopo/types@3.5.2
  - @prosopo/config@3.1.19

## 2.9.3
### Patch Changes

- 50c4120: Release 3.4.3
- Updated dependencies [52cd544]
- Updated dependencies [b117ba3]
- Updated dependencies [50c4120]
  - @prosopo/types@3.5.1
  - @prosopo/widget-skeleton@2.7.4
  - @prosopo/load-balancer@2.7.11
  - @prosopo/account@2.7.28
  - @prosopo/config@3.1.18

## 2.9.2
### Patch Changes

- 618703f: Release 3.4.2
- Updated dependencies [618703f]
- Updated dependencies [e20ad6b]
  - @prosopo/widget-skeleton@2.7.3
  - @prosopo/load-balancer@2.7.10
  - @prosopo/account@2.7.27
  - @prosopo/types@3.5.0
  - @prosopo/config@3.1.17

## 2.9.1
### Patch Changes

- 11303d9: Release 3.4.0
- 18cb28b: Release 3.4.1
- Updated dependencies [11303d9]
- Updated dependencies [18cb28b]
- Updated dependencies [11303d9]
  - @prosopo/widget-skeleton@2.7.2
  - @prosopo/load-balancer@2.7.9
  - @prosopo/account@2.7.26
  - @prosopo/types@3.4.1
  - @prosopo/config@3.1.16

## 2.9.0
### Minor Changes

- 6768f14: Update salt

### Patch Changes

- f3f7aec: Release 3.4.0
- Updated dependencies [f3f7aec]
- Updated dependencies [6768f14]
  - @prosopo/widget-skeleton@2.7.1
  - @prosopo/load-balancer@2.7.8
  - @prosopo/account@2.7.25
  - @prosopo/types@3.4.0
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
  - @prosopo/load-balancer@2.7.7
  - @prosopo/account@2.7.24
  - @prosopo/config@3.1.14

## 2.8.6
### Patch Changes

- 008d112: Release 3.3.0
- Updated dependencies [509be28]
- Updated dependencies [008d112]
  - @prosopo/types@3.2.1
  - @prosopo/widget-skeleton@2.6.14
  - @prosopo/load-balancer@2.7.6
  - @prosopo/account@2.7.23
  - @prosopo/config@3.1.13

## 2.8.5
### Patch Changes

- 0824221: Release 3.2.4
- Updated dependencies [cf48565]
- Updated dependencies [0824221]
  - @prosopo/types@3.2.0
  - @prosopo/widget-skeleton@2.6.13
  - @prosopo/load-balancer@2.7.5
  - @prosopo/account@2.7.22
  - @prosopo/config@3.1.12

## 2.8.4
### Patch Changes

- 1a23649: Release 3.2.3
- Updated dependencies [0d1a33e]
- Updated dependencies [0d1a33e]
- Updated dependencies [1a23649]
  - @prosopo/types@3.1.4
  - @prosopo/widget-skeleton@2.6.12
  - @prosopo/load-balancer@2.7.4
  - @prosopo/account@2.7.21
  - @prosopo/config@3.1.11

## 2.8.3
### Patch Changes

- 657a827: Release 3.2.2
- Updated dependencies [657a827]
  - @prosopo/widget-skeleton@2.6.11
  - @prosopo/load-balancer@2.7.3
  - @prosopo/account@2.7.20
  - @prosopo/types@3.1.3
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
  - @prosopo/widget-skeleton@2.6.10
  - @prosopo/load-balancer@2.7.2
  - @prosopo/account@2.7.19
  - @prosopo/types@3.1.2
  - @prosopo/config@3.1.9

## 2.8.1
### Patch Changes

- 6fe8570: Release 3.2.0
- Updated dependencies [1f980c4]
- Updated dependencies [6fe8570]
  - @prosopo/load-balancer@2.7.1
  - @prosopo/types@3.1.1
  - @prosopo/widget-skeleton@2.6.9
  - @prosopo/account@2.7.18
  - @prosopo/config@3.1.8

## 2.8.0
### Minor Changes

- 8bdc7f0: Using detector to select provider

### Patch Changes

- f304be9: Release 3.1.13
- Updated dependencies [f304be9]
- Updated dependencies [8bdc7f0]
  - @prosopo/widget-skeleton@2.6.8
  - @prosopo/load-balancer@2.7.0
  - @prosopo/account@2.7.17
  - @prosopo/types@3.1.0
  - @prosopo/config@3.1.7

## 2.7.18
### Patch Changes

- Updated dependencies [9eed772]
- Updated dependencies [ebb0168]
  - @prosopo/config@3.1.6
  - @prosopo/util@3.0.9
  - @prosopo/account@2.7.16
  - @prosopo/load-balancer@2.6.21
  - @prosopo/types@3.0.10
  - @prosopo/widget-skeleton@2.6.7

## 2.7.17
### Patch Changes

- 6960643: lint detect missing and unneccessary imports
- Updated dependencies [6960643]
  - @prosopo/widget-skeleton@2.6.6
  - @prosopo/load-balancer@2.6.20
  - @prosopo/account@2.7.15
  - @prosopo/types@3.0.9
  - @prosopo/util@3.0.8

## 2.7.16
### Patch Changes

- 30e7d4d: Fixing coverage report and more damn linting
- Updated dependencies [30e7d4d]
  - @prosopo/config@3.1.5
  - @prosopo/account@2.7.14
  - @prosopo/common@3.1.4
  - @prosopo/load-balancer@2.6.19
  - @prosopo/types@3.0.8
  - @prosopo/util@3.0.7
  - @prosopo/widget-skeleton@2.6.5

## 2.7.15
### Patch Changes

- 1f3a02f: Release 3.1.8

## 2.7.14
### Patch Changes

- 926df8a: lint

## 2.7.13
### Patch Changes

- Updated dependencies [44ffda2]
- Updated dependencies [a49b538]
  - @prosopo/config@3.1.4
  - @prosopo/common@3.1.3
  - @prosopo/account@2.7.13
  - @prosopo/load-balancer@2.6.18
  - @prosopo/types@3.0.7
  - @prosopo/util@3.0.6
  - @prosopo/widget-skeleton@2.6.4

## 2.7.12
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
  - @prosopo/widget-skeleton@2.6.3
  - @prosopo/load-balancer@2.6.17
  - @prosopo/account@2.7.12
  - @prosopo/common@3.1.2
  - @prosopo/types@3.0.6
  - @prosopo/config@3.1.3
  - @prosopo/util@3.0.5

## 2.7.11
### Patch Changes

- eb71691: configure typecheck before bundle for vue packages
- eb71691: make typecheck script always recompile
- Updated dependencies [eb71691]
- Updated dependencies [eb71691]
  - @prosopo/widget-skeleton@2.6.2
  - @prosopo/load-balancer@2.6.16
  - @prosopo/account@2.7.11
  - @prosopo/common@3.1.1
  - @prosopo/types@3.0.5
  - @prosopo/util@3.0.4
  - @prosopo/config@3.1.2

## 2.7.10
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
  - @prosopo/types@3.0.4
  - @prosopo/load-balancer@2.6.15
  - @prosopo/account@2.7.10
  - @prosopo/common@3.1.0
  - @prosopo/config@3.1.1

## 2.7.9
### Patch Changes

- Updated dependencies [b0d7207]
  - @prosopo/types@3.0.3
  - @prosopo/account@2.7.9
  - @prosopo/load-balancer@2.6.14

## 2.7.8
### Patch Changes

  - @prosopo/account@2.7.8
  - @prosopo/load-balancer@2.6.13
  - @prosopo/util@3.0.2

## 2.7.7
### Patch Changes

  - @prosopo/account@2.7.7
  - @prosopo/load-balancer@2.6.12
  - @prosopo/util@3.0.1

## 2.7.6
### Patch Changes

- Updated dependencies [f682f0c]
  - @prosopo/types@3.0.2
  - @prosopo/common@3.0.2
  - @prosopo/account@2.7.6
  - @prosopo/load-balancer@2.6.11

## 2.7.5
### Patch Changes

  - @prosopo/common@3.0.1
  - @prosopo/types@3.0.1
  - @prosopo/account@2.7.5
  - @prosopo/load-balancer@2.6.10

## 2.7.4
### Patch Changes

- Updated dependencies [64b5bcd]
  - @prosopo/common@3.0.0
  - @prosopo/types@3.0.0
  - @prosopo/util@3.0.0
  - @prosopo/account@2.7.4
  - @prosopo/load-balancer@2.6.9

## 2.7.3
### Patch Changes

- Updated dependencies [aee3efe]
  - @prosopo/types@2.10.0
  - @prosopo/account@2.7.3
  - @prosopo/load-balancer@2.6.8

## 2.7.2
### Patch Changes

- 86c22b8: structured logging
- Updated dependencies [86c22b8]
  - @prosopo/load-balancer@2.6.7
  - @prosopo/account@2.7.2
  - @prosopo/common@2.7.2
  - @prosopo/types@2.9.1
  - @prosopo/util@2.6.1

## 2.7.1
### Patch Changes

- Updated dependencies [30bb383]
  - @prosopo/types@2.9.0
  - @prosopo/account@2.7.1
  - @prosopo/common@2.7.1
  - @prosopo/load-balancer@2.6.6

## 2.7.0
### Minor Changes

- 8f0644a: Taking required functions from polkadot/keyring and polkadot/util-crypto in-house and removing WASM dependencies. Adding @scure JS-based sr25519 function instead.

### Patch Changes

- Updated dependencies [8f0644a]
  - @prosopo/account@2.7.0
  - @prosopo/common@2.7.0
  - @prosopo/types@2.8.0
  - @prosopo/load-balancer@2.6.5

## 2.6.11

### Patch Changes

- ea38a1c: lint

## 2.6.10

### Patch Changes

- b2ae723: lint

## 2.6.9

### Patch Changes

- d17c67f: lint

## 2.6.8

### Patch Changes

- 0d194f2: lint

## 2.6.7

### Patch Changes

- Updated dependencies [04cc7ee]
  - @prosopo/common@2.6.1
  - @prosopo/account@2.6.4
  - @prosopo/load-balancer@2.6.4
  - @prosopo/types@2.7.1

## 2.6.6

### Patch Changes

- bc892fa: lint

## 2.6.5

### Patch Changes

- 84fc39f: lint

## 2.6.4

### Patch Changes

- 5656b0c: Adding cypress tests for invisible
- 5656b0c: Adding all client examples to bundle example

## 2.6.3

### Patch Changes

- Updated dependencies [6e1aef6]
  - @prosopo/types@2.7.0
  - @prosopo/account@2.6.3
  - @prosopo/load-balancer@2.6.3

## 2.6.2

### Patch Changes

- 6ff193a: Change settings type
- Updated dependencies [6ff193a]
  - @prosopo/types@2.6.2
  - @prosopo/account@2.6.2
  - @prosopo/load-balancer@2.6.2

## 2.6.1

### Patch Changes

- Updated dependencies [52feffc]
  - @prosopo/types@2.6.1
  - @prosopo/account@2.6.1
  - @prosopo/load-balancer@2.6.1

## 2.6.0

### Minor Changes

- a0bfc8a: bump all pkg versions since independent versioning applied

### Patch Changes

- Updated dependencies [a0bfc8a]
  - @prosopo/account@2.6.0
  - @prosopo/common@2.6.0
  - @prosopo/load-balancer@2.6.0
  - @prosopo/types@2.6.0
  - @prosopo/util@2.6.0
  - @prosopo/widget-skeleton@2.6.0
