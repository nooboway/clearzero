# Transport and hosting · 20 December 2026

**FAIL for reliable delivery in this environment. INCONCLUSIVE for HTTP/2 causation.** All three assets have identical SHA-256 entries in both release manifests. Each trial checked the deployed commit, used a fresh Chrome process, fetched one file at a time and compared every complete body with its expected digest. Raw records are named static-*.json. The two Vercel projects were the only approved remote origins. No new files were published for this test.

| Origin and browser | Observed static transport | SDK JS 248,311 B | Embedded TFHE 1,742,022 B | External TFHE 5,131,530 B |
|---|---|---:|---:|---:|
| Loopback | HTTP/1.1 | 7 ms | 20 ms | 47 ms |
| Production default | h2 | 28,233 ms | timeout | timeout |
| RC2 default | h2 | 14,534 ms | timeout | timeout |
| RC2 diagnostic | HTTP/1.1 | 2,471 ms | timeout | timeout |
| Production diagnostic | HTTP/1.1 | 10,270 ms | timeout | timeout |

The 60 s limit applies independently to each transfer. A timeout censors the result and does not imply a completed download. The default remote JS bodies recorded about 60 KB encoded including overhead. Headers for both larger files returned HTTP 200 with Vercel HIT and Brotli on default Chrome. For the embedded file, first-byte measurements were 781 ms and 575 ms. This locates much of the delay after headers. It does not identify the responsible network hop. Missing compression or CDN fields on the transport control do not prove a different policy.

The diagnostic made small files faster in these two samples. It did not complete either large file. Default Chrome already negotiated HTTP/1.1 to S3 on the observed storage responses. Some RPCs used h3 even under the diagnostic flag. Treat protocol per request as authoritative. Neither flags nor a local proxy are proposed for judges.

[Amazon performance guidance](https://docs.aws.amazon.com/AmazonS3/latest/userguide/optimizing-performance-guidelines.html) and [design patterns](https://docs.aws.amazon.com/AmazonS3/latest/userguide/optimizing-performance-design-patterns.html) support testing parallel ranges, observing errors and bounding retries. They do not identify an optimal browser range for this path. [Vercel CDN caching](https://vercel.com/docs/caching/cdn-cache) and [cache headers](https://vercel.com/docs/caching/cache-control-headers) distinguish edge caching and client caching. An edge hit cannot remove the transfer to a cold device.

## Distribution decision

The [Zama SDK license](https://github.com/zama-ai/sdk/blob/main/LICENSE) and installed LICENSE cover licensed software under BSD 3-Clause Clear conditions. Bundled runtime dependencies need their own applicable notices and terms. The [FHEVM project](https://github.com/zama-ai/fhevm) and the software license are not evidence of permission to host live KMS-generated public materials. The upstream repository page was intermittently inaccessible during research. No explicit applicable grant for the network key or CRS was confirmed. No ClearZero mirror was tested, built or approved. If rights are established later, version by identity and digest, keep refresh metadata uncached, benchmark regional transfers and require official SDK verification before use. This remains a proposal.
