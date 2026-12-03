---
"@prosopo/provider": patch
---

Give every service in the deployable provider, mongo and redis compose files a CPU weight, disk IO weight and OOM score by role: datastores are protected most, serving services next, and background services (vector, cadvisor, redis-exporter) yield first, so a busy host starves background work before it starves the datastore or request serving.
