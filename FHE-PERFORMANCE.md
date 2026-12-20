# FHE performance results

These are elapsed measurements from Chrome on this connection. They include external network delays, and other validation jobs ran concurrently at times. Single observations do not establish a typical or worst-case service level. No cold result has been substituted with a cached one.

## Fresh financial round

The first empty-profile navigation and connect took 5.037 s. Browser preparation took 104.221 s. Public parameters arrived in 26.382 s while WASM initialization and downloads took 96.446 s. A real reload and connect took 3.675 s and preparation took 6.468 s. The warm pair was available in 0.544 s and the SDK still ran its verification path. Official storage requests fell from 36 to zero. [Raw financial workflow](evidence/fhe-delivery/round.ndjson).

| Operation | SDK encryption and input proof, seconds |
|---|---|
| Invoice A, B, C | 19.924, 18.213, 12.883 |
| Deposits of 12 and 8 | 13.269, 13.365 |
| Reservations of 12 and 8 | 12.843, 13.216 |

All seven operations met the 30-second objective. The wallet, chain confirmation and separate decryption steps are excluded. The cold objective of 60 seconds was missed. The ordinary warm objective of 15 seconds was met.

## Production after promotion

[Fresh proof timings](evidence/fhe-delivery/production-proof.ndjson) use separate empty Chrome contexts for each configuration. Preparation measures from inside the app through cache handling. Proof time runs from the end of the preparation click through the separate trial input preparation, including checks and its official relayer call. A relayer request boundary is not a pure CPU measurement.

| WASM / pass | DOM ready | Import | WASM init incl. transfer | Both parameters | KMS path | Before proof request | Request to ready | Combined proof |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Embedded cold | 6.023 | 3.191 | 83.427 | 29.592 | 3.797 | 16.743 | 4.913 | 21.656 |
| Embedded warm | 0.606 | 0.013 | 0.263 | 0.337 | 3.975 | 20.273 | 3.673 | 23.946 |
| External cold | 5.253 | 3.884 | 84.401 | 30.716 | 5.194 | 10.602 | 6.011 | 16.613 |
| External warm | 1.507 | 0.022 | 0.578 | 0.573 | 2.689 | 10.129 | 4.115 | 14.244 |

All columns are seconds. Overlapping parameters and engine times must not be added. Verified preparation excluding navigation and click overhead was 90.426 / 4.318 s embedded, 93.485 / 3.031 s external. The recorded external pair is tfhe_bg.v1.6.2.wasm and kms_lib_bg.v0.14.3.wasm, resolved with the official locateFile callback. The default uses the SDK's embedded WASM modules. Both produced real inputs. External files transferred fewer bytes but were slower on the production cold run. Keep embedded as the default exercised by the complete settlement. [External mode](https://clearzero-bsc-4e80713f.vercel.app/?wasm=external) remains available for comparison.

## Staging conditions

[Raw resource timings](evidence/fhe-delivery/performance.ndjson) record resource path, duration in ms and browser transferSize in bytes. Times below include click overhead. Each mode began with a fresh profile. Chrome's interception feature disables its normal HTTP cache in the storage outage and interruption experiments, so the warm SDK modules in those tests transferred again even though the public key cache was independently available.

| Mode | First preparation | Second preparation | Interpretation |
|---|---:|---:|---|
| Desktop with storage blocked on reload | 84.257 s | 82.683 s | Verified public pair reused with zero storage requests. Disabled HTTP cache caused 74.693 s WASM initialization. Warm time missed. |
| Mobile viewport 390 × 850 | 91.235 s | 3.999 s | No overflow. This is a viewport test, not a mobile device benchmark. |
| 500,000 bytes/s CDP cap | 99.941 s | 4.196 s | Applied cap does not ensure the link reaches that speed. |
| 350 ms CDP latency | 78.544 s | 5.958 s | Verified both times. |
| Storage interrupted then restored | 1.075 s to failure | 89.823 s | Visible error then full recovery, no partial cache hit. |
| External WASM | 64.436 s | 4.701 s | Staging external WASM init took 58.201 / 1.094 s. |

The two embedded WASM-bearing chunks transferred 1,538,612 bytes cold, versus 1,391,541 for external WASM. Chrome reported 600 bytes combined for each ordinary warm pair, consistent with revalidation. Other JS and the 4,604,386 bytes of raw key and CRS data are additional. The application manifest uses no-store. Production HEAD requests confirmed no-store on both manifests and immutable, one-year public caching on the fingerprinted crypto module.

Run `node scripts/fhe-perf.mjs https://clearzero-fhe-preview-10b9e1b.vercel.app reuse mobile limited latency interrupt external` from a disposable checkout. Run `node scripts/fhe-restart.mjs` for the external WASM process-restart comparison. Browser tests append measurements or refresh screenshots, so preserve the published originals.

The critical path is now cold engine delivery. The next performance experiment should compare verified engine preloading on explicit wallet intent with the current on-demand path, under the same link and hardware, before changing defaults. No observed test hung indefinitely. The tests cannot bound how long a user may leave a wallet prompt unanswered.

## Chrome process restarts

[Production restart trace](evidence/fhe-delivery/restart.ndjson) used a new persistent profile with no wallet. Chrome was closed and relaunched between passes. In the middle pass only the normal HTTP cache was cleared. On both restarts the application supplied the cached public bytes for a fresh SDK verification.

| External WASM condition | Preparation | Runtime init including downloads | Two WASM transfers | Public pair |
|---|---:|---:|---:|---:|
| Empty profile | 56.381 s | 50.948 s | 1,391,541 bytes | 29.245 s |
| Restart after HTTP cache clear | 72.539 s | 67.015 s | 1,391,541 bytes | 0.470 s |
| Restart with persistent caches | 3.610 s | 0.595 s | 600 bytes | 0.568 s |

One external cold result beat 60 seconds. Other cold results missed, including both production proof runs. The measurements show that the public pair cache survives a process restart and that normal browser caching of the engine is independently important. A 300-byte transferSize can reflect a revalidation and does not mean 300 bytes of module content were downloaded.
