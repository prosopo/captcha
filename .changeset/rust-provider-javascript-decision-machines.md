---
"@prosopo/provider": patch
"@prosopo/database": patch
---

The Rust provider runs JavaScript (`node`) decision machines too, in an embedded QuickJS sandbox that gives a machine what the Node provider's sandbox gives it, and reports both runtimes in its public details.
