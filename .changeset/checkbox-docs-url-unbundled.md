---
"@prosopo/procaptcha-common": patch
---

The checkbox no longer crashes when its module loads on a page with no `process` global. This happened when a site loaded the npm package without our bundler's build-time defines, as the docs appearance editor does. It now reads `PROSOPO_DOCS_URL` the same guarded way as the other build-time settings.
