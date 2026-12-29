---
"@prosopo/database": patch
"@prosopo/provider": patch
---

Writing a PoW result now replaces the stored result instead of merging into it, so a solve stood back to approved after an escalation no longer keeps the escalation's reason. A result write without a user signature now leaves the stored signature in place.
