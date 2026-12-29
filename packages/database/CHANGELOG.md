# @prosopo/database

## 4.8.10
### Patch Changes

- Updated dependencies [7b8e109]
- Updated dependencies [355efd3]
- Updated dependencies [070a7ed]
  - @prosopo/types@5.42.5
  - @prosopo/types-database@5.26.8
  - @prosopo/util@3.8.3
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.26
  - @prosopo/logger@2.1.17
  - @prosopo/redis-client@1.0.54

## 4.8.9
### Patch Changes

- 8656ae9: A detector session handed out by the provider now only works from the network it was handed to (the same /24 for IPv4, the same /64 for IPv6). Used from anywhere else, the session's detector results are not read and the visitor gets an image challenge, as happens today when a session has expired. Sessions handed out by the previous release are still accepted while it rolls over.
  
  Every detector pool push now also changes which bundle each visitor is given. A push can carry the key for that mapping so every provider agrees; a provider given none makes its own.
- 3a23616: A provider can now serve image challenges from several datasets. `PROSOPO_IMAGE_DATASET_IDS` lists them, comma separated, and each challenge is drawn from one picked at random. A listed dataset this provider has not loaded is left out. With nothing listed, the provider serves its default dataset as before. A dataset named by the site key or the request still wins.
  
  A provider can also add ungraded rounds to an image challenge. `PROSOPO_IMAGE_UNSOLVED_COUNT` sets how many, and `PROSOPO_UNLABELLED_DATASET_ID` names the dataset of unsolved captchas they come from. They are added on top of the site's graded rounds. Only the graded rounds decide pass or fail, and the user's answers to every round are stored as before. Before this, a challenge with an unsolved round could not be submitted, because the provider looked for a solution to it. If no unsolved captchas are available, the challenge is now served with its graded rounds only, instead of failing.
  
  `provider_set_data_set` now loads a dataset whose captchas are all unsolved, so the unlabelled dataset can be loaded like any other. A dataset with some solved captchas still needs as many as the provider is configured to serve.
- 37ff30a: Serve every image captcha under ids made for that one challenge.
  
  The captcha ids, content ids and image hashes a browser receives are now fresh random values each time, and the dataset id it receives is too. The provider keeps the link back to the real ids with the pending challenge and maps a submitted answer back before grading it. Answers are still stored under the real ids, so labelling and reporting are unchanged. An id that was not served in that challenge is refused and uses the challenge up.
  
  Sealed image URLs can also carry a small image-processing instruction (a slight crop, brightness and contrast change, and re-encode), picked from a fixed number of variants per image so the CDN still caches them. It is off by default; `PROSOPO_ASSET_SEAL_VARIANTS` turns it on once the matching edge script is deployed. URLs sealed in the old format keep opening.
- Updated dependencies [8656ae9]
- Updated dependencies [37ff30a]
  - @prosopo/types@5.42.4
  - @prosopo/types-database@5.26.7
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.25

## 4.8.8
### Patch Changes

- 51f4c10: Writing a PoW result now replaces the stored result instead of merging into it, so a solve stood back to approved after an escalation no longer keeps the escalation's reason. A result write without a user signature now leaves the stored signature in place.

## 4.8.7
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
  - @prosopo/types-database@5.26.6
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.24

## 4.8.6
### Patch Changes

- a6d46e1: Give the method that records refused verifies its own error code (DBSE-53), and put back DBSE-32 on the session update method it was taken from.
- 0d40796: Store which site redeemed an authenticated session (`serverCheckedSiteKey`), and any other sites that tried and were refused (`rejectedVerifySiteKeys`), so a redemption can be traced back to the site that made it.
- Updated dependencies [0d40796]
  - @prosopo/types@5.42.2
  - @prosopo/types-database@5.26.5
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.23

## 4.8.5
### Patch Changes

- Updated dependencies [de615ad]
- Updated dependencies [4d89269]
  - @prosopo/types@5.42.1
  - @prosopo/common@3.3.2
  - @prosopo/types-database@5.26.4
  - @prosopo/user-access-policy@3.17.22

## 4.8.4
### Patch Changes

- Updated dependencies [abda5b1]
  - @prosopo/types@5.42.0
  - @prosopo/common@3.3.2
  - @prosopo/types-database@5.26.3
  - @prosopo/user-access-policy@3.17.21

## 4.8.3
### Patch Changes

- Updated dependencies [81c3d08]
  - @prosopo/types@5.41.0
  - @prosopo/common@3.3.2
  - @prosopo/types-database@5.26.2
  - @prosopo/user-access-policy@3.17.20

## 4.8.2
### Patch Changes

- Updated dependencies [7737f83]
  - @prosopo/types@5.40.0
  - @prosopo/common@3.3.2
  - @prosopo/types-database@5.26.1
  - @prosopo/user-access-policy@3.17.19

## 4.8.1
### Patch Changes

- 262ec41: Central session records no longer store the session token, and the central session schema no longer declares a token index.
- a7b2c42: The spam email domain sync can now run against any store with a small read/write interface (`syncSpamEmailDomains` and `SpamEmailDomainSyncStore`), and the Mongo read and write it uses are exported (`readSpamEmailDomains`, `writeSpamEmailDomainChanges`), as are the default allowlist URLs (`SPAM_EMAIL_DOMAINS_DEFAULT_ALLOWLIST_URLS`).
- 9aca715: Store a solve's input batch beside its behavioural data.
  
  The behaviour decoder can now return the solve's input as one batch (`InputBatch`: pointer, touch and scroll paths, and discrete events). When it does, the provider stores it as `input` on the PoW, image and interactive captcha records, next to `behavioralDataPacked`, and passes it to the decision machines and post-solve routing. A decoder result without one, or with something that is not a batch, is stored as before.
- Updated dependencies [262ec41]
- Updated dependencies [a7b2c42]
- Updated dependencies [f5d1c3d]
- Updated dependencies [9aca715]
  - @prosopo/types-database@5.26.0
  - @prosopo/types@5.39.0
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.18

## 4.8.0
### Minor Changes

- cd7675f: Decision machines can call WebAssembly modules uploaded through the admin API.

### Patch Changes

- Updated dependencies [cd7675f]
- Updated dependencies [dab9014]
- Updated dependencies [0d590bc]
- Updated dependencies [555198b]
- Updated dependencies [7c8754d]
  - @prosopo/types@5.38.0
  - @prosopo/types-database@5.25.0
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.17

## 4.7.3
### Patch Changes

- Updated dependencies [26150e5]
- Updated dependencies [256d73d]
- Updated dependencies [4e10911]
- Updated dependencies [d313dc4]
  - @prosopo/types@5.37.0
  - @prosopo/util@3.8.2
  - @prosopo/types-database@5.24.0
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.16
  - @prosopo/logger@2.1.16
  - @prosopo/redis-client@1.0.53

## 4.7.2
### Patch Changes

- Updated dependencies [fbf5921]
- Updated dependencies [4f0039f]
- Updated dependencies [663539c]
  - @prosopo/types@5.36.0
  - @prosopo/util@3.8.1
  - @prosopo/types-database@5.23.1
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.15
  - @prosopo/logger@2.1.15
  - @prosopo/redis-client@1.0.52

## 4.7.1
### Patch Changes

- def6204: Provider scheduled jobs (commitment storage, client list, spam email domains) now take a lease in the node's Mongo before running. Only one container on a node runs each job at a time, a crashed run frees the job after two minutes, and a long run keeps its lease. Replaces `checkIfTaskIsRunning`, which let two containers start the same job together.
- Updated dependencies [1e3f6c3]
- Updated dependencies [def6204]
- Updated dependencies [91be3de]
- Updated dependencies [acdbc58]
- Updated dependencies [db707a9]
  - @prosopo/types@5.35.0
  - @prosopo/types-database@5.23.0
  - @prosopo/util@3.8.0
  - @prosopo/user-access-policy@3.17.14
  - @prosopo/common@3.3.2
  - @prosopo/logger@2.1.14
  - @prosopo/redis-client@1.0.51

## 4.7.0
### Minor Changes

- 793fe2a: The spam email domain sync now records which lists carry each domain. A domain no list has carried for 14 days (`SPAM_EMAIL_DOMAINS_EXPIRY_DAYS`) is removed, and domains on the allowlists (`SPAM_EMAIL_DOMAINS_ALLOWLIST_URLS`, plus rows marked `allow`) are never flagged. If a list shrinks by more than half, nothing expires that run. Hand-added domains are left alone. Two new CLI options: `update_spam_email_domains --dryRun` and `spam_email_domain_set --domain <d> --kind block|allow`.

### Patch Changes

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
  - @prosopo/util@3.7.2
  - @prosopo/common@3.3.2
  - @prosopo/logger@2.1.13
  - @prosopo/redis-client@1.0.50

## 4.6.20
### Patch Changes

- Updated dependencies [8ae0d52]
- Updated dependencies [2259e3a]
- Updated dependencies [32fe779]
- Updated dependencies [2d029db]
  - @prosopo/types@5.33.0
  - @prosopo/types-database@5.21.0
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.12

## 4.6.19
### Patch Changes

- Updated dependencies [820cfb4]
  - @prosopo/types@5.32.7
  - @prosopo/common@3.3.2
  - @prosopo/types-database@5.20.9
  - @prosopo/user-access-policy@3.17.11

## 4.6.18
### Patch Changes

- Updated dependencies [869afe9]
  - @prosopo/types@5.32.6
  - @prosopo/common@3.3.2
  - @prosopo/types-database@5.20.8
  - @prosopo/user-access-policy@3.17.10

## 4.6.17
### Patch Changes

- 4cea38c: The per-email submission limit now counts only approved verifications. Refused attempts, including ones refused by the limit itself, no longer use up an address's allowance, so a person who retries after a failure is not locked out permanently.

## 4.6.16
### Patch Changes

- Updated dependencies [39f7f5d]
- Updated dependencies [72a65e0]
  - @prosopo/types@5.32.5
  - @prosopo/types-database@5.20.7
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.9

## 4.6.15
### Patch Changes

- Updated dependencies [84cc501]
- Updated dependencies [73f2e14]
  - @prosopo/types@5.32.4
  - @prosopo/types-database@5.20.6
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.8

## 4.6.14
### Patch Changes

- Updated dependencies [2fa0548]
- Updated dependencies [1a51d8b]
  - @prosopo/types@5.32.3
  - @prosopo/types-database@5.20.5
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.7

## 4.6.13
### Patch Changes

- Updated dependencies [da603f4]
  - @prosopo/types@5.32.2
  - @prosopo/types-database@5.20.4
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.6

## 4.6.12
### Patch Changes

- Updated dependencies [a06ca60]
  - @prosopo/types@5.32.1
  - @prosopo/types-database@5.20.3
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.5

## 4.6.11
### Patch Changes

- Updated dependencies [55da81f]
  - @prosopo/types@5.32.0
  - @prosopo/types-database@5.20.2
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.4

## 4.6.10
### Patch Changes

- adabe50: Store detector data sent with a solution submission and merge it into the session's detector bag on read.
- Updated dependencies [1f29d99]
- Updated dependencies [adabe50]
  - @prosopo/types@5.31.0
  - @prosopo/types-database@5.20.1
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.3

## 4.6.9
### Patch Changes

- Updated dependencies [a7a60f4]
- Updated dependencies [b877bd4]
  - @prosopo/types@5.30.0
  - @prosopo/types-database@5.20.0
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.2

## 4.6.8
### Patch Changes

- Updated dependencies [93620d4]
  - @prosopo/types@5.29.1
  - @prosopo/types-database@5.19.1
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.17.1

## 4.6.7
### Patch Changes

- f9540f2: The scheduled client sync no longer brings back site keys from disabled accounts or deleted sites. It used to copy any recently edited site to the provider, so disabling an account or deleting a site shortly after an edit was undone on the next run. The sync now skips those sites and removes their keys from the provider on every run, so a disabled account stays off even if the direct removal call failed. Removing keys that are not stored no longer empties the client record cache.
- 45ddb28: The client sync now picks up a site that has no `updatedAt` even when the other sites on its account are older than the sync cutoff. Before, the account query only matched an unstamped site when no site on the account had an `updatedAt` at all, so that site's settings stopped reaching providers once its siblings had been synced.
- 39eeef9: Redis cache warnings now include the session, hash or detector session they are about. The ids were passed as top-level fields, which the logger drops, so a failing cache entry could not be traced. They now go under `data`.
  
  `getRedisConnection` now says "Redis connection undefined" when the general Redis connection is missing, instead of naming the access-rules connection.
- 32075aa: `saveCaptchas`, the `getUnstored*` paging methods, `disapproveDappUserCommitment` and `getDecisionMachineArtifact` now take a single object argument instead of several optional positional ones.
- 8e1ce57: The database methods that store and update captcha records (PoW, puzzle, audio, icon order, pending image commitments) now take one named-field object instead of long positional parameter lists. Stored data is unchanged.
- a676f91: Importing `@prosopo/database` no longer prints `[Function: makeDirectory]` to the console at start-up, and the unused `make-dir` dependency is gone.
  
  Two provider database methods that nothing called are removed. `updateCaptcha` overwrote the first captcha it found in the dataset rather than the one passed to it. `flagProcessedDappUserCommitments` set a field the commitment schema does not have, so it never changed anything.
- eb5b4ae: Image captcha requests that point at a record that is not there now get a clean "not verified" instead of a 500 error:
  
  - A server verify naming a commitment id that does not exist answers `verified: false` with `API.USER_NOT_VERIFIED_NO_SOLUTION`.
  - Submitting a solution to an image request that was already answered (a double click or a network retry), or that never existed, answers `verified: false`.
  
  `getPendingImageCommitment` now returns `undefined` when no pending request matches, instead of throwing.
- 898f642: Image captcha verification now reads the TLS fingerprint (`ja4`) of the stored solution. It was left out of the fields fetched for the verify step, so access rules scoped to a TLS fingerprint and set to apply at verification never matched image captcha solves, though they did for the other captcha types. Image solves that match such a rule now fail verification.
- 2e606df: Puzzle records now store where the piece was dropped (`finalX`, `finalY`) and its distance from the target, so a rejected solve shows how far off it was.
- c8f0b16: A puzzle challenge now takes its one submission with an atomic database update, as audio and icon-order challenges already do, so two answers sent at the same time cannot both be graded.
- Updated dependencies [051d218]
- Updated dependencies [391182a]
- Updated dependencies [0b6e928]
- Updated dependencies [f9540f2]
- Updated dependencies [88aa878]
- Updated dependencies [32075aa]
- Updated dependencies [8e1ce57]
- Updated dependencies [a676f91]
- Updated dependencies [768c8f8]
- Updated dependencies [89c3078]
- Updated dependencies [eb5b4ae]
- Updated dependencies [96e1295]
- Updated dependencies [206235c]
- Updated dependencies [5345619]
- Updated dependencies [2e606df]
- Updated dependencies [f7e7ea0]
- Updated dependencies [c8f0b16]
- Updated dependencies [8c68a26]
- Updated dependencies [c677fb6]
  - @prosopo/user-access-policy@3.17.0
  - @prosopo/types-database@5.19.0
  - @prosopo/types@5.29.0
  - @prosopo/logger@2.1.12
  - @prosopo/util@3.7.1
  - @prosopo/common@3.3.2
  - @prosopo/redis-client@1.0.49

