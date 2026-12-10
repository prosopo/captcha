---
"@prosopo/provider": patch
---

Force every copy of the MongoDB driver to 7.8.0. Versions below it can follow an SRV DNS record to a host outside the expected domain (GHSA-qmhq-mh7j-xr7c, critical). mongoose and mongodb-memory-server pin older drivers, so this fails `pnpm audit` on every PR until it's overridden.
