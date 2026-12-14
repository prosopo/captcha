---
"@prosopo/fingerprint": patch
---

`@prosopo/fingerprintjs`, our fork of FingerprintJS, is now published to npm. `@prosopo/fingerprint` depends on it, so until now `@prosopo/procaptcha-react`, `procaptcha-bundle`, `account`, `procaptcha-common` and `widget-appearance` all failed to install from npm with a 404 on `@prosopo/fingerprintjs@5.3.0`. The private-dependency allowlist in the release preflight check is now empty.
