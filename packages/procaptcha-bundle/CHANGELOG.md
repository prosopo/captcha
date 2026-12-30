# @prosopo/procaptcha-bundle

## 4.9.10
### Patch Changes

- Updated dependencies [7b8e109]
- Updated dependencies [355efd3]
- Updated dependencies [070a7ed]
  - @prosopo/types@5.42.5
  - @prosopo/procaptcha-frictionless@2.26.30
  - @prosopo/util@3.8.3
  - @prosopo/procaptcha-common@2.25.6
  - @prosopo/widget-skeleton@2.11.14
  - @prosopo/locale@3.14.9
  - @prosopo/dotenv@3.0.74

## 4.9.9
### Patch Changes

- Updated dependencies [8656ae9]
- Updated dependencies [37ff30a]
  - @prosopo/types@5.42.4
  - @prosopo/procaptcha-common@2.25.5
  - @prosopo/procaptcha-frictionless@2.26.29
  - @prosopo/widget-skeleton@2.11.13

## 4.9.8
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
  - @prosopo/procaptcha-frictionless@2.26.28
  - @prosopo/procaptcha-common@2.25.4
  - @prosopo/widget-skeleton@2.11.12

## 4.9.7
### Patch Changes

- Updated dependencies [0d40796]
  - @prosopo/types@5.42.2
  - @prosopo/procaptcha-common@2.25.3
  - @prosopo/procaptcha-frictionless@2.26.27
  - @prosopo/widget-skeleton@2.11.11

## 4.9.6
### Patch Changes

- Updated dependencies [de615ad]
- Updated dependencies [4d89269]
  - @prosopo/types@5.42.1
  - @prosopo/procaptcha-frictionless@2.26.26
  - @prosopo/procaptcha-common@2.25.2
  - @prosopo/widget-skeleton@2.11.10

## 4.9.5
### Patch Changes

- Updated dependencies [abda5b1]
  - @prosopo/types@5.42.0
  - @prosopo/procaptcha-frictionless@2.26.25
  - @prosopo/procaptcha-common@2.25.1
  - @prosopo/widget-skeleton@2.11.9

## 4.9.4
### Patch Changes

- 81c3d08: Every captcha widget now notes in the page's input record when a challenge opens and when its answer is sent. The puzzle also notes when the piece is picked up, moved by a key and let go. So the provider can read a puzzle or icon-order trail from that record, and it stops storing the separate trail when the record already has it. Widgets still send the separate trail for now, so older providers keep working.
  
  The provider now stores only the part of the input record that an earlier answer from the same page has not already sent.
- Updated dependencies [81c3d08]
  - @prosopo/types@5.41.0
  - @prosopo/procaptcha-common@2.25.0
  - @prosopo/procaptcha-frictionless@2.26.24
  - @prosopo/widget-skeleton@2.11.8

## 4.9.3
### Patch Changes

- 8ca5d33: A widget that is not inside a `<form>` no longer logs "Parent form not found" after a solve. It keeps the `procaptcha-response` input in its own element instead, so the token can still be read from the page. Widgets inside a form behave as before.
- b97a415: The puzzle and icon-order captchas now fire `open-callback` when a challenge opens, as the image captcha already did. In invisible mode they also ignore `execute()` while a challenge is on screen.
  
  Pages that call `execute()` repeatedly until `open-callback` fires used to get a new puzzle every time, so users saw it swap out under them and could never finish it.
- Updated dependencies [8ca5d33]
  - @prosopo/procaptcha-common@2.24.3
  - @prosopo/procaptcha-frictionless@2.26.23

## 4.9.2
### Patch Changes

- Updated dependencies [7737f83]
  - @prosopo/types@5.40.0
  - @prosopo/procaptcha-common@2.24.2
  - @prosopo/procaptcha-frictionless@2.26.22
  - @prosopo/widget-skeleton@2.11.7

## 4.9.1
### Patch Changes

- Updated dependencies [a7b2c42]
- Updated dependencies [f5d1c3d]
- Updated dependencies [9aca715]
  - @prosopo/types@5.39.0
  - @prosopo/procaptcha-common@2.24.1
  - @prosopo/procaptcha-frictionless@2.26.21
  - @prosopo/widget-skeleton@2.11.6

## 4.9.0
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
  - @prosopo/procaptcha-common@2.24.0
  - @prosopo/procaptcha-frictionless@2.26.20
  - @prosopo/widget-skeleton@2.11.5

## 4.8.1
### Patch Changes

  - @prosopo/procaptcha-frictionless@2.26.19
  - @prosopo/procaptcha-common@2.23.28

## 4.8.0
### Minor Changes

- 4e10911: The hosted widget now picks up the colours, corners, font and light/dark theme a site saved in the portal. It reads them from `sites/<siteKey>/appearance.json` next to the bundle on js.prosopo.io. Sites whose widget is added by a plugin (Mailchimp for WordPress, Contact Form 7 and so on) can now change its look without editing any code.
  
  Code on the page still wins: `data-*` attributes and render options override the saved look field by field. A browser remembers the file for each site, so later page views draw straight away. On a first view the widget keeps its space but stays hidden for up to 150 ms while the file arrives, then shows the default look if it hasn't. A copy of the bundle served by the site itself, or built from npm, never fetches the file.
  
  Site settings gain an optional `appearance` field, validated with the same colour and font checks the widget uses.

### Patch Changes

- 3a3ea20: Honor `data-bind` on implicitly rendered invisible widgets while keeping the widget button active.
- Updated dependencies [7735f1b]
- Updated dependencies [26150e5]
- Updated dependencies [256d73d]
- Updated dependencies [4e10911]
- Updated dependencies [d313dc4]
  - @prosopo/procaptcha-common@2.23.27
  - @prosopo/types@5.37.0
  - @prosopo/util@3.8.2
  - @prosopo/widget-skeleton@2.11.4
  - @prosopo/procaptcha-frictionless@2.26.18
  - @prosopo/locale@3.14.8
  - @prosopo/dotenv@3.0.73

## 4.7.3
### Patch Changes

- Updated dependencies [fbf5921]
- Updated dependencies [4f0039f]
- Updated dependencies [663539c]
  - @prosopo/types@5.36.0
  - @prosopo/util@3.8.1
  - @prosopo/procaptcha-frictionless@2.26.17
  - @prosopo/procaptcha-common@2.23.26
  - @prosopo/widget-skeleton@2.11.3
  - @prosopo/locale@3.14.7
  - @prosopo/dotenv@3.0.72

## 4.7.2
### Patch Changes

- Updated dependencies [121fe70]
- Updated dependencies [1e3f6c3]
- Updated dependencies [91be3de]
- Updated dependencies [acdbc58]
- Updated dependencies [db707a9]
  - @prosopo/widget-skeleton@2.11.2
  - @prosopo/types@5.35.0
  - @prosopo/util@3.8.0
  - @prosopo/procaptcha-common@2.23.25
  - @prosopo/procaptcha-frictionless@2.26.16
  - @prosopo/locale@3.14.6
  - @prosopo/dotenv@3.0.71

## 4.7.1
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
  - @prosopo/procaptcha-frictionless@2.26.15
  - @prosopo/widget-skeleton@2.11.1
  - @prosopo/locale@3.14.5
  - @prosopo/dotenv@3.0.70

## 4.7.0
### Minor Changes

- 2d029db: Sites can now style the widget with their own colours, square or rounded corners, and their own font. Set `palette`, `shape` and `font` in the render options, or use the `data-palette-*` (for example `data-palette-primary`), `data-shape` and `data-font` attributes. All the other colours the widget needs are worked out from the primary colour. Colours that are not hex and fonts that could break the stylesheet are ignored, and the default look is used instead. The Prosopo logo changes to a shade of purple that is easy to read on the chosen background, or to black or white if no purple is.

### Patch Changes

- Updated dependencies [8ae0d52]
- Updated dependencies [2259e3a]
- Updated dependencies [32fe779]
- Updated dependencies [2d029db]
  - @prosopo/types@5.33.0
  - @prosopo/widget-skeleton@2.11.0
  - @prosopo/procaptcha-common@2.23.23
  - @prosopo/procaptcha-frictionless@2.26.14

## 4.6.28
### Patch Changes

- 820cfb4: The widget now works on sites whose Content Security Policy only allows stylesheets carrying a nonce. Pass the nonce as `nonce` in the render options or as `data-nonce` on the widget element; if neither is set, the widget uses the nonce from a script on the page. Before, such a policy blocked the widget's styles and it rendered unstyled.
- Updated dependencies [820cfb4]
  - @prosopo/types@5.32.7
  - @prosopo/widget-skeleton@2.10.7
  - @prosopo/procaptcha-common@2.23.22
  - @prosopo/procaptcha-frictionless@2.26.13

## 4.6.27
### Patch Changes

- Updated dependencies [869afe9]
  - @prosopo/types@5.32.6
  - @prosopo/procaptcha-common@2.23.21
  - @prosopo/procaptcha-frictionless@2.26.12

## 4.6.26
### Patch Changes

- Updated dependencies [39f7f5d]
- Updated dependencies [72a65e0]
  - @prosopo/types@5.32.5
  - @prosopo/procaptcha-common@2.23.20
  - @prosopo/procaptcha-frictionless@2.26.11

## 4.6.25
### Patch Changes

- Updated dependencies [4d2a7fc]
- Updated dependencies [84cc501]
- Updated dependencies [73f2e14]
  - @prosopo/procaptcha-common@2.23.19
  - @prosopo/types@5.32.4
  - @prosopo/procaptcha-frictionless@2.26.10

## 4.6.24
### Patch Changes

- Updated dependencies [b4e427e]
  - @prosopo/procaptcha-common@2.23.18
  - @prosopo/procaptcha-frictionless@2.26.9

## 4.6.23
### Patch Changes

- 1a51d8b: A correct image, puzzle or audio solve can now be escalated to another captcha type by the routing machine, as PoW and icon order solves already could. The provider runs a second routing pass on the new `postImage`, `postPuzzle` and `postAudio` phases, and the widget hands the user on to the follow-up challenge instead of issuing a token. Audio is judged against the visual type of the session it was served on.
  
  Escalations are capped at two in a row per visit (`escalationDepth` on the session), so a machine cannot bounce a user between two types for as long as they keep solving.
- Updated dependencies [3162109]
- Updated dependencies [2fa0548]
- Updated dependencies [1a51d8b]
  - @prosopo/procaptcha-common@2.23.17
  - @prosopo/types@5.32.3
  - @prosopo/procaptcha-frictionless@2.26.8

## 4.6.22
### Patch Changes

- Updated dependencies [b0d6c75]
  - @prosopo/procaptcha-common@2.23.16
  - @prosopo/procaptcha-frictionless@2.26.7

## 4.6.21
### Patch Changes

- b818c48: The widget logo links to prosopo.io/captcha-help/, and the logo and error links carry the site's hostname, site key, language and which one was clicked.
- Updated dependencies [b818c48]
  - @prosopo/widget-skeleton@2.10.6
  - @prosopo/procaptcha-common@2.23.15
  - @prosopo/procaptcha-frictionless@2.26.6

## 4.6.20
### Patch Changes

- Updated dependencies [da603f4]
  - @prosopo/types@5.32.2
  - @prosopo/procaptcha-common@2.23.14
  - @prosopo/procaptcha-frictionless@2.26.5

## 4.6.19
### Patch Changes

- Updated dependencies [a06ca60]
  - @prosopo/types@5.32.1
  - @prosopo/procaptcha-common@2.23.13
  - @prosopo/procaptcha-frictionless@2.26.4

## 4.6.18
### Patch Changes

- Updated dependencies [aa3afc2]
  - @prosopo/procaptcha-common@2.23.12
  - @prosopo/procaptcha-frictionless@2.26.3

## 4.6.17
### Patch Changes

- Updated dependencies [55da81f]
  - @prosopo/types@5.32.0
  - @prosopo/procaptcha-common@2.23.11
  - @prosopo/procaptcha-frictionless@2.26.2

## 4.6.16
### Patch Changes

- 43aa3df: Optionally draw the widget checkbox in a frame served beside the bundle (build flag PROSOPO_FRAMED_CHECKBOX).
- Updated dependencies [43aa3df]
- Updated dependencies [43aa3df]
- Updated dependencies [1f29d99]
- Updated dependencies [adabe50]
  - @prosopo/procaptcha-common@2.23.10
  - @prosopo/procaptcha-frictionless@2.26.1
  - @prosopo/types@5.31.0

## 4.6.15
### Patch Changes

- Updated dependencies [a7a60f4]
- Updated dependencies [b877bd4]
  - @prosopo/types@5.30.0
  - @prosopo/procaptcha-frictionless@2.26.0
  - @prosopo/procaptcha-common@2.23.9

## 4.6.14
### Patch Changes

- Updated dependencies [93620d4]
  - @prosopo/types@5.29.1
  - @prosopo/procaptcha-common@2.23.8
  - @prosopo/procaptcha-frictionless@2.25.4

## 4.6.13
### Patch Changes

- Updated dependencies [88aa878]
- Updated dependencies [41af027]
- Updated dependencies [89c3078]
- Updated dependencies [206235c]
- Updated dependencies [5345619]
- Updated dependencies [2e606df]
- Updated dependencies [f7e7ea0]
- Updated dependencies [8c68a26]
- Updated dependencies [c677fb6]
  - @prosopo/types@5.29.0
  - @prosopo/procaptcha-common@2.23.7
  - @prosopo/procaptcha-frictionless@2.25.3
  - @prosopo/util@3.7.1
  - @prosopo/dotenv@3.0.69
  - @prosopo/locale@3.14.4
  - @prosopo/widget-skeleton@2.10.5

## 4.6.12
### Patch Changes

- Updated dependencies [624db1a]
  - @prosopo/types@5.28.2
  - @prosopo/procaptcha-common@2.23.6
  - @prosopo/procaptcha-frictionless@2.25.2

## 4.6.11
### Patch Changes

- Updated dependencies [b2e3f27]
  - @prosopo/types@5.28.1
  - @prosopo/procaptcha-common@2.23.5
  - @prosopo/procaptcha-frictionless@2.25.1

## 4.6.10
### Patch Changes

- db9a496: Loading the Procaptcha script after the page has finished loading (from a tag manager, or an app that adds the script on demand) no longer renders every widget twice or calls the `onload` callback twice. The first copy of each widget used to be left running in the background, doubling the requests it made.
  
  Loading the script a second time on the same page no longer renders the existing widgets again: the second copy only renders `procaptcha` elements that don't have a widget yet, and `window.procaptcha` stays pointed at the first copy so `reset()` and `remove()` still reach those widgets.
  
  Widgets also now render when the script is served under a different filename, which used to leave the page with no widget if the script ran before the page finished loading.
