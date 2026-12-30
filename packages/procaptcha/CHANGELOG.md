# @prosopo/procaptcha

## 2.12.39
### Patch Changes

- Updated dependencies [7b8e109]
- Updated dependencies [355efd3]
- Updated dependencies [070a7ed]
  - @prosopo/types@5.42.5
  - @prosopo/api@4.13.7
  - @prosopo/util@3.8.3
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.53
  - @prosopo/load-balancer@2.13.9
  - @prosopo/procaptcha-common@2.25.6

## 2.12.38
### Patch Changes

- Updated dependencies [8656ae9]
- Updated dependencies [37ff30a]
  - @prosopo/types@5.42.4
  - @prosopo/api@4.13.6
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.52
  - @prosopo/load-balancer@2.13.8
  - @prosopo/procaptcha-common@2.25.5

## 2.12.37
### Patch Changes

- Updated dependencies [aef11df]
- Updated dependencies [a0a331a]
  - @prosopo/types@5.42.3
  - @prosopo/api@4.13.5
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.51
  - @prosopo/load-balancer@2.13.7
  - @prosopo/procaptcha-common@2.25.4

## 2.12.36
### Patch Changes

- Updated dependencies [0d40796]
  - @prosopo/types@5.42.2
  - @prosopo/api@4.13.4
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.50
  - @prosopo/load-balancer@2.13.6
  - @prosopo/procaptcha-common@2.25.3

## 2.12.35
### Patch Changes

- Updated dependencies [de615ad]
- Updated dependencies [4d89269]
  - @prosopo/types@5.42.1
  - @prosopo/api@4.13.3
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.49
  - @prosopo/load-balancer@2.13.5
  - @prosopo/procaptcha-common@2.25.2

## 2.12.34
### Patch Changes

- Updated dependencies [abda5b1]
  - @prosopo/types@5.42.0
  - @prosopo/api@4.13.2
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.48
  - @prosopo/load-balancer@2.13.4
  - @prosopo/procaptcha-common@2.25.1

## 2.12.33
### Patch Changes

- 81c3d08: Every captcha widget now notes in the page's input record when a challenge opens and when its answer is sent. The puzzle also notes when the piece is picked up, moved by a key and let go. So the provider can read a puzzle or icon-order trail from that record, and it stops storing the separate trail when the record already has it. Widgets still send the separate trail for now, so older providers keep working.
  
  The provider now stores only the part of the input record that an earlier answer from the same page has not already sent.
- Updated dependencies [81c3d08]
  - @prosopo/types@5.41.0
  - @prosopo/procaptcha-common@2.25.0
  - @prosopo/api@4.13.1
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.47
  - @prosopo/load-balancer@2.13.3

## 2.12.32
### Patch Changes

- Updated dependencies [8ca5d33]
  - @prosopo/procaptcha-common@2.24.3

## 2.12.31
### Patch Changes

- Updated dependencies [7737f83]
  - @prosopo/types@5.40.0
  - @prosopo/api@4.13.0
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.46
  - @prosopo/load-balancer@2.13.2
  - @prosopo/procaptcha-common@2.24.2

## 2.12.30
### Patch Changes

- Updated dependencies [a7b2c42]
- Updated dependencies [f5d1c3d]
- Updated dependencies [9aca715]
  - @prosopo/types@5.39.0
  - @prosopo/api@4.12.1
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.45
  - @prosopo/load-balancer@2.13.1
  - @prosopo/procaptcha-common@2.24.1

## 2.12.29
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
  - @prosopo/load-balancer@2.13.0
  - @prosopo/procaptcha-common@2.24.0
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.44

## 2.12.28
### Patch Changes

  - @prosopo/procaptcha-common@2.23.28

## 2.12.27
### Patch Changes

- Updated dependencies [7735f1b]
- Updated dependencies [26150e5]
- Updated dependencies [256d73d]
- Updated dependencies [4e10911]
- Updated dependencies [d313dc4]
  - @prosopo/procaptcha-common@2.23.27
  - @prosopo/types@5.37.0
  - @prosopo/util@3.8.2
  - @prosopo/api@4.11.14
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.43
  - @prosopo/load-balancer@2.12.4

## 2.12.26
### Patch Changes

- Updated dependencies [fbf5921]
- Updated dependencies [4f0039f]
- Updated dependencies [663539c]
  - @prosopo/types@5.36.0
  - @prosopo/util@3.8.1
  - @prosopo/api@4.11.13
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.42
  - @prosopo/load-balancer@2.12.3
  - @prosopo/procaptcha-common@2.23.26

## 2.12.25
### Patch Changes

- Updated dependencies [c4b5647]
- Updated dependencies [1e3f6c3]
- Updated dependencies [91be3de]
- Updated dependencies [acdbc58]
- Updated dependencies [db707a9]
  - @prosopo/util-crypto@13.7.0
  - @prosopo/types@5.35.0
  - @prosopo/util@3.8.0
  - @prosopo/datasets@3.2.41
  - @prosopo/procaptcha-common@2.23.25
  - @prosopo/api@4.11.12
  - @prosopo/common@3.3.2
  - @prosopo/load-balancer@2.12.2

## 2.12.24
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
  - @prosopo/datasets@3.2.40
  - @prosopo/load-balancer@2.12.1

## 2.12.23
### Patch Changes

- Updated dependencies [8ae0d52]
- Updated dependencies [2259e3a]
- Updated dependencies [32fe779]
- Updated dependencies [2d029db]
  - @prosopo/types@5.33.0
  - @prosopo/load-balancer@2.12.0
  - @prosopo/procaptcha-common@2.23.23
  - @prosopo/api@4.11.10
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.39

## 2.12.22
### Patch Changes

- Updated dependencies [820cfb4]
  - @prosopo/types@5.32.7
  - @prosopo/procaptcha-common@2.23.22
  - @prosopo/api@4.11.9
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.38
  - @prosopo/load-balancer@2.11.42

## 2.12.21
### Patch Changes

- Updated dependencies [869afe9]
  - @prosopo/types@5.32.6
  - @prosopo/api@4.11.8
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.37
  - @prosopo/load-balancer@2.11.41
  - @prosopo/procaptcha-common@2.23.21

## 2.12.20
### Patch Changes

- Updated dependencies [39f7f5d]
- Updated dependencies [72a65e0]
  - @prosopo/types@5.32.5
  - @prosopo/api@4.11.7
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.36
  - @prosopo/load-balancer@2.11.40
  - @prosopo/procaptcha-common@2.23.20

## 2.12.19
### Patch Changes

- Updated dependencies [4d2a7fc]
- Updated dependencies [84cc501]
- Updated dependencies [73f2e14]
  - @prosopo/procaptcha-common@2.23.19
  - @prosopo/types@5.32.4
  - @prosopo/api@4.11.6
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.35
  - @prosopo/load-balancer@2.11.39

## 2.12.18
### Patch Changes

- Updated dependencies [b4e427e]
  - @prosopo/procaptcha-common@2.23.18

## 2.12.17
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
  - @prosopo/datasets@3.2.34
  - @prosopo/load-balancer@2.11.38

## 2.12.16
### Patch Changes

- Updated dependencies [b0d6c75]
  - @prosopo/procaptcha-common@2.23.16

## 2.12.15
### Patch Changes

- Updated dependencies [b818c48]
  - @prosopo/procaptcha-common@2.23.15

## 2.12.14
### Patch Changes

- Updated dependencies [da603f4]
  - @prosopo/types@5.32.2
  - @prosopo/api@4.11.4
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.33
  - @prosopo/load-balancer@2.11.37
  - @prosopo/procaptcha-common@2.23.14

## 2.12.13
### Patch Changes

- Updated dependencies [a06ca60]
  - @prosopo/types@5.32.1
  - @prosopo/api@4.11.3
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.32
  - @prosopo/load-balancer@2.11.36
  - @prosopo/procaptcha-common@2.23.13

## 2.12.12
### Patch Changes

- Updated dependencies [aa3afc2]
  - @prosopo/procaptcha-common@2.23.12

## 2.12.11
### Patch Changes

- Updated dependencies [55da81f]
  - @prosopo/types@5.32.0
  - @prosopo/api@4.11.2
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.31
  - @prosopo/load-balancer@2.11.35
  - @prosopo/procaptcha-common@2.23.11

## 2.12.10
### Patch Changes

- Updated dependencies [43aa3df]
- Updated dependencies [43aa3df]
- Updated dependencies [1f29d99]
- Updated dependencies [adabe50]
  - @prosopo/procaptcha-common@2.23.10
  - @prosopo/types@5.31.0
  - @prosopo/api@4.11.1
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.30
  - @prosopo/load-balancer@2.11.34

## 2.12.9
### Patch Changes

- Updated dependencies [a7a60f4]
- Updated dependencies [b877bd4]
  - @prosopo/types@5.30.0
  - @prosopo/api@4.11.0
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.29
  - @prosopo/load-balancer@2.11.33
  - @prosopo/procaptcha-common@2.23.9

## 2.12.8
### Patch Changes

- Updated dependencies [93620d4]
  - @prosopo/types@5.29.1
  - @prosopo/api@4.10.4
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.28
  - @prosopo/load-balancer@2.11.32
  - @prosopo/procaptcha-common@2.23.8

## 2.12.7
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
- Updated dependencies [818c669]
  - @prosopo/util-crypto@13.6.6
  - @prosopo/types@5.29.0
  - @prosopo/procaptcha-common@2.23.7
  - @prosopo/api@4.10.3
  - @prosopo/util@3.7.1
  - @prosopo/load-balancer@2.11.31
  - @prosopo/datasets@3.2.27
  - @prosopo/common@3.3.2

## 2.12.6
### Patch Changes

- Updated dependencies [624db1a]
  - @prosopo/types@5.28.2
  - @prosopo/api@4.10.2
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.26
  - @prosopo/load-balancer@2.11.30
  - @prosopo/procaptcha-common@2.23.6

## 2.12.5
### Patch Changes

- Updated dependencies [b2e3f27]
  - @prosopo/types@5.28.1
  - @prosopo/api@4.10.1
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.25
  - @prosopo/load-balancer@2.11.29
  - @prosopo/procaptcha-common@2.23.5

## 2.12.4
### Patch Changes

- Updated dependencies [2732f63]
- Updated dependencies [fc89f02]
  - @prosopo/util@3.7.0
  - @prosopo/types@5.28.0
  - @prosopo/api@4.10.0
  - @prosopo/datasets@3.2.24
  - @prosopo/load-balancer@2.11.28
  - @prosopo/procaptcha-common@2.23.4
  - @prosopo/common@3.3.2

