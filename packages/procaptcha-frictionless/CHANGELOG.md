# @prosopo/procaptcha-frictionless

## 2.26.30
### Patch Changes

- 7b8e109: When the widget cannot start its bot detector, it now says why. The frictionless request that goes out with an empty token carries the step that failed (the bundle request, a response with no bundle, or the page refusing to run the bundle), the error message, and any Content-Security-Policy directive the page reported blocking it. The provider stores this on the session.
  
  Before this, a site whose page stopped the detector loading looked the same as a client that skipped it on purpose. Its visitors got an image captcha on every visit with no behaviour data, and the only trace of the cause was in each visitor's browser console.
- Updated dependencies [7b8e109]
- Updated dependencies [355efd3]
- Updated dependencies [070a7ed]
  - @prosopo/types@5.42.5
  - @prosopo/api@4.13.7
  - @prosopo/procaptcha-puzzle@2.18.39
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.45
  - @prosopo/procaptcha-audio@0.3.39
  - @prosopo/procaptcha-common@2.25.6
  - @prosopo/procaptcha-icon-order@0.4.29
  - @prosopo/procaptcha-pow@2.14.47
  - @prosopo/procaptcha-react@2.14.58
  - @prosopo/widget-skeleton@2.11.14
  - @prosopo/locale@3.14.9

## 2.26.29
### Patch Changes

- Updated dependencies [8656ae9]
- Updated dependencies [37ff30a]
  - @prosopo/types@5.42.4
  - @prosopo/api@4.13.6
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.44
  - @prosopo/procaptcha-audio@0.3.38
  - @prosopo/procaptcha-common@2.25.5
  - @prosopo/procaptcha-icon-order@0.4.28
  - @prosopo/procaptcha-pow@2.14.46
  - @prosopo/procaptcha-puzzle@2.18.38
  - @prosopo/procaptcha-react@2.14.57
  - @prosopo/widget-skeleton@2.11.13

## 2.26.28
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
  - @prosopo/api@4.13.5
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.43
  - @prosopo/procaptcha-audio@0.3.37
  - @prosopo/procaptcha-common@2.25.4
  - @prosopo/procaptcha-icon-order@0.4.27
  - @prosopo/procaptcha-pow@2.14.45
  - @prosopo/procaptcha-puzzle@2.18.37
  - @prosopo/procaptcha-react@2.14.56
  - @prosopo/widget-skeleton@2.11.12

## 2.26.27
### Patch Changes

- Updated dependencies [0d40796]
  - @prosopo/types@5.42.2
  - @prosopo/api@4.13.4
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.42
  - @prosopo/procaptcha-audio@0.3.36
  - @prosopo/procaptcha-common@2.25.3
  - @prosopo/procaptcha-icon-order@0.4.26
  - @prosopo/procaptcha-pow@2.14.44
  - @prosopo/procaptcha-puzzle@2.18.36
  - @prosopo/procaptcha-react@2.14.55
  - @prosopo/widget-skeleton@2.11.11

## 2.26.26
### Patch Changes

- Updated dependencies [de615ad]
- Updated dependencies [4d89269]
  - @prosopo/procaptcha-puzzle@2.18.35
  - @prosopo/types@5.42.1
  - @prosopo/api@4.13.3
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.41
  - @prosopo/procaptcha-audio@0.3.35
  - @prosopo/procaptcha-common@2.25.2
  - @prosopo/procaptcha-icon-order@0.4.25
  - @prosopo/procaptcha-pow@2.14.43
  - @prosopo/procaptcha-react@2.14.54
  - @prosopo/widget-skeleton@2.11.10

## 2.26.25
### Patch Changes

- Updated dependencies [abda5b1]
  - @prosopo/procaptcha-puzzle@2.18.34
  - @prosopo/types@5.42.0
  - @prosopo/api@4.13.2
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.40
  - @prosopo/procaptcha-audio@0.3.34
  - @prosopo/procaptcha-common@2.25.1
  - @prosopo/procaptcha-icon-order@0.4.24
  - @prosopo/procaptcha-pow@2.14.42
  - @prosopo/procaptcha-react@2.14.53
  - @prosopo/widget-skeleton@2.11.9

## 2.26.24
### Patch Changes

- 81c3d08: Every captcha widget now notes in the page's input record when a challenge opens and when its answer is sent. The puzzle also notes when the piece is picked up, moved by a key and let go. So the provider can read a puzzle or icon-order trail from that record, and it stops storing the separate trail when the record already has it. Widgets still send the separate trail for now, so older providers keep working.
  
  The provider now stores only the part of the input record that an earlier answer from the same page has not already sent.
- Updated dependencies [81c3d08]
  - @prosopo/types@5.41.0
  - @prosopo/procaptcha-common@2.25.0
  - @prosopo/procaptcha-puzzle@2.18.33
  - @prosopo/procaptcha-icon-order@0.4.23
  - @prosopo/procaptcha-pow@2.14.41
  - @prosopo/procaptcha-audio@0.3.33
  - @prosopo/api@4.13.1
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.39
  - @prosopo/procaptcha-react@2.14.52
  - @prosopo/widget-skeleton@2.11.8

## 2.26.23
### Patch Changes

- Updated dependencies [8ca5d33]
- Updated dependencies [b97a415]
  - @prosopo/procaptcha-common@2.24.3
  - @prosopo/procaptcha-puzzle@2.18.32
  - @prosopo/procaptcha-icon-order@0.4.22
  - @prosopo/procaptcha-audio@0.3.32
  - @prosopo/procaptcha-pow@2.14.40
  - @prosopo/procaptcha-react@2.14.51

## 2.26.22
### Patch Changes

- Updated dependencies [7737f83]
  - @prosopo/types@5.40.0
  - @prosopo/api@4.13.0
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.38
  - @prosopo/procaptcha-audio@0.3.31
  - @prosopo/procaptcha-common@2.24.2
  - @prosopo/procaptcha-icon-order@0.4.21
  - @prosopo/procaptcha-pow@2.14.39
  - @prosopo/procaptcha-puzzle@2.18.31
  - @prosopo/procaptcha-react@2.14.50
  - @prosopo/widget-skeleton@2.11.7

## 2.26.21
### Patch Changes

- Updated dependencies [a7b2c42]
- Updated dependencies [f5d1c3d]
- Updated dependencies [9aca715]
  - @prosopo/types@5.39.0
  - @prosopo/api@4.12.1
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.37
  - @prosopo/procaptcha-audio@0.3.30
  - @prosopo/procaptcha-common@2.24.1
  - @prosopo/procaptcha-icon-order@0.4.20
  - @prosopo/procaptcha-pow@2.14.38
  - @prosopo/procaptcha-puzzle@2.18.30
  - @prosopo/procaptcha-react@2.14.49
  - @prosopo/widget-skeleton@2.11.6

## 2.26.20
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
  - @prosopo/procaptcha-puzzle@2.18.29
  - @prosopo/procaptcha-common@2.24.0
  - @prosopo/procaptcha-pow@2.14.37
  - @prosopo/procaptcha-icon-order@0.4.19
  - @prosopo/procaptcha-audio@0.3.29
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.36
  - @prosopo/procaptcha-react@2.14.48
  - @prosopo/widget-skeleton@2.11.5

## 2.26.19
### Patch Changes

- Updated dependencies [a030b7b]
  - @prosopo/fingerprint@2.8.35
  - @prosopo/procaptcha-pow@2.14.36
  - @prosopo/procaptcha-common@2.23.28
  - @prosopo/procaptcha-audio@0.3.28
  - @prosopo/procaptcha-icon-order@0.4.18
  - @prosopo/procaptcha-puzzle@2.18.28
  - @prosopo/procaptcha-react@2.14.47

## 2.26.18
### Patch Changes

- Updated dependencies [7735f1b]
- Updated dependencies [26150e5]
- Updated dependencies [256d73d]
- Updated dependencies [4e10911]
  - @prosopo/procaptcha-common@2.23.27
  - @prosopo/types@5.37.0
  - @prosopo/widget-skeleton@2.11.4
  - @prosopo/procaptcha-audio@0.3.27
  - @prosopo/procaptcha-icon-order@0.4.17
  - @prosopo/procaptcha-pow@2.14.35
  - @prosopo/procaptcha-puzzle@2.18.27
  - @prosopo/procaptcha-react@2.14.46
  - @prosopo/api@4.11.14
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.34
  - @prosopo/locale@3.14.8

## 2.26.17
### Patch Changes

- Updated dependencies [175bdf0]
- Updated dependencies [fbf5921]
- Updated dependencies [663539c]
  - @prosopo/fingerprint@2.8.33
  - @prosopo/types@5.36.0
  - @prosopo/procaptcha-pow@2.14.34
  - @prosopo/api@4.11.13
  - @prosopo/common@3.3.2
  - @prosopo/procaptcha-audio@0.3.26
  - @prosopo/procaptcha-common@2.23.26
  - @prosopo/procaptcha-icon-order@0.4.16
  - @prosopo/procaptcha-puzzle@2.18.26
  - @prosopo/procaptcha-react@2.14.45
  - @prosopo/widget-skeleton@2.11.3
  - @prosopo/locale@3.14.7

## 2.26.16
### Patch Changes

- Updated dependencies [121fe70]
- Updated dependencies [1e3f6c3]
- Updated dependencies [91be3de]
- Updated dependencies [acdbc58]
- Updated dependencies [db707a9]
  - @prosopo/widget-skeleton@2.11.2
  - @prosopo/types@5.35.0
  - @prosopo/fingerprint@2.8.32
  - @prosopo/procaptcha-audio@0.3.25
  - @prosopo/procaptcha-icon-order@0.4.15
  - @prosopo/procaptcha-pow@2.14.33
  - @prosopo/procaptcha-puzzle@2.18.25
  - @prosopo/procaptcha-common@2.23.25
  - @prosopo/procaptcha-react@2.14.44
  - @prosopo/api@4.11.12
  - @prosopo/common@3.3.2
  - @prosopo/locale@3.14.6

## 2.26.15
### Patch Changes

- ce42739: After the widget is reset, the next solve now includes what the visitor did on the page before the reset. The widget also stops the previous detector's listeners when it starts a new one.
- Updated dependencies [b1c88ca]
- Updated dependencies [efd8f27]
- Updated dependencies [1f0cf4f]
- Updated dependencies [45944f7]
- Updated dependencies [5998160]
- Updated dependencies [793fe2a]
- Updated dependencies [ce42739]
  - @prosopo/types@5.34.0
  - @prosopo/procaptcha-common@2.23.24
  - @prosopo/api@4.11.11
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.31
  - @prosopo/procaptcha-audio@0.3.24
  - @prosopo/procaptcha-icon-order@0.4.14
  - @prosopo/procaptcha-pow@2.14.32
  - @prosopo/procaptcha-puzzle@2.18.24
  - @prosopo/procaptcha-react@2.14.43
  - @prosopo/widget-skeleton@2.11.1
  - @prosopo/locale@3.14.5

## 2.26.14
### Patch Changes

- 2d029db: Sites can now style the widget with their own colours, square or rounded corners, and their own font. Set `palette`, `shape` and `font` in the render options, or use the `data-palette-*` (for example `data-palette-primary`), `data-shape` and `data-font` attributes. All the other colours the widget needs are worked out from the primary colour. Colours that are not hex and fonts that could break the stylesheet are ignored, and the default look is used instead. The Prosopo logo changes to a shade of purple that is easy to read on the chosen background, or to black or white if no purple is.
- Updated dependencies [8ae0d52]
- Updated dependencies [2259e3a]
- Updated dependencies [32fe779]
- Updated dependencies [2d029db]
  - @prosopo/types@5.33.0
  - @prosopo/widget-skeleton@2.11.0
  - @prosopo/procaptcha-common@2.23.23
  - @prosopo/procaptcha-react@2.14.42
  - @prosopo/procaptcha-puzzle@2.18.23
  - @prosopo/procaptcha-pow@2.14.31
  - @prosopo/procaptcha-icon-order@0.4.13
  - @prosopo/procaptcha-audio@0.3.23
  - @prosopo/api@4.11.10
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.30

## 2.26.13
### Patch Changes

- 820cfb4: The widget now works on sites whose Content Security Policy only allows stylesheets carrying a nonce. Pass the nonce as `nonce` in the render options or as `data-nonce` on the widget element; if neither is set, the widget uses the nonce from a script on the page. Before, such a policy blocked the widget's styles and it rendered unstyled.
- Updated dependencies [820cfb4]
  - @prosopo/types@5.32.7
  - @prosopo/widget-skeleton@2.10.7
  - @prosopo/procaptcha-common@2.23.22
  - @prosopo/procaptcha-pow@2.14.30
  - @prosopo/procaptcha-react@2.14.41
  - @prosopo/procaptcha-puzzle@2.18.22
  - @prosopo/procaptcha-icon-order@0.4.12
  - @prosopo/procaptcha-audio@0.3.22
  - @prosopo/api@4.11.9
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.29

## 2.26.12
### Patch Changes

- Updated dependencies [869afe9]
  - @prosopo/types@5.32.6
  - @prosopo/api@4.11.8
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.28
  - @prosopo/procaptcha-audio@0.3.21
  - @prosopo/procaptcha-common@2.23.21
  - @prosopo/procaptcha-icon-order@0.4.11
  - @prosopo/procaptcha-pow@2.14.29
  - @prosopo/procaptcha-puzzle@2.18.21
  - @prosopo/procaptcha-react@2.14.40

## 2.26.11
### Patch Changes

- Updated dependencies [39f7f5d]
- Updated dependencies [72a65e0]
  - @prosopo/types@5.32.5
  - @prosopo/api@4.11.7
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.27
  - @prosopo/procaptcha-audio@0.3.20
  - @prosopo/procaptcha-common@2.23.20
  - @prosopo/procaptcha-icon-order@0.4.10
  - @prosopo/procaptcha-pow@2.14.28
  - @prosopo/procaptcha-puzzle@2.18.20
  - @prosopo/procaptcha-react@2.14.39

## 2.26.10
### Patch Changes

- Updated dependencies [4d2a7fc]
- Updated dependencies [84cc501]
- Updated dependencies [73f2e14]
  - @prosopo/procaptcha-common@2.23.19
  - @prosopo/types@5.32.4
  - @prosopo/procaptcha-audio@0.3.19
  - @prosopo/procaptcha-icon-order@0.4.9
  - @prosopo/procaptcha-pow@2.14.27
  - @prosopo/procaptcha-puzzle@2.18.19
  - @prosopo/procaptcha-react@2.14.38
  - @prosopo/api@4.11.6
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.26

## 2.26.9
### Patch Changes

- Updated dependencies [b4e427e]
  - @prosopo/procaptcha-common@2.23.18
  - @prosopo/procaptcha-audio@0.3.18
  - @prosopo/procaptcha-icon-order@0.4.8
  - @prosopo/procaptcha-pow@2.14.26
  - @prosopo/procaptcha-puzzle@2.18.18
  - @prosopo/procaptcha-react@2.14.37

## 2.26.8
### Patch Changes

- Updated dependencies [3162109]
- Updated dependencies [2fa0548]
- Updated dependencies [1a51d8b]
  - @prosopo/procaptcha-common@2.23.17
  - @prosopo/types@5.32.3
  - @prosopo/procaptcha-react@2.14.36
  - @prosopo/procaptcha-puzzle@2.18.17
  - @prosopo/procaptcha-audio@0.3.17
  - @prosopo/procaptcha-icon-order@0.4.7
  - @prosopo/procaptcha-pow@2.14.25
  - @prosopo/api@4.11.5
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.25

## 2.26.7
### Patch Changes

- Updated dependencies [b0d6c75]
  - @prosopo/procaptcha-common@2.23.16
  - @prosopo/procaptcha-audio@0.3.16
  - @prosopo/procaptcha-icon-order@0.4.6
  - @prosopo/procaptcha-pow@2.14.24
  - @prosopo/procaptcha-puzzle@2.18.16
  - @prosopo/procaptcha-react@2.14.35

## 2.26.6
### Patch Changes

- b818c48: The widget logo links to prosopo.io/captcha-help/, and the logo and error links carry the site's hostname, site key, language and which one was clicked.
- Updated dependencies [b818c48]
  - @prosopo/widget-skeleton@2.10.6
  - @prosopo/procaptcha-common@2.23.15
  - @prosopo/procaptcha-pow@2.14.23
  - @prosopo/procaptcha-react@2.14.34
  - @prosopo/procaptcha-audio@0.3.15
  - @prosopo/procaptcha-icon-order@0.4.5
  - @prosopo/procaptcha-puzzle@2.18.15

## 2.26.5
### Patch Changes

- Updated dependencies [da603f4]
  - @prosopo/types@5.32.2
  - @prosopo/api@4.11.4
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.24
  - @prosopo/procaptcha-audio@0.3.14
  - @prosopo/procaptcha-common@2.23.14
  - @prosopo/procaptcha-icon-order@0.4.4
  - @prosopo/procaptcha-pow@2.14.22
  - @prosopo/procaptcha-puzzle@2.18.14
  - @prosopo/procaptcha-react@2.14.33

## 2.26.4
### Patch Changes

- Updated dependencies [a06ca60]
  - @prosopo/types@5.32.1
  - @prosopo/api@4.11.3
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.23
  - @prosopo/procaptcha-audio@0.3.13
  - @prosopo/procaptcha-common@2.23.13
  - @prosopo/procaptcha-icon-order@0.4.3
  - @prosopo/procaptcha-pow@2.14.21
  - @prosopo/procaptcha-puzzle@2.18.13
  - @prosopo/procaptcha-react@2.14.32

## 2.26.3
### Patch Changes

- Updated dependencies [aa3afc2]
  - @prosopo/procaptcha-common@2.23.12
  - @prosopo/procaptcha-audio@0.3.12
  - @prosopo/procaptcha-icon-order@0.4.2
  - @prosopo/procaptcha-pow@2.14.20
  - @prosopo/procaptcha-puzzle@2.18.12
  - @prosopo/procaptcha-react@2.14.31

## 2.26.2
### Patch Changes

- Updated dependencies [55da81f]
  - @prosopo/types@5.32.0
  - @prosopo/api@4.11.2
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.22
  - @prosopo/procaptcha-audio@0.3.11
  - @prosopo/procaptcha-common@2.23.11
  - @prosopo/procaptcha-icon-order@0.4.1
  - @prosopo/procaptcha-pow@2.14.19
  - @prosopo/procaptcha-puzzle@2.18.11
  - @prosopo/procaptcha-react@2.14.30

## 2.26.1
### Patch Changes

- 43aa3df: The checkbox reports where and how it was activated instead of passing on the raw event.
- 43aa3df: Optionally draw the widget checkbox in a frame served beside the bundle (build flag PROSOPO_FRAMED_CHECKBOX).
- 1f29d99: Let the routing machine escalate a correct icon order solve to a follow-up challenge, the same way it can escalate a PoW solve.
  
  After a correct icon order submission, the provider runs the site's routing machine again with the new `postIconOrder` phase. The machine sees the pointer trail, the clicks and the behavioural data (`raw.iconOrderEvents`, `raw.iconOrderClicks`, `raw.deviceCapability`). If it routes to image or puzzle, the provider creates the follow-up session and answers `{ verified: false, escalation: { captchaType, sessionId } }`. The icon order record is disapproved with `CAPTCHA_DECISION_MACHINE_DENIED`, so its token can never verify. The session is not marked blocked, because the user is still being challenged.
  
  The icon order widget hands an escalation to the frictionless wrapper's `onEscalate`, which opens the follow-up challenge straight away. `submitSolution` now returns `"verified"`, `"escalated"` or `"failed"`. Without a wrapper, an escalation fails like a rejected solve.
  
  A machine that doesn't handle the new phase returns its baseline, so nothing changes until a machine opts in. Session minting for escalations moved out of the PoW handler into `mintEscalation`, which PoW and icon order share.
- Updated dependencies [43aa3df]
- Updated dependencies [43aa3df]
- Updated dependencies [1f29d99]
- Updated dependencies [adabe50]
  - @prosopo/procaptcha-common@2.23.10
  - @prosopo/procaptcha-pow@2.14.18
  - @prosopo/procaptcha-puzzle@2.18.10
  - @prosopo/procaptcha-icon-order@0.4.0
  - @prosopo/procaptcha-audio@0.3.10
  - @prosopo/procaptcha-react@2.14.29
  - @prosopo/types@5.31.0
  - @prosopo/api@4.11.1
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.21

