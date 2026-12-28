---
"@prosopo/provider": patch
"@prosopo/database": patch
"@prosopo/types": patch
"@prosopo/types-database": patch
"@prosopo/cli": patch
---

Store which site redeemed an authenticated session (`serverCheckedSiteKey`), and any other sites that tried and were refused (`rejectedVerifySiteKeys`), so a redemption can be traced back to the site that made it.
