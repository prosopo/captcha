# @prosopo/provider

## 5.41.8
### Patch Changes

- 7b8e109: When the widget cannot start its bot detector, it now says why. The frictionless request that goes out with an empty token carries the step that failed (the bundle request, a response with no bundle, or the page refusing to run the bundle), the error message, and any Content-Security-Policy directive the page reported blocking it. The provider stores this on the session.
  
  Before this, a site whose page stopped the detector loading looked the same as a client that skipped it on purpose. Its visitors got an image captcha on every visit with no behaviour data, and the only trace of the cause was in each visitor's browser console.
- 355efd3: Puzzle board geometry now lives in `@prosopo/util` (`puzzleGeometry`) instead of `@prosopo/types`, which is meant for types only. It gains two helpers so every consumer measures a puzzle drop the same way: `puzzleDistance` (straight-line distance between two points) and `distanceToDrawnTarget` (distance from the dropped piece to the target hole where the widget actually drew it, after the background slid and zoomed during the drag). The board centre is now exported as `PUZZLE_BOARD_CENTRE`.
  
  The widget and the provider import the geometry from `@prosopo/util`, and the provider's puzzle grading uses the new helpers instead of its own copy of the maths. Grading is unchanged. `@prosopo/types` still re-exports the geometry, marked deprecated, so existing imports keep working.
- 070a7ed: The WebRTC check now keeps the addresses the STUN probe saw, on every outcome, in a new `seenIps` field on the session. Before, it saved an address only when it differed from the HTTP request's address, so a match, or a STUN request of the other IP family, left no record of where the traffic came from.
- Updated dependencies [7b8e109]
- Updated dependencies [355efd3]
- Updated dependencies [070a7ed]
  - @prosopo/types@5.42.5
  - @prosopo/types-database@5.26.8
  - @prosopo/api@4.13.7
  - @prosopo/util@3.8.3
  - @prosopo/api-express-router@3.3.47
  - @prosopo/common@3.3.2
  - @prosopo/database@4.8.10
  - @prosopo/datasets@3.2.53
  - @prosopo/env@3.7.24
  - @prosopo/fingerprint@2.8.45
  - @prosopo/ipinfo@0.7.31
  - @prosopo/keyring@2.10.53
  - @prosopo/load-balancer@2.13.9
  - @prosopo/types-env@2.12.32
  - @prosopo/user-access-policy@3.17.26
  - @prosopo/locale@3.14.9
  - @prosopo/logger@2.1.17
  - @prosopo/web-bot-auth@0.1.18
  - @prosopo/api-route@2.6.77
  - @prosopo/redis-client@1.0.54

## 5.41.7
### Patch Changes

- 7e0db72: When a site's traffic filter blocks proxies, an address that is flagged as a proxy and is also on a mobile carrier network is now challenged instead of blocked. Carrier addresses are shared by many users, so a proxy flag on one is not reason enough to block everyone behind it. The challenge keeps the proxy policy's captcha settings. This also applies to the DNS peer and resolver addresses. A proxy challenge policy is unchanged, and an exception that explicitly blocks proxies on mobile networks still blocks.

## 5.41.6
### Patch Changes

- 4b4c6c4: The image CDN edge script now refuses unsealed image paths itself, when `PROSOPO_ASSET_SEAL_CLOSED` is `true`, instead of relying on a CDN edge rule. The CDN began checking edge rules after the script rewrites a sealed URL, so the rule blocked every captcha image. The script also loads the stable 0.13.0 edge SDK instead of the release candidate.
- 8656ae9: A detector session handed out by the provider now only works from the network it was handed to (the same /24 for IPv4, the same /64 for IPv6). Used from anywhere else, the session's detector results are not read and the visitor gets an image challenge, as happens today when a session has expired. Sessions handed out by the previous release are still accepted while it rolls over.
  
  Every detector pool push now also changes which bundle each visitor is given. A push can carry the key for that mapping so every provider agrees; a provider given none makes its own.
- 3a23616: A provider can now serve image challenges from several datasets. `PROSOPO_IMAGE_DATASET_IDS` lists them, comma separated, and each challenge is drawn from one picked at random. A listed dataset this provider has not loaded is left out. With nothing listed, the provider serves its default dataset as before. A dataset named by the site key or the request still wins.
  
  A provider can also add ungraded rounds to an image challenge. `PROSOPO_IMAGE_UNSOLVED_COUNT` sets how many, and `PROSOPO_UNLABELLED_DATASET_ID` names the dataset of unsolved captchas they come from. They are added on top of the site's graded rounds. Only the graded rounds decide pass or fail, and the user's answers to every round are stored as before. Before this, a challenge with an unsolved round could not be submitted, because the provider looked for a solution to it. If no unsolved captchas are available, the challenge is now served with its graded rounds only, instead of failing.
  
  `provider_set_data_set` now loads a dataset whose captchas are all unsolved, so the unlabelled dataset can be loaded like any other. A dataset with some solved captchas still needs as many as the provider is configured to serve.
- 37ff30a: Serve every image captcha under ids made for that one challenge.
  
  The captcha ids, content ids and image hashes a browser receives are now fresh random values each time, and the dataset id it receives is too. The provider keeps the link back to the real ids with the pending challenge and maps a submitted answer back before grading it. Answers are still stored under the real ids, so labelling and reporting are unchanged. An id that was not served in that challenge is refused and uses the challenge up.
  
  Sealed image URLs can also carry a small image-processing instruction (a slight crop, brightness and contrast change, and re-encode), picked from a fixed number of variants per image so the CDN still caches them. It is off by default; `PROSOPO_ASSET_SEAL_VARIANTS` turns it on once the matching edge script is deployed. URLs sealed in the old format keep opening.
- 72cc13f: The standalone spam email check (`/client/spam/email`) now requires the site's secret key. A request without one is refused with a 400, the same as a request with the wrong secret.
- Updated dependencies [8656ae9]
- Updated dependencies [3a23616]
- Updated dependencies [37ff30a]
  - @prosopo/database@4.8.9
  - @prosopo/types@5.42.4
  - @prosopo/env@3.7.23
  - @prosopo/types-env@2.12.31
  - @prosopo/types-database@5.26.7
  - @prosopo/api@4.13.6
  - @prosopo/api-express-router@3.3.46
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.52
  - @prosopo/fingerprint@2.8.44
  - @prosopo/ipinfo@0.7.30
  - @prosopo/keyring@2.10.52
  - @prosopo/load-balancer@2.13.8
  - @prosopo/user-access-policy@3.17.25

## 5.41.5
### Patch Changes

- 51f4c10: Writing a PoW result now replaces the stored result instead of merging into it, so a solve stood back to approved after an escalation no longer keeps the escalation's reason. A result write without a user signature now leaves the stored signature in place.
- Updated dependencies [51f4c10]
  - @prosopo/database@4.8.8
  - @prosopo/env@3.7.22
  - @prosopo/api-express-router@3.3.45

## 5.41.4
### Patch Changes

- aef11df: Tighten how the provider handles untrusted input.
  
  - Access rules and the not-found filter now look at the request path only, ignoring case, the same way Express picks a route. Before, a path in a different case, or a query string mentioning the health check, could skip access rules.
  - Custom email spam patterns now run on V8's linear-time regex engine, so no email address can make a pattern hang the server. Settings refuse patterns that engine cannot run (backreferences, large repeat counts), and the provider ignores any such stored pattern and logs a warning.
  - The spam email domain check now has an overall time limit, covering DNS lookups and a website that answers slowly, and it closes the connection as soon as response headers arrive.
  - Per-IP rate limits count every IPv6 address in one /64 as one client, and IPv4-mapped addresses as their IPv4 address.
  - Web Bot Auth signatures must cover `@authority` or `@target-uri`, so a signature cannot be reused on another host. Signer key fetches also refuse site-local and Teredo IPv6 addresses.
  - The cached access-rule lookup now keys on the Web Bot Auth agent and bypass key, so a request with one can no longer get the cached result of a request without it.
  - The JA4 fingerprint is ignored when the ClientHello header arrives more than once.
  - The nested frame document is not served as a top-level page, may only be framed by the inner page's own origin, and refuses inner URLs whose host is not a plain host name.
  - Caddy's per-site-key rate limit now counts each site key per client IP, so requests carrying another site's public key cannot use up that site's allowance.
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
  - @prosopo/web-bot-auth@0.1.17
  - @prosopo/database@4.8.7
  - @prosopo/types-database@5.26.6
  - @prosopo/api@4.13.5
  - @prosopo/api-express-router@3.3.44
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.51
  - @prosopo/env@3.7.21
  - @prosopo/fingerprint@2.8.43
  - @prosopo/ipinfo@0.7.29
  - @prosopo/keyring@2.10.51
  - @prosopo/load-balancer@2.13.7
  - @prosopo/types-env@2.12.30
  - @prosopo/user-access-policy@3.17.24

## 5.41.3
### Patch Changes

- 0d40796: Store which site redeemed an authenticated session (`serverCheckedSiteKey`), and any other sites that tried and were refused (`rejectedVerifySiteKeys`), so a redemption can be traced back to the site that made it.
- Updated dependencies [a6d46e1]
- Updated dependencies [0d40796]
  - @prosopo/database@4.8.6
  - @prosopo/types@5.42.2
  - @prosopo/types-database@5.26.5
  - @prosopo/env@3.7.20
  - @prosopo/api@4.13.4
  - @prosopo/api-express-router@3.3.43
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.50
  - @prosopo/fingerprint@2.8.42
  - @prosopo/ipinfo@0.7.28
  - @prosopo/keyring@2.10.50
  - @prosopo/load-balancer@2.13.6
  - @prosopo/types-env@2.12.29
  - @prosopo/user-access-policy@3.17.23

## 5.41.2
### Patch Changes

- d3c4e90: Only verify an allow-listed (authenticated) session for the site it was issued on, the same check every other captcha type already makes. Only fetch Web Bot Auth signer keys from public addresses: a signer name that resolves to a private, loopback or link-local address is refused when connecting, and a trailing dot no longer gets `localhost` past the host check.
- Updated dependencies [d3c4e90]
  - @prosopo/web-bot-auth@0.1.16

## 5.41.1
### Patch Changes

- de615ad: Stop sending the board under the puzzle piece, and serve renderer 2 boards again.
- 625d70d: Puzzles with lookalike decoys place one of them so the piece overlaps it at its start (renderer 4).
- 4d89269: Share the puzzle board geometry between the widget and the provider, and animate the board for arrow-key moves as well as drags.
- 96eaea4: Tidy the provider's verify route helpers.
- Updated dependencies [de615ad]
- Updated dependencies [625d70d]
- Updated dependencies [4d89269]
  - @prosopo/puzzle-assets@0.5.0
  - @prosopo/types@5.42.1
  - @prosopo/audio-assets@0.2.11
  - @prosopo/icon-order-assets@0.2.11
  - @prosopo/api@4.13.3
  - @prosopo/api-express-router@3.3.42
  - @prosopo/common@3.3.2
  - @prosopo/database@4.8.5
  - @prosopo/datasets@3.2.49
  - @prosopo/env@3.7.19
  - @prosopo/fingerprint@2.8.41
  - @prosopo/ipinfo@0.7.27
  - @prosopo/keyring@2.10.49
  - @prosopo/load-balancer@2.13.5
  - @prosopo/types-database@5.26.4
  - @prosopo/types-env@2.12.28
  - @prosopo/user-access-policy@3.17.22

## 5.41.0
### Minor Changes

- abda5b1: Escalated puzzles keep at least the site's own difficulty, and a decoy hole is drawn under the piece's start position.

### Patch Changes

- Updated dependencies [abda5b1]
  - @prosopo/puzzle-assets@0.4.0
  - @prosopo/types@5.42.0
  - @prosopo/audio-assets@0.2.10
  - @prosopo/icon-order-assets@0.2.10
  - @prosopo/api@4.13.2
  - @prosopo/api-express-router@3.3.41
  - @prosopo/common@3.3.2
  - @prosopo/database@4.8.4
  - @prosopo/datasets@3.2.48
  - @prosopo/env@3.7.18
  - @prosopo/fingerprint@2.8.40
  - @prosopo/ipinfo@0.7.26
  - @prosopo/keyring@2.10.48
  - @prosopo/load-balancer@2.13.4
  - @prosopo/types-database@5.26.3
  - @prosopo/types-env@2.12.27
  - @prosopo/user-access-policy@3.17.21

## 5.40.3
### Patch Changes

- eb459fe: Rebuild the provider's behaviour decoder so it keeps the challenge marks, the page id and the "already sent up to" time in a solve's input batch. The previous build dropped them, so the provider stored the batch without marks and kept storing the separate puzzle and icon-order trails.

## 5.40.2
### Patch Changes

- 81c3d08: Every captcha widget now notes in the page's input record when a challenge opens and when its answer is sent. The puzzle also notes when the piece is picked up, moved by a key and let go. So the provider can read a puzzle or icon-order trail from that record, and it stops storing the separate trail when the record already has it. Widgets still send the separate trail for now, so older providers keep working.
  
  The provider now stores only the part of the input record that an earlier answer from the same page has not already sent.
- Updated dependencies [81c3d08]
  - @prosopo/types@5.41.0
  - @prosopo/api@4.13.1
  - @prosopo/api-express-router@3.3.40
  - @prosopo/common@3.3.2
  - @prosopo/database@4.8.3
  - @prosopo/datasets@3.2.47
  - @prosopo/env@3.7.17
  - @prosopo/fingerprint@2.8.39
  - @prosopo/ipinfo@0.7.25
  - @prosopo/keyring@2.10.47
  - @prosopo/load-balancer@2.13.3
  - @prosopo/types-database@5.26.2
  - @prosopo/types-env@2.12.26
  - @prosopo/user-access-policy@3.17.20

## 5.40.1
### Patch Changes

- 016e6ba: Rebuild the payload decoder.

## 5.40.0
### Minor Changes

- 7737f83: Providers run `wasm` decision machines and report which runtimes they support.

### Patch Changes

- Updated dependencies [7737f83]
  - @prosopo/types@5.40.0
  - @prosopo/api@4.13.0
  - @prosopo/api-express-router@3.3.39
  - @prosopo/common@3.3.2
  - @prosopo/database@4.8.2
  - @prosopo/datasets@3.2.46
  - @prosopo/env@3.7.16
  - @prosopo/fingerprint@2.8.38
  - @prosopo/ipinfo@0.7.24
  - @prosopo/keyring@2.10.46
  - @prosopo/load-balancer@2.13.2
  - @prosopo/types-database@5.26.1
  - @prosopo/types-env@2.12.25
  - @prosopo/user-access-policy@3.17.19

## 5.39.0
### Minor Changes

- f5d1c3d: A solve that sends its input as a batch stores only the batch, no longer the c1–c4 behavioural streams beside it. Wherever the provider hands a stored solve to code that reads c1–c4 (decision machines, post-PoW escalation, puzzle retries), it works them out from the batch with the new `legacyCollectors` in `@prosopo/types`. Solves stored before the batch keep their c1–c4 and are read as before.
- 9aca715: Store a solve's input batch beside its behavioural data.
  
  The behaviour decoder can now return the solve's input as one batch (`InputBatch`: pointer, touch and scroll paths, and discrete events). When it does, the provider stores it as `input` on the PoW, image and interactive captcha records, next to `behavioralDataPacked`, and passes it to the decision machines and post-solve routing. A decoder result without one, or with something that is not a batch, is stored as before.

### Patch Changes

- a7b2c42: The spam email domain sync can now run against any store with a small read/write interface (`syncSpamEmailDomains` and `SpamEmailDomainSyncStore`), and the Mongo read and write it uses are exported (`readSpamEmailDomains`, `writeSpamEmailDomainChanges`), as are the default allowlist URLs (`SPAM_EMAIL_DOMAINS_DEFAULT_ALLOWLIST_URLS`).
- 9aca715: Raise vite to 8.1.7, and pin any vite 6 the workspace resolves to 6.4.6, for GHSA-p4f5-76q4-ffq7 (a network-exposed dev server allowed remote code execution). The audit gate fails on it.
- Updated dependencies [262ec41]
- Updated dependencies [a7b2c42]
- Updated dependencies [f5d1c3d]
- Updated dependencies [9aca715]
  - @prosopo/database@4.8.1
  - @prosopo/types-database@5.26.0
  - @prosopo/types@5.39.0
  - @prosopo/env@3.7.15
  - @prosopo/types-env@2.12.24
  - @prosopo/api@4.12.1
  - @prosopo/api-express-router@3.3.38
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.45
  - @prosopo/fingerprint@2.8.37
  - @prosopo/ipinfo@0.7.23
  - @prosopo/keyring@2.10.45
  - @prosopo/load-balancer@2.13.1
  - @prosopo/user-access-policy@3.17.18

## 5.38.0
### Minor Changes

- cd7675f: Decision machines can call WebAssembly modules uploaded through the admin API.
- 555198b: Traffic filter exceptions can match on the `isp` network type.

### Patch Changes

- dab9014: Fix the device reading on the frictionless request.
- Updated dependencies [cd7675f]
- Updated dependencies [dab9014]
- Updated dependencies [0d590bc]
- Updated dependencies [555198b]
- Updated dependencies [7c8754d]
  - @prosopo/types@5.38.0
  - @prosopo/types-database@5.25.0
  - @prosopo/database@4.8.0
  - @prosopo/api@4.12.0
  - @prosopo/load-balancer@2.13.0
  - @prosopo/api-express-router@3.3.37
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.44
  - @prosopo/env@3.7.14
  - @prosopo/fingerprint@2.8.36
  - @prosopo/ipinfo@0.7.22
  - @prosopo/keyring@2.10.44
  - @prosopo/types-env@2.12.23
  - @prosopo/user-access-policy@3.17.17

## 5.37.4
### Patch Changes

- Updated dependencies [a030b7b]
  - @prosopo/fingerprint@2.8.35

## 5.37.3
### Patch Changes

- 42f074e: Force every copy of the MongoDB driver to 7.8.0. Versions below it can follow an SRV DNS record to a host outside the expected domain (GHSA-qmhq-mh7j-xr7c, critical). mongoose and mongodb-memory-server pin older drivers, so this fails `pnpm audit` on every PR until it's overridden.
- 256d73d: Add a `redactedUrlParameters` client setting that empties the named query parameters in the stored referer.
- Updated dependencies [0e26426]
- Updated dependencies [26150e5]
- Updated dependencies [256d73d]
- Updated dependencies [4e10911]
- Updated dependencies [d313dc4]
  - @prosopo/puzzle-assets@0.3.2
  - @prosopo/icon-order-assets@0.2.9
  - @prosopo/types@5.37.0
  - @prosopo/util@3.8.2
  - @prosopo/types-database@5.24.0
  - @prosopo/audio-assets@0.2.9
  - @prosopo/api@4.11.14
  - @prosopo/api-express-router@3.3.36
  - @prosopo/common@3.3.2
  - @prosopo/database@4.7.3
  - @prosopo/datasets@3.2.43
  - @prosopo/env@3.7.13
  - @prosopo/fingerprint@2.8.34
  - @prosopo/ipinfo@0.7.21
  - @prosopo/keyring@2.10.43
  - @prosopo/load-balancer@2.12.4
  - @prosopo/types-env@2.12.22
  - @prosopo/user-access-policy@3.17.16
  - @prosopo/locale@3.14.8
  - @prosopo/logger@2.1.16
  - @prosopo/web-bot-auth@0.1.15
  - @prosopo/api-route@2.6.76
  - @prosopo/redis-client@1.0.53

## 5.37.2
### Patch Changes

- ec95232: The spam-email check (`POST /v1/prosopo/provider/client/spam/email`) now takes the site key as `siteKey`, matching the rest of the API. `dapp` is still accepted so existing callers keep working. A request that sends both with different values is refused.

## 5.37.1
### Patch Changes

- fbf5921: Scheduled provider tasks now have a 30 minute time limit. Before, a run that never finished kept renewing its lease, so every later run skipped and the task silently stopped for good. Now, when the limit passes, the run is abandoned and its lease released, so the next run can start. The external captcha storage sweep also stops between batches, marks its run as failed and drops its central database client, which interrupts any operation still stuck on it. A large backlog is still fully sent: each run carries on from where the last one stopped.
  
  The provider details endpoint now reports `externalStoreCompletedAt`: when the node last finished sending its records to the central database, or null if it never has. Nodes that send no records centrally leave it out, so monitoring can alert when a node falls behind.
- 4f0039f: The spam-email check (`POST /v1/prosopo/provider/client/spam/email`) now accepts the site's secret key as `secret`, alongside `email` and `dapp`. A request whose secret does not belong to the site key is refused with `SITE_KEY_INVALID`. Requests without a secret are still answered for now and are logged, so existing callers can add it before it becomes required. The secret check is shared with `/siteverify`, including its acceptance of the legacy `//1` secret.
- 4f0039f: The spam-email check follows an email domain's HTTPS redirect. It now refuses to connect when the domain resolves to a private or reserved address. Before, only the domain name itself was checked, so a public domain pointing at an internal address was still requested. `@prosopo/util` exports `isReservedIPAddress` for this check.
- 663539c: A request with a verified Web Bot Auth signature now keeps its signer on the session whatever happens to it next, not only when an Allow rule lets it straight through. Before, a signed agent that a site had set to be challenged lost its signer as soon as the rules had been checked, so the checks at verify time could not tell it apart from an unsigned bot.
  
  Verify-time decision machines now receive two new optional inputs: `webBotAuthAgent`, the verified signer, and `matchedRule`, the access rule that routed the session. Both are also read back from the session at verify and carried onto escalated sessions. A machine can now see when a session came from a signed agent that the site asked to challenge rather than block.
- Updated dependencies [175bdf0]
- Updated dependencies [fbf5921]
- Updated dependencies [4f0039f]
- Updated dependencies [663539c]
  - @prosopo/fingerprint@2.8.33
  - @prosopo/types@5.36.0
  - @prosopo/util@3.8.1
  - @prosopo/types-database@5.23.1
  - @prosopo/api@4.11.13
  - @prosopo/api-express-router@3.3.35
  - @prosopo/common@3.3.2
  - @prosopo/database@4.7.2
  - @prosopo/datasets@3.2.42
  - @prosopo/env@3.7.12
  - @prosopo/ipinfo@0.7.20
  - @prosopo/keyring@2.10.42
  - @prosopo/load-balancer@2.12.3
  - @prosopo/types-env@2.12.21
  - @prosopo/user-access-policy@3.17.15
  - @prosopo/locale@3.14.7
  - @prosopo/logger@2.1.15
  - @prosopo/web-bot-auth@0.1.14
  - @prosopo/api-route@2.6.75
  - @prosopo/redis-client@1.0.52

## 5.37.0
### Minor Changes

- 91be3de: Verified responses now include `hostname`, the host of the page the captcha was solved on, and test site key responses include `testKey: true`.
- acdbc58: New per-site `siteverify` setting: what siteverify answers when the provider does not reply in time (`onTimeout`: `approve` or `reject`) and how long it waits (`budgetMs`, 2000–8000). Defaults are unchanged: approve after 5000 ms. A rejected timeout answers `verified: false, timedOut: true, score: 0`. Verify replies now carry the site's policy for siteverify to apply, and the provider's own `/siteverify` uses it.

### Patch Changes

- c4b5647: JWT verification now allows 5 seconds of clock skew on `nbf`, `iat` and `exp` (exported as `CLOCK_SKEW_LEEWAY_SECONDS`), so a token from a machine whose clock is slightly ahead or behind is no longer rejected. The provider's client record sync also tolerates that skew. The 30 second allowance for future-dated captcha tokens is kept for now under a named constant, and drops to the shared value once a fleet clock-drift alert exists.
- eb6ed17: Give every service in the deployable provider, mongo and redis compose files a CPU weight, disk IO weight and OOM score by role: datastores are protected most, serving services next, and background services (vector, cadvisor, redis-exporter) yield first, so a busy host starves background work before it starves the datastore or request serving.
- 1e3f6c3: A traffic-filter puzzle tolerance is now kept within the difficulty ladder's limits for the site and device, and puzzle tolerance settings below 6 are rejected.
- def6204: Provider scheduled jobs (commitment storage, client list, spam email domains) now take a lease in the node's Mongo before running. Only one container on a node runs each job at a time, a crashed run frees the job after two minutes, and a long run keeps its lease. Replaces `checkIfTaskIsRunning`, which let two containers start the same job together.
- Updated dependencies [c4b5647]
- Updated dependencies [1e3f6c3]
- Updated dependencies [def6204]
- Updated dependencies [91be3de]
- Updated dependencies [acdbc58]
- Updated dependencies [db707a9]
  - @prosopo/util-crypto@13.7.0
  - @prosopo/types@5.35.0
  - @prosopo/captcha-severity@1.5.3
  - @prosopo/types-database@5.23.0
  - @prosopo/database@4.7.1
  - @prosopo/util@3.8.0
  - @prosopo/api-express-router@3.3.34
  - @prosopo/datasets@3.2.41
  - @prosopo/env@3.7.11
  - @prosopo/fingerprint@2.8.32
  - @prosopo/keyring@2.10.41
  - @prosopo/user-access-policy@3.17.14
  - @prosopo/api@4.11.12
  - @prosopo/common@3.3.2
  - @prosopo/ipinfo@0.7.19
  - @prosopo/load-balancer@2.12.2
  - @prosopo/types-env@2.12.20
  - @prosopo/locale@3.14.6
  - @prosopo/logger@2.1.14
  - @prosopo/web-bot-auth@0.1.13
  - @prosopo/api-route@2.6.74
  - @prosopo/redis-client@1.0.51

## 5.36.0
### Minor Changes

- 5998160: Adds a `fullPathReferer` detection rule action (off, shadow or challenge; off by default). Routing machines now also get the site's `siteProfile` when a challenge is issued.
- 793fe2a: The spam email domain sync now records which lists carry each domain. A domain no list has carried for 14 days (`SPAM_EMAIL_DOMAINS_EXPIRY_DAYS`) is removed, and domains on the allowlists (`SPAM_EMAIL_DOMAINS_ALLOWLIST_URLS`, plus rows marked `allow`) are never flagged. If a list shrinks by more than half, nothing expires that run. Hand-added domains are left alone. Two new CLI options: `update_spam_email_domains --dryRun` and `spam_email_domain_set --domain <d> --kind block|allow`.

### Patch Changes

- b1c88ca: The Protect challenge-page Referer check is now a per-site detection rule action (`detectionRuleActions.protectChallengeReferer`) instead of a hard 401 for every site. By default it only records the match on the session as a shadow rule; a site can set it to off, challenge (the site's hardest image captcha) or deny. Shadow matches saved when a challenge is issued are kept when verify adds its own.
- efd8f27: Add a per-site `detectionRuleActions` setting that decision machines read at routing and verify time. Rules a site has in shadow mode are saved on the session as `shadowRules`. The stored WebRTC signal now also keeps the network name of the leaked address.
- aacd5a8: Use `@prosopo/native-bundle-payload` 0.2.0, so self-hosted providers can open the newer sealed-data format.
- 897fcb3: Rebuild the three payload decoders so they open the newer sealed-data format alongside the current one. Data sealed for one purpose no longer decodes as another.
- 45944f7: Default API rate limits are doubled. They are now counted once per node rather than once per container, so this keeps the allowance clients had before. Verify and siteverify limits count against a site key only once the request's signature or secret proves it belongs to that site, and against the caller's IP otherwise.
- bb76442: The spam-email check route is now served alongside the verify routes, as it is called server-to-server.
- Updated dependencies [b1c88ca]
- Updated dependencies [efd8f27]
- Updated dependencies [1f0cf4f]
- Updated dependencies [45944f7]
- Updated dependencies [5998160]
- Updated dependencies [793fe2a]
- Updated dependencies [05c784b]
  - @prosopo/types@5.34.0
  - @prosopo/types-database@5.22.0
  - @prosopo/user-access-policy@3.17.13
  - @prosopo/database@4.7.0
  - @prosopo/util@3.7.2
  - @prosopo/api@4.11.11
  - @prosopo/api-express-router@3.3.33
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.40
  - @prosopo/env@3.7.10
  - @prosopo/fingerprint@2.8.31
  - @prosopo/ipinfo@0.7.18
  - @prosopo/keyring@2.10.40
  - @prosopo/load-balancer@2.12.1
  - @prosopo/types-env@2.12.19
  - @prosopo/locale@3.14.5
  - @prosopo/logger@2.1.13
  - @prosopo/web-bot-auth@0.1.12
  - @prosopo/api-route@2.6.73
  - @prosopo/redis-client@1.0.50

## 5.35.0
### Minor Changes

- 8ae0d52: Adds an `alwaysPass` client setting. When it is on, every submit and verify for that site key reports a pass, with no score, reason or escalation. The real result is still recorded, and verify only applies the setting after the site key's signature checks out. Forced passes are logged and counted under the `always_pass` verify metrics source.

### Patch Changes

- 2259e3a: Blocks frictionless requests whose Referer is a full Protect challenge page URL. They are recorded with the new `PROTECT_CHALLENGE_REFERER` reason.
- 02eed08: API rate limits are now counted in Redis, so containers sharing a Redis share one allowance per client. If Redis is unavailable or slow, each container falls back to counting in memory.
- 32fe779: `isVerified` still answers `verified: false` when the provider or the provider list times out, and now also sets `timedOut: true` so a caller that fails open on an unanswered verify can tell a timeout from a rejection. A new optional `providerListTimeoutMs` server setting bounds the provider-list fetch, and `findProvider` / `getProviders` accept a timeout for it.
  
  The self-hosted `/siteverify` now answers a timed-out verify with `timedOut: true` and a neutral score of 0.5 (`TIMED_OUT_VERIFY_SCORE`) instead of 0, which read as a confident human.
- Updated dependencies [8ae0d52]
- Updated dependencies [2259e3a]
- Updated dependencies [32fe779]
- Updated dependencies [2d029db]
  - @prosopo/types@5.33.0
  - @prosopo/types-database@5.21.0
  - @prosopo/load-balancer@2.12.0
  - @prosopo/api@4.11.10
  - @prosopo/api-express-router@3.3.32
  - @prosopo/common@3.3.2
  - @prosopo/database@4.6.20
  - @prosopo/datasets@3.2.39
  - @prosopo/env@3.7.9
  - @prosopo/fingerprint@2.8.30
  - @prosopo/ipinfo@0.7.17
  - @prosopo/keyring@2.10.39
  - @prosopo/types-env@2.12.18
  - @prosopo/user-access-policy@3.17.12

## 5.34.0
### Minor Changes

- 7b76735: Self-hosted providers can answer `POST /siteverify` with the same `{token, secret}` request and response as the hosted siteverify API, so a site can verify tokens against its own provider without `@prosopo/server`. The secret is the site key's private key and must belong to the token's site key. Like the hosted endpoint, it answers an unreadable token as not verified, accepts the legacy `//1` secret, honours the reserved test site keys and answers verified if verification takes longer than 5 seconds. It is rate-limited and off unless `PROSOPO_SITEVERIFY_ENABLED=1`, which the self-hosted compose file sets. Supersedes #3648.

## 5.33.9
### Patch Changes

- 78b2cf1: Image captcha verification now refuses a token whose solved captcha belongs to a different site or user than the one asking. Before, a captcha solved on one site could be verified on any other site. The token is marked as used on its first verify whatever the outcome, so it cannot be tried at one site after another.
- Updated dependencies [820cfb4]
  - @prosopo/types@5.32.7
  - @prosopo/api@4.11.9
  - @prosopo/api-express-router@3.3.31
  - @prosopo/common@3.3.2
  - @prosopo/database@4.6.19
  - @prosopo/datasets@3.2.38
  - @prosopo/env@3.7.8
  - @prosopo/fingerprint@2.8.29
  - @prosopo/ipinfo@0.7.16
  - @prosopo/keyring@2.10.38
  - @prosopo/load-balancer@2.11.42
  - @prosopo/types-database@5.20.9
  - @prosopo/types-env@2.12.17
  - @prosopo/user-access-policy@3.17.11

## 5.33.8
### Patch Changes

- 869afe9: Decision machines now receive the site's profile when a PoW solve is verified, and the routing pass after a PoW solve now receives the solve's clicks, whether the widget was framed, and the site's profile.
- 3bf430f: Keep the real puzzle hole darker than the decoys when `holeDarken` is set at or near 1. The provider now lowers `holeDarken` to `MAX_HOLE_DARKEN` (1 minus the decoy margin) instead of letting both values meet at 1, which made the real hole and the decoys look the same.
- Updated dependencies [869afe9]
- Updated dependencies [3bf430f]
  - @prosopo/types@5.32.6
  - @prosopo/captcha-severity@1.5.2
  - @prosopo/api@4.11.8
  - @prosopo/api-express-router@3.3.30
  - @prosopo/common@3.3.2
  - @prosopo/database@4.6.18
  - @prosopo/datasets@3.2.37
  - @prosopo/env@3.7.7
  - @prosopo/fingerprint@2.8.28
  - @prosopo/ipinfo@0.7.15
  - @prosopo/keyring@2.10.37
  - @prosopo/load-balancer@2.11.41
  - @prosopo/types-database@5.20.8
  - @prosopo/types-env@2.12.16
  - @prosopo/user-access-policy@3.17.10

## 5.33.7
### Patch Changes

- Updated dependencies [4cea38c]
  - @prosopo/database@4.6.17
  - @prosopo/env@3.7.6
  - @prosopo/api-express-router@3.3.29

## 5.33.6
### Patch Changes

- 39f7f5d: Decision machines now receive an icon-order solve's clicks at verify time.
- 72a65e0: A site can now set its own `solutionTimeout` and `verifiedTimeout` for each captcha type, under the new `captchaTimeouts` setting (keys `pow`, `image`, `puzzle`, `iconOrder`, `audio`). A type left out keeps the site-wide values, so existing sites behave as before. For image, which has no site-wide window today, the values cap the time allowed by the images themselves and by the `maxVerifiedTime` the site's server sends.
- Updated dependencies [39f7f5d]
- Updated dependencies [72a65e0]
  - @prosopo/types@5.32.5
  - @prosopo/types-database@5.20.7
  - @prosopo/api@4.11.7
  - @prosopo/api-express-router@3.3.28
  - @prosopo/common@3.3.2
  - @prosopo/database@4.6.16
  - @prosopo/datasets@3.2.36
  - @prosopo/env@3.7.5
  - @prosopo/fingerprint@2.8.27
  - @prosopo/ipinfo@0.7.14
  - @prosopo/keyring@2.10.36
  - @prosopo/load-balancer@2.11.40
  - @prosopo/types-env@2.12.15
  - @prosopo/user-access-policy@3.17.9

## 5.33.5
### Patch Changes

- 70f698c: A traffic filter category set to challenge with icon order now serves icon order in the frictionless flow. Before, it was ignored and the visitor got whatever the normal scoring picked, which could be an easier PoW.

## 5.33.4
### Patch Changes

- 50cf56e: Authenticated tokens, minted when an Allow access rule matches, now treat the forwarded IP the same way as pow, image and puzzle tokens. The IP is optional at `/client/authenticated/verify` and is only compared with the issuing IP when the site has IP validation enabled, using that site's rules. Before, the IP was required and had to match exactly whatever the site's settings were. An integration that verified every other token type without problems was rejected as soon as one of its Allow rules matched, and the widget showed "Trusted request" on a form that could not be submitted. A rejected verify on this route is now logged with its status.
- 84cc501: Client settings can carry a site profile, which decision machines receive at verify.
- Updated dependencies [84cc501]
- Updated dependencies [73f2e14]
  - @prosopo/types@5.32.4
  - @prosopo/types-database@5.20.6
  - @prosopo/api@4.11.6
  - @prosopo/api-express-router@3.3.27
  - @prosopo/common@3.3.2
  - @prosopo/database@4.6.15
  - @prosopo/datasets@3.2.35
  - @prosopo/env@3.7.4
  - @prosopo/fingerprint@2.8.26
  - @prosopo/ipinfo@0.7.13
  - @prosopo/keyring@2.10.35
  - @prosopo/load-balancer@2.11.39
  - @prosopo/types-env@2.12.14
  - @prosopo/user-access-policy@3.17.8

## 5.33.3
### Patch Changes

- 2fa0548: Client settings can record the widget mode a site renders, and routing receives it with the request's mode.
- 1a51d8b: A correct image, puzzle or audio solve can now be escalated to another captcha type by the routing machine, as PoW and icon order solves already could. The provider runs a second routing pass on the new `postImage`, `postPuzzle` and `postAudio` phases, and the widget hands the user on to the follow-up challenge instead of issuing a token. Audio is judged against the visual type of the session it was served on.
  
  Escalations are capped at two in a row per visit (`escalationDepth` on the session), so a machine cannot bounce a user between two types for as long as they keep solving.
- Updated dependencies [2fa0548]
- Updated dependencies [1a51d8b]
  - @prosopo/types@5.32.3
  - @prosopo/types-database@5.20.5
  - @prosopo/api@4.11.5
  - @prosopo/api-express-router@3.3.26
  - @prosopo/common@3.3.2
  - @prosopo/database@4.6.14
  - @prosopo/datasets@3.2.34
  - @prosopo/env@3.7.3
  - @prosopo/fingerprint@2.8.25
  - @prosopo/ipinfo@0.7.12
  - @prosopo/keyring@2.10.34
  - @prosopo/load-balancer@2.11.38
  - @prosopo/types-env@2.12.13
  - @prosopo/user-access-policy@3.17.7

## 5.33.2
### Patch Changes

- da603f4: Extend the WebRTC session signal.
- Updated dependencies [da603f4]
  - @prosopo/types@5.32.2
  - @prosopo/types-database@5.20.4
  - @prosopo/api@4.11.4
  - @prosopo/api-express-router@3.3.25
  - @prosopo/common@3.3.2
  - @prosopo/database@4.6.13
  - @prosopo/datasets@3.2.33
  - @prosopo/env@3.7.2
  - @prosopo/fingerprint@2.8.24
  - @prosopo/ipinfo@0.7.11
  - @prosopo/keyring@2.10.33
  - @prosopo/load-balancer@2.11.37
  - @prosopo/types-env@2.12.12
  - @prosopo/user-access-policy@3.17.6

## 5.33.1
### Patch Changes

- a06ca60: Decision machines can now read the session's WebRTC signal: routing machines as `raw.webrtc`, and verify-time decide rules as `webrtc`. The post-solve routing pass and escalated sessions carry it from the session where it was gathered.
- Updated dependencies [a06ca60]
  - @prosopo/types@5.32.1
  - @prosopo/types-database@5.20.3
  - @prosopo/api@4.11.3
  - @prosopo/api-express-router@3.3.24
  - @prosopo/common@3.3.2
  - @prosopo/database@4.6.12
  - @prosopo/datasets@3.2.32
  - @prosopo/env@3.7.1
  - @prosopo/fingerprint@2.8.23
  - @prosopo/ipinfo@0.7.10
  - @prosopo/keyring@2.10.32
  - @prosopo/load-balancer@2.11.36
  - @prosopo/types-env@2.12.11
  - @prosopo/user-access-policy@3.17.5

## 5.33.0
### Minor Changes

- 55da81f: Site keys can name their own image dataset, and the provider's default dataset can be pinned with `PROSOPO_DEFAULT_DATASET_ID`.

### Patch Changes

- Updated dependencies [55da81f]
  - @prosopo/types@5.32.0
  - @prosopo/types-database@5.20.2
  - @prosopo/env@3.7.0
  - @prosopo/api@4.11.2
  - @prosopo/api-express-router@3.3.23
  - @prosopo/common@3.3.2
  - @prosopo/database@4.6.11
  - @prosopo/datasets@3.2.31
  - @prosopo/fingerprint@2.8.22
  - @prosopo/ipinfo@0.7.9
  - @prosopo/keyring@2.10.31
  - @prosopo/load-balancer@2.11.35
  - @prosopo/types-env@2.12.10
  - @prosopo/user-access-policy@3.17.4

## 5.32.0
### Minor Changes

- 1f29d99: Let the routing machine escalate a correct icon order solve to a follow-up challenge, the same way it can escalate a PoW solve.
  
  After a correct icon order submission, the provider runs the site's routing machine again with the new `postIconOrder` phase. The machine sees the pointer trail, the clicks and the behavioural data (`raw.iconOrderEvents`, `raw.iconOrderClicks`, `raw.deviceCapability`). If it routes to image or puzzle, the provider creates the follow-up session and answers `{ verified: false, escalation: { captchaType, sessionId } }`. The icon order record is disapproved with `CAPTCHA_DECISION_MACHINE_DENIED`, so its token can never verify. The session is not marked blocked, because the user is still being challenged.
  
  The icon order widget hands an escalation to the frictionless wrapper's `onEscalate`, which opens the follow-up challenge straight away. `submitSolution` now returns `"verified"`, `"escalated"` or `"failed"`. Without a wrapper, an escalation fails like a rejected solve.
  
  A machine that doesn't handle the new phase returns its baseline, so nothing changes until a machine opts in. Session minting for escalations moved out of the PoW handler into `mintEscalation`, which PoW and icon order share.

### Patch Changes

- adabe50: Store detector data sent with a solution submission and merge it into the session's detector bag on read.
- Updated dependencies [1f29d99]
- Updated dependencies [adabe50]
  - @prosopo/types@5.31.0
  - @prosopo/types-database@5.20.1
  - @prosopo/database@4.6.10
  - @prosopo/api@4.11.1
  - @prosopo/api-express-router@3.3.22
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.30
  - @prosopo/env@3.6.99
  - @prosopo/fingerprint@2.8.21
  - @prosopo/ipinfo@0.7.8
  - @prosopo/keyring@2.10.30
  - @prosopo/load-balancer@2.11.34
  - @prosopo/types-env@2.12.9
  - @prosopo/user-access-policy@3.17.3

## 5.31.0
### Minor Changes

- b877bd4: Check where a browser's WebRTC traffic comes from. When a provider runs the stun-probe sidecar, it gives the widget a STUN address. The widget gathers WebRTC candidates while detection runs and sends them with the frictionless request. The provider asks stun-probe whether the STUN request really arrived and from which address, and stores the result on the session. A mismatch with the HTTP address means the HTTP traffic went through a proxy that the UDP traffic skipped. Only the outcome and the leaked address's network are stored, never the address. Nothing routes on it yet.

### Patch Changes

- 2df0139: Send Timing-Allow-Origin on the detector bundle response.
- a7a60f4: Accept the tcp-probe v2 record as the probe actually sends it. The schema expected `syn.ip_options` to be a hex string, but tcp-probe sends a boolean (whether the IP header had options; the bytes are in `raw`). So every record with a saved SYN failed validation and was dropped, and no session ever stored `tcpProbe`.
- a7a60f4: Keep the TCP stack signals (MSS, TTL, window, options and the rest) on two kinds of session that were dropping them.
  
  The first is sessions on sites pinned to one captcha type, and the empty-pool fallback. They kept the raw tcp-probe record but not the fields the routing rules read, so every TCP rule was blind for those sites. The second is the record written when an access policy blocks a request. It had no TCP or TLS fields at all, so blocked traffic could not be compared with allowed traffic on its network stack.
- Updated dependencies [a7a60f4]
- Updated dependencies [b877bd4]
  - @prosopo/types@5.30.0
  - @prosopo/types-database@5.20.0
  - @prosopo/api@4.11.0
  - @prosopo/api-express-router@3.3.21
  - @prosopo/common@3.3.2
  - @prosopo/database@4.6.9
  - @prosopo/datasets@3.2.29
  - @prosopo/env@3.6.98
  - @prosopo/fingerprint@2.8.20
  - @prosopo/ipinfo@0.7.7
  - @prosopo/keyring@2.10.29
  - @prosopo/load-balancer@2.11.33
  - @prosopo/types-env@2.12.8
  - @prosopo/user-access-policy@3.17.2

## 5.30.2
### Patch Changes

- 0f600c3: Give every provider process the same puzzle key, and send older widgets a separate puzzle piece again.

## 5.30.1
### Patch Changes

- 93620d4: Make the puzzle easier for people to read, and make how many decoys copy the real hole's outline depend on the difficulty level.
  
  A new puzzle setting, `lookalikeDecoys`, sets how many decoys copy the real hole's outline; the rest each have their own shape. At the default and at levels 0 and 1 there are none, so the piece fits only the real hole. From level 2 a few decoys copy it (1-2 at level 2, 2-3 at level 3, 3-5 at level 4), and among those the real hole is the darkest. The value is stored with each puzzle so it replays as it was shown.
  
  Look-alike decoys keep clear of the real hole and of each other, so they no longer pile into a dark patch that looks deeper than the real hole, and no decoy covers the real hole. The default puzzle and levels 0 and 1 use fewer, lighter decoys with softer edges, and decoys at levels 2 and 3 are a little lighter than before.
  
  The decoy cap no longer raises a small decoy count up to its minimum; it only ever lowers it.
  
  Boards vary much more. Six new patterns join the existing ones: wavy stripes, sawtooth stripes, tangent stripes, stripes shaped by a random polynomial drawn for each puzzle, a mosaic of tinted cells, and marble veining. Each board now gets one to three patterns, never two of the same family, and the stripe styles together are picked no more often than any other family, so boards no longer come out mostly ruled. The stripe and dot patterns can be bolder than before.
- Updated dependencies [93620d4]
  - @prosopo/puzzle-assets@0.3.1
  - @prosopo/captcha-severity@1.5.1
  - @prosopo/types@5.29.1
  - @prosopo/types-database@5.19.1
  - @prosopo/audio-assets@0.2.8
  - @prosopo/icon-order-assets@0.2.8
  - @prosopo/api@4.10.4
  - @prosopo/api-express-router@3.3.20
  - @prosopo/common@3.3.2
  - @prosopo/database@4.6.8
  - @prosopo/datasets@3.2.28
  - @prosopo/env@3.6.97
  - @prosopo/fingerprint@2.8.19
  - @prosopo/ipinfo@0.7.6
  - @prosopo/keyring@2.10.28
  - @prosopo/load-balancer@2.11.32
  - @prosopo/types-env@2.12.7
  - @prosopo/user-access-policy@3.17.1

## 5.30.0
### Minor Changes

- c677fb6: Read the new X-TCP-Probe header from chaddy and save the whole record on the Session as `tcpProbe`. This adds IPv6 connections and the packets sent after the first handshake to what we store. The older X-TLS-* signals keep working.

### Patch Changes

- 31ba8be: An access rule that names a captcha type now always gets that type. Before, the routing machine ran after the rule and could swap it, so a rule set to image could serve a puzzle while the session still recorded the image rule as the match. The enabled-type check and the user's own switches still apply after the rule. A reused session that matches such a rule is no longer evicted just because the routing machine would pick a different type.
- 051d218: Access rules have a new `severity` field that sets how hard a puzzle rule's puzzle is. Puzzle rules used to carry this in `solvedImagesCount`, an image round count, which read like a mistake on a puzzle rule. The provider and the rule ranking now read `severity` first and fall back to `solvedImagesCount`, so rules already stored keep working. Block rules reject `severity`, as they already reject `solvedImagesCount`.
- 391182a: `findRules` takes its `matchingFieldsOnly` and `skipEmptyUserScopes` flags as one options object instead of two positional booleans. The internal Redis aggregation helpers take one object argument.
- ed81f2a: Admin route rate limits now only use the token's subject as the counter key once the token's signature has been checked against an admin key. Requests with a token that does not verify are counted against their IP. Before, the subject was read from the token without checking it, so a caller could pick a new subject on every request and never hit the limit. `getUserFromJWT` is removed; it read the subject without verifying it and had no other users.
- 9b460b4: Image URLs signed with `PROSOPO_ASSET_TOKEN_BIND_IP` turned on are now bound to the client's IP address. They were bound to the text "[object Object]", so the image host rejected every image.
- d30aaea: `renderAudioChallenge` and `renderIconOrder` take one optional object (`{ settings, sampleRate }` and `{ geometry, settings, seed }`) instead of several optional positional arguments.
- 1b71105: Request-time access rules scoped to a user or a site key now also apply when the request carries those ids only in the `Prosopo-User` and `Prosopo-Site-Key` headers. The check looked the headers up by their capitalised names, but Node lower-cases header names, so it only ever saw ids sent in the request body. The body still takes precedence when it has them.
- 6c07dfe: `getConfig` (exported as `defaultConfig`), `start` and `authMiddleware` take one object argument instead of several optional positional ones. CLI flags are unchanged.
- f9540f2: The scheduled client sync no longer brings back site keys from disabled accounts or deleted sites. It used to copy any recently edited site to the provider, so disabling an account or deleting a site shortly after an edit was undone on the next run. The sync now skips those sites and removes their keys from the provider on every run, so a disabled account stays off even if the direct removal call failed. Removing keys that are not stored no longer empties the client record cache.
- 88aa878: The detector decoder can now report how many triggered-detector ids it dropped because they fall outside the detector catalogue (`outOfRangeDetectorIds` on `DetectorResult`). The provider counts them in a new `detector_out_of_range_ids_total` metric and logs a warning, so a client sending a malformed bitfield shows up instead of passing unnoticed.
- 32075aa: `saveCaptchas`, the `getUnstored*` paging methods, `disapproveDappUserCommitment` and `getDecisionMachineArtifact` now take a single object argument instead of several optional positional ones.
- 8e1ce57: The database methods that store and update captcha records (PoW, puzzle, audio, icon order, pending image commitments) now take one named-field object instead of long positional parameter lists. Stored data is unchanged.
- 821743e: When a dataset is loaded, a captcha with an empty solution now counts as unsolved in the checks for enough solved and unsolved captchas. Parsing fills a missing solution with `[]`, which counted as solved, so the solved check always passed and the unsolved check failed whenever unsolved captchas were required. Storing the dataset already treated an empty solution as unsolved; the checks now agree with it.
- 66f512b: A puzzle served after a PoW solve now records the difficulty level it was drawn from, as puzzles served directly already do.
- 89c3078: The widget now sends the behavioural readings it has already gathered with the frictionless request, not only with the solution. The provider reads them with the same detector bundle it uses at submit and stores the device readings on the session, so a phone's first puzzle gets the touch sizing instead of waiting for a solve to report the touch screen. Readings that are missing or cannot be read leave the session as it was, and never fail the request.
- eb5b4ae: Image captcha requests that point at a record that is not there now get a clean "not verified" instead of a 500 error:
  
  - A server verify naming a commitment id that does not exist answers `verified: false` with `API.USER_NOT_VERIFIED_NO_SOLUTION`.
  - Submitting a solution to an image request that was already answered (a double click or a network retry), or that never existed, answers `verified: false`.
  
  `getPendingImageCommitment` now returns `undefined` when no pending request matches, instead of throwing.
- 70eeb41: Puzzle, audio and icon-order requests now update and invalidate the cached session the same way PoW and image requests do, so the cache no longer disagrees with the database after these challenges are issued or solved.
- 14e524b: The `lRules` language score now only counts languages that are actually listed in the config. A language tag that happens to match a built-in object property (for example `constructor` or `__proto__`) used to be looked up on the object's prototype, which turned the score into a string and made the request fail; such tags now score 0 like any other unlisted language.
- 8e1ce57: `getPrioritisedAccessRule`, `getPrioritisedAccessPolicies` and the interactive record resync now take one object. The access rule lookup options (`blockOnly`, `includeDeferred`, `requestMemoHost`, `skipCache`) sit beside the storage, scope, client id and headers instead of in a trailing optional argument.
- 8e1ce57: `createAuthenticatedSession` now takes one object instead of eight positional arguments.
- 8e1ce57: The captcha manager classes (base, frictionless, PoW, image and the interactive ones) now take one dependencies object in their constructors instead of a long list of positional, mostly optional arguments.
- 8e1ce57: `CaptchaManager.isValidRequest`, `getVerificationResponse`, `checkForHardBlock` and `resolveTrafficFilterCheck` now take one named-argument object. The image captcha version of `getVerificationResponse` adds `commitmentId` as a named field, instead of slotting it into the middle of the argument list. HTTP requests and responses are unchanged.
- 8e1ce57: `updateDecisionMachine` now takes one object. Its type requires a dapp account whenever the scope is dapp, so that check now happens when the request is parsed instead of inside the method.
- 8e1ce57: `getBotScore`, `applyRouter`, `deepValidateIpAddress` and `buildAllWindowIncrements` now take one object instead of a list of positional arguments, several of them optional.
- 8e1ce57: The provider's image captcha methods (`dappUserSolution`, `verifyImageCaptchaSolution`, `getRandomCaptchasAndRequestHash`) now take one named-argument object instead of long positional argument lists. `verifyImageCaptchaSolution` takes the site's settings as a single `settings` object. HTTP requests and responses are unchanged.
- d89de6c: A request whose body is malformed JSON, too large, or in an unsupported encoding now gets the API's normal JSON error (`{ error: { code, message, ... } }`) with the same status as before (400, 413, 415). Before, these errors skipped every router's error handler and reached Express's default handler, which answered with an HTML page (including a stack trace outside production).
- 8e1ce57: `getRequestUserScope` and `BlacklistRequestInspector.shouldAbortRequest` now take one named-argument object instead of 9–10 positional arguments. Callers no longer pass `undefined` placeholders to reach later values. Request handling is unchanged.
- 8e1ce57: `checkTrafficFilter`, `buildEscalation`, `resolveRefreshLineage`, `renderPuzzleImages`, `validatePuzzleSolution`, `capDecoyCountForCoverage`, the detector bundle pool loaders and the interactive submission recorder now take one object. Several of these took runs of same-typed numbers or trailing optional values that were easy to pass in the wrong order.
- cfba6f9: The provider's captcha verify methods (PoW, puzzle, icon order, audio and the server-side verify calls) now take one named-argument object instead of a long list of positional, mostly optional arguments. Unused `headers` arguments are gone. HTTP requests and responses are unchanged.
- 502ec6e: `createBackground`, `renderPuzzle`, `renderPuzzleToRgba`, `createPuzzle`, `cutNotch`, `paintDecoys` and `paintDecoyPiece` take one object argument instead of a long list of positional ones.
- 2e606df: Puzzle records now store where the piece was dropped (`finalX`, `finalY`) and its distance from the target, so a rejected solve shows how far off it was.
- f7e7ea0: Add puzzle renderer version 2, record the renderer version on each puzzle, and deliver the puzzle piece inside the board image.
- c8f0b16: A puzzle challenge now takes its one submission with an atomic database update, as audio and icon-order challenges already do, so two answers sent at the same time cannot both be graded.
- 06d1e89: Registering a single site key through the admin API without `settings` now works and uses the same default settings as the bulk endpoint (`domains: ["localhost"]`). Before, it tried to build defaults without the required `domains` field, so every such request failed with a vague "Unknown API error" and the site key was not registered.
- 8c68a26: Reject a detector pool push that contains no bundles.
  
  The admin endpoint that replaces a provider's detector pool accepted `{"bundles": {}}`. It then emptied the pool in memory, deleted every bundle file on disk, and answered with success. The node was left with no detector bundles, which also survived a restart, until someone pushed a good pool. The request schema now requires at least one bundle, so an empty push is refused with a validation error and the existing pool stays as it was.
- 21877ba: Server verification of a PoW or puzzle token whose challenge was never approved now answers `verified: false` instead of a 500 error. Before, the user failing the captcha looked like a provider outage, and integrations that retry on 5xx kept retrying.
  
  A verify whose score is exactly 0 now includes `score: 0` for tiers that receive scores. Before, the PoW, puzzle and image verify paths dropped a score of 0, so the cleanest sessions came back with no score at all.
- 818c669: A provider verifying a token it issued itself no longer fetches the provider list first. That fetch was only needed to decide whether to forward the request elsewhere, and when the list endpoint was slow every such verify waited for the full fetch timeout.
  
  Once the provider list has loaded, callers no longer wait on it again. An expired list is refreshed in the background while the previous one keeps being served, and a failed refresh keeps serving the previous list and tries again 30 seconds later, instead of discarding it so the next caller has to fetch from scratch.
- Updated dependencies [051d218]
- Updated dependencies [391182a]
- Updated dependencies [8473b14]
- Updated dependencies [d30aaea]
- Updated dependencies [0b6e928]
- Updated dependencies [6c07dfe]
- Updated dependencies [f9540f2]
- Updated dependencies [45ddb28]
- Updated dependencies [88aa878]
- Updated dependencies [39eeef9]
- Updated dependencies [32075aa]
- Updated dependencies [8e1ce57]
- Updated dependencies [a676f91]
- Updated dependencies [768c8f8]
- Updated dependencies [89c3078]
- Updated dependencies [eb5b4ae]
- Updated dependencies [898f642]
- Updated dependencies [96e1295]
- Updated dependencies [f868427]
- Updated dependencies [206235c]
- Updated dependencies [5345619]
- Updated dependencies [502ec6e]
- Updated dependencies [2e606df]
- Updated dependencies [f7e7ea0]
- Updated dependencies [c8f0b16]
- Updated dependencies [8c68a26]
- Updated dependencies [c677fb6]
- Updated dependencies [818c669]
- Updated dependencies [12c3097]
  - @prosopo/user-access-policy@3.17.0
  - @prosopo/captcha-severity@1.5.0
  - @prosopo/api-express-router@3.3.19
  - @prosopo/util-crypto@13.6.6
  - @prosopo/audio-assets@0.2.7
  - @prosopo/icon-order-assets@0.2.7
  - @prosopo/database@4.6.7
  - @prosopo/types-database@5.19.0
  - @prosopo/types@5.29.0
  - @prosopo/api@4.10.3
  - @prosopo/keyring@2.10.27
  - @prosopo/logger@2.1.12
  - @prosopo/util@3.7.1
  - @prosopo/puzzle-assets@0.3.0
  - @prosopo/native-puzzle@0.2.0
  - @prosopo/load-balancer@2.11.31
  - @prosopo/web-bot-auth@0.1.11
  - @prosopo/datasets@3.2.27
  - @prosopo/env@3.6.96
  - @prosopo/fingerprint@2.8.18
  - @prosopo/types-env@2.12.6
  - @prosopo/common@3.3.2
  - @prosopo/ipinfo@0.7.5
  - @prosopo/api-route@2.6.72
  - @prosopo/locale@3.14.4
  - @prosopo/redis-client@1.0.49

## 5.29.2
### Patch Changes

- 7a4767d: Stop puzzle, icon-order and audio records in the central DB getting stuck at Pending after they were graded. A provider streams the record to the central DB after every write without waiting for the last one to land. If a copy taken before the result was written landed last, it replaced the graded copy. About 2.7% of icon-order submissions on 5–9 Nov ended up like this. The provider's own record and the session were always right, so users and siteverify were not affected. Only the portal and reports read the stale copy.
  
  - The central write now only applies a copy that is at least as new as the stored one.
  - The provider now reads `lastUpdatedTimestamp` back when it streams an update and bumps it on every update. Updates now clear `pendingStage` once they land. Before, every interactive record kept it.
  - The batch sweep now also resends interactive records that are still pending, as it already does for image, PoW and sessions. It only looks at records from the last 48 hours, so it doesn't resend the backlog older releases left flagged.
- 624db1a: Puzzle, icon-order and audio challenges are no longer padded.
- Updated dependencies [7a4767d]
- Updated dependencies [624db1a]
  - @prosopo/database@4.6.6
  - @prosopo/types-database@5.18.4
  - @prosopo/types@5.28.2
  - @prosopo/env@3.6.95
  - @prosopo/types-env@2.12.5
  - @prosopo/api@4.10.2
  - @prosopo/api-express-router@3.3.18
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.26
  - @prosopo/fingerprint@2.8.17
  - @prosopo/ipinfo@0.7.4
  - @prosopo/keyring@2.10.26
  - @prosopo/load-balancer@2.11.30
  - @prosopo/user-access-policy@3.16.2

## 5.29.1
### Patch Changes

- b2e3f27: Accept behavioural data up to 512 KB on captcha answers. The cap was 128 KB. A visitor who moves around the page for a while fills the widget's behaviour buffers, and the encrypted data then goes over 128 KB. Their image answer was rejected with a 400, and the widget started a new challenge straight away. They could not get past the captcha. On 9 Nov, 502 of the 537 rejected image answers in 24 hours were over the old cap. A full buffer is about 340 KB, so the new cap leaves room to spare.
  
  The provider now also logs refused captcha answers at info, with the error site and the length of each field, so the next cause like this shows up in the logs.
- Updated dependencies [b2e3f27]
  - @prosopo/types@5.28.1
  - @prosopo/api@4.10.1
  - @prosopo/api-express-router@3.3.17
  - @prosopo/common@3.3.2
  - @prosopo/database@4.6.5
  - @prosopo/datasets@3.2.25
  - @prosopo/env@3.6.94
  - @prosopo/fingerprint@2.8.16
  - @prosopo/ipinfo@0.7.3
  - @prosopo/keyring@2.10.25
  - @prosopo/load-balancer@2.11.29
  - @prosopo/types-database@5.18.3
  - @prosopo/types-env@2.12.4
  - @prosopo/user-access-policy@3.16.1

## 5.29.0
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

- 2732f63: Traffic filter name lists now match provider names whatever their punctuation, spacing or accents. An allowlist entry of `Example Hosting,Inc.` used to miss IPs that upstream reports as `Example Hosting , Inc.`, so users on one range of a provider were let through while users on another range of the same provider were still blocked. Names are now reduced to their letters and digits before comparing, with accents and full-width characters folded, so both spellings match. Names in non-Latin scripts still compare as before.
  
  `@prosopo/util` now exports `normaliseForMatching`, the helper that does this, so other code that compares free-text names can use the same rules.
- 196f2c0: IP validation no longer rejects real users whose address changes in two common, harmless ways between solving the captcha and the site verifying the token.
  
  A neighbouring address on the same network is now treated as a match: the same /64 for IPv6 (privacy addresses rotate inside it) or the same /24 for IPv4 (carrier NAT pools hand out neighbouring addresses). Before, any such change was rejected whenever the address's reputation score was at or above the threshold.
  
  An IPv4 address and an IPv6 address in the same country, with neither side a datacenter, VPN or proxy, now skip the ISP, city and distance rules. In some markets the IPv6 leg of a home connection is run by a different operator on a different ASN and geolocates to that operator's hub, so one user looked like an ISP change hundreds of kilometres away. The country and reputation rules still apply to these pairs.
- 6b8a477: Stop the job that copies captcha records to the central database from getting stuck on busy nodes.
  
  Each part of the job now stops when it reaches the end of the records waiting at that moment, instead of chasing new ones as they arrive. On a busy node it could spend over an hour on proof-of-work records and never reach sessions, so session results stopped reaching the central database.
  
  The job also no longer starts a second copy while the first is still running in the same process. The two copies shared one connection and closed it under each other, so most runs failed.
- Updated dependencies [2732f63]
- Updated dependencies [ef8cd40]
- Updated dependencies [fc89f02]
  - @prosopo/util@3.7.0
  - @prosopo/native-merkle@0.0.10
  - @prosopo/native-puzzle@0.1.6
  - @prosopo/user-access-policy@3.16.0
  - @prosopo/types@5.28.0
  - @prosopo/api@4.10.0
  - @prosopo/api-express-router@3.3.16
  - @prosopo/database@4.6.4
  - @prosopo/datasets@3.2.24
  - @prosopo/keyring@2.10.24
  - @prosopo/load-balancer@2.11.28
  - @prosopo/locale@3.14.3
  - @prosopo/logger@2.1.11
  - @prosopo/web-bot-auth@0.1.10
  - @prosopo/types-database@5.18.2
  - @prosopo/common@3.3.2
  - @prosopo/env@3.6.93
  - @prosopo/fingerprint@2.8.15
  - @prosopo/ipinfo@0.7.2
  - @prosopo/types-env@2.12.3
  - @prosopo/api-route@2.6.71
  - @prosopo/redis-client@1.0.48

## 5.28.1
### Patch Changes

- e1cb7f4: Icon order challenges can now be redrawn exactly, the way puzzle challenges already can.
  
  - The provider saves what it needs to redraw each icon order challenge on its record: the render seed, the frame geometry and the render settings (`render`).
  - `@prosopo/icon-order-assets/browser` is a new entry that rebuilds a challenge from those inputs without `sharp`, so the portal can show the image a visitor was served. It returns the frame and the target strip as SVG plus the grain to lay over the frame. Rasterised the same way, the frame matches the served one byte for byte.
  - `@prosopo/puzzle-assets/browser` also exports `hslToRgb` and the `Prng` type, which the new entry uses.
  
  The seed regenerates the answer too, so like the puzzle seeds it is never sent to a client.
- 213678a: A routing machine that sends a user from PoW to icon-order now actually serves them icon-order. Before, the provider dropped that escalation and let the PoW solve pass on its own, and the PoW widget ignored an icon-order escalation if one arrived. A site without the icon-order flag gets puzzle (or image) instead, as with any other disabled type.
  
  The missing-click and changed-IP checks also no longer replace a routed icon-order challenge with an image one.
- 7caad4c: Routing machines can now see which tier a site is on, and free-tier sites can be served icon order.
  
  - `RoutingMachineInput` has a `tier` field: the tier of the account that owns the site key. Machines get it on both the first request and after a PoW solve.
  - On free-tier sites, icon order counts as allowed unless the site's `captchaTypeFeatureFlags.iconOrder` is explicitly off. Paid sites keep it off unless the flag is on. Nothing serves icon order unless something asks for it, such as a routing rule or the site owner choosing it, so this changes nothing for a free site on its own.
  
  Together these let a routing rule send a share of free-tier traffic to icon order without turning the flag on for each site.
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
- a191c21: Move TODO and FIXME comments into GitHub issues. Comments that still help a reader now state the fact plainly and link the issue; lint suppressions give a real reason. No behaviour changes.
- Updated dependencies [e1cb7f4]
- Updated dependencies [7caad4c]
- Updated dependencies [6b96e77]
- Updated dependencies [a191c21]
  - @prosopo/icon-order-assets@0.2.6
  - @prosopo/puzzle-assets@0.2.7
  - @prosopo/types@5.27.0
  - @prosopo/types-database@5.18.1
  - @prosopo/database@4.6.3
  - @prosopo/util@3.6.1
  - @prosopo/util-crypto@13.6.5
  - @prosopo/audio-assets@0.2.6
  - @prosopo/api@4.9.2
  - @prosopo/api-express-router@3.3.15
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.23
  - @prosopo/env@3.6.92
  - @prosopo/fingerprint@2.8.14
  - @prosopo/ipinfo@0.7.1
  - @prosopo/keyring@2.10.23
  - @prosopo/load-balancer@2.11.27
  - @prosopo/types-env@2.12.2
  - @prosopo/user-access-policy@3.15.19
  - @prosopo/locale@3.14.2
  - @prosopo/logger@2.1.10
  - @prosopo/web-bot-auth@0.1.9
  - @prosopo/api-route@2.6.70
  - @prosopo/captcha-severity@1.4.0
  - @prosopo/redis-client@1.0.47

## 5.28.0
### Minor Changes

- d9520ea: The traffic filter's `abuser` category, its exceptions, the DNS-path signal and the IP validation rules now use the IP lookup's reputation score.
  
  - The IP lookup carries `reputationScore` and `reputationBand`. An address without a score never meets a threshold.
  - New settings: `trafficFilter.reputationScoreThreshold`, exception `minReputationScore`, and `ipValidationRules.reputationScoreThreshold`.
  - `abuserScoreThreshold`, `minAbuserScore` and `ipValidationRules.abuseScoreThreshold` are deprecated. Stored records still parse, and an exception that has only `minAbuserScore` keeps its current behaviour until it is updated.

### Patch Changes

- 65d87f2: Run decision machines in worker threads. A slow machine no longer holds up other requests, and the time limit now actually stops a machine that overruns.
- 1ba238e: Add `joinUrl` and `stripTrailingSlashes` to `@prosopo/util` and use them instead of each package's own slash handling, so a base URL ending in `/` no longer produces a `//` path.
- Updated dependencies [a85559d]
- Updated dependencies [d9520ea]
- Updated dependencies [1ba238e]
  - @prosopo/database@4.6.2
  - @prosopo/types-database@5.18.0
  - @prosopo/types@5.26.0
  - @prosopo/ipinfo@0.7.0
  - @prosopo/util@3.6.0
  - @prosopo/api@4.9.1
  - @prosopo/load-balancer@2.11.26
  - @prosopo/user-access-policy@3.15.18
  - @prosopo/web-bot-auth@0.1.8
  - @prosopo/env@3.6.91
  - @prosopo/types-env@2.12.1
  - @prosopo/api-express-router@3.3.14
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.22
  - @prosopo/fingerprint@2.8.13
  - @prosopo/keyring@2.10.22
  - @prosopo/locale@3.14.1
  - @prosopo/logger@2.1.9
  - @prosopo/api-route@2.6.69
  - @prosopo/redis-client@1.0.46

## 5.27.0
### Minor Changes

- b80b627: Decision machines can now act on repeated wild guesses at an interactive captcha.
  
  - Usage counters gain a `farMiss` kind. It is written per user account and per address when a puzzle answer lands well away from the slot, as opposed to a near miss.
  - A decision machine can export `requiredDecideCounters()` (named apart from the routing `requiredCounters()`, since one bundle serves both) and `requiresAccountSighting()`. At verification the provider reads what it asked for into `input.counters` and `input.accountSighting`. Anything that cannot be read is left out rather than passed as zero.
  - The reputation DB client reads `reputation.shared_reason` onto `IPInfoResult.sharedReason`. `IIpInfoService` gains `accountSighting(siteKey, account)`, which reads `GET /v1/account/{siteKey}/{account}` and has no answer for an unknown account, a 404 or an error.

### Patch Changes

- 007f43c: A puzzle served after a wrong answer is now judged on the device the failed solve showed, and an escalation's solve readings are no longer dropped.
  
  - After a wrong puzzle answer, the widget names the failed challenge in a new `retryOf` field on the next `/frictionless` request. `BotDetectionFunction` and `ProviderApi.getFrictionlessCaptcha` take it as a new trailing argument.
  - The provider carries the failed solve's device readings onto the new session only when its own record of that puzzle shows the same client: same site, user account and exact IP address, identical user agent and TLS fingerprint, and a solve that was submitted and failed. The readings come from that solve's own behavioural payload, and each failed puzzle can be followed once (`claimPuzzleCaptchaRetry`). Anything else is ignored.
  - `createSession` now persists `solveDevice`. It was missing from the session's field list, so a PoW escalation's solve readings never reached the challenge they were meant to size.
- ec54f21: The scheduled spam email domain sync now only writes domains that are not already stored. It used to upsert the whole list (about 225k domains) on every run, which rewrote every row and held Mongo write locks for around 8 seconds per batch on every provider at the same time, slowing requests on the hour. It now reads the stored domains with an index-only scan and upserts just the new ones.
  
  `bulkUpdateSpamEmailDomains` on the provider database is replaced by `insertMissingSpamEmailDomains(domains)`, which returns how many domains were added. The task records that count as `domainsAdded` alongside `domainsProcessed`. Domains that drop off the source lists are still kept, as before.
- Updated dependencies [b80b627]
- Updated dependencies [007f43c]
- Updated dependencies [ec54f21]
  - @prosopo/types@5.25.0
  - @prosopo/ipinfo@0.6.0
  - @prosopo/types-env@2.12.0
  - @prosopo/database@4.6.1
  - @prosopo/types-database@5.17.0
  - @prosopo/api@4.9.0
  - @prosopo/api-express-router@3.3.13
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.21
  - @prosopo/env@3.6.90
  - @prosopo/fingerprint@2.8.12
  - @prosopo/keyring@2.10.21
  - @prosopo/load-balancer@2.11.25
  - @prosopo/user-access-policy@3.15.17

## 5.26.2
### Patch Changes

- 91ef450: Decision machines checking a puzzle solve now receive the puzzle's start point (`puzzleOrigin`), target (`puzzleTarget`) and tolerance (`puzzleTolerance`), alongside the drag events they already get. Before, a rule could see the drag but not where it was meant to go.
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
- 7c58be4: Finish the puzzle refresh and switch-to-image work.
  
  - A user who switched their puzzle to an image now keeps the image when they refresh it. Before, a plain refresh handed the puzzle straight back.
  - That image now has a puzzle-piece button to go back to the puzzle. It is only offered on an image the user chose themselves, and only while going back would not run into the three-refresh limit. Going back only drops the user's choice: if routing would serve an image anyway, they still get the image.
  - A refresh only extends a chain started by the same user, IP and site, so nobody can borrow someone else's refresh count or switch.
  - Sites pinned to puzzle now record refreshes too. The three-refresh switch to image applies to them only when the superadmin puzzle-to-image switch is on, since they chose puzzle on purpose.
  - Routing machines now receive `input.refresh` (`count` and `afterMs`) on a refresh, so rules can act on how often and how fast a user refreshes.
  - New widget string `WIDGET.SWITCH_TO_PUZZLE`, translated into every locale. The puzzle's switch button is now a shared `mountChallengeSwitchButton` with an image or puzzle icon.
- cdea91f: Stop malformed input from turning into silent wrong values or unhandled throws. Numbers from env vars, headers, request fields and CLI flags are now parsed strictly: "12abc" is no longer read as 12, and an empty string is no longer read as 0. A bad request timestamp now gets a 400 response instead of a 500 or NaN. JSON reads name the file or source that was bad, and JSON writes no longer throw on bigints. Composite IP addresses and dates that cannot be read are now rejected instead of crashing or slipping through as an Invalid Date.
- f679760: Store the TLS handshake round trip on each session as `tlsHandshakeRttUs`.
  
  chaddy now sends `X-TLS-Handshake-Rtt-Us`: the time from the server's handshake reply to the client's answer, in microseconds. The provider reads it with the other raw TLS signals, saves it on the session and passes it to decision machines. Until now we only had the TCP round trip (`synackNs` to `ackNs`), which can come from a different machine to the one that does TLS.
  
  The old `chelloToHandshakeUs` is not a handshake time. chaddy takes it when each request arrives, so on a reused connection it is really the connection's age (median about 2 seconds). This change leaves it as it is.
- cf9a1bb: Add a `pass` action to the traffic filter, so a policy can act on only part of a category.
  
  `pass` takes no decision: the IP is treated as if its category had no policy, and the site's own settings decide the captcha. It can be a category's action or an exception's. It's the least harsh action, so any other matching exception wins over it, whatever their order. Like a missing policy, a category on `pass` still owns the IP, so lower categories are not consulted.
  
  Two examples:
  
  - `proxy: pass` with an exception `inMarket: false → challenge (puzzle)`: proxies outside the market get the puzzle, and the rest are left to the site's settings.
  - `proxy: block` with an exception `mobile: true → pass`: proxies are blocked except on carrier networks, which are left to the site's settings.
  
  Protect's traffic filter gains the same action, so both products take the same inputs.
  
  Tests: five new cases in `checkTrafficFilter.unit.test.ts` cover `pass` as a category action, a matching exception winning over it, `pass` as an exception, losing to another matching exception regardless of order, and a lower category not being consulted.
- Updated dependencies [91ef450]
- Updated dependencies [f31105a]
- Updated dependencies [7c58be4]
- Updated dependencies [c12d199]
- Updated dependencies [cdea91f]
- Updated dependencies [f679760]
- Updated dependencies [cf9a1bb]
- Updated dependencies [cdea91f]
- Updated dependencies [ec4ed10]
  - @prosopo/types@5.24.0
  - @prosopo/database@4.6.0
  - @prosopo/api@4.8.7
  - @prosopo/locale@3.14.0
  - @prosopo/audio-assets@0.2.5
  - @prosopo/datasets@3.2.20
  - @prosopo/ipinfo@0.5.3
  - @prosopo/logger@2.1.8
  - @prosopo/puzzle-assets@0.2.6
  - @prosopo/user-access-policy@3.15.16
  - @prosopo/util-crypto@13.6.4
  - @prosopo/web-bot-auth@0.1.7
  - @prosopo/types-database@5.16.2
  - @prosopo/util@3.5.0
  - @prosopo/api-express-router@3.3.12
  - @prosopo/common@3.3.2
  - @prosopo/env@3.6.89
  - @prosopo/fingerprint@2.8.11
  - @prosopo/keyring@2.10.20
  - @prosopo/load-balancer@2.11.24
  - @prosopo/types-env@2.11.35
  - @prosopo/api-route@2.6.68
  - @prosopo/redis-client@1.0.45
  - @prosopo/icon-order-assets@0.2.5

## 5.26.1
### Patch Changes

- bea67d6: Decide whether a visitor is on a phone in one place, from the same inputs, wherever the provider needs to know.
  
  Frictionless routing, post-PoW routing, the decision machines, puzzle sizing on escalation and puzzle issuance each built that verdict themselves, and fed it different evidence. Post-PoW routing judged the device before the solve was decrypted, so the touch readings the solve carried never counted, while the escalation that followed judged it again with them included. They now share `deriveDevice`, which takes the user agent, client hints, IP lookup, packet size, in-app flag and, wherever a solve exists, what that solve said about the input device. Post-PoW routing computes it once and the escalation reuses it. An escalated session keeps the solve's two device readings, so a puzzle issued for it judges the same device.
  
  An iPad that sends a Mac user agent but taps with a finger can now be recognised from its taps after a solve. The weighing itself is unchanged: a touchscreen laptop, or a phone browser asking for the desktop site, still counts as a desktop.
- Updated dependencies [bea67d6]
  - @prosopo/types@5.23.1
  - @prosopo/types-database@5.16.1
  - @prosopo/api@4.8.6
  - @prosopo/api-express-router@3.3.11
  - @prosopo/common@3.3.2
  - @prosopo/database@4.5.1
  - @prosopo/datasets@3.2.19
  - @prosopo/env@3.6.88
  - @prosopo/fingerprint@2.8.10
  - @prosopo/ipinfo@0.5.2
  - @prosopo/keyring@2.10.19
  - @prosopo/load-balancer@2.11.23
  - @prosopo/types-env@2.11.34
  - @prosopo/user-access-policy@3.15.15

## 5.26.0
### Minor Changes

- ae0fc8d: The frictionless response carries a second observation URL, `dns_asset_url`, on the same per-session host as `dns_url`. The widget loads it as an image after sending the existing `dns_url` request.
  
  The DNS sidecar reports the hit like any other. The provider recognises the asset URL's path and records `dnsEvent.assetSeen: true` on the session, leaving the main beacon's `peerIp` and `pathValid` untouched. The sidecar needs no change.
  
  The two beacon requests now go through one function in the widget, instead of the same `fetch` being copied in two places.

### Patch Changes

- Updated dependencies [ae0fc8d]
- Updated dependencies [77fdb57]
  - @prosopo/types@5.23.0
  - @prosopo/types-database@5.16.0
  - @prosopo/database@4.5.0
  - @prosopo/api@4.8.5
  - @prosopo/api-express-router@3.3.10
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.18
  - @prosopo/env@3.6.87
  - @prosopo/fingerprint@2.8.9
  - @prosopo/ipinfo@0.5.1
  - @prosopo/keyring@2.10.18
  - @prosopo/load-balancer@2.11.22
  - @prosopo/types-env@2.11.33
  - @prosopo/user-access-policy@3.15.14

## 5.25.0
### Minor Changes

- 8bf0957: The IP lookup now reads a detector risk for the address (a number from 0 to 1, or nothing when there is no evidence) and keeps it on the lookup result, so it is saved with the session's IP info and written to the frictionless decision log next to the session's own bot score.
  
  Sites get a new setting, `ipDetectorRiskWeight` (0 to 1, default 0). When it is above 0, the frictionless flow adds weight × risk to the bot score, capped at 1, before comparing it with the site's thresholds. It can only change which challenge is served; it never blocks. The amount added is recorded in the session's score components, and the log shows the score before and after. At the default of 0 nothing changes.

### Patch Changes

- Updated dependencies [e6b2206]
- Updated dependencies [8bf0957]
- Updated dependencies [11a38cc]
  - @prosopo/user-access-policy@3.15.13
  - @prosopo/types@5.22.0
  - @prosopo/types-database@5.15.0
  - @prosopo/ipinfo@0.5.0
  - @prosopo/database@4.4.4
  - @prosopo/api@4.8.4
  - @prosopo/api-express-router@3.3.9
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.17
  - @prosopo/env@3.6.86
  - @prosopo/fingerprint@2.8.8
  - @prosopo/keyring@2.10.17
  - @prosopo/load-balancer@2.11.21
  - @prosopo/types-env@2.11.32

## 5.24.0
### Minor Changes

- b18a733: Routing machines now see which detectors fired, as `raw.triggeredDetectors`.
  
  The provider already stored the triggered detectors on the session but never passed them to the routing machine, so a routing rule could not act on a single detector. They are now passed on the first request, on the post-PoW route and on the dedup replay. On the last two they come from the stored session.
- fb7e3ec: A traffic-filter exception can now be conditioned on whether the IP is on a mobile network (`mobile: true` or `mobile: false`). This lets a site block high-scoring proxies everywhere except on carrier networks, where one shared address carries real phones alongside the rented SIMs that put it on proxy lists.
- 25a151e: Every traffic-filter category (VPN, proxy, Tor, abuser, datacenter, mobile, satellite, crawler) now has the same two name lists. `nameAllowlist` takes a matching network out of that category, for example letting "VPN by Google" past a VPN block. `nameDenylist` keeps a matching network in that category even when it would otherwise be let out. Until now only the datacenter category had these lists. The old top-level `datacenterNameAllowlist` and `datacenterNameDenylist` still work and count as the datacenter category's lists. iCloud Private Relay is let through by every category except Tor unless a site denylists it.

### Patch Changes

- 3815778: iCloud Private Relay users are no longer blocked by a site's VPN or proxy rule. Our IP data provider has started marking some Private Relay addresses as VPNs, so sites that block VPNs were turning away ordinary iPhone users. Private Relay addresses are now exempt from every traffic-filter category except Tor, unless the site owner names Private Relay in `datacenterNameDenylist`.
- Updated dependencies [b18a733]
- Updated dependencies [fb7e3ec]
- Updated dependencies [25a151e]
  - @prosopo/types@5.21.0
  - @prosopo/types-database@5.14.0
  - @prosopo/api@4.8.3
  - @prosopo/api-express-router@3.3.8
  - @prosopo/common@3.3.2
  - @prosopo/database@4.4.3
  - @prosopo/datasets@3.2.16
  - @prosopo/env@3.6.85
  - @prosopo/fingerprint@2.8.7
  - @prosopo/ipinfo@0.4.29
  - @prosopo/keyring@2.10.16
  - @prosopo/load-balancer@2.11.20
  - @prosopo/types-env@2.11.31
  - @prosopo/user-access-policy@3.15.12

## 5.23.2
### Patch Changes

- Updated dependencies [23ef59a]
- Updated dependencies [b52263f]
  - @prosopo/types@5.20.2
  - @prosopo/api-express-router@3.3.7
  - @prosopo/api@4.8.2
  - @prosopo/common@3.3.2
  - @prosopo/database@4.4.2
  - @prosopo/datasets@3.2.15
  - @prosopo/env@3.6.84
  - @prosopo/fingerprint@2.8.6
  - @prosopo/ipinfo@0.4.28
  - @prosopo/keyring@2.10.15
  - @prosopo/load-balancer@2.11.19
  - @prosopo/types-database@5.13.2
  - @prosopo/types-env@2.11.30
  - @prosopo/user-access-policy@3.15.11
  - @prosopo/api-route@2.6.67
  - @prosopo/audio-assets@0.2.4
  - @prosopo/captcha-severity@1.4.0
  - @prosopo/icon-order-assets@0.2.4
  - @prosopo/locale@3.13.2
  - @prosopo/logger@2.1.7
  - @prosopo/puzzle-assets@0.2.5
  - @prosopo/redis-client@1.0.44
  - @prosopo/util@3.4.0
  - @prosopo/util-crypto@13.6.3
  - @prosopo/web-bot-auth@0.1.6

## 5.23.1
### Patch Changes

- Updated dependencies [f019ec4]
  - @prosopo/types@5.20.1
  - @prosopo/api@4.8.1
  - @prosopo/api-express-router@3.3.6
  - @prosopo/common@3.3.2
  - @prosopo/database@4.4.1
  - @prosopo/datasets@3.2.14
  - @prosopo/env@3.6.83
  - @prosopo/fingerprint@2.8.5
  - @prosopo/ipinfo@0.4.27
  - @prosopo/keyring@2.10.14
  - @prosopo/load-balancer@2.11.18
  - @prosopo/types-database@5.13.1
  - @prosopo/types-env@2.11.29
  - @prosopo/user-access-policy@3.15.10

## 5.23.0
### Minor Changes

- 78107d9: Record the fingerprint summary, and with it the device bucket, for every captcha type rather than only PoW.
  
  The proof of fingerprint was only built by the PoW widget and only read when a PoW solution was submitted, so sessions served a puzzle or an image never had a bucket. About half of puzzle drags could only be given one by finding a PoW the same account had solved.
  
  The widget now sends the proof with the frictionless request, best-effort and capped at a second so it never delays the captcha. The provider verifies and summarises it once, stores the summary on the session, and the PoW, puzzle and image records copy it from there. Escalation sessions inherit it. A proof sent with a PoW solution still replaces the one from the frictionless request.
  
  The summary is only recorded at the frictionless step, not passed to the routing machine there, so existing `deviceBucket` counter rules keep firing where they did before.

### Patch Changes

- 736e988: Client captcha requests are now refused when the site key in the request body differs from the `prosopo-site-key` header. The allowed-domain check reads the header, but the captcha handlers act on the site key in the body, so a page on one site could send its own site key in the header and another site's key in the body and get that other site's challenges without its domain being allowed. The same gap let the reserved test site keys, which skip the domain check, carry any site's key in the body.
- ab3c124: Bump undici from 8.12.0 to 8.12.2
- 1966fc1: Bump the npm-minor-and-patch group across 1 directory with 15 updates
- c69b636: Decision machines now get `dnsSidecarHealthy`. It is `true` when the provider got an authenticated DNS event batch in the last 5 minutes. Rules that deny on a missing `dnsEvent` can check it first, so a broken DNS sidecar (e.g. an expired admin JWT) no longer denies every real user.
- d6cc6fe: Pages with more than one widget no longer make every widget after the first fail with `No session found`. The provider hands the same live session to every /frictionless call from one user, IP and site key, and the first challenge used it up, so each later widget got a 400 and had to fetch a new session; clicking several at once could run a widget out of retries and reset it. Each widget now sends a slot number (0, 1, 2, … in page order, capped at 15) and the provider keeps one session per slot. The first widget keeps the old dedup key, so single-widget pages are unchanged, and a reload still reuses each widget's own session.
- 7cabc96: IP validation no longer reports an ISP change when the two addresses share an ASN. Dual-stack users whose IPv6 is delivered by a wholesaler under a different company name (e.g. KDDI customers in Japan, whose IPv6 block is named "Japan Internet Xing") were being rejected with `FAILED_IP_VALIDATION` on sites with `ispChangeAction: reject`. A matching provider name still counts as the same ISP, so operators that use separate ASNs for IPv4 and IPv6 keep passing.
- 3473baf: Add a robustness fuzzer for the provider's client and verify API at `packages/provider/src/tests/fuzz/apiFuzz.ts`. Point it at a disposable provider and it sends every endpoint malformed bodies: wrong types, numeric extremes, NUL and lone-surrogate strings, prototype keys, Mongo operators, 4000-deep nesting and arrays that fill the 1MB body limit. It then replays the heaviest of those in concurrent bursts. While it runs it times `/healthz` to catch event-loop stalls and samples the provider's memory to spot steady growth. It exits non-zero if any request gets a 5xx or no response.
- 77bd891: The provider accepts an `x-prosopo-integration` request header, which names the platform that embedded the widget (e.g. `mc4wp`). It is saved on the session with the other request headers and added to the provider's request logs as `integration`. The widget does not send it yet; this has to be deployed to providers first, because browsers block a header the provider does not allow.
- cb7db6c: Accept the Web Bot Auth signatures that ChatGPT and Google's agents actually send. ChatGPT signs `@method` as well as `@authority`, and Google signs `@target-uri`, `@method` and one member of its `Signature-Agent` dictionary (`"signature-agent";key="g"`). The verifier only knew `@authority` and the whole `signature-agent` header, so every request from both was rejected as `bad-signature` — about 1,300 in the week to 2026-10-27 — and went through the ordinary captcha instead of the site's agent rules.
  
  The verifier now handles `@method`, `@target-uri`, `@path` and the `key` parameter. A signature covering anything else is rejected as `unsupported-component` rather than `bad-signature`, so the log says which it was.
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
- Updated dependencies [cb7db6c]
- Updated dependencies [76b6edd]
  - @prosopo/api-express-router@3.3.5
  - @prosopo/api-route@2.6.67
  - @prosopo/audio-assets@0.2.4
  - @prosopo/common@3.3.2
  - @prosopo/datasets@3.2.13
  - @prosopo/fingerprint@2.8.4
  - @prosopo/icon-order-assets@0.2.4
  - @prosopo/keyring@2.10.13
  - @prosopo/load-balancer@2.11.17
  - @prosopo/locale@3.13.2
  - @prosopo/logger@2.1.7
  - @prosopo/puzzle-assets@0.2.5
  - @prosopo/redis-client@1.0.44
  - @prosopo/types@5.20.0
  - @prosopo/types-database@5.13.0
  - @prosopo/user-access-policy@3.15.9
  - @prosopo/util@3.4.0
  - @prosopo/util-crypto@13.6.3
  - @prosopo/database@4.4.0
  - @prosopo/api@4.8.0
  - @prosopo/web-bot-auth@0.1.6
  - @prosopo/env@3.6.82
  - @prosopo/captcha-severity@1.4.0
  - @prosopo/ipinfo@0.4.26
  - @prosopo/types-env@2.11.28

## 5.22.0
### Minor Changes

- 915f30b: Traffic filter categories can now have exceptions. An exception matches visitors by country, by whether their country is inside or outside the account's market, by a minimum abuser score, or any mix of these. It then replaces the category's block or challenge action. When several exceptions match, the harshest wins: a block beats any challenge, and a stricter captcha beats a milder one. So the order of the list does not matter. For example, block proxies, but challenge those from the account's market unless their abuser score is at least 0.5.
  
  The account's market countries now travel to providers inside each site's traffic filter, including when a provider pulls updated sites from the portal database. An exception that depends on the market never matches while the account has no market set.
  
  `@prosopo/captcha-severity` gains `policyHarshness` and `harshestPolicy`. They rank a policy that may block, and the access rules now use them too, with the same ordering as before.

### Patch Changes

- 870fab7: An image challenge request now has its captcha type checked before its `datasetId`. Since 3.9.1 the unknown-dataset check (`INVALID_REQUEST:PROV-94`) ran first, so a site key that serves another captcha type got "Unknown dataset" instead of `INCORRECT_CAPTCHA_TYPE` whenever it sent an unknown `datasetId`. That broke the demo monitor, which uses exactly that answer to tell which captcha type a key serves, and it has reported every demo as broken since the 3.9.1 deploy.
- 2086040: Each kind of build now writes to its own folder under dist: dist/esm (vite ESM), dist/cjs (vite CommonJS), dist/types (declarations), dist/tsc (plain tsc), dist/bundle and dist/bundle-webpack (bundles) and dist/native (the Rust addons). Turbo caches each folder separately, so building one variant no longer overwrites or invalidates another. Package exports point at the new folders; anything importing a file from dist by path has to add the variant folder.
  
  The Rust addons are no longer committed. They are built into dist/native, in debug for development and tests and fully optimised when NODE_ENV=production, so building them now needs a Rust toolchain.
  
  Code that found the repo root or its certificates by climbing a fixed number of folders up from its own file now starts from its package's folder instead (new `packageDir` in @prosopo/util/node). The fixed count stopped working once the build output moved one folder deeper.
- Updated dependencies [f9c3fc3]
- Updated dependencies [2086040]
- Updated dependencies [915f30b]
  - @prosopo/native-ja4@0.0.10
  - @prosopo/native-merkle@0.0.9
  - @prosopo/native-puzzle@0.1.5
  - @prosopo/api-express-router@3.3.4
  - @prosopo/api@4.7.7
  - @prosopo/api-route@2.6.66
  - @prosopo/audio-assets@0.2.3
  - @prosopo/captcha-severity@1.4.0
  - @prosopo/common@3.3.1
  - @prosopo/database@4.3.0
  - @prosopo/datasets@3.2.12
  - @prosopo/env@3.6.81
  - @prosopo/fingerprint@2.8.3
  - @prosopo/icon-order-assets@0.2.3
  - @prosopo/ipinfo@0.4.25
  - @prosopo/keyring@2.10.12
  - @prosopo/load-balancer@2.11.16
  - @prosopo/locale@3.13.1
  - @prosopo/logger@2.1.6
  - @prosopo/puzzle-assets@0.2.4
  - @prosopo/redis-client@1.0.43
  - @prosopo/types-database@5.12.0
  - @prosopo/types-env@2.11.27
  - @prosopo/types@5.19.0
  - @prosopo/user-access-policy@3.15.8
  - @prosopo/util-crypto@13.6.2
  - @prosopo/util@3.3.17
  - @prosopo/web-bot-auth@0.1.5

## 5.21.1
### Patch Changes

- 5c9792b: Stop the puzzle burying the background under decoys, especially on phones.
  
  The difficulty ladder draws `decoyCount` and `pieceScale` from a band independently — one in `samplePuzzleDifficulty`, the other in the renderer's own piece-size draw — so nothing tied how many decoys there were to how big they were. Ten decoys against a 126px piece is a different puzzle from ten against a 42px one, and a level was not monotonic in what the user actually saw: at the current bands a level-0 render could be crowded roughly seven times harder than a level-3 one.
  
  Touch was worse rather than better. `easePieceScaleForTouch` raises the piece-scale floor so a finger cannot hide the piece, but it left the decoy count alone — bigger decoys in the same number is strictly more crowding. At level 4 the *minimum* coverage on a touch device was 1.56x the background area, so every render was a pile of overlapping pieces no one could read.
  
  The decoy count is now trimmed against the piece size actually drawn, so the decoys cannot cover more of the background than a ceiling allows. Touch takes a lower ceiling than desktop, which is what makes easing for touch help instead of hurt. The cap only ever reduces the count, so no render becomes harder than the ladder intended, and a count already inside the ceiling is untouched — a render drawn near the middle of any level is unaffected and only the crowded corner is trimmed.
  
  The trimmed count is what gets rendered *and* what is written to `render.settings.decoyCount` on the challenge record, so a replay reproduces the puzzle the user saw. The browser renderer takes the count as an input rather than deriving it, so the node and JS paths stay in step without a change to `@prosopo/puzzle-assets`.
- 4201cf0: The provider now logs `Detector bundle assigned` with the `bundleId`, its `release` and the `detectorSessionId` every time `detector/assign` hands out a bundle. Before this nothing recorded which bundle went out, so after a harvest we could only estimate how much of the pool had leaked.

## 5.21.0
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

- d02b3bc: The image challenge endpoint now answers 400 `INVALID_REQUEST` when the caller sends a `datasetId` that is not a stored dataset: an unknown hex id, a non-hex string or a byte array. Before, the id was only looked up once challenge generation had started, so a bad id came back as a 500. The response does not echo the id. If looking up the dataset fails for another reason, such as the database being unreachable, the endpoint still returns 500. Requests that leave `datasetId` out still use the provider's default dataset.
  
  `getDatasetDetails` now throws `RECORD_NOT_FOUND` rather than `DB_QUERY_FAILED` when no dataset matches, so a missing dataset can be told apart from a failed query.
- Updated dependencies [d02b3bc]
- Updated dependencies [b460b0b]
- Updated dependencies [937f441]
- Updated dependencies [159766a]
  - @prosopo/database@4.2.10
  - @prosopo/locale@3.13.0
  - @prosopo/native-puzzle@0.1.4
  - @prosopo/types@5.18.0
  - @prosopo/env@3.6.80
  - @prosopo/api-express-router@3.3.3
  - @prosopo/types-database@5.11.2
  - @prosopo/api@4.7.6
  - @prosopo/common@3.3.0
  - @prosopo/datasets@3.2.11
  - @prosopo/fingerprint@2.8.2
  - @prosopo/ipinfo@0.4.24
  - @prosopo/keyring@2.10.11
  - @prosopo/load-balancer@2.11.15
  - @prosopo/types-env@2.11.26
  - @prosopo/user-access-policy@3.15.7

## 5.20.2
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
  - @prosopo/api-express-router@3.3.2

## 5.20.1
### Patch Changes

- Updated dependencies [49892fc]
  - @prosopo/locale@3.12.1
  - @prosopo/api-express-router@3.3.1
  - @prosopo/types@5.17.1
  - @prosopo/types-database@5.11.1
  - @prosopo/api@4.7.5
  - @prosopo/common@3.3.0
  - @prosopo/database@4.2.9
  - @prosopo/datasets@3.2.10
  - @prosopo/env@3.6.79
  - @prosopo/fingerprint@2.8.1
  - @prosopo/ipinfo@0.4.23
  - @prosopo/keyring@2.10.10
  - @prosopo/load-balancer@2.11.14
  - @prosopo/types-env@2.11.25
  - @prosopo/user-access-policy@3.15.6

## 5.20.0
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
- 22f0721: The image, PoW and puzzle solution-submit endpoints now answer 401 `UNAUTHORIZED` when the user or provider signature in the body is empty, not hex, the wrong length, or signed by the wrong key. Before, a signature that could not be decoded threw inside the signature check, and the handlers wrapped every error, including the 401 for a wrong signer, in a 500. Anyone could send these and inflate the provider's 500 rate. Any other client error raised while handling a submission now keeps its own 4xx status too; genuine server faults still return 500 and are still logged.
- 860948c: Server-side verify (what siteverify calls) now does far less waiting. A PoW verify used to make about 19 database and ip-lookup calls one after another; it now makes about 6, and a rejected verify fewer. Changes:
  
  - The ip lookup that runs on every request is skipped on verify routes. Nothing on verify used it, and the caller there is the site's server, not the user.
  - The session record is read once instead of twice, and the client record once instead of twice.
  - DNS enrichment and the user's ip lookup run alongside the access-rule check instead of after it. The ip lookup is skipped once a check has already failed.
  - The verify answers without waiting for its two bookkeeping writes, unless 500 are already waiting, so a slow database cannot pile them up in memory. The single-use claim is still made before anything else, so a token still verifies only once.
  - Decision-machine artifacts are cached per process. They were cached per request, so every verify read them from Mongo. Saving or deleting a machine clears the cache.
  - Client records are cached for 30 seconds and the cache is cleared by every client-record write in the process.
  - Successful ip lookups are cached for 10 minutes, so an address is not looked up twice in one verify, or again at verify after the challenge looked it up.
- Updated dependencies [5bc4eba]
- Updated dependencies [46b97b7]
- Updated dependencies [d2148c8]
- Updated dependencies [2bcf2fe]
- Updated dependencies [860948c]
  - @prosopo/web-bot-auth@0.1.4
  - @prosopo/api@4.7.4
  - @prosopo/api-express-router@3.3.0
  - @prosopo/api-route@2.6.65
  - @prosopo/audio-assets@0.2.2
  - @prosopo/captcha-severity@1.3.3
  - @prosopo/common@3.3.0
  - @prosopo/database@4.2.8
  - @prosopo/datasets@3.2.9
  - @prosopo/env@3.6.78
  - @prosopo/fingerprint@2.8.0
  - @prosopo/icon-order-assets@0.2.2
  - @prosopo/ipinfo@0.4.22
  - @prosopo/keyring@2.10.9
  - @prosopo/load-balancer@2.11.13
  - @prosopo/locale@3.12.0
  - @prosopo/logger@2.1.5
  - @prosopo/native-ja4@0.0.9
  - @prosopo/native-merkle@0.0.8
  - @prosopo/native-puzzle@0.1.3
  - @prosopo/puzzle-assets@0.2.3
  - @prosopo/redis-client@1.0.42
  - @prosopo/types@5.17.0
  - @prosopo/types-database@5.11.0
  - @prosopo/types-env@2.11.24
  - @prosopo/user-access-policy@3.15.5
  - @prosopo/util@3.3.16
  - @prosopo/util-crypto@13.6.1

## 5.19.4
### Patch Changes

- 5421e87: Follow-up to the mobile puzzle sizing. The easier placement target and larger
  piece now need a device signal behind them, not just the platform the request
  header claims. The difficulty ladder is unchanged.
  
  A mobile-carrier address and a small packet size were also counted as two
  separate pieces of evidence when the second mostly follows from the first. They
  now count once between them, which stops a laptop tethered to a phone adding up
  to a phone.
- a00fb86: Make the puzzle easier to solve on a phone.
  
  Two changes. First, how we work out whether the user is on a phone at all: it
  used to be read off the IP's mobile-carrier flag, which says what network the
  address is on and not what device is holding it, so every phone on home Wi-Fi
  or behind a VPN counted as a desktop. It is now weighed across everything the
  request carries — the User-Agent, the `Sec-CH-UA-Mobile` and
  `Sec-CH-UA-Platform` client hints, the carrier flag, the connection's MSS, the
  in-app-browser flag, and the touch readings that arrive with a solved
  challenge. Signals that disagree cancel out, so a desktop browser claiming a
  phone's User-Agent still counts as a desktop, and a touchscreen laptop is no
  longer mistaken for a phone.
  
  Second, a phone is never asked for a placement more accurate than a fingertip
  can give, nor handed a piece smaller than a fingertip covers. Both are applied
  when the challenge is cut, so they hold whichever route set the difficulty —
  the site's own setting, a traffic-filter policy, a routing machine, or
  automatic escalation.
- Updated dependencies [a00fb86]
  - @prosopo/captcha-severity@1.3.2

## 5.19.3
### Patch Changes

- ebcd4ed: Bound automatic puzzle difficulty escalation, and record the level a session was
  given so it can be read back from the session record.
- 3c5d196: Make the Web Bot Auth agent pass work end to end. Driving a signing agent through the demo site turned up six things that stopped an allowed agent getting through, or let a blocked one past:
  
  - A site set to a fixed captcha type (PoW, image, puzzle, icon order), or a provider with no detector bundles, served its challenge before the signature was checked. A verified agent's Allow and Block rules are now applied first.
  - An agent with an existing challenge session for the same user, IP and site got that session back. A matching Allow rule now replaces it with a fresh authenticated session.
  - An agent whose page sent no detector token failed with "Failed to store session". The session now gets a generated token, the way the other no-detector paths do.
  - A provider that sees clients as IPv4-mapped IPv6 (`::ffff:1.2.3.4`) rejected every verify, because the site forwards the plain `1.2.3.4`. The IP check now treats the two as the same address.
  - Deleting or filtering access rules by `webBotAuthAgent` sent Redis an unescaped URL, which is a query syntax error, so nothing was deleted. Removing an Agent Trust rule in the portal left it in force.
  - The widget issued the token at page load and never refreshed it. In invisible mode it drew the badge and fired the callback before the user did anything; it now draws nothing and issues the token on execute(). In both modes the pass now expires and renews like a solved PoW, so an agent that takes more than three minutes to fill a form no longer fails with "not recent".
  
  Rejected signatures are now logged with the reason.
- Updated dependencies [ebcd4ed]
- Updated dependencies [b6e9459]
- Updated dependencies [3c5d196]
  - @prosopo/captcha-severity@1.3.1
  - @prosopo/locale@3.11.1
  - @prosopo/user-access-policy@3.15.4
  - @prosopo/api-express-router@3.2.9
  - @prosopo/common@3.2.3
  - @prosopo/types@5.16.3
  - @prosopo/types-database@5.10.6
  - @prosopo/database@4.2.7
  - @prosopo/api@4.7.3
  - @prosopo/api-route@2.6.64
  - @prosopo/audio-assets@0.2.1
  - @prosopo/datasets@3.2.8
  - @prosopo/env@3.6.77
  - @prosopo/icon-order-assets@0.2.1
  - @prosopo/ipinfo@0.4.21
  - @prosopo/keyring@2.10.8
  - @prosopo/load-balancer@2.11.12
  - @prosopo/logger@2.1.4
  - @prosopo/puzzle-assets@0.2.2
  - @prosopo/redis-client@1.0.41
  - @prosopo/types-env@2.11.23
  - @prosopo/util@3.3.15
  - @prosopo/util-crypto@13.6.0
  - @prosopo/web-bot-auth@0.1.3

## 5.19.2
### Patch Changes

- 24e89e1: The provider's Rust puzzle background generator now applies the same colour-blindness contrast check as the JS reference: when a palette is too flat for colour-blind users, it redraws it with a wider lightness range. It used to skip this, so about 1 in 60 backgrounds came out differently from the JS version. Those puzzles couldn't be replayed in the portal, and they missed the contrast floor. It's also why the puzzleRenderer replay test failed now and then.
- Updated dependencies [24e89e1]
- Updated dependencies [49e9385]
- Updated dependencies [03df637]
  - @prosopo/native-puzzle@0.1.2
  - @prosopo/locale@3.11.0
  - @prosopo/api-express-router@3.2.8
  - @prosopo/types@5.16.2
  - @prosopo/common@3.2.2
  - @prosopo/types-database@5.10.5
  - @prosopo/api@4.7.2
  - @prosopo/database@4.2.6
  - @prosopo/datasets@3.2.7
  - @prosopo/env@3.6.76
  - @prosopo/ipinfo@0.4.20
  - @prosopo/keyring@2.10.7
  - @prosopo/load-balancer@2.11.11
  - @prosopo/types-env@2.11.22
  - @prosopo/user-access-policy@3.15.3

## 5.19.1
### Patch Changes

- Updated dependencies [e841741]
  - @prosopo/locale@3.10.1
  - @prosopo/api-express-router@3.2.7
  - @prosopo/common@3.2.1
  - @prosopo/types@5.16.1
  - @prosopo/types-database@5.10.4
  - @prosopo/database@4.2.5
  - @prosopo/datasets@3.2.6
  - @prosopo/env@3.6.75
  - @prosopo/keyring@2.10.6
  - @prosopo/load-balancer@2.11.10
  - @prosopo/user-access-policy@3.15.2
  - @prosopo/api@4.7.1
  - @prosopo/ipinfo@0.4.19
  - @prosopo/types-env@2.11.21

## 5.19.0
### Minor Changes

- f8eddf7: Image challenges now send each label's key (`targetKey`) and English text (`targetEn`) beside the translated `target`, and say which `language` they were translated into. Error responses add `messageEn` when the widget has no text of its own for the error's key. All new fields are additive. New `englishText(key)` in `@prosopo/locale`.

### Patch Changes

- aec7857: Type-check translation keys on the server and every language file.
  
  - `req.t` and `req.i18n.t` only accept keys from the English catalogue, so a typo fails to compile.
  - New `TargetKey`, `targetKeys` and `isTargetKey` for image labels. An image label with no translation now shows the English label (and logs a warning) instead of the raw `TARGET.<label>` key.
  - Every language file must have the English file's keys, checked by `typecheck`.
  - `@prosopo/server` returns the key instead of `undefined` for its status text when i18next is not initialised.
  - Removed the last `@ts-ignore` in `@prosopo/locale`.
- 0bd0230: The widget bundle no longer contains the English image labels and server error strings. `ProsopoError` used to check message keys against every English catalogue, which pulled all of them into the widget. It now asks the i18n instance it was given (`exists`). The server-only key helpers (`isTranslationKey`, `isTargetKey`, `englishText`) moved to their own module.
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
  - @prosopo/api-express-router@3.2.6
  - @prosopo/api@4.7.0
  - @prosopo/types-database@5.10.3
  - @prosopo/database@4.2.4
  - @prosopo/datasets@3.2.5
  - @prosopo/env@3.6.74
  - @prosopo/ipinfo@0.4.18
  - @prosopo/keyring@2.10.5
  - @prosopo/load-balancer@2.11.9
  - @prosopo/types-env@2.11.20
  - @prosopo/user-access-policy@3.15.1

## 5.18.0
### Minor Changes

- 460ca67: Global access rules can now name clients they don't apply to.
  
  A rule with no `clientId` used to apply to every site with no exceptions, so the only way to spare one customer from a platform-wide ban was to delete the ban for everyone. Rules now take an optional `excludedClientIds` list. A request from a listed site skips that global rule, while the site's own rules and every other site are unaffected. The insert API accepts the list on a rule group.
  
  `rankCandidateRules` drops a global rule for the clients it lists; the Redis lookup still fetches it, because negating the list inside the lookup's union is mis-evaluated by RediSearch 2.8 and can drop unrelated global rules. The list is left out of the rule's key hash, so changing the list rewrites the same rule instead of leaving the old version enforcing the old list. Re-pushing a rule without a list clears any list it had.
  
  Providers that predate this change ignore the field and treat the rule as a plain global rule. Deploy the providers before anything starts writing exclusions, or the excluded sites stay blocked until they are updated.

### Patch Changes

- Updated dependencies [460ca67]
  - @prosopo/user-access-policy@3.15.0
  - @prosopo/database@4.2.3
  - @prosopo/types-database@5.10.2
  - @prosopo/env@3.6.73
  - @prosopo/types-env@2.11.19
  - @prosopo/api-express-router@3.2.5

## 5.17.1
### Patch Changes

- 1f36456: Roll up the open Dependabot updates: 25 minor and patch bumps, sharp 0.35.5, pbkdf2 3.1.7, smoldot 3.6.0, and two GitHub Actions bumps.
  
  Babel moves to 8. Its plugins and babel-loader move with it, because Babel 8 refuses to load v7 plugins. The import-attributes syntax plugin is gone: Babel 8 parses `with { type: "json" }` by default. The unused `@rollup/plugin-babel` is removed.
  
  `@polkadot/types` and `@polkadot/types-codec` move to 17.0.2. Without that, `@polkadot/extension-*` 0.64 pulls in a second copy of the types and the widget packages stop typechecking.
- 0e02b4b: Let iCloud Private Relay users through the datacenter traffic-filter rule by default.
  
  Relay sends Safari users on iPhone, iPad and Mac out through Apple's partner CDN servers, so ipinfo flags them as datacenter, and a site that blocked or challenged datacenter traffic caught every relay user. Each relay IP is shared by many real people. Relay is now treated as if it were on every site's `datacenterNameAllowlist`, both for the visitor's own IP and for the DNS-path check. A site that wants relay treated as datacenter traffic again adds "iCloud Private Relay" to `datacenterNameDenylist`, which already wins over the allowlist.
  
  A relay IP that passes the datacenter rule also skips the lower categories (abuser, crawler, satellite, mobile). Its abuser score belongs to the shared CDN server, and every site has an abuser block at submit. Without this, letting relay through the datacenter rule would have exposed relay users to that block, which the datacenter step used to stop them reaching. Relay IPs that ipinfo also flags as VPN, proxy or Tor are still caught by those rules.
  
  The DNS-asymmetry score stored when a DNS event arrives was worked out without the site's filter, and the verify-time recompute only ever raises it. Relay resolvers now count as clean there too, so a relay session no longer carries a datacenter-resolver penalty into its frictionless score.
- Updated dependencies [1f36456]
- Updated dependencies [0e02b4b]
  - @prosopo/database@4.2.2
  - @prosopo/icon-order-assets@0.2.1
  - @prosopo/native-ja4@0.0.8
  - @prosopo/native-merkle@0.0.7
  - @prosopo/native-puzzle@0.1.1
  - @prosopo/puzzle-assets@0.2.2
  - @prosopo/redis-client@1.0.41
  - @prosopo/types@5.15.1
  - @prosopo/types-database@5.10.1
  - @prosopo/user-access-policy@3.14.18
  - @prosopo/util@3.3.15
  - @prosopo/api@4.6.1
  - @prosopo/api-express-router@3.2.4
  - @prosopo/api-route@2.6.64
  - @prosopo/audio-assets@0.2.1
  - @prosopo/captcha-severity@1.3.0
  - @prosopo/common@3.1.65
  - @prosopo/datasets@3.2.4
  - @prosopo/env@3.6.72
  - @prosopo/ipinfo@0.4.17
  - @prosopo/keyring@2.10.4
  - @prosopo/load-balancer@2.11.8
  - @prosopo/locale@3.9.1
  - @prosopo/logger@2.1.4
  - @prosopo/types-env@2.11.18
  - @prosopo/util-crypto@13.6.0
  - @prosopo/web-bot-auth@0.1.3

## 5.17.0
### Minor Changes

- 4570692: Let a user swap the puzzle captcha for an image challenge, on sites where Prosopo has switched it on.
  
  Sites get a new staff-only setting, `widgetFeatureFlags.puzzleImageSwitch`. It is off by default and has no stored default. When it is on and the site allows image challenges, the puzzle response says `imageSwitchAvailable: true`. The puzzle then shows a small grid icon next to its title, with a "Switch to an image challenge" tooltip on hover or keyboard focus. After two wrong answers or refreshes in a row, the icon fills with the primary colour and its tooltip shows without a hover, because a touch screen has no hover. The tooltip goes away once the user starts moving the piece.
  
  Pressing it re-mints the session the same way refresh does, with `switchToImage: true`. The provider only honours that when the request is a refresh of a puzzle session on the same site and the switch is on. The new session is then an image challenge with reason `PUZZLE_USER_SWITCH`. Like the refresh limit, it only ever moves from puzzle to image, so a client that fakes the request can only make its own challenge harder.
  
  Also fixes a wrong puzzle answer restarting the whole widget. The user was sent back to the checkbox instead of getting a new puzzle with "Not quite — try again", and a wasted `/frictionless` request went out. The puzzle now retries in place.

### Patch Changes

- Updated dependencies [4570692]
  - @prosopo/api@4.6.0
  - @prosopo/types@5.15.0
  - @prosopo/types-database@5.10.0
  - @prosopo/locale@3.9.0
  - @prosopo/user-access-policy@3.14.17
  - @prosopo/api-express-router@3.2.3
  - @prosopo/common@3.1.64
  - @prosopo/database@4.2.1
  - @prosopo/datasets@3.2.3
  - @prosopo/env@3.6.71
  - @prosopo/ipinfo@0.4.16
  - @prosopo/keyring@2.10.3
  - @prosopo/load-balancer@2.11.7
  - @prosopo/types-env@2.11.17

## 5.16.0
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
- 270395d: Allow maintenance mode to be scoped to specific site keys.
  
  Maintenance mode was all-or-nothing for a whole provider process. If one
  customer's traffic needed to be taken out of scoring, the only option was to put
  the entire node into maintenance mode, which forces a pass for every other
  customer on it too — so in practice it was not used.
  
  The admin toggle now accepts an optional `siteKeys` list. With it, only those
  keys are taken out of scoring and the node-wide flag is left untouched; without
  it, the behaviour is exactly as before, which is what the deploy path relies on.
  
  Scoped maintenance mode is applied in the verify handlers only after the dapp
  signature has been checked, so the decision is made on a site key the caller has
  proven it owns rather than one it merely asserted.
  
  Same durability as the existing flag: per-process, cleared on restart, and set
  per node.

### Patch Changes

- Updated dependencies [b299a91]
- Updated dependencies [e13d7a8]
- Updated dependencies [270395d]
  - @prosopo/types@5.14.0
  - @prosopo/types-database@5.9.0
  - @prosopo/database@4.2.0
  - @prosopo/api@4.5.0
  - @prosopo/audio-assets@0.2.0
  - @prosopo/locale@3.8.0
  - @prosopo/captcha-severity@1.3.0
  - @prosopo/user-access-policy@3.14.16
  - @prosopo/keyring@2.10.2
  - @prosopo/icon-order-assets@0.2.0
  - @prosopo/puzzle-assets@0.2.1
  - @prosopo/api-express-router@3.2.2
  - @prosopo/common@3.1.63
  - @prosopo/datasets@3.2.2
  - @prosopo/env@3.6.70
  - @prosopo/ipinfo@0.4.15
  - @prosopo/load-balancer@2.11.6
  - @prosopo/types-env@2.11.16

## 5.15.0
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
- 1ce9482: Cap automatic puzzle escalation one rung lower on touch devices than on pointer devices.
  
  The puzzle's `tolerance` is an absolute CSS-pixel target and the widget renders into a fixed 300x200 container on every device, so a difficulty level asks the same placement accuracy of a fingertip as it does of a mouse.
  
  `MAX_AUTO_ESCALATION_LEVEL_TOUCH` and `resolveMaxEscalationLevel(siteMaxLevel, isTouch)` are new in `@prosopo/captcha-severity`. The resolver takes the stricter of the site's own `puzzleMaxDifficulty` and the device ceiling, so a site set to 3 or 4 cannot out-vote the touch ceiling and a site pinned to 0 is not raised by it.
  
  The provider now calls it from both places a puzzle difficulty is chosen: `sendCaptcha`, which reads `routingContext.platform.isMobile`, and the post-PoW escalation in `submitPoWCaptchaSolution`, which derives the platform from the originating session. That second path previously ignored the site's `puzzleMaxDifficulty` entirely and always clamped to the global ceiling; it now respects both caps.
  
  Desktop behaviour is unchanged, and L4 stays unreachable by automatic escalation on either device.
- dcb691b: Add a refresh control to the puzzle captcha.
  
  A user who can't solve the puzzle they were given can now ask for a different one, from a button in the puzzle's header. The replacement comes through a new frictionless session, like a wrong answer already does.
  
  The widget tells the provider which session was refreshed (`refreshOf`). The provider then records `refreshOf`, `refreshCount` and `refreshedAfterMs` on the new session, so refresh behaviour can be scored later. After three refreshes in a row it serves an image challenge instead, with reason `PUZZLE_REFRESH_LIMIT`. It only does this if the site has image enabled. The switch only goes from puzzle to image, so a client that lies about its refreshes can only make its own challenge harder. A client that leaves the field out gets a normal session, the same as reloading the page.
  
  The image widget's reload button now reports itself as a refresh too. That way a user who was moved onto image isn't sent back to the puzzle by their next reload.

### Patch Changes

- 7d57d2a: A proof-of-work solve is checked against the address the challenge was issued to, and a mismatch sends the user to an image captcha instead of approving them. That check compared the whole IPv4 address, so it fired for anyone whose address moved between asking for the challenge and solving it — which is normal behaviour on mobile and on carrier NAT, where the low octet gets reassigned mid-session. One EE subscriber was seen moving one address along in four seconds.
  
  It now compares the /24, so a reassignment inside the same pool reads as the same place on the network. IPv6 already worked this way on the /64, for the same reason, and is unchanged. A solve arriving from a genuinely different network is still caught and still escalates, so the point of the check survives.
  
  Unit tests cover a low-octet reassignment, both ends of a /24, two different /24s, and a pair of adjacent addresses that straddle the /24 boundary.
- 2118584: Trim the comments on the puzzle difficulty device ceiling. No behaviour change.
- 80b7780: Post-PoW routing now receives the widget mode from the originating session and whether the submitted click coords were all (0,0), so a routing rule can escalate visible-mode solves that carry no real click position.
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
- Updated dependencies [a17e8eb]
- Updated dependencies [7d57d2a]
- Updated dependencies [2118584]
- Updated dependencies [1ce9482]
- Updated dependencies [6e2eb55]
- Updated dependencies [dcb691b]
- Updated dependencies [80b7780]
- Updated dependencies [dd4c27c]
  - @prosopo/types@5.13.0
  - @prosopo/types-database@5.8.0
  - @prosopo/puzzle-assets@0.2.0
  - @prosopo/util@3.3.14
  - @prosopo/captcha-severity@1.2.0
  - @prosopo/api@4.4.0
  - @prosopo/locale@3.7.0
  - @prosopo/api-express-router@3.2.1
  - @prosopo/common@3.1.62
  - @prosopo/database@4.1.4
  - @prosopo/datasets@3.2.1
  - @prosopo/env@3.6.69
  - @prosopo/ipinfo@0.4.14
  - @prosopo/keyring@2.10.1
  - @prosopo/load-balancer@2.11.5
  - @prosopo/types-env@2.11.15
  - @prosopo/user-access-policy@3.14.15
  - @prosopo/api-route@2.6.63
  - @prosopo/logger@2.1.3
  - @prosopo/redis-client@1.0.40
  - @prosopo/util-crypto@13.6.0
  - @prosopo/web-bot-auth@0.1.3

## 5.14.0
### Minor Changes

- ede4352: Admin tokens can now be bound to one provider and used only once. `jwtVerify` takes optional checks for the `aud` claim and for the longest allowed lifetime, and the provider's admin check uses them. A token that names an audience must name this provider: its host, `https://` plus its host, or one of the values in `PROSOPO_ADMIN_JWT_AUDIENCE`. A token that carries a `jti` is accepted once per provider process. Tokens may live at most one hour (`PROSOPO_ADMIN_JWT_MAX_LIFETIME_SECONDS`).
  
  Migration: tokens without `aud` or `jti` are still accepted, so current callers keep working. Callers should add both, for example `pair.jwtIssue({ expiresIn }, { aud: provider.url, jti: randomUUID() })`, minting one token per provider and per request. Callers that reuse one token for several requests to the same provider must mint a new one per request before they add `jti`. Once every caller sends `aud`, set `PROSOPO_ADMIN_JWT_REQUIRE_AUDIENCE=true` to refuse tokens without it.
- e62661c: `/metrics` is no longer open to everyone by default. Without `PROSOPO_METRICS_TOKEN`, only direct requests from loopback or private addresses are served, such as a scraper on the docker network. Requests relayed by a reverse proxy (they carry `X-Forwarded-For`, `Forwarded` or `X-Real-IP`) get 403. With `PROSOPO_METRICS_TOKEN` set, any caller with `Authorization: Bearer <token>` is served, as before. The token is now compared in constant time. Set `PROSOPO_METRICS_PUBLIC=true` to keep the old open endpoint. A scraper that reaches the provider through a proxy or from a public address needs either the token or that flag.

### Patch Changes

- fc79e06: The provider now only accepts a detector-pool upload of up to 128 MB from a caller with a valid admin token. Before, the large upload limit applied to anyone who sent a request to that path, because the body was read and parsed before the admin check and the rate limits ran, so unauthenticated requests could make the provider buffer and parse up to 128 MB each. Other requests to that path now get the normal 1 MB limit and are then refused by the admin check.
- 382f96b: Allowed-domain patterns that contain `*` are now matched without a regular expression. A pattern such as `*a*a*a*a*a*a*a*a*a*b` used to take tens of seconds to check against a long hostname, blocking the provider for every other request while it ran. Matching now takes time proportional to the pattern and hostname lengths, with the same results as before.
- 9ed0afd: 401 responses no longer include server internals. The admin auth check returned the whole error object, which included the request's i18n instance with its settings and file paths (about 16 KB per response), or whatever a failing check had thrown. It now returns `{ error: { code: 401, key, message } }`, the same shape as other API errors. The domain check returned unexpected errors, such as database errors, in the response body. It now returns a fixed message and logs the error.
- 3fe7b19: Check the number of unsolved captchas in a dataset against the configured minimum, instead of checking the number of solved ones twice.
  
  The unsolved check compared the solved count with `unsolved.count`, so a dataset where every captcha was solved passed even when unsolved captchas were required. It now counts the captchas without a solution. Production sets `unsolved.count` to 0, so its behaviour does not change.
- b1becee: Stop padding the `/frictionless` response. The tarpit pads the challenge, and that endpoint does not serve one.
  
  `GetFrictionlessCaptchaResponse` is `{captchaType, sessionId, dns_url}` — a session envelope. The widget then fetches the challenge from `/captcha/pow`, `/captcha/image` or `/captcha/puzzle`, and each of those resolves its own traffic-filter verdict and pads there, which is where the original feature put it.
  
  Padding the envelope as well charged a tarpitted session twice. Measured on one site over 6h: 418 of 868 padded responses (48%, 1.48 GB of 3.09 GB) were `/frictionless`, roughly one per padded challenge.
  
  This restores the frictionless handler to its pre-tarpit state, so it also reverts the hoist that extended envelope padding to reused sessions and pinned-captcha-type sites. Nothing is lost from the feature: each of those sessions still fetches a challenge from a typed endpoint, which pads it.
  
  Kept from the same work: `padBytes` on the Mongoose traffic-category schema, without which the setting could not persist at all, and the padding writer's handling of a fieldless or non-object body.
- 3e1053b: Pad the challenge on the two frictionless paths that return early: a reused session, and a site pinned to a concrete captcha type.
  
  `applyTrafficFilterAtRequestTime` ran after both short-circuits, so neither resolved a verdict and neither response was padded. On a site whose traffic is mostly returning visitors that is most of the traffic — on Twickets, session reuse is 11–18% of decisions and rose to ~16% after their proxy pool consolidated onto fewer IPs.
  
  The verdict now resolves once, before both, and the pad is attached from it. No extra work: the call is synchronous and reads `req.ipInfo`, which `ipInfoMiddleware` already populates for every request.
  
  The pad is read live on every request rather than stored on the session, unlike `captchaType`, `powDifficulty` and `puzzleTolerance`. Those are frozen because they are part of the issued challenge — the PoW string was minted at that difficulty — so re-deriving them mid-session would invalidate work already handed out. Nothing verifies the pad, so it has no such constraint, and reading it live means a newly-configured pad applies on the next request instead of only after every live session has expired.
  
  A reused session keeps its cached captcha type, and a pinned site keeps serving the type it pinned. Making a category's `captchaType` override win over a site-level pin is a larger behaviour change and is left on prosopo/captcha#3463.
  
  Blocking was never affected by any of this: `resolveTrafficFilterCheck` runs at submit time from the site's current settings and a fresh IP lookup, so a blocked category was always rejected regardless of how the challenge was issued.
  
  Tests: the pad is attached on a reused session without evicting it or changing its cached type, and on a site pinned to each of pow / image / puzzle without changing which challenge is sent.
- df06006: Stream the traffic-filter tarpit padding with backpressure, and spread it across the response body instead of a single leading field.
  
  The padding is written in 64 KiB chunks that wait for the socket to drain, and is abandoned if the connection goes away, so provider memory stays flat while a padded response is in flight however slowly it is read.
  
  It is also split into several members with generated keys, one before each real field, rather than one `pad` member at the front. The body is the same size and parses the same way; no consumer reads these fields.
- 06784d0: Translation keys are now a typed union built from the English catalogue, so calling the translator with a key that does not exist fails to compile. Error classes only pass a message to the translator when it is a real catalogue key, and free-text messages are shown as they are.
- 7e9cd1e: The verify endpoints (image, PoW, puzzle and authenticated session) now answer 400 `GENERAL.INVALID_SIGNATURE` when the `dappSignature` is not hex, is the wrong length, or does not match the site key. Before, the error from the signature check fell into each handler's catch-all and came back as a 500. Anyone could call these endpoints and push up the provider's 500 rate, which made it look unhealthy and skewed the error-rate metrics. Real server faults later in the handlers still return 500.
- f7cfa1c: Return 400, not 500, when a verify request carries an undecodable token.
  
  Every verify endpoint (image, PoW, puzzle and authenticated-session) decodes
  the hex `ProcaptchaToken` inside a `try` whose `catch` answers
  `API.BAD_REQUEST` with HTTP 500. The body schema only checks that the token is
  a bounded `0x`-prefixed string, so a value like `0x1234` passes validation and
  then fails to decode into a `ProcaptchaToken` SCALE struct — a bad-input case,
  not a server fault.
  
  The endpoints are unauthenticated, so any caller could make the provider
  answer 500 at will. That mis-signals provider health and inflates the
  error-rate metrics that alerting and the http_requests_total status label feed
  from, without leaking anything (the response body is unchanged).
  
  Decoding now goes through a helper that maps a decode failure to a 400
  `CAPTCHA.PARSE_ERROR`, matching the existing 400 the same endpoints already
  return for a non-hex token. Genuine server errors later in each handler still
  surface as 500.
- Updated dependencies [ede4352]
- Updated dependencies [f53ddb2]
- Updated dependencies [97d65fa]
- Updated dependencies [08daf16]
- Updated dependencies [1144e04]
- Updated dependencies [de6bb08]
- Updated dependencies [2145922]
- Updated dependencies [b017dfb]
- Updated dependencies [8ed0eb8]
- Updated dependencies [9ed0afd]
- Updated dependencies [70fcefd]
- Updated dependencies [06784d0]
- Updated dependencies [06784d0]
- Updated dependencies [8d7ba8c]
- Updated dependencies [995e954]
- Updated dependencies [97a799e]
- Updated dependencies [9fc1e8a]
- Updated dependencies [4461043]
- Updated dependencies [92edebd]
- Updated dependencies [54a07f3]
- Updated dependencies [b75e9b7]
- Updated dependencies [6d5b7f5]
  - @prosopo/util-crypto@13.6.0
  - @prosopo/keyring@2.10.0
  - @prosopo/types@5.12.0
  - @prosopo/api-express-router@3.2.0
  - @prosopo/database@4.1.3
  - @prosopo/datasets@3.2.0
  - @prosopo/util@3.3.13
  - @prosopo/locale@3.6.2
  - @prosopo/load-balancer@2.11.4
  - @prosopo/common@3.1.61
  - @prosopo/types-database@5.7.3
  - @prosopo/env@3.6.68
  - @prosopo/user-access-policy@3.14.14
  - @prosopo/types-env@2.11.14
  - @prosopo/api@4.3.8
  - @prosopo/ipinfo@0.4.13
  - @prosopo/logger@2.1.2
  - @prosopo/api-route@2.6.62
  - @prosopo/redis-client@1.0.39

## 5.13.4
### Patch Changes

- bcf59f1: Make the traffic-filter tarpit actually reach a visitor. As shipped, `padBytes` could not survive being saved and never fired on the endpoint nearly every site uses, so no response was ever padded.
  
  `TrafficCategoryPolicySchema` in `types-database` never declared `padBytes`, and Mongoose drops undeclared fields on write. The setting round-tripped through zod at both ends — the portal's site save and the provider's client-list push — and was then thrown away by the database at each, so `checkTrafficFilter` only ever read `undefined`. Declared now, bounded to the same 0–5 MiB range zod enforces.
  
  The frictionless endpoint resolved a traffic-filter verdict but never passed its `padBytes` to the response middleware, so only the direct `/pow`, `/image` and `/puzzle` endpoints padded anything. It is now set as soon as the verdict is known, which covers both the challenge the traffic filter dispatches and the one the decision machine issues.
  
  Also stops the padding writer emitting invalid JSON for a body with no fields (it spliced in a trailing comma), and leaves a non-object body unpadded rather than corrupting it.
  
  Tests: the Mongoose round-trip for a challenge and a blocked category plus the cap, `resolvePadBytes` across block/challenge/multiple matches, the request-time verdict carrying the count, the frictionless handler attaching it, and the padding middleware itself — byte count, pad-first ordering, incompressibility, the 5 MiB clamp, and the untouched-by-default path.
- Updated dependencies [bcf59f1]
  - @prosopo/types-database@5.7.2
  - @prosopo/database@4.1.2
  - @prosopo/types-env@2.11.13
  - @prosopo/env@3.6.67
  - @prosopo/api-express-router@3.1.98

## 5.13.3
### Patch Changes

- 1291cb0: Dependency security bumps rolled up from Dependabot: undici 6.28.0 → 6.29.0 (provider and prosoponator-bot) and fast-uri 3.1.6 → 3.1.8 (lockfile only).
- d01f19b: Pin `mongo1.prosopo.io` to its tailnet address inside the provider containers.
  
  The providers reached the database over the public internet: out to a traefik TCP router on `prosvr3`, which terminated TLS and re-originated plaintext to the guest. Both provider services now carry an `extra_hosts` entry mapping `mongo1.prosopo.io` to `100.64.0.21`, so the connection goes over WireGuard instead and the encryption terminates on `mongo1` itself rather than on a proxy.
  
  The host mapping is the part that makes this work. `mongod` runs `--replSet rs0`, so it advertises itself as `mongo1.prosopo.io:27018`, and the driver re-dials that advertised name in preference to the address it was seeded with. Changing only the connection string sends the traffic straight back out to the load balancer — that is what rolled back the two previous attempts. Overriding the name covers the seed and the advertised host together.
  
  The address is written literally rather than interpolated from a compose variable. Eighteen playbooks run `docker compose` against this file, each supplying its own environment, and a variable that any one of them forgets expands to `mongo1.prosopo.io:` and stops the container from starting. It is inert where `mongo1` is not the database — staging points at a different host.
- 254bc05: Add an optional `padBytes` to traffic-filter category policies, so an operator can tarpit a category (e.g. proxy) instead of hard-blocking it: pair a high `powDifficulty` with `padBytes` and that category's challenge is made expensive in both CPU and bandwidth.
  
  When a request matches a category that carries `padBytes` — `challenge` or `block`, since a blocked category still hands out a deferred challenge at request time — the provider appends that many bytes of incompressible padding to the challenge issuance response. So a category set to `block` still burns the caller's bandwidth on the way to being blocked. The count is resolved from the live traffic-filter verdict at request time — nothing is persisted, and the bytes never come from the client. The padding is streamed pad-first (before the real challenge fields) so a scraper can't read the prefix and abort, and it is bounded at 5 MiB so it can't be turned into an amplifier.
  
  Off by default and fully backward-compatible: with no `padBytes` configured, responses are byte-for-byte unchanged. A single response-wrapping middleware applies the padding, so no challenge endpoint can bypass it.
- Updated dependencies [254bc05]
  - @prosopo/types@5.11.1
  - @prosopo/api@4.3.7
  - @prosopo/api-express-router@3.1.97
  - @prosopo/database@4.1.1
  - @prosopo/datasets@3.1.93
  - @prosopo/env@3.6.66
  - @prosopo/ipinfo@0.4.12
  - @prosopo/keyring@2.9.99
  - @prosopo/load-balancer@2.11.3
  - @prosopo/types-database@5.7.1
  - @prosopo/types-env@2.11.12
  - @prosopo/user-access-policy@3.14.13

## 5.13.2
### Patch Changes

- f650c66: A Web Bot Auth (authenticated) token can now only be verified once, even when several verify requests for it arrive at the same time. Before, the provider checked whether the session was already used and then marked it used in a separate step, so parallel verifies could all return `verified: true`. Marking the session used is now a single conditional database write, and only the request that wins it is verified; the rest get `API.USER_ALREADY_VERIFIED`.
- e482b25: When a captcha challenge, solution or verify request fails to parse, the provider now logs a short summary of the body (its type, size, top-level keys and a preview of at most 512 characters) instead of the whole body. Signature, token, secret, proof, salt, email, password and IP fields are replaced with `[redacted]` in the preview, however deeply they are nested. Before, a caller could post a body close to the 1 MB limit and have all of it copied into the logs, including any tokens and signatures it carried.
- 8933ad5: Build the proofs returned after a passed image captcha from the right leaves, and refuse to build a proof for a hash that is not a leaf.
  
  The provider asked the commitment tree for a proof of each captcha ID, but the tree's leaves are solution hashes, so no captcha ID is ever a leaf. `proof()` did not check, and returned a proof that linked nothing to the root. The provider now asks for a proof of each leaf, and `proof()` throws `DATASET.MERKLE_ERROR` when the hash is not a leaf. Several merkle tests that could never fail (`expect(x > -1)`) now assert properly.
- 026b126: A PoW captcha challenge can now only be submitted once. Before, submitting the same solved challenge again after the site's server had verified the token reset the record to "not yet checked", so the same token could pass server verification a second time for as long as the verify window lasted. Puzzle captchas already refused a second submission, and PoW now does the same.
- 0c8678e: The DNS event ingest endpoint now checks each event on its own. One malformed event used to make
  the whole batch fail validation, so every good event sent alongside it was lost. Bad events are now
  dropped and counted, the rest are stored, and the response reports how many were dropped. A single
  warning names up to five of the dropped events and why they failed.
- b77c5f4: The image captcha widget now tells the provider whether each tile, and the checkbox, was picked with a mouse or finger or with the keyboard. Keyboard presses have no screen position, so they all arrive as (0, 0). The provider used to see those repeats as a script clicking the same pixel and reject people who solve with the keyboard. It now looks for repeated positions among pointer selections only. It rejects a keyboard selection that claims a position. Requests from older widgets, which send no input method, are checked as strictly as before. The input method is stored on the commitment next to the coordinates.
- 7065689: Removed the Redis session write queue. Nothing ever put a session on it, yet every provider polled Redis for it every 10 seconds, and its drain step could duplicate, drop or delete records if it had ever been used. `RedisWriteQueue` loses `queueSessionRecord`, `drainSessionRecords`, `startPeriodicFlush` and `stopPeriodicFlush`, and `Tasks.flushWriteQueue` is gone. The session read cache is unchanged.
- 9318584: A frictionless session can now only be used by the site it was issued for. Before, a session created on one site, for example one set up for easy PoW, could be passed with a request for a different site and the provider would issue the captcha type and difficulty chosen for the first site. The provider now refuses the session when its site key does not match the site asking for a captcha, with the same "no session found" answer it gives for an unknown session.
- 084da7e: Changing an access rule now reliably clears the provider's cached block verdicts. A verdict lookup that was already running when the rules changed used to finish afterwards and write the old answer back into the cache, so a just-deleted block rule could keep blocking (or a just-added one keep allowing) for up to ten more seconds. Lookups that started before the change no longer write their result, and new requests no longer wait on them.
- fa316d6: A captcha token now verifies at most once even when a site's server sends several verify requests for it at the same moment. Before, each request read the record, saw it had not been checked yet, and then marked it checked, so every request that arrived before the first write finished was accepted. Marking a PoW, puzzle or image result as checked is now a single conditional write, and only the request that wins it is verified. The same applies to image captcha submissions: a request hash can now only be spent by one submission, so answers can no longer be tried in parallel against one challenge.
- 9ed0ac5: Web Bot Auth signatures are now held to the replay window the spec requires. A signature must carry `created`, `expires` and `tag="web-bot-auth"`. It is rejected if it was created in the future (allowing 5s of clock skew) or if it stays valid for more than 24 hours. Before this, a signature with no `expires` could be replayed forever.
  
  The signer key directory is fetched more carefully, since its URL comes from a request header:
  - The URL must be https and a public hostname. IP literals, localhost and dotless hosts are refused, except in test and development.
  - The fetch times out after 3s and does not follow redirects.
  - The body is capped at 64KiB.
  - The cache holds at most 1000 entries, each for at most 24 hours.
- Updated dependencies [f650c66]
- Updated dependencies [59b7e87]
- Updated dependencies [b5e55a6]
- Updated dependencies [e5aefc6]
- Updated dependencies [d528f41]
- Updated dependencies [8933ad5]
- Updated dependencies [5375d10]
- Updated dependencies [294b480]
- Updated dependencies [0a4ae2f]
- Updated dependencies [0c8678e]
- Updated dependencies [b77c5f4]
- Updated dependencies [4109641]
- Updated dependencies [7065689]
- Updated dependencies [dab0338]
- Updated dependencies [dffecf0]
- Updated dependencies [0d29dde]
- Updated dependencies [fa316d6]
- Updated dependencies [9ed0ac5]
  - @prosopo/database@4.1.0
  - @prosopo/types-database@5.7.0
  - @prosopo/types@5.11.0
  - @prosopo/common@3.1.60
  - @prosopo/load-balancer@2.11.2
  - @prosopo/captcha-severity@1.1.2
  - @prosopo/datasets@3.1.92
  - @prosopo/locale@3.6.1
  - @prosopo/native-ja4@0.0.7
  - @prosopo/redis-client@1.0.38
  - @prosopo/api@4.3.6
  - @prosopo/util@3.3.12
  - @prosopo/web-bot-auth@0.1.3
  - @prosopo/env@3.6.65
  - @prosopo/types-env@2.11.11
  - @prosopo/api-express-router@3.1.96
  - @prosopo/ipinfo@0.4.11
  - @prosopo/keyring@2.9.98
  - @prosopo/user-access-policy@3.14.12
  - @prosopo/api-route@2.6.61
  - @prosopo/logger@2.1.1

## 5.13.1
### Patch Changes

- fda0eba: Decision machines can now see which page the captcha was rendered on. `currentUrl` (the top-frame page) and `iframeUrl` (the widget's own frame, when embedded) were already stored on the session and already read back from the database, but the verify-time path never passed them to the decision machine, so rules always saw them as undefined.
  
  They are now forwarded on all three verify paths (image, PoW and puzzle). No behaviour changes on its own — it just makes the fields available to rules that need to treat an embedded widget differently from a first-party one.
  
  Both values are reported by the client and are not checked against the request's Origin or Referer header, so a rule must not hand out an exemption on the strength of these fields alone.
- 1728cd0: Carry the detector bundle's `keyMap` through the pool push.
  
  `keyMap` is an opaque per-bundle decode parameter, written alongside each
  bundle by the pool build and meaningless without it — the same contract as
  `payloadLayout`. The admin pool-replace body schema never declared it, so zod
  stripped it from every push, and the endpoint's persist step then wrote the
  bundle back to disk without it.
  
  The result was a pool the provider served but could not decode: the push
  returned success with `persisted: true`, the bundles loaded and sessions were
  assigned them, but what they produced could not be read. Pools copied onto the
  volume were unaffected, because that path never goes through the schema.
  
  Adds `keyMap` to `ReplaceDetectorPoolBody` and writes it in
  `persistDetectorBundlePool`.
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
  - @prosopo/types-database@5.6.5
  - @prosopo/api@4.3.5
  - @prosopo/api-express-router@3.1.95
  - @prosopo/database@4.0.41
  - @prosopo/datasets@3.1.91
  - @prosopo/env@3.6.64
  - @prosopo/ipinfo@0.4.10
  - @prosopo/keyring@2.9.97
  - @prosopo/load-balancer@2.11.1
  - @prosopo/types-env@2.11.10
  - @prosopo/user-access-policy@3.14.11

## 5.13.0
### Minor Changes

- 85a1bb9: Seal captcha image paths into opaque URLs, opened by a CDN edge script.
  
  An image URL used to say which image it was: `https://cdn.example.net/dataset/images/abc.webp`. Signed URLs already stop a harvested URL being refetched forever, but the path stays in plain sight, and the path is a stable identifier for the image behind it — which makes it a usable key for caching answers between sessions.
  
  The path is now AES-256-GCM sealed, with an expiry, into an opaque blob drawn fresh every time:
  
  ```
  https://cdn.example.net/s/AgHk1n...Qx9.webp
  ```
  
  The edge script opens it, puts the canonical path back on the request, and the CDN serves the one object that path names. The same image therefore has a different URL in every session, with nothing in the URL to group those together, and there is still only one cached copy and one stored object.
  
  Sealing happens strictly below `item.data`. The item hash, the captchaId and the datasetId are untouched, so nothing about the dataset or how a solution is verified changes.
  
  The provider seals with `node:crypto`, because `AssetsResolver.resolveAsset` is synchronous and every WebCrypto call returns a promise; the edge opens with WebCrypto, because that is what its runtime has. The wire format, the validation and the base64url alphabet live in one module both ends import, and a test seals with one end and opens with the other so the two cannot drift.
  
  Inert unless its key is configured, since a sealed URL is unservable until the matching edge script is live. Configured, it takes precedence over the signed resolver; leaving the signing key in place keeps that as the fallback for any zone not yet moved over. More than one key opens at a time, so keys can be rotated without a flag day. `npm run -w @prosopo/provider build:edge` emits the edge script as a single file. Rollout order, environment variables and rotation are documented for operators outside this repository.
  
  Test coverage: 51 unit tests over the wire format, the sealer, the resolver and the edge handler — round trip, tamper, truncation, expiry at the boundary, swapped key id, rotation across two live keys, path traversal and prefix confinement, URL shape and per-call uniqueness, passthrough of requests that are not sealed, idempotency when the handler runs at both hooks, and the provider-seals/edge-opens interop.

### Patch Changes

- 4c9b84b: Escalate a PoW solve to an image captcha when it arrives from a different address than the challenge.
  
  A PoW challenge is bound to the user account and the site key and to nothing about where the request came from, so a solved challenge can be carried to any host that wants a free pass. The issuing address is already on the record, so binding to it costs nothing: `verifyPowCaptchaSolution` now compares it against the address submitting the solve and escalates when they differ, under a new `IP_CHANGED` reason.
  
  Escalation, not denial. A phone handing off between towers mid-solve is a real user and should pay a picture rather than be turned away. For the same reason IPv6 is judged on the /64 alone — the interface identifier in the low 64 bits rotates by design under RFC 8981, several times a day on one unchanged connection — and an address we could not read counts as unchanged.
  
  Only applies where a session is linked, since escalation carries the originating session's risk profile forward. Missing coordinates still takes precedence as the reported reason when both fire.
- 2cca36e: Report a bot score of zero to Pro and Enterprise instead of dropping the field.
  
  `canClientSeeScore` tested `score && tier && tier !== Tier.Free`. A session with nothing wrong with it scores 0, which is falsy, so `score` was omitted from the siteverify response for exactly those users: a paying customer got a score for every suspicious visitor and no score at all for their cleanest ones, which reads as "no score available" rather than "no risk".
  
  Invisible in production today because `Math.random() * 0.3` is added to every score, making an exact 0 all but impossible. Removing that noise — captcha-private#4433, where this was found — is what would have exposed it.
  
  The function also returned `number | boolean | undefined` from its `&&` chain; it now returns `boolean`.
- Updated dependencies [4c9b84b]
- Updated dependencies [f13bea8]
  - @prosopo/types@5.10.1
  - @prosopo/load-balancer@2.11.0
  - @prosopo/api@4.3.4
  - @prosopo/api-express-router@3.1.94
  - @prosopo/database@4.0.40
  - @prosopo/datasets@3.1.90
  - @prosopo/env@3.6.63
  - @prosopo/ipinfo@0.4.9
  - @prosopo/keyring@2.9.96
  - @prosopo/types-database@5.6.4
  - @prosopo/types-env@2.11.9
  - @prosopo/user-access-policy@3.14.10

## 5.12.3
### Patch Changes

- aed164d: Make asset signing survive contact with a CDN that actually enforces it.
  
  Signing image URLs is optional and has been off in practice, so two paths that only break when a zone starts checking tokens have never been exercised. Both are fixed here, so enabling enforcement is a config change rather than a config change plus an incident.
  
  **A dataset could not be imported.** Hashing an item downloads the image from the URL stored in the dataset, and that URL is the canonical, unsigned one. Against an enforcing zone every one of those downloads is rejected, so a dataset becomes impossible to import on exactly the configuration it is meant to be served from. `downloadImage` now signs the URL when a signing key is configured, and leaves it alone when one is not.
  
  **A failed image never recovered.** The widget retried a broken image by appending a cache-busting query parameter. A token is a signature over the query string, so on a signed URL that parameter invalidates it and every retry is rejected — a transient failure turned permanent. The retry now re-requests the signed URL unchanged, and keeps the cache-buster for unsigned URLs, where it is still worth having and costs nothing.
  
  The token scheme itself now lives in one place, `@prosopo/datasets`, rather than being written out twice. The provider keeps its synchronous implementation, because `resolveAsset` cannot await, but both ends build the string to hash and encode the result through the same helpers.
- Updated dependencies [aed164d]
  - @prosopo/datasets@3.1.89

## 5.12.2
### Patch Changes

- a9141c3: Ship one copy of each crypto library in the widget instead of two or three.
  
  The bundle contained three separate copies of `@noble/hashes` and two of `@polkadot/util`, because different packages asked for different major versions and npm installed each one in its own folder. Same code, bundled repeatedly. The widget's eager payload drops by about 6KB gzipped.
  
  Two stale version pins caused it:
  
  - `@prosopo/util-crypto` asked for `@noble/hashes` 1.8.0 while its own dependencies `@noble/curves` and `@scure/sr25519` asked for 2.4.0, so npm installed both majors. Everything is now on 2.4.0. The v2 import paths changed (`@noble/hashes/sha256` is now `@noble/hashes/sha2.js`, `blake2b` is `blake2.js`); the functions themselves are unchanged.
  - `@prosopo/util-crypto` asked for `@polkadot/x-randomvalues` 13.5.7, which in turn demands exactly `@polkadot/util` 13.5.7. Every other package in the repo asks for 14.0.3, so npm put the old one in the shared folder and gave each package its own private copy of the new one. Bumping that single pin to 14.0.3 leaves one shared copy. As a side effect `@prosopo/util-crypto` now gets the `@scure/base` 2.4.0 it always asked for, rather than the 1.2.6 it was silently given.
  
  `@prosopo/keyring` no longer depends on `@polkadot/util-crypto`. It was used for one type, which `@prosopo/util-crypto` already exports.
  
  The repo root now names the versions the workspace standardises on (`@noble/hashes`, `@noble/curves`, `@scure/base`, `@scure/sr25519`), which is what keeps npm putting them in the shared folder. Older majors are still installed for the Polkadot web3 packages that require them; those load only in web3 mode and are unaffected.
  
  Covered by the existing test suites for each package, all passing unchanged.
- Updated dependencies [a9141c3]
- Updated dependencies [a9141c3]
- Updated dependencies [a9141c3]
  - @prosopo/locale@3.6.0
  - @prosopo/common@3.1.59
  - @prosopo/types@5.10.0
  - @prosopo/logger@2.1.0
  - @prosopo/load-balancer@2.10.50
  - @prosopo/types-database@5.6.3
  - @prosopo/util-crypto@13.5.33
  - @prosopo/util@3.3.11
  - @prosopo/keyring@2.9.95
  - @prosopo/web-bot-auth@0.1.2
  - @prosopo/api-express-router@3.1.93
  - @prosopo/database@4.0.39
  - @prosopo/datasets@3.1.88
  - @prosopo/env@3.6.62
  - @prosopo/user-access-policy@3.14.9
  - @prosopo/api@4.3.3
  - @prosopo/ipinfo@0.4.8
  - @prosopo/types-env@2.11.8
  - @prosopo/api-route@2.6.60
  - @prosopo/redis-client@1.0.37

## 5.12.1
### Patch Changes

- Updated dependencies [59c02da]
  - @prosopo/locale@3.5.0
  - @prosopo/api-express-router@3.1.92
  - @prosopo/common@3.1.58
  - @prosopo/types@5.9.2
  - @prosopo/types-database@5.6.2
  - @prosopo/database@4.0.38
  - @prosopo/datasets@3.1.87
  - @prosopo/env@3.6.61
  - @prosopo/keyring@2.9.94
  - @prosopo/load-balancer@2.10.49
  - @prosopo/user-access-policy@3.14.8
  - @prosopo/api@4.3.2
  - @prosopo/ipinfo@0.4.7
  - @prosopo/types-env@2.11.7

## 5.12.0
### Minor Changes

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

### Patch Changes

- a22069d: Let a Block access rule name the reason it fired, so the 403 says why instead of "Forbidden"
- de1dc32: Decode a submission's two payloads together instead of one after the other.
  
  A solution submission can carry both behavioural data and SIMD readings. Both are encrypted with the same detector bundle and neither depends on the other, but the pow and puzzle paths were looking that bundle up twice and then decoding one payload after the other.
  
  That cost little when decoding happened inline. Once decoding moved to worker threads it became two serialised round trips on the submit path, and measured as a 22% latency increase on `pow/solution` and 25% on `puzzle/solution` against an identical node running the previous release — while every other route got faster and the event loop's p99 delay halved. This recovers that.
  
  The bundle is now resolved once and both payloads decode concurrently, which is what the image path already did. A payload that cannot be read still comes back empty rather than failing the submission, and a decoder that throws no longer discards the other payload's perfectly good result along with it.
- Updated dependencies [a22069d]
- Updated dependencies [6d9711f]
  - @prosopo/user-access-policy@3.14.7
  - @prosopo/types@5.9.1
  - @prosopo/locale@3.4.4
  - @prosopo/native-puzzle@0.1.0
  - @prosopo/database@4.0.37
  - @prosopo/types-database@5.6.1
  - @prosopo/api@4.3.1
  - @prosopo/api-express-router@3.1.91
  - @prosopo/common@3.1.57
  - @prosopo/datasets@3.1.86
  - @prosopo/env@3.6.60
  - @prosopo/ipinfo@0.4.6
  - @prosopo/keyring@2.9.93
  - @prosopo/load-balancer@2.10.48
  - @prosopo/types-env@2.11.6

## 5.11.1
### Patch Changes

- 6c00bca: Regenerate the payload decoder, which was running about nine times slower than the one it replaced.
  
  The decoder ships as a pre-built obfuscated file. The obfuscator reshapes it with a fresh random seed on every build, and how fast the result runs varies a lot between seeds — measured across eight builds of identical source, the spread was more than 3x, and the build that shipped in 3.8.14 was at the slow end of it.
  
  It decodes a payload on the request path and does so synchronously, so the cost did not stay on the requests doing the decoding: it held the event loop long enough to push up the response time of everything else being served at the same time, health checks included.
  
  The replacement measures about nine times faster than the one it replaces and slightly faster than the 3.8.13 build, on the same input on the same machine. It was picked by benchmarking several builds and keeping the fastest, and checked against a payload round trip first so the speed is not bought with a decoder that reads the format wrongly.

## 5.11.0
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

- a4a71be: Regenerate the obfuscated payload decoder so it matches the payload the
  detector now produces.
  
  The decoder ships as a pre-built file rather than being compiled from source
  here, so it did not pick up the payload format change that landed alongside the
  detector data bag. It still expected the old fixed field count, and rejected
  every payload written in the new format — the provider then treated a perfectly
  good detection result as an unreadable one and fell back to a challenge.
- Updated dependencies [a606f54]
- Updated dependencies [ce2500b]
- Updated dependencies [0f23010]
  - @prosopo/types@5.9.0
  - @prosopo/types-database@5.6.0
  - @prosopo/api@4.3.0
  - @prosopo/api-express-router@3.1.90
  - @prosopo/database@4.0.36
  - @prosopo/datasets@3.1.85
  - @prosopo/env@3.6.59
  - @prosopo/ipinfo@0.4.5
  - @prosopo/keyring@2.9.92
  - @prosopo/load-balancer@2.10.47
  - @prosopo/types-env@2.11.5
  - @prosopo/user-access-policy@3.14.6

## 5.10.4
### Patch Changes

- be25974: Two optional per-site settings are now passed through to the client. Sites that
  do not set them are unaffected.
- 8d158a1: Type the mocks in the provider's PoW, client, dataset and scheduler unit tests with `vi.mocked` and correctly-typed fixtures instead of `any`, so the test mocks now match the real function signatures.
- be25974: Fixes a decoded session field that was being dropped before it reached the
  session record.
- Updated dependencies [be25974]
  - @prosopo/types@5.8.5
  - @prosopo/api@4.2.5
  - @prosopo/api-express-router@3.1.89
  - @prosopo/database@4.0.35
  - @prosopo/datasets@3.1.84
  - @prosopo/env@3.6.58
  - @prosopo/ipinfo@0.4.4
  - @prosopo/keyring@2.9.91
  - @prosopo/load-balancer@2.10.46
  - @prosopo/types-database@5.5.5
  - @prosopo/types-env@2.11.4
  - @prosopo/user-access-policy@3.14.5

## 5.10.3
### Patch Changes

- f4e4a83: chore(deps): roll up the open dependabot bumps (react 19.3, mongoose 9.10, @polkadot/util 14, redis 6, cron-parser 5, react-i18next 17 with i18next 26, @scure/base 2, cypress 16, rollup/babel plugin majors, vitest 4.1.11, angular 20.3.28, js-yaml)
- c386199: Carry each detector bundle's `payloadLayout` from its pool entry through to the decoder.
  
  Pool bundles now ship an extra opaque per-bundle value alongside the private key and inner config, and the decoder needs it to read what that bundle's detector produced. The pool loader reads it from `{id}.json`, the persist and admin-push paths keep it, and the frictionless decrypt passes it to `decodePayload` along with the key.
  
  Bundles without one — pools built before this — behave exactly as before, so a provider can be updated ahead of its pool.
  
  Covered by pool tests that the value survives load, persist and reload, and by the existing decrypt tests.
- 4d45e3d: Stop `DecisionMachineRunner` retaining every instance, and re-roll the frictionless widget onto another provider on an unrecognised error.
  
  `DecisionMachineRunner` enrolled itself in a module-level `Set` so an artifact upload could flush every runner's cache. That assumed runners were built once per process; they are built per request, and nothing pruned the set, so it grew for as long as the process lived and construction eventually began to fail. `WeakRef` did not bound it — the set held the wrapper, which outlives its referent. The registry is replaced by a generation counter: an invalidation bumps it, and a runner drops its cache when the value it carries no longer matches. Nothing holds a runner reference, so there is nothing to grow.
  
  The widget compounded it. The HTTP client does not throw on a 400 with a JSON body, so a provider-side failure came back looking like a normal result, and the frictionless guard turned it into a terminal error — no fallback, no retry, no restart timer. One unhealthy provider stranded the user on its first response even when every other node was healthy. Errors whose key we do not recognise are now thrown, which hands them to the existing provider re-roll. Integration faults (site key, origin, captcha type) and policy denials still display as before: another provider returns the same answer, and for those the message is the point. Errors with no key at all are unchanged, since hard blocks arrive in that shape. A site's error callback now also fires once retries are exhausted, which it previously did not.
- Updated dependencies [f4e4a83]
- Updated dependencies [c386199]
- Updated dependencies [d710b7f]
- Updated dependencies [d4e9425]
- Updated dependencies [ae121df]
- Updated dependencies [0be8838]
  - @prosopo/api-express-router@3.1.88
  - @prosopo/captcha-severity@1.1.1
  - @prosopo/common@3.1.56
  - @prosopo/database@4.0.34
  - @prosopo/datasets@3.1.83
  - @prosopo/keyring@2.9.90
  - @prosopo/locale@3.4.3
  - @prosopo/native-ja4@0.0.6
  - @prosopo/native-merkle@0.0.6
  - @prosopo/redis-client@1.0.36
  - @prosopo/types-database@5.5.4
  - @prosopo/types@5.8.4
  - @prosopo/user-access-policy@3.14.4
  - @prosopo/util-crypto@13.5.32
  - @prosopo/web-bot-auth@0.1.1
  - @prosopo/util@3.3.10
  - @prosopo/api@4.2.4
  - @prosopo/api-route@2.6.59
  - @prosopo/env@3.6.57
  - @prosopo/ipinfo@0.4.3
  - @prosopo/load-balancer@2.10.45
  - @prosopo/logger@2.0.10
  - @prosopo/types-env@2.11.3

## 5.10.2
### Patch Changes

- 98ab052: Serve a repeat caller the same detector bundle.
  
  `/detector/assign` picked a bundle at random on every request. The provider now
  records which bundle it served a caller and returns that one for a bounded
  period, so a returning visitor gets a stable bundle instead of a fresh draw each
  time. Any bundle performs identically, so this is not visible to users. If Redis
  cannot answer, assign falls back to the previous behaviour rather than failing.
  
  Also fixes the `assignDetectorBundle` tests, which were failing on main and had
  gone unnoticed because the file was named `*.test.ts` while CI only runs
  `*.unit.test.ts`. Renamed so it runs, and replaced the mock that
  `clearAllMocks` was silently emptying.
- 028a158: Add optional field `dz` to detector payload
- 1f0598c: Derive the detector bundle for a caller instead of storing it.
  
  `assignDetectorBundle` now picks the bundle with a keyed hash of the caller's
  address, using a per-provider secret kept on the pool volume. Same caller, same
  bundle, with nothing recorded and nothing to expire — which also means the
  result no longer changes when the cache is unavailable.
  
  Replaces the Redis client → bundle entry added in the previous patch, so
  `bindDetectorBundleToClient` and its TTL constant are gone.
- 3958046: Keep a detector bundle binding for as long as its payload is accepted
  
  The `detectorSessionId → bundleId` binding held the only key able to read a
  detector payload, and expired after 60 seconds. The frictionless flow accepts a
  payload for ten minutes (`DEFAULT_MAX_TIMESTAMP_AGE`). For nine of those ten
  minutes the provider would therefore accept a payload it had already discarded
  the means to decrypt: `resolveDecryptAttempts` returns an empty key list, the
  decrypt loop never runs, the score is forced to 1 and the caller is challenged
  despite nothing having been measured about them.
  
  Sixty seconds is ample for the assign → submit gap in the normal case — it is
  around 1.5s — but it only has to stall once to be lost, and a backgrounded
  mobile tab is enough.
  
  The two values are now one value. `DEFAULT_MAX_TIMESTAMP_AGE` moves from a
  private constant in `frictionlessTasks` to `@prosopo/types`, the only package
  both the provider and the database can see, and `DETECTOR_BUNDLE_TTL_SECONDS` is
  derived from it instead of being written down a second time. A unit test pins
  the relationship so they cannot drift apart again.
  
  The TTL cannot now outlive the payload-age check, so this does not widen the
  window in which any payload is usable. Bundle selection is unaffected: which
  bundle a caller receives is derived from their IP and a server secret, not from
  this binding's lifetime.
- 0cdf286: Log why a detector bundle could not be resolved
  
  `resolveBundleByDetectorSession` returns undefined on three unrelated
  conditions: the caller sent no detector session id, the
  `detectorSessionId → bundleId` Redis binding was absent or had expired, or the
  binding named a bundle this provider no longer holds in its pool.
  
  All three surface downstream as the same thing — `resolveDecryptAttempts`
  hands back an empty key list, the decrypt loop never runs, and the score is
  forced to 1 with `DECRYPTION_FAILED`, so the caller is challenged despite
  nothing having been measured about it. They need different fixes, but nothing
  recorded which one had happened: the only line carrying that detail logged at
  `debug`, which is below the level aggregated log search runs at, and it could
  not have separated them anyway because `resolveDecryptAttempts` omits the
  `bundleId` whenever the attempt list is empty.
  
  Adds a single `info` line, `"Detector bundle not resolved"`, carrying a `cause`
  of `noDetectorSession`, `noBinding` or `bundleNotInPool`, plus the `bundleId`
  in the last case. It is emitted only on the failure path, so there is no cost
  on the hot path, and the pool lookup now happens after the binding check rather
  than before it.
  
  No behavioural change — the same conditions return undefined as before.
- ea4e6aa: Persist the optional `cg` and `sm` session fields, which were not being written.
- 028a158: Add optional session field `dz`.
- Updated dependencies [98ab052]
- Updated dependencies [028a158]
- Updated dependencies [1f0598c]
- Updated dependencies [3958046]
- Updated dependencies [864ddde]
- Updated dependencies [028a158]
  - @prosopo/database@4.0.33
  - @prosopo/types-database@5.5.3
  - @prosopo/types@5.8.3
  - @prosopo/locale@3.4.2
  - @prosopo/env@3.6.56
  - @prosopo/types-env@2.11.2
  - @prosopo/api@4.2.3
  - @prosopo/api-express-router@3.1.87
  - @prosopo/common@3.1.55
  - @prosopo/datasets@3.1.82
  - @prosopo/ipinfo@0.4.2
  - @prosopo/keyring@2.9.89
  - @prosopo/load-balancer@2.10.44
  - @prosopo/user-access-policy@3.14.3

## 5.10.1
### Patch Changes

- fad87b7: Populate `abuserScore` on the IP comparison result so `ipValidationRules` can use it. The field was read when evaluating `abuseScoreExceedAction` but never set, so that rule never fired for any site. Also counts both IPs exceeding the threshold as one condition rather than two, which previously mis-counted under `requireAllConditions`.
- 477b4e7: Persist cv and sq from detector payload, and refresh the decoder bundle
- e4d6f06: Persist cg and sm opaque payload keys
- 24d6b7b: Persist `cv` and `sq` on the session record. Both were decoded from the detector
  payload and copied onto the session params, but `createSession` had no entry for
  them and dropped them before the write — the same hop where `b` was being lost.
  Escalation sessions now carry them forward alongside `g` / `i` / `b`.
  
  The client-supplied `b` signal map is bounded and stripped of keys Mongo cannot
  store as field names before it reaches the record, so a malformed or oversized
  payload can no longer fail the session insert and turn into a failed captcha
  request.
- Updated dependencies [0d479f9]
- Updated dependencies [477b4e7]
- Updated dependencies [e4d6f06]
  - @prosopo/load-balancer@2.10.43
  - @prosopo/types-database@5.5.2
  - @prosopo/types@5.8.2
  - @prosopo/api@4.2.2
  - @prosopo/api-express-router@3.1.86
  - @prosopo/database@4.0.32
  - @prosopo/datasets@3.1.81
  - @prosopo/env@3.6.55
  - @prosopo/ipinfo@0.4.1
  - @prosopo/keyring@2.9.88
  - @prosopo/types-env@2.11.1
  - @prosopo/user-access-policy@3.14.2

## 5.10.0
### Minor Changes

- 886b664: Optionally answer `/healthz` with the node nearest the caller.
  
  `/healthz` tells a client which node to pin its captcha calls to, and a node has always answered with its own name — so the pin is whatever the DNS layer picked. The DNS layer only sees the client's address when the client's resolver forwards it, which many do not. The provider always sees it, because the connection is already open.
  
  Behind `PROSOPO_HEALTHZ_GEO_STEERING`, off by default. With it off nothing in this change runs and the response is unchanged, headers included.
  
  - `IpInfoService.country(ip)` is a new MaxMind-only fast path: an in-process, synchronous read of the memory-mapped database, returning an ISO 3166-1 alpha-2 code or `undefined`. `lookup()` is unchanged and still prefers ipapi.is for its threat data; a country lookup does not need that data and must not pay a network call for it. Added to `IIpInfoService` in `@prosopo/ipinfo` and `@prosopo/types-env`.
  - The country → host map is configuration, supplied by the deployment as JSON in `PROSOPO_HEALTHZ_GEO_ROUTES`. It is also the candidate set: a host that must not receive traffic simply does not appear in it. An unparseable or empty map leaves steering off rather than failing startup.
  - A background poller (`PROSOPO_HEALTHZ_GEO_PROBE_INTERVAL_MS`, `PROSOPO_HEALTHZ_GEO_PROBE_TIMEOUT_MS`) tracks each candidate's health. Every candidate starts down and only becomes up on a successful probe, so a poller that has not run or is failing leaves steering off. The request path reads a boolean and never awaits a probe.
  - The handler never awaits readiness. It reads `ipInfoService.isAvailable()`, which is false before the environment is ready, and answers with its own name. Loopback and private-range callers — deploy gates, container health checks — short-circuit the same way. `/healthz` stays dependency-free.
  - `Cache-Control: no-store, private` is set whenever steering is on, before the decision, so it covers every branch. The answer varies per caller and no intermediary may cache and replay it.
  - `prosopo_healthz_geo_outcomes_total{outcome}` on `/metrics` counts `steered`, `not_steered`, `target_down` and `geo_unavailable`. Every outcome but the first falls back to the node's own name, which is also the behaviour with steering off, so nothing else would show that steering had stopped working.
  
  No client-side change: the load balancer already pins to whatever `host` the response carries.

### Patch Changes

- 0c1f301: feat(types,provider): report `host` in `/details`
  
  `providerDetailsSchema` grows an optional `host`, and the `/details` handler
  populates it from `config.host`, falling back to the request's hostname when
  that is unset — the same shape `/healthz` already uses.
  
  `/details` already reports the version and Redis readiness; it just did not
  say which node answered. Callers that want the answering node's identity can
  now read it there instead of inferring it from a liveness endpoint.
  
  The field is optional on purpose. A fleet is mixed-version part-way through a
  rolling deploy, so a required field would fail validation against a node that
  has not been upgraded yet. Consumers should treat it as absent-or-string.
  Purely additive: nothing existing changes shape.
- 32d286d: Persist b from detector payload
- Updated dependencies [886b664]
- Updated dependencies [0c1f301]
- Updated dependencies [32d286d]
  - @prosopo/ipinfo@0.4.0
  - @prosopo/types-env@2.11.0
  - @prosopo/types@5.8.1
  - @prosopo/types-database@5.5.1
  - @prosopo/env@3.6.54
  - @prosopo/api@4.2.1
  - @prosopo/api-express-router@3.1.85
  - @prosopo/database@4.0.31
  - @prosopo/datasets@3.1.80
  - @prosopo/keyring@2.9.87
  - @prosopo/load-balancer@2.10.42
  - @prosopo/user-access-policy@3.14.1

## 5.9.0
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

- 934fa5d: feat(types,provider): carry the client's `b` signal map on DetectorResult
  
  `DetectorResult` grows an optional `b?: Record<string, string[]>`, and
  `getBotScore` forwards it, following the same shape as the existing `g`, `i`,
  `sw`, `md`, `bn` and `fs` fields: read off the decoded payload, passed through
  untouched, absent for clients that predate it.
  
  Typing it is the whole change. Without it the field arrives on the provider
  untyped and any rule reading it has to assert its shape at the call site.
  
  The map is keyed by signal name with a short list of strings per key. It is
  empty for the great majority of sessions, so anything consuming it should
  treat absent and empty as the same thing. Adding a key is a client-side
  change and needs no deploy here — an existing decoder passes through keys it
  predates rather than dropping the ones it knows, which is the property that
  lets the two sides move independently.
- 27f525e: Stop the puzzle difficulty ladder silently replacing a site's own puzzle settings.
  
  An escalated puzzle session samples its render settings from a difficulty band, and a sampled band sets every knob — decoy count, edge darkness, hole darken, piece scale and tolerance. While that is happening the site's configured `puzzle` block and `puzzleTolerance` are not consulted at all. For a site using escalation that is the intent; for a site that deliberately configured an easier puzzle it means the settings it saved never render, which reads as "my settings aren't being saved".
  
  Two changes:
  
  `puzzleMaxDifficulty` is a new client setting — the puzzle counterpart to `imageMaxRounds`. It caps how far automatic escalation may climb the ladder, and `0` pins the site to level 0, the documented "nothing escalated" case where the session is left bare and the site's own settings render every time. It defaults to `MAX_AUTO_ESCALATION_LEVEL`, so sites that never set it keep the behaviour they have.
  
  Separately, the paths that measured nothing about a client — `MISSING_TOKEN`, `MISSING_HEAD_HASH` and `DECRYPTION_FAILED` — no longer feed the ladder. Each sizes its challenge from a fixed constant chosen to be short ("prove you're human quickly", per their own comments), not from any signal the client produced, but those constants sit above the default baseline of `DEFAULT_SOLVED_COUNT` and so scored as an escalation. A site whose CSP blocks the detector bundle sends no token on every request, so every one of its users was permanently escalated. `OLD_TIMESTAMP` deliberately keeps the ladder: its round count comes from `timestampDecayFunction`, which scales with staleness and is a real graduated measurement.
  
  Explicit router and traffic-filter overrides are unaffected in both cases — an operator naming a value still gets it.
- a0c87c7: feat(provider): sign captcha image URLs with short-lived tokens
  
  Captcha image URLs are permanent, unauthenticated and cacheable. Harvest the
  URLs once and the entire image pool can be refetched indefinitely, offline and
  unattributably — which is what makes scraping the demo dataset cheap, and why
  regenerating the dataset alone never fixes it.
  
  `AssetsResolver` has been declared in `@prosopo/types` and called by
  `parseCaptchaAssets` since the image flow was written, but nothing ever assigned
  it. `env.assetsResolver` was always `undefined`, so `item.data` went out exactly
  as stored. This fills that hook with a bunny.net token-authentication signer.
  
  Signing happens strictly below `item.data`. The item hash stays
  `blake2b(image bytes)`, so `captchaId`, `captchaContentId` and `datasetId` are
  untouched and no dataset has to be rebuilt to adopt this — a signed URL is never
  itself hashed. The resolver is constructed per request rather than per process,
  so each challenge's URLs expire on their own clock and can optionally be bound
  to the requesting IP via `ZoneSecurityIncludeHashRemoteIP`.
  
  The scheme was checked against a live token-auth pull zone before being written:
  a correctly signed URL returns 200, while a tampered token, an expired token,
  and a token replayed against a different path all return 403. The token is bound
  to its exact path, so one harvested URL cannot be rewritten across the pool.
  
  Inactive unless `PROSOPO_ASSET_TOKEN_KEY` is set. Without it the resolver is
  `undefined` and the response is byte-for-byte what it is today, so this can ship
  ahead of the infrastructure change.
  
  Ordering matters when it is switched on. The pull zone only excludes
  `token`/`expires` from its cache key while token authentication is enabled: with
  it on, repeated requests carrying different tokens still hit cache; with it off,
  every distinct `expires` becomes its own cache entry and every image misses.
  Enabling the zone first is worse still — unsigned requests 403 and image
  captchas break — so the zone has to be switched over promptly after providers
  begin signing, not before.
- Updated dependencies [929d99b]
- Updated dependencies [934fa5d]
- Updated dependencies [b2183f9]
- Updated dependencies [27f525e]
- Updated dependencies [af267c2]
  - @prosopo/types@5.8.0
  - @prosopo/types-database@5.5.0
  - @prosopo/database@4.0.30
  - @prosopo/web-bot-auth@0.1.0
  - @prosopo/user-access-policy@3.14.0
  - @prosopo/api@4.2.0
  - @prosopo/api-express-router@3.1.84
  - @prosopo/datasets@3.1.79
  - @prosopo/env@3.6.53
  - @prosopo/ipinfo@0.3.25
  - @prosopo/keyring@2.9.86
  - @prosopo/load-balancer@2.10.41
  - @prosopo/types-env@2.10.46

## 5.8.1
### Patch Changes

- 162f591: Make the MaxMind fallback answer lookups instead of silently failing all of them.
  
  `MaxMindBackend` was configured with `cityDbPath` pointing at `GeoLite2-Country.mmdb` (`MAXMIND_DB_PATH`), and only ever called `city()`. `Reader.open()` accepts any valid `.mmdb`, so the reader opened, `isAvailable()` reported `true`, and the backend advertised itself as a working fallback — but `city()` checks `metadata.databaseType` and throws `BadMethodCallError` against a Country database. The throw was swallowed at `debug` level, `asnReader` was never configured because nothing read a path for it, and every lookup fell through to `{ isValid: false, error: "No MaxMind data available for IP" }`.
  
  The failure was invisible for as long as ipapi.is was up, because `IpInfoService` only reaches MaxMind when the ipapi.is lookup fails. When the self-hosted ipapi.is sidecar went down on five production provider nodes, IP lookups did not degrade to MaxMind — they failed outright, and `compareIPs` returned "Failed to lookup both IP addresses" for every request whose challenge IP differed from its solution IP.
  
  Three changes:
  
  - `MaxMindBackend` latches the database kind on the first `BadMethodCallError` and uses `country()` from then on, so a Country database yields country and country code rather than nothing. The latch means the rejection is constructed once per process, not once per request, and a genuine City database never pays for a second lookup. The mismatch is logged once at `warn` with the offending path, because silent degradation is what let this sit unnoticed.
  - `maxmindAsnDbPath` is read from `MAXMIND_ASN_DB_PATH`. The image has downloaded `GeoLite2-ASN.mmdb` alongside City and Country since the Dockerfile was written, but nothing ever opened it, so the fallback could not name a provider or an AS number.
  - `deepValidateIpAddress` logs `ip1Error` and `ip2Error` alongside the top-level comparison error. "Failed to lookup both IP addresses" on its own does not distinguish an IP that is absent from the database from a backend that is down, and diagnosing the difference meant going onto the host.
  
  Deployments should also point `MAXMIND_DB_PATH` at `GeoLite2-City.mmdb`, which the image already ships: country-level data is enough for geoblocking but carries no coordinates, so the IP distance rule cannot run against it.
- 9149dff: fix(provider): give the routing machine the request user agent, not the hashed one
  
  `decryptPayload` returns `userAgent` already hashed — it exists so
  `runUserAgentMismatchCheck` can compare it against `hashUserAgent(request UA)`.
  The frictionless handler was also passing that hash into `derivePlatform` and
  `raw.userAgent` on the routing context, so every UA-derived signal the routing
  machine sees was computed from a 32-character hex digest.
  
  `platform.isApple` was therefore always false on the fresh frictionless path.
  Not usually — always: the regex matches `iPhone` / `iPad` / `Macintosh`, and
  every one of those contains a letter outside `[0-9a-f]`, so no hash can match.
  The UA fallback inside `isMobile` was dead for the same reason and only worked
  when ipInfo supplied the bit.
  
  The dedup replay a few hundred lines above already read
  `req.headers["user-agent"]` directly, so the two paths disagreed about the same
  request. The fresh path now reads the header too. The hashed value is untouched
  where it belongs — it still goes to the decision machine for the mismatch check.
  
  Two live consequences, both of which restore intended behaviour:
  
  - `pow-baseline-apple-passthrough` in the global routing machine could never
    fire on a fresh session. Apple devices on a PoW baseline fell through to the
    rate ladder and were escalated to image captchas on volume alone. This is
    what put a genuine iPhone — bot score 0.219 against a 0.5 threshold, zero
    triggered detectors — into an image challenge.
  - `isUndeclaredMiddlebox` in the shared route checks gates on
    `isAppleUa(raw.userAgent)`, so the `UNDECLARED_VPN_TCP_STACK` escalation was
    unreachable on that path. It is not new or untested logic — it already fires
    on the paths that carry the real UA — it simply becomes reachable here too.
  
  Rules classifying on `platform.osNameIn` / `browserNameIn` / `deviceTypeIn` were
  misclassifying on this path for the same reason, and now resolve correctly.
  
  Covered by a regression test that asserts the routing context receives the real
  user agent and resolves `isApple` for an iPhone UA; it fails against the old
  code with `isApple: false`.
- Updated dependencies [8a63ea3]
- Updated dependencies [162f591]
  - @prosopo/database@4.0.29
  - @prosopo/ipinfo@0.3.24
  - @prosopo/env@3.6.52
  - @prosopo/api-express-router@3.1.83

## 5.8.0
### Minor Changes

- e22d5fb: Add an arbitrary-header match dimension to user access policies.
  
  A `Block` or `Restrict` rule can now target a named request header with an `equals`, `contains`, `notEquals`, `notContains`, `notEqualsAny` or `notContainsAny` operator. The negated operators back the portal's allow-list mode — block unless the header matches; the `*Any` pair carries a list of accepted values in `headerValue` so an allow-list over several values of the same header fires only when the header matches none of them (separate single-value rules would each fire on the other's value and block everything). Because substring `contains` and per-rule operators can't be expressed as a Redis TAG query — and an allow-list rule must still fire on a request that omits the header — the header condition is carried on the rule as `headerName`/`headerValue`/`headerOperator` and evaluated in code against the raw request headers, while an indexed `headerMatch` sentinel makes every header rule a matching candidate for every request. Header rules contribute one point to rule specificity ranking, mirroring the other scalar dimensions.
  
  The raw request headers are a **required** argument of `getPrioritisedAccessRule` / `CaptchaManager.getPrioritisedAccessPolicies`, with no default. A negated header operator treats a missing header as "does not match", so a lookup that quietly ran with an empty header map would fire every allow-list rule on every request. Every lookup now passes them: the request-time block middleware, the verify-path hard-block check, the `/frictionless` policy and dedup lookups, and the image / PoW / puzzle challenge endpoints.
  
  `getPrioritisedAccessRule` now caches only the candidate fetch and ranks per request, because the header verdict depends on data that is not part of the cache key. This also closes a latent gap where `os` was never part of `hardBlockCacheKey`, so a cached ranked list could serve one operating system's verdict to a request from another.

### Patch Changes

- 6f57ee9: chore(deps-dev): bump @types/uuid from 10.0.0 to 11.0.0
- 6f57ee9: chore(deps): bump the npm-minor-and-patch group across 1 directory with 3 updates
- c59f8a6: Remove the account-wide commitment fallback from image captcha verification.
  
  `verifyImageCaptchaSolution` fell back to `getDappUserCommitmentByAccount` when
  the token carried no `commitmentId`, returning the first *approved* commitment
  in the account's history — any age, any session.
  
  That fallback predates the Procaptcha token (#1263, 2024-06-06), which has
  carried `commitmentId` on every image solve since; `Manager.ts` sets it
  unconditionally for this captcha type, and it is `optional()` on the schema only
  because PoW shares the token shape and identifies its work by `challenge`.
  
  It could only ever return the wrong record. For a returning user whose current
  solve was not yet approved it produced an approved commitment from an earlier
  visit, which carries no `clientSessionId`, so the session correlation compared
  the live id against `undefined` and reported `CLIENT_SESSION_MISMATCH` — a token
  replay that never happened. Observed in production at scale on the image
  path while PoW, which resolves its exact challenge record, was unaffected.
  
  Verification now requires a `commitmentId` and returns
  `API.USER_NOT_VERIFIED_NO_SOLUTION` without one. A token that names no
  commitment cannot be verified against one.
- Updated dependencies [f8a41fe]
- Updated dependencies [6f57ee9]
- Updated dependencies [6f57ee9]
- Updated dependencies [6f57ee9]
- Updated dependencies [6f57ee9]
- Updated dependencies [e22d5fb]
- Updated dependencies [9386e5e]
- Updated dependencies [6fd727c]
- Updated dependencies [b6918c0]
- Updated dependencies [d288371]
  - @prosopo/database@4.0.28
  - @prosopo/user-access-policy@3.13.0
  - @prosopo/native-ja4@0.0.5
  - @prosopo/native-merkle@0.0.5
  - @prosopo/types@5.7.0
  - @prosopo/util@3.3.9
  - @prosopo/puzzle-assets@0.1.4
  - @prosopo/types-database@5.4.1
  - @prosopo/env@3.6.51
  - @prosopo/api@4.1.6
  - @prosopo/api-express-router@3.1.82
  - @prosopo/api-route@2.6.58
  - @prosopo/common@3.1.54
  - @prosopo/datasets@3.1.78
  - @prosopo/ipinfo@0.3.23
  - @prosopo/keyring@2.9.85
  - @prosopo/load-balancer@2.10.40
  - @prosopo/logger@2.0.9
  - @prosopo/redis-client@1.0.35
  - @prosopo/types-env@2.10.45

## 5.7.0
### Minor Changes

- 8a670d3: Remove the provider-side context validation path.
  
  The provider read a per-context baseline out of `clientcontextentropies` on the frictionless path and compared a session's head hash against it. The task that wrote that collection was removed from the provider on 2026-08-21, so the read has returned `undefined` ever since and the branch has been dead in every deployment since then. Computing and applying the baseline now happens off-provider.
  
  Removed: `contextAwareValidation.ts`, the decision-machine branch that used it, `getClientContextEntropy` on the provider and its database method, the `clientContextEntropy` table registration, the unused `getRoundsFromSimScore` helper, and the `contextAwareEnabled` parameter threaded into image verification — which logged and then did nothing, its return commented out.
  
  Also removes the per-site `settings.contextAware` block that configured it, along with `ContextAwareSchema`, `IContextAware`, `IContexts`, `ContextConfigSchema`, `contextAwareThresholdDefault` and `expandContexts`, the legacy `default`/`webview` context keys and their helpers, and `FrictionlessReason.CONTEXT_AWARE_VALIDATION_FAILED`. The site-key registration CLI no longer writes a `contextAware` default into new sites.
  
  `ContextType`, `contextTypeFromSession` and `deviceContextTypes` stay — the off-provider work keys on them. `ClientContextEntropyRecord` and its schema stay for the same reason; only the provider's use of them goes.
  
  No behaviour change: every path removed here was already inert.

### Patch Changes

- 7fd6eb2: Add a `browser` match dimension to access rules.
  
  Rules can now be scoped to the browser classified server-side from the request
  User-Agent (`chrome`, `safari`, `firefox`, `edge`, `opera`, `samsung_internet`,
  `wechat`, `facebook`, `instagram`, `ie`, `unknown`), mirroring the existing `os`
  dimension. The classifier duplicates `@prosopo/decision-machines`' `uaClassify`
  because the provider request path cannot depend on that package.
  
  Also fixes `os` never getting its own probe on the Redis split-query hot path:
  `SCALAR_USER_SCOPE_FIELDS` in `redisRulesSplitQuery` had not been updated when
  the OS dimension landed, so an OS-only rule was reachable only via the
  `no-user-scope` fall-through, competing for that probe's candidate budget
  against genuine client-wide blocks.
  
  The Redis index gains a `browser` TAG field. `createRedisIndex` hashes the index
  definition and drops/recreates when the hash changes, so this needs no manual
  migration — verified locally: the index came back carrying `browser` and the
  stored hash moved to match.
- 424e467: Add `@prosopo/captcha-severity` and use it for the access rules and the traffic filter.
  
  "Which captcha challenge is stricter" is one idea with several callers, and each answered it with its own table: the traffic filter combining multiple `challenge` matches on one request (`resolveChallengePolicy`), the access rules breaking ties between equally-specific rules (`ruleHarshness`), and downstream routing consumers. They agreed on the order — image > puzzle > pow > frictionless — but nothing held them to it, and they disagreed on the encoding.
  
  The new package has **zero dependencies**, deliberately. Captcha types are string enums, so a plain `string` parameter accepts them without importing `CaptchaType` — and that import would not be free, because it lives in a module that pulls zod in for its schemas. Some consumers bundle this standalone under a hard source-size ceiling that a runtime dependency on the `@prosopo/types` barrel has breached before.
  
  Two APIs, because "stricter" means two different things:
  
  - `rankCaptchaType` / `isStricterCaptchaType` compare the **type alone**, for callers that choose the type independently of its settings — as the traffic filter does, picking the strictest type and then separately merging the hardest parameters from every matched category.
  - `captchaPolicySeverity` / `isStricterCaptchaPolicy` compare a **whole policy**, type first and its own difficulty setting second, for callers where one complete policy must beat another and a tie on type alone would otherwise be decided by argument order.
  
  **Fixes an ordering bug in the access rules.** `ruleHarshness` scored `base + solvedImagesCount` with tiers 10 apart, and `solvedImagesCount` is validated by `imageMaxRoundsFieldSchema` — `number().int().min(2)`, with no upper bound and an `imageMaxRounds` default of 32. A `Restrict[pow]` rule carrying 32 rounds therefore scored 42 and outranked a `Restrict[image]` rule at 30, exactly inverting the intended order; 11 rounds on a puzzle rule was enough to do it. The intra-type component is now clamped below the tier gap, so no setting can lift a rule over a stricter captcha type.
  
  One further behaviour change: pow rules now break ties on `powDifficulty` rather than `solvedImagesCount`. Rule authoring drops `solvedImagesCount` for pow, so every pow rule previously scored at the bottom of its tier regardless of difficulty. Image and puzzle both keep `solvedImagesCount` — it is the severity currency they share, which the provider maps onto a puzzle difficulty level via `severityToPuzzleDifficulty` rather than treating as a literal round count.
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
- 4810cb3: Fix `computeFrictionlessScore` returning `NaN` when `scoreComponents` carries a non-numeric field.
  
  The score was summed with `Object.values(...).reduce((acc, val) => acc + val, 0)` over every defined value. `ScoreComponents` also carries two non-numeric diagnostic fields — `triggeredDetectors` (`number[]`) and `shadowDomPenalty` (`boolean`) — and neither has an arithmetic weight anywhere in the scoring path. `+` on an array coerces the accumulator to a string, so any numeric component summed *after* an array turned the running total into string concatenation and the final `Math.min(1, ...)` into `NaN`:
  
  ```
  0.42 + []    -> "0.42"
  "0.42" + 0.3 -> "0.420.3"
  Math.min(1, "0.420.3") -> NaN
  ```
  
  This was reachable in production rather than theoretical. The Mongoose schema declares `triggeredDetectors` as an array path and Mongoose defaults array paths to `[]`, so the field is present on every session read back from the database even when the frictionless handler omitted it; the pow / puzzle / image tasks then spread `dnsAsymmetry` on afterwards, landing it after the array in key order. Every solve-time recompute on a session with `dnsAsymmetry > 0` produced `NaN`.
  
  Only numeric values now contribute. `shadowDomPenalty` no longer silently adds a full `1.0` when true. A genuinely numeric `NaN` component still propagates — `typeof NaN === "number"`, so it survives the filter deliberately — because a score that cannot be computed must not read as a low one.
  
  The recomputed value is not persisted (neither `sessions` nor `usercommitments` stores it) and no decide rule currently branches on `input.score`, so the impact to date was a `NaN` in the solve-time log line and in `DecisionMachineInput.score`.
- 3d2176d: Move the puzzle difficulty ladder into `@prosopo/captcha-severity`, so every consumer derives a difficulty from one table.
  
  `PUZZLE_DIFFICULTY_LEVELS`, `MAX_AUTO_ESCALATION_LEVEL`, `MIN_DECOY_HOLE_DARKEN_MARGIN`, `clampDifficultyLevel` and `severityToPuzzleDifficulty` lived in `provider/src/tasks/puzzle/puzzleDifficulty.ts`, reachable only from inside the provider — the severity package's own docs described the ladder at length but did not hold it. Anything else that has to answer "what difficulty is this puzzle" had to restate the mapping, and the consumers that author and edit puzzle rules sit outside the provider.
  
  They can import it now. The severity package already answers "which of these policies is stricter" off `solvedImagesCount`; the ladder answers what a puzzle policy carrying that number is actually served at, which is the same question one step further in.
  
  Sampling a concrete render from a level's bands stays in the provider as `samplePuzzleDifficulty`: it needs `IPuzzleSettings` from `@prosopo/types` and a `node:crypto`-backed sampler, and the severity package's zero-dependency, browser-safe property is load-bearing for consumers that bundle it standalone.
  
  Adds `puzzleDifficultyToSeverity`, the inverse of `severityToPuzzleDifficulty`. Writers need that direction — a rule editor turning a chosen difficulty into the field the rule carries, or rule authoring normalising a count inherited from the image path. Each level spans two rounds, so without a canonical value per level a writer picks between numbers that produce the identical puzzle, and the difference survives only to break severity ties arbitrarily. The round-trip is pinned by tests.
  
  No behaviour change in the provider: same table, same thresholds, same clamping.
- Updated dependencies [7fd6eb2]
- Updated dependencies [424e467]
- Updated dependencies [1b77849]
- Updated dependencies [89dd38a]
- Updated dependencies [80f73c1]
- Updated dependencies [3d2176d]
- Updated dependencies [8fce190]
- Updated dependencies [8a670d3]
  - @prosopo/user-access-policy@3.12.33
  - @prosopo/captcha-severity@1.1.0
  - @prosopo/util-crypto@13.5.31
  - @prosopo/api@4.1.5
  - @prosopo/api-express-router@3.1.81
  - @prosopo/api-route@2.6.57
  - @prosopo/common@3.1.53
  - @prosopo/database@4.0.27
  - @prosopo/datasets@3.1.77
  - @prosopo/env@3.6.50
  - @prosopo/ipinfo@0.3.22
  - @prosopo/keyring@2.9.84
  - @prosopo/load-balancer@2.10.39
  - @prosopo/locale@3.4.1
  - @prosopo/logger@2.0.8
  - @prosopo/redis-client@1.0.34
  - @prosopo/types@5.6.0
  - @prosopo/types-database@5.4.0
  - @prosopo/types-env@2.10.44
  - @prosopo/util@3.3.8
  - @prosopo/native-ja4@0.0.4
  - @prosopo/native-merkle@0.0.4

## 5.6.4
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
  - @prosopo/types-database@5.3.4
  - @prosopo/api@4.1.4
  - @prosopo/api-express-router@3.1.80
  - @prosopo/database@4.0.26
  - @prosopo/datasets@3.1.76
  - @prosopo/env@3.6.49
  - @prosopo/ipinfo@0.3.21
  - @prosopo/keyring@2.9.83
  - @prosopo/load-balancer@2.10.38
  - @prosopo/types-env@2.10.43
  - @prosopo/user-access-policy@3.12.32

## 5.6.3
### Patch Changes

- 458cf17: Let a site disable image or puzzle under frictionless, and give the puzzle a difficulty ladder.
  
  Adds `frictionlessTypes: { image, puzzle }` to `ClientSettingsSchema`. PoW is deliberately not toggleable: it is the decision machine's terminal fallback and the only type with no interaction requirement, so a site with both of these off still has a way to challenge. This replaces the practice of expressing "no image" as a `frictionlessImageThreshold` nobody can reach — the rung is a score boundary, and a site that wants image off should not have to encode that as an unreachable threshold.
  
  Enforcement is a single seam. `downgradePuzzleIfUnavailable` is replaced by `coerceToEnabledCaptchaType`, which folds render-availability together with the site's enabled-type constraint; the old helper fell back to image unconditionally, which on an image-disabled site would have served exactly the type the customer asked us never to serve. It is applied at the two points a session's captchaType is decided — `sendCaptcha` (after the routing machine, so it is the last word) and `buildEscalation` — which transitively covers the score ladder, the no-measurement gates, access-policy Restrict rules, traffic-filter category policies, routing-machine actions and detector-generated rules. Coercion only ever narrows, so it cannot hand a user a harder challenge than was asked for. A PoW escalation is not an escalation, so a site with both interactive types disabled no longer escalates a verified PoW solve at all.
  
  An image captcha expresses severity as a round count; a puzzle has none, so on an image-disabled site every escalation would otherwise collapse into an identical challenge. `PUZZLE_DIFFICULTY_LEVELS` is an ordered ladder mapped from that same round-count currency by `severityToPuzzleDifficulty`, expressed as rounds *above* the site's ordinary count so it means the same thing across sites. Each level is a band per knob rather than a fixed config, sampled per challenge: fixed values are learnable, and adjacent bands overlap so a single observed render does not identify the level a session was placed in. Level 0 samples nothing, leaving a site's own configured `puzzleTolerance` / `puzzle` settings in force — escalation should not silently rewrite configuration. Automatic escalation is capped below the hardest level, because with image disabled there is no fallback modality for a user who genuinely cannot solve it.
  
  Sampling reuses the stratified interleaved draw already used for piece size, extracted to `stratifiedSampler`, with one cursor per knob — a shared cursor would make the knobs advance in lockstep and let a solver infer the whole config, and hence the level, from a single value. Draws are server-side and per-challenge, never seeded from client-supplied input, so a request cannot be replayed to reproduce a render. The invariant the ladder walks toward — the real cutout staying the deepest region on the frame — is now enforced in `resolvePuzzleRenderSettings`, the only point the final pair is known, since site settings and a traffic-filter policy each set one half without sight of the other and can invert it through individually valid overrides.
  
  Also closes two paths that issued image challenges without honouring the sitekey's `imageMaxRounds`: `buildEscalation` took a router-supplied round count entirely unbounded, and `sendCaptcha` skipped its clamp whenever the routing context carried no ceiling. Both now fall back to the schema default rather than leaving the count unbounded.
- Updated dependencies [458cf17]
  - @prosopo/types@5.5.2
  - @prosopo/api@4.1.3
  - @prosopo/api-express-router@3.1.79
  - @prosopo/database@4.0.25
  - @prosopo/datasets@3.1.75
  - @prosopo/env@3.6.48
  - @prosopo/ipinfo@0.3.20
  - @prosopo/keyring@2.9.82
  - @prosopo/load-balancer@2.10.37
  - @prosopo/types-database@5.3.3
  - @prosopo/types-env@2.10.42
  - @prosopo/user-access-policy@3.12.31

## 5.6.2
### Patch Changes

- 0a88895: Project the session fields callers read, and let routing machines set puzzle overrides.
  
  `getSessionRecordBySessionId` lists its fields explicitly but declared a full `Session` return type. That type lie let callers read fields the projection never selected — they get `undefined`, with no error anywhere. This is the fourth time it has shipped: after the tcp-probe fields (verify-time TCP decide rules received `undefined` and never fired) and `clientMetaData` (#3141), this round found the entropy fingerprints plus the `g`/`i`/`sw`/`md`/`bn`/`fs` flags — which silently disabled the origin-session fallback in `getSessionRecordWithOriginFallback` *and* made it issue a redundant second query on every escalation, since every `needsX` check was trivially true and the origin read back `undefined` too — along with `ruleType` (fed into `DecisionMachineInput` by all three verify paths, so any decide rule gating on the matched access rule was dead), `powDifficulty` and `isProtect`.
  
  Adds the 13 missing fields, then makes it structural: the projection is now `SESSION_PROJECTION` and the return type is derived from it as `ProjectedSession`, so reading an unprojected field is a compile error. The other three projected queries were audited and are correct; `getClientRecord` is safe by construction for the same reason, its return type being `Pick`-narrowed to match.
  
  Separately, `RoutingMachineOutput` gains `puzzleTolerance` and `puzzle`, so a routing machine that inherits a trafficFilter `challenge` policy can reproduce it exactly. `getPuzzleCaptchaChallenge` re-derives its overrides from a live trafficFilter verdict, which a machine-chosen puzzle has no counterpart for, so the values are persisted on the session and layered in there. Both are bounded by the same field validators the portal uses.
  
  Also: `deriveTrafficPolicies` forwards a site's per-category `trafficFilter` policies to routing and decision machines, so a machine can tell "the operator rejects this egress class" from "the operator deliberately accepts it"; `sendCaptcha` now persists the router's `reason`, which previously never reached the session on the route phase and was invisible in the portal; and `runArtifactExport`'s schema generic is corrected from `z.ZodSchema<T>` (which pins Input === Output === T, so any `.default()` in the tree made `T` unify with the input shape) to `z.ZodType<T, z.ZodTypeDef, unknown>`.
- Updated dependencies [0a88895]
- Updated dependencies [360b737]
  - @prosopo/types-database@5.3.2
  - @prosopo/database@4.0.24
  - @prosopo/types@5.5.1
  - @prosopo/types-env@2.10.41
  - @prosopo/env@3.6.47
  - @prosopo/api@4.1.2
  - @prosopo/api-express-router@3.1.78
  - @prosopo/datasets@3.1.74
  - @prosopo/ipinfo@0.3.19
  - @prosopo/keyring@2.9.81
  - @prosopo/load-balancer@2.10.36
  - @prosopo/user-access-policy@3.12.30

## 5.6.1
### Patch Changes

- 8a9f7e9: Deferred access rules are now fetched at verify and excluded at request time.
  
  `deferToVerify` rules are skipped by the request-time middleware and enforced by `checkForHardBlock`, so a deferred rule is a hard block whatever its policy type. But `checkForHardBlock` fetched with `blockOnly`, which narrows the Redis pool to `@type:{block}` — a deferred `Restrict` was never fetched and so could never fire, despite `findHardBlockPolicy` being written to accept one.
  
  `deferToVerify` is now indexed. The request-time middleware uses `@type:{block} -@deferToVerify:{true}`, so deferred rules are filtered out in Redis instead of being fetched and discarded in JS. Verify emits a second, disjoint probe set for deferred rules rather than widening the block clause — merging the two populations into one probe would make them share a single `SPLIT_MAX_CANDIDATES_PER_SUB` budget, letting a dense deferred cohort truncate hard blocks out of the candidate set. The verdict cache key includes the distinction so the two lookups can't share a result. Adding the indexed field changes the index hash, so the index is rebuilt once on startup.
- e6d2dbc: Make the reserved test site keys usable end to end.
  
  They were honoured in some places and rejected in others, so a reserved key could not complete a flow. Two gaps are closed.
  
  `blockMiddleware` is mounted ahead of `domainMiddleware` and decides purely on IP/JA4/ASN, so it never saw the site key and a reserved key was refused before any site-key logic ran. It now skips access-rule evaluation for reserved keys. This only skips access-rule evaluation: the keys already force a deterministic verdict, and a token is bound to the reserved key it was issued under, so one cannot clear a captcha on a site protected by a real key.
  
  The challenge issuers — `getPoWCaptchaChallenge`, `getPuzzleCaptchaChallenge` and `getImageCaptchaChallenge` — each fetched a client record and rejected with `SITE_KEY_NOT_REGISTERED` when it was missing, which reserved keys have no reason to have. That broke the path the frictionless handler sets up, since it hands a reserved key an invisible PoW session whose next call is `getPowCaptchaChallenge`. Each now serves the existing dummy response, guarded directly after the maintenance-mode short-circuit it mirrors.
  
  Routing and decision machines needed no equivalent: `applyRoutingMachine` and `runDecisionMachine` are reached only from the frictionless handler, after its reserved-key early return.
- Updated dependencies [8a9f7e9]
- Updated dependencies [d7a0a64]
  - @prosopo/user-access-policy@3.12.29
  - @prosopo/load-balancer@2.10.35
  - @prosopo/database@4.0.23
  - @prosopo/types-database@5.3.1
  - @prosopo/env@3.6.46
  - @prosopo/types-env@2.10.40
  - @prosopo/api-express-router@3.1.77

## 5.6.0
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
  - @prosopo/types-database@5.3.0
  - @prosopo/types@5.5.0
  - @prosopo/database@4.0.22
  - @prosopo/types-env@2.10.39
  - @prosopo/api@4.1.1
  - @prosopo/api-express-router@3.1.76
  - @prosopo/datasets@3.1.73
  - @prosopo/env@3.6.45
  - @prosopo/ipinfo@0.3.18
  - @prosopo/keyring@2.9.80
  - @prosopo/load-balancer@2.10.34
  - @prosopo/user-access-policy@3.12.28

## 5.5.1
### Patch Changes

- Updated dependencies [5a17a65]
  - @prosopo/database@4.0.21
  - @prosopo/env@3.6.44
  - @prosopo/api-express-router@3.1.75

## 5.5.0
### Minor Changes

- 4b1cb19: Correlate a site-supplied session id across render and verify.
  
  A site can now hand the widget its own session identifier — Protect's JTI, or any per-user session id it already holds — and have the provider confirm at verify time that the token was earned in that same session. Render it with `data-sessionid="..."` or `renderOptions.sessionId`, resolved the same way `mode` and `language` already are, so implicit, explicit and invisible-button renders all pick it up. Pass the same value as the new trailing `clientSessionId` argument to `ProsopoServer.isVerified`.
  
  The widget attaches it to the solution as `clientMetaData.clientSessionId`. It is persisted on the captcha record (PoW, puzzle and image alike) and mirrored to a new top-level `clientMetaData` key on the session record — an object rather than a flat field, because more render-time metadata is expected to land there. It survives the PoW→image/puzzle escalation handoff, since the escalated widget is mounted with the same config.
  
  At verify, when the value is supplied and the solve does not carry exactly that value — including carrying none at all, which is what a token minted outside the site's session looks like — the token is disapproved with the new `ResultReason.CLIENT_SESSION_MISMATCH` (`API.CLIENT_SESSION_MISMATCH`, translated in all 31 locales), recorded on both the captcha record and the session.
  
  Omitting the id preserves existing behaviour, so this is opt-in and backward compatible. The verify request field is `clientSessionId` rather than `sessionId` because `VerificationResponse.sessionId` already means the provider's own frictionless session; same-named request and response fields meaning different things would be a trap for integrators.

### Patch Changes

- Updated dependencies [4b1cb19]
  - @prosopo/types@5.4.0
  - @prosopo/types-database@5.2.0
  - @prosopo/locale@3.4.0
  - @prosopo/api@4.1.0
  - @prosopo/api-express-router@3.1.74
  - @prosopo/common@3.1.52
  - @prosopo/database@4.0.20
  - @prosopo/datasets@3.1.72
  - @prosopo/env@3.6.43
  - @prosopo/ipinfo@0.3.17
  - @prosopo/keyring@2.9.79
  - @prosopo/load-balancer@2.10.33
  - @prosopo/types-env@2.10.38
  - @prosopo/user-access-policy@3.12.27

## 5.4.0
### Minor Changes

- b30ad41: Return the verified record's `sessionId` on the verify endpoints.
  
  `VerificationResponse` gains an optional `sessionId`, populated by the image, PoW and puzzle verify paths from the challenge/commitment record they looked up. It lets a caller correlate its own logs with the provider's: the sessionId is carried in neither the procaptcha token nor the verify request body, so the provider is the only party that can supply it. Absent when no record was found, or when the flow carried no session. Not tier-gated, since it is a correlation handle rather than a scoring signal.

### Patch Changes

- Updated dependencies [b30ad41]
  - @prosopo/types@5.3.0
  - @prosopo/api@4.0.15
  - @prosopo/api-express-router@3.1.73
  - @prosopo/database@4.0.19
  - @prosopo/datasets@3.1.71
  - @prosopo/env@3.6.42
  - @prosopo/ipinfo@0.3.16
  - @prosopo/keyring@2.9.78
  - @prosopo/load-balancer@2.10.32
  - @prosopo/types-database@5.1.12
  - @prosopo/types-env@2.10.37
  - @prosopo/user-access-policy@3.12.26

## 5.3.10
### Patch Changes

- 68a9b41: chore(deps): bump the npm-minor-and-patch group across 1 directory with 36 updates
- f850d07: chore(deps): bump body-parser and express
- 4cd6b04: Extend the failed image captcha integration test to assert the dapp verifies the challenge as disapproved, and add a test that a successful challenge still works after a failed one
- Updated dependencies [a2f4b13]
- Updated dependencies [68a9b41]
- Updated dependencies [68a9b41]
- Updated dependencies [f850d07]
- Updated dependencies [ce5a3d7]
- Updated dependencies [a9c0406]
- Updated dependencies [179a2b0]
- Updated dependencies [9bf4570]
  - @prosopo/database@4.0.18
  - @prosopo/locale@3.3.1
  - @prosopo/types@5.2.6
  - @prosopo/user-access-policy@3.12.25
  - @prosopo/util@3.3.7
  - @prosopo/ipinfo@0.3.15
  - @prosopo/api-express-router@3.1.72
  - @prosopo/puzzle-assets@0.1.3
  - @prosopo/env@3.6.41
  - @prosopo/api@4.0.14
  - @prosopo/api-route@2.6.56
  - @prosopo/common@3.1.51
  - @prosopo/datasets@3.1.70
  - @prosopo/keyring@2.9.77
  - @prosopo/load-balancer@2.10.31
  - @prosopo/logger@2.0.7
  - @prosopo/redis-client@1.0.33
  - @prosopo/types-database@5.1.11
  - @prosopo/types-env@2.10.36

## 5.3.9
### Patch Changes

- dfc1fa6: Two provider-DB latency fixes.
  
  **Pin the pending-stage sweep to its compound partial index.** `getUnstoredDappUserCommitments`, `getUnstoredDappUserPoWCommitments`, and `getUnstoredSessionRecords` now call `.hint("pendingStage_partial")`. Observed post-index-fix on 2026-08-21: mongo's planner sometimes picked plain `IXSCAN {_id:1}` over the compound `{pendingStage:1, _id:1}` for `find({pendingStage:true}).sort({_id:1})`, scanning the whole collection and filtering in memory until the 30s socket timeout killed the connection. Clearing the plan cache re-planned once but didn't prevent recurrence after future catalog changes — the hint makes the choice explicit and permanent.
  
  **Remove local context-entropy computation.** Deletes `sampleContextEntropy` (the `$sample`-then-`$lookup` aggregation), `setClientContextEntropy`, `ClientTaskManager.calculateClientEntropy`, and the `setClientEntropy` scheduler + CLI registration. Was accounting for ~36 minutes of DB time every 6h against `powcaptchas` and `sessions` — the `$lookup` fanned out to 10 000 session reads per invocation to produce 75 sampled sessionIds. Same computation now runs off-provider in the external job-runner across the full record set; the provider keeps `getClientContextEntropy` for the DM's read path (the job-runner writes to the same `clientcontextentropies` collection).
- Updated dependencies [dfc1fa6]
  - @prosopo/database@4.0.17
  - @prosopo/types-database@5.1.10
  - @prosopo/env@3.6.40
  - @prosopo/types-env@2.10.35
  - @prosopo/api-express-router@3.1.71

## 5.3.8
### Patch Changes

- Updated dependencies [127985f]
  - @prosopo/database@4.0.16
  - @prosopo/env@3.6.39
  - @prosopo/api-express-router@3.1.70

## 5.3.7
### Patch Changes

- 1afe466: Cache compiled decision-machine sandboxes; keyset-paginate the pending-stage sweep.
  
  - `DecisionMachineRunner` now hits `vm.createContext` + `new vm.Script` at most once per source blob (keyed by SHA-256). Exports `invalidateDecisionMachineScriptCache` and `invalidateAllDecisionMachineArtifactCaches`, both called from `updateDecisionMachine` after any artifact upload.
  - `getUnstoredDappUserCommitments` / `getUnstoredDappUserPoWCommitments` / `getUnstoredSessionRecords` switch from `skip(N)` pagination to keyset (`_id > afterId`). Compound partial index `{pendingStage:1, _id:1}` on all four collections so filter + sort ride one index. Fixes the sweep that was scanning 470k–1.2M docs per page under a large pending backlog.
- Updated dependencies [1afe466]
  - @prosopo/database@4.0.15
  - @prosopo/types-database@5.1.9
  - @prosopo/env@3.6.38
  - @prosopo/types-env@2.10.34
  - @prosopo/api-express-router@3.1.69

## 5.3.6
### Patch Changes

- 6411f64: feat(provider,types): surface tcp-probe + ipInfo on routing raw
  
  `RoutingMachineRawSignals` gains the 9 raw TCP-handshake fields
  (`synNs / synackNs / ackNs / observedTtl / tcpMss / tcpWscale /
  tcpOptsFlags / tcpOptsOrder / tcpWindow`) and the per-request
  `ipInfo` payload. Callsites that build a routing raw — the
  frictionless entry, its dedup replay branch, and the PoW submit
  post-pow hop — spread `req.ipInfo` alongside the existing
  `rawTlsSignalsForSession(req)`, gated on the discriminated-union
  success branch so the routing machine never sees an
  `isValid:false` error payload.
  
  Route-time `ipInfo` is separate from the existing decide-kind
  `input.ipInfo` (persisted on the Session record at verify time).
  The DM helper is being updated in the captcha-private
  decision-machines package to resolve both channels through one
  matcher surface.
- Updated dependencies [6411f64]
  - @prosopo/types@5.2.5
  - @prosopo/api@4.0.13
  - @prosopo/api-express-router@3.1.68
  - @prosopo/database@4.0.14
  - @prosopo/datasets@3.1.69
  - @prosopo/env@3.6.37
  - @prosopo/ipinfo@0.3.14
  - @prosopo/keyring@2.9.76
  - @prosopo/load-balancer@2.10.30
  - @prosopo/types-database@5.1.8
  - @prosopo/types-env@2.10.33
  - @prosopo/user-access-policy@3.12.24

## 5.3.5
### Patch Changes

- c629c01: Randomise puzzle piece size, silhouette family, and decoy depth. New per-client `puzzle.pieceScale.{min,max}` and `puzzle.decoyHoleDarken` settings on `ClientSettingsSchema`; defaults preserve behaviour where possible.
- Updated dependencies [c629c01]
  - @prosopo/types@5.2.4
  - @prosopo/api@4.0.12
  - @prosopo/api-express-router@3.1.67
  - @prosopo/database@4.0.13
  - @prosopo/datasets@3.1.68
  - @prosopo/env@3.6.36
  - @prosopo/ipinfo@0.3.13
  - @prosopo/keyring@2.9.75
  - @prosopo/load-balancer@2.10.29
  - @prosopo/types-database@5.1.7
  - @prosopo/types-env@2.10.32
  - @prosopo/user-access-policy@3.12.23

## 5.3.4
### Patch Changes

- 620a96e: fix(provider): raise MAX_NS cap in rawTlsSignalsMiddleware so long-uptime
  hosts don't lose the kernel monotonic timestamps
  
  Kernel `bpf_ktime_get_ns()` crosses `Number.MAX_SAFE_INTEGER` (2^53)
  after ~104 days of uptime. The v3.7.17 middleware capped at that
  ceiling, so on any pronode with a longer uptime every `synNs` /
  `synackNs` / `ackNs` header was rejected as malformed and the raw
  timings never reached the Session record. Confirmed on staging where
  the first pronode had ~119 days of uptime — every incoming request
  logged `Ignoring malformed raw TLS signal header` for the three ns
  fields while the TTL / MSS / wscale / opts / window fields landed
  fine. Cap at 2^63 so real timestamps get through; downstream
  consumers subtract before use, so the ns-level precision loss above
  2^53 is a non-issue.
- Updated dependencies [572f965]
  - @prosopo/puzzle-assets@0.1.2

## 5.3.3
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
- c88c6a5: fix(provider): always persist `mode` on the frictionless session
  
  `getFrictionlessCaptchaChallenge` was collapsing anything that wasn't
  `ModeEnum.invisible` to `undefined` before it reached the session
  record. Mongoose then dropped the field on write, so today's DB carries
  zero sessions with any `mode` value set — invisible or visible.
  
  That makes it impossible to distinguish invisible from visible traffic
  in analytics, and it blocks the follow-up on empty-`coords` records
  (the checkbox-click coord is empty by design in invisible mode; we
  need `Session.mode` to tell whether an empty-coords record came from a
  legit invisible integration or from a widget-bypass bot).
  
  Change: default `sessionMode` to `ModeEnum.visible` when the client
  doesn't opt into invisible. Every session now carries an explicit
  `mode` value. The `ShortCircuitInput.sessionMode` type tightens from
  `ModeEnum | undefined` to `ModeEnum` to reflect that; two unit tests
  updated to pass `ModeEnum.visible` instead of `undefined`.
- Updated dependencies [7faca4d]
- Updated dependencies [c971ef7]
- Updated dependencies [3c88239]
  - @prosopo/types-database@5.1.6
  - @prosopo/native-merkle@0.0.3
  - @prosopo/native-ja4@0.0.3
  - @prosopo/types@5.2.3
  - @prosopo/database@4.0.12
  - @prosopo/types-env@2.10.31
  - @prosopo/api@4.0.11
  - @prosopo/api-express-router@3.1.66
  - @prosopo/datasets@3.1.67
  - @prosopo/env@3.6.35
  - @prosopo/ipinfo@0.3.12
  - @prosopo/keyring@2.9.74
  - @prosopo/load-balancer@2.10.28
  - @prosopo/user-access-policy@3.12.22

## 5.3.2
### Patch Changes

- 6db5d8b: Move image-captcha merkle tree computation and per-solution leaf hashing to a Rust napi module (@prosopo/native-merkle). ~4× faster on realistic 9-solution commits. Extends the cli bundle plugin so multiple native-* .node files can coexist without basename collision.
- ae475a5: Add optional `s` field on `Session`.
- Updated dependencies [6db5d8b]
- Updated dependencies [ae475a5]
  - @prosopo/native-merkle@0.0.2
  - @prosopo/datasets@3.1.66
  - @prosopo/types@5.2.2
  - @prosopo/types-database@5.1.5
  - @prosopo/api@4.0.10
  - @prosopo/api-express-router@3.1.65
  - @prosopo/database@4.0.11
  - @prosopo/env@3.6.34
  - @prosopo/ipinfo@0.3.11
  - @prosopo/keyring@2.9.73
  - @prosopo/load-balancer@2.10.27
  - @prosopo/types-env@2.10.30
  - @prosopo/user-access-policy@3.12.21

## 5.3.1
### Patch Changes

- 721c5ba: Move JA4 TLS fingerprint computation to a Rust napi module (@prosopo/native-ja4). Provider-side JA4 middleware is ~2.7× faster on realistic ClientHellos. The cli bundle plugin now copies the .node binary next to the bundle so it works in the container.
- Updated dependencies [721c5ba]
  - @prosopo/native-ja4@0.0.2

## 5.3.0
### Minor Changes

- 9e53a48: Rework the traffic-filter evaluation so that on a single IP the
  highest-precedence set flag decides the outcome — only that category's
  policy is consulted, and lower-precedence flags on the same IP are
  ignored. Precedence (highest first): tor > vpn > proxy > datacenter >
  abuser > crawler > satellite > mobile.
  
  Example: an IP flagged as VPN and proxy is treated as VPN. If the
  operator has left the VPN policy unconfigured (allowing VPNs), the IP
  passes even when the proxy policy is set to block — the "specific"
  category owns the IP and its policy is the only one that fires.
  
  Behaviour change to flag: because datacenter now outranks crawler, a
  crawler+datacenter IP is acted on by the datacenter policy regardless
  of the crawler policy state. Operators who want to allow named crawlers
  through can still use `datacenterNameAllowlist`.
  
  `computeDnsAsymmetry` (DNS resolver / peer IP scoring) keeps its
  existing operator-policy-aware shielding rather than mirroring
  precedence, because DNS resolvers are legitimately often on datacenter
  ranges (Google/Cloudflare/consumer-VPN DNS) — the DC signal there only
  counts when the operator would have acted on the underlying category
  too.

### Patch Changes

- 35f640f: Render puzzle captcha imagery on the provider instead of sending the answer to the client.
  
  The challenge used to carry `targetX`/`targetY` and the widget drew the target box straight from them, so any HTTP client could echo the coordinates back as its solution and pass without a browser. The provider now synthesises a background procedurally, cuts the notch into the pixels, and returns the background and piece as data URIs; the target and the tolerance never leave the server.
  
  Backgrounds come from the new `@prosopo/puzzle-assets` package and are single-use — reusing one across two challenges would let an attacker diff the composites and recover both notch positions.
- Updated dependencies [35f640f]
  - @prosopo/puzzle-assets@0.1.1
  - @prosopo/types@5.2.1
  - @prosopo/api@4.0.9
  - @prosopo/api-express-router@3.1.64
  - @prosopo/database@4.0.10
  - @prosopo/datasets@3.1.65
  - @prosopo/env@3.6.33
  - @prosopo/ipinfo@0.3.10
  - @prosopo/keyring@2.9.72
  - @prosopo/load-balancer@2.10.26
  - @prosopo/types-database@5.1.4
  - @prosopo/types-env@2.10.29
  - @prosopo/user-access-policy@3.12.20

## 5.2.1
### Patch Changes

- c2bfcb8: Rebuild `decodePayload.js` to actually parse payload positions 14-17 as `sw`/`md`/`bn`/`fs`.
  
  The commit that added these signals (#3069) shipped client emission, provider glue (`frictionlessTasks` reading `decrypted.sw` etc.), and the mongoose schema — but this obfuscated bundle (built from `@prosopo/catcher`'s `bundle:provider`) was never rebuilt, so `decrypted.sw` has always been undefined on the server and mongoose omitted the fields. Evidence on prod 2026-08-17: 2347 iPhone WKWebView sessions between the earlier rollout and this fix — every one has `g` (in the current bundle) and zero have any of `sw/md/bn/fs`.
  
  Sibling source-side fix in the private repo: `packages/catcher/src/integrity/node/getBotScore.ts` now extracts positions 14-17 with the same tri-state semantics as `g`/`chromeVerticalPx` (undefined = client predates the field, `""` = collector returned no value, `"0"`/`"1"` = actual value).

## 5.2.0
### Minor Changes

- 234c737: Ship raw iOS WKWebView DOM signals (`sw`, `md`, `bn`, `fs`) alongside the classifier verdict `isWebView`.
  
  The four booleans that `classifyIosWebViewFromSignals` folds into `isWebView` are now decrypted off the client payload (positions 14-17) and surfaced individually on `DetectorResult` and in the "decryptPayload result" info log. Short-acronym keys match the existing `g`/`i` wire convention. Backwards-compatible: `isWebView` at position 4 is untouched; older catcher clients that don't emit positions 14-17 log the fields as `undefined`.
  
  Motivation: real iOS 17.7.x devices appear to expose one or more of these APIs even on stock WKWebView (unlike the iOS 18 Simulator the classifier was audited against), collapsing iOS Twickets `webView:true` from 97.6% to 0.2% post-v3.7.8. Shipping the raw signals lets server-side rules retune the aggregation from live traffic in OpenObserve without a catcher release.
  
  Note: `decodePayload.js` (obfuscated production build) still needs to be rebuilt to parse positions 14-17 out of the delimited payload and expose them as `result.sw`/`result.md`/`result.bn`/`result.fs`. Until that ships, the fields log as `undefined`.

### Patch Changes

- Updated dependencies [234c737]
  - @prosopo/types@5.2.0
  - @prosopo/api@4.0.8
  - @prosopo/api-express-router@3.1.63
  - @prosopo/database@4.0.9
  - @prosopo/datasets@3.1.64
  - @prosopo/env@3.6.32
  - @prosopo/ipinfo@0.3.9
  - @prosopo/keyring@2.9.71
  - @prosopo/load-balancer@2.10.25
  - @prosopo/types-database@5.1.3
  - @prosopo/types-env@2.10.28
  - @prosopo/user-access-policy@3.12.19

## 5.1.3
### Patch Changes

- ee5d250: Add a diagnostic admin endpoint `AdminApiPaths.GetSession` that returns
  a session's current Mongo + Redis views verbatim, plus a cypress
  consistency suite that walks a session through frictionless → pow →
  pow-submit and asserts the two stores agree on `captchaType`,
  `bundleId`, and `deleted` at each stage. Backs a class of prod bugs
  where the two stores drifted (dedup evicting mid-flow, escalations not
  propagating to Redis, etc.) surfacing as `INCORRECT_CAPTCHA_TYPE` 400s
  on the client rather than as store-consistency errors.
  
  Also adds a frontend-error-path unit test covering the case where the
  client sends a `detectorSessionId` whose bundleId is no longer in the
  in-memory pool (rotation / TTL). Asserts the handler does NOT evict
  and does NOT rebind — reuse response served with the cached sessionId
  unchanged; any downstream OAEP failure surfaces cleanly via the DM's
  empty-BDP path.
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
  - @prosopo/types@5.1.2
  - @prosopo/api@4.0.7
  - @prosopo/api-express-router@3.1.62
  - @prosopo/database@4.0.8
  - @prosopo/datasets@3.1.63
  - @prosopo/env@3.6.31
  - @prosopo/ipinfo@0.3.8
  - @prosopo/keyring@2.9.70
  - @prosopo/load-balancer@2.10.24
  - @prosopo/types-database@5.1.2
  - @prosopo/types-env@2.10.27
  - @prosopo/user-access-policy@3.12.18

## 5.1.2
### Patch Changes

- 6e21eb5: Fix regression from previous release where a bundleId mismatch on a
  deduped session was resolved by evicting the session. If the widget
  already had a `/captcha/{type}` or solution call in flight for that
  sessionId, the session lookup mid-request returned `No session found`,
  the handler returned `INCORRECT_CAPTCHA_TYPE` (400), and the client
  saw a broken challenge. Observed at ~21% of pimeyes `/captcha/pow`
  post-hotfix (baseline 0.3%).
  
  Rebind the reused session's `bundleId` in place with cache-first
  write-behind semantics instead. Only the `bundleId` field is updated
  — `captchaType`, score, threshold and every other field stay put, so
  in-flight `/captcha/{type}` calls keep working with the same sessionId
  and future SIMD / behavioural decrypts use the fresh key.

## 5.1.1
### Patch Changes

- ec5fca9: Evict the dedup'd session when the incoming request's
  `detectorSessionId` resolves to a different pool bundleId than the
  cached session's stored bundleId.
  
  `DetectorBundlePool.pickRandom` returns a uniform-random pick per
  `/detector/assign`, and the widget always fetches a fresh detector per
  page-load. If we hand back a dedup'd session whose bundleId doesn't
  match the fresh one, every later `/captcha/{type}` + solution hop
  encrypts with the new detector's public key while the provider tries
  to decrypt with the cached bundle's private key — yielding
  `ERR_OSSL_RSA_OAEP_DECODING_ERROR` on SIMD + behavioural, an empty BDP
  from the DM's point of view, and an R1-rule escalation to image on
  every submit. Extends the existing "evict on policy/routing conflict"
  branch to cover this case. Falls through to reuse when the incoming
  detectorSessionId binding cannot be resolved (Redis TTL expired), so
  we don't churn every returning user whose page has been open longer
  than the binding.
- cec44bb: Add optional `i` field on `Session`.
- Updated dependencies [cec44bb]
  - @prosopo/types@5.1.1
  - @prosopo/types-database@5.1.1
  - @prosopo/api@4.0.6
  - @prosopo/api-express-router@3.1.61
  - @prosopo/database@4.0.7
  - @prosopo/datasets@3.1.62
  - @prosopo/env@3.6.30
  - @prosopo/ipinfo@0.3.7
  - @prosopo/keyring@2.9.69
  - @prosopo/load-balancer@2.10.23
  - @prosopo/types-env@2.10.26
  - @prosopo/user-access-policy@3.12.17

## 5.1.0
### Minor Changes

- 0def557: feat(traffic-filter): per-category policy with `block` or `challenge` action; challenge overrides captcha type + params at request time.

### Patch Changes

- cf8633b: Fix a data-loss bug where puzzle captcha submissions could drop their raw
  mouse-trail (`puzzleEvents`) and get wrongly denied for it. When a solve
  carried an encrypted behavioural payload but the provider couldn't decrypt
  it — most commonly because the session's detector-pool bundle wasn't
  resolvable (Redis binding expired, `bundleId` never promoted onto the session
  record, or the bundle rotated out of the process) — the entire persistence
  block was skipped. The record kept its default empty `puzzleEvents` array and
  no `behavioralDataPacked`, and the global `checkNoCacheNoBehavioural` rule
  then denied the submission with "no-cache request with no behavioural data"
  against otherwise legitimate desktop browsers that send `cache-control:
  no-cache` on hard reloads or with devtools cache disabled.
  
  `puzzleEvents` are now persisted unconditionally up front, so the raw event
  trail survives independently of whether the behavioural blob can be decrypted.
  The decrypt attempt still runs and its output is still written when it
  succeeds; its failure no longer takes the event trail with it.
- Updated dependencies [0def557]
  - @prosopo/types@5.1.0
  - @prosopo/types-database@5.1.0
  - @prosopo/api@4.0.5
  - @prosopo/api-express-router@3.1.60
  - @prosopo/database@4.0.6
  - @prosopo/datasets@3.1.61
  - @prosopo/env@3.6.29
  - @prosopo/ipinfo@0.3.6
  - @prosopo/keyring@2.9.68
  - @prosopo/load-balancer@2.10.22
  - @prosopo/types-env@2.10.25
  - @prosopo/user-access-policy@3.12.16

## 5.0.5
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
  - @prosopo/types-database@5.0.4
  - @prosopo/types@5.0.4
  - @prosopo/database@4.0.5
  - @prosopo/types-env@2.10.24
  - @prosopo/api@4.0.4
  - @prosopo/api-express-router@3.1.59
  - @prosopo/datasets@3.1.60
  - @prosopo/env@3.6.28
  - @prosopo/ipinfo@0.3.5
  - @prosopo/keyring@2.9.67
  - @prosopo/load-balancer@2.10.21

## 5.0.4
### Patch Changes

- 132e9e3: blacklistRequestInspector: return structured `{ error: { message, code } }` on
  403 blocks with the requestId embedded (`Forbidden: <requestId>`), replacing
  the plain-string `{ error: "Forbidden" }`. The deployed widget's error
  extractor reads `result.error?.message` verbatim, so the FAQ-link banner now
  shows `Forbidden: <request-uuid>` instead of falling through to the generic
  "Cannot load CAPTCHA" — support can look up the blocking rule from the
  requestId a user quotes. Purely a backend response shape change; the widget
  already handles the structured object shape from the frictionless path.
- a308b9b: blacklistRequestInspector: write `token: "blocked"` instead of `""` on blocked
  sessions so the mongoose `required: true` validator on `Session.token` stops
  rejecting the write. The empty-string sentinel was surfacing as
  "Validation failed: token: Path `token` is required" spam on every access-policy
  block and inflating API.PARSE_ERROR volume by ~3× on days with elevated block
  rules.
- 8386644: chore(deps-dev): bump undici from 6.27.0 to 6.28.0
- 16dbab0: chore(deps): bump ip-address from 10.0.1 to 10.5.0
  
  The @angular/core and @angular/common bumps in the angular integration demo are
  not listed here: that demo sits below the root `integration/*` workspace glob, so
  changesets does not know it and errors on a changeset naming it.
- 69c6982: Fix two failures on main.
  
  `biome check` was failing on three files from #3025 — two import orderings and one
  line that fits on a single line. Formatting only, no behaviour change.
  
  `@prosopo/prosoponator-bot`'s test suite was failing to load with
  `Cannot find module 'undici'`. `@actions/github@6.0.0` calls `require("undici")`
  in `lib/internal/utils.js` but does not declare it as a dependency, relying on it
  being hoisted. The lockfile only carried undici nested under
  `@actions/http-client`, so nothing at the root of `node_modules` could resolve
  it. Declaring `undici` on the bot hoists the same 5.29.0 to the root.
  
  This only reproduces in CI. Locally the captcha repo sits inside captcha-private,
  whose root `node_modules` has an undici that Node finds by walking up out of the
  submodule — so the resolution succeeds on a dev machine and fails on a standalone
  checkout.
- 9ec6cc4: Bind repeated log context once with `Logger.with` instead of re-attaching the same data on every log call (mongo `mongoUrl`, redis `url`/`name`, provider startup-cleanup `failedFuncName`, and IP validation `challengeIp`/`providedIp`).
- 6d4bb65: Make the maintenance-mode verify response match the shape of a real one.
  
  The three `/verify/{image,pow,puzzle}` maintenance short-circuits returned only
  `{ status: "ok", verified: true }`, dropping two fields a normal verify sends:
  
  - `status` is now the localised `API.USER_VERIFIED` string ("User verified")
    rather than a bare `"ok"`. A real verify never returns `"ok"` on this field,
    and integrations do match on it.
  - `score` is now always sent, as `0`. It is normally tier-gated on the client
    record (`canClientSeeScore`), which lives in Mongo — the thing maintenance
    mode exists to work without — so it cannot be gated here. Paid-tier callers
    that read the documented `score` field were receiving `undefined`, which
    inverts a `score < threshold` test into a rejection of a user the provider had
    just passed. `0` is the most-human end of the scale and matches what the AWS
    verify handler already synthesises when a provider call times out.
  
  `reason` is failure-only and maintenance mode always passes, so it never
  applied. `commitmentId` stays absent on image verifies — no commitment exists to
  reference.
- 063e69d: Add optional `g` field on `Session`.
- Updated dependencies [16dbab0]
- Updated dependencies [69c6982]
- Updated dependencies [9091a78]
- Updated dependencies [9ec6cc4]
- Updated dependencies [d5e104b]
- Updated dependencies [d7b93f1]
- Updated dependencies [063e69d]
- Updated dependencies [4c8114d]
  - @prosopo/types@5.0.3
  - @prosopo/user-access-policy@3.12.14
  - @prosopo/util@3.3.6
  - @prosopo/database@4.0.4
  - @prosopo/locale@3.3.0
  - @prosopo/env@3.6.27
  - @prosopo/redis-client@1.0.32
  - @prosopo/api-express-router@3.1.58
  - @prosopo/types-database@5.0.3
  - @prosopo/types-env@2.10.23
  - @prosopo/api@4.0.3
  - @prosopo/common@3.1.50
  - @prosopo/datasets@3.1.59
  - @prosopo/ipinfo@0.3.4
  - @prosopo/keyring@2.9.66
  - @prosopo/load-balancer@2.10.20
  - @prosopo/logger@2.0.6
  - @prosopo/api-route@2.6.55

## 5.0.3
### Patch Changes

- d6cb841: fix(provider): promote bundleId onto bypass-path sessions so SIMD / BDP attach can decrypt
  
  Sitekeys configured with a fixed `captchaType` (`pow` / `image` / `puzzle`) short-circuit
  the frictionless bot-detection path via `runConfiguredCaptchaTypeShortCircuit` and build
  their session via `buildBypassSessionParams`. Before this fix, that helper never wrote a
  `bundleId` onto the session, so every subsequent `decryptAndAttachSimdReadingsIfAbsent`
  call at `/captcha/{type}` and solution-submit resolved `bundle=undefined` and silently
  dropped the ciphertext — SIMD readings and behavioural data never landed on the session
  or the powcaptcha record for these sitekeys.
  
  The fix resolves the widget's `detectorSessionId` → `bundleId` via the existing Redis
  binding and promotes it onto the bypass session so the attach path finds the correct
  keypair. Empty-pool PoW fallback continues to no-op (no detector was assigned).
- fa0d494: fix(provider): session captchaType takes precedence over restrict-policy captchaType at `/captcha/{type}` gate
  
  `isValidRequest` was rejecting `/captcha/{type}` calls whenever an active restrict-to-image rule pinned a different captchaType from the one the widget requested — even when a valid session existed that had been minted legitimately before the rule appeared. The check ran before the sessionId lookup, so any anomaly detector inserting a rule between the widget's `/frictionless` response and its `/captcha/pow` call surfaced as `INCORRECT_CAPTCHA_TYPE` (400).
  
  Observed impact: ~150/hr fleet-wide, concentrated on pimeyes / eyematch / …RsJ2zsy39, with the `IP_CLIENT_CROSSOVER` detector as the most common trigger (24h aggregation, restrict-to-image, global clientId).
  
  Fix: session record is authoritative for captchaType when a sessionId is present. The policy still fires at verify time via `decisionMachineRunner` + `checkForHardBlock`. Sessionless requests still enforce the policy captchaType (preserves the pre-fix behaviour for direct-entry callers).
  
  Regression guards added to `captchaManager.unit.test.ts`:
  - session's captchaType wins when a restrict policy materialises mid-flight
  - session with mismatched captchaType still rejects (not the policy-race case)
  - sessionless request still rejected on policy captchaType mismatch
  - sessionless request with matching policy captchaType passes
- d6cb841: feat(provider,database,types): session chain — escalations reference origin, DM-input reads walk back for missing fields
  
  Adds `originSessionId` to the Session schema and populates it on escalation sessions in `submitPoWCaptchaSolution.buildEscalation`. Adds `CaptchaManager.getSessionRecordWithOriginFallback` — a session reader that, when the record is an escalation missing an inherently-origin-populated field (`simdReadings`, `dnsEvent`, `entropyMathRandom*`, `entropyCrypto*`, `entropyWallClockOffsetMs`), reads the origin session and fills the gap. Escalation-owned fields (`captchaType`, `sessionId`, `score`, `ipInfo`, `headers`, etc.) are never overridden.
  
  The three `serverVerify*CaptchaSolution` methods now use the walker instead of the raw `getSessionRecordBySessionId`, so decision-machine inputs on escalated puzzle / image sessions see the origin's SIMD readings and DNS event.
  
  Fixes the write-time race between (a) the origin's fire-and-forget SIMD attach via `scheduleMongoSimdReadingsUpdate` on pow-submit, and (b) `buildEscalation`'s immediate Mongo read — which left ~97% of escalation sessions with no `dnsEvent` and ~97% with no `simdReadings`, in turn tripping decide-machine deny rules (SIMD_ABSENT etc.) on legit escalation flows.
  
  Non-escalation sessions and older escalation records without `originSessionId` fall through as a no-op — no behavior change. Extra Mongo read only fires when the escalation is actually missing a fallback-eligible field.
- Updated dependencies [d6cb841]
  - @prosopo/database@4.0.3
  - @prosopo/types-database@5.0.2
  - @prosopo/types@5.0.2
  - @prosopo/env@3.6.26
  - @prosopo/types-env@2.10.22
  - @prosopo/api@4.0.2
  - @prosopo/api-express-router@3.1.57
  - @prosopo/datasets@3.1.58
  - @prosopo/ipinfo@0.3.3
  - @prosopo/keyring@2.9.65
  - @prosopo/load-balancer@2.10.19
  - @prosopo/user-access-policy@3.12.13

## 5.0.2
### Patch Changes

- Updated dependencies [1fba42e]
  - @prosopo/database@4.0.2
  - @prosopo/env@3.6.25
  - @prosopo/api-express-router@3.1.56

## 5.0.1
### Patch Changes

- ce2ac41: `startProviderApi` now resolves once the server is actually listening, and rejects if the bind fails. It previously returned the server straight from `.listen()`, which resolves before the socket is bound — a bind failure such as `EADDRINUSE` then surfaced as an `'error'` event with nothing waiting on it, i.e. an uncaught exception rather than a rejection the caller could handle.
  
  Integration suites reserve a port from the OS instead of guessing one. Six suites picked a port from `process.pid` plus a random offset with no availability check, while CI runs a real provider alongside the tests; a collision failed the whole run with an uncaught `EADDRINUSE` even though every test passed. The retry loops that tried to work around this are gone — they retried into another unchecked port and, because the failure was never a rejection, never ran at all.
- 2aabe73: Remove the client-controlled `detectorUnavailable` frictionless bypass. A client could set the flag and be handed a PoW challenge without any detection running. The flag is gone from the wire format, the API client and the widget; the only remaining bypasses are provider-side (maintenance mode, empty detector bundle pool).
  
  The frictionless decision machine now gates on payload presence after the access-rule ladder: no token serves a 3-round image captcha, a token without its head hash serves a 2-round one.
- bcef918: Adds a per-email submission-count rate limit on the verify pipeline. Site operators can now cap how many server-checked captcha submissions any one normalised email (Gmail dot / `+tag` tricks collapsed across providers) may back before further submissions from that address are rejected with `API.SPAM_EMAIL_COUNT_EXCEEDED`.
  
  - New `spamFilter.emailRules.maxEmailSubmissionCount` (int, min 1, optional) on `ClientSettingsSchema`.
  - New `metadata.emailNormalised` field on all three captcha records (image / PoW / puzzle) — written alongside `metadata.email` whenever `storeMetadata` is on. Backed by a partial index (`spamEmailCount_partial`) on each collection.
  - New DB method `countCommitmentsByNormalisedEmail(dappAccount, emailNormalised)` sums the three per-collection counts so limits span captcha types.
  - Puzzle verify gains a `spamFilter` parameter to bring it to parity with img/pow for the count check.
  - English + all 31 non-English locales gain the `API.SPAM_EMAIL_COUNT_EXCEEDED` translation.
  - Fixes silent-drift bug: `UserSettingsSchema.spamFilter.emailRules` was missing `maxEmailSubmissionCount` on the mongoose side, which strict mode would have dropped on `$set`.
- Updated dependencies [38396b4]
- Updated dependencies [9fec7bd]
- Updated dependencies [2aabe73]
- Updated dependencies [bcef918]
  - @prosopo/env@3.6.24
  - @prosopo/common@3.1.49
  - @prosopo/types@5.0.1
  - @prosopo/api@4.0.1
  - @prosopo/logger@2.0.5
  - @prosopo/types-database@5.0.1
  - @prosopo/database@4.0.1
  - @prosopo/locale@3.2.9
  - @prosopo/api-express-router@3.1.55
  - @prosopo/api-route@2.6.54
  - @prosopo/datasets@3.1.57
  - @prosopo/ipinfo@0.3.2
  - @prosopo/keyring@2.9.64
  - @prosopo/load-balancer@2.10.18
  - @prosopo/redis-client@1.0.31
  - @prosopo/types-env@2.10.21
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
- 787017b: feat(detector-pool): persist pushed pools, stamp releases, fix the failed-decrypt path
  
  - `ReplaceDetectorPool` gets a dedicated 128 MB body limit (~86 MB for a
    100-bundle pool); every other route keeps the 1 MB backstop.
  - A pushed pool is now written to the pool directory (staged + renamed) so it
    survives a restart instead of living only in process memory. The response
    reports `persisted` so an unpersisted push can be alarmed on. The provider
    containers gain a host-mounted volume for it — the pool is never baked into
    the image, which is public on Docker Hub.
  - Bundles carry the release they were built from; providers skip bundles from
    another release (`PROSOPO_DETECTOR_POOL_RELEASE`). The widget carries no
    detector of its own, so nothing else tied the two together.
  - Failed decryption is now its own decision (`DECRYPTION_FAILED`, 3 image
    rounds) evaluated before every other check. Previously the synthetic
    `userAgent: undefined` / `baseBotScore: 1` / `timestamp: 0` that
    `decryptPayload` substitutes made these sessions land in USER_AGENT_MISMATCH
    (6 rounds), or a 401 on sitekeys with `autoBanScoreThreshold` set.
    `timestampDecayFunction` loses its now-unreachable `decryptionFailed` arm.

### Patch Changes

- 787017b: perf(caddy): compress proxied provider responses with zstd/gzip
  
  `docker/provider.Caddyfile` had no `encode` directive, and Caddy does not
  compress by default, so every proxied response went out uncompressed. The
  detector-pool bundle makes that expensive: ~830 KB of obfuscated JS returned
  inline from `/detector/assign` once per frictionless session.
  
  Obfuscated output still compresses well (the obfuscator's string-array encoding
  is highly repetitive) — 2.6x with gzip, 3.1x with zstd. At 15k sessions/hour a
  single provider drops from ~9.15 TB/month of egress to ~3 TB.
  
  zstd is preferred with gzip as the fallback. Responses below `minimum_length`
  (512 bytes) are untouched, which covers every small JSON reply the API returns.
- 787017b: fix(detector-pool): persist into the pool directory instead of replacing it
  
  The previous stage-and-rename persist was destructive against the provider's
  bind-mounted pool directory: it deleted the mount's contents and then failed
  with EBUSY renaming over the mount point, wiping the on-disk pool while still
  reporting the push as successful. Now writes each bundle via a per-file temp +
  rename within the directory and prunes removed bundles, never touching the
  directory itself.
- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [d107d65]
- Updated dependencies [6f19cde]
  - @prosopo/database@4.0.0
  - @prosopo/types@5.0.0
  - @prosopo/types-database@5.0.0
  - @prosopo/api@4.0.0
  - @prosopo/api-express-router@3.1.54
  - @prosopo/datasets@3.1.56
  - @prosopo/env@3.6.23
  - @prosopo/ipinfo@0.3.1
  - @prosopo/keyring@2.9.63
  - @prosopo/load-balancer@2.10.17
  - @prosopo/types-env@2.10.20
  - @prosopo/user-access-policy@3.12.11

## 4.15.17
### Patch Changes

- a66273a: Populate `userScope.headHash` from the frictionless session record in the three captcha-challenge endpoints (`getPoWCaptchaChallenge`, `getImageCaptchaChallenge`, `getPuzzleCaptchaChallenge`). Previously all three hardcoded `undefined` for the headHash slot, so access-policy rules keyed on `headHash` could only take effect at server-verify time — after the challenge was already issued at the client-configured type / difficulty. With `sessionId` in hand each endpoint now does one indexed `getSessionRecordBySessionId` lookup and forwards `sessionRecord?.decryptedHeadHash` into `getRequestUserScope`, so headHash rules can restrict or adjust the challenge at issuance. No change when the request omits `sessionId` (direct-pow etc.).
- Updated dependencies [71a5952]
  - @prosopo/keyring@2.9.62
  - @prosopo/env@3.6.22
  - @prosopo/types-env@2.10.19
  - @prosopo/api-express-router@3.1.53

## 4.15.16
### Patch Changes

- Updated dependencies [508fee8]
- Updated dependencies [1e0cf14]
- Updated dependencies [69f8dcd]
  - @prosopo/api-express-router@3.1.52
  - @prosopo/api@3.5.21
  - @prosopo/database@3.15.21
  - @prosopo/user-access-policy@3.12.10
  - @prosopo/env@3.6.21
  - @prosopo/types-database@4.11.18
  - @prosopo/types-env@2.10.18

## 4.15.15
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
- 8a400eb: fix(provider): return 400 not 500 for CAPTCHA.INVALID_SOLUTION
- e14fce6: chore(deps): bump vite to 6.4.3 and mongoose to 8.24.1, and adjust types for the mongoose 8.24 Document/ObjectId changes
- Updated dependencies [a58d007]
- Updated dependencies [2c47bb7]
- Updated dependencies [0e1171c]
- Updated dependencies [103318c]
- Updated dependencies [270a8d8]
- Updated dependencies [e14fce6]
  - @prosopo/api-route@2.6.53
  - @prosopo/util@3.3.5
  - @prosopo/locale@3.2.8
  - @prosopo/types@4.10.0
  - @prosopo/types-database@4.11.17
  - @prosopo/ipinfo@0.3.0
  - @prosopo/api@3.5.20
  - @prosopo/common@3.1.48
  - @prosopo/database@3.15.20
  - @prosopo/datasets@3.1.55
  - @prosopo/env@3.6.20
  - @prosopo/keyring@2.9.61
  - @prosopo/load-balancer@2.10.16
  - @prosopo/redis-client@1.0.30
  - @prosopo/types-env@2.10.17
  - @prosopo/user-access-policy@3.12.9
  - @prosopo/api-express-router@3.1.51
  - @prosopo/logger@2.0.4

## 4.15.14
### Patch Changes

- c61dfb5: fix(access-policy): reject Block+captchaType at schema level; add follow-up test coverage
  
  **Fix.** The `sanitizeAccessPolicy` helper silently strips `captchaType` and `solvedImagesCount` from Block policies at write time, which meant operators writing e.g. `--block --ip X --captchaType image` got a rule that actually blocked EVERY captcha type for that IP — not just image. Same root cause as the Block+deferToVerify request-time 400 bug (see #2885). Rejecting at input surfaces the mismatch loudly with a message that points the operator at Restrict:
  
  ```
  Block policies cannot pin a captchaType — Block always applies to every
  captcha type. Use a Restrict policy if you want to narrow the effect to
  one captcha type.
  ```
  
  `accessPolicyInput` now has a `superRefine` that rejects Block+captchaType and Block+solvedImagesCount. The read path still accepts the legacy shape (records written before the refinement landed can still be parsed by the reader). The `addUserAccessPolicy` script was updated to only emit those fields for Restrict, so its `--block` path no longer 400s.
  
  **Follow-up tests added** — closing the gaps flagged in the previous session:
  
  - **Coord threading lands on the puzzle record** (`puzzleTasks.unit.test.ts`) — extends the verify-puzzle-solution suite to encode a real salt with `(158, 42)`, submit, and assert `coords[0][0] === [158, 42]` on the persisted record. Guards against a regression that drops the salt decode or writes `[0, 0]` — the whole point of the puzzle DM threading PR (#2873).
  - **DM deny reason lands on the pow commitment** (`powTasks.unit.test.ts`) — pow's existing "should deny when decision machine returns deny" test only asserted `verified:false`; now also asserts the DM's reason string is persisted on the commitment.
  - **checkForHardBlock wins over DM deny at verify** (`puzzleTasks.unit.test.ts`) — stubs `checkForHardBlock` to match, stubs the DM to also deny with a distinguishable reason, asserts the commitment carries `ACCESS_POLICY_BLOCK` and that the DM was never consulted. Locks in the ordering that the audit trail depends on.
  - **Rule expiry** (`redisRulesStorage.integration.test.ts`) — inserts a rule with a 2 s TTL, waits past expiry, asserts the Redis hash is gone and the RediSearch index no longer counts it. The existing "inserts time limited rule" test only verified the TTL was set, not that expired rules stop matching.
- Updated dependencies [c61dfb5]
  - @prosopo/user-access-policy@3.12.8
  - @prosopo/database@3.15.19
  - @prosopo/types-database@4.11.16
  - @prosopo/env@3.6.19
  - @prosopo/types-env@2.10.16
  - @prosopo/api-express-router@3.1.50

## 4.15.13
### Patch Changes

- ae7e7f0: fix(access-policy): stop request-time rejection of Block+deferToVerify rules; expand DM cypress coverage to all captcha types
  
  **The bug.** Block-type access policies with `deferToVerify: true` — the "solve normally, block silently at verify" pattern — were breaking every /captcha/* request instead. `sanitizeAccessPolicy` strips `captchaType` from every Block policy on write, and the captcha challenge handlers (`getImageCaptchaChallenge`, `getPoWCaptchaChallenge`, `getPuzzleCaptchaChallenge`) fetched the matching policy via `getPrioritisedAccessPolicies` (which does NOT filter out `deferToVerify: true` rules) and passed it to `captchaManager.isValidRequest` — where the `userAccessPolicy.captchaType !== requestedCaptchaType` check reduced to `undefined !== "image"` → 400 INCORRECT_CAPTCHA_TYPE. Same shape at the frictionless entry point in `handleAccessPolicy`, which would 401 instead of letting the flow complete.
  
  **The fix.** Filter `deferToVerify` policies out at every request-time load site (mirrors what `blockMiddleware` already does), plus a defensive relaxation of the captchaType check in `isValidRequest` so a policy without a pinned captchaType no longer trips the mismatch. Unit tests added for the request-time filter and the defensive check.
  
  **New cypress coverage.** Extended the previously-added routing / decision-machine / access-policy specs so every branch is exercised:
  
  - `accessPolicy.cy.ts` — request-time Block (403) AND defer-to-verify Block (200 at request time, block at verify). The second `it` is the regression guard for the bug above.
  - `decisionMachineDenyPow.cy.ts` + `decisionMachineDenyPuzzle.cy.ts` — decide() DM deny at verify for pow and puzzle (image was already covered). Each captcha task calls decisionMachineRunner.decide() separately, so per-type specs guard against a single verify path dropping the deny hook.
  - `routingFrictionless.cy.ts` — added the pow branch (baseline pass-through) so all three captcha types are covered end-to-end.

## 4.15.12
### Patch Changes

- Updated dependencies [a0cb39e]
  - @prosopo/types@4.9.12
  - @prosopo/types-database@4.11.15
  - @prosopo/api@3.5.19
  - @prosopo/api-express-router@3.1.49
  - @prosopo/database@3.15.18
  - @prosopo/datasets@3.1.54
  - @prosopo/env@3.6.18
  - @prosopo/ipinfo@0.2.40
  - @prosopo/keyring@2.9.60
  - @prosopo/load-balancer@2.10.15
  - @prosopo/types-env@2.10.15
  - @prosopo/user-access-policy@3.12.7

## 4.15.11
### Patch Changes

- b9ca0e7: feat(decision-machine): thread puzzle fields and forward checkbox coords on escalation
  
  - Add optional `coords` and `puzzleEvents` to `DecisionMachineInput` so decision machines can gate on entry-point telemetry and puzzle drag trails.
  - Populate `coords` on the pow, puzzle and image `decide()` inputs. Puzzle also passes `puzzleEvents`. Image gains `behavioralDataPacked` / `deviceCapability` — previously always undefined, which silently disabled the global synthetic-mouse-timing check on the one captcha type it targets.
  - Extend `ProcaptchaEscalationHandler` with an optional `coords` argument so the PoW widget can forward its trusted checkbox click through the PoW→image/puzzle escalation. The frictionless wrapper prefers escalation coords over pending retry coords. Puzzle and image widgets already accept `startCoords`, so the escalated widget now seeds the salt with the real (x, y) instead of (0, 0).
- fde6896: fix(user-access-policy,common,provider): quiet two high-volume log spammers
  
  - `user-access-policy`: switch the split-query sub-probes from `FT.AGGREGATE + LOAD @__key` to `FT.SEARCH NOCONTENT`. The aggregate reply path in `@redis/client` 5.x can throw on a null result row and the sub-query then silently returns `[]`; the NOCONTENT reply shape doesn't have that failure mode. Removes ~2k error logs per hour without changing lookup semantics.
  - `common`: `ProsopoBaseError` auto-logs now carry a `msg` field (mirroring the translation key). Previously every auto-logged error landed in the "undefined msg" bucket in log dashboards (~800/hour).
  - `provider`: add the missing `msg` on the image-verify catch that emits the same pattern.
- Updated dependencies [b9ca0e7]
- Updated dependencies [fde6896]
  - @prosopo/types@4.9.11
  - @prosopo/user-access-policy@3.12.6
  - @prosopo/common@3.1.47
  - @prosopo/api@3.5.18
  - @prosopo/api-express-router@3.1.48
  - @prosopo/database@3.15.17
  - @prosopo/datasets@3.1.53
  - @prosopo/env@3.6.17
  - @prosopo/ipinfo@0.2.39
  - @prosopo/keyring@2.9.59
  - @prosopo/load-balancer@2.10.14
  - @prosopo/types-database@4.11.14
  - @prosopo/types-env@2.10.14

## 4.15.10
### Patch Changes

- Updated dependencies [a39c4ec]
  - @prosopo/load-balancer@2.10.13

## 4.15.9
### Patch Changes

- Updated dependencies [a41c1b5]
  - @prosopo/database@3.15.16
  - @prosopo/env@3.6.16
  - @prosopo/api-express-router@3.1.47

## 4.15.8
### Patch Changes

- Updated dependencies [0a4f902]
  - @prosopo/types@4.9.10
  - @prosopo/api@3.5.17
  - @prosopo/api-express-router@3.1.46
  - @prosopo/database@3.15.15
  - @prosopo/datasets@3.1.52
  - @prosopo/env@3.6.15
  - @prosopo/ipinfo@0.2.38
  - @prosopo/keyring@2.9.58
  - @prosopo/load-balancer@2.10.12
  - @prosopo/types-database@4.11.13
  - @prosopo/types-env@2.10.13
  - @prosopo/user-access-policy@3.12.5

## 4.15.7
### Patch Changes

- 6b17995: fix(provider): skip city and distance IP validation rules for same trusted provider
  
  Dual-stack and CGNAT subscribers routinely egress via different POPs of the same operator (e.g. AT&T's BellSouth v4 pool + AT&T Internet v6 pool — distinct ASNs but identical `company.name` from ipapi). The city-change and distance-exceed rules previously fired on such traffic, producing PoW captcha rejections with `City changed from Laredo to Los Angeles; IP addresses are 1930km apart` even though the ISP-change rule correctly recognised the provider match.
  
  `evaluateIpValidationRules` now gates the city-change and distance-exceed rule blocks on a `sameTrustedProvider` precondition: both providers match (non-`"Unknown"`), same `countryCode`, and neither endpoint is a datacenter (guards against AWS/Cloudflare same-`company.name` false negatives where "same corporate owner" absolutely does not mean "same subscriber"). Country-change, ISP-change, VPN/proxy, and abuse-score rules are unchanged.
- b394cc5: fix(provider): stop treating apex-TLS-handshake failure as spam-email evidence
  
  `checkSpamEmail` was auto-rejecting any email domain whose apex website failed a modern TLS handshake (`https://<domain>` → `EPROTO` / `unsupported protocol`). This is a property of the web server, not the email domain — small-business domains routinely host mail on modern providers (Zoho / Google / Fastmail) while the apex site runs legacy Apache with only TLSv1.0 and an expired self-signed cert, and modern Node/OpenSSL 3 refuses those handshakes.
  
  The `tlsError → return true` short-circuit is removed. The TLS observation is still logged (as `info`, for signal), and the check now falls through to the remaining DNS signals (redirect-target spam lookup, CNAME spam lookup, MX-target spam lookup) — those are the signals that actually reflect email reputation. Existing coverage on those paths is unchanged; two unit tests cover the new behaviour (apex TLS error alone is not spam; spam via MX is still caught when apex has a TLS error).
- Updated dependencies [446f53b]
  - @prosopo/database@3.15.14
  - @prosopo/env@3.6.14
  - @prosopo/api-express-router@3.1.45

## 4.15.6
### Patch Changes

- Updated dependencies [2bba03a]
- Updated dependencies [b500d56]
  - @prosopo/database@3.15.13
  - @prosopo/types-database@4.11.12
  - @prosopo/locale@3.2.7
  - @prosopo/env@3.6.13
  - @prosopo/types-env@2.10.12
  - @prosopo/api-express-router@3.1.44
  - @prosopo/common@3.1.46
  - @prosopo/types@4.9.9
  - @prosopo/datasets@3.1.51
  - @prosopo/keyring@2.9.57
  - @prosopo/load-balancer@2.10.11
  - @prosopo/user-access-policy@3.12.4
  - @prosopo/api@3.5.16
  - @prosopo/ipinfo@0.2.37

## 4.15.5
### Patch Changes

- e2f0a29: fix(provider): `computeDnsAsymmetry` respects the site's traffic filter
  
  The DNS-path scorer previously counted `isDatacenter` and `isAbuser` on the
  resolver / peer IPs unconditionally, so a site with `blockDatacenter=off`,
  `blockVpn=off` (or any of the other category toggles off), or an entry in
  `datacenterNameAllowlist` on the client side could still get a datacenter
  penalty on the DNS side. The client-side `evaluateIpInfo` has honoured
  these knobs for a while — the DNS-side scorer just never got the update.
  
  Changes:
  
  - `computeDnsAsymmetry` now accepts an optional
    `trafficFilter?: Partial<ITrafficFilter>` and gates its `isDatacenter` /
    `isAbuser` contributions on the same rules `evaluateIpInfo` uses:
    `blockDatacenter` opt-in, `providerType !== "isp"` short-circuit,
    `datacenterNameAllowlist`, `blockAbuser` + `abuserScoreThreshold`.
  - Cross-category suppression mirrored: VPN / proxy / Tor / crawler IPs that
    also carry `isDatacenter=true` are not counted as datacenter when the
    operator has left the more specific category unblocked.
  - `pathValid=false` remains unconditional — it's a protocol signal, not a
    category.
  - `trafficFilter` is threaded through `powTasks`, `imgCaptchaTasks`, and
    `puzzleTasks`. The admin recompute endpoint (`apiDnsEventEndpoint`)
    intentionally stays raw with a comment explaining why: diagnostic
    recompute should not depend on the site's current filter config.
  - `isDatacenterAllowlisted` is exported from `checkTrafficFilter.ts` so
    `enrichDnsEvent` reuses the same matching rules.
  - When `trafficFilter` is omitted (admin path), the pre-existing scoring
    behaviour is preserved.
  
  Unit tests cover cross-category suppression for all four categories,
  `blockDatacenter=off`, `providerType==="isp"`, name allowlist,
  `blockAbuser=off`, abuser-score threshold, `pathValid=false` still firing,
  client-ISP compound suppression, and the legacy no-trafficFilter path.

## 4.15.4
### Patch Changes

- 44fe294: feat(provider): support `deferToVerify: true` on Restrict rules — serve the challenge, fail at verify
  
  Extends `findHardBlockPolicy` in `captchaManager.ts` so that a Restrict rule with `deferToVerify: true` is treated as a hard-block at verify time.
  
  Behaviour:
  
  - **Frictionless**: the Restrict rule fires as normal — the client is served the configured `captchaType` and `solvedImagesCount` (e.g. `image` / 8 rounds). Compute burden of the challenge is imposed on the caller.
  - **Verify**: `checkForHardBlock` matches the same rule and marks the commitment `Disapproved` with `ACCESS_POLICY_BLOCK`, so the dApp's `verify()` returns `{verified: false}` regardless of whether the client's solution was correct.
  
  Motivation: PROXY_POOL_TLS_NARROW targets solving-farm-backed residential proxy pools that solve image captchas at ~100% (they use human solvers), so we can't stop them by demanding correctness — only by wasting their compute. The existing Restrict/image/8-rounds shape imposes the cost but still lets them through if they solve. Layering `deferToVerify: true` closes that loop: they burn 8 image rounds per session AND fail verify.
  
  Test coverage updated in `captchaManager.unit.test.ts`:
  
  - Restrict + deferToVerify → returns the policy (new behaviour).
  - Restrict without deferToVerify → returns undefined (routing rule, unchanged).
  - All existing Block cases (Block+deferToVerify, Block+no-captchaType, Block+captchaType-without-defer) continue to behave as before.

## 4.15.3
### Patch Changes

- 6abff15: Fix request-scoped logger fields leaking across concurrent captcha requests, and give every endpoint a proper request/response envelope in OpenObserve.
  
  Three interlocking changes:
  
  - **`Tasks.setLogger` no longer mutates `db.logger`.** `env.getDb()` returns a
    process-wide singleton; overwriting `db.logger` on every request meant two
    concurrent captcha submits raced, and whichever request landed second
    stamped its `user`/`siteKey`/`sessionId` bindings onto the *other* request's
    DB-level log lines. In practice you'd see a `PuzzleCaptcha record updated
    successfully` for user A's challenge tagged with user B's account and site
    key, breaking log-based forensics. `setLogger` still updates the per-request
    Tasks instance and its per-request manager instances (those are safe —
    they're constructed inside the Tasks constructor) but stops mutating the
    shared DB. Callers in `getPoWCaptchaChallenge` and `getPuzzleCaptchaChallenge`
    now pass `req.logger` directly into `new Tasks(env, req.logger)` and drop
    the redundant `.setLogger(req.logger)` call that followed.
  
  - **`requestLoggerMiddleware` now emits `Request received` and `Response sent`
    envelope lines on every route** (with `method`, `path`, `status`,
    `durationMs`, and the request id). Previously only `/frictionless` had a
    `res.on('finish', ...)` block, so `getPow/PuzzleCaptchaChallenge`,
    `submitPow/PuzzleCaptchaSolution`, `verify.ts` etc. produced no envelope in
    OO — a challenge issued by one endpoint and verified by another shared
    nothing you could group on. Health-probe paths (`/healthz`, `/health`,
    `/readyz`) are excluded so they don't drown the stream. The middleware
    also now mirrors `x-request-id` back on the outbound response so callers
    downstream of the Node process can correlate without depending on Caddy.
  
  - **`requestId` (set on the request logger via `.with({requestId})`) is
    promoted to a top-level `req_id` field on the emitted JSON log record.**
    OpenObserve indexes top-level fields as their own columns, so
    `WHERE req_id = '…'` is now cheap; previously the id only lived inside
    `data.requestId`, which flattened to `data_requestid` in OO's ingestion
    and had no top-level column. `data.requestId` is preserved for backwards
    compatibility with existing dashboards. Two new unit tests in
    `@prosopo/logger` cover the promotion and the "absent when unset" case.
- b07b448: fix(user-access-policy): route non-block strict-match rule lookups through the split-query path
  
  Live 2026-07-10 Twickets regression: a portal-authored Restrict/image rule scoped to `clientId + numericIp` was silently dropped from the frictionless access-policy lookup even though the rule was correctly stored in Redis and indexed. The DM then fell through to `default_pow` and served POW instead of the configured image challenge.
  
  Root cause: the `findRulesRanked` FT.AGGREGATE ranker used for non-block lookups capped candidates at `SERVER_SIDE_RANK_TOP_N = 20` after a server-side `SORTBY @_rank`. Under Greedy matching with `matchingFieldsOnly=true`, the query is a wide OR that matches every rule missing `headHash`, `coords`, or `headersHash` — for a Twickets-shaped tenant (~860 candidates) the top 20 slots were filled by higher-specificity SIMD_REPLAY and SUDDEN_VOLUME_INCREASE Block rules that didn't actually apply to the request. The specific-IP Restrict rule (specificity 2) was pushed out; Node saw only irrelevant candidates; `rankCandidateRules` filtered them all out via `ruleApplies`; the lookup returned `[]`.
  
  Fix: extend the existing `findBlockRulesSplit` path (previously the hot path for `blockOnly=true` callers) to cover every `matchingFieldsOnly` call. Each sub-query hits a discriminating posting list (exact numericIp, exact ja4Hash, etc.), so the ip:exact probe returns exactly the rules literally matching the request IP — the specific-IP rule can no longer be pushed off the end by irrelevant candidates from other probes. `blockOnly` is now a flag on the sub-query builder that narrows probes to `@type:{block}` when set. Split reader now sorts candidates by (specificity desc, block-first) so direct reader consumers see the same order the old FT.AGGREGATE ranker gave.
  
  Regression coverage added:
  
  - Unit: `buildScopedRulesSubQueries` emits/omits `@type:{block}` correctly per `blockOnly` flag and produces the same probe shape either way.
  - Integration: specific-IP Restrict rule survives when 40 higher-specificity irrelevant Block rules co-exist on the same tenant (mirrors the live Twickets shape).
  
  Benchmarks unchanged: split hot path p50=1.4ms / p99=2.2ms across 19,300 seeded rules; 100×10 concurrent storm holds ~990 req/s.
- Updated dependencies [6abff15]
- Updated dependencies [29b5c6a]
- Updated dependencies [b07b448]
  - @prosopo/logger@2.0.3
  - @prosopo/api-express-router@3.1.43
  - @prosopo/database@3.15.12
  - @prosopo/user-access-policy@3.12.3
  - @prosopo/api-route@2.6.52
  - @prosopo/common@3.1.45
  - @prosopo/datasets@3.1.50
  - @prosopo/env@3.6.12
  - @prosopo/ipinfo@0.2.36
  - @prosopo/redis-client@1.0.29
  - @prosopo/types-database@4.11.11
  - @prosopo/types-env@2.10.11
  - @prosopo/keyring@2.9.56
  - @prosopo/load-balancer@2.10.10

## 4.15.2
### Patch Changes

- 550d20a: Keep the provider admin endpoints working while `MAINTENANCE_MODE` is on. Previously the admin/access-rule router was skipped entirely at boot in maintenance mode — `Environment.isReady()` never connected the DB, so `env.getDb()` threw and the DB-backed `Tasks` couldn't be constructed — which meant adding/removing site keys (access rules), detector keys and decision machines all 404'd on a node in maintenance mode.
  
  Now, in maintenance mode `Environment.isReady()` creates the `ProviderDatabase` handle and connects in the **background** (without awaiting), so a slow or unavailable Mongo/Redis socket still can't gate boot, but `env.getDb()` returns a usable handle and the admin endpoints register and function. The captcha request path is unchanged — it still short-circuits to a maintenance "pass" before touching the DB. `blockMiddleware` now has an explicit maintenance-mode skip (it previously relied on `env.getDb()` throwing to no-op) so the blocklist/Redis lookup stays off the captcha hot path.
- 85e8857: Record both the top-frame URL and the widget's own iframe URL on frictionless sessions.
  
  Previously the client only sent one field (`currentUrl`), which for embedded widgets resolved to the top-frame URL — so we lost visibility into which iframe endpoint the session was actually loaded through. Now the client sends both:
  
  - `currentUrl`: the top-frame URL (same resolution rules as before — same-origin iframes read `window.top.location.href` directly; cross-origin iframes fall back to `document.referrer`).
  - `iframeUrl`: the widget's own frame URL when embedded. Undefined when the widget IS the top frame (nothing to distinguish).
  
  Both fields are sanitised client- and server-side (origin + path only; query string, fragment and any embedded credentials stripped). The provider persists both on the `Session` record and re-uses them on post-PoW escalation sessions. Only `currentUrl` is gated in the frictionless decision machine (unchanged — missing `currentUrl` still forces an image captcha); `iframeUrl` is recorded for analytics.
  
  Both fields are also surfaced to the decision machines as raw signals: `RoutingMachineRawSignals` gains an optional `iframeUrl` populated from the freshly decrypted frictionless payload on the `route` phase, from the persisted Session record on the `postPow` phase, and from the cached Session in the dedup replay path — matching how `currentUrl` is already threaded through.
  
  Additionally, sessions carry a new computed boolean `isProtect`, set at session-creation time when the widget iframe was served from `protect.<tenant>` and embedded in a page on the same tenant (subdomain-of matching, dot-boundary safe — see `isProtectDeployment` in `@prosopo/util`). Persisted only when true (same pattern as `isEscalation`) and backed by a sparse `{isProtect, createdAt}` index so analytics can cheaply retrieve Protect sessions without re-parsing URLs. Post-PoW escalation sessions inherit the flag from the origin session.
- Updated dependencies [550d20a]
- Updated dependencies [85e8857]
  - @prosopo/env@3.6.11
  - @prosopo/api@3.5.15
  - @prosopo/types@4.9.8
  - @prosopo/types-database@4.11.10
  - @prosopo/util@3.3.4
  - @prosopo/api-express-router@3.1.42
  - @prosopo/user-access-policy@3.12.2
  - @prosopo/common@3.1.44
  - @prosopo/database@3.15.11
  - @prosopo/datasets@3.1.49
  - @prosopo/ipinfo@0.2.35
  - @prosopo/keyring@2.9.55
  - @prosopo/load-balancer@2.10.9
  - @prosopo/types-env@2.10.10
  - @prosopo/logger@2.0.2
  - @prosopo/api-route@2.6.51
  - @prosopo/redis-client@1.0.28

## 4.15.1
### Patch Changes

- 494883f: Add a sparse compound index on `{ isEscalation: 1, createdAt: 1 }` to the Session collection. Sparse so ordinary frictionless sessions (which omit the field) don't add index entries.
- 8bde5df: Persist `isEscalation: true` on Session records minted by the post-PoW routing machine.
  
  The escalation path in `submitPoWCaptchaSolution.buildEscalation` creates a follow-up session (image or puzzle) whenever the router decides the PoW-verified user still needs a stronger challenge. Analytics couldn't previously separate those escalated sessions from cold frictionless sessions since both shared the same shape — every downstream count that wanted to reason about "did we escalate this user?" had to reverse-engineer the origin/escalation link from the redis cache mapping.
  
  The field is optional on the schema and only written when true, so ordinary frictionless sessions stay slim and older records still parse.
- Updated dependencies [494883f]
- Updated dependencies [8bde5df]
  - @prosopo/types-database@4.11.9
  - @prosopo/database@3.15.10
  - @prosopo/types@4.9.7
  - @prosopo/types-env@2.10.9
  - @prosopo/env@3.6.10
  - @prosopo/api@3.5.14
  - @prosopo/api-express-router@3.1.41
  - @prosopo/datasets@3.1.48
  - @prosopo/ipinfo@0.2.34
  - @prosopo/keyring@2.9.54
  - @prosopo/load-balancer@2.10.8
  - @prosopo/user-access-policy@3.12.1

## 4.15.0
### Minor Changes

- 7d7e767: perf(access-rules): split-query hot path + verdict cache with LRU and singleflight
  
  Reworks the block-lookup Redis path so per-request latency is bounded by matching-rules-per-request rather than total rules in the tenant. Rule populations in the 10k+ range no longer degrade tail latency.
  
  Key changes:
  
  - **Split-query read path**: `redisRulesSplitQuery.ts` builds one FT sub-query per populated request field (numericIp exact + CIDR, ja4Hash, userId, headHash, coords, countryCode, asn), each hitting a discriminating posting-list index instead of a single wide FT.AGGREGATE that scaled linearly in total rule count.
  - **`clientId="global"` sentinel**: writer stamps the sentinel on rules with no clientId so queries probe `@clientId:{X|global|ismissing}` instead of the expensive `ismissing()` set-difference walk. Transition-safe — legacy rules match via the ismissing branch until a rehash migrates them.
  - **HardBlockVerdictCache**: bounded LRU + TTL (10 s / 50k entries) with real LRU move-to-tail on hit and **singleflight `getOrCompute`** dedupe of concurrent misses — the wave-1 stampede fix for the frontend retry-loop shape.
  - **Request-scoped memo**: attached to `req` so blockMiddleware + downstream in-request checks share one Redis round-trip.
  
  Measured impact under 100-concurrent × 10-wave retry storm against a 19.3k-rule population: wave-1 p99 drops from 23 ms → 3 ms, throughput jumps from 28.5k → 61.5k req/s per process, 50 identical concurrent misses collapse to 1 storage call.

### Patch Changes

- 17bc76e: feat: switch handshake timings from milliseconds to microseconds
  
  Milliseconds bucket fast handshakes (local proxies, same-DC clients) to 0/1 and destroy the distribution shape we need for proxy detection. `time.Now()` on Linux is ~1μs precise via vDSO — μs is the honest resolution ceiling.
  
  Wire changes (must land together with the paired chaddy release):
  
  - Headers consumed by `handshakeTimingMiddleware`: `x-tls-tcp-to-chello-ms` / `x-tls-chello-to-handshake-ms` → `x-tls-tcp-to-chello-us` / `x-tls-chello-to-handshake-us`.
  - Request augmentation, `HandshakeTiming` fields, decision-machine input, `Session` shape (Zod + Mongoose schemas): `tcpToChelloMs` / `chelloToHandshakeMs` → `tcpToChelloUs` / `chelloToHandshakeUs`.
  - New sessions in `captchastorage.sessions` will now write `tcpToChelloUs` / `chelloToHandshakeUs` in μs. Historical `*Ms` fields on existing session records remain as-is (not migrated) — analytics that read both must range-scan by field name.
  
  Rollout: deploy paired chaddy image (emits `-Us` headers) simultaneously; the deploy-order window drops timing signal but no data corruption is possible (mismatched header names simply resolve to `undefined`).
- 2e68a8d: fix(provider): persist TLS handshake timings on escalation + short-circuit sessions
  
  `buildEscalation` (post-PoW image/puzzle escalation) and `runConfiguredCaptchaTypeShortCircuit` (sitekeys with a configured captchaType) both bypass `FrictionlessManager.setSessionParams`, so `req.tcpToChelloMs` / `req.chelloToHandshakeMs` were captured by the middleware but never landed on the resulting session record.
  
  Threads the current request's per-connection timings through both paths:
  
  - New optional `handshakeTiming` arg on `buildEscalation`, forwarded to `createSession`. Timings come from the current PoW-submit request, not from `originSession` (whose values belong to the earlier frictionless request's TCP connection).
  - New optional `tcpToChelloMs` / `chelloToHandshakeMs` on `ShortCircuitInput`, spread into the locally-built `sessionParams`.
  
  The frictionless main path (`sendCaptcha` / `registerBlockedSession`) was already correct — it merges from `setSessionParams`, which the handler populates.
- 4e77fa8: fix(provider): DNS-enriched extras now honour traffic filter toggles
  
  `checkTrafficFilter` previously applied the "VPN on datacenter" suppression only to the primary request IP: the enriched DNS peer/resolver IPs still tripped `DATACENTER_BLOCKED` even when the operator had `blockVpn` off. Real-world impact: Surfshark (and similar) users whose primary IP was a `providerType=isp` datacenter passed the primary check, but their DNS resolver — also on a datacenter range flagged as VPN — was blocked. The extras path silently overrode the operator's toggles.
  
  Changes:
  
  - Extras now go through the same evaluator as the primary IP — the internal `EvaluateOptions` / `suppressVpnDatacenterInteraction` split is gone.
  - Datacenter suppression is extended from VPN to all four overlapping categories: VPN, proxy, Tor, and crawler. If any of those flags is set on the IP and the operator has that specific `block*` toggle off, the datacenter rule is suppressed. Same rationale as the original VPN carve-out — those categories live on datacenter infrastructure by design.
  - Crawler check is skipped entirely on DNS extras. Public DNS resolvers like `8.8.8.8` and `1.1.1.1` share IP ranges with search crawlers, so `is_crawler=true` on a resolver is the resolver, not a crawler visiting the endpoint.
  
  Unit tests updated (`checkTrafficFilter.unit.test.ts`): the "does NOT apply VPN-datacenter suppression to extra IPs" test was flipped to assert the new behaviour, and coverage added for proxy/Tor/crawler suppression on both primary and extras, plus the extras-only crawler-skip.
- Updated dependencies [7d7e767]
- Updated dependencies [b3f351b]
- Updated dependencies [17bc76e]
  - @prosopo/user-access-policy@3.12.0
  - @prosopo/load-balancer@2.10.7
  - @prosopo/types@4.9.6
  - @prosopo/types-database@4.11.8
  - @prosopo/database@3.15.9
  - @prosopo/api@3.5.13
  - @prosopo/api-express-router@3.1.40
  - @prosopo/datasets@3.1.47
  - @prosopo/env@3.6.9
  - @prosopo/ipinfo@0.2.33
  - @prosopo/keyring@2.9.53
  - @prosopo/types-env@2.10.8

## 4.14.4
### Patch Changes

- 6cb3218: feat(provider): relax captcha-flow rate limits 5x and log 429s
  
  - Default rate limits for the captcha-flow endpoints (get/submit image, PoW, frictionless and puzzle challenges, plus the verify endpoints) are now 5x more permissive. The previous defaults were rate limiting legitimate widget traffic.
  - The provider now logs a warning whenever a request is rejected with a 429, including the path, IP and site key, so operators can alarm on sustained rate limiting.
- Updated dependencies [6cb3218]
  - @prosopo/types@4.9.5
  - @prosopo/api@3.5.12
  - @prosopo/api-express-router@3.1.39
  - @prosopo/database@3.15.8
  - @prosopo/datasets@3.1.46
  - @prosopo/env@3.6.8
  - @prosopo/ipinfo@0.2.32
  - @prosopo/keyring@2.9.52
  - @prosopo/load-balancer@2.10.6
  - @prosopo/types-database@4.11.7
  - @prosopo/types-env@2.10.7
  - @prosopo/user-access-policy@3.11.3

## 4.14.3
### Patch Changes

- de12b31: feat(provider): capture and persist per-TLS-connection handshake timings
  
  Adds `handshakeTimingMiddleware` that reads two new headers forwarded by the chaddy Caddy plugin and threads the values through to the frictionless session store, so every persisted Session document carries them alongside `ipInfo` / `headers` / the entropy fingerprints.
  
  - `X-TLS-TCP-To-Chello-Ms` — server-observed ms from TCP accept to first ClientHello byte
  - `X-TLS-Chello-To-Handshake-Ms` — server-observed ms from ClientHello to handshake complete
  
  Elevated values indicate the client's ClientHello traversed a proxy chain before reaching Caddy — the CH bytes only reach the terminating TCP stack after every hop, so the deltas inflate with the full client-to-exit RTT rather than just the last-mile RTT.
  
  Middleware wires in immediately after `ja4Middleware` in `startProviderApi`. Both fields are optional throughout (`tcpToChelloMs?: number`, `chelloToHandshakeMs?: number`) on `Session`, `SessionSchema`, and the Mongoose model, so pre-migration documents parse and dev requests that skipped TLS still write cleanly. `express.d.ts` extends `AugmentedRequest` and `Express.Request` with the same two optional fields. No handlers are modified beyond the frictionless captcha challenge path; persisting on the other captcha-type storage paths (image / PoW / puzzle direct) is a follow-up.
  
  Depends on chaddy plugin support for emitting the two headers.
- 770954b: feat(provider): surface handshake timings and currentUrl to routing machines
  
  Extends `RoutingMachineRawSignals` with three optional fields so operator-authored routing machines can read them alongside JA4, headers, UA, and SIMD:
  
  - `tcpToChelloMs?: number`
  - `chelloToHandshakeMs?: number`
  - `currentUrl?: string`
  
  Threaded through every raw-signal construction site — the frictionless hot path, the dedup routing replay, `submitPoWCaptchaSolution`, and the postPow routing context construction. Timing values come from the current request (per-connection, fresh at every entry). `currentUrl` comes from the freshly decrypted frictionless payload at the `route` phase and from the persisted Session at the `postPow` phase, since the submit request's Referer is the captcha iframe rather than the host page.
  
  Follows the earlier PR that added the middleware capture and Session persistence for the two timing fields; this PR completes the surface by making them visible to operator-authored routers.
- Updated dependencies [de12b31]
- Updated dependencies [770954b]
  - @prosopo/types@4.9.4
  - @prosopo/types-database@4.11.6
  - @prosopo/api@3.5.11
  - @prosopo/api-express-router@3.1.38
  - @prosopo/database@3.15.7
  - @prosopo/datasets@3.1.45
  - @prosopo/env@3.6.7
  - @prosopo/ipinfo@0.2.31
  - @prosopo/keyring@2.9.51
  - @prosopo/load-balancer@2.10.5
  - @prosopo/types-env@2.10.6
  - @prosopo/user-access-policy@3.11.2

## 4.14.2
### Patch Changes

- 5068381: fix(provider): skip the datacenter traffic-filter block when upstream classifies the provider as a consumer ISP (`providerType === "isp"`).
  
  Motivation. Consumer ISPs like Afrihost (AS37611), Comcast, and BT are occasionally flagged `is_datacenter=true` by the upstream classifier because part of their ASN hosts B2B or hosting services, but the eyeball ranges behind those ASNs carry ordinary end-users. Observed on prod at commitment `0xd3f919c0…fa03` (provider `pronode15`): a real user in Johannesburg on `165.73.62.88` was rejected with `API.DATACENTER_BLOCKED` despite the same payload reporting `providerType: "isp"` and `asnOrganization: "AFRIHOST SP (PTY) LTD"`. The `providerType` categorisation is stronger evidence of consumer traffic than the `isDatacenter` boolean.
  
  - `checkTrafficFilter` short-circuits the datacenter rule when `ipInfo.providerType === "isp"`. Missing `providerType` preserves the previous behaviour.
  - Earlier rules (VPN, Tor, proxy, abuser) still fire first, so the ISP flag cannot be used to bypass those checks.
  - Suppression applies to both the primary IP and the extras list.

## 4.14.1
### Patch Changes

- Updated dependencies [18d0287]
  - @prosopo/types@4.9.3
  - @prosopo/api@3.5.10
  - @prosopo/api-express-router@3.1.37
  - @prosopo/database@3.15.6
  - @prosopo/datasets@3.1.44
  - @prosopo/env@3.6.6
  - @prosopo/ipinfo@0.2.30
  - @prosopo/keyring@2.9.50
  - @prosopo/load-balancer@2.10.4
  - @prosopo/types-database@4.11.5
  - @prosopo/types-env@2.10.5
  - @prosopo/user-access-policy@3.11.1

## 4.14.0
### Minor Changes

- ca78a0c: Add an `os` (operating system) match dimension to user access policies.
  
  The provider now classifies each request's operating system server-side from the User-Agent (`classifyOs`, returning one of `windows`/`macos`/`ios`/`android`/`linux`/`unknown`) and threads it into the user scope used to match access rules, so a `Block` or `Restrict` rule can target a specific OS. The OS is always populated (falling back to `unknown`) and derived from the full User-Agent rather than the easily-omitted `sec-ch-ua-platform` client hint, so it cannot be bypassed by dropping client hints. `os` is stored and indexed in Redis as a TAG (mirroring `countryCode`) and contributes one point to rule specificity ranking.

### Patch Changes

- Updated dependencies [ca78a0c]
- Updated dependencies [8814425]
  - @prosopo/user-access-policy@3.11.0
  - @prosopo/api@3.5.9
  - @prosopo/database@3.15.5
  - @prosopo/types-database@4.11.4
  - @prosopo/env@3.6.5
  - @prosopo/types-env@2.10.4
  - @prosopo/api-express-router@3.1.36

## 4.13.4
### Patch Changes

- 55b0850: fix(provider): on equal specificity, pick the harshest matching access rule. Specificity remains the primary criterion (a more-specific rule still wins), but the equal-specificity tiebreaker is extended from the previous Block-vs-Restrict-only severity check to a full harshness ordering: Block > Restrict[image, rounds DESC] > Restrict[puzzle] > Restrict[pow]. `deferToVerify` continues to control request-time vs verify-time enforcement and doesn't affect ranking.
- 7a434e0: feat(provider): escalate verified PoW solves with missing coordinates to an image captcha. Every current widget embeds the checkbox click position in the solution salt, so a verified solve that arrives without coordinates didn't come through the official widget path. Such session-linked solves are now escalated to an image captcha via the existing post-PoW routing/escalation mechanism instead of being approved outright. Adds the `MISSING_COORDINATES` FrictionlessReason.
- Updated dependencies [f9e8c94]
- Updated dependencies [7a434e0]
  - @prosopo/locale@3.2.6
  - @prosopo/types@4.9.2
  - @prosopo/api-express-router@3.1.35
  - @prosopo/common@3.1.43
  - @prosopo/types-database@4.11.3
  - @prosopo/api@3.5.8
  - @prosopo/database@3.15.4
  - @prosopo/datasets@3.1.43
  - @prosopo/env@3.6.4
  - @prosopo/ipinfo@0.2.29
  - @prosopo/keyring@2.9.49
  - @prosopo/load-balancer@2.10.3
  - @prosopo/types-env@2.10.3
  - @prosopo/user-access-policy@3.10.11

## 4.13.3
### Patch Changes

- acf19f8: fix(provider): evict dedup session in `/frictionless` when the configured routing machine wants a different captchaType than the cached session. Previously the dedup short-circuit only checked the access policy, so a freshly-published routing machine was invisible to any user with an active dedup pointer — the initial frictionless call returned the stale baseline, the post-PoW router then minted an escalation session the widget couldn't follow, and the next `/captcha/{type}` call surfaced `API.INCORRECT_CAPTCHA_TYPE` with no path forward. Adds `FrictionlessManager.applyRoutingMachine(baseline, ctx)` as the public wrapper used by the handler.

## 4.13.2
### Patch Changes

- 3e0ef08: fix(provider): peek (read-only) at the escalation session before consuming on the origin → escalation fallback
  
  Follow-on to the route() escalation NO_SESSION_FOUND fix (#2771). When the widget hit `/captcha/pow` with the origin sessionId after a PoW-submit escalation to image/puzzle, `isValidRequest` resolved the Redis `origin → escalation` mapping and then immediately consumed the escalation session via `checkAndRemoveSession`. Because the escalation session's `captchaType` did not match the requested type, the handler returned `INCORRECT_CAPTCHA_TYPE` — and worse, the escalation session was already gone, so a widget that *did* know to switch to `/captcha/image` with the escalation sessionId from the PoW-submit envelope had nothing left to consume. Production rate jumped from ~4/hour on 3.6.47 to 58/hour on the single 3.6.49 node.
  
  The fix peeks the escalation session read-only first (`getSessionRecordBySessionId`) and only calls `checkAndRemoveSession` when `peeked.captchaType === requestedCaptchaType`. On mismatch the session is left intact, the Redis pointer is still dropped (single-use), and `INCORRECT_CAPTCHA_TYPE` is surfaced. Also extends `getSessionRecordBySessionId`'s projection to include `captchaType` (previously dropped, which would have made every peek look like a mismatch).
- 8986976: feat(provider): return compiled source in getAllDecisionMachines so the live code on each provider is auditable in a single call
- 970bca2: feat(provider): record the page URL a frictionless session originated from and require it
  
  The frictionless client now reports the page it was rendered on (built from `window.location.origin + pathname`) in the challenge request, and the provider stores it on the session as `currentUrl`. The value is reduced to scheme + host + path on both the client and the provider (`sanitisePageUrl`): the query string, fragment and any embedded `user:pass@` credentials are stripped so URL-borne secrets (tokens, reset codes, session ids) are never persisted. A session whose request carries no usable page URL is treated as a bot signal and forced down the image-captcha path (`FrictionlessReason.MISSING_CURRENT_URL`).
- Updated dependencies [3e0ef08]
- Updated dependencies [8986976]
- Updated dependencies [970bca2]
  - @prosopo/database@3.15.3
  - @prosopo/types@4.9.1
  - @prosopo/types-database@4.11.2
  - @prosopo/util@3.3.3
  - @prosopo/api@3.5.7
  - @prosopo/env@3.6.3
  - @prosopo/api-express-router@3.1.34
  - @prosopo/common@3.1.42
  - @prosopo/datasets@3.1.42
  - @prosopo/ipinfo@0.2.28
  - @prosopo/keyring@2.9.48
  - @prosopo/load-balancer@2.10.2
  - @prosopo/types-env@2.10.2
  - @prosopo/user-access-policy@3.10.10
  - @prosopo/logger@2.0.1
  - @prosopo/api-route@2.6.50
  - @prosopo/redis-client@1.0.27

## 4.13.1
### Patch Changes

- ec363e9: fix(provider): resolve origin sessionId to escalation when post-PoW route() escalates to image/puzzle
  
  When the decision machine's route() phase escalates the user from PoW to an image/puzzle captcha, `buildEscalation` mints a fresh session — but the originating session has already been consumed by the preceding /captcha/pow request. Widgets that didn't switch to the escalation sessionId on the next /captcha/* call (older bundled SDKs, hand-rolled wrappers, network-retry races, tab races) landed on NO_SESSION_FOUND. Production deploy of R1/R2 escalations at 18:39 UTC caused a 4.6× spike in CAPTCHA.NO_SESSION_FOUND (363/hr → 1,668/hr); rate dropped immediately once the routing artifact was deleted.
  
  Records an origin → escalation sessionId mapping in Redis at the moment `buildEscalation` creates the new session. On the next /captcha/* request, `isValidRequest` falls back to that mapping when `checkAndRemoveSession` returns null for the supplied sessionId, then invalidates the mapping (single-use). When Redis is unavailable the escalation still returns to the client unchanged — those deployments accept the widget must handle the new sessionId on its own.
- Updated dependencies [ec363e9]
  - @prosopo/database@3.15.2
  - @prosopo/env@3.6.2
  - @prosopo/api-express-router@3.1.33

## 4.13.0
### Minor Changes

- 1111ff2: Add a Prometheus `/metrics` endpoint to the provider/pronode API and instrument the captcha pipeline with a full metrics suite via `prom-client`. The endpoint is served on the existing internal API port (added to `PublicApiPaths`), gated by `PROSOPO_METRICS_ENABLED` (default on), and scraped by Vector over the internal docker network.
  
  Exposes: HTTP request counts/durations by route/method/status; captcha issued and verify outcomes by type/result/source; frictionless routing decisions; bot-score distribution and triggered detectors; blocked-request, domain-validation and spam-email outcomes; maintenance-mode and redis-readiness gauges; and default Node process metrics. High-cardinality identifiers (site key, user, IP, session) are kept out of labels and remain in the structured logs.
- 6a7b122: Allow a client to send a captcha verify request to any pronode: a provider that did not issue the token now forwards the verification to the issuing provider (decoded from the token's providerUrl, SSRF-guarded against the known provider list) and returns its response, mirroring the AWS Lambda verify endpoint. Falls back to local verification when this node is the issuer, the provider list can't be loaded, or the issuer can't be determined.

### Patch Changes

- f643912: Admin endpoints now narrow req.logger with a subscope instead of creating a fresh logger, preserving request context (requestId, user, siteKey) in all admin endpoint logs.
- a444abe: chore(deps): bump uuid from 14.0.0 to 14.0.1
- 9cf7204: chore(deps): bump uuid from 11.1.0 to 14.0.0 in /packages/provider
- 5b0dea0: chore(deps-dev): bump vitest from 3.2.4 to 3.2.6 in /packages/provider
- c9de110: Frictionless: honour an active user access policy on the session-dedup fast path. A reused session whose captchaType conflicts with the policy — e.g. an IP rate-limit rule (`IP_HIGH_REQUEST_RATE_SIMPLE`) forcing `image` over a previously-cached `pow` session — was served as-is and then hard-rejected at the `/captcha/{type}` gate with `INCORRECT_CAPTCHA_TYPE`, breaking the widget. The dedup branch now re-checks the policy, and on conflict evicts the stale session and falls through so the access policy (or decision machine) selects the correct captcha type.
- 2defea0: Add JA4 unit coverage for the empty-SNI 'd' flag and a GREASE-lookalike cipher that must be counted and hashed.
- 411aed2: Replace `read-tls-client-hello` with a spec-compliant JA4 implementation.
  
  Drops the external dependency and adds `packages/provider/src/api/ja4.ts`, a
  self-contained JA4 parser that matches the Rust/AWS-Lambda reference:
  
  - TLS 1.3 detection: parses the `supported_versions` extension body to pick
    the highest non-GREASE version, instead of assuming `"13"` on extension presence
  - Single-byte ALPN: uses `"0"` for the missing last position (e.g. `"h"` → `"h0"`)
  - Non-alphanumeric ALPN bytes: rendered as 2-char lowercase hex (e.g. `"/"` → `"2f"`)
  - Validates that cipher-suite length is even; throws `Ja4ParseError` if not
  - Parses `Buffer` directly — no `Readable` stream wrapping required
- 30b198b: Use child loggers (Logger.with) to bind request/challenge context once instead of repeating it in every log data block.
- 11f1e8c: Replace vague logger scopes (empty strings, import.meta.url, generic "CLI") with structured colon-delimited names following the convention package:subsystem:action.
- c672cd7: Return `403 Forbidden` (was `401 Unauthorized`) for requests denied by the
  blocklist / access-policy block middleware. The client isn't lacking
  credentials — it is denied access — so 403 is the correct status. The response
  body changes from `{ "error": "Unauthorized" }` to `{ "error": "Forbidden" }`.
- 7a2bc13: Forward synchronous validation throws in captcha route handlers to Express's error handler. `validateSiteKey`/`validateAddr` throw `ProsopoApiError` synchronously inside the async captcha handlers, but the route wiring invoked the handler without awaiting or attaching a `.catch`, so Express 4 never observed the rejected promise and the request hung instead of returning the intended 4xx response. Each handler is now wrapped in an `asyncHandler` adapter that forwards any rejection to `next(err)`.
- b166037: fix(provider): length-bound and sanitise request inputs across the provider API endpoints.
  
  - Add shared zod helpers in `@prosopo/types` (`INPUT_LIMITS`, `boundedString`, `safeText`, `safeLine`): every request string field is now length-bounded, and human freetext additionally rejects control characters (null bytes etc.). Typing fields as strings already blocks Mongo operator injection; the control-character rejection covers the remaining log/header-injection vectors.
  - Apply the helpers across the provider request schemas (image/pow/puzzle captcha challenge & solution bodies, frictionless challenge, server verify, DNS event ingestion, sitekey register/remove, detector-key and decision-machine admin bodies, and the spam-email check). Tokens, signatures, behavioural/simd readings and decision-machine source get generous caps; accounts/site-keys/hashes/ids get tight ones.
  
  - Lower the provider API body-parser cap from 50 MB to 1 MB (`express.json` in `startProviderApi.ts`) as a coarse oversized-payload backstop before parsing.
  
  Email and IP fields are treated as length-bounded strings (email keeps its existing format check where present).
- d3cc224: Return 400 (CAPTCHA.PARSE_ERROR) instead of 500 for a malformed checkSpamEmail request body
- Replace `import.meta.url`-derived logger scopes with stable, kebab-case service
  names (e.g. `provider:admin:dns-event`, `client-example-server:app`) so
  `PROSOPO_LOG_LEVEL` directive matching is deterministic across builds.
- Updated dependencies [dfb0c53]
- Updated dependencies [a444abe]
- Updated dependencies [8c8898d]
- Updated dependencies [7ebb78f]
- Updated dependencies [7daea2e]
- Updated dependencies [b9f5eca]
- Updated dependencies [849af99]
- Updated dependencies [48612cd]
- Updated dependencies [a5ba27b]
- Updated dependencies [d1fbde3]
- Updated dependencies [9fe3c06]
- Updated dependencies [948d36b]
- Updated dependencies [41e0e11]
- Updated dependencies [11f1e8c]
- Updated dependencies [3c80664]
- Updated dependencies [a26e9d0]
- Updated dependencies [b166037]
- Updated dependencies [1111ff2]
- Updated dependencies [6a7b122]
  - @prosopo/common@3.1.41
  - @prosopo/api-express-router@3.1.32
  - @prosopo/logger@2.0.0
  - @prosopo/user-access-policy@3.10.9
  - @prosopo/util-crypto@13.5.30
  - @prosopo/util@3.3.2
  - @prosopo/types-env@2.10.1
  - @prosopo/database@3.15.1
  - @prosopo/datasets@3.1.41
  - @prosopo/types@4.9.0
  - @prosopo/api@3.5.6
  - @prosopo/load-balancer@2.10.1
  - @prosopo/api-route@2.6.49
  - @prosopo/env@3.6.1
  - @prosopo/ipinfo@0.2.27
  - @prosopo/keyring@2.9.47
  - @prosopo/redis-client@1.0.26
  - @prosopo/types-database@4.11.1

## 4.12.0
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

- 1bb2bb1: fix(provider): defensive autoBan re-check inside access-policy path
  
  `runDecisionMachine` already re-evaluates `autoBanScoreThreshold` after the
  webView / timestamp / unverifiedHost score bumps (#2738). `handleAccessPolicy`
  runs *before* `runDecisionMachine` and applies its own
  `scoreIncreaseAccessPolicy` bump, but for non-block policies it short-circuits
  straight to `sendImageCaptcha` / `sendPowCaptcha` / `sendPuzzleCaptcha` —
  bypassing the downstream autoBan check. Close that gap by re-evaluating the
  threshold inside `handleAccessPolicy` right after the bump.
  
  No live traffic was observed hitting this path; this is a defensive close,
  not a fix for an active incident.
- Updated dependencies [12cd0a6]
- Updated dependencies [12cd0a6]
  - @prosopo/load-balancer@2.10.0
  - @prosopo/api@3.5.5
  - @prosopo/types@4.8.0
  - @prosopo/types-database@4.11.0
  - @prosopo/types-env@2.10.0
  - @prosopo/database@3.15.0
  - @prosopo/env@3.6.0
  - @prosopo/api-express-router@3.1.31
  - @prosopo/datasets@3.1.40
  - @prosopo/ipinfo@0.2.26
  - @prosopo/keyring@2.9.46
  - @prosopo/user-access-policy@3.10.8

## 4.11.6
### Patch Changes

- bb98af1: Add `DecisionMachineKind` (`routing` | `decision`) to separate routing and decision artifacts on the same provider.
  
  - New `DecisionMachineKind` enum in `@prosopo/types`.
  - `DecisionMachineArtifact` and the Mongoose `DecisionMachineArtifactRecordSchema` gain an optional `kind` field; the unique compound index becomes `(scope, dappAccount, kind)` so a routing machine and a decision machine can coexist for the same scope/dapp.
  - `ProviderApi.updateDecisionMachine` accepts an optional `kind` 10th arg; the `apiUpdateDecisionMachineEndpoint` admin handler reads `decisionMachineKind` from the request body and forwards it.
  - `ClientTaskManager.updateDecisionMachine` and the artifact-listing returns include `kind`.
  - `ProviderDatabase.getDecisionMachineArtifact` filters by `kind` when supplied; `upsertDecisionMachineArtifact` defaults missing `kind` to `Routing` for backward compatibility on existing rows.
  - `DecisionMachineRunner` keys its in-memory cache by `(scope, kind, dappAccount)` and selects the appropriate artifact for `runDecisionMachine` (kind=`decision`), `runRoutingMachine` (kind=`routing`) and `runCounterMachine` (kind=`routing`).
  - `DecisionMachineArtifactRecordSchema.captchaType` enum now includes `CaptchaType.puzzle` alongside `pow`/`image`.
- d50e7d8: chore(deps-dev): bump undici from 5.29.0 to 6.27.0
- 77b7c66: chore(deps-dev): bump undici from 5.29.0 to 6.27.0 in /packages/provider
- Updated dependencies [bb98af1]
  - @prosopo/types@4.7.4
  - @prosopo/types-database@4.10.7
  - @prosopo/database@3.14.7
  - @prosopo/api@3.5.4
  - @prosopo/api-express-router@3.1.30
  - @prosopo/datasets@3.1.39
  - @prosopo/env@3.5.20
  - @prosopo/ipinfo@0.2.25
  - @prosopo/keyring@2.9.45
  - @prosopo/load-balancer@2.9.21
  - @prosopo/types-env@2.9.29
  - @prosopo/user-access-policy@3.10.7

## 4.11.5
### Patch Changes

- 89ab6fc: Extend verify-phase `DecisionMachineInput` with the session-derived fields the internal scorer/router already uses: `score`, `threshold`, `scoreComponents`, `decryptedHeadHash`, `userSitekeyIpHash`, `providerSelectEntropy`, `simdReadings`, `frictionlessReason`, `ruleType`, `webView`, `iFrame`. All fields are optional; existing decision-machine artifacts continue to work. Populates the new fields from `sessionRecord` at the three verify call sites (`powTasks`, `imgCaptchaTasks`, `puzzleTasks`).
  
  Also move the `autoBanScoreThreshold` check in `runDecisionMachine` to after all score-based penalties (webView, oldTimestamp, unverifiedHost) are applied. Previously the check ran against the pre-penalty score (`baseBotScore + lScore`), meaning thresholds above 1.0 were unreachable for clients whose detector saturates at 1.0 even when the post-penalty sum (the value the bot-score-above-threshold branch sees) comfortably exceeded the operator-set threshold. The check now operates on the full scored sum, matching the semantic operators expect from an "auto-ban threshold" knob. UA-mismatch and context-aware short-circuits still run first since neither touches the score.
- 0f3750b: Add optional `entropyMathRandomFingerprint`, `entropyCryptoFingerprint`, `entropyWallClockOffsetMs` and `entropyMathRandomFirst` fields on `Session` (Zod + Mongoose) and the frictionless `decryptPayload` → `setSessionParams` → `createSession` chain. Sparse compound index `{ siteKey, entropyMathRandomFingerprint, createdAt: -1 }` for query support.
- 281c62a: Convert the `clientSettingsPersistence` integration test's `trafficFilter` assertion from a single `toMatchObject` to per-field `expect` calls. Matches the convention already used for top-level settings fields so a future regression that drops one of the trafficFilter sub-fields will surface the specific field name in the failure rather than dumping the whole nested object diff.
- Updated dependencies [89ab6fc]
- Updated dependencies [0f3750b]
  - @prosopo/types@4.7.3
  - @prosopo/types-database@4.10.6
  - @prosopo/api@3.5.3
  - @prosopo/api-express-router@3.1.29
  - @prosopo/database@3.14.6
  - @prosopo/datasets@3.1.38
  - @prosopo/env@3.5.19
  - @prosopo/ipinfo@0.2.24
  - @prosopo/keyring@2.9.44
  - @prosopo/load-balancer@2.9.20
  - @prosopo/types-env@2.9.28
  - @prosopo/user-access-policy@3.10.6

## 4.11.4
### Patch Changes

- e89860e: Add an indexed `type` field on the access-rules Redis index and a `blockOnly` filter on `findRules`. The request-time block middleware and the verify-time hard-block check now pre-filter the candidate pool to Block rules at the Redis layer, so dense Restrict / routing-Block populations can no longer push hard-block rules past the server-side ranking cap. Schema rehash triggers automatic index recreate on next provider start.
- edcd450: Validate salt-encoded coords in PoW and puzzle verification and add a `CAPTCHA_INVALID_SALT` result reason. Invalid input now produces a disapproval rather than a partial write.
- 5295c4b: Traffic-filter `datacenterNameAllowlist` now matches `datacenterName`, `providerName`, or `asnOrganization` (was: `datacenterName` only). Lets the allowlist reach IPs where upstream sets `is_datacenter: true` without populating `datacenter.datacenter`.
  
  New opt-in `trafficFilter.skipExtrasOnValidDnsPath` (default `false`): when on and `dnsEvent.pathValid === true`, skip the filter evaluation on the DNS peer and resolver IPs.
- Updated dependencies [e89860e]
- Updated dependencies [edcd450]
- Updated dependencies [5295c4b]
  - @prosopo/user-access-policy@3.10.5
  - @prosopo/util@3.3.1
  - @prosopo/database@3.14.5
  - @prosopo/types@4.7.2
  - @prosopo/locale@3.2.5
  - @prosopo/types-database@4.10.5
  - @prosopo/datasets@3.1.37
  - @prosopo/keyring@2.9.43
  - @prosopo/logger@1.0.4
  - @prosopo/env@3.5.18
  - @prosopo/api@3.5.2
  - @prosopo/api-express-router@3.1.28
  - @prosopo/common@3.1.40
  - @prosopo/ipinfo@0.2.23
  - @prosopo/load-balancer@2.9.19
  - @prosopo/types-env@2.9.27
  - @prosopo/api-route@2.6.48
  - @prosopo/redis-client@1.0.25

## 4.11.3
### Patch Changes

- Updated dependencies [46fedf4]
  - @prosopo/types@4.7.1
  - @prosopo/api@3.5.1
  - @prosopo/api-express-router@3.1.27
  - @prosopo/database@3.14.4
  - @prosopo/datasets@3.1.36
  - @prosopo/env@3.5.17
  - @prosopo/ipinfo@0.2.22
  - @prosopo/keyring@2.9.42
  - @prosopo/load-balancer@2.9.18
  - @prosopo/types-database@4.10.4
  - @prosopo/types-env@2.9.26
  - @prosopo/user-access-policy@3.10.4

## 4.11.2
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
- dde23e8: Internal bot-detection signal improvements.
- Updated dependencies [3a46191]
- Updated dependencies [dde23e8]
  - @prosopo/ipinfo@0.2.21
  - @prosopo/types@4.7.0
  - @prosopo/types-database@4.10.3
  - @prosopo/api@3.5.0
  - @prosopo/env@3.5.16
  - @prosopo/api-express-router@3.1.26
  - @prosopo/database@3.14.3
  - @prosopo/datasets@3.1.35
  - @prosopo/keyring@2.9.41
  - @prosopo/load-balancer@2.9.17
  - @prosopo/types-env@2.9.25
  - @prosopo/user-access-policy@3.10.3

## 4.11.1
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
- Updated dependencies [5f47c42]
  - @prosopo/database@3.14.2
  - @prosopo/types@4.6.1
  - @prosopo/types-database@4.10.2
  - @prosopo/user-access-policy@3.10.2
  - @prosopo/api@3.4.14
  - @prosopo/api-express-router@3.1.25
  - @prosopo/datasets@3.1.34
  - @prosopo/env@3.5.15
  - @prosopo/ipinfo@0.2.20
  - @prosopo/keyring@2.9.40
  - @prosopo/load-balancer@2.9.16
  - @prosopo/types-env@2.9.24

## 4.11.0
### Minor Changes

- 55b1388: Bit-level granular PoW difficulty via target-threshold check. `solvePoW` (client) and `validateSolution` (server) now compare the hash as a 256-bit big-endian integer against `target = 2^(256 - round(4 * difficulty))`, shared via `targetForDifficulty` / `hashMeetsDifficulty` in `@prosopo/util`. Integer difficulties produce *identical* behaviour to the legacy hex-prefix check (d=4 ≡ 16 leading zero bits ≡ threshold 2^240), so existing clients, configs, anomaly detectors, and stored records are unchanged. Fractional values quantise to bit-level granularity: each 0.25 step ≡ 1 bit ≡ 2× work, so providers can tune d=4.25, d=4.5, d=4.75 to fill the 16× gap between today's d=4 and d=5 — useful for landing on a sensible mobile UX. `powDifficulty` in `ClientSettingsSchema` and `RoutingMachineOutputSchema` drops `.int()`; wire format (nonce as `u32`, difficulty as `number`) is unchanged.

### Patch Changes

- Updated dependencies [55b1388]
- Updated dependencies [44eaebf]
  - @prosopo/util@3.3.0
  - @prosopo/types@4.6.0
  - @prosopo/database@3.14.1
  - @prosopo/types-database@4.10.1
  - @prosopo/datasets@3.1.33
  - @prosopo/keyring@2.9.39
  - @prosopo/logger@1.0.3
  - @prosopo/user-access-policy@3.10.1
  - @prosopo/api@3.4.13
  - @prosopo/api-express-router@3.1.24
  - @prosopo/common@3.1.39
  - @prosopo/env@3.5.14
  - @prosopo/ipinfo@0.2.19
  - @prosopo/load-balancer@2.9.15
  - @prosopo/types-env@2.9.23
  - @prosopo/api-route@2.6.47
  - @prosopo/redis-client@1.0.24

## 4.10.0
### Minor Changes

- 9b91e85: Log + persist access-policy block decisions. When `blockMiddleware` 401s a request, the inspector now emits a structured `"Access policy block"` log line carrying the matched rule's identity (`ruleHash`, `ruleType`, `ruleDescription`, `policyType`) and the request's user-scope (ja4 / ip / userAgent / userId / countryCode / asn), and writes a synthetic `Session` record with `blocked: true`, `deleted: true`, `reason: ACCESS_POLICY_BLOCK`, and the same rule fields surfaced on three new optional columns (`ruleHash`, `ruleType`, `ruleDescription`). Persistence is fire-and-forget and any Mongo failure is swallowed-and-logged so the 401 response is never delayed. The new fields are gated by `blocked: true` so legit sessions stay untouched, and two sparse indexes (`{siteKey, blocked, createdAt}`, `{ruleHash}`) keep the per-rule and per-client block aggregations the Traffic page will query off the existing sessions collection without bloating the index on normal traffic.
- c1c7998: Server-side specificity rank for the access-rule lookup. Strict-match callers (the `blockMiddleware` and the verify-time `checkForHardBlock`) now issue one `FT.AGGREGATE` with `APPLY exists()` for specificity, `APPLY @type == "block"` for the severity tiebreak, `SORTBY @_rank DESC`, and `LIMIT 0 20`. Node receives at most 20 fully-populated rules — no follow-up HGETALL per candidate, no JS-side rank, no silent truncation past the LIMIT (which only applies after Redis has scored every candidate the strict filter returned).
  
  Supersedes both the v3.6.38 regression (`b520cd94c` — FT.AGGREGATE WITHCURSOR materialising ~1190 hashes per request, pegged provider1 at ~125% CPU on pronode10) and the 3.6.38-hotfix1 shape that reverted to FT.SEARCH (re-opened the 1000-candidate silent-truncation bug). The greedy/admin path (`matchingFieldsOnly=false`) keeps the FT.AGGREGATE+CURSOR approach with a generous `GREEDY_MAX_CANDIDATES` cap since those callers do not run on the per-request hot path.
  
  `packages/provider/src/api/blacklistRequestInspector.ts` flips `getPrioritisedAccessRule` to `matchingFieldsOnly: true` to engage the new path. The defensive JS `rankCandidateRules` is kept so any drift between the Redis-side score and the JS semantics surfaces as ordering, not as letting traffic through. New benchmark integration test seeds 10k rules across a realistic specificity distribution and asserts p50 < 80ms / p99 < 250ms over 200 lookups; local measurement is steady at p50 ≈ 20ms, p99 ≈ 24ms.
- c80a05b: Split `solutionTimeout` (challenge issuance → user submission) from `verifiedTimeout` (submission → dapp's /verify call) on `UserSettings`. Historically `verifiedTimeout` gated both windows in `verifyRecency` (at /pow|puzzle/solution submit) and in `serverVerifyPowCaptchaSolution` (at /verify), even though its doc comment only described the latter. Adds `solutionTimeout` to `ClientSettingsSchema` (zod) and `UserSettingsSchema` (mongoose) with `DEFAULT_POW_CAPTCHA_SOLUTION_TIMEOUT` (60s) as default. `submitPoWCaptchaSolution` and `submitPuzzleCaptchaSolution` now use `solutionTimeout` for the recency check and fall back to `verifiedTimeout` for pre-existing client records so behaviour is preserved until those records are backfilled. The `/verify` path is unchanged. Operators can now tighten `verifiedTimeout` (e.g. 20s) to invalidate stale solutions at verify time without also shrinking the user's solve budget.

### Patch Changes

- Updated dependencies [9b91e85]
- Updated dependencies [c1c7998]
- Updated dependencies [c80a05b]
  - @prosopo/database@3.14.0
  - @prosopo/types@4.5.0
  - @prosopo/types-database@4.10.0
  - @prosopo/user-access-policy@3.10.0
  - @prosopo/env@3.5.13
  - @prosopo/api@3.4.12
  - @prosopo/api-express-router@3.1.23
  - @prosopo/datasets@3.1.32
  - @prosopo/ipinfo@0.2.18
  - @prosopo/keyring@2.9.38
  - @prosopo/load-balancer@2.9.14
  - @prosopo/types-env@2.9.22

## 4.9.2
### Patch Changes

- Updated dependencies [b520cd9]
  - @prosopo/user-access-policy@3.9.1
  - @prosopo/database@3.13.12
  - @prosopo/types-database@4.9.2
  - @prosopo/env@3.5.12
  - @prosopo/types-env@2.9.21
  - @prosopo/api-express-router@3.1.22

## 4.9.1
### Patch Changes

- 4da8941: Add `deferToVerify` flag on `AccessPolicy` so a Block policy can skip the request-time `blockMiddleware` (no 401 at the captcha endpoint) and fire instead at the verify step. The behaviour mirrors the existing coords-rule deferral pattern: today the middleware blanks out coords from the userScope, so coords-only rules can only ever match in the verify path. `deferToVerify` is the explicit version of that for other signals (ja4Hash, headersHash, etc.) — useful when you want the attacker to pay the captcha-solving cost and the dApp to silently receive `{verified: false}` instead of the bot's frontend seeing a 401.
  
  Wiring:
  
  - `BlacklistRequestInspector.shouldAbortRequest` filters out matching policies that have `deferToVerify` before picking the top hit. Those policies never short-circuit the middleware.
  - `CaptchaManager.findHardBlockPolicy` widens its matcher: a Block policy now counts as a hard block when it has either no `captchaType` (existing behaviour) **or** `deferToVerify === true`. The check is invoked from `imgCaptchaTasks.dappUserSolution`, `powTasks.serverVerifyPowCaptcha`, and `puzzleTasks.verifyPuzzleCaptchaSolution`, so the deferral applies to all three captcha types.
  - Persistence: `deferToVerify` lands on the mongo `accessPolicySchema` (Boolean) and the zod `accessPolicyInput` (with a string→boolean preprocess so the Redis round-trip works).
  
  Motivating use case: a set of spoofed-JA4 hard-block rules pushed 2026-06-12. Marking those `deferToVerify: true` would still reject the attacker at verify but force them to complete N image captcha rounds and surface behavioural data on the commitment record before the rejection — useful for both telemetry and operator-side friction.
- f69724f: Expose `ipInfo` to the verify-phase decision machine. The frictionless DM already gets the full `IPInfoResponse`; the verify-phase DM was only receiving `countryCode`, so rules that need `isDatacenter`, `isVPN`, `isAbuser`, `asnNumber` etc. couldn't run at submission time.
  
  `DecisionMachineInput` now carries an optional `ipInfo` field (alongside `countryCode`, which is kept for backwards compatibility). The three verify-phase call sites — `powTasks`, `puzzleTasks`, `imgCaptchaTasks` — forward `challengeRecord.ipInfo` / `solution.ipInfo` into the input.
  
  This unblocks rules like:
  ```
  if (input.behavioralDataPacked &&
      !input.behavioralDataPacked.c1.length &&
      !input.behavioralDataPacked.c2.length &&
      !input.behavioralDataPacked.c3.length &&
      input.ipInfo?.isDatacenter) return Deny;
  ```
  which catches the datacenter-class bots (Sparkle, Versatel, OVH) that submit empty `behavioralDataPacked` — observed at 100% empty-bDP across a 21-row Sparkle sample, versus 1–3% in genuine traffic.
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
- 73b9f92: Run the `getMaintenanceMode()` short-circuit before constructing `Tasks` in every captcha and verify handler. The `Tasks` constructor calls `env.getDb()`, which throws synchronously when `env.db` is undefined (the maintenance-mode case), so the existing short-circuits were unreachable and the provider was throwing `db not setup! Please call isReady() first` on every request the moment maintenance mode was toggled on. Also adds a maintenance-mode bypass to `getImageCaptchaChallenge` (empty-captchas response, mirroring the existing `submitImageCaptchaSolution` shape) and `checkSpamEmail` (`isSpam: false`) so those endpoints stay usable while Mongo is unavailable.
- Updated dependencies [70ef67a]
- Updated dependencies [4da8941]
- Updated dependencies [f69724f]
- Updated dependencies [4226c59]
- Updated dependencies [3973078]
  - @prosopo/user-access-policy@3.9.0
  - @prosopo/types@4.4.1
  - @prosopo/database@3.13.11
  - @prosopo/types-database@4.9.1
  - @prosopo/api@3.4.11
  - @prosopo/api-express-router@3.1.21
  - @prosopo/datasets@3.1.31
  - @prosopo/env@3.5.11
  - @prosopo/ipinfo@0.2.17
  - @prosopo/keyring@2.9.37
  - @prosopo/load-balancer@2.9.13
  - @prosopo/types-env@2.9.20

## 4.9.0
### Minor Changes

- bc3813d: Surface dnsEvent observations across the verify and frictionless flows. Each verify path now enriches the session's dnsEvent IPs once and passes the result to the traffic filter, decision machine, IP validation, and usage counters. Adds `scoreComponents.dnsAsymmetry` (Zod + TS interface + mongoose) computed from resolver / peer ipInfo plus path validity, with the score patched onto the session at DNS event ingest time so it weights subsequent reads. Adds `CounterDimension.peerIp` for rate-limit keys keyed on the dnsEvent peer IP.
- f305c37: Extend `checkTrafficFilter` to accept an optional `extraIpInfos` list and apply the same per-rule checks across additional IPs. Each verify path threads `session.dnsEvent` IPs through `resolveTrafficFilterCheck` so its peer / resolver enrichments are evaluated alongside the primary client IP.

### Patch Changes

- 2d66d8e: Image-captcha widget now forwards the trusted checkbox click `(clientX, clientY)` through `manager.start(x, y)`. `Manager.submit` embeds the pair as a 2-number prefix on the first captcha's solution salt. Provider peels the prefix via length math against `solution.length` (no protocol version flag — older clients keep working unchanged) and prepends it as the first entry of `pairs`, which is written to `UserCommitment.coords`. Adds `peelCheckboxPrefix` helper in `pairs.ts` with round-trip unit tests.
- Updated dependencies [2972def]
- Updated dependencies [bc3813d]
- Updated dependencies [4d05e3f]
  - @prosopo/types-database@4.9.0
  - @prosopo/types@4.4.0
  - @prosopo/database@3.13.10
  - @prosopo/types-env@2.9.19
  - @prosopo/api@3.4.10
  - @prosopo/api-express-router@3.1.20
  - @prosopo/datasets@3.1.30
  - @prosopo/env@3.5.10
  - @prosopo/ipinfo@0.2.16
  - @prosopo/keyring@2.9.36
  - @prosopo/load-balancer@2.9.12
  - @prosopo/user-access-policy@3.8.1

## 4.8.1
### Patch Changes

- 8a30164: `checkTrafficFilter` no longer treats VPN traffic that exits from a datacenter IP as datacenter traffic. Commercial VPNs (Mullvad, NordVPN, ProtonVPN, …) all run on cloud providers, so operators who enabled `blockDatacenter` but not `blockVpn` were silently catching VPN end-users they did not intend to block. The datacenter rule is now suppressed when `ipInfo.isVPN` is true and `blockVpn` is false. Closes prosopo/captcha-private#3479.

## 4.8.0
### Minor Changes

- 2f459ce: Collapse the per-request access-rule lookup from 2 × (2^n − 1) Redis `FT.SEARCH` round trips (126 with n=6 user-scope fields) to a single greedy query, with specificity ranking done in JS. Same external semantics — client-scoped rules still outrank global, and a rule with both `ja4Hash` and `ip` constraints is correctly rejected for requests that only match one of them.

### Patch Changes

- 2f459ce: Add `asn` as a user-scope field for access rules. The captcha provider can now block / restrict by Autonomous System Number, matching what the protect/bumblebee tier already supports. ASN is read from `ipInfo.asnNumber` and threaded through `getRequestUserScope` and `checkForHardBlock` at all challenge entry points. Redis index gains a NUMERIC `asn` field with range-syntax lookups.
- Updated dependencies [2f459ce]
  - @prosopo/user-access-policy@3.8.0
  - @prosopo/database@3.13.9
  - @prosopo/types-database@4.8.2
  - @prosopo/env@3.5.9
  - @prosopo/types-env@2.9.18
  - @prosopo/api-express-router@3.1.19

## 4.7.2
### Patch Changes

- b03dad1: Thread `shadowDomPenalty: boolean` from the catcher's encrypted detection payload through `decryptPayload` and persist it on `Session.scoreComponents` so the flag is queryable in Mongo without inferring it from `baseScore=1 ∧ ¬triggeredDetectors`. Field is optional on the wire (position 6); older catcher bundles omit it and `shadowDomPenalty` stays undefined.
- Updated dependencies [b03dad1]
  - @prosopo/types@4.3.1
  - @prosopo/types-database@4.8.1
  - @prosopo/env@3.5.8
  - @prosopo/api@3.4.9
  - @prosopo/api-express-router@3.1.18
  - @prosopo/database@3.13.8
  - @prosopo/datasets@3.1.29
  - @prosopo/keyring@2.9.35
  - @prosopo/load-balancer@2.9.11
  - @prosopo/types-env@2.9.17
  - @prosopo/user-access-policy@3.7.12

## 4.7.1
### Patch Changes

- 936e987: Republish under npm trusted publishing.
  
  No runtime change. The v3.6.30 publish landed only a partial slice of the workspace before npm rejected the rest (provenance verification + repository-field mismatch). Cutting a fresh version so every package gets a clean publish under the new OIDC-based workflow with provenance attestations attached.

## 4.7.0
### Minor Changes

- 2392aaf: Integrate the prosopo/dns sidecar against the procaptcha provider.
  
  - New admin endpoint `POST /v1/prosopo/provider/admin/dns/event` ingests batched DNS observation events from the sidecar (auth: admin sr25519 JWT) and merges resolver / peer IPs onto the matching Session record under a new `Session.dnsEvent` field.
  - Frictionless response carries a per-session `dns_url` when the pronode has `DNS_EVENT_SUBZONE` + `DNS_EVENT_HMAC_SECRET` set. The HMAC path mirrors the sidecar's Rust implementation so both sides agree without shared per-request state.
  - The frictionless bundle fires one no-cors GET to `dns_url` on detection completion (fire-and-forget; failures never affect the captcha flow).
  - `dns_url` is included on the `reuse_session` short-circuit path too, not only the new-session path — otherwise repeat visits from the same user/IP/sitekey combination silently dropped the observation hop.
  - Deploy compose entry for the sidecar plus a Caddy `layer4` SNI-passthrough block so the sidecar terminates TLS itself (no Cloudflare token needed). Caddy image must be rebuilt with the `caddy-l4` plugin.

### Patch Changes

- 896243a: Document three known spec deviations in `read-tls-client-hello`'s JA4 implementation.
  
  Adds inline comments to `ja4Middleware.ts` explaining how `calculateJa4FromHelloData`
  differs from the Rust/AWS-Lambda reference: TLS 1.3 detection via extension presence
  rather than content, single-byte ALPN first-char duplication, and ASCII decoding of
  non-alphanumeric ALPN bytes instead of hex encoding.
- Updated dependencies [a1d60db]
- Updated dependencies [2392aaf]
- Updated dependencies [97cf7bd]
- Updated dependencies [6ca1125]
- Updated dependencies [32a591b]
  - @prosopo/types@4.3.0
  - @prosopo/types-database@4.8.0
  - @prosopo/logger@1.0.2
  - @prosopo/util@3.2.15
  - @prosopo/api@3.4.8
  - @prosopo/api-express-router@3.1.17
  - @prosopo/common@3.1.38
  - @prosopo/database@3.13.7
  - @prosopo/datasets@3.1.28
  - @prosopo/env@3.5.7
  - @prosopo/keyring@2.9.34
  - @prosopo/load-balancer@2.9.10
  - @prosopo/types-env@2.9.16
  - @prosopo/user-access-policy@3.7.11
  - @prosopo/api-route@2.6.46
  - @prosopo/redis-client@1.0.23

## 4.6.3
### Patch Changes

- e7b77e9: fix(provider): replace the honeypot semaphore encoder's lossy flag-emoji cycle with a bijective arrow-pair mapping and morse-style letter/word separators, so the encoded label is recoverable instead of an opaque glyph blob
- 65a7384: test(provider): add a unit test asserting an incorrectly solved image captcha is disapproved (`verified: false`), closing the unit-level gap previously only covered by the integration test

## 4.6.2
### Patch Changes

- d62eb70: Fix provider crash-loop on startup in maintenance mode.
  
  `domainMiddleware` constructed `new Tasks(env)` eagerly at wire-up time, which
  calls `env.getDb()`. In `MAINTENANCE_MODE=true` the DB is intentionally never
  connected (`isReady()` skips the connect), so `getDb()` throws
  `"db not setup! Please call isReady() first"`. That error was unguarded and
  propagated out of `startProviderApi`, crashing the process on every boot and
  leaving the provider in a Docker restart loop.
  
  `Tasks` is now resolved lazily on the first request that actually needs domain
  validation — i.e. only once maintenance mode is off — mirroring the existing
  lazy pattern in `blockMiddleware`. The request handler already short-circuits
  on `getMaintenanceMode()` before touching the DB, so no request path depends on
  the eager construction.
- 6c26669: Add per-site honeypot trap. When enabled, the provider attaches an encoded question (morse or semaphore, base64-wrapped) in the `x-prosopo-meta` response header on frictionless responses. The widget renders the value into an off-screen hidden input with `name="email_confirm"`; bots that auto-fill text inputs populate it and the value rides back on the solution submit as `clientMetaData.hp`, which is persisted on the `StoredCaptcha` record. Falls back to a random phrase from `PROSOPO_HONEYPOT_PHRASE_BANK_PATH` when no custom question is configured.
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
  - @prosopo/types-database@4.7.8
  - @prosopo/api@3.4.7
  - @prosopo/api-express-router@3.1.16
  - @prosopo/database@3.13.6
  - @prosopo/datasets@3.1.27
  - @prosopo/env@3.5.6
  - @prosopo/keyring@2.9.33
  - @prosopo/load-balancer@2.9.9
  - @prosopo/types-env@2.9.15
  - @prosopo/user-access-policy@3.7.10

## 4.6.1
### Patch Changes

- 0fd81af: Extract the logger into its own `@prosopo/logger` package, out of `@prosopo/common`. Consumers now import logger symbols from `@prosopo/logger`; `@prosopo/common` no longer re-exports them. Unused `@prosopo/common` dependencies pruned where the only usage was the logger.
- Updated dependencies [0fd81af]
  - @prosopo/api-express-router@3.1.15
  - @prosopo/api-route@2.6.45
  - @prosopo/common@3.1.37
  - @prosopo/database@3.13.5
  - @prosopo/datasets@3.1.26
  - @prosopo/env@3.5.5
  - @prosopo/logger@1.0.1
  - @prosopo/redis-client@1.0.22
  - @prosopo/types-database@4.7.7
  - @prosopo/types-env@2.9.14
  - @prosopo/user-access-policy@3.7.9
  - @prosopo/keyring@2.9.32
  - @prosopo/load-balancer@2.9.8

## 4.6.0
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

- 4d9923e: test(provider): integration test asserting every IUserSettings field round-trips through Mongo
  
  Registers a site key with a fully-populated `IUserSettings` (every field set, including the new `storeMetadata` and the existing nested `contextAware` / `ipValidationRules` / `spamFilter` / `trafficFilter` sub-documents), reads the record back from Mongo via the real Mongoose write/read path, and asserts each top-level and nested field survived. This is the regression test class that would have caught the `autoBanScoreThreshold` Mongoose-strict-mode drop on the original PR.
  
  While adding the test it caught another field that was in zod `ClientSettingsSchema` but missing from the Mongoose `UserSettingsSchema`: `puzzleTolerance`. The fix is bundled here — adds `puzzleTolerance: { type: Number, required: false }` to `UserSettingsSchema` so it actually persists.
- b2e1a5d: fix(database/provider): don't flag image-captcha placeholder records as `pendingStage`
  
  #2596 set `pendingStage: true` on every commitment write, including
  `storePendingImageCommitment` which inserts placeholder records with
  `id: ""` while waiting for the user to submit a solution. The sweep
  then picked those up via `pendingStage_partial` (fast) and called
  `markDappUserCommitmentsStored(["", "", ...], ts)` (slow) — Mongo
  dedupes the `$in` array to a single empty-string bound and the
  `IXSCAN { id: -1 }` walks every empty-id document on the node (~102K
  on production). On pronode11 that meant 2–8 s per sweep cycle of
  unnecessary index scan on `usercommitments`, replacing the old
  WT-cache-thrash with a different one.
  
  Two-part fix:
  
  - `storePendingImageCommitment` no longer sets `pendingStage`. The
    real commitment record only gets the flag once `approve` /
    `disapprove` runs, at which point `id` is populated and staging is
    meaningful.
  - `storeCommitmentsExternal` defensively skips any batch entry whose
    `id` is empty before calling `markDappUserCommitmentsStored`, so a
    stray placeholder slipping into the partial index can never
    re-introduce the bug.
  
  For nodes already running #2596, the existing flagged placeholders
  need clearing once (otherwise they sit at `pendingStage: true`
  forever, since `markDappUserCommitmentsStored`'s
  `lastUpdatedTimestamp <= ts` guard never matches them after their
  last update). One-shot per node:
  
  ```js
  db.usercommitments.updateMany(
    { pendingStage: true, id: "" },
    { $unset: { pendingStage: 1 } }
  );
  ```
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
- Updated dependencies [cdbc5ed]
- Updated dependencies [4d9923e]
- Updated dependencies [20cae63]
- Updated dependencies [b2e1a5d]
- Updated dependencies [4d9923e]
  - @prosopo/types-database@4.7.6
  - @prosopo/types@4.2.0
  - @prosopo/database@3.13.4
  - @prosopo/types-env@2.9.13
  - @prosopo/api@3.4.6
  - @prosopo/api-express-router@3.1.14
  - @prosopo/datasets@3.1.25
  - @prosopo/env@3.5.4
  - @prosopo/keyring@2.9.31
  - @prosopo/load-balancer@2.9.7
  - @prosopo/user-access-policy@3.7.8

## 4.5.3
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
  - @prosopo/types-database@4.7.5
  - @prosopo/database@3.13.3
  - @prosopo/api@3.4.5
  - @prosopo/api-express-router@3.1.13
  - @prosopo/datasets@3.1.24
  - @prosopo/env@3.5.3
  - @prosopo/keyring@2.9.30
  - @prosopo/load-balancer@2.9.6
  - @prosopo/types-env@2.9.12
  - @prosopo/user-access-policy@3.7.7

## 4.5.2
### Patch Changes

- 6567ce0: feat(provider): allow Google Translate proxy domains through the domain check middleware
  
  Google Translate proxies a site under `<encoded>.translate.goog` (e.g.
  `prosopo-io.translate.goog`), encoding `.` as `-` and `-` as `--`. With the
  previous implementation the proxied host never matched a site's allowed
  domains and the captcha widget broke on translated pages.
  
  Add `decodeGoogleTranslateHost` to `@prosopo/util` which reverses the
  encoding, and update the provider's `domainMiddleware` so that when the
  request origin is a `*.translate.goog` URL it also tries the decoded
  origin against the site's allowed domains.
  
  Closes #2585.
- e2711ae: feat(provider): add `autoBanScoreThreshold` client setting and frictionless auto-ban
  
  Adds an optional `autoBanScoreThreshold` to `ClientSettingsSchema`. When set,
  the frictionless decision machine blocks any request whose detector score is
  at or above the threshold with HTTP 401 instead of issuing an image or PoW
  challenge — useful for clients receiving floods of image solves from sessions
  scoring at or above 1.
  
  The check runs first in `runDecisionMachine`, before the existing
  user-agent / context-aware / webview / timestamp / threshold gates, so score
  bumps applied by those gates cannot bypass it. Blocked sessions are persisted
  via `registerBlockedSession` with the new `FrictionlessReason.AUTO_BAN_SCORE`
  reason.
  
  Undefined threshold = disabled; existing clients are unaffected.
- 5786629: fix(provider): persist DISALLOWED_WEBVIEW outcome and broaden detection in image captcha verify
  
  The webview check in `verifyImageCaptchaSolution` did an early return that
  left the commitment stuck at `Approved` in the database and never marked
  the session as `serverChecked` / `disapproved`, even though the API
  correctly returned `verified: false`. This made the DB state misleading
  and broke any downstream consumer reading commitment status directly.
  
  The check also only fired when `scoreComponents.webView > 0`, which is
  only set when the frictionless flow took the webview branch. Webview
  users who reached the image captcha via another branch (UA mismatch,
  context-aware failure, timestamp, bot score) had `session.webView: true`
  but no `scoreComponents.webView`, so the verify-time block missed them.
  
  - Convert the early return to the same `failStatus` /
    `commitmentUpdates.result` pattern used by every other check in the
    function, so the commitment and session are properly persisted as
    disapproved with reason `DISALLOWED_WEBVIEW`.
  - Trigger on `session.webView === true` OR `scoreComponents.webView > 0`.
  - Add `ResultReason.DISALLOWED_WEBVIEW` and the English locale entry.
  - Add unit tests for score-based detection, boolean-only detection, and
    the `disallowWebView=false` passthrough.
  
  Closes #3396.
- Updated dependencies [6567ce0]
- Updated dependencies [e2711ae]
- Updated dependencies [5786629]
- Updated dependencies [7e8cbb7]
  - @prosopo/util@3.2.14
  - @prosopo/types@4.1.3
  - @prosopo/locale@3.2.4
  - @prosopo/types-database@4.7.4
  - @prosopo/database@3.13.2
  - @prosopo/datasets@3.1.23
  - @prosopo/keyring@2.9.29
  - @prosopo/user-access-policy@3.7.6
  - @prosopo/api@3.4.4
  - @prosopo/api-express-router@3.1.12
  - @prosopo/common@3.1.36
  - @prosopo/env@3.5.2
  - @prosopo/load-balancer@2.9.5
  - @prosopo/types-env@2.9.11
  - @prosopo/api-route@2.6.44
  - @prosopo/redis-client@1.0.21

## 4.5.1
### Patch Changes

- a780f1c: Stop logging an error per request when a decision machine has no `route` export.
  
  PR #2543 added a routing pre-phase that calls `route()` on whichever decision
  machine is selected for the dapp. The runner's export lookup only treats
  `module.exports = fn` as a default for `decide`/`default`, so decide-only
  machines (the in-prod shape: a bare default function) caused `route()` to
  throw `Decision machine must export one of: route` on every verify request.
  
  Behaviour was already correct — the caller catches and falls back to the
  baseline — but the per-request error log was noisy. Pass `optional: true`
  when looking up the `route` export so a missing one returns `undefined`
  silently, matching how `requiredCounters` is already handled. Schema
  validation failures, throws, and timeouts continue to log an error.
- Updated dependencies [72a1218]
  - @prosopo/util@3.2.13
  - @prosopo/database@3.13.1
  - @prosopo/datasets@3.1.22
  - @prosopo/keyring@2.9.28
  - @prosopo/types@4.1.2
  - @prosopo/user-access-policy@3.7.5
  - @prosopo/env@3.5.1
  - @prosopo/types-env@2.9.10
  - @prosopo/api@3.4.3
  - @prosopo/api-express-router@3.1.11
  - @prosopo/load-balancer@2.9.4
  - @prosopo/types-database@4.7.3

## 4.5.0
### Minor Changes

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

### Patch Changes

- Updated dependencies [53bfd45]
- Updated dependencies [91958da]
  - @prosopo/locale@3.2.3
  - @prosopo/env@3.5.0
  - @prosopo/database@3.13.0
  - @prosopo/api@3.4.2
  - @prosopo/types@4.1.1
  - @prosopo/api-express-router@3.1.10
  - @prosopo/common@3.1.35
  - @prosopo/types-database@4.7.2
  - @prosopo/user-access-policy@3.7.4
  - @prosopo/datasets@3.1.21
  - @prosopo/keyring@2.9.27
  - @prosopo/load-balancer@2.9.3
  - @prosopo/types-env@2.9.9
  - @prosopo/api-route@2.6.43
  - @prosopo/redis-client@1.0.20

## 4.4.2
### Patch Changes

- f4001e8: Fix `/captcha/{type}` endpoints looping with "No session found" after a
  session has been consumed: the hash → sessionId mapping
  (`cache:session:hash:{userSitekeyIpHash}`) is now invalidated alongside
  the sessionId cache, and both invalidations are awaited so a concurrent
  `patchCachedSession` (e.g. puzzle solution submission) can no longer
  re-populate the cache between consume and response. Previously the
  hash mapping outlived the session for up to its 1-hour TTL, so
  `/frictionless` kept handing the dead sessionId back to the client.
  
  Fix the configured-image short-circuit in `/frictionless` to use the
  normal solved count capped by `imageMaxRounds`, matching every other
  image branch in the file. Previously it used `imageMaxRounds`
  (default 32) as the count rather than as a cap, so any site key
  configured with `captchaType: image` punished every visitor with 32
  rounds regardless of bot signals.
- 6a741ce: Move `FrictionlessReason` into `@prosopo/types` and add a new
  `ResultReason` enum covering the values previously inlined as string
  literals on `result.reason` (API.CAPTCHA_PASSED, API.VPN_BLOCKED,
  EMAIL_INVALID, etc.). Provider task code now references the enums so the
  canonical list of selection/result reasons lives in one place and can be
  imported by non-server packages (portal, audit tooling) without pulling
  in `@prosopo/provider`. The previous `FrictionlessReason` export from
  `@prosopo/provider` is preserved as a re-export for backwards
  compatibility.
  
  `CaptchaResult.reason`, `StoredCaptcha.result.reason`, `Session.result.reason`
  are now typed `ResultReason | undefined`; `Session.reason` is typed
  `FrictionlessReason | undefined`. The runtime zod schema stays permissive
  (`string().optional().transform(v => v as ResultReason | undefined)`) so
  operator-authored decision-machine output and old MongoDB records still
  parse without throwing; the strict enum is preserved on the TS surface
  via the transform.
- 0832606: Add integration test asserting an incorrectly solved image captcha is marked as disapproved
- Updated dependencies [6a741ce]
  - @prosopo/types@4.1.0
  - @prosopo/database@3.12.1
  - @prosopo/api@3.4.1
  - @prosopo/api-express-router@3.1.9
  - @prosopo/datasets@3.1.20
  - @prosopo/env@3.4.9
  - @prosopo/keyring@2.9.26
  - @prosopo/load-balancer@2.9.2
  - @prosopo/types-database@4.7.1
  - @prosopo/types-env@2.9.8
  - @prosopo/user-access-policy@3.7.3

## 4.4.1
### Patch Changes

- bd9f284: Add an integration test asserting that a correct image captcha solution
  submitted after the time limit is disapproved by the provider and verified as
  disapproved by the dapp.

## 4.4.0
### Minor Changes

- d865319: Add puzzle captcha (drag-to-target challenge) as a new captcha type:
  provider endpoints, manager + widget package, types, demo pages, and
  a `puzzleTolerance` site setting.
- 753304b: Extend the existing decision-machine artifact with a new `route` phase that
  selects the concrete captcha type during the frictionless flow. Per-sitekey
  JS sources (Dapp > Global priority) can now override the ladder's image/pow
  baseline based on Redis-backed usage counters keyed by IP and userAccount.
  
  Adds:
  
  - `RoutingMachineInput`, `RoutingMachineOutput`, `CounterSpec`,
    `CounterWindow` etc. in `@prosopo/types`.
  - A `usageCounters` primitive in the provider (Lua INCR + TTL-on-first;
    bulk MGET) and fire-and-forget served/solved counter writes at the
    three captcha types.
  - `DecisionMachineRunner.route()` and `.getRequiredCounters()` alongside
    the existing `decide()` veto. Artifact cache is now shared across all
    runner instances and busted on admin PUT for immediate propagation.
  - `applyRouter` helper in the frictionless flow which falls back to the
    ladder baseline on any machine/Redis failure.
  
  Back-compat: existing post-PoW verify-phase machines keep working
  unchanged. A single artifact can export both `route` and `verify` /
  `decide`.
- 8bb7286: Move `captchaType` from client (`data-captcha-type` / render-options prop)
  to a server-side site-key setting; the bundle now calls `/frictionless`
  for all flows. Renames the bundle's universal mount component from
  `FrictionlessCaptcha` to `BundleCaptcha` to reflect that it is no longer
  frictionless-specific — the server decides which concrete challenge type
  to render.

### Patch Changes

- f9ea09d: Stop re-looking up the IP in `checkTrafficFilter` — read `record.ipInfo` instead
  
  Now that every captcha record carries the full `IPInfoResponse` (written by `ipInfoMiddleware` at request time), `checkTrafficFilter` no longer needs to call `ipInfoService.lookup(ip)` on the verify path. The function takes an `IPInfoResponse | undefined` directly and is no longer async — one fewer sidecar round-trip per verify call.
  
  - `checkTrafficFilter(ip, trafficFilter, ipInfoService, logger)` → `checkTrafficFilter(ipInfo, trafficFilter)`.
  - `serverVerifyPowCaptchaSolution`, `verifyImageCaptchaSolution`, and `serverVerifyPuzzleCaptchaSolution` (newly given a `trafficFilter` parameter to bring it to parity with the other two) read `challengeRecord.ipInfo` / `solution.ipInfo` by default, and only do a fresh `env.ipInfoService.lookup(ip)` when the dapp passed up the end user's current IP via the verify call — that's the "now" IP for filtering, and may differ from the IP that originally requested the captcha.
  - Existing unit tests (`checkTrafficFilter.unit.test.ts`) updated to the new shape; new MongoMemory roundtrip tests in `packages/database/src/tests/integration/ipInfoPersistence.integration.test.ts` prove the three captcha schemas (PoW / Puzzle / UserCommitment) actually persist + retrieve a full IPInfoResponse, and that the `{ ipInfo: { $exists: false } }` backfill query matches records missing the field.
  
  Paired with [captcha-private#3339](https://github.com/prosopo/captcha-private/pull/3339).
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
- 4aae4e6: refactor/provider: dedupe SIMD-readings decrypt+attach boilerplate
  
  The same 20–25-line "decrypt the SIMD readings ciphertext with the
  provider detector keys, strip the timestamp, and persist them to the
  session record" block was repeated six times across the challenge-GET
  endpoints and the submit verifiers. Pulled it into two layered methods
  on `CaptchaManager`:
  
  - `decryptSimdReadingsForAttach(ciphertext)` returns the decoded
    readings or `undefined`. Used by the image-submit path which decodes
    once and reuses the result across several session writes.
  
  - `decryptAndAttachSimdReadingsIfAbsent(sessionId, ciphertext, stage)`
    is a thin wrapper for the common decrypt-then-record case used by the
    three challenge-GETs and the PoW/Puzzle submit verifiers.
  
  Net −69 lines across the 6 callsites (+53 of helper). Behaviour is
  unchanged.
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
- a9a40e9: Always check an IP in traffic filter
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
- 4993813: Standardise provider error logging so every error is queryable via a single
  top-level `err` field, and so the logged value is the locale-stable
  translation key (e.g. `CAPTCHA.NO_SESSION_FOUND`) rather than the translated
  message text (`"No session found"`, `"Aucune session trouvée"`, etc.).
  
  - `ProsopoBaseError.logError()` now emits `{ err: translationKey, data: { errorType, context } }` instead of `{ data: { errorType, errorParams: { error, context } } }`. OpenObserve queries can drop `data_errorparams_error` and `data_errorparams_context_translationmessage`.
  - The redundant `translationMessage` injection into wrapped-error context is removed (it was the source of the locale-variant strings).
  - `NativeLogger.unpackError()` prefers `e.translationKey` over `e.message` when surfacing an error via `logger.error(() => ({ err }))`, so catch-and-log sites are standardised automatically.
  - Removed two `console.error` calls in `verify.ts` and an accidental debug `console.log(JSON.stringify(effectiveRules, null, 2))` in `util.ts` that were both bypassing `req.logger` (no `requestId`, and in the JSON dump case exploding into ~20 separate log entries per call).
  - HTTP response shape is unchanged: `unwrapError()` still uses `i18n.t(err.message)` for the response body, and `jsonError.key` still carries the translation key for clients.
- Updated dependencies [f9ea09d]
- Updated dependencies [3c0be68]
- Updated dependencies [f9ea09d]
- Updated dependencies [4aae4e6]
- Updated dependencies [4aae4e6]
- Updated dependencies [d865319]
- Updated dependencies [753304b]
- Updated dependencies [8bb7286]
- Updated dependencies [f9ea09d]
- Updated dependencies [4aae4e6]
- Updated dependencies [4993813]
- Updated dependencies [72a0483]
  - @prosopo/database@3.12.0
  - @prosopo/types@4.0.0
  - @prosopo/api@3.4.0
  - @prosopo/types-database@4.7.0
  - @prosopo/load-balancer@2.9.1
  - @prosopo/locale@3.2.2
  - @prosopo/util@3.2.12
  - @prosopo/keyring@2.9.25
  - @prosopo/common@3.1.34
  - @prosopo/user-access-policy@3.7.2
  - @prosopo/env@3.4.8
  - @prosopo/api-express-router@3.1.8
  - @prosopo/datasets@3.1.19
  - @prosopo/types-env@2.9.7
  - @prosopo/api-route@2.6.42
  - @prosopo/redis-client@1.0.19

## 4.3.0
### Minor Changes

- 33a6c57: Provider speed ups

### Patch Changes

- 819ed95: Adding invisible mode to session data
- 1b35548: Adding maintenance mode check at start of domain middleware
- Updated dependencies [819ed95]
- Updated dependencies [33a6c57]
  - @prosopo/types-database@4.6.2
  - @prosopo/types@3.16.1
  - @prosopo/api@3.3.2
  - @prosopo/load-balancer@2.9.0
  - @prosopo/database@3.11.0
  - @prosopo/types-env@2.9.6
  - @prosopo/api-express-router@3.1.7
  - @prosopo/datasets@3.1.18
  - @prosopo/env@3.4.7
  - @prosopo/keyring@2.9.24
  - @prosopo/user-access-policy@3.7.1

## 4.2.1
### Patch Changes

- Updated dependencies [60ba3b1]
  - @prosopo/user-access-policy@3.7.0
  - @prosopo/database@3.10.2
  - @prosopo/types-database@4.6.1
  - @prosopo/env@3.4.6
  - @prosopo/types-env@2.9.5
  - @prosopo/api-express-router@3.1.6

## 4.2.0
### Minor Changes

- 780dcb0: Clear sessions from cache when deleted from db

### Patch Changes

- Updated dependencies [942701b]
  - @prosopo/database@3.10.1
  - @prosopo/env@3.4.5
  - @prosopo/api-express-router@3.1.5

## 4.1.0
### Minor Changes

- 558bc6d: Make sure redis cache works with bigint

## 4.0.0
### Major Changes

- 41c54b0: Redis cache to avoid hitting the database multiple times per API request

### Minor Changes

- f14d645: Fix to catch NaN being passed in as score in sessions
- 74092d0: Stream data back to central for decisions

### Patch Changes

- Updated dependencies [74092d0]
  - @prosopo/types-database@4.6.0
  - @prosopo/database@3.10.0
  - @prosopo/types-env@2.9.4
  - @prosopo/env@3.4.4
  - @prosopo/api-express-router@3.1.4

## 3.24.0
### Minor Changes

- 99dfb44: Pass back reason via verify calls

### Patch Changes

- f6a4402: API endpoint for removing site keys
- Updated dependencies [f6a4402]
- Updated dependencies [99dfb44]
  - @prosopo/types-database@4.5.3
  - @prosopo/database@3.9.18
  - @prosopo/types@3.16.0
  - @prosopo/api@3.3.1
  - @prosopo/types-env@2.9.3
  - @prosopo/env@3.4.3
  - @prosopo/api-express-router@3.1.3
  - @prosopo/datasets@3.1.17
  - @prosopo/keyring@2.9.23
  - @prosopo/load-balancer@2.8.40
  - @prosopo/user-access-policy@3.6.24

## 3.23.2
### Patch Changes

- Updated dependencies [3e54c0a]
  - @prosopo/types@3.15.0
  - @prosopo/api@3.3.0
  - @prosopo/api-express-router@3.1.2
  - @prosopo/database@3.9.17
  - @prosopo/datasets@3.1.16
  - @prosopo/env@3.4.2
  - @prosopo/keyring@2.9.22
  - @prosopo/load-balancer@2.8.39
  - @prosopo/types-database@4.5.2
  - @prosopo/types-env@2.9.2
  - @prosopo/user-access-policy@3.6.23

## 3.23.1
### Patch Changes

- 946a8ba: Abuser score threshold
- 5614814: Small config changes
- Updated dependencies [946a8ba]
- Updated dependencies [5614814]
- Updated dependencies [b94890c]
  - @prosopo/types-database@4.5.1
  - @prosopo/types@3.14.1
  - @prosopo/locale@3.2.1
  - @prosopo/database@3.9.16
  - @prosopo/types-env@2.9.1
  - @prosopo/api@3.2.11
  - @prosopo/api-express-router@3.1.1
  - @prosopo/common@3.1.33
  - @prosopo/datasets@3.1.15
  - @prosopo/env@3.4.1
  - @prosopo/keyring@2.9.21
  - @prosopo/load-balancer@2.8.38
  - @prosopo/user-access-policy@3.6.22
  - @prosopo/api-route@2.6.41

## 3.23.0
### Minor Changes

- 42650db: Add better spam rules and move ipinfo service to local instead of external

### Patch Changes

- fc514dd: ability to block different types of traffic
- Updated dependencies [fc514dd]
- Updated dependencies [7be39c4]
- Updated dependencies [42650db]
  - @prosopo/types-database@4.5.0
  - @prosopo/locale@3.2.0
  - @prosopo/types@3.14.0
  - @prosopo/api@3.2.10
  - @prosopo/api-express-router@3.1.0
  - @prosopo/types-env@2.9.0
  - @prosopo/env@3.4.0
  - @prosopo/database@3.9.15
  - @prosopo/common@3.1.32
  - @prosopo/datasets@3.1.14
  - @prosopo/keyring@2.9.20
  - @prosopo/load-balancer@2.8.37
  - @prosopo/user-access-policy@3.6.21
  - @prosopo/api-route@2.6.40

## 3.22.4
### Patch Changes

- fe5f0f9: Fixing flaky image captcha test
- Updated dependencies [4a9c518]
  - @prosopo/common@3.1.31
  - @prosopo/api-express-router@3.0.70
  - @prosopo/api-route@2.6.39
  - @prosopo/database@3.9.14
  - @prosopo/datasets@3.1.13
  - @prosopo/env@3.3.15
  - @prosopo/keyring@2.9.19
  - @prosopo/load-balancer@2.8.36
  - @prosopo/types-database@4.4.14
  - @prosopo/types-env@2.8.15
  - @prosopo/user-access-policy@3.6.20

## 3.22.3
### Patch Changes

- Updated dependencies [a25dffa]
  - @prosopo/util@3.2.11
  - @prosopo/database@3.9.13
  - @prosopo/datasets@3.1.12
  - @prosopo/keyring@2.9.18
  - @prosopo/types@3.13.3
  - @prosopo/user-access-policy@3.6.19
  - @prosopo/env@3.3.14
  - @prosopo/types-env@2.8.14
  - @prosopo/api@3.2.9
  - @prosopo/api-express-router@3.0.69
  - @prosopo/load-balancer@2.8.35
  - @prosopo/types-database@4.4.13

## 3.22.2
### Patch Changes

- 346edd7: Fix exports for browser
- Updated dependencies [346edd7]
  - @prosopo/util@3.2.10
  - @prosopo/database@3.9.12
  - @prosopo/datasets@3.1.11
  - @prosopo/keyring@2.9.17
  - @prosopo/types@3.13.2
  - @prosopo/user-access-policy@3.6.18
  - @prosopo/env@3.3.13
  - @prosopo/types-env@2.8.13
  - @prosopo/api@3.2.8
  - @prosopo/api-express-router@3.0.68
  - @prosopo/load-balancer@2.8.34
  - @prosopo/types-database@4.4.12

## 3.22.1
### Patch Changes

- Updated dependencies [22bfee7]
  - @prosopo/util@3.2.9
  - @prosopo/database@3.9.11
  - @prosopo/datasets@3.1.10
  - @prosopo/keyring@2.9.16
  - @prosopo/types@3.13.1
  - @prosopo/user-access-policy@3.6.17
  - @prosopo/env@3.3.12
  - @prosopo/types-env@2.8.12
  - @prosopo/api@3.2.7
  - @prosopo/api-express-router@3.0.67
  - @prosopo/load-balancer@2.8.33
  - @prosopo/types-database@4.4.11

## 3.22.0
### Minor Changes

- e6d9553: Add `registerSiteKeys` bulk endpoint (`POST /v1/prosopo/provider/admin/sitekeys/register`) that accepts an array of site key records, allowing multiple client records to be registered in a single request.

### Patch Changes

- Updated dependencies [e0fb3d6]
- Updated dependencies [e6d9553]
- Updated dependencies [f3f23e3]
  - @prosopo/util@3.2.8
  - @prosopo/types@3.13.0
  - @prosopo/database@3.9.10
  - @prosopo/datasets@3.1.9
  - @prosopo/keyring@2.9.15
  - @prosopo/user-access-policy@3.6.16
  - @prosopo/api@3.2.6
  - @prosopo/api-express-router@3.0.66
  - @prosopo/env@3.3.11
  - @prosopo/load-balancer@2.8.32
  - @prosopo/types-database@4.4.10
  - @prosopo/types-env@2.8.11

## 3.21.4
### Patch Changes

- 730c61e: Speed up captcha
- e1ea65f: Better spam email domain checking
- c316257: Adding sync fo sessions wrt captcha status
- Updated dependencies [730c61e]
- Updated dependencies [d5082a9]
- Updated dependencies [e1ea65f]
- Updated dependencies [c316257]
  - @prosopo/load-balancer@2.8.31
  - @prosopo/types@3.12.3
  - @prosopo/types-database@4.4.9
  - @prosopo/database@3.9.9
  - @prosopo/util@3.2.7
  - @prosopo/api@3.2.5
  - @prosopo/api-express-router@3.0.65
  - @prosopo/datasets@3.1.8
  - @prosopo/env@3.3.10
  - @prosopo/keyring@2.9.14
  - @prosopo/types-env@2.8.10
  - @prosopo/user-access-policy@3.6.15

## 3.21.3
### Patch Changes

- dbcd098: Fix bug with chrome on ios
- adb89a6: Disposable email checking
- Updated dependencies [adb89a6]
  - @prosopo/types-database@4.4.8
  - @prosopo/database@3.9.8
  - @prosopo/locale@3.1.29
  - @prosopo/types@3.12.2
  - @prosopo/util@3.2.6
  - @prosopo/api@3.2.4
  - @prosopo/types-env@2.8.9
  - @prosopo/env@3.3.9
  - @prosopo/api-express-router@3.0.64
  - @prosopo/common@3.1.30
  - @prosopo/datasets@3.1.7
  - @prosopo/keyring@2.9.13
  - @prosopo/load-balancer@2.8.30
  - @prosopo/user-access-policy@3.6.14
  - @prosopo/api-route@2.6.38

## 3.21.2
### Patch Changes

- f5c8725: Fix bug with chrome on ios

## 3.21.1
### Patch Changes

- a90eb54: We know WHAT happens but we don't know WHY happens
- Updated dependencies [c5ee492]
- Updated dependencies [a90eb54]
  - @prosopo/common@3.1.29
  - @prosopo/types-database@4.4.7
  - @prosopo/types@3.12.1
  - @prosopo/api-express-router@3.0.63
  - @prosopo/api-route@2.6.37
  - @prosopo/database@3.9.7
  - @prosopo/datasets@3.1.6
  - @prosopo/env@3.3.8
  - @prosopo/keyring@2.9.12
  - @prosopo/load-balancer@2.8.29
  - @prosopo/types-env@2.8.8
  - @prosopo/user-access-policy@3.6.13
  - @prosopo/api@3.2.3

## 3.21.0
### Minor Changes

- feaca02: Max image rounds

### Patch Changes

- 759d4e6: Dynamic server secrets for client example server
- 676c5f2: Use HTTPS in developmentwq
- Updated dependencies [676c5f2]
- Updated dependencies [feaca02]
  - @prosopo/load-balancer@2.8.28
  - @prosopo/keyring@2.9.11
  - @prosopo/types@3.12.0
  - @prosopo/env@3.3.7
  - @prosopo/types-env@2.8.7
  - @prosopo/api@3.2.2
  - @prosopo/api-express-router@3.0.62
  - @prosopo/database@3.9.6
  - @prosopo/datasets@3.1.5
  - @prosopo/types-database@4.4.6
  - @prosopo/user-access-policy@3.6.12

## 3.20.4
### Patch Changes

- 8148587: Clustering
- Updated dependencies [8148587]
  - @prosopo/types-database@4.4.5
  - @prosopo/types@3.11.1
  - @prosopo/database@3.9.5
  - @prosopo/types-env@2.8.6
  - @prosopo/api@3.2.1
  - @prosopo/api-express-router@3.0.61
  - @prosopo/datasets@3.1.4
  - @prosopo/env@3.3.6
  - @prosopo/keyring@2.9.10
  - @prosopo/load-balancer@2.8.27
  - @prosopo/user-access-policy@3.6.11

## 3.20.3
### Patch Changes

- 5444635: New ob code

## 3.20.2
### Patch Changes

- 31af9cf: Use correct country code var

## 3.20.1
### Patch Changes

- Updated dependencies [90033e9]
  - @prosopo/types-database@4.4.4
  - @prosopo/database@3.9.4
  - @prosopo/types-env@2.8.5
  - @prosopo/env@3.3.5
  - @prosopo/api-express-router@3.0.60

## 3.20.0
### Minor Changes

- 7f6ffc5: Store behavioural for image challenges

### Patch Changes

- ca7f4ad: Attach site key and user to logger earlier
- Updated dependencies [ca7f4ad]
- Updated dependencies [7f6ffc5]
  - @prosopo/api-express-router@3.0.59
  - @prosopo/types@3.11.0
  - @prosopo/api@3.2.0
  - @prosopo/database@3.9.3
  - @prosopo/datasets@3.1.3
  - @prosopo/env@3.3.4
  - @prosopo/keyring@2.9.9
  - @prosopo/load-balancer@2.8.26
  - @prosopo/types-database@4.4.3
  - @prosopo/types-env@2.8.4
  - @prosopo/user-access-policy@3.6.10

## 3.19.3
### Patch Changes

- bca43e5: catcher updates

## 3.19.2
### Patch Changes

- ce4f831: patch for some mobile devices
- 93fa086: Add decision engine endpoints
- 4de47f5: Catcher update
- Updated dependencies [93fa086]
  - @prosopo/types-database@4.4.2
  - @prosopo/database@3.9.2
  - @prosopo/types@3.10.2
  - @prosopo/api@3.1.49
  - @prosopo/types-env@2.8.3
  - @prosopo/env@3.3.3
  - @prosopo/api-express-router@3.0.58
  - @prosopo/datasets@3.1.2
  - @prosopo/keyring@2.9.8
  - @prosopo/load-balancer@2.8.25
  - @prosopo/user-access-policy@3.6.9

## 3.19.1
### Patch Changes

- cde7550: enhance/frictionless-headers-db-field
- Updated dependencies [cde7550]
  - @prosopo/types-database@4.4.1
  - @prosopo/types@3.10.1
  - @prosopo/database@3.9.1
  - @prosopo/types-env@2.8.2
  - @prosopo/api@3.1.48
  - @prosopo/api-express-router@3.0.57
  - @prosopo/datasets@3.1.1
  - @prosopo/env@3.3.2
  - @prosopo/keyring@2.9.7
  - @prosopo/load-balancer@2.8.24
  - @prosopo/user-access-policy@3.6.8

## 3.19.0
### Minor Changes

- ad6d622: Separate types from mongoose schemas to avoid bundling mongoose in frontend

### Patch Changes

- fa95c5f: zod types for db records
- Updated dependencies [ad6d622]
- Updated dependencies [ced9f41]
- Updated dependencies [fa95c5f]
  - @prosopo/types-database@4.4.0
  - @prosopo/database@3.9.0
  - @prosopo/datasets@3.1.0
  - @prosopo/types@3.10.0
  - @prosopo/types-env@2.8.1
  - @prosopo/env@3.3.1
  - @prosopo/api@3.1.47
  - @prosopo/api-express-router@3.0.56
  - @prosopo/keyring@2.9.6
  - @prosopo/load-balancer@2.8.23
  - @prosopo/user-access-policy@3.6.7

## 3.18.0
### Minor Changes

- ff58a70: Load the geolocation service at startup only

### Patch Changes

- Updated dependencies [ff58a70]
- Updated dependencies [d329e63]
  - @prosopo/types-env@2.8.0
  - @prosopo/types@3.9.0
  - @prosopo/env@3.3.0
  - @prosopo/database@3.8.0
  - @prosopo/api@3.1.46
  - @prosopo/api-express-router@3.0.55
  - @prosopo/datasets@3.0.63
  - @prosopo/keyring@2.9.5
  - @prosopo/load-balancer@2.8.22
  - @prosopo/types-database@4.3.1
  - @prosopo/user-access-policy@3.6.6

## 3.17.0
### Minor Changes

- 3feeea4: Store geolocation. Remove pending image captcha collection

### Patch Changes

- Updated dependencies [3feeea4]
  - @prosopo/types-database@4.3.0
  - @prosopo/database@3.7.0
  - @prosopo/datasets@3.0.62
  - @prosopo/types-env@2.7.66
  - @prosopo/env@3.2.42
  - @prosopo/api-express-router@3.0.54

## 3.16.5
### Patch Changes

- 4c08158: Skip ip validation unit tests
- d2431cd: Allow IP validation rules to be disabled
- Updated dependencies [4c08158]
- Updated dependencies [d2431cd]
  - @prosopo/types-database@4.2.4
  - @prosopo/types@3.8.4
  - @prosopo/database@3.6.12
  - @prosopo/datasets@3.0.61
  - @prosopo/types-env@2.7.65
  - @prosopo/api@3.1.45
  - @prosopo/api-express-router@3.0.53
  - @prosopo/env@3.2.41
  - @prosopo/keyring@2.9.4
  - @prosopo/load-balancer@2.8.21
  - @prosopo/user-access-policy@3.6.5

## 3.16.4
### Patch Changes

- 3a58d06: Don't fail on IP comparison fail

## 3.16.3
### Patch Changes

- 8dad7f3: Implement frictionless blocks
- Updated dependencies [8dad7f3]
  - @prosopo/types-database@4.2.3
  - @prosopo/database@3.6.11
  - @prosopo/datasets@3.0.60
  - @prosopo/types-env@2.7.64
  - @prosopo/env@3.2.40
  - @prosopo/api-express-router@3.0.52

## 3.16.2
### Patch Changes

- 664e5bd: add unit tests
- b19da6d: Shared CLI start fn
- bd6995b: Adding UAP based geoblocking rules
- Updated dependencies [bd6995b]
  - @prosopo/user-access-policy@3.6.4
  - @prosopo/types@3.8.3
  - @prosopo/database@3.6.10
  - @prosopo/types-database@4.2.2
  - @prosopo/api@3.1.44
  - @prosopo/api-express-router@3.0.51
  - @prosopo/datasets@3.0.59
  - @prosopo/env@3.2.39
  - @prosopo/keyring@2.9.3
  - @prosopo/load-balancer@2.8.20
  - @prosopo/types-env@2.7.63

## 3.16.1
### Patch Changes

- 9633e58: Add captcha type to decision machine and run on image verification"
- Updated dependencies [9633e58]
  - @prosopo/types-database@4.2.1
  - @prosopo/types@3.8.2
  - @prosopo/api@3.1.43
  - @prosopo/database@3.6.9
  - @prosopo/datasets@3.0.58
  - @prosopo/types-env@2.7.62
  - @prosopo/api-express-router@3.0.50
  - @prosopo/env@3.2.38
  - @prosopo/keyring@2.9.2
  - @prosopo/load-balancer@2.8.19
  - @prosopo/user-access-policy@3.6.3

## 3.16.0
### Minor Changes

- 4299cae: Adding site key to session records

### Patch Changes

- 261f89f: Actually set the site key
- f52a5c1: Adding decision machine to provider for behavior detection
- Updated dependencies [f52a5c1]
- Updated dependencies [4299cae]
  - @prosopo/types-database@4.2.0
  - @prosopo/database@3.6.8
  - @prosopo/types@3.8.1
  - @prosopo/api@3.1.42
  - @prosopo/datasets@3.0.57
  - @prosopo/types-env@2.7.61
  - @prosopo/env@3.2.37
  - @prosopo/api-express-router@3.0.49
  - @prosopo/keyring@2.9.1
  - @prosopo/load-balancer@2.8.18
  - @prosopo/user-access-policy@3.6.2

## 3.15.2
### Patch Changes

- Updated dependencies [ed87b6f]
  - @prosopo/user-access-policy@3.6.1
  - @prosopo/database@3.6.7
  - @prosopo/types-database@4.1.6
  - @prosopo/env@3.2.36
  - @prosopo/datasets@3.0.56
  - @prosopo/types-env@2.7.60
  - @prosopo/api-express-router@3.0.48

## 3.15.1
### Patch Changes

- 15254a3: Key cycle

## 3.15.0
### Minor Changes

- 6a4d57d: Move account creation into worker

### Patch Changes

- a53526b: enhance/pow-client-solution
- 3acc333: Update pow record at verify
- 3acc333: Add JWT issuance to keypairs
- 0a38892: feat/cross-os-testing
- 3acc333: ip parsing
- a8faa9a: bump license year
- 7543d17: mouse movements bot stopping
- fe9fe22: adding api returns
- 3acc333: Release 3.3.0
- 4ac7ef0: Fixing provider side typing of collectors
- Updated dependencies [a53526b]
- Updated dependencies [3acc333]
- Updated dependencies [3acc333]
- Updated dependencies [3acc333]
- Updated dependencies [0a38892]
- Updated dependencies [1ee3d80]
- Updated dependencies [a8faa9a]
- Updated dependencies [17854a7]
- Updated dependencies [7543d17]
- Updated dependencies [fe9fe22]
- Updated dependencies [3acc333]
  - @prosopo/util@3.2.5
  - @prosopo/types-database@4.1.5
  - @prosopo/database@3.6.6
  - @prosopo/api-express-router@3.0.47
  - @prosopo/util-crypto@13.5.29
  - @prosopo/keyring@2.9.0
  - @prosopo/types@3.8.0
  - @prosopo/user-access-policy@3.6.0
  - @prosopo/load-balancer@2.8.17
  - @prosopo/api-route@2.6.36
  - @prosopo/types-env@2.7.59
  - @prosopo/datasets@3.0.55
  - @prosopo/common@3.1.28
  - @prosopo/locale@3.1.28
  - @prosopo/api@3.1.41
  - @prosopo/env@3.2.35

## 3.14.7
### Patch Changes

- 41f8a82: Export userscope fn
- Updated dependencies [378a896]
- Updated dependencies [90fddd8]
  - @prosopo/user-access-policy@3.5.37
  - @prosopo/database@3.6.5
  - @prosopo/types-database@4.1.4
  - @prosopo/env@3.2.34
  - @prosopo/datasets@3.0.54
  - @prosopo/types-env@2.7.58
  - @prosopo/api-express-router@3.0.46

## 3.14.6
### Patch Changes

- c6faa77: Fix

## 3.14.5
### Patch Changes

- 7c475dc: Add headHash and coords fields to user access policies, and implement user access policy checks in server-side PoW verification
- Updated dependencies [7c475dc]
  - @prosopo/user-access-policy@3.5.36
  - @prosopo/database@3.6.4
  - @prosopo/types-database@4.1.3
  - @prosopo/env@3.2.33
  - @prosopo/datasets@3.0.53
  - @prosopo/types-env@2.7.57
  - @prosopo/api-express-router@3.0.45

## 3.14.4
### Patch Changes

- Updated dependencies [9ab5f11]
  - @prosopo/database@3.6.3
  - @prosopo/env@3.2.32
  - @prosopo/api-express-router@3.0.44

## 3.14.3
### Patch Changes

- ea5f1f8: Fix detectors

## 3.14.2
### Patch Changes

- Updated dependencies [141e462]
  - @prosopo/types@3.7.2
  - @prosopo/api@3.1.40
  - @prosopo/api-express-router@3.0.43
  - @prosopo/database@3.6.2
  - @prosopo/datasets@3.0.52
  - @prosopo/env@3.2.31
  - @prosopo/keyring@2.8.43
  - @prosopo/load-balancer@2.8.16
  - @prosopo/types-database@4.1.2
  - @prosopo/types-env@2.7.56
  - @prosopo/user-access-policy@3.5.35

## 3.14.1
### Patch Changes

- b5b21f8: Reduce Sample Size
- 345b25b: pow coord
- 1fd84de: Make sure session Ids are unique
- Updated dependencies [345b25b]
  - @prosopo/types-database@4.1.1
  - @prosopo/database@3.6.1
  - @prosopo/types@3.7.1
  - @prosopo/api@3.1.39
  - @prosopo/datasets@3.0.51
  - @prosopo/types-env@2.7.55
  - @prosopo/env@3.2.30
  - @prosopo/api-express-router@3.0.42
  - @prosopo/keyring@2.8.42
  - @prosopo/load-balancer@2.8.15
  - @prosopo/user-access-policy@3.5.34

## 3.14.0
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
- 5ad6f48: Fix detect webview iphones
- f6b5094: Allow different context to override default
- e3a8948: Run job for pro+ only
- e01227b: add turbo
- Updated dependencies [ce70a2b]
- Updated dependencies [c2b940f]
- Updated dependencies [f6b5094]
- Updated dependencies [e01227b]
  - @prosopo/types@3.7.0
  - @prosopo/types-database@4.1.0
  - @prosopo/database@3.6.0
  - @prosopo/locale@3.1.27
  - @prosopo/api@3.1.38
  - @prosopo/api-express-router@3.0.41
  - @prosopo/common@3.1.27
  - @prosopo/datasets@3.0.50
  - @prosopo/env@3.2.29
  - @prosopo/keyring@2.8.41
  - @prosopo/load-balancer@2.8.14
  - @prosopo/types-env@2.7.54
  - @prosopo/user-access-policy@3.5.33
  - @prosopo/api-route@2.6.35

## 3.13.7
### Patch Changes

- 7d5eb3f: bump
- Updated dependencies [7d5eb3f]
  - @prosopo/api@3.1.37
  - @prosopo/api-express-router@3.0.40
  - @prosopo/api-route@2.6.34
  - @prosopo/common@3.1.26
  - @prosopo/database@3.5.6
  - @prosopo/datasets@3.0.49
  - @prosopo/env@3.2.28
  - @prosopo/keyring@2.8.40
  - @prosopo/load-balancer@2.8.13
  - @prosopo/locale@3.1.26
  - @prosopo/types@3.6.4
  - @prosopo/types-database@4.0.6
  - @prosopo/types-env@2.7.53
  - @prosopo/user-access-policy@3.5.32
  - @prosopo/util@3.2.4
  - @prosopo/util-crypto@13.5.28

## 3.13.6
### Patch Changes

- 93d92a7: little bump for publish all
- Updated dependencies [93d92a7]
  - @prosopo/api@3.1.36
  - @prosopo/api-express-router@3.0.39
  - @prosopo/api-route@2.6.33
  - @prosopo/common@3.1.25
  - @prosopo/database@3.5.5
  - @prosopo/datasets@3.0.48
  - @prosopo/env@3.2.27
  - @prosopo/keyring@2.8.39
  - @prosopo/load-balancer@2.8.12
  - @prosopo/locale@3.1.25
  - @prosopo/types@3.6.3
  - @prosopo/types-database@4.0.5
  - @prosopo/types-env@2.7.52
  - @prosopo/user-access-policy@3.5.31
  - @prosopo/util@3.2.3
  - @prosopo/util-crypto@13.5.27

## 3.13.5
### Patch Changes

- 8ee8434: bump node engines to 24 and npm version to 11
- cfee479: make @prosopo/config a dev dep
- e843e62: Adding more sensible punishment for invalid decryption key
- Updated dependencies [8ee8434]
- Updated dependencies [cfee479]
  - @prosopo/api-express-router@3.0.38
  - @prosopo/user-access-policy@3.5.30
  - @prosopo/types-database@4.0.4
  - @prosopo/load-balancer@2.8.11
  - @prosopo/util-crypto@13.5.26
  - @prosopo/api-route@2.6.32
  - @prosopo/types-env@2.7.51
  - @prosopo/database@3.5.4
  - @prosopo/datasets@3.0.47
  - @prosopo/keyring@2.8.38
  - @prosopo/common@3.1.24
  - @prosopo/locale@3.1.24
  - @prosopo/types@3.6.2
  - @prosopo/util@3.2.2
  - @prosopo/api@3.1.35
  - @prosopo/env@3.2.26

## 3.13.4
### Patch Changes

- e926831: mega mini bump for all to trigger publish all
- Updated dependencies [e926831]
  - @prosopo/config@3.1.23
  - @prosopo/api@3.1.34
  - @prosopo/api-express-router@3.0.37
  - @prosopo/api-route@2.6.31
  - @prosopo/common@3.1.23
  - @prosopo/database@3.5.3
  - @prosopo/datasets@3.0.46
  - @prosopo/env@3.2.25
  - @prosopo/keyring@2.8.37
  - @prosopo/load-balancer@2.8.10
  - @prosopo/locale@3.1.23
  - @prosopo/types@3.6.1
  - @prosopo/types-database@4.0.3
  - @prosopo/types-env@2.7.50
  - @prosopo/user-access-policy@3.5.29
  - @prosopo/util@3.2.1
  - @prosopo/util-crypto@13.5.25

## 3.13.3
### Patch Changes

- 3be9174: Create scheduled task status
- Updated dependencies [0a9887c]
  - @prosopo/types-database@4.0.2
  - @prosopo/database@3.5.2
  - @prosopo/datasets@3.0.45
  - @prosopo/types-env@2.7.49
  - @prosopo/env@3.2.24
  - @prosopo/api-express-router@3.0.36

## 3.13.2
### Patch Changes

- Updated dependencies [3e5d80a]
  - @prosopo/types-database@4.0.1
  - @prosopo/database@3.5.1
  - @prosopo/datasets@3.0.44
  - @prosopo/types-env@2.7.48
  - @prosopo/env@3.2.23
  - @prosopo/api-express-router@3.0.35

## 3.13.1
### Patch Changes

- 447179c: Fix config and client getter

## 3.13.0
### Minor Changes

- bb5f41c: Context awareness

### Patch Changes

- fdef625: fix maint mode
- 55a64c6: stop refresh image to pow
- aa8216a: bump
- 8ce9205: Change engine requirements
- 6ac5367: Less drastic reaction to bad sim score
- b6e98b2: Run npm audit
- 55a64c6: Persist sessions for user ip combinations
- Updated dependencies [8ce9205]
- Updated dependencies [15ae7cf]
- Updated dependencies [bb5f41c]
- Updated dependencies [55a64c6]
- Updated dependencies [8ce9205]
- Updated dependencies [df79c03]
- Updated dependencies [8f22479]
- Updated dependencies [b6e98b2]
- Updated dependencies [55a64c6]
  - @prosopo/user-access-policy@3.5.28
  - @prosopo/types@3.6.0
  - @prosopo/types-database@4.0.0
  - @prosopo/database@3.5.0
  - @prosopo/util@3.2.0
  - @prosopo/api-express-router@3.0.34
  - @prosopo/load-balancer@2.8.9
  - @prosopo/util-crypto@13.5.24
  - @prosopo/api-route@2.6.30
  - @prosopo/types-env@2.7.47
  - @prosopo/datasets@3.0.43
  - @prosopo/keyring@2.8.36
  - @prosopo/common@3.1.22
  - @prosopo/locale@3.1.22
  - @prosopo/api@3.1.33
  - @prosopo/env@3.2.22
  - @prosopo/config@3.1.22

## 3.12.14
### Patch Changes

- Updated dependencies [8f1773a]
  - @prosopo/types@3.5.11
  - @prosopo/api@3.1.32
  - @prosopo/api-express-router@3.0.33
  - @prosopo/database@3.4.13
  - @prosopo/datasets@3.0.42
  - @prosopo/env@3.2.21
  - @prosopo/keyring@2.8.35
  - @prosopo/load-balancer@2.8.8
  - @prosopo/types-database@3.3.13
  - @prosopo/types-env@2.7.46
  - @prosopo/user-access-policy@3.5.27

## 3.12.13
### Patch Changes

- cb8ab85: head entropy for bot detection
- Updated dependencies [cb8ab85]
  - @prosopo/types-database@3.3.12
  - @prosopo/types@3.5.10
  - @prosopo/api@3.1.31
  - @prosopo/database@3.4.12
  - @prosopo/datasets@3.0.41
  - @prosopo/types-env@2.7.45
  - @prosopo/api-express-router@3.0.32
  - @prosopo/env@3.2.20
  - @prosopo/keyring@2.8.34
  - @prosopo/load-balancer@2.8.7
  - @prosopo/user-access-policy@3.5.26

## 3.12.12
### Patch Changes

- 43907e8: Convert timestamp fields from numbers to Date objects throughout codebase
- b4639ec: Merge frictionless tokens into sessions
- 7101036: Force consistent IPs logic
- Updated dependencies [43907e8]
- Updated dependencies [b4639ec]
- Updated dependencies [005ce66]
- Updated dependencies [b58046d]
- Updated dependencies [7101036]
  - @prosopo/types-database@3.3.11
  - @prosopo/types@3.5.9
  - @prosopo/database@3.4.11
  - @prosopo/user-access-policy@3.5.25
  - @prosopo/load-balancer@2.8.6
  - @prosopo/util@3.1.7
  - @prosopo/datasets@3.0.40
  - @prosopo/types-env@2.7.44
  - @prosopo/api@3.1.30
  - @prosopo/api-express-router@3.0.31
  - @prosopo/env@3.2.19
  - @prosopo/keyring@2.8.33

## 3.12.11
### Patch Changes

- 4b6dc9d: Block at verify
- e5c259d: .
- 6420187: Save iframe
- Updated dependencies [b10a65f]
- Updated dependencies [e5c259d]
- Updated dependencies [6420187]
  - @prosopo/types-database@3.3.10
  - @prosopo/types@3.5.8
  - @prosopo/database@3.4.10
  - @prosopo/datasets@3.0.39
  - @prosopo/types-env@2.7.43
  - @prosopo/api@3.1.29
  - @prosopo/api-express-router@3.0.30
  - @prosopo/env@3.2.18
  - @prosopo/keyring@2.8.32
  - @prosopo/load-balancer@2.8.5
  - @prosopo/user-access-policy@3.5.24

## 3.12.10
### Patch Changes

- b8185a4: feat/uap-rules-syncer
- 3a027ef: Fix session storer
- 3a027ef: Release cycle
- Updated dependencies [c9d8fdf]
- Updated dependencies [b8185a4]
- Updated dependencies [3a027ef]
- Updated dependencies [3a027ef]
  - @prosopo/user-access-policy@3.5.23
  - @prosopo/api@3.1.28
  - @prosopo/common@3.1.21
  - @prosopo/api-express-router@3.0.29
  - @prosopo/api-route@2.6.29
  - @prosopo/database@3.4.9
  - @prosopo/config@3.1.21
  - @prosopo/types-database@3.3.9
  - @prosopo/datasets@3.0.38
  - @prosopo/env@3.2.17
  - @prosopo/keyring@2.8.31
  - @prosopo/load-balancer@2.8.4
  - @prosopo/types-env@2.7.42
  - @prosopo/locale@3.1.21
  - @prosopo/types@3.5.7
  - @prosopo/util@3.1.6
  - @prosopo/util-crypto@13.5.23

## 3.12.9
### Patch Changes

- 8491159: Store webview

## 3.12.8
### Patch Changes

- 5d11a81: Adding maintenance mode
- Updated dependencies [5d11a81]
  - @prosopo/types@3.5.6
  - @prosopo/api@3.1.27
  - @prosopo/api-express-router@3.0.28
  - @prosopo/database@3.4.8
  - @prosopo/datasets@3.0.37
  - @prosopo/env@3.2.16
  - @prosopo/keyring@2.8.30
  - @prosopo/load-balancer@2.8.3
  - @prosopo/types-database@3.3.8
  - @prosopo/types-env@2.7.41
  - @prosopo/user-access-policy@3.5.22

## 3.12.7
### Patch Changes

- cbc5d8e: Additional logging

## 3.12.6
### Patch Changes

- 494c5a8: Updated payload
- Updated dependencies [494c5a8]
  - @prosopo/types-database@3.3.7
  - @prosopo/types@3.5.5
  - @prosopo/database@3.4.7
  - @prosopo/datasets@3.0.36
  - @prosopo/types-env@2.7.40
  - @prosopo/api@3.1.26
  - @prosopo/api-express-router@3.0.27
  - @prosopo/env@3.2.15
  - @prosopo/keyring@2.8.29
  - @prosopo/load-balancer@2.8.2
  - @prosopo/user-access-policy@3.5.21

## 3.12.5
### Patch Changes

- 4ba029e: repo maintainance

## 3.12.4
### Patch Changes

- 08ff50f: Hot fix country code
- Updated dependencies [08ff50f]
- Updated dependencies [08ff50f]
  - @prosopo/types-database@3.3.6
  - @prosopo/types@3.5.4
  - @prosopo/database@3.4.6
  - @prosopo/datasets@3.0.35
  - @prosopo/types-env@2.7.39
  - @prosopo/api@3.1.25
  - @prosopo/api-express-router@3.0.26
  - @prosopo/env@3.2.14
  - @prosopo/keyring@2.8.28
  - @prosopo/load-balancer@2.8.1
  - @prosopo/user-access-policy@3.5.20

## 3.12.3
### Patch Changes

- 04d0f1a: weighted random provider selection
- Updated dependencies [04d0f1a]
- Updated dependencies [1e3a838]
  - @prosopo/load-balancer@2.8.0
  - @prosopo/config@3.1.20
  - @prosopo/api@3.1.24
  - @prosopo/api-express-router@3.0.25
  - @prosopo/api-route@2.6.28
  - @prosopo/common@3.1.20
  - @prosopo/database@3.4.5
  - @prosopo/datasets@3.0.34
  - @prosopo/env@3.2.13
  - @prosopo/keyring@2.8.27
  - @prosopo/locale@3.1.20
  - @prosopo/types@3.5.3
  - @prosopo/types-database@3.3.5
  - @prosopo/types-env@2.7.38
  - @prosopo/user-access-policy@3.5.19
  - @prosopo/util@3.1.5
  - @prosopo/util-crypto@13.5.22

## 3.12.2
### Patch Changes

- 5659b24: Release 3.4.4
- Updated dependencies [f912439]
- Updated dependencies [5659b24]
  - @prosopo/common@3.1.19
  - @prosopo/api-express-router@3.0.24
  - @prosopo/user-access-policy@3.5.18
  - @prosopo/types-database@3.3.4
  - @prosopo/load-balancer@2.7.12
  - @prosopo/util-crypto@13.5.21
  - @prosopo/api-route@2.6.27
  - @prosopo/types-env@2.7.37
  - @prosopo/database@3.4.4
  - @prosopo/datasets@3.0.33
  - @prosopo/keyring@2.8.26
  - @prosopo/locale@3.1.19
  - @prosopo/types@3.5.2
  - @prosopo/util@3.1.4
  - @prosopo/api@3.1.23
  - @prosopo/env@3.2.12
  - @prosopo/config@3.1.19

## 3.12.1
### Patch Changes

- 52cd544: Integrity checks
- b8cc590: New injection methods
- b117ba3: Hot fix country code
- 50c4120: Release 3.4.3
- Updated dependencies [52cd544]
- Updated dependencies [c72ecbd]
- Updated dependencies [b117ba3]
- Updated dependencies [50c4120]
  - @prosopo/types@3.5.1
  - @prosopo/database@3.4.3
  - @prosopo/api-express-router@3.0.23
  - @prosopo/user-access-policy@3.5.17
  - @prosopo/types-database@3.3.3
  - @prosopo/load-balancer@2.7.11
  - @prosopo/util-crypto@13.5.20
  - @prosopo/api-route@2.6.26
  - @prosopo/types-env@2.7.36
  - @prosopo/datasets@3.0.32
  - @prosopo/keyring@2.8.25
  - @prosopo/common@3.1.18
  - @prosopo/locale@3.1.18
  - @prosopo/util@3.1.3
  - @prosopo/api@3.1.22
  - @prosopo/env@3.2.11
  - @prosopo/config@3.1.18

## 3.12.0
### Minor Changes

- e20ad6b: IP country overrides

### Patch Changes

- 618703f: Release 3.4.2
- cf6c8a4: Hot fix the request logger
- Updated dependencies [618703f]
- Updated dependencies [e20ad6b]
  - @prosopo/api-express-router@3.0.22
  - @prosopo/user-access-policy@3.5.16
  - @prosopo/types-database@3.3.2
  - @prosopo/load-balancer@2.7.10
  - @prosopo/util-crypto@13.5.19
  - @prosopo/api-route@2.6.25
  - @prosopo/types-env@2.7.35
  - @prosopo/database@3.4.2
  - @prosopo/datasets@3.0.31
  - @prosopo/keyring@2.8.24
  - @prosopo/common@3.1.17
  - @prosopo/locale@3.1.17
  - @prosopo/types@3.5.0
  - @prosopo/util@3.1.2
  - @prosopo/api@3.1.21
  - @prosopo/env@3.2.10
  - @prosopo/config@3.1.17

## 3.11.1
### Patch Changes

- 7e5613a: Always store image rounds count
- 11303d9: feat/pluggable-redis
- b6794f8: Timestamp decay fn
- 11303d9: Release 3.4.0
- 18cb28b: Release 3.4.1
- 11303d9: feat/pluggable-redis
- Updated dependencies [11303d9]
- Updated dependencies [b6794f8]
- Updated dependencies [11303d9]
- Updated dependencies [bac2d91]
- Updated dependencies [18cb28b]
- Updated dependencies [11303d9]
  - @prosopo/user-access-policy@3.5.15
  - @prosopo/database@3.4.1
  - @prosopo/types-database@3.3.1
  - @prosopo/api-express-router@3.0.21
  - @prosopo/load-balancer@2.7.9
  - @prosopo/util-crypto@13.5.18
  - @prosopo/api-route@2.6.24
  - @prosopo/types-env@2.7.34
  - @prosopo/datasets@3.0.30
  - @prosopo/keyring@2.8.23
  - @prosopo/common@3.1.16
  - @prosopo/locale@3.1.16
  - @prosopo/types@3.4.1
  - @prosopo/util@3.1.1
  - @prosopo/api@3.1.20
  - @prosopo/env@3.2.9
  - @prosopo/config@3.1.16

## 3.11.0
### Minor Changes

- 6768f14: Update salt

### Patch Changes

- f3f7aec: Release 3.4.0
- Updated dependencies [f3f7aec]
- Updated dependencies [6768f14]
  - @prosopo/api-express-router@3.0.20
  - @prosopo/user-access-policy@3.5.14
  - @prosopo/types-database@3.3.0
  - @prosopo/load-balancer@2.7.8
  - @prosopo/util-crypto@13.5.17
  - @prosopo/api-route@2.6.23
  - @prosopo/types-env@2.7.33
  - @prosopo/database@3.4.0
  - @prosopo/datasets@3.0.29
  - @prosopo/keyring@2.8.22
  - @prosopo/common@3.1.15
  - @prosopo/locale@3.1.15
  - @prosopo/types@3.4.0
  - @prosopo/util@3.1.0
  - @prosopo/api@3.1.19
  - @prosopo/env@3.2.8
  - @prosopo/config@3.1.15

## 3.10.0
### Minor Changes

- 97edf3f: Adding dom manip checks

### Patch Changes

- Release 3.3.1
- 0824221: Release 3.2.4
- Updated dependencies [97edf3f]
- Updated dependencies
- Updated dependencies [0824221]
  - @prosopo/types@3.3.0
  - @prosopo/api-express-router@3.0.19
  - @prosopo/user-access-policy@3.5.13
  - @prosopo/types-database@3.2.2
  - @prosopo/load-balancer@2.7.7
  - @prosopo/util-crypto@13.5.16
  - @prosopo/api-route@2.6.22
  - @prosopo/types-env@2.7.32
  - @prosopo/database@3.3.2
  - @prosopo/datasets@3.0.28
  - @prosopo/keyring@2.8.21
  - @prosopo/common@3.1.14
  - @prosopo/locale@3.1.14
  - @prosopo/util@3.0.17
  - @prosopo/api@3.1.18
  - @prosopo/env@3.2.7
  - @prosopo/config@3.1.14

## 3.9.1
### Patch Changes

- 5137f01: Update pow record at verify
- bebb855: ip parsing
- 509be28: Fix IP conditions logic
- 509be28: Fix require all conditions logic
- 008d112: Release 3.3.0
- Updated dependencies [5137f01]
- Updated dependencies [0555cd8]
- Updated dependencies [509be28]
- Updated dependencies [008d112]
  - @prosopo/types-database@3.2.1
  - @prosopo/database@3.3.1
  - @prosopo/types@3.2.1
  - @prosopo/api-express-router@3.0.18
  - @prosopo/user-access-policy@3.5.12
  - @prosopo/load-balancer@2.7.6
  - @prosopo/util-crypto@13.5.15
  - @prosopo/api-route@2.6.21
  - @prosopo/types-env@2.7.31
  - @prosopo/datasets@3.0.27
  - @prosopo/keyring@2.8.20
  - @prosopo/common@3.1.13
  - @prosopo/locale@3.1.13
  - @prosopo/util@3.0.16
  - @prosopo/api@3.1.17
  - @prosopo/env@3.2.6
  - @prosopo/config@3.1.13

## 3.9.0
### Minor Changes

- cf48565: Store additional details. Remove duplicate indexes.
- 260de39: Fix indexes so that stuff properly expires

### Patch Changes

- 0824221: Release 3.2.4
- Updated dependencies [cf48565]
- Updated dependencies [d644c04]
- Updated dependencies [0824221]
- Updated dependencies [260de39]
  - @prosopo/types-database@3.2.0
  - @prosopo/database@3.3.0
  - @prosopo/types@3.2.0
  - @prosopo/api-express-router@3.0.17
  - @prosopo/user-access-policy@3.5.11
  - @prosopo/load-balancer@2.7.5
  - @prosopo/util-crypto@13.5.14
  - @prosopo/api-route@2.6.20
  - @prosopo/types-env@2.7.30
  - @prosopo/datasets@3.0.26
  - @prosopo/keyring@2.8.19
  - @prosopo/common@3.1.12
  - @prosopo/locale@3.1.12
  - @prosopo/util@3.0.15
  - @prosopo/api@3.1.16
  - @prosopo/env@3.2.5
  - @prosopo/config@3.1.12

## 3.8.4
### Patch Changes

- 0d1a33e: Adding ipcomparison service with user features
- 0d1a33e: Adding ip comparison service
- 1a23649: Release 3.2.3
- Updated dependencies [0d1a33e]
- Updated dependencies [0d1a33e]
- Updated dependencies [1a23649]
  - @prosopo/types-database@3.1.5
  - @prosopo/locale@3.1.11
  - @prosopo/types@3.1.4
  - @prosopo/api-express-router@3.0.16
  - @prosopo/user-access-policy@3.5.10
  - @prosopo/load-balancer@2.7.4
  - @prosopo/util-crypto@13.5.13
  - @prosopo/api-route@2.6.19
  - @prosopo/types-env@2.7.29
  - @prosopo/database@3.2.4
  - @prosopo/datasets@3.0.25
  - @prosopo/keyring@2.8.18
  - @prosopo/common@3.1.11
  - @prosopo/util@3.0.14
  - @prosopo/api@3.1.15
  - @prosopo/env@3.2.4
  - @prosopo/config@3.1.11

## 3.8.3
### Patch Changes

- 36b23e0: Fix entropy. Fix api call. Persist ja4 through logs.
- 657a827: Release 3.2.2
- 4aac849: Do not error when IPs don't match
- Updated dependencies [36b23e0]
- Updated dependencies [a8a9251]
- Updated dependencies [657a827]
  - @prosopo/api@3.1.14
  - @prosopo/types-database@3.1.4
  - @prosopo/api-express-router@3.0.15
  - @prosopo/user-access-policy@3.5.9
  - @prosopo/load-balancer@2.7.3
  - @prosopo/util-crypto@13.5.12
  - @prosopo/api-route@2.6.18
  - @prosopo/types-env@2.7.28
  - @prosopo/database@3.2.3
  - @prosopo/datasets@3.0.24
  - @prosopo/keyring@2.8.17
  - @prosopo/common@3.1.10
  - @prosopo/locale@3.1.10
  - @prosopo/types@3.1.3
  - @prosopo/util@3.0.13
  - @prosopo/env@3.2.3
  - @prosopo/config@3.1.10

## 3.8.2
### Patch Changes

- 4440947: fix type-only tsc compilation
- 7bdaca6: Release 3.2.1
- 1249ce0: Be more lenient with random provider selection
- Updated dependencies [4440947]
- Updated dependencies [7bdaca6]
- Updated dependencies [809b984]
- Updated dependencies [1249ce0]
- Updated dependencies [809b984]
  - @prosopo/api-express-router@3.0.14
  - @prosopo/user-access-policy@3.5.8
  - @prosopo/types-database@3.1.3
  - @prosopo/load-balancer@2.7.2
  - @prosopo/util-crypto@13.5.11
  - @prosopo/api-route@2.6.17
  - @prosopo/types-env@2.7.27
  - @prosopo/database@3.2.2
  - @prosopo/datasets@3.0.23
  - @prosopo/keyring@2.8.16
  - @prosopo/common@3.1.9
  - @prosopo/locale@3.1.9
  - @prosopo/types@3.1.2
  - @prosopo/util@3.0.12
  - @prosopo/api@3.1.13
  - @prosopo/env@3.2.2
  - @prosopo/config@3.1.9

## 3.8.1
### Patch Changes

- 1f980c4: Fix types mismatch in decryption
- 6fe8570: Release 3.2.0
- Updated dependencies [1f980c4]
- Updated dependencies [6fe8570]
  - @prosopo/load-balancer@2.7.1
  - @prosopo/types@3.1.1
  - @prosopo/api-express-router@3.0.13
  - @prosopo/user-access-policy@3.5.7
  - @prosopo/types-database@3.1.2
  - @prosopo/util-crypto@13.5.10
  - @prosopo/api-route@2.6.16
  - @prosopo/types-env@2.7.26
  - @prosopo/database@3.2.1
  - @prosopo/datasets@3.0.22
  - @prosopo/keyring@2.8.15
  - @prosopo/common@3.1.8
  - @prosopo/locale@3.1.8
  - @prosopo/util@3.0.11
  - @prosopo/api@3.1.12
  - @prosopo/env@3.2.1
  - @prosopo/config@3.1.8

## 3.8.0
### Minor Changes

- 8bdc7f0: Using detector to select provider

### Patch Changes

- f304be9: Release 3.1.13
- Updated dependencies [f304be9]
- Updated dependencies [8bdc7f0]
  - @prosopo/api-express-router@3.0.12
  - @prosopo/user-access-policy@3.5.6
  - @prosopo/types-database@3.1.1
  - @prosopo/load-balancer@2.7.0
  - @prosopo/util-crypto@13.5.9
  - @prosopo/api-route@2.6.15
  - @prosopo/types-env@2.7.25
  - @prosopo/database@3.2.0
  - @prosopo/datasets@3.0.21
  - @prosopo/keyring@2.8.14
  - @prosopo/common@3.1.7
  - @prosopo/locale@3.1.7
  - @prosopo/types@3.1.0
  - @prosopo/util@3.0.10
  - @prosopo/api@3.1.11
  - @prosopo/env@3.2.0
  - @prosopo/config@3.1.7

## 3.7.0
### Minor Changes

- 9b92339: fix/ipv6-in-captcha-flow

### Patch Changes

- a07db04: Release 3.1.12
- ebb0168: Allowing for simple pattern matching with domains
- Updated dependencies [9b92339]
- Updated dependencies [9eed772]
- Updated dependencies [a07db04]
- Updated dependencies [ebb0168]
  - @prosopo/types-database@3.1.0
  - @prosopo/database@3.1.0
  - @prosopo/datasets@3.0.20
  - @prosopo/config@3.1.6
  - @prosopo/api-express-router@3.0.11
  - @prosopo/user-access-policy@3.5.5
  - @prosopo/types-env@2.7.24
  - @prosopo/api@3.1.10
  - @prosopo/env@3.1.11
  - @prosopo/util@3.0.9
  - @prosopo/api-route@2.6.14
  - @prosopo/common@3.1.6
  - @prosopo/keyring@2.8.13
  - @prosopo/load-balancer@2.6.21
  - @prosopo/locale@3.1.6
  - @prosopo/types@3.0.10
  - @prosopo/util-crypto@13.5.8

## 3.6.2
### Patch Changes

- Updated dependencies [e64160c]
- Updated dependencies [553025d]
  - @prosopo/database@3.0.19
  - @prosopo/user-access-policy@3.5.4
  - @prosopo/env@3.1.10
  - @prosopo/api@3.1.9
  - @prosopo/types-database@3.0.19
  - @prosopo/api-express-router@3.0.10
  - @prosopo/datasets@3.0.19
  - @prosopo/types-env@2.7.23

## 3.6.1
### Patch Changes

- d8e855c: Adding checks for IP consistency throughout the verification process
- 6960643: lint detect missing and unneccessary imports
- Updated dependencies [d8e855c]
- Updated dependencies [6960643]
  - @prosopo/types-database@3.0.18
  - @prosopo/locale@3.1.5
  - @prosopo/api-express-router@3.0.9
  - @prosopo/user-access-policy@3.5.3
  - @prosopo/load-balancer@2.6.20
  - @prosopo/util-crypto@13.5.7
  - @prosopo/api-route@2.6.13
  - @prosopo/types-env@2.7.22
  - @prosopo/database@3.0.18
  - @prosopo/datasets@3.0.18
  - @prosopo/keyring@2.8.12
  - @prosopo/common@3.1.5
  - @prosopo/types@3.0.9
  - @prosopo/util@3.0.8
  - @prosopo/api@3.1.8
  - @prosopo/env@3.1.9

## 3.6.0
### Minor Changes

- dc5ce11: Use out of the box JA4 impl

### Patch Changes

- 6b98f67: Fix recency checker
- Updated dependencies [30e7d4d]
  - @prosopo/datasets@3.0.17
  - @prosopo/config@3.1.5
  - @prosopo/api-express-router@3.0.8
  - @prosopo/api-route@2.6.12
  - @prosopo/common@3.1.4
  - @prosopo/database@3.0.17
  - @prosopo/env@3.1.8
  - @prosopo/keyring@2.8.11
  - @prosopo/load-balancer@2.6.19
  - @prosopo/types@3.0.8
  - @prosopo/types-database@3.0.17
  - @prosopo/types-env@2.7.21
  - @prosopo/user-access-policy@3.5.2
  - @prosopo/util@3.0.7
  - @prosopo/util-crypto@13.5.6

## 3.5.0
### Minor Changes

- 3834a10: Proper session validation

### Patch Changes

- 0c865a7: Add missing var
- 1f3a02f: Release 3.1.8
- Updated dependencies [1f3a02f]
  - @prosopo/user-access-policy@3.5.1
  - @prosopo/types-database@3.0.16
  - @prosopo/types-env@2.7.20
  - @prosopo/database@3.0.16
  - @prosopo/datasets@3.0.16
  - @prosopo/env@3.1.7

## 3.4.0
### Minor Changes

- e0628d9: Make sure rules don't leak between IPs

### Patch Changes

- 8cc6551: x
- Updated dependencies [926df8a]
- Updated dependencies [e0628d9]
  - @prosopo/datasets@3.0.15
  - @prosopo/user-access-policy@3.5.0
  - @prosopo/database@3.0.15
  - @prosopo/types-database@3.0.15
  - @prosopo/env@3.1.6
  - @prosopo/types-env@2.7.19

## 3.3.1
### Patch Changes

- a49b538: Extra tests
- e090e2f: More tests
- Updated dependencies [44ffda2]
- Updated dependencies [a49b538]
- Updated dependencies [e090e2f]
  - @prosopo/config@3.1.4
  - @prosopo/user-access-policy@3.4.1
  - @prosopo/common@3.1.3
  - @prosopo/api-express-router@3.0.7
  - @prosopo/api-route@2.6.11
  - @prosopo/database@3.0.14
  - @prosopo/datasets@3.0.14
  - @prosopo/env@3.1.5
  - @prosopo/keyring@2.8.10
  - @prosopo/types@3.0.7
  - @prosopo/types-database@3.0.14
  - @prosopo/types-env@2.7.18
  - @prosopo/util@3.0.6
  - @prosopo/util-crypto@13.5.5

## 3.3.0
### Minor Changes

- df4e030: Revising UAP rule getters

### Patch Changes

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
  - @prosopo/types-database@3.0.13
  - @prosopo/api-route@2.6.10
  - @prosopo/types-env@2.7.17
  - @prosopo/database@3.0.13
  - @prosopo/common@3.1.2
  - @prosopo/types@3.0.6
  - @prosopo/env@3.1.4
  - @prosopo/config@3.1.3
  - @prosopo/user-access-policy@3.4.0
  - @prosopo/api-express-router@3.0.6
  - @prosopo/util-crypto@13.5.4
  - @prosopo/datasets@3.0.13
  - @prosopo/keyring@2.8.9
  - @prosopo/util@3.0.5

## 3.2.5
### Patch Changes

- eb71691: configure typecheck before bundle for vue packages
- eb71691: make typecheck script always recompile
- Updated dependencies [eb71691]
- Updated dependencies [eb71691]
  - @prosopo/api-express-router@3.0.5
  - @prosopo/user-access-policy@3.3.2
  - @prosopo/types-database@3.0.12
  - @prosopo/util-crypto@13.5.3
  - @prosopo/api-route@2.6.9
  - @prosopo/types-env@2.7.16
  - @prosopo/database@3.0.12
  - @prosopo/datasets@3.0.12
  - @prosopo/keyring@2.8.8
  - @prosopo/common@3.1.1
  - @prosopo/types@3.0.5
  - @prosopo/util@3.0.4
  - @prosopo/env@3.1.3
  - @prosopo/config@3.1.2

## 3.2.4
### Patch Changes

- Updated dependencies [625fef8]
  - @prosopo/types-database@3.0.11
  - @prosopo/database@3.0.11
  - @prosopo/datasets@3.0.11
  - @prosopo/env@3.1.2
  - @prosopo/types-env@2.7.15

## 3.2.3
### Patch Changes

- 58ab0ce: logging key fix

## 3.2.2
### Patch Changes

- 9e4e7ca: better key logging

## 3.2.1
### Patch Changes

- 2f0c830: Remove node-fetch
- 52dbf21: bumping deps
- 3573f0b: fix npm scripts bundle command
- 3573f0b: build using vite, typecheck using tsc
- efd8102: Add tests for unwrap error helper
- 63519d7: Tests
- f29fc7e: Refining API error handling. Adding more language strings
- 3573f0b: standardise all vite based npm scripts for bundling
- 2d0dd8a: Integration tests for UAPs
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
  - @prosopo/types-env@2.7.14
  - @prosopo/keyring@2.8.7
  - @prosopo/types@3.0.4
  - @prosopo/api-express-router@3.0.4
  - @prosopo/user-access-policy@3.3.1
  - @prosopo/types-database@3.0.10
  - @prosopo/api-route@2.6.8
  - @prosopo/database@3.0.10
  - @prosopo/datasets@3.0.10
  - @prosopo/common@3.1.0
  - @prosopo/env@3.1.1
  - @prosopo/config@3.1.1

## 3.2.0
### Minor Changes

- b7c3258: Add tests for UAPs

### Patch Changes

- Updated dependencies [b7c3258]
  - @prosopo/user-access-policy@3.3.0
  - @prosopo/env@3.1.0
  - @prosopo/database@3.0.9
  - @prosopo/types-database@3.0.9
  - @prosopo/datasets@3.0.9
  - @prosopo/types-env@2.7.13

## 3.1.3
### Patch Changes

- Updated dependencies [cdf7c29]
  - @prosopo/user-access-policy@3.2.1
  - @prosopo/database@3.0.8
  - @prosopo/types-database@3.0.8
  - @prosopo/env@3.0.8
  - @prosopo/datasets@3.0.8
  - @prosopo/types-env@2.7.12

## 3.1.2
### Patch Changes

- Updated dependencies [a7164ce]
  - @prosopo/user-access-policy@3.2.0
  - @prosopo/database@3.0.7
  - @prosopo/types-database@3.0.7
  - @prosopo/env@3.0.7
  - @prosopo/datasets@3.0.7
  - @prosopo/types-env@2.7.11

## 3.1.1
### Patch Changes

- b0d7207: Types for proper rotation
- Updated dependencies [b0d7207]
  - @prosopo/types-database@3.0.6
  - @prosopo/database@3.0.6
  - @prosopo/types@3.0.3
  - @prosopo/datasets@3.0.6
  - @prosopo/env@3.0.6
  - @prosopo/types-env@2.7.10
  - @prosopo/keyring@2.8.6
  - @prosopo/user-access-policy@3.1.5

## 3.1.0
### Minor Changes

- 9e18fca: Make resolver easier to use

## 3.0.6
### Patch Changes

- 9671152: uuid
- Updated dependencies [9671152]
  - @prosopo/api-express-router@3.0.3

## 3.0.5
### Patch Changes

- Updated dependencies [745cc89]
  - @prosopo/config@3.1.0
  - @prosopo/database@3.0.5
  - @prosopo/datasets@3.0.5
  - @prosopo/env@3.0.5
  - @prosopo/types-database@3.0.5
  - @prosopo/types-env@2.7.9
  - @prosopo/util@3.0.2
  - @prosopo/user-access-policy@3.1.4

## 3.0.4
### Patch Changes

- Updated dependencies [5619b4b]
  - @prosopo/config@3.0.1
  - @prosopo/database@3.0.4
  - @prosopo/datasets@3.0.4
  - @prosopo/env@3.0.4
  - @prosopo/types-database@3.0.4
  - @prosopo/types-env@2.7.8
  - @prosopo/util@3.0.1
  - @prosopo/user-access-policy@3.1.3

## 3.0.3
### Patch Changes

- Updated dependencies [f682f0c]
  - @prosopo/types-database@3.0.3
  - @prosopo/database@3.0.3
  - @prosopo/types@3.0.2
  - @prosopo/datasets@3.0.3
  - @prosopo/env@3.0.3
  - @prosopo/types-env@2.7.7
  - @prosopo/common@3.0.2
  - @prosopo/keyring@2.8.5
  - @prosopo/user-access-policy@3.1.2
  - @prosopo/api-express-router@3.0.2
  - @prosopo/api-route@2.6.7

## 3.0.2
### Patch Changes

  - @prosopo/common@3.0.1
  - @prosopo/types@3.0.1
  - @prosopo/api-express-router@3.0.1
  - @prosopo/api-route@2.6.6
  - @prosopo/database@3.0.2
  - @prosopo/datasets@3.0.2
  - @prosopo/env@3.0.2
  - @prosopo/keyring@2.8.4
  - @prosopo/types-database@3.0.2
  - @prosopo/types-env@2.7.6
  - @prosopo/user-access-policy@3.1.1

## 3.0.1
### Patch Changes

- Updated dependencies [913f2a6]
  - @prosopo/user-access-policy@3.1.0
  - @prosopo/types-database@3.0.1
  - @prosopo/database@3.0.1
  - @prosopo/datasets@3.0.1
  - @prosopo/env@3.0.1
  - @prosopo/types-env@2.7.5

## 3.0.0
### Major Changes

- 64b5bcd: Access Controls

### Patch Changes

- Updated dependencies [64b5bcd]
  - @prosopo/api-express-router@3.0.0
  - @prosopo/user-access-policy@3.0.0
  - @prosopo/types-database@3.0.0
  - @prosopo/database@3.0.0
  - @prosopo/datasets@3.0.0
  - @prosopo/common@3.0.0
  - @prosopo/types@3.0.0
  - @prosopo/util@3.0.0
  - @prosopo/env@3.0.0
  - @prosopo/config@3.0.0
  - @prosopo/types-env@2.7.4
  - @prosopo/api-route@2.6.5
  - @prosopo/keyring@2.8.3

## 2.14.0
### Minor Changes

- aee3efe: Add healthz endpoint

### Patch Changes

- Updated dependencies [aee3efe]
  - @prosopo/types@2.10.0
  - @prosopo/database@2.6.9
  - @prosopo/datasets@2.7.3
  - @prosopo/env@2.7.3
  - @prosopo/keyring@2.8.2
  - @prosopo/types-database@2.7.6
  - @prosopo/types-env@2.7.3
  - @prosopo/user-access-policy@2.6.8

## 2.13.0
### Minor Changes

- d5f2e95: Fix ip checking logic

## 2.12.1
### Patch Changes

- 86c22b8: structured logging
- Updated dependencies [86c22b8]
  - @prosopo/api-express-router@2.6.4
  - @prosopo/user-access-policy@2.6.7
  - @prosopo/types-database@2.7.5
  - @prosopo/util-crypto@13.5.1
  - @prosopo/api-route@2.6.4
  - @prosopo/types-env@2.7.2
  - @prosopo/database@2.6.8
  - @prosopo/datasets@2.7.2
  - @prosopo/keyring@2.8.1
  - @prosopo/common@2.7.2
  - @prosopo/types@2.9.1
  - @prosopo/env@2.7.2
  - @prosopo/config@2.6.1
  - @prosopo/util@2.6.1

## 2.12.0
### Minor Changes

- d6de900: ip pass through

## 2.11.0
### Minor Changes

- 30bb383: Making sure verify works and derived accounts

### Patch Changes

- Updated dependencies [30bb383]
  - @prosopo/util-crypto@13.5.0
  - @prosopo/keyring@2.8.0
  - @prosopo/types@2.9.0
  - @prosopo/common@2.7.1
  - @prosopo/datasets@2.7.1
  - @prosopo/database@2.6.7
  - @prosopo/env@2.7.1
  - @prosopo/types-database@2.7.4
  - @prosopo/types-env@2.7.1
  - @prosopo/user-access-policy@2.6.6
  - @prosopo/api-express-router@2.6.3
  - @prosopo/api-route@2.6.3

## 2.10.0
### Minor Changes

- 8f0644a: Taking required functions from polkadot/keyring and polkadot/util-crypto in-house and removing WASM dependencies. Adding @scure JS-based sr25519 function instead.

### Patch Changes

- Updated dependencies [8f0644a]
  - @prosopo/util-crypto@13.4.0
  - @prosopo/types-env@2.7.0
  - @prosopo/datasets@2.7.0
  - @prosopo/keyring@2.7.0
  - @prosopo/common@2.7.0
  - @prosopo/types@2.8.0
  - @prosopo/env@2.7.0
  - @prosopo/api-express-router@2.6.2
  - @prosopo/api-route@2.6.2
  - @prosopo/database@2.6.6
  - @prosopo/types-database@2.7.3
  - @prosopo/user-access-policy@2.6.5

## 2.9.8

### Patch Changes

- Updated dependencies [ea38a1c]
  - @prosopo/datasets@2.6.12

## 2.9.7

### Patch Changes

- Updated dependencies [b2ae723]
  - @prosopo/datasets@2.6.11

## 2.9.6

### Patch Changes

- Updated dependencies [d17c67f]
  - @prosopo/datasets@2.6.10

## 2.9.5

### Patch Changes

- Updated dependencies [0d194f2]
  - @prosopo/datasets@2.6.9

## 2.9.4

### Patch Changes

- Updated dependencies [04cc7ee]
  - @prosopo/common@2.6.1
  - @prosopo/api-express-router@2.6.1
  - @prosopo/api-route@2.6.1
  - @prosopo/database@2.6.5
  - @prosopo/datasets@2.6.8
  - @prosopo/env@2.6.5
  - @prosopo/keyring@2.6.4
  - @prosopo/types@2.7.1
  - @prosopo/types-database@2.7.2
  - @prosopo/types-env@2.6.5
  - @prosopo/user-access-policy@2.6.4

## 2.9.3

### Patch Changes

- Updated dependencies [bc892fa]
  - @prosopo/datasets@2.6.7

## 2.9.2

### Patch Changes

- Updated dependencies [84fc39f]
  - @prosopo/datasets@2.6.6

## 2.9.1

### Patch Changes

- 5656b0c: Adding cypress tests for invisible
- 5656b0c: Adding all client examples to bundle example
- Updated dependencies [5656b0c]
- Updated dependencies [5656b0c]
  - @prosopo/datasets@2.6.5

## 2.9.0

### Minor Changes

- 6e1aef6: Add IP check when verifying

### Patch Changes

- Updated dependencies [6e1aef6]
  - @prosopo/types@2.7.0
  - @prosopo/database@2.6.4
  - @prosopo/datasets@2.6.4
  - @prosopo/env@2.6.4
  - @prosopo/keyring@2.6.3
  - @prosopo/types-database@2.7.1
  - @prosopo/types-env@2.6.4
  - @prosopo/user-access-policy@2.6.3

## 2.8.0

### Minor Changes

- cf59998: Update DB schema

### Patch Changes

- Updated dependencies [cf59998]
  - @prosopo/types-database@2.7.0
  - @prosopo/database@2.6.3
  - @prosopo/datasets@2.6.3
  - @prosopo/env@2.6.3
  - @prosopo/types-env@2.6.3

## 2.7.1

### Patch Changes

- Updated dependencies [6ff193a]
  - @prosopo/datasets@2.6.2
  - @prosopo/types@2.6.2
  - @prosopo/database@2.6.2
  - @prosopo/env@2.6.2
  - @prosopo/keyring@2.6.2
  - @prosopo/types-database@2.6.2
  - @prosopo/types-env@2.6.2
  - @prosopo/user-access-policy@2.6.2

## 2.7.0

### Minor Changes

- 39a9826: Updated JA4 extension hash generator

### Patch Changes

- 52feffc: Adjustable difficulty img captcha
- Updated dependencies [52feffc]
  - @prosopo/types-database@2.6.1
  - @prosopo/database@2.6.1
  - @prosopo/datasets@2.6.1
  - @prosopo/types@2.6.1
  - @prosopo/env@2.6.1
  - @prosopo/types-env@2.6.1
  - @prosopo/keyring@2.6.1
  - @prosopo/user-access-policy@2.6.1

## 2.6.0

### Minor Changes

- a0bfc8a: bump all pkg versions since independent versioning applied

### Patch Changes

- Updated dependencies [a0bfc8a]
  - @prosopo/config@2.6.0
  - @prosopo/api-express-router@2.6.0
  - @prosopo/api-route@2.6.0
  - @prosopo/common@2.6.0
  - @prosopo/database@2.6.0
  - @prosopo/datasets@2.6.0
  - @prosopo/env@2.6.0
  - @prosopo/keyring@2.6.0
  - @prosopo/types@2.6.0
  - @prosopo/types-database@2.6.0
  - @prosopo/types-env@2.6.0
  - @prosopo/user-access-policy@2.6.0
  - @prosopo/util@2.6.0