## 4.6.6
### Patch Changes

- 7a4767d: Stop puzzle, icon-order and audio records in the central DB getting stuck at Pending after they were graded. A provider streams the record to the central DB after every write without waiting for the last one to land. If a copy taken before the result was written landed last, it replaced the graded copy. About 2.7% of icon-order submissions on 5–9 Nov ended up like this. The provider's own record and the session were always right, so users and siteverify were not affected. Only the portal and reports read the stale copy.
  
  - The central write now only applies a copy that is at least as new as the stored one.
  - The provider now reads `lastUpdatedTimestamp` back when it streams an update and bumps it on every update. Updates now clear `pendingStage` once they land. Before, every interactive record kept it.
  - The batch sweep now also resends interactive records that are still pending, as it already does for image, PoW and sessions. It only looks at records from the last 48 hours, so it doesn't resend the backlog older releases left flagged.
- Updated dependencies [7a4767d]
- Updated dependencies [624db1a]
  - @prosopo/types-database@5.18.4
  - @prosopo/types@5.28.2
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.16.2

## 4.6.5
### Patch Changes

- Updated dependencies [b2e3f27]
  - @prosopo/types@5.28.1
  - @prosopo/common@3.3.2
  - @prosopo/types-database@5.18.3
  - @prosopo/user-access-policy@3.16.1

## 4.6.4
### Patch Changes

- Updated dependencies [2732f63]
- Updated dependencies [fc89f02]
  - @prosopo/util@3.7.0
  - @prosopo/user-access-policy@3.16.0
  - @prosopo/types@5.28.0
  - @prosopo/logger@2.1.11
  - @prosopo/types-database@5.18.2
  - @prosopo/common@3.3.2
  - @prosopo/redis-client@1.0.48

## 4.6.3
### Patch Changes

- e1cb7f4: Icon order challenges can now be redrawn exactly, the way puzzle challenges already can.
  
  - The provider saves what it needs to redraw each icon order challenge on its record: the render seed, the frame geometry and the render settings (`render`).
  - `@prosopo/icon-order-assets/browser` is a new entry that rebuilds a challenge from those inputs without `sharp`, so the portal can show the image a visitor was served. It returns the frame and the target strip as SVG plus the grain to lay over the frame. Rasterised the same way, the frame matches the served one byte for byte.
  - `@prosopo/puzzle-assets/browser` also exports `hslToRgb` and the `Prng` type, which the new entry uses.
  
  The seed regenerates the answer too, so like the puzzle seeds it is never sent to a client.
- Updated dependencies [e1cb7f4]
- Updated dependencies [7caad4c]
- Updated dependencies [6b96e77]
- Updated dependencies [a191c21]
  - @prosopo/types@5.27.0
  - @prosopo/types-database@5.18.1
  - @prosopo/util@3.6.1
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.15.19
  - @prosopo/logger@2.1.10
  - @prosopo/redis-client@1.0.47

## 4.6.2
### Patch Changes

- a85559d: Records copied to the central captcha store no longer carry the provider's `storedAtTimestamp`. The central store's `storedAtTimestamp` TTL index is now one year; provider stores keep four weeks.
- Updated dependencies [a85559d]
- Updated dependencies [d9520ea]
- Updated dependencies [1ba238e]
  - @prosopo/types-database@5.18.0
  - @prosopo/types@5.26.0
  - @prosopo/util@3.6.0
  - @prosopo/user-access-policy@3.15.18
  - @prosopo/common@3.3.2
  - @prosopo/logger@2.1.9
  - @prosopo/redis-client@1.0.46

## 4.6.1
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
  - @prosopo/types-database@5.17.0
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.15.17

## 4.6.0
### Minor Changes

- c12d199: Add `reconcileIndexes`, which brings a collection's indexes in line with its schema. Mongoose's own `ensureIndexes`/autoIndex cannot change an existing index: when a declared index's key or options change (for example `pendingStage_partial` gaining `_id`, or a field becoming unique) it logs an error and leaves the old index in place, so the new one never appears. `reconcileIndexes` drops and rebuilds only those clashing indexes, puts the old one back if the rebuild fails (for example a new unique index meeting duplicates), can drop named obsolete indexes, can keep extra indexes declared outside the schema, and has a dry-run mode.
  
  The provider's `ensureIndexes` now uses it on its own database (dropping indexes the schema no longer declares). The central captcha database uses it too, but keeps indexes it does not know about, since other services add their own there.

### Patch Changes

- f31105a: Mongo connection URLs in logs now hide the username and password properly. The old redaction replaced the first `word:word` it found, so a password containing a `-` (which every password `generateSelfHostedEnv.ts` creates can) was logged in full or in part, with the host and port hidden instead. URLs without credentials no longer lose their host and port either.
- Updated dependencies [91ef450]
- Updated dependencies [7c58be4]
- Updated dependencies [cdea91f]
- Updated dependencies [f679760]
- Updated dependencies [cf9a1bb]
- Updated dependencies [cdea91f]
- Updated dependencies [ec4ed10]
  - @prosopo/types@5.24.0
  - @prosopo/logger@2.1.8
  - @prosopo/user-access-policy@3.15.16
  - @prosopo/types-database@5.16.2
  - @prosopo/util@3.5.0
  - @prosopo/common@3.3.2
  - @prosopo/redis-client@1.0.45

## 4.5.1
### Patch Changes

- Updated dependencies [bea67d6]
  - @prosopo/types@5.23.1
  - @prosopo/types-database@5.16.1
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.15.15

## 4.5.0
### Minor Changes

- ae0fc8d: The frictionless response carries a second observation URL, `dns_asset_url`, on the same per-session host as `dns_url`. The widget loads it as an image after sending the existing `dns_url` request.
  
  The DNS sidecar reports the hit like any other. The provider recognises the asset URL's path and records `dnsEvent.assetSeen: true` on the session, leaving the main beacon's `peerIp` and `pathValid` untouched. The sidecar needs no change.
  
  The two beacon requests now go through one function in the widget, instead of the same `fetch` being copied in two places.

### Patch Changes

- Updated dependencies [ae0fc8d]
- Updated dependencies [77fdb57]
  - @prosopo/types@5.23.0
  - @prosopo/types-database@5.16.0
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.15.14

## 4.4.4
### Patch Changes

- 11a38cc: Copy each puzzle's render inputs (piece size, board size, decoy settings and the two seeds) to the central database, so the portal can redraw the exact puzzle a user was served.
  
  The inputs are added to the local record after it has first been sent to central. The follow-up update re-read the record with a fixed list of fields that left them out, so no central puzzle record ever had them. The update stream now asks for them as well. Every other read is unchanged, so verify still never touches them.
  
  The seeds rebuild the clean background and give away the answer. The portal's audit API strips them for everyone except superadmins, and only returns them once a puzzle can no longer be solved (prosopo/captcha-private#5719). That change has to be deployed before this one.
- Updated dependencies [e6b2206]
- Updated dependencies [8bf0957]
  - @prosopo/user-access-policy@3.15.13
  - @prosopo/types@5.22.0
  - @prosopo/types-database@5.15.0
  - @prosopo/common@3.3.2

## 4.4.3
### Patch Changes

- Updated dependencies [b18a733]
- Updated dependencies [fb7e3ec]
- Updated dependencies [25a151e]
  - @prosopo/types@5.21.0
  - @prosopo/types-database@5.14.0
  - @prosopo/common@3.3.2
  - @prosopo/user-access-policy@3.15.12

## 4.4.2
### Patch Changes

- Updated dependencies [23ef59a]
- Updated dependencies [b52263f]
  - @prosopo/types@5.20.2
  - @prosopo/common@3.3.2
  - @prosopo/types-database@5.13.2
  - @prosopo/user-access-policy@3.15.11
  - @prosopo/logger@2.1.7
  - @prosopo/redis-client@1.0.44
  - @prosopo/util@3.4.0

## 4.4.1
### Patch Changes

- Updated dependencies [f019ec4]
  - @prosopo/types@5.20.1
  - @prosopo/common@3.3.2
  - @prosopo/types-database@5.13.1
  - @prosopo/user-access-policy@3.15.10

## 4.4.0
### Minor Changes

- 78107d9: Record the fingerprint summary, and with it the device bucket, for every captcha type rather than only PoW.
  
  The proof of fingerprint was only built by the PoW widget and only read when a PoW solution was submitted, so sessions served a puzzle or an image never had a bucket. About half of puzzle drags could only be given one by finding a PoW the same account had solved.
  
  The widget now sends the proof with the frictionless request, best-effort and capped at a second so it never delays the captcha. The provider verifies and summarises it once, stores the summary on the session, and the PoW, puzzle and image records copy it from there. Escalation sessions inherit it. A proof sent with a PoW solution still replaces the one from the frictionless request.
  
  The summary is only recorded at the frictionless step, not passed to the routing machine there, so existing `deviceBucket` counter rules keep firing where they did before.

### Patch Changes

- Updated dependencies [1966fc1]
- Updated dependencies [c69b636]
- Updated dependencies [78107d9]
- Updated dependencies [d6cc6fe]
- Updated dependencies [f13677e]
- Updated dependencies [77bd891]
- Updated dependencies [76b6edd]
  - @prosopo/common@3.3.2
  - @prosopo/logger@2.1.7
  - @prosopo/redis-client@1.0.44
  - @prosopo/types@5.20.0
  - @prosopo/types-database@5.13.0
  - @prosopo/user-access-policy@3.15.9
  - @prosopo/util@3.4.0

## 4.3.0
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
  - @prosopo/logger@2.1.6
  - @prosopo/redis-client@1.0.43
  - @prosopo/types-database@5.12.0
  - @prosopo/types@5.19.0
  - @prosopo/user-access-policy@3.15.8
  - @prosopo/util@3.3.17

## 4.2.10
### Patch Changes

- d02b3bc: The image challenge endpoint now answers 400 `INVALID_REQUEST` when the caller sends a `datasetId` that is not a stored dataset: an unknown hex id, a non-hex string or a byte array. Before, the id was only looked up once challenge generation had started, so a bad id came back as a 500. The response does not echo the id. If looking up the dataset fails for another reason, such as the database being unreachable, the endpoint still returns 500. Requests that leave `datasetId` out still use the provider's default dataset.
  
  `getDatasetDetails` now throws `RECORD_NOT_FOUND` rather than `DB_QUERY_FAILED` when no dataset matches, so a missing dataset can be told apart from a failed query.
- Updated dependencies [159766a]
  - @prosopo/types@5.18.0
  - @prosopo/types-database@5.11.2
  - @prosopo/common@3.3.0
  - @prosopo/user-access-policy@3.15.7

## 4.2.9
### Patch Changes

  - @prosopo/types@5.17.1
  - @prosopo/types-database@5.11.1
  - @prosopo/common@3.3.0
  - @prosopo/user-access-policy@3.15.6

## 4.2.8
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
- 860948c: Server-side verify (what siteverify calls) now does far less waiting. A PoW verify used to make about 19 database and ip-lookup calls one after another; it now makes about 6, and a rejected verify fewer. Changes:
  
  - The ip lookup that runs on every request is skipped on verify routes. Nothing on verify used it, and the caller there is the site's server, not the user.
  - The session record is read once instead of twice, and the client record once instead of twice.
  - DNS enrichment and the user's ip lookup run alongside the access-rule check instead of after it. The ip lookup is skipped once a check has already failed.
  - The verify answers without waiting for its two bookkeeping writes, unless 500 are already waiting, so a slow database cannot pile them up in memory. The single-use claim is still made before anything else, so a token still verifies only once.
  - Decision-machine artifacts are cached per process. They were cached per request, so every verify read them from Mongo. Saving or deleting a machine clears the cache.
  - Client records are cached for 30 seconds and the cache is cleared by every client-record write in the process.
  - Successful ip lookups are cached for 10 minutes, so an address is not looked up twice in one verify, or again at verify after the challenge looked it up.
- Updated dependencies [46b97b7]
- Updated dependencies [d2148c8]
- Updated dependencies [2bcf2fe]
  - @prosopo/common@3.3.0
  - @prosopo/logger@2.1.5
  - @prosopo/redis-client@1.0.42
  - @prosopo/types@5.17.0
  - @prosopo/types-database@5.11.0
  - @prosopo/user-access-policy@3.15.5
  - @prosopo/util@3.3.16

## 4.2.7
### Patch Changes

- Updated dependencies [3c5d196]
  - @prosopo/user-access-policy@3.15.4
  - @prosopo/common@3.2.3
  - @prosopo/types@5.16.3
  - @prosopo/types-database@5.10.6
  - @prosopo/logger@2.1.4
  - @prosopo/redis-client@1.0.41
  - @prosopo/util@3.3.15

## 4.2.6
### Patch Changes

- Updated dependencies [03df637]
  - @prosopo/types@5.16.2
  - @prosopo/common@3.2.2
  - @prosopo/types-database@5.10.5
  - @prosopo/user-access-policy@3.15.3

## 4.2.5
### Patch Changes

  - @prosopo/common@3.2.1
  - @prosopo/types@5.16.1
  - @prosopo/types-database@5.10.4
  - @prosopo/user-access-policy@3.15.2

## 4.2.4
### Patch Changes

- Updated dependencies [f8eddf7]
- Updated dependencies [0bd0230]
  - @prosopo/types@5.16.0
  - @prosopo/common@3.2.0
  - @prosopo/types-database@5.10.3
  - @prosopo/user-access-policy@3.15.1

## 4.2.3
### Patch Changes

- Updated dependencies [460ca67]
  - @prosopo/user-access-policy@3.15.0
  - @prosopo/types-database@5.10.2

## 4.2.2
### Patch Changes

