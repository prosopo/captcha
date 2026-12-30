# @prosopo/cli

## 3.12.20
### Patch Changes

- Updated dependencies [7b8e109]
- Updated dependencies [355efd3]
- Updated dependencies [070a7ed]
  - @prosopo/types@5.42.5
  - @prosopo/types-database@5.26.8
  - @prosopo/api@4.13.7
  - @prosopo/provider@5.41.8
  - @prosopo/util@3.8.3
  - @prosopo/common@3.3.2
  - @prosopo/env@3.7.24
  - @prosopo/keyring@2.10.53
  - @prosopo/locale@3.14.9
  - @prosopo/logger@2.1.17
  - @prosopo/dotenv@3.0.74

## 3.12.19
### Patch Changes

- Updated dependencies [7e0db72]
  - @prosopo/provider@5.41.7

## 3.12.18
### Patch Changes

- 8656ae9: A detector session handed out by the provider now only works from the network it was handed to (the same /24 for IPv4, the same /64 for IPv6). Used from anywhere else, the session's detector results are not read and the visitor gets an image challenge, as happens today when a session has expired. Sessions handed out by the previous release are still accepted while it rolls over.
  
  Every detector pool push now also changes which bundle each visitor is given. A push can carry the key for that mapping so every provider agrees; a provider given none makes its own.
- 3a23616: A provider can now serve image challenges from several datasets. `PROSOPO_IMAGE_DATASET_IDS` lists them, comma separated, and each challenge is drawn from one picked at random. A listed dataset this provider has not loaded is left out. With nothing listed, the provider serves its default dataset as before. A dataset named by the site key or the request still wins.
  
  A provider can also add ungraded rounds to an image challenge. `PROSOPO_IMAGE_UNSOLVED_COUNT` sets how many, and `PROSOPO_UNLABELLED_DATASET_ID` names the dataset of unsolved captchas they come from. They are added on top of the site's graded rounds. Only the graded rounds decide pass or fail, and the user's answers to every round are stored as before. Before this, a challenge with an unsolved round could not be submitted, because the provider looked for a solution to it. If no unsolved captchas are available, the challenge is now served with its graded rounds only, instead of failing.
  
  `provider_set_data_set` now loads a dataset whose captchas are all unsolved, so the unlabelled dataset can be loaded like any other. A dataset with some solved captchas still needs as many as the provider is configured to serve.
- 37ff30a: Serve every image captcha under ids made for that one challenge.
  
  The captcha ids, content ids and image hashes a browser receives are now fresh random values each time, and the dataset id it receives is too. The provider keeps the link back to the real ids with the pending challenge and maps a submitted answer back before grading it. Answers are still stored under the real ids, so labelling and reporting are unchanged. An id that was not served in that challenge is refused and uses the challenge up.
  
  Sealed image URLs can also carry a small image-processing instruction (a slight crop, brightness and contrast change, and re-encode), picked from a fixed number of variants per image so the CDN still caches them. It is off by default; `PROSOPO_ASSET_SEAL_VARIANTS` turns it on once the matching edge script is deployed. URLs sealed in the old format keep opening.
- Updated dependencies [4b4c6c4]
- Updated dependencies [8656ae9]
- Updated dependencies [3a23616]
- Updated dependencies [37ff30a]
- Updated dependencies [72cc13f]
  - @prosopo/provider@5.41.6
  - @prosopo/types@5.42.4
  - @prosopo/env@3.7.23
  - @prosopo/types-database@5.26.7
  - @prosopo/api@4.13.6
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.52

## 3.12.17
### Patch Changes

- Updated dependencies [51f4c10]
  - @prosopo/provider@5.41.5
  - @prosopo/env@3.7.22

## 3.12.16
### Patch Changes

- Updated dependencies [aef11df]
- Updated dependencies [a0a331a]
  - @prosopo/provider@5.41.4
  - @prosopo/types@5.42.3
  - @prosopo/types-database@5.26.6
  - @prosopo/api@4.13.5
  - @prosopo/common@3.3.2
  - @prosopo/env@3.7.21
  - @prosopo/keyring@2.10.51

## 3.12.15
### Patch Changes

- 0d40796: Store which site redeemed an authenticated session (`serverCheckedSiteKey`), and any other sites that tried and were refused (`rejectedVerifySiteKeys`), so a redemption can be traced back to the site that made it.
- Updated dependencies [0d40796]
  - @prosopo/provider@5.41.3
  - @prosopo/types@5.42.2
  - @prosopo/types-database@5.26.5
  - @prosopo/env@3.7.20
  - @prosopo/api@4.13.4
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.50

## 3.12.14
### Patch Changes

- d3c4e90: Only verify an allow-listed (authenticated) session for the site it was issued on, the same check every other captcha type already makes. Only fetch Web Bot Auth signer keys from public addresses: a signer name that resolves to a private, loopback or link-local address is refused when connecting, and a trailing dot no longer gets `localhost` past the host check.
- Updated dependencies [d3c4e90]
  - @prosopo/provider@5.41.2

## 3.12.13
### Patch Changes

- de615ad: Stop sending the board under the puzzle piece, and serve renderer 2 boards again.
- 625d70d: Puzzles with lookalike decoys place one of them so the piece overlaps it at its start (renderer 4).
- 4d89269: Share the puzzle board geometry between the widget and the provider, and animate the board for arrow-key moves as well as drags.
- Updated dependencies [de615ad]
- Updated dependencies [625d70d]
- Updated dependencies [4d89269]
- Updated dependencies [96eaea4]
  - @prosopo/provider@5.41.1
  - @prosopo/types@5.42.1
  - @prosopo/api@4.13.3
  - @prosopo/common@3.3.2
  - @prosopo/env@3.7.19
  - @prosopo/keyring@2.10.49
  - @prosopo/types-database@5.26.4

## 3.12.12
### Patch Changes

- Updated dependencies [abda5b1]
  - @prosopo/provider@5.41.0
  - @prosopo/types@5.42.0
  - @prosopo/api@4.13.2
  - @prosopo/common@3.3.2
  - @prosopo/env@3.7.18
  - @prosopo/keyring@2.10.48
  - @prosopo/types-database@5.26.3

## 3.12.11
### Patch Changes

- eb459fe: Rebuild the provider's behaviour decoder so it keeps the challenge marks, the page id and the "already sent up to" time in a solve's input batch. The previous build dropped them, so the provider stored the batch without marks and kept storing the separate puzzle and icon-order trails.
- Updated dependencies [eb459fe]
  - @prosopo/provider@5.40.3

## 3.12.10
### Patch Changes

- 81c3d08: Every captcha widget now notes in the page's input record when a challenge opens and when its answer is sent. The puzzle also notes when the piece is picked up, moved by a key and let go. So the provider can read a puzzle or icon-order trail from that record, and it stops storing the separate trail when the record already has it. Widgets still send the separate trail for now, so older providers keep working.
  
  The provider now stores only the part of the input record that an earlier answer from the same page has not already sent.
- Updated dependencies [81c3d08]
  - @prosopo/types@5.41.0
  - @prosopo/provider@5.40.2
  - @prosopo/api@4.13.1
  - @prosopo/common@3.3.2
  - @prosopo/env@3.7.17
  - @prosopo/keyring@2.10.47
  - @prosopo/types-database@5.26.2

## 3.12.9
### Patch Changes

- b97a415: The puzzle and icon-order captchas now fire `open-callback` when a challenge opens, as the image captcha already did. In invisible mode they also ignore `execute()` while a challenge is on screen.
  
  Pages that call `execute()` repeatedly until `open-callback` fires used to get a new puzzle every time, so users saw it swap out under them and could never finish it.
- 016e6ba: Rebuild the payload decoder.
- Updated dependencies [016e6ba]
  - @prosopo/provider@5.40.1

## 3.12.8
### Patch Changes

- b4f189f: Release the provider with wasm decision machine support.
- Updated dependencies [7737f83]
  - @prosopo/types@5.40.0
  - @prosopo/api@4.13.0
  - @prosopo/provider@5.40.0
  - @prosopo/common@3.3.2
  - @prosopo/env@3.7.16
  - @prosopo/keyring@2.10.46
  - @prosopo/types-database@5.26.1

## 3.12.7
### Patch Changes

- Updated dependencies [262ec41]
- Updated dependencies [a7b2c42]
- Updated dependencies [f5d1c3d]
- Updated dependencies [9aca715]
- Updated dependencies [9aca715]
  - @prosopo/types-database@5.26.0
  - @prosopo/provider@5.39.0
  - @prosopo/types@5.39.0
  - @prosopo/env@3.7.15
  - @prosopo/api@4.12.1
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.45

## 3.12.6
### Patch Changes

- cd7675f: Decision machines can call WebAssembly modules uploaded through the admin API.
- Updated dependencies [cd7675f]
- Updated dependencies [dab9014]
- Updated dependencies [0d590bc]
- Updated dependencies [555198b]
- Updated dependencies [7c8754d]
  - @prosopo/provider@5.38.0
  - @prosopo/types@5.38.0
  - @prosopo/types-database@5.25.0
  - @prosopo/api@4.12.0
  - @prosopo/common@3.3.2
  - @prosopo/env@3.7.14
  - @prosopo/keyring@2.10.44

## 3.12.5
### Patch Changes

- 61047b8: The appearance editor now has a **Start from** row offering the docs' example looks: Default, Green and square, Dark with orange, Pink and Dark navy. Picking one fills in its theme, colours, corners and font, which can then be changed further. Each button shows a small swatch of the look, and the button matching the current form is marked as chosen. The list is exported as `APPEARANCE_PRESETS`, with `isPreset` to check a form against one.
  - @prosopo/provider@5.37.4

## 3.12.4
### Patch Changes

- 57a13bf: Release the widget's saved-appearance support, the new `@prosopo/widget-appearance` editor and the checkbox fix for pages without a `process` global. `@prosopo/cli` names the release and its `cli-v` tag triggers publishing, but its `workspace:*` dependencies don't pick up the bumps by themselves.
- Updated dependencies [42f074e]
- Updated dependencies [26150e5]
- Updated dependencies [256d73d]
- Updated dependencies [4e10911]
- Updated dependencies [d313dc4]
  - @prosopo/provider@5.37.3
  - @prosopo/types@5.37.0
  - @prosopo/util@3.8.2
  - @prosopo/types-database@5.24.0
  - @prosopo/api@4.11.14
  - @prosopo/common@3.3.2
  - @prosopo/env@3.7.13
  - @prosopo/keyring@2.10.43
  - @prosopo/locale@3.14.8
  - @prosopo/logger@2.1.16
  - @prosopo/dotenv@3.0.73

## 3.12.3
### Patch Changes

- Updated dependencies [ec95232]
  - @prosopo/provider@5.37.2

## 3.12.2
### Patch Changes

- Updated dependencies [fbf5921]
- Updated dependencies [4f0039f]
- Updated dependencies [4f0039f]
- Updated dependencies [663539c]
  - @prosopo/provider@5.37.1
  - @prosopo/types@5.36.0
  - @prosopo/util@3.8.1
  - @prosopo/types-database@5.23.1
  - @prosopo/api@4.11.13
  - @prosopo/common@3.3.2
  - @prosopo/env@3.7.12
  - @prosopo/keyring@2.10.42
  - @prosopo/locale@3.14.7
  - @prosopo/logger@2.1.15
  - @prosopo/dotenv@3.0.72

## 3.12.1
### Patch Changes

- Updated dependencies [c4b5647]
- Updated dependencies [eb6ed17]
- Updated dependencies [1e3f6c3]
- Updated dependencies [def6204]
- Updated dependencies [91be3de]
- Updated dependencies [acdbc58]
- Updated dependencies [db707a9]
  - @prosopo/provider@5.37.0
  - @prosopo/types@5.35.0
  - @prosopo/types-database@5.23.0
  - @prosopo/util@3.8.0
  - @prosopo/env@3.7.11
  - @prosopo/keyring@2.10.41
  - @prosopo/api@4.11.12
  - @prosopo/common@3.3.2
  - @prosopo/locale@3.14.6
  - @prosopo/logger@2.1.14
  - @prosopo/dotenv@3.0.71

## 3.12.0
### Minor Changes

- 1f0cf4f: The deprecated `trafficFilter.abuserScoreThreshold` and `ipValidationRules.abuseScoreThreshold` no longer get a default, so they are no longer filled in on records that don't have them. Neither has been read for decisions since the reputation score replaced them; stored values still parse. The `abuserScoreThreshold` migration command, which only wrote that field, is removed.
- 793fe2a: The spam email domain sync now records which lists carry each domain. A domain no list has carried for 14 days (`SPAM_EMAIL_DOMAINS_EXPIRY_DAYS`) is removed, and domains on the allowlists (`SPAM_EMAIL_DOMAINS_ALLOWLIST_URLS`, plus rows marked `allow`) are never flagged. If a list shrinks by more than half, nothing expires that run. Hand-added domains are left alone. Two new CLI options: `update_spam_email_domains --dryRun` and `spam_email_domain_set --domain <d> --kind block|allow`.

### Patch Changes

- ab089b4: The cli now declares `@prosopo/native-bundle-payload` 0.2.0, whose native addon its bundle copies in. Without it the bundle could pick up a different, unbuilt copy of the package.
- Updated dependencies [b1c88ca]
- Updated dependencies [efd8f27]
- Updated dependencies [1f0cf4f]
- Updated dependencies [aacd5a8]
- Updated dependencies [897fcb3]
- Updated dependencies [45944f7]
- Updated dependencies [5998160]
- Updated dependencies [793fe2a]
- Updated dependencies [bb76442]
- Updated dependencies [05c784b]
  - @prosopo/types@5.34.0
  - @prosopo/types-database@5.22.0
  - @prosopo/provider@5.36.0
  - @prosopo/util@3.7.2
  - @prosopo/api@4.11.11
  - @prosopo/common@3.3.2
  - @prosopo/env@3.7.10
  - @prosopo/keyring@2.10.40
  - @prosopo/locale@3.14.5
  - @prosopo/logger@2.1.13
  - @prosopo/dotenv@3.0.70

## 3.11.17
### Patch Changes

- Updated dependencies [8ae0d52]
- Updated dependencies [2259e3a]
- Updated dependencies [02eed08]
- Updated dependencies [32fe779]
- Updated dependencies [2d029db]
  - @prosopo/types@5.33.0
  - @prosopo/provider@5.35.0
  - @prosopo/api@4.11.10
  - @prosopo/common@3.3.2
  - @prosopo/env@3.7.9
  - @prosopo/keyring@2.10.39

## 3.11.16
### Patch Changes

- Updated dependencies [7b76735]
  - @prosopo/provider@5.34.0

## 3.11.15
### Patch Changes

- Updated dependencies [78b2cf1]
- Updated dependencies [820cfb4]
  - @prosopo/provider@5.33.9
  - @prosopo/types@5.32.7
  - @prosopo/api@4.11.9
  - @prosopo/common@3.3.2
  - @prosopo/env@3.7.8
  - @prosopo/keyring@2.10.38

## 3.11.14
### Patch Changes

- Updated dependencies [869afe9]
- Updated dependencies [3bf430f]
  - @prosopo/types@5.32.6
  - @prosopo/provider@5.33.8
  - @prosopo/api@4.11.8
  - @prosopo/common@3.3.2
  - @prosopo/env@3.7.7
  - @prosopo/keyring@2.10.37

## 3.11.13
### Patch Changes

  - @prosopo/env@3.7.6
  - @prosopo/provider@5.33.7

## 3.11.12
### Patch Changes

- Updated dependencies [39f7f5d]
- Updated dependencies [72a65e0]
  - @prosopo/types@5.32.5
  - @prosopo/provider@5.33.6
  - @prosopo/api@4.11.7
  - @prosopo/common@3.3.2
  - @prosopo/env@3.7.5
  - @prosopo/keyring@2.10.36

## 3.11.11
### Patch Changes

- Updated dependencies [70f698c]
  - @prosopo/provider@5.33.5

## 3.11.10
### Patch Changes

- 4d2a7fc: The checkbox frame also posts the frame's own coordinates for each forwarded mouse move.
- 84cc501: Client settings can carry a site profile, which decision machines receive at verify.
- Updated dependencies [50cf56e]
- Updated dependencies [84cc501]
- Updated dependencies [73f2e14]
  - @prosopo/provider@5.33.4
  - @prosopo/types@5.32.4
  - @prosopo/api@4.11.6
  - @prosopo/common@3.3.2
  - @prosopo/env@3.7.4
  - @prosopo/keyring@2.10.35

## 3.11.9
### Patch Changes

- b4e427e: The checkbox frame also posts its pointer moves to the page, with the moves each event merged.

## 3.11.8
### Patch Changes

- 3162109: The checkbox shows the spinner until its frame has drawn, and a plain checkbox if the frame fails to load.
- 2fa0548: Client settings can record the widget mode a site renders, and routing receives it with the request's mode.
- 1a51d8b: A correct image, puzzle or audio solve can now be escalated to another captcha type by the routing machine, as PoW and icon order solves already could. The provider runs a second routing pass on the new `postImage`, `postPuzzle` and `postAudio` phases, and the widget hands the user on to the follow-up challenge instead of issuing a token. Audio is judged against the visual type of the session it was served on.
  
  Escalations are capped at two in a row per visit (`escalationDepth` on the session), so a machine cannot bounce a user between two types for as long as they keep solving.
- Updated dependencies [2fa0548]
- Updated dependencies [1a51d8b]
  - @prosopo/types@5.32.3
  - @prosopo/provider@5.33.3
  - @prosopo/api@4.11.5
  - @prosopo/common@3.3.2
  - @prosopo/env@3.7.3
  - @prosopo/keyring@2.10.34

## 3.11.7
### Patch Changes

- b0d6c75: The checkbox frame includes each event's time in the pointer and mouse messages it posts to the page.

## 3.11.6
### Patch Changes

- fccb9d9: Release the widget logo link change.

## 3.11.5
### Patch Changes

- Updated dependencies [da603f4]
  - @prosopo/types@5.32.2
  - @prosopo/provider@5.33.2
  - @prosopo/api@4.11.4
  - @prosopo/common@3.3.2
  - @prosopo/env@3.7.2
  - @prosopo/keyring@2.10.33

## 3.11.4
### Patch Changes

- a06ca60: Decision machines can now read the session's WebRTC signal: routing machines as `raw.webrtc`, and verify-time decide rules as `webrtc`. The post-solve routing pass and escalated sessions carry it from the session where it was gathered.
- Updated dependencies [a06ca60]
  - @prosopo/types@5.32.1
  - @prosopo/provider@5.33.1
  - @prosopo/api@4.11.3
  - @prosopo/common@3.3.2
  - @prosopo/env@3.7.1
  - @prosopo/keyring@2.10.32

## 3.11.3
### Patch Changes

- fe8c938: Release alongside the framed checkbox input fix in the widget.

## 3.11.2
### Patch Changes

- Updated dependencies [55da81f]
  - @prosopo/types@5.32.0
  - @prosopo/env@3.7.0
  - @prosopo/provider@5.33.0
  - @prosopo/api@4.11.2
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.31

## 3.11.1
### Patch Changes

- Updated dependencies [1f29d99]
- Updated dependencies [adabe50]
  - @prosopo/types@5.31.0
  - @prosopo/provider@5.32.0
  - @prosopo/api@4.11.1
  - @prosopo/common@3.3.2
  - @prosopo/env@3.6.99
  - @prosopo/keyring@2.10.30

## 3.11.0
### Minor Changes

- b877bd4: Check where a browser's WebRTC traffic comes from. When a provider runs the stun-probe sidecar, it gives the widget a STUN address. The widget gathers WebRTC candidates while detection runs and sends them with the frictionless request. The provider asks stun-probe whether the STUN request really arrived and from which address, and stores the result on the session. A mismatch with the HTTP address means the HTTP traffic went through a proxy that the UDP traffic skipped. Only the outcome and the leaked address's network are stored, never the address. Nothing routes on it yet.

### Patch Changes

- Updated dependencies [2df0139]
- Updated dependencies [a7a60f4]
- Updated dependencies [a7a60f4]
- Updated dependencies [b877bd4]
  - @prosopo/provider@5.31.0
  - @prosopo/types@5.30.0
  - @prosopo/api@4.11.0
  - @prosopo/common@3.3.2
  - @prosopo/env@3.6.98
  - @prosopo/keyring@2.10.29

## 3.10.13
### Patch Changes

- Updated dependencies [0f600c3]
  - @prosopo/provider@5.30.2

## 3.10.12
### Patch Changes

- Updated dependencies [93620d4]
  - @prosopo/provider@5.30.1
  - @prosopo/types@5.29.1
  - @prosopo/api@4.10.4
  - @prosopo/common@3.3.2
  - @prosopo/env@3.6.97
  - @prosopo/keyring@2.10.28

## 3.10.11
### Patch Changes

