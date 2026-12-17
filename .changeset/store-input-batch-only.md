---
"@prosopo/types": minor
"@prosopo/provider": minor
---

A solve that sends its input as a batch stores only the batch, no longer the c1–c4 behavioural streams beside it. Wherever the provider hands a stored solve to code that reads c1–c4 (decision machines, post-PoW escalation, puzzle retries), it works them out from the batch with the new `legacyCollectors` in `@prosopo/types`. Solves stored before the batch keep their c1–c4 and are read as before.