## 2.12.3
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
  - @prosopo/datasets@3.2.23
  - @prosopo/load-balancer@2.11.27
  - @prosopo/procaptcha-common@2.23.3

## 2.12.2
### Patch Changes

- Updated dependencies [d9520ea]
- Updated dependencies [1ba238e]
  - @prosopo/types@5.26.0
  - @prosopo/util@3.6.0
  - @prosopo/api@4.9.1
  - @prosopo/load-balancer@2.11.26
  - @prosopo/procaptcha-common@2.23.2
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.22

## 2.12.1
### Patch Changes

- Updated dependencies [b80b627]
- Updated dependencies [007f43c]
  - @prosopo/types@5.25.0
  - @prosopo/api@4.9.0
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.21
  - @prosopo/load-balancer@2.11.25
  - @prosopo/procaptcha-common@2.23.1

## 2.12.0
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
  - @prosopo/api@4.8.7
  - @prosopo/procaptcha-common@2.23.0
  - @prosopo/datasets@3.2.20
  - @prosopo/util-crypto@13.6.4
  - @prosopo/util@3.5.0
  - @prosopo/common@3.3.2
  - @prosopo/load-balancer@2.11.24

## 2.11.44
### Patch Changes

- Updated dependencies [bea67d6]
  - @prosopo/types@5.23.1
  - @prosopo/api@4.8.6
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.19
  - @prosopo/load-balancer@2.11.23
  - @prosopo/procaptcha-common@2.22.5

## 2.11.43
### Patch Changes

- Updated dependencies [186debd]
  - @prosopo/procaptcha-common@2.22.4

## 2.11.42
### Patch Changes

- Updated dependencies [ae0fc8d]
- Updated dependencies [77fdb57]
  - @prosopo/types@5.23.0
  - @prosopo/api@4.8.5
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.18
  - @prosopo/load-balancer@2.11.22
  - @prosopo/procaptcha-common@2.22.3

## 2.11.41
### Patch Changes

- Updated dependencies [8bf0957]
  - @prosopo/types@5.22.0
  - @prosopo/api@4.8.4
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.17
  - @prosopo/load-balancer@2.11.21
  - @prosopo/procaptcha-common@2.22.2

## 2.11.40
### Patch Changes

- Updated dependencies [b18a733]
- Updated dependencies [fb7e3ec]
- Updated dependencies [25a151e]
  - @prosopo/types@5.21.0
  - @prosopo/api@4.8.3
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.16
  - @prosopo/load-balancer@2.11.20
  - @prosopo/procaptcha-common@2.22.1

## 2.11.39
### Patch Changes

- Updated dependencies [23ef59a]
- Updated dependencies [b52263f]
- Updated dependencies [f53d027]
  - @prosopo/types@5.20.2
  - @prosopo/procaptcha-common@2.22.0
  - @prosopo/api@4.8.2
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.15
  - @prosopo/load-balancer@2.11.19
  - @prosopo/util@3.4.0
  - @prosopo/util-crypto@13.6.3

## 2.11.38
### Patch Changes

- f019ec4: The widget now tells the provider which platform embedded it, in an `x-prosopo-integration` header. It reports `mc4wp` for Mailchimp for WordPress and `procaptcha-wordpress` for the Procaptcha WordPress plugin, recognised from the markup each one renders the widget into, so existing installs report without an update. Other sites can name themselves with the `integration` render option or a `data-integration` attribute.
- Updated dependencies [6fa6155]
- Updated dependencies [f019ec4]
  - @prosopo/procaptcha-common@2.21.11
  - @prosopo/types@5.20.1
  - @prosopo/api@4.8.1
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.14
  - @prosopo/load-balancer@2.11.18

## 2.11.37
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
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.13
  - @prosopo/load-balancer@2.11.17
  - @prosopo/procaptcha-common@2.21.10
  - @prosopo/types@5.20.0
  - @prosopo/util@3.4.0
  - @prosopo/util-crypto@13.6.3
  - @prosopo/api@4.8.0

## 2.11.36
### Patch Changes

- 2086040: Each kind of build now writes to its own folder under dist: dist/esm (vite ESM), dist/cjs (vite CommonJS), dist/types (declarations), dist/tsc (plain tsc), dist/bundle and dist/bundle-webpack (bundles) and dist/native (the Rust addons). Turbo caches each folder separately, so building one variant no longer overwrites or invalidates another. Package exports point at the new folders; anything importing a file from dist by path has to add the variant folder.
  
  The Rust addons are no longer committed. They are built into dist/native, in debug for development and tests and fully optimised when NODE_ENV=production, so building them now needs a Rust toolchain.
  
  Code that found the repo root or its certificates by climbing a fixed number of folders up from its own file now starts from its package's folder instead (new `packageDir` in @prosopo/util/node). The fixed count stopped working once the build output moved one folder deeper.
- Updated dependencies [2086040]
- Updated dependencies [915f30b]
  - @prosopo/api@4.7.7
  - @prosopo/common@3.3.1
  - @prosopo/datasets@3.2.12
  - @prosopo/load-balancer@2.11.16
  - @prosopo/locale@3.13.1
  - @prosopo/procaptcha-common@2.21.9
  - @prosopo/types@5.19.0
  - @prosopo/util-crypto@13.6.2
  - @prosopo/util@3.3.17

## 2.11.35
### Patch Changes

- Updated dependencies [b460b0b]
- Updated dependencies [159766a]
- Updated dependencies [96dbf9a]
  - @prosopo/locale@3.13.0
  - @prosopo/types@5.18.0
  - @prosopo/procaptcha-common@2.21.8
  - @prosopo/api@4.7.6
  - @prosopo/common@3.3.0
  - @prosopo/datasets@3.2.11
  - @prosopo/load-balancer@2.11.15

## 2.11.34
### Patch Changes

- Updated dependencies [49892fc]
  - @prosopo/locale@3.12.1
  - @prosopo/types@5.17.1
  - @prosopo/api@4.7.5
  - @prosopo/common@3.3.0
  - @prosopo/datasets@3.2.10
  - @prosopo/load-balancer@2.11.14
  - @prosopo/procaptcha-common@2.21.7

## 2.11.33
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
  - @prosopo/api@4.7.4
  - @prosopo/common@3.3.0
  - @prosopo/datasets@3.2.9
  - @prosopo/load-balancer@2.11.13
  - @prosopo/locale@3.12.0
  - @prosopo/procaptcha-common@2.21.6
  - @prosopo/types@5.17.0
  - @prosopo/util@3.3.16
  - @prosopo/util-crypto@13.6.1

## 2.11.32
### Patch Changes

- Updated dependencies [b6e9459]
  - @prosopo/locale@3.11.1
  - @prosopo/common@3.2.3
  - @prosopo/types@5.16.3
  - @prosopo/procaptcha-common@2.21.5
  - @prosopo/api@4.7.3
  - @prosopo/datasets@3.2.8
  - @prosopo/load-balancer@2.11.12
  - @prosopo/util@3.3.15
  - @prosopo/util-crypto@13.6.0

## 2.11.31
### Patch Changes

- Updated dependencies [49e9385]
- Updated dependencies [03df637]
  - @prosopo/locale@3.11.0
  - @prosopo/types@5.16.2
  - @prosopo/common@3.2.2
  - @prosopo/api@4.7.2
  - @prosopo/datasets@3.2.7
  - @prosopo/load-balancer@2.11.11
  - @prosopo/procaptcha-common@2.21.4

## 2.11.30
### Patch Changes

- Updated dependencies [e841741]
  - @prosopo/locale@3.10.1
  - @prosopo/common@3.2.1
  - @prosopo/types@5.16.1
  - @prosopo/datasets@3.2.6
  - @prosopo/load-balancer@2.11.10
  - @prosopo/api@4.7.1
  - @prosopo/procaptcha-common@2.21.3

## 2.11.29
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
  - @prosopo/datasets@3.2.5
  - @prosopo/load-balancer@2.11.9
  - @prosopo/procaptcha-common@2.21.2

## 2.11.28
### Patch Changes

- Updated dependencies [1f36456]
- Updated dependencies [0e02b4b]
  - @prosopo/types@5.15.1
  - @prosopo/util@3.3.15
  - @prosopo/procaptcha-common@2.21.1
  - @prosopo/api@4.6.1
  - @prosopo/common@3.1.65
  - @prosopo/datasets@3.2.4
  - @prosopo/load-balancer@2.11.8
  - @prosopo/util-crypto@13.6.0

## 2.11.27
### Patch Changes

- Updated dependencies [4570692]
  - @prosopo/procaptcha-common@2.21.0
  - @prosopo/api@4.6.0
  - @prosopo/types@5.15.0
  - @prosopo/common@3.1.64
  - @prosopo/datasets@3.2.3
  - @prosopo/load-balancer@2.11.7

## 2.11.26
### Patch Changes

- Updated dependencies [b299a91]
- Updated dependencies [e13d7a8]
- Updated dependencies [270395d]
  - @prosopo/types@5.14.0
  - @prosopo/api@4.5.0
  - @prosopo/procaptcha-common@2.20.0
  - @prosopo/common@3.1.63
  - @prosopo/datasets@3.2.2
  - @prosopo/load-balancer@2.11.6

## 2.11.25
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
  - @prosopo/common@3.1.62
  - @prosopo/datasets@3.2.1
  - @prosopo/load-balancer@2.11.5
  - @prosopo/util-crypto@13.6.0

## 2.11.24
### Patch Changes

- de6bb08: `embedData` no longer corrupts the click coordinates it hides in a captcha salt. Positions are stored as one byte, but the values were written at the end of the salt, so once the salt passed 256 hex characters (about nine selected image tiles) the positions were cut to two hex digits and the provider read back the wrong numbers. Values are now packed below position 256, and anything that genuinely cannot fit (more than 255 values, a salt that is too short, or a value that is negative or not a finite number) throws. Fractional values, such as sub-pixel click coordinates, are rounded to the nearest integer; before, their hex digits (including the `.`) were written into the salt and read back as the wrong number instead of being silently mangled. The size check also no longer counts the `0x` prefix or ignores the count byte. The format is unchanged, so existing providers decode the output as before.
  
  Procaptcha now sizes each salt with room for the count byte, so a later captcha with no tiles selected still gets a salt `embedData` can write into instead of an empty one that the new size check rejects.
- 2145922: A wrong image answer no longer just closes the popup. The widget now says "Not quite — try again" beside the checkbox (the same translated line the puzzle uses), and the checkbox stays clickable so the user can have another go. This happens even when the site supplies its own failed callback, and it survives the frictionless widget restarting itself after the failure. The notice clears as soon as the user starts again.
- af4a7e7: Stop two stale-state bugs in the challenge widgets.
  
  - The image, PoW and puzzle widgets no longer call the site's success or failure callback when a solve comes back after the widget was destroyed.
  - Resetting the image widget now clears the earlier solve's two-minute expiry timer, so it can no longer fire `expired` against the new session.