## 2.26.0
### Minor Changes

- b877bd4: Check where a browser's WebRTC traffic comes from. When a provider runs the stun-probe sidecar, it gives the widget a STUN address. The widget gathers WebRTC candidates while detection runs and sends them with the frictionless request. The provider asks stun-probe whether the STUN request really arrived and from which address, and stores the result on the session. A mismatch with the HTTP address means the HTTP traffic went through a proxy that the UDP traffic skipped. Only the outcome and the leaked address's network are stored, never the address. Nothing routes on it yet.

### Patch Changes

- Updated dependencies [a7a60f4]
- Updated dependencies [b877bd4]
  - @prosopo/types@5.30.0
  - @prosopo/api@4.11.0
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.20
  - @prosopo/procaptcha-audio@0.3.9
  - @prosopo/procaptcha-common@2.23.9
  - @prosopo/procaptcha-icon-order@0.3.9
  - @prosopo/procaptcha-pow@2.14.17
  - @prosopo/procaptcha-puzzle@2.18.9
  - @prosopo/procaptcha-react@2.14.28

## 2.25.4
### Patch Changes

- Updated dependencies [93620d4]
  - @prosopo/types@5.29.1
  - @prosopo/api@4.10.4
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.19
  - @prosopo/procaptcha-audio@0.3.8
  - @prosopo/procaptcha-common@2.23.8
  - @prosopo/procaptcha-icon-order@0.3.8
  - @prosopo/procaptcha-pow@2.14.16
  - @prosopo/procaptcha-puzzle@2.18.8
  - @prosopo/procaptcha-react@2.14.27

## 2.25.3
### Patch Changes

- 89c3078: The widget now sends the behavioural readings it has already gathered with the frictionless request, not only with the solution. The provider reads them with the same detector bundle it uses at submit and stores the device readings on the session, so a phone's first puzzle gets the touch sizing instead of waiting for a solve to report the touch screen. Readings that are missing or cannot be read leave the session as it was, and never fail the request.
- f7e7ea0: Add puzzle renderer version 2, record the renderer version on each puzzle, and deliver the puzzle piece inside the board image.
- Updated dependencies [fe27353]
- Updated dependencies [88aa878]
- Updated dependencies [41af027]
- Updated dependencies [89c3078]
- Updated dependencies [5345619]
- Updated dependencies [2e606df]
- Updated dependencies [f7e7ea0]
- Updated dependencies [8c68a26]
- Updated dependencies [c677fb6]
  - @prosopo/procaptcha-react@2.14.26
  - @prosopo/types@5.29.0
  - @prosopo/procaptcha-common@2.23.7
  - @prosopo/api@4.10.3
  - @prosopo/procaptcha-puzzle@2.18.7
  - @prosopo/fingerprint@2.8.18
  - @prosopo/procaptcha-audio@0.3.7
  - @prosopo/procaptcha-icon-order@0.3.7
  - @prosopo/procaptcha-pow@2.14.15
  - @prosopo/common@3.3.2
  - @prosopo/locale@3.14.4
  - @prosopo/widget-skeleton@2.10.5

## 2.25.2
### Patch Changes

- Updated dependencies [624db1a]
  - @prosopo/types@5.28.2
  - @prosopo/api@4.10.2
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.17
  - @prosopo/procaptcha-audio@0.3.6
  - @prosopo/procaptcha-common@2.23.6
  - @prosopo/procaptcha-icon-order@0.3.6
  - @prosopo/procaptcha-pow@2.14.14
  - @prosopo/procaptcha-puzzle@2.18.6
  - @prosopo/procaptcha-react@2.14.25

## 2.25.1
### Patch Changes

- Updated dependencies [b2e3f27]
  - @prosopo/types@5.28.1
  - @prosopo/api@4.10.1
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.16
  - @prosopo/procaptcha-audio@0.3.5
  - @prosopo/procaptcha-common@2.23.5
  - @prosopo/procaptcha-icon-order@0.3.5
  - @prosopo/procaptcha-pow@2.14.13
  - @prosopo/procaptcha-puzzle@2.18.5
  - @prosopo/procaptcha-react@2.14.24

## 2.25.0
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

- Updated dependencies [fc89f02]
  - @prosopo/types@5.28.0
  - @prosopo/api@4.10.0
  - @prosopo/locale@3.14.3
  - @prosopo/procaptcha-audio@0.3.4
  - @prosopo/procaptcha-common@2.23.4
  - @prosopo/procaptcha-icon-order@0.3.4
  - @prosopo/procaptcha-pow@2.14.12
  - @prosopo/procaptcha-puzzle@2.18.4
  - @prosopo/procaptcha-react@2.14.23
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.15

## 2.24.3
### Patch Changes

- Updated dependencies [e1cb7f4]
- Updated dependencies [213678a]
- Updated dependencies [7caad4c]
- Updated dependencies [6b96e77]
  - @prosopo/types@5.27.0
  - @prosopo/procaptcha-pow@2.14.11
  - @prosopo/api@4.9.2
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.14
  - @prosopo/procaptcha-audio@0.3.3
  - @prosopo/procaptcha-common@2.23.3
  - @prosopo/procaptcha-icon-order@0.3.3
  - @prosopo/procaptcha-puzzle@2.18.3
  - @prosopo/procaptcha-react@2.14.22
  - @prosopo/locale@3.14.2
  - @prosopo/widget-skeleton@2.10.5

## 2.24.2
### Patch Changes

- Updated dependencies [d9520ea]
- Updated dependencies [1ba238e]
  - @prosopo/types@5.26.0
  - @prosopo/api@4.9.1
  - @prosopo/procaptcha-common@2.23.2
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.13
  - @prosopo/procaptcha-audio@0.3.2
  - @prosopo/procaptcha-icon-order@0.3.2
  - @prosopo/procaptcha-pow@2.14.10
  - @prosopo/procaptcha-puzzle@2.18.2
  - @prosopo/procaptcha-react@2.14.21
  - @prosopo/locale@3.14.1

## 2.24.1
### Patch Changes

- 007f43c: A puzzle served after a wrong answer is now judged on the device the failed solve showed, and an escalation's solve readings are no longer dropped.
  
  - After a wrong puzzle answer, the widget names the failed challenge in a new `retryOf` field on the next `/frictionless` request. `BotDetectionFunction` and `ProviderApi.getFrictionlessCaptcha` take it as a new trailing argument.
  - The provider carries the failed solve's device readings onto the new session only when its own record of that puzzle shows the same client: same site, user account and exact IP address, identical user agent and TLS fingerprint, and a solve that was submitted and failed. The readings come from that solve's own behavioural payload, and each failed puzzle can be followed once (`claimPuzzleCaptchaRetry`). Anything else is ignored.
  - `createSession` now persists `solveDevice`. It was missing from the session's field list, so a PoW escalation's solve readings never reached the challenge they were meant to size.
- Updated dependencies [b80b627]
- Updated dependencies [007f43c]
  - @prosopo/types@5.25.0
  - @prosopo/api@4.9.0
  - @prosopo/procaptcha-puzzle@2.18.1
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.12
  - @prosopo/procaptcha-audio@0.3.1
  - @prosopo/procaptcha-common@2.23.1
  - @prosopo/procaptcha-icon-order@0.3.1
  - @prosopo/procaptcha-pow@2.14.9
  - @prosopo/procaptcha-react@2.14.20

## 2.24.0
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
- Updated dependencies [ec4ed10]
  - @prosopo/types@5.24.0
  - @prosopo/api@4.8.7
  - @prosopo/procaptcha-common@2.23.0
  - @prosopo/procaptcha-puzzle@2.18.0
  - @prosopo/procaptcha-react@2.14.19
  - @prosopo/locale@3.14.0
  - @prosopo/procaptcha-audio@0.3.0
  - @prosopo/procaptcha-icon-order@0.3.0
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.11
  - @prosopo/procaptcha-pow@2.14.8

## 2.23.2
### Patch Changes

- Updated dependencies [bea67d6]
  - @prosopo/types@5.23.1
  - @prosopo/api@4.8.6
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.10
  - @prosopo/procaptcha-audio@0.2.18
  - @prosopo/procaptcha-common@2.22.5
  - @prosopo/procaptcha-icon-order@0.2.18
  - @prosopo/procaptcha-pow@2.14.7
  - @prosopo/procaptcha-puzzle@2.17.17
  - @prosopo/procaptcha-react@2.14.18

## 2.23.1
### Patch Changes

- 186debd: Record what the visitor does on the page from the moment the procaptcha script loads, and add it to the behavioural data sent with each solve.
  
  The detector's trackers only start once a widget renders. On sites that render it late, everything before that was missing. A checkout that mounts the widget when Buy is pressed, for example, loses the visitor's scroll down the page and the tap on Buy. A quick tap on the checkbox before detection finished was lost too. Those visitors were then judged on one or two stray events, or none at all, and sent to an image or puzzle challenge. The script now records mouse, touch, press and scroll events until detection finishes, then puts them in front of the detector's own data, dropping any event both recorded.
- Updated dependencies [186debd]
  - @prosopo/procaptcha-common@2.22.4
  - @prosopo/procaptcha-audio@0.2.17
  - @prosopo/procaptcha-icon-order@0.2.17
  - @prosopo/procaptcha-pow@2.14.6
  - @prosopo/procaptcha-puzzle@2.17.16
  - @prosopo/procaptcha-react@2.14.17

## 2.23.0
### Minor Changes

- ae0fc8d: The frictionless response carries a second observation URL, `dns_asset_url`, on the same per-session host as `dns_url`. The widget loads it as an image after sending the existing `dns_url` request.
  
  The DNS sidecar reports the hit like any other. The provider recognises the asset URL's path and records `dnsEvent.assetSeen: true` on the session, leaving the main beacon's `peerIp` and `pathValid` untouched. The sidecar needs no change.
  
  The two beacon requests now go through one function in the widget, instead of the same `fetch` being copied in two places.

### Patch Changes

- Updated dependencies [ae0fc8d]
- Updated dependencies [77fdb57]
  - @prosopo/types@5.23.0
  - @prosopo/api@4.8.5
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.9
  - @prosopo/procaptcha-audio@0.2.16
  - @prosopo/procaptcha-common@2.22.3
  - @prosopo/procaptcha-icon-order@0.2.16
  - @prosopo/procaptcha-pow@2.14.5
  - @prosopo/procaptcha-puzzle@2.17.15
  - @prosopo/procaptcha-react@2.14.16

## 2.22.4
### Patch Changes

- Updated dependencies [8bf0957]
  - @prosopo/types@5.22.0
  - @prosopo/api@4.8.4
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.8
  - @prosopo/procaptcha-audio@0.2.15
  - @prosopo/procaptcha-common@2.22.2
  - @prosopo/procaptcha-icon-order@0.2.15
  - @prosopo/procaptcha-pow@2.14.4
  - @prosopo/procaptcha-puzzle@2.17.14
  - @prosopo/procaptcha-react@2.14.15

## 2.22.3
### Patch Changes

- Updated dependencies [b18a733]
- Updated dependencies [fb7e3ec]
- Updated dependencies [25a151e]
  - @prosopo/types@5.21.0
  - @prosopo/api@4.8.3
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.7
  - @prosopo/procaptcha-audio@0.2.14
  - @prosopo/procaptcha-common@2.22.1
  - @prosopo/procaptcha-icon-order@0.2.14
  - @prosopo/procaptcha-pow@2.14.3
  - @prosopo/procaptcha-puzzle@2.17.13
  - @prosopo/procaptcha-react@2.14.14

## 2.22.2
### Patch Changes

- Updated dependencies [23ef59a]
- Updated dependencies [b52263f]
- Updated dependencies [f53d027]
  - @prosopo/types@5.20.2
  - @prosopo/procaptcha-common@2.22.0
  - @prosopo/api@4.8.2
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.6
  - @prosopo/procaptcha-audio@0.2.13
  - @prosopo/procaptcha-icon-order@0.2.13
  - @prosopo/procaptcha-pow@2.14.2
  - @prosopo/procaptcha-puzzle@2.17.12
  - @prosopo/procaptcha-react@2.14.13
  - @prosopo/locale@3.13.2
  - @prosopo/widget-skeleton@2.10.5

## 2.22.1
### Patch Changes

- f019ec4: The widget now tells the provider which platform embedded it, in an `x-prosopo-integration` header. It reports `mc4wp` for Mailchimp for WordPress and `procaptcha-wordpress` for the Procaptcha WordPress plugin, recognised from the markup each one renders the widget into, so existing installs report without an update. Other sites can name themselves with the `integration` render option or a `data-integration` attribute.
- Updated dependencies [6fa6155]
- Updated dependencies [f019ec4]
  - @prosopo/procaptcha-common@2.21.11
  - @prosopo/types@5.20.1
  - @prosopo/procaptcha-pow@2.14.1
  - @prosopo/procaptcha-puzzle@2.17.11
  - @prosopo/procaptcha-audio@0.2.12
  - @prosopo/procaptcha-icon-order@0.2.12
  - @prosopo/procaptcha-react@2.14.12
  - @prosopo/api@4.8.1
  - @prosopo/common@3.3.2
  - @prosopo/fingerprint@2.8.5

## 2.22.0
### Minor Changes

- 78107d9: Record the fingerprint summary, and with it the device bucket, for every captcha type rather than only PoW.
  
  The proof of fingerprint was only built by the PoW widget and only read when a PoW solution was submitted, so sessions served a puzzle or an image never had a bucket. About half of puzzle drags could only be given one by finding a PoW the same account had solved.
  
  The widget now sends the proof with the frictionless request, best-effort and capped at a second so it never delays the captcha. The provider verifies and summarises it once, stores the summary on the session, and the PoW, puzzle and image records copy it from there. Escalation sessions inherit it. A proof sent with a PoW solution still replaces the one from the frictionless request.
  
  The summary is only recorded at the frictionless step, not passed to the routing machine there, so existing `deviceBucket` counter rules keep firing where they did before.

### Patch Changes

- 1966fc1: Bump the npm-minor-and-patch group across 1 directory with 15 updates
- d6cc6fe: Pages with more than one widget no longer make every widget after the first fail with `No session found`. The provider hands the same live session to every /frictionless call from one user, IP and site key, and the first challenge used it up, so each later widget got a 400 and had to fetch a new session; clicking several at once could run a widget out of retries and reset it. Each widget now sends a slot number (0, 1, 2, … in page order, capped at 15) and the provider keeps one session per slot. The first widget keeps the old dedup key, so single-widget pages are unchanged, and a reload still reuses each widget's own session.
- b2ee10d: Removing or resetting a frictionless widget while its bot-detection request is still running no longer lets that request finish the job. Before, a detection that came back after the widget was gone could still mount the Web Bot Auth badge and call `onHuman` with a token, call `onError`, keep retrying against other providers, or schedule a restart timer that nothing could cancel and that later called `onReset`. The widget now stops as soon as it is destroyed.
- 0e4bc70: Let every widget on a page share one detector-bundle assignment instead of only the first.
  
  `takePrefetchedDetector` removed the in-flight entry on claim, so on a page carrying several widgets the first claimed the prefetch and every other widget issued its own provider resolve plus `assignDetectorBundle`. One production integration mounts a widget per form — eight on a property page — so a single page view cost eight assign calls rather than one, enough on its own to push ordinary visitors past a per-IP rate detector.
  
  Sharing is sound: `detectorSessionId` binds to a `bundleId` in Redis purely so the provider can resolve which cipher keys decrypt that widget's SIMD readings. Widgets sharing an assignment run the same bundle, so those are the right keys — it is a lookup, not a one-shot token.
  
  The guarantee the removal existed for is kept by two narrower mechanisms: a prefetch that rejects drops itself from the map, so no later widget inherits a failed pin, and entries go stale after 60s, so a widget rendered much later starts a fresh prefetch rather than reusing an aged provider pin. Retries were never affected either way — `customDetectBot` only claims on a first attempt.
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
  - @prosopo/widget-skeleton@2.10.5
  - @prosopo/api@4.8.0
  - @prosopo/procaptcha-pow@2.14.0
  - @prosopo/procaptcha-puzzle@2.17.10
  - @prosopo/procaptcha-audio@0.2.11
  - @prosopo/procaptcha-icon-order@0.2.11
  - @prosopo/procaptcha-react@2.14.11

## 2.21.9
### Patch Changes

- 2086040: Each kind of build now writes to its own folder under dist: dist/esm (vite ESM), dist/cjs (vite CommonJS), dist/types (declarations), dist/tsc (plain tsc), dist/bundle and dist/bundle-webpack (bundles) and dist/native (the Rust addons). Turbo caches each folder separately, so building one variant no longer overwrites or invalidates another. Package exports point at the new folders; anything importing a file from dist by path has to add the variant folder.
  
  The Rust addons are no longer committed. They are built into dist/native, in debug for development and tests and fully optimised when NODE_ENV=production, so building them now needs a Rust toolchain.
  
  Code that found the repo root or its certificates by climbing a fixed number of folders up from its own file now starts from its package's folder instead (new `packageDir` in @prosopo/util/node). The fixed count stopped working once the build output moved one folder deeper.
- Updated dependencies [2086040]
- Updated dependencies [915f30b]
  - @prosopo/api@4.7.7
  - @prosopo/common@3.3.1
  - @prosopo/locale@3.13.1
  - @prosopo/procaptcha-audio@0.2.10
  - @prosopo/procaptcha-common@2.21.9
  - @prosopo/procaptcha-icon-order@0.2.10
  - @prosopo/procaptcha-pow@2.13.19
  - @prosopo/procaptcha-puzzle@2.17.9
  - @prosopo/procaptcha-react@2.14.10
  - @prosopo/types@5.19.0
  - @prosopo/widget-skeleton@2.10.4

## 2.21.8
### Patch Changes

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
- Updated dependencies [b460b0b]
- Updated dependencies [159766a]
- Updated dependencies [96dbf9a]
  - @prosopo/locale@3.13.0
  - @prosopo/types@5.18.0
  - @prosopo/procaptcha-common@2.21.8
  - @prosopo/procaptcha-react@2.14.9
  - @prosopo/procaptcha-audio@0.2.9
  - @prosopo/procaptcha-icon-order@0.2.9
  - @prosopo/procaptcha-pow@2.13.18
  - @prosopo/procaptcha-puzzle@2.17.8
  - @prosopo/api@4.7.6
  - @prosopo/common@3.3.0

## 2.21.7
### Patch Changes

- Updated dependencies [49892fc]
  - @prosopo/locale@3.12.1
  - @prosopo/procaptcha-audio@0.2.8
  - @prosopo/procaptcha-icon-order@0.2.8
  - @prosopo/procaptcha-pow@2.13.17
  - @prosopo/procaptcha-puzzle@2.17.7
  - @prosopo/procaptcha-react@2.14.8
  - @prosopo/types@5.17.1
  - @prosopo/api@4.7.5
  - @prosopo/common@3.3.0
  - @prosopo/procaptcha-common@2.21.7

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
  - @prosopo/api@4.7.4
  - @prosopo/common@3.3.0
  - @prosopo/locale@3.12.0
  - @prosopo/procaptcha-audio@0.2.7
  - @prosopo/procaptcha-common@2.21.6
  - @prosopo/procaptcha-icon-order@0.2.7
  - @prosopo/procaptcha-pow@2.13.16
  - @prosopo/procaptcha-puzzle@2.17.6
  - @prosopo/procaptcha-react@2.14.7
  - @prosopo/types@5.17.0

## 2.21.5
### Patch Changes

- 3c5d196: Make the Web Bot Auth agent pass work end to end. Driving a signing agent through the demo site turned up six things that stopped an allowed agent getting through, or let a blocked one past:
  
  - A site set to a fixed captcha type (PoW, image, puzzle, icon order), or a provider with no detector bundles, served its challenge before the signature was checked. A verified agent's Allow and Block rules are now applied first.
  - An agent with an existing challenge session for the same user, IP and site got that session back. A matching Allow rule now replaces it with a fresh authenticated session.
  - An agent whose page sent no detector token failed with "Failed to store session". The session now gets a generated token, the way the other no-detector paths do.
  - A provider that sees clients as IPv4-mapped IPv6 (`::ffff:1.2.3.4`) rejected every verify, because the site forwards the plain `1.2.3.4`. The IP check now treats the two as the same address.
  - Deleting or filtering access rules by `webBotAuthAgent` sent Redis an unescaped URL, which is a query syntax error, so nothing was deleted. Removing an Agent Trust rule in the portal left it in force.
  - The widget issued the token at page load and never refreshed it. In invisible mode it drew the badge and fired the callback before the user did anything; it now draws nothing and issues the token on execute(). In both modes the pass now expires and renews like a solved PoW, so an agent that takes more than three minutes to fill a form no longer fails with "not recent".
  
  Rejected signatures are now logged with the reason.
