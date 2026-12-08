---
"@prosopo/provider": patch
---

The spam-email check (`POST /v1/prosopo/provider/client/spam/email`) now accepts the site's secret key as `secret`, alongside `email` and `dapp`. A request whose secret does not belong to the site key is refused with `SITE_KEY_INVALID`. Requests without a secret are still answered for now and are logged, so existing callers can add it before it becomes required. The secret check is shared with `/siteverify`, including its acceptance of the legacy `//1` secret.
