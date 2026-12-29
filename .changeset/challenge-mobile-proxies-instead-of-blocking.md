---
"@prosopo/provider": patch
---

When a site's traffic filter blocks proxies, an address that is flagged as a proxy and is also on a mobile carrier network is now challenged instead of blocked. Carrier addresses are shared by many users, so a proxy flag on one is not reason enough to block everyone behind it. The challenge keeps the proxy policy's captcha settings. This also applies to the DNS peer and resolver addresses. A proxy challenge policy is unchanged, and an exception that explicitly blocks proxies on mobile networks still blocks.