- 6c07dfe: `getConfig` (exported as `defaultConfig`), `start` and `authMiddleware` take one object argument instead of several optional positional ones. CLI flags are unchanged.
- 5c1d60e: `ensure_external_indexes` now connects to the central database before ensuring its indexes, and closes the connection afterwards. Before, it never connected, so it skipped every collection and still reported success.
- Updated dependencies [31ba8be]
- Updated dependencies [051d218]
- Updated dependencies [391182a]
- Updated dependencies [ed81f2a]
- Updated dependencies [9b460b4]
- Updated dependencies [d30aaea]
- Updated dependencies [1b71105]
- Updated dependencies [6c07dfe]
- Updated dependencies [f9540f2]
- Updated dependencies [88aa878]
- Updated dependencies [32075aa]
- Updated dependencies [8e1ce57]
- Updated dependencies [821743e]
- Updated dependencies [66f512b]
- Updated dependencies [89c3078]
- Updated dependencies [eb5b4ae]
- Updated dependencies [70eeb41]
- Updated dependencies [f868427]
- Updated dependencies [14e524b]
- Updated dependencies [206235c]
- Updated dependencies [5345619]
- Updated dependencies [8e1ce57]
- Updated dependencies [8e1ce57]
- Updated dependencies [8e1ce57]
- Updated dependencies [8e1ce57]
- Updated dependencies [8e1ce57]
- Updated dependencies [8e1ce57]
- Updated dependencies [8e1ce57]
- Updated dependencies [d89de6c]
- Updated dependencies [8e1ce57]
- Updated dependencies [8e1ce57]
- Updated dependencies [cfba6f9]
- Updated dependencies [502ec6e]
- Updated dependencies [2e606df]
- Updated dependencies [f7e7ea0]
- Updated dependencies [c8f0b16]
- Updated dependencies [06d1e89]
- Updated dependencies [8c68a26]
- Updated dependencies [21877ba]
- Updated dependencies [c677fb6]
- Updated dependencies [818c669]
  - @prosopo/provider@5.30.0
  - @prosopo/types@5.29.0
  - @prosopo/api@4.10.3
  - @prosopo/keyring@2.10.27
  - @prosopo/logger@2.1.12
  - @prosopo/util@3.7.1
  - @prosopo/env@3.6.96
  - @prosopo/common@3.3.2
  - @prosopo/workspace@3.2.6
  - @prosopo/dotenv@3.0.69
  - @prosopo/locale@3.14.4

## 3.10.10
### Patch Changes

- Updated dependencies [7a4767d]
- Updated dependencies [624db1a]
  - @prosopo/provider@5.29.2
  - @prosopo/types@5.28.2
  - @prosopo/env@3.6.95
  - @prosopo/api@4.10.2
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.26

## 3.10.9
### Patch Changes

- b2e3f27: Accept behavioural data up to 512 KB on captcha answers. The cap was 128 KB. A visitor who moves around the page for a while fills the widget's behaviour buffers, and the encrypted data then goes over 128 KB. Their image answer was rejected with a 400, and the widget started a new challenge straight away. They could not get past the captcha. On 9 Nov, 502 of the 537 rejected image answers in 24 hours were over the old cap. A full buffer is about 340 KB, so the new cap leaves room to spare.
  
  The provider now also logs refused captcha answers at info, with the error site and the length of each field, so the next cause like this shows up in the logs.
- 4693a20: Download the provider image's GeoLite2 databases from the publisher's `download` branch on raw.githubusercontent.com instead of via git.io, which redirects to GitHub release assets. Those returned 504 for hours on 8 Nov and broke the provider image build. The files are the same.
- Updated dependencies [b2e3f27]
  - @prosopo/types@5.28.1
  - @prosopo/provider@5.29.1
  - @prosopo/api@4.10.1
  - @prosopo/common@3.3.2
  - @prosopo/env@3.6.94
  - @prosopo/keyring@2.10.25

## 3.10.8
### Patch Changes

- af1b2d3: Stop CI depending on GitHub release downloads, which returned 504 for hours on 8 Nov and failed every PR. The actionlint check is removed. gitleaks and hadolint are now copied out of their official Docker Hub images, pinned by digest, instead of downloaded from GitHub releases.
- Updated dependencies [2732f63]
- Updated dependencies [196f2c0]
- Updated dependencies [6b8a477]
- Updated dependencies [fc89f02]
  - @prosopo/provider@5.29.0
  - @prosopo/util@3.7.0
  - @prosopo/types@5.28.0
  - @prosopo/api@4.10.0
  - @prosopo/keyring@2.10.24
  - @prosopo/locale@3.14.3
  - @prosopo/logger@2.1.11
  - @prosopo/common@3.3.2
  - @prosopo/env@3.6.93
  - @prosopo/dotenv@3.0.68

## 3.10.7
### Patch Changes

- Updated dependencies [e1cb7f4]
- Updated dependencies [213678a]
- Updated dependencies [7caad4c]
- Updated dependencies [6b96e77]
- Updated dependencies [a191c21]
  - @prosopo/types@5.27.0
  - @prosopo/provider@5.28.1
  - @prosopo/util@3.6.1
  - @prosopo/api@4.9.2
  - @prosopo/common@3.3.2
  - @prosopo/env@3.6.92
  - @prosopo/keyring@2.10.23
  - @prosopo/locale@3.14.2
  - @prosopo/logger@2.1.10
  - @prosopo/workspace@3.2.6
  - @prosopo/dotenv@3.0.67

## 3.10.6
### Patch Changes

- 65d87f2: Provider deployments now define provider1 and provider2 from one shared block, and both always pull their image. Mongo and Redis no longer have host ports and sit on a private network that only their users can join. Development and test compose files bind datastores to localhost only.
- 65d87f2: The provider now keeps retrying and logging when its database is not reachable at startup, for as long as that takes, instead of crashing. Containers can start in any order.
- Updated dependencies [65d87f2]
- Updated dependencies [d9520ea]
- Updated dependencies [1ba238e]
  - @prosopo/provider@5.28.0
  - @prosopo/types@5.26.0
  - @prosopo/util@3.6.0
  - @prosopo/api@4.9.1
  - @prosopo/env@3.6.91
  - @prosopo/common@3.3.2
  - @prosopo/keyring@2.10.22
  - @prosopo/locale@3.14.1
  - @prosopo/logger@2.1.9
  - @prosopo/dotenv@3.0.66

## 3.10.5
### Patch Changes

- Updated dependencies [b80b627]
- Updated dependencies [007f43c]
- Updated dependencies [ec54f21]
  - @prosopo/provider@5.27.0
  - @prosopo/types@5.25.0
  - @prosopo/api@4.9.0
  - @prosopo/common@3.3.2
  - @prosopo/env@3.6.90
  - @prosopo/keyring@2.10.21

## 3.10.4
### Patch Changes

- f9a2e30: Stop logging the provider's whole config at debug level on start. It included database URIs, the Redis password, API keys and account secrets in plain text.
- cc3436f: `ensure_indexes` now builds the provider's indexes instead of stopping with `mongoCaptchaUri not set in config`. That check belongs to `ensure_external_indexes`, which writes to the separate captcha store; `ensure_indexes` only touches the provider's own database, so a node without a captcha store, such as every self-hosted one, could never run it.
- 04b6f70: The provider now decodes sealed detector payloads with
  `@prosopo/native-bundle-payload`, a compiled Rust module published to npm. It
  is the same code Prosopo's own servers use to read these payloads, and the
  provider has stopped carrying its own TypeScript copy. It accepts and rejects
  exactly the payloads the old decoder did, and a payload it cannot read still
  counts as "decryption failed".
  
  - `decodePayload.js` has been regenerated. It is about half its old size, and a
    full decode takes about 1.2 ms instead of 3.8 ms.
  - `@prosopo/provider` depends on `@prosopo/native-bundle-payload` 0.1.0, a
    prebuilt linux-x64 binary, so you don't need Rust to install it.
  - The CLI bundle copies the binary beside `decodePayload.js`, as it already
    does for the other native modules, so the Docker image needs no
    `node_modules`. `@prosopo/native-*` packages are now hoisted so the CLI build
    can find them.
  - Open-format payloads (`open-v1`) are unchanged.
- cdea91f: Stop malformed input from turning into silent wrong values or unhandled throws. Numbers from env vars, headers, request fields and CLI flags are now parsed strictly: "12abc" is no longer read as 12, and an empty string is no longer read as 0. A bad request timestamp now gets a 400 response instead of a 500 or NaN. JSON reads name the file or source that was bad, and JSON writes no longer throw on bigints. Composite IP addresses and dates that cannot be read are now rejected instead of crashing or slipping through as an Invalid Date.
- Updated dependencies [91ef450]
- Updated dependencies [04b6f70]
- Updated dependencies [7c58be4]
- Updated dependencies [cdea91f]
- Updated dependencies [f679760]
- Updated dependencies [cf9a1bb]
- Updated dependencies [cdea91f]
- Updated dependencies [ec4ed10]
  - @prosopo/provider@5.26.2
  - @prosopo/types@5.24.0
  - @prosopo/api@4.8.7
  - @prosopo/locale@3.14.0
  - @prosopo/logger@2.1.8
  - @prosopo/util@3.5.0
  - @prosopo/common@3.3.2
  - @prosopo/env@3.6.89
  - @prosopo/keyring@2.10.20
  - @prosopo/dotenv@3.0.65

## 3.10.3
### Patch Changes

- bea67d6: Decide whether a visitor is on a phone in one place, from the same inputs, wherever the provider needs to know.
  
  Frictionless routing, post-PoW routing, the decision machines, puzzle sizing on escalation and puzzle issuance each built that verdict themselves, and fed it different evidence. Post-PoW routing judged the device before the solve was decrypted, so the touch readings the solve carried never counted, while the escalation that followed judged it again with them included. They now share `deriveDevice`, which takes the user agent, client hints, IP lookup, packet size, in-app flag and, wherever a solve exists, what that solve said about the input device. Post-PoW routing computes it once and the escalation reuses it. An escalated session keeps the solve's two device readings, so a puzzle issued for it judges the same device.
  
  An iPad that sends a Mac user agent but taps with a finger can now be recognised from its taps after a solve. The weighing itself is unchanged: a touchscreen laptop, or a phone browser asking for the desktop site, still counts as a desktop.
- Updated dependencies [bea67d6]
  - @prosopo/provider@5.26.1
  - @prosopo/types@5.23.1
  - @prosopo/api@4.8.6
  - @prosopo/common@3.3.2
  - @prosopo/env@3.6.88
  - @prosopo/keyring@2.10.19

## 3.10.2
### Patch Changes

- 20c1b77: Release the widget changes that record visitor behaviour from the moment the script loads. The release version follows `@prosopo/cli`, so it needs its own bump to cut a new release.

## 3.10.1
### Patch Changes

- Updated dependencies [ae0fc8d]
- Updated dependencies [77fdb57]
  - @prosopo/types@5.23.0
  - @prosopo/provider@5.26.0
  - @prosopo/api@4.8.5
  - @prosopo/common@3.3.2
  - @prosopo/env@3.6.87
  - @prosopo/keyring@2.10.18

## 3.10.0
### Minor Changes

- 8bf0957: The IP lookup now reads a detector risk for the address (a number from 0 to 1, or nothing when there is no evidence) and keeps it on the lookup result, so it is saved with the session's IP info and written to the frictionless decision log next to the session's own bot score.
  
  Sites get a new setting, `ipDetectorRiskWeight` (0 to 1, default 0). When it is above 0, the frictionless flow adds weight × risk to the bot score, capped at 1, before comparing it with the site's thresholds. It can only change which challenge is served; it never blocks. The amount added is recorded in the session's score components, and the log shows the score before and after. At the default of 0 nothing changes.

### Patch Changes

- Updated dependencies [8bf0957]
  - @prosopo/types@5.22.0
  - @prosopo/provider@5.25.0
  - @prosopo/api@4.8.4
  - @prosopo/common@3.3.2
  - @prosopo/env@3.6.86
  - @prosopo/keyring@2.10.17

## 3.9.8
### Patch Changes

- Updated dependencies [3815778]
- Updated dependencies [b18a733]
- Updated dependencies [fb7e3ec]
- Updated dependencies [25a151e]
  - @prosopo/provider@5.24.0
  - @prosopo/types@5.21.0
  - @prosopo/api@4.8.3
  - @prosopo/common@3.3.2
  - @prosopo/env@3.6.85
  - @prosopo/keyring@2.10.16

## 3.9.7
### Patch Changes

- Updated dependencies [23ef59a]
- Updated dependencies [b52263f]
  - @prosopo/types@5.20.2
  - @prosopo/api@4.8.2
  - @prosopo/common@3.3.2
  - @prosopo/env@3.6.84
  - @prosopo/keyring@2.10.15
  - @prosopo/provider@5.23.2
  - @prosopo/workspace@3.2.6
  - @prosopo/dotenv@3.0.64
  - @prosopo/locale@3.13.2
  - @prosopo/logger@2.1.7
  - @prosopo/util@3.4.0

## 3.9.6
### Patch Changes

- Updated dependencies [f019ec4]
  - @prosopo/types@5.20.1
  - @prosopo/api@4.8.1
  - @prosopo/common@3.3.2
  - @prosopo/env@3.6.83
  - @prosopo/keyring@2.10.14
  - @prosopo/provider@5.23.1

## 3.9.5
### Patch Changes

- 1966fc1: Bump the npm-minor-and-patch group across 1 directory with 15 updates
- Updated dependencies [736e988]
- Updated dependencies [ab3c124]
- Updated dependencies [1966fc1]
- Updated dependencies [c69b636]
- Updated dependencies [78107d9]
- Updated dependencies [d6cc6fe]
- Updated dependencies [7cabc96]
- Updated dependencies [f13677e]
- Updated dependencies [3473baf]
- Updated dependencies [77bd891]
- Updated dependencies [cb7db6c]
- Updated dependencies [76b6edd]
  - @prosopo/provider@5.23.0
  - @prosopo/common@3.3.2
  - @prosopo/dotenv@3.0.64
  - @prosopo/keyring@2.10.13
  - @prosopo/locale@3.13.2
  - @prosopo/logger@2.1.7
  - @prosopo/types@5.20.0
  - @prosopo/util@3.4.0
  - @prosopo/workspace@3.2.6
  - @prosopo/api@4.8.0
  - @prosopo/env@3.6.82

## 3.9.4
### Patch Changes

- 92aa8f5: Release the provider changes that were versioned as v3.9.3 but never published, because that release's build failed: traffic filter exceptions, plus account market countries reaching providers.

## 3.9.3
### Patch Changes

- 2086040: Each kind of build now writes to its own folder under dist: dist/esm (vite ESM), dist/cjs (vite CommonJS), dist/types (declarations), dist/tsc (plain tsc), dist/bundle and dist/bundle-webpack (bundles) and dist/native (the Rust addons). Turbo caches each folder separately, so building one variant no longer overwrites or invalidates another. Package exports point at the new folders; anything importing a file from dist by path has to add the variant folder.
  
  The Rust addons are no longer committed. They are built into dist/native, in debug for development and tests and fully optimised when NODE_ENV=production, so building them now needs a Rust toolchain.
  
  Code that found the repo root or its certificates by climbing a fixed number of folders up from its own file now starts from its package's folder instead (new `packageDir` in @prosopo/util/node). The fixed count stopped working once the build output moved one folder deeper.
- Updated dependencies [870fab7]
- Updated dependencies [2086040]
- Updated dependencies [915f30b]
  - @prosopo/provider@5.22.0
  - @prosopo/api@4.7.7
  - @prosopo/common@3.3.1
  - @prosopo/dotenv@3.0.63
  - @prosopo/env@3.6.81
  - @prosopo/keyring@2.10.12
  - @prosopo/locale@3.13.1
  - @prosopo/logger@2.1.6
  - @prosopo/types@5.19.0
  - @prosopo/util@3.3.17
  - @prosopo/workspace@3.2.5

## 3.9.2
### Patch Changes

- Updated dependencies [5c9792b]
- Updated dependencies [4201cf0]
  - @prosopo/provider@5.21.1

## 3.9.1
### Patch Changes

- 0d94ae6: Pin Node to 24.22.1 in every Docker image and CI workflow, the first 24.x release with the fix for CVE-2026-111497 (an out-of-bounds write in the bundled Brotli decoder that can lead to remote code execution).
  
  Before this, everything asked for plain `24`, which does not guarantee a patched build. Docker reuses a cached base image, and `setup-node` uses whatever 24.x a runner already has cached.
  
  The provider image needed more than a tag bump. Its runtime, `gcr.io/distroless/nodejs24-debian12`, is stuck on Node 24.14.0 and will not get the fix. It now runs on `nodejs24-debian13`, pinned by digest because distroless publishes no Node version tags. The builder moves to `node:24.22.1-trixie-slim` so both stages still use the same Debian release and glibc. Sharp and the native ja4, merkle and puzzle addons were checked loading on the new runtime.

## 3.9.0
### Minor Changes

- 159766a: Let a self-hosted provider run a detector you built yourself, and ship a working example built on BotD.
  
  Until now the only detector a provider could load was ours. Its output can only be read by the closed decoder in the
  provider, so a self-hosted node with any other detector had nothing to score visitors with.
  
  **Open detector format.** A pool bundle can now be marked `format: "open-v1"`. The provider reads those bundles with a
  short, documented decoder: an AES-256-GCM payload whose key is wrapped with the bundle's RSA-OAEP public key, carrying
  `{ score, timestamp, userId, userAgent, headHash, d }`. The same checks apply as for our detector — the token must
  match this visitor's account, user agent and page, and be under ten minutes old — and `d` reaches decision and routing
  machines as `input.d`. Open bundles are only loaded when `PROSOPO_DETECTOR_OPEN_FORMAT=1`; the hosted fleet never sets
  it, so nothing changes there.
  
  **`demos/detector-botd`.** A detector built on BotD that scores automated browsers as 1 and everything else as 0, plus a
  `pool` script that builds the bundles with a fresh keypair each. Writing your own detector means replacing one function;
  the encryption is done for you.
  
  **`detector_pool_set` CLI command.** Writes a pool read from stdin into the provider's pool directory. Stdin rather than a
  file because the provider image runs as a non-root user and cannot read a file copied in as root.
  
  **Self-hosted compose and image.** The image now creates its pool directory owned by the runtime user, and the
  self-hosted compose file mounts a `detector_pool` volume there and turns the open format on. The compose file no longer
  defaults to provider 3.8.19, which it had silently stayed on for nineteen releases: `generateSelfHostedEnv.ts` writes
  the version of the checkout it runs from.
  
  `SELF_HOSTING.md` gains a "Bring your own detector" section and now loads the widget with `type="module"`, which the
  bundle has needed since it was split into chunks.
  
  Tested end to end on a stack built from this branch: stock headless Chromium was flagged by BotD and served a puzzle,
  headed Chromium passed with proof of work, the detector's signals were stored on the session, and a provider without
  the flag rejected the pool.

### Patch Changes

- 5a1db28: Fix four things that broke the self-hosting guide for anyone starting from a fresh clone.
  
  - **The `fingerprintjs` submodule used an SSH URL**, so it could only be fetched by someone with GitHub SSH keys. It is
    now HTTPS. The repository is public, so nobody needs credentials for it. Without it `pnpm run build:all` fails.
  - **The guide ran the env script before anything was built.** The script imports built workspace packages, so on a fresh
    clone it crashed with `ERR_MODULE_NOT_FOUND`. The guide now clones with `--recurse-submodules` and runs
    `pnpm run build:all` in step 1.
  - **Every `docker compose exec` in the guide failed** with "no configuration file provided", because the compose file is
    not named `docker-compose.yml`. `generateSelfHostedEnv.ts` now writes `COMPOSE_FILE=docker-compose.self-hosted.yml`
    into `.env`, which Compose reads on its own, so plain `docker compose` commands work.
  - **The provider CLI exited 0 on a command it did not have.** An older image given `detector_pool_set` did nothing and
    reported success. It now fails with `Unknown command`.
- Updated dependencies [d02b3bc]
- Updated dependencies [b460b0b]
- Updated dependencies [159766a]
  - @prosopo/provider@5.21.0
  - @prosopo/locale@3.13.0
  - @prosopo/types@5.18.0
  - @prosopo/env@3.6.80
  - @prosopo/api@4.7.6
  - @prosopo/common@3.3.0
  - @prosopo/keyring@2.10.11

## 3.8.38
### Patch Changes

- 749fe8a: Finish holding express at 4, and build `@prosopo/fingerprint` before the
  provider that imports it.
  
  v3.8.37 pinned `@prosopo/locale` back to express 4 because the i18next
  middleware has no express 5 typings, but left `provider`, `cli`,
  `api-express-router` and the two demos on express 5. That split the workspace:
  `provider` takes the middleware handler from `locale`, which is now typed for
  express 4, and hands it to its own express 5 `app.use`, which does not accept
  it. All six are on express 4 now.
  
  Separately, `packages/provider` gained a dependency on `@prosopo/fingerprint`
  without a matching tsconfig project reference, so `tsc --build` did not build
  it first. A full build hid this because something else built fingerprint
  earlier; a partial build of just the packages a consumer needs did not, and
  failed with "Cannot find module '@prosopo/fingerprint/summary'". The reference
  is now declared.
  
  Lift the express pins together with the dependabot ignore once the middleware
  ships express 5 typings.