- 082346b: Removing or resetting a widget now stops its expiry timers. Before, a widget torn down after a solve (by `procaptcha.reset()`, `procaptcha.remove()` or a frictionless escalation) still fired `onExpired` two minutes later. That removed the token the replacement widget had just put into the form and reset the page's own state. The image challenge's timeout could also fire `onChallengeExpired` after the widget was gone.
- Updated dependencies [ede4352]
- Updated dependencies [4ea2ca9]
- Updated dependencies [97d65fa]
- Updated dependencies [08daf16]
- Updated dependencies [1144e04]
- Updated dependencies [de6bb08]
- Updated dependencies [2145922]
- Updated dependencies [b017dfb]
- Updated dependencies [70fcefd]
- Updated dependencies [06784d0]
- Updated dependencies [06784d0]
- Updated dependencies [8d7ba8c]
- Updated dependencies [995e954]
- Updated dependencies [97a799e]
- Updated dependencies [9fc1e8a]
- Updated dependencies [4461043]
- Updated dependencies [92edebd]
- Updated dependencies [7b65240]
- Updated dependencies [b38d55f]
- Updated dependencies [b75e9b7]
  - @prosopo/util-crypto@13.6.0
  - @prosopo/types@5.12.0
  - @prosopo/procaptcha-common@2.18.2
  - @prosopo/datasets@3.2.0
  - @prosopo/util@3.3.13
  - @prosopo/load-balancer@2.11.4
  - @prosopo/common@3.1.61
  - @prosopo/api@4.3.8

## 2.11.23
### Patch Changes

- Updated dependencies [254bc05]
  - @prosopo/types@5.11.1
  - @prosopo/api@4.3.7
  - @prosopo/datasets@3.1.93
  - @prosopo/load-balancer@2.11.3
  - @prosopo/procaptcha-common@2.18.1

## 2.11.22
### Patch Changes

- b77c5f4: The image captcha widget now tells the provider whether each tile, and the checkbox, was picked with a mouse or finger or with the keyboard. Keyboard presses have no screen position, so they all arrive as (0, 0). The provider used to see those repeats as a script clicking the same pixel and reject people who solve with the keyboard. It now looks for repeated positions among pointer selections only. It rejects a keyboard selection that claims a position. Requests from older widgets, which send no input method, are checked as strictly as before. The input method is stored on the commitment next to the coordinates.
- Updated dependencies [59b7e87]
- Updated dependencies [b5e55a6]
- Updated dependencies [e5aefc6]
- Updated dependencies [8933ad5]
- Updated dependencies [5375d10]
- Updated dependencies [0c8678e]
- Updated dependencies [b77c5f4]
- Updated dependencies [caabd39]
- Updated dependencies [dab0338]
- Updated dependencies [0d29dde]
  - @prosopo/types@5.11.0
  - @prosopo/common@3.1.60
  - @prosopo/load-balancer@2.11.2
  - @prosopo/datasets@3.1.92
  - @prosopo/procaptcha-common@2.18.0
  - @prosopo/api@4.3.6
  - @prosopo/util@3.3.12

## 2.11.21
### Patch Changes

- 20542d8: Send page scroll events with the captcha's behavioural data.
  
  The widget now passes a fourth collector, the page's scroll position and the
  time of each scroll, alongside mouse, touch and click data, and the provider
  stores it as `c4` on the captcha record. People scroll in uneven bursts while
  bots tend to scroll at a steady rate, so this gives detection something to
  work with. Detector bundles that predate the scroll tracker simply send no
  `c4`.
- Updated dependencies [fda0eba]
- Updated dependencies [1728cd0]
- Updated dependencies [20542d8]
- Updated dependencies [eebe6ee]
  - @prosopo/types@5.10.2
  - @prosopo/procaptcha-common@2.17.3
  - @prosopo/api@4.3.5
  - @prosopo/datasets@3.1.91
  - @prosopo/load-balancer@2.11.1

## 2.11.20
### Patch Changes

- Updated dependencies [4c9b84b]
- Updated dependencies [f13bea8]
  - @prosopo/types@5.10.1
  - @prosopo/load-balancer@2.11.0
  - @prosopo/api@4.3.4
  - @prosopo/datasets@3.1.90
  - @prosopo/procaptcha-common@2.17.2

## 2.11.19
### Patch Changes

- Updated dependencies [aed164d]
- Updated dependencies [3d45c37]
- Updated dependencies [4cc28db]
- Updated dependencies [d3b3286]
  - @prosopo/datasets@3.1.89
  - @prosopo/procaptcha-common@2.17.1

## 2.11.18
### Patch Changes

- Updated dependencies [94929c3]
- Updated dependencies [a9141c3]
- Updated dependencies [a9141c3]
- Updated dependencies [a9141c3]
- Updated dependencies [e180281]
- Updated dependencies [5e5fb9e]
  - @prosopo/procaptcha-common@2.17.0
  - @prosopo/common@3.1.59
  - @prosopo/types@5.10.0
  - @prosopo/load-balancer@2.10.50
  - @prosopo/util-crypto@13.5.33
  - @prosopo/util@3.3.11
  - @prosopo/datasets@3.1.88
  - @prosopo/api@4.3.3

## 2.11.17
### Patch Changes

- Updated dependencies [59c02da]
  - @prosopo/procaptcha-common@2.16.0
  - @prosopo/common@3.1.58
  - @prosopo/types@5.9.2
  - @prosopo/datasets@3.1.87
  - @prosopo/load-balancer@2.10.49
  - @prosopo/api@4.3.2

## 2.11.16
### Patch Changes

- Updated dependencies [a22069d]
  - @prosopo/types@5.9.1
  - @prosopo/api@4.3.1
  - @prosopo/common@3.1.57
  - @prosopo/datasets@3.1.86
  - @prosopo/load-balancer@2.10.48
  - @prosopo/procaptcha-common@2.15.1

## 2.11.15
### Patch Changes

- Updated dependencies [a606f54]
- Updated dependencies [0f23010]
  - @prosopo/types@5.9.0
  - @prosopo/procaptcha-common@2.15.0
  - @prosopo/api@4.3.0
  - @prosopo/datasets@3.1.85
  - @prosopo/load-balancer@2.10.47

## 2.11.14
### Patch Changes

- Updated dependencies [be25974]
  - @prosopo/types@5.8.5
  - @prosopo/api@4.2.5
  - @prosopo/datasets@3.1.84
  - @prosopo/load-balancer@2.10.46
  - @prosopo/procaptcha-common@2.14.2

## 2.11.13
### Patch Changes

- f4e4a83: chore(deps): roll up the open dependabot bumps (react 19.3, mongoose 9.10, @polkadot/util 14, redis 6, cron-parser 5, react-i18next 17 with i18next 26, @scure/base 2, cypress 16, rollup/babel plugin majors, vitest 4.1.11, angular 20.3.28, js-yaml)
- Updated dependencies [f4e4a83]
- Updated dependencies [c386199]
- Updated dependencies [d4e9425]
- Updated dependencies [ae121df]
- Updated dependencies [0be8838]
  - @prosopo/common@3.1.56
  - @prosopo/datasets@3.1.83
  - @prosopo/procaptcha-common@2.14.1
  - @prosopo/types@5.8.4
  - @prosopo/util-crypto@13.5.32
  - @prosopo/util@3.3.10
  - @prosopo/api@4.2.4
  - @prosopo/load-balancer@2.10.45

## 2.11.12
### Patch Changes

- Updated dependencies [028a158]
- Updated dependencies [028a158]
- Updated dependencies [3958046]
- Updated dependencies [864ddde]
- Updated dependencies [028a158]
  - @prosopo/procaptcha-common@2.14.0
  - @prosopo/types@5.8.3
  - @prosopo/api@4.2.3
  - @prosopo/common@3.1.55
  - @prosopo/datasets@3.1.82
  - @prosopo/load-balancer@2.10.44

## 2.11.11
### Patch Changes

- Updated dependencies [0d479f9]
- Updated dependencies [124784f]
- Updated dependencies [477b4e7]
- Updated dependencies [e4d6f06]
  - @prosopo/load-balancer@2.10.43
  - @prosopo/procaptcha-common@2.13.3
  - @prosopo/types@5.8.2
  - @prosopo/api@4.2.2
  - @prosopo/datasets@3.1.81

## 2.11.10
### Patch Changes

- Updated dependencies [0c1f301]
- Updated dependencies [32d286d]
  - @prosopo/types@5.8.1
  - @prosopo/api@4.2.1
  - @prosopo/datasets@3.1.80
  - @prosopo/load-balancer@2.10.42
  - @prosopo/procaptcha-common@2.13.2

## 2.11.9
### Patch Changes

- Updated dependencies [929d99b]
- Updated dependencies [934fa5d]
- Updated dependencies [27f525e]
- Updated dependencies [af267c2]
  - @prosopo/types@5.8.0
  - @prosopo/api@4.2.0
  - @prosopo/datasets@3.1.79
  - @prosopo/load-balancer@2.10.41
  - @prosopo/procaptcha-common@2.13.1

## 2.11.8
### Patch Changes

- 9e06d72: Stop `CAPTCHA.NO_SESSION_FOUND` leaving the widget on a dead checkbox.
  
  Users reported a checkbox reading "No session found" that never recovered, usually after pressing the image-challenge reload button. Provider logs show the shape clearly: `POST /captcha/image` returns 200 and issues a challenge, then 2-6 seconds later the *same* sessionId is POSTed again and the provider answers 400 `CAPTCHA.NO_SESSION_FOUND` — `checkAndRemoveSession` consumed the session when it issued the first challenge, so a second challenge fetch on that id can never succeed.
  
  Three defects combined to turn that into a permanent dead end.
  
  - **The manager re-sent a sessionId it had already spent.** `defaultState()` doesn't clear `sessionId` and `buildUpdateState` skips `undefined`, so a stale id survives `resetState()` and any path that re-enters `start()` re-sends it. `Manager` now remembers the id it exchanged for a challenge and, rather than making a request it knows the provider will reject, routes straight to the `CAPTCHA.NO_SESSION_FOUND` state the wrapper already listens for.
  
  - **Recovery was one-shot per outer widget lifetime and had no terminal branch.** `ProcaptchaWidget` always takes the `onSessionInvalidated` branch and returns before its own `frictionlessState.restart()` fallback, and its guard ref is fresh on every re-mount because the wrapper bumps the mount key. So once the wrapper's one-shot was spent, the second failure was handled by nobody: no re-mint, no restart, no message — just a stuck checkbox. `handleSessionInvalidated` is now a bounded counter (`MAX_SESSION_INVALIDATED_RETRIES`) rather than a boolean, it reports `exhausted` to the caller, a reload press clears it (a reload mints a genuinely new session, so it shouldn't spend the budget for the old one), and exhaustion falls over visibly through `fallOverWithStyle` — which schedules the existing 10-second full restart, so there is always a way back.
  
  - **`resetState(0)` never reset anything.** `0 || stateRef.current.attemptCount` kept the old count, so `attemptCount` accumulated across every re-mint and `start()`'s own `attemptCount >= 5` fall-over fired after five *cumulative* runs in a widget lifetime. Five successful reload presses were enough to drop the user onto the error placeholder. Now `??`, so callers passing literal `0` get the reset they asked for.

