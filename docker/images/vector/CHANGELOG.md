# @prosopo/vector-docker

## 3.1.6
### Patch Changes

- f1941f8: Remove the log and metrics sinks for a retired OpenObserve instance.

## 3.1.5
### Patch Changes

- 2db7d3b: Add `test` and `test:negative` scripts that validate vector.toml and run its unit tests inside the pinned vector image, so a broken config or an env-var change in a vector upgrade fails CI instead of silently dropping logs.