- Updated dependencies [749fe8a]
  - @prosopo/provider@5.20.2

## 3.8.37
### Patch Changes

- Updated dependencies [49892fc]
  - @prosopo/locale@3.12.1
  - @prosopo/provider@5.20.1
  - @prosopo/types@5.17.1
  - @prosopo/api@4.7.5
  - @prosopo/common@3.3.0
  - @prosopo/env@3.6.79
  - @prosopo/keyring@2.10.10

## 3.8.36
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
- Updated dependencies [22f0721]
- Updated dependencies [860948c]
  - @prosopo/api@4.7.4
  - @prosopo/common@3.3.0
  - @prosopo/dotenv@3.0.62
  - @prosopo/env@3.6.78
  - @prosopo/keyring@2.10.9
  - @prosopo/locale@3.12.0
  - @prosopo/logger@2.1.5
  - @prosopo/provider@5.20.0
  - @prosopo/types@5.17.0
  - @prosopo/util@3.3.16
  - @prosopo/workspace@3.2.4

## 3.8.35
### Patch Changes

- Updated dependencies [5421e87]
- Updated dependencies [a00fb86]
  - @prosopo/provider@5.19.4

## 3.8.34
### Patch Changes

- Updated dependencies [ebcd4ed]
- Updated dependencies [b6e9459]
- Updated dependencies [3c5d196]
  - @prosopo/provider@5.19.3
  - @prosopo/locale@3.11.1
  - @prosopo/common@3.2.3
  - @prosopo/types@5.16.3
  - @prosopo/workspace@3.2.3
  - @prosopo/api@4.7.3
  - @prosopo/dotenv@3.0.61
  - @prosopo/env@3.6.77
  - @prosopo/keyring@2.10.8
  - @prosopo/logger@2.1.4
  - @prosopo/util@3.3.15

## 3.8.33
### Patch Changes

- Updated dependencies [24e89e1]
- Updated dependencies [49e9385]
- Updated dependencies [03df637]
  - @prosopo/provider@5.19.2
  - @prosopo/locale@3.11.0
  - @prosopo/types@5.16.2
  - @prosopo/common@3.2.2
  - @prosopo/api@4.7.2
  - @prosopo/env@3.6.76
  - @prosopo/keyring@2.10.7

## 3.8.32
### Patch Changes

- Updated dependencies [e841741]
  - @prosopo/locale@3.10.1
  - @prosopo/common@3.2.1
  - @prosopo/provider@5.19.1
  - @prosopo/types@5.16.1
  - @prosopo/env@3.6.75
  - @prosopo/keyring@2.10.6
  - @prosopo/api@4.7.1

## 3.8.31
### Patch Changes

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
  - @prosopo/provider@5.19.0
  - @prosopo/api@4.7.0
  - @prosopo/env@3.6.74
  - @prosopo/keyring@2.10.5

## 3.8.30
### Patch Changes

- Updated dependencies [460ca67]
  - @prosopo/provider@5.18.0
  - @prosopo/env@3.6.73

## 3.8.29
### Patch Changes

- 1f36456: Roll up the open Dependabot updates: 25 minor and patch bumps, sharp 0.35.5, pbkdf2 3.1.7, smoldot 3.6.0, and two GitHub Actions bumps.
  
  Babel moves to 8. Its plugins and babel-loader move with it, because Babel 8 refuses to load v7 plugins. The import-attributes syntax plugin is gone: Babel 8 parses `with { type: "json" }` by default. The unused `@rollup/plugin-babel` is removed.
  
  `@polkadot/types` and `@polkadot/types-codec` move to 17.0.2. Without that, `@polkadot/extension-*` 0.64 pulls in a second copy of the types and the widget packages stop typechecking.
- Updated dependencies [1f36456]
- Updated dependencies [0e02b4b]
  - @prosopo/provider@5.17.1
  - @prosopo/types@5.15.1
  - @prosopo/util@3.3.15
  - @prosopo/workspace@3.2.3
  - @prosopo/api@4.6.1
  - @prosopo/common@3.1.65
  - @prosopo/dotenv@3.0.61
  - @prosopo/env@3.6.72
  - @prosopo/keyring@2.10.4
  - @prosopo/locale@3.9.1
  - @prosopo/logger@2.1.4

## 3.8.28
### Patch Changes

- Updated dependencies [4570692]
  - @prosopo/provider@5.17.0
  - @prosopo/api@4.6.0
  - @prosopo/types@5.15.0
  - @prosopo/locale@3.9.0
  - @prosopo/common@3.1.64
  - @prosopo/env@3.6.71
  - @prosopo/keyring@2.10.3

## 3.8.27
### Patch Changes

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
- Updated dependencies [b299a91]
- Updated dependencies [e13d7a8]
- Updated dependencies [270395d]
  - @prosopo/types@5.14.0
  - @prosopo/provider@5.16.0
  - @prosopo/api@4.5.0
  - @prosopo/locale@3.8.0
  - @prosopo/keyring@2.10.2
  - @prosopo/common@3.1.63
  - @prosopo/env@3.6.70

## 3.8.26
### Patch Changes

- 4669e64: Make the provider bundle runnable from a checkout again.
  
  `sharp` is a native module, so it is deliberately left out of the bundle and
  installed next to it instead. Under npm it also ended up in the repo's top
  level `node_modules`, so running the bundle from a checkout found it there.
  pnpm puts a package only where something asked for it, and only
  `@prosopo/puzzle-assets` asks for `sharp`, so running the bundle failed with
  "Cannot find package 'sharp'" — which is what broke the bundle test. pnpm is
  now told to put `sharp` at the top level too. Nothing about what goes into
  the bundle, or about the provider image, changes.
- Updated dependencies [1c13037]
- Updated dependencies [f961dab]
- Updated dependencies [a17e8eb]
- Updated dependencies [7d57d2a]
- Updated dependencies [2118584]
- Updated dependencies [1ce9482]
- Updated dependencies [dcb691b]
- Updated dependencies [80b7780]
- Updated dependencies [dd4c27c]
  - @prosopo/types@5.13.0
  - @prosopo/provider@5.15.0
  - @prosopo/workspace@3.2.2
  - @prosopo/util@3.3.14
  - @prosopo/api@4.4.0
  - @prosopo/locale@3.7.0
  - @prosopo/common@3.1.62
  - @prosopo/env@3.6.69
  - @prosopo/keyring@2.10.1
  - @prosopo/dotenv@3.0.60
  - @prosopo/logger@2.1.3

## 3.8.25
### Patch Changes

- 478bc6f: The cli bundle test builds a full production bundle and takes over a minute, so it is now named as an integration test instead of a unit test. Running only unit tests (`TEST_TYPE=unit`) no longer includes it. CI runs every test type, so it still runs there.
- Updated dependencies [ede4352]
- Updated dependencies [fc79e06]
- Updated dependencies [382f96b]
- Updated dependencies [de6bb08]
- Updated dependencies [2145922]
- Updated dependencies [8ed0eb8]
- Updated dependencies [e62661c]
- Updated dependencies [9ed0afd]
- Updated dependencies [3fe7b19]
- Updated dependencies [b1becee]
- Updated dependencies [3e1053b]
- Updated dependencies [df06006]
- Updated dependencies [06784d0]
- Updated dependencies [06784d0]
- Updated dependencies [8d7ba8c]
- Updated dependencies [995e954]
- Updated dependencies [7e9cd1e]
- Updated dependencies [f7cfa1c]
- Updated dependencies [4461043]
- Updated dependencies [92edebd]
- Updated dependencies [54a07f3]
- Updated dependencies [b75e9b7]
- Updated dependencies [6d5b7f5]
  - @prosopo/keyring@2.10.0
  - @prosopo/types@5.12.0
  - @prosopo/provider@5.14.0
  - @prosopo/util@3.3.13
  - @prosopo/locale@3.6.2
  - @prosopo/common@3.1.61
  - @prosopo/env@3.6.68
  - @prosopo/api@4.3.8
  - @prosopo/logger@2.1.2
  - @prosopo/dotenv@3.0.59

## 3.8.24
### Patch Changes

- Updated dependencies [bcf59f1]
  - @prosopo/provider@5.13.4
  - @prosopo/env@3.6.67

## 3.8.23
### Patch Changes

- Updated dependencies [1291cb0]
- Updated dependencies [d01f19b]
- Updated dependencies [254bc05]
  - @prosopo/provider@5.13.3
  - @prosopo/types@5.11.1
  - @prosopo/api@4.3.7
  - @prosopo/env@3.6.66
  - @prosopo/keyring@2.9.99

## 3.8.22
### Patch Changes

- Updated dependencies [f650c66]
- Updated dependencies [59b7e87]
- Updated dependencies [b5e55a6]
- Updated dependencies [e482b25]
- Updated dependencies [8933ad5]
- Updated dependencies [294b480]
- Updated dependencies [026b126]
- Updated dependencies [0c8678e]
- Updated dependencies [b77c5f4]
- Updated dependencies [7065689]
- Updated dependencies [dab0338]
- Updated dependencies [9318584]
- Updated dependencies [0d29dde]
- Updated dependencies [084da7e]
- Updated dependencies [fa316d6]
- Updated dependencies [9ed0ac5]
  - @prosopo/provider@5.13.2
  - @prosopo/types@5.11.0
  - @prosopo/common@3.1.60
  - @prosopo/locale@3.6.1
  - @prosopo/api@4.3.6
  - @prosopo/util@3.3.12
  - @prosopo/env@3.6.65
  - @prosopo/keyring@2.9.98
  - @prosopo/dotenv@3.0.58
  - @prosopo/logger@2.1.1

## 3.8.21
### Patch Changes

- Updated dependencies [fda0eba]
- Updated dependencies [1728cd0]
- Updated dependencies [20542d8]
- Updated dependencies [eebe6ee]
  - @prosopo/types@5.10.2
  - @prosopo/provider@5.13.1
  - @prosopo/api@4.3.5
  - @prosopo/env@3.6.64
  - @prosopo/keyring@2.9.97

## 3.8.20
### Patch Changes

- Updated dependencies [4c9b84b]
- Updated dependencies [85a1bb9]
- Updated dependencies [2cca36e]
  - @prosopo/provider@5.13.0
  - @prosopo/types@5.10.1
  - @prosopo/api@4.3.4
  - @prosopo/env@3.6.63
  - @prosopo/keyring@2.9.96

## 3.8.19
### Patch Changes

- Updated dependencies [aed164d]
  - @prosopo/provider@5.12.3

## 3.8.18
### Patch Changes

- Updated dependencies [a9141c3]
- Updated dependencies [a9141c3]
- Updated dependencies [a9141c3]
  - @prosopo/locale@3.6.0
  - @prosopo/common@3.1.59
  - @prosopo/types@5.10.0
  - @prosopo/logger@2.1.0
  - @prosopo/util@3.3.11
  - @prosopo/keyring@2.9.95
  - @prosopo/provider@5.12.2
  - @prosopo/env@3.6.62
  - @prosopo/api@4.3.3
  - @prosopo/dotenv@3.0.57

## 3.8.17
### Patch Changes

- Updated dependencies [59c02da]
  - @prosopo/locale@3.5.0
  - @prosopo/common@3.1.58
  - @prosopo/provider@5.12.1
  - @prosopo/types@5.9.2
  - @prosopo/env@3.6.61
  - @prosopo/keyring@2.9.94
  - @prosopo/api@4.3.2

## 3.8.16
### Patch Changes

- 6d9711f: Measure where the provider's CPU actually goes, and move puzzle background generation to Rust.
  
  **Measuring first.** We have been choosing what to optimise by reading the code and guessing, and the guesses have been wrong in both directions — a decoder shipped nine times slower than its predecessor without anyone noticing, and a background generator we assumed would be ten to twenty times faster in Rust turned out to be three. Two things now answer the question with numbers instead.
  
  `measureSync` wraps a named block of synchronous work and records the CPU it burns, so `prosopo_sync_span_cpu_seconds_total` gives a per-day ranking of which blocks cost the most. Seven blocks are instrumented: the three payload decoders, puzzle background generation and rendering, the merkle build, and decision machine execution. The measurement is only honest for work that holds the event loop, which is why the helper takes a plain function and not an async one — billing a function for the requests served during its awaits would produce a confident wrong answer.
  
  A periodic CPU profiler covers what nobody thought to instrument. It samples the isolate for a few seconds, logs the busiest call frames by self time, and sleeps. It is off unless `PROSOPO_CPU_PROFILE_ENABLED=true`, samples a short window every fifteen minutes by default, and cannot take the provider down with it if it fails.
  
  Event loop lag and process CPU were already being collected by the default Prometheus metrics; nothing was added there.
  
  **Puzzle backgrounds in Rust.** The new `@prosopo/native-puzzle` package generates the mesh-gradient background the slider puzzle sits on. It produces byte-identical output to the JavaScript for the same seed — verified against the existing implementation, which stays in place as the reference — and takes about a third of the time, so a buffer refill now stalls the event loop for around eleven milliseconds instead of thirty-two. The JavaScript remains the browser-side implementation and the thing the differential test compares against.
- c151f8a: Decode detector payloads on worker threads instead of on the request path, and fix the CPU metric that was measuring the wrong thing.
  
  **The measurement was wrong.** `prosopo_sync_span_cpu_seconds_total` claimed to report the CPU a block of synchronous work costs, on the reasoning that nothing else can run while it holds the event loop. That is true of the main thread but not of the process: `process.cpuUsage()` counts every thread, so V8's background garbage collector and compiler and the image encoder's thread pool were all billed to whichever block happened to be open. In production it reported *more* CPU than wall-clock time, which is impossible for work on one thread, and that is what gave it away. Node offers no per-thread CPU clock, so the counter is removed rather than corrected — process-wide CPU is already reported as `prosopo_process_cpu_seconds_total`. The wall-time counter was never affected and is the one to rank by: for a synchronous block it is exactly the delay imposed on everything else waiting.
  
  **What that measurement found.** The three detector decoders held the event loop for 15–47 ms every time they ran, and together accounted for about 84% of all the blocking we measured. That cost does not stay with the request doing the decoding — it delays every other request being served at that moment, health checks included. It is the same shape of problem as the decoder that shipped nine times slower in 3.8.14.
  
  **The fix.** The decoders now run on a small pool of worker threads. The decoders themselves are untouched: the same file, the same input, the same output, including the same failures — the tests check that decoding through the pool is indistinguishable from decoding inline. A round trip to a worker costs between 0.01 and 0.2 ms against the 15–47 ms it takes off the request path.
  
  Set `PROSOPO_DECODER_WORKERS=0` to go back to decoding inline; it takes a restart but not a rollback. `PROSOPO_DECODER_WORKERS` sets the pool size (default: up to four, leaving a core spare) and `PROSOPO_DECODER_TIMEOUT_MS` caps how long one decode may take before the worker is replaced. If workers cannot be started at all the provider decodes inline and says so in the log, because serving slowly is better than not serving.
  
  Two new metrics replace the decoder spans: `prosopo_decoder_duration_seconds` and `prosopo_decoder_calls_total`. Watch them next to `prosopo_nodejs_eventloop_lag_p99_seconds` — that pair is how you confirm the work moved rather than disappeared.
  
  The decoders are now copied next to the bundle under fixed names and loaded by path, because a worker cannot ask the bundler what it called a chunk. `copyAssetsPlugin` does the copying.
- Updated dependencies [a22069d]
- Updated dependencies [6d9711f]
- Updated dependencies [c151f8a]
- Updated dependencies [de1dc32]
  - @prosopo/provider@5.12.0
  - @prosopo/types@5.9.1
  - @prosopo/locale@3.4.4
  - @prosopo/api@4.3.1
  - @prosopo/common@3.1.57
  - @prosopo/env@3.6.60
  - @prosopo/keyring@2.9.93

## 3.8.15
### Patch Changes

- Updated dependencies [6c00bca]
  - @prosopo/provider@5.11.1

## 3.8.14
### Patch Changes

- Updated dependencies [a606f54]
- Updated dependencies [0f23010]
- Updated dependencies [a4a71be]
  - @prosopo/types@5.9.0
  - @prosopo/provider@5.11.0
  - @prosopo/api@4.3.0
  - @prosopo/env@3.6.59
  - @prosopo/keyring@2.9.92

## 3.8.13
### Patch Changes

- Updated dependencies [be25974]
- Updated dependencies [8d158a1]
- Updated dependencies [be25974]
  - @prosopo/types@5.8.5
  - @prosopo/provider@5.10.4
  - @prosopo/api@4.2.5
  - @prosopo/env@3.6.58
  - @prosopo/keyring@2.9.91

## 3.8.12
### Patch Changes

- 3334ef2: Replace loose `any` types in the CLI's JSON file writer and env file reloader with real types. No behaviour change.
- f4e4a83: chore(deps): roll up the open dependabot bumps (react 19.3, mongoose 9.10, @polkadot/util 14, redis 6, cron-parser 5, react-i18next 17 with i18next 26, @scure/base 2, cypress 16, rollup/babel plugin majors, vitest 4.1.11, angular 20.3.28, js-yaml)
- Updated dependencies [f4e4a83]
- Updated dependencies [c386199]
- Updated dependencies [4d45e3d]
- Updated dependencies [d710b7f]
- Updated dependencies [d4e9425]
- Updated dependencies [ae121df]
- Updated dependencies [0be8838]
  - @prosopo/common@3.1.56
  - @prosopo/keyring@2.9.90
  - @prosopo/locale@3.4.3
  - @prosopo/provider@5.10.3
  - @prosopo/types@5.8.4
  - @prosopo/util@3.3.10
  - @prosopo/api@4.2.4
  - @prosopo/dotenv@3.0.56
  - @prosopo/env@3.6.57
  - @prosopo/logger@2.0.10

## 3.8.11
### Patch Changes

- Updated dependencies [98ab052]
- Updated dependencies [028a158]
- Updated dependencies [1f0598c]
- Updated dependencies [3958046]
- Updated dependencies [864ddde]
- Updated dependencies [0cdf286]
- Updated dependencies [ea4e6aa]
- Updated dependencies [028a158]
  - @prosopo/provider@5.10.2
  - @prosopo/types@5.8.3
  - @prosopo/locale@3.4.2
  - @prosopo/env@3.6.56
  - @prosopo/api@4.2.3
  - @prosopo/common@3.1.55
  - @prosopo/keyring@2.9.89

## 3.8.10
### Patch Changes

- Updated dependencies [fad87b7]
- Updated dependencies [477b4e7]
- Updated dependencies [e4d6f06]
- Updated dependencies [24d6b7b]
  - @prosopo/provider@5.10.1
  - @prosopo/types@5.8.2
  - @prosopo/api@4.2.2
  - @prosopo/env@3.6.55
  - @prosopo/keyring@2.9.88

## 3.8.9
### Patch Changes

- Updated dependencies [886b664]
- Updated dependencies [0c1f301]
- Updated dependencies [32d286d]
  - @prosopo/provider@5.10.0
  - @prosopo/types@5.8.1
  - @prosopo/env@3.6.54
  - @prosopo/api@4.2.1
  - @prosopo/keyring@2.9.87

## 3.8.8
### Patch Changes

- af267c2: Web Bot Auth verifier and an authenticated frictionless flow for pre-verified agents.
  
  **`@prosopo/web-bot-auth`** — a new package: an RFC 9421 HTTP Message Signatures verifier built on `@noble/curves/ed25519`, with no Cloudflare dependency. It parses `Signature-Agent` in both its bare-string and dictionary forms, resolves the signer's JWKS at `/.well-known/http-message-signatures-directory` honouring the response's cache-control TTL, and verifies the Ed25519 signature over the RFC 9421 signature base.
  
  **Provider fast path.** `/captcha/frictionless` returns `captchaType: authenticated` when a non-`deferToVerify` `AccessPolicyType.Allow` rule matches the request's user scope, and writes a session with `serverChecked: false`, `agent: true` and the issuing IP frozen for verify-time binding. Decrypt, bot score and the decision machine are all skipped. A verified `Signature-Agent` is one way to qualify — the userScope gains a `webBotAuthAgent` field, set only when signature verification succeeded so a rule scoped to a signer can never be matched by a spoofed header — but an IP CIDR, JA4, user agent, ASN or country rule qualifies the same way. A `Block` or `Restrict` on the same match set always wins, because severity outranks Allow.
  
  **`/client/authenticated/verify`.** A separate router with mandatory IP binding — the operator must forward the client IP (`API.AUTHENTICATED_IP_REQUIRED`) and it must match the one the session was issued to (`API.AUTHENTICATED_IP_MISMATCH`), so a leaked token cannot be replayed from elsewhere. Single use is enforced through `serverChecked`, and `captchaType` is checked so an ordinary captcha token cannot be redeemed on this route. `clientSessionId` correlation goes through the same `isClientSessionMismatch` helper as pow / image / puzzle, so the authenticated path cannot drift from the others.
  
  **Surface.** `AccessPolicyType.Allow` and `CaptchaType.authenticated`; `webBotAuthAgent` on the user scope (indexed, normalised at parse time to a lowercase scheme+host with no trailing slash); `Session.agent` / `Session.webBotAuthAgent` for the Traffic view's "pre-verified pass" filter; `submitAuthenticatedCaptchaVerify` on `ProviderApi` and the matching branch in `@prosopo/server.verifyProvider`; `AuthenticatedBadge` and a dispatch branch in `procaptcha-frictionless`.
  
  Three fixes the new end-to-end coverage turned up, each of which broke the flow outright:
  
  - `ipMatchesSession` compared the operator's parsed IP against the session's composite halves with `===`. A session read back from Mongo carries BSON (`Decimal128`, or `Long` on pre-migration records), not the `bigint` the type claims, so the comparison was false for every session that had been through the database — every legitimate redemption was rejected as `API.AUTHENTICATED_IP_MISMATCH`. Both halves are now normalised before comparison, and an unparseable half fails closed rather than defaulting to `0n`, so garbage still cannot match garbage.
  - `serverChecked` was never written onto the authenticated session, so "never set" and "consumed" were distinguishable only by an absence. It is now written as `false` at issuance.
  - `serverChecked` was missing from `SESSION_PROJECTION`. Left out, the single-use check reads `undefined` and an authenticated token verifies an unlimited number of times.
