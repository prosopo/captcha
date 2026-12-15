---
"@prosopo/types": patch
"@prosopo/types-database": patch
---

`detectionRuleActions` has two new optional client settings: `browserUiHeightNoGpu` (off, shadow or challenge) and `browserUiHeights`, a list of up to 20 whole pixel heights from 0 to 400. The client record schema stores both.
