---
"@prosopo/widget-skeleton": patch
---

The logo's colour is now set from script instead of inline style attributes, so a site whose `style-src` has no `'unsafe-inline'` no longer logs CSP violations or loses the logo colour.