- Updated dependencies [929d99b]
- Updated dependencies [934fa5d]
- Updated dependencies [27f525e]
- Updated dependencies [a0c87c7]
- Updated dependencies [af267c2]
  - @prosopo/types@5.8.0
  - @prosopo/provider@5.9.0
  - @prosopo/api@4.2.0
  - @prosopo/env@3.6.53
  - @prosopo/keyring@2.9.86

## 3.8.7
### Patch Changes

- 162f591: Make the MaxMind fallback answer lookups instead of silently failing all of them.
  
  `MaxMindBackend` was configured with `cityDbPath` pointing at `GeoLite2-Country.mmdb` (`MAXMIND_DB_PATH`), and only ever called `city()`. `Reader.open()` accepts any valid `.mmdb`, so the reader opened, `isAvailable()` reported `true`, and the backend advertised itself as a working fallback — but `city()` checks `metadata.databaseType` and throws `BadMethodCallError` against a Country database. The throw was swallowed at `debug` level, `asnReader` was never configured because nothing read a path for it, and every lookup fell through to `{ isValid: false, error: "No MaxMind data available for IP" }`.
  
  The failure was invisible for as long as ipapi.is was up, because `IpInfoService` only reaches MaxMind when the ipapi.is lookup fails. When the self-hosted ipapi.is sidecar went down on five production provider nodes, IP lookups did not degrade to MaxMind — they failed outright, and `compareIPs` returned "Failed to lookup both IP addresses" for every request whose challenge IP differed from its solution IP.
  
  Three changes:
  
  - `MaxMindBackend` latches the database kind on the first `BadMethodCallError` and uses `country()` from then on, so a Country database yields country and country code rather than nothing. The latch means the rejection is constructed once per process, not once per request, and a genuine City database never pays for a second lookup. The mismatch is logged once at `warn` with the offending path, because silent degradation is what let this sit unnoticed.
  - `maxmindAsnDbPath` is read from `MAXMIND_ASN_DB_PATH`. The image has downloaded `GeoLite2-ASN.mmdb` alongside City and Country since the Dockerfile was written, but nothing ever opened it, so the fallback could not name a provider or an AS number.
  - `deepValidateIpAddress` logs `ip1Error` and `ip2Error` alongside the top-level comparison error. "Failed to lookup both IP addresses" on its own does not distinguish an IP that is absent from the database from a backend that is down, and diagnosing the difference meant going onto the host.
  
  Deployments should also point `MAXMIND_DB_PATH` at `GeoLite2-City.mmdb`, which the image already ships: country-level data is enough for geoblocking but carries no coordinates, so the IP distance rule cannot run against it.
- Updated dependencies [162f591]
- Updated dependencies [9149dff]
  - @prosopo/provider@5.8.1
  - @prosopo/env@3.6.52

## 3.8.6
### Patch Changes

- 6f57ee9: chore(deps): bump yargs from 17.7.2 to 18.1.0
- Updated dependencies [6f57ee9]
- Updated dependencies [6f57ee9]
- Updated dependencies [e22d5fb]
- Updated dependencies [c59f8a6]
- Updated dependencies [d288371]
  - @prosopo/provider@5.8.0
  - @prosopo/types@5.7.0
  - @prosopo/util@3.3.9
  - @prosopo/env@3.6.51
  - @prosopo/api@4.1.6
  - @prosopo/common@3.1.54
  - @prosopo/dotenv@3.0.55
  - @prosopo/keyring@2.9.85
  - @prosopo/logger@2.0.9

## 3.8.5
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
- 8a670d3: Remove the provider-side context validation path.
  
  The provider read a per-context baseline out of `clientcontextentropies` on the frictionless path and compared a session's head hash against it. The task that wrote that collection was removed from the provider on 2026-08-21, so the read has returned `undefined` ever since and the branch has been dead in every deployment since then. Computing and applying the baseline now happens off-provider.
  
  Removed: `contextAwareValidation.ts`, the decision-machine branch that used it, `getClientContextEntropy` on the provider and its database method, the `clientContextEntropy` table registration, the unused `getRoundsFromSimScore` helper, and the `contextAwareEnabled` parameter threaded into image verification — which logged and then did nothing, its return commented out.
  
  Also removes the per-site `settings.contextAware` block that configured it, along with `ContextAwareSchema`, `IContextAware`, `IContexts`, `ContextConfigSchema`, `contextAwareThresholdDefault` and `expandContexts`, the legacy `default`/`webview` context keys and their helpers, and `FrictionlessReason.CONTEXT_AWARE_VALIDATION_FAILED`. The site-key registration CLI no longer writes a `contextAware` default into new sites.
  
  `ContextType`, `contextTypeFromSession` and `deviceContextTypes` stay — the off-provider work keys on them. `ClientContextEntropyRecord` and its schema stay for the same reason; only the provider's use of them goes.
  
  No behaviour change: every path removed here was already inert.
- Updated dependencies [7fd6eb2]
- Updated dependencies [424e467]
- Updated dependencies [89dd38a]
- Updated dependencies [4810cb3]
- Updated dependencies [80f73c1]
- Updated dependencies [3d2176d]
- Updated dependencies [8a670d3]
  - @prosopo/provider@5.7.0
  - @prosopo/workspace@3.2.1
  - @prosopo/api@4.1.5
  - @prosopo/common@3.1.53
  - @prosopo/dotenv@3.0.54
  - @prosopo/env@3.6.50
  - @prosopo/keyring@2.9.84
  - @prosopo/locale@3.4.1
  - @prosopo/logger@2.0.8
  - @prosopo/types@5.6.0
  - @prosopo/util@3.3.8

## 3.8.4
### Patch Changes

- a62b994: Context-aware validation buckets by device type, not just webview.
  
  Context-aware validation compares a session's head SimHash against a baseline
  for its context. That context was `default | webview`, which puts a phone and
  a desktop in the same bucket — and those two emit genuinely different
  `<head>`s, so the blended baseline matches neither well. Contexts are now the
  device family crossed with the webview flag: `desktop`, `desktop-webview`,
  `mobile`, `mobile-webview`, `tablet`, `tablet-webview`.
  
  `desktop-webview` is included deliberately. Desktop webviews are a real and
  notably fraudulent population here (see the Twickets desktop-webview rules),
  and folding them into the plain `desktop` baseline would let exactly the
  traffic we want excluded define what "normal desktop" looks like.
  
  **Classification.** `deviceTypeFromUserAgent` in `@prosopo/types` is a
  dependency-free UA classifier, deliberately not ua-parser-js: this module is
  imported by the browser bundles, and the off-provider entropy sweep has to
  bucket stored sessions *identically* or it writes baselines the decision
  machine never looks up. One shared function keeps the two sides in lockstep.
  Tablets are matched before phones because an iPad's UA carries a
  `Mobile/<build>` token and an Android tablet is exactly "Android without
  Mobile". Known gap, documented at the call site: an iPadOS 13+ Safari in
  desktop mode identifies as a Mac and lands in `desktop` — nothing in the UA
  separates it from a real Mac, and both sides make the same call, which is
  what matters for the lookup.
  
  **Back-compat.** `default` and `webview` remain valid `ContextType` members,
  so settings already stored against them keep parsing. `expandContexts` maps a
  legacy `default` onto the three non-webview families and a legacy `webview`
  onto the three webview families, at the threshold they were saved with; an
  explicit device entry always wins over the legacy entry covering it. Nothing
  downstream of settings parsing branches on the legacy keys, and no data
  migration is required.
  
  **Behaviour change.** A request whose context is not configured now skips
  context validation instead of borrowing another context's baseline.
  Previously, configuring a single context validated *every* request against it
  — with six contexts that would measure desktop traffic against a tablet
  baseline and reject real users wholesale. `isContextConfigured` is the new
  guard; `determineContextType` now takes the raw request UA alongside the
  webview flag.
  
  New site-key registrations default to all six device contexts.
- a447afa: Per-sitekey `imageMinRounds` alongside the existing `imageMaxRounds`.
  
  Every source of an image round count — access-policy rules, traffic-filter categories, routing machines, the staleness curve, and the provider's own heuristics — is now clamped into `[imageMinRounds, imageMaxRounds]` via `clampImageRounds`, so the sitekey's settings override its rules in both directions rather than only capping them. `imageMinRounds` defaults to 2, matching the floor that was previously hard-coded, so existing sitekeys are unaffected.
- Updated dependencies [a62b994]
- Updated dependencies [a447afa]
  - @prosopo/types@5.5.3
  - @prosopo/provider@5.6.4
  - @prosopo/api@4.1.4
  - @prosopo/env@3.6.49
  - @prosopo/keyring@2.9.83

## 3.8.3
### Patch Changes

- Updated dependencies [458cf17]
  - @prosopo/provider@5.6.3
  - @prosopo/types@5.5.2
  - @prosopo/api@4.1.3
  - @prosopo/env@3.6.48
  - @prosopo/keyring@2.9.82

## 3.8.2
### Patch Changes

- Updated dependencies [0a88895]
  - @prosopo/provider@5.6.2
  - @prosopo/types@5.5.1
  - @prosopo/env@3.6.47
  - @prosopo/api@4.1.2
  - @prosopo/keyring@2.9.81

## 3.8.1
### Patch Changes

- Updated dependencies [8a9f7e9]
- Updated dependencies [e6d2dbc]
  - @prosopo/provider@5.6.1
  - @prosopo/env@3.6.46

## 3.8.0
### Minor Changes

- eb34de6: Add a puzzle band to the frictionless flow.
  
  `settings.frictionlessThreshold` becomes an object with two rungs instead of a single number:
  
  ```
  frictionlessThreshold: {
    frictionlessPuzzleThreshold: 0.5,
    frictionlessImageThreshold: 1.0,
  }
  ```
  
  Scores at or below the puzzle rung still pass silently to PoW and scores at or above the image rung still get an image captcha, but everything in between — suspicious without being conclusive — now gets a puzzle rather than being lumped in with the worst traffic.
  
  The puzzle rung defaults to the value `frictionlessThreshold` already had, so no site's silent-pass boundary moves. Putting both rungs on the same value opts out of the middle band.
  
  A bare number is still accepted wherever the setting is read or parsed, and means what it always meant (the puzzle rung), so records written before this release keep working while they are migrated. Unlike the puzzle rung, the image rung is not capped at 1: the score it is compared against is a total that server-side penalties add to.
  
  Image challenges served on the score path are now sized by how many signals fired, rather than a fixed count.

### Patch Changes

- Updated dependencies [eb34de6]
  - @prosopo/provider@5.6.0
  - @prosopo/types@5.5.0
  - @prosopo/api@4.1.1
  - @prosopo/env@3.6.45
  - @prosopo/keyring@2.9.80

## 3.7.27
### Patch Changes

  - @prosopo/env@3.6.44
  - @prosopo/provider@5.5.1

## 3.7.26
### Patch Changes

- Updated dependencies [4b1cb19]
  - @prosopo/types@5.4.0
  - @prosopo/locale@3.4.0
  - @prosopo/api@4.1.0
  - @prosopo/provider@5.5.0
  - @prosopo/common@3.1.52
  - @prosopo/env@3.6.43
  - @prosopo/keyring@2.9.79

## 3.7.25
### Patch Changes

- Updated dependencies [b30ad41]
  - @prosopo/types@5.3.0
  - @prosopo/provider@5.4.0
  - @prosopo/api@4.0.15
  - @prosopo/env@3.6.42
  - @prosopo/keyring@2.9.78

## 3.7.24
### Patch Changes

- 68a9b41: chore(deps): bump the npm-minor-and-patch group across 1 directory with 36 updates
- f850d07: chore(deps): bump body-parser and express
- Updated dependencies [68a9b41]
- Updated dependencies [f850d07]
- Updated dependencies [ce5a3d7]
- Updated dependencies [4cd6b04]
  - @prosopo/locale@3.3.1
  - @prosopo/provider@5.3.10
  - @prosopo/types@5.2.6
  - @prosopo/util@3.3.7
  - @prosopo/env@3.6.41
  - @prosopo/api@4.0.14
  - @prosopo/common@3.1.51
  - @prosopo/dotenv@3.0.53
  - @prosopo/keyring@2.9.77
  - @prosopo/logger@2.0.7

## 3.7.23
### Patch Changes

- dfc1fa6: Two provider-DB latency fixes.
  
  **Pin the pending-stage sweep to its compound partial index.** `getUnstoredDappUserCommitments`, `getUnstoredDappUserPoWCommitments`, and `getUnstoredSessionRecords` now call `.hint("pendingStage_partial")`. Observed post-index-fix on 2026-08-21: mongo's planner sometimes picked plain `IXSCAN {_id:1}` over the compound `{pendingStage:1, _id:1}` for `find({pendingStage:true}).sort({_id:1})`, scanning the whole collection and filtering in memory until the 30s socket timeout killed the connection. Clearing the plan cache re-planned once but didn't prevent recurrence after future catalog changes — the hint makes the choice explicit and permanent.
  
  **Remove local context-entropy computation.** Deletes `sampleContextEntropy` (the `$sample`-then-`$lookup` aggregation), `setClientContextEntropy`, `ClientTaskManager.calculateClientEntropy`, and the `setClientEntropy` scheduler + CLI registration. Was accounting for ~36 minutes of DB time every 6h against `powcaptchas` and `sessions` — the `$lookup` fanned out to 10 000 session reads per invocation to produce 75 sampled sessionIds. Same computation now runs off-provider in the external job-runner across the full record set; the provider keeps `getClientContextEntropy` for the DM's read path (the job-runner writes to the same `clientcontextentropies` collection).
- Updated dependencies [dfc1fa6]
  - @prosopo/provider@5.3.9
  - @prosopo/env@3.6.40

## 3.7.22
### Patch Changes

  - @prosopo/env@3.6.39
  - @prosopo/provider@5.3.8

## 3.7.21
### Patch Changes

- Updated dependencies [1afe466]
  - @prosopo/provider@5.3.7
  - @prosopo/env@3.6.38

## 3.7.20
### Patch Changes

- Updated dependencies [6411f64]
  - @prosopo/provider@5.3.6
  - @prosopo/types@5.2.5
  - @prosopo/api@4.0.13
  - @prosopo/env@3.6.37
  - @prosopo/keyring@2.9.76

## 3.7.19
### Patch Changes

- Updated dependencies [c629c01]
  - @prosopo/types@5.2.4
  - @prosopo/provider@5.3.5
  - @prosopo/api@4.0.12
  - @prosopo/env@3.6.36
  - @prosopo/keyring@2.9.75

## 3.7.18
### Patch Changes

- Updated dependencies [620a96e]
  - @prosopo/provider@5.3.4

## 3.7.17
### Patch Changes

- Updated dependencies [7faca4d]
- Updated dependencies [c971ef7]
- Updated dependencies [c88c6a5]
  - @prosopo/provider@5.3.3
  - @prosopo/types@5.2.3
  - @prosopo/api@4.0.11
  - @prosopo/env@3.6.35
  - @prosopo/keyring@2.9.74

## 3.7.16
### Patch Changes

- 6db5d8b: Move image-captcha merkle tree computation and per-solution leaf hashing to a Rust napi module (@prosopo/native-merkle). ~4× faster on realistic 9-solution commits. Extends the cli bundle plugin so multiple native-* .node files can coexist without basename collision.
- Updated dependencies [6db5d8b]
- Updated dependencies [ae475a5]
  - @prosopo/provider@5.3.2
  - @prosopo/types@5.2.2
  - @prosopo/api@4.0.10
  - @prosopo/env@3.6.34
  - @prosopo/keyring@2.9.73

## 3.7.15
### Patch Changes

- 721c5ba: Move JA4 TLS fingerprint computation to a Rust napi module (@prosopo/native-ja4). Provider-side JA4 middleware is ~2.7× faster on realistic ClientHellos. The cli bundle plugin now copies the .node binary next to the bundle so it works in the container.
- Updated dependencies [721c5ba]
  - @prosopo/provider@5.3.1

## 3.7.14
### Patch Changes

- Updated dependencies [35f640f]
- Updated dependencies [9e53a48]
  - @prosopo/provider@5.3.0
  - @prosopo/types@5.2.1
  - @prosopo/api@4.0.9
  - @prosopo/env@3.6.33
  - @prosopo/keyring@2.9.72

## 3.7.13
### Patch Changes

- Updated dependencies [c2bfcb8]
  - @prosopo/provider@5.2.1

## 3.7.12
### Patch Changes

- Updated dependencies [234c737]
  - @prosopo/types@5.2.0
  - @prosopo/provider@5.2.0
  - @prosopo/api@4.0.8
  - @prosopo/env@3.6.32
  - @prosopo/keyring@2.9.71

## 3.7.11
### Patch Changes

- 1214dd3: Two related fixes for the residual `INCORRECT_CAPTCHA_TYPE` class of
  400s on frictionless-configured sitekeys.
  
  **Server — request-time trafficFilter no longer blocks.** Move `block`
  enforcement back to submit / verify time (via
  `resolveTrafficFilterCheck` in the PoW / image / puzzle task classes).
  `applyTrafficFilterAtRequestTime` now returns only `pass` or
  `challenge` — a `challenge` match still overrides captchaType /
  powDifficulty / solvedImagesCount / puzzleTolerance at request time,
  but a `block` match never short-circuits with 401. This restores the
  pre-#3045 behaviour that blocked interactions still complete a solve
  so they bill. Without this the operator's own trafficFilter policies
  became widget-mount failures that cascaded into
  `INCORRECT_CAPTCHA_TYPE` (~865/hr fleet-wide, concentrated on a
  handful of sitekeys whose trafficFilter blocks datacenter / proxy).
  
  **Widget — defensive guard for malformed `/frictionless` responses.**
  Extract `evaluateFrictionlessResult` in `procaptcha-frictionless` and
  halt when the response carries no `captchaType`. The previous flow
  fell through into a default `ProcaptchaPow` mount with an undefined
  `sessionId` on any bare-string 401 body (`{ "error": "Unauthorized" }`)
  — the shape emitted by access-policy hard-block, decision-machine
  autoBan, and domain / header middleware. `HttpClientBase` does not
  throw on 4xx JSON so the widget receives these as valid-looking
  `GetFrictionlessCaptchaResponse` and its `error.message` check misses.
  The provider then rejects the fall-through `/captcha/pow` call as
  `INCORRECT_CAPTCHA_TYPE` because the sitekey is
  frictionless-configured.
  
  **Rate-limits config fix.** Adds the missing `AdminApiPaths.GetSession`
  entry to `getRateLimitConfig()` in `@prosopo/cli` — introduced
  alongside the `/admin/session/get` diagnostic endpoint but never wired
  into the CLI's rate-limit table, which broke `npm run setup` under
  `ProsopoConfigSchema.parse`.
  
  Unit and integration coverage: request-time `block` matches now
  assert `pass` in `trafficFilterHierarchy.integration.test.ts` and
  `trafficFilterRequestTime.unit.test.ts`; new unit coverage on
  `captchaManager.resolveTrafficFilterCheck` locks in that datacenter
  `block` still fires at verify (billing intact), datacenter `challenge`
  doesn't (it's a request-time concern only), and the abuser default
  still applies at verify for unconfigured sites. New
  `evaluateFrictionlessResult` unit tests exercise the widget guard, and
  a `frictionlessNoCaptchaTypeCascade.cy.ts` cypress spec forces the
  bare-string 401 via `cy.intercept` and asserts no `/captcha/pow`
  follows.
- Updated dependencies [ee5d250]
- Updated dependencies [1214dd3]
  - @prosopo/provider@5.1.3
  - @prosopo/types@5.1.2
  - @prosopo/api@4.0.7
  - @prosopo/env@3.6.31
  - @prosopo/keyring@2.9.70

