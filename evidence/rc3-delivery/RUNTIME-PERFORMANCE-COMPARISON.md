# Runtime transfer versus computation

**Local computation PASS. Hosted transfer FAIL.** The same SDK version and single-thread runtime were used throughout. Each fresh lab instance imports the minimal integration, configures the runtime and awaits initialization. The runtime-only runs stop there. Embedded and external variants ran in reversed order on the second pass. Times are milliseconds. Encoded loopback bytes include protocol overhead. No CDN compression is applied in this control.

| Trial | Entry import | Runtime elapsed | Two observed compile calls | Encoded WASM-bearing bytes |
|---|---:|---:|---|---:|
| [Embedded A](runtime-embedded-1-a.json) | 126 | 249.1 | 12.6, 42.5 | 2,052,741 |
| [External A](runtime-external-1-a.json) | 91.4 | 265.7 | 3.0, 14.6 | 5,740,643 |
| [External B](runtime-external-1-b.json) | 65.5 | 152.5 | 3.2, 13.8 | 5,740,643 |
| [Embedded B](runtime-embedded-1-b.json) | 78.6 | 178.7 | 7.2, 30.8 | 2,052,741 |

Embedded uses compileStreaming on the bundled representation. External uses the pinned SDK locator and native WASM files. Initialization includes downloads and compilation. Compile wall times are nested observations, not extra CPU times to add. No sample makes compilation a plausible explanation for multi-minute preparation. Both options are compatible locally. Neither was consistently faster across test order. On the [static origin controls](TRANSPORT-AND-HOSTING-ASSESSMENT.md) each large remote file timed out. On hosted dashboard trials parameter failures often ended observation before the runtime finished. No complete runtime transfer time is inferred from those aborted trials.

## Full application control

[Loopback RC2](app-local-1-c.json) used the verified public-demo file set with **live** S3 and Sepolia verification. SDK import 41 ms, runtime initialization 117 ms, public pair ready 98,192 ms, official verification 7,213 ms, click to ready 105,513 ms. Key span 13.803 s, CRS span 98.115 s, 36 of 36 ranges completed, 4,632,395 encoded bytes, about 0.38 Mbps over the shared interval. Key and CRS checksums took 1.2 and 24.7 ms. The cache write succeeded. This is an isolated diagnostic, not a hosted result. It also shows that application code does not unconditionally prevent successful preparation.

The two public objects alone contain 4,604,386 raw bytes. Delivering them within 60 seconds requires at least 0.614 Mbps effective payload throughput, before verification, protocol overhead, retries and other downloads. For 30 seconds it requires at least 1.228 Mbps. These are minimum throughput requirements, not predictions.

## Initialization reuse and background work

RC2 uses one shared runtime promise, a bounded client reuse window and a separately verified pair cache. The restart test distinguishes HTTP cache flags from application cache reads. The wallet-free explorer does not request FHE automatically. A click on Start live clearing could initiate preparation, but doing so would not reduce measured cold duration. The observed user wait for the manual local start was 105.513 s. With a hypothetical 10 s overlap the residual would be 95.513 s assuming unchanged contention. No background variant was deployed or counted as a speedup. The gated recommendation is to keep opt-in preparation. Long tasks during proving remain a separate concern.