## 2.11.7
### Patch Changes

- Updated dependencies [6f57ee9]
- Updated dependencies [d288371]
  - @prosopo/types@5.7.0
  - @prosopo/util@3.3.9
  - @prosopo/procaptcha-common@2.13.0
  - @prosopo/api@4.1.6
  - @prosopo/common@3.1.54
  - @prosopo/datasets@3.1.78
  - @prosopo/load-balancer@2.10.40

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
  - @prosopo/datasets@3.1.77
  - @prosopo/load-balancer@2.10.39
  - @prosopo/procaptcha-common@2.12.6
  - @prosopo/types@5.6.0
  - @prosopo/util@3.3.8

## 2.11.5
### Patch Changes

- Updated dependencies [a62b994]
- Updated dependencies [a447afa]
  - @prosopo/types@5.5.3
  - @prosopo/api@4.1.4
  - @prosopo/datasets@3.1.76
  - @prosopo/load-balancer@2.10.38
  - @prosopo/procaptcha-common@2.12.5

## 2.11.4
### Patch Changes

- Updated dependencies [458cf17]
  - @prosopo/types@5.5.2
  - @prosopo/api@4.1.3
  - @prosopo/datasets@3.1.75
  - @prosopo/load-balancer@2.10.37
  - @prosopo/procaptcha-common@2.12.4

## 2.11.3
### Patch Changes

- Updated dependencies [0a88895]
  - @prosopo/types@5.5.1
  - @prosopo/api@4.1.2
  - @prosopo/datasets@3.1.74
  - @prosopo/load-balancer@2.10.36
  - @prosopo/procaptcha-common@2.12.3

## 2.11.2
### Patch Changes

- Updated dependencies [d7a0a64]
  - @prosopo/load-balancer@2.10.35
  - @prosopo/procaptcha-common@2.12.2

## 2.11.1
### Patch Changes

- Updated dependencies [eb34de6]
  - @prosopo/types@5.5.0
  - @prosopo/api@4.1.1
  - @prosopo/datasets@3.1.73
  - @prosopo/load-balancer@2.10.34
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
  - @prosopo/procaptcha-common@2.12.0
  - @prosopo/api@4.1.0
  - @prosopo/common@3.1.52
  - @prosopo/datasets@3.1.72
  - @prosopo/load-balancer@2.10.33

## 2.10.76
### Patch Changes

- Updated dependencies [b30ad41]
  - @prosopo/types@5.3.0
  - @prosopo/api@4.0.15
  - @prosopo/datasets@3.1.71
  - @prosopo/load-balancer@2.10.32
  - @prosopo/procaptcha-common@2.11.35

## 2.10.75
### Patch Changes

- ce5a3d7: Fix the reload button on the image captcha closing the challenge instead of loading a new one. Reload now asks the frictionless wrapper for a fresh session and re-mounts the widget so a new challenge opens straight away, and the checkbox click position is carried over to the replacement solve
- Updated dependencies [68a9b41]
- Updated dependencies [68a9b41]
- Updated dependencies [ce5a3d7]
  - @prosopo/procaptcha-common@2.11.34
  - @prosopo/types@5.2.6
  - @prosopo/util@3.3.7
  - @prosopo/api@4.0.14
  - @prosopo/common@3.1.51
  - @prosopo/datasets@3.1.70
  - @prosopo/load-balancer@2.10.31

## 2.10.74
### Patch Changes

- Updated dependencies [6411f64]
  - @prosopo/types@5.2.5
  - @prosopo/api@4.0.13
  - @prosopo/datasets@3.1.69
  - @prosopo/load-balancer@2.10.30
  - @prosopo/procaptcha-common@2.11.33

## 2.10.73
### Patch Changes

- Updated dependencies [c629c01]
  - @prosopo/types@5.2.4
  - @prosopo/api@4.0.12
  - @prosopo/datasets@3.1.68
  - @prosopo/load-balancer@2.10.29
  - @prosopo/procaptcha-common@2.11.32

## 2.10.72
### Patch Changes

- Updated dependencies [7faca4d]
- Updated dependencies [c971ef7]
  - @prosopo/types@5.2.3
  - @prosopo/api@4.0.11
  - @prosopo/datasets@3.1.67
  - @prosopo/load-balancer@2.10.28
  - @prosopo/procaptcha-common@2.11.31

## 2.10.71
### Patch Changes

- Updated dependencies [6db5d8b]
- Updated dependencies [ae475a5]
  - @prosopo/datasets@3.1.66
  - @prosopo/types@5.2.2
  - @prosopo/api@4.0.10
  - @prosopo/load-balancer@2.10.27
  - @prosopo/procaptcha-common@2.11.30

## 2.10.70
### Patch Changes

- Updated dependencies [35f640f]
  - @prosopo/types@5.2.1
  - @prosopo/api@4.0.9
  - @prosopo/datasets@3.1.65
  - @prosopo/load-balancer@2.10.26
  - @prosopo/procaptcha-common@2.11.29

## 2.10.69
### Patch Changes

- Updated dependencies [234c737]
  - @prosopo/types@5.2.0
  - @prosopo/api@4.0.8
  - @prosopo/datasets@3.1.64
  - @prosopo/load-balancer@2.10.25
  - @prosopo/procaptcha-common@2.11.28

## 2.10.68
### Patch Changes

- Updated dependencies [ee5d250]
  - @prosopo/types@5.1.2
  - @prosopo/api@4.0.7
  - @prosopo/datasets@3.1.63
  - @prosopo/load-balancer@2.10.24
  - @prosopo/procaptcha-common@2.11.27

## 2.10.67
### Patch Changes

- Updated dependencies [cec44bb]
  - @prosopo/types@5.1.1
  - @prosopo/api@4.0.6
  - @prosopo/datasets@3.1.62
  - @prosopo/load-balancer@2.10.23
  - @prosopo/procaptcha-common@2.11.26

## 2.10.66
### Patch Changes

- Updated dependencies [0def557]
  - @prosopo/types@5.1.0
  - @prosopo/api@4.0.5
  - @prosopo/datasets@3.1.61
  - @prosopo/load-balancer@2.10.22
  - @prosopo/procaptcha-common@2.11.25

## 2.10.65
### Patch Changes

- Updated dependencies [216f8cd]
- Updated dependencies [cc3ffe3]
  - @prosopo/types@5.0.4
  - @prosopo/procaptcha-common@2.11.24
  - @prosopo/api@4.0.4
  - @prosopo/datasets@3.1.60
  - @prosopo/load-balancer@2.10.21

## 2.10.64
### Patch Changes

- Updated dependencies [729349e]
- Updated dependencies [16dbab0]
- Updated dependencies [b525956]
- Updated dependencies [d5e104b]
- Updated dependencies [063e69d]
  - @prosopo/procaptcha-common@2.11.23
  - @prosopo/types@5.0.3
  - @prosopo/util@3.3.6
  - @prosopo/api@4.0.3
  - @prosopo/common@3.1.50
  - @prosopo/datasets@3.1.59
  - @prosopo/load-balancer@2.10.20

## 2.10.63
### Patch Changes

- Updated dependencies [d6cb841]
  - @prosopo/types@5.0.2
  - @prosopo/api@4.0.2
  - @prosopo/datasets@3.1.58
  - @prosopo/load-balancer@2.10.19
  - @prosopo/procaptcha-common@2.11.22

## 2.10.62
### Patch Changes

- Updated dependencies [9fec7bd]
- Updated dependencies [2aabe73]
- Updated dependencies [bcef918]
  - @prosopo/common@3.1.49
  - @prosopo/types@5.0.1
  - @prosopo/api@4.0.1
  - @prosopo/datasets@3.1.57
  - @prosopo/load-balancer@2.10.18
  - @prosopo/procaptcha-common@2.11.21

## 2.10.61
### Patch Changes

- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [6f19cde]
  - @prosopo/types@5.0.0
  - @prosopo/api@4.0.0
  - @prosopo/datasets@3.1.56
  - @prosopo/load-balancer@2.10.17
  - @prosopo/procaptcha-common@2.11.20

## 2.10.60
### Patch Changes

  - @prosopo/procaptcha-common@2.11.19

## 2.10.59
### Patch Changes

- cc022be: Add unit and type tests for the image captcha manager, the provider adapter and the behavioural collector (140 tests, 100% statement/branch/function/line coverage).
  
  Two edge cases surfaced and fixed while covering `ProsopoCaptchaApi`/`Manager`:
  
  - `submitCaptchaSolution` overflowed the stack on an empty solution set: `CaptchaMerkleTree` recurses on an empty layer, so the existing `!tree.root` guard never ran. Empty solution sets are now rejected up front.
  - `loadProviderApi` proved the site key was set but its callers still fell back to `""` when constructing `ProsopoCaptchaApi`, so a missing site key could have been forwarded as an empty dapp account. It now returns the validated site key alongside the client.
  
  No behavioural changes to the captcha flow itself.
- Updated dependencies [1e0cf14]
  - @prosopo/api@3.5.21

## 2.10.58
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
  - @prosopo/types@4.10.0
  - @prosopo/api@3.5.20
  - @prosopo/common@3.1.48
  - @prosopo/datasets@3.1.55

## 2.10.57
### Patch Changes

- Updated dependencies [a0cb39e]
  - @prosopo/types@4.9.12
  - @prosopo/api@3.5.19
  - @prosopo/datasets@3.1.54
  - @prosopo/procaptcha-common@2.11.17

## 2.10.56
### Patch Changes

- Updated dependencies [b9ca0e7]
- Updated dependencies [fde6896]
  - @prosopo/types@4.9.11
  - @prosopo/common@3.1.47
  - @prosopo/api@3.5.18
  - @prosopo/datasets@3.1.53
  - @prosopo/procaptcha-common@2.11.16

## 2.10.55
### Patch Changes

  - @prosopo/procaptcha-common@2.11.15