## 3.7.10
### Patch Changes

- Updated dependencies [6e21eb5]
  - @prosopo/provider@5.1.2

## 3.7.9
### Patch Changes

- Updated dependencies [ec5fca9]
- Updated dependencies [cec44bb]
  - @prosopo/provider@5.1.1
  - @prosopo/types@5.1.1
  - @prosopo/api@4.0.6
  - @prosopo/env@3.6.30
  - @prosopo/keyring@2.9.69

## 3.7.8
### Patch Changes

- Updated dependencies [cf8633b]
- Updated dependencies [0def557]
  - @prosopo/provider@5.1.0
  - @prosopo/types@5.1.0
  - @prosopo/api@4.0.5
  - @prosopo/env@3.6.29
  - @prosopo/keyring@2.9.68

## 3.7.7
### Patch Changes

- Updated dependencies [216f8cd]
  - @prosopo/provider@5.0.5
  - @prosopo/types@5.0.4
  - @prosopo/api@4.0.4
  - @prosopo/env@3.6.28
  - @prosopo/keyring@2.9.67

## 3.7.6
### Patch Changes

- Updated dependencies [132e9e3]
- Updated dependencies [a308b9b]
- Updated dependencies [8386644]
- Updated dependencies [16dbab0]
- Updated dependencies [69c6982]
- Updated dependencies [9091a78]
- Updated dependencies [9ec6cc4]
- Updated dependencies [6d4bb65]
- Updated dependencies [d5e104b]
- Updated dependencies [063e69d]
  - @prosopo/provider@5.0.4
  - @prosopo/types@5.0.3
  - @prosopo/util@3.3.6
  - @prosopo/locale@3.3.0
  - @prosopo/env@3.6.27
  - @prosopo/api@4.0.3
  - @prosopo/common@3.1.50
  - @prosopo/keyring@2.9.66
  - @prosopo/logger@2.0.6
  - @prosopo/dotenv@3.0.52

## 3.7.5
### Patch Changes

- Updated dependencies [d6cb841]
- Updated dependencies [fa0d494]
- Updated dependencies [d6cb841]
  - @prosopo/provider@5.0.3
  - @prosopo/types@5.0.2
  - @prosopo/env@3.6.26
  - @prosopo/api@4.0.2
  - @prosopo/keyring@2.9.65

## 3.7.4
### Patch Changes

  - @prosopo/env@3.6.25
  - @prosopo/provider@5.0.2

## 3.7.3
### Patch Changes

- b3f3807: Bump `@prosopo/cli` so the frictionless detector-logging fix can ship as a release.
  
  There is no cli change here. This exists purely to move the release number, and
  the reason is structural rather than incidental.
  
  `create_release_pr` sets the root and `docker/images/provider` versions to
  whatever `@prosopo/cli` is after `changeset version`. The only pending changeset
  bumps `@prosopo/procaptcha-frictionless` (2.13.2 → 2.13.3) and
  `@prosopo/procaptcha-bundle` (4.1.46 → 4.1.47). Neither is in cli's dependency
  tree — cli depends on `@prosopo/provider`, `api`, `types` and friends, which is
  why ordinary releases bump it by cascade and this one does not. So
  `changeset version` leaves cli, and therefore the root, at 3.7.2, the release PR
  comes out titled "Release v3.7.2" again, and no new tag is cut.
  
  That matters beyond a cosmetic version number, because captcha-private's own
  `create_release_pr` derives its version from this repo's latest `v*.*.*` tag and
  then **checks the submodule out at it**. Without a new tag it would pin the
  submodule back to v3.7.2 — reverting the very fix this release is meant to carry.
  
  The provider image published for this release is therefore functionally
  identical to 3.7.2; the payload is the widget bundle.

## 3.7.2
### Patch Changes

- Updated dependencies [38396b4]
- Updated dependencies [9fec7bd]
- Updated dependencies [ce2ac41]
- Updated dependencies [2aabe73]
- Updated dependencies [bcef918]
  - @prosopo/env@3.6.24
  - @prosopo/common@3.1.49
  - @prosopo/provider@5.0.1
  - @prosopo/types@5.0.1
  - @prosopo/api@4.0.1
  - @prosopo/logger@2.0.5
  - @prosopo/locale@3.2.9
  - @prosopo/dotenv@3.0.51
  - @prosopo/keyring@2.9.64

## 3.7.1
### Patch Changes

- b68c3a1: Bump `@prosopo/cli` so the next release cuts 3.7.1.
  
  `create_release_pr` derives the repo version from this package:
  
  ```bash
  root_version=$(npm -w @prosopo/cli pkg get version | jq -r '.["@prosopo/cli"]')
  npm pkg set version="$root_version"
  ```
  
  The changesets pending after v3.7.0 target `@prosopo/procaptcha-bundle`, `@prosopo/procaptcha-frictionless` and `@prosopo/client-bundle-example`. `@prosopo/cli` depends on none of them, so `changeset version` left it at 3.7.0 and the release re-cut 3.7.0 rather than 3.7.1.

## 3.7.0
### Minor Changes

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

### Patch Changes

- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [6f19cde]
  - @prosopo/provider@5.0.0
  - @prosopo/types@5.0.0
  - @prosopo/api@4.0.0
  - @prosopo/env@3.6.23
  - @prosopo/keyring@2.9.63

## 3.6.77
### Patch Changes

- Updated dependencies [71a5952]
- Updated dependencies [a66273a]
  - @prosopo/keyring@2.9.62
  - @prosopo/provider@4.15.17
  - @prosopo/env@3.6.22

## 3.6.76
### Patch Changes

- Updated dependencies [1e0cf14]
  - @prosopo/api@3.5.21
  - @prosopo/provider@4.15.16
  - @prosopo/env@3.6.21

## 3.6.75
### Patch Changes

- e14fce6: chore(deps): bump vite to 6.4.3 and mongoose to 8.24.1, and adjust types for the mongoose 8.24 Document/ObjectId changes
- Updated dependencies [2c47bb7]
- Updated dependencies [0e1171c]
- Updated dependencies [103318c]
- Updated dependencies [4cd9035]
- Updated dependencies [8fba211]
- Updated dependencies [8a400eb]
- Updated dependencies [270a8d8]
- Updated dependencies [e14fce6]
- Updated dependencies [89effc8]
  - @prosopo/util@3.3.5
  - @prosopo/locale@3.2.8
  - @prosopo/provider@4.15.15
  - @prosopo/types@4.10.0
  - @prosopo/dotenv@3.0.50
  - @prosopo/api@3.5.20
  - @prosopo/common@3.1.48
  - @prosopo/env@3.6.20
  - @prosopo/keyring@2.9.61
  - @prosopo/workspace@3.2.0
  - @prosopo/logger@2.0.4

## 3.6.74
### Patch Changes

- Updated dependencies [c61dfb5]
  - @prosopo/provider@4.15.14
  - @prosopo/env@3.6.19

## 3.6.73
### Patch Changes

- Updated dependencies [ae7e7f0]
  - @prosopo/provider@4.15.13

## 3.6.72
### Patch Changes

- Updated dependencies [a0cb39e]
  - @prosopo/types@4.9.12
  - @prosopo/api@3.5.19
  - @prosopo/env@3.6.18
  - @prosopo/keyring@2.9.60
  - @prosopo/provider@4.15.12

## 3.6.71
### Patch Changes

- Updated dependencies [b9ca0e7]
- Updated dependencies [fde6896]
  - @prosopo/types@4.9.11
  - @prosopo/provider@4.15.11
  - @prosopo/common@3.1.47
  - @prosopo/api@3.5.18
  - @prosopo/env@3.6.17
  - @prosopo/keyring@2.9.59

## 3.6.70
### Patch Changes

  - @prosopo/provider@4.15.10

## 3.6.69
### Patch Changes

  - @prosopo/env@3.6.16
  - @prosopo/provider@4.15.9

## 3.6.68
### Patch Changes

- Updated dependencies [0a4f902]
  - @prosopo/types@4.9.10
  - @prosopo/api@3.5.17
  - @prosopo/env@3.6.15
  - @prosopo/keyring@2.9.58
  - @prosopo/provider@4.15.8

## 3.6.67
### Patch Changes

- Updated dependencies [6b17995]
- Updated dependencies [b394cc5]
  - @prosopo/provider@4.15.7
  - @prosopo/env@3.6.14

## 3.6.66
### Patch Changes

- Updated dependencies [b500d56]
  - @prosopo/locale@3.2.7
  - @prosopo/env@3.6.13
  - @prosopo/provider@4.15.6
  - @prosopo/common@3.1.46
  - @prosopo/types@4.9.9
  - @prosopo/keyring@2.9.57
  - @prosopo/api@3.5.16

## 3.6.65
### Patch Changes

- 6855422: test(cli): unit-test coverage for `RateLimiter.getRateLimitConfig` and `commands/validators`
  
  Adds two new vitest files under `@prosopo/cli/src/tests/`:
  
  - `RateLimiter.unit.test.ts` — 7 tests covering `getRateLimitConfig`:
    every ClientApiPaths / AdminApiPaths / PublicApiPaths route referenced in
    the source has a mapped entry (regression guard against silently dropping
    routes on refactor); env vars are propagated verbatim to `windowMs` /
    `limit`; no WINDOW/LIMIT crossover; and the config is re-read on every
    invocation rather than cached at module load (so ops can hot-toggle a
    rate window without restarting the provider). Snapshots and restores
    every `PROSOPO_*` env var it touches so the suite doesn't leak state.
  
  - `commands/validators.unit.test.ts` — 14 tests covering the four
    argv validators: `validateAddress`, `validateSiteKey`, `validateValue`,
    `validateScheduleExpression`. Verifies SS58 ↔ hex address round-tripping
    through `encodeStringAddress`; `ProsopoContractError` with
    `CONTRACT.INVALID_ADDRESS` on garbage address input;
    `ProsopoEnvError` with `CLI.PARAMETER_ERROR` for non-numeric values
    (string, boolean, object, null, undefined); and cron parsing across a
    spread of standard schedule expressions.
  
  No behaviour change — pure test additions. Fills a coverage gap in a
  package that previously had a single integration-style bundle test and
  no unit tests for these pure helpers.

## 3.6.64
### Patch Changes

