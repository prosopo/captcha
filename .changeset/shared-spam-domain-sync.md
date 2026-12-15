---
"@prosopo/database": patch
"@prosopo/provider": patch
"@prosopo/types-database": patch
---

The spam email domain sync can now run against any store with a small read/write interface (`syncSpamEmailDomains` and `SpamEmailDomainSyncStore`), and the Mongo read and write it uses are exported (`readSpamEmailDomains`, `writeSpamEmailDomainChanges`).