## 2.10.54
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
  - @prosopo/datasets@3.1.52
  - @prosopo/procaptcha-common@2.11.14

## 2.10.53
### Patch Changes

  - @prosopo/common@3.1.46
  - @prosopo/types@4.9.9
  - @prosopo/datasets@3.1.51
  - @prosopo/api@3.5.16
  - @prosopo/procaptcha-common@2.11.13

## 2.10.52
### Patch Changes

  - @prosopo/procaptcha-common@2.11.12

## 2.10.51
### Patch Changes

  - @prosopo/procaptcha-common@2.11.11

## 2.10.50
### Patch Changes

  - @prosopo/common@3.1.45
  - @prosopo/datasets@3.1.50
  - @prosopo/procaptcha-common@2.11.10

## 2.10.49
### Patch Changes

- Updated dependencies [85e8857]
  - @prosopo/api@3.5.15
  - @prosopo/types@4.9.8
  - @prosopo/util@3.3.4
  - @prosopo/common@3.1.44
  - @prosopo/datasets@3.1.49
  - @prosopo/procaptcha-common@2.11.9

## 2.10.48
### Patch Changes

- Updated dependencies [8bde5df]
  - @prosopo/types@4.9.7
  - @prosopo/api@3.5.14
  - @prosopo/datasets@3.1.48
  - @prosopo/procaptcha-common@2.11.8

## 2.10.47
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
  - @prosopo/datasets@3.1.47

## 2.10.46
### Patch Changes

- Updated dependencies [6cb3218]
  - @prosopo/types@4.9.5
  - @prosopo/api@3.5.12
  - @prosopo/datasets@3.1.46
  - @prosopo/procaptcha-common@2.11.6

## 2.10.45
### Patch Changes

- Updated dependencies [de12b31]
- Updated dependencies [770954b]
  - @prosopo/types@4.9.4
  - @prosopo/api@3.5.11
  - @prosopo/datasets@3.1.45
  - @prosopo/procaptcha-common@2.11.5

## 2.10.44
### Patch Changes

- Updated dependencies [18d0287]
  - @prosopo/types@4.9.3
  - @prosopo/api@3.5.10
  - @prosopo/datasets@3.1.44
  - @prosopo/procaptcha-common@2.11.4

## 2.10.43
### Patch Changes

- Updated dependencies [8814425]
  - @prosopo/api@3.5.9

## 2.10.42
### Patch Changes

- Updated dependencies [7a434e0]
  - @prosopo/types@4.9.2
  - @prosopo/common@3.1.43
  - @prosopo/api@3.5.8
  - @prosopo/datasets@3.1.43
  - @prosopo/procaptcha-common@2.11.3

## 2.10.41
### Patch Changes

- Updated dependencies [8986976]
- Updated dependencies [970bca2]
  - @prosopo/types@4.9.1
  - @prosopo/util@3.3.3
  - @prosopo/api@3.5.7
  - @prosopo/common@3.1.42
  - @prosopo/datasets@3.1.42
  - @prosopo/procaptcha-common@2.11.2

## 2.10.40
### Patch Changes

- Updated dependencies [dfb0c53]
- Updated dependencies [b9f5eca]
- Updated dependencies [849af99]
- Updated dependencies [a5ba27b]
- Updated dependencies [d1fbde3]
- Updated dependencies [11f1e8c]
- Updated dependencies [a26e9d0]
- Updated dependencies [b166037]
- Updated dependencies [1111ff2]
- Updated dependencies [6a7b122]
  - @prosopo/common@3.1.41
  - @prosopo/util-crypto@13.5.30
  - @prosopo/util@3.3.2
  - @prosopo/datasets@3.1.41
  - @prosopo/types@4.9.0
  - @prosopo/api@3.5.6
  - @prosopo/procaptcha-common@2.11.1

## 2.10.39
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
  - @prosopo/datasets@3.1.40

## 2.10.38
### Patch Changes

- Updated dependencies [bb98af1]
  - @prosopo/types@4.7.4
  - @prosopo/api@3.5.4
  - @prosopo/datasets@3.1.39
  - @prosopo/procaptcha-common@2.10.28

## 2.10.37
### Patch Changes

- Updated dependencies [89ab6fc]
- Updated dependencies [0f3750b]
  - @prosopo/types@4.7.3
  - @prosopo/api@3.5.3
  - @prosopo/datasets@3.1.38
  - @prosopo/procaptcha-common@2.10.27

## 2.10.36
### Patch Changes

- Updated dependencies [edcd450]
- Updated dependencies [5295c4b]
  - @prosopo/util@3.3.1
  - @prosopo/types@4.7.2
  - @prosopo/datasets@3.1.37
  - @prosopo/api@3.5.2
  - @prosopo/common@3.1.40
  - @prosopo/procaptcha-common@2.10.26

## 2.10.35
### Patch Changes

- Updated dependencies [46fedf4]
  - @prosopo/types@4.7.1
  - @prosopo/api@3.5.1
  - @prosopo/datasets@3.1.36
  - @prosopo/procaptcha-common@2.10.25

## 2.10.34
### Patch Changes

- Updated dependencies [3a46191]
- Updated dependencies [dde23e8]
  - @prosopo/types@4.7.0
  - @prosopo/api@3.5.0
  - @prosopo/datasets@3.1.35
  - @prosopo/procaptcha-common@2.10.24

## 2.10.33
### Patch Changes

- Updated dependencies [4626340]
  - @prosopo/types@4.6.1
  - @prosopo/api@3.4.14
  - @prosopo/datasets@3.1.34
  - @prosopo/procaptcha-common@2.10.23

## 2.10.32
### Patch Changes

- Updated dependencies [55b1388]
  - @prosopo/util@3.3.0
  - @prosopo/types@4.6.0
  - @prosopo/datasets@3.1.33
  - @prosopo/api@3.4.13
  - @prosopo/common@3.1.39
  - @prosopo/procaptcha-common@2.10.22

## 2.10.31
### Patch Changes

- Updated dependencies [9b91e85]
- Updated dependencies [c80a05b]
  - @prosopo/types@4.5.0
  - @prosopo/api@3.4.12
  - @prosopo/datasets@3.1.32
  - @prosopo/procaptcha-common@2.10.21

## 2.10.30
### Patch Changes

- Updated dependencies [f69724f]
- Updated dependencies [3973078]
  - @prosopo/types@4.4.1
  - @prosopo/api@3.4.11
  - @prosopo/datasets@3.1.31
  - @prosopo/procaptcha-common@2.10.20

## 2.10.29
### Patch Changes

- 2d66d8e: Image-captcha widget now forwards the trusted checkbox click `(clientX, clientY)` through `manager.start(x, y)`. `Manager.submit` embeds the pair as a 2-number prefix on the first captcha's solution salt. Provider peels the prefix via length math against `solution.length` (no protocol version flag — older clients keep working unchanged) and prepends it as the first entry of `pairs`, which is written to `UserCommitment.coords`. Adds `peelCheckboxPrefix` helper in `pairs.ts` with round-trip unit tests.
- Updated dependencies [bc3813d]
- Updated dependencies [4d05e3f]
  - @prosopo/types@4.4.0
  - @prosopo/api@3.4.10
  - @prosopo/datasets@3.1.30
  - @prosopo/procaptcha-common@2.10.19

## 2.10.28
### Patch Changes

- Updated dependencies [b03dad1]
  - @prosopo/types@4.3.1
  - @prosopo/api@3.4.9
  - @prosopo/datasets@3.1.29
  - @prosopo/procaptcha-common@2.10.18

## 2.10.27
### Patch Changes

- Updated dependencies [a1d60db]
- Updated dependencies [2392aaf]
- Updated dependencies [6ca1125]
  - @prosopo/types@4.3.0
  - @prosopo/util@3.2.15
  - @prosopo/api@3.4.8
  - @prosopo/common@3.1.38
  - @prosopo/datasets@3.1.28
  - @prosopo/procaptcha-common@2.10.17

## 2.10.26
### Patch Changes

- Updated dependencies [d3db08d]
  - @prosopo/procaptcha-common@2.10.16

## 2.10.25
### Patch Changes

- 6c26669: Add per-site honeypot trap. When enabled, the provider attaches an encoded question (morse or semaphore, base64-wrapped) in the `x-prosopo-meta` response header on frictionless responses. The widget renders the value into an off-screen hidden input with `name="email_confirm"`; bots that auto-fill text inputs populate it and the value rides back on the solution submit as `clientMetaData.hp`, which is persisted on the `StoredCaptcha` record. Falls back to a random phrase from `PROSOPO_HONEYPOT_PHRASE_BANK_PATH` when no custom question is configured.
- Updated dependencies [6c26669]
- Updated dependencies [f7f9ec5]
  - @prosopo/types@4.2.1
  - @prosopo/api@3.4.7
  - @prosopo/procaptcha-common@2.10.15
  - @prosopo/datasets@3.1.27

## 2.10.24
### Patch Changes

- Updated dependencies [0fd81af]
  - @prosopo/common@3.1.37
  - @prosopo/datasets@3.1.26
  - @prosopo/procaptcha-common@2.10.14

## 2.10.23
### Patch Changes

- Updated dependencies [20cae63]
- Updated dependencies [4d9923e]
  - @prosopo/types@4.2.0
  - @prosopo/api@3.4.6
  - @prosopo/datasets@3.1.25
  - @prosopo/procaptcha-common@2.10.13

## 2.10.22
### Patch Changes

- Updated dependencies [d351362]
  - @prosopo/types@4.1.4
  - @prosopo/api@3.4.5
  - @prosopo/datasets@3.1.24
  - @prosopo/procaptcha-common@2.10.12

## 2.10.21
### Patch Changes

- Updated dependencies [6567ce0]
- Updated dependencies [e2711ae]
- Updated dependencies [5786629]
  - @prosopo/util@3.2.14
  - @prosopo/types@4.1.3
  - @prosopo/datasets@3.1.23
  - @prosopo/api@3.4.4
  - @prosopo/common@3.1.36
  - @prosopo/procaptcha-common@2.10.11

## 2.10.20
### Patch Changes

- Updated dependencies [72a1218]
  - @prosopo/util@3.2.13
  - @prosopo/datasets@3.1.22
  - @prosopo/types@4.1.2
  - @prosopo/procaptcha-common@2.10.10
  - @prosopo/api@3.4.3

## 2.10.19
### Patch Changes

- Updated dependencies [53bfd45]
- Updated dependencies [91958da]
  - @prosopo/procaptcha-common@2.10.9
  - @prosopo/api@3.4.2
  - @prosopo/types@4.1.1
  - @prosopo/common@3.1.35
  - @prosopo/datasets@3.1.21