- b0d446f: test(account): unit tests for CryptoWorker + ExtensionWeb2 keypair-derivation paths
  
  Adds unit coverage for the code changed in the sr25519-in-worker perf PR (#2830):
  
  - `cryptoWorker.unit.test.ts` — exercises the primitives (`entropyToMnemonic`, `mnemonicToMiniSecret`, `sr25519FromSeed`) the CryptoWorker's task dispatch calls into, and asserts the composed `entropyToKeypair` pipeline produces:
    - a keypair byte-equivalent (address + publicKey) to `keyring.addFromMnemonic(mnemonic)`
    - signatures that verify cross-instance (`addFromPair`-derived sig verifies against `addFromMnemonic`'s public key, and vice-versa)
    - deterministic output for identical entropy input
    - proper input-validation rejection for non-BIP39 entropy sizes
  - `ExtensionWeb2.unit.test.ts` — mocks `getCryptoWorkerManager` + `getFingerprint` to lock down both branches of `createAccount`:
    - **worker branch** — `entropyToKeypair` resolves with raw bytes, `addFromPair` produces the expected address
    - **fallback branch** — `entropyToKeypair` rejects (worker unavailable), falls through to `entropyToMnemonic` + `addFromMnemonic` on main thread, produces the *same* address
    - A/B check confirming worker and fallback branches derive identical addresses for the same fingerprint — the invariant that lets us swap the paths without breaking session identity for users whose worker fails
  
  Also wires up a `test` script and `vite.test.config.ts` in `@prosopo/account`, which had none previously.
  
  **cli patch**: sync bump so the release cuts a new tag (root version follows `@prosopo/cli`) and the tag-triggered `publish_release` + downstream `deploy-procaptcha-bundle` republishes the CDN bundle with the sr25519-in-worker perf improvements from #2830. Without this, the `test(account)` bump alone leaves cli at its current version, the release script computes the same root version as the previous tag, and no new `v*.*.*` tag → no publish → no CDN republish.

## 3.6.63
### Patch Changes

- Updated dependencies [e2f0a29]
  - @prosopo/provider@4.15.5

## 3.6.62
### Patch Changes

- Updated dependencies [44fe294]
  - @prosopo/provider@4.15.4

## 3.6.61
### Patch Changes

- Updated dependencies [6abff15]
- Updated dependencies [b07b448]
  - @prosopo/logger@2.0.3
  - @prosopo/provider@4.15.3
  - @prosopo/common@3.1.45
  - @prosopo/dotenv@3.0.49
  - @prosopo/env@3.6.12
  - @prosopo/keyring@2.9.56

## 3.6.60
### Patch Changes

- Updated dependencies [550d20a]
- Updated dependencies [85e8857]
  - @prosopo/env@3.6.11
  - @prosopo/provider@4.15.2
  - @prosopo/api@3.5.15
  - @prosopo/types@4.9.8
  - @prosopo/util@3.3.4
  - @prosopo/common@3.1.44
  - @prosopo/keyring@2.9.55
  - @prosopo/logger@2.0.2
  - @prosopo/dotenv@3.0.48

## 3.6.59
### Patch Changes

- Updated dependencies [494883f]
- Updated dependencies [8bde5df]
  - @prosopo/provider@4.15.1
  - @prosopo/types@4.9.7
  - @prosopo/env@3.6.10
  - @prosopo/api@3.5.14
  - @prosopo/keyring@2.9.54

## 3.6.58
### Patch Changes

- Updated dependencies [7d7e767]
- Updated dependencies [b3f351b]
- Updated dependencies [17bc76e]
- Updated dependencies [2e68a8d]
- Updated dependencies [4e77fa8]
  - @prosopo/provider@4.15.0
  - @prosopo/types@4.9.6
  - @prosopo/api@3.5.13
  - @prosopo/env@3.6.9
  - @prosopo/keyring@2.9.53

## 3.6.57
### Patch Changes

- Updated dependencies [6cb3218]
  - @prosopo/types@4.9.5
  - @prosopo/provider@4.14.4
  - @prosopo/api@3.5.12
  - @prosopo/env@3.6.8
  - @prosopo/keyring@2.9.52

## 3.6.56
### Patch Changes

- Updated dependencies [de12b31]
- Updated dependencies [770954b]
  - @prosopo/provider@4.14.3
  - @prosopo/types@4.9.4
  - @prosopo/api@3.5.11
  - @prosopo/env@3.6.7
  - @prosopo/keyring@2.9.51

## 3.6.55
### Patch Changes

- Updated dependencies [5068381]
  - @prosopo/provider@4.14.2

## 3.6.54
### Patch Changes

- Updated dependencies [18d0287]
  - @prosopo/types@4.9.3
  - @prosopo/api@3.5.10
  - @prosopo/env@3.6.6
  - @prosopo/keyring@2.9.50
  - @prosopo/provider@4.14.1

## 3.6.53
### Patch Changes

- Updated dependencies [ca78a0c]
- Updated dependencies [8814425]
  - @prosopo/provider@4.14.0
  - @prosopo/api@3.5.9
  - @prosopo/env@3.6.5

## 3.6.52
### Patch Changes

- Updated dependencies [55b0850]
- Updated dependencies [f9e8c94]
- Updated dependencies [7a434e0]
  - @prosopo/provider@4.13.4
  - @prosopo/locale@3.2.6
  - @prosopo/types@4.9.2
  - @prosopo/common@3.1.43
  - @prosopo/api@3.5.8
  - @prosopo/env@3.6.4
  - @prosopo/keyring@2.9.49

## 3.6.51
### Patch Changes

- Updated dependencies [acf19f8]
  - @prosopo/provider@4.13.3

## 3.6.50
### Patch Changes

- Updated dependencies [3e0ef08]
- Updated dependencies [8986976]
- Updated dependencies [970bca2]
  - @prosopo/provider@4.13.2
  - @prosopo/types@4.9.1
  - @prosopo/util@3.3.3
  - @prosopo/api@3.5.7
  - @prosopo/env@3.6.3
  - @prosopo/common@3.1.42
  - @prosopo/keyring@2.9.48
  - @prosopo/logger@2.0.1
  - @prosopo/dotenv@3.0.47

## 3.6.49
### Patch Changes

- Updated dependencies [ec363e9]
  - @prosopo/provider@4.13.1
  - @prosopo/env@3.6.2

## 3.6.48
### Patch Changes

- 11f1e8c: Replace vague logger scopes (empty strings, import.meta.url, generic "CLI") with structured colon-delimited names following the convention package:subsystem:action.
- Updated dependencies [f643912]
- Updated dependencies [dfb0c53]
- Updated dependencies [a444abe]
- Updated dependencies [9cf7204]
- Updated dependencies [7ebb78f]
- Updated dependencies [849af99]
- Updated dependencies [5b0dea0]
- Updated dependencies [a5ba27b]
- Updated dependencies [c9de110]
- Updated dependencies [2defea0]
- Updated dependencies [411aed2]
- Updated dependencies [30b198b]
- Updated dependencies [948d36b]
- Updated dependencies [41e0e11]
- Updated dependencies [11f1e8c]
- Updated dependencies [3c80664]
- Updated dependencies [c672cd7]
- Updated dependencies [7a2bc13]
- Updated dependencies [b166037]
- Updated dependencies [1111ff2]
- Updated dependencies [6a7b122]
- Updated dependencies [d3cc224]
- Updated dependencies
  - @prosopo/provider@4.13.0
  - @prosopo/common@3.1.41
  - @prosopo/logger@2.0.0
  - @prosopo/util@3.3.2
  - @prosopo/dotenv@3.0.46
  - @prosopo/types@4.9.0
  - @prosopo/api@3.5.6
  - @prosopo/env@3.6.1
  - @prosopo/keyring@2.9.47

## 3.6.47
### Patch Changes

- Updated dependencies [1bb2bb1]
- Updated dependencies [12cd0a6]
- Updated dependencies [12cd0a6]
  - @prosopo/provider@4.12.0
  - @prosopo/api@3.5.5
  - @prosopo/types@4.8.0
  - @prosopo/env@3.6.0
  - @prosopo/keyring@2.9.46

## 3.6.46
### Patch Changes

- Updated dependencies [bb98af1]
- Updated dependencies [d50e7d8]
- Updated dependencies [77b7c66]
  - @prosopo/provider@4.11.6
  - @prosopo/types@4.7.4
  - @prosopo/api@3.5.4
  - @prosopo/env@3.5.20
  - @prosopo/keyring@2.9.45

## 3.6.45
### Patch Changes

- Updated dependencies [89ab6fc]
- Updated dependencies [0f3750b]
- Updated dependencies [281c62a]
  - @prosopo/provider@4.11.5
  - @prosopo/types@4.7.3
  - @prosopo/api@3.5.3
  - @prosopo/env@3.5.19
  - @prosopo/keyring@2.9.44

## 3.6.44
### Patch Changes

- Updated dependencies [e89860e]
- Updated dependencies [edcd450]
- Updated dependencies [5295c4b]
  - @prosopo/provider@4.11.4
  - @prosopo/util@3.3.1
  - @prosopo/types@4.7.2
  - @prosopo/locale@3.2.5
  - @prosopo/keyring@2.9.43
  - @prosopo/logger@1.0.4
  - @prosopo/env@3.5.18
  - @prosopo/api@3.5.2
  - @prosopo/common@3.1.40
  - @prosopo/dotenv@3.0.45

## 3.6.43
### Patch Changes

- Updated dependencies [46fedf4]
  - @prosopo/types@4.7.1
  - @prosopo/api@3.5.1
  - @prosopo/env@3.5.17
  - @prosopo/keyring@2.9.42
  - @prosopo/provider@4.11.3

## 3.6.42
### Patch Changes

- Updated dependencies [3a46191]
- Updated dependencies [dde23e8]
  - @prosopo/provider@4.11.2
  - @prosopo/types@4.7.0
  - @prosopo/api@3.5.0
  - @prosopo/env@3.5.16
  - @prosopo/keyring@2.9.41

## 3.6.41
### Patch Changes

- Updated dependencies [4626340]
  - @prosopo/provider@4.11.1
  - @prosopo/types@4.6.1
  - @prosopo/api@3.4.14
  - @prosopo/env@3.5.15
  - @prosopo/keyring@2.9.40

## 3.6.40
### Patch Changes

- Updated dependencies [55b1388]
  - @prosopo/util@3.3.0
  - @prosopo/provider@4.11.0
  - @prosopo/types@4.6.0
  - @prosopo/keyring@2.9.39
  - @prosopo/logger@1.0.3
  - @prosopo/api@3.4.13
  - @prosopo/common@3.1.39
  - @prosopo/env@3.5.14
  - @prosopo/dotenv@3.0.44

## 3.6.39
### Patch Changes

- c80a05b: Split `solutionTimeout` (challenge issuance → user submission) from `verifiedTimeout` (submission → dapp's /verify call) on `UserSettings`. Historically `verifiedTimeout` gated both windows in `verifyRecency` (at /pow|puzzle/solution submit) and in `serverVerifyPowCaptchaSolution` (at /verify), even though its doc comment only described the latter. Adds `solutionTimeout` to `ClientSettingsSchema` (zod) and `UserSettingsSchema` (mongoose) with `DEFAULT_POW_CAPTCHA_SOLUTION_TIMEOUT` (60s) as default. `submitPoWCaptchaSolution` and `submitPuzzleCaptchaSolution` now use `solutionTimeout` for the recency check and fall back to `verifiedTimeout` for pre-existing client records so behaviour is preserved until those records are backfilled. The `/verify` path is unchanged. Operators can now tighten `verifiedTimeout` (e.g. 20s) to invalidate stale solutions at verify time without also shrinking the user's solve budget.
- Updated dependencies [9b91e85]
- Updated dependencies [c1c7998]
- Updated dependencies [c80a05b]
  - @prosopo/provider@4.10.0
  - @prosopo/types@4.5.0
  - @prosopo/env@3.5.13
  - @prosopo/api@3.4.12
  - @prosopo/keyring@2.9.38

## 3.6.38
### Patch Changes

  - @prosopo/provider@4.9.2
  - @prosopo/env@3.5.12

## 3.6.37
### Patch Changes

- Updated dependencies [4da8941]
- Updated dependencies [f69724f]
- Updated dependencies [3973078]
- Updated dependencies [73b9f92]
  - @prosopo/provider@4.9.1
  - @prosopo/types@4.4.1
  - @prosopo/api@3.4.11
  - @prosopo/env@3.5.11
  - @prosopo/keyring@2.9.37

## 3.6.36
### Patch Changes

- Updated dependencies [bc3813d]
- Updated dependencies [2d66d8e]
- Updated dependencies [4d05e3f]
- Updated dependencies [f305c37]
  - @prosopo/provider@4.9.0
  - @prosopo/types@4.4.0
  - @prosopo/api@3.4.10
  - @prosopo/env@3.5.10
  - @prosopo/keyring@2.9.36

## 3.6.35
### Patch Changes

- Updated dependencies [8a30164]
  - @prosopo/provider@4.8.1

## 3.6.34
### Patch Changes

- Updated dependencies [2f459ce]
- Updated dependencies [2f459ce]
  - @prosopo/provider@4.8.0
  - @prosopo/env@3.5.9

## 3.6.33
### Patch Changes

- b24ea03: Caddy now SNI-routes :443 with caddy-l4. Pixel URL drops the :9362 port; HTTP-01 ACME renewals keep working via auto-managed :80.
- 3420831: DNS sidecar event merge: atomic dotted-path `$set` so DNS + HTTP legs co-occur on one session (was clobbering: prior projection omitted `dnsEvent`, every write started from `undefined`). Caddy now forwards PROXY-protocol v2 on the `*.t.{domain}` route and the sidecar (≥0.1.6) reads it, so `dnsEvent.peerIp` records the real client IP instead of the docker bridge address.

## 3.6.32
### Patch Changes

- Updated dependencies [b03dad1]
  - @prosopo/provider@4.7.2
  - @prosopo/types@4.3.1
  - @prosopo/env@3.5.8
  - @prosopo/api@3.4.9
  - @prosopo/keyring@2.9.35

## 3.6.31
### Patch Changes

- 936e987: Republish under npm trusted publishing.
  
  No runtime change. The v3.6.30 publish landed only a partial slice of the workspace before npm rejected the rest (provenance verification + repository-field mismatch). Cutting a fresh version so every package gets a clean publish under the new OIDC-based workflow with provenance attestations attached.
- Updated dependencies [936e987]
  - @prosopo/provider@4.7.1

## 3.6.30
### Patch Changes

- 2392aaf: Integrate the prosopo/dns sidecar against the procaptcha provider.
  
  - New admin endpoint `POST /v1/prosopo/provider/admin/dns/event` ingests batched DNS observation events from the sidecar (auth: admin sr25519 JWT) and merges resolver / peer IPs onto the matching Session record under a new `Session.dnsEvent` field.
  - Frictionless response carries a per-session `dns_url` when the pronode has `DNS_EVENT_SUBZONE` + `DNS_EVENT_HMAC_SECRET` set. The HMAC path mirrors the sidecar's Rust implementation so both sides agree without shared per-request state.
  - The frictionless bundle fires one no-cors GET to `dns_url` on detection completion (fire-and-forget; failures never affect the captcha flow).
  - `dns_url` is included on the `reuse_session` short-circuit path too, not only the new-session path — otherwise repeat visits from the same user/IP/sitekey combination silently dropped the observation hop.
  - Deploy compose entry for the sidecar plus a Caddy `layer4` SNI-passthrough block so the sidecar terminates TLS itself (no Cloudflare token needed). Caddy image must be rebuilt with the `caddy-l4` plugin.
- Updated dependencies [a1d60db]
- Updated dependencies [2392aaf]
- Updated dependencies [896243a]
- Updated dependencies [97cf7bd]
- Updated dependencies [6ca1125]
- Updated dependencies [32a591b]
  - @prosopo/types@4.3.0
  - @prosopo/provider@4.7.0
  - @prosopo/logger@1.0.2
  - @prosopo/util@3.2.15
  - @prosopo/api@3.4.8
  - @prosopo/common@3.1.38
  - @prosopo/env@3.5.7
  - @prosopo/keyring@2.9.34
  - @prosopo/dotenv@3.0.43

## 3.6.29
### Patch Changes

- Updated dependencies [e7b77e9]
- Updated dependencies [65a7384]
  - @prosopo/provider@4.6.3

## 3.6.28
### Patch Changes

- Updated dependencies [d62eb70]
- Updated dependencies [6c26669]
- Updated dependencies [f7f9ec5]
  - @prosopo/provider@4.6.2
  - @prosopo/types@4.2.1
  - @prosopo/api@3.4.7
  - @prosopo/env@3.5.6
  - @prosopo/keyring@2.9.33

## 3.6.27
### Patch Changes

- 0fd81af: Extract the logger into its own `@prosopo/logger` package, out of `@prosopo/common`. Consumers now import logger symbols from `@prosopo/logger`; `@prosopo/common` no longer re-exports them. Unused `@prosopo/common` dependencies pruned where the only usage was the logger.
- Updated dependencies [0fd81af]
  - @prosopo/common@3.1.37
  - @prosopo/dotenv@3.0.42
  - @prosopo/env@3.5.5
  - @prosopo/logger@1.0.1
  - @prosopo/provider@4.6.1
  - @prosopo/keyring@2.9.32

## 3.6.26
### Patch Changes

- Updated dependencies [4d9923e]
- Updated dependencies [20cae63]
- Updated dependencies [b2e1a5d]
- Updated dependencies [4d9923e]
  - @prosopo/provider@4.6.0
  - @prosopo/types@4.2.0
  - @prosopo/api@3.4.6
  - @prosopo/env@3.5.4
  - @prosopo/keyring@2.9.31

## 3.6.25
### Patch Changes

- Updated dependencies [d351362]
  - @prosopo/types@4.1.4
  - @prosopo/provider@4.5.3
  - @prosopo/api@3.4.5
  - @prosopo/env@3.5.3
  - @prosopo/keyring@2.9.30

## 3.6.24
### Patch Changes

- Updated dependencies [6567ce0]
- Updated dependencies [e2711ae]
- Updated dependencies [5786629]
  - @prosopo/util@3.2.14
  - @prosopo/provider@4.5.2
  - @prosopo/types@4.1.3
  - @prosopo/locale@3.2.4
  - @prosopo/keyring@2.9.29
  - @prosopo/api@3.4.4
  - @prosopo/common@3.1.36
  - @prosopo/env@3.5.2
  - @prosopo/dotenv@3.0.41

## 3.6.23
### Patch Changes

- Updated dependencies [a780f1c]
- Updated dependencies [72a1218]
  - @prosopo/provider@4.5.1
  - @prosopo/util@3.2.13
  - @prosopo/keyring@2.9.28
  - @prosopo/types@4.1.2
  - @prosopo/env@3.5.1
  - @prosopo/api@3.4.3

## 3.6.22
### Patch Changes

- Updated dependencies [53bfd45]
- Updated dependencies [91958da]
  - @prosopo/locale@3.2.3
  - @prosopo/provider@4.5.0
  - @prosopo/env@3.5.0
  - @prosopo/api@3.4.2
  - @prosopo/types@4.1.1
  - @prosopo/common@3.1.35
  - @prosopo/keyring@2.9.27
  - @prosopo/dotenv@3.0.40

## 3.6.21
### Patch Changes

- Updated dependencies [f4001e8]
- Updated dependencies [6a741ce]
- Updated dependencies [0832606]
  - @prosopo/provider@4.4.2
  - @prosopo/types@4.1.0
  - @prosopo/api@3.4.1
  - @prosopo/env@3.4.9
  - @prosopo/keyring@2.9.26

## 3.6.20
### Patch Changes

- Updated dependencies [bd9f284]
  - @prosopo/provider@4.4.1

## 3.6.19
### Patch Changes

- Updated dependencies [f9ea09d]
- Updated dependencies [3c0be68]
- Updated dependencies [4aae4e6]
- Updated dependencies [f9ea09d]
- Updated dependencies [a9a40e9]
- Updated dependencies [4aae4e6]
- Updated dependencies [d865319]
- Updated dependencies [273926d]
- Updated dependencies [753304b]
- Updated dependencies [8bb7286]
- Updated dependencies [f9ea09d]
- Updated dependencies [4aae4e6]
- Updated dependencies [4993813]
  - @prosopo/provider@4.4.0
  - @prosopo/types@4.0.0
  - @prosopo/api@3.4.0
  - @prosopo/locale@3.2.2
  - @prosopo/util@3.2.12
  - @prosopo/keyring@2.9.25
  - @prosopo/common@3.1.34
  - @prosopo/env@3.4.8
  - @prosopo/dotenv@3.0.39

## 3.6.18
### Patch Changes

- Updated dependencies [819ed95]
- Updated dependencies [33a6c57]
- Updated dependencies [1b35548]
  - @prosopo/provider@4.3.0
  - @prosopo/types@3.16.1
  - @prosopo/api@3.3.2
  - @prosopo/env@3.4.7
  - @prosopo/keyring@2.9.24

## 3.6.17
### Patch Changes

  - @prosopo/provider@4.2.1
  - @prosopo/env@3.4.6

## 3.6.16
### Patch Changes

- Updated dependencies [780dcb0]
  - @prosopo/provider@4.2.0
  - @prosopo/env@3.4.5

## 3.6.15
### Patch Changes

- Updated dependencies [558bc6d]
  - @prosopo/provider@4.1.0

## 3.6.14
### Patch Changes

- Updated dependencies [41c54b0]
- Updated dependencies [f14d645]
- Updated dependencies [74092d0]
  - @prosopo/provider@4.0.0
  - @prosopo/env@3.4.4

## 3.6.13
### Patch Changes

- Updated dependencies [f6a4402]
- Updated dependencies [99dfb44]
  - @prosopo/provider@3.24.0
  - @prosopo/types@3.16.0
  - @prosopo/api@3.3.1
  - @prosopo/env@3.4.3
  - @prosopo/keyring@2.9.23

## 3.6.12
### Patch Changes

- Updated dependencies [3e54c0a]
  - @prosopo/types@3.15.0
  - @prosopo/api@3.3.0
  - @prosopo/env@3.4.2
  - @prosopo/keyring@2.9.22
  - @prosopo/provider@3.23.2

## 3.6.11
### Patch Changes

- 946a8ba: Abuser score threshold
- Updated dependencies [946a8ba]
- Updated dependencies [5614814]
- Updated dependencies [b94890c]
  - @prosopo/provider@3.23.1
  - @prosopo/types@3.14.1
  - @prosopo/locale@3.2.1
  - @prosopo/api@3.2.11
  - @prosopo/common@3.1.33
  - @prosopo/env@3.4.1
  - @prosopo/keyring@2.9.21
  - @prosopo/dotenv@3.0.38

## 3.6.10
### Patch Changes

- Updated dependencies [fc514dd]
- Updated dependencies [7be39c4]
- Updated dependencies [42650db]
  - @prosopo/provider@3.23.0
  - @prosopo/locale@3.2.0
  - @prosopo/types@3.14.0
  - @prosopo/api@3.2.10
  - @prosopo/env@3.4.0
  - @prosopo/common@3.1.32
  - @prosopo/keyring@2.9.20
  - @prosopo/dotenv@3.0.37

## 3.6.9
### Patch Changes

- Updated dependencies [4a9c518]
- Updated dependencies [fe5f0f9]
  - @prosopo/common@3.1.31
  - @prosopo/provider@3.22.4
  - @prosopo/dotenv@3.0.36
  - @prosopo/env@3.3.15
  - @prosopo/keyring@2.9.19

## 3.6.8
### Patch Changes

- Updated dependencies [a25dffa]
  - @prosopo/util@3.2.11
  - @prosopo/keyring@2.9.18
  - @prosopo/provider@3.22.3
  - @prosopo/types@3.13.3
  - @prosopo/env@3.3.14
  - @prosopo/api@3.2.9

## 3.6.7
### Patch Changes

- Updated dependencies [346edd7]
  - @prosopo/provider@3.22.2
  - @prosopo/util@3.2.10
  - @prosopo/keyring@2.9.17
  - @prosopo/types@3.13.2
  - @prosopo/env@3.3.13
  - @prosopo/api@3.2.8

## 3.6.6
### Patch Changes

- Updated dependencies [22bfee7]
  - @prosopo/util@3.2.9
  - @prosopo/keyring@2.9.16
  - @prosopo/provider@3.22.1
  - @prosopo/types@3.13.1
  - @prosopo/env@3.3.12
  - @prosopo/api@3.2.7

## 3.6.5
### Patch Changes

- Updated dependencies [e0fb3d6]
- Updated dependencies [e6d9553]
- Updated dependencies [f3f23e3]
  - @prosopo/util@3.2.8
  - @prosopo/provider@3.22.0
  - @prosopo/types@3.13.0
  - @prosopo/keyring@2.9.15
  - @prosopo/api@3.2.6
  - @prosopo/env@3.3.11

## 3.6.4
### Patch Changes

- e1ea65f: Better spam email domain checking
- Updated dependencies [730c61e]
- Updated dependencies [d5082a9]
- Updated dependencies [e1ea65f]
- Updated dependencies [c316257]
  - @prosopo/provider@3.21.4
  - @prosopo/types@3.12.3
  - @prosopo/util@3.2.7
  - @prosopo/api@3.2.5
  - @prosopo/env@3.3.10
  - @prosopo/keyring@2.9.14

## 3.6.3
### Patch Changes

- adb89a6: Disposable email checking
- Updated dependencies [dbcd098]
- Updated dependencies [adb89a6]
  - @prosopo/provider@3.21.3
  - @prosopo/locale@3.1.29
  - @prosopo/types@3.12.2
  - @prosopo/util@3.2.6
  - @prosopo/api@3.2.4
  - @prosopo/env@3.3.9
  - @prosopo/common@3.1.30
  - @prosopo/keyring@2.9.13
  - @prosopo/dotenv@3.0.35

## 3.6.2
### Patch Changes

- Updated dependencies [f5c8725]
  - @prosopo/provider@3.21.2

## 3.6.1
### Patch Changes

- Updated dependencies [c5ee492]
- Updated dependencies [a90eb54]
  - @prosopo/common@3.1.29
  - @prosopo/provider@3.21.1
  - @prosopo/types@3.12.1
  - @prosopo/dotenv@3.0.34
  - @prosopo/env@3.3.8
  - @prosopo/keyring@2.9.12
  - @prosopo/api@3.2.3

## 3.6.0
### Minor Changes

- feaca02: Max image rounds

### Patch Changes

- Updated dependencies [759d4e6]
- Updated dependencies [676c5f2]
- Updated dependencies [feaca02]
  - @prosopo/provider@3.21.0
  - @prosopo/keyring@2.9.11
  - @prosopo/types@3.12.0
  - @prosopo/env@3.3.7
  - @prosopo/api@3.2.2

## 3.5.38
### Patch Changes

- Updated dependencies [8148587]
  - @prosopo/provider@3.20.4
  - @prosopo/types@3.11.1
  - @prosopo/api@3.2.1
  - @prosopo/env@3.3.6
  - @prosopo/keyring@2.9.10

## 3.5.37
### Patch Changes

- Updated dependencies [5444635]
  - @prosopo/provider@3.20.3

## 3.5.36
### Patch Changes

- Updated dependencies [31af9cf]
  - @prosopo/provider@3.20.2

## 3.5.35
### Patch Changes

  - @prosopo/provider@3.20.1
  - @prosopo/env@3.3.5

## 3.5.34
### Patch Changes

- Updated dependencies [ca7f4ad]
- Updated dependencies [7f6ffc5]
  - @prosopo/provider@3.20.0
  - @prosopo/types@3.11.0
  - @prosopo/api@3.2.0
  - @prosopo/env@3.3.4
  - @prosopo/keyring@2.9.9

## 3.5.33
### Patch Changes

- Updated dependencies [bca43e5]
  - @prosopo/provider@3.19.3

## 3.5.32
### Patch Changes

- 93fa086: Add decision engine endpoints
- Updated dependencies [ce4f831]
- Updated dependencies [93fa086]
- Updated dependencies [4de47f5]
  - @prosopo/provider@3.19.2
  - @prosopo/types@3.10.2
  - @prosopo/api@3.1.49
  - @prosopo/env@3.3.3
  - @prosopo/keyring@2.9.8

## 3.5.31
### Patch Changes

- Updated dependencies [cde7550]
  - @prosopo/provider@3.19.1
  - @prosopo/types@3.10.1
  - @prosopo/api@3.1.48
  - @prosopo/env@3.3.2
  - @prosopo/keyring@2.9.7

## 3.5.30
### Patch Changes

- Updated dependencies [ad6d622]
- Updated dependencies [fa95c5f]
  - @prosopo/provider@3.19.0
  - @prosopo/types@3.10.0
  - @prosopo/env@3.3.1
  - @prosopo/api@3.1.47
  - @prosopo/keyring@2.9.6

## 3.5.29
### Patch Changes

- Updated dependencies [ff58a70]
  - @prosopo/provider@3.18.0
  - @prosopo/types@3.9.0
  - @prosopo/env@3.3.0
  - @prosopo/api@3.1.46
  - @prosopo/keyring@2.9.5

## 3.5.28
### Patch Changes

- Updated dependencies [3feeea4]
  - @prosopo/provider@3.17.0
  - @prosopo/env@3.2.42

## 3.5.27
### Patch Changes

- Updated dependencies [4c08158]
- Updated dependencies [d2431cd]
  - @prosopo/provider@3.16.5
  - @prosopo/types@3.8.4
  - @prosopo/api@3.1.45
  - @prosopo/env@3.2.41
  - @prosopo/keyring@2.9.4

## 3.5.26
### Patch Changes

- Updated dependencies [3a58d06]
  - @prosopo/provider@3.16.4

## 3.5.25
### Patch Changes

- Updated dependencies [8dad7f3]
  - @prosopo/provider@3.16.3
  - @prosopo/env@3.2.40

## 3.5.24
### Patch Changes

- b19da6d: Shared CLI start fn
- Updated dependencies [664e5bd]
- Updated dependencies [b19da6d]
- Updated dependencies [bd6995b]
  - @prosopo/provider@3.16.2
  - @prosopo/types@3.8.3
  - @prosopo/api@3.1.44
  - @prosopo/env@3.2.39
  - @prosopo/keyring@2.9.3

## 3.5.23
### Patch Changes

- Updated dependencies [9633e58]
  - @prosopo/provider@3.16.1
  - @prosopo/types@3.8.2
  - @prosopo/api@3.1.43
  - @prosopo/api-express-router@3.0.50
  - @prosopo/env@3.2.38
  - @prosopo/keyring@2.9.2
  - @prosopo/user-access-policy@3.6.3

## 3.5.22
### Patch Changes

- f52a5c1: Adding decision machine to provider for behavior detection
- Updated dependencies [261f89f]
- Updated dependencies [f52a5c1]
- Updated dependencies [4299cae]
  - @prosopo/provider@3.16.0
  - @prosopo/types@3.8.1
  - @prosopo/api@3.1.42
  - @prosopo/env@3.2.37
  - @prosopo/api-express-router@3.0.49
  - @prosopo/keyring@2.9.1
  - @prosopo/user-access-policy@3.6.2

## 3.5.21
### Patch Changes

- Updated dependencies [ed87b6f]
  - @prosopo/user-access-policy@3.6.1
  - @prosopo/provider@3.15.2
  - @prosopo/env@3.2.36
  - @prosopo/api-express-router@3.0.48

## 3.5.20
### Patch Changes

- Updated dependencies [15254a3]
  - @prosopo/provider@3.15.1

## 3.5.19
### Patch Changes

- 3acc333: Fix route ordering
- 0a38892: feat/cross-os-testing
- a8faa9a: bump license year
- 3acc333: Release 3.3.0
- Updated dependencies [a53526b]
- Updated dependencies [3acc333]
- Updated dependencies [3acc333]
- Updated dependencies [0a38892]
- Updated dependencies [3acc333]
- Updated dependencies [1ee3d80]
- Updated dependencies [a8faa9a]
- Updated dependencies [17854a7]
- Updated dependencies [6a4d57d]
- Updated dependencies [7543d17]
- Updated dependencies [fe9fe22]
- Updated dependencies [3acc333]
- Updated dependencies [4ac7ef0]
  - @prosopo/provider@3.15.0
  - @prosopo/util@3.2.5
  - @prosopo/api-express-router@3.0.47
  - @prosopo/util-crypto@13.5.29
  - @prosopo/keyring@2.9.0
  - @prosopo/types@3.8.0
  - @prosopo/user-access-policy@3.6.0
  - @prosopo/common@3.1.28
  - @prosopo/dotenv@3.0.33
  - @prosopo/locale@3.1.28
  - @prosopo/workspace@3.1.20
  - @prosopo/api@3.1.41
  - @prosopo/env@3.2.35

## 3.5.18
### Patch Changes

- Updated dependencies [378a896]
- Updated dependencies [90fddd8]
- Updated dependencies [41f8a82]
  - @prosopo/user-access-policy@3.5.37
  - @prosopo/provider@3.14.7
  - @prosopo/env@3.2.34
  - @prosopo/api-express-router@3.0.46

## 3.5.17
### Patch Changes

- Updated dependencies [c6faa77]
  - @prosopo/provider@3.14.6

## 3.5.16
### Patch Changes

- a31ae35: Release bump
- Updated dependencies [7c475dc]
  - @prosopo/user-access-policy@3.5.36
  - @prosopo/provider@3.14.5
  - @prosopo/env@3.2.33
  - @prosopo/api-express-router@3.0.45

## 3.5.15
### Patch Changes

- 7a1f3a0: Remove used fns

## 3.5.14
### Patch Changes

  - @prosopo/env@3.2.32
  - @prosopo/provider@3.14.4
  - @prosopo/api-express-router@3.0.44

## 3.5.13
### Patch Changes

- Updated dependencies [ea5f1f8]
  - @prosopo/provider@3.14.3

## 3.5.12
### Patch Changes

- f4545dd: Exclude kerberos and change workflow to check for broken imports in provider image

## 3.5.11
### Patch Changes

- Updated dependencies [141e462]
  - @prosopo/types@3.7.2
  - @prosopo/api@3.1.40
  - @prosopo/api-express-router@3.0.43
  - @prosopo/env@3.2.31
  - @prosopo/keyring@2.8.43
  - @prosopo/provider@3.14.2
  - @prosopo/user-access-policy@3.5.35

## 3.5.10
### Patch Changes

- Updated dependencies [b5b21f8]
- Updated dependencies [345b25b]
- Updated dependencies [1fd84de]
  - @prosopo/provider@3.14.1
  - @prosopo/types@3.7.1
  - @prosopo/api@3.1.39
  - @prosopo/env@3.2.30
  - @prosopo/api-express-router@3.0.42
  - @prosopo/keyring@2.8.42
  - @prosopo/user-access-policy@3.5.34

## 3.5.9
### Patch Changes

- c2b940f: Properly save context type settings
- Updated dependencies [ce70a2b]
- Updated dependencies [c2b940f]
- Updated dependencies [5ad6f48]
- Updated dependencies [f6b5094]
- Updated dependencies [e3a8948]
- Updated dependencies [e01227b]
  - @prosopo/types@3.7.0
  - @prosopo/provider@3.14.0
  - @prosopo/locale@3.1.27
  - @prosopo/api@3.1.38
  - @prosopo/api-express-router@3.0.41
  - @prosopo/common@3.1.27
  - @prosopo/env@3.2.29
  - @prosopo/keyring@2.8.41
  - @prosopo/user-access-policy@3.5.33
  - @prosopo/dotenv@3.0.32

## 3.5.8
### Patch Changes

- 7d5eb3f: bump
- Updated dependencies [7d5eb3f]
  - @prosopo/workspace@3.1.19
  - @prosopo/api@3.1.37
  - @prosopo/api-express-router@3.0.40
  - @prosopo/common@3.1.26
  - @prosopo/dotenv@3.0.31
  - @prosopo/env@3.2.28
  - @prosopo/keyring@2.8.40
  - @prosopo/locale@3.1.26
  - @prosopo/provider@3.13.7
  - @prosopo/types@3.6.4
  - @prosopo/user-access-policy@3.5.32
  - @prosopo/util@3.2.4
  - @prosopo/util-crypto@13.5.28

## 3.5.7
### Patch Changes

- 93d92a7: little bump for publish all
- Updated dependencies [93d92a7]
  - @prosopo/workspace@3.1.18
  - @prosopo/api@3.1.36
  - @prosopo/api-express-router@3.0.39
  - @prosopo/common@3.1.25
  - @prosopo/dotenv@3.0.30
  - @prosopo/env@3.2.27
  - @prosopo/keyring@2.8.39
  - @prosopo/locale@3.1.25
  - @prosopo/provider@3.13.6
  - @prosopo/types@3.6.3
  - @prosopo/user-access-policy@3.5.31
  - @prosopo/util@3.2.3
  - @prosopo/util-crypto@13.5.27

## 3.5.6
### Patch Changes

- 8ee8434: bump node engines to 24 and npm version to 11
- cfee479: make @prosopo/config a dev dep
- Updated dependencies [8ee8434]
- Updated dependencies [cfee479]
- Updated dependencies [e843e62]
  - @prosopo/api-express-router@3.0.38
  - @prosopo/user-access-policy@3.5.30
  - @prosopo/util-crypto@13.5.26
  - @prosopo/provider@3.13.5
  - @prosopo/keyring@2.8.38
  - @prosopo/common@3.1.24
  - @prosopo/dotenv@3.0.29
  - @prosopo/locale@3.1.24
  - @prosopo/types@3.6.2
  - @prosopo/workspace@3.1.17
  - @prosopo/util@3.2.2
  - @prosopo/api@3.1.35
  - @prosopo/env@3.2.26

## 3.5.5
### Patch Changes

- e926831: mega mini bump for all to trigger publish all
- Updated dependencies [e926831]
  - @prosopo/config@3.1.23
  - @prosopo/workspace@3.1.16
  - @prosopo/api@3.1.34
  - @prosopo/api-express-router@3.0.37
  - @prosopo/common@3.1.23
  - @prosopo/dotenv@3.0.28
  - @prosopo/env@3.2.25
  - @prosopo/keyring@2.8.37
  - @prosopo/locale@3.1.23
  - @prosopo/provider@3.13.4
  - @prosopo/types@3.6.1
  - @prosopo/user-access-policy@3.5.29
  - @prosopo/util@3.2.1
  - @prosopo/util-crypto@13.5.25

## 3.5.4
### Patch Changes

- 5adeb05: fixing biome ignore that not used

## 3.5.3
### Patch Changes

- Updated dependencies [3be9174]
  - @prosopo/provider@3.13.3
  - @prosopo/env@3.2.24
  - @prosopo/api-express-router@3.0.36

## 3.5.2
### Patch Changes

  - @prosopo/provider@3.13.2
  - @prosopo/env@3.2.23
  - @prosopo/api-express-router@3.0.35

## 3.5.1
### Patch Changes

- 447179c: Fix config and client getter
- Updated dependencies [447179c]
  - @prosopo/provider@3.13.1

## 3.5.0
### Minor Changes

- bb5f41c: Context awareness

### Patch Changes

- 8ce9205: Change engine requirements
- b6e98b2: Run npm audit
- Updated dependencies [fdef625]
- Updated dependencies [8ce9205]
- Updated dependencies [15ae7cf]
- Updated dependencies [bb5f41c]
- Updated dependencies [55a64c6]
- Updated dependencies [aa8216a]
- Updated dependencies [8ce9205]
- Updated dependencies [df79c03]
- Updated dependencies [6ac5367]
- Updated dependencies [b6e98b2]
- Updated dependencies [55a64c6]
  - @prosopo/provider@3.13.0
  - @prosopo/user-access-policy@3.5.28
  - @prosopo/types@3.6.0
  - @prosopo/util@3.2.0
  - @prosopo/api-express-router@3.0.34
  - @prosopo/util-crypto@13.5.24
  - @prosopo/keyring@2.8.36
  - @prosopo/common@3.1.22
  - @prosopo/dotenv@3.0.27
  - @prosopo/locale@3.1.22
  - @prosopo/workspace@3.1.15
  - @prosopo/api@3.1.33
  - @prosopo/env@3.2.22
  - @prosopo/config@3.1.22

## 3.4.17
### Patch Changes

- 8f1773a: Tweak config
- Updated dependencies [8f1773a]
  - @prosopo/types@3.5.11
  - @prosopo/api@3.1.32
  - @prosopo/api-express-router@3.0.33
  - @prosopo/env@3.2.21
  - @prosopo/keyring@2.8.35
  - @prosopo/provider@3.12.14
  - @prosopo/types-database@3.3.13
  - @prosopo/user-access-policy@3.5.27

## 3.4.16
### Patch Changes

- Updated dependencies [cb8ab85]
  - @prosopo/types-database@3.3.12
  - @prosopo/provider@3.12.13
  - @prosopo/types@3.5.10
  - @prosopo/api@3.1.31
  - @prosopo/api-express-router@3.0.32
  - @prosopo/env@3.2.20
  - @prosopo/keyring@2.8.34
  - @prosopo/user-access-policy@3.5.26

## 3.4.15
### Patch Changes

- Updated dependencies [43907e8]
- Updated dependencies [b4639ec]
- Updated dependencies [005ce66]
- Updated dependencies [7101036]
  - @prosopo/types-database@3.3.11
  - @prosopo/types@3.5.9
  - @prosopo/provider@3.12.12
  - @prosopo/user-access-policy@3.5.25
  - @prosopo/util@3.1.7
  - @prosopo/api@3.1.30
  - @prosopo/api-express-router@3.0.31
  - @prosopo/env@3.2.19
  - @prosopo/keyring@2.8.33

## 3.4.14
### Patch Changes

- Updated dependencies [4b6dc9d]
- Updated dependencies [b10a65f]
- Updated dependencies [e5c259d]
- Updated dependencies [6420187]
  - @prosopo/provider@3.12.11
  - @prosopo/types-database@3.3.10
  - @prosopo/types@3.5.8
  - @prosopo/api@3.1.29
  - @prosopo/api-express-router@3.0.30
  - @prosopo/env@3.2.18
  - @prosopo/keyring@2.8.32
  - @prosopo/user-access-policy@3.5.24

## 3.4.13
### Patch Changes

- c9d8fdf: feat/access-policy-group
- b8185a4: feat/uap-rules-syncer
- Updated dependencies [c9d8fdf]
- Updated dependencies [b8185a4]
- Updated dependencies [3a027ef]
- Updated dependencies [3a027ef]
  - @prosopo/user-access-policy@3.5.23
  - @prosopo/api@3.1.28
  - @prosopo/common@3.1.21
  - @prosopo/api-express-router@3.0.29
  - @prosopo/provider@3.12.10
  - @prosopo/config@3.1.21
  - @prosopo/types-database@3.3.9
  - @prosopo/dotenv@3.0.26
  - @prosopo/env@3.2.17
  - @prosopo/keyring@2.8.31
  - @prosopo/workspace@3.1.14
  - @prosopo/locale@3.1.21
  - @prosopo/types@3.5.7
  - @prosopo/util@3.1.6
  - @prosopo/util-crypto@13.5.23

## 3.4.12
### Patch Changes

- Updated dependencies [8491159]
  - @prosopo/provider@3.12.9

## 3.4.11
### Patch Changes

- Updated dependencies [5d11a81]
  - @prosopo/provider@3.12.8
  - @prosopo/types@3.5.6
  - @prosopo/api@3.1.27
  - @prosopo/api-express-router@3.0.28
  - @prosopo/env@3.2.16
  - @prosopo/keyring@2.8.30
  - @prosopo/types-database@3.3.8
  - @prosopo/user-access-policy@3.5.22

## 3.4.10
### Patch Changes

- Updated dependencies [cbc5d8e]
  - @prosopo/provider@3.12.7

## 3.4.9
### Patch Changes

- Updated dependencies [494c5a8]
  - @prosopo/types-database@3.3.7
  - @prosopo/provider@3.12.6
  - @prosopo/types@3.5.5
  - @prosopo/api@3.1.26
  - @prosopo/api-express-router@3.0.27
  - @prosopo/env@3.2.15
  - @prosopo/keyring@2.8.29
  - @prosopo/user-access-policy@3.5.21

## 3.4.8
### Patch Changes

- Updated dependencies [4ba029e]
  - @prosopo/provider@3.12.5

## 3.4.7
### Patch Changes

- 08ff50f: IP Validation Schema update
- Updated dependencies [08ff50f]
- Updated dependencies [08ff50f]
  - @prosopo/types-database@3.3.6
  - @prosopo/provider@3.12.4
  - @prosopo/types@3.5.4
  - @prosopo/api@3.1.25
  - @prosopo/api-express-router@3.0.26
  - @prosopo/env@3.2.14
  - @prosopo/keyring@2.8.28
  - @prosopo/user-access-policy@3.5.20

## 3.4.6
### Patch Changes

- Updated dependencies [04d0f1a]
- Updated dependencies [1e3a838]
  - @prosopo/provider@3.12.3
  - @prosopo/config@3.1.20
  - @prosopo/workspace@3.1.13
  - @prosopo/api@3.1.24
  - @prosopo/api-express-router@3.0.25
  - @prosopo/common@3.1.20
  - @prosopo/dotenv@3.0.25
  - @prosopo/env@3.2.13
  - @prosopo/keyring@2.8.27
  - @prosopo/locale@3.1.20
  - @prosopo/types@3.5.3
  - @prosopo/types-database@3.3.5
  - @prosopo/user-access-policy@3.5.19
  - @prosopo/util@3.1.5
  - @prosopo/util-crypto@13.5.22

## 3.4.5
### Patch Changes

- 5659b24: Release 3.4.4
- Updated dependencies [f912439]
- Updated dependencies [5659b24]
  - @prosopo/common@3.1.19
  - @prosopo/api-express-router@3.0.24
  - @prosopo/user-access-policy@3.5.18
  - @prosopo/types-database@3.3.4
  - @prosopo/util-crypto@13.5.21
  - @prosopo/provider@3.12.2
  - @prosopo/keyring@2.8.26
  - @prosopo/dotenv@3.0.24
  - @prosopo/locale@3.1.19
  - @prosopo/types@3.5.2
  - @prosopo/workspace@3.1.12
  - @prosopo/util@3.1.4
  - @prosopo/api@3.1.23
  - @prosopo/env@3.2.12
  - @prosopo/config@3.1.19

## 3.4.4
### Patch Changes

- 50c4120: Release 3.4.3
- Updated dependencies [52cd544]
- Updated dependencies [c72ecbd]
- Updated dependencies [b8cc590]
- Updated dependencies [b117ba3]
- Updated dependencies [50c4120]
  - @prosopo/provider@3.12.1
  - @prosopo/types@3.5.1
  - @prosopo/dotenv@3.0.23
  - @prosopo/api-express-router@3.0.23
  - @prosopo/user-access-policy@3.5.17
  - @prosopo/types-database@3.3.3
  - @prosopo/util-crypto@13.5.20
  - @prosopo/keyring@2.8.25
  - @prosopo/common@3.1.18
  - @prosopo/locale@3.1.18
  - @prosopo/workspace@3.1.11
  - @prosopo/util@3.1.3
  - @prosopo/api@3.1.22
  - @prosopo/env@3.2.11
  - @prosopo/config@3.1.18

## 3.4.3
### Patch Changes

- 618703f: Release 3.4.2
- Updated dependencies [618703f]
- Updated dependencies [e20ad6b]
- Updated dependencies [cf6c8a4]
  - @prosopo/api-express-router@3.0.22
  - @prosopo/user-access-policy@3.5.16
  - @prosopo/types-database@3.3.2
  - @prosopo/util-crypto@13.5.19
  - @prosopo/provider@3.12.0
  - @prosopo/keyring@2.8.24
  - @prosopo/common@3.1.17
  - @prosopo/dotenv@3.0.22
  - @prosopo/locale@3.1.17
  - @prosopo/types@3.5.0
  - @prosopo/workspace@3.1.10
  - @prosopo/util@3.1.2
  - @prosopo/api@3.1.21
  - @prosopo/env@3.2.10
  - @prosopo/config@3.1.17

## 3.4.2
### Patch Changes

- 11303d9: feat/pluggable-redis
- b6794f8: Timestamp decay fn
- 11303d9: Release 3.4.0
- 18cb28b: Release 3.4.1
- 11303d9: feat/pluggable-redis
- Updated dependencies [7e5613a]
- Updated dependencies [11303d9]
- Updated dependencies [b6794f8]
- Updated dependencies [11303d9]
- Updated dependencies [bac2d91]
- Updated dependencies [18cb28b]
- Updated dependencies [11303d9]
  - @prosopo/provider@3.11.1
  - @prosopo/user-access-policy@3.5.15
  - @prosopo/types-database@3.3.1
  - @prosopo/api-express-router@3.0.21
  - @prosopo/util-crypto@13.5.18
  - @prosopo/keyring@2.8.23
  - @prosopo/common@3.1.16
  - @prosopo/dotenv@3.0.21
  - @prosopo/locale@3.1.16
  - @prosopo/types@3.4.1
  - @prosopo/workspace@3.1.9
  - @prosopo/util@3.1.1
  - @prosopo/api@3.1.20
  - @prosopo/env@3.2.9
  - @prosopo/config@3.1.16

## 3.4.1
### Patch Changes

- f3f7aec: Release 3.4.0
- Updated dependencies [f3f7aec]
- Updated dependencies [6768f14]
  - @prosopo/api-express-router@3.0.20
  - @prosopo/user-access-policy@3.5.14
  - @prosopo/types-database@3.3.0
  - @prosopo/util-crypto@13.5.17
  - @prosopo/provider@3.11.0
  - @prosopo/keyring@2.8.22
  - @prosopo/common@3.1.15
  - @prosopo/dotenv@3.0.20
  - @prosopo/locale@3.1.15
  - @prosopo/types@3.4.0
  - @prosopo/workspace@3.1.8
  - @prosopo/util@3.1.0
  - @prosopo/api@3.1.19
  - @prosopo/env@3.2.8
  - @prosopo/config@3.1.15

## 3.4.0
### Minor Changes

- 97edf3f: Adding dom manip checks

### Patch Changes

- Release 3.3.1
- 0824221: Release 3.2.4
- Updated dependencies [97edf3f]
- Updated dependencies
- Updated dependencies [0824221]
  - @prosopo/provider@3.10.0
  - @prosopo/types@3.3.0
  - @prosopo/api-express-router@3.0.19
  - @prosopo/user-access-policy@3.5.13
  - @prosopo/types-database@3.2.2
  - @prosopo/util-crypto@13.5.16
  - @prosopo/keyring@2.8.21
  - @prosopo/common@3.1.14
  - @prosopo/dotenv@3.0.19
  - @prosopo/locale@3.1.14
  - @prosopo/workspace@3.1.7
  - @prosopo/util@3.0.17
  - @prosopo/api@3.1.18
  - @prosopo/env@3.2.7
  - @prosopo/config@3.1.14

## 3.3.1
### Patch Changes

- 94351db: Fix route ordering
- 008d112: Release 3.3.0
- Updated dependencies [5137f01]
- Updated dependencies [0555cd8]
- Updated dependencies [bebb855]
- Updated dependencies [509be28]
- Updated dependencies [509be28]
- Updated dependencies [008d112]
  - @prosopo/types-database@3.2.1
  - @prosopo/provider@3.9.1
  - @prosopo/types@3.2.1
  - @prosopo/api-express-router@3.0.18
  - @prosopo/user-access-policy@3.5.12
  - @prosopo/util-crypto@13.5.15
  - @prosopo/keyring@2.8.20
  - @prosopo/common@3.1.13
  - @prosopo/dotenv@3.0.18
  - @prosopo/locale@3.1.13
  - @prosopo/workspace@3.1.6
  - @prosopo/util@3.0.16
  - @prosopo/api@3.1.17
  - @prosopo/env@3.2.6
  - @prosopo/config@3.1.13

## 3.3.0
### Minor Changes

- 260de39: Fix indexes so that stuff properly expires

### Patch Changes

- 0824221: Release 3.2.4
- Updated dependencies [cf48565]
- Updated dependencies [d644c04]
- Updated dependencies [0824221]
- Updated dependencies [260de39]
  - @prosopo/types-database@3.2.0
  - @prosopo/provider@3.9.0
  - @prosopo/types@3.2.0
  - @prosopo/api-express-router@3.0.17
  - @prosopo/user-access-policy@3.5.11
  - @prosopo/util-crypto@13.5.14
  - @prosopo/keyring@2.8.19
  - @prosopo/common@3.1.12
  - @prosopo/dotenv@3.0.17
  - @prosopo/locale@3.1.12
  - @prosopo/workspace@3.1.5
  - @prosopo/util@3.0.15
  - @prosopo/api@3.1.16
  - @prosopo/env@3.2.5
  - @prosopo/config@3.1.12

## 3.2.4
### Patch Changes

- 0d1a33e: Adding ipcomparison service with user features
- 1a23649: Release 3.2.3
- Updated dependencies [0d1a33e]
- Updated dependencies [0d1a33e]
- Updated dependencies [1a23649]
  - @prosopo/types-database@3.1.5
  - @prosopo/provider@3.8.4
  - @prosopo/locale@3.1.11
  - @prosopo/types@3.1.4
  - @prosopo/api-express-router@3.0.16
  - @prosopo/user-access-policy@3.5.10
  - @prosopo/util-crypto@13.5.13
  - @prosopo/keyring@2.8.18
  - @prosopo/common@3.1.11
  - @prosopo/dotenv@3.0.16
  - @prosopo/workspace@3.1.4
  - @prosopo/util@3.0.14
  - @prosopo/api@3.1.15
  - @prosopo/env@3.2.4
  - @prosopo/config@3.1.11

## 3.2.3
### Patch Changes

- 657a827: Release 3.2.2
- Updated dependencies [36b23e0]
- Updated dependencies [a8a9251]
- Updated dependencies [657a827]
- Updated dependencies [4aac849]
  - @prosopo/provider@3.8.3
  - @prosopo/api@3.1.14
  - @prosopo/types-database@3.1.4
  - @prosopo/api-express-router@3.0.15
  - @prosopo/user-access-policy@3.5.9
  - @prosopo/util-crypto@13.5.12
  - @prosopo/keyring@2.8.17
  - @prosopo/common@3.1.10
  - @prosopo/dotenv@3.0.15
  - @prosopo/locale@3.1.10
  - @prosopo/types@3.1.3
  - @prosopo/workspace@3.1.3
  - @prosopo/util@3.0.13
  - @prosopo/env@3.2.3
  - @prosopo/config@3.1.10

## 3.2.2
### Patch Changes

- 4440947: fix type-only tsc compilation
- 7bdaca6: Release 3.2.1
- Updated dependencies [4440947]
- Updated dependencies [7bdaca6]
- Updated dependencies [809b984]
- Updated dependencies [1249ce0]
- Updated dependencies [809b984]
  - @prosopo/api-express-router@3.0.14
  - @prosopo/user-access-policy@3.5.8
  - @prosopo/types-database@3.1.3
  - @prosopo/util-crypto@13.5.11
  - @prosopo/provider@3.8.2
  - @prosopo/keyring@2.8.16
  - @prosopo/common@3.1.9
  - @prosopo/dotenv@3.0.14
  - @prosopo/locale@3.1.9
  - @prosopo/types@3.1.2
  - @prosopo/workspace@3.1.2
  - @prosopo/util@3.0.12
  - @prosopo/api@3.1.13
  - @prosopo/env@3.2.2
  - @prosopo/config@3.1.9

## 3.2.1
### Patch Changes

- 6fe8570: Release 3.2.0
- Updated dependencies [1f980c4]
- Updated dependencies [6fe8570]
  - @prosopo/provider@3.8.1
  - @prosopo/types@3.1.1
  - @prosopo/api-express-router@3.0.13
  - @prosopo/user-access-policy@3.5.7
  - @prosopo/types-database@3.1.2
  - @prosopo/util-crypto@13.5.10
  - @prosopo/keyring@2.8.15
  - @prosopo/common@3.1.8
  - @prosopo/dotenv@3.0.13
  - @prosopo/locale@3.1.8
  - @prosopo/workspace@3.1.1
  - @prosopo/util@3.0.11
  - @prosopo/api@3.1.12
  - @prosopo/env@3.2.1
  - @prosopo/config@3.1.8

## 3.2.0
### Minor Changes

- 8bdc7f0: Using detector to select provider

### Patch Changes

- 181e0f5: Hot fix migrate Ips script
- f304be9: Release 3.1.13
- Updated dependencies [f304be9]
- Updated dependencies [8bdc7f0]
  - @prosopo/api-express-router@3.0.12
  - @prosopo/user-access-policy@3.5.6
  - @prosopo/types-database@3.1.1
  - @prosopo/util-crypto@13.5.9
  - @prosopo/provider@3.8.0
  - @prosopo/keyring@2.8.14
  - @prosopo/common@3.1.7
  - @prosopo/dotenv@3.0.12
  - @prosopo/locale@3.1.7
  - @prosopo/types@3.1.0
  - @prosopo/workspace@3.1.0
  - @prosopo/util@3.0.10
  - @prosopo/api@3.1.11
  - @prosopo/env@3.2.0
  - @prosopo/config@3.1.7

## 3.1.13
### Patch Changes

- a07db04: Release 3.1.12
- Updated dependencies [9b92339]
- Updated dependencies [9eed772]
- Updated dependencies [a07db04]
- Updated dependencies [ebb0168]
  - @prosopo/types-database@3.1.0
  - @prosopo/provider@3.7.0
  - @prosopo/config@3.1.6
  - @prosopo/api-express-router@3.0.11
  - @prosopo/user-access-policy@3.5.5
  - @prosopo/api@3.1.10
  - @prosopo/env@3.1.11
  - @prosopo/util@3.0.9
  - @prosopo/workspace@3.0.7
  - @prosopo/common@3.1.6
  - @prosopo/dotenv@3.0.11
  - @prosopo/keyring@2.8.13
  - @prosopo/locale@3.1.6
  - @prosopo/types@3.0.10
  - @prosopo/util-crypto@13.5.8

## 3.1.12
### Patch Changes

- Updated dependencies [553025d]
  - @prosopo/user-access-policy@3.5.4
  - @prosopo/env@3.1.10
  - @prosopo/provider@3.6.2
  - @prosopo/api@3.1.9
  - @prosopo/api-express-router@3.0.10

## 3.1.11
### Patch Changes

- 6960643: lint detect missing and unneccessary imports
- Updated dependencies [d8e855c]
- Updated dependencies [6960643]
  - @prosopo/provider@3.6.1
  - @prosopo/locale@3.1.5
  - @prosopo/api-express-router@3.0.9
  - @prosopo/user-access-policy@3.5.3
  - @prosopo/util-crypto@13.5.7
  - @prosopo/keyring@2.8.12
  - @prosopo/common@3.1.5
  - @prosopo/dotenv@3.0.10
  - @prosopo/types@3.0.9
  - @prosopo/workspace@3.0.6
  - @prosopo/util@3.0.8
  - @prosopo/api@3.1.8
  - @prosopo/env@3.1.9

## 3.1.10
### Patch Changes

- Updated dependencies [dc5ce11]
- Updated dependencies [6b98f67]
- Updated dependencies [30e7d4d]
  - @prosopo/provider@3.6.0
  - @prosopo/config@3.1.5
  - @prosopo/api@3.1.7
  - @prosopo/api-express-router@3.0.8
  - @prosopo/common@3.1.4
  - @prosopo/dotenv@3.0.9
  - @prosopo/env@3.1.8
  - @prosopo/keyring@2.8.11
  - @prosopo/locale@3.1.4
  - @prosopo/types@3.0.8
  - @prosopo/user-access-policy@3.5.2
  - @prosopo/util@3.0.7
  - @prosopo/util-crypto@13.5.6

## 3.1.9
### Patch Changes

- 1f3a02f: Release 3.1.8
- Updated dependencies [3834a10]
- Updated dependencies [0c865a7]
- Updated dependencies [1f3a02f]
  - @prosopo/provider@3.5.0
  - @prosopo/user-access-policy@3.5.1
  - @prosopo/api@3.1.6
  - @prosopo/env@3.1.7

## 3.1.8
### Patch Changes

- Updated dependencies [8cc6551]
- Updated dependencies [e0628d9]
  - @prosopo/provider@3.4.0
  - @prosopo/user-access-policy@3.5.0
  - @prosopo/api@3.1.5
  - @prosopo/env@3.1.6

## 3.1.7
### Patch Changes

- Updated dependencies [44ffda2]
- Updated dependencies [a49b538]
- Updated dependencies [e090e2f]
  - @prosopo/config@3.1.4
  - @prosopo/user-access-policy@3.4.1
  - @prosopo/provider@3.3.1
  - @prosopo/common@3.1.3
  - @prosopo/api@3.1.4
  - @prosopo/api-express-router@3.0.7
  - @prosopo/dotenv@3.0.8
  - @prosopo/env@3.1.5
  - @prosopo/keyring@2.8.10
  - @prosopo/locale@3.1.3
  - @prosopo/types@3.0.7
  - @prosopo/util@3.0.6
  - @prosopo/util-crypto@13.5.5

## 3.1.6
### Patch Changes

- df4e030: Revising UAP rule getters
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
  - @prosopo/common@3.1.2
  - @prosopo/dotenv@3.0.7
  - @prosopo/types@3.0.6
  - @prosopo/api@3.1.3
  - @prosopo/env@3.1.4
  - @prosopo/config@3.1.3
  - @prosopo/user-access-policy@3.4.0
  - @prosopo/provider@3.3.0
  - @prosopo/api-express-router@3.0.6
  - @prosopo/util-crypto@13.5.4
  - @prosopo/keyring@2.8.9
  - @prosopo/locale@3.1.2
  - @prosopo/util@3.0.5

## 3.1.5
### Patch Changes

- eb71691: configure typecheck before bundle for vue packages
- eb71691: make typecheck script always recompile
- Updated dependencies [eb71691]
- Updated dependencies [eb71691]
  - @prosopo/api-express-router@3.0.5
  - @prosopo/user-access-policy@3.3.2
  - @prosopo/util-crypto@13.5.3
  - @prosopo/provider@3.2.5
  - @prosopo/keyring@2.8.8
  - @prosopo/common@3.1.1
  - @prosopo/dotenv@3.0.6
  - @prosopo/locale@3.1.1
  - @prosopo/types@3.0.5
  - @prosopo/util@3.0.4
  - @prosopo/api@3.1.2
  - @prosopo/env@3.1.3
  - @prosopo/config@3.1.2

## 3.1.4
### Patch Changes

  - @prosopo/env@3.1.2
  - @prosopo/provider@3.2.4

## 3.1.3
### Patch Changes

- Updated dependencies [58ab0ce]
  - @prosopo/provider@3.2.3

## 3.1.2
### Patch Changes

- Updated dependencies [9e4e7ca]
  - @prosopo/provider@3.2.2

## 3.1.1
### Patch Changes

- 3573f0b: fix npm scripts bundle command
- 3573f0b: build using vite, typecheck using tsc
- 63519d7: Tests
- 3573f0b: standardise all vite based npm scripts for bundling
- 2d0dd8a: Integration tests for UAPs
- Updated dependencies [2f0c830]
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
  - @prosopo/provider@3.2.1
  - @prosopo/util@3.0.3
  - @prosopo/util-crypto@13.5.2
  - @prosopo/keyring@2.8.7
  - @prosopo/locale@3.1.0
  - @prosopo/types@3.0.4
  - @prosopo/api-express-router@3.0.4
  - @prosopo/user-access-policy@3.3.1
  - @prosopo/common@3.1.0
  - @prosopo/dotenv@3.0.5
  - @prosopo/api@3.1.1
  - @prosopo/env@3.1.1
  - @prosopo/config@3.1.1

## 3.1.0
### Minor Changes

- b7c3258: Add tests for UAPs

### Patch Changes

- Updated dependencies [b7c3258]
  - @prosopo/user-access-policy@3.3.0
  - @prosopo/provider@3.2.0
  - @prosopo/api@3.1.0
  - @prosopo/env@3.1.0

## 3.0.10
### Patch Changes

- Updated dependencies [cdf7c29]
  - @prosopo/user-access-policy@3.2.1
  - @prosopo/api@3.0.8
  - @prosopo/provider@3.1.3
  - @prosopo/env@3.0.8

## 3.0.9
### Patch Changes

- Updated dependencies [a7164ce]
  - @prosopo/user-access-policy@3.2.0
  - @prosopo/api@3.0.7
  - @prosopo/provider@3.1.2
  - @prosopo/env@3.0.7

## 3.0.8
### Patch Changes

- Updated dependencies [b0d7207]
  - @prosopo/provider@3.1.1
  - @prosopo/types@3.0.3
  - @prosopo/api@3.0.6
  - @prosopo/env@3.0.6
  - @prosopo/keyring@2.8.6
  - @prosopo/user-access-policy@3.1.5

## 3.0.7
### Patch Changes

- Updated dependencies [9e18fca]
  - @prosopo/provider@3.1.0

## 3.0.6
### Patch Changes

- Updated dependencies [9671152]
  - @prosopo/api-express-router@3.0.3
  - @prosopo/provider@3.0.6

## 3.0.5
### Patch Changes

- Updated dependencies [745cc89]
  - @prosopo/config@3.1.0
  - @prosopo/api@3.0.5
  - @prosopo/dotenv@3.0.4
  - @prosopo/env@3.0.5
  - @prosopo/provider@3.0.5
  - @prosopo/util@3.0.2
  - @prosopo/user-access-policy@3.1.4

## 3.0.4
### Patch Changes

- Updated dependencies [5619b4b]
  - @prosopo/config@3.0.1
  - @prosopo/api@3.0.4
  - @prosopo/dotenv@3.0.3
  - @prosopo/env@3.0.4
  - @prosopo/provider@3.0.4
  - @prosopo/util@3.0.1
  - @prosopo/user-access-policy@3.1.3

## 3.0.3
### Patch Changes

- Updated dependencies [f682f0c]
  - @prosopo/locale@3.0.2
  - @prosopo/types@3.0.2
  - @prosopo/env@3.0.3
  - @prosopo/provider@3.0.3
  - @prosopo/common@3.0.2
  - @prosopo/api@3.0.3
  - @prosopo/keyring@2.8.5
  - @prosopo/user-access-policy@3.1.2
  - @prosopo/api-express-router@3.0.2
  - @prosopo/dotenv@3.0.2

## 3.0.2
### Patch Changes

- Updated dependencies [87bd9bc]
  - @prosopo/locale@3.0.1
  - @prosopo/common@3.0.1
  - @prosopo/types@3.0.1
  - @prosopo/api-express-router@3.0.1
  - @prosopo/dotenv@3.0.1
  - @prosopo/env@3.0.2
  - @prosopo/keyring@2.8.4
  - @prosopo/provider@3.0.2
  - @prosopo/user-access-policy@3.1.1
  - @prosopo/api@3.0.2

## 3.0.1
### Patch Changes

- Updated dependencies [913f2a6]
  - @prosopo/user-access-policy@3.1.0
  - @prosopo/api@3.0.1
  - @prosopo/provider@3.0.1
  - @prosopo/env@3.0.1

## 3.0.0
### Major Changes

- 64b5bcd: Access Controls

### Patch Changes

- Updated dependencies [64b5bcd]
  - @prosopo/api-express-router@3.0.0
  - @prosopo/user-access-policy@3.0.0
  - @prosopo/provider@3.0.0
  - @prosopo/common@3.0.0
  - @prosopo/dotenv@3.0.0
  - @prosopo/locale@3.0.0
  - @prosopo/types@3.0.0
  - @prosopo/util@3.0.0
  - @prosopo/api@3.0.0
  - @prosopo/env@3.0.0
  - @prosopo/config@3.0.0
  - @prosopo/keyring@2.8.3

## 2.8.0
### Minor Changes

- aee3efe: Add healthz endpoint

### Patch Changes

- Updated dependencies [aee3efe]
  - @prosopo/provider@2.14.0
  - @prosopo/types@2.10.0
  - @prosopo/api@2.7.2
  - @prosopo/env@2.7.3
  - @prosopo/keyring@2.8.2
  - @prosopo/user-access-policy@2.6.8

## 2.7.4
### Patch Changes

- Updated dependencies [d5f2e95]
  - @prosopo/provider@2.13.0

## 2.7.3
### Patch Changes

- 86c22b8: structured logging
- Updated dependencies [86c22b8]
  - @prosopo/api-express-router@2.6.4
  - @prosopo/user-access-policy@2.6.7
  - @prosopo/util-crypto@13.5.1
  - @prosopo/provider@2.12.1
  - @prosopo/keyring@2.8.1
  - @prosopo/common@2.7.2
  - @prosopo/dotenv@2.6.4
  - @prosopo/types@2.9.1
  - @prosopo/api@2.7.1
  - @prosopo/env@2.7.2
  - @prosopo/config@2.6.1
  - @prosopo/util@2.6.1

## 2.7.2
### Patch Changes

- Updated dependencies [d6de900]
  - @prosopo/provider@2.12.0
  - @prosopo/api@2.7.0

## 2.7.1
### Patch Changes

- Updated dependencies [30bb383]
  - @prosopo/util-crypto@13.5.0
  - @prosopo/provider@2.11.0
  - @prosopo/keyring@2.8.0
  - @prosopo/types@2.9.0
  - @prosopo/common@2.7.1
  - @prosopo/api@2.6.6
  - @prosopo/env@2.7.1
  - @prosopo/user-access-policy@2.6.6
  - @prosopo/api-express-router@2.6.3
  - @prosopo/dotenv@2.6.3

## 2.7.0
### Minor Changes

- 8f0644a: Taking required functions from polkadot/keyring and polkadot/util-crypto in-house and removing WASM dependencies. Adding @scure JS-based sr25519 function instead.

### Patch Changes

- Updated dependencies [8f0644a]
  - @prosopo/util-crypto@13.4.0
  - @prosopo/provider@2.10.0
  - @prosopo/keyring@2.7.0
  - @prosopo/common@2.7.0
  - @prosopo/types@2.8.0
  - @prosopo/env@2.7.0
  - @prosopo/api-express-router@2.6.2
  - @prosopo/dotenv@2.6.2
  - @prosopo/user-access-policy@2.6.5
  - @prosopo/api@2.6.5

## 2.6.12

### Patch Changes

- @prosopo/provider@2.9.8

## 2.6.11

### Patch Changes

- @prosopo/provider@2.9.7

## 2.6.10

### Patch Changes

- @prosopo/provider@2.9.6

## 2.6.9

### Patch Changes

- @prosopo/provider@2.9.5

## 2.6.8

### Patch Changes

- Updated dependencies [04cc7ee]
  - @prosopo/common@2.6.1
  - @prosopo/api-express-router@2.6.1
  - @prosopo/dotenv@2.6.1
  - @prosopo/env@2.6.5
  - @prosopo/keyring@2.6.4
  - @prosopo/provider@2.9.4
  - @prosopo/types@2.7.1
  - @prosopo/user-access-policy@2.6.4
  - @prosopo/api@2.6.4

## 2.6.7

### Patch Changes

- @prosopo/provider@2.9.3

## 2.6.6

### Patch Changes

- @prosopo/provider@2.9.2

## 2.6.5

### Patch Changes

- Updated dependencies [5656b0c]
- Updated dependencies [5656b0c]
  - @prosopo/provider@2.9.1

## 2.6.4

### Patch Changes

- Updated dependencies [6e1aef6]
  - @prosopo/provider@2.9.0
  - @prosopo/types@2.7.0
  - @prosopo/api@2.6.3
  - @prosopo/env@2.6.4
  - @prosopo/keyring@2.6.3
  - @prosopo/user-access-policy@2.6.3

## 2.6.3

### Patch Changes

- Updated dependencies [cf59998]
  - @prosopo/provider@2.8.0
  - @prosopo/env@2.6.3

## 2.6.2

### Patch Changes

- Updated dependencies [6ff193a]
  - @prosopo/types@2.6.2
  - @prosopo/provider@2.7.1
  - @prosopo/api@2.6.2
  - @prosopo/env@2.6.2
  - @prosopo/keyring@2.6.2
  - @prosopo/user-access-policy@2.6.2

## 2.6.1

### Patch Changes

- 52feffc: Adjustable difficulty img captcha
- Updated dependencies [52feffc]
- Updated dependencies [39a9826]
  - @prosopo/provider@2.7.0
  - @prosopo/types@2.6.1
  - @prosopo/env@2.6.1
  - @prosopo/api@2.6.1
  - @prosopo/keyring@2.6.1
  - @prosopo/user-access-policy@2.6.1

## 2.6.0

### Minor Changes

- a0bfc8a: bump all pkg versions since independent versioning applied

### Patch Changes

- Updated dependencies [a0bfc8a]
  - @prosopo/config@2.6.0
  - @prosopo/api@2.6.0
  - @prosopo/api-express-router@2.6.0
  - @prosopo/common@2.6.0
  - @prosopo/dotenv@2.6.0
  - @prosopo/env@2.6.0
  - @prosopo/keyring@2.6.0
  - @prosopo/locale@2.6.0
  - @prosopo/provider@2.6.0
  - @prosopo/types@2.6.0
  - @prosopo/user-access-policy@2.6.0
  - @prosopo/util@2.6.0