- Updated dependencies [b6e9459]
- Updated dependencies [a5c953d]
  - @prosopo/locale@3.11.1
  - @prosopo/procaptcha-react@2.14.6
  - @prosopo/widget-skeleton@2.10.2
  - @prosopo/common@3.2.3
  - @prosopo/procaptcha-audio@0.2.6
  - @prosopo/procaptcha-icon-order@0.2.6
  - @prosopo/procaptcha-pow@2.13.15
  - @prosopo/procaptcha-puzzle@2.17.5
  - @prosopo/types@5.16.3
  - @prosopo/procaptcha-common@2.21.5
  - @prosopo/api@4.7.3

## 2.21.4
### Patch Changes

- Updated dependencies [49e9385]
- Updated dependencies [03df637]
  - @prosopo/locale@3.11.0
  - @prosopo/types@5.16.2
  - @prosopo/common@3.2.2
  - @prosopo/procaptcha-audio@0.2.5
  - @prosopo/procaptcha-icon-order@0.2.5
  - @prosopo/procaptcha-pow@2.13.14
  - @prosopo/procaptcha-puzzle@2.17.4
  - @prosopo/procaptcha-react@2.14.5
  - @prosopo/api@4.7.2
  - @prosopo/procaptcha-common@2.21.4

## 2.21.3
### Patch Changes

- Updated dependencies [e841741]
  - @prosopo/locale@3.10.1
  - @prosopo/common@3.2.1
  - @prosopo/procaptcha-audio@0.2.4
  - @prosopo/procaptcha-icon-order@0.2.4
  - @prosopo/procaptcha-pow@2.13.13
  - @prosopo/procaptcha-puzzle@2.17.3
  - @prosopo/procaptcha-react@2.14.4
  - @prosopo/types@5.16.1
  - @prosopo/api@4.7.1
  - @prosopo/procaptcha-common@2.21.3

## 2.21.2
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
  - @prosopo/procaptcha-react@2.14.3
  - @prosopo/types@5.16.0
  - @prosopo/common@3.2.0
  - @prosopo/api@4.7.0
  - @prosopo/procaptcha-audio@0.2.3
  - @prosopo/procaptcha-icon-order@0.2.3
  - @prosopo/procaptcha-pow@2.13.12
  - @prosopo/procaptcha-puzzle@2.17.2
  - @prosopo/procaptcha-common@2.21.2

## 2.21.1
### Patch Changes

- Updated dependencies [1f36456]
- Updated dependencies [0e02b4b]
- Updated dependencies [aab71a1]
  - @prosopo/types@5.15.1
  - @prosopo/procaptcha-pow@2.13.11
  - @prosopo/procaptcha-common@2.21.1
  - @prosopo/api@4.6.1
  - @prosopo/common@3.1.65
  - @prosopo/locale@3.9.1
  - @prosopo/procaptcha-audio@0.2.2
  - @prosopo/procaptcha-icon-order@0.2.2
  - @prosopo/procaptcha-puzzle@2.17.1
  - @prosopo/procaptcha-react@2.14.2
  - @prosopo/widget-skeleton@2.10.1

## 2.21.0
### Minor Changes

- 4570692: Let a user swap the puzzle captcha for an image challenge, on sites where Prosopo has switched it on.
  
  Sites get a new staff-only setting, `widgetFeatureFlags.puzzleImageSwitch`. It is off by default and has no stored default. When it is on and the site allows image challenges, the puzzle response says `imageSwitchAvailable: true`. The puzzle then shows a small grid icon next to its title, with a "Switch to an image challenge" tooltip on hover or keyboard focus. After two wrong answers or refreshes in a row, the icon fills with the primary colour and its tooltip shows without a hover, because a touch screen has no hover. The tooltip goes away once the user starts moving the piece.
  
  Pressing it re-mints the session the same way refresh does, with `switchToImage: true`. The provider only honours that when the request is a refresh of a puzzle session on the same site and the switch is on. The new session is then an image challenge with reason `PUZZLE_USER_SWITCH`. Like the refresh limit, it only ever moves from puzzle to image, so a client that fakes the request can only make its own challenge harder.
  
  Also fixes a wrong puzzle answer restarting the whole widget. The user was sent back to the checkbox instead of getting a new puzzle with "Not quite — try again", and a wasted `/frictionless` request went out. The puzzle now retries in place.

### Patch Changes

- Updated dependencies [4570692]
  - @prosopo/procaptcha-puzzle@2.17.0
  - @prosopo/procaptcha-common@2.21.0
  - @prosopo/api@4.6.0
  - @prosopo/types@5.15.0
  - @prosopo/locale@3.9.0
  - @prosopo/procaptcha-audio@0.2.1
  - @prosopo/procaptcha-icon-order@0.2.1
  - @prosopo/procaptcha-pow@2.13.10
  - @prosopo/procaptcha-react@2.14.1
  - @prosopo/common@3.1.64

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

- bdac756: The checkbox can be clicked as soon as the widget appears, instead of spinning until bot detection has finished.
  
  Detection downloads and runs a detector bundle before the widget knows which challenge to show, which took around three seconds on staging. The checkbox used to sit in its loading state for all of that. Now it is live from the first paint. A click made while detection is still running switches the box to "Checking", is remembered along with where the user clicked, and is replayed on whichever challenge detection picks, so the user never has to click twice.
  
  This includes a click made after detection has answered but while the chosen challenge's code is still downloading. That click was being dropped, because the widget checked for a held click before the download rather than after it.
  
  It also includes a click whose press begins on the placeholder just as the challenge is ready. Swapping the box out mid-press made the browser deliver the click to neither box, so the swap now waits, for up to a second, for the press to finish.
  
  Nothing about what a token needs has changed: no challenge opens and no token is issued until detection has produced a verdict, so clicking early does not let a bot skip it. Synthetic clicks are still ignored, and a detection failure still falls back the same way it did before.
  
  Tests: the checkbox is live while detection is pending; a click during detection shows the spinner and opens the chosen challenge with the click position once detection lands; a keyboard activation is held the same way; a synthetic click is ignored. `manualStart.test.ts` is renamed `startMode.test.ts`, since it now covers both start modes.
  
  The e2e `clickIAmHuman` helper now waits on `/captcha/image` rather than any `/captcha/*` request. Cypress now clicks the checkbox before `/frictionless` has answered, so the broad pattern was catching that response instead of the image challenge.
  
  The e2e checkbox helpers also click straight off a fresh query, rather than through a wrapped element. The widget swaps its placeholder checkbox for the challenge's own once detection answers, and a wrapped element that has left the page reports a (0, 0) position, so the click landed on the page corner.
- Updated dependencies [b299a91]
- Updated dependencies [e13d7a8]
- Updated dependencies [270395d]
  - @prosopo/types@5.14.0
  - @prosopo/api@4.5.0
  - @prosopo/procaptcha-audio@0.2.0
  - @prosopo/procaptcha-common@2.20.0
  - @prosopo/procaptcha-react@2.14.0
  - @prosopo/procaptcha-puzzle@2.16.0
  - @prosopo/procaptcha-icon-order@0.2.0
  - @prosopo/locale@3.8.0
  - @prosopo/common@3.1.63
  - @prosopo/procaptcha-pow@2.13.9

## 2.19.0
### Minor Changes

- dcb691b: Add a refresh control to the puzzle captcha.
  
  A user who can't solve the puzzle they were given can now ask for a different one, from a button in the puzzle's header. The replacement comes through a new frictionless session, like a wrong answer already does.
  
  The widget tells the provider which session was refreshed (`refreshOf`). The provider then records `refreshOf`, `refreshCount` and `refreshedAfterMs` on the new session, so refresh behaviour can be scored later. After three refreshes in a row it serves an image challenge instead, with reason `PUZZLE_REFRESH_LIMIT`. It only does this if the site has image enabled. The switch only goes from puzzle to image, so a client that lies about its refreshes can only make its own challenge harder. A client that leaves the field out gets a normal session, the same as reloading the page.
  
  The image widget's reload button now reports itself as a refresh too. That way a user who was moved onto image isn't sent back to the puzzle by their next reload.

### Patch Changes

- Updated dependencies [1c13037]
- Updated dependencies [2e69b83]
- Updated dependencies [4669e64]
- Updated dependencies [2e69b83]
- Updated dependencies [f961dab]
- Updated dependencies [7d57d2a]
- Updated dependencies [dcb691b]
- Updated dependencies [80b7780]
- Updated dependencies [dd4c27c]
  - @prosopo/types@5.13.0
  - @prosopo/procaptcha-react@2.13.7
  - @prosopo/procaptcha-common@2.19.0
  - @prosopo/procaptcha-puzzle@2.15.0
  - @prosopo/api@4.4.0
  - @prosopo/locale@3.7.0
  - @prosopo/common@3.1.62
  - @prosopo/procaptcha-pow@2.13.8
  - @prosopo/widget-skeleton@2.10.1

## 2.18.7
### Patch Changes

- 2145922: A wrong image answer no longer just closes the popup. The widget now says "Not quite — try again" beside the checkbox (the same translated line the puzzle uses), and the checkbox stays clickable so the user can have another go. This happens even when the site supplies its own failed callback, and it survives the frictionless widget restarting itself after the failure. The notice clears as soon as the user starts again.
- 4461043: Widget accessibility fixes.
  
  - Screen readers now announce the checkbox's error message, through a polite live region that exists from the moment the widget mounts.
  - The authenticated ("Verified agent" / "Trusted request") badge now follows `theme: "dark"` and the widget's language.
  - The badge no longer carries a fixed `aria-label`, which hid its visible text and said "Verified agent" even for a trusted request.
- 54a07f3: Provider errors shown in the widget now use the widget's configured language. The provider translates errors into the browser's language, so a German widget in an English browser showed English errors. The widget now translates the error key itself and keeps the provider's text only for errors its catalogue does not know.
- b75e9b7: Fix the error FAQ link and translate two widget strings.
  
  - The error FAQ link no longer ends in `//` when `PROSOPO_DOCS_URL` is set, and a trailing slash on that variable no longer breaks it.
  - The "Cannot load CAPTCHA" fallback message now shows in the widget's language.
  - The image challenge's reload button now has a translated accessible name instead of always being "Reload".
  - Adds `WIDGET.CANNOT_LOAD` and `WIDGET.RELOAD` to every locale.
- Updated dependencies [ede4352]
- Updated dependencies [4ea2ca9]
- Updated dependencies [2145922]
- Updated dependencies [8ed0eb8]
- Updated dependencies [af4a7e7]
- Updated dependencies [06784d0]
- Updated dependencies [06784d0]
- Updated dependencies [4461043]
- Updated dependencies [92edebd]
- Updated dependencies [7b65240]
- Updated dependencies [54a07f3]
- Updated dependencies [b38d55f]
- Updated dependencies [b75e9b7]
- Updated dependencies [6d5b7f5]
- Updated dependencies [082346b]
  - @prosopo/types@5.12.0
  - @prosopo/procaptcha-common@2.18.2
  - @prosopo/procaptcha-react@2.13.6
  - @prosopo/locale@3.6.2
  - @prosopo/procaptcha-pow@2.13.7
  - @prosopo/procaptcha-puzzle@2.14.7
  - @prosopo/common@3.1.61
  - @prosopo/widget-skeleton@2.10.1
  - @prosopo/api@4.3.8

## 2.18.6
### Patch Changes

- Updated dependencies [254bc05]
  - @prosopo/types@5.11.1
  - @prosopo/api@4.3.7
  - @prosopo/procaptcha-common@2.18.1
  - @prosopo/procaptcha-pow@2.13.6
  - @prosopo/procaptcha-puzzle@2.14.6
  - @prosopo/procaptcha-react@2.13.5

## 2.18.5
### Patch Changes

- Updated dependencies [59b7e87]
- Updated dependencies [b5e55a6]
- Updated dependencies [294b480]
- Updated dependencies [0c8678e]
- Updated dependencies [b77c5f4]
- Updated dependencies [caabd39]
- Updated dependencies [dab0338]
  - @prosopo/types@5.11.0
  - @prosopo/common@3.1.60
  - @prosopo/locale@3.6.1
  - @prosopo/procaptcha-common@2.18.0
  - @prosopo/procaptcha-react@2.13.4
  - @prosopo/api@4.3.6
  - @prosopo/procaptcha-pow@2.13.5
  - @prosopo/procaptcha-puzzle@2.14.5

## 2.18.4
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
  - @prosopo/procaptcha-pow@2.13.4
  - @prosopo/procaptcha-puzzle@2.14.4
  - @prosopo/procaptcha-common@2.17.3
  - @prosopo/procaptcha-react@2.13.3
  - @prosopo/api@4.3.5

## 2.18.3
### Patch Changes

- Updated dependencies [4c9b84b]
  - @prosopo/types@5.10.1
  - @prosopo/api@4.3.4
  - @prosopo/procaptcha-common@2.17.2
  - @prosopo/procaptcha-pow@2.13.3
  - @prosopo/procaptcha-puzzle@2.14.3
  - @prosopo/procaptcha-react@2.13.2

## 2.18.2
### Patch Changes

- Updated dependencies [aed164d]
- Updated dependencies [3d45c37]
- Updated dependencies [4cc28db]
- Updated dependencies [d3b3286]
  - @prosopo/procaptcha-react@2.13.1
  - @prosopo/widget-skeleton@2.10.0
  - @prosopo/procaptcha-common@2.17.1
  - @prosopo/procaptcha-pow@2.13.2
  - @prosopo/procaptcha-puzzle@2.14.2

## 2.18.1
### Patch Changes

- Updated dependencies [94929c3]
- Updated dependencies [a9141c3]
- Updated dependencies [a9141c3]
- Updated dependencies [c3300ee]
- Updated dependencies [e180281]
- Updated dependencies [5e5fb9e]
  - @prosopo/procaptcha-common@2.17.0
  - @prosopo/locale@3.6.0
  - @prosopo/common@3.1.59
  - @prosopo/types@5.10.0
  - @prosopo/procaptcha-puzzle@2.14.1
  - @prosopo/widget-skeleton@2.9.0
  - @prosopo/procaptcha-react@2.13.0
  - @prosopo/procaptcha-pow@2.13.1
  - @prosopo/api@4.3.3

## 2.18.0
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
  - @prosopo/procaptcha-puzzle@2.14.0
  - @prosopo/procaptcha-react@2.12.0
  - @prosopo/procaptcha-pow@2.13.0
  - @prosopo/locale@3.5.0
  - @prosopo/common@3.1.58
  - @prosopo/types@5.9.2
  - @prosopo/api@4.3.2

## 2.17.1
### Patch Changes

- Updated dependencies [a22069d]
  - @prosopo/types@5.9.1
  - @prosopo/locale@3.4.4
  - @prosopo/api@4.3.1
  - @prosopo/common@3.1.57
  - @prosopo/procaptcha-common@2.15.1
  - @prosopo/procaptcha-pow@2.12.8
  - @prosopo/procaptcha-puzzle@2.13.4
  - @prosopo/procaptcha-react@2.11.4

## 2.17.0
### Minor Changes

- 0f23010: Correlate captcha sessions with Prosopo Protect sessions on sites that run both.
  
  Protect's challenge page already renders the widget with `data-sessionid=<its session id>`, so captchas served from the interstitial can be matched back to the Protect session. A widget the site embeds itself — on its own pages — had no way to know that id, so those sessions could not be matched to anything.
  
  The widget now falls back to reading Protect's session id from the page (`window.prosopo_protect.jti`, or the `prosopo_session` cookie Protect sets on the site's domain) when the site has not supplied a session id of its own. A session id the site does supply always wins, so nothing changes for sites that use the field themselves, and sites without Protect are unaffected. Only the id is read — the session token that shares the cookie never leaves the page.
  
  Two gaps in the existing field are closed alongside it: the widget now sends the session id when it first asks for a captcha rather than only when submitting a solution, and the provider records it on the session at that point. Previously a session that was allowed without a challenge, or abandoned before the user solved one, carried no session id at all. An escalated session now inherits the id from the session it escalated from.

### Patch Changes

- Updated dependencies [a606f54]
- Updated dependencies [0f23010]
  - @prosopo/types@5.9.0
  - @prosopo/procaptcha-common@2.15.0
  - @prosopo/api@4.3.0
  - @prosopo/procaptcha-pow@2.12.7
  - @prosopo/procaptcha-puzzle@2.13.3
  - @prosopo/procaptcha-react@2.11.3

## 2.16.5
### Patch Changes

- be25974: Two optional per-site settings are now passed through to the client. Sites that
  do not set them are unaffected.
- Updated dependencies [be25974]
  - @prosopo/types@5.8.5
  - @prosopo/api@4.2.5
  - @prosopo/procaptcha-common@2.14.2
  - @prosopo/procaptcha-pow@2.12.6
  - @prosopo/procaptcha-puzzle@2.13.2
  - @prosopo/procaptcha-react@2.11.2

## 2.16.4
### Patch Changes

- f4e4a83: chore(deps): roll up the open dependabot bumps (react 19.3, mongoose 9.10, @polkadot/util 14, redis 6, cron-parser 5, react-i18next 17 with i18next 26, @scure/base 2, cypress 16, rollup/babel plugin majors, vitest 4.1.11, angular 20.3.28, js-yaml)
- 08e2254: Don't lose an `execute()` call that arrives before the captcha widget has finished loading. Previously, submitting a form quickly on an invisible captcha could do nothing: the widget only starts listening once the provider has answered and its code has loaded, so an earlier `execute()` was dropped and the challenge never opened. The call is now held and replayed as soon as the widget is ready.
- 4d45e3d: Stop `DecisionMachineRunner` retaining every instance, and re-roll the frictionless widget onto another provider on an unrecognised error.
  
  `DecisionMachineRunner` enrolled itself in a module-level `Set` so an artifact upload could flush every runner's cache. That assumed runners were built once per process; they are built per request, and nothing pruned the set, so it grew for as long as the process lived and construction eventually began to fail. `WeakRef` did not bound it — the set held the wrapper, which outlives its referent. The registry is replaced by a generation counter: an invalidation bumps it, and a runner drops its cache when the value it carries no longer matches. Nothing holds a runner reference, so there is nothing to grow.
  
  The widget compounded it. The HTTP client does not throw on a 400 with a JSON body, so a provider-side failure came back looking like a normal result, and the frictionless guard turned it into a terminal error — no fallback, no retry, no restart timer. One unhealthy provider stranded the user on its first response even when every other node was healthy. Errors whose key we do not recognise are now thrown, which hands them to the existing provider re-roll. Integration faults (site key, origin, captcha type) and policy denials still display as before: another provider returns the same answer, and for those the message is the point. Errors with no key at all are unchanged, since hard blocks arrive in that shape. A site's error callback now also fires once retries are exhausted, which it previously did not.
- Updated dependencies [f4e4a83]
- Updated dependencies [c386199]
- Updated dependencies [d710b7f]
- Updated dependencies [d4e9425]
- Updated dependencies [0be8838]
  - @prosopo/common@3.1.56
  - @prosopo/locale@3.4.3
  - @prosopo/procaptcha-common@2.14.1
  - @prosopo/procaptcha-pow@2.12.5
  - @prosopo/procaptcha-puzzle@2.13.1
  - @prosopo/procaptcha-react@2.11.1
  - @prosopo/types@5.8.4
  - @prosopo/api@4.2.4

## 2.16.3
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
  - @prosopo/procaptcha-react@2.11.0
  - @prosopo/types@5.8.3
  - @prosopo/procaptcha-puzzle@2.13.0
  - @prosopo/procaptcha-pow@2.12.4
  - @prosopo/locale@3.4.2
  - @prosopo/api@4.2.3
  - @prosopo/common@3.1.55

## 2.16.2
### Patch Changes