## 2.10.18
### Patch Changes

- Updated dependencies [6a741ce]
  - @prosopo/types@4.1.0
  - @prosopo/api@3.4.1
  - @prosopo/datasets@3.1.20
  - @prosopo/procaptcha-common@2.10.8

## 2.10.17
### Patch Changes

  - @prosopo/procaptcha-common@2.10.7

## 2.10.16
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
  - @prosopo/types@4.0.0
  - @prosopo/api@3.4.0
  - @prosopo/util@3.2.12
  - @prosopo/common@3.1.34
  - @prosopo/datasets@3.1.19
  - @prosopo/procaptcha-common@2.10.6

## 2.10.15
### Patch Changes

- Updated dependencies [819ed95]
  - @prosopo/types@3.16.1
  - @prosopo/api@3.3.2
  - @prosopo/datasets@3.1.18
  - @prosopo/procaptcha-common@2.10.5

## 2.10.14
### Patch Changes

- Updated dependencies [f6a4402]
- Updated dependencies [99dfb44]
  - @prosopo/types@3.16.0
  - @prosopo/api@3.3.1
  - @prosopo/datasets@3.1.17
  - @prosopo/procaptcha-common@2.10.4

## 2.10.13
### Patch Changes

- Updated dependencies [3e54c0a]
  - @prosopo/types@3.15.0
  - @prosopo/api@3.3.0
  - @prosopo/datasets@3.1.16
  - @prosopo/procaptcha-common@2.10.3

## 2.10.12
### Patch Changes

- Updated dependencies [946a8ba]
- Updated dependencies [5614814]
  - @prosopo/types@3.14.1
  - @prosopo/api@3.2.11
  - @prosopo/common@3.1.33
  - @prosopo/datasets@3.1.15
  - @prosopo/procaptcha-common@2.10.2

## 2.10.11
### Patch Changes

- Updated dependencies [06970d2]
- Updated dependencies [fc514dd]
- Updated dependencies [7be39c4]
- Updated dependencies [42650db]
- Updated dependencies [dd3e06e]
  - @prosopo/procaptcha-common@2.10.1
  - @prosopo/types@3.14.0
  - @prosopo/api@3.2.10
  - @prosopo/common@3.1.32
  - @prosopo/datasets@3.1.14

## 2.10.10
### Patch Changes

- Updated dependencies [73df23c]
- Updated dependencies [8139819]
- Updated dependencies [4a9c518]
  - @prosopo/procaptcha-common@2.10.0
  - @prosopo/common@3.1.31
  - @prosopo/datasets@3.1.13

## 2.10.9
### Patch Changes

- Updated dependencies [a25dffa]
  - @prosopo/util@3.2.11
  - @prosopo/datasets@3.1.12
  - @prosopo/types@3.13.3
  - @prosopo/procaptcha-common@2.9.41
  - @prosopo/api@3.2.9

## 2.10.8
### Patch Changes

- Updated dependencies [346edd7]
  - @prosopo/util@3.2.10
  - @prosopo/datasets@3.1.11
  - @prosopo/types@3.13.2
  - @prosopo/procaptcha-common@2.9.40
  - @prosopo/api@3.2.8

## 2.10.7
### Patch Changes

- Updated dependencies [22bfee7]
  - @prosopo/util@3.2.9
  - @prosopo/datasets@3.1.10
  - @prosopo/types@3.13.1
  - @prosopo/procaptcha-common@2.9.39
  - @prosopo/api@3.2.7

## 2.10.6
### Patch Changes

- Updated dependencies [e0fb3d6]
- Updated dependencies [e6d9553]
- Updated dependencies [f3f23e3]
  - @prosopo/util@3.2.8
  - @prosopo/types@3.13.0
  - @prosopo/datasets@3.1.9
  - @prosopo/api@3.2.6
  - @prosopo/procaptcha-common@2.9.38

## 2.10.5
### Patch Changes

- Updated dependencies [d5082a9]
- Updated dependencies [e1ea65f]
- Updated dependencies [c316257]
  - @prosopo/types@3.12.3
  - @prosopo/util@3.2.7
  - @prosopo/procaptcha-common@2.9.37
  - @prosopo/api@3.2.5
  - @prosopo/datasets@3.1.8

## 2.10.4
### Patch Changes

- Updated dependencies [adb89a6]
  - @prosopo/types@3.12.2
  - @prosopo/util@3.2.6
  - @prosopo/api@3.2.4
  - @prosopo/common@3.1.30
  - @prosopo/datasets@3.1.7
  - @prosopo/procaptcha-common@2.9.36

## 2.10.3
### Patch Changes

- Updated dependencies [c5ee492]
- Updated dependencies [a90eb54]
  - @prosopo/common@3.1.29
  - @prosopo/types@3.12.1
  - @prosopo/datasets@3.1.6
  - @prosopo/api@3.2.3
  - @prosopo/procaptcha-common@2.9.35

## 2.10.2
### Patch Changes

- Updated dependencies [676c5f2]
- Updated dependencies [feaca02]
  - @prosopo/types@3.12.0
  - @prosopo/procaptcha-common@2.9.34
  - @prosopo/api@3.2.2
  - @prosopo/datasets@3.1.5

## 2.10.1
### Patch Changes

- Updated dependencies [8148587]
  - @prosopo/types@3.11.1
  - @prosopo/api@3.2.1
  - @prosopo/datasets@3.1.4
  - @prosopo/procaptcha-common@2.9.33

## 2.10.0
### Minor Changes

- 7f6ffc5: Store behavioural for image challenges

### Patch Changes

- Updated dependencies [7f6ffc5]
  - @prosopo/types@3.11.0
  - @prosopo/api@3.2.0
  - @prosopo/datasets@3.1.3
  - @prosopo/procaptcha-common@2.9.32

## 2.9.38
### Patch Changes

- Updated dependencies [93fa086]
  - @prosopo/types@3.10.2
  - @prosopo/api@3.1.49
  - @prosopo/datasets@3.1.2
  - @prosopo/procaptcha-common@2.9.31

## 2.9.37
### Patch Changes

- Updated dependencies [cde7550]
  - @prosopo/types@3.10.1
  - @prosopo/api@3.1.48
  - @prosopo/datasets@3.1.1
  - @prosopo/procaptcha-common@2.9.30

## 2.9.36
### Patch Changes

- Updated dependencies [ad6d622]
  - @prosopo/datasets@3.1.0
  - @prosopo/types@3.10.0
  - @prosopo/api@3.1.47
  - @prosopo/procaptcha-common@2.9.29

## 2.9.35
### Patch Changes

- Updated dependencies [ff58a70]
  - @prosopo/types@3.9.0
  - @prosopo/api@3.1.46
  - @prosopo/datasets@3.0.63
  - @prosopo/procaptcha-common@2.9.28

## 2.9.34
### Patch Changes

  - @prosopo/datasets@3.0.62

## 2.9.33
### Patch Changes

- Updated dependencies [d2431cd]
  - @prosopo/types@3.8.4
  - @prosopo/datasets@3.0.61
  - @prosopo/api@3.1.45
  - @prosopo/procaptcha-common@2.9.27

## 2.9.32
### Patch Changes

  - @prosopo/datasets@3.0.60

## 2.9.31
### Patch Changes

- Updated dependencies [bd6995b]
  - @prosopo/types@3.8.3
  - @prosopo/api@3.1.44
  - @prosopo/datasets@3.0.59
  - @prosopo/procaptcha-common@2.9.26

## 2.9.30
### Patch Changes

- Updated dependencies [9633e58]
  - @prosopo/types@3.8.2
  - @prosopo/api@3.1.43
  - @prosopo/datasets@3.0.58
  - @prosopo/procaptcha-common@2.9.25

## 2.9.29
### Patch Changes

- Updated dependencies [f52a5c1]
  - @prosopo/types@3.8.1
  - @prosopo/api@3.1.42
  - @prosopo/datasets@3.0.57
  - @prosopo/procaptcha-common@2.9.24

## 2.9.28
### Patch Changes

  - @prosopo/datasets@3.0.56

## 2.9.27
### Patch Changes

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
- Updated dependencies [3acc333]
  - @prosopo/util@3.2.5
  - @prosopo/procaptcha-common@2.9.23
  - @prosopo/util-crypto@13.5.29
  - @prosopo/types@3.8.0
  - @prosopo/datasets@3.0.55
  - @prosopo/common@3.1.28
  - @prosopo/api@3.1.41

## 2.9.26
### Patch Changes

  - @prosopo/datasets@3.0.54

## 2.9.25
### Patch Changes

  - @prosopo/datasets@3.0.53

## 2.9.24
### Patch Changes

- Updated dependencies [141e462]
  - @prosopo/types@3.7.2
  - @prosopo/api@3.1.40
  - @prosopo/datasets@3.0.52
  - @prosopo/procaptcha-common@2.9.22

## 2.9.23
### Patch Changes

- Updated dependencies [345b25b]
  - @prosopo/types@3.7.1
  - @prosopo/api@3.1.39
  - @prosopo/datasets@3.0.51
  - @prosopo/procaptcha-common@2.9.21

## 2.9.22
### Patch Changes

- Updated dependencies [ce70a2b]
- Updated dependencies [c2b940f]
- Updated dependencies [f6b5094]
  - @prosopo/types@3.7.0
  - @prosopo/api@3.1.38
  - @prosopo/common@3.1.27
  - @prosopo/datasets@3.0.50
  - @prosopo/procaptcha-common@2.9.20

## 2.9.21
### Patch Changes

- 7d5eb3f: bump
- Updated dependencies [7d5eb3f]
  - @prosopo/api@3.1.37
  - @prosopo/common@3.1.26
  - @prosopo/datasets@3.0.49
  - @prosopo/procaptcha-common@2.9.19
  - @prosopo/types@3.6.4
  - @prosopo/util@3.2.4
  - @prosopo/util-crypto@13.5.28

## 2.9.20
### Patch Changes

- 93d92a7: little bump for publish all
- Updated dependencies [93d92a7]
  - @prosopo/api@3.1.36
  - @prosopo/common@3.1.25
  - @prosopo/datasets@3.0.48
  - @prosopo/procaptcha-common@2.9.18
  - @prosopo/types@3.6.3
  - @prosopo/util@3.2.3
  - @prosopo/util-crypto@13.5.27

## 2.9.19
### Patch Changes

- 8ee8434: bump node engines to 24 and npm version to 11
- cfee479: make @prosopo/config a dev dep
- Updated dependencies [8ee8434]
- Updated dependencies [cfee479]
  - @prosopo/procaptcha-common@2.9.17
  - @prosopo/util-crypto@13.5.26
  - @prosopo/datasets@3.0.47
  - @prosopo/common@3.1.24
  - @prosopo/types@3.6.2
  - @prosopo/util@3.2.2
  - @prosopo/api@3.1.35