- Updated dependencies [2732f63]
- Updated dependencies [fc89f02]
  - @prosopo/util@3.7.0
  - @prosopo/types@5.28.0
  - @prosopo/procaptcha-frictionless@2.25.0
  - @prosopo/locale@3.14.3
  - @prosopo/procaptcha-common@2.23.4
  - @prosopo/dotenv@3.0.68

## 4.6.9
### Patch Changes

- Updated dependencies [e1cb7f4]
- Updated dependencies [7caad4c]
- Updated dependencies [6b96e77]
- Updated dependencies [a191c21]
  - @prosopo/types@5.27.0
  - @prosopo/util@3.6.1
  - @prosopo/procaptcha-common@2.23.3
  - @prosopo/procaptcha-frictionless@2.24.3
  - @prosopo/locale@3.14.2
  - @prosopo/dotenv@3.0.67
  - @prosopo/widget-skeleton@2.10.5

## 4.6.8
### Patch Changes

- Updated dependencies [d9520ea]
- Updated dependencies [1ba238e]
  - @prosopo/types@5.26.0
  - @prosopo/util@3.6.0
  - @prosopo/procaptcha-common@2.23.2
  - @prosopo/procaptcha-frictionless@2.24.2
  - @prosopo/locale@3.14.1
  - @prosopo/dotenv@3.0.66

## 4.6.7
### Patch Changes

- Updated dependencies [b80b627]
- Updated dependencies [007f43c]
  - @prosopo/types@5.25.0
  - @prosopo/procaptcha-frictionless@2.24.1
  - @prosopo/procaptcha-common@2.23.1

## 4.6.6
### Patch Changes

- cdea91f: Stop malformed input from turning into silent wrong values or unhandled throws. Numbers from env vars, headers, request fields and CLI flags are now parsed strictly: "12abc" is no longer read as 12, and an empty string is no longer read as 0. A bad request timestamp now gets a 400 response instead of a 500 or NaN. JSON reads name the file or source that was bad, and JSON writes no longer throw on bigints. Composite IP addresses and dates that cannot be read are now rejected instead of crashing or slipping through as an Invalid Date.
- Updated dependencies [91ef450]
- Updated dependencies [7c58be4]
- Updated dependencies [cdea91f]
- Updated dependencies [f679760]
- Updated dependencies [cf9a1bb]
- Updated dependencies [cdea91f]
- Updated dependencies [ec4ed10]
  - @prosopo/types@5.24.0
  - @prosopo/procaptcha-common@2.23.0
  - @prosopo/procaptcha-frictionless@2.24.0
  - @prosopo/locale@3.14.0
  - @prosopo/util@3.5.0
  - @prosopo/dotenv@3.0.65

## 4.6.5
### Patch Changes

- Updated dependencies [bea67d6]
  - @prosopo/types@5.23.1
  - @prosopo/procaptcha-common@2.22.5
  - @prosopo/procaptcha-frictionless@2.23.2

## 4.6.4
### Patch Changes

- 186debd: Record what the visitor does on the page from the moment the procaptcha script loads, and add it to the behavioural data sent with each solve.
  
  The detector's trackers only start once a widget renders. On sites that render it late, everything before that was missing. A checkout that mounts the widget when Buy is pressed, for example, loses the visitor's scroll down the page and the tap on Buy. A quick tap on the checkbox before detection finished was lost too. Those visitors were then judged on one or two stray events, or none at all, and sent to an image or puzzle challenge. The script now records mouse, touch, press and scroll events until detection finishes, then puts them in front of the detector's own data, dropping any event both recorded.
- Updated dependencies [186debd]
  - @prosopo/procaptcha-common@2.22.4
  - @prosopo/procaptcha-frictionless@2.23.1

## 4.6.3
### Patch Changes

- Updated dependencies [ae0fc8d]
- Updated dependencies [77fdb57]
  - @prosopo/types@5.23.0
  - @prosopo/procaptcha-frictionless@2.23.0
  - @prosopo/procaptcha-common@2.22.3

## 4.6.2
### Patch Changes

- Updated dependencies [8bf0957]
  - @prosopo/types@5.22.0
  - @prosopo/procaptcha-common@2.22.2
  - @prosopo/procaptcha-frictionless@2.22.4

## 4.6.1
### Patch Changes

- Updated dependencies [b18a733]
- Updated dependencies [fb7e3ec]
- Updated dependencies [25a151e]
  - @prosopo/types@5.21.0
  - @prosopo/procaptcha-common@2.22.1
  - @prosopo/procaptcha-frictionless@2.22.3

## 4.6.0
### Minor Changes

- f53d027: A self-hosted widget (one built with `PROSOPO_PROVIDER_LIST`) now sends Prosopo a usage beacon on about one render in a thousand: a single `GET https://beacon.prosopo.io/v1/b.gif` carrying the page hostname, site key, bundle version and sample rate, with no referrer, cookies or visitor data. It lets us count self-hosted installs and the versions they run, so we can tell self-hosters about new releases and critical fixes. Hosted widgets never send it.
  
  Build the bundle with `PROSOPO_USAGE_BEACON=false` to turn it off. The generated self-hosted `.env` now includes the setting, and `SELF_HOSTING.md` documents exactly what is sent.

### Patch Changes

- Updated dependencies [23ef59a]
- Updated dependencies [b52263f]
- Updated dependencies [f53d027]
  - @prosopo/types@5.20.2
  - @prosopo/procaptcha-common@2.22.0
  - @prosopo/procaptcha-frictionless@2.22.2
  - @prosopo/dotenv@3.0.64
  - @prosopo/locale@3.13.2
  - @prosopo/util@3.4.0
  - @prosopo/widget-skeleton@2.10.5

## 4.5.21
### Patch Changes

- 4976eb9: Fix the classic-script bundle (`procaptcha.bundle.iife.js`), which threw `i18next_http_middleware is not defined` on load and never drew the widget.
  
  The browser build leaves a few server-only modules out (the i18next Express middleware and file backend, `node:path`, `node:url`). An ES module build simply drops an unused import, but an IIFE passes every left-out module into its wrapper as a global variable, and no page defines those. The IIFE build now swaps them for small stubs with the same exports, which throw a clear error only if called.
  
  `bundle:iife` now fails if the built bundle reads any outside global, so this can't ship again unnoticed.
- f019ec4: The widget now tells the provider which platform embedded it, in an `x-prosopo-integration` header. It reports `mc4wp` for Mailchimp for WordPress and `procaptcha-wordpress` for the Procaptcha WordPress plugin, recognised from the markup each one renders the widget into, so existing installs report without an update. Other sites can name themselves with the `integration` render option or a `data-integration` attribute.
- Updated dependencies [6fa6155]
- Updated dependencies [f019ec4]
  - @prosopo/procaptcha-common@2.21.11
  - @prosopo/types@5.20.1
  - @prosopo/procaptcha-frictionless@2.22.1

## 4.5.20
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
- Updated dependencies [b2ee10d]
- Updated dependencies [f13677e]
- Updated dependencies [77bd891]
- Updated dependencies [0e4bc70]
- Updated dependencies [76b6edd]
  - @prosopo/dotenv@3.0.64
  - @prosopo/locale@3.13.2
  - @prosopo/procaptcha-common@2.21.10
  - @prosopo/procaptcha-frictionless@2.22.0
  - @prosopo/types@5.20.0
  - @prosopo/util@3.4.0
  - @prosopo/widget-skeleton@2.10.5

## 4.5.19
### Patch Changes

- 2086040: Each kind of build now writes to its own folder under dist: dist/esm (vite ESM), dist/cjs (vite CommonJS), dist/types (declarations), dist/tsc (plain tsc), dist/bundle and dist/bundle-webpack (bundles) and dist/native (the Rust addons). Turbo caches each folder separately, so building one variant no longer overwrites or invalidates another. Package exports point at the new folders; anything importing a file from dist by path has to add the variant folder.
  
  The Rust addons are no longer committed. They are built into dist/native, in debug for development and tests and fully optimised when NODE_ENV=production, so building them now needs a Rust toolchain.
  
  Code that found the repo root or its certificates by climbing a fixed number of folders up from its own file now starts from its package's folder instead (new `packageDir` in @prosopo/util/node). The fixed count stopped working once the build output moved one folder deeper.
- Updated dependencies [2086040]
- Updated dependencies [915f30b]
  - @prosopo/dotenv@3.0.63
  - @prosopo/locale@3.13.1
  - @prosopo/procaptcha-common@2.21.9
  - @prosopo/procaptcha-frictionless@2.21.9
  - @prosopo/types@5.19.0
  - @prosopo/util@3.3.17
  - @prosopo/widget-skeleton@2.10.4

## 4.5.18
### Patch Changes

- Updated dependencies [b460b0b]
- Updated dependencies [159766a]
- Updated dependencies [96dbf9a]
  - @prosopo/locale@3.13.0
  - @prosopo/types@5.18.0
  - @prosopo/procaptcha-frictionless@2.21.8
  - @prosopo/procaptcha-common@2.21.8

## 4.5.17
### Patch Changes

- Updated dependencies [49892fc]
  - @prosopo/locale@3.12.1
  - @prosopo/procaptcha-frictionless@2.21.7
  - @prosopo/types@5.17.1
  - @prosopo/procaptcha-common@2.21.7

## 4.5.16
### Patch Changes

- 46b97b7: Roll up the open Dependabot updates: express 5 (with `@types/express` 5), dotenv 18, undici 8, geolib 4, vitest 5, vite 8.1.6 everywhere, 17 minor and patch bumps (Babel, mongoose, i18next, ip-address, turbo and others), `@angular/router` in the Angular demo, and a GitHub Actions bump.
  
  The whole vitest family moves to 5.0.4, including `@vitest/coverage-v8`, because `@vitest/browser-playwright` 5 only works with vitest 5. The `@types/express-serve-static-core` override moves to 5.1.3 to match `@types/express` 5.
  
  `@prosopo/dotenv` now loads env files with `quiet: true`. Since dotenv 17, every load prints an "injected env" line to stderr unless told not to.
- 67268f8: Name the procaptcha bundle's honeypot and shared fingerprint chunks from a seed instead of at random, so bundling the same source twice gives byte-identical output.
  
  The names come from the new `buildToken` helper in `@prosopo/config`: an HMAC of the package version (or `PROSOPO_BUILD_SEED`) keyed by the secret `PROSOPO_BUILD_TOKEN_KEY`. They still change every release, and without the key they cannot be worked out from this public source.
- Updated dependencies [f31f0d5]
- Updated dependencies [46b97b7]
- Updated dependencies [d2148c8]
- Updated dependencies [2bcf2fe]
  - @prosopo/widget-skeleton@2.10.3
  - @prosopo/dotenv@3.0.62
  - @prosopo/locale@3.12.0
  - @prosopo/procaptcha-common@2.21.6
  - @prosopo/procaptcha-frictionless@2.21.6
  - @prosopo/types@5.17.0
  - @prosopo/util@3.3.16

## 4.5.15
### Patch Changes

- Updated dependencies [b6e9459]
- Updated dependencies [3c5d196]
- Updated dependencies [a5c953d]
  - @prosopo/locale@3.11.1
  - @prosopo/procaptcha-frictionless@2.21.5
  - @prosopo/widget-skeleton@2.10.2
  - @prosopo/types@5.16.3
  - @prosopo/procaptcha-common@2.21.5
  - @prosopo/dotenv@3.0.61
  - @prosopo/util@3.3.15

## 4.5.14
### Patch Changes

- Updated dependencies [49e9385]
- Updated dependencies [03df637]
  - @prosopo/locale@3.11.0
  - @prosopo/types@5.16.2
  - @prosopo/procaptcha-frictionless@2.21.4
  - @prosopo/procaptcha-common@2.21.4

## 4.5.13
### Patch Changes

- Updated dependencies [e841741]
  - @prosopo/locale@3.10.1
  - @prosopo/procaptcha-frictionless@2.21.3
  - @prosopo/types@5.16.1
  - @prosopo/procaptcha-common@2.21.3

## 4.5.12
### Patch Changes

- 0bd0230: The widget bundle no longer contains the English image labels and server error strings. `ProsopoError` used to check message keys against every English catalogue, which pulled all of them into the widget. It now asks the i18n instance it was given (`exists`). The server-only key helpers (`isTranslationKey`, `isTargetKey`, `englishText`) moved to their own module.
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
  - @prosopo/procaptcha-frictionless@2.21.2
  - @prosopo/procaptcha-common@2.21.2

## 4.5.11
### Patch Changes

- 1f36456: Roll up the open Dependabot updates: 25 minor and patch bumps, sharp 0.35.5, pbkdf2 3.1.7, smoldot 3.6.0, and two GitHub Actions bumps.
  
  Babel moves to 8. Its plugins and babel-loader move with it, because Babel 8 refuses to load v7 plugins. The import-attributes syntax plugin is gone: Babel 8 parses `with { type: "json" }` by default. The unused `@rollup/plugin-babel` is removed.
  
  `@polkadot/types` and `@polkadot/types-codec` move to 17.0.2. Without that, `@polkadot/extension-*` 0.64 pulls in a second copy of the types and the widget packages stop typechecking.
- Updated dependencies [1f36456]
- Updated dependencies [0e02b4b]
  - @prosopo/types@5.15.1
  - @prosopo/util@3.3.15
  - @prosopo/procaptcha-common@2.21.1
  - @prosopo/dotenv@3.0.61
  - @prosopo/locale@3.9.1
  - @prosopo/procaptcha-frictionless@2.21.1
  - @prosopo/widget-skeleton@2.10.1

## 4.5.10
### Patch Changes

- Updated dependencies [4570692]
  - @prosopo/procaptcha-frictionless@2.21.0
  - @prosopo/procaptcha-common@2.21.0
  - @prosopo/types@5.15.0
  - @prosopo/locale@3.9.0

## 4.5.9
### Patch Changes

- Updated dependencies [b299a91]
- Updated dependencies [bdac756]
- Updated dependencies [e13d7a8]
- Updated dependencies [270395d]
  - @prosopo/types@5.14.0
  - @prosopo/procaptcha-common@2.20.0
  - @prosopo/procaptcha-frictionless@2.20.0
  - @prosopo/locale@3.8.0

## 4.5.8
### Patch Changes

