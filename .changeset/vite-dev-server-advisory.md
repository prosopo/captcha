---
"@prosopo/provider": patch
---

Raise vite to 8.1.7, and pin any vite 6 the workspace resolves to 6.4.6, for GHSA-p4f5-76q4-ffq7 (a network-exposed dev server allowed remote code execution). The audit gate fails on it.