- 1f36456: Roll up the open Dependabot updates: 25 minor and patch bumps, sharp 0.35.5, pbkdf2 3.1.7, smoldot 3.6.0, and two GitHub Actions bumps.
  
  Babel moves to 8. Its plugins and babel-loader move with it, because Babel 8 refuses to load v7 plugins. The import-attributes syntax plugin is gone: Babel 8 parses `with { type: "json" }` by default. The unused `@rollup/plugin-babel` is removed.
  
  `@polkadot/types` and `@polkadot/types-codec` move to 17.0.2. Without that, `@polkadot/extension-*` 0.64 pulls in a second copy of the types and the widget packages stop typechecking.
- Updated dependencies [1f36456]
- Updated dependencies [0e02b4b]
  - @prosopo/redis-client@1.0.41
  - @prosopo/types@5.15.1
  - @prosopo/types-database@5.10.1
  - @prosopo/user-access-policy@3.14.18
  - @prosopo/util@3.3.15
  - @prosopo/common@3.1.65
  - @prosopo/logger@2.1.4

## 4.2.1
### Patch Changes

- Updated dependencies [4570692]
  - @prosopo/types@5.15.0
  - @prosopo/types-database@5.10.0
  - @prosopo/user-access-policy@3.14.17
  - @prosopo/common@3.1.64

## 4.2.0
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
  - @prosopo/types-database@5.9.0
  - @prosopo/user-access-policy@3.14.16
  - @prosopo/common@3.1.63

## 4.1.4
### Patch Changes

- Updated dependencies [1c13037]
- Updated dependencies [f961dab]
- Updated dependencies [a17e8eb]
- Updated dependencies [7d57d2a]
- Updated dependencies [dcb691b]
- Updated dependencies [80b7780]
- Updated dependencies [dd4c27c]
  - @prosopo/types@5.13.0
  - @prosopo/types-database@5.8.0
  - @prosopo/util@3.3.14
  - @prosopo/common@3.1.62
  - @prosopo/user-access-policy@3.14.15
  - @prosopo/logger@2.1.3
  - @prosopo/redis-client@1.0.40

## 4.1.3
### Patch Changes

- f53ddb2: Updating an image captcha commitment now moves its `lastUpdatedTimestamp` forward. The field name was misspelt, so the timestamp never changed. The central-store sweep uses that timestamp to decide whether a record changed after it read it. Because of the misspelling, a `providedIp` or email written while the sweep was running could be marked as stored without ever reaching the central store. Pipeline-form updates also stopped writing a stray `lastUpdatedAtTimestamp` field.
- 8ed0eb8: Every error key the code throws now has a translation. Twelve keys were missing from the catalogue, so users and logs saw the raw key: ten thrown keys plus the `CAPTCHA.INVALID_TIMESTAMP` and `CAPTCHA.DECISION_MACHINE_DENIED` result reasons. They are added to all 32 locales. The database import error threw `DATABASE.DATABASE_IMPORT_ERROR`, a typo for the existing `DATABASE.DATABASE_IMPORT_FAILED`. A new test fails if an error is thrown with a key that is not in the catalogue.
- Updated dependencies [ede4352]
- Updated dependencies [de6bb08]
- Updated dependencies [2145922]
- Updated dependencies [06784d0]
- Updated dependencies [06784d0]
- Updated dependencies [8d7ba8c]
- Updated dependencies [995e954]
  - @prosopo/types@5.12.0
  - @prosopo/util@3.3.13
  - @prosopo/common@3.1.61
  - @prosopo/types-database@5.7.3
  - @prosopo/user-access-policy@3.14.14
  - @prosopo/logger@2.1.2
  - @prosopo/redis-client@1.0.39

## 4.1.2
### Patch Changes

- Updated dependencies [bcf59f1]
  - @prosopo/types-database@5.7.2

## 4.1.1
### Patch Changes

- Updated dependencies [254bc05]
  - @prosopo/types@5.11.1
  - @prosopo/types-database@5.7.1
  - @prosopo/user-access-policy@3.14.13

## 4.1.0
### Minor Changes

- 7065689: Removed the Redis session write queue. Nothing ever put a session on it, yet every provider polled Redis for it every 10 seconds, and its drain step could duplicate, drop or delete records if it had ever been used. `RedisWriteQueue` loses `queueSessionRecord`, `drainSessionRecords`, `startPeriodicFlush` and `stopPeriodicFlush`, and `Tasks.flushWriteQueue` is gone. The session read cache is unchanged.

### Patch Changes

- f650c66: A Web Bot Auth (authenticated) token can now only be verified once, even when several verify requests for it arrive at the same time. Before, the provider checked whether the session was already used and then marked it used in a separate step, so parallel verifies could all return `verified: true`. Marking the session used is now a single conditional database write, and only the request that wins it is verified; the rest get `API.USER_ALREADY_VERIFIED`.
- b77c5f4: The image captcha widget now tells the provider whether each tile, and the checkbox, was picked with a mouse or finger or with the keyboard. Keyboard presses have no screen position, so they all arrive as (0, 0). The provider used to see those repeats as a script clicking the same pixel and reject people who solve with the keyboard. It now looks for repeated positions among pointer selections only. It rejects a keyboard selection that claims a position. Requests from older widgets, which send no input method, are checked as strictly as before. The input method is stored on the commitment next to the coordinates.
- dffecf0: Patching a cached session in Redis no longer brings back a session that was invalidated between the read and the write, and no longer drops a field written by a concurrent patch. The write now only lands if the cached value is unchanged since it was read (checked inside Redis); on a conflict the patch is recomputed, and if the session has gone the patch does nothing.
- fa316d6: A captcha token now verifies at most once even when a site's server sends several verify requests for it at the same moment. Before, each request read the record, saw it had not been checked yet, and then marked it checked, so every request that arrived before the first write finished was accepted. Marking a PoW, puzzle or image result as checked is now a single conditional write, and only the request that wins it is verified. The same applies to image captcha submissions: a request hash can now only be spent by one submission, so answers can no longer be tried in parallel against one challenge.
- Updated dependencies [f650c66]
- Updated dependencies [59b7e87]
- Updated dependencies [b5e55a6]
- Updated dependencies [0c8678e]
- Updated dependencies [b77c5f4]
- Updated dependencies [4109641]
- Updated dependencies [dab0338]
- Updated dependencies [0d29dde]
- Updated dependencies [fa316d6]
  - @prosopo/types-database@5.7.0
  - @prosopo/types@5.11.0
  - @prosopo/common@3.1.60
  - @prosopo/redis-client@1.0.38
  - @prosopo/util@3.3.12
  - @prosopo/user-access-policy@3.14.12
  - @prosopo/logger@2.1.1

## 4.0.41
### Patch Changes

- Updated dependencies [fda0eba]
- Updated dependencies [1728cd0]
- Updated dependencies [20542d8]
- Updated dependencies [eebe6ee]
  - @prosopo/types@5.10.2
  - @prosopo/types-database@5.6.5
  - @prosopo/user-access-policy@3.14.11

## 4.0.40
### Patch Changes

- Updated dependencies [4c9b84b]
  - @prosopo/types@5.10.1
  - @prosopo/types-database@5.6.4
  - @prosopo/user-access-policy@3.14.10

## 4.0.39
### Patch Changes

- Updated dependencies [a9141c3]
- Updated dependencies [a9141c3]
- Updated dependencies [a9141c3]
  - @prosopo/common@3.1.59
  - @prosopo/types@5.10.0
  - @prosopo/logger@2.1.0
  - @prosopo/types-database@5.6.3
  - @prosopo/util@3.3.11
  - @prosopo/user-access-policy@3.14.9
  - @prosopo/redis-client@1.0.37

## 4.0.38
### Patch Changes

  - @prosopo/common@3.1.58
  - @prosopo/types@5.9.2
  - @prosopo/types-database@5.6.2
  - @prosopo/user-access-policy@3.14.8

## 4.0.37
### Patch Changes

- Updated dependencies [a22069d]
  - @prosopo/user-access-policy@3.14.7
  - @prosopo/types@5.9.1
  - @prosopo/types-database@5.6.1
  - @prosopo/common@3.1.57

## 4.0.36
### Patch Changes

- Updated dependencies [a606f54]
- Updated dependencies [ce2500b]
- Updated dependencies [0f23010]
  - @prosopo/types@5.9.0
  - @prosopo/types-database@5.6.0
  - @prosopo/user-access-policy@3.14.6

## 4.0.35
### Patch Changes

- Updated dependencies [be25974]
  - @prosopo/types@5.8.5
  - @prosopo/types-database@5.5.5
  - @prosopo/user-access-policy@3.14.5

## 4.0.34
### Patch Changes

- f4e4a83: chore(deps): roll up the open dependabot bumps (react 19.3, mongoose 9.10, @polkadot/util 14, redis 6, cron-parser 5, react-i18next 17 with i18next 26, @scure/base 2, cypress 16, rollup/babel plugin majors, vitest 4.1.11, angular 20.3.28, js-yaml)
- Updated dependencies [f4e4a83]
- Updated dependencies [c386199]
- Updated dependencies [d4e9425]
- Updated dependencies [ae121df]
- Updated dependencies [0be8838]
  - @prosopo/common@3.1.56
  - @prosopo/redis-client@1.0.36
  - @prosopo/types-database@5.5.4
  - @prosopo/types@5.8.4
  - @prosopo/user-access-policy@3.14.4
  - @prosopo/util@3.3.10
  - @prosopo/logger@2.0.10

## 4.0.33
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
- Updated dependencies [028a158]
- Updated dependencies [3958046]
- Updated dependencies [028a158]
  - @prosopo/types-database@5.5.3
  - @prosopo/types@5.8.3
  - @prosopo/common@3.1.55
  - @prosopo/user-access-policy@3.14.3

## 4.0.32
### Patch Changes

- Updated dependencies [477b4e7]
- Updated dependencies [e4d6f06]
  - @prosopo/types-database@5.5.2
  - @prosopo/types@5.8.2
  - @prosopo/user-access-policy@3.14.2

## 4.0.31
### Patch Changes

- Updated dependencies [0c1f301]
- Updated dependencies [32d286d]
  - @prosopo/types@5.8.1
  - @prosopo/types-database@5.5.1
  - @prosopo/user-access-policy@3.14.1

## 4.0.30
### Patch Changes

- b2183f9: Fix the client-list poll, which has never carried site settings to a provider.
  
  `getUpdatedClients` read `record.sites.siteKey` off the portal's `accounts` documents, where `sites` is an array. That property does not exist on an array, so every record came back as `{ account: undefined }`. `updateClientRecords` upserts filtered on `account`, so a whole poll's worth of sites matched nothing, inserted, and collapsed into a single `account: null` row that each run overwrote. An `as ClientRecord` cast on the mapping is what kept tsc quiet about it.
  
  Observed on a production node: `GetClientList` completing every 2 minutes with `clientRecords: 1247`, one `account: null` row in `clients`, and 1,610 site keys still holding settings the portal had changed. Direct registration via the admin `SiteKeyRegister` endpoint was the only path actually updating providers.
  
  - `getUpdatedClients` now flattens account → sites and emits one record per site, applying the `updatedAt` cutoff per site rather than relying on the document-level match. The account's `tier` is projected and attached; it was previously projected as `sites.tier`, which does not exist, so `tier` was undefined too.
  - The cast is gone. `getUpdatedClients` returns `IUserDataSlim[]` and `updateClientRecords` accepts it — these are plain objects built from portal documents, never mongoose Documents, and the declared types now say so.
  - `updateClientRecords` drops records with no account and logs the count instead of upserting them, so a future mapping bug cannot silently overwrite one row with every client's settings.
  
  Adds an integration test covering the flattening, the per-site cutoff, and the active-user filter; it fails with `account: undefined` against the old mapping.
- Updated dependencies [929d99b]
- Updated dependencies [934fa5d]
- Updated dependencies [b2183f9]
- Updated dependencies [27f525e]
- Updated dependencies [af267c2]
  - @prosopo/types@5.8.0
  - @prosopo/types-database@5.5.0
  - @prosopo/user-access-policy@3.14.0

## 4.0.29
### Patch Changes

- 8a63ea3: Include `clientMetaData` in the commitment projection.
  
  `DAPP_USER_COMMITMENT_PROJECTION` enumerates the fields the verify path reads
  off `solution`. `clientMetaData` arrived in 5.5.0 with the client-session
  correlation but was never added, so both `getDappUserCommitmentById` and
  `getDappUserCommitmentByAccount` returned it as `undefined` on every fetch —
  whatever was stored on the record.
  
  `isClientSessionMismatch(expected, undefined)` is therefore true whenever the
  caller supplies a session id, so every image captcha verified through a caller
  that correlates on a session was disapproved with `CLIENT_SESSION_MISMATCH`:
  a token replay reported on solves earned in exactly the session they claimed.
  
  PoW and puzzle were unaffected — they read their own challenge record rather
  than this projection, which is why the failure was confined to image captchas.
  
  The projection's own regression test now asserts the field round-trips; it was
  written to catch this class of bug and did not cover this field.

## 4.0.28
### Patch Changes

- f8a41fe: Stop leaking a mongoose connection pool on every failed database connect.
  
  `MongoDatabase.connect()` assigns `this.connection` only once the connection
  opens, so a connection that fails to open is unreachable from the instance and
  `close()` can never reach it — while mongoose keeps its topology monitor, its
  `minPoolSize: 5` pool and its entry in `mongoose.connections` alive and
  retrying forever. `onError` now destroys that connection. `destroy` rather than
  `close` because only `destroy` drops the `mongoose.connections` entry, which
  would otherwise retain the object on its own. The teardown is guarded so that a
  runtime `error` on an already-open connection is not mistaken for a failed
  connect and does not tear down a working pool; the `error` listener stays
  registered after `open` because an `EventEmitter` `error` with no listener
  would take the process down.
  
  Observed on a provider whose connects to the central DB were timing out: 524
  failed connects an hour accumulated 5,819 ESTABLISHED sockets to the central
  DB and 5,859 TLS sockets, and the resulting flood of driver DNS lookups
  saturated libuv's four-thread pool — 8,812 `getaddrinfo` calls queued — so
  every unrelated outbound lookup in the process backed up behind them. That
  provider burned 3.45x the CPU of a healthy peer while serving 2.5x less
  traffic, with event-loop p99 at 240ms against the peer's 27ms.
  
  `getMongoConnectionOptions` also gains `connectTimeoutMS` and
  `serverSelectionTimeoutMS` overrides, and `CentralDbStreamer` passes 45s for
  both. The 10s default is sized for a database that is local or on the same
  continent; the central DB is long-haul for every provider and genuinely distant
  for some, where the TLS handshake alone measures 2-30s. Under the old ceiling
  those providers could never connect at all, so the streamer burned a connect
  attempt every cooldown forever and streamed no records — which is what fed the
  leak above.