- Updated dependencies [124784f]
- Updated dependencies [477b4e7]
- Updated dependencies [e4d6f06]
  - @prosopo/procaptcha-common@2.13.3
  - @prosopo/procaptcha-react@2.10.4
  - @prosopo/types@5.8.2
  - @prosopo/api@4.2.2
  - @prosopo/procaptcha-pow@2.12.3
  - @prosopo/procaptcha-puzzle@2.12.3

## 2.16.1
### Patch Changes

- Updated dependencies [0c1f301]
- Updated dependencies [32d286d]
  - @prosopo/types@5.8.1
  - @prosopo/api@4.2.1
  - @prosopo/procaptcha-common@2.13.2
  - @prosopo/procaptcha-pow@2.12.2
  - @prosopo/procaptcha-puzzle@2.12.2
  - @prosopo/procaptcha-react@2.10.3

## 2.16.0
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

- 6c5b82f: Fall back to a `data:` URL when `blob:` is blocked, so a CSP that permits one scheme keeps the detector.
  
  `DetectorLoaderFromScript` imported the provider-served module text from a blob URL only. `blob:` and `data:` are gated by different CSP directives and sites commonly allow one without the other — a `script-src` of `*` matches neither, and a policy listing `data:` for scripts with `blob:` only under `worker-src` blocks the blob path outright. On such an origin the import threw, the caller fell through to its no-detector path, and the session sent no detector session id, no token and no head hash, so the provider recorded `MISSING_TOKEN` and served a challenge the session could not pass frictionlessly.
  
  - Percent-encoding rather than base64: the module is several hundred KB and `btoa(String.fromCharCode(...bytes))` overflows the call stack at that size.
  - The blob URL is revoked on every path, including when its own import fails.
  - `/* webpackIgnore: true */` sits alongside `/* @vite-ignore */`. Neither is redundant — `@vite-ignore` stops Vite analysing a non-literal specifier, `webpackIgnore` stops webpack rewriting it into a context module that cannot resolve a blob or data URL at runtime.
  - The import is injected as `ModuleImporter` so the fallback is testable without a real dynamic import.
  
  Known gap, not addressed here: `removeComments` in the shared build config strips both pragmas from `dist/`, so consumers bundling this package from npm still receive a bare `import(url)`. Emitting comments would leak source comments into shipped output, so that needs a mechanism which does not rely on a comment surviving compilation.
- Updated dependencies [929d99b]
- Updated dependencies [934fa5d]
- Updated dependencies [27f525e]
- Updated dependencies [af267c2]
  - @prosopo/types@5.8.0
  - @prosopo/api@4.2.0
  - @prosopo/procaptcha-common@2.13.1
  - @prosopo/procaptcha-pow@2.12.1
  - @prosopo/procaptcha-puzzle@2.12.1
  - @prosopo/procaptcha-react@2.10.2

## 2.15.1
### Patch Changes

- 46cca63: Make the post-PoW escalation handoff idempotent.
  
  Follow-up to the `CAPTCHA.NO_SESSION_FOUND` recovery fix: this is the other producer of the duplicate `/captcha/image` POST that fix had to recover from.
  
  Production, 2026-09-07, the same affected user:
  
  ```
  11:27:49.910  POST /pow/solution   200  escalation envelope returned
  11:27:50.263  POST /captcha/image  200  escalation session issued
  11:27:55.030  POST /captcha/image  400  CAPTCHA.NO_SESSION_FOUND, same session
  ```
  
  The provider mints exactly one escalation session per PoW solution and consumes it on the first challenge fetch. The PoW manager fires `onEscalate` from inside its `providerRetry`-wrapped `submit()`, so a throw anywhere after the handoff re-runs `submit()` and escalates a second time on the same envelope — mounting a second image widget against a session the first one already spent. `onEscalate` now ignores a repeat handoff for a sessionId it has already mounted; a genuinely new escalation session is still followed.
  
  Adds `escalationHandoff.integration.test.tsx`, which drives the real `ProcaptchaFrictionless` wrapper into the real image widget and its real `Manager` with only the network stubbed. The stub enforces the provider's one-shot session contract and returns the `NO_SESSION_FOUND` envelope in the response body rather than throwing — `HttpClientBase` only throws when a failure isn't JSON, so a 400 from the provider arrives as `challenge.error`, which is what the widget's recovery path keys off.
- 9e06d72: Stop `CAPTCHA.NO_SESSION_FOUND` leaving the widget on a dead checkbox.
  
  Users reported a checkbox reading "No session found" that never recovered, usually after pressing the image-challenge reload button. Provider logs show the shape clearly: `POST /captcha/image` returns 200 and issues a challenge, then 2-6 seconds later the *same* sessionId is POSTed again and the provider answers 400 `CAPTCHA.NO_SESSION_FOUND` — `checkAndRemoveSession` consumed the session when it issued the first challenge, so a second challenge fetch on that id can never succeed.
  
  Three defects combined to turn that into a permanent dead end.
  
  - **The manager re-sent a sessionId it had already spent.** `defaultState()` doesn't clear `sessionId` and `buildUpdateState` skips `undefined`, so a stale id survives `resetState()` and any path that re-enters `start()` re-sends it. `Manager` now remembers the id it exchanged for a challenge and, rather than making a request it knows the provider will reject, routes straight to the `CAPTCHA.NO_SESSION_FOUND` state the wrapper already listens for.
  
  - **Recovery was one-shot per outer widget lifetime and had no terminal branch.** `ProcaptchaWidget` always takes the `onSessionInvalidated` branch and returns before its own `frictionlessState.restart()` fallback, and its guard ref is fresh on every re-mount because the wrapper bumps the mount key. So once the wrapper's one-shot was spent, the second failure was handled by nobody: no re-mint, no restart, no message — just a stuck checkbox. `handleSessionInvalidated` is now a bounded counter (`MAX_SESSION_INVALIDATED_RETRIES`) rather than a boolean, it reports `exhausted` to the caller, a reload press clears it (a reload mints a genuinely new session, so it shouldn't spend the budget for the old one), and exhaustion falls over visibly through `fallOverWithStyle` — which schedules the existing 10-second full restart, so there is always a way back.
  
  - **`resetState(0)` never reset anything.** `0 || stateRef.current.attemptCount` kept the old count, so `attemptCount` accumulated across every re-mint and `start()`'s own `attemptCount >= 5` fall-over fired after five *cumulative* runs in a widget lifetime. Five successful reload presses were enough to drop the user onto the error placeholder. Now `??`, so callers passing literal `0` get the reset they asked for.
  - @prosopo/procaptcha-react@2.10.1

## 2.15.0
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
  - @prosopo/procaptcha-common@2.13.0
  - @prosopo/procaptcha-react@2.10.0
  - @prosopo/procaptcha-puzzle@2.12.0
  - @prosopo/procaptcha-pow@2.12.0
  - @prosopo/api@4.1.6
  - @prosopo/common@3.1.54

## 2.14.0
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
  - @prosopo/api@4.1.5
  - @prosopo/common@3.1.53
  - @prosopo/locale@3.4.1
  - @prosopo/procaptcha-common@2.12.6
  - @prosopo/procaptcha-pow@2.11.6
  - @prosopo/procaptcha-puzzle@2.11.6
  - @prosopo/procaptcha-react@2.9.122
  - @prosopo/types@5.6.0
  - @prosopo/widget-skeleton@2.8.7

## 2.13.23
### Patch Changes

- Updated dependencies [a62b994]
- Updated dependencies [a447afa]
- Updated dependencies [37ab95c]
  - @prosopo/types@5.5.3
  - @prosopo/procaptcha-puzzle@2.11.5
  - @prosopo/api@4.1.4
  - @prosopo/procaptcha-common@2.12.5
  - @prosopo/procaptcha-pow@2.11.5
  - @prosopo/procaptcha-react@2.9.121

## 2.13.22
### Patch Changes

- Updated dependencies [458cf17]
  - @prosopo/types@5.5.2
  - @prosopo/api@4.1.3
  - @prosopo/procaptcha-common@2.12.4
  - @prosopo/procaptcha-pow@2.11.4
  - @prosopo/procaptcha-puzzle@2.11.4
  - @prosopo/procaptcha-react@2.9.120

## 2.13.21
### Patch Changes

- Updated dependencies [0a88895]
  - @prosopo/types@5.5.1
  - @prosopo/api@4.1.2
  - @prosopo/procaptcha-common@2.12.3
  - @prosopo/procaptcha-pow@2.11.3
  - @prosopo/procaptcha-puzzle@2.11.3
  - @prosopo/procaptcha-react@2.9.119

## 2.13.20
### Patch Changes

  - @prosopo/procaptcha-common@2.12.2
  - @prosopo/procaptcha-react@2.9.118
  - @prosopo/procaptcha-pow@2.11.2
  - @prosopo/procaptcha-puzzle@2.11.2

## 2.13.19
### Patch Changes

- Updated dependencies [eb34de6]
  - @prosopo/types@5.5.0
  - @prosopo/api@4.1.1
  - @prosopo/procaptcha-common@2.12.1
  - @prosopo/procaptcha-pow@2.11.1
  - @prosopo/procaptcha-puzzle@2.11.1
  - @prosopo/procaptcha-react@2.9.117

## 2.13.18
### Patch Changes

- 4b1cb19: Correlate a site-supplied session id across render and verify.
  
  A site can now hand the widget its own session identifier — Protect's JTI, or any per-user session id it already holds — and have the provider confirm at verify time that the token was earned in that same session. Render it with `data-sessionid="..."` or `renderOptions.sessionId`, resolved the same way `mode` and `language` already are, so implicit, explicit and invisible-button renders all pick it up. Pass the same value as the new trailing `clientSessionId` argument to `ProsopoServer.isVerified`.
  
  The widget attaches it to the solution as `clientMetaData.clientSessionId`. It is persisted on the captcha record (PoW, puzzle and image alike) and mirrored to a new top-level `clientMetaData` key on the session record — an object rather than a flat field, because more render-time metadata is expected to land there. It survives the PoW→image/puzzle escalation handoff, since the escalated widget is mounted with the same config.
  
  At verify, when the value is supplied and the solve does not carry exactly that value — including carrying none at all, which is what a token minted outside the site's session looks like — the token is disapproved with the new `ResultReason.CLIENT_SESSION_MISMATCH` (`API.CLIENT_SESSION_MISMATCH`, translated in all 31 locales), recorded on both the captcha record and the session.
  
  Omitting the id preserves existing behaviour, so this is opt-in and backward compatible. The verify request field is `clientSessionId` rather than `sessionId` because `VerificationResponse.sessionId` already means the provider's own frictionless session; same-named request and response fields meaning different things would be a trap for integrators.
- Updated dependencies [4b1cb19]
  - @prosopo/types@5.4.0
  - @prosopo/locale@3.4.0
  - @prosopo/procaptcha-common@2.12.0
  - @prosopo/procaptcha-pow@2.11.0
  - @prosopo/procaptcha-puzzle@2.11.0
  - @prosopo/api@4.1.0
  - @prosopo/common@3.1.52
  - @prosopo/procaptcha-react@2.9.116

## 2.13.17
### Patch Changes

- Updated dependencies [b30ad41]
  - @prosopo/types@5.3.0
  - @prosopo/api@4.0.15
  - @prosopo/procaptcha-common@2.11.35
  - @prosopo/procaptcha-pow@2.10.42
  - @prosopo/procaptcha-puzzle@2.10.58
  - @prosopo/procaptcha-react@2.9.115

## 2.13.16
### Patch Changes

- 68a9b41: chore(deps): bump react and @types/react
- ce5a3d7: Fix the reload button on the image captcha closing the challenge instead of loading a new one. Reload now asks the frictionless wrapper for a fresh session and re-mounts the widget so a new challenge opens straight away, and the checkbox click position is carried over to the replacement solve
- Updated dependencies [68a9b41]
- Updated dependencies [68a9b41]
- Updated dependencies [ce5a3d7]
  - @prosopo/locale@3.3.1
  - @prosopo/procaptcha-common@2.11.34
  - @prosopo/procaptcha-pow@2.10.41
  - @prosopo/procaptcha-puzzle@2.10.57
  - @prosopo/procaptcha-react@2.9.114
  - @prosopo/types@5.2.6
  - @prosopo/api@4.0.14
  - @prosopo/common@3.1.51

## 2.13.15
### Patch Changes

- Updated dependencies [6411f64]
  - @prosopo/types@5.2.5
  - @prosopo/api@4.0.13
  - @prosopo/procaptcha-common@2.11.33
  - @prosopo/procaptcha-pow@2.10.40
  - @prosopo/procaptcha-puzzle@2.10.56
  - @prosopo/procaptcha-react@2.9.113

## 2.13.14
### Patch Changes

- Updated dependencies [c629c01]
  - @prosopo/types@5.2.4
  - @prosopo/api@4.0.12
  - @prosopo/procaptcha-common@2.11.32
  - @prosopo/procaptcha-pow@2.10.39
  - @prosopo/procaptcha-puzzle@2.10.55
  - @prosopo/procaptcha-react@2.9.112

## 2.13.13
### Patch Changes

- Updated dependencies [7faca4d]
- Updated dependencies [c971ef7]
  - @prosopo/types@5.2.3
  - @prosopo/api@4.0.11
  - @prosopo/procaptcha-common@2.11.31
  - @prosopo/procaptcha-pow@2.10.38
  - @prosopo/procaptcha-puzzle@2.10.54
  - @prosopo/procaptcha-react@2.9.111

## 2.13.12
### Patch Changes

- Updated dependencies [ae475a5]
  - @prosopo/types@5.2.2
  - @prosopo/api@4.0.10
  - @prosopo/procaptcha-common@2.11.30
  - @prosopo/procaptcha-pow@2.10.37
  - @prosopo/procaptcha-puzzle@2.10.53
  - @prosopo/procaptcha-react@2.9.110

## 2.13.11
### Patch Changes

- Updated dependencies [35f640f]
  - @prosopo/procaptcha-puzzle@2.10.52
  - @prosopo/types@5.2.1
  - @prosopo/api@4.0.9
  - @prosopo/procaptcha-common@2.11.29
  - @prosopo/procaptcha-pow@2.10.36
  - @prosopo/procaptcha-react@2.9.109

## 2.13.10
### Patch Changes

- Updated dependencies [234c737]
  - @prosopo/types@5.2.0
  - @prosopo/api@4.0.8
  - @prosopo/procaptcha-common@2.11.28
  - @prosopo/procaptcha-pow@2.10.35
  - @prosopo/procaptcha-puzzle@2.10.51
  - @prosopo/procaptcha-react@2.9.108

## 2.13.9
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
  - @prosopo/types@5.1.2
  - @prosopo/api@4.0.7
  - @prosopo/procaptcha-common@2.11.27
  - @prosopo/procaptcha-pow@2.10.34
  - @prosopo/procaptcha-puzzle@2.10.50
  - @prosopo/procaptcha-react@2.9.107

## 2.13.8
### Patch Changes

- Updated dependencies [2a07421]
- Updated dependencies [cec44bb]
  - @prosopo/procaptcha-puzzle@2.10.49
  - @prosopo/types@5.1.1
  - @prosopo/api@4.0.6
  - @prosopo/procaptcha-common@2.11.26
  - @prosopo/procaptcha-pow@2.10.33
  - @prosopo/procaptcha-react@2.9.106

## 2.13.7
### Patch Changes

- Updated dependencies [0def557]
  - @prosopo/types@5.1.0
  - @prosopo/api@4.0.5
  - @prosopo/procaptcha-common@2.11.25
  - @prosopo/procaptcha-pow@2.10.32
  - @prosopo/procaptcha-puzzle@2.10.48
  - @prosopo/procaptcha-react@2.9.105

## 2.13.6
### Patch Changes

- Updated dependencies [216f8cd]
- Updated dependencies [cc3ffe3]
  - @prosopo/types@5.0.4
  - @prosopo/procaptcha-common@2.11.24
  - @prosopo/api@4.0.4
  - @prosopo/procaptcha-pow@2.10.31
  - @prosopo/procaptcha-puzzle@2.10.47
  - @prosopo/procaptcha-react@2.9.104

## 2.13.5
### Patch Changes

- Updated dependencies [729349e]
- Updated dependencies [16dbab0]
- Updated dependencies [b525956]
- Updated dependencies [9091a78]
- Updated dependencies [063e69d]
- Updated dependencies [8a4d6ad]
  - @prosopo/procaptcha-common@2.11.23
  - @prosopo/procaptcha-react@2.9.103
  - @prosopo/procaptcha-pow@2.10.30
  - @prosopo/procaptcha-puzzle@2.10.46
  - @prosopo/types@5.0.3
  - @prosopo/widget-skeleton@2.8.6
  - @prosopo/locale@3.3.0
  - @prosopo/api@4.0.3
  - @prosopo/common@3.1.50

## 2.13.4
### Patch Changes

- Updated dependencies [d6cb841]
  - @prosopo/types@5.0.2
  - @prosopo/api@4.0.2
  - @prosopo/procaptcha-common@2.11.22
  - @prosopo/procaptcha-pow@2.10.29
  - @prosopo/procaptcha-puzzle@2.10.45
  - @prosopo/procaptcha-react@2.9.102

## 2.13.3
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

## 2.13.2
### Patch Changes

- 5d60541: Stop dropping detector bundles that arrive slowly, which made the frictionless POST go out with an empty token and no `detectorSessionId` — the provider then scored the session at 0 and served a challenge.
  
  `ASSIGN_TIMEOUT_MS` was 2000 ms and covered two legs. The assign POST serves the detector inline (~215 KB gzipped) over a connection that is always cold, because `/healthz` pins a different hostname than the assign target: fresh DNS, TLS and a CORS preflight all had to fit in the budget alongside the download, measured at 6.7s against staging. The cap is now 10 s and applies only to that request; the blob-URL import that parses and evaluates the bundle is untimed, since a timer cannot rescue a stalled main thread and only discards a bundle already in hand.
  
  `render()` and the invisible-button path now start the detector prefetch too. Only implicit render did, so pages using the explicit API — including any page that loads the bundle via dynamic import, where implicit render never runs — assigned a detector inline on the widget's critical path with no prefetch to fall back on.
- 2aabe73: Remove the client-controlled `detectorUnavailable` frictionless bypass. A client could set the flag and be handed a PoW challenge without any detection running. The flag is gone from the wire format, the API client and the widget; the only remaining bypasses are provider-side (maintenance mode, empty detector bundle pool).
  
  The frictionless decision machine now gates on payload presence after the access-rule ladder: no token serves a 3-round image captcha, a token without its head hash serves a 2-round one.
- Updated dependencies [9fec7bd]
- Updated dependencies [2aabe73]
- Updated dependencies [bcef918]
  - @prosopo/common@3.1.49
  - @prosopo/types@5.0.1
  - @prosopo/api@4.0.1
  - @prosopo/locale@3.2.9
  - @prosopo/procaptcha-common@2.11.21
  - @prosopo/procaptcha-pow@2.10.28
  - @prosopo/procaptcha-puzzle@2.10.44
  - @prosopo/procaptcha-react@2.9.101

## 2.13.1
### Patch Changes

- fa4fedb: Start the detector-bundle assignment at page load instead of after the widget mounts.
  
  Since the detector moved into the provider-served pool, the frictionless flow cannot begin until `/detector/assign` returns. That request was issued by `customDetectBot`, which only runs once React has mounted the widget — so it queued behind the bundle's dynamic-import chain. Measured on the staging demo, `assign` did not leave the browser until **1513 ms**, of which ~700 ms was purely waiting for chunks to arrive in sequence.
  
  Nothing in that request depends on React, i18n or the widget config: it needs the site key (a DOM attribute), the environment (a build-time constant) and the IP-mode flags (DOM attributes). The bundle entry now kicks it off as soon as it has read those, and `customDetectBot` claims the in-flight promise instead of starting its own.
  
  The prefetch is loaded by dynamic import so the provider selector and API client do not land in the entry chunk and delay first paint; the entry grows by ~400 bytes. It is fire-and-forget — a failed prefetch is indistinguishable from no prefetch, and the existing fallback path still resolves a provider itself.
  
  The cache is single-use and keyed on `(environment, ipMode, siteKey)`, so a retry — which is retrying precisely because the pinned pronode failed — re-resolves rather than reusing a stale pin, and a second widget with different flags cannot claim another's assignment.

