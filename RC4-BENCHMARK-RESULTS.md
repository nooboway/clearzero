# ClearZero — Keep the books private.

## Ordinary Chrome results · 20 December 2026 UTC

**RC4 repeat passed the numerical objectives in this window.** The earlier same-byte RC3 cohort missed the cold target once. The substantially slower [prior campaign](RC3-BENCHMARK-RESULTS.md) remains material. These data do not establish a software speedup.

[Raw network and timing records](evidence/rc4/) · [Generated summary](evidence/rc4/results.json) · [Method, release mapping and commands](RC4-BASELINE-COMPARISON.md). Chrome 159.0.8154.108, Windows x64, one workstation. Five fresh profiles and five Chrome restarts per series. No second network. Intent-to-unlock times in seconds, with successful trials only in timing columns. All attempts count toward reliability and thresholds.

| Series | Verified | Within target | Min | Median | Max |
|---|---:|---:|---:|---:|---:|
| Frozen cold | 5/5 | 2/5 | 42.858 | 66.310 | 75.208 |
| RC2 cold | 5/5 | 3/5 | 39.494 | 55.759 | 79.526 |
| RC3 cold | 5/5 | 4/5 | 42.299 | 51.890 | 62.526 |
| RC4 repeat cold | 5/5 | 5/5 | 15.715 | 22.843 | 32.308 |
| Frozen warm | 5/5 | 5/5 | 2.752 | 3.069 | 3.617 |
| RC2 warm | 5/5 | 5/5 | 2.812 | 3.078 | 3.242 |
| RC3 warm | 5/5 | 5/5 | 3.023 | 3.194 | 3.779 |
| RC4 repeat warm | 5/5 | 5/5 | 2.851 | 2.989 | 3.480 |

Thresholds are 60 seconds cold and 15 warm. There were zero preparation failures and zero range retries. Each cold trial made 36 S3 GETs. Each warm trial reused the verified cache and made zero S3 GETs. The only recorded HTTP error category was favicon.ico 404 on the frozen production site in its 12 sessions including proof probes. Those sessions completed. No failed preparation durations apply. No repeat was dropped.

### Where time went

Median milliseconds. Parameter time includes manifest and checks. SDK initialization includes loading WASM resources. Columns overlap and are independently summarized. Verified time is the elapsed mark before final persistence and rendering. The table above gives the complete visible preparation duration.

| Series | S3 span | Parameters | SDK import | Init | Verification | Verified |
|---|---:|---:|---:|---:|---:|---:|
| Frozen cold | 25261 | 27279 | 1504 | 61157 | 3647 | 66285 |
| RC2 cold | 22943 | 26849 | 8139 | 44995 | 3722 | 55740 |
| RC3 cold | 24022 | 24759 | 12051 | 31306 | 4613 | 51874 |
| RC4 cold | 9589 | 9817 | 3661 | 16376 | 3306 | 22827 |
| Frozen warm | — | 275 | 21 | 157 | 2710 | 3069 |
| RC2 warm | — | 273 | 33 | 145 | 2780 | 3077 |
| RC3 warm | — | 332 | 44 | 142 | 2817 | 3194 |
| RC4 warm | — | 245 | 34 | 156 | 2721 | 2988 |

SDK import plus initialization took longer than parameter preparation in 19 of 20 cold trials. The exception was [RC4 cold 5](evidence/rc4/rc4-cold-5.json). The same TFHE module took 37.721–56.993 seconds in the RC3 cohort and 4.623–28.844 seconds in the repeat. Both storage and module delivery improved during the later block. Edge and network conditions are plausible contributors. This experiment cannot identify a specific network hop. The [worker control](BROWSER-LIFECYCLE-OPTIMIZATION.md) isolates local runtime startup from remote delivery.

### Genuine encryption and input proofs

Two new proof-only calls per series. Seconds, chronological order. Each used the official testnet relayer, POST 202 and GET 200. No wallet funding or transaction submission. The measured operation includes the combined SDK work and relayer response. User wait starts at the prepare button.

| Series | Operation 1 / 2 | Click to ready 1 / 2 | ≤30 s |
|---|---:|---:|---:|
| Frozen | 16.152 / 15.101 | 17.161 / 15.560 | 2/2 |
| RC2 | 16.279 / 16.323 | 17.299 / 16.765 | 2/2 |
| RC3 | 16.405 / 16.343 | 17.096 / 16.798 | 2/2 |
| RC4 repeat | 18.199 / 16.779 | 19.210 / 17.328 | 2/2 |

The first comparison began from ee9f5f4 with the new harness in the working tree. The revision field records the checkout HEAD when each trial began. The retained application commit is recorded separately in app. The RC4 repeat used the committed tools at 807df9a.
