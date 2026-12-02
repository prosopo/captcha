---
"@prosopo/types-database": patch
"@prosopo/database": patch
"@prosopo/provider": patch
---

Provider scheduled jobs (commitment storage, client list, spam email domains) now take a lease in the node's Mongo before running. Only one container on a node runs each job at a time, a crashed run frees the job after two minutes, and a long run keeps its lease. Replaces `checkIfTaskIsRunning`, which let two containers start the same job together.