## 2.13.0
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
- Updated dependencies [6f19cde]
- Updated dependencies [2bc8e73]
  - @prosopo/types@5.0.0
  - @prosopo/api@4.0.0
  - @prosopo/widget-skeleton@2.8.5
  - @prosopo/procaptcha-common@2.11.20
  - @prosopo/procaptcha-pow@2.10.27
  - @prosopo/procaptcha-puzzle@2.10.43
  - @prosopo/procaptcha-react@2.9.100

## 2.12.24
### Patch Changes

  - @prosopo/procaptcha-common@2.11.19
  - @prosopo/procaptcha-pow@2.10.26
  - @prosopo/procaptcha-puzzle@2.10.42
  - @prosopo/procaptcha-react@2.9.99

## 2.12.23
### Patch Changes

- Updated dependencies [1e0cf14]
- Updated dependencies [34f902a]
- Updated dependencies [9c55bcb]
- Updated dependencies [3f75ac4]
- Updated dependencies [52a6d96]
  - @prosopo/api@3.5.21
  - @prosopo/procaptcha-pow@2.10.25
  - @prosopo/procaptcha-puzzle@2.10.41
  - @prosopo/procaptcha-react@2.9.98

## 2.12.22
### Patch Changes

- e14fce6: chore(deps): bump vite to 6.4.3 and mongoose to 8.24.1, and adjust types for the mongoose 8.24 Document/ObjectId changes
- Updated dependencies [ab3499c]
- Updated dependencies [0e1171c]
- Updated dependencies [103318c]
- Updated dependencies [270a8d8]
- Updated dependencies [e14fce6]
  - @prosopo/procaptcha-common@2.11.18
  - @prosopo/procaptcha-pow@2.10.24
  - @prosopo/procaptcha-puzzle@2.10.40
  - @prosopo/locale@3.2.8
  - @prosopo/types@4.10.0
  - @prosopo/api@3.5.20
  - @prosopo/common@3.1.48
  - @prosopo/detector@3.5.14
  - @prosopo/procaptcha-react@2.9.97

## 2.12.21
### Patch Changes

- Updated dependencies [a0cb39e]
  - @prosopo/types@4.9.12
  - @prosopo/api@3.5.19
  - @prosopo/detector@3.5.13
  - @prosopo/procaptcha-common@2.11.17
  - @prosopo/procaptcha-pow@2.10.23
  - @prosopo/procaptcha-puzzle@2.10.39
  - @prosopo/procaptcha-react@2.9.96

## 2.12.20
### Patch Changes

- b9ca0e7: feat(decision-machine): thread puzzle fields and forward checkbox coords on escalation
  
  - Add optional `coords` and `puzzleEvents` to `DecisionMachineInput` so decision machines can gate on entry-point telemetry and puzzle drag trails.
  - Populate `coords` on the pow, puzzle and image `decide()` inputs. Puzzle also passes `puzzleEvents`. Image gains `behavioralDataPacked` / `deviceCapability` — previously always undefined, which silently disabled the global synthetic-mouse-timing check on the one captcha type it targets.
  - Extend `ProcaptchaEscalationHandler` with an optional `coords` argument so the PoW widget can forward its trusted checkbox click through the PoW→image/puzzle escalation. The frictionless wrapper prefers escalation coords over pending retry coords. Puzzle and image widgets already accept `startCoords`, so the escalated widget now seeds the salt with the real (x, y) instead of (0, 0).
- Updated dependencies [b9ca0e7]
- Updated dependencies [fde6896]
  - @prosopo/types@4.9.11
  - @prosopo/procaptcha-pow@2.10.22
  - @prosopo/common@3.1.47
  - @prosopo/api@3.5.18
  - @prosopo/detector@3.5.12
  - @prosopo/procaptcha-common@2.11.16
  - @prosopo/procaptcha-puzzle@2.10.38
  - @prosopo/procaptcha-react@2.9.95

## 2.12.19
### Patch Changes

  - @prosopo/procaptcha-common@2.11.15
  - @prosopo/procaptcha-pow@2.10.21
  - @prosopo/procaptcha-puzzle@2.10.37
  - @prosopo/procaptcha-react@2.9.94

## 2.12.18
### Patch Changes

- Updated dependencies [a41c1b5]
  - @prosopo/procaptcha-puzzle@2.10.36

## 2.12.17
### Patch Changes

- Updated dependencies [0a4f902]
  - @prosopo/types@4.9.10
  - @prosopo/procaptcha-pow@2.10.20
  - @prosopo/procaptcha-puzzle@2.10.35
  - @prosopo/api@3.5.17
  - @prosopo/detector@3.5.11
  - @prosopo/procaptcha-common@2.11.14
  - @prosopo/procaptcha-react@2.9.93

## 2.12.16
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
  - @prosopo/procaptcha-react@2.9.92
  - @prosopo/procaptcha-pow@2.10.19
  - @prosopo/procaptcha-puzzle@2.10.34
  - @prosopo/common@3.1.46
  - @prosopo/types@4.9.9
  - @prosopo/api@3.5.16
  - @prosopo/detector@3.5.10
  - @prosopo/procaptcha-common@2.11.13

## 2.12.15
### Patch Changes

- d0f3a52: perf(frictionless): fire provider-pin `/healthz` in parallel with `detect()` instead of serial after
  
  `customDetectBot` was resolving the provider pin (`getProcaptchaRandomActiveProvider`, which hits `/healthz` on the load-balancer DNS endpoint) only after `detect()` returned — so the healthz round-trip was fully serial with the detector suite's ~seconds of worker + fingerprint work. On the network waterfall this showed up as `index-*.js → blob → blob → healthz → frictionless`, with `healthz` blocking the `frictionless` POST from firing.
  
  Fire the pin resolution fire-and-forget at the very top of `customDetectBot`, before the `ExtensionLoader` / `DetectorLoader` dynamic imports even start. `getProcaptchaRandomActiveProvider` is memoised via `pinPromiseCache` keyed on `(env, ipMode)`, so:
  
  - catcher's internal `randomProviderSelectorFn` (called during `detect()`) hits the in-flight promise instead of firing its own healthz
  - the awaited `getProcaptchaRandomActiveProvider(...)` after `detect()` reuses the resolved promise
  
  Both cache keys are prewarmed — one for catcher's selector (no `ipMode`) and one matching the dapp's `data-ipv4`/`data-ipv6` if set. Same-key when the dapp is dual-stack (the common case), which is one healthz request total instead of two.
  
  Net effect: the healthz round-trip (~100–200 ms on cold DNS/TLS) now overlaps with detector work instead of following it. The `frictionless` POST becomes the next hop on the wire immediately after the workers post their scores back.

## 2.12.14
### Patch Changes

  - @prosopo/procaptcha-common@2.11.12
  - @prosopo/procaptcha-pow@2.10.18
  - @prosopo/procaptcha-puzzle@2.10.33
  - @prosopo/procaptcha-react@2.9.91

## 2.12.13
### Patch Changes

- ced80a4: perf(account,procaptcha-frictionless): move sr25519 keypair derivation into CryptoWorker + trim critical-path round-trips
  
  Reduces the frictionless client-side gap (last widget-bundle chunk → `POST /v1/prosopo/provider/client/captcha/frictionless`) by ~1s on constrained hardware (measured at 30x CPU throttle, mean over 5 samples: **3431ms → 2434ms, −997ms / −29%**).
  
  Three changes in one PR because they interact:
  
  1. **sr25519 keypair derivation moves off the main thread.** `ExtensionWeb2.createAccount` was calling `keyring.addFromMnemonic(mnemonic)` synchronously on the main thread. Internally that's `mnemonicToMiniSecret` → `sr25519FromSeed` → a scalar multiplication on Ristretto25519 via `@noble/curves`, dominated by `wNAFCached` / `getPrecomputes` / `multiply`. On a mid-tier laptop that's ~500ms of blocking main-thread work sitting inside the giant `HandlePostMessage → RunMicrotasks` task that also runs the DOM-bound detectors. CryptoWorker now does the derivation and returns the raw `{publicKey, secretKey}` bytes; main thread wraps them with `keyring.addFromPair(...)` which is cheap byte-packaging — no ECC work.
  
  2. **`entropyToMnemonic` + keypair derivation fused into a single worker task (`entropyToKeypair`).** Previously two sequential worker round-trips would have been needed (entropy → mnemonic on worker → return → mnemonic → keypair on worker → return). Fusing saves one postMessage transit (~30-80ms under throttle) on the critical path. The existing `entropyToMnemonic` task stays for callers that still want the mnemonic string standalone.
  
  3. **`CryptoWorkerManager.testWorker()` removed.** It was a Blob-URL-era defensive check — post-construction failures already surface via `worker.onerror` (which cleans up so the next `runTask` reinitialises), and task-level failures surface via `runTask`'s 10s timeout + reject (which triggers the main-thread fallback). Under Vite's `?worker&inline` constructor the round-trip is pure overhead. Removing it saves ~30-80ms per worker init on constrained hardware.
  
  Also: `customDetectBot` starts `ext.getAccount(config)` before calling `detect()` so the CryptoWorker task overlaps with the detector's module.evaluate + botScore work instead of gating them at the end.
  
  Fallback path is preserved end-to-end: worker construction failure or task timeout falls back to synchronous main-thread derivation via `entropyToMnemonic` + `keyring.addFromMnemonic`, matching prior behaviour for browsers that block workers (CSP, embedded WebViews).
  
  Measurement setup: Chrome via CDP, 30x CPU throttling, 5 samples each on identical hardware, gap timed from last js chunk `finish` → `healthz` request start (proxy for “widget can send frictionless POST”). Both sides use the same generation of the catcher-derived detector blob, so the delta reflects only the captcha-side changes.
  - @prosopo/procaptcha-common@2.11.11
  - @prosopo/procaptcha-pow@2.10.17
  - @prosopo/procaptcha-puzzle@2.10.32
  - @prosopo/procaptcha-react@2.9.90

## 2.12.12
### Patch Changes

  - @prosopo/common@3.1.45
  - @prosopo/procaptcha-pow@2.10.16
  - @prosopo/procaptcha-puzzle@2.10.31
  - @prosopo/procaptcha-react@2.9.89
  - @prosopo/procaptcha-common@2.11.10

## 2.12.11
### Patch Changes

- 85e8857: Record both the top-frame URL and the widget's own iframe URL on frictionless sessions.
  
  Previously the client only sent one field (`currentUrl`), which for embedded widgets resolved to the top-frame URL — so we lost visibility into which iframe endpoint the session was actually loaded through. Now the client sends both:
  
  - `currentUrl`: the top-frame URL (same resolution rules as before — same-origin iframes read `window.top.location.href` directly; cross-origin iframes fall back to `document.referrer`).
  - `iframeUrl`: the widget's own frame URL when embedded. Undefined when the widget IS the top frame (nothing to distinguish).
  
  Both fields are sanitised client- and server-side (origin + path only; query string, fragment and any embedded credentials stripped). The provider persists both on the `Session` record and re-uses them on post-PoW escalation sessions. Only `currentUrl` is gated in the frictionless decision machine (unchanged — missing `currentUrl` still forces an image captcha); `iframeUrl` is recorded for analytics.
  
  Both fields are also surfaced to the decision machines as raw signals: `RoutingMachineRawSignals` gains an optional `iframeUrl` populated from the freshly decrypted frictionless payload on the `route` phase, from the persisted Session record on the `postPow` phase, and from the cached Session in the dedup replay path — matching how `currentUrl` is already threaded through.
  
  Additionally, sessions carry a new computed boolean `isProtect`, set at session-creation time when the widget iframe was served from `protect.<tenant>` and embedded in a page on the same tenant (subdomain-of matching, dot-boundary safe — see `isProtectDeployment` in `@prosopo/util`). Persisted only when true (same pattern as `isEscalation`) and backed by a sparse `{isProtect, createdAt}` index so analytics can cheaply retrieve Protect sessions without re-parsing URLs. Post-PoW escalation sessions inherit the flag from the origin session.
- Updated dependencies [85e8857]
  - @prosopo/api@3.5.15
  - @prosopo/types@4.9.8
  - @prosopo/procaptcha-pow@2.10.15
  - @prosopo/procaptcha-puzzle@2.10.30
  - @prosopo/common@3.1.44
  - @prosopo/detector@3.5.9
  - @prosopo/procaptcha-common@2.11.9
  - @prosopo/procaptcha-react@2.9.88

## 2.12.10
### Patch Changes

- Updated dependencies [8bde5df]
  - @prosopo/types@4.9.7
  - @prosopo/api@3.5.14
  - @prosopo/detector@3.5.8
  - @prosopo/procaptcha-common@2.11.8
  - @prosopo/procaptcha-pow@2.10.14
  - @prosopo/procaptcha-puzzle@2.10.29
  - @prosopo/procaptcha-react@2.9.87

## 2.12.9
### Patch Changes

