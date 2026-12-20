# Delivery performance · f8d6eb4

**FAIL consistent cold readiness. BLOCKED standard verified-cache comparison.** These timings apply to this host and network. The improvements change scheduling and recovery. They do not establish a speedup.

## Measured before and after

The [frozen measurements](FHE-PERFORMANCE.md) reported 90.426 s cold and 4.318 s warm on embedded production, with 12.843–19.924 s per staging encryption and proof. The supplied independent cold observations were 164.46 and 131.6 s. Those results are historical. In this sprint even the [baseline control](evidence/engineering-optimization/baseline-1-cold.json) failed on public storage. The [first candidate](evidence/engineering-optimization/) also had timeouts. Its initial trace harness lost a navigation context during trial four. RC2 preserved interrupted traces and ran five fresh Chrome processes without synthetic prewarming.

[RC2 traces and summary](evidence/engineering-optimization/rc2/summary.json). Each normal-N-cold.json and normal-N-warm.json includes browser request paths, timings, response status where available, ranges, transfer sizes, paint and WebAssembly calls. No request bodies, wallet signatures or account data are collected by the performance probe. Seconds below are elapsed to failure, **not successful preparation**. Reload filenames denote intended tests only. None started with a verified pair. First trials overlapped network validation. Later trials continued after bulk downloads finished. Unthrottled describes the browser setting, not a guarantee of ordinary network quality.

| Trial | First contentful paint | DOM ready | Cold stop | S3 requests | Reload stop | Reload S3 |
|---|---:|---:|---:|---:|---:|---:|
| 1 | 8.588 | 47.437 | 110.242 | 17 | 77.013 | 18 |
| 2 | 8.716 | 35.964 | 124.542 | 26 | 125.110 | 22 |
| 3 | 2.360 | 38.744 | 45.077 | 0 | 129.174 | 29 |
| 4 | 6.624 | 19.438 | 179.001 | 44 | 72.801 | 24 |
| 5 | 1.872 | 30.863 | 100.577 | 30 | 95.419 | 18 |
| Min / median / max | 1.872 / 6.624 / 8.716 | 19.438 / 35.964 / 47.437 | 45.077 / 110.242 / 179.001 | 0 / 26 / 44 | 72.801 / 95.419 / 129.174 | 18 / 22 / 29 |

At 5 Mbps down, 1 Mbps up and 150 ms added latency the cold attempt failed on public storage at 85.647 s after 21 requests. Reload navigation exceeded 140 s. The host was already slow. This is a bandwidth cap, not an isolated estimate of the impact of 5 Mbps.

## Critical path

- The 33,018-byte key needs one range. The 4,571,368-byte CRS needs 35 ranges of up to 131,072 bytes. The 36 ordinary S3 calls implement recovery granularity, not 36 cryptographic operations. There is no dependency between the two public objects. Retries explain extra requests. Each worker checks 206 and length. Whole-object SHA-256 and the SDK's official KMS verification are mandatory before persistent storage. Cache hits skip storage transfers but still require the SDK, WASM, manifest and verification RPC.
- In trial four the manifest took 3.625 s and crypto module transfer 8.039 s. Both pinned WASM modules started with manifest retrieval. The Brotli KMS module took 43.315 s for 233,295 encoded bytes. TFHE had not completed at the stop. Only 28 of 44 storage requests completed with recorded bytes. In trial five crypto JS took 67.974 s. A visible compileStreaming call lasted 8.2 ms and instantiate 0.9 ms. These are partial runtime observations. They cannot bound full TFHE compilation or initialization.
- Public materials alone need at least 0.614 Mbps effective aggregate throughput for 60 s, 1.228 Mbps for 30 s. Adding the historical 1.54 MB compressed runtime raises the 60 s floor to about 0.82 Mbps before JS, retries and KMS. Neither more CPU nor a worker can remove these transfer costs.
- No standard pair reached verification. Full runtime initialization, Sepolia verification latency, local encryption and official proof timings are unavailable for these trials. The probe separates pre-request work from relayer round trip when reached. Neither is a pure cryptographic benchmark. All trials stopped or returned an error. No open-ended wait was observed.

## Changes and tradeoffs

