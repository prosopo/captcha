---
"@prosopo/cli": patch
"@prosopo/database": patch
"@prosopo/env": patch
"@prosopo/provider": patch
"@prosopo/types-env": patch
---

A provider can now serve image challenges from several datasets. `PROSOPO_IMAGE_DATASET_IDS` lists them, comma separated, and each challenge is drawn from one picked at random. A listed dataset this provider has not loaded is left out. With nothing listed, the provider serves its default dataset as before. A dataset named by the site key or the request still wins.

A provider can also add ungraded rounds to an image challenge. `PROSOPO_IMAGE_UNSOLVED_COUNT` sets how many, and `PROSOPO_UNLABELLED_DATASET_ID` names the dataset of unsolved captchas they come from. They are added on top of the site's graded rounds. Only the graded rounds decide pass or fail, and the user's answers to every round are stored as before. Before this, a challenge with an unsolved round could not be submitted, because the provider looked for a solution to it. If no unsolved captchas are available, the challenge is now served with its graded rounds only, instead of failing.

`provider_set_data_set` now loads a dataset whose captchas are all unsolved, so the unlabelled dataset can be loaded like any other. A dataset with some solved captchas still needs as many as the provider is configured to serve.
