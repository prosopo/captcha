---
"@prosopo/types": minor
"@prosopo/types-database": minor
"@prosopo/database": patch
"@prosopo/provider": minor
---

Store a solve's input batch beside its behavioural data.

The behaviour decoder can now return the solve's input as one batch (`InputBatch`: pointer, touch and scroll paths, and discrete events). When it does, the provider stores it as `input` on the PoW, image and interactive captcha records, next to `behavioralDataPacked`, and passes it to the decision machines and post-solve routing. A decoder result without one, or with something that is not a batch, is stored as before.
