# ClearZero — Keep the books private.

## Transport decision

**BLOCKED for alternate distribution.** Keep the official regional S3 objects. [Discovery and response headers](evidence/rc4/discovery.json) show one origin per object, GET/HEAD CORS with wildcard origin and byte range support. Neither a public GET nor an SDK license establishes permission to host copies. No secondary authenticated endpoint or automatic mirror failover was demonstrated. No bucket was created, bill incurred or parameter file uploaded.

[RC3 diagnostics](evidence/rc3-delivery/ARTIFACT-DELIVERY-COMPARISON.md) motivated resumable ranges. The SDK supports supplying bytes through options.fheEncryptionKey. [Application](frontend/app.js) still invokes fetchFheEncryptionKeyBytes against the configured Sepolia KMS via PublicNode. Supplied metadata does not authorize a new source.

| Candidate | Evidence and constraint |
|---|---|
| Official S3 | HTTP 206 for both probes. No explicit Cache-Control or Content-Encoding in the sample. Content-Range is not exposed to browser scripts in these responses. Length and whole-object SHA-256 matter. |
| [Cloudflare R2](https://developers.cloudflare.com/r2/pricing/) | One pair fits the 10 GB-month Standard free storage allowance. Check operation quotas, billing and domain ownership separately. Use a [custom domain](https://developers.cloudflare.com/r2/buckets/public-buckets/) for CDN delivery, never rely on the development endpoint. |
| [CloudFront](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/RangeGETs.html) | Range GET support makes a sponsor-owned distribution worth asking about. Origin permission, cache hits, region and cost remain unverified. |

An authorized experiment should preserve stable ID paths, identity encoding for ranges, correct lengths, HTTPS, explicit origin allowlisting, credential-free requests and no redirects. Validate CORS, 206, byte ordering and final digests in ordinary Chrome. Do not mix encoded offsets. Require byte equality before evaluating compression. Cache immutable versions only. Fetch the manifest without HTTP caching. Recheck KMS on each preparation including restarts. In-session client reuse is bounded to five minutes.

On rotation, stop on failed verification. Rediscover the official pair, verify IDs, lengths, hashes and SDK acceptance in isolation and release a reviewed manifest. Different IDs or hashes isolate old cache entries. Roll back transport to official paths and discard incomplete assemblies if necessary. Never roll back to retired keys. A future approved failover must share the deadline and attempt budget. Compare five interleaved cold and restarted warm trials per source, retaining failures. Measure end-to-end readiness because faster artifact retrieval alone cannot remove a slower parallel WASM load.

### Question for Zama

May ClearZero rehost exact, unmodified public key and CRS objects from the testnet v2/keyurl response on a public third-party CDN for BSC testnet users? Please confirm permitted domains, attribution, retention and revocation rules, rotation notifications, and whether an official alternate range-capable endpoint or compressed representation is preferred. We would keep official IDs, full-byte checks and SDK KMS verification.