- 35d2784: Report the top-frame URL as `currentUrl` when the widget runs inside an iframe.
  
  Previously the frictionless client always sent `window.location.origin + pathname`, which is the iframe's own URL — so every session loaded through Protect's site-wide iframe (`protect.<tenant>.live/...`) reported the same widget endpoint regardless of which page the user was actually on. Downstream detectors (HEAD_HASH_OUTLIER's proxy-pool signal in particular) then saw diverse-geography traffic on one URL+UA fingerprint and treated our own iframe as a bot cluster.
  
  Resolution order for `currentUrl`:
  1. Top window → local `location.href` (widget is the top frame).
  2. Same-origin iframe → `window.top.location.href`.
  3. Cross-origin iframe → `document.referrer` (browser fills it subject to Referrer-Policy).
  4. Fallback → the iframe's own `location.href` so the field is never empty.
  
  Origin+path sanitisation is preserved across all paths — the query string, fragment and any embedded credentials are still stripped before the URL leaves the browser.

## 2.12.8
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
  - @prosopo/procaptcha-puzzle@2.10.28
  - @prosopo/procaptcha-pow@2.10.13
  - @prosopo/types@4.9.6
  - @prosopo/procaptcha-react@2.9.86
  - @prosopo/api@3.5.13
  - @prosopo/detector@3.5.7

## 2.12.7
### Patch Changes

- Updated dependencies [6cb3218]
  - @prosopo/types@4.9.5
  - @prosopo/api@3.5.12
  - @prosopo/detector@3.5.6
  - @prosopo/procaptcha-common@2.11.6
  - @prosopo/procaptcha-pow@2.10.12
  - @prosopo/procaptcha-puzzle@2.10.27
  - @prosopo/procaptcha-react@2.9.85

## 2.12.6
### Patch Changes

- Updated dependencies [de12b31]
- Updated dependencies [770954b]
  - @prosopo/types@4.9.4
  - @prosopo/api@3.5.11
  - @prosopo/detector@3.5.5
  - @prosopo/procaptcha-common@2.11.5
  - @prosopo/procaptcha-pow@2.10.11
  - @prosopo/procaptcha-puzzle@2.10.26
  - @prosopo/procaptcha-react@2.9.84

## 2.12.5
### Patch Changes

- 18d0287: fix(procaptcha-frictionless,procaptcha-pow,procaptcha-puzzle,procaptcha-react): auto-recover from `CAPTCHA.NO_SESSION_FOUND` on the inner widget without asking the user to click the checkbox a second time, and without dropping the click coordinates that would otherwise land in the solution salt as `(0, 0)`.
  
  Motivation. The in-flight dedupe added in the previous change only collapses `/captcha/{type}` POSTs that overlap in flight. A duplicate POST that fires ~1 s after the first has already settled (observed on iPhone WKWebView, incident 2026-07-01 21:23 UTC) still lands on a consumed session and returns `NO_SESSION_FOUND`. The pre-existing recovery for that case was a `setTimeout(restart, 100)` that tore the whole widget down and lost the checkbox click position.
  
  - `ProcaptchaProps` gains two optional props: `onSessionInvalidated(x?, y?)` and `startCoords: { x, y }`. Widgets not mounted under a recovery-aware parent still fall back to `frictionlessState.restart()`.
  - `procaptcha-pow`, `procaptcha-puzzle`, and `procaptcha-react` widgets now track the last `manager.start(x, y)` coords in a ref (either from the checkbox click or from `startCoords`) and, on the first `CAPTCHA.NO_SESSION_FOUND`, invoke `onSessionInvalidated(x, y)` instead of calling `restart()`. A per-instance ref makes it strictly one-shot — a second failure falls back to the existing restart path so a persistently broken session doesn't loop.
  - `ProcaptchaFrictionless` wires `onSessionInvalidated` through to each inner widget: it stashes the retry coords in a ref, re-runs its own `start()` (which re-invokes `/frictionless` and mints a fresh sessionId), then re-mounts the inner widget with `autoStart={true}` and `startCoords={x, y}`. The inner widget auto-fires `manager.start(x, y)` on mount so the eventual submit still embeds the real checkbox click position in the salt.
  - The recovery decision (one-shot fire, coord validation — `(0, 0)` and partial pairs are discarded because they're what an `autoStart` mount or an untrusted pointer event emits rather than a real click, and the consume-and-clear pending-coords ref) is extracted into `sessionInvalidatedRecovery.ts` with dedicated unit tests.
- Updated dependencies [18d0287]
  - @prosopo/types@4.9.3
  - @prosopo/procaptcha-pow@2.10.10
  - @prosopo/procaptcha-puzzle@2.10.25
  - @prosopo/procaptcha-react@2.9.83
  - @prosopo/api@3.5.10
  - @prosopo/detector@3.5.4
  - @prosopo/procaptcha-common@2.11.4

## 2.12.4
### Patch Changes

- 8814425: fix(api,procaptcha-frictionless): collapse the WKWebView "No session found" mount storm. Two independent client-side amplifiers were stacking to produce a cascade of `CAPTCHA.NO_SESSION_FOUND` errors during the frictionless → PoW hand-off in iPhone WKWebView.
  
  - `ProcaptchaFrictionless`'s outer `useEffect` depended on `[config, callbacks, detectBot, config.language]`. Host pages that recreate the `callbacks` object on every render (the common React pattern) refired the effect on each parent re-render and triggered a fresh `/frictionless` call each time. Deps are now the primitive widget identity (`config.account?.address`, `config.language`, `config.mode`) plus a `startedForKeyRef` guard, so React StrictMode double-invocation and same-identity re-renders are idempotent. `callbacks` and `detectBot` are still read live via the closure captured by `start()`.
  - `ProviderApi` had no in-flight guard on the three challenge-fetch calls, so a WKWebView duplicate POST (microseconds-apart) would race for the atomic `checkAndRemoveSession` on the same sessionId; the loser saw `NO_SESSION_FOUND`. A per-`(path, sessionId)` in-flight dedupe now attaches duplicate calls to the same Promise. Entry drops on settle, so a genuine retry after a real network error still fires a fresh POST; skipped when there's no sessionId to race on.
- Updated dependencies [8814425]
  - @prosopo/api@3.5.9
  - @prosopo/procaptcha-pow@2.10.9
  - @prosopo/procaptcha-puzzle@2.10.24
  - @prosopo/procaptcha-react@2.9.82

## 2.12.3
### Patch Changes

- Updated dependencies [f9e8c94]
- Updated dependencies [0983c51]
- Updated dependencies [7a434e0]
  - @prosopo/locale@3.2.6
  - @prosopo/procaptcha-pow@2.10.8
  - @prosopo/procaptcha-puzzle@2.10.23
  - @prosopo/types@4.9.2
  - @prosopo/common@3.1.43
  - @prosopo/procaptcha-react@2.9.81
  - @prosopo/api@3.5.8
  - @prosopo/detector@3.5.3
  - @prosopo/procaptcha-common@2.11.3

## 2.12.2
### Patch Changes

- 970bca2: feat(provider): record the page URL a frictionless session originated from and require it
  
  The frictionless client now reports the page it was rendered on (built from `window.location.origin + pathname`) in the challenge request, and the provider stores it on the session as `currentUrl`. The value is reduced to scheme + host + path on both the client and the provider (`sanitisePageUrl`): the query string, fragment and any embedded `user:pass@` credentials are stripped so URL-borne secrets (tokens, reset codes, session ids) are never persisted. A session whose request carries no usable page URL is treated as a bot signal and forced down the image-captcha path (`FrictionlessReason.MISSING_CURRENT_URL`).
- Updated dependencies [8986976]
- Updated dependencies [970bca2]
  - @prosopo/types@4.9.1
  - @prosopo/api@3.5.7
  - @prosopo/common@3.1.42
  - @prosopo/detector@3.5.2
  - @prosopo/procaptcha-common@2.11.2
  - @prosopo/procaptcha-pow@2.10.7
  - @prosopo/procaptcha-puzzle@2.10.22
  - @prosopo/procaptcha-react@2.9.80

## 2.12.1
### Patch Changes

- Updated dependencies [dfb0c53]
- Updated dependencies [6ecc576]
- Updated dependencies [619dc9f]
- Updated dependencies [11f1e8c]
- Updated dependencies [b166037]
- Updated dependencies [1111ff2]
- Updated dependencies [6a7b122]
  - @prosopo/common@3.1.41
  - @prosopo/widget-skeleton@2.8.4
  - @prosopo/types@4.9.0
  - @prosopo/api@3.5.6
  - @prosopo/detector@3.5.1
  - @prosopo/procaptcha-common@2.11.1
  - @prosopo/procaptcha-pow@2.10.6
  - @prosopo/procaptcha-puzzle@2.10.21
  - @prosopo/procaptcha-react@2.9.79

## 2.12.0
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
- Updated dependencies [005b817]
- Updated dependencies [12cd0a6]
  - @prosopo/procaptcha-common@2.11.0
  - @prosopo/detector@3.5.0
  - @prosopo/api@3.5.5
  - @prosopo/types@4.8.0
  - @prosopo/procaptcha-react@2.9.78
  - @prosopo/procaptcha-pow@2.10.5
  - @prosopo/procaptcha-puzzle@2.10.20

## 2.11.11
### Patch Changes

- Updated dependencies [bb98af1]
  - @prosopo/types@4.7.4
  - @prosopo/api@3.5.4
  - @prosopo/detector@3.4.47
  - @prosopo/load-balancer@2.9.21
  - @prosopo/procaptcha-common@2.10.28
  - @prosopo/procaptcha-pow@2.10.4
  - @prosopo/procaptcha-puzzle@2.10.19
  - @prosopo/procaptcha-react@2.9.77

## 2.11.10
### Patch Changes

- Updated dependencies [89ab6fc]
- Updated dependencies [0f3750b]
  - @prosopo/types@4.7.3
  - @prosopo/api@3.5.3
  - @prosopo/detector@3.4.46
  - @prosopo/load-balancer@2.9.20
  - @prosopo/procaptcha-common@2.10.27
  - @prosopo/procaptcha-pow@2.10.3
  - @prosopo/procaptcha-puzzle@2.10.18
  - @prosopo/procaptcha-react@2.9.76

## 2.11.9
### Patch Changes

- Updated dependencies [edcd450]
- Updated dependencies [5295c4b]
  - @prosopo/types@4.7.2
  - @prosopo/locale@3.2.5
  - @prosopo/procaptcha-pow@2.10.2
  - @prosopo/procaptcha-puzzle@2.10.17
  - @prosopo/procaptcha-react@2.9.75
  - @prosopo/api@3.5.2
  - @prosopo/common@3.1.40
  - @prosopo/detector@3.4.45
  - @prosopo/load-balancer@2.9.19
  - @prosopo/procaptcha-common@2.10.26

## 2.11.8
### Patch Changes

- 46fedf4: Auto-start image/puzzle widget after PoW escalation so the user does not need to click the checkbox a second time.
- Updated dependencies [46fedf4]
  - @prosopo/procaptcha-react@2.9.74
  - @prosopo/procaptcha-puzzle@2.10.16
  - @prosopo/types@4.7.1
  - @prosopo/api@3.5.1
  - @prosopo/detector@3.4.44
  - @prosopo/load-balancer@2.9.18
  - @prosopo/procaptcha-common@2.10.25
  - @prosopo/procaptcha-pow@2.10.1

## 2.11.7
### Patch Changes

- Updated dependencies [3a46191]
- Updated dependencies [dde23e8]
  - @prosopo/types@4.7.0
  - @prosopo/api@3.5.0
  - @prosopo/procaptcha-pow@2.10.0
  - @prosopo/detector@3.4.43
  - @prosopo/load-balancer@2.9.17
  - @prosopo/procaptcha-common@2.10.24
  - @prosopo/procaptcha-puzzle@2.10.15
  - @prosopo/procaptcha-react@2.9.73

## 2.11.6
### Patch Changes

- Updated dependencies [4626340]
  - @prosopo/types@4.6.1
  - @prosopo/api@3.4.14
  - @prosopo/detector@3.4.42
  - @prosopo/load-balancer@2.9.16
  - @prosopo/procaptcha-common@2.10.23
  - @prosopo/procaptcha-pow@2.9.10
  - @prosopo/procaptcha-puzzle@2.10.14
  - @prosopo/procaptcha-react@2.9.72

## 2.11.5
### Patch Changes

- Updated dependencies [55b1388]
  - @prosopo/types@4.6.0
  - @prosopo/procaptcha-pow@2.9.9
  - @prosopo/procaptcha-puzzle@2.10.13
  - @prosopo/procaptcha-react@2.9.71
  - @prosopo/api@3.4.13
  - @prosopo/common@3.1.39
  - @prosopo/detector@3.4.41
  - @prosopo/load-balancer@2.9.15
  - @prosopo/procaptcha-common@2.10.22

## 2.11.4
### Patch Changes

- Updated dependencies [9b91e85]
- Updated dependencies [c80a05b]
  - @prosopo/types@4.5.0
  - @prosopo/api@3.4.12
  - @prosopo/detector@3.4.40
  - @prosopo/load-balancer@2.9.14
  - @prosopo/procaptcha-common@2.10.21
  - @prosopo/procaptcha-pow@2.9.8
  - @prosopo/procaptcha-puzzle@2.10.12
  - @prosopo/procaptcha-react@2.9.70

## 2.11.3
### Patch Changes

- Updated dependencies [f69724f]
- Updated dependencies [3973078]
  - @prosopo/types@4.4.1
  - @prosopo/api@3.4.11
  - @prosopo/procaptcha-pow@2.9.7
  - @prosopo/procaptcha-puzzle@2.10.11
  - @prosopo/detector@3.4.39
  - @prosopo/load-balancer@2.9.13
  - @prosopo/procaptcha-common@2.10.20
  - @prosopo/procaptcha-react@2.9.69

## 2.11.2
### Patch Changes

- Updated dependencies [bc3813d]
- Updated dependencies [2d66d8e]
- Updated dependencies [4d05e3f]
  - @prosopo/types@4.4.0
  - @prosopo/procaptcha-react@2.9.68
  - @prosopo/api@3.4.10
  - @prosopo/detector@3.4.38
  - @prosopo/load-balancer@2.9.12
  - @prosopo/procaptcha-common@2.10.19
  - @prosopo/procaptcha-pow@2.9.6
  - @prosopo/procaptcha-puzzle@2.10.10

## 2.11.1
### Patch Changes

- Updated dependencies [b03dad1]
  - @prosopo/types@4.3.1
  - @prosopo/api@3.4.9
  - @prosopo/detector@3.4.37
  - @prosopo/load-balancer@2.9.11
  - @prosopo/procaptcha-common@2.10.18
  - @prosopo/procaptcha-pow@2.9.5
  - @prosopo/procaptcha-puzzle@2.10.9
  - @prosopo/procaptcha-react@2.9.67

## 2.11.0
### Minor Changes

- 2392aaf: Integrate the prosopo/dns sidecar against the procaptcha provider.
  
  - New admin endpoint `POST /v1/prosopo/provider/admin/dns/event` ingests batched DNS observation events from the sidecar (auth: admin sr25519 JWT) and merges resolver / peer IPs onto the matching Session record under a new `Session.dnsEvent` field.
  - Frictionless response carries a per-session `dns_url` when the pronode has `DNS_EVENT_SUBZONE` + `DNS_EVENT_HMAC_SECRET` set. The HMAC path mirrors the sidecar's Rust implementation so both sides agree without shared per-request state.
  - The frictionless bundle fires one no-cors GET to `dns_url` on detection completion (fire-and-forget; failures never affect the captcha flow).
  - `dns_url` is included on the `reuse_session` short-circuit path too, not only the new-session path — otherwise repeat visits from the same user/IP/sitekey combination silently dropped the observation hop.
  - Deploy compose entry for the sidecar plus a Caddy `layer4` SNI-passthrough block so the sidecar terminates TLS itself (no Cloudflare token needed). Caddy image must be rebuilt with the `caddy-l4` plugin.

### Patch Changes

- Updated dependencies [a1d60db]
- Updated dependencies [2392aaf]
  - @prosopo/types@4.3.0
  - @prosopo/api@3.4.8
  - @prosopo/common@3.1.38
  - @prosopo/detector@3.4.36
  - @prosopo/load-balancer@2.9.10
  - @prosopo/procaptcha-common@2.10.17
  - @prosopo/procaptcha-pow@2.9.4
  - @prosopo/procaptcha-puzzle@2.10.8
  - @prosopo/procaptcha-react@2.9.66

## 2.10.3
### Patch Changes

- Updated dependencies [d3db08d]
  - @prosopo/procaptcha-common@2.10.16
  - @prosopo/procaptcha-react@2.9.65
  - @prosopo/procaptcha-pow@2.9.3
  - @prosopo/procaptcha-puzzle@2.10.7

## 2.10.2
### Patch Changes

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
  - @prosopo/api@3.4.7
  - @prosopo/procaptcha-react@2.9.64
  - @prosopo/procaptcha-pow@2.9.2
  - @prosopo/procaptcha-puzzle@2.10.6
  - @prosopo/procaptcha-common@2.10.15
  - @prosopo/detector@3.4.35
  - @prosopo/load-balancer@2.9.9

## 2.10.1
### Patch Changes

- Updated dependencies [0fd81af]
  - @prosopo/common@3.1.37
  - @prosopo/load-balancer@2.9.8
  - @prosopo/procaptcha-pow@2.9.1
  - @prosopo/procaptcha-puzzle@2.10.5
  - @prosopo/procaptcha-react@2.9.63
  - @prosopo/procaptcha-common@2.10.14

## 2.10.0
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
  - @prosopo/procaptcha-pow@2.9.0
  - @prosopo/api@3.4.6
  - @prosopo/detector@3.4.34
  - @prosopo/load-balancer@2.9.7
  - @prosopo/procaptcha-common@2.10.13
  - @prosopo/procaptcha-puzzle@2.10.4
  - @prosopo/procaptcha-react@2.9.62

## 2.9.6
### Patch Changes

- Updated dependencies [d351362]
  - @prosopo/types@4.1.4
  - @prosopo/api@3.4.5
  - @prosopo/detector@3.4.33
  - @prosopo/load-balancer@2.9.6
  - @prosopo/procaptcha-common@2.10.12
  - @prosopo/procaptcha-pow@2.8.62
  - @prosopo/procaptcha-puzzle@2.10.3
  - @prosopo/procaptcha-react@2.9.61

## 2.9.5
### Patch Changes

- Updated dependencies [e2711ae]
- Updated dependencies [5786629]
  - @prosopo/types@4.1.3
  - @prosopo/locale@3.2.4
  - @prosopo/procaptcha-pow@2.8.61
  - @prosopo/procaptcha-puzzle@2.10.2
  - @prosopo/procaptcha-react@2.9.60
  - @prosopo/api@3.4.4
  - @prosopo/common@3.1.36
  - @prosopo/detector@3.4.32
  - @prosopo/load-balancer@2.9.5
  - @prosopo/procaptcha-common@2.10.11

## 2.9.4
### Patch Changes

- Updated dependencies [566c1f6]
  - @prosopo/widget-skeleton@2.8.3
  - @prosopo/procaptcha-pow@2.8.60
  - @prosopo/procaptcha-puzzle@2.10.1
  - @prosopo/procaptcha-react@2.9.59
  - @prosopo/types@4.1.2
  - @prosopo/procaptcha-common@2.10.10
  - @prosopo/api@3.4.3
  - @prosopo/detector@3.4.31
  - @prosopo/load-balancer@2.9.4

## 2.9.3
### Patch Changes

- 53bfd45: Detect when the widget is served over plain HTTP (an insecure browser context)
  and show a clear "Procaptcha requires a secure (HTTPS) connection" message
  instead of failing later with a cryptic `Provider Selection Failed` error.
  Procaptcha depends on secure-context-only browser APIs (e.g. SubtleCrypto), so
  the frictionless widget now short-circuits before the provider-selection retry
  loop when `window.isSecureContext` is false. Adds the `WIDGET.INSECURE_CONTEXT`
  translation key across all locales and an `isSecureBrowserContext` helper.
- Updated dependencies [53bfd45]
- Updated dependencies [91958da]
  - @prosopo/procaptcha-common@2.10.9
  - @prosopo/locale@3.2.3
  - @prosopo/procaptcha-puzzle@2.10.0
  - @prosopo/api@3.4.2
  - @prosopo/types@4.1.1
  - @prosopo/procaptcha-pow@2.8.59
  - @prosopo/procaptcha-react@2.9.58
  - @prosopo/common@3.1.35
  - @prosopo/detector@3.4.30
  - @prosopo/load-balancer@2.9.3

## 2.9.2
### Patch Changes

- Updated dependencies [6a741ce]
  - @prosopo/types@4.1.0
  - @prosopo/api@3.4.1
  - @prosopo/detector@3.4.29
  - @prosopo/load-balancer@2.9.2
  - @prosopo/procaptcha-common@2.10.8
  - @prosopo/procaptcha-pow@2.8.58
  - @prosopo/procaptcha-puzzle@2.9.2
  - @prosopo/procaptcha-react@2.9.57

## 2.9.1
### Patch Changes

- cc13a45: Defer the SIMD benchmark trigger to after the frictionless POST is in
  flight, and stop attaching SIMD readings to the frictionless request
  body. The previous `await detectionResult.getSimdReadings(0)` still
  waited a microtask cycle and the full RSA-OAEP + AES-GCM encryption
  (10–30ms) even when `timeoutMs` was `0`, and the benchmark itself —
  a CPU-bound WASM loop — was running concurrently with the BotScore
  worker, contending for cores on small VMs. Stretches like 344ms →
  1167ms on staging were attributable to the contention.
  
  The first-hop-wins semantics on the provider mean we just lose the
  frictionless-hop attach, not the signal — readings still attach on the
  captcha challenge GET and on solution submit.
  - @prosopo/procaptcha-common@2.10.7
  - @prosopo/procaptcha-pow@2.8.57
  - @prosopo/procaptcha-puzzle@2.9.1
  - @prosopo/procaptcha-react@2.9.56

## 2.9.0
### Minor Changes

- d865319: Add puzzle captcha (drag-to-target challenge) as a new captcha type:
  provider endpoints, manager + widget package, types, demo pages, and
  a `puzzleTolerance` site setting.

### Patch Changes

- 4aae4e6: Pull the frictionless POST critical path down by ~340ms on the test
  hardware via four focused changes:
  
  - **Inline Signer.** `@polkadot/extension-base/page/Signer` is now a
    static import in `ExtensionWeb2`. It's 0.5KB on disk but its dynamic
    import was costing ~190ms of network round-trip; inlining removes
    one separate chunk fetch + parse from the critical path.
  
  - **Pre-warm the CryptoWorker.** `CryptoWorkerManager` gains a public
    `prewarm()` that actually spawns the Worker and lets its script
    parse during chunk-load time. Previously the call at module load
    only instantiated the manager class; the worker itself spun up
    lazily on the first `runTask`, putting the ~500ms worker module-eval
    inside the first `createAccount()` call. Now it overlaps with chunk
    loading and is hot by the time it's needed.
  
  - **Prefetch providers at module load with an env-keyed cache.**
    `prefetchProviders` and `getRandomActiveProvider` share an in-flight
    `Promise<HardcodedProvider[]>` keyed by environment, so a module-load
    prefetch and the later `customDetectBot` Promise.all reuse the same
    network call. `procaptcha-frictionless` triggers the prefetch from
    module-import time using `PROSOPO_DEFAULT_ENVIRONMENT` (browser-safe
    `typeof process` guard + `EnvironmentTypesSchema.safeParse`), so the
    HTTP fetch overlaps with chunk download instead of running as part
    of the detection Promise.all.
  
  - **Lazy-load the three captcha solvers.** `ProcaptchaFrictionless`
    no longer statically imports `Procaptcha`, `ProcaptchaPuzzle`, and
    `ProcaptchaPow`; each is `await import(...)` at the point the
    frictionless response picks a type. Two of the three wrappers used
    to be dead weight in the initial bundle; now only the chosen solver
    is downloaded, after the frictionless POST has fired. Pulls ~64KB
    of solver UI (chosen wrapper + Emotion dev runtime + builder + lazy
    shim) out of the initial captchaRenderer chunk.
  
  Combined with the earlier worker-related changes, the frictionless POST
  on the puzzle-implicit test page is now ~1290ms vs ~1630ms before this
  batch, and ~6500ms in the original baseline. The remaining floor is
  dominated by the BotScoreWorker's obfuscated bundle parse + run.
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
- Updated dependencies [4aae4e6]
- Updated dependencies [d865319]
- Updated dependencies [273926d]
- Updated dependencies [753304b]
- Updated dependencies [8bb7286]
- Updated dependencies [f9ea09d]
- Updated dependencies [4aae4e6]
- Updated dependencies [4993813]
- Updated dependencies [5f1ae53]
  - @prosopo/types@4.0.0
  - @prosopo/api@3.4.0
  - @prosopo/load-balancer@2.9.1
  - @prosopo/locale@3.2.2
  - @prosopo/procaptcha-puzzle@2.9.0
  - @prosopo/procaptcha-pow@2.8.56
  - @prosopo/common@3.1.34
  - @prosopo/widget-skeleton@2.8.2
  - @prosopo/detector@3.4.28
  - @prosopo/procaptcha-common@2.10.6
  - @prosopo/procaptcha-react@2.9.55

## 2.8.62
### Patch Changes

- 819ed95: Adding invisible mode to session data
- Updated dependencies [819ed95]
- Updated dependencies [33a6c57]
  - @prosopo/types@3.16.1
  - @prosopo/api@3.3.2
  - @prosopo/load-balancer@2.9.0
  - @prosopo/detector@3.4.27
  - @prosopo/procaptcha-common@2.10.5
  - @prosopo/procaptcha-pow@2.8.55
  - @prosopo/procaptcha-react@2.9.54

## 2.8.61
### Patch Changes

- Updated dependencies [f6a4402]
- Updated dependencies [99dfb44]
  - @prosopo/types@3.16.0
  - @prosopo/api@3.3.1
  - @prosopo/detector@3.4.26
  - @prosopo/load-balancer@2.8.40
  - @prosopo/procaptcha-common@2.10.4
  - @prosopo/procaptcha-pow@2.8.54
  - @prosopo/procaptcha-react@2.9.53

## 2.8.60
### Patch Changes

- Updated dependencies [3e54c0a]
  - @prosopo/types@3.15.0
  - @prosopo/api@3.3.0
  - @prosopo/detector@3.4.25
  - @prosopo/load-balancer@2.8.39
  - @prosopo/procaptcha-common@2.10.3
  - @prosopo/procaptcha-pow@2.8.53
  - @prosopo/procaptcha-react@2.9.52

## 2.8.59
### Patch Changes

- Updated dependencies [946a8ba]
- Updated dependencies [5614814]
- Updated dependencies [b94890c]
  - @prosopo/types@3.14.1
  - @prosopo/locale@3.2.1
  - @prosopo/api@3.2.11
  - @prosopo/common@3.1.33
  - @prosopo/detector@3.4.24
  - @prosopo/load-balancer@2.8.38
  - @prosopo/procaptcha-common@2.10.2
  - @prosopo/procaptcha-pow@2.8.52
  - @prosopo/procaptcha-react@2.9.51

## 2.8.58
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
  - @prosopo/procaptcha-pow@2.8.51
  - @prosopo/procaptcha-react@2.9.50
  - @prosopo/common@3.1.32
  - @prosopo/detector@3.4.23
  - @prosopo/load-balancer@2.8.37

## 2.8.57
### Patch Changes

- Updated dependencies [73df23c]
- Updated dependencies [8139819]
- Updated dependencies [4a9c518]
  - @prosopo/procaptcha-common@2.10.0
  - @prosopo/widget-skeleton@2.8.0
  - @prosopo/common@3.1.31
  - @prosopo/procaptcha-pow@2.8.50
  - @prosopo/procaptcha-react@2.9.49
  - @prosopo/load-balancer@2.8.36

## 2.8.56
### Patch Changes

  - @prosopo/procaptcha-pow@2.8.49
  - @prosopo/procaptcha-react@2.9.48
  - @prosopo/types@3.13.3
  - @prosopo/procaptcha-common@2.9.41
  - @prosopo/api@3.2.9
  - @prosopo/detector@3.4.22
  - @prosopo/load-balancer@2.8.35

## 2.8.55
### Patch Changes

  - @prosopo/procaptcha-pow@2.8.48
  - @prosopo/procaptcha-react@2.9.47
  - @prosopo/types@3.13.2
  - @prosopo/procaptcha-common@2.9.40
  - @prosopo/api@3.2.8
  - @prosopo/detector@3.4.21
  - @prosopo/load-balancer@2.8.34

## 2.8.54
### Patch Changes

- Updated dependencies [20192d2]
  - @prosopo/widget-skeleton@2.7.14
  - @prosopo/procaptcha-pow@2.8.47
  - @prosopo/procaptcha-react@2.9.46
  - @prosopo/types@3.13.1
  - @prosopo/procaptcha-common@2.9.39
  - @prosopo/api@3.2.7
  - @prosopo/detector@3.4.20
  - @prosopo/load-balancer@2.8.33

## 2.8.53
### Patch Changes

- Updated dependencies [e6d9553]
  - @prosopo/types@3.13.0
  - @prosopo/procaptcha-pow@2.8.46
  - @prosopo/procaptcha-react@2.9.45
  - @prosopo/api@3.2.6
  - @prosopo/detector@3.4.19
  - @prosopo/load-balancer@2.8.32
  - @prosopo/procaptcha-common@2.9.38

## 2.8.52
### Patch Changes

- 730c61e: Speed up captcha
- Updated dependencies [730c61e]
- Updated dependencies [d5082a9]
- Updated dependencies [e1ea65f]
- Updated dependencies [c316257]
  - @prosopo/load-balancer@2.8.31
  - @prosopo/detector@3.4.18
  - @prosopo/types@3.12.3
  - @prosopo/procaptcha-common@2.9.37
  - @prosopo/api@3.2.5
  - @prosopo/procaptcha-pow@2.8.45
  - @prosopo/procaptcha-react@2.9.44

## 2.8.51
### Patch Changes

- Updated dependencies [dbcd098]
- Updated dependencies [adb89a6]
  - @prosopo/detector@3.4.17
  - @prosopo/locale@3.1.29
  - @prosopo/types@3.12.2
  - @prosopo/api@3.2.4
  - @prosopo/common@3.1.30
  - @prosopo/procaptcha-pow@2.8.44
  - @prosopo/procaptcha-react@2.9.43
  - @prosopo/load-balancer@2.8.30
  - @prosopo/procaptcha-common@2.9.36

## 2.8.50
### Patch Changes

- Updated dependencies [f5c8725]
  - @prosopo/detector@3.4.16

## 2.8.49
### Patch Changes

- Updated dependencies [c5ee492]
- Updated dependencies [a90eb54]
  - @prosopo/common@3.1.29
  - @prosopo/types@3.12.1
  - @prosopo/load-balancer@2.8.29
  - @prosopo/procaptcha-pow@2.8.43
  - @prosopo/procaptcha-react@2.9.42
  - @prosopo/api@3.2.3
  - @prosopo/detector@3.4.15
  - @prosopo/procaptcha-common@2.9.35

## 2.8.48
### Patch Changes

- Updated dependencies [759d4e6]
- Updated dependencies [676c5f2]
- Updated dependencies [feaca02]
  - @prosopo/detector@3.4.14
  - @prosopo/load-balancer@2.8.28
  - @prosopo/types@3.12.0
  - @prosopo/procaptcha-common@2.9.34
  - @prosopo/api@3.2.2
  - @prosopo/procaptcha-pow@2.8.42
  - @prosopo/procaptcha-react@2.9.41

## 2.8.47
### Patch Changes

- Updated dependencies [8148587]
  - @prosopo/detector@3.4.13
  - @prosopo/types@3.11.1
  - @prosopo/api@3.2.1
  - @prosopo/load-balancer@2.8.27
  - @prosopo/procaptcha-common@2.9.33
  - @prosopo/procaptcha-pow@2.8.41
  - @prosopo/procaptcha-react@2.9.40

## 2.8.46
### Patch Changes

- Updated dependencies [5444635]
  - @prosopo/detector@3.4.12

## 2.8.45
### Patch Changes

- Updated dependencies [7f6ffc5]
  - @prosopo/types@3.11.0
  - @prosopo/api@3.2.0
  - @prosopo/procaptcha-react@2.9.39
  - @prosopo/detector@3.4.11
  - @prosopo/load-balancer@2.8.26
  - @prosopo/procaptcha-common@2.9.32
  - @prosopo/procaptcha-pow@2.8.40

## 2.8.44
### Patch Changes

- Updated dependencies [bca43e5]
  - @prosopo/detector@3.4.10

## 2.8.43
### Patch Changes

- Updated dependencies [ce4f831]
- Updated dependencies [93fa086]
- Updated dependencies [4de47f5]
  - @prosopo/detector@3.4.9
  - @prosopo/types@3.10.2
  - @prosopo/api@3.1.49
  - @prosopo/load-balancer@2.8.25
  - @prosopo/procaptcha-common@2.9.31
  - @prosopo/procaptcha-pow@2.8.39
  - @prosopo/procaptcha-react@2.9.38

## 2.8.42
### Patch Changes

- Updated dependencies [cde7550]
  - @prosopo/types@3.10.1
  - @prosopo/api@3.1.48
  - @prosopo/detector@3.4.8
  - @prosopo/load-balancer@2.8.24
  - @prosopo/procaptcha-common@2.9.30
  - @prosopo/procaptcha-pow@2.8.38
  - @prosopo/procaptcha-react@2.9.37

## 2.8.41
### Patch Changes

- Updated dependencies [ad6d622]
  - @prosopo/types@3.10.0
  - @prosopo/api@3.1.47
  - @prosopo/detector@3.4.7
  - @prosopo/load-balancer@2.8.23
  - @prosopo/procaptcha-common@2.9.29
  - @prosopo/procaptcha-pow@2.8.37
  - @prosopo/procaptcha-react@2.9.36

## 2.8.40
### Patch Changes

- Updated dependencies [ff58a70]
- Updated dependencies [592adf1]
  - @prosopo/types@3.9.0
  - @prosopo/procaptcha-react@2.9.35
  - @prosopo/procaptcha-pow@2.8.36
  - @prosopo/api@3.1.46
  - @prosopo/detector@3.4.6
  - @prosopo/load-balancer@2.8.22
  - @prosopo/procaptcha-common@2.9.28

## 2.8.39
### Patch Changes

  - @prosopo/procaptcha-react@2.9.34

## 2.8.38
### Patch Changes

- Updated dependencies [d2431cd]
  - @prosopo/types@3.8.4
  - @prosopo/api@3.1.45
  - @prosopo/detector@3.4.5
  - @prosopo/load-balancer@2.8.21
  - @prosopo/procaptcha-common@2.9.27
  - @prosopo/procaptcha-pow@2.8.35
  - @prosopo/procaptcha-react@2.9.33

## 2.8.37
### Patch Changes

  - @prosopo/procaptcha-react@2.9.32

## 2.8.36
### Patch Changes

- Updated dependencies [bd6995b]
  - @prosopo/detector@3.4.4
  - @prosopo/types@3.8.3
  - @prosopo/api@3.1.44
  - @prosopo/load-balancer@2.8.20
  - @prosopo/procaptcha-common@2.9.26
  - @prosopo/procaptcha-pow@2.8.34
  - @prosopo/procaptcha-react@2.9.31

## 2.8.35
### Patch Changes

- Updated dependencies [9633e58]
  - @prosopo/types@3.8.2
  - @prosopo/api@3.1.43
  - @prosopo/detector@3.4.3
  - @prosopo/load-balancer@2.8.19
  - @prosopo/procaptcha-common@2.9.25
  - @prosopo/procaptcha-pow@2.8.33
  - @prosopo/procaptcha-react@2.9.30

## 2.8.34
### Patch Changes

- Updated dependencies [f52a5c1]
  - @prosopo/types@3.8.1
  - @prosopo/api@3.1.42
  - @prosopo/detector@3.4.2
  - @prosopo/load-balancer@2.8.18
  - @prosopo/procaptcha-common@2.9.24
  - @prosopo/procaptcha-pow@2.8.32
  - @prosopo/procaptcha-react@2.9.29

## 2.8.33
### Patch Changes

  - @prosopo/procaptcha-react@2.9.28

## 2.8.32
### Patch Changes

- Updated dependencies [15254a3]
  - @prosopo/detector@3.4.1

## 2.8.31
### Patch Changes

- 0a38892: feat/cross-os-testing
- a8faa9a: bump license year
- 7543d17: mouse movements bot stopping
- 3acc333: Release 3.3.0
- Updated dependencies [a53526b]
- Updated dependencies [f3cf586]
- Updated dependencies [3acc333]
- Updated dependencies [3acc333]
- Updated dependencies [3acc333]
- Updated dependencies [0a38892]
- Updated dependencies [1ee3d80]
- Updated dependencies [a8faa9a]
- Updated dependencies [6a4d57d]
- Updated dependencies [7543d17]
- Updated dependencies [fe9fe22]
- Updated dependencies [3acc333]
- Updated dependencies [4ac7ef0]
  - @prosopo/procaptcha-pow@2.8.31
  - @prosopo/procaptcha-common@2.9.23
  - @prosopo/detector@3.4.0
  - @prosopo/types@3.8.0
  - @prosopo/procaptcha-react@2.9.27
  - @prosopo/widget-skeleton@2.7.13
  - @prosopo/load-balancer@2.8.17
  - @prosopo/common@3.1.28
  - @prosopo/locale@3.1.28
  - @prosopo/api@3.1.41

## 2.8.30
### Patch Changes

  - @prosopo/procaptcha-react@2.9.26

## 2.8.29
### Patch Changes

- Updated dependencies [c6faa77]
  - @prosopo/detector@3.3.24

## 2.8.28
### Patch Changes

  - @prosopo/procaptcha-react@2.9.25

## 2.8.27
### Patch Changes

- caf53e2: Async user creation
- Updated dependencies [caf53e2]
  - @prosopo/detector@3.3.23

## 2.8.26
### Patch Changes

- Updated dependencies [ea5f1f8]
  - @prosopo/detector@3.3.22

## 2.8.25
### Patch Changes

- Updated dependencies [141e462]
  - @prosopo/procaptcha-pow@2.8.30
  - @prosopo/types@3.7.2
  - @prosopo/api@3.1.40
  - @prosopo/detector@3.3.21
  - @prosopo/load-balancer@2.8.16
  - @prosopo/procaptcha-common@2.9.22
  - @prosopo/procaptcha-react@2.9.24

## 2.8.24
### Patch Changes

- Updated dependencies [345b25b]
  - @prosopo/procaptcha-pow@2.8.29
  - @prosopo/types@3.7.1
  - @prosopo/api@3.1.39
  - @prosopo/detector@3.3.20
  - @prosopo/load-balancer@2.8.15
  - @prosopo/procaptcha-common@2.9.21
  - @prosopo/procaptcha-react@2.9.23

## 2.8.23
### Patch Changes

- Updated dependencies [ce70a2b]
- Updated dependencies [c2b940f]
- Updated dependencies [5ad6f48]
- Updated dependencies [f6b5094]
- Updated dependencies [e01227b]
  - @prosopo/types@3.7.0
  - @prosopo/detector@3.3.19
  - @prosopo/locale@3.1.27
  - @prosopo/api@3.1.38
  - @prosopo/common@3.1.27
  - @prosopo/load-balancer@2.8.14
  - @prosopo/procaptcha-common@2.9.20
  - @prosopo/procaptcha-pow@2.8.28
  - @prosopo/procaptcha-react@2.9.22

## 2.8.22
### Patch Changes

- 7d5eb3f: bump
- Updated dependencies [7d5eb3f]
  - @prosopo/api@3.1.37
  - @prosopo/common@3.1.26
  - @prosopo/detector@3.3.18
  - @prosopo/load-balancer@2.8.13
  - @prosopo/locale@3.1.26
  - @prosopo/procaptcha-common@2.9.19
  - @prosopo/procaptcha-pow@2.8.27
  - @prosopo/procaptcha-react@2.9.21
  - @prosopo/types@3.6.4
  - @prosopo/widget-skeleton@2.7.12

## 2.8.21
### Patch Changes

- 93d92a7: little bump for publish all
- Updated dependencies [93d92a7]
  - @prosopo/api@3.1.36
  - @prosopo/common@3.1.25
  - @prosopo/detector@3.3.17
  - @prosopo/load-balancer@2.8.12
  - @prosopo/locale@3.1.25
  - @prosopo/procaptcha-common@2.9.18
  - @prosopo/procaptcha-pow@2.8.26
  - @prosopo/procaptcha-react@2.9.20
  - @prosopo/types@3.6.3
  - @prosopo/widget-skeleton@2.7.11

## 2.8.20
### Patch Changes

- 8ee8434: bump node engines to 24 and npm version to 11
- cfee479: make @prosopo/config a dev dep
- Updated dependencies [8ee8434]
- Updated dependencies [cfee479]
  - @prosopo/procaptcha-common@2.9.17
  - @prosopo/procaptcha-react@2.9.19
  - @prosopo/widget-skeleton@2.7.10
  - @prosopo/procaptcha-pow@2.8.25
  - @prosopo/load-balancer@2.8.11
  - @prosopo/detector@3.3.16
  - @prosopo/common@3.1.24
  - @prosopo/locale@3.1.24
  - @prosopo/types@3.6.2
  - @prosopo/api@3.1.35

## 2.8.19
### Patch Changes

- e926831: mega mini bump for all to trigger publish all
- Updated dependencies [e926831]
  - @prosopo/config@3.1.23
  - @prosopo/api@3.1.34
  - @prosopo/common@3.1.23
  - @prosopo/detector@3.3.15
  - @prosopo/load-balancer@2.8.10
  - @prosopo/locale@3.1.23
  - @prosopo/procaptcha-common@2.9.16
  - @prosopo/procaptcha-pow@2.8.24
  - @prosopo/procaptcha-react@2.9.18
  - @prosopo/types@3.6.1
  - @prosopo/widget-skeleton@2.7.9

## 2.8.18
### Patch Changes

- Updated dependencies [9128d5e]
- Updated dependencies [9128d5e]
  - @prosopo/procaptcha-common@2.9.15
  - @prosopo/procaptcha-pow@2.8.23
  - @prosopo/procaptcha-react@2.9.17

## 2.8.17
### Patch Changes

  - @prosopo/procaptcha-react@2.9.16

## 2.8.16
### Patch Changes

  - @prosopo/procaptcha-react@2.9.15

## 2.8.15
### Patch Changes

- 8ce9205: Change engine requirements
- b6e98b2: Run npm audit
- Updated dependencies [15ae7cf]
- Updated dependencies [bb5f41c]
- Updated dependencies [aa8216a]
- Updated dependencies [8ce9205]
- Updated dependencies [df79c03]
- Updated dependencies [b6e98b2]
  - @prosopo/types@3.6.0
  - @prosopo/detector@3.3.14
  - @prosopo/procaptcha-common@2.9.14
  - @prosopo/procaptcha-react@2.9.14
  - @prosopo/widget-skeleton@2.7.8
  - @prosopo/procaptcha-pow@2.8.22
  - @prosopo/load-balancer@2.8.9
  - @prosopo/common@3.1.22
  - @prosopo/locale@3.1.22
  - @prosopo/api@3.1.33
  - @prosopo/config@3.1.22

## 2.8.14
### Patch Changes

- Updated dependencies [8f1773a]
  - @prosopo/types@3.5.11
  - @prosopo/api@3.1.32
  - @prosopo/detector@3.3.13
  - @prosopo/load-balancer@2.8.8
  - @prosopo/procaptcha-common@2.9.13
  - @prosopo/procaptcha-pow@2.8.21
  - @prosopo/procaptcha-react@2.9.13

## 2.8.13
### Patch Changes

- cb8ab85: head entropy for bot detection
- Updated dependencies [cb8ab85]
  - @prosopo/detector@3.3.12
  - @prosopo/types@3.5.10
  - @prosopo/api@3.1.31
  - @prosopo/load-balancer@2.8.7
  - @prosopo/procaptcha-common@2.9.12
  - @prosopo/procaptcha-pow@2.8.20
  - @prosopo/procaptcha-react@2.9.12

## 2.8.12
### Patch Changes

- Updated dependencies [43907e8]
- Updated dependencies [005ce66]
- Updated dependencies [b58046d]
- Updated dependencies [7101036]
  - @prosopo/types@3.5.9
  - @prosopo/load-balancer@2.8.6
  - @prosopo/api@3.1.30
  - @prosopo/detector@3.3.11
  - @prosopo/procaptcha-common@2.9.11
  - @prosopo/procaptcha-pow@2.8.19
  - @prosopo/procaptcha-react@2.9.11

## 2.8.11
### Patch Changes

- Updated dependencies [e5c259d]
  - @prosopo/detector@3.3.10
  - @prosopo/types@3.5.8
  - @prosopo/api@3.1.29
  - @prosopo/load-balancer@2.8.5
  - @prosopo/procaptcha-common@2.9.10
  - @prosopo/procaptcha-pow@2.8.18
  - @prosopo/procaptcha-react@2.9.10

## 2.8.10
### Patch Changes

- Updated dependencies [c9d8fdf]
- Updated dependencies [b8185a4]
- Updated dependencies [3a027ef]
  - @prosopo/api@3.1.28
  - @prosopo/common@3.1.21
  - @prosopo/config@3.1.21
  - @prosopo/detector@3.3.9
  - @prosopo/procaptcha-pow@2.8.17
  - @prosopo/load-balancer@2.8.4
  - @prosopo/procaptcha-react@2.9.9
  - @prosopo/locale@3.1.21
  - @prosopo/procaptcha-common@2.9.9
  - @prosopo/types@3.5.7
  - @prosopo/widget-skeleton@2.7.7

## 2.8.9
### Patch Changes

- Updated dependencies [5d11a81]
  - @prosopo/types@3.5.6
  - @prosopo/api@3.1.27
  - @prosopo/detector@3.3.8
  - @prosopo/load-balancer@2.8.3
  - @prosopo/procaptcha-common@2.9.8
  - @prosopo/procaptcha-pow@2.8.16
  - @prosopo/procaptcha-react@2.9.8

## 2.8.8
### Patch Changes

- Updated dependencies [494c5a8]
  - @prosopo/types@3.5.5
  - @prosopo/api@3.1.26
  - @prosopo/detector@3.3.7
  - @prosopo/load-balancer@2.8.2
  - @prosopo/procaptcha-common@2.9.7
  - @prosopo/procaptcha-pow@2.8.15
  - @prosopo/procaptcha-react@2.9.7

## 2.8.7
### Patch Changes

- Updated dependencies [08ff50f]
  - @prosopo/types@3.5.4
  - @prosopo/api@3.1.25
  - @prosopo/detector@3.3.6
  - @prosopo/load-balancer@2.8.1
  - @prosopo/procaptcha-common@2.9.6
  - @prosopo/procaptcha-pow@2.8.14
  - @prosopo/procaptcha-react@2.9.6

## 2.8.6
### Patch Changes

- Updated dependencies [04d0f1a]
- Updated dependencies [1e3a838]
  - @prosopo/load-balancer@2.8.0
  - @prosopo/detector@3.3.5
  - @prosopo/config@3.1.20
  - @prosopo/procaptcha-common@2.9.5
  - @prosopo/api@3.1.24
  - @prosopo/common@3.1.20
  - @prosopo/locale@3.1.20
  - @prosopo/procaptcha-pow@2.8.13
  - @prosopo/procaptcha-react@2.9.5
  - @prosopo/types@3.5.3
  - @prosopo/widget-skeleton@2.7.6

## 2.8.5
### Patch Changes

- 5659b24: Release 3.4.4
- Updated dependencies [f912439]
- Updated dependencies [5659b24]
  - @prosopo/common@3.1.19
  - @prosopo/procaptcha-common@2.9.4
  - @prosopo/procaptcha-react@2.9.4
  - @prosopo/widget-skeleton@2.7.5
  - @prosopo/procaptcha-pow@2.8.12
  - @prosopo/load-balancer@2.7.12
  - @prosopo/detector@3.3.4
  - @prosopo/locale@3.1.19
  - @prosopo/types@3.5.2
  - @prosopo/api@3.1.23
  - @prosopo/config@3.1.19

## 2.8.4
### Patch Changes

- 52cd544: Integrity checks
- 50c4120: Release 3.4.3
- Updated dependencies [52cd544]
- Updated dependencies [b8cc590]
- Updated dependencies [b117ba3]
- Updated dependencies [50c4120]
  - @prosopo/detector@3.3.3
  - @prosopo/types@3.5.1
  - @prosopo/procaptcha-common@2.9.3
  - @prosopo/procaptcha-react@2.9.3
  - @prosopo/widget-skeleton@2.7.4
  - @prosopo/procaptcha-pow@2.8.11
  - @prosopo/load-balancer@2.7.11
  - @prosopo/common@3.1.18
  - @prosopo/locale@3.1.18
  - @prosopo/api@3.1.22
  - @prosopo/config@3.1.18

## 2.8.3
### Patch Changes

- 618703f: Release 3.4.2
- Updated dependencies [618703f]
- Updated dependencies [e20ad6b]
  - @prosopo/procaptcha-common@2.9.2
  - @prosopo/procaptcha-react@2.9.2
  - @prosopo/widget-skeleton@2.7.3
  - @prosopo/procaptcha-pow@2.8.10
  - @prosopo/load-balancer@2.7.10
  - @prosopo/detector@3.3.2
  - @prosopo/common@3.1.17
  - @prosopo/locale@3.1.17
  - @prosopo/types@3.5.0
  - @prosopo/api@3.1.21
  - @prosopo/config@3.1.17

## 2.8.2
### Patch Changes

- 11303d9: Release 3.4.0
- 18cb28b: Release 3.4.1
- Updated dependencies [11303d9]
- Updated dependencies [18cb28b]
- Updated dependencies [11303d9]
  - @prosopo/procaptcha-common@2.9.1
  - @prosopo/procaptcha-react@2.9.1
  - @prosopo/widget-skeleton@2.7.2
  - @prosopo/procaptcha-pow@2.8.9
  - @prosopo/load-balancer@2.7.9
  - @prosopo/detector@3.3.1
  - @prosopo/common@3.1.16
  - @prosopo/locale@3.1.16
  - @prosopo/types@3.4.1
  - @prosopo/api@3.1.20
  - @prosopo/config@3.1.16

## 2.8.1
### Patch Changes

- f3f7aec: Release 3.4.0
- Updated dependencies [f3f7aec]
- Updated dependencies [6768f14]
  - @prosopo/procaptcha-common@2.9.0
  - @prosopo/procaptcha-react@2.9.0
  - @prosopo/widget-skeleton@2.7.1
  - @prosopo/procaptcha-pow@2.8.8
  - @prosopo/load-balancer@2.7.8
  - @prosopo/detector@3.3.0
  - @prosopo/common@3.1.15
  - @prosopo/locale@3.1.15
  - @prosopo/types@3.4.0
  - @prosopo/api@3.1.19
  - @prosopo/config@3.1.15

## 2.8.0
### Minor Changes

- 97edf3f: Adding dom manip checks

### Patch Changes

- Release 3.3.1
- 0824221: Release 3.2.4
- Updated dependencies [97edf3f]
- Updated dependencies
- Updated dependencies [0824221]
- Updated dependencies [72810f4]
  - @prosopo/widget-skeleton@2.7.0
  - @prosopo/detector@3.2.0
  - @prosopo/types@3.3.0
  - @prosopo/procaptcha-common@2.8.7
  - @prosopo/procaptcha-react@2.8.7
  - @prosopo/procaptcha-pow@2.8.7
  - @prosopo/load-balancer@2.7.7
  - @prosopo/common@3.1.14
  - @prosopo/locale@3.1.14
  - @prosopo/api@3.1.18
  - @prosopo/config@3.1.14

## 2.7.6
### Patch Changes

- 008d112: Release 3.3.0
- Updated dependencies [5137f01]
- Updated dependencies [0555cd8]
- Updated dependencies [509be28]
- Updated dependencies [008d112]
  - @prosopo/detector@3.1.6
  - @prosopo/types@3.2.1
  - @prosopo/procaptcha-common@2.8.6
  - @prosopo/procaptcha-react@2.8.6
  - @prosopo/widget-skeleton@2.6.14
  - @prosopo/procaptcha-pow@2.8.6
  - @prosopo/load-balancer@2.7.6
  - @prosopo/common@3.1.13
  - @prosopo/locale@3.1.13
  - @prosopo/api@3.1.17
  - @prosopo/config@3.1.13

## 2.7.5
### Patch Changes

- 0824221: Release 3.2.4
- Updated dependencies [cf48565]
- Updated dependencies [0824221]
- Updated dependencies [72810f4]
  - @prosopo/types@3.2.0
  - @prosopo/procaptcha-common@2.8.5
  - @prosopo/procaptcha-react@2.8.5
  - @prosopo/widget-skeleton@2.6.13
  - @prosopo/procaptcha-pow@2.8.5
  - @prosopo/load-balancer@2.7.5
  - @prosopo/detector@3.1.5
  - @prosopo/common@3.1.12
  - @prosopo/locale@3.1.12
  - @prosopo/api@3.1.16
  - @prosopo/config@3.1.12

## 2.7.4
### Patch Changes

- 1a23649: Release 3.2.3
- Updated dependencies [0d1a33e]
- Updated dependencies [0d1a33e]
- Updated dependencies [1a23649]
  - @prosopo/locale@3.1.11
  - @prosopo/types@3.1.4
  - @prosopo/procaptcha-common@2.8.4
  - @prosopo/procaptcha-react@2.8.4
  - @prosopo/widget-skeleton@2.6.12
  - @prosopo/procaptcha-pow@2.8.4
  - @prosopo/load-balancer@2.7.4
  - @prosopo/detector@3.1.4
  - @prosopo/common@3.1.11
  - @prosopo/api@3.1.15
  - @prosopo/config@3.1.11

## 2.7.3
### Patch Changes

- 657a827: Release 3.2.2
- Updated dependencies [36b23e0]
- Updated dependencies [657a827]
  - @prosopo/api@3.1.14
  - @prosopo/procaptcha-common@2.8.3
  - @prosopo/procaptcha-react@2.8.3
  - @prosopo/widget-skeleton@2.6.11
  - @prosopo/procaptcha-pow@2.8.3
  - @prosopo/load-balancer@2.7.3
  - @prosopo/detector@3.1.3
  - @prosopo/common@3.1.10
  - @prosopo/locale@3.1.10
  - @prosopo/types@3.1.3
  - @prosopo/config@3.1.10

## 2.7.2
### Patch Changes

- 4440947: fix type-only tsc compilation
- 7bdaca6: Release 3.2.1
- Updated dependencies [4440947]
- Updated dependencies [7bdaca6]
- Updated dependencies [809b984]
- Updated dependencies [1249ce0]
- Updated dependencies [809b984]
  - @prosopo/procaptcha-common@2.8.2
  - @prosopo/procaptcha-react@2.8.2
  - @prosopo/widget-skeleton@2.6.10
  - @prosopo/procaptcha-pow@2.8.2
  - @prosopo/load-balancer@2.7.2
  - @prosopo/detector@3.1.2
  - @prosopo/common@3.1.9
  - @prosopo/locale@3.1.9
  - @prosopo/types@3.1.2
  - @prosopo/api@3.1.13
  - @prosopo/config@3.1.9

## 2.7.1
### Patch Changes

- 6fe8570: Release 3.2.0
- Updated dependencies [1f980c4]
- Updated dependencies [6fe8570]
  - @prosopo/load-balancer@2.7.1
  - @prosopo/detector@3.1.1
  - @prosopo/types@3.1.1
  - @prosopo/procaptcha-common@2.8.1
  - @prosopo/procaptcha-react@2.8.1
  - @prosopo/widget-skeleton@2.6.9
  - @prosopo/procaptcha-pow@2.8.1
  - @prosopo/common@3.1.8
  - @prosopo/locale@3.1.8
  - @prosopo/api@3.1.12
  - @prosopo/config@3.1.8

## 2.7.0
### Minor Changes

- 8bdc7f0: Using detector to select provider

### Patch Changes

- f304be9: Release 3.1.13
- Updated dependencies [f304be9]
- Updated dependencies [8bdc7f0]
  - @prosopo/procaptcha-common@2.8.0
  - @prosopo/procaptcha-react@2.8.0
  - @prosopo/widget-skeleton@2.6.8
  - @prosopo/procaptcha-pow@2.8.0
  - @prosopo/load-balancer@2.7.0
  - @prosopo/detector@3.1.0
  - @prosopo/common@3.1.7
  - @prosopo/locale@3.1.7
  - @prosopo/types@3.1.0
  - @prosopo/api@3.1.11
  - @prosopo/config@3.1.7

## 2.6.39
### Patch Changes

- 9eed772: Release 3.1.12
- a07db04: Release 3.1.12
- Updated dependencies [b4442f0]
- Updated dependencies [9eed772]
- Updated dependencies [a07db04]
  - @prosopo/procaptcha-react@2.7.0
  - @prosopo/procaptcha-pow@2.7.25
  - @prosopo/config@3.1.6
  - @prosopo/api@3.1.10
  - @prosopo/common@3.1.6
  - @prosopo/detector@3.0.7
  - @prosopo/locale@3.1.6
  - @prosopo/procaptcha-common@2.7.18
  - @prosopo/types@3.0.10
  - @prosopo/widget-skeleton@2.6.7

## 2.6.38
### Patch Changes

  - @prosopo/api@3.1.9
  - @prosopo/procaptcha-pow@2.7.24
  - @prosopo/procaptcha-react@2.6.38

## 2.6.37
### Patch Changes

- 6960643: lint detect missing and unneccessary imports
- Updated dependencies [d8e855c]
- Updated dependencies [6960643]
  - @prosopo/locale@3.1.5
  - @prosopo/procaptcha-common@2.7.17
  - @prosopo/procaptcha-react@2.6.37
  - @prosopo/widget-skeleton@2.6.6
  - @prosopo/procaptcha-pow@2.7.23
  - @prosopo/detector@3.0.6
  - @prosopo/common@3.1.5
  - @prosopo/types@3.0.9
  - @prosopo/api@3.1.8

## 2.6.36
### Patch Changes

- 30e7d4d: Fixing coverage report and more damn linting
- 857c614: Adding timeouts to frictionless requests to providers to stop hangs
- Updated dependencies [30e7d4d]
  - @prosopo/procaptcha-react@2.6.36
  - @prosopo/procaptcha-pow@2.7.22
  - @prosopo/config@3.1.5
  - @prosopo/detector@3.0.5
  - @prosopo/locale@3.1.4
  - @prosopo/types@3.0.8
  - @prosopo/widget-skeleton@2.6.5

## 2.6.35
### Patch Changes

- 1f3a02f: Release 3.1.8
- Updated dependencies [1f3a02f]
  - @prosopo/procaptcha-react@2.6.35
  - @prosopo/procaptcha-pow@2.7.21

## 2.6.34
### Patch Changes

- 926df8a: lint
- Updated dependencies [926df8a]
  - @prosopo/procaptcha-react@2.6.34
  - @prosopo/procaptcha-pow@2.7.20

## 2.6.33
### Patch Changes

- Updated dependencies [44ffda2]
- Updated dependencies [a49b538]
  - @prosopo/config@3.1.4
  - @prosopo/detector@3.0.4
  - @prosopo/locale@3.1.3
  - @prosopo/procaptcha-pow@2.7.19
  - @prosopo/procaptcha-react@2.6.33
  - @prosopo/types@3.0.7
  - @prosopo/widget-skeleton@2.6.4

## 2.6.32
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
  - @prosopo/procaptcha-react@2.6.32
  - @prosopo/widget-skeleton@2.6.3
  - @prosopo/procaptcha-pow@2.7.18
  - @prosopo/detector@3.0.3
  - @prosopo/types@3.0.6
  - @prosopo/config@3.1.3
  - @prosopo/locale@3.1.2

## 2.6.31
### Patch Changes

- eb71691: configure typecheck before bundle for vue packages
- eb71691: make typecheck script always recompile
- Updated dependencies [eb71691]
- Updated dependencies [eb71691]
  - @prosopo/procaptcha-react@2.6.31
  - @prosopo/widget-skeleton@2.6.2
  - @prosopo/procaptcha-pow@2.7.17
  - @prosopo/detector@3.0.2
  - @prosopo/locale@3.1.1
  - @prosopo/types@3.0.5
  - @prosopo/config@3.1.2

## 2.6.30
### Patch Changes

  - @prosopo/procaptcha-pow@2.7.16
  - @prosopo/procaptcha-react@2.6.30

## 2.6.29
### Patch Changes

- 3573f0b: fix npm scripts bundle command
- 3573f0b: build using vite, typecheck using tsc
- efd8102: Add tests for unwrap error helper
- 3573f0b: standardise all vite based npm scripts for bundling
- Updated dependencies [2f0c830]
- Updated dependencies [93d5e50]
- Updated dependencies [3573f0b]
- Updated dependencies [3573f0b]
- Updated dependencies [efd8102]
- Updated dependencies [93d5e50]
- Updated dependencies [63519d7]
- Updated dependencies [f29fc7e]
- Updated dependencies [3573f0b]
- Updated dependencies [2d0dd8a]
  - @prosopo/detector@3.0.1
  - @prosopo/widget-skeleton@2.6.1
  - @prosopo/locale@3.1.0
  - @prosopo/types@3.0.4
  - @prosopo/procaptcha-react@2.6.29
  - @prosopo/procaptcha-pow@2.7.15
  - @prosopo/config@3.1.1

## 2.6.28
### Patch Changes

  - @prosopo/procaptcha-pow@2.7.14
  - @prosopo/procaptcha-react@2.6.28

## 2.6.27
### Patch Changes

  - @prosopo/procaptcha-pow@2.7.13
  - @prosopo/procaptcha-react@2.6.27

## 2.6.26
### Patch Changes

  - @prosopo/procaptcha-pow@2.7.12
  - @prosopo/procaptcha-react@2.6.26

## 2.6.25
### Patch Changes

- Updated dependencies [b0d7207]
  - @prosopo/types@3.0.3
  - @prosopo/procaptcha-pow@2.7.11
  - @prosopo/procaptcha-react@2.6.25

## 2.6.24
### Patch Changes

  - @prosopo/procaptcha-pow@2.7.10
  - @prosopo/procaptcha-react@2.6.24

## 2.6.23
### Patch Changes

  - @prosopo/procaptcha-pow@2.7.9
  - @prosopo/procaptcha-react@2.6.23

## 2.6.22
### Patch Changes

- Updated dependencies [f682f0c]
  - @prosopo/locale@3.0.2
  - @prosopo/types@3.0.2
  - @prosopo/procaptcha-pow@2.7.8
  - @prosopo/procaptcha-react@2.6.22

## 2.6.21
### Patch Changes

- Updated dependencies [87bd9bc]
  - @prosopo/locale@3.0.1
  - @prosopo/procaptcha-pow@2.7.7
  - @prosopo/procaptcha-react@2.6.21
  - @prosopo/types@3.0.1

## 2.6.20
### Patch Changes

  - @prosopo/procaptcha-pow@2.7.6
  - @prosopo/procaptcha-react@2.6.20

## 2.6.19
### Patch Changes

- Updated dependencies [64b5bcd]
  - @prosopo/detector@3.0.0
  - @prosopo/locale@3.0.0
  - @prosopo/types@3.0.0
  - @prosopo/procaptcha-pow@2.7.5
  - @prosopo/procaptcha-react@2.6.19

## 2.6.18
### Patch Changes

- Updated dependencies [aee3efe]
  - @prosopo/types@2.10.0
  - @prosopo/procaptcha-pow@2.7.4
  - @prosopo/procaptcha-react@2.6.18

## 2.6.17
### Patch Changes

- 86c22b8: structured logging
- Updated dependencies [86c22b8]
  - @prosopo/procaptcha-react@2.6.17
  - @prosopo/procaptcha-pow@2.7.3
  - @prosopo/types@2.9.1

## 2.6.16
### Patch Changes

  - @prosopo/procaptcha-pow@2.7.2
  - @prosopo/procaptcha-react@2.6.16

## 2.6.15
### Patch Changes

- Updated dependencies [30bb383]
  - @prosopo/types@2.9.0
  - @prosopo/procaptcha-pow@2.7.1
  - @prosopo/procaptcha-react@2.6.15

## 2.6.14
### Patch Changes

- Updated dependencies [8f0644a]
  - @prosopo/procaptcha-pow@2.7.0
  - @prosopo/types@2.8.0
  - @prosopo/procaptcha-react@2.6.14

## 2.6.13
### Patch Changes

- cf26d7e: Prevents the translation key (WIDGET.I_AM_HUMAN) to be shown until the translation is loaded
- Updated dependencies [cf26d7e]
  - @prosopo/procaptcha-pow@2.6.13
  - @prosopo/procaptcha-react@2.6.13

## 2.6.12

### Patch Changes

- ea38a1c: lint
- Updated dependencies [ea38a1c]
  - @prosopo/procaptcha-react@2.6.12
  - @prosopo/procaptcha-pow@2.6.12

## 2.6.11

### Patch Changes

- b2ae723: lint
- Updated dependencies [b2ae723]
  - @prosopo/procaptcha-react@2.6.11
  - @prosopo/procaptcha-pow@2.6.11

## 2.6.10

### Patch Changes

- d17c67f: lint
- Updated dependencies [d17c67f]
  - @prosopo/procaptcha-react@2.6.10
  - @prosopo/procaptcha-pow@2.6.10

## 2.6.9

### Patch Changes

- 0d194f2: lint
- Updated dependencies [0d194f2]
  - @prosopo/procaptcha-react@2.6.9
  - @prosopo/procaptcha-pow@2.6.9

## 2.6.8

### Patch Changes

- @prosopo/procaptcha-pow@2.6.8
- @prosopo/procaptcha-react@2.6.8
- @prosopo/types@2.7.1

## 2.6.7

### Patch Changes

- bc892fa: lint
- Updated dependencies [bc892fa]
  - @prosopo/procaptcha-react@2.6.7
  - @prosopo/procaptcha-pow@2.6.7

## 2.6.6

### Patch Changes

- 84fc39f: lint
- Updated dependencies [84fc39f]
  - @prosopo/procaptcha-react@2.6.6
  - @prosopo/procaptcha-pow@2.6.6

## 2.6.5

### Patch Changes

- 5656b0c: Adding cypress tests for invisible
- 5656b0c: Adding all client examples to bundle example
- Updated dependencies [5656b0c]
- Updated dependencies [5656b0c]
  - @prosopo/procaptcha-react@2.6.5
  - @prosopo/procaptcha-pow@2.6.5
  - @prosopo/detector@2.6.1

## 2.6.4

### Patch Changes

- Updated dependencies [6e1aef6]
  - @prosopo/types@2.7.0
  - @prosopo/procaptcha-pow@2.6.4
  - @prosopo/procaptcha-react@2.6.4

## 2.6.3

### Patch Changes

- @prosopo/procaptcha-pow@2.6.3
- @prosopo/procaptcha-react@2.6.3

## 2.6.2

### Patch Changes

- 6ff193a: Change settings type
- Updated dependencies [6ff193a]
  - @prosopo/procaptcha-react@2.6.2
  - @prosopo/procaptcha-pow@2.6.2
  - @prosopo/types@2.6.2

## 2.6.1

### Patch Changes

- Updated dependencies [52feffc]
  - @prosopo/types@2.6.1
  - @prosopo/procaptcha-pow@2.6.1
  - @prosopo/procaptcha-react@2.6.1

## 2.6.0

### Minor Changes

- a0bfc8a: bump all pkg versions since independent versioning applied

### Patch Changes

- Updated dependencies [a0bfc8a]
  - @prosopo/detector@2.6.0
  - @prosopo/locale@2.6.0
  - @prosopo/procaptcha-pow@2.6.0
  - @prosopo/procaptcha-react@2.6.0
  - @prosopo/types@2.6.0
  - @prosopo/widget-skeleton@2.6.0