Module preload starts the two SDK-pinned content-hashed embedded WASM modules when the user requests encryption. The public example never needs to start FHE. Build checks enforce two matching outputs. Keep one shared single-thread SDK initialization and persistent pair cache, separate from HTTP caching. External WASM remains selectable via ?wasm=external. Historical external delivery saved transfer bytes but missed the cold target too. The current build avoids background multi-megabyte downloads on the judge path. Unrelated treasury proving code remains deferred. No unsupported worker interface, KMS shortcut, alternative trust source or automatic RPC switch was introduced.

RC1 limited workers to five and showed poor progress. RC2 restores eight, increases bounded manifest, engine import and range budgets, and retains completed ranges in tab memory across retries under the same manifest identity. These fragments never enter persistent storage. Rotation drops the map. A complete pair clears fragments even on checksum failure. The additional reference test covers interruption, digest mismatch and identity change. Timeout increases can extend time to error, so they cannot be counted as faster preparation.

## Reproduction

Use an empty evidence destination in a disposable checkout. Run node scripts/rc-profile.mjs https://clearzero-rc2-0ebe026.vercel.app normal 5 --repeat and then repeat with limited 1 instead of normal 5. Run node scripts/rc-summary.mjs. The first successful pair can request fresh proofs without spending. The harness refuses to overwrite traces. The recorded standard trials predate supplemental transport and recovery options. Report only source=cache with zero S3 calls as genuine warm. Performance acceptance requires cold below 60 s, ideally 30 s, warm at most 5 s and individual encryption plus proof below 30 s.

## Financial execution control

[Successful preview run](evidence/engineering-optimization/rc2/round.ndjson), filtered to the ID in [acceptance](RELEASE-CANDIDATE-ACCEPTANCE.md). This was a separate, serialized Chrome run with HTTP/2 disabled. It used genuine remote assets and the hosted application with no request substitution. Network conditions and concurrency changed too. This is not a controlled demonstration that the HTTP version alone explains the result.

| Time in seconds | Cold | Warm |
|---|---:|---:|
| SDK import | 8.033 | 0.016 |
| Runtime initialization including transfer | 206.717 | 0.094 |
| Public pair, overlapping | 188.251 | 1.041 |
| Official verification window | 12.227 | 3.781 |
| Total preparation | 227.070 | 4.872 |
| S3 requests | 45 | 0 |

The first transaction proof took 25.722 s. The remaining six took 12.989, 11.861, 12.724, 13.088, 27.359 and 13.817 s. Minimum 11.861, median 13.088 and maximum 27.359 s. All seven met the 30 s goal. Each number combines local operations and official proof service time, excluding wallet confirmation and settlement. The successful cold run missed 60 s by 167.070 s. The verified cache and official checks survived a reload.

## Supplemental HTTP/1.1 recovery and five verified reloads

Run node scripts/rc-profile.mjs https://clearzero-rc2-0ebe026.vercel.app control 1 --repeat --http1 --recover. The [fresh profile](evidence/engineering-optimization/rc2/control-1-cold.json) used the real preview. It encountered two storage interruptions. Total click-to-ready including retries was 333.299 s with 68 S3 requests. The 121.276 s verifiedMs field is from the last attempt only. The manifest requests took 0.981, 0.813 and 2.652 s. KMS and TFHE module transfers took 24.921 and 181.009 s with 233,601 and 1,306,102 encoded bytes respectively. Observed compileStreaming calls took 7 and 26.7 ms. The SDK import took 1.946 s. Runtime initialization including transfer took 179.153 s and overlapped downloads. Final verification took 6.823 s. This is evidence of recovery with genuine checks, not an uninterrupted success.

| Same-profile reload | Ready s | Verification window s | S3 |
|---|---:|---:|---:|
| 1 | 4.499 | 3.589 | 0 |
| 2 | 7.359 | 6.772 | 0 |
| 3 | 17.748 | 15.356 | 0 |
| 4 | 7.474 | 6.158 | 0 |
| 5 | 6.680 | 5.072 | 0 |

**PASS persistent cache. FAIL consistent warm latency.** Min / median / max 4.499 / 7.359 / 17.748 s. One of five met the goal. The slowest reload included Sepolia requests of 4.358 and 4.513 s. Optimize verification RPC reliability without omitting checks. These observations belong to the separate transport control and should not be pooled with standard attempts.

Fresh proof totals for the recovered cold and first warm sessions were 20.437 / 20.453 s. Pre-request work took 10.666 / 9.671 s and the remaining relayer and polling window took approximately 9.771 / 10.782 s. Neither window measures pure computation. Request paths omit job IDs. No wallet transaction is inferred from these two proof tests.