## 2.9.18
### Patch Changes

- e926831: mega mini bump for all to trigger publish all
- Updated dependencies [e926831]
  - @prosopo/config@3.1.23
  - @prosopo/api@3.1.34
  - @prosopo/common@3.1.23
  - @prosopo/datasets@3.0.46
  - @prosopo/procaptcha-common@2.9.16
  - @prosopo/types@3.6.1
  - @prosopo/util@3.2.1
  - @prosopo/util-crypto@13.5.25

## 2.9.17
### Patch Changes

- Updated dependencies [9128d5e]
- Updated dependencies [9128d5e]
  - @prosopo/procaptcha-common@2.9.15

## 2.9.16
### Patch Changes

  - @prosopo/datasets@3.0.45

## 2.9.15
### Patch Changes

  - @prosopo/datasets@3.0.44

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
  - @prosopo/util@3.2.0
  - @prosopo/procaptcha-common@2.9.14
  - @prosopo/util-crypto@13.5.24
  - @prosopo/datasets@3.0.43
  - @prosopo/common@3.1.22
  - @prosopo/api@3.1.33
  - @prosopo/config@3.1.22

## 2.9.13
### Patch Changes

- Updated dependencies [8f1773a]
  - @prosopo/types@3.5.11
  - @prosopo/api@3.1.32
  - @prosopo/datasets@3.0.42
  - @prosopo/procaptcha-common@2.9.13

## 2.9.12
### Patch Changes

- Updated dependencies [cb8ab85]
  - @prosopo/types@3.5.10
  - @prosopo/api@3.1.31
  - @prosopo/datasets@3.0.41
  - @prosopo/procaptcha-common@2.9.12

## 2.9.11
### Patch Changes

- Updated dependencies [43907e8]
- Updated dependencies [005ce66]
- Updated dependencies [7101036]
  - @prosopo/types@3.5.9
  - @prosopo/util@3.1.7
  - @prosopo/datasets@3.0.40
  - @prosopo/api@3.1.30
  - @prosopo/procaptcha-common@2.9.11

## 2.9.10
### Patch Changes

- Updated dependencies [e5c259d]
  - @prosopo/types@3.5.8
  - @prosopo/datasets@3.0.39
  - @prosopo/api@3.1.29
  - @prosopo/procaptcha-common@2.9.10

## 2.9.9
### Patch Changes

- Updated dependencies [c9d8fdf]
- Updated dependencies [b8185a4]
  - @prosopo/api@3.1.28
  - @prosopo/common@3.1.21
  - @prosopo/config@3.1.21
  - @prosopo/datasets@3.0.38
  - @prosopo/procaptcha-common@2.9.9
  - @prosopo/types@3.5.7
  - @prosopo/util@3.1.6
  - @prosopo/util-crypto@13.5.23

## 2.9.8
### Patch Changes

- Updated dependencies [5d11a81]
  - @prosopo/types@3.5.6
  - @prosopo/api@3.1.27
  - @prosopo/datasets@3.0.37
  - @prosopo/procaptcha-common@2.9.8

## 2.9.7
### Patch Changes

- Updated dependencies [494c5a8]
  - @prosopo/types@3.5.5
  - @prosopo/datasets@3.0.36
  - @prosopo/api@3.1.26
  - @prosopo/procaptcha-common@2.9.7

## 2.9.6
### Patch Changes

- Updated dependencies [08ff50f]
  - @prosopo/types@3.5.4
  - @prosopo/datasets@3.0.35
  - @prosopo/api@3.1.25
  - @prosopo/procaptcha-common@2.9.6

## 2.9.5
### Patch Changes

- Updated dependencies [1e3a838]
  - @prosopo/config@3.1.20
  - @prosopo/procaptcha-common@2.9.5
  - @prosopo/api@3.1.24
  - @prosopo/common@3.1.20
  - @prosopo/datasets@3.0.34
  - @prosopo/types@3.5.3
  - @prosopo/util@3.1.5
  - @prosopo/util-crypto@13.5.22

## 2.9.4
### Patch Changes

- 5659b24: Release 3.4.4
- Updated dependencies [f912439]
- Updated dependencies [5659b24]
  - @prosopo/common@3.1.19
  - @prosopo/procaptcha-common@2.9.4
  - @prosopo/util-crypto@13.5.21
  - @prosopo/datasets@3.0.33
  - @prosopo/types@3.5.2
  - @prosopo/util@3.1.4
  - @prosopo/api@3.1.23
  - @prosopo/config@3.1.19

## 2.9.3
### Patch Changes

- 50c4120: Release 3.4.3
- Updated dependencies [52cd544]
- Updated dependencies [b117ba3]
- Updated dependencies [50c4120]
  - @prosopo/types@3.5.1
  - @prosopo/procaptcha-common@2.9.3
  - @prosopo/util-crypto@13.5.20
  - @prosopo/datasets@3.0.32
  - @prosopo/common@3.1.18
  - @prosopo/util@3.1.3
  - @prosopo/api@3.1.22
  - @prosopo/config@3.1.18

## 2.9.2
### Patch Changes

- 618703f: Release 3.4.2
- Updated dependencies [618703f]
- Updated dependencies [e20ad6b]
  - @prosopo/procaptcha-common@2.9.2
  - @prosopo/util-crypto@13.5.19
  - @prosopo/datasets@3.0.31
  - @prosopo/common@3.1.17
  - @prosopo/types@3.5.0
  - @prosopo/util@3.1.2
  - @prosopo/api@3.1.21
  - @prosopo/config@3.1.17

## 2.9.1
### Patch Changes

- 11303d9: Release 3.4.0
- 18cb28b: Release 3.4.1
- Updated dependencies [11303d9]
- Updated dependencies [18cb28b]
- Updated dependencies [11303d9]
  - @prosopo/procaptcha-common@2.9.1
  - @prosopo/util-crypto@13.5.18
  - @prosopo/datasets@3.0.30
  - @prosopo/common@3.1.16
  - @prosopo/types@3.4.1
  - @prosopo/util@3.1.1
  - @prosopo/api@3.1.20
  - @prosopo/config@3.1.16

## 2.9.0
### Minor Changes

- 6768f14: Update salt

### Patch Changes

- f3f7aec: Release 3.4.0
- Updated dependencies [f3f7aec]
- Updated dependencies [6768f14]
  - @prosopo/procaptcha-common@2.9.0
  - @prosopo/util-crypto@13.5.17
  - @prosopo/datasets@3.0.29
  - @prosopo/common@3.1.15
  - @prosopo/types@3.4.0
  - @prosopo/util@3.1.0
  - @prosopo/api@3.1.19
  - @prosopo/config@3.1.15

## 2.8.7
### Patch Changes

- Release 3.3.1
- 0824221: Release 3.2.4
- 72810f4: Fix TypeScript type checking by reordering project references and updating typecheck commands
- Updated dependencies [97edf3f]
- Updated dependencies
- Updated dependencies [0824221]
  - @prosopo/types@3.3.0
  - @prosopo/procaptcha-common@2.8.7
  - @prosopo/util-crypto@13.5.16
  - @prosopo/datasets@3.0.28
  - @prosopo/common@3.1.14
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
  - @prosopo/util-crypto@13.5.15
  - @prosopo/datasets@3.0.27
  - @prosopo/common@3.1.13
  - @prosopo/util@3.0.16
  - @prosopo/api@3.1.17
  - @prosopo/config@3.1.13

## 2.8.5
### Patch Changes

- 0824221: Release 3.2.4
- 72810f4: Fix TypeScript type checking by reordering project references and updating typecheck commands
- Updated dependencies [cf48565]
- Updated dependencies [0824221]
  - @prosopo/types@3.2.0
  - @prosopo/procaptcha-common@2.8.5
  - @prosopo/util-crypto@13.5.14
  - @prosopo/datasets@3.0.26
  - @prosopo/common@3.1.12
  - @prosopo/util@3.0.15
  - @prosopo/api@3.1.16
  - @prosopo/config@3.1.12

## 2.8.4
### Patch Changes

- 1a23649: Release 3.2.3
- Updated dependencies [0d1a33e]
- Updated dependencies [0d1a33e]
- Updated dependencies [1a23649]
  - @prosopo/types@3.1.4
  - @prosopo/procaptcha-common@2.8.4
  - @prosopo/util-crypto@13.5.13
  - @prosopo/datasets@3.0.25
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
  - @prosopo/util-crypto@13.5.12
  - @prosopo/datasets@3.0.24
  - @prosopo/common@3.1.10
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
  - @prosopo/util-crypto@13.5.11
  - @prosopo/datasets@3.0.23
  - @prosopo/common@3.1.9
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
  - @prosopo/util-crypto@13.5.10
  - @prosopo/datasets@3.0.22
  - @prosopo/common@3.1.8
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
  - @prosopo/util-crypto@13.5.9
  - @prosopo/datasets@3.0.21
  - @prosopo/common@3.1.7
  - @prosopo/types@3.1.0
  - @prosopo/util@3.0.10
  - @prosopo/api@3.1.11
  - @prosopo/config@3.1.7

## 2.7.25
### Patch Changes

- a07db04: Release 3.1.12
- Updated dependencies [9eed772]
- Updated dependencies [a07db04]
- Updated dependencies [ebb0168]
  - @prosopo/datasets@3.0.20
  - @prosopo/config@3.1.6
  - @prosopo/api@3.1.10
  - @prosopo/util@3.0.9
  - @prosopo/common@3.1.6
  - @prosopo/procaptcha-common@2.7.18
  - @prosopo/types@3.0.10
  - @prosopo/util-crypto@13.5.8

## 2.7.24
### Patch Changes

  - @prosopo/api@3.1.9
  - @prosopo/datasets@3.0.19

## 2.7.23
### Patch Changes

- 6960643: lint detect missing and unneccessary imports
- Updated dependencies [6960643]
  - @prosopo/procaptcha-common@2.7.17
  - @prosopo/util-crypto@13.5.7
  - @prosopo/datasets@3.0.18
  - @prosopo/common@3.1.5
  - @prosopo/types@3.0.9
  - @prosopo/util@3.0.8
  - @prosopo/api@3.1.8

## 2.7.22
### Patch Changes

- Updated dependencies [30e7d4d]
  - @prosopo/procaptcha-common@2.7.16
  - @prosopo/datasets@3.0.17
  - @prosopo/config@3.1.5
  - @prosopo/account@2.7.14
  - @prosopo/api@3.1.7
  - @prosopo/common@3.1.4
  - @prosopo/load-balancer@2.6.19
  - @prosopo/types@3.0.8
  - @prosopo/util@3.0.7
  - @prosopo/util-crypto@13.5.6

