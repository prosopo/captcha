# @prosopo/types-database

## 5.26.8
### Patch Changes

- 7b8e109: When the widget cannot start its bot detector, it now says why. The frictionless request that goes out with an empty token carries the step that failed (the bundle request, a response with no bundle, or the page refusing to run the bundle), the error message, and any Content-Security-Policy directive the page reported blocking it. The provider stores this on the session.
  
  Before this, a site whose page stopped the detector loading looked the same as a client that skipped it on purpose. Its visitors got an image captcha on every visit with no behaviour data, and the only trace of the cause was in each visitor's browser console.
- 070a7ed: The WebRTC check now keeps the addresses the STUN probe saw, on every outcome, in a new `seenIps` field on the session. Before, it saved an address only when it differed from the HTTP request's address, so a match, or a STUN request of the other IP family, left no record of where the traffic came from.
- Updated dependencies [7b8e109]
- Updated dependencies [355efd3]
- Updated dependencies [070a7ed]
  - @prosopo/types@5.42.5
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.26
  - @prosopo/locale@3.14.9
  - @prosopo/logger@2.1.17

## 5.26.7
### Patch Changes

- 37ff30a: Serve every image captcha under ids made for that one challenge.
  
  The captcha ids, content ids and image hashes a browser receives are now fresh random values each time, and the dataset id it receives is too. The provider keeps the link back to the real ids with the pending challenge and maps a submitted answer back before grading it. Answers are still stored under the real ids, so labelling and reporting are unchanged. An id that was not served in that challenge is refused and uses the challenge up.
  
  Sealed image URLs can also carry a small image-processing instruction (a slight crop, brightness and contrast change, and re-encode), picked from a fixed number of variants per image so the CDN still caches them. It is off by default; `PROSOPO_ASSET_SEAL_VARIANTS` turns it on once the matching edge script is deployed. URLs sealed in the old format keep opening.
- Updated dependencies [8656ae9]
- Updated dependencies [37ff30a]
  - @prosopo/types@5.42.4
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.25

## 5.26.6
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
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.24

## 5.26.5
### Patch Changes

- 0d40796: Store which site redeemed an authenticated session (`serverCheckedSiteKey`), and any other sites that tried and were refused (`rejectedVerifySiteKeys`), so a redemption can be traced back to the site that made it.
- Updated dependencies [0d40796]
  - @prosopo/types@5.42.2
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.23

## 5.26.4
### Patch Changes

- Updated dependencies [de615ad]
- Updated dependencies [4d89269]
  - @prosopo/types@5.42.1
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.22

## 5.26.3
### Patch Changes

- Updated dependencies [abda5b1]
  - @prosopo/types@5.42.0
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.21

## 5.26.2
### Patch Changes

- Updated dependencies [81c3d08]
  - @prosopo/types@5.41.0
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.20

## 5.26.1
### Patch Changes

- Updated dependencies [7737f83]
  - @prosopo/types@5.40.0
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.19

## 5.26.0
### Minor Changes

- 9aca715: Store a solve's input batch beside its behavioural data.
  
  The behaviour decoder can now return the solve's input as one batch (`InputBatch`: pointer, touch and scroll paths, and discrete events). When it does, the provider stores it as `input` on the PoW, image and interactive captcha records, next to `behavioralDataPacked`, and passes it to the decision machines and post-solve routing. A decoder result without one, or with something that is not a batch, is stored as before.

### Patch Changes

- 262ec41: Central session records no longer store the session token, and the central session schema no longer declares a token index.
- a7b2c42: The spam email domain sync can now run against any store with a small read/write interface (`syncSpamEmailDomains` and `SpamEmailDomainSyncStore`), and the Mongo read and write it uses are exported (`readSpamEmailDomains`, `writeSpamEmailDomainChanges`), as are the default allowlist URLs (`SPAM_EMAIL_DOMAINS_DEFAULT_ALLOWLIST_URLS`).
- Updated dependencies [a7b2c42]
- Updated dependencies [f5d1c3d]
- Updated dependencies [9aca715]
  - @prosopo/types@5.39.0
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.18

## 5.25.0
### Minor Changes

- cd7675f: Decision machines can call WebAssembly modules uploaded through the admin API.
- 555198b: Traffic filter exceptions can match on the `isp` network type.

### Patch Changes

- 0d590bc: `detectionRuleActions` only declares `protectChallengeReferer`; other keys are passed through unchanged.
- Updated dependencies [cd7675f]
- Updated dependencies [dab9014]
- Updated dependencies [0d590bc]
- Updated dependencies [555198b]
- Updated dependencies [7c8754d]
  - @prosopo/types@5.38.0
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.17

## 5.24.0
### Minor Changes

- 4e10911: The hosted widget now picks up the colours, corners, font and light/dark theme a site saved in the portal. It reads them from `sites/<siteKey>/appearance.json` next to the bundle on js.prosopo.io. Sites whose widget is added by a plugin (Mailchimp for WordPress, Contact Form 7 and so on) can now change its look without editing any code.
  
  Code on the page still wins: `data-*` attributes and render options override the saved look field by field. A browser remembers the file for each site, so later page views draw straight away. On a first view the widget keeps its space but stays hidden for up to 150 ms while the file arrives, then shows the default look if it hasn't. A copy of the bundle served by the site itself, or built from npm, never fetches the file.
  
  Site settings gain an optional `appearance` field, validated with the same colour and font checks the widget uses.

### Patch Changes

- 256d73d: Add a `redactedUrlParameters` client setting that empties the named query parameters in the stored referer.
- Updated dependencies [26150e5]
- Updated dependencies [256d73d]
- Updated dependencies [4e10911]
  - @prosopo/types@5.37.0
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.16
  - @prosopo/locale@3.14.8
  - @prosopo/logger@2.1.16

## 5.23.1
### Patch Changes

- 663539c: A request with a verified Web Bot Auth signature now keeps its signer on the session whatever happens to it next, not only when an Allow rule lets it straight through. Before, a signed agent that a site had set to be challenged lost its signer as soon as the rules had been checked, so the checks at verify time could not tell it apart from an unsigned bot.
  
  Verify-time decision machines now receive two new optional inputs: `webBotAuthAgent`, the verified signer, and `matchedRule`, the access rule that routed the session. Both are also read back from the session at verify and carried onto escalated sessions. A machine can now see when a session came from a signed agent that the site asked to challenge rather than block.
- Updated dependencies [fbf5921]
- Updated dependencies [663539c]
  - @prosopo/types@5.36.0
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.15
  - @prosopo/locale@3.14.7
  - @prosopo/logger@2.1.15

## 5.23.0
### Minor Changes

- acdbc58: New per-site `siteverify` setting: what siteverify answers when the provider does not reply in time (`onTimeout`: `approve` or `reject`) and how long it waits (`budgetMs`, 2000–8000). Defaults are unchanged: approve after 5000 ms. A rejected timeout answers `verified: false, timedOut: true, score: 0`. Verify replies now carry the site's policy for siteverify to apply, and the provider's own `/siteverify` uses it.

### Patch Changes

- def6204: Provider scheduled jobs (commitment storage, client list, spam email domains) now take a lease in the node's Mongo before running. Only one container on a node runs each job at a time, a crashed run frees the job after two minutes, and a long run keeps its lease. Replaces `checkIfTaskIsRunning`, which let two containers start the same job together.
- db707a9: Add an `unmanagedWindowNoGpu` detection rule action (off, shadow or challenge; never deny). The client schema in the database now also keeps `fullPathReferer`, which it used to drop on save.
- Updated dependencies [1e3f6c3]
- Updated dependencies [91be3de]
- Updated dependencies [acdbc58]
- Updated dependencies [db707a9]
  - @prosopo/types@5.35.0
  - @prosopo/user-access-policy@3.17.14
  - @prosopo/common@3.3.2
  - @prosopo/locale@3.14.6
  - @prosopo/logger@2.1.14

## 5.22.0
### Minor Changes

- 793fe2a: The spam email domain sync now records which lists carry each domain. A domain no list has carried for 14 days (`SPAM_EMAIL_DOMAINS_EXPIRY_DAYS`) is removed, and domains on the allowlists (`SPAM_EMAIL_DOMAINS_ALLOWLIST_URLS`, plus rows marked `allow`) are never flagged. If a list shrinks by more than half, nothing expires that run. Hand-added domains are left alone. Two new CLI options: `update_spam_email_domains --dryRun` and `spam_email_domain_set --domain <d> --kind block|allow`.

### Patch Changes

