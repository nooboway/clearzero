# Official artifact comparison

**FAIL. No strategy demonstrated reliable authenticated readiness.** [Live discovery](discovery.json) matched both pinned ID-addressed URLs and HEAD lengths. Key 33,018 bytes, CRS 4,571,368 bytes, capacity 2048. Complete candidate bytes must match the pinned SHA-256 values and pass official SDK verification. No network-generated material is included in this repository.

## Serial isolated browser trials

The [minimal client](../../scripts/rc3-minimal.js) uses a local runtime to isolate live Zama delivery. Each trial starts empty. Native uses SDK discovery, retries, whole-response fetch and verification. Other rows use current ID-addressed public URLs, independent downloads, omitted credentials, one retry per range, a 50 s per-request budget and a 120 s overall observation window. Numeric labels are KiB per piece. Worker count applies to the CRS. The small key needs one request in parallel. Two complementary orders and a follow-up at eight workers reduce time-order bias. The concurrency comparisons remain small, with changing network conditions.

| Trial | Workers | Stop ms | S3 requests | Reissues | CRS finished | Encoded bytes observed | Partial Mbps | End JS heap MB |
|---|---:|---:|---:|---:|---|---:|---:|---:|
| [pair-native-1-a-proof](pair-native-1-a-proof.json) | SDK | 120125 | 2 | 0 | 0/1 | 33718 | 0.07 | 5.69 |
| [pair-128-8-a](pair-128-8-a.json) | 8 | 100181 | 27 | 5 | 13/35 | 1747844 | 0.15 | 5.58 |
| [pair-1024-2-a](pair-1024-2-a.json) | 2 | 100168 | 5 | 2 | 0/5 | 33787 | 0.05 | 5.44 |
| [pair-whole-1-a](pair-whole-1-a.json) | 1 | 100197 | 3 | 1 | 0/1 | 33738 | 0.08 | 5.43 |
| [pair-512-4-a](pair-512-4-a.json) | 4 | 100147 | 10 | 5 | 0/9 | 17699 | <0.005 | 5.46 |
| [pair-512-2-b](pair-512-2-b.json) | 2 | 100195 | 5 | 2 | 0/9 | 33787 | 0.04 | 5.44 |
| [pair-whole-1-b](pair-whole-1-b.json) | 1 | 100151 | 3 | 1 | 0/1 | 33738 | 0.03 | 5.43 |
| [pair-1024-4-b](pair-1024-4-b.json) | 4 | 100124 | 9 | 4 | 0/5 | 33787 | 0.06 | 5.46 |
| [pair-128-4-b](pair-128-4-b.json) | 4 | 120091 | 19 | 3 | 11/35 | 1484119 | 0.11 | 5.48 |
| [pair-native-1-b-proof](pair-native-1-b-proof.json) | SDK | 120076 | 2 | 0 | 0/1 | 33718 | 0.08 | 5.69 |
| [pair-64-4-a](pair-64-4-a.json) | 4 | 120152 | 46 | 1 | 40/70 | 2686169 | 0.19 | 5.56 |
| [pair-64-6-b-fault](pair-64-6-b-fault.json) | 6 | 120087 | 74 | 3 | 66/70 | 4410139 | 0.3 | 5.72 |
| [pair-128-4-c-fault](pair-128-4-c-fault.json) | 4 | 120103 | 37 | 1 | 31/35 | 4120919 | 0.29 | 5.52 |
| [pair-64-8-c](pair-64-8-c.json) | 8 | 120099 | 73 | 2 | 64/70 | 4277909 | 0.29 | 5.64 |
| [pair-128-8-d](pair-128-8-d.json) | 8 | 120128 | 38 | 2 | 34/35 | 4500203 | 0.33 | 5.52 |
| [pair-64-8-e](pair-64-8-e.json) | 8 | 120092 | 72 | 1 | 70/70 | 4659407 | 0.35 | 6.13 |

Stop time includes verification if reached. Every row stopped without authenticated readiness. Complete cold/warm median and maximum are undefined. Completed responses only contribute to bytes. Partial Mbps uses the observed span through the last completed response. It cannot represent total wire bandwidth or a completed download when bodies were aborted. Heap is an endpoint sample, excludes native memory and is not peak usage. See [per-request data](comparison.json) and raw links for first-byte and retry timing. CDP clock values are seconds. Each browser.events interruption contains time since start, offset, zero-based attempt, elapsed ms and error type.

## Interpretation

- **Native, 0/2 ready.** Lowest integration burden and upstream maintenance. The key arrived but both CRS bodies remained incomplete at the cutoff. No claim that native retrieval never works.
- **Whole-file, 0/2.** Simple client with supplied bytes. An interrupted transfer restarts the object. Both retries expired. No basis to replace the SDK path with whole-file fetch.
- **1 MiB and 512 KiB, 0/2 each.** Moderate range and retry complexity. Neither completed a CRS piece within the active budgets. Changing concurrency alone did not resolve the stall.
- **128 KiB, 0/4.** Existing design has recovery logic and works in some conditions. One eight-worker trial reached 34 of 35 pieces. The separate [RC2 app control](app-local-1-c.json) did finish and authenticate with live S3 in 105.513 s. This is outside the isolated minimal-client sample.
- **64 KiB, 0/4 authenticated, 1/4 fully assembled and hashed.** Last trial completed its CRS after 107.552 s and passed both hashes before client creation at 107.594 s. SDK verification did not finish within 120 s. The earlier eight-worker run completed 64 of 70. Twice as many pieces and bookkeeping yielded no reproducible sub-60 s win.
- Both explicit fault trials canceled only the first CRS response after headers. CDP recorded an abort and a successful 206 retry of the identical offset in each. Other finished portions were retained during the attempt. Neither assembled the full pair within 120 s. No recovery claim extends to browser restarts with unverified partial data.

All five supplied-byte strategies retain the same verification requirement. Range support requires strict ordering, length and complete digest checks, plus maintenance of identity and rotation handling. The existing in-tab strategy already reuses completed portions. A new adaptive switch lacks a demonstrated reliable first choice. No application change is justified.