## 2.7.21
### Patch Changes

- 1f3a02f: Release 3.1.8
- Updated dependencies [1f3a02f]
  - @prosopo/procaptcha-common@2.7.15
  - @prosopo/datasets@3.0.16
  - @prosopo/api@3.1.6

## 2.7.20
### Patch Changes

- Updated dependencies [926df8a]
  - @prosopo/procaptcha-common@2.7.14
  - @prosopo/datasets@3.0.15
  - @prosopo/api@3.1.5

## 2.7.19
### Patch Changes

- Updated dependencies [44ffda2]
- Updated dependencies [a49b538]
  - @prosopo/config@3.1.4
  - @prosopo/common@3.1.3
  - @prosopo/account@2.7.13
  - @prosopo/api@3.1.4
  - @prosopo/datasets@3.0.14
  - @prosopo/load-balancer@2.6.18
  - @prosopo/procaptcha-common@2.7.13
  - @prosopo/types@3.0.7
  - @prosopo/util@3.0.6
  - @prosopo/util-crypto@13.5.5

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
  - @prosopo/load-balancer@2.6.17
  - @prosopo/account@2.7.12
  - @prosopo/common@3.1.2
  - @prosopo/types@3.0.6
  - @prosopo/api@3.1.3
  - @prosopo/config@3.1.3
  - @prosopo/util-crypto@13.5.4
  - @prosopo/datasets@3.0.13
  - @prosopo/util@3.0.5

## 2.7.17
### Patch Changes

- eb71691: configure typecheck before bundle for vue packages
- eb71691: make typecheck script always recompile
- Updated dependencies [eb71691]
- Updated dependencies [eb71691]
  - @prosopo/procaptcha-common@2.7.11
  - @prosopo/load-balancer@2.6.16
  - @prosopo/util-crypto@13.5.3
  - @prosopo/datasets@3.0.12
  - @prosopo/account@2.7.11
  - @prosopo/common@3.1.1
  - @prosopo/types@3.0.5
  - @prosopo/util@3.0.4
  - @prosopo/api@3.1.2
  - @prosopo/config@3.1.2

## 2.7.16
### Patch Changes

  - @prosopo/datasets@3.0.11

## 2.7.15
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
  - @prosopo/util-crypto@13.5.2
  - @prosopo/types@3.0.4
  - @prosopo/procaptcha-common@2.7.10
  - @prosopo/load-balancer@2.6.15
  - @prosopo/datasets@3.0.10
  - @prosopo/account@2.7.10
  - @prosopo/common@3.1.0
  - @prosopo/api@3.1.1
  - @prosopo/config@3.1.1

## 2.7.14
### Patch Changes

- Updated dependencies [b7c3258]
  - @prosopo/api@3.1.0
  - @prosopo/datasets@3.0.9

## 2.7.13
### Patch Changes

  - @prosopo/api@3.0.8
  - @prosopo/datasets@3.0.8

## 2.7.12
### Patch Changes

  - @prosopo/api@3.0.7
  - @prosopo/datasets@3.0.7

## 2.7.11
### Patch Changes

- Updated dependencies [b0d7207]
  - @prosopo/types@3.0.3
  - @prosopo/api@3.0.6
  - @prosopo/datasets@3.0.6
  - @prosopo/account@2.7.9
  - @prosopo/load-balancer@2.6.14
  - @prosopo/procaptcha-common@2.7.9

## 2.7.10
### Patch Changes

  - @prosopo/account@2.7.8
  - @prosopo/api@3.0.5
  - @prosopo/datasets@3.0.5
  - @prosopo/load-balancer@2.6.13
  - @prosopo/procaptcha-common@2.7.8
  - @prosopo/util@3.0.2

## 2.7.9
### Patch Changes

  - @prosopo/account@2.7.7
  - @prosopo/api@3.0.4
  - @prosopo/datasets@3.0.4
  - @prosopo/load-balancer@2.6.12
  - @prosopo/procaptcha-common@2.7.7
  - @prosopo/util@3.0.1

## 2.7.8
### Patch Changes

- Updated dependencies [f682f0c]
  - @prosopo/types@3.0.2
  - @prosopo/datasets@3.0.3
  - @prosopo/common@3.0.2
  - @prosopo/account@2.7.6
  - @prosopo/api@3.0.3
  - @prosopo/load-balancer@2.6.11
  - @prosopo/procaptcha-common@2.7.6

## 2.7.7
### Patch Changes

  - @prosopo/common@3.0.1
  - @prosopo/types@3.0.1
  - @prosopo/account@2.7.5
  - @prosopo/datasets@3.0.2
  - @prosopo/load-balancer@2.6.10
  - @prosopo/procaptcha-common@2.7.5
  - @prosopo/api@3.0.2

## 2.7.6
### Patch Changes

  - @prosopo/api@3.0.1
  - @prosopo/datasets@3.0.1

## 2.7.5
### Patch Changes

- Updated dependencies [64b5bcd]
  - @prosopo/datasets@3.0.0
  - @prosopo/common@3.0.0
  - @prosopo/types@3.0.0
  - @prosopo/util@3.0.0
  - @prosopo/api@3.0.0
  - @prosopo/account@2.7.4
  - @prosopo/load-balancer@2.6.9
  - @prosopo/procaptcha-common@2.7.4

## 2.7.4
### Patch Changes

- Updated dependencies [aee3efe]
  - @prosopo/types@2.10.0
  - @prosopo/account@2.7.3
  - @prosopo/api@2.7.2
  - @prosopo/datasets@2.7.3
  - @prosopo/load-balancer@2.6.8
  - @prosopo/procaptcha-common@2.7.3

## 2.7.3
### Patch Changes

- 86c22b8: structured logging
- Updated dependencies [86c22b8]
  - @prosopo/procaptcha-common@2.7.2
  - @prosopo/load-balancer@2.6.7
  - @prosopo/util-crypto@13.5.1
  - @prosopo/datasets@2.7.2
  - @prosopo/account@2.7.2
  - @prosopo/common@2.7.2
  - @prosopo/types@2.9.1
  - @prosopo/api@2.7.1
  - @prosopo/util@2.6.1

## 2.7.2
### Patch Changes

- Updated dependencies [d6de900]
  - @prosopo/api@2.7.0

## 2.7.1
### Patch Changes

- Updated dependencies [30bb383]
  - @prosopo/util-crypto@13.5.0
  - @prosopo/types@2.9.0
  - @prosopo/account@2.7.1
  - @prosopo/common@2.7.1
  - @prosopo/datasets@2.7.1
  - @prosopo/api@2.6.6
  - @prosopo/load-balancer@2.6.6
  - @prosopo/procaptcha-common@2.7.1

## 2.7.0
### Minor Changes

- 8f0644a: Taking required functions from polkadot/keyring and polkadot/util-crypto in-house and removing WASM dependencies. Adding @scure JS-based sr25519 function instead.

### Patch Changes

- Updated dependencies [8f0644a]
  - @prosopo/procaptcha-common@2.7.0
  - @prosopo/util-crypto@13.4.0
  - @prosopo/datasets@2.7.0
  - @prosopo/account@2.7.0
  - @prosopo/common@2.7.0
  - @prosopo/types@2.8.0
  - @prosopo/load-balancer@2.6.5
  - @prosopo/api@2.6.5

## 2.6.12

### Patch Changes

- Updated dependencies [ea38a1c]
  - @prosopo/procaptcha-common@2.6.11
  - @prosopo/datasets@2.6.12

## 2.6.11

### Patch Changes

- Updated dependencies [b2ae723]
  - @prosopo/procaptcha-common@2.6.10
  - @prosopo/datasets@2.6.11

## 2.6.10

### Patch Changes

- Updated dependencies [d17c67f]
  - @prosopo/procaptcha-common@2.6.9
  - @prosopo/datasets@2.6.10

## 2.6.9

### Patch Changes

- Updated dependencies [0d194f2]
  - @prosopo/procaptcha-common@2.6.8
  - @prosopo/datasets@2.6.9

## 2.6.8

### Patch Changes

- Updated dependencies [04cc7ee]
  - @prosopo/common@2.6.1
  - @prosopo/account@2.6.4
  - @prosopo/datasets@2.6.8
  - @prosopo/load-balancer@2.6.4
  - @prosopo/procaptcha-common@2.6.7
  - @prosopo/types@2.7.1
  - @prosopo/api@2.6.4

## 2.6.7

### Patch Changes

- Updated dependencies [bc892fa]
  - @prosopo/procaptcha-common@2.6.6
  - @prosopo/datasets@2.6.7

## 2.6.6

### Patch Changes

- Updated dependencies [84fc39f]
  - @prosopo/procaptcha-common@2.6.5
  - @prosopo/datasets@2.6.6

## 2.6.5

### Patch Changes

- Updated dependencies [5656b0c]
- Updated dependencies [5656b0c]
  - @prosopo/procaptcha-common@2.6.4
  - @prosopo/datasets@2.6.5

## 2.6.4

### Patch Changes

- Updated dependencies [6e1aef6]
  - @prosopo/types@2.7.0
  - @prosopo/account@2.6.3
  - @prosopo/api@2.6.3
  - @prosopo/datasets@2.6.4
  - @prosopo/load-balancer@2.6.3
  - @prosopo/procaptcha-common@2.6.3

## 2.6.3

### Patch Changes

- @prosopo/datasets@2.6.3

## 2.6.2

### Patch Changes

- Updated dependencies [6ff193a]
  - @prosopo/procaptcha-common@2.6.2
  - @prosopo/datasets@2.6.2
  - @prosopo/types@2.6.2
  - @prosopo/account@2.6.2
  - @prosopo/api@2.6.2
  - @prosopo/load-balancer@2.6.2

## 2.6.1

### Patch Changes

- Updated dependencies [52feffc]
  - @prosopo/datasets@2.6.1
  - @prosopo/types@2.6.1
  - @prosopo/account@2.6.1
  - @prosopo/api@2.6.1
  - @prosopo/load-balancer@2.6.1
  - @prosopo/procaptcha-common@2.6.1

## 2.6.0

### Minor Changes

- a0bfc8a: bump all pkg versions since independent versioning applied

### Patch Changes

- Updated dependencies [a0bfc8a]
  - @prosopo/account@2.6.0
  - @prosopo/api@2.6.0
  - @prosopo/common@2.6.0
  - @prosopo/datasets@2.6.0
  - @prosopo/load-balancer@2.6.0
  - @prosopo/procaptcha-common@2.6.0
  - @prosopo/types@2.6.0
  - @prosopo/util@2.6.0