- b1c88ca: The Protect challenge-page Referer check is now a per-site detection rule action (`detectionRuleActions.protectChallengeReferer`) instead of a hard 401 for every site. By default it only records the match on the session as a shadow rule; a site can set it to off, challenge (the site's hardest image captcha) or deny. Shadow matches saved when a challenge is issued are kept when verify adds its own.
- efd8f27: Add a per-site `detectionRuleActions` setting that decision machines read at routing and verify time. Rules a site has in shadow mode are saved on the session as `shadowRules`. The stored WebRTC signal now also keeps the network name of the leaked address.
- 1f0cf4f: The deprecated `trafficFilter.abuserScoreThreshold` and `ipValidationRules.abuseScoreThreshold` no longer get a default, so they are no longer filled in on records that don't have them. Neither has been read for decisions since the reputation score replaced them; stored values still parse. The `abuserScoreThreshold` migration command, which only wrote that field, is removed.
- Updated dependencies [b1c88ca]
- Updated dependencies [efd8f27]
- Updated dependencies [1f0cf4f]
- Updated dependencies [45944f7]
- Updated dependencies [5998160]
- Updated dependencies [793fe2a]
  - @prosopo/types@5.34.0
  - @prosopo/user-access-policy@3.17.13
  - @prosopo/common@3.3.2
  - @prosopo/locale@3.14.5
  - @prosopo/logger@2.1.13

## 5.21.0
### Minor Changes

- 8ae0d52: Adds an `alwaysPass` client setting. When it is on, every submit and verify for that site key reports a pass, with no score, reason or escalation. The real result is still recorded, and verify only applies the setting after the site key's signature checks out. Forced passes are logged and counted under the `always_pass` verify metrics source.

### Patch Changes

- Updated dependencies [8ae0d52]
- Updated dependencies [2259e3a]
- Updated dependencies [32fe779]
- Updated dependencies [2d029db]
  - @prosopo/types@5.33.0
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.12

## 5.20.9
### Patch Changes

- Updated dependencies [820cfb4]
  - @prosopo/types@5.32.7
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.11

## 5.20.8
### Patch Changes

- Updated dependencies [869afe9]
  - @prosopo/types@5.32.6
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.10

## 5.20.7
### Patch Changes

- 72a65e0: A site can now set its own `solutionTimeout` and `verifiedTimeout` for each captcha type, under the new `captchaTimeouts` setting (keys `pow`, `image`, `puzzle`, `iconOrder`, `audio`). A type left out keeps the site-wide values, so existing sites behave as before. For image, which has no site-wide window today, the values cap the time allowed by the images themselves and by the `maxVerifiedTime` the site's server sends.
- Updated dependencies [39f7f5d]
- Updated dependencies [72a65e0]
  - @prosopo/types@5.32.5
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.9

## 5.20.6
### Patch Changes

- 84cc501: Client settings can carry a site profile, which decision machines receive at verify.
- Updated dependencies [84cc501]
- Updated dependencies [73f2e14]
  - @prosopo/types@5.32.4
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.8

## 5.20.5
### Patch Changes

- 2fa0548: Client settings can record the widget mode a site renders, and routing receives it with the request's mode.
- 1a51d8b: A correct image, puzzle or audio solve can now be escalated to another captcha type by the routing machine, as PoW and icon order solves already could. The provider runs a second routing pass on the new `postImage`, `postPuzzle` and `postAudio` phases, and the widget hands the user on to the follow-up challenge instead of issuing a token. Audio is judged against the visual type of the session it was served on.
  
  Escalations are capped at two in a row per visit (`escalationDepth` on the session), so a machine cannot bounce a user between two types for as long as they keep solving.
- Updated dependencies [2fa0548]
- Updated dependencies [1a51d8b]
  - @prosopo/types@5.32.3
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.7

## 5.20.4
### Patch Changes

- da603f4: Extend the WebRTC session signal.
- Updated dependencies [da603f4]
  - @prosopo/types@5.32.2
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.6

## 5.20.3
### Patch Changes

- a06ca60: Decision machines can now read the session's WebRTC signal: routing machines as `raw.webrtc`, and verify-time decide rules as `webrtc`. The post-solve routing pass and escalated sessions carry it from the session where it was gathered.
- Updated dependencies [a06ca60]
  - @prosopo/types@5.32.1
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.5

## 5.20.2
### Patch Changes

- 55da81f: Site keys can name their own image dataset, and the provider's default dataset can be pinned with `PROSOPO_DEFAULT_DATASET_ID`.
- Updated dependencies [55da81f]
  - @prosopo/types@5.32.0
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.4

## 5.20.1
### Patch Changes

- adabe50: Store detector data sent with a solution submission and merge it into the session's detector bag on read.
- Updated dependencies [1f29d99]
- Updated dependencies [adabe50]
  - @prosopo/types@5.31.0
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.3

## 5.20.0
### Minor Changes

- b877bd4: Check where a browser's WebRTC traffic comes from. When a provider runs the stun-probe sidecar, it gives the widget a STUN address. The widget gathers WebRTC candidates while detection runs and sends them with the frictionless request. The provider asks stun-probe whether the STUN request really arrived and from which address, and stores the result on the session. A mismatch with the HTTP address means the HTTP traffic went through a proxy that the UDP traffic skipped. Only the outcome and the leaked address's network are stored, never the address. Nothing routes on it yet.

### Patch Changes

- Updated dependencies [a7a60f4]
- Updated dependencies [b877bd4]
  - @prosopo/types@5.30.0
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.2

## 5.19.1
### Patch Changes

- 93620d4: Make the puzzle easier for people to read, and make how many decoys copy the real hole's outline depend on the difficulty level.
  
  A new puzzle setting, `lookalikeDecoys`, sets how many decoys copy the real hole's outline; the rest each have their own shape. At the default and at levels 0 and 1 there are none, so the piece fits only the real hole. From level 2 a few decoys copy it (1-2 at level 2, 2-3 at level 3, 3-5 at level 4), and among those the real hole is the darkest. The value is stored with each puzzle so it replays as it was shown.
  
  Look-alike decoys keep clear of the real hole and of each other, so they no longer pile into a dark patch that looks deeper than the real hole, and no decoy covers the real hole. The default puzzle and levels 0 and 1 use fewer, lighter decoys with softer edges, and decoys at levels 2 and 3 are a little lighter than before.
  
  The decoy cap no longer raises a small decoy count up to its minimum; it only ever lowers it.
  
  Boards vary much more. Six new patterns join the existing ones: wavy stripes, sawtooth stripes, tangent stripes, stripes shaped by a random polynomial drawn for each puzzle, a mosaic of tinted cells, and marble veining. Each board now gets one to three patterns, never two of the same family, and the stripe styles together are picked no more often than any other family, so boards no longer come out mostly ruled. The stripe and dot patterns can be bolder than before.
- Updated dependencies [93620d4]
  - @prosopo/types@5.29.1
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.1

## 5.19.0
### Minor Changes

- c677fb6: Read the new X-TCP-Probe header from chaddy and save the whole record on the Session as `tcpProbe`. This adds IPv6 connections and the packets sent after the first handshake to what we store. The older X-TLS-* signals keep working.

### Patch Changes

- f9540f2: The scheduled client sync no longer brings back site keys from disabled accounts or deleted sites. It used to copy any recently edited site to the provider, so disabling an account or deleting a site shortly after an edit was undone on the next run. The sync now skips those sites and removes their keys from the provider on every run, so a disabled account stays off even if the direct removal call failed. Removing keys that are not stored no longer empties the client record cache.
- 32075aa: `saveCaptchas`, the `getUnstored*` paging methods, `disapproveDappUserCommitment` and `getDecisionMachineArtifact` now take a single object argument instead of several optional positional ones.
- 8e1ce57: The database methods that store and update captcha records (PoW, puzzle, audio, icon order, pending image commitments) now take one named-field object instead of long positional parameter lists. Stored data is unchanged.
- a676f91: Importing `@prosopo/database` no longer prints `[Function: makeDirectory]` to the console at start-up, and the unused `make-dir` dependency is gone.
  
  Two provider database methods that nothing called are removed. `updateCaptcha` overwrote the first captcha it found in the dataset rather than the one passed to it. `flagProcessedDappUserCommitments` set a field the commitment schema does not have, so it never changed anything.
- eb5b4ae: Image captcha requests that point at a record that is not there now get a clean "not verified" instead of a 500 error:
  
  - A server verify naming a commitment id that does not exist answers `verified: false` with `API.USER_NOT_VERIFIED_NO_SOLUTION`.
  - Submitting a solution to an image request that was already answered (a double click or a network retry), or that never existed, answers `verified: false`.
  
  `getPendingImageCommitment` now returns `undefined` when no pending request matches, instead of throwing.
- 2e606df: Puzzle records now store where the piece was dropped (`finalX`, `finalY`) and its distance from the target, so a rejected solve shows how far off it was.
- f7e7ea0: Add puzzle renderer version 2, record the renderer version on each puzzle, and deliver the puzzle piece inside the board image.
- c8f0b16: A puzzle challenge now takes its one submission with an atomic database update, as audio and icon-order challenges already do, so two answers sent at the same time cannot both be graded.
- Updated dependencies [051d218]
- Updated dependencies [391182a]
- Updated dependencies [0b6e928]
- Updated dependencies [88aa878]
- Updated dependencies [768c8f8]
- Updated dependencies [89c3078]
- Updated dependencies [96e1295]
- Updated dependencies [206235c]
- Updated dependencies [5345619]
- Updated dependencies [2e606df]
- Updated dependencies [f7e7ea0]
- Updated dependencies [8c68a26]
- Updated dependencies [c677fb6]
  - @prosopo/user-access-policy@3.17.0
  - @prosopo/types@5.29.0
  - @prosopo/logger@2.1.12
  - @prosopo/common@3.3.2
  - @prosopo/locale@3.14.4

## 5.18.4
### Patch Changes

- 7a4767d: Stop puzzle, icon-order and audio records in the central DB getting stuck at Pending after they were graded. A provider streams the record to the central DB after every write without waiting for the last one to land. If a copy taken before the result was written landed last, it replaced the graded copy. About 2.7% of icon-order submissions on 5–9 Nov ended up like this. The provider's own record and the session were always right, so users and siteverify were not affected. Only the portal and reports read the stale copy.
  
  - The central write now only applies a copy that is at least as new as the stored one.
  - The provider now reads `lastUpdatedTimestamp` back when it streams an update and bumps it on every update. Updates now clear `pendingStage` once they land. Before, every interactive record kept it.
  - The batch sweep now also resends interactive records that are still pending, as it already does for image, PoW and sessions. It only looks at records from the last 48 hours, so it doesn't resend the backlog older releases left flagged.
- Updated dependencies [624db1a]
  - @prosopo/types@5.28.2
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.16.2

## 5.18.3
### Patch Changes

- Updated dependencies [b2e3f27]
  - @prosopo/types@5.28.1
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.16.1

## 5.18.2
### Patch Changes

- Updated dependencies [fc89f02]
  - @prosopo/user-access-policy@3.16.0
  - @prosopo/types@5.28.0
  - @prosopo/locale@3.14.3
  - @prosopo/logger@2.1.11
  - @prosopo/common@3.3.2

## 5.18.1
### Patch Changes

- e1cb7f4: Icon order challenges can now be redrawn exactly, the way puzzle challenges already can.
  
  - The provider saves what it needs to redraw each icon order challenge on its record: the render seed, the frame geometry and the render settings (`render`).
  - `@prosopo/icon-order-assets/browser` is a new entry that rebuilds a challenge from those inputs without `sharp`, so the portal can show the image a visitor was served. It returns the frame and the target strip as SVG plus the grain to lay over the frame. Rasterised the same way, the frame matches the served one byte for byte.
  - `@prosopo/puzzle-assets/browser` also exports `hslToRgb` and the `Prng` type, which the new entry uses.
  
  The seed regenerates the answer too, so like the puzzle seeds it is never sent to a client.
- 6b96e77: Name the captcha-type sets, and serve or verify each type from one table.
  
  `@prosopo/types` now exports three named sets in place of the unions that were
  spelled out by hand across the codebase:
  
  - `ChallengeCaptchaType`: pow, image, puzzle, icon-order and audio. Anything a
    user can be asked to solve.
  - `ConcreteCaptchaType`: the same minus audio. What a session can be minted
    as (moved here from the provider).
  - `InteractiveCaptchaType`: image, puzzle and icon-order. What a PoW solve can
    escalate into.
  
  Each has a constant array, a schema and an `is…` guard.
  `DecisionMachineCaptchaTypeSchema` and `DecisionMachineCaptchaType` stay as
  aliases.
  
  The provider serves a chosen type through one `sendChallenge` table, used by
  the configured-type short-circuit and the access-policy handler. The server
  verifies through one table keyed on `ChallengeCaptchaType`. A new type that is
  missing from either table is a compile error.
  
  Behaviour changes:
  
  - An access rule that pins icon-order now serves icon-order. Before, the
    access-policy handler only knew image, pow and puzzle, so the rule was
    ignored and the request fell through to the decision machine.
  - A blocked session is recorded against the type the request would have been
    served instead of always `image`. Per-type session counts already exclude
    blocked sessions, so traffic figures do not move.
  
  Sessions also store `challengeParams`, the type-specific knobs grouped under
  the type the session was minted as. It is written alongside the existing flat
  fields, which stay the source of truth, so no reader or backfill changes are
  needed.
- Updated dependencies [e1cb7f4]
- Updated dependencies [7caad4c]
- Updated dependencies [6b96e77]
  - @prosopo/types@5.27.0
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.15.19
  - @prosopo/locale@3.14.2
  - @prosopo/logger@2.1.10

## 5.18.0
### Minor Changes

- d9520ea: The traffic filter's `abuser` category, its exceptions, the DNS-path signal and the IP validation rules now use the IP lookup's reputation score.
  
  - The IP lookup carries `reputationScore` and `reputationBand`. An address without a score never meets a threshold.
  - New settings: `trafficFilter.reputationScoreThreshold`, exception `minReputationScore`, and `ipValidationRules.reputationScoreThreshold`.
  - `abuserScoreThreshold`, `minAbuserScore` and `ipValidationRules.abuseScoreThreshold` are deprecated. Stored records still parse, and an exception that has only `minAbuserScore` keeps its current behaviour until it is updated.

### Patch Changes

- a85559d: Records copied to the central captcha store no longer carry the provider's `storedAtTimestamp`. The central store's `storedAtTimestamp` TTL index is now one year; provider stores keep four weeks.
- Updated dependencies [d9520ea]
- Updated dependencies [1ba238e]
  - @prosopo/types@5.26.0
  - @prosopo/user-access-policy@3.15.18
  - @prosopo/common@3.3.2
  - @prosopo/locale@3.14.1
  - @prosopo/logger@2.1.9

## 5.17.0
### Minor Changes

- 007f43c: A puzzle served after a wrong answer is now judged on the device the failed solve showed, and an escalation's solve readings are no longer dropped.
  
  - After a wrong puzzle answer, the widget names the failed challenge in a new `retryOf` field on the next `/frictionless` request. `BotDetectionFunction` and `ProviderApi.getFrictionlessCaptcha` take it as a new trailing argument.
  - The provider carries the failed solve's device readings onto the new session only when its own record of that puzzle shows the same client: same site, user account and exact IP address, identical user agent and TLS fingerprint, and a solve that was submitted and failed. The readings come from that solve's own behavioural payload, and each failed puzzle can be followed once (`claimPuzzleCaptchaRetry`). Anything else is ignored.
  - `createSession` now persists `solveDevice`. It was missing from the session's field list, so a PoW escalation's solve readings never reached the challenge they were meant to size.

### Patch Changes

- ec54f21: The scheduled spam email domain sync now only writes domains that are not already stored. It used to upsert the whole list (about 225k domains) on every run, which rewrote every row and held Mongo write locks for around 8 seconds per batch on every provider at the same time, slowing requests on the hour. It now reads the stored domains with an index-only scan and upserts just the new ones.
  
  `bulkUpdateSpamEmailDomains` on the provider database is replaced by `insertMissingSpamEmailDomains(domains)`, which returns how many domains were added. The task records that count as `domainsAdded` alongside `domainsProcessed`. Domains that drop off the source lists are still kept, as before.
- Updated dependencies [b80b627]
- Updated dependencies [007f43c]
  - @prosopo/types@5.25.0
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.15.17

## 5.16.2
### Patch Changes

- f679760: Store the TLS handshake round trip on each session as `tlsHandshakeRttUs`.
  
  chaddy now sends `X-TLS-Handshake-Rtt-Us`: the time from the server's handshake reply to the client's answer, in microseconds. The provider reads it with the other raw TLS signals, saves it on the session and passes it to decision machines. Until now we only had the TCP round trip (`synackNs` to `ackNs`), which can come from a different machine to the one that does TLS.
  
  The old `chelloToHandshakeUs` is not a handshake time. chaddy takes it when each request arrives, so on a reused connection it is really the connection's age (median about 2 seconds). This change leaves it as it is.
- Updated dependencies [91ef450]
- Updated dependencies [7c58be4]
- Updated dependencies [cdea91f]
- Updated dependencies [f679760]
- Updated dependencies [cf9a1bb]
- Updated dependencies [ec4ed10]
  - @prosopo/types@5.24.0
  - @prosopo/locale@3.14.0
  - @prosopo/logger@2.1.8
  - @prosopo/user-access-policy@3.15.16
  - @prosopo/common@3.3.2

## 5.16.1
### Patch Changes

- bea67d6: Decide whether a visitor is on a phone in one place, from the same inputs, wherever the provider needs to know.
  
  Frictionless routing, post-PoW routing, the decision machines, puzzle sizing on escalation and puzzle issuance each built that verdict themselves, and fed it different evidence. Post-PoW routing judged the device before the solve was decrypted, so the touch readings the solve carried never counted, while the escalation that followed judged it again with them included. They now share `deriveDevice`, which takes the user agent, client hints, IP lookup, packet size, in-app flag and, wherever a solve exists, what that solve said about the input device. Post-PoW routing computes it once and the escalation reuses it. An escalated session keeps the solve's two device readings, so a puzzle issued for it judges the same device.
  
  An iPad that sends a Mac user agent but taps with a finger can now be recognised from its taps after a solve. The weighing itself is unchanged: a touchscreen laptop, or a phone browser asking for the desktop site, still counts as a desktop.
- Updated dependencies [bea67d6]
  - @prosopo/types@5.23.1
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.15.15

## 5.16.0
### Minor Changes

- ae0fc8d: The frictionless response carries a second observation URL, `dns_asset_url`, on the same per-session host as `dns_url`. The widget loads it as an image after sending the existing `dns_url` request.
  
  The DNS sidecar reports the hit like any other. The provider recognises the asset URL's path and records `dnsEvent.assetSeen: true` on the session, leaving the main beacon's `peerIp` and `pathValid` untouched. The sidecar needs no change.
  
  The two beacon requests now go through one function in the widget, instead of the same `fetch` being copied in two places.

### Patch Changes

- Updated dependencies [ae0fc8d]
- Updated dependencies [77fdb57]
  - @prosopo/types@5.23.0
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.15.14

## 5.15.0
### Minor Changes

- 8bf0957: The IP lookup now reads a detector risk for the address (a number from 0 to 1, or nothing when there is no evidence) and keeps it on the lookup result, so it is saved with the session's IP info and written to the frictionless decision log next to the session's own bot score.
  
  Sites get a new setting, `ipDetectorRiskWeight` (0 to 1, default 0). When it is above 0, the frictionless flow adds weight × risk to the bot score, capped at 1, before comparing it with the site's thresholds. It can only change which challenge is served; it never blocks. The amount added is recorded in the session's score components, and the log shows the score before and after. At the default of 0 nothing changes.

### Patch Changes

- Updated dependencies [e6b2206]
- Updated dependencies [8bf0957]
  - @prosopo/user-access-policy@3.15.13
  - @prosopo/types@5.22.0
  - @prosopo/common@3.3.2

## 5.14.0
### Minor Changes

- fb7e3ec: A traffic-filter exception can now be conditioned on whether the IP is on a mobile network (`mobile: true` or `mobile: false`). This lets a site block high-scoring proxies everywhere except on carrier networks, where one shared address carries real phones alongside the rented SIMs that put it on proxy lists.
- 25a151e: Every traffic-filter category (VPN, proxy, Tor, abuser, datacenter, mobile, satellite, crawler) now has the same two name lists. `nameAllowlist` takes a matching network out of that category, for example letting "VPN by Google" past a VPN block. `nameDenylist` keeps a matching network in that category even when it would otherwise be let out. Until now only the datacenter category had these lists. The old top-level `datacenterNameAllowlist` and `datacenterNameDenylist` still work and count as the datacenter category's lists. iCloud Private Relay is let through by every category except Tor unless a site denylists it.

### Patch Changes

- Updated dependencies [b18a733]
- Updated dependencies [fb7e3ec]
- Updated dependencies [25a151e]
  - @prosopo/types@5.21.0
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.15.12

## 5.13.2
### Patch Changes

- Updated dependencies [23ef59a]
- Updated dependencies [b52263f]
  - @prosopo/types@5.20.2
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.15.11
  - @prosopo/locale@3.13.2
  - @prosopo/logger@2.1.7

## 5.13.1
### Patch Changes

- Updated dependencies [f019ec4]
  - @prosopo/types@5.20.1
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.15.10

## 5.13.0
### Minor Changes

- 78107d9: Record the fingerprint summary, and with it the device bucket, for every captcha type rather than only PoW.
  
  The proof of fingerprint was only built by the PoW widget and only read when a PoW solution was submitted, so sessions served a puzzle or an image never had a bucket. About half of puzzle drags could only be given one by finding a PoW the same account had solved.
  
  The widget now sends the proof with the frictionless request, best-effort and capped at a second so it never delays the captcha. The provider verifies and summarises it once, stores the summary on the session, and the PoW, puzzle and image records copy it from there. Escalation sessions inherit it. A proof sent with a PoW solution still replaces the one from the frictionless request.
  
  The summary is only recorded at the frictionless step, not passed to the routing machine there, so existing `deviceBucket` counter rules keep firing where they did before.

### Patch Changes

- 1966fc1: Bump the npm-minor-and-patch group across 1 directory with 15 updates
- 77bd891: The provider accepts an `x-prosopo-integration` request header, which names the platform that embedded the widget (e.g. `mc4wp`). It is saved on the session with the other request headers and added to the provider's request logs as `integration`. The widget does not send it yet; this has to be deployed to providers first, because browsers block a header the provider does not allow.
- Updated dependencies [1966fc1]
- Updated dependencies [c69b636]
- Updated dependencies [78107d9]
- Updated dependencies [d6cc6fe]
- Updated dependencies [77bd891]
- Updated dependencies [76b6edd]
  - @prosopo/common@3.3.2
  - @prosopo/locale@3.13.2
  - @prosopo/logger@2.1.7
  - @prosopo/types@5.20.0
  - @prosopo/user-access-policy@3.15.9

## 5.12.0
### Minor Changes

- 915f30b: Traffic filter categories can now have exceptions. An exception matches visitors by country, by whether their country is inside or outside the account's market, by a minimum abuser score, or any mix of these. It then replaces the category's block or challenge action. When several exceptions match, the harshest wins: a block beats any challenge, and a stricter captcha beats a milder one. So the order of the list does not matter. For example, block proxies, but challenge those from the account's market unless their abuser score is at least 0.5.
  
  The account's market countries now travel to providers inside each site's traffic filter, including when a provider pulls updated sites from the portal database. An exception that depends on the market never matches while the account has no market set.
  
  `@prosopo/captcha-severity` gains `policyHarshness` and `harshestPolicy`. They rank a policy that may block, and the access rules now use them too, with the same ordering as before.

### Patch Changes

- 2086040: Each kind of build now writes to its own folder under dist: dist/esm (vite ESM), dist/cjs (vite CommonJS), dist/types (declarations), dist/tsc (plain tsc), dist/bundle and dist/bundle-webpack (bundles) and dist/native (the Rust addons). Turbo caches each folder separately, so building one variant no longer overwrites or invalidates another. Package exports point at the new folders; anything importing a file from dist by path has to add the variant folder.
  
  The Rust addons are no longer committed. They are built into dist/native, in debug for development and tests and fully optimised when NODE_ENV=production, so building them now needs a Rust toolchain.
  
  Code that found the repo root or its certificates by climbing a fixed number of folders up from its own file now starts from its package's folder instead (new `packageDir` in @prosopo/util/node). The fixed count stopped working once the build output moved one folder deeper.
- Updated dependencies [2086040]
- Updated dependencies [915f30b]
  - @prosopo/common@3.3.1
  - @prosopo/locale@3.13.1
  - @prosopo/logger@2.1.6
  - @prosopo/types@5.19.0
  - @prosopo/user-access-policy@3.15.8

## 5.11.2
### Patch Changes

- Updated dependencies [b460b0b]
- Updated dependencies [159766a]
  - @prosopo/locale@3.13.0
  - @prosopo/types@5.18.0
  - @prosopo/common@3.3.0
  - @prosopo/user-access-policy@3.15.7

## 5.11.1
### Patch Changes

- Updated dependencies [49892fc]
  - @prosopo/locale@3.12.1
  - @prosopo/types@5.17.1
  - @prosopo/common@3.3.0
  - @prosopo/user-access-policy@3.15.6

## 5.11.0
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
  - @prosopo/common@3.3.0
  - @prosopo/locale@3.12.0
  - @prosopo/logger@2.1.5
  - @prosopo/types@5.17.0
  - @prosopo/user-access-policy@3.15.5

## 5.10.6
### Patch Changes

- Updated dependencies [b6e9459]
- Updated dependencies [3c5d196]
  - @prosopo/locale@3.11.1
  - @prosopo/user-access-policy@3.15.4
  - @prosopo/common@3.2.3
  - @prosopo/types@5.16.3
  - @prosopo/logger@2.1.4

## 5.10.5
### Patch Changes

- Updated dependencies [49e9385]
- Updated dependencies [03df637]
  - @prosopo/locale@3.11.0
  - @prosopo/types@5.16.2
  - @prosopo/common@3.2.2
  - @prosopo/user-access-policy@3.15.3

## 5.10.4
### Patch Changes

- Updated dependencies [e841741]
  - @prosopo/locale@3.10.1
  - @prosopo/common@3.2.1
  - @prosopo/types@5.16.1
  - @prosopo/user-access-policy@3.15.2

## 5.10.3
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
  - @prosopo/user-access-policy@3.15.1

## 5.10.2
### Patch Changes

- Updated dependencies [460ca67]
  - @prosopo/user-access-policy@3.15.0

## 5.10.1
### Patch Changes

- 1f36456: Roll up the open Dependabot updates: 25 minor and patch bumps, sharp 0.35.5, pbkdf2 3.1.7, smoldot 3.6.0, and two GitHub Actions bumps.
  
  Babel moves to 8. Its plugins and babel-loader move with it, because Babel 8 refuses to load v7 plugins. The import-attributes syntax plugin is gone: Babel 8 parses `with { type: "json" }` by default. The unused `@rollup/plugin-babel` is removed.
  
  `@polkadot/types` and `@polkadot/types-codec` move to 17.0.2. Without that, `@polkadot/extension-*` 0.64 pulls in a second copy of the types and the widget packages stop typechecking.
- Updated dependencies [1f36456]
- Updated dependencies [0e02b4b]
  - @prosopo/types@5.15.1
  - @prosopo/user-access-policy@3.14.18
  - @prosopo/common@3.1.65
  - @prosopo/locale@3.9.1
  - @prosopo/logger@2.1.4

## 5.10.0
### Minor Changes

- 4570692: Let a user swap the puzzle captcha for an image challenge, on sites where Prosopo has switched it on.
  
  Sites get a new staff-only setting, `widgetFeatureFlags.puzzleImageSwitch`. It is off by default and has no stored default. When it is on and the site allows image challenges, the puzzle response says `imageSwitchAvailable: true`. The puzzle then shows a small grid icon next to its title, with a "Switch to an image challenge" tooltip on hover or keyboard focus. After two wrong answers or refreshes in a row, the icon fills with the primary colour and its tooltip shows without a hover, because a touch screen has no hover. The tooltip goes away once the user starts moving the piece.
  
  Pressing it re-mints the session the same way refresh does, with `switchToImage: true`. The provider only honours that when the request is a refresh of a puzzle session on the same site and the switch is on. The new session is then an image challenge with reason `PUZZLE_USER_SWITCH`. Like the refresh limit, it only ever moves from puzzle to image, so a client that fakes the request can only make its own challenge harder.
  
  Also fixes a wrong puzzle answer restarting the whole widget. The user was sent back to the checkbox instead of getting a new puzzle with "Not quite — try again", and a wasted `/frictionless` request went out. The puzzle now retries in place.

### Patch Changes

- Updated dependencies [4570692]
  - @prosopo/types@5.15.0
  - @prosopo/locale@3.9.0
  - @prosopo/user-access-policy@3.14.17
  - @prosopo/common@3.1.64

## 5.9.0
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
  - @prosopo/locale@3.8.0
  - @prosopo/user-access-policy@3.14.16
  - @prosopo/common@3.1.63

## 5.8.0
### Minor Changes

- 1c13037: Add `captchaTypeFeatureFlags` to site settings, starting with `puzzle`. Setting
  `puzzle: false` stops a site being served the puzzle captcha by any path: its
  configured `captchaType`, `frictionlessTypes`, access policies, the traffic
  filter, routing machines, PoW escalation, and puzzle sessions that already
  exist. A site pinned to puzzle gets an image captcha instead (or PoW if image is
  also off). The field is optional and has no stored default, so sites that never
  set it behave exactly as before. The flag is meant for Prosopo staff, not site
  owners.
- f961dab: Store everything needed to redraw a puzzle, so the portal can show the exact challenge a user was served.
  
  Until now a puzzle record kept the target, the origin and the accuracy required (`tolerance`), and
  nothing else. The things that decide what the puzzle actually looked like — how many decoy shapes were
  scattered on it, how dark they were, how big the piece was, and which background was used — were
  picked per challenge and then thrown away. So you could see that someone failed by 11px and had no way
  to know whether they had been handed an easy puzzle or a nasty one.
  
  Puzzle records now carry a `render` object with all of it: the difficulty ladder level, the piece size,
  the frame geometry, the five render settings, and the two 128-bit seeds that regenerate the imagery.
  Given those, the portal reproduces the background and the piece byte for byte.
  
  To make that possible the renderer had to become reproducible. `renderPuzzle` and `createBackground`
  now take an optional seed and report the one they used, instead of generating one internally and
  discarding it; the background pool hands out each image together with its seed. Default behaviour is
  unchanged — omit the seed and you still get a fresh random one.
  
  The ladder level is new on the session too (`puzzleLevel`), because it was computed when the puzzle
  was escalated and never written down anywhere. It is absent when the ladder did not choose the
  puzzle — a site-configured puzzle or a traffic-filter override has no level.
  
  The record is patched after the imagery is produced rather than written with the rest of the record,
  because the piece size and the seeds only exist once the render has run, and the target has to be
  durable before it is expressed in pixels. If that patch fails it is logged and ignored: losing a
  diagnostic must not cost the user their solve. Records written before this change, and any challenge
  whose render threw, simply have no `render`.
  
  **The seeds are secret.** `puzzle-assets/src/prng.ts` explains why: they regenerate the clean
  background, and a clean background can be diffed against the composite to read the target position
  straight off. They were previously barred from leaving the provider entirely. They may now sit on the
  captcha record, and nowhere else — not in a response, not in a log, not on the session. Anything that
  exposes a puzzle record to a caller has to drop `render.backgroundSeed` and `render.renderSeed`, and
  must not serve them at all while the challenge is still live. The comment in `prng.ts` now says so.
  
  Test coverage. Three guards, each confirmed to fail when the thing it protects is broken:
  `renderReplay.unit.test.ts` re-renders from the stored fields and asserts the bytes match, with one
  case per field asserting that changing *only* that field changes the output — so a record missing a
  field cannot pass; `puzzleRenderer.unit.test.ts` replays through the same entry points the portal would
  use, which catches a background paired with the wrong seed; and `schemas.test.ts` asserts every
  sub-field survives a strict-mode mongoose write, since a field absent from the schema is dropped
  silently and would store nothing at all.
- dcb691b: Add a refresh control to the puzzle captcha.
  
  A user who can't solve the puzzle they were given can now ask for a different one, from a button in the puzzle's header. The replacement comes through a new frictionless session, like a wrong answer already does.
  
  The widget tells the provider which session was refreshed (`refreshOf`). The provider then records `refreshOf`, `refreshCount` and `refreshedAfterMs` on the new session, so refresh behaviour can be scored later. After three refreshes in a row it serves an image challenge instead, with reason `PUZZLE_REFRESH_LIMIT`. It only does this if the site has image enabled. The switch only goes from puzzle to image, so a client that lies about its refreshes can only make its own challenge harder. A client that leaves the field out gets a normal session, the same as reloading the page.
  
  The image widget's reload button now reports itself as a refresh too. That way a user who was moved onto image isn't sent back to the puzzle by their next reload.

### Patch Changes

- dd4c27c: Store the whole-SYN fields the tcp-probe sidecar now reports.
  
  The sidecar's handshake record grew from 80 to 104 bytes and the tail was reordered (prosopo/Protect#1167). chaddy was updated to read both layouts and to forward the new fields as their own headers (prosopo/chaddy#16, #17); this is the provider side of that, so the values have somewhere to land instead of being dropped at the middleware.
  
  Twelve new fields on `Session`, all optional: `tcpOptsKinds`, `tcpOptsPresent`, `tcpOptsCount`, `tcpTsval`, `tcpTsecr`, `tcpFlags`, `tcpDataOffsetResv`, `tcpUrgPtr`, `ipIdent`, `ipTotalLen`, `ipFragFlags`, `ipTos`. They are surfaced on the decision-machine input the same way the existing TCP fields are, so routing and verify rules can read them.
  
  `tcpOptsKinds` is stored decoded — the IANA kind number of each TCP option in wire order, `[2, 4, 8, 1, 3]` on an ordinary Linux SYN. The probe emits it packed into a u64, and a u64 reaches 2^64 while a JS number is exact only to 2^53, so the packed form could not be held without rounding; the rounding would land in the low bytes, which are the option kinds themselves. The array holds the same information and is queryable per position. It also replaces the old `tcpOptsOrder`, which packed 4 bits per option and so could not tell MSS from TCP Fast Open, or Window Scale from MD5, and could not represent MPTCP at all.
  
  `tcpOptsFlags` and `tcpOptsOrder` are kept and still read. A pronode running an older chaddy still sends them, and years of rows hold them, so removing them would both lose the rollout window and break any routing rule already reading them. They go undefined on new sessions once the fleet is rolled.
  
  `tcpTsval` and `tcpTsecr` are written only when the Timestamps option was actually on the SYN. A TSval of 0 is legal and a TSecr of 0 is expected, so neither can use zero to mean absent.
  
  Six places named every one of these fields by hand — the middleware's copy onto the request, the session write, and four task files building the decision-machine bag. They now all go through one list, with a compile-time check that every field of `RawTlsSignals` is on it. That is not tidying: the Session projection comment in `@prosopo/types-database` records a field being missed in exactly this way, after which the rules reading it got `undefined` and silently never fired against real traffic.
  
  Separately, the provider compose no longer defaults the sidecar to `prosopo/tcp-probe:latest`. The probe's reply is a bare fixed-size struct with no version in it, so the image tag is the only statement of which layout a host serves, and publishing `:latest` would change that on every pronode at the next pull with nobody running a deploy. The default is now the `0.1.1` both Protect inventories already pin.
  
  Tests: the new headers all parse; a packed value above 2^53 decodes without losing its low bytes; the kind pairs the old encoding aliased stay distinct; a trailing end-of-option-list terminates the list rather than appearing in it; an all-zero packed value reads as absent rather than as an empty list; malformed and out-of-range values are ignored; the legacy header pair is still read; and a zero is kept rather than dropped, since `ipIdent` 0 and `tcpTsecr` 0 are real readings.
- Updated dependencies [1c13037]
- Updated dependencies [f961dab]
- Updated dependencies [7d57d2a]
- Updated dependencies [dcb691b]
- Updated dependencies [80b7780]
- Updated dependencies [dd4c27c]
  - @prosopo/types@5.13.0
  - @prosopo/locale@3.7.0
  - @prosopo/common@3.1.62
  - @prosopo/user-access-policy@3.14.15
  - @prosopo/logger@2.1.3

## 5.7.3
### Patch Changes

- 06784d0: Translation keys are now a typed union built from the English catalogue, so calling the translator with a key that does not exist fails to compile. Error classes only pass a message to the translator when it is a real catalogue key, and free-text messages are shown as they are.
- Updated dependencies [ede4352]
- Updated dependencies [2145922]
- Updated dependencies [8ed0eb8]
- Updated dependencies [06784d0]
- Updated dependencies [06784d0]
- Updated dependencies [4461043]
- Updated dependencies [92edebd]
- Updated dependencies [54a07f3]
- Updated dependencies [b75e9b7]
- Updated dependencies [6d5b7f5]
  - @prosopo/types@5.12.0
  - @prosopo/locale@3.6.2
  - @prosopo/common@3.1.61
  - @prosopo/user-access-policy@3.14.14
  - @prosopo/logger@2.1.2

## 5.7.2
### Patch Changes

- bcf59f1: Make the traffic-filter tarpit actually reach a visitor. As shipped, `padBytes` could not survive being saved and never fired on the endpoint nearly every site uses, so no response was ever padded.
  
  `TrafficCategoryPolicySchema` in `types-database` never declared `padBytes`, and Mongoose drops undeclared fields on write. The setting round-tripped through zod at both ends — the portal's site save and the provider's client-list push — and was then thrown away by the database at each, so `checkTrafficFilter` only ever read `undefined`. Declared now, bounded to the same 0–5 MiB range zod enforces.
  
  The frictionless endpoint resolved a traffic-filter verdict but never passed its `padBytes` to the response middleware, so only the direct `/pow`, `/image` and `/puzzle` endpoints padded anything. It is now set as soon as the verdict is known, which covers both the challenge the traffic filter dispatches and the one the decision machine issues.
  
  Also stops the padding writer emitting invalid JSON for a body with no fields (it spliced in a trailing comma), and leaves a non-object body unpadded rather than corrupting it.
  
  Tests: the Mongoose round-trip for a challenge and a blocked category plus the cap, `resolvePadBytes` across block/challenge/multiple matches, the request-time verdict carrying the count, the frictionless handler attaching it, and the padding middleware itself — byte count, pad-first ordering, incompressibility, the 5 MiB clamp, and the untouched-by-default path.

## 5.7.1
### Patch Changes

- Updated dependencies [254bc05]
  - @prosopo/types@5.11.1
  - @prosopo/user-access-policy@3.14.13

## 5.7.0
### Minor Changes

- b77c5f4: The image captcha widget now tells the provider whether each tile, and the checkbox, was picked with a mouse or finger or with the keyboard. Keyboard presses have no screen position, so they all arrive as (0, 0). The provider used to see those repeats as a script clicking the same pixel and reject people who solve with the keyboard. It now looks for repeated positions among pointer selections only. It rejects a keyboard selection that claims a position. Requests from older widgets, which send no input method, are checked as strictly as before. The input method is stored on the commitment next to the coordinates.

### Patch Changes

- f650c66: A Web Bot Auth (authenticated) token can now only be verified once, even when several verify requests for it arrive at the same time. Before, the provider checked whether the session was already used and then marked it used in a separate step, so parallel verifies could all return `verified: true`. Marking the session used is now a single conditional database write, and only the request that wins it is verified; the rest get `API.USER_ALREADY_VERIFIED`.
- fa316d6: A captcha token now verifies at most once even when a site's server sends several verify requests for it at the same moment. Before, each request read the record, saw it had not been checked yet, and then marked it checked, so every request that arrived before the first write finished was accepted. Marking a PoW, puzzle or image result as checked is now a single conditional write, and only the request that wins it is verified. The same applies to image captcha submissions: a request hash can now only be spent by one submission, so answers can no longer be tried in parallel against one challenge.
- Updated dependencies [59b7e87]
- Updated dependencies [b5e55a6]
- Updated dependencies [294b480]
- Updated dependencies [0c8678e]
- Updated dependencies [b77c5f4]
- Updated dependencies [dab0338]
  - @prosopo/types@5.11.0
  - @prosopo/common@3.1.60
  - @prosopo/locale@3.6.1
  - @prosopo/user-access-policy@3.14.12
  - @prosopo/logger@2.1.1

## 5.6.5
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
  - @prosopo/user-access-policy@3.14.11

## 5.6.4
### Patch Changes

- Updated dependencies [4c9b84b]
  - @prosopo/types@5.10.1
  - @prosopo/user-access-policy@3.14.10

## 5.6.3
### Patch Changes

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
- Updated dependencies [a9141c3]
- Updated dependencies [a9141c3]
  - @prosopo/locale@3.6.0
  - @prosopo/common@3.1.59
  - @prosopo/types@5.10.0
  - @prosopo/logger@2.1.0
  - @prosopo/user-access-policy@3.14.9

## 5.6.2
### Patch Changes

- Updated dependencies [59c02da]
  - @prosopo/locale@3.5.0
  - @prosopo/common@3.1.58
  - @prosopo/types@5.9.2
  - @prosopo/user-access-policy@3.14.8

## 5.6.1
### Patch Changes

- Updated dependencies [a22069d]
  - @prosopo/user-access-policy@3.14.7
  - @prosopo/types@5.9.1
  - @prosopo/locale@3.4.4
  - @prosopo/common@3.1.57

## 5.6.0
### Minor Changes

- a606f54: Detector signals now travel in a single open field, `d`, instead of one named
  field each.
  
  Previously every signal the detector reported needed adding by hand in about a
  dozen places — the decoder, two type files, the Mongoose schema, the read
  projection, the session write path, the escalation copy, and each machine's
  input — and missing any one of them dropped the signal with no error. Signals
  were in fact being dropped that way: one was persisted but never reached a
  decision machine at all, and three more were lost whenever a user was escalated
  from PoW to another challenge.
  
  Now the provider carries whatever the detector reported without knowing what it
  is, and hands it to decision and routing machines as `input.d`. A rule can read
  a signal that no release of `@prosopo/types` or `@prosopo/provider` has ever
  heard of, so adding one no longer requires a release of either. Values keep
  their types: a boolean arrives as a boolean and a number as a number.
  
  The bag is client-controlled data that gets persisted, so it is sanitised and
  capped on ingress — key names Mongo cannot store are dropped, values that are
  not JSON are dropped, and there are limits on key count, string length, array
  length, nesting depth and total size.
  
  Two things to note when deploying. Sessions written before this change carry
  the old named fields and no `d`, so queries and dashboards that read those
  fields need a `d.` prefix; the sessions collection expires after a day, so the
  overlap is short. And the sparse session index moves to a dotted path inside
  the bag.
- 0f23010: Correlate captcha sessions with Prosopo Protect sessions on sites that run both.
  
  Protect's challenge page already renders the widget with `data-sessionid=<its session id>`, so captchas served from the interstitial can be matched back to the Protect session. A widget the site embeds itself — on its own pages — had no way to know that id, so those sessions could not be matched to anything.
  
  The widget now falls back to reading Protect's session id from the page (`window.prosopo_protect.jti`, or the `prosopo_session` cookie Protect sets on the site's domain) when the site has not supplied a session id of its own. A session id the site does supply always wins, so nothing changes for sites that use the field themselves, and sites without Protect are unaffected. Only the id is read — the session token that shares the cookie never leaves the page.
  
  Two gaps in the existing field are closed alongside it: the widget now sends the session id when it first asks for a captcha rather than only when submitting a solution, and the provider records it on the session at that point. Previously a session that was allowed without a challenge, or abandoned before the user solved one, carried no session id at all. An escalated session now inherits the id from the session it escalated from.

