# Controlled benchmark record · 20 December 2026

The [derived comparison](comparison.json) indexes raw JSON by trial name. [Previous traces](history.json) were read for context only. All new trials ran serially on one Windows 11 workstation, build 26300, Core i5-10310U, 8 logical CPUs, default headless Chrome 159 or the explicitly marked --disable-http2 diagnostic. The user agent exposes a reduced version. Available memory, revision, origin, clock times and protocol are in each trace. No Firefox, second independent network or additional approved remote host was available. Localhost removes remote transfers but is not a second machine. The connection was not artificially throttled. Other activity on this shared network was not controlled.

Production serves 46acad05edcb7867e3dfc624ae08823ec0d980d4, the frozen 0ebe026 payload. RC2 serves f8d6eb4c457985bc82d71ff661790198758acafc from the 964acfe evidence branch. The static tests compared release IDs and matching asset hashes. No new baseline deployment was made. Each cold entry launches a new process with an empty temporary profile. No prefetch or simulated browser cache. Each row is an independent trial. H1 indicates the transport control and does not describe every subresource.

| Ordered trial | FCP ms | DOM ms | Preparation stop ms | S3 completed / requested | Outcome |
|---|---:|---:|---:|---:|---|
| base-default-embedded1 | 7952 | 29598 | 57154 | 7/20 | storage error |
| rc2-default-embedded1 | — | — | — | 0/0 | network changed on navigation |
| rc2-h1-embedded1 | 1596 | 16011 | 76265 | 11/22 | storage error |
| base-h1-embedded1 | 5400 | 18481 | 60625 | 8/23 | storage error |
| rc2-default-external | 1888 | 19791 | 108204 | 15/29 | storage error |
| base-default-external | 8236 | 34328 | 66807 | 7/22 | storage error |
| rc2-default-embedded2 | 1628 | 21119 | 104108 | 13/27 | storage error |
| base-default-embedded2 | 4724 | 27860 | 60571 | 12/25 | storage error |
| base-h1-embedded2 | 1320 | 7941 | 60641 | 7/21 | storage error |
| rc2-h1-embedded2 | 8040 | — | — | 0/0 | navigation exceeded 65 s |

**0/5 on each release** across mixed configurations, including 0/2 each in default embedded mode. Successful cold median and maximum are undefined. No valid application warm population followed. Counts include aborts after another operation failed. No inference about a relative regression is supported. The 120 s diagnostic ceiling is twice the acceptable target. It does not test eventual recovery over several minutes.

## Interpretation

Chrome DevTools Protocol events capture headers, negotiated protocol, connection timing when present, TTFB, terminal byte counts and failures without relying on cross-origin Resource Timing. CDP monotonic timestamps use seconds, browser marks and durations use milliseconds, TaskDuration and ScriptDuration are cumulative seconds. Encoded size includes transport accounting. No completion event means size and duration are unknown. Aggregated bytes sum only completed responses, excluding unreported partial transfers. Span covers first request through last observed completion. Ratios from partial trials are observations, never full-resource bandwidth. Duplicate URL and range counts approximate reissues for storage only. Browser cache signals are independent of the verified parameter cache. The runner records no bodies, cookies, credentials, raw relayer job IDs or participant keys.

## Reproduction

Use a disposable clone with an empty evidence/rc3-delivery output directory. Scripts refuse to overwrite individual trial records. From repository root use npm ci, npm ci --prefix treasury --ignore-scripts and npm run build. For the loopback lab, obtain the matching official .local/fhe8 files with node scripts/fhe-retrieve.mjs in the disposable clone. The lab compares both digests and never serves these files. If live IDs differ, stop and follow the existing rotation procedure. After checking that public-demo/release.json.files matches the RC2 manifest files map, copy evidence/engineering-optimization/rc2/release.json to public-demo/release.json in that disposable checkout for the local static comparison. This preserves the original build identifier. Run each line to completion before the next.

```text
node scripts/rc3-discover.mjs
node scripts/rc3-run.mjs base-default-embedded1 rc2-default-embedded1 rc2-h1-embedded1 base-h1-embedded1 rc2-default-external base-default-external rc2-default-embedded2 base-default-embedded2 base-h1-embedded2 rc2-h1-embedded2
node scripts/rc3-lab.mjs runtime-embedded-1-a runtime-external-1-a rpc-public-1-a-proof rpc-drpc-1-a rpc-drpc-1-b rpc-public-1-b cache-public-prime-a cache-public-restart-a-proof
node scripts/rc3-lab.mjs pair-native-1-a-proof pair-128-8-a pair-1024-2-a pair-whole-1-a pair-512-4-a pair-512-2-b pair-whole-1-b pair-1024-4-b pair-128-4-b pair-native-1-b-proof
node scripts/rc3-static.mjs local-default base-default rc2-default rc2-h1 base-h1
node scripts/rc3-lab.mjs pair-64-4-a pair-64-6-b-fault pair-128-4-c-fault app-local-1-c runtime-external-1-b runtime-embedded-1-b
node scripts/rc3-storage.mjs
node scripts/rc3-lab.mjs pair-64-8-c pair-128-8-d pair-64-8-e
node scripts/rc3-summary.mjs
```

The final three range probes ran after the clean regression suite. Use a fresh .local/rc3-public-a for the restart pair. The two fixture files remain operator-local. A proof request uses a synthetic input only and never submits a transaction.
