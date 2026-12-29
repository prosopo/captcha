---
"@prosopo/provider": patch
---

The standalone spam email check (`/client/spam/email`) now requires the site's secret key. A request without one is refused with a 400, the same as a request with the wrong secret.