### Patch Changes

- ce2500b: `allowAgents`, `assetOrigin` and `clientUrl` are now declared on the stored
  client settings schema. Mongoose is strict by default, so these three were
  accepted by the API and then dropped on write, leaving the provider to read
  `undefined` for settings that had been registered successfully.
- Updated dependencies [a606f54]
- Updated dependencies [0f23010]
  - @prosopo/types@5.9.0
  - @prosopo/user-access-policy@3.14.6

## 5.5.5
### Patch Changes

- Updated dependencies [be25974]
  - @prosopo/types@5.8.5
  - @prosopo/user-access-policy@3.14.5

## 5.5.4
### Patch Changes

- f4e4a83: chore(deps): roll up the open dependabot bumps (react 19.3, mongoose 9.10, @polkadot/util 14, redis 6, cron-parser 5, react-i18next 17 with i18next 26, @scure/base 2, cypress 16, rollup/babel plugin majors, vitest 4.1.11, angular 20.3.28, js-yaml)
- Updated dependencies [f4e4a83]
- Updated dependencies [c386199]
- Updated dependencies [d710b7f]
- Updated dependencies [d4e9425]
- Updated dependencies [0be8838]
  - @prosopo/common@3.1.56
  - @prosopo/locale@3.4.3
  - @prosopo/types@5.8.4
  - @prosopo/user-access-policy@3.14.4
  - @prosopo/logger@2.0.10