- 2e69b83: You can now pinch to zoom the image challenge. The panel set `touch-action: pan-y`, which lets a finger scroll it but tells the browser to ignore a pinch, so someone who could not make out a small tile had no way to get a closer look. It is now `pan-y pinch-zoom`, which keeps the scrolling and allows the zoom.
  
  Nothing else blocked zooming — the Protect challenge pages already allow it up to 5x — so this one property was the whole barrier. Confirmed honoured by Chrome on Android 14.
- 2e69b83: The image challenge now grows to fit the screen it is on. Before, the popup sat at a fixed 322px whatever the device, because the box holding it shrank to wrap its contents and the panel inside could only reach the grid's 300px minimum. That left every image tile at 94.7px — on a phone with 344px of room going spare, and on a 1280px desktop where the panel is allowed to be 500px wide.
  
  Tiles now scale with the viewport: 102px on a Galaxy S22, 119px on an S22 Ultra, 107px on an iPhone SE, 154px on desktop. A screen narrower than the 300px minimum (a folding phone's cover display, say) still scrolls sideways exactly as before, and the floating placement is untouched.
  
  Measured in Chromium at each device's viewport and pixel ratio; the 3x3 grid still lays out as three rows on all of them.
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
  - @prosopo/procaptcha-frictionless@2.19.0
  - @prosopo/locale@3.7.0
  - @prosopo/dotenv@3.0.60
  - @prosopo/widget-skeleton@2.10.1

## 4.5.7
### Patch Changes

- 4ea2ca9: Challenge popups now use the same text direction as the widget that opened them, so an Arabic or Hebrew widget gets a right-to-left popup. When a later widget on the page changes the shared language, earlier widgets now update their direction too instead of keeping the old one.
- 2145922: A wrong image answer no longer just closes the popup. The widget now says "Not quite — try again" beside the checkbox (the same translated line the puzzle uses), and the checkbox stays clickable so the user can have another go. This happens even when the site supplies its own failed callback, and it survives the frictionless widget restarting itself after the failure. The notice clears as soon as the user starts again.
- 92edebd: The widget's loading spinner and the reload icon no longer announce hard-coded English. The spinner is a progress indicator labelled from the new `WIDGET.LOADING` string (in all 32 languages) once translations are loaded, and the reload icon's tooltip uses the same translated label as the button.
- 7b65240: If a challenge is left open until its time limit runs out, the widget used to close the challenge and untick itself without saying why. It now shows a "captcha solution has expired" message under the widget, in the widget's language, the same way a failed challenge does. The message is removed when the next challenge is solved. Sites that pass a `chalexpired-callback` are unaffected.
- b38d55f: A failed challenge no longer opens a blocking, English-only `alert()`. By default the widget now shows the failure message under itself, in the widget's language and with `role="alert"` so screen readers announce it. For an invisible-mode button the message goes beside the button, so the button's label is left alone. The message is removed when the next challenge is solved. Sites that pass a `failed-callback` are unaffected.
- 6d5b7f5: The widget now lays itself out right to left when its language is written right to left (Arabic today). The bundle sets `dir` on the widget from its language, and the checkbox, spinner and logo use start/end spacing so they mirror. The widget still ignores the page's own direction, so an English widget on an Arabic page stays left to right. `@prosopo/locale` gains `getLanguageDirection` for this.
- Updated dependencies [ede4352]
- Updated dependencies [4ea2ca9]
- Updated dependencies [de6bb08]
- Updated dependencies [2145922]
- Updated dependencies [8ed0eb8]
- Updated dependencies [06784d0]
- Updated dependencies [8d7ba8c]
- Updated dependencies [995e954]
- Updated dependencies [4461043]
- Updated dependencies [92edebd]
- Updated dependencies [7b65240]
- Updated dependencies [54a07f3]
- Updated dependencies [b38d55f]
- Updated dependencies [b75e9b7]
- Updated dependencies [6d5b7f5]
  - @prosopo/types@5.12.0
  - @prosopo/procaptcha-common@2.18.2
  - @prosopo/util@3.3.13
  - @prosopo/procaptcha-frictionless@2.18.7
  - @prosopo/locale@3.6.2
  - @prosopo/widget-skeleton@2.10.1
  - @prosopo/dotenv@3.0.59

## 4.5.6
### Patch Changes

- Updated dependencies [254bc05]
  - @prosopo/types@5.11.1
  - @prosopo/procaptcha-common@2.18.1
  - @prosopo/procaptcha-frictionless@2.18.6

## 4.5.5
### Patch Changes

- ba4a43c: `procaptcha.remove()` on an invisible-mode widget cleared the whole host element. That element is usually the site's own submit button, so the button lost its label. In invisible mode, `remove()` now removes only the node the widget added. `reset()` also removes that node before it rebuilds, so the button no longer collects an extra widget node on every reset.
- 4b4cdbf: Calling `procaptcha.reset()` again while a reset was still rebuilding the widget (for example from an error callback and a user click at the same time) left one replacement widget running but untracked, so `remove()` could never reach it. Overlapping resets of the same widget now share one rebuild, and a replacement that finishes after `remove()` is torn down instead of coming back.
- 55480f3: `render(el, { language })` with a language Procaptcha doesn't support, such as `"he"`, now falls back to English. Before, the value failed config validation, `render()` rejected, and the widget's loading spinner never went away.
- Updated dependencies [59b7e87]
- Updated dependencies [294b480]
- Updated dependencies [0c8678e]
- Updated dependencies [b77c5f4]
- Updated dependencies [caabd39]
- Updated dependencies [dab0338]
- Updated dependencies [0d29dde]
  - @prosopo/types@5.11.0
  - @prosopo/locale@3.6.1
  - @prosopo/procaptcha-common@2.18.0
  - @prosopo/util@3.3.12
  - @prosopo/procaptcha-frictionless@2.18.5
  - @prosopo/dotenv@3.0.58

## 4.5.4
### Patch Changes

- Updated dependencies [fda0eba]
- Updated dependencies [1728cd0]
- Updated dependencies [20542d8]
- Updated dependencies [eebe6ee]
  - @prosopo/types@5.10.2
  - @prosopo/procaptcha-frictionless@2.18.4
  - @prosopo/procaptcha-common@2.17.3

## 4.5.3
### Patch Changes

- Updated dependencies [4c9b84b]
  - @prosopo/types@5.10.1
  - @prosopo/procaptcha-common@2.17.2
  - @prosopo/procaptcha-frictionless@2.18.3

## 4.5.2
### Patch Changes

- Updated dependencies [3d45c37]
- Updated dependencies [4cc28db]
- Updated dependencies [d3b3286]
  - @prosopo/widget-skeleton@2.10.0
  - @prosopo/procaptcha-common@2.17.1
  - @prosopo/procaptcha-frictionless@2.18.2

## 4.5.1
### Patch Changes

- a9141c3: Stop a 250-byte helper from dragging 100KB of crypto onto the widget's critical path.
  
  The bundle entry imports `at()` from `@prosopo/util` — an array accessor that throws instead of returning undefined. The bundler puts a module in the chunk of whoever imports it, and `at()` had landed in the chunk holding the web2 account code. That made the entry load that chunk, which in turn loads the shared crypto and fingerprinting chunk, before the widget could draw anything.
  
  So the browser was fetching and parsing 100KB gzipped of signing and fingerprinting code before the checkbox appeared, none of which is needed until a visitor actually interacts.
  
  `@prosopo/util`'s helpers are now put in the chunk the entry already loads, which breaks that link. The crypto chunks still load — they are needed to solve a captcha — but now in a second wave, after the widget is on screen, alongside the first request to the provider rather than in front of it. `solverService` is deliberately left where it is, because it carries a hashing library only the proof-of-work flow needs.
  
  What the browser must fetch before the widget renders drops from 134KB to 34KB gzipped. Total bytes are unchanged.
  
  Checked by loading the built bundle in a real browser: the widget renders from the first eight chunks, the crypto chunks arrive afterwards, and there are no module errors — this chunking has previously been able to produce a load-order cycle that killed the widget, so that was specifically looked for.
- a9141c3: Stop loading zod before the widget can draw itself. Takes another 13KB gzipped off the critical path.
  
  zod is 14KB gzipped and it was being downloaded and parsed before the checkbox appeared, because six small things on the startup path happened to use it:
  
  - two lists of strings in `@prosopo/logger` (log levels, output format)
  - two lists of strings in `@prosopo/locale` (language codes, translation keys)
  - two lists of two strings in `@prosopo/types` (start mode, challenge placement)
  - one four-field object in `@prosopo/load-balancer` (a provider entry)
  - an `instanceof ZodError` check in `@prosopo/common`
  - `INPUT_LIMITS`, a plain table of numbers, that happened to live in the same file as zod-based string builders
  
  None of these need a validation library. They are now plain TypeScript: a list, a type, and where input is untrusted, a one-line guard. `INPUT_LIMITS` moved to its own file so reading it no longer drags the builders along.
  
  zod has not gone anywhere — the real request and response schemas in `@prosopo/types` still use it, and still validate exactly as before. It now arrives with the code that needs it, after the widget is on screen, rather than in front of it.
  
  Two API changes for anyone importing these directly:
  
  - `LanguageSchema`, `TranslationKeysSchema`, `StartModeSchema` and `Placement` are no longer exported as zod schemas. Use `isLanguage()`, `isStartMode()`, `isPlacement()` to check a value, and `LanguageCodes`, `translationKeys`, `StartModes`, `Placements` for the lists.
  - `isZodError()` now recognises a zod error by its name rather than `instanceof`. That is strictly more tolerant: the name still matches when an error crosses a realm boundary or comes from a second copy of zod, which `instanceof` misses — it was already the fallback arm of the same check.
  
  Two behaviour notes: a malformed entry in the fetched provider list now throws a plain `Error` naming the entry, where it used to throw an untranslated zod error; and the language codes accepted are unchanged.
  
  Covered by the existing suites for every package touched (types, types-database, locale, logger, common, load-balancer, all five procaptcha packages, api, cli, api-express-router, server, and the provider's 1322 unit tests), all passing. The built bundle was also loaded in a real browser: the widget renders from the first eight chunks, zod arrives in the second wave, and the provider's error came back translated into German.
- Updated dependencies [94929c3]
- Updated dependencies [a9141c3]
- Updated dependencies [a9141c3]
- Updated dependencies [a9141c3]
- Updated dependencies [e180281]
- Updated dependencies [5e5fb9e]
  - @prosopo/procaptcha-common@2.17.0
  - @prosopo/locale@3.6.0
  - @prosopo/types@5.10.0
  - @prosopo/util@3.3.11
  - @prosopo/widget-skeleton@2.9.0
  - @prosopo/procaptcha-frictionless@2.18.1
  - @prosopo/dotenv@3.0.57

## 4.5.0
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
  - @prosopo/procaptcha-frictionless@2.18.0
  - @prosopo/locale@3.5.0
  - @prosopo/types@5.9.2

## 4.4.9
### Patch Changes

- Updated dependencies [a22069d]
  - @prosopo/types@5.9.1
  - @prosopo/locale@3.4.4
  - @prosopo/procaptcha-common@2.15.1
  - @prosopo/procaptcha-frictionless@2.17.1

## 4.4.8
### Patch Changes

- Updated dependencies [a606f54]
- Updated dependencies [0f23010]
  - @prosopo/types@5.9.0
  - @prosopo/procaptcha-common@2.15.0
  - @prosopo/procaptcha-frictionless@2.17.0

## 4.4.7
### Patch Changes

- c300bc9: Tests now clear the fake `document` and `window` globals without switching off type checking, so the last `any` suppressions in the bundle's tests are gone. No change to the published code.
- Updated dependencies [be25974]
  - @prosopo/types@5.8.5
  - @prosopo/procaptcha-frictionless@2.16.5
  - @prosopo/procaptcha-common@2.14.2

## 4.4.6
### Patch Changes

- f4e4a83: chore(deps): roll up the open dependabot bumps (react 19.3, mongoose 9.10, @polkadot/util 14, redis 6, cron-parser 5, react-i18next 17 with i18next 26, @scure/base 2, cypress 16, rollup/babel plugin majors, vitest 4.1.11, angular 20.3.28, js-yaml)
- Updated dependencies [f4e4a83]
- Updated dependencies [c386199]
- Updated dependencies [08e2254]
- Updated dependencies [4d45e3d]
- Updated dependencies [d710b7f]
- Updated dependencies [d4e9425]
- Updated dependencies [ae121df]
- Updated dependencies [0be8838]
  - @prosopo/locale@3.4.3
  - @prosopo/procaptcha-common@2.14.1
  - @prosopo/procaptcha-frictionless@2.16.4
  - @prosopo/types@5.8.4
  - @prosopo/util@3.3.10
  - @prosopo/dotenv@3.0.56

## 4.4.5
### Patch Changes

- a4f3696: Let the webpack bundle resolve modules the way node does.
  
  `webpack.config.cjs` had two assumptions that only hold when this repo is the workspace root:
  
  - the `@polkadot/x-textdecoder` and `@polkadot/x-textencoder` aliases were built from a hard-coded `../../node_modules`, and
  - `resolve.modules` was set to every `node_modules` directory found under the repo, to work around the shared config pinning it to this package's own `node_modules` (which switches off the upward walk entirely).
  
  Checked out as a submodule of captcha-private the hoisted install sits a level higher again, so the aliases pointed at a directory that does not exist and the build failed with 19 unresolved `@polkadot/util` imports. Listing every `node_modules` also made each nested install a global resolution root, so a transitive copy such as `@noble/curves`' own `@noble/hashes` could satisfy a bare `@noble/hashes/sha256` and then fail on its exports map.
  
  The aliases are now found by walking up for whichever `node_modules` actually contains them, and `resolve.modules` is webpack's default upward walk. The aliases stay because `@polkadot/extension-dapp`'s nested copy of `@polkadot/util` really is installed without them.
  
  No behaviour change in the emitted bundle; it is the same webpack build, resolving against the same packages. Covered by `bundle:webpack`, which is run in this repo's tests workflow and (now passing) in captcha-private's cache workflow.
- Updated dependencies [028a158]
- Updated dependencies [028a158]
- Updated dependencies [3958046]
- Updated dependencies [864ddde]
- Updated dependencies [028a158]
  - @prosopo/procaptcha-common@2.14.0
  - @prosopo/types@5.8.3
  - @prosopo/procaptcha-frictionless@2.16.3
  - @prosopo/locale@3.4.2

## 4.4.4
### Patch Changes

- Updated dependencies [124784f]
- Updated dependencies [477b4e7]
- Updated dependencies [e4d6f06]
  - @prosopo/procaptcha-common@2.13.3
  - @prosopo/types@5.8.2
  - @prosopo/procaptcha-frictionless@2.16.2

## 4.4.3
### Patch Changes

- Updated dependencies [0c1f301]
- Updated dependencies [32d286d]
  - @prosopo/types@5.8.1
  - @prosopo/procaptcha-common@2.13.2
  - @prosopo/procaptcha-frictionless@2.16.1

## 4.4.2
### Patch Changes

- Updated dependencies [929d99b]
- Updated dependencies [6c5b82f]
- Updated dependencies [934fa5d]
- Updated dependencies [27f525e]
- Updated dependencies [af267c2]
  - @prosopo/types@5.8.0
  - @prosopo/procaptcha-frictionless@2.16.0
  - @prosopo/procaptcha-common@2.13.1

## 4.4.1
### Patch Changes

- Updated dependencies [46cca63]
- Updated dependencies [9e06d72]
  - @prosopo/procaptcha-frictionless@2.15.1

## 4.4.0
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
  - @prosopo/procaptcha-frictionless@2.15.0
  - @prosopo/dotenv@3.0.55

## 4.3.0
### Minor Changes

- 80f73c1: Sites can now control when the widget starts working.
  
  By default the widget runs bot detection, starts the behavioural collectors and calls `/frictionless` as soon as it mounts. Rendering with `data-start-mode="manual"` (or `startMode: "manual"` in the render options) keeps all of that off the page load: the checkbox still appears immediately, at its final size, so nothing shifts, but the widget does nothing else until one of two things happens.
  
  - The site calls `window.procaptcha.start()`, optionally with a widget id, or dispatches a `procaptcha:start` event on `document`. The frictionless flow runs and the widget then waits for a click exactly as it does today.
  - The visitor clicks the checkbox. The frictionless flow runs and whichever challenge the provider chooses opens straight away, carrying that click's position, so the visitor is never asked to click twice.
  
  Both triggers are one-shot: whichever comes first wins and the other is ignored. `window.procaptcha.execute()` also starts a manual widget, opening its challenge immediately. Widgets in the default `auto` mode are unaffected.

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
  - @prosopo/dotenv@3.0.54
  - @prosopo/locale@3.4.1
  - @prosopo/procaptcha-common@2.12.6
  - @prosopo/procaptcha-frictionless@2.14.0
  - @prosopo/types@5.6.0
  - @prosopo/util@3.3.8
  - @prosopo/widget-skeleton@2.8.7

## 4.2.5
### Patch Changes

- Updated dependencies [a62b994]
- Updated dependencies [a447afa]
  - @prosopo/types@5.5.3
  - @prosopo/procaptcha-common@2.12.5
  - @prosopo/procaptcha-frictionless@2.13.23

## 4.2.4
### Patch Changes

- Updated dependencies [458cf17]
  - @prosopo/types@5.5.2
  - @prosopo/procaptcha-common@2.12.4
  - @prosopo/procaptcha-frictionless@2.13.22

## 4.2.3
### Patch Changes

- Updated dependencies [0a88895]
  - @prosopo/types@5.5.1
  - @prosopo/procaptcha-common@2.12.3
  - @prosopo/procaptcha-frictionless@2.13.21

## 4.2.2
### Patch Changes

  - @prosopo/procaptcha-common@2.12.2
  - @prosopo/procaptcha-frictionless@2.13.20

## 4.2.1
### Patch Changes

- Updated dependencies [eb34de6]
  - @prosopo/types@5.5.0
  - @prosopo/procaptcha-common@2.12.1
  - @prosopo/procaptcha-frictionless@2.13.19

## 4.2.0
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
  - @prosopo/procaptcha-frictionless@2.13.18

## 4.1.61
### Patch Changes

- Updated dependencies [b30ad41]
  - @prosopo/types@5.3.0
  - @prosopo/procaptcha-common@2.11.35
  - @prosopo/procaptcha-frictionless@2.13.17

## 4.1.60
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
  - @prosopo/procaptcha-frictionless@2.13.16
  - @prosopo/dotenv@3.0.53

## 4.1.59
### Patch Changes

- Updated dependencies [6411f64]
  - @prosopo/types@5.2.5
  - @prosopo/procaptcha-common@2.11.33
  - @prosopo/procaptcha-frictionless@2.13.15

## 4.1.58
### Patch Changes

- Updated dependencies [c629c01]
  - @prosopo/types@5.2.4
  - @prosopo/procaptcha-common@2.11.32
  - @prosopo/procaptcha-frictionless@2.13.14

## 4.1.57
### Patch Changes

- Updated dependencies [7faca4d]
- Updated dependencies [c971ef7]
  - @prosopo/types@5.2.3
  - @prosopo/procaptcha-common@2.11.31
  - @prosopo/procaptcha-frictionless@2.13.13

## 4.1.56
### Patch Changes

- Updated dependencies [ae475a5]
  - @prosopo/types@5.2.2
  - @prosopo/procaptcha-common@2.11.30
  - @prosopo/procaptcha-frictionless@2.13.12

## 4.1.55
### Patch Changes

- Updated dependencies [35f640f]
  - @prosopo/types@5.2.1
  - @prosopo/procaptcha-frictionless@2.13.11
  - @prosopo/procaptcha-common@2.11.29

## 4.1.54
### Patch Changes

- Updated dependencies [234c737]
  - @prosopo/types@5.2.0
  - @prosopo/procaptcha-common@2.11.28
  - @prosopo/procaptcha-frictionless@2.13.10

## 4.1.53
### Patch Changes

- Updated dependencies [ee5d250]
- Updated dependencies [1214dd3]
  - @prosopo/types@5.1.2
  - @prosopo/procaptcha-frictionless@2.13.9
  - @prosopo/procaptcha-common@2.11.27

## 4.1.52
### Patch Changes

- Updated dependencies [cec44bb]
  - @prosopo/types@5.1.1
  - @prosopo/procaptcha-common@2.11.26
  - @prosopo/procaptcha-frictionless@2.13.8

## 4.1.51
### Patch Changes

- Updated dependencies [0def557]
  - @prosopo/types@5.1.0
  - @prosopo/procaptcha-common@2.11.25
  - @prosopo/procaptcha-frictionless@2.13.7

## 4.1.50
### Patch Changes

- 9f73b93: Make `reset()` remount the widget instead of only tearing it down.
  
  `reset()` unmounted every React root and then called `start()`, which
  re-renders only when the page uses implicit rendering. On an explicitly
  rendered page nothing came back: the widget skeleton is plain DOM created
  outside React, so it stayed on screen with no checkbox inside it, and no fresh
  captcha request was ever made. Callers had to follow every `reset()` with their
  own `render()` to recover.
  
  Widgets are now tracked with the element and render options that produced them,
  so `reset()` can rebuild in place. `render()` returns a widget id, and both
  `reset(widgetId)` and the new `remove(widgetId)` accept one to target a single
  widget; omitting it applies to every widget on the page. `remove()` preserves
  the old teardown-without-remount behaviour for callers that want the widget
  gone. `reset()` no longer calls `start()`, which would have double-rendered
  implicit widgets and attached another `load` listener on every call.
- Updated dependencies [216f8cd]
- Updated dependencies [cc3ffe3]
  - @prosopo/types@5.0.4
  - @prosopo/procaptcha-common@2.11.24
  - @prosopo/procaptcha-frictionless@2.13.6

## 4.1.49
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
  - @prosopo/procaptcha-frictionless@2.13.5
  - @prosopo/dotenv@3.0.52

## 4.1.48
### Patch Changes

- Updated dependencies [d6cb841]
  - @prosopo/types@5.0.2
  - @prosopo/procaptcha-common@2.11.22
  - @prosopo/procaptcha-frictionless@2.13.4

## 4.1.47
### Patch Changes

- 3a77cea: Report why the detector was unavailable instead of swallowing it.
  
  `customDetectBot` wraps provider selection, the assign request and the blob-URL
  import in one `try`, and the `catch` was empty. Falling back is correct — there
  is no bundled detector, so a failure here means the frictionless POST goes out
  with an empty token and the provider decides what to serve. But the reasons are
  not equal: a slow network is routine, whereas a pool bundle that throws on
  import degrades **every** session on that provider to an image captcha, with
  nothing in the client console or the provider logs to say why.
  
  That is not hypothetical. A detector pool built at catcher 3.1.48 emitted
  bundles that died on evaluation with `Class constructor D cannot be invoked
  without 'new'` — an obfuscator seed collision that renamed a class over a live
  binding. Every staging session silently fell back to an image captcha, and the
  only way to find it was to reproduce the blob import by hand in a browser: the
  provider logged a healthy `bundle pool loaded count=20` and served the bundles
  happily, because from its side nothing had failed.
  
  The catch stays broad and the fallback is unchanged; it now `console.error`s
  what it caught, matching how the sibling `procaptcha-common` modules report.
- Updated dependencies [3a77cea]
  - @prosopo/procaptcha-frictionless@2.13.3

## 4.1.46
### Patch Changes

- 5d60541: Stop dropping detector bundles that arrive slowly, which made the frictionless POST go out with an empty token and no `detectorSessionId` — the provider then scored the session at 0 and served a challenge.
  
  `ASSIGN_TIMEOUT_MS` was 2000 ms and covered two legs. The assign POST serves the detector inline (~215 KB gzipped) over a connection that is always cold, because `/healthz` pins a different hostname than the assign target: fresh DNS, TLS and a CORS preflight all had to fit in the budget alongside the download, measured at 6.7s against staging. The cap is now 10 s and applies only to that request; the blob-URL import that parses and evaluates the bundle is untimed, since a timer cannot rescue a stalled main thread and only discards a bundle already in hand.
  
  `render()` and the invisible-button path now start the detector prefetch too. Only implicit render did, so pages using the explicit API — including any page that loads the bundle via dynamic import, where implicit render never runs — assigned a detector inline on the widget's critical path with no prefetch to fall back on.
- Updated dependencies [5d60541]
- Updated dependencies [2aabe73]
- Updated dependencies [bcef918]
  - @prosopo/procaptcha-frictionless@2.13.2
  - @prosopo/types@5.0.1
  - @prosopo/locale@3.2.9
  - @prosopo/dotenv@3.0.51
  - @prosopo/procaptcha-common@2.11.21

## 4.1.45
### Patch Changes

- fa4fedb: Start the detector-bundle assignment at page load instead of after the widget mounts.
  
  Since the detector moved into the provider-served pool, the frictionless flow cannot begin until `/detector/assign` returns. That request was issued by `customDetectBot`, which only runs once React has mounted the widget — so it queued behind the bundle's dynamic-import chain. Measured on the staging demo, `assign` did not leave the browser until **1513 ms**, of which ~700 ms was purely waiting for chunks to arrive in sequence.
  
  Nothing in that request depends on React, i18n or the widget config: it needs the site key (a DOM attribute), the environment (a build-time constant) and the IP-mode flags (DOM attributes). The bundle entry now kicks it off as soon as it has read those, and `customDetectBot` claims the in-flight promise instead of starting its own.
  
  The prefetch is loaded by dynamic import so the provider selector and API client do not land in the entry chunk and delay first paint; the entry grows by ~400 bytes. It is fire-and-forget — a failed prefetch is indistinguishable from no prefetch, and the existing fallback path still resolves a provider itself.
  
  The cache is single-use and keyed on `(environment, ipMode, siteKey)`, so a retry — which is retrying precisely because the pinned pronode failed — re-resolves rather than reusing a stale pin, and a second widget with different flags cannot claim another's assignment.
- Updated dependencies [fa4fedb]
  - @prosopo/procaptcha-frictionless@2.13.1

## 4.1.44
### Patch Changes

- 787017b: Keep util-crypto in the shared browser chunk. Split into its own chunk it
  formed a Rolldown chunk cycle with the fingerprint chunk on the detector-pool
  branch, where the detector is no longer bundled into the widget. Whichever
  chunk evaluated first read the other's module-scope bindings before they were
  assigned, so the widget threw on load ("init_dist is not a function", then
  isHex reading `.test` of undefined) and never defined window.procaptcha.
- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [6f19cde]
- Updated dependencies [2bc8e73]
  - @prosopo/types@5.0.0
  - @prosopo/procaptcha-frictionless@2.13.0
  - @prosopo/widget-skeleton@2.8.5
  - @prosopo/procaptcha-common@2.11.20

## 4.1.43
### Patch Changes

  - @prosopo/procaptcha-common@2.11.19
  - @prosopo/procaptcha-frictionless@2.12.24

## 4.1.42
### Patch Changes

  - @prosopo/procaptcha-frictionless@2.12.23

## 4.1.41
### Patch Changes

- e14fce6: chore(deps): bump vite to 6.4.3 and mongoose to 8.24.1, and adjust types for the mongoose 8.24 Document/ObjectId changes
- Updated dependencies [2c47bb7]
- Updated dependencies [ab3499c]
- Updated dependencies [0e1171c]
- Updated dependencies [103318c]
- Updated dependencies [4cd9035]
- Updated dependencies [8fba211]
- Updated dependencies [270a8d8]
- Updated dependencies [e14fce6]
  - @prosopo/util@3.3.5
  - @prosopo/procaptcha-common@2.11.18
  - @prosopo/locale@3.2.8
  - @prosopo/types@4.10.0
  - @prosopo/dotenv@3.0.50
  - @prosopo/procaptcha-frictionless@2.12.22

## 4.1.40
### Patch Changes

- Updated dependencies [a0cb39e]
  - @prosopo/types@4.9.12
  - @prosopo/procaptcha-common@2.11.17
  - @prosopo/procaptcha-frictionless@2.12.21

## 4.1.39
### Patch Changes

- Updated dependencies [b9ca0e7]
  - @prosopo/types@4.9.11
  - @prosopo/procaptcha-frictionless@2.12.20
  - @prosopo/procaptcha-common@2.11.16

## 4.1.38
### Patch Changes

  - @prosopo/procaptcha-common@2.11.15
  - @prosopo/procaptcha-frictionless@2.12.19

## 4.1.37
### Patch Changes

  - @prosopo/procaptcha-frictionless@2.12.18

## 4.1.36
### Patch Changes

- Updated dependencies [0a4f902]
  - @prosopo/types@4.9.10
  - @prosopo/procaptcha-common@2.11.14
  - @prosopo/procaptcha-frictionless@2.12.17

## 4.1.35
### Patch Changes

- 7272dee: perf(procaptcha-bundle): force `@prosopo/fingerprint` + `@prosopo/fingerprintjs` into a single shared chunk (~220ms main-thread win)
  
  Chrome timeline traces on a heavy page (pimeyes.com) showed **two nearly-identical ~220ms main-thread tasks** dominated by `getContext` / `getParameter` / `getImageData` — Canvas + WebGL fingerprint sources running twice per widget session. Different obfuscated function graphs in each task (`vr → jl → mr` vs `ge → kn → U`) and different chunk URLs (`index-Bty406ZI.js` vs `index-Cewgc2Jv.js`), while `@prosopo/fingerprint/index.ts` deliberately memoises via a module-local `componentsCache` — proof that Vite was inlining `@prosopo/fingerprint` into multiple downstream chunks (the widget bundle for `account.createAccount` → `getFingerprint`, and `procaptcha-pow` for `Manager` → `getFingerprintProof`), giving each chunk its own module instance and its own private cache.
  
  `manualChunks` now routes `packages/fingerprint/dist` + `packages/fingerprintjs/dist` into one shared chunk (per-build opaque name, same pattern as `honeypotChunkName` — no `fingerprint` in the emitted URL). One physical chunk = one module instance = one populated `componentsCache` = one execution of the expensive Canvas + WebGL sources per widget session. Both `getFingerprint` and `getFingerprintProof` now hit the cache on the second call within a session, which was the original design intent.
  
  Measured on staging widget injected into pimeyes.com:
  
  - Before: 2 × ~220ms main-thread long tasks, ~2000 `getContext` self-samples on main
  - After: 0 `getContext` self-samples on main, fingerprint dropped out of the main-thread long-task list entirely
  
  No API change. Opaque chunk name means the emitted URL doesn't leak what's inside (won't help static URL-blocklist scrapers).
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
  - @prosopo/procaptcha-frictionless@2.12.16
  - @prosopo/types@4.9.9
  - @prosopo/procaptcha-common@2.11.13

## 4.1.34
### Patch Changes

- Updated dependencies [d0f3a52]
  - @prosopo/procaptcha-frictionless@2.12.15

## 4.1.33
### Patch Changes

  - @prosopo/procaptcha-common@2.11.12
  - @prosopo/procaptcha-frictionless@2.12.14

## 4.1.32
### Patch Changes

- Updated dependencies [ced80a4]
  - @prosopo/procaptcha-frictionless@2.12.13
  - @prosopo/procaptcha-common@2.11.11

## 4.1.31
### Patch Changes

  - @prosopo/dotenv@3.0.49
  - @prosopo/procaptcha-frictionless@2.12.12
  - @prosopo/procaptcha-common@2.11.10

## 4.1.30
### Patch Changes

- Updated dependencies [85e8857]
  - @prosopo/procaptcha-frictionless@2.12.11
  - @prosopo/types@4.9.8
  - @prosopo/util@3.3.4
  - @prosopo/procaptcha-common@2.11.9
  - @prosopo/dotenv@3.0.48

## 4.1.29
### Patch Changes

- Updated dependencies [8bde5df]
  - @prosopo/types@4.9.7
  - @prosopo/procaptcha-common@2.11.8
  - @prosopo/procaptcha-frictionless@2.12.10

## 4.1.28
### Patch Changes

- Updated dependencies [35d2784]
  - @prosopo/procaptcha-frictionless@2.12.9

## 4.1.27
### Patch Changes

- Updated dependencies [b3f351b]
- Updated dependencies [17bc76e]
  - @prosopo/procaptcha-frictionless@2.12.8
  - @prosopo/procaptcha-common@2.11.7
  - @prosopo/types@4.9.6

## 4.1.26
### Patch Changes

- Updated dependencies [6cb3218]
  - @prosopo/types@4.9.5
  - @prosopo/procaptcha-common@2.11.6
  - @prosopo/procaptcha-frictionless@2.12.7

## 4.1.25
### Patch Changes

- Updated dependencies [de12b31]
- Updated dependencies [770954b]
  - @prosopo/types@4.9.4
  - @prosopo/procaptcha-common@2.11.5
  - @prosopo/procaptcha-frictionless@2.12.6

## 4.1.24
### Patch Changes

- Updated dependencies [18d0287]
  - @prosopo/types@4.9.3
  - @prosopo/procaptcha-frictionless@2.12.5
  - @prosopo/procaptcha-common@2.11.4

## 4.1.23
### Patch Changes

- Updated dependencies [8814425]
  - @prosopo/procaptcha-frictionless@2.12.4

## 4.1.22
### Patch Changes

- Updated dependencies [f9e8c94]
- Updated dependencies [7a434e0]
  - @prosopo/locale@3.2.6
  - @prosopo/types@4.9.2
  - @prosopo/procaptcha-frictionless@2.12.3
  - @prosopo/procaptcha-common@2.11.3

## 4.1.21
### Patch Changes

- Updated dependencies [8986976]
- Updated dependencies [970bca2]
  - @prosopo/types@4.9.1
  - @prosopo/util@3.3.3
  - @prosopo/procaptcha-frictionless@2.12.2
  - @prosopo/procaptcha-common@2.11.2
  - @prosopo/dotenv@3.0.47

## 4.1.20
### Patch Changes

- Updated dependencies [849af99]
- Updated dependencies [6ecc576]
- Updated dependencies [a5ba27b]
- Updated dependencies [619dc9f]
- Updated dependencies [11f1e8c]
- Updated dependencies [b166037]
- Updated dependencies [1111ff2]
  - @prosopo/util@3.3.2
  - @prosopo/widget-skeleton@2.8.4
  - @prosopo/dotenv@3.0.46
  - @prosopo/types@4.9.0
  - @prosopo/procaptcha-common@2.11.1
  - @prosopo/procaptcha-frictionless@2.12.1

## 4.1.19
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
  - @prosopo/procaptcha-frictionless@2.12.0
  - @prosopo/types@4.8.0

## 4.1.18
### Patch Changes

- Updated dependencies [bb98af1]
  - @prosopo/types@4.7.4
  - @prosopo/procaptcha-common@2.10.28
  - @prosopo/procaptcha-frictionless@2.11.11

## 4.1.17
### Patch Changes

- Updated dependencies [89ab6fc]
- Updated dependencies [0f3750b]
  - @prosopo/types@4.7.3
  - @prosopo/procaptcha-common@2.10.27
  - @prosopo/procaptcha-frictionless@2.11.10

## 4.1.16
### Patch Changes

- Updated dependencies [edcd450]
- Updated dependencies [5295c4b]
  - @prosopo/util@3.3.1
  - @prosopo/types@4.7.2
  - @prosopo/locale@3.2.5
  - @prosopo/procaptcha-common@2.10.26
  - @prosopo/procaptcha-frictionless@2.11.9
  - @prosopo/dotenv@3.0.45

## 4.1.15
### Patch Changes

- Updated dependencies [46fedf4]
  - @prosopo/procaptcha-frictionless@2.11.8
  - @prosopo/types@4.7.1
  - @prosopo/procaptcha-common@2.10.25

## 4.1.14
### Patch Changes

- Updated dependencies [3a46191]
- Updated dependencies [dde23e8]
  - @prosopo/types@4.7.0
  - @prosopo/procaptcha-common@2.10.24
  - @prosopo/procaptcha-frictionless@2.11.7

## 4.1.13
### Patch Changes

- Updated dependencies [4626340]
  - @prosopo/types@4.6.1
  - @prosopo/procaptcha-common@2.10.23
  - @prosopo/procaptcha-frictionless@2.11.6

## 4.1.12
### Patch Changes

- Updated dependencies [55b1388]
  - @prosopo/util@3.3.0
  - @prosopo/types@4.6.0
  - @prosopo/procaptcha-common@2.10.22
  - @prosopo/procaptcha-frictionless@2.11.5
  - @prosopo/dotenv@3.0.44

## 4.1.11
### Patch Changes

- Updated dependencies [9b91e85]
- Updated dependencies [c80a05b]
  - @prosopo/types@4.5.0
  - @prosopo/procaptcha-common@2.10.21
  - @prosopo/procaptcha-frictionless@2.11.4

## 4.1.10
### Patch Changes

- Updated dependencies [f69724f]
- Updated dependencies [3973078]
  - @prosopo/types@4.4.1
  - @prosopo/procaptcha-common@2.10.20
  - @prosopo/procaptcha-frictionless@2.11.3

## 4.1.9
### Patch Changes

- Updated dependencies [bc3813d]
- Updated dependencies [4d05e3f]
  - @prosopo/types@4.4.0
  - @prosopo/procaptcha-common@2.10.19
  - @prosopo/procaptcha-frictionless@2.11.2

## 4.1.8
### Patch Changes

- Updated dependencies [b03dad1]
  - @prosopo/types@4.3.1
  - @prosopo/procaptcha-common@2.10.18
  - @prosopo/procaptcha-frictionless@2.11.1

## 4.1.7
### Patch Changes

- Updated dependencies [a1d60db]
- Updated dependencies [2392aaf]
- Updated dependencies [6ca1125]
  - @prosopo/types@4.3.0
  - @prosopo/procaptcha-frictionless@2.11.0
  - @prosopo/util@3.2.15
  - @prosopo/procaptcha-common@2.10.17
  - @prosopo/dotenv@3.0.43

## 4.1.6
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
  - @prosopo/procaptcha-frictionless@2.10.3

## 4.1.5
### Patch Changes

- Updated dependencies [6c26669]
- Updated dependencies [f7f9ec5]
  - @prosopo/types@4.2.1
  - @prosopo/procaptcha-frictionless@2.10.2
  - @prosopo/procaptcha-common@2.10.15

## 4.1.4
### Patch Changes

- 0fd81af: Extract the logger into its own `@prosopo/logger` package, out of `@prosopo/common`. Consumers now import logger symbols from `@prosopo/logger`; `@prosopo/common` no longer re-exports them. Unused `@prosopo/common` dependencies pruned where the only usage was the logger.
- Updated dependencies [0fd81af]
  - @prosopo/dotenv@3.0.42
  - @prosopo/procaptcha-frictionless@2.10.1
  - @prosopo/procaptcha-common@2.10.14

## 4.1.3
### Patch Changes

- Updated dependencies [20cae63]
- Updated dependencies [4d9923e]
  - @prosopo/types@4.2.0
  - @prosopo/procaptcha-frictionless@2.10.0
  - @prosopo/procaptcha-common@2.10.13

## 4.1.2
### Patch Changes

- Updated dependencies [d351362]
  - @prosopo/types@4.1.4
  - @prosopo/procaptcha-common@2.10.12
  - @prosopo/procaptcha-frictionless@2.9.6

## 4.1.1
### Patch Changes

- Updated dependencies [6567ce0]
- Updated dependencies [e2711ae]
- Updated dependencies [5786629]
  - @prosopo/util@3.2.14
  - @prosopo/types@4.1.3
  - @prosopo/locale@3.2.4
  - @prosopo/procaptcha-common@2.10.11
  - @prosopo/procaptcha-frictionless@2.9.5
  - @prosopo/dotenv@3.0.41

## 4.1.0
### Minor Changes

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

### Patch Changes

- Updated dependencies [72a1218]
- Updated dependencies [566c1f6]
  - @prosopo/util@3.2.13
  - @prosopo/widget-skeleton@2.8.3
  - @prosopo/types@4.1.2
  - @prosopo/procaptcha-common@2.10.10
  - @prosopo/procaptcha-frictionless@2.9.4

## 4.0.3
### Patch Changes

- Updated dependencies [53bfd45]
- Updated dependencies [91958da]
  - @prosopo/procaptcha-frictionless@2.9.3
  - @prosopo/procaptcha-common@2.10.9
  - @prosopo/locale@3.2.3
  - @prosopo/types@4.1.1
  - @prosopo/dotenv@3.0.40

## 4.0.2
### Patch Changes

- Updated dependencies [6a741ce]
  - @prosopo/types@4.1.0
  - @prosopo/procaptcha-common@2.10.8
  - @prosopo/procaptcha-frictionless@2.9.2

## 4.0.1
### Patch Changes

- Updated dependencies [cc13a45]
  - @prosopo/procaptcha-frictionless@2.9.1
  - @prosopo/procaptcha-common@2.10.7

## 4.0.0
### Major Changes

- 8bb7286: Move `captchaType` from client (`data-captcha-type` / render-options prop)
  to a server-side site-key setting; the bundle now calls `/frictionless`
  for all flows. Renames the bundle's universal mount component from
  `FrictionlessCaptcha` to `BundleCaptcha` to reflect that it is no longer
  frictionless-specific — the server decides which concrete challenge type
  to render.

### Minor Changes

- d865319: Add puzzle captcha (drag-to-target challenge) as a new captcha type:
  provider endpoints, manager + widget package, types, demo pages, and
  a `puzzleTolerance` site setting.

### Patch Changes

- Updated dependencies [3c0be68]
- Updated dependencies [f9ea09d]
- Updated dependencies [4aae4e6]
- Updated dependencies [4aae4e6]
- Updated dependencies [d865319]
- Updated dependencies [753304b]
- Updated dependencies [8bb7286]
- Updated dependencies [f9ea09d]
- Updated dependencies [4aae4e6]
- Updated dependencies [5f1ae53]
  - @prosopo/types@4.0.0
  - @prosopo/procaptcha-frictionless@2.9.0
  - @prosopo/locale@3.2.2
  - @prosopo/util@3.2.12
  - @prosopo/widget-skeleton@2.8.2
  - @prosopo/procaptcha-common@2.10.6
  - @prosopo/dotenv@3.0.39

## 3.3.31
### Patch Changes

- Updated dependencies [819ed95]
  - @prosopo/procaptcha-frictionless@2.8.62
  - @prosopo/types@3.16.1
  - @prosopo/procaptcha-common@2.10.5
  - @prosopo/procaptcha-pow@2.8.55
  - @prosopo/procaptcha-react@2.9.54

## 3.3.30
### Patch Changes

- Updated dependencies [f6a4402]
- Updated dependencies [99dfb44]
  - @prosopo/types@3.16.0
  - @prosopo/procaptcha-common@2.10.4
  - @prosopo/procaptcha-frictionless@2.8.61
  - @prosopo/procaptcha-pow@2.8.54
  - @prosopo/procaptcha-react@2.9.53

## 3.3.29
### Patch Changes

- Updated dependencies [3e54c0a]
  - @prosopo/types@3.15.0
  - @prosopo/procaptcha-common@2.10.3
  - @prosopo/procaptcha-frictionless@2.8.60
  - @prosopo/procaptcha-pow@2.8.53
  - @prosopo/procaptcha-react@2.9.52

## 3.3.28
### Patch Changes

- Updated dependencies [946a8ba]
- Updated dependencies [5614814]
- Updated dependencies [b94890c]
  - @prosopo/types@3.14.1
  - @prosopo/locale@3.2.1
  - @prosopo/procaptcha-common@2.10.2
  - @prosopo/procaptcha-frictionless@2.8.59
  - @prosopo/procaptcha-pow@2.8.52
  - @prosopo/procaptcha-react@2.9.51
  - @prosopo/dotenv@3.0.38

## 3.3.27
### Patch Changes

- Updated dependencies [06970d2]
- Updated dependencies [fc514dd]
- Updated dependencies [42650db]
- Updated dependencies [dd3e06e]
  - @prosopo/procaptcha-common@2.10.1
  - @prosopo/widget-skeleton@2.8.1
  - @prosopo/locale@3.2.0
  - @prosopo/types@3.14.0
  - @prosopo/procaptcha-frictionless@2.8.58
  - @prosopo/procaptcha-pow@2.8.51
  - @prosopo/procaptcha-react@2.9.50
  - @prosopo/dotenv@3.0.37

## 3.3.26
### Patch Changes

- 49fd2d8: Fixing implicit lang string defined rendering
- Updated dependencies [73df23c]
- Updated dependencies [8139819]
  - @prosopo/procaptcha-common@2.10.0
  - @prosopo/widget-skeleton@2.8.0
  - @prosopo/procaptcha-frictionless@2.8.57
  - @prosopo/procaptcha-pow@2.8.50
  - @prosopo/procaptcha-react@2.9.49
  - @prosopo/dotenv@3.0.36

## 3.3.25
### Patch Changes

- Updated dependencies [a25dffa]
  - @prosopo/util@3.2.11
  - @prosopo/procaptcha-pow@2.8.49
  - @prosopo/procaptcha-react@2.9.48
  - @prosopo/types@3.13.3
  - @prosopo/procaptcha-common@2.9.41
  - @prosopo/procaptcha-frictionless@2.8.56

## 3.3.24
### Patch Changes

- Updated dependencies [346edd7]
  - @prosopo/util@3.2.10
  - @prosopo/procaptcha-pow@2.8.48
  - @prosopo/procaptcha-react@2.9.47
  - @prosopo/types@3.13.2
  - @prosopo/procaptcha-common@2.9.40
  - @prosopo/procaptcha-frictionless@2.8.55

## 3.3.23
### Patch Changes

- Updated dependencies [22bfee7]
- Updated dependencies [20192d2]
  - @prosopo/util@3.2.9
  - @prosopo/widget-skeleton@2.7.14
  - @prosopo/procaptcha-pow@2.8.47
  - @prosopo/procaptcha-react@2.9.46
  - @prosopo/types@3.13.1
  - @prosopo/procaptcha-common@2.9.39
  - @prosopo/procaptcha-frictionless@2.8.54

## 3.3.22
### Patch Changes

- Updated dependencies [e0fb3d6]
- Updated dependencies [e6d9553]
- Updated dependencies [f3f23e3]
  - @prosopo/util@3.2.8
  - @prosopo/types@3.13.0
  - @prosopo/procaptcha-pow@2.8.46
  - @prosopo/procaptcha-react@2.9.45
  - @prosopo/procaptcha-common@2.9.38
  - @prosopo/procaptcha-frictionless@2.8.53

## 3.3.21
### Patch Changes

- Updated dependencies [730c61e]
- Updated dependencies [d5082a9]
- Updated dependencies [e1ea65f]
- Updated dependencies [c316257]
  - @prosopo/procaptcha-frictionless@2.8.52
  - @prosopo/types@3.12.3
  - @prosopo/util@3.2.7
  - @prosopo/procaptcha-common@2.9.37
  - @prosopo/procaptcha-pow@2.8.45
  - @prosopo/procaptcha-react@2.9.44

## 3.3.20
### Patch Changes

- Updated dependencies [adb89a6]
  - @prosopo/locale@3.1.29
  - @prosopo/types@3.12.2
  - @prosopo/util@3.2.6
  - @prosopo/procaptcha-frictionless@2.8.51
  - @prosopo/procaptcha-pow@2.8.44
  - @prosopo/procaptcha-react@2.9.43
  - @prosopo/procaptcha-common@2.9.36
  - @prosopo/dotenv@3.0.35

## 3.3.19
### Patch Changes

  - @prosopo/procaptcha-frictionless@2.8.50

## 3.3.18
### Patch Changes

- Updated dependencies [a90eb54]
  - @prosopo/types@3.12.1
  - @prosopo/dotenv@3.0.34
  - @prosopo/procaptcha-frictionless@2.8.49
  - @prosopo/procaptcha-pow@2.8.43
  - @prosopo/procaptcha-react@2.9.42
  - @prosopo/procaptcha-common@2.9.35

## 3.3.17
### Patch Changes

- 676c5f2: Use HTTPS in developmentwq
- Updated dependencies [676c5f2]
- Updated dependencies [feaca02]
  - @prosopo/types@3.12.0
  - @prosopo/procaptcha-frictionless@2.8.48
  - @prosopo/procaptcha-common@2.9.34
  - @prosopo/procaptcha-pow@2.8.42
  - @prosopo/procaptcha-react@2.9.41

## 3.3.16
### Patch Changes

- 8148587: Clustering
- Updated dependencies [8148587]
  - @prosopo/types@3.11.1
  - @prosopo/procaptcha-frictionless@2.8.47
  - @prosopo/procaptcha-common@2.9.33
  - @prosopo/procaptcha-pow@2.8.41
  - @prosopo/procaptcha-react@2.9.40

## 3.3.15
### Patch Changes

  - @prosopo/procaptcha-frictionless@2.8.46

## 3.3.14
### Patch Changes

- Updated dependencies [7f6ffc5]
  - @prosopo/types@3.11.0
  - @prosopo/procaptcha-react@2.9.39
  - @prosopo/procaptcha-common@2.9.32
  - @prosopo/procaptcha-frictionless@2.8.45
  - @prosopo/procaptcha-pow@2.8.40

## 3.3.13
### Patch Changes

  - @prosopo/procaptcha-frictionless@2.8.44

## 3.3.12
### Patch Changes

- Updated dependencies [93fa086]
  - @prosopo/types@3.10.2
  - @prosopo/procaptcha-frictionless@2.8.43
  - @prosopo/procaptcha-common@2.9.31
  - @prosopo/procaptcha-pow@2.8.39
  - @prosopo/procaptcha-react@2.9.38

## 3.3.11
### Patch Changes

- Updated dependencies [cde7550]
  - @prosopo/types@3.10.1
  - @prosopo/procaptcha-common@2.9.30
  - @prosopo/procaptcha-frictionless@2.8.42
  - @prosopo/procaptcha-pow@2.8.38
  - @prosopo/procaptcha-react@2.9.37

## 3.3.10
### Patch Changes

- Updated dependencies [ad6d622]
  - @prosopo/types@3.10.0
  - @prosopo/procaptcha-common@2.9.29
  - @prosopo/procaptcha-frictionless@2.8.41
  - @prosopo/procaptcha-pow@2.8.37
  - @prosopo/procaptcha-react@2.9.36

## 3.3.9
### Patch Changes

- Updated dependencies [ff58a70]
- Updated dependencies [592adf1]
  - @prosopo/types@3.9.0
  - @prosopo/procaptcha-react@2.9.35
  - @prosopo/procaptcha-pow@2.8.36
  - @prosopo/procaptcha-common@2.9.28
  - @prosopo/procaptcha-frictionless@2.8.40

## 3.3.8
### Patch Changes

  - @prosopo/procaptcha-react@2.9.34
  - @prosopo/procaptcha-frictionless@2.8.39

## 3.3.7
### Patch Changes

- Updated dependencies [d2431cd]
  - @prosopo/types@3.8.4
  - @prosopo/procaptcha-common@2.9.27
  - @prosopo/procaptcha-frictionless@2.8.38
  - @prosopo/procaptcha-pow@2.8.35
  - @prosopo/procaptcha-react@2.9.33

## 3.3.6
### Patch Changes

  - @prosopo/procaptcha-react@2.9.32
  - @prosopo/procaptcha-frictionless@2.8.37

## 3.3.5
### Patch Changes

- Updated dependencies [bd6995b]
  - @prosopo/types@3.8.3
  - @prosopo/procaptcha-frictionless@2.8.36
  - @prosopo/procaptcha-common@2.9.26
  - @prosopo/procaptcha-pow@2.8.34
  - @prosopo/procaptcha-react@2.9.31

## 3.3.4
### Patch Changes

- Updated dependencies [9633e58]
  - @prosopo/types@3.8.2
  - @prosopo/procaptcha-common@2.9.25
  - @prosopo/procaptcha-frictionless@2.8.35
  - @prosopo/procaptcha-pow@2.8.33
  - @prosopo/procaptcha-react@2.9.30

## 3.3.3
### Patch Changes

- Updated dependencies [f52a5c1]
  - @prosopo/types@3.8.1
  - @prosopo/procaptcha-common@2.9.24
  - @prosopo/procaptcha-frictionless@2.8.34
  - @prosopo/procaptcha-pow@2.8.32
  - @prosopo/procaptcha-react@2.9.29

## 3.3.2
### Patch Changes

  - @prosopo/procaptcha-react@2.9.28
  - @prosopo/procaptcha-frictionless@2.8.33

## 3.3.1
### Patch Changes

  - @prosopo/procaptcha-frictionless@2.8.32

## 3.3.0
### Minor Changes

- 1ee3d80: More API fixes
- 6a4d57d: Move account creation into worker

### Patch Changes

- 0a38892: feat/cross-os-testing
- a8faa9a: bump license year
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
  - @prosopo/procaptcha-pow@2.8.31
  - @prosopo/util@3.2.5
  - @prosopo/procaptcha-common@2.9.23
  - @prosopo/types@3.8.0
  - @prosopo/procaptcha-frictionless@2.8.31
  - @prosopo/procaptcha-react@2.9.27
  - @prosopo/widget-skeleton@2.7.13
  - @prosopo/dotenv@3.0.33
  - @prosopo/locale@3.1.28

## 3.2.18
### Patch Changes

  - @prosopo/procaptcha-react@2.9.26
  - @prosopo/procaptcha-frictionless@2.8.30

## 3.2.17
### Patch Changes

  - @prosopo/procaptcha-frictionless@2.8.29

## 3.2.16
### Patch Changes

  - @prosopo/procaptcha-react@2.9.25
  - @prosopo/procaptcha-frictionless@2.8.28

## 3.2.15
### Patch Changes

- caf53e2: Async user creation
- Updated dependencies [caf53e2]
  - @prosopo/procaptcha-frictionless@2.8.27

## 3.2.14
### Patch Changes

  - @prosopo/procaptcha-frictionless@2.8.26

## 3.2.13
### Patch Changes

- Updated dependencies [141e462]
  - @prosopo/procaptcha-pow@2.8.30
  - @prosopo/types@3.7.2
  - @prosopo/procaptcha-common@2.9.22
  - @prosopo/procaptcha-frictionless@2.8.25
  - @prosopo/procaptcha-react@2.9.24

## 3.2.12
### Patch Changes

- Updated dependencies [345b25b]
  - @prosopo/procaptcha-pow@2.8.29
  - @prosopo/types@3.7.1
  - @prosopo/procaptcha-frictionless@2.8.24
  - @prosopo/procaptcha-common@2.9.21
  - @prosopo/procaptcha-react@2.9.23

## 3.2.11
### Patch Changes

- Updated dependencies [ce70a2b]
- Updated dependencies [c2b940f]
- Updated dependencies [f6b5094]
- Updated dependencies [e01227b]
  - @prosopo/types@3.7.0
  - @prosopo/locale@3.1.27
  - @prosopo/procaptcha-common@2.9.20
  - @prosopo/procaptcha-frictionless@2.8.23
  - @prosopo/procaptcha-pow@2.8.28
  - @prosopo/procaptcha-react@2.9.22
  - @prosopo/dotenv@3.0.32

## 3.2.10
### Patch Changes

- 7d5eb3f: bump
- Updated dependencies [7d5eb3f]
  - @prosopo/dotenv@3.0.31
  - @prosopo/locale@3.1.26
  - @prosopo/procaptcha-common@2.9.19
  - @prosopo/procaptcha-frictionless@2.8.22
  - @prosopo/procaptcha-pow@2.8.27
  - @prosopo/procaptcha-react@2.9.21
  - @prosopo/types@3.6.4
  - @prosopo/util@3.2.4
  - @prosopo/widget-skeleton@2.7.12

## 3.2.9
### Patch Changes

- 93d92a7: little bump for publish all
- Updated dependencies [93d92a7]
  - @prosopo/dotenv@3.0.30
  - @prosopo/locale@3.1.25
  - @prosopo/procaptcha-common@2.9.18
  - @prosopo/procaptcha-frictionless@2.8.21
  - @prosopo/procaptcha-pow@2.8.26
  - @prosopo/procaptcha-react@2.9.20
  - @prosopo/types@3.6.3
  - @prosopo/util@3.2.3
  - @prosopo/widget-skeleton@2.7.11

## 3.2.8
### Patch Changes

- 8ee8434: bump node engines to 24 and npm version to 11
- cfee479: make @prosopo/config a dev dep
- Updated dependencies [8ee8434]
- Updated dependencies [cfee479]
  - @prosopo/procaptcha-frictionless@2.8.20
  - @prosopo/procaptcha-common@2.9.17
  - @prosopo/procaptcha-react@2.9.19
  - @prosopo/widget-skeleton@2.7.10
  - @prosopo/procaptcha-pow@2.8.25
  - @prosopo/dotenv@3.0.29
  - @prosopo/locale@3.1.24
  - @prosopo/types@3.6.2
  - @prosopo/util@3.2.2

## 3.2.7
### Patch Changes

- e926831: mega mini bump for all to trigger publish all
- Updated dependencies [e926831]
  - @prosopo/config@3.1.23
  - @prosopo/dotenv@3.0.28
  - @prosopo/locale@3.1.23
  - @prosopo/procaptcha-common@2.9.16
  - @prosopo/procaptcha-frictionless@2.8.19
  - @prosopo/procaptcha-pow@2.8.24
  - @prosopo/procaptcha-react@2.9.18
  - @prosopo/types@3.6.1
  - @prosopo/util@3.2.1
  - @prosopo/widget-skeleton@2.7.9

## 3.2.6
### Patch Changes

- Updated dependencies [9128d5e]
- Updated dependencies [9128d5e]
  - @prosopo/procaptcha-common@2.9.15
  - @prosopo/procaptcha-frictionless@2.8.18
  - @prosopo/procaptcha-pow@2.8.23
  - @prosopo/procaptcha-react@2.9.17

## 3.2.5
### Patch Changes

  - @prosopo/procaptcha-react@2.9.16
  - @prosopo/procaptcha-frictionless@2.8.17

## 3.2.4
### Patch Changes

  - @prosopo/procaptcha-react@2.9.15
  - @prosopo/procaptcha-frictionless@2.8.16

## 3.2.3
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
  - @prosopo/procaptcha-frictionless@2.8.15
  - @prosopo/procaptcha-common@2.9.14
  - @prosopo/procaptcha-react@2.9.14
  - @prosopo/widget-skeleton@2.7.8
  - @prosopo/procaptcha-pow@2.8.22
  - @prosopo/dotenv@3.0.27
  - @prosopo/locale@3.1.22
  - @prosopo/config@3.1.22

## 3.2.2
### Patch Changes

- 0699e28: Release in production mode
- Updated dependencies [8f1773a]
  - @prosopo/types@3.5.11
  - @prosopo/procaptcha-common@2.9.13
  - @prosopo/procaptcha-frictionless@2.8.14
  - @prosopo/procaptcha-pow@2.8.21
  - @prosopo/procaptcha-react@2.9.13

## 3.2.1
### Patch Changes

- Updated dependencies [cb8ab85]
  - @prosopo/procaptcha-frictionless@2.8.13
  - @prosopo/types@3.5.10
  - @prosopo/procaptcha-common@2.9.12
  - @prosopo/procaptcha-pow@2.8.20
  - @prosopo/procaptcha-react@2.9.12

## 3.2.0
### Minor Changes

- 6e69716: Add procaptcha:ready event to signal when window.procaptcha is available

### Patch Changes

- Updated dependencies [43907e8]
- Updated dependencies [005ce66]
- Updated dependencies [7101036]
  - @prosopo/types@3.5.9
  - @prosopo/util@3.1.7
  - @prosopo/procaptcha-common@2.9.11
  - @prosopo/procaptcha-frictionless@2.8.12
  - @prosopo/procaptcha-pow@2.8.19
  - @prosopo/procaptcha-react@2.9.11

## 3.1.11
### Patch Changes

- Updated dependencies [e5c259d]
  - @prosopo/types@3.5.8
  - @prosopo/procaptcha-frictionless@2.8.11
  - @prosopo/procaptcha-common@2.9.10
  - @prosopo/procaptcha-pow@2.8.18
  - @prosopo/procaptcha-react@2.9.10

## 3.1.10
### Patch Changes

- Updated dependencies [b8185a4]
  - @prosopo/config@3.1.21
  - @prosopo/procaptcha-frictionless@2.8.10
  - @prosopo/procaptcha-pow@2.8.17
  - @prosopo/dotenv@3.0.26
  - @prosopo/procaptcha-react@2.9.9
  - @prosopo/locale@3.1.21
  - @prosopo/procaptcha-common@2.9.9
  - @prosopo/types@3.5.7
  - @prosopo/util@3.1.6
  - @prosopo/widget-skeleton@2.7.7

## 3.1.9
### Patch Changes

- Updated dependencies [5d11a81]
  - @prosopo/types@3.5.6
  - @prosopo/procaptcha-common@2.9.8
  - @prosopo/procaptcha-frictionless@2.8.9
  - @prosopo/procaptcha-pow@2.8.16
  - @prosopo/procaptcha-react@2.9.8

## 3.1.8
### Patch Changes

- Updated dependencies [494c5a8]
  - @prosopo/types@3.5.5
  - @prosopo/procaptcha-common@2.9.7
  - @prosopo/procaptcha-frictionless@2.8.8
  - @prosopo/procaptcha-pow@2.8.15
  - @prosopo/procaptcha-react@2.9.7

## 3.1.7
### Patch Changes

- Updated dependencies [08ff50f]
  - @prosopo/types@3.5.4
  - @prosopo/procaptcha-common@2.9.6
  - @prosopo/procaptcha-frictionless@2.8.7
  - @prosopo/procaptcha-pow@2.8.14
  - @prosopo/procaptcha-react@2.9.6

## 3.1.6
### Patch Changes

- Updated dependencies [1e3a838]
  - @prosopo/config@3.1.20
  - @prosopo/procaptcha-common@2.9.5
  - @prosopo/procaptcha-frictionless@2.8.6
  - @prosopo/dotenv@3.0.25
  - @prosopo/locale@3.1.20
  - @prosopo/procaptcha-pow@2.8.13
  - @prosopo/procaptcha-react@2.9.5
  - @prosopo/types@3.5.3
  - @prosopo/util@3.1.5
  - @prosopo/widget-skeleton@2.7.6

## 3.1.5
### Patch Changes

- 5659b24: Release 3.4.4
- Updated dependencies [5659b24]
  - @prosopo/procaptcha-frictionless@2.8.5
  - @prosopo/procaptcha-common@2.9.4
  - @prosopo/procaptcha-react@2.9.4
  - @prosopo/widget-skeleton@2.7.5
  - @prosopo/procaptcha-pow@2.8.12
  - @prosopo/dotenv@3.0.24
  - @prosopo/locale@3.1.19
  - @prosopo/types@3.5.2
  - @prosopo/util@3.1.4
  - @prosopo/config@3.1.19

## 3.1.4
### Patch Changes

- 50c4120: Release 3.4.3
- Updated dependencies [52cd544]
- Updated dependencies [c72ecbd]
- Updated dependencies [b117ba3]
- Updated dependencies [50c4120]
  - @prosopo/procaptcha-frictionless@2.8.4
  - @prosopo/types@3.5.1
  - @prosopo/dotenv@3.0.23
  - @prosopo/procaptcha-common@2.9.3
  - @prosopo/procaptcha-react@2.9.3
  - @prosopo/widget-skeleton@2.7.4
  - @prosopo/procaptcha-pow@2.8.11
  - @prosopo/locale@3.1.18
  - @prosopo/util@3.1.3
  - @prosopo/config@3.1.18

## 3.1.3
### Patch Changes

- 618703f: Release 3.4.2
- Updated dependencies [618703f]
- Updated dependencies [e20ad6b]
  - @prosopo/procaptcha-frictionless@2.8.3
  - @prosopo/procaptcha-common@2.9.2
  - @prosopo/procaptcha-react@2.9.2
  - @prosopo/widget-skeleton@2.7.3
  - @prosopo/procaptcha-pow@2.8.10
  - @prosopo/dotenv@3.0.22
  - @prosopo/locale@3.1.17
  - @prosopo/types@3.5.0
  - @prosopo/util@3.1.2
  - @prosopo/config@3.1.17

## 3.1.2
### Patch Changes

- 11303d9: Release 3.4.0
- 18cb28b: Release 3.4.1
- Updated dependencies [11303d9]
- Updated dependencies [18cb28b]
- Updated dependencies [11303d9]
  - @prosopo/procaptcha-frictionless@2.8.2
  - @prosopo/procaptcha-common@2.9.1
  - @prosopo/procaptcha-react@2.9.1
  - @prosopo/widget-skeleton@2.7.2
  - @prosopo/procaptcha-pow@2.8.9
  - @prosopo/dotenv@3.0.21
  - @prosopo/locale@3.1.16
  - @prosopo/types@3.4.1
  - @prosopo/util@3.1.1
  - @prosopo/config@3.1.16

## 3.1.1
### Patch Changes

- f3f7aec: Release 3.4.0
- Updated dependencies [f3f7aec]
- Updated dependencies [6768f14]
  - @prosopo/procaptcha-frictionless@2.8.1
  - @prosopo/procaptcha-common@2.9.0
  - @prosopo/procaptcha-react@2.9.0
  - @prosopo/widget-skeleton@2.7.1
  - @prosopo/procaptcha-pow@2.8.8
  - @prosopo/dotenv@3.0.20
  - @prosopo/locale@3.1.15
  - @prosopo/types@3.4.0
  - @prosopo/util@3.1.0
  - @prosopo/config@3.1.15

## 3.1.0
### Minor Changes

- 97edf3f: Adding dom manip checks

### Patch Changes

- Release 3.3.1
- 0824221: Release 3.2.4
- Updated dependencies [97edf3f]
- Updated dependencies
- Updated dependencies [0824221]
  - @prosopo/procaptcha-frictionless@2.8.0
  - @prosopo/widget-skeleton@2.7.0
  - @prosopo/types@3.3.0
  - @prosopo/procaptcha-common@2.8.7
  - @prosopo/procaptcha-react@2.8.7
  - @prosopo/procaptcha-pow@2.8.7
  - @prosopo/dotenv@3.0.19
  - @prosopo/locale@3.1.14
  - @prosopo/util@3.0.17
  - @prosopo/config@3.1.14

## 3.0.27
### Patch Changes

- 008d112: Release 3.3.0
- Updated dependencies [509be28]
- Updated dependencies [008d112]
  - @prosopo/types@3.2.1
  - @prosopo/procaptcha-frictionless@2.7.6
  - @prosopo/procaptcha-common@2.8.6
  - @prosopo/procaptcha-react@2.8.6
  - @prosopo/widget-skeleton@2.6.14
  - @prosopo/procaptcha-pow@2.8.6
  - @prosopo/dotenv@3.0.18
  - @prosopo/locale@3.1.13
  - @prosopo/util@3.0.16
  - @prosopo/config@3.1.13

## 3.0.26
### Patch Changes

- 0824221: Release 3.2.4
- Updated dependencies [cf48565]
- Updated dependencies [0824221]
  - @prosopo/types@3.2.0
  - @prosopo/procaptcha-frictionless@2.7.5
  - @prosopo/procaptcha-common@2.8.5
  - @prosopo/procaptcha-react@2.8.5
  - @prosopo/widget-skeleton@2.6.13
  - @prosopo/procaptcha-pow@2.8.5
  - @prosopo/dotenv@3.0.17
  - @prosopo/locale@3.1.12
  - @prosopo/util@3.0.15
  - @prosopo/config@3.1.12

## 3.0.25
### Patch Changes

- 0d1a33e: Adding ipcomparison service with user features
- 1a23649: Release 3.2.3
- Updated dependencies [0d1a33e]
- Updated dependencies [0d1a33e]
- Updated dependencies [1a23649]
  - @prosopo/locale@3.1.11
  - @prosopo/types@3.1.4
  - @prosopo/procaptcha-frictionless@2.7.4
  - @prosopo/procaptcha-common@2.8.4
  - @prosopo/procaptcha-react@2.8.4
  - @prosopo/widget-skeleton@2.6.12
  - @prosopo/procaptcha-pow@2.8.4
  - @prosopo/dotenv@3.0.16
  - @prosopo/util@3.0.14
  - @prosopo/config@3.1.11

## 3.0.24
### Patch Changes

- 657a827: Release 3.2.2
- Updated dependencies [657a827]
  - @prosopo/procaptcha-frictionless@2.7.3
  - @prosopo/procaptcha-common@2.8.3
  - @prosopo/procaptcha-react@2.8.3
  - @prosopo/widget-skeleton@2.6.11
  - @prosopo/procaptcha-pow@2.8.3
  - @prosopo/dotenv@3.0.15
  - @prosopo/locale@3.1.10
  - @prosopo/types@3.1.3
  - @prosopo/util@3.0.13
  - @prosopo/config@3.1.10

## 3.0.23
### Patch Changes

- 4440947: fix type-only tsc compilation
- 7bdaca6: Release 3.2.1
- Updated dependencies [4440947]
- Updated dependencies [7bdaca6]
- Updated dependencies [809b984]
- Updated dependencies [1249ce0]
- Updated dependencies [809b984]
  - @prosopo/procaptcha-frictionless@2.7.2
  - @prosopo/procaptcha-common@2.8.2
  - @prosopo/procaptcha-react@2.8.2
  - @prosopo/widget-skeleton@2.6.10
  - @prosopo/procaptcha-pow@2.8.2
  - @prosopo/dotenv@3.0.14
  - @prosopo/locale@3.1.9
  - @prosopo/types@3.1.2
  - @prosopo/util@3.0.12
  - @prosopo/config@3.1.9

## 3.0.22
### Patch Changes

- 6fe8570: Release 3.2.0
- Updated dependencies [1f980c4]
- Updated dependencies [6fe8570]
  - @prosopo/types@3.1.1
  - @prosopo/procaptcha-frictionless@2.7.1
  - @prosopo/procaptcha-common@2.8.1
  - @prosopo/procaptcha-react@2.8.1
  - @prosopo/widget-skeleton@2.6.9
  - @prosopo/procaptcha-pow@2.8.1
  - @prosopo/dotenv@3.0.13
  - @prosopo/locale@3.1.8
  - @prosopo/util@3.0.11
  - @prosopo/config@3.1.8

## 3.0.21
### Patch Changes

- f304be9: Release 3.1.13
- Updated dependencies [f304be9]
- Updated dependencies [8bdc7f0]
  - @prosopo/procaptcha-frictionless@2.7.0
  - @prosopo/procaptcha-common@2.8.0
  - @prosopo/procaptcha-react@2.8.0
  - @prosopo/widget-skeleton@2.6.8
  - @prosopo/procaptcha-pow@2.8.0
  - @prosopo/dotenv@3.0.12
  - @prosopo/locale@3.1.7
  - @prosopo/types@3.1.0
  - @prosopo/util@3.0.10
  - @prosopo/config@3.1.7

## 3.0.20
### Patch Changes

- 9eed772: Release 3.1.12
- a07db04: Release 3.1.12
- Updated dependencies [b4442f0]
- Updated dependencies [9eed772]
- Updated dependencies [a07db04]
- Updated dependencies [ebb0168]
  - @prosopo/procaptcha-react@2.7.0
  - @prosopo/procaptcha-frictionless@2.6.39
  - @prosopo/procaptcha-pow@2.7.25
  - @prosopo/config@3.1.6
  - @prosopo/util@3.0.9
  - @prosopo/dotenv@3.0.11
  - @prosopo/locale@3.1.6
  - @prosopo/procaptcha-common@2.7.18
  - @prosopo/types@3.0.10
  - @prosopo/widget-skeleton@2.6.7

## 3.0.19
### Patch Changes

  - @prosopo/procaptcha-frictionless@2.6.38
  - @prosopo/procaptcha-pow@2.7.24
  - @prosopo/procaptcha-react@2.6.38

## 3.0.18
### Patch Changes

- 6960643: lint detect missing and unneccessary imports
- 3663edb: Fixing and re enabling tests marked as skip
- Updated dependencies [d8e855c]
- Updated dependencies [6960643]
  - @prosopo/locale@3.1.5
  - @prosopo/procaptcha-frictionless@2.6.37
  - @prosopo/procaptcha-common@2.7.17
  - @prosopo/procaptcha-react@2.6.37
  - @prosopo/widget-skeleton@2.6.6
  - @prosopo/procaptcha-pow@2.7.23
  - @prosopo/dotenv@3.0.10
  - @prosopo/types@3.0.9
  - @prosopo/util@3.0.8

## 3.0.17
### Patch Changes

- 30e7d4d: Fixing coverage report and more damn linting
- Updated dependencies [30e7d4d]
- Updated dependencies [857c614]
  - @prosopo/procaptcha-frictionless@2.6.36
  - @prosopo/procaptcha-react@2.6.36
  - @prosopo/procaptcha-pow@2.7.22
  - @prosopo/config@3.1.5
  - @prosopo/common@3.1.4
  - @prosopo/dotenv@3.0.9
  - @prosopo/locale@3.1.4
  - @prosopo/types@3.0.8
  - @prosopo/util@3.0.7
  - @prosopo/util-crypto@13.5.6
  - @prosopo/widget-skeleton@2.6.5

## 3.0.16
### Patch Changes

- 1f3a02f: Release 3.1.8
- Updated dependencies [1f3a02f]
  - @prosopo/procaptcha-frictionless@2.6.35
  - @prosopo/procaptcha-react@2.6.35
  - @prosopo/procaptcha-pow@2.7.21

## 3.0.15
### Patch Changes

- 926df8a: lint
- Updated dependencies [926df8a]
  - @prosopo/procaptcha-frictionless@2.6.34
  - @prosopo/procaptcha-react@2.6.34
  - @prosopo/procaptcha-pow@2.7.20

## 3.0.14
### Patch Changes

- Updated dependencies [44ffda2]
- Updated dependencies [a49b538]
  - @prosopo/config@3.1.4
  - @prosopo/common@3.1.3
  - @prosopo/dotenv@3.0.8
  - @prosopo/locale@3.1.3
  - @prosopo/procaptcha-frictionless@2.6.33
  - @prosopo/procaptcha-pow@2.7.19
  - @prosopo/procaptcha-react@2.6.33
  - @prosopo/types@3.0.7
  - @prosopo/util@3.0.6
  - @prosopo/util-crypto@13.5.5
  - @prosopo/widget-skeleton@2.6.4

## 3.0.13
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
  - @prosopo/procaptcha-frictionless@2.6.32
  - @prosopo/procaptcha-react@2.6.32
  - @prosopo/widget-skeleton@2.6.3
  - @prosopo/procaptcha-pow@2.7.18
  - @prosopo/common@3.1.2
  - @prosopo/dotenv@3.0.7
  - @prosopo/types@3.0.6
  - @prosopo/config@3.1.3
  - @prosopo/util-crypto@13.5.4
  - @prosopo/locale@3.1.2
  - @prosopo/util@3.0.5

## 3.0.12
### Patch Changes

- eb71691: configure typecheck before bundle for vue packages
- eb71691: make typecheck script always recompile
- Updated dependencies [eb71691]
- Updated dependencies [eb71691]
  - @prosopo/procaptcha-frictionless@2.6.31
  - @prosopo/procaptcha-react@2.6.31
  - @prosopo/widget-skeleton@2.6.2
  - @prosopo/procaptcha-pow@2.7.17
  - @prosopo/util-crypto@13.5.3
  - @prosopo/common@3.1.1
  - @prosopo/dotenv@3.0.6
  - @prosopo/locale@3.1.1
  - @prosopo/types@3.0.5
  - @prosopo/util@3.0.4
  - @prosopo/config@3.1.2

## 3.0.11
### Patch Changes

  - @prosopo/procaptcha-pow@2.7.16
  - @prosopo/procaptcha-react@2.6.30
  - @prosopo/procaptcha-frictionless@2.6.30

## 3.0.10
### Patch Changes

- 3573f0b: fix npm scripts bundle command
- 3573f0b: build using vite, typecheck using tsc
- efd8102: Add tests for unwrap error helper
- 3573f0b: standardise all vite based npm scripts for bundling
- Updated dependencies [52dbf21]
- Updated dependencies [93d5e50]
- Updated dependencies [3573f0b]
- Updated dependencies [8a64429]
- Updated dependencies [3573f0b]
- Updated dependencies [efd8102]
- Updated dependencies [93d5e50]
- Updated dependencies [63519d7]
- Updated dependencies [f29fc7e]
- Updated dependencies [3573f0b]
- Updated dependencies [2d0dd8a]
- Updated dependencies [6d604ad]
  - @prosopo/util@3.0.3
  - @prosopo/widget-skeleton@2.6.1
  - @prosopo/util-crypto@13.5.2
  - @prosopo/locale@3.1.0
  - @prosopo/types@3.0.4
  - @prosopo/procaptcha-frictionless@2.6.29
  - @prosopo/procaptcha-react@2.6.29
  - @prosopo/procaptcha-pow@2.7.15
  - @prosopo/common@3.1.0
  - @prosopo/dotenv@3.0.5
  - @prosopo/config@3.1.1

## 3.0.9
### Patch Changes

  - @prosopo/procaptcha-pow@2.7.14
  - @prosopo/procaptcha-react@2.6.28
  - @prosopo/procaptcha-frictionless@2.6.28

## 3.0.8
### Patch Changes

  - @prosopo/procaptcha-pow@2.7.13
  - @prosopo/procaptcha-react@2.6.27
  - @prosopo/procaptcha-frictionless@2.6.27

## 3.0.7
### Patch Changes

  - @prosopo/procaptcha-pow@2.7.12
  - @prosopo/procaptcha-react@2.6.26
  - @prosopo/procaptcha-frictionless@2.6.26

## 3.0.6
### Patch Changes

- Updated dependencies [b0d7207]
  - @prosopo/types@3.0.3
  - @prosopo/procaptcha-frictionless@2.6.25
  - @prosopo/procaptcha-pow@2.7.11
  - @prosopo/procaptcha-react@2.6.25

## 3.0.5
### Patch Changes

  - @prosopo/dotenv@3.0.4
  - @prosopo/procaptcha-frictionless@2.6.24
  - @prosopo/procaptcha-pow@2.7.10
  - @prosopo/procaptcha-react@2.6.24
  - @prosopo/util@3.0.2

## 3.0.4
### Patch Changes

  - @prosopo/dotenv@3.0.3
  - @prosopo/procaptcha-frictionless@2.6.23
  - @prosopo/procaptcha-pow@2.7.9
  - @prosopo/procaptcha-react@2.6.23
  - @prosopo/util@3.0.1

## 3.0.3
### Patch Changes

- Updated dependencies [f682f0c]
  - @prosopo/locale@3.0.2
  - @prosopo/types@3.0.2
  - @prosopo/common@3.0.2
  - @prosopo/procaptcha-frictionless@2.6.22
  - @prosopo/procaptcha-pow@2.7.8
  - @prosopo/procaptcha-react@2.6.22
  - @prosopo/dotenv@3.0.2

## 3.0.2
### Patch Changes

- Updated dependencies [87bd9bc]
  - @prosopo/locale@3.0.1
  - @prosopo/common@3.0.1
  - @prosopo/procaptcha-frictionless@2.6.21
  - @prosopo/procaptcha-pow@2.7.7
  - @prosopo/procaptcha-react@2.6.21
  - @prosopo/types@3.0.1
  - @prosopo/dotenv@3.0.1

## 3.0.1
### Patch Changes

  - @prosopo/procaptcha-pow@2.7.6
  - @prosopo/procaptcha-react@2.6.20
  - @prosopo/procaptcha-frictionless@2.6.20

## 3.0.0
### Major Changes

- 64b5bcd: Access Controls

### Patch Changes

- Updated dependencies [64b5bcd]
  - @prosopo/common@3.0.0
  - @prosopo/dotenv@3.0.0
  - @prosopo/locale@3.0.0
  - @prosopo/types@3.0.0
  - @prosopo/util@3.0.0
  - @prosopo/procaptcha-frictionless@2.6.19
  - @prosopo/procaptcha-pow@2.7.5
  - @prosopo/procaptcha-react@2.6.19

## 2.7.4
### Patch Changes

- Updated dependencies [aee3efe]
  - @prosopo/types@2.10.0
  - @prosopo/procaptcha-frictionless@2.6.18
  - @prosopo/procaptcha-pow@2.7.4
  - @prosopo/procaptcha-react@2.6.18

## 2.7.3
### Patch Changes

- 86c22b8: structured logging
- Updated dependencies [86c22b8]
  - @prosopo/procaptcha-frictionless@2.6.17
  - @prosopo/procaptcha-react@2.6.17
  - @prosopo/procaptcha-pow@2.7.3
  - @prosopo/util-crypto@13.5.1
  - @prosopo/common@2.7.2
  - @prosopo/dotenv@2.6.4
  - @prosopo/types@2.9.1
  - @prosopo/util@2.6.1

## 2.7.2
### Patch Changes

  - @prosopo/procaptcha-pow@2.7.2
  - @prosopo/procaptcha-react@2.6.16
  - @prosopo/procaptcha-frictionless@2.6.16

## 2.7.1
### Patch Changes

- Updated dependencies [30bb383]
  - @prosopo/util-crypto@13.5.0
  - @prosopo/types@2.9.0
  - @prosopo/common@2.7.1
  - @prosopo/procaptcha-frictionless@2.6.15
  - @prosopo/procaptcha-pow@2.7.1
  - @prosopo/procaptcha-react@2.6.15
  - @prosopo/dotenv@2.6.3

## 2.7.0
### Minor Changes

- 8f0644a: Taking required functions from polkadot/keyring and polkadot/util-crypto in-house and removing WASM dependencies. Adding @scure JS-based sr25519 function instead.

### Patch Changes

- Updated dependencies [8f0644a]
  - @prosopo/procaptcha-pow@2.7.0
  - @prosopo/util-crypto@13.4.0
  - @prosopo/common@2.7.0
  - @prosopo/types@2.8.0
  - @prosopo/procaptcha-react@2.6.14
  - @prosopo/procaptcha-frictionless@2.6.14
  - @prosopo/dotenv@2.6.2

## 2.6.13
### Patch Changes

- Updated dependencies [cf26d7e]
  - @prosopo/procaptcha-frictionless@2.6.13
  - @prosopo/procaptcha-pow@2.6.13
  - @prosopo/procaptcha-react@2.6.13

## 2.6.12

### Patch Changes

- ea38a1c: lint
- Updated dependencies [ea38a1c]
  - @prosopo/procaptcha-frictionless@2.6.12
  - @prosopo/procaptcha-react@2.6.12
  - @prosopo/procaptcha-pow@2.6.12

## 2.6.11

### Patch Changes

- b2ae723: lint
- Updated dependencies [b2ae723]
  - @prosopo/procaptcha-frictionless@2.6.11
  - @prosopo/procaptcha-react@2.6.11
  - @prosopo/procaptcha-pow@2.6.11

## 2.6.10

### Patch Changes

- d17c67f: lint
- Updated dependencies [d17c67f]
  - @prosopo/procaptcha-frictionless@2.6.10
  - @prosopo/procaptcha-react@2.6.10
  - @prosopo/procaptcha-pow@2.6.10

## 2.6.9

### Patch Changes

- 0d194f2: lint
- Updated dependencies [0d194f2]
  - @prosopo/procaptcha-frictionless@2.6.9
  - @prosopo/procaptcha-react@2.6.9
  - @prosopo/procaptcha-pow@2.6.9

## 2.6.8

### Patch Changes

- @prosopo/dotenv@2.6.1
- @prosopo/procaptcha-pow@2.6.8
- @prosopo/procaptcha-react@2.6.8
- @prosopo/types@2.7.1
- @prosopo/procaptcha-frictionless@2.6.8

## 2.6.7

### Patch Changes

- bc892fa: lint
- Updated dependencies [bc892fa]
  - @prosopo/procaptcha-frictionless@2.6.7
  - @prosopo/procaptcha-react@2.6.7
  - @prosopo/procaptcha-pow@2.6.7

## 2.6.6

### Patch Changes

- 84fc39f: lint
- Updated dependencies [84fc39f]
  - @prosopo/procaptcha-frictionless@2.6.6
  - @prosopo/procaptcha-react@2.6.6
  - @prosopo/procaptcha-pow@2.6.6

## 2.6.5

### Patch Changes

- 5656b0c: Adding cypress tests for invisible
- 5656b0c: Adding all client examples to bundle example
- Updated dependencies [5656b0c]
- Updated dependencies [5656b0c]
  - @prosopo/procaptcha-frictionless@2.6.5
  - @prosopo/procaptcha-react@2.6.5
  - @prosopo/procaptcha-pow@2.6.5

## 2.6.4

### Patch Changes

- Updated dependencies [6e1aef6]
  - @prosopo/types@2.7.0
  - @prosopo/procaptcha-frictionless@2.6.4
  - @prosopo/procaptcha-pow@2.6.4
  - @prosopo/procaptcha-react@2.6.4

## 2.6.3

### Patch Changes

- @prosopo/procaptcha-pow@2.6.3
- @prosopo/procaptcha-react@2.6.3
- @prosopo/procaptcha-frictionless@2.6.3

## 2.6.2

### Patch Changes

- 6ff193a: Change settings type
- Updated dependencies [6ff193a]
  - @prosopo/procaptcha-frictionless@2.6.2
  - @prosopo/procaptcha-react@2.6.2
  - @prosopo/procaptcha-pow@2.6.2
  - @prosopo/types@2.6.2

## 2.6.1

### Patch Changes

- Updated dependencies [52feffc]
  - @prosopo/types@2.6.1
  - @prosopo/procaptcha-frictionless@2.6.1
  - @prosopo/procaptcha-pow@2.6.1
  - @prosopo/procaptcha-react@2.6.1

## 2.6.0

### Minor Changes

- a0bfc8a: bump all pkg versions since independent versioning applied

### Patch Changes

- Updated dependencies [a0bfc8a]
  - @prosopo/dotenv@2.6.0
  - @prosopo/locale@2.6.0
  - @prosopo/procaptcha-frictionless@2.6.0
  - @prosopo/procaptcha-pow@2.6.0
  - @prosopo/procaptcha-react@2.6.0
  - @prosopo/types@2.6.0
  - @prosopo/util@2.6.0
  - @prosopo/widget-skeleton@2.6.0