- 6f57ee9: chore(deps): bump make-dir from 3.1.0 to 5.1.0
- 6f57ee9: chore(deps): bump the npm-minor-and-patch group across 1 directory with 3 updates
- Updated dependencies [6f57ee9]
- Updated dependencies [6f57ee9]
- Updated dependencies [e22d5fb]
- Updated dependencies [b6918c0]
- Updated dependencies [d288371]
  - @prosopo/user-access-policy@3.13.0
  - @prosopo/types@5.7.0
  - @prosopo/util@3.3.9
  - @prosopo/types-database@5.4.1
  - @prosopo/common@3.1.54
  - @prosopo/logger@2.0.9
  - @prosopo/redis-client@1.0.35

## 4.0.27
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
- Updated dependencies [89dd38a]
- Updated dependencies [80f73c1]
- Updated dependencies [8a670d3]
  - @prosopo/user-access-policy@3.12.33
  - @prosopo/common@3.1.53
  - @prosopo/logger@2.0.8
  - @prosopo/redis-client@1.0.34
  - @prosopo/types@5.6.0
  - @prosopo/types-database@5.4.0
  - @prosopo/util@3.3.8

## 4.0.26
### Patch Changes

- Updated dependencies [a62b994]
- Updated dependencies [a447afa]
  - @prosopo/types@5.5.3
  - @prosopo/types-database@5.3.4
  - @prosopo/user-access-policy@3.12.32

## 4.0.25
### Patch Changes

- Updated dependencies [458cf17]
  - @prosopo/types@5.5.2
  - @prosopo/types-database@5.3.3
  - @prosopo/user-access-policy@3.12.31

## 4.0.24
### Patch Changes

