---
"@prosopo/provider": minor
"@prosopo/types": minor
---

Routing machines now get the provider's clock (`now`, milliseconds since the epoch) and a random number (`random`, from 0 to 1) in their input, read once per request so `requiredCounters` and `route` see the same values. WebAssembly machines cannot read a clock or draw random numbers themselves, so this lets them route the same way JavaScript machines do. The provider's public details now list `wasm-host-readings` beside its runtimes so publishing tools can tell which providers pass these values.
