---
"@prosopo/provider": patch
---

Scheduled provider tasks now have a 30 minute time limit. Before, a run that never finished kept renewing its lease, so every later run skipped and the task silently stopped for good. Now, when the limit passes, the run is abandoned and its lease released, so the next run can start. The external captcha storage sweep also stops between batches, marks its run as failed and drops its central database client, which interrupts any operation still stuck on it. A large backlog is still fully sent: each run carries on from where the last one stopped.