- 0a88895: Project the session fields callers read, and let routing machines set puzzle overrides.
  
  `getSessionRecordBySessionId` lists its fields explicitly but declared a full `Session` return type. That type lie let callers read fields the projection never selected — they get `undefined`, with no error anywhere. This is the fourth time it has shipped: after the tcp-probe fields (verify-time TCP decide rules received `undefined` and never fired) and `clientMetaData` (#3141), this round found the entropy fingerprints plus the `g`/`i`/`sw`/`md`/`bn`/`fs` flags — which silently disabled the origin-session fallback in `getSessionRecordWithOriginFallback` *and* made it issue a redundant second query on every escalation, since every `needsX` check was trivially true and the origin read back `undefined` too — along with `ruleType` (fed into `DecisionMachineInput` by all three verify paths, so any decide rule gating on the matched access rule was dead), `powDifficulty` and `isProtect`.
  
  Adds the 13 missing fields, then makes it structural: the projection is now `SESSION_PROJECTION` and the return type is derived from it as `ProjectedSession`, so reading an unprojected field is a compile error. The other three projected queries were audited and are correct; `getClientRecord` is safe by construction for the same reason, its return type being `Pick`-narrowed to match.
  
  Separately, `RoutingMachineOutput` gains `puzzleTolerance` and `puzzle`, so a routing machine that inherits a trafficFilter `challenge` policy can reproduce it exactly. `getPuzzleCaptchaChallenge` re-derives its overrides from a live trafficFilter verdict, which a machine-chosen puzzle has no counterpart for, so the values are persisted on the session and layered in there. Both are bounded by the same field validators the portal uses.
  
  Also: `deriveTrafficPolicies` forwards a site's per-category `trafficFilter` policies to routing and decision machines, so a machine can tell "the operator rejects this egress class" from "the operator deliberately accepts it"; `sendCaptcha` now persists the router's `reason`, which previously never reached the session on the route phase and was invisible in the portal; and `runArtifactExport`'s schema generic is corrected from `z.ZodSchema<T>` (which pins Input === Output === T, so any `.default()` in the tree made `T` unify with the input shape) to `z.ZodType<T, z.ZodTypeDef, unknown>`.
- Updated dependencies [0a88895]
- Updated dependencies [360b737]
  - @prosopo/types-database@5.3.2
  - @prosopo/types@5.5.1
  - @prosopo/user-access-policy@3.12.30

## 4.0.23
### Patch Changes

- Updated dependencies [8a9f7e9]
  - @prosopo/user-access-policy@3.12.29
  - @prosopo/types-database@5.3.1

## 4.0.22
### Patch Changes

- Updated dependencies [eb34de6]
  - @prosopo/types-database@5.3.0
  - @prosopo/types@5.5.0
  - @prosopo/user-access-policy@3.12.28

## 4.0.21
### Patch Changes

- 5a17a65: Fix client session id correlation rejecting every token.
  
  #3139 added `clientMetaData.clientSessionId` and a verify-time check that the solve carries the same session id the widget was rendered with. The check never passed: `getPowCaptchaRecordByChallenge` and `getPuzzleCaptchaRecordByChallenge` project an explicit field list, and `clientMetaData` was not in it. The verify path therefore read `undefined` and `isClientSessionMismatch(suppliedId, undefined)` returned true for *every* token carrying a session id, disapproving it with `API.CLIENT_SESSION_MISMATCH`.
  
  Nothing else was wrong: the widget attached the id, the wire format carried it, and the write path persisted it (the session record — read without a projection — had it all along). Only the read dropped it, which is why unit tests over the comparison helper and the escalation handoff all passed. `getSessionRecordBySessionId` had the same omission and is fixed too.
  
  This is the third instance of this class of bug — the projection-contract helper's own docstring already cites #3107 and #3116. The guard existed but its `consumerReads` manifest was not updated when #3139 started reading a new field, so the manifests for the PoW and puzzle contracts now list `clientMetaData` and their fixtures populate it. Reverting the projection fix makes that test fail with "serverVerifyPowCaptchaSolution reads a field that the projection stripped: clientMetaData".
  
  Adds an end-to-end Cypress spec (`clientSessionId.cy.ts`) that solves a real PoW captcha rendered with `data-sessionid` and asserts the dapp server's verify succeeds, plus a mismatch case that must be rejected — the half that proves the correlation actually runs rather than being silently skipped. This required wiring `clientSessionId` through the demo server's `/signup` into `isVerified`, which #3139 left unwired; that omission is why no e2e covered the feature.

## 4.0.20
### Patch Changes

- Updated dependencies [4b1cb19]
  - @prosopo/types@5.4.0
  - @prosopo/types-database@5.2.0
  - @prosopo/common@3.1.52
  - @prosopo/user-access-policy@3.12.27

## 4.0.19
### Patch Changes

- Updated dependencies [b30ad41]
  - @prosopo/types@5.3.0
  - @prosopo/types-database@5.1.12
  - @prosopo/user-access-policy@3.12.26

## 4.0.18
### Patch Changes

- a2f4b13: Extend `getDappUserCommitmentById` and `getDappUserCommitmentByAccount` projections to include every field that the downstream verify path (`verifyImageCaptchaSolution`) reads off the returned solution — `behavioralDataPacked`, `deviceCapability`, `coords`, plus (for the by-account fallback) `userAccount`, `dappAccount`, `headers`, `ipInfo`, `sessionId`, `serverChecked`, `ipAddress`, `submittedAtTimestamp`. Both methods now share `DAPP_USER_COMMITMENT_PROJECTION`.
  
  Root cause: same class as #3107 (`getSessionRecordBySessionId` missing tcp-probe fields). `getDappUserCommitmentById` had a 13-field projection that omitted `behavioralDataPacked`, `deviceCapability`, and `coords`. `getDappUserCommitmentByAccount` projected only `{_id: 0, result: 1}`, so on that branch every field beyond `result` landed as `undefined` at the caller. Any downstream code path that read a stripped field silently degraded.
  
  Guard: adds `commitmentRecordProjection.integration.test.ts` — persists a full commitment, fetches via both methods, asserts each field the verify path reads round-trips and that both methods return the same shape.
- 179a2b0: Add reusable projection-contract test scaffold for `ProviderDatabase` mongo fetch methods.
  
  `packages/database/src/tests/integration/projectionContract.ts` exports `testProjectionContract`, a vitest helper that pins a (projection method, consumer) pair: insert a fully-populated fixture, fetch via the method under test, assert every field the consumer reads survives the projection. `packages/database/src/tests/integration/projectionContracts.integration.test.ts` wires initial contracts for `getPowCaptchaRecordByChallenge`, `getPuzzleCaptchaRecordByChallenge`, and `getClientRecord`.
  
  Motivation: same class of bug keeps landing (`getSessionRecordBySessionId` missing tcp-probe fields — #3107; `getDappUserCommitmentBy{Id,Account}` missing verify-path fields — #3116). Mongo projections narrow at write time and stay narrow, while downstream consumers add new field reads over time; TypeScript can't catch the mismatch because the return type is the full record, not the projected subset. This scaffold pins the contract per method and fails a targeted assertion the moment a projection stops covering what the consumer reads.
  
  Adding a new contract when a new projected fetch method lands, or extending the `consumerReads` manifest when a consumer starts reading a new field, is now the drift-prevention convention. `commitmentRecordProjection.integration.test.ts` and `sessionRecordProjection.integration.test.ts` remain as bespoke regression guards; the scaffold is additive, not a replacement.
- Updated dependencies [68a9b41]
- Updated dependencies [ce5a3d7]
  - @prosopo/types@5.2.6
  - @prosopo/user-access-policy@3.12.25
  - @prosopo/util@3.3.7
  - @prosopo/common@3.1.51
  - @prosopo/logger@2.0.7
  - @prosopo/redis-client@1.0.33
  - @prosopo/types-database@5.1.11

## 4.0.17
### Patch Changes

- dfc1fa6: Two provider-DB latency fixes.
  
  **Pin the pending-stage sweep to its compound partial index.** `getUnstoredDappUserCommitments`, `getUnstoredDappUserPoWCommitments`, and `getUnstoredSessionRecords` now call `.hint("pendingStage_partial")`. Observed post-index-fix on 2026-08-21: mongo's planner sometimes picked plain `IXSCAN {_id:1}` over the compound `{pendingStage:1, _id:1}` for `find({pendingStage:true}).sort({_id:1})`, scanning the whole collection and filtering in memory until the 30s socket timeout killed the connection. Clearing the plan cache re-planned once but didn't prevent recurrence after future catalog changes — the hint makes the choice explicit and permanent.
  
  **Remove local context-entropy computation.** Deletes `sampleContextEntropy` (the `$sample`-then-`$lookup` aggregation), `setClientContextEntropy`, `ClientTaskManager.calculateClientEntropy`, and the `setClientEntropy` scheduler + CLI registration. Was accounting for ~36 minutes of DB time every 6h against `powcaptchas` and `sessions` — the `$lookup` fanned out to 10 000 session reads per invocation to produce 75 sampled sessionIds. Same computation now runs off-provider in the external job-runner across the full record set; the provider keeps `getClientContextEntropy` for the DM's read path (the job-runner writes to the same `clientcontextentropies` collection).
- Updated dependencies [dfc1fa6]
  - @prosopo/types-database@5.1.10

## 4.0.16
### Patch Changes

- 127985f: Extend `getSessionRecordBySessionId` projection with the nine tcp-probe fields (`synNs`, `synackNs`, `ackNs`, `observedTtl`, `tcpMss`, `tcpWscale`, `tcpOptsFlags`, `tcpOptsOrder`, `tcpWindow`).
  
  The img / pow / puzzle verify paths forward these onto `DecisionMachineInput` so decide rules can match TCP fingerprints (e.g. `tcp-stack-dc-linux-ts-off`, `tcp-ttl-windows-ua-linux-stack`). The projection had never been extended past the pre-tcp-probe set, so every DM decide call received `undefined` for the whole group and the rules silently returned `null` against real traffic. Adds a regression guard in `sessionRecordProjection.integration.test.ts` that persists a session with every tcp-probe field and asserts each round-trips through the getter.

## 4.0.15
### Patch Changes

- 1afe466: Cache compiled decision-machine sandboxes; keyset-paginate the pending-stage sweep.
  
  - `DecisionMachineRunner` now hits `vm.createContext` + `new vm.Script` at most once per source blob (keyed by SHA-256). Exports `invalidateDecisionMachineScriptCache` and `invalidateAllDecisionMachineArtifactCaches`, both called from `updateDecisionMachine` after any artifact upload.
  - `getUnstoredDappUserCommitments` / `getUnstoredDappUserPoWCommitments` / `getUnstoredSessionRecords` switch from `skip(N)` pagination to keyset (`_id > afterId`). Compound partial index `{pendingStage:1, _id:1}` on all four collections so filter + sort ride one index. Fixes the sweep that was scanning 470k–1.2M docs per page under a large pending backlog.
- Updated dependencies [1afe466]
  - @prosopo/types-database@5.1.9

## 4.0.14
### Patch Changes

- Updated dependencies [6411f64]
  - @prosopo/types@5.2.5
  - @prosopo/types-database@5.1.8
  - @prosopo/user-access-policy@3.12.24

## 4.0.13
### Patch Changes

- Updated dependencies [c629c01]
  - @prosopo/types@5.2.4
  - @prosopo/types-database@5.1.7
  - @prosopo/user-access-policy@3.12.23

## 4.0.12
### Patch Changes

- Updated dependencies [7faca4d]
- Updated dependencies [c971ef7]
- Updated dependencies [3c88239]
  - @prosopo/types-database@5.1.6
  - @prosopo/types@5.2.3
  - @prosopo/user-access-policy@3.12.22

## 4.0.11
### Patch Changes

- Updated dependencies [ae475a5]
  - @prosopo/types@5.2.2
  - @prosopo/types-database@5.1.5
  - @prosopo/user-access-policy@3.12.21

## 4.0.10
### Patch Changes

- Updated dependencies [35f640f]
  - @prosopo/types@5.2.1
  - @prosopo/types-database@5.1.4
  - @prosopo/user-access-policy@3.12.20

## 4.0.9
### Patch Changes

- Updated dependencies [234c737]
  - @prosopo/types@5.2.0
  - @prosopo/types-database@5.1.3
  - @prosopo/user-access-policy@3.12.19

## 4.0.8
### Patch Changes

- Updated dependencies [ee5d250]
  - @prosopo/types@5.1.2
  - @prosopo/types-database@5.1.2
  - @prosopo/user-access-policy@3.12.18

## 4.0.7
### Patch Changes

- Updated dependencies [cec44bb]
  - @prosopo/types@5.1.1
  - @prosopo/types-database@5.1.1
  - @prosopo/user-access-policy@3.12.17

## 4.0.6
### Patch Changes

- Updated dependencies [0def557]
  - @prosopo/types@5.1.0
  - @prosopo/types-database@5.1.0
  - @prosopo/user-access-policy@3.12.16

## 4.0.5
### Patch Changes

- Updated dependencies [216f8cd]
  - @prosopo/user-access-policy@3.12.15
  - @prosopo/types-database@5.0.4
  - @prosopo/types@5.0.4

## 4.0.4
### Patch Changes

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
- Updated dependencies [16dbab0]
- Updated dependencies [9ec6cc4]
- Updated dependencies [d5e104b]
- Updated dependencies [063e69d]
  - @prosopo/types@5.0.3
  - @prosopo/user-access-policy@3.12.14
  - @prosopo/util@3.3.6
  - @prosopo/redis-client@1.0.32
  - @prosopo/types-database@5.0.3
  - @prosopo/common@3.1.50
  - @prosopo/logger@2.0.6

## 4.0.3
### Patch Changes

- d6cb841: feat(provider,database,types): session chain — escalations reference origin, DM-input reads walk back for missing fields
  
  Adds `originSessionId` to the Session schema and populates it on escalation sessions in `submitPoWCaptchaSolution.buildEscalation`. Adds `CaptchaManager.getSessionRecordWithOriginFallback` — a session reader that, when the record is an escalation missing an inherently-origin-populated field (`simdReadings`, `dnsEvent`, `entropyMathRandom*`, `entropyCrypto*`, `entropyWallClockOffsetMs`), reads the origin session and fills the gap. Escalation-owned fields (`captchaType`, `sessionId`, `score`, `ipInfo`, `headers`, etc.) are never overridden.
  
  The three `serverVerify*CaptchaSolution` methods now use the walker instead of the raw `getSessionRecordBySessionId`, so decision-machine inputs on escalated puzzle / image sessions see the origin's SIMD readings and DNS event.
  
  Fixes the write-time race between (a) the origin's fire-and-forget SIMD attach via `scheduleMongoSimdReadingsUpdate` on pow-submit, and (b) `buildEscalation`'s immediate Mongo read — which left ~97% of escalation sessions with no `dnsEvent` and ~97% with no `simdReadings`, in turn tripping decide-machine deny rules (SIMD_ABSENT etc.) on legit escalation flows.
  
  Non-escalation sessions and older escalation records without `originSessionId` fall through as a no-op — no behavior change. Extra Mongo read only fires when the escalation is actually missing a fallback-eligible field.
- Updated dependencies [d6cb841]
  - @prosopo/types-database@5.0.2
  - @prosopo/types@5.0.2
  - @prosopo/user-access-policy@3.12.13

## 4.0.2
### Patch Changes

- 1fba42e: Include `bundleId` in the `getSessionRecordBySessionId` projection.
  
  `bundleId` was added to `SessionRecordSchema` for the per-session detector pool but never added to the projection. `CaptchaManager.resolveBundleBySessionId` reads it via `getSessionRecordBySessionId` on every pow / puzzle / image submit whenever the Redis session cache misses, so the fallback returned `undefined` even though the record on disk carried a valid bundleId. Downstream `decryptBehavioralData` and `decryptSimdReadings` then dropped their payloads, so `pow.behavioralDataPacked`, `pow.deviceCapability`, and `session.simdReadings` were persisted at ~0% fleet-wide.
  
  Regression test extends `sessionRecordProjection.integration.test.ts` to seed and read back a `bundleId`.

## 4.0.1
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
  - @prosopo/types-database@5.0.1
  - @prosopo/redis-client@1.0.31
  - @prosopo/user-access-policy@3.12.12

## 4.0.0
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

- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [787017b]
- Updated dependencies [d107d65]
- Updated dependencies [6f19cde]
  - @prosopo/types@5.0.0
  - @prosopo/types-database@5.0.0
  - @prosopo/user-access-policy@3.12.11

## 3.15.21
### Patch Changes

- 69f8dcd: Fix `CaptchaDatabase.saveCaptchas` to upsert session events by `sessionId` instead of `insertOne`, matching the pattern already used for image/pow/puzzle records in the same method. The blind insert stacked a duplicate on central every time the sweep in `clientTasks.storeCommitmentsExternal` re-drained a record that `CentralDbStreamer.streamSessionRecord` had already landed — a live snapshot showed ~64% of sessionIds in `captchastorage.sessions` had 2+ docs. Safe now that sessionIds are `pronode<N>-<uuidv4>` (cross-pronode collision impossible, same-pronode uuidv4 collision 2^-122), which wasn't the case when the original `updateOne + upsert` was swapped to `insertOne` in #1811. Added `saveCaptchasSessionUpsert.integration.test.ts` as a regression guard.
  - @prosopo/user-access-policy@3.12.10
  - @prosopo/types-database@4.11.18

## 3.15.20
### Patch Changes

- e14fce6: chore(deps): bump vite to 6.4.3 and mongoose to 8.24.1, and adjust types for the mongoose 8.24 Document/ObjectId changes
- Updated dependencies [2c47bb7]
- Updated dependencies [0e1171c]
- Updated dependencies [103318c]
- Updated dependencies [270a8d8]
- Updated dependencies [e14fce6]
  - @prosopo/util@3.3.5
  - @prosopo/types@4.10.0
  - @prosopo/types-database@4.11.17
  - @prosopo/common@3.1.48
  - @prosopo/redis-client@1.0.30
  - @prosopo/user-access-policy@3.12.9
  - @prosopo/logger@2.0.4

## 3.15.19
### Patch Changes

- Updated dependencies [c61dfb5]
  - @prosopo/user-access-policy@3.12.8
  - @prosopo/types-database@4.11.16

## 3.15.18
### Patch Changes

- Updated dependencies [a0cb39e]
  - @prosopo/types@4.9.12
  - @prosopo/types-database@4.11.15
  - @prosopo/user-access-policy@3.12.7

## 3.15.17
### Patch Changes

- Updated dependencies [b9ca0e7]
- Updated dependencies [fde6896]
  - @prosopo/types@4.9.11
  - @prosopo/user-access-policy@3.12.6
  - @prosopo/common@3.1.47
  - @prosopo/types-database@4.11.14

## 3.15.16
### Patch Changes

- a41c1b5: fix(database): puzzle records now persist submittedAtTimestamp / verifiedAtTimestamp / failedAtTimestamp
  
  Puzzle server-verify was returning verified:false on every solved puzzle in production. Root cause: updatePuzzleCaptchaRecordResult wrote submittedAtTimestamp via a $ifNull aggregation expression inside a pipeline $set, and mongoose silently dropped it on the wire — 0 of the last 3002 submitted puzzle records had the field. Reading the record back in serverVerifyPuzzleCaptchaSolution then treated missing submittedAtTimestamp as Number.POSITIVE_INFINITY, tripping submitToVerifyMs > timeout → TIMESTAMP_TOO_OLD on every request.
  
  - Rewrite updatePuzzleCaptchaRecordResult and updatePuzzleCaptchaRecord to write the timestamp fields directly (no $ifNull). Safe because puzzle rejects re-submissions at puzzleTasks.ts:228-233 — each stamp is only ever written once. The change also lets both writes drop the pipeline form and use a plain $set.
  - Add submittedAtTimestamp to the projection in getPuzzleCaptchaRecordByChallenge — the recency check couldn't see the field even after it was persisted, because the projection stripped it.
  - Reinstate the puzzle end-to-end cypress spec that was reverted in PR #2855 (it was correctly surfacing this bug — the previous decision to remove it was wrong). The puzzle piece gets a data-cy selector gated on NODE_ENV !== "production" so esbuild strips it from production bundles — cypress builds with NODE_ENV=development to include the selector for the test, but real deploys don't ship a bot-friendly querySelector.

## 3.15.15
### Patch Changes

- Updated dependencies [0a4f902]
  - @prosopo/types@4.9.10
  - @prosopo/types-database@4.11.13
  - @prosopo/user-access-policy@3.12.5

## 3.15.14
### Patch Changes

- 446f53b: test(database): prime CentralDbStreamer connection in beforeAll to remove startup race
  
  `CentralDbStreamer` calls `ensureConnected` lazily on the first fire-and-forget stream, so `db.tables.<collection>` is populated by an async mongoose model registration that the tests don't await. On a fast CI runner the test's synchronous `tables.<collection>.findOne(...)` can execute before that registration lands, throwing `TypeError: Cannot read properties of undefined (reading 'findOne')` — observed intermittently on `puzzleCentralStreaming.integration.test.ts > streamPuzzleUpdate fetches the full record and streams it` (the failing case has an extra promise hop through `getFullRecord()`, which widens the race).
  
  `beforeAll` in the two affected integration tests now awaits `db.connect()` directly (via the same cast style already used by `afterAll` for `db.close()`), guaranteeing `db.tables.*` is populated before any test reads from it. `MongoDatabase.connect()` is idempotent (base/mongo.ts:85) and mongoose's `connection.model(name, schema)` returns the existing model when re-registered with the same schema instance, so the streamer's later lazy `ensureConnected` call is safe.
  
  Purely a test-race fix — no production code changes.

## 3.15.13
### Patch Changes

- 2bba03a: feat(database): stream puzzle captcha records to the central captchastorage DB in real-time
  
  Puzzle records were being written to each provider node's local mongo but never reached the central `captchastorage` DB on mongo1 — `CentralDbStreamer` only exposed `streamPow*` and `streamImage*` methods, and `provider.ts`'s `storePuzzleCaptchaRecord` / `updatePuzzleCaptchaRecordResult` / `updatePuzzleCaptchaRecord` had no streamer calls at all. As a result 35 puzzle records were successfully written to per-pronode mongos over 7d but zero landed in the central store, so portal aggregations and the audit search return no puzzle data regardless of live activity.
  
  Adds `streamPuzzleRecord` / `streamPuzzleUpdate` on `CentralDbStreamer` mirroring the PoW pattern (fire-and-forget, `challenge` upsert key, `pendingStage` guard callback so concurrent updates aren't dropped). Wires those calls into every puzzle write/update site in `provider.ts`. Adds `puzzlecaptcha` to `CaptchaDatabase`'s tables and extends `saveCaptchas`/`getCaptchas` with a puzzle branch for parity with the existing pow/image bulk-write paths. Adds `StoredPuzzleCaptchaRecordSchema` in `@prosopo/types-database` and threads `PuzzleCaptchaRecord` through the `ICaptchaDatabase` interface.
  
  Existing puzzle records on pronode local mongos are not backfilled — this change is forward-only.
- Updated dependencies [2bba03a]
  - @prosopo/types-database@4.11.12
  - @prosopo/common@3.1.46
  - @prosopo/types@4.9.9
  - @prosopo/user-access-policy@3.12.4

## 3.15.12
### Patch Changes

- 29b5c6a: Include `currentUrl` and `iframeUrl` in the `getSessionRecordBySessionId` projection so `buildEscalation` forwards them onto the escalated session. Without this, every post-PoW routed session was persisted with `currentUrl: undefined`, dropping URL attribution on the PoW → image/puzzle hop.
- Updated dependencies [6abff15]
- Updated dependencies [b07b448]
  - @prosopo/logger@2.0.3
  - @prosopo/user-access-policy@3.12.3
  - @prosopo/common@3.1.45
  - @prosopo/redis-client@1.0.29
  - @prosopo/types-database@4.11.11

## 3.15.11
### Patch Changes

- Updated dependencies [85e8857]
  - @prosopo/types@4.9.8
  - @prosopo/types-database@4.11.10
  - @prosopo/util@3.3.4
  - @prosopo/user-access-policy@3.12.2
  - @prosopo/common@3.1.44
  - @prosopo/logger@2.0.2
  - @prosopo/redis-client@1.0.28

## 3.15.10
### Patch Changes

- 494883f: Add a sparse compound index on `{ isEscalation: 1, createdAt: 1 }` to the Session collection. Sparse so ordinary frictionless sessions (which omit the field) don't add index entries.
- 8bde5df: Persist `isEscalation: true` on Session records minted by the post-PoW routing machine.
  
  The escalation path in `submitPoWCaptchaSolution.buildEscalation` creates a follow-up session (image or puzzle) whenever the router decides the PoW-verified user still needs a stronger challenge. Analytics couldn't previously separate those escalated sessions from cold frictionless sessions since both shared the same shape — every downstream count that wanted to reason about "did we escalate this user?" had to reverse-engineer the origin/escalation link from the redis cache mapping.
  
  The field is optional on the schema and only written when true, so ordinary frictionless sessions stay slim and older records still parse.
- Updated dependencies [494883f]
- Updated dependencies [8bde5df]
  - @prosopo/types-database@4.11.9
  - @prosopo/types@4.9.7
  - @prosopo/user-access-policy@3.12.1

## 3.15.9
### Patch Changes

- Updated dependencies [7d7e767]
- Updated dependencies [b3f351b]
- Updated dependencies [17bc76e]
  - @prosopo/user-access-policy@3.12.0
  - @prosopo/types@4.9.6
  - @prosopo/types-database@4.11.8

## 3.15.8
### Patch Changes

- Updated dependencies [6cb3218]
  - @prosopo/types@4.9.5
  - @prosopo/types-database@4.11.7
  - @prosopo/user-access-policy@3.11.3

## 3.15.7
### Patch Changes

- Updated dependencies [de12b31]
- Updated dependencies [770954b]
  - @prosopo/types@4.9.4
  - @prosopo/types-database@4.11.6
  - @prosopo/user-access-policy@3.11.2

## 3.15.6
### Patch Changes

- Updated dependencies [18d0287]
  - @prosopo/types@4.9.3
  - @prosopo/types-database@4.11.5
  - @prosopo/user-access-policy@3.11.1

## 3.15.5
### Patch Changes

- Updated dependencies [ca78a0c]
  - @prosopo/user-access-policy@3.11.0
  - @prosopo/types-database@4.11.4

## 3.15.4
### Patch Changes

- Updated dependencies [7a434e0]
  - @prosopo/types@4.9.2
  - @prosopo/common@3.1.43
  - @prosopo/types-database@4.11.3
  - @prosopo/user-access-policy@3.10.11

## 3.15.3
### Patch Changes

- 3e0ef08: fix(provider): peek (read-only) at the escalation session before consuming on the origin → escalation fallback
  
  Follow-on to the route() escalation NO_SESSION_FOUND fix (#2771). When the widget hit `/captcha/pow` with the origin sessionId after a PoW-submit escalation to image/puzzle, `isValidRequest` resolved the Redis `origin → escalation` mapping and then immediately consumed the escalation session via `checkAndRemoveSession`. Because the escalation session's `captchaType` did not match the requested type, the handler returned `INCORRECT_CAPTCHA_TYPE` — and worse, the escalation session was already gone, so a widget that *did* know to switch to `/captcha/image` with the escalation sessionId from the PoW-submit envelope had nothing left to consume. Production rate jumped from ~4/hour on 3.6.47 to 58/hour on the single 3.6.49 node.
  
  The fix peeks the escalation session read-only first (`getSessionRecordBySessionId`) and only calls `checkAndRemoveSession` when `peeked.captchaType === requestedCaptchaType`. On mismatch the session is left intact, the Redis pointer is still dropped (single-use), and `INCORRECT_CAPTCHA_TYPE` is surfaced. Also extends `getSessionRecordBySessionId`'s projection to include `captchaType` (previously dropped, which would have made every peek look like a mismatch).
- Updated dependencies [8986976]
- Updated dependencies [970bca2]
  - @prosopo/types@4.9.1
  - @prosopo/types-database@4.11.2
  - @prosopo/util@3.3.3
  - @prosopo/common@3.1.42
  - @prosopo/user-access-policy@3.10.10
  - @prosopo/logger@2.0.1
  - @prosopo/redis-client@1.0.27

## 3.15.2
### Patch Changes

- ec363e9: fix(provider): resolve origin sessionId to escalation when post-PoW route() escalates to image/puzzle
  
  When the decision machine's route() phase escalates the user from PoW to an image/puzzle captcha, `buildEscalation` mints a fresh session — but the originating session has already been consumed by the preceding /captcha/pow request. Widgets that didn't switch to the escalation sessionId on the next /captcha/* call (older bundled SDKs, hand-rolled wrappers, network-retry races, tab races) landed on NO_SESSION_FOUND. Production deploy of R1/R2 escalations at 18:39 UTC caused a 4.6× spike in CAPTCHA.NO_SESSION_FOUND (363/hr → 1,668/hr); rate dropped immediately once the routing artifact was deleted.
  
  Records an origin → escalation sessionId mapping in Redis at the moment `buildEscalation` creates the new session. On the next /captcha/* request, `isValidRequest` falls back to that mapping when `checkAndRemoveSession` returns null for the supplied sessionId, then invalidates the mapping (single-use). When Redis is unavailable the escalation still returns to the client unchanged — those deployments accept the widget must handle the new sessionId on its own.

## 3.15.1
### Patch Changes

- 9fe3c06: make util fn for mongoose connection config, standardise mongoose connections
- 11f1e8c: Replace vague logger scopes (empty strings, import.meta.url, generic "CLI") with structured colon-delimited names following the convention package:subsystem:action.
- Updated dependencies [dfb0c53]
- Updated dependencies [7ebb78f]
- Updated dependencies [7daea2e]
- Updated dependencies [849af99]
- Updated dependencies [a5ba27b]
- Updated dependencies [948d36b]
- Updated dependencies [41e0e11]
- Updated dependencies [11f1e8c]
- Updated dependencies [3c80664]
- Updated dependencies [b166037]
- Updated dependencies [1111ff2]
  - @prosopo/common@3.1.41
  - @prosopo/logger@2.0.0
  - @prosopo/user-access-policy@3.10.9
  - @prosopo/util@3.3.2
  - @prosopo/types@4.9.0
  - @prosopo/redis-client@1.0.26
  - @prosopo/types-database@4.11.1

## 3.15.0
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
  - @prosopo/types-database@4.11.0
  - @prosopo/user-access-policy@3.10.8

## 3.14.7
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
  - @prosopo/types-database@4.10.7
  - @prosopo/user-access-policy@3.10.7

## 3.14.6
### Patch Changes

- Updated dependencies [89ab6fc]
- Updated dependencies [0f3750b]
  - @prosopo/types@4.7.3
  - @prosopo/types-database@4.10.6
  - @prosopo/user-access-policy@3.10.6

## 3.14.5
### Patch Changes

- edcd450: Validate salt-encoded coords in PoW and puzzle verification and add a `CAPTCHA_INVALID_SALT` result reason. Invalid input now produces a disapproval rather than a partial write.
- Updated dependencies [e89860e]
- Updated dependencies [edcd450]
- Updated dependencies [5295c4b]
  - @prosopo/user-access-policy@3.10.5
  - @prosopo/util@3.3.1
  - @prosopo/types@4.7.2
  - @prosopo/types-database@4.10.5
  - @prosopo/logger@1.0.4
  - @prosopo/common@3.1.40
  - @prosopo/redis-client@1.0.25

## 3.14.4
### Patch Changes

- Updated dependencies [46fedf4]
  - @prosopo/types@4.7.1
  - @prosopo/types-database@4.10.4
  - @prosopo/user-access-policy@3.10.4

## 3.14.3
### Patch Changes

- Updated dependencies [3a46191]
- Updated dependencies [dde23e8]
  - @prosopo/types@4.7.0
  - @prosopo/types-database@4.10.3
  - @prosopo/user-access-policy@3.10.3

## 3.14.2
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
- 5f47c42: fix(database): widen `getSessionRecordBySessionId` projection so post-PoW routing escalations stop failing with `DATABASE.SESSION_STORE_FAILED`. The projection added in #2393 dropped `token`, `score`, `threshold`, `providerSelectEntropy`, `ipAddress`, etc., which `buildEscalation` forwards into a new session via `frictionlessManager.createSession`. With routing machines enabled for edge (2026-06-16) every escalation 500'd. Headers are now enumerated key-by-key so `headers.x-tls-clienthello` (multi-KB TLS ClientHello) stays out of the read.
- Updated dependencies [4626340]
- Updated dependencies [6962179]
  - @prosopo/types@4.6.1
  - @prosopo/types-database@4.10.2
  - @prosopo/user-access-policy@3.10.2

## 3.14.1
### Patch Changes

- 44eaebf: Fix `providedIp.lower` being persisted as BSON `Long` instead of `Decimal128` on `usercommitments`, which aborted the central-streaming sweep on a `CastError` and stopped *all* records from being streamed off the affected provider node.
  
  Three changes, each addressing one half of the regression introduced by #2681 ("lifecycle timestamps + submit→verify recency window"):
  
  - **provider.ts** — `updateDappUserCommitment` and `updatePuzzleCaptchaRecord` now branch between pipeline-form (`updateOne(filter, [{ $set: ... }])`) and ordinary `$set`. The pipeline form bypasses Mongoose schema casting, so a `bigint` IP half lands on disk as BSON Int64 (Long) rather than going through the `bigint → string → Decimal128` setter on `CompositeIpAddressRecordSchemaObj`. The pipeline form is only used when an `$ifNull` is genuinely required; the `imgCaptchaTasks` side-update call site only carries `providedIp`/`metadata`, so it now takes the ordinary path and the setter runs.
  - **captcha.ts** — `CaptchaDatabase.saveCaptchas` normalises `ipAddress` / `providedIp` composite-IP halves on each lean doc before the `bulkWrite`. `Model.bulkWrite` skips setters, so a Long-typed `lower` (whose unsigned value exceeds `Number.MAX_SAFE_INTEGER` — every IPv6 lower with bit 63 set) hits the Decimal128 caster raw and the ordered bulkWrite aborts the entire batch. Normalisation converts the Long via `Long.fromBits(low, high, /*unsigned*/ true).toString() → Decimal128`, matching what the original schema setter would have produced.
  - **types-database/provider.ts** — `CompositeIpAddressRecordSchemaObj.lower/upper` setters extracted into a shared `normaliseIpHalf` that also handles BSON `Long`. Defensive cover for the `updateOne`/`save`/`create` paths the streamer uses (those *do* run setters); does not run under `bulkWrite`, which is why the captcha.ts normalisation is also needed.
  
  Long-class checks use duck-typed `_bsontype === "Long"` rather than `instanceof Long` to stay robust against hoisting differences between the top-level `bson` import and the copy the MongoDB driver uses for deserialisation.
  
  Regression test under `packages/database/src/tests/integration/providedIpPipelineCast.integration.test.ts` pins both halves: ordinary `$set` writes Decimal128, `saveCaptchas` drains a Long-poisoned lean doc through to a clean Decimal128 at central, and a negative-control test keeps the underlying Mongoose pipeline-cast behaviour visible so a future regression on either side is unambiguous.
- Updated dependencies [55b1388]
- Updated dependencies [44eaebf]
  - @prosopo/util@3.3.0
  - @prosopo/types@4.6.0
  - @prosopo/types-database@4.10.1
  - @prosopo/logger@1.0.3
  - @prosopo/user-access-policy@3.10.1
  - @prosopo/common@3.1.39
  - @prosopo/redis-client@1.0.24

## 3.14.0
### Minor Changes

- 9b91e85: Log + persist access-policy block decisions. When `blockMiddleware` 401s a request, the inspector now emits a structured `"Access policy block"` log line carrying the matched rule's identity (`ruleHash`, `ruleType`, `ruleDescription`, `policyType`) and the request's user-scope (ja4 / ip / userAgent / userId / countryCode / asn), and writes a synthetic `Session` record with `blocked: true`, `deleted: true`, `reason: ACCESS_POLICY_BLOCK`, and the same rule fields surfaced on three new optional columns (`ruleHash`, `ruleType`, `ruleDescription`). Persistence is fire-and-forget and any Mongo failure is swallowed-and-logged so the 401 response is never delayed. The new fields are gated by `blocked: true` so legit sessions stay untouched, and two sparse indexes (`{siteKey, blocked, createdAt}`, `{ruleHash}`) keep the per-rule and per-client block aggregations the Traffic page will query off the existing sessions collection without bloating the index on normal traffic.

### Patch Changes

- Updated dependencies [9b91e85]
- Updated dependencies [c1c7998]
- Updated dependencies [c80a05b]
  - @prosopo/types@4.5.0
  - @prosopo/types-database@4.10.0
  - @prosopo/user-access-policy@3.10.0

## 3.13.12
### Patch Changes

- Updated dependencies [b520cd9]
  - @prosopo/user-access-policy@3.9.1
  - @prosopo/types-database@4.9.2

## 3.13.11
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
  - @prosopo/types-database@4.9.1

## 3.13.10
### Patch Changes

- Updated dependencies [2972def]
- Updated dependencies [bc3813d]
- Updated dependencies [4d05e3f]
  - @prosopo/types-database@4.9.0
  - @prosopo/types@4.4.0
  - @prosopo/user-access-policy@3.8.1

## 3.13.9
### Patch Changes

- Updated dependencies [2f459ce]
  - @prosopo/user-access-policy@3.8.0
  - @prosopo/types-database@4.8.2

## 3.13.8
### Patch Changes

- Updated dependencies [b03dad1]
  - @prosopo/types@4.3.1
  - @prosopo/types-database@4.8.1
  - @prosopo/user-access-policy@3.7.12

## 3.13.7
### Patch Changes

- Updated dependencies [a1d60db]
- Updated dependencies [2392aaf]
- Updated dependencies [97cf7bd]
- Updated dependencies [6ca1125]
- Updated dependencies [32a591b]
  - @prosopo/types@4.3.0
  - @prosopo/types-database@4.8.0
  - @prosopo/logger@1.0.2
  - @prosopo/util@3.2.15
  - @prosopo/common@3.1.38
  - @prosopo/user-access-policy@3.7.11
  - @prosopo/redis-client@1.0.23

## 3.13.6
### Patch Changes

- Updated dependencies [6c26669]
- Updated dependencies [f7f9ec5]
  - @prosopo/types@4.2.1
  - @prosopo/types-database@4.7.8
  - @prosopo/user-access-policy@3.7.10

## 3.13.5
### Patch Changes

- 0fd81af: Extract the logger into its own `@prosopo/logger` package, out of `@prosopo/common`. Consumers now import logger symbols from `@prosopo/logger`; `@prosopo/common` no longer re-exports them. Unused `@prosopo/common` dependencies pruned where the only usage was the logger.
- Updated dependencies [0fd81af]
  - @prosopo/common@3.1.37
  - @prosopo/logger@1.0.1
  - @prosopo/redis-client@1.0.22
  - @prosopo/types-database@4.7.7
  - @prosopo/user-access-policy@3.7.9

## 3.13.4
### Patch Changes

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
- Updated dependencies [cdbc5ed]
- Updated dependencies [4d9923e]
- Updated dependencies [20cae63]
- Updated dependencies [4d9923e]
  - @prosopo/types-database@4.7.6
  - @prosopo/types@4.2.0
  - @prosopo/user-access-policy@3.7.8

## 3.13.3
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
  - @prosopo/user-access-policy@3.7.7

## 3.13.2
### Patch Changes

- Updated dependencies [6567ce0]
- Updated dependencies [e2711ae]
- Updated dependencies [5786629]
- Updated dependencies [7e8cbb7]
  - @prosopo/util@3.2.14
  - @prosopo/types@4.1.3
  - @prosopo/types-database@4.7.4
  - @prosopo/user-access-policy@3.7.6
  - @prosopo/common@3.1.36
  - @prosopo/redis-client@1.0.21

## 3.13.1
### Patch Changes

- Updated dependencies [72a1218]
  - @prosopo/util@3.2.13
  - @prosopo/types@4.1.2
  - @prosopo/user-access-policy@3.7.5
  - @prosopo/types-database@4.7.3

## 3.13.0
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

- Updated dependencies [91958da]
  - @prosopo/types@4.1.1
  - @prosopo/common@3.1.35
  - @prosopo/types-database@4.7.2
  - @prosopo/user-access-policy@3.7.4
  - @prosopo/redis-client@1.0.20

## 3.12.1
### Patch Changes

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
- Updated dependencies [6a741ce]
  - @prosopo/types@4.1.0
  - @prosopo/types-database@4.7.1
  - @prosopo/user-access-policy@3.7.3

## 3.12.0
### Minor Changes

- d865319: Add puzzle captcha (drag-to-target challenge) as a new captcha type:
  provider endpoints, manager + widget package, types, demo pages, and
  a `puzzleTolerance` site setting.

### Patch Changes

- f9ea09d: Stop re-looking up the IP in `checkTrafficFilter` — read `record.ipInfo` instead
  
  Now that every captcha record carries the full `IPInfoResponse` (written by `ipInfoMiddleware` at request time), `checkTrafficFilter` no longer needs to call `ipInfoService.lookup(ip)` on the verify path. The function takes an `IPInfoResponse | undefined` directly and is no longer async — one fewer sidecar round-trip per verify call.
  
  - `checkTrafficFilter(ip, trafficFilter, ipInfoService, logger)` → `checkTrafficFilter(ipInfo, trafficFilter)`.
  - `serverVerifyPowCaptchaSolution`, `verifyImageCaptchaSolution`, and `serverVerifyPuzzleCaptchaSolution` (newly given a `trafficFilter` parameter to bring it to parity with the other two) read `challengeRecord.ipInfo` / `solution.ipInfo` by default, and only do a fresh `env.ipInfoService.lookup(ip)` when the dapp passed up the end user's current IP via the verify call — that's the "now" IP for filtering, and may differ from the IP that originally requested the captcha.
  - Existing unit tests (`checkTrafficFilter.unit.test.ts`) updated to the new shape; new MongoMemory roundtrip tests in `packages/database/src/tests/integration/ipInfoPersistence.integration.test.ts` prove the three captcha schemas (PoW / Puzzle / UserCommitment) actually persist + retrieve a full IPInfoResponse, and that the `{ ipInfo: { $exists: false } }` backfill query matches records missing the field.
  
  Paired with [captcha-private#3339](https://github.com/prosopo/captcha-private/pull/3339).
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
  - @prosopo/types-database@4.7.0
  - @prosopo/locale@3.2.2
  - @prosopo/util@3.2.12
  - @prosopo/common@3.1.34
  - @prosopo/user-access-policy@3.7.2
  - @prosopo/redis-client@1.0.19

## 3.11.0
### Minor Changes

- 33a6c57: Provider speed ups

### Patch Changes

- Updated dependencies [819ed95]
  - @prosopo/types-database@4.6.2
  - @prosopo/types@3.16.1
  - @prosopo/user-access-policy@3.7.1

## 3.10.2
### Patch Changes

- Updated dependencies [60ba3b1]
  - @prosopo/user-access-policy@3.7.0
  - @prosopo/types-database@4.6.1

## 3.10.1
### Patch Changes

- 942701b: Connection drop fix

## 3.10.0
### Minor Changes

- 74092d0: Stream data back to central for decisions

### Patch Changes

- Updated dependencies [74092d0]
  - @prosopo/types-database@4.6.0

## 3.9.18
### Patch Changes

- f6a4402: API endpoint for removing site keys
- Updated dependencies [f6a4402]
- Updated dependencies [99dfb44]
  - @prosopo/types-database@4.5.3
  - @prosopo/types@3.16.0
  - @prosopo/user-access-policy@3.6.24

## 3.9.17
### Patch Changes

- Updated dependencies [3e54c0a]
  - @prosopo/types@3.15.0
  - @prosopo/types-database@4.5.2
  - @prosopo/user-access-policy@3.6.23

## 3.9.16
### Patch Changes

- Updated dependencies [946a8ba]
- Updated dependencies [5614814]
- Updated dependencies [b94890c]
  - @prosopo/types-database@4.5.1
  - @prosopo/types@3.14.1
  - @prosopo/locale@3.2.1
  - @prosopo/common@3.1.33
  - @prosopo/user-access-policy@3.6.22
  - @prosopo/redis-client@1.0.18

## 3.9.15
### Patch Changes

- Updated dependencies [fc514dd]
- Updated dependencies [42650db]
  - @prosopo/types-database@4.5.0
  - @prosopo/locale@3.2.0
  - @prosopo/types@3.14.0
  - @prosopo/common@3.1.32
  - @prosopo/user-access-policy@3.6.21
  - @prosopo/redis-client@1.0.17

## 3.9.14
### Patch Changes

- Updated dependencies [4a9c518]
  - @prosopo/common@3.1.31
  - @prosopo/redis-client@1.0.16
  - @prosopo/types-database@4.4.14
  - @prosopo/user-access-policy@3.6.20

## 3.9.13
### Patch Changes

- Updated dependencies [a25dffa]
  - @prosopo/util@3.2.11
  - @prosopo/types@3.13.3
  - @prosopo/user-access-policy@3.6.19
  - @prosopo/types-database@4.4.13

## 3.9.12
### Patch Changes

- Updated dependencies [346edd7]
  - @prosopo/util@3.2.10
  - @prosopo/types@3.13.2
  - @prosopo/user-access-policy@3.6.18
  - @prosopo/types-database@4.4.12

## 3.9.11
### Patch Changes

- Updated dependencies [22bfee7]
  - @prosopo/util@3.2.9
  - @prosopo/types@3.13.1
  - @prosopo/user-access-policy@3.6.17
  - @prosopo/types-database@4.4.11

## 3.9.10
### Patch Changes

- Updated dependencies [e0fb3d6]
- Updated dependencies [e6d9553]
- Updated dependencies [f3f23e3]
  - @prosopo/util@3.2.8
  - @prosopo/types@3.13.0
  - @prosopo/user-access-policy@3.6.16
  - @prosopo/types-database@4.4.10

## 3.9.9
### Patch Changes

- e1ea65f: Better spam email domain checking
- c316257: Adding sync fo sessions wrt captcha status
- Updated dependencies [d5082a9]
- Updated dependencies [e1ea65f]
- Updated dependencies [c316257]
  - @prosopo/types@3.12.3
  - @prosopo/types-database@4.4.9
  - @prosopo/util@3.2.7
  - @prosopo/user-access-policy@3.6.15

## 3.9.8
### Patch Changes

- adb89a6: Disposable email checking
- Updated dependencies [adb89a6]
  - @prosopo/types-database@4.4.8
  - @prosopo/locale@3.1.29
  - @prosopo/types@3.12.2
  - @prosopo/common@3.1.30
  - @prosopo/user-access-policy@3.6.14
  - @prosopo/redis-client@1.0.15

## 3.9.7
### Patch Changes

- Updated dependencies [c5ee492]
- Updated dependencies [a90eb54]
  - @prosopo/common@3.1.29
  - @prosopo/types-database@4.4.7
  - @prosopo/types@3.12.1
  - @prosopo/redis-client@1.0.14
  - @prosopo/user-access-policy@3.6.13

## 3.9.6
### Patch Changes

- Updated dependencies [676c5f2]
- Updated dependencies [feaca02]
  - @prosopo/types@3.12.0
  - @prosopo/types-database@4.4.6
  - @prosopo/user-access-policy@3.6.12

## 3.9.5
### Patch Changes

- Updated dependencies [8148587]
  - @prosopo/types-database@4.4.5
  - @prosopo/types@3.11.1
  - @prosopo/user-access-policy@3.6.11

## 3.9.4
### Patch Changes

- Updated dependencies [90033e9]
  - @prosopo/types-database@4.4.4

## 3.9.3
### Patch Changes

- Updated dependencies [7f6ffc5]
  - @prosopo/types@3.11.0
  - @prosopo/types-database@4.4.3
  - @prosopo/user-access-policy@3.6.10

## 3.9.2
### Patch Changes

- 93fa086: Add decision engine endpoints
- Updated dependencies [93fa086]
  - @prosopo/types-database@4.4.2
  - @prosopo/types@3.10.2
  - @prosopo/user-access-policy@3.6.9

## 3.9.1
### Patch Changes

- Updated dependencies [cde7550]
  - @prosopo/types-database@4.4.1
  - @prosopo/types@3.10.1
  - @prosopo/user-access-policy@3.6.8

## 3.9.0
### Minor Changes

- ad6d622: Separate types from mongoose schemas to avoid bundling mongoose in frontend

### Patch Changes

- ced9f41: Fix incorrect projection
- fa95c5f: zod types for db records
- Updated dependencies [ad6d622]
- Updated dependencies [fa95c5f]
  - @prosopo/types-database@4.4.0
  - @prosopo/types@3.10.0
  - @prosopo/user-access-policy@3.6.7

## 3.8.0
### Minor Changes

- d329e63: Use projections to speed up queries

### Patch Changes

- Updated dependencies [ff58a70]
  - @prosopo/types@3.9.0
  - @prosopo/types-database@4.3.1
  - @prosopo/user-access-policy@3.6.6

## 3.7.0
### Minor Changes

- 3feeea4: Store geolocation. Remove pending image captcha collection

### Patch Changes

- Updated dependencies [3feeea4]
  - @prosopo/types-database@4.3.0

## 3.6.12
### Patch Changes

- Updated dependencies [4c08158]
- Updated dependencies [d2431cd]
  - @prosopo/types-database@4.2.4
  - @prosopo/types@3.8.4
  - @prosopo/user-access-policy@3.6.5

## 3.6.11
### Patch Changes

- Updated dependencies [8dad7f3]
  - @prosopo/types-database@4.2.3

## 3.6.10
### Patch Changes

- Updated dependencies [bd6995b]
  - @prosopo/user-access-policy@3.6.4
  - @prosopo/types@3.8.3
  - @prosopo/types-database@4.2.2

## 3.6.9
### Patch Changes

- Updated dependencies [9633e58]
  - @prosopo/types-database@4.2.1
  - @prosopo/types@3.8.2
  - @prosopo/user-access-policy@3.6.3

## 3.6.8
### Patch Changes

- f52a5c1: Adding decision machine to provider for behavior detection
- Updated dependencies [f52a5c1]
- Updated dependencies [4299cae]
  - @prosopo/types-database@4.2.0
  - @prosopo/types@3.8.1
  - @prosopo/user-access-policy@3.6.2

## 3.6.7
### Patch Changes

- Updated dependencies [ed87b6f]
  - @prosopo/user-access-policy@3.6.1
  - @prosopo/types-database@4.1.6

## 3.6.6
### Patch Changes

- 3acc333: Update pow record at verify
- 0a38892: feat/cross-os-testing
- a8faa9a: bump license year
- 3acc333: Release 3.3.0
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
  - @prosopo/types-database@4.1.5
  - @prosopo/types@3.8.0
  - @prosopo/user-access-policy@3.6.0
  - @prosopo/redis-client@1.0.13
  - @prosopo/common@3.1.28
  - @prosopo/locale@3.1.28

## 3.6.5
### Patch Changes

- Updated dependencies [378a896]
- Updated dependencies [90fddd8]
  - @prosopo/user-access-policy@3.5.37
  - @prosopo/types-database@4.1.4

## 3.6.4
### Patch Changes

- Updated dependencies [7c475dc]
  - @prosopo/user-access-policy@3.5.36
  - @prosopo/types-database@4.1.3

## 3.6.3
### Patch Changes

- 9ab5f11: Remove ts-ignore for package bump

## 3.6.2
### Patch Changes

- Updated dependencies [141e462]
  - @prosopo/types@3.7.2
  - @prosopo/types-database@4.1.2
  - @prosopo/user-access-policy@3.5.35

## 3.6.1
### Patch Changes

- 345b25b: pow coord
- Updated dependencies [345b25b]
  - @prosopo/types-database@4.1.1
  - @prosopo/types@3.7.1
  - @prosopo/user-access-policy@3.5.34

## 3.6.0
### Minor Changes

- ce70a2b: Add context-aware entropy calculation for WebView and default contexts
  
  - Added ContextType enum to distinguish between WebView and default browser contexts
  - Implemented context-specific entropy calculation and storage
  - Created clientContextEntropy collection with automatic timestamp management
  - Removed legacy clientEntropy table in favor of context-specific approach
  - Added helper functions for context determination and threshold retrieval
  - Included comprehensive unit tests for context validation logic

### Patch Changes

- Updated dependencies [ce70a2b]
- Updated dependencies [c2b940f]
- Updated dependencies [f6b5094]
- Updated dependencies [e01227b]
  - @prosopo/types@3.7.0
  - @prosopo/types-database@4.1.0
  - @prosopo/locale@3.1.27
  - @prosopo/common@3.1.27
  - @prosopo/user-access-policy@3.5.33
  - @prosopo/redis-client@1.0.12

## 3.5.6
### Patch Changes

- 7d5eb3f: bump
- Updated dependencies [7d5eb3f]
  - @prosopo/common@3.1.26
  - @prosopo/locale@3.1.26
  - @prosopo/redis-client@1.0.11
  - @prosopo/types@3.6.4
  - @prosopo/types-database@4.0.6
  - @prosopo/user-access-policy@3.5.32

## 3.5.5
### Patch Changes

- 93d92a7: little bump for publish all
- Updated dependencies [93d92a7]
  - @prosopo/common@3.1.25
  - @prosopo/locale@3.1.25
  - @prosopo/redis-client@1.0.10
  - @prosopo/types@3.6.3
  - @prosopo/types-database@4.0.5
  - @prosopo/user-access-policy@3.5.31

## 3.5.4
### Patch Changes

- 8ee8434: bump node engines to 24 and npm version to 11
- cfee479: make @prosopo/config a dev dep
- Updated dependencies [8ee8434]
- Updated dependencies [cfee479]
  - @prosopo/user-access-policy@3.5.30
  - @prosopo/types-database@4.0.4
  - @prosopo/redis-client@1.0.9
  - @prosopo/common@3.1.24
  - @prosopo/locale@3.1.24
  - @prosopo/types@3.6.2

## 3.5.3
### Patch Changes

- e926831: mega mini bump for all to trigger publish all
- Updated dependencies [e926831]
  - @prosopo/config@3.1.23
  - @prosopo/common@3.1.23
  - @prosopo/locale@3.1.23
  - @prosopo/redis-client@1.0.8
  - @prosopo/types@3.6.1
  - @prosopo/types-database@4.0.3
  - @prosopo/user-access-policy@3.5.29

## 3.5.2
### Patch Changes

- Updated dependencies [0a9887c]
  - @prosopo/types-database@4.0.2

## 3.5.1
### Patch Changes

- Updated dependencies [3e5d80a]
  - @prosopo/types-database@4.0.1

## 3.5.0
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
- Updated dependencies [55a64c6]
- Updated dependencies [8ce9205]
- Updated dependencies [df79c03]
- Updated dependencies [8f22479]
- Updated dependencies [b6e98b2]
- Updated dependencies [55a64c6]
  - @prosopo/user-access-policy@3.5.28
  - @prosopo/types@3.6.0
  - @prosopo/types-database@4.0.0
  - @prosopo/redis-client@1.0.7
  - @prosopo/common@3.1.22
  - @prosopo/locale@3.1.22
  - @prosopo/config@3.1.22

## 3.4.13
### Patch Changes

- Updated dependencies [8f1773a]
  - @prosopo/types@3.5.11
  - @prosopo/types-database@3.3.13
  - @prosopo/user-access-policy@3.5.27

## 3.4.12
### Patch Changes

- Updated dependencies [cb8ab85]
  - @prosopo/types-database@3.3.12
  - @prosopo/types@3.5.10
  - @prosopo/user-access-policy@3.5.26

## 3.4.11
### Patch Changes

- 43907e8: Convert timestamp fields from numbers to Date objects throughout codebase
- b4639ec: Merge frictionless tokens into sessions
- Updated dependencies [43907e8]
- Updated dependencies [b4639ec]
- Updated dependencies [005ce66]
- Updated dependencies [7101036]
  - @prosopo/types-database@3.3.11
  - @prosopo/types@3.5.9
  - @prosopo/user-access-policy@3.5.25

## 3.4.10
### Patch Changes

- Updated dependencies [b10a65f]
- Updated dependencies [e5c259d]
- Updated dependencies [6420187]
  - @prosopo/types-database@3.3.10
  - @prosopo/types@3.5.8
  - @prosopo/user-access-policy@3.5.24

## 3.4.9
### Patch Changes

- b8185a4: feat/uap-rules-syncer
- Updated dependencies [c9d8fdf]
- Updated dependencies [b8185a4]
- Updated dependencies [3a027ef]
- Updated dependencies [3a027ef]
  - @prosopo/user-access-policy@3.5.23
  - @prosopo/common@3.1.21
  - @prosopo/config@3.1.21
  - @prosopo/types-database@3.3.9
  - @prosopo/redis-client@1.0.6
  - @prosopo/locale@3.1.21
  - @prosopo/types@3.5.7

## 3.4.8
### Patch Changes

- Updated dependencies [5d11a81]
  - @prosopo/types@3.5.6
  - @prosopo/types-database@3.3.8
  - @prosopo/user-access-policy@3.5.22

## 3.4.7
### Patch Changes

- Updated dependencies [494c5a8]
  - @prosopo/types-database@3.3.7
  - @prosopo/types@3.5.5
  - @prosopo/user-access-policy@3.5.21

## 3.4.6
### Patch Changes

- Updated dependencies [08ff50f]
- Updated dependencies [08ff50f]
  - @prosopo/types-database@3.3.6
  - @prosopo/types@3.5.4
  - @prosopo/user-access-policy@3.5.20

## 3.4.5
### Patch Changes

- Updated dependencies [1e3a838]
  - @prosopo/config@3.1.20
  - @prosopo/common@3.1.20
  - @prosopo/locale@3.1.20
  - @prosopo/redis-client@1.0.5
  - @prosopo/types@3.5.3
  - @prosopo/types-database@3.3.5
  - @prosopo/user-access-policy@3.5.19

## 3.4.4
### Patch Changes

- 5659b24: Release 3.4.4
- Updated dependencies [f912439]
- Updated dependencies [5659b24]
  - @prosopo/common@3.1.19
  - @prosopo/user-access-policy@3.5.18
  - @prosopo/types-database@3.3.4
  - @prosopo/redis-client@1.0.4
  - @prosopo/locale@3.1.19
  - @prosopo/types@3.5.2
  - @prosopo/config@3.1.19

## 3.4.3
### Patch Changes

- c72ecbd: Reduce noisy logs
- 50c4120: Release 3.4.3
- Updated dependencies [52cd544]
- Updated dependencies [b117ba3]
- Updated dependencies [50c4120]
  - @prosopo/types@3.5.1
  - @prosopo/user-access-policy@3.5.17
  - @prosopo/types-database@3.3.3
  - @prosopo/redis-client@1.0.3
  - @prosopo/common@3.1.18
  - @prosopo/locale@3.1.18
  - @prosopo/config@3.1.18

## 3.4.2
### Patch Changes

- 618703f: Release 3.4.2
- Updated dependencies [618703f]
- Updated dependencies [e20ad6b]
  - @prosopo/user-access-policy@3.5.16
  - @prosopo/types-database@3.3.2
  - @prosopo/redis-client@1.0.2
  - @prosopo/common@3.1.17
  - @prosopo/locale@3.1.17
  - @prosopo/types@3.5.0
  - @prosopo/config@3.1.17

## 3.4.1
### Patch Changes

- 11303d9: feat/pluggable-redis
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
  - @prosopo/redis-client@1.0.1
  - @prosopo/types-database@3.3.1
  - @prosopo/common@3.1.16
  - @prosopo/locale@3.1.16
  - @prosopo/types@3.4.1
  - @prosopo/config@3.1.16

## 3.4.0
### Minor Changes

- 6768f14: Update salt

### Patch Changes

- f3f7aec: Release 3.4.0
- Updated dependencies [f3f7aec]
- Updated dependencies [6768f14]
  - @prosopo/user-access-policy@3.5.14
  - @prosopo/types-database@3.3.0
  - @prosopo/common@3.1.15
  - @prosopo/locale@3.1.15
  - @prosopo/types@3.4.0
  - @prosopo/config@3.1.15

## 3.3.2
### Patch Changes

- Release 3.3.1
- 0824221: Release 3.2.4
- Updated dependencies [97edf3f]
- Updated dependencies
- Updated dependencies [0824221]
  - @prosopo/types@3.3.0
  - @prosopo/user-access-policy@3.5.13
  - @prosopo/types-database@3.2.2
  - @prosopo/common@3.1.14
  - @prosopo/locale@3.1.14
  - @prosopo/config@3.1.14

## 3.3.1
### Patch Changes

- 5137f01: Update pow record at verify
- 008d112: Release 3.3.0
- Updated dependencies [5137f01]
- Updated dependencies [0555cd8]
- Updated dependencies [509be28]
- Updated dependencies [008d112]
  - @prosopo/types-database@3.2.1
  - @prosopo/types@3.2.1
  - @prosopo/user-access-policy@3.5.12
  - @prosopo/common@3.1.13
  - @prosopo/locale@3.1.13
  - @prosopo/config@3.1.13

## 3.3.0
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
  - @prosopo/types@3.2.0
  - @prosopo/user-access-policy@3.5.11
  - @prosopo/common@3.1.12
  - @prosopo/locale@3.1.12
  - @prosopo/config@3.1.12

## 3.2.4
### Patch Changes

- 1a23649: Release 3.2.3
- Updated dependencies [0d1a33e]
- Updated dependencies [0d1a33e]
- Updated dependencies [1a23649]
  - @prosopo/types-database@3.1.5
  - @prosopo/locale@3.1.11
  - @prosopo/types@3.1.4
  - @prosopo/user-access-policy@3.5.10
  - @prosopo/common@3.1.11
  - @prosopo/config@3.1.11

## 3.2.3
### Patch Changes

- 657a827: Release 3.2.2
- Updated dependencies [a8a9251]
- Updated dependencies [657a827]
  - @prosopo/types-database@3.1.4
  - @prosopo/user-access-policy@3.5.9
  - @prosopo/common@3.1.10
  - @prosopo/locale@3.1.10
  - @prosopo/types@3.1.3
  - @prosopo/config@3.1.10

## 3.2.2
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
  - @prosopo/types-database@3.1.3
  - @prosopo/common@3.1.9
  - @prosopo/locale@3.1.9
  - @prosopo/types@3.1.2
  - @prosopo/config@3.1.9

## 3.2.1
### Patch Changes

- 6fe8570: Release 3.2.0
- Updated dependencies [1f980c4]
- Updated dependencies [6fe8570]
  - @prosopo/types@3.1.1
  - @prosopo/user-access-policy@3.5.7
  - @prosopo/types-database@3.1.2
  - @prosopo/common@3.1.8
  - @prosopo/locale@3.1.8
  - @prosopo/config@3.1.8

## 3.2.0
### Minor Changes

- 8bdc7f0: Using detector to select provider

### Patch Changes

- f304be9: Release 3.1.13
- Updated dependencies [f304be9]
- Updated dependencies [8bdc7f0]
  - @prosopo/user-access-policy@3.5.6
  - @prosopo/types-database@3.1.1
  - @prosopo/common@3.1.7
  - @prosopo/locale@3.1.7
  - @prosopo/types@3.1.0
  - @prosopo/config@3.1.7

## 3.1.0
### Minor Changes

- 9b92339: fix/ipv6-in-captcha-flow

### Patch Changes

- a07db04: Release 3.1.12
- Updated dependencies [9b92339]
- Updated dependencies [9eed772]
- Updated dependencies [a07db04]
  - @prosopo/types-database@3.1.0
  - @prosopo/config@3.1.6
  - @prosopo/user-access-policy@3.5.5
  - @prosopo/common@3.1.6
  - @prosopo/locale@3.1.6
  - @prosopo/types@3.0.10

## 3.0.19
### Patch Changes

- e64160c: The way mongo memory server works has changed
- Updated dependencies [553025d]
  - @prosopo/user-access-policy@3.5.4
  - @prosopo/types-database@3.0.19

## 3.0.18
### Patch Changes

- 6960643: lint detect missing and unneccessary imports
- Updated dependencies [d8e855c]
- Updated dependencies [6960643]
  - @prosopo/types-database@3.0.18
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
  - @prosopo/types-database@3.0.17
  - @prosopo/user-access-policy@3.5.2

## 3.0.16
### Patch Changes

- 1f3a02f: Release 3.1.8
- Updated dependencies [1f3a02f]
  - @prosopo/user-access-policy@3.5.1
  - @prosopo/types-database@3.0.16

## 3.0.15
### Patch Changes

- Updated dependencies [e0628d9]
  - @prosopo/user-access-policy@3.5.0
  - @prosopo/types-database@3.0.15

## 3.0.14
### Patch Changes

- Updated dependencies [44ffda2]
- Updated dependencies [a49b538]
- Updated dependencies [e090e2f]
  - @prosopo/config@3.1.4
  - @prosopo/user-access-policy@3.4.1
  - @prosopo/common@3.1.3
  - @prosopo/types@3.0.7
  - @prosopo/types-database@3.0.14

## 3.0.13
### Patch Changes

- 828066d: remove empty test npm scripts, add missing npm test scripts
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
  - @prosopo/types-database@3.0.13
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
  - @prosopo/types-database@3.0.12
  - @prosopo/common@3.1.1
  - @prosopo/types@3.0.5
  - @prosopo/config@3.1.2

## 3.0.11
### Patch Changes

- 625fef8: ua parsing
- Updated dependencies [625fef8]
  - @prosopo/types-database@3.0.11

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
  - @prosopo/types-database@3.0.10
  - @prosopo/common@3.1.0
  - @prosopo/config@3.1.1

## 3.0.9
### Patch Changes

- Updated dependencies [b7c3258]
  - @prosopo/user-access-policy@3.3.0
  - @prosopo/types-database@3.0.9

## 3.0.8
### Patch Changes

- Updated dependencies [cdf7c29]
  - @prosopo/user-access-policy@3.2.1
  - @prosopo/types-database@3.0.8

## 3.0.7
### Patch Changes

- Updated dependencies [a7164ce]
  - @prosopo/user-access-policy@3.2.0
  - @prosopo/types-database@3.0.7

## 3.0.6
### Patch Changes

- b0d7207: Types for proper rotation
- Updated dependencies [b0d7207]
  - @prosopo/types-database@3.0.6
  - @prosopo/types@3.0.3
  - @prosopo/user-access-policy@3.1.5

## 3.0.5
### Patch Changes

- Updated dependencies [745cc89]
  - @prosopo/config@3.1.0
  - @prosopo/types-database@3.0.5
  - @prosopo/user-access-policy@3.1.4

## 3.0.4
### Patch Changes

- Updated dependencies [5619b4b]
  - @prosopo/config@3.0.1
  - @prosopo/types-database@3.0.4
  - @prosopo/user-access-policy@3.1.3

## 3.0.3
### Patch Changes

- f682f0c: Moving type and fixing i18n config
- Updated dependencies [f682f0c]
  - @prosopo/types-database@3.0.3
  - @prosopo/types@3.0.2
  - @prosopo/common@3.0.2
  - @prosopo/user-access-policy@3.1.2

## 3.0.2
### Patch Changes

  - @prosopo/common@3.0.1
  - @prosopo/types@3.0.1
  - @prosopo/types-database@3.0.2
  - @prosopo/user-access-policy@3.1.1

## 3.0.1
### Patch Changes

- Updated dependencies [913f2a6]
  - @prosopo/user-access-policy@3.1.0
  - @prosopo/types-database@3.0.1

## 3.0.0
### Major Changes

- 64b5bcd: Access Controls

### Patch Changes

- Updated dependencies [64b5bcd]
  - @prosopo/user-access-policy@3.0.0
  - @prosopo/types-database@3.0.0
  - @prosopo/common@3.0.0
  - @prosopo/types@3.0.0
  - @prosopo/config@3.0.0

## 2.6.9
### Patch Changes

- Updated dependencies [aee3efe]
  - @prosopo/types@2.10.0
  - @prosopo/types-database@2.7.6
  - @prosopo/user-access-policy@2.6.8

## 2.6.8
### Patch Changes

- 86c22b8: structured logging
- Updated dependencies [86c22b8]
  - @prosopo/user-access-policy@2.6.7
  - @prosopo/types-database@2.7.5
  - @prosopo/common@2.7.2
  - @prosopo/types@2.9.1
  - @prosopo/config@2.6.1

## 2.6.7
### Patch Changes

- Updated dependencies [30bb383]
  - @prosopo/types@2.9.0
  - @prosopo/common@2.7.1
  - @prosopo/types-database@2.7.4
  - @prosopo/user-access-policy@2.6.6

## 2.6.6
### Patch Changes

- Updated dependencies [8f0644a]
  - @prosopo/common@2.7.0
  - @prosopo/types@2.8.0
  - @prosopo/types-database@2.7.3
  - @prosopo/user-access-policy@2.6.5

## 2.6.5

### Patch Changes

- Updated dependencies [04cc7ee]
  - @prosopo/common@2.6.1
  - @prosopo/types@2.7.1
  - @prosopo/types-database@2.7.2
  - @prosopo/user-access-policy@2.6.4

## 2.6.4

### Patch Changes

- Updated dependencies [6e1aef6]
  - @prosopo/types@2.7.0
  - @prosopo/types-database@2.7.1
  - @prosopo/user-access-policy@2.6.3

## 2.6.3

### Patch Changes

- Updated dependencies [cf59998]
  - @prosopo/types-database@2.7.0

## 2.6.2

### Patch Changes

- Updated dependencies [6ff193a]
  - @prosopo/types@2.6.2
  - @prosopo/types-database@2.6.2
  - @prosopo/user-access-policy@2.6.2

## 2.6.1

### Patch Changes

- 52feffc: Adjustable difficulty img captcha
- Updated dependencies [52feffc]
  - @prosopo/types-database@2.6.1
  - @prosopo/types@2.6.1
  - @prosopo/user-access-policy@2.6.1

## 2.6.0

### Minor Changes

- a0bfc8a: bump all pkg versions since independent versioning applied

### Patch Changes

- Updated dependencies [a0bfc8a]
  - @prosopo/config@2.6.0
  - @prosopo/common@2.6.0
  - @prosopo/types@2.6.0
  - @prosopo/types-database@2.6.0
  - @prosopo/user-access-policy@2.6.0
