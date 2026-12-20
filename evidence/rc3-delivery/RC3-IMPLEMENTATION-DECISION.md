# RC3 decision gate · stop before implementation

**No release selected.** Keep RC2 unchanged. The experiments did not establish a reproducible default-browser improvement. No new deployment, browser shipping flags, financial round or production promotion. [Root causes](ROOT-CAUSE-ANALYSIS.md) · [acceptance handoff](RC3-ACCEPTANCE.md).

Times below are seconds. A dash means no comparable successful sample. Median / maximum exclude failures, which remain in the denominator. For remote app and artifact tests consult the [controlled runs](CONTROLLED-BENCHMARKS.md), [artifact table](ARTIFACT-DELIVERY-COMPARISON.md) and [machine-readable data](comparison.json) for each request count and transfer volume. Observed complete bytes undercount aborted bodies.

| Candidate | Success | Cold median / max | Warm median / max | Traffic | Fit, operating cost and limit |
|---|---:|---|---|---|---|
| Production embedded default | 0/2 | — | — | 20 and 25 S3 requests | Existing supported client, no change. Range failures |
| RC2 embedded default | 0/2 | — | — | 0 and 27 S3 requests | Current integration, moderate recovery logic. Includes failed navigation |
| Both hosted external variants | 0/2 | — | — | 22 and 29 S3 requests | Supported locator. More runtime files to version and cache. No reliable completion |
| Both hosted H1 controls | 0/4 | — | — | 0–23 S3 requests | Diagnostic only. Browser flag unacceptable for application delivery |
| Full dashboard with loopback runtime | 1/1 | 105.513 / 105.513 | — | 36 S3 responses, 4.63 MB | Diagnostic only. Missed target even without remote JS delivery |
| Minimal SDK with locally supplied material | 1/1 proof control | 12.028 / 12.028 | — | No S3. 4.60 MB local fixture | Compatible SDK. Deliberately removes the production bottleneck. Elapsed after import |
| Verified restart of local minimal client | 1/1 restart | — | 12.180 / 12.180 | No S3. Nine browser cache signals | Existing Cache Storage design useful. Still pays for KMS |
| PublicNode / dRPC with supplied bytes | 2/2 each verified | 12.423 / 12.817 and 10.693 / 11.142 | — | Seven observed Sepolia network events per trial including preflights | Simple provider choice. Small samples, no reliable five-second verification |
| Background initialization | — | — | — | Unchanged transfer plus possible abandoned sessions | Overlap proposal only. No automatic FHE downloads on wallet-free exploration |
| Public mirror | — | — | — | Untested | New distribution, operating, licensing and key rotation obligations. Rights unconfirmed |

## Decision and reopening condition

Keep the existing official SDK, KMS, 128 KiB range implementation, in-tab recovery and authenticated persistent cache. The existing configuration misses the targets. One 64 KiB trial completed both hashes after 107.6 s and ran out of observation time during SDK verification. Neither an adaptive switch nor another layer of caching has demonstrated reliable end-to-end completion. Increasing the diagnostic timeout cannot prove a 60 s target.

The most informative next experiment is the same serial matrix from a genuinely independent connection with normal Chrome. Compare the verified 4.6 MB pair and identical static resources before changing application code. Require reproduced cold completion and stable verification, then evaluate five standard cold and five warm runs plus constrained bandwidth and all hosted routes. Only a passing candidate should trigger one authorized testnet acceptance round. This work does not request mainnet approval.
