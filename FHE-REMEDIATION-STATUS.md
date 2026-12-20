# FHE delivery and browser acceptance decision

[Live application](https://clearzero-bsc-4e80713f.vercel.app) · [Research](FHE-RESEARCH-REPRODUCTION.md) · [Architecture](FHE-DELIVERY-ARCHITECTURE.md) · [Operational lifecycle](FHE-ARTIFACT-LIFECYCLE.md) · [Signed execution](FHE-BROWSER-ACCEPTANCE.md) · [Performance](FHE-PERFORMANCE.md)

**Functional gate passed. Cold preparation did not consistently meet its target.** Browser acceptance here covers the synthetic chain 97 workflow, not production financial readiness, sponsor awards or an independent security review.

| Requirement | Decision | Evidence |
|---|---|---|
| Official public artifacts independently retrieved | PASS | [Source URLs, IDs, sizes, timestamps and SHA-256](evidence/fhe-delivery/manifest.json) |
| Exact SDK retained | PASS | 0.14.9, [lock integrity and runtime](evidence/fhe-delivery/node.json) |
| Supplied bytes authenticated by SDK | PASS | [Node verification repeated](evidence/fhe-delivery/recheck.txt), official KMS checks enabled |
| Fresh local encryption | PASS | Node uint32 and uint64 plus [local Chrome](evidence/fhe-delivery/local-chrome.txt) |
| Official input proof | PASS | Two handles, 262 bytes in Node. Three individual browser invoices, 230 bytes each |
| Hosted cold browser encryption | PASS | [Fresh cold invoice](https://testnet.bscscan.com/tx/0xe0a0d0b339fe06c412a8644cdad41e13c135d8c075f3befe9af00e576a5927d5) and [production proofs](evidence/fhe-delivery/production-proof.ndjson) |
| Persistent public cache | PASS | Refresh reused the pair, zero S3 requests. [Storage outage and retry](evidence/fhe-delivery/performance.ndjson) |
| Hosted warm browser encryption | PASS | [Fresh warm invoice](https://testnet.bscscan.com/tx/0xcf7a875dda895d5b039e914ea5535296ff5239449912ac814543891d0003c32a) |
| Fresh browser-signed BSC transaction | PASS | [Wallet workflow](evidence/fhe-delivery/round.ndjson), automated Chrome signer |
| Complete new clearing round | PASS | [Public receipt replay](evidence/fhe-delivery/receipts.json), 100/90/80 synthetic cycle, 12 then 8 funded |
| Confidential settlement | PASS | [Version 2 settlement](https://testnet.bscscan.com/tx/0xcdb1846b081d63aca0663c496aabfc7e08ace4786fb9e7b9cf428982b77a19d8) with three discharges |
| Authorized reconciliation | PASS | Three signed participant reads, zero / ten / ten cUSDCMock final balances |
| Existing regressions | PASS within supported scope | [Clean checkout](evidence/fhe-delivery/clean-checkout.txt), 16 contract tests, 21 model and browser-policy tests, strict TypeScript, treasury and [production browser](evidence/fhe-delivery/production-pages.txt) checks |
| Deployment reproducibility | PASS | All 37 static payload hashes matched a clean rebuild. [Production comparison](evidence/fhe-delivery/production-hashes.txt) includes the release record as file 38 |
| Performance | MIXED | Warm ordinary refresh and invoice proof objectives met. Most cold runs and HTTP-cache-disabled warm cases missed their targets |
| Mainnet expenditure | ZERO | Only chain 97 test transactions. Sponsor checks were read only |

## Releases and rollback

- Baseline 360279f. Previous production implementation bc65a88 remains available at [the original deployment](https://clearzero-bsc-4e80713f-1cj4mb8pp-nooboway.vercel.app). Roll back the ClearZero Vercel project to that deployment if necessary. This also restores the earlier artifact-loading issue.
- Preview 10b9e1b, protected deployment dpl_8QqJZrnzu56W248pVEeeU29CG9Ao. An authenticated CLI check confirmed the manifest. Vercel CLI automatically created a project protection bypass token for its authenticated preview check. No token was copied into the release or evidence. A separate public staging project served the identical payload to clean Chrome profiles, deployment dpl_7o21njSjykKLfrxmcxA4HsnWgoCB. [Staging manifest](evidence/fhe-delivery/release.json) and [38 matching files](evidence/fhe-delivery/staging-hashes.txt). The complete signed cycle ran on this staging site.
- Release 46acad0 normalized line endings in two deployed HTML files relative to staging. JavaScript, WASM, manifests for the keys and all contract addresses were unchanged. Added HTTP caching policy at deployment. Two independent working directories produced the same release record SHA-256 83d5bbf562a11ef349ac35249e54d2d7fb192f0717bd7e0fe27a88d27f9ddabc. Protected preview dpl_54DWrp7DJ4HDyksrTcEK1oP1DUhU was checked and promoted to [production](https://vercel.com/nooboway/clearzero-bsc-4e80713f/71yXo1vkZjrLghWRrG9aDTHV8bfN). [Production manifest](evidence/fhe-delivery/production.json). Production received additional proof-only tests without a second funded round.
- Subsequent test tooling and exact SDK declaration f669045 reproduced every release payload file. The release record itself identifies the build commit. Use `node scripts/fhe-stage.mjs NEW_DIRECTORY` after building to create a clean static directory plus Vercel headers. No deployment credentials belong in source.

The experimental Tidepool wrapper dependency conflict remains open. Phase III guarded pairs and the historical OutLayer commitment were checked. Sepolia SDK receipt and BNB read-only checks passed. Official NEAR execution, BNB Privacy Pools writes and three-protocol continuity remain unproven. The earlier audit limitations, legacy deprecation, dependency advisories and independent Antigravity review remain in effect. No contracts changed. No new sponsor work started.
