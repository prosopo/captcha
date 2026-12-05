---
"@prosopo/types": minor
"@prosopo/types-database": patch
---

Add an `unmanagedWindowNoGpu` detection rule action (off, shadow or challenge; never deny). The client schema in the database now also keeps `fullPathReferer`, which it used to drop on save.
