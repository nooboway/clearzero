# ClearZero — Keep the books private.

## Matched release comparison

[All observations](RC3-BENCHMARK-RESULTS.md) · [Benchmark source](scripts/rc3-compare.mjs) · [Implementation notes](RC3-IMPLEMENTATION.md)

| Release | Default cold verification | Cold ≤60 s | Median on success | Repeat warm ≤15 s | Repeat warm median |
|---|---:|---:|---:|---:|---:|
| Frozen 0ebe026, hosted 46acad0 | 2/5 | 0/5 | 202.625 s | 5/5 | 9.169 s |
| RC2 f8d6eb4, evidence 964acfe | 2/5 | 0/5 | 201.248 s | 5/5 | 9.621 s |
| RC3 b2378ef | 3/5 | 0/5 | 241.051 s | 5/5 | 7.219 s |

Each original warm series also had five DNS failures before navigation. The full rate across original and repeat warm starts is **5/10 per candidate**. Warm timing columns represent actual verified cache hits. All failures are retained. Do not infer a speedup or statistical significance from these small samples.

### What changed in practice

RC3 had one more verified cold result than RC2 but took 39.803 s longer at the successful median. RC2 had two exhausted public transfers and a network change. RC3 had one uncompleted manifest body at the 45 s deadline and a DNS failure. The three RC3 attempts that began requesting the pair completed after 43, 42 and 37 requests. They used 7, 6 and 1 retries. No individual range needed a fourth attempt. The fourth-attempt path is fixture-tested, with no evidence here that it caused the difference. The six-worker limit and retry settings were changed together. A single variable cannot be credited for these outcomes.

In RC3's slowest verified trial, importing the SDK took 114.490 s. Initialization then took 155.742 s including runtime delivery. Parameters were ready at 198.448 s in parallel, and verification took another 11.372 s after both paths were ready. The fast warm runs recorded 130–183 ms initialization and 4.143–9.773 s verification. No S3 transfers were required after successful caching. PublicNode remains the configured verifier RPC.

The observed network change and DNS outage make the connection an important confounder. The measurements do not establish a regional or provider-wide fault. Static hosting, storage and RPC reachability all matter. The evidence does not justify a mirror, browser flag, SDK migration, higher timeout or production rollout.

### Measurement protocol

Windows, Chrome 159.0.8154.108, normal transport negotiation, no network emulation. Tests ran serially on a single shared connection. No independent machine or second network was available. The runner checked the served release commit and complete files map for each origin before each block. This is manifest equality, not a second download and hash of every hosted file. It alternated candidate order per round and used empty profile directories for cold attempts. Warm runs restarted Chrome with profiles saved after a verified cold preparation. Successful profiles were reused cyclically. Cache hits required official verification, source=cache and zero S3 requests. No preloading or transport override was used.

For the older releases the intent was Prepare encryption. On RC3 it was the explicit Start live clearing action after opening historical evidence. The clock starts on the trusted click and stops when preparation controls unlock. No onboarding lead time is subtracted. The verified mark inside the app excludes the final persistence and rendering interval. Navigation and first paint are separate. These numbers do not measure a human's reading time. The first frozen trial in round five lost app.js during a network change. The harness stopped at 450 s without an application completion event. No successful readiness time was assigned.

### Reproduce without spending

Use a disposable copy of this branch with Chrome installed. Preserve the original reports. Start with a new evidence/rc3-implementation output directory containing only the recorded release.json and no .local/compare-* profiles. Install root and treasury dependencies as described in [acceptance](RC3-ACCEPTANCE.md). Run the following commands serially from the repository root.

```text
node scripts/rc3-compare.mjs
node scripts/rc3-compare.mjs --repeat-warm
node scripts/rc3-proof-check.mjs
node scripts/rc3-results.mjs
```

The repeat command reuses existing signed-off cache profiles and cold records. Individual trials refuse to overwrite files. The summary regenerates the Markdown benchmark report and results.json. If no cold profile verified, the harness can try a separate cache-seeding session outside the cold score. This was unnecessary in this campaign. The proof probe uses Prepare only. It never activates the signed test. Raw network records omit headers, bodies, query strings, credentials, proof job identifiers and participant secrets.
