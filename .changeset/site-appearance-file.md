---
"@prosopo/types": minor
"@prosopo/types-database": minor
"@prosopo/widget-skeleton": patch
"@prosopo/procaptcha-bundle": minor
---

The hosted widget now picks up the colours, corners, font and light/dark theme a site saved in the portal. It reads them from `sites/<siteKey>/appearance.json` next to the bundle on js.prosopo.io. Sites whose widget is added by a plugin (Mailchimp for WordPress, Contact Form 7 and so on) can now change its look without editing any code.

Code on the page still wins: `data-*` attributes and render options override the saved look field by field. A browser remembers the file for each site, so later page views draw straight away. On a first view the widget keeps its space but stays hidden for up to 150 ms while the file arrives, then shows the default look if it hasn't. A copy of the bundle served by the site itself, or built from npm, never fetches the file.

Site settings gain an optional `appearance` field, validated with the same colour and font checks the widget uses.