## 5.5.3
### Patch Changes

- 028a158: Add optional field `dz` to detector payload
- 028a158: Add optional session field `dz`.
- Updated dependencies [028a158]
- Updated dependencies [3958046]
- Updated dependencies [864ddde]
- Updated dependencies [028a158]
  - @prosopo/types@5.8.3
  - @prosopo/locale@3.4.2
  - @prosopo/common@3.1.55
  - @prosopo/user-access-policy@3.14.3

## 5.5.2
### Patch Changes

- 477b4e7: Persist cv and sq from detector payload, and refresh the decoder bundle
- e4d6f06: Persist cg and sm opaque payload keys
- Updated dependencies [477b4e7]
- Updated dependencies [e4d6f06]
  - @prosopo/types@5.8.2
  - @prosopo/user-access-policy@3.14.2

## 5.5.1
### Patch Changes

- 32d286d: Persist b from detector payload
- Updated dependencies [0c1f301]
- Updated dependencies [32d286d]
  - @prosopo/types@5.8.1
  - @prosopo/user-access-policy@3.14.1

## 5.5.0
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

- 929d99b: Default `trafficFilter.abuserScoreThreshold` to 0.2.
  
  The mongoose default was `0`. The abuser score runs 0..1 with 0 meaning "clean", so a `0` threshold applies the `abuser` category to every IP carrying any non-zero score, which is the widest the field can be set. A site that had never opened the traffic filter got that by default.
  
  `trafficFilterAbuserScoreThresholdDefault` moves from 0.5 to 0.2 and `@prosopo/types-database` now reads it instead of its own literal, so the zod default, the mongoose default and the provider's runtime fallbacks (`checkTrafficFilter`, `enrichDnsEvent`) all resolve to one number.
  
  `trafficFilter` is optional on `ClientSettingsSchema` and no create-site path sends one, so the mongoose default is what a new site key actually gets — the zod default only applies once a caller supplies a `trafficFilter` object.
  
  Existing sites keep whatever value is stored; only records with no value are affected.
- b2183f9: Fix the client-list poll, which has never carried site settings to a provider.
  
  `getUpdatedClients` read `record.sites.siteKey` off the portal's `accounts` documents, where `sites` is an array. That property does not exist on an array, so every record came back as `{ account: undefined }`. `updateClientRecords` upserts filtered on `account`, so a whole poll's worth of sites matched nothing, inserted, and collapsed into a single `account: null` row that each run overwrote. An `as ClientRecord` cast on the mapping is what kept tsc quiet about it.
  
  Observed on a production node: `GetClientList` completing every 2 minutes with `clientRecords: 1247`, one `account: null` row in `clients`, and 1,610 site keys still holding settings the portal had changed. Direct registration via the admin `SiteKeyRegister` endpoint was the only path actually updating providers.
  
  - `getUpdatedClients` now flattens account → sites and emits one record per site, applying the `updatedAt` cutoff per site rather than relying on the document-level match. The account's `tier` is projected and attached; it was previously projected as `sites.tier`, which does not exist, so `tier` was undefined too.
  - The cast is gone. `getUpdatedClients` returns `IUserDataSlim[]` and `updateClientRecords` accepts it — these are plain objects built from portal documents, never mongoose Documents, and the declared types now say so.
  - `updateClientRecords` drops records with no account and logs the count instead of upserting them, so a future mapping bug cannot silently overwrite one row with every client's settings.
  
  Adds an integration test covering the flattening, the per-site cutoff, and the active-user filter; it fails with `account: undefined` against the old mapping.
- 27f525e: Stop the puzzle difficulty ladder silently replacing a site's own puzzle settings.
  
  An escalated puzzle session samples its render settings from a difficulty band, and a sampled band sets every knob — decoy count, edge darkness, hole darken, piece scale and tolerance. While that is happening the site's configured `puzzle` block and `puzzleTolerance` are not consulted at all. For a site using escalation that is the intent; for a site that deliberately configured an easier puzzle it means the settings it saved never render, which reads as "my settings aren't being saved".
  
  Two changes:
  
  `puzzleMaxDifficulty` is a new client setting — the puzzle counterpart to `imageMaxRounds`. It caps how far automatic escalation may climb the ladder, and `0` pins the site to level 0, the documented "nothing escalated" case where the session is left bare and the site's own settings render every time. It defaults to `MAX_AUTO_ESCALATION_LEVEL`, so sites that never set it keep the behaviour they have.
  
  Separately, the paths that measured nothing about a client — `MISSING_TOKEN`, `MISSING_HEAD_HASH` and `DECRYPTION_FAILED` — no longer feed the ladder. Each sizes its challenge from a fixed constant chosen to be short ("prove you're human quickly", per their own comments), not from any signal the client produced, but those constants sit above the default baseline of `DEFAULT_SOLVED_COUNT` and so scored as an escalation. A site whose CSP blocks the detector bundle sends no token on every request, so every one of its users was permanently escalated. `OLD_TIMESTAMP` deliberately keeps the ladder: its round count comes from `timestampDecayFunction`, which scales with staleness and is a real graduated measurement.
  
  Explicit router and traffic-filter overrides are unaffected in both cases — an operator naming a value still gets it.
- Updated dependencies [929d99b]
- Updated dependencies [934fa5d]
- Updated dependencies [27f525e]
- Updated dependencies [af267c2]
  - @prosopo/types@5.8.0
  - @prosopo/user-access-policy@3.14.0

## 5.4.1
### Patch Changes

- b6918c0: fix: declare the puzzle render settings on the mongoose user-settings schema
  
  `UserSettingsSchema` never declared the `puzzle` block that
  `ClientSettingsSchema` has carried since the puzzle render tunables shipped.
  Mongoose is strict by default, so every site-wide override — decoy count,
  decoy edge/body shading, hole darken, decoy hole darken, piece scale — round
  tripped through zod, reached the database and was silently dropped on write.
  The same omission on `TrafficCategoryPolicySchema` did the same to the
  per-category puzzle overrides a traffic-filter challenge can carry.
  
  Identical failure mode to `frictionlessTypes`, which carries the comment
  explaining it. Bounds mirror the zod field schemas, and the block has no
  default so an unconfigured site stays free of an empty subdocument rather
  than gaining one on every save.
- Updated dependencies [6f57ee9]
- Updated dependencies [6f57ee9]
- Updated dependencies [e22d5fb]
- Updated dependencies [d288371]
  - @prosopo/user-access-policy@3.13.0
  - @prosopo/types@5.7.0
  - @prosopo/common@3.1.54
  - @prosopo/logger@2.0.9

## 5.4.0
### Minor Changes

- 8a670d3: Remove the provider-side context validation path.
  
  The provider read a per-context baseline out of `clientcontextentropies` on the frictionless path and compared a session's head hash against it. The task that wrote that collection was removed from the provider on 2026-08-21, so the read has returned `undefined` ever since and the branch has been dead in every deployment since then. Computing and applying the baseline now happens off-provider.
  
  Removed: `contextAwareValidation.ts`, the decision-machine branch that used it, `getClientContextEntropy` on the provider and its database method, the `clientContextEntropy` table registration, the unused `getRoundsFromSimScore` helper, and the `contextAwareEnabled` parameter threaded into image verification — which logged and then did nothing, its return commented out.
  
  Also removes the per-site `settings.contextAware` block that configured it, along with `ContextAwareSchema`, `IContextAware`, `IContexts`, `ContextConfigSchema`, `contextAwareThresholdDefault` and `expandContexts`, the legacy `default`/`webview` context keys and their helpers, and `FrictionlessReason.CONTEXT_AWARE_VALIDATION_FAILED`. The site-key registration CLI no longer writes a `contextAware` default into new sites.
  
  `ContextType`, `contextTypeFromSession` and `deviceContextTypes` stay — the off-provider work keys on them. `ClientContextEntropyRecord` and its schema stay for the same reason; only the provider's use of them goes.
  
  No behaviour change: every path removed here was already inert.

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
- Updated dependencies [7fd6eb2]
- Updated dependencies [89dd38a]
- Updated dependencies [80f73c1]
- Updated dependencies [8a670d3]
  - @prosopo/user-access-policy@3.12.33
  - @prosopo/common@3.1.53
  - @prosopo/locale@3.4.1
  - @prosopo/logger@2.0.8
  - @prosopo/types@5.6.0

## 5.3.4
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
  - @prosopo/user-access-policy@3.12.32

## 5.3.3
### Patch Changes

- Updated dependencies [458cf17]
  - @prosopo/types@5.5.2
  - @prosopo/user-access-policy@3.12.31

## 5.3.2
### Patch Changes

- 0a88895: Project the session fields callers read, and let routing machines set puzzle overrides.
  
  `getSessionRecordBySessionId` lists its fields explicitly but declared a full `Session` return type. That type lie let callers read fields the projection never selected — they get `undefined`, with no error anywhere. This is the fourth time it has shipped: after the tcp-probe fields (verify-time TCP decide rules received `undefined` and never fired) and `clientMetaData` (#3141), this round found the entropy fingerprints plus the `g`/`i`/`sw`/`md`/`bn`/`fs` flags — which silently disabled the origin-session fallback in `getSessionRecordWithOriginFallback` *and* made it issue a redundant second query on every escalation, since every `needsX` check was trivially true and the origin read back `undefined` too — along with `ruleType` (fed into `DecisionMachineInput` by all three verify paths, so any decide rule gating on the matched access rule was dead), `powDifficulty` and `isProtect`.
  
  Adds the 13 missing fields, then makes it structural: the projection is now `SESSION_PROJECTION` and the return type is derived from it as `ProjectedSession`, so reading an unprojected field is a compile error. The other three projected queries were audited and are correct; `getClientRecord` is safe by construction for the same reason, its return type being `Pick`-narrowed to match.
  
  Separately, `RoutingMachineOutput` gains `puzzleTolerance` and `puzzle`, so a routing machine that inherits a trafficFilter `challenge` policy can reproduce it exactly. `getPuzzleCaptchaChallenge` re-derives its overrides from a live trafficFilter verdict, which a machine-chosen puzzle has no counterpart for, so the values are persisted on the session and layered in there. Both are bounded by the same field validators the portal uses.
  
  Also: `deriveTrafficPolicies` forwards a site's per-category `trafficFilter` policies to routing and decision machines, so a machine can tell "the operator rejects this egress class" from "the operator deliberately accepts it"; `sendCaptcha` now persists the router's `reason`, which previously never reached the session on the route phase and was invisible in the portal; and `runArtifactExport`'s schema generic is corrected from `z.ZodSchema<T>` (which pins Input === Output === T, so any `.default()` in the tree made `T` unify with the input shape) to `z.ZodType<T, z.ZodTypeDef, unknown>`.
- 360b737: Declare the `sessions` `{ siteKey, ipInfo.ip }` index on `SessionRecordSchema`. It already exists in production, created by hand, so other environments run per-IP session lookups as a collection scan.
- Updated dependencies [0a88895]
  - @prosopo/types@5.5.1
  - @prosopo/user-access-policy@3.12.30

## 5.3.1
### Patch Changes

- Updated dependencies [8a9f7e9]
  - @prosopo/user-access-policy@3.12.29

## 5.3.0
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
  - @prosopo/types@5.5.0
  - @prosopo/user-access-policy@3.12.28

## 5.2.0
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
  - @prosopo/common@3.1.52
  - @prosopo/user-access-policy@3.12.27

## 5.1.12
### Patch Changes

- Updated dependencies [b30ad41]
  - @prosopo/types@5.3.0
  - @prosopo/user-access-policy@3.12.26

## 5.1.11
### Patch Changes

- Updated dependencies [68a9b41]
- Updated dependencies [ce5a3d7]
  - @prosopo/locale@3.3.1
  - @prosopo/types@5.2.6
  - @prosopo/user-access-policy@3.12.25
  - @prosopo/common@3.1.51
  - @prosopo/logger@2.0.7

## 5.1.10
### Patch Changes

- dfc1fa6: Two provider-DB latency fixes.
  
  **Pin the pending-stage sweep to its compound partial index.** `getUnstoredDappUserCommitments`, `getUnstoredDappUserPoWCommitments`, and `getUnstoredSessionRecords` now call `.hint("pendingStage_partial")`. Observed post-index-fix on 2026-08-21: mongo's planner sometimes picked plain `IXSCAN {_id:1}` over the compound `{pendingStage:1, _id:1}` for `find({pendingStage:true}).sort({_id:1})`, scanning the whole collection and filtering in memory until the 30s socket timeout killed the connection. Clearing the plan cache re-planned once but didn't prevent recurrence after future catalog changes — the hint makes the choice explicit and permanent.
  
  **Remove local context-entropy computation.** Deletes `sampleContextEntropy` (the `$sample`-then-`$lookup` aggregation), `setClientContextEntropy`, `ClientTaskManager.calculateClientEntropy`, and the `setClientEntropy` scheduler + CLI registration. Was accounting for ~36 minutes of DB time every 6h against `powcaptchas` and `sessions` — the `$lookup` fanned out to 10 000 session reads per invocation to produce 75 sampled sessionIds. Same computation now runs off-provider in the external job-runner across the full record set; the provider keeps `getClientContextEntropy` for the DM's read path (the job-runner writes to the same `clientcontextentropies` collection).

## 5.1.9
### Patch Changes

- 1afe466: Cache compiled decision-machine sandboxes; keyset-paginate the pending-stage sweep.
  
  - `DecisionMachineRunner` now hits `vm.createContext` + `new vm.Script` at most once per source blob (keyed by SHA-256). Exports `invalidateDecisionMachineScriptCache` and `invalidateAllDecisionMachineArtifactCaches`, both called from `updateDecisionMachine` after any artifact upload.
  - `getUnstoredDappUserCommitments` / `getUnstoredDappUserPoWCommitments` / `getUnstoredSessionRecords` switch from `skip(N)` pagination to keyset (`_id > afterId`). Compound partial index `{pendingStage:1, _id:1}` on all four collections so filter + sort ride one index. Fixes the sweep that was scanning 470k–1.2M docs per page under a large pending backlog.

## 5.1.8
### Patch Changes

- Updated dependencies [6411f64]
  - @prosopo/types@5.2.5
  - @prosopo/user-access-policy@3.12.24

## 5.1.7
### Patch Changes

- Updated dependencies [c629c01]
  - @prosopo/types@5.2.4
  - @prosopo/user-access-policy@3.12.23

## 5.1.6
### Patch Changes

- 7faca4d: Add TLS timings into session doc
- c971ef7: fix(provider,types,types-database): drop the `s` field from `Session`,
  `DetectorResult`, and the mongoose `SessionRecordSchema`. The client
  no longer emits it, so the server-side wiring is redundant.
  
  Stop reading position 18 out of the decrypted client payload in
  `getBotScore`. Prune every `s`/`ss`/`sv` local, log field, and
  `createSession` argument in `frictionlessTasks.ts`, the origin-fallback
  merger in `captchaManager.ts`, the frictionless handler, and
  `submitPoWCaptchaSolution.ts`. Two `s`-focused unit tests removed.
  
  Backward-compatible: older clients still send position 18, the new
  server just ignores it. Existing Mongo docs keep their `s` values;
  mongoose stops projecting or writing the field. No migration needed.
- 3c88239: perf(types-database): add `{dappAccount, requestedAtTimestamp}` compound index to `UserCommitmentRecordSchema`
  
  The anomaly-detector top-level pipeline runs the same `{dappAccount: {$in: [...]}, requestedAtTimestamp: {$gte, $lt}}` match plus `{$sort: {requestedAtTimestamp: -1}}` against all three captcha collections. Pow and puzzle already carry the matching compound index; usercommitments only had `{requestedAtTimestamp: -1}` and `{dappAccount: 1}` separately, so mongo range-scanned by timestamp and FETCH-filtered every doc by dappAccount.
  
  Measured on the live detector query for a 1h Pimeyes window: `nReturned: 9149`, `totalDocsExamined: 24930` — 2.7× wasted docs. Scales linearly with window length and inversely with tenant share, so a small-share account on a 24h window would fetch millions of unrelated docs.
  
  Adding the compound brings image detector queries to parity with pow/puzzle. Mongo builds the index in the background so no downtime; on a hot 1M+ doc collection expect the index to be online within minutes to hours depending on size.
- Updated dependencies [7faca4d]
- Updated dependencies [c971ef7]
  - @prosopo/types@5.2.3
  - @prosopo/user-access-policy@3.12.22

## 5.1.5
### Patch Changes

- ae475a5: Add optional `s` field on `Session`.
- Updated dependencies [ae475a5]
  - @prosopo/types@5.2.2
  - @prosopo/user-access-policy@3.12.21

## 5.1.4
### Patch Changes

- Updated dependencies [35f640f]
  - @prosopo/types@5.2.1
  - @prosopo/user-access-policy@3.12.20

## 5.1.3
### Patch Changes

- Updated dependencies [234c737]
  - @prosopo/types@5.2.0
  - @prosopo/user-access-policy@3.12.19

## 5.1.2
### Patch Changes

- Updated dependencies [ee5d250]
  - @prosopo/types@5.1.2
  - @prosopo/user-access-policy@3.12.18

## 5.1.1
### Patch Changes

- cec44bb: Add optional `i` field on `Session`.
- Updated dependencies [cec44bb]
  - @prosopo/types@5.1.1
  - @prosopo/user-access-policy@3.12.17

## 5.1.0
### Minor Changes

- 0def557: feat(traffic-filter): per-category policy with `block` or `challenge` action; challenge overrides captcha type + params at request time.

### Patch Changes

- Updated dependencies [0def557]
  - @prosopo/types@5.1.0
  - @prosopo/user-access-policy@3.12.16

## 5.0.4
### Patch Changes

- 216f8cd: Record the access rule that actually fired on the record it acted on, so the
  audit page can name the exact policy behind a block rather than echoing its
  optional free-text description.
  
  Access rules are ephemeral — client rules carry a TTL and are reaped by
  Mongo's `expiry` index — so an audit row can't answer "which policy blocked
  me?" by joining to the live rules collection: by the time anyone looks, the
  rule is usually gone. `describeMatchedRule` snapshots the matched rule (policy
  type, captcha type, `deferToVerify`, description, rule group, and its scope
  conditions in record form) onto `Session.matchedRule` at enforcement time.
  
  Previously only the request-time block middleware recorded any rule identity,
  and only as a hash, a field-name list and a description. It is now written by
  every access-policy path: the block middleware, the frictionless entry (block,
  auto-ban, forced captcha type, and score-only restrict alike), and the
  verify-time hard-block check in the PoW / image / puzzle flows — which is where
  `deferToVerify` rules land, and where "why was I rejected?" was least obvious.
  
  `checkForHardBlock` now returns the whole `AccessRule` rather than just its
  policy half; the runtime value was always the full rule.
- Updated dependencies [216f8cd]
  - @prosopo/user-access-policy@3.12.15
  - @prosopo/types@5.0.4

## 5.0.3
### Patch Changes

- 063e69d: Add optional `g` field on `Session`.
- Updated dependencies [16dbab0]
- Updated dependencies [9091a78]
- Updated dependencies [063e69d]
  - @prosopo/types@5.0.3
  - @prosopo/user-access-policy@3.12.14
  - @prosopo/locale@3.3.0
  - @prosopo/common@3.1.50
  - @prosopo/logger@2.0.6

## 5.0.2
### Patch Changes

- d6cb841: feat(provider,database,types): session chain — escalations reference origin, DM-input reads walk back for missing fields
  
  Adds `originSessionId` to the Session schema and populates it on escalation sessions in `submitPoWCaptchaSolution.buildEscalation`. Adds `CaptchaManager.getSessionRecordWithOriginFallback` — a session reader that, when the record is an escalation missing an inherently-origin-populated field (`simdReadings`, `dnsEvent`, `entropyMathRandom*`, `entropyCrypto*`, `entropyWallClockOffsetMs`), reads the origin session and fills the gap. Escalation-owned fields (`captchaType`, `sessionId`, `score`, `ipInfo`, `headers`, etc.) are never overridden.
  
  The three `serverVerify*CaptchaSolution` methods now use the walker instead of the raw `getSessionRecordBySessionId`, so decision-machine inputs on escalated puzzle / image sessions see the origin's SIMD readings and DNS event.
  
  Fixes the write-time race between (a) the origin's fire-and-forget SIMD attach via `scheduleMongoSimdReadingsUpdate` on pow-submit, and (b) `buildEscalation`'s immediate Mongo read — which left ~97% of escalation sessions with no `dnsEvent` and ~97% with no `simdReadings`, in turn tripping decide-machine deny rules (SIMD_ABSENT etc.) on legit escalation flows.
  
  Non-escalation sessions and older escalation records without `originSessionId` fall through as a no-op — no behavior change. Extra Mongo read only fires when the escalation is actually missing a fallback-eligible field.
- Updated dependencies [d6cb841]
  - @prosopo/types@5.0.2
  - @prosopo/user-access-policy@3.12.13

## 5.0.1
### Patch Changes

- bcef918: Adds a per-email submission-count rate limit on the verify pipeline. Site operators can now cap how many server-checked captcha submissions any one normalised email (Gmail dot / `+tag` tricks collapsed across providers) may back before further submissions from that address are rejected with `API.SPAM_EMAIL_COUNT_EXCEEDED`.
  
  - New `spamFilter.emailRules.maxEmailSubmissionCount` (int, min 1, optional) on `ClientSettingsSchema`.
  - New `metadata.emailNormalised` field on all three captcha records (image / PoW / puzzle) — written alongside `metadata.email` whenever `storeMetadata` is on. Backed by a partial index (`spamEmailCount_partial`) on each collection.
  - New DB method `countCommitmentsByNormalisedEmail(dappAccount, emailNormalised)` sums the three per-collection counts so limits span captcha types.
  - Puzzle verify gains a `spamFilter` parameter to bring it to parity with img/pow for the count check.
  - English + all 31 non-English locales gain the `API.SPAM_EMAIL_COUNT_EXCEEDED` translation.
  - Fixes silent-drift bug: `UserSettingsSchema.spamFilter.emailRules` was missing `maxEmailSubmissionCount` on the mongoose side, which strict mode would have dropped on `$set`.
- Updated dependencies [9fec7bd]
- Updated dependencies [2aabe73]
- Updated dependencies [bcef918]
  - @prosopo/common@3.1.49
  - @prosopo/types@5.0.1
  - @prosopo/logger@2.0.5
  - @prosopo/locale@3.2.9
  - @prosopo/user-access-policy@3.12.12

## 5.0.0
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

- d107d65: Add unit and type tests for the mongoose schemas, and drop the duplicate single-field indexes on the banned-domain and spam-email-domain collections, which the unique constraint already provides.
- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [6f19cde]
  - @prosopo/types@5.0.0
  - @prosopo/user-access-policy@3.12.11

## 4.11.18
### Patch Changes

  - @prosopo/user-access-policy@3.12.10

## 4.11.17
### Patch Changes

- 103318c: feat(traffic-filter): add `datacenterNameDenylist` alongside the existing allowlist
  
  Operators can now name datacenter / provider / ASN organisations they want
  force-included in the datacenter block, mirroring the shape of
  `datacenterNameAllowlist`. Denylist entries take precedence over the
  `providerType === "isp"` short-circuit and over the allowlist for the same
  name, so operators can opt named providers back into the datacenter rule when
  upstream classifies them as ISP.
  
  Same case-insensitive / whitespace-trimmed matching, same three name sources
  (`datacenterName`, `providerName`, `asnOrganization`), same
  `MAX_DATACENTER_ALLOWLIST_ENTRIES` / `MAX_DATACENTER_ALLOWLIST_ENTRY_LENGTH`
  validators. Missing or empty denylist preserves existing behaviour.
  
  Wired through the mongoose `ClientSettings.trafficFilter` schema, the zod
  `TrafficFilterSchema`, `checkTrafficFilter`, and `enrichDnsEvent.countDc` so
  the denylist is honoured on both the primary rule and the DNS-asymmetry
  scoring. Unit tests cover the ISP-bypass override, the allowlist-precedence
  edge case, category-suppression interaction, and the extras path.
- e14fce6: chore(deps): bump vite to 6.4.3 and mongoose to 8.24.1, and adjust types for the mongoose 8.24 Document/ObjectId changes
- Updated dependencies [0e1171c]
- Updated dependencies [103318c]
- Updated dependencies [270a8d8]
- Updated dependencies [e14fce6]
  - @prosopo/locale@3.2.8
  - @prosopo/types@4.10.0
  - @prosopo/common@3.1.48
  - @prosopo/user-access-policy@3.12.9
  - @prosopo/logger@2.0.4

## 4.11.16
### Patch Changes

- Updated dependencies [c61dfb5]
  - @prosopo/user-access-policy@3.12.8

## 4.11.15
### Patch Changes

- a0cb39e: fix(traffic-filter): default skipExtrasOnValidDnsPath to true
- Updated dependencies [a0cb39e]
  - @prosopo/types@4.9.12
  - @prosopo/user-access-policy@3.12.7

## 4.11.14
### Patch Changes

- Updated dependencies [b9ca0e7]
- Updated dependencies [fde6896]
  - @prosopo/types@4.9.11
  - @prosopo/user-access-policy@3.12.6
  - @prosopo/common@3.1.47

## 4.11.13
### Patch Changes

- Updated dependencies [0a4f902]
  - @prosopo/types@4.9.10
  - @prosopo/user-access-policy@3.12.5

## 4.11.12
### Patch Changes

- 2bba03a: feat(database): stream puzzle captcha records to the central captchastorage DB in real-time
  
  Puzzle records were being written to each provider node's local mongo but never reached the central `captchastorage` DB on mongo1 — `CentralDbStreamer` only exposed `streamPow*` and `streamImage*` methods, and `provider.ts`'s `storePuzzleCaptchaRecord` / `updatePuzzleCaptchaRecordResult` / `updatePuzzleCaptchaRecord` had no streamer calls at all. As a result 35 puzzle records were successfully written to per-pronode mongos over 7d but zero landed in the central store, so portal aggregations and the audit search return no puzzle data regardless of live activity.
  
  Adds `streamPuzzleRecord` / `streamPuzzleUpdate` on `CentralDbStreamer` mirroring the PoW pattern (fire-and-forget, `challenge` upsert key, `pendingStage` guard callback so concurrent updates aren't dropped). Wires those calls into every puzzle write/update site in `provider.ts`. Adds `puzzlecaptcha` to `CaptchaDatabase`'s tables and extends `saveCaptchas`/`getCaptchas` with a puzzle branch for parity with the existing pow/image bulk-write paths. Adds `StoredPuzzleCaptchaRecordSchema` in `@prosopo/types-database` and threads `PuzzleCaptchaRecord` through the `ICaptchaDatabase` interface.
  
  Existing puzzle records on pronode local mongos are not backfilled — this change is forward-only.
- Updated dependencies [b500d56]
  - @prosopo/locale@3.2.7
  - @prosopo/common@3.1.46
  - @prosopo/types@4.9.9
  - @prosopo/user-access-policy@3.12.4

## 4.11.11
### Patch Changes

- Updated dependencies [6abff15]
- Updated dependencies [b07b448]
  - @prosopo/logger@2.0.3
  - @prosopo/user-access-policy@3.12.3
  - @prosopo/common@3.1.45

## 4.11.10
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
  - @prosopo/user-access-policy@3.12.2
  - @prosopo/common@3.1.44
  - @prosopo/logger@2.0.2

## 4.11.9
### Patch Changes

- 494883f: Add a sparse compound index on `{ isEscalation: 1, createdAt: 1 }` to the Session collection. Sparse so ordinary frictionless sessions (which omit the field) don't add index entries.
- 8bde5df: Persist `isEscalation: true` on Session records minted by the post-PoW routing machine.
  
  The escalation path in `submitPoWCaptchaSolution.buildEscalation` creates a follow-up session (image or puzzle) whenever the router decides the PoW-verified user still needs a stronger challenge. Analytics couldn't previously separate those escalated sessions from cold frictionless sessions since both shared the same shape — every downstream count that wanted to reason about "did we escalate this user?" had to reverse-engineer the origin/escalation link from the redis cache mapping.
  
  The field is optional on the schema and only written when true, so ordinary frictionless sessions stay slim and older records still parse.
- Updated dependencies [8bde5df]
  - @prosopo/types@4.9.7
  - @prosopo/user-access-policy@3.12.1

## 4.11.8
### Patch Changes

- 17bc76e: feat: switch handshake timings from milliseconds to microseconds
  
  Milliseconds bucket fast handshakes (local proxies, same-DC clients) to 0/1 and destroy the distribution shape we need for proxy detection. `time.Now()` on Linux is ~1μs precise via vDSO — μs is the honest resolution ceiling.
  
  Wire changes (must land together with the paired chaddy release):
  
  - Headers consumed by `handshakeTimingMiddleware`: `x-tls-tcp-to-chello-ms` / `x-tls-chello-to-handshake-ms` → `x-tls-tcp-to-chello-us` / `x-tls-chello-to-handshake-us`.
  - Request augmentation, `HandshakeTiming` fields, decision-machine input, `Session` shape (Zod + Mongoose schemas): `tcpToChelloMs` / `chelloToHandshakeMs` → `tcpToChelloUs` / `chelloToHandshakeUs`.
  - New sessions in `captchastorage.sessions` will now write `tcpToChelloUs` / `chelloToHandshakeUs` in μs. Historical `*Ms` fields on existing session records remain as-is (not migrated) — analytics that read both must range-scan by field name.
  
  Rollout: deploy paired chaddy image (emits `-Us` headers) simultaneously; the deploy-order window drops timing signal but no data corruption is possible (mismatched header names simply resolve to `undefined`).
- Updated dependencies [7d7e767]
- Updated dependencies [b3f351b]
- Updated dependencies [17bc76e]
  - @prosopo/user-access-policy@3.12.0
  - @prosopo/types@4.9.6

## 4.11.7
### Patch Changes

- Updated dependencies [6cb3218]
  - @prosopo/types@4.9.5
  - @prosopo/user-access-policy@3.11.3

## 4.11.6
### Patch Changes

- de12b31: feat(provider): capture and persist per-TLS-connection handshake timings
  
  Adds `handshakeTimingMiddleware` that reads two new headers forwarded by the chaddy Caddy plugin and threads the values through to the frictionless session store, so every persisted Session document carries them alongside `ipInfo` / `headers` / the entropy fingerprints.
  
  - `X-TLS-TCP-To-Chello-Ms` — server-observed ms from TCP accept to first ClientHello byte
  - `X-TLS-Chello-To-Handshake-Ms` — server-observed ms from ClientHello to handshake complete
  
  Elevated values indicate the client's ClientHello traversed a proxy chain before reaching Caddy — the CH bytes only reach the terminating TCP stack after every hop, so the deltas inflate with the full client-to-exit RTT rather than just the last-mile RTT.
  
  Middleware wires in immediately after `ja4Middleware` in `startProviderApi`. Both fields are optional throughout (`tcpToChelloMs?: number`, `chelloToHandshakeMs?: number`) on `Session`, `SessionSchema`, and the Mongoose model, so pre-migration documents parse and dev requests that skipped TLS still write cleanly. `express.d.ts` extends `AugmentedRequest` and `Express.Request` with the same two optional fields. No handlers are modified beyond the frictionless captcha challenge path; persisting on the other captcha-type storage paths (image / PoW / puzzle direct) is a follow-up.
  
  Depends on chaddy plugin support for emitting the two headers.
- Updated dependencies [de12b31]
- Updated dependencies [770954b]
  - @prosopo/types@4.9.4
  - @prosopo/user-access-policy@3.11.2

## 4.11.5
### Patch Changes

- Updated dependencies [18d0287]
  - @prosopo/types@4.9.3
  - @prosopo/user-access-policy@3.11.1

## 4.11.4
### Patch Changes

- Updated dependencies [ca78a0c]
  - @prosopo/user-access-policy@3.11.0

## 4.11.3
### Patch Changes

- Updated dependencies [f9e8c94]
- Updated dependencies [7a434e0]
  - @prosopo/locale@3.2.6
  - @prosopo/types@4.9.2
  - @prosopo/common@3.1.43
  - @prosopo/user-access-policy@3.10.11

## 4.11.2
### Patch Changes

- 970bca2: feat(provider): record the page URL a frictionless session originated from and require it
  
  The frictionless client now reports the page it was rendered on (built from `window.location.origin + pathname`) in the challenge request, and the provider stores it on the session as `currentUrl`. The value is reduced to scheme + host + path on both the client and the provider (`sanitisePageUrl`): the query string, fragment and any embedded `user:pass@` credentials are stripped so URL-borne secrets (tokens, reset codes, session ids) are never persisted. A session whose request carries no usable page URL is treated as a bot signal and forced down the image-captcha path (`FrictionlessReason.MISSING_CURRENT_URL`).
- Updated dependencies [8986976]
- Updated dependencies [970bca2]
  - @prosopo/types@4.9.1
  - @prosopo/common@3.1.42
  - @prosopo/user-access-policy@3.10.10
  - @prosopo/logger@2.0.1

## 4.11.1
### Patch Changes

- Updated dependencies [dfb0c53]
- Updated dependencies [7ebb78f]
- Updated dependencies [7daea2e]
- Updated dependencies [948d36b]
- Updated dependencies [41e0e11]
- Updated dependencies [11f1e8c]
- Updated dependencies [3c80664]
- Updated dependencies [b166037]
- Updated dependencies [1111ff2]
  - @prosopo/common@3.1.41
  - @prosopo/logger@2.0.0
  - @prosopo/user-access-policy@3.10.9
  - @prosopo/types@4.9.0

## 4.11.0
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

### Patch Changes

- Updated dependencies [12cd0a6]
- Updated dependencies [12cd0a6]
  - @prosopo/types@4.8.0
  - @prosopo/user-access-policy@3.10.8

## 4.10.7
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
  - @prosopo/user-access-policy@3.10.7

## 4.10.6
### Patch Changes

- 0f3750b: Add optional `entropyMathRandomFingerprint`, `entropyCryptoFingerprint`, `entropyWallClockOffsetMs` and `entropyMathRandomFirst` fields on `Session` (Zod + Mongoose) and the frictionless `decryptPayload` → `setSessionParams` → `createSession` chain. Sparse compound index `{ siteKey, entropyMathRandomFingerprint, createdAt: -1 }` for query support.
- Updated dependencies [89ab6fc]
- Updated dependencies [0f3750b]
  - @prosopo/types@4.7.3
  - @prosopo/user-access-policy@3.10.6

## 4.10.5
### Patch Changes

- 5295c4b: Traffic-filter `datacenterNameAllowlist` now matches `datacenterName`, `providerName`, or `asnOrganization` (was: `datacenterName` only). Lets the allowlist reach IPs where upstream sets `is_datacenter: true` without populating `datacenter.datacenter`.
  
  New opt-in `trafficFilter.skipExtrasOnValidDnsPath` (default `false`): when on and `dnsEvent.pathValid === true`, skip the filter evaluation on the DNS peer and resolver IPs.
- Updated dependencies [e89860e]
- Updated dependencies [edcd450]
- Updated dependencies [5295c4b]
  - @prosopo/user-access-policy@3.10.5
  - @prosopo/types@4.7.2
  - @prosopo/locale@3.2.5
  - @prosopo/logger@1.0.4
  - @prosopo/common@3.1.40

## 4.10.4
### Patch Changes

- Updated dependencies [46fedf4]
  - @prosopo/types@4.7.1
  - @prosopo/user-access-policy@3.10.4

## 4.10.3
### Patch Changes

- 3a46191: feat(traffic-filter): allowlist datacenter operators by name
  
  Apple's iCloud Private Relay exits from datacenter IPs, so sites with
  `blockDatacenter: true` were dropping legitimate Safari traffic. ipapi
  already reports the operator name verbatim in `datacenter.datacenter`
  — expose it on `IPInfoResult.datacenterName` and let `TrafficFilter`
  carry an optional `datacenterNameAllowlist` so operators can opt the
  relay traffic through without disabling the rest of the rule. Match
  is case-/whitespace-insensitive; the allowlist only suppresses the
  datacenter check, so a VPN/Tor/Proxy/Abuser hit on the same IP still
  blocks. New field is wired through Zod (capped 50 × 128 chars) and
  the Mongoose client settings schema so it persists.
- Updated dependencies [3a46191]
- Updated dependencies [dde23e8]
  - @prosopo/types@4.7.0
  - @prosopo/user-access-policy@3.10.3

## 4.10.2
### Patch Changes

- 4626340: perf(provider): cut p95 on /captcha/frictionless and /captcha/image
  
  Replaces the `$match → $sample` random-captcha lookup with an indexed
  range scan over a new `{datasetId, solved, randomKey}` compound index;
  reorders the `sampleContextEntropy` aggregation so `$sample` runs
  before `$lookup`; batches three pairs of independent awaits in the
  frictionless handler via `Promise.all`. Adds an integration test
  asserting via `.explain()` and wall-clock timing that the new paths
  are quantifiably faster. The legacy aggregation remains as a fallback
  in `getRandomCaptcha` so deployment can precede the
  providerBackfillCaptchaRandomKey rollout.
- Updated dependencies [4626340]
- Updated dependencies [6962179]
  - @prosopo/types@4.6.1
  - @prosopo/user-access-policy@3.10.2

## 4.10.1
### Patch Changes

- 44eaebf: Fix `providedIp.lower` being persisted as BSON `Long` instead of `Decimal128` on `usercommitments`, which aborted the central-streaming sweep on a `CastError` and stopped *all* records from being streamed off the affected provider node.
  
  Three changes, each addressing one half of the regression introduced by #2681 ("lifecycle timestamps + submit→verify recency window"):
  
  - **provider.ts** — `updateDappUserCommitment` and `updatePuzzleCaptchaRecord` now branch between pipeline-form (`updateOne(filter, [{ $set: ... }])`) and ordinary `$set`. The pipeline form bypasses Mongoose schema casting, so a `bigint` IP half lands on disk as BSON Int64 (Long) rather than going through the `bigint → string → Decimal128` setter on `CompositeIpAddressRecordSchemaObj`. The pipeline form is only used when an `$ifNull` is genuinely required; the `imgCaptchaTasks` side-update call site only carries `providedIp`/`metadata`, so it now takes the ordinary path and the setter runs.
  - **captcha.ts** — `CaptchaDatabase.saveCaptchas` normalises `ipAddress` / `providedIp` composite-IP halves on each lean doc before the `bulkWrite`. `Model.bulkWrite` skips setters, so a Long-typed `lower` (whose unsigned value exceeds `Number.MAX_SAFE_INTEGER` — every IPv6 lower with bit 63 set) hits the Decimal128 caster raw and the ordered bulkWrite aborts the entire batch. Normalisation converts the Long via `Long.fromBits(low, high, /*unsigned*/ true).toString() → Decimal128`, matching what the original schema setter would have produced.
  - **types-database/provider.ts** — `CompositeIpAddressRecordSchemaObj.lower/upper` setters extracted into a shared `normaliseIpHalf` that also handles BSON `Long`. Defensive cover for the `updateOne`/`save`/`create` paths the streamer uses (those *do* run setters); does not run under `bulkWrite`, which is why the captcha.ts normalisation is also needed.
  
  Long-class checks use duck-typed `_bsontype === "Long"` rather than `instanceof Long` to stay robust against hoisting differences between the top-level `bson` import and the copy the MongoDB driver uses for deserialisation.
  
  Regression test under `packages/database/src/tests/integration/providedIpPipelineCast.integration.test.ts` pins both halves: ordinary `$set` writes Decimal128, `saveCaptchas` drains a Long-poisoned lean doc through to a clean Decimal128 at central, and a negative-control test keeps the underlying Mongoose pipeline-cast behaviour visible so a future regression on either side is unambiguous.
- Updated dependencies [55b1388]
  - @prosopo/types@4.6.0
  - @prosopo/logger@1.0.3
  - @prosopo/user-access-policy@3.10.1
  - @prosopo/common@3.1.39

## 4.10.0
### Minor Changes

- 9b91e85: Log + persist access-policy block decisions. When `blockMiddleware` 401s a request, the inspector now emits a structured `"Access policy block"` log line carrying the matched rule's identity (`ruleHash`, `ruleType`, `ruleDescription`, `policyType`) and the request's user-scope (ja4 / ip / userAgent / userId / countryCode / asn), and writes a synthetic `Session` record with `blocked: true`, `deleted: true`, `reason: ACCESS_POLICY_BLOCK`, and the same rule fields surfaced on three new optional columns (`ruleHash`, `ruleType`, `ruleDescription`). Persistence is fire-and-forget and any Mongo failure is swallowed-and-logged so the 401 response is never delayed. The new fields are gated by `blocked: true` so legit sessions stay untouched, and two sparse indexes (`{siteKey, blocked, createdAt}`, `{ruleHash}`) keep the per-rule and per-client block aggregations the Traffic page will query off the existing sessions collection without bloating the index on normal traffic.
- c80a05b: Split `solutionTimeout` (challenge issuance → user submission) from `verifiedTimeout` (submission → dapp's /verify call) on `UserSettings`. Historically `verifiedTimeout` gated both windows in `verifyRecency` (at /pow|puzzle/solution submit) and in `serverVerifyPowCaptchaSolution` (at /verify), even though its doc comment only described the latter. Adds `solutionTimeout` to `ClientSettingsSchema` (zod) and `UserSettingsSchema` (mongoose) with `DEFAULT_POW_CAPTCHA_SOLUTION_TIMEOUT` (60s) as default. `submitPoWCaptchaSolution` and `submitPuzzleCaptchaSolution` now use `solutionTimeout` for the recency check and fall back to `verifiedTimeout` for pre-existing client records so behaviour is preserved until those records are backfilled. The `/verify` path is unchanged. Operators can now tighten `verifiedTimeout` (e.g. 20s) to invalidate stale solutions at verify time without also shrinking the user's solve budget.

### Patch Changes

- Updated dependencies [9b91e85]
- Updated dependencies [c1c7998]
- Updated dependencies [c80a05b]
  - @prosopo/types@4.5.0
  - @prosopo/user-access-policy@3.10.0

## 4.9.2
### Patch Changes

- Updated dependencies [b520cd9]
  - @prosopo/user-access-policy@3.9.1

## 4.9.1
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
- Updated dependencies [70ef67a]
- Updated dependencies [4da8941]
- Updated dependencies [f69724f]
- Updated dependencies [4226c59]
- Updated dependencies [3973078]
  - @prosopo/user-access-policy@3.9.0
  - @prosopo/types@4.4.1

## 4.9.0
### Minor Changes

- bc3813d: Surface dnsEvent observations across the verify and frictionless flows. Each verify path now enriches the session's dnsEvent IPs once and passes the result to the traffic filter, decision machine, IP validation, and usage counters. Adds `scoreComponents.dnsAsymmetry` (Zod + TS interface + mongoose) computed from resolver / peer ipInfo plus path validity, with the score patched onto the session at DNS event ingest time so it weights subsequent reads. Adds `CounterDimension.peerIp` for rate-limit keys keyed on the dnsEvent peer IP.

### Patch Changes

- 2972def: chore(deps-dev): bump vitest from 3.2.4 to 3.2.6 in /packages/types-database
- Updated dependencies [bc3813d]
- Updated dependencies [4d05e3f]
  - @prosopo/types@4.4.0
  - @prosopo/user-access-policy@3.8.1

## 4.8.2
### Patch Changes

- Updated dependencies [2f459ce]
  - @prosopo/user-access-policy@3.8.0

## 4.8.1
### Patch Changes

- b03dad1: Thread `shadowDomPenalty: boolean` from the catcher's encrypted detection payload through `decryptPayload` and persist it on `Session.scoreComponents` so the flag is queryable in Mongo without inferring it from `baseScore=1 ∧ ¬triggeredDetectors`. Field is optional on the wire (position 6); older catcher bundles omit it and `shadowDomPenalty` stays undefined.
- Updated dependencies [b03dad1]
  - @prosopo/types@4.3.1
  - @prosopo/user-access-policy@3.7.12

## 4.8.0
### Minor Changes

- 2392aaf: Integrate the prosopo/dns sidecar against the procaptcha provider.
  
  - New admin endpoint `POST /v1/prosopo/provider/admin/dns/event` ingests batched DNS observation events from the sidecar (auth: admin sr25519 JWT) and merges resolver / peer IPs onto the matching Session record under a new `Session.dnsEvent` field.
  - Frictionless response carries a per-session `dns_url` when the pronode has `DNS_EVENT_SUBZONE` + `DNS_EVENT_HMAC_SECRET` set. The HMAC path mirrors the sidecar's Rust implementation so both sides agree without shared per-request state.
  - The frictionless bundle fires one no-cors GET to `dns_url` on detection completion (fire-and-forget; failures never affect the captcha flow).
  - `dns_url` is included on the `reuse_session` short-circuit path too, not only the new-session path — otherwise repeat visits from the same user/IP/sitekey combination silently dropped the observation hop.
  - Deploy compose entry for the sidecar plus a Caddy `layer4` SNI-passthrough block so the sidecar terminates TLS itself (no Cloudflare token needed). Caddy image must be rebuilt with the `caddy-l4` plugin.

### Patch Changes

- a1d60db: Add optional internal ML labelling fields (label/labelReason/labelledBy/labelledAt) to captcha records.
- Updated dependencies [a1d60db]
- Updated dependencies [2392aaf]
- Updated dependencies [97cf7bd]
- Updated dependencies [6ca1125]
- Updated dependencies [32a591b]
  - @prosopo/types@4.3.0
  - @prosopo/logger@1.0.2
  - @prosopo/common@3.1.38
  - @prosopo/user-access-policy@3.7.11

## 4.7.8
### Patch Changes

- 6c26669: Add per-site honeypot trap. When enabled, the provider attaches an encoded question (morse or semaphore, base64-wrapped) in the `x-prosopo-meta` response header on frictionless responses. The widget renders the value into an off-screen hidden input with `name="email_confirm"`; bots that auto-fill text inputs populate it and the value rides back on the solution submit as `clientMetaData.hp`, which is persisted on the `StoredCaptcha` record. Falls back to a random phrase from `PROSOPO_HONEYPOT_PHRASE_BANK_PATH` when no custom question is configured.
- Updated dependencies [6c26669]
- Updated dependencies [f7f9ec5]
  - @prosopo/types@4.2.1
  - @prosopo/user-access-policy@3.7.10

## 4.7.7
### Patch Changes

- 0fd81af: Extract the logger into its own `@prosopo/logger` package, out of `@prosopo/common`. Consumers now import logger symbols from `@prosopo/logger`; `@prosopo/common` no longer re-exports them. Unused `@prosopo/common` dependencies pruned where the only usage was the logger.
- Updated dependencies [0fd81af]
  - @prosopo/common@3.1.37
  - @prosopo/logger@1.0.1
  - @prosopo/user-access-policy@3.7.9

## 4.7.6
### Patch Changes

- cdbc5ed: fix(types-database): persist `autoBanScoreThreshold` on client settings
  
  `autoBanScoreThreshold` was added to the zod `ClientSettingsSchema` and the
  frictionless decision machine in #2592, but the Mongoose `UserSettingsSchema`
  was never updated. Mongoose's strict mode silently dropped the field on every
  `$set`, so neither the portal account collection nor the provider
  `ClientRecord` collection ever persisted the value — meaning a system user
  could set the threshold in the portal, the API would accept it, but the
  provider would never actually enforce it.
  
  Adds the field to the Mongoose schema (`Number`, `min: 0`, `required: false`,
  no default) so the property is preserved on write.
- 4d9923e: test(provider): integration test asserting every IUserSettings field round-trips through Mongo
  
  Registers a site key with a fully-populated `IUserSettings` (every field set, including the new `storeMetadata` and the existing nested `contextAware` / `ipValidationRules` / `spamFilter` / `trafficFilter` sub-documents), reads the record back from Mongo via the real Mongoose write/read path, and asserts each top-level and nested field survived. This is the regression test class that would have caught the `autoBanScoreThreshold` Mongoose-strict-mode drop on the original PR.
  
  While adding the test it caught another field that was in zod `ClientSettingsSchema` but missing from the Mongoose `UserSettingsSchema`: `puzzleTolerance`. The fix is bundled here — adds `puzzleTolerance: { type: Number, required: false }` to `UserSettingsSchema` so it actually persists.
- 4d9923e: feat: optional `storeMetadata` site setting persists `/verify` metadata
  
  Adds a per-site-key boolean `storeMetadata` (default `false`) to
  `ClientSettingsSchema` / `UserSettingsSchema`. When enabled, the provider
  writes the dapp-server-forwarded metadata that arrives on the image, PoW
  and puzzle `/verify` endpoints onto the corresponding captcha record under
  a new `metadata` sub-document (`{ email?: string }` today; more fields
  will be added here as the verify payload grows).
  
  `providedIp` stays top-level — existing data and indexes already use it,
  and it predates this setting.
  
  Off by default. Existing spam-email checks still inspect the submitted
  email unconditionally — this setting only gates **storage** of metadata
  so the submitted values can be sampled later to judge whether traffic is
  mostly spam.
- Updated dependencies [20cae63]
- Updated dependencies [4d9923e]
  - @prosopo/types@4.2.0
  - @prosopo/user-access-policy@3.7.8

## 4.7.5
### Patch Changes

- d351362: fix: replace `$or + $expr` unstored-records sweep with a `pendingStage` sentinel
  
  The `StoreCommitmentsExternal` background job fetches "records that still
  need to be shipped to the central DB" via
  `{ $or: [ { storedAtTimestamp: { $exists: false } }, { $expr: { $lt: [$storedAtTimestamp, $lastUpdatedTimestamp] } } ] }`.
  `$expr` is unindexable (per-doc computation) and combined with `$or`
  defeats the planner entirely — production was running this every sweep
  as a `IXSCAN { _id: 1 }` collection scan, examining ~673K powcaptcha
  docs, ~240K usercommitments docs, and ~60K sessions docs per pass. On
  the worst-affected nodes this thrashed the WiredTiger cache (10h of
  cumulative app-thread blocking on disk reads in 43h of uptime) and made
  every other Mongo lookup (including the frictionless session dedup
  queries) slow by eviction — manifesting as traffic-correlated provider
  latency starting 2026-05-26.
  
  Replace the query semantics with a `pendingStage: true` sentinel:
  
  - New optional `pendingStage` field on `StoredCaptcha` and `Session`
    (Zod + TS + Mongoose schemas).
  - New tiny partial index per collection:
    `{ pendingStage: 1 }` with `partialFilterExpression: { pendingStage: true }`.
    Indexes only the rows that need staging — typically a tiny rolling set,
    ~20 KB for a 700K-row collection with 100 pending rows in local tests.
  - Write paths (`storeXxx`, `updateXxx`, `markXxxChecked`, approve /
    disapprove, `checkAndRemoveSession`, `recordSessionSimdReadingsIfAbsent`,
    `storePendingImageCommitment`) set `pendingStage: true` alongside the
    existing `lastUpdatedTimestamp` bump.
  - `markXxxStored` and the per-record streamer mark-stored callbacks
    `$unset: { pendingStage: 1 }` alongside the `storedAtTimestamp` write,
    guarded by `lastUpdatedTimestamp: { $lte: ts }` so an in-flight update
    doesn't get its pending flag cleared by an older stage completion.
  - `markXxxStored` bulk methods accept an `asOfTimestamp` argument; the
    sweep passes the time it fetched the batch so the guard is correct
    across the full ship-then-mark round trip.
  - `getUnstoredXxx` queries become `{ pendingStage: true }` sorted by
    `_id` — uses the new partial index, examines only pending docs.
  
  Local verification on a 700,100-doc test collection: old query ~549 ms
  examining 700,100 docs; new query 0 ms examining 100 docs. Index storage
  ~20 KB.
- Updated dependencies [d351362]
  - @prosopo/types@4.1.4
  - @prosopo/user-access-policy@3.7.7

## 4.7.4
### Patch Changes

- 7e8cbb7: fix(types-database): replace broken partial indexes with regular non-sparse indexes for CHECK_IP_INFO / PARSE_USER_AGENT backfill queries
  
  The original partial-index approach (#2587, then #2589) couldn't work in MongoDB:
  
  - `partialFilterExpression` isn't allowed on `_id` indexes (caught by #2589).
  - More fundamentally, `{ $exists: false }` is rewritten internally as `$not: { $exists: true }`, and `$not` isn't on the partial-filter operator allowlist either. So no key field could rescue the partial-index design.
  
  Replace the six broken partial-index definitions on `PoWCaptchaRecordSchema`, `PuzzleCaptchaRecordSchema`, and `UserCommitmentRecordSchema` with regular non-sparse indexes on the fields themselves (`{ ipInfo: 1 }` and `{ parsedUserAgentInfo: 1 }`). Non-sparse indexes include entries for missing-field documents (stored as null), which the planner can use to satisfy `{ <field>: { $exists: false } }` via `IXSCAN`.
  
  Note: both layers that swallowed the original `createIndex` failures (`CaptchaDatabase.ensureIndexes()` `.catch` warning, and Mongoose `autoIndex`'s un-listened `'index'` event) are still silent — worth a follow-up so the next bad schema change doesn't ship unnoticed.
- Updated dependencies [e2711ae]
- Updated dependencies [5786629]
  - @prosopo/types@4.1.3
  - @prosopo/locale@3.2.4
  - @prosopo/user-access-policy@3.7.6
  - @prosopo/common@3.1.36

## 4.7.3
### Patch Changes

  - @prosopo/types@4.1.2
  - @prosopo/user-access-policy@3.7.5

## 4.7.2
### Patch Changes

- Updated dependencies [53bfd45]
- Updated dependencies [91958da]
  - @prosopo/locale@3.2.3
  - @prosopo/types@4.1.1
  - @prosopo/common@3.1.35
  - @prosopo/user-access-policy@3.7.4

## 4.7.1
### Patch Changes

- Updated dependencies [6a741ce]
  - @prosopo/types@4.1.0
  - @prosopo/user-access-policy@3.7.3

## 4.7.0
### Minor Changes

- d865319: Add puzzle captcha (drag-to-target challenge) as a new captcha type:
  provider endpoints, manager + widget package, types, demo pages, and
  a `puzzleTolerance` site setting.

### Patch Changes

- f9ea09d: Drop flat ipinfo fields (`vpn`, `countryCode`, `tor`, `proxy`, `datacenter`, `abuser`, `geolocation`) from captcha records — persist the full `IPInfoResponse` payload as `ipInfo` instead
  
  The provider's `ipInfoMiddleware` already calls `ipInfoService.lookup()` on every captcha request and attaches the result to `req.ipInfo`. Persisting that whole payload on every captcha record means the portal sees the *exact* response the traffic filter consulted, with no cherry-picked-field translation layer in between. Adding a new flag in the future (e.g. `isMobile`) requires zero schema changes — it's already in the payload.
  
  - `StoredCaptcha` interface: removed `vpn`, `countryCode`, `geolocation`. Keeps `ipInfo?: IPInfoResponse`.
  - `PoWCaptchaStoredSchema` zod validator: same removals, adds `ipInfo` (validated as `any()` since `IPInfoResponse` is a discriminated union narrowed at read time).
  - PoW, Puzzle, UserCommitment mongoose schemas in `@prosopo/types-database`: same removals. UserCommitment now also has `ipInfo` (previously only PoW + Puzzle did). Replaced `{ countryCode: 1 }` index with `{ "ipInfo.countryCode": 1 }` + `{ "ipInfo.isVPN": 1 }`.
  - `IProviderDatabase` interface: `storePowCaptchaRecord` / `storePuzzleCaptchaRecord` / `storePendingImageCommitment` now take `ipInfo?: IPInfoResponse` in place of `countryCode?: string`.
  - Provider call sites (`getPoWCaptchaChallenge.ts`, `getPuzzleCaptchaChallenge.ts`, `getImageCaptchaChallenge.ts`, `submitImageCaptchaSolution.ts`) pass `req.ipInfo` directly. The earlier "prefer session.countryCode, fallback to req's countryCode" branching is gone — record `ipInfo` reflects what was true at challenge-issuance time.
  - Provider read sites (`powTasks.ts`, `puzzleTasks.ts`, `imgCaptchaTasks.ts`) narrow `record.ipInfo?.isValid` then read `.countryCode` for access-policy / decision-machine input — same effective value, derived from the persisted payload.
  - Lean projections in `provider.ts` switched from `countryCode: 1` to `ipInfo: 1`.
  
  Paired with [captcha-private#3339](https://github.com/prosopo/captcha-private/pull/3339), which updates the CHECK_IP_INFO backfill job (now writes the full payload, query becomes `{ ipInfo: { $exists: false } }`), the portal search models / aggregation pipeline (read nested `ipInfo.*`), and the anomaly detectors.
- f9ea09d: Drop flat `countryCode` / `geolocation` fields from Session records — persist the full `IPInfoResponse` payload as `session.ipInfo` instead
  
  Brings sessions in line with captcha records (PoW / Puzzle / UserCommitment), which already store the full payload. The provider's `ipInfoMiddleware` populates `req.ipInfo` at session-creation time; that whole payload now lives on the session, so consumers narrow on `session.ipInfo?.isValid` and read whichever sub-field they need (countryCode, isVPN, isMobile, isTor, ...).
  
  - `Session` interface + `SessionSchema` zod (`@prosopo/types`): replace `countryCode?: string` / `geolocation?: string` with `ipInfo?: IPInfoResponse`.
  - `SessionRecordSchema` mongoose (`@prosopo/types-database`): same.
  - `FrictionlessManager.setSessionParams` / `createSession`: accept `ipInfo` instead of `countryCode`.
  - `getFrictionlessCaptchaChallenge.ts` call sites (10 of them — `sendImageCaptcha`, `sendPowCaptcha`, `registerBlockedSession`, etc.) pass `req.ipInfo` instead of `countryCode`.
  - `CaptchaManager.isValidRequest()` return: drop dead `countryCode: sessionRecord.countryCode` field (no caller was destructuring it after the earlier refactor), surface `ipInfo: sessionRecord.ipInfo` instead for callers that want it.
  - Two new MongoMemory roundtrip tests in `ipInfoPersistence.integration.test.ts` cover Session.ipInfo (valid response + error response). `routingDecisionMachines.integration.test.ts` fixture updated to write the full payload.
  
  `RoutingContext.countryCode` is unchanged — that's a transient runtime struct fed into the routing machine, not a stored record. Callers of `setRoutingContext` already derive `countryCode` from `req.ipInfo.countryCode` at the API boundary.
  
  Paired with [captcha-private#3339](https://github.com/prosopo/captcha-private/pull/3339).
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
- Updated dependencies [72a0483]
  - @prosopo/types@4.0.0
  - @prosopo/locale@3.2.2
  - @prosopo/common@3.1.34
  - @prosopo/user-access-policy@3.7.2

## 4.6.2
### Patch Changes

- 819ed95: Adding invisible mode to session data
- Updated dependencies [819ed95]
  - @prosopo/types@3.16.1
  - @prosopo/user-access-policy@3.7.1

## 4.6.1
### Patch Changes

- Updated dependencies [60ba3b1]
  - @prosopo/user-access-policy@3.7.0

## 4.6.0
### Minor Changes

- 74092d0: Stream data back to central for decisions

## 4.5.3
### Patch Changes

- f6a4402: API endpoint for removing site keys
- Updated dependencies [f6a4402]
- Updated dependencies [99dfb44]
  - @prosopo/types@3.16.0
  - @prosopo/user-access-policy@3.6.24

## 4.5.2
### Patch Changes

- Updated dependencies [3e54c0a]
  - @prosopo/types@3.15.0
  - @prosopo/user-access-policy@3.6.23

## 4.5.1
### Patch Changes

- 946a8ba: Abuser score threshold
- Updated dependencies [946a8ba]
- Updated dependencies [5614814]
- Updated dependencies [b94890c]
  - @prosopo/types@3.14.1
  - @prosopo/locale@3.2.1
  - @prosopo/common@3.1.33
  - @prosopo/user-access-policy@3.6.22

## 4.5.0
### Minor Changes

- 42650db: Add better spam rules and move ipinfo service to local instead of external

### Patch Changes

- fc514dd: ability to block different types of traffic
- Updated dependencies [fc514dd]
- Updated dependencies [42650db]
  - @prosopo/locale@3.2.0
  - @prosopo/types@3.14.0
  - @prosopo/common@3.1.32
  - @prosopo/user-access-policy@3.6.21

## 4.4.14
### Patch Changes

- Updated dependencies [4a9c518]
  - @prosopo/common@3.1.31
  - @prosopo/user-access-policy@3.6.20

## 4.4.13
### Patch Changes

  - @prosopo/types@3.13.3
  - @prosopo/user-access-policy@3.6.19

## 4.4.12
### Patch Changes

  - @prosopo/types@3.13.2
  - @prosopo/user-access-policy@3.6.18

## 4.4.11
### Patch Changes

  - @prosopo/types@3.13.1
  - @prosopo/user-access-policy@3.6.17

## 4.4.10
### Patch Changes

- Updated dependencies [e6d9553]
  - @prosopo/types@3.13.0
  - @prosopo/user-access-policy@3.6.16

## 4.4.9
### Patch Changes

- e1ea65f: Better spam email domain checking
- c316257: Adding sync fo sessions wrt captcha status
- Updated dependencies [d5082a9]
- Updated dependencies [e1ea65f]
- Updated dependencies [c316257]
  - @prosopo/types@3.12.3
  - @prosopo/user-access-policy@3.6.15

## 4.4.8
### Patch Changes

- adb89a6: Disposable email checking
- Updated dependencies [adb89a6]
  - @prosopo/locale@3.1.29
  - @prosopo/types@3.12.2
  - @prosopo/common@3.1.30
  - @prosopo/user-access-policy@3.6.14

## 4.4.7
### Patch Changes

- a90eb54: We know WHAT happens but we don't know WHY happens
- Updated dependencies [c5ee492]
- Updated dependencies [a90eb54]
  - @prosopo/common@3.1.29
  - @prosopo/types@3.12.1
  - @prosopo/user-access-policy@3.6.13

## 4.4.6
### Patch Changes

- Updated dependencies [676c5f2]
- Updated dependencies [feaca02]
  - @prosopo/types@3.12.0
  - @prosopo/user-access-policy@3.6.12

## 4.4.5
### Patch Changes

- 8148587: Clustering
- Updated dependencies [8148587]
  - @prosopo/types@3.11.1
  - @prosopo/user-access-policy@3.6.11

## 4.4.4
### Patch Changes

- 90033e9: Add missing schema field

## 4.4.3
### Patch Changes

- Updated dependencies [7f6ffc5]
  - @prosopo/types@3.11.0
  - @prosopo/user-access-policy@3.6.10

## 4.4.2
### Patch Changes

- 93fa086: Add decision engine endpoints
- Updated dependencies [93fa086]
  - @prosopo/types@3.10.2
  - @prosopo/user-access-policy@3.6.9

## 4.4.1
### Patch Changes

- cde7550: enhance/frictionless-headers-db-field
- Updated dependencies [cde7550]
  - @prosopo/types@3.10.1
  - @prosopo/user-access-policy@3.6.8

## 4.4.0
### Minor Changes

- ad6d622: Separate types from mongoose schemas to avoid bundling mongoose in frontend

### Patch Changes

- fa95c5f: zod types for db records
- Updated dependencies [ad6d622]
  - @prosopo/types@3.10.0
  - @prosopo/user-access-policy@3.6.7

## 4.3.1
### Patch Changes

- Updated dependencies [ff58a70]
  - @prosopo/types@3.9.0
  - @prosopo/user-access-policy@3.6.6

## 4.3.0
### Minor Changes

- 3feeea4: Store geolocation. Remove pending image captcha collection

## 4.2.4
### Patch Changes

- 4c08158: Skip ip validation unit tests
- d2431cd: Allow IP validation rules to be disabled
- Updated dependencies [d2431cd]
  - @prosopo/types@3.8.4
  - @prosopo/user-access-policy@3.6.5

## 4.2.3
### Patch Changes

- 8dad7f3: Implement frictionless blocks

## 4.2.2
### Patch Changes

- Updated dependencies [bd6995b]
  - @prosopo/user-access-policy@3.6.4
  - @prosopo/types@3.8.3

## 4.2.1
### Patch Changes

- 9633e58: Add captcha type to decision machine and run on image verification"
- Updated dependencies [9633e58]
  - @prosopo/types@3.8.2
  - @prosopo/user-access-policy@3.6.3

## 4.2.0
### Minor Changes

- 4299cae: Adding site key to session records

### Patch Changes

- f52a5c1: Adding decision machine to provider for behavior detection
- Updated dependencies [f52a5c1]
  - @prosopo/types@3.8.1
  - @prosopo/user-access-policy@3.6.2

## 4.1.6
### Patch Changes

- Updated dependencies [ed87b6f]
  - @prosopo/user-access-policy@3.6.1

## 4.1.5
### Patch Changes

- 3acc333: Update pow record at verify
- 3acc333: Fix type
- 0a38892: feat/cross-os-testing
- a8faa9a: bump license year
- 7543d17: mouse movements bot stopping
- fe9fe22: adding api returns
- 3acc333: Release 3.3.0
- Updated dependencies [3acc333]
- Updated dependencies [0a38892]
- Updated dependencies [1ee3d80]
- Updated dependencies [a8faa9a]
- Updated dependencies [17854a7]
- Updated dependencies [7543d17]
- Updated dependencies [fe9fe22]
- Updated dependencies [3acc333]
  - @prosopo/types@3.8.0
  - @prosopo/user-access-policy@3.6.0
  - @prosopo/common@3.1.28
  - @prosopo/locale@3.1.28

## 4.1.4
### Patch Changes

- Updated dependencies [378a896]
- Updated dependencies [90fddd8]
  - @prosopo/user-access-policy@3.5.37

## 4.1.3
### Patch Changes

- Updated dependencies [7c475dc]
  - @prosopo/user-access-policy@3.5.36

## 4.1.2
### Patch Changes

- Updated dependencies [141e462]
  - @prosopo/types@3.7.2
  - @prosopo/user-access-policy@3.5.35

## 4.1.1
### Patch Changes

- 345b25b: pow coord
- Updated dependencies [345b25b]
  - @prosopo/types@3.7.1
  - @prosopo/user-access-policy@3.5.34

## 4.1.0
### Minor Changes

- ce70a2b: Add context-aware entropy calculation for WebView and default contexts
  
  - Added ContextType enum to distinguish between WebView and default browser contexts
  - Implemented context-specific entropy calculation and storage
  - Created clientContextEntropy collection with automatic timestamp management
  - Removed legacy clientEntropy table in favor of context-specific approach
  - Added helper functions for context determination and threshold retrieval
  - Included comprehensive unit tests for context validation logic

### Patch Changes

- c2b940f: Properly save context type settings
- Updated dependencies [ce70a2b]
- Updated dependencies [c2b940f]
- Updated dependencies [f6b5094]
- Updated dependencies [e01227b]
  - @prosopo/types@3.7.0
  - @prosopo/locale@3.1.27
  - @prosopo/common@3.1.27
  - @prosopo/user-access-policy@3.5.33

## 4.0.6
### Patch Changes

- 7d5eb3f: bump
- Updated dependencies [7d5eb3f]
  - @prosopo/common@3.1.26
  - @prosopo/locale@3.1.26
  - @prosopo/types@3.6.4
  - @prosopo/user-access-policy@3.5.32

## 4.0.5
### Patch Changes

- 93d92a7: little bump for publish all
- Updated dependencies [93d92a7]
  - @prosopo/common@3.1.25
  - @prosopo/locale@3.1.25
  - @prosopo/types@3.6.3
  - @prosopo/user-access-policy@3.5.31

## 4.0.4
### Patch Changes

- 8ee8434: bump node engines to 24 and npm version to 11
- cfee479: make @prosopo/config a dev dep
- Updated dependencies [8ee8434]
- Updated dependencies [cfee479]
  - @prosopo/user-access-policy@3.5.30
  - @prosopo/common@3.1.24
  - @prosopo/locale@3.1.24
  - @prosopo/types@3.6.2

## 4.0.3
### Patch Changes

- e926831: mega mini bump for all to trigger publish all
- Updated dependencies [e926831]
  - @prosopo/config@3.1.23
  - @prosopo/common@3.1.23
  - @prosopo/locale@3.1.23
  - @prosopo/types@3.6.1
  - @prosopo/user-access-policy@3.5.29

## 4.0.2
### Patch Changes

- 0a9887c: Remove unique from token index

## 4.0.1
### Patch Changes

- 3e5d80a: add reason field

## 4.0.0
### Major Changes

- 8f22479: Update settings schema

### Minor Changes

- bb5f41c: Context awareness

### Patch Changes

- 55a64c6: stop refresh image to pow
- 8ce9205: Change engine requirements
- b6e98b2: Run npm audit
- 55a64c6: Persist sessions for user ip combinations
- Updated dependencies [8ce9205]
- Updated dependencies [15ae7cf]
- Updated dependencies [bb5f41c]
- Updated dependencies [8ce9205]
- Updated dependencies [df79c03]
- Updated dependencies [b6e98b2]
  - @prosopo/user-access-policy@3.5.28
  - @prosopo/types@3.6.0
  - @prosopo/common@3.1.22
  - @prosopo/locale@3.1.22
  - @prosopo/config@3.1.22

## 3.3.13
### Patch Changes

- Updated dependencies [8f1773a]
  - @prosopo/types@3.5.11
  - @prosopo/user-access-policy@3.5.27

## 3.3.12
### Patch Changes

- cb8ab85: head entropy for bot detection
- Updated dependencies [cb8ab85]
  - @prosopo/types@3.5.10
  - @prosopo/user-access-policy@3.5.26

## 3.3.11
### Patch Changes

- 43907e8: Convert timestamp fields from numbers to Date objects throughout codebase
- b4639ec: Merge frictionless tokens into sessions
- 7101036: Force consistent IPs logic
- Updated dependencies [43907e8]
- Updated dependencies [005ce66]
- Updated dependencies [7101036]
  - @prosopo/types@3.5.9
  - @prosopo/user-access-policy@3.5.25

## 3.3.10
### Patch Changes

- b10a65f: Allow saving webview
- 6420187: Save iframe
- Updated dependencies [e5c259d]
  - @prosopo/types@3.5.8
  - @prosopo/user-access-policy@3.5.24

## 3.3.9
### Patch Changes

- 3a027ef: Fix session storer
- 3a027ef: Release cycle
- Updated dependencies [c9d8fdf]
- Updated dependencies [b8185a4]
  - @prosopo/user-access-policy@3.5.23
  - @prosopo/common@3.1.21
  - @prosopo/config@3.1.21
  - @prosopo/locale@3.1.21
  - @prosopo/types@3.5.7

## 3.3.8
### Patch Changes

- Updated dependencies [5d11a81]
  - @prosopo/types@3.5.6
  - @prosopo/user-access-policy@3.5.22

## 3.3.7
### Patch Changes

- 494c5a8: Updated payload
- Updated dependencies [494c5a8]
  - @prosopo/types@3.5.5
  - @prosopo/user-access-policy@3.5.21

## 3.3.6
### Patch Changes

- 08ff50f: IP Validation Schema update
- Updated dependencies [08ff50f]
  - @prosopo/types@3.5.4
  - @prosopo/user-access-policy@3.5.20

## 3.3.5
### Patch Changes

- Updated dependencies [1e3a838]
  - @prosopo/config@3.1.20
  - @prosopo/common@3.1.20
  - @prosopo/locale@3.1.20
  - @prosopo/types@3.5.3
  - @prosopo/user-access-policy@3.5.19

## 3.3.4
### Patch Changes

- 5659b24: Release 3.4.4
- Updated dependencies [f912439]
- Updated dependencies [5659b24]
  - @prosopo/common@3.1.19
  - @prosopo/user-access-policy@3.5.18
  - @prosopo/locale@3.1.19
  - @prosopo/types@3.5.2
  - @prosopo/config@3.1.19

## 3.3.3
### Patch Changes

- 50c4120: Release 3.4.3
- Updated dependencies [52cd544]
- Updated dependencies [b117ba3]
- Updated dependencies [50c4120]
  - @prosopo/types@3.5.1
  - @prosopo/user-access-policy@3.5.17
  - @prosopo/common@3.1.18
  - @prosopo/locale@3.1.18
  - @prosopo/config@3.1.18

## 3.3.2
### Patch Changes

- 618703f: Release 3.4.2
- Updated dependencies [618703f]
- Updated dependencies [e20ad6b]
  - @prosopo/user-access-policy@3.5.16
  - @prosopo/common@3.1.17
  - @prosopo/locale@3.1.17
  - @prosopo/types@3.5.0
  - @prosopo/config@3.1.17

## 3.3.1
### Patch Changes

- b6794f8: Timestamp decay fn
- 11303d9: Release 3.4.0
- bac2d91: Fix mongoose composite ip getting
- 18cb28b: Release 3.4.1
- Updated dependencies [11303d9]
- Updated dependencies [11303d9]
- Updated dependencies [18cb28b]
- Updated dependencies [11303d9]
  - @prosopo/user-access-policy@3.5.15
  - @prosopo/common@3.1.16
  - @prosopo/locale@3.1.16
  - @prosopo/types@3.4.1
  - @prosopo/config@3.1.16

## 3.3.0
### Minor Changes

- 6768f14: Update salt

### Patch Changes

- f3f7aec: Release 3.4.0
- Updated dependencies [f3f7aec]
- Updated dependencies [6768f14]
  - @prosopo/user-access-policy@3.5.14
  - @prosopo/common@3.1.15
  - @prosopo/locale@3.1.15
  - @prosopo/types@3.4.0
  - @prosopo/config@3.1.15

## 3.2.2
### Patch Changes

- Release 3.3.1
- 0824221: Release 3.2.4
- Updated dependencies [97edf3f]
- Updated dependencies
- Updated dependencies [0824221]
  - @prosopo/types@3.3.0
  - @prosopo/user-access-policy@3.5.13
  - @prosopo/common@3.1.14
  - @prosopo/locale@3.1.14
  - @prosopo/config@3.1.14

## 3.2.1
### Patch Changes

- 5137f01: Update pow record at verify
- 0555cd8: Fix type
- 008d112: Release 3.3.0
- Updated dependencies [509be28]
- Updated dependencies [008d112]
  - @prosopo/types@3.2.1
  - @prosopo/user-access-policy@3.5.12
  - @prosopo/common@3.1.13
  - @prosopo/locale@3.1.13
  - @prosopo/config@3.1.13

## 3.2.0
### Minor Changes

- cf48565: Store additional details. Remove duplicate indexes.
- 260de39: Fix indexes so that stuff properly expires

### Patch Changes

- d644c04: Make schema public
- 0824221: Release 3.2.4
- Updated dependencies [cf48565]
- Updated dependencies [0824221]
  - @prosopo/types@3.2.0
  - @prosopo/user-access-policy@3.5.11
  - @prosopo/common@3.1.12
  - @prosopo/locale@3.1.12
  - @prosopo/config@3.1.12

## 3.1.5
### Patch Changes

- 0d1a33e: Adding ipcomparison service with user features
- 1a23649: Release 3.2.3
- Updated dependencies [0d1a33e]
- Updated dependencies [0d1a33e]
- Updated dependencies [1a23649]
  - @prosopo/locale@3.1.11
  - @prosopo/types@3.1.4
  - @prosopo/user-access-policy@3.5.10
  - @prosopo/common@3.1.11
  - @prosopo/config@3.1.11

## 3.1.4
### Patch Changes

- a8a9251: Add index on IP parts
- 657a827: Release 3.2.2
- Updated dependencies [657a827]
  - @prosopo/user-access-policy@3.5.9
  - @prosopo/common@3.1.10
  - @prosopo/locale@3.1.10
  - @prosopo/types@3.1.3
  - @prosopo/config@3.1.10

## 3.1.3
### Patch Changes

- 4440947: fix type-only tsc compilation
- 7bdaca6: Release 3.2.1
- 1249ce0: Be more lenient with random provider selection
- Updated dependencies [4440947]
- Updated dependencies [7bdaca6]
- Updated dependencies [809b984]
- Updated dependencies [1249ce0]
- Updated dependencies [809b984]
  - @prosopo/user-access-policy@3.5.8
  - @prosopo/common@3.1.9
  - @prosopo/locale@3.1.9
  - @prosopo/types@3.1.2
  - @prosopo/config@3.1.9

## 3.1.2
### Patch Changes

- 6fe8570: Release 3.2.0
- Updated dependencies [1f980c4]
- Updated dependencies [6fe8570]
  - @prosopo/types@3.1.1
  - @prosopo/user-access-policy@3.5.7
  - @prosopo/common@3.1.8
  - @prosopo/locale@3.1.8
  - @prosopo/config@3.1.8

## 3.1.1
### Patch Changes

- f304be9: Release 3.1.13
- Updated dependencies [f304be9]
- Updated dependencies [8bdc7f0]
  - @prosopo/user-access-policy@3.5.6
  - @prosopo/common@3.1.7
  - @prosopo/locale@3.1.7
  - @prosopo/types@3.1.0
  - @prosopo/config@3.1.7

## 3.1.0
### Minor Changes

- 9b92339: fix/ipv6-in-captcha-flow

### Patch Changes

- a07db04: Release 3.1.12
- Updated dependencies [9eed772]
- Updated dependencies [a07db04]
  - @prosopo/config@3.1.6
  - @prosopo/user-access-policy@3.5.5
  - @prosopo/common@3.1.6
  - @prosopo/locale@3.1.6
  - @prosopo/types@3.0.10

## 3.0.19
### Patch Changes

- Updated dependencies [553025d]
  - @prosopo/user-access-policy@3.5.4

## 3.0.18
### Patch Changes

- d8e855c: Adding checks for IP consistency throughout the verification process
- 6960643: lint detect missing and unneccessary imports
- Updated dependencies [d8e855c]
- Updated dependencies [6960643]
  - @prosopo/locale@3.1.5
  - @prosopo/user-access-policy@3.5.3
  - @prosopo/common@3.1.5
  - @prosopo/types@3.0.9

## 3.0.17
### Patch Changes

- Updated dependencies [30e7d4d]
  - @prosopo/config@3.1.5
  - @prosopo/common@3.1.4
  - @prosopo/types@3.0.8
  - @prosopo/user-access-policy@3.5.2

## 3.0.16
### Patch Changes

- 1f3a02f: Release 3.1.8
- Updated dependencies [1f3a02f]
  - @prosopo/user-access-policy@3.5.1

## 3.0.15
### Patch Changes

- Updated dependencies [e0628d9]
  - @prosopo/user-access-policy@3.5.0

## 3.0.14
### Patch Changes

- Updated dependencies [44ffda2]
- Updated dependencies [a49b538]
- Updated dependencies [e090e2f]
  - @prosopo/config@3.1.4
  - @prosopo/user-access-policy@3.4.1
  - @prosopo/common@3.1.3
  - @prosopo/types@3.0.7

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
  - @prosopo/common@3.1.2
  - @prosopo/types@3.0.6
  - @prosopo/config@3.1.3
  - @prosopo/user-access-policy@3.4.0

## 3.0.12
### Patch Changes

- eb71691: configure typecheck before bundle for vue packages
- eb71691: make typecheck script always recompile
- Updated dependencies [eb71691]
- Updated dependencies [eb71691]
  - @prosopo/user-access-policy@3.3.2
  - @prosopo/common@3.1.1
  - @prosopo/types@3.0.5
  - @prosopo/config@3.1.2

## 3.0.11
### Patch Changes

- 625fef8: ua parsing

## 3.0.10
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
- Updated dependencies [f29fc7e]
- Updated dependencies [3573f0b]
- Updated dependencies [2d0dd8a]
  - @prosopo/types@3.0.4
  - @prosopo/user-access-policy@3.3.1
  - @prosopo/common@3.1.0
  - @prosopo/config@3.1.1

## 3.0.9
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

- f682f0c: Moving type and fixing i18n config
- Updated dependencies [f682f0c]
  - @prosopo/types@3.0.2
  - @prosopo/common@3.0.2
  - @prosopo/user-access-policy@3.1.2

## 3.0.2
### Patch Changes

  - @prosopo/common@3.0.1
  - @prosopo/types@3.0.1
  - @prosopo/user-access-policy@3.1.1

## 3.0.1
### Patch Changes

- 913f2a6: Make custom expiration times work in redis. Make redis internal only and persist data
- Updated dependencies [913f2a6]
  - @prosopo/user-access-policy@3.1.0

## 3.0.0
### Major Changes

- 64b5bcd: Access Controls

### Patch Changes

- Updated dependencies [64b5bcd]
  - @prosopo/user-access-policy@3.0.0
  - @prosopo/common@3.0.0
  - @prosopo/types@3.0.0

## 2.7.6
### Patch Changes

- Updated dependencies [aee3efe]
  - @prosopo/types@2.10.0
  - @prosopo/user-access-policy@2.6.8

## 2.7.5
### Patch Changes

- 86c22b8: structured logging
- Updated dependencies [86c22b8]
  - @prosopo/user-access-policy@2.6.7
  - @prosopo/common@2.7.2
  - @prosopo/types@2.9.1

## 2.7.4
### Patch Changes

- Updated dependencies [30bb383]
  - @prosopo/types@2.9.0
  - @prosopo/common@2.7.1
  - @prosopo/user-access-policy@2.6.6

## 2.7.3
### Patch Changes

- Updated dependencies [8f0644a]
  - @prosopo/common@2.7.0
  - @prosopo/types@2.8.0
  - @prosopo/user-access-policy@2.6.5

## 2.7.2

### Patch Changes

- Updated dependencies [04cc7ee]
  - @prosopo/common@2.6.1
  - @prosopo/types@2.7.1
  - @prosopo/user-access-policy@2.6.4

## 2.7.1

### Patch Changes

- Updated dependencies [6e1aef6]
  - @prosopo/types@2.7.0
  - @prosopo/user-access-policy@2.6.3

## 2.7.0

### Minor Changes

- cf59998: Update DB schema

## 2.6.2

### Patch Changes

- Updated dependencies [6ff193a]
  - @prosopo/types@2.6.2
  - @prosopo/user-access-policy@2.6.2

## 2.6.1

### Patch Changes

- 52feffc: Adjustable difficulty img captcha
- Updated dependencies [52feffc]
  - @prosopo/types@2.6.1
  - @prosopo/user-access-policy@2.6.1

## 2.6.0

### Minor Changes

- a0bfc8a: bump all pkg versions since independent versioning applied

### Patch Changes

- Updated dependencies [a0bfc8a]
  - @prosopo/common@2.6.0
  - @prosopo/types@2.6.0
  - @prosopo/user-access-policy@2.6.0
