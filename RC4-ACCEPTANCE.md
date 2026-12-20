# ClearZero — Keep the books private.

## Release recommendation

**Proceed to an isolated UX/UI sprint. Hold production promotion.** Hand the frozen fix/rc4-infrastructure-and-integrations branch to Antigravity for independent verification. The [RC3 lab](https://clearzero-rc3-lab-964acfe.vercel.app) serves the [same 37 payloads](evidence/rc4/consistency.txt). No new deployment was justified. This branch adds measurement, read-only verification and documentation. It changes no contracts, deployment addresses, live application logic or historical evidence.

| Gate | Decision | Evidence and scope |
|---|---|---|
| Alternative artifact compatibility | BLOCKED | [One official source per object](ARTIFACT-DELIVERY-COMPATIBILITY.md). Rehosting rights unresolved. |
| Smaller CRS | BLOCKED | [Discovery and pinned SDK](CRS-COMPATIBILITY-RESEARCH.md) require 2048. |
| Cold reliability | PASS | [Repeat](RC4-BENCHMARK-RESULTS.md) verified 5/5. Earlier matched RC3 block also 5/5. |
| Cold ≤60 s | PASS | Repeat 5/5, median 22.843 s. Matched RC3 block 4/5 under target. Wider repeatability remains PARTIAL. |
| Warm ≤15 s and reliability | PASS | Repeat 5/5, median 2.989 s, no S3 requests. |
| Proof ≤30 s | PASS | [First](evidence/rc4/rc4-proof-1.json) and [second](evidence/rc4/rc4-proof-2.json) genuine input proofs completed in 18.199 and 16.779 s. |
| Browser responsiveness | PARTIAL | [Worker study](BROWSER-LIFECYCLE-OPTIMIZATION.md) reduced page stalls locally. Full client migration and total process memory unverified. |
| Official verification | PASS | Fresh and restarted Chrome verified active key material. [Discovery](evidence/rc4/inventory.json) matched. |
| Default browser and wallet-free evidence | PASS | Default Chrome transport. [Offline explorer](evidence/rc4/explorer.txt) at both widths with no wallet. No manual extension test in this sprint. |
| AnomaPay technical feasibility | PARTIAL | [SDK and design](ANOMAPAY-FEASIBILITY.md) support recipient planning. Services and asset mapping outstanding. |
| AnomaPay execution | BLOCKED | [Prerequisites](ANOMAPAY-ACCEPTANCE.md) unavailable. No implementation or transactions claimed. |
| AnomaPay track eligibility | BLOCKED | No working integration demonstrated. |
| Documentation completeness | PASS | [Overview](README.md), [architecture](ARCHITECTURE.md), [finance](FINANCIAL-MODEL.md), [privacy](PRIVACY-MODEL.md), [verification](VERIFICATION.md) and linked research. |
| Regression acceptance | PARTIAL | Core passed. Default external treasury receipt lookup failed twice. Alternate read-only check passed. |
| Ready for UX/UI work | PASS | Preserve the evidence-only path and explicit live intent. No UI redesign here. |

### Regression record

[Incremental build](evidence/rc4/compile.txt) found no pending contract compilation. [Forced compilation](evidence/rc4/force.txt) built six Solidity files. [16 contract tests](evidence/rc4/test.txt), [25 reference tests](evidence/rc4/testreference.txt), [TypeScript](evidence/rc4/buildts.txt), [application build](evidence/rc4/build.txt), [eight local](evidence/rc4/testbrowser.txt) and [eight hosted](evidence/rc4/hosted.txt) page checks passed. Existing installed dependencies were used. No fresh-install claim.

[Default treasury failures](evidence/rc4/treasury-default.txt) stopped the combined command before the chain 56 step. The [alternate Sepolia](evidence/rc4/drpc.txt) and [separate read-only chain 56](evidence/rc4/56.txt) checks passed. The [receipt replay](evidence/rc4/replay.json) verified both historical BSC rounds via BNB Chain's seed RPC after a PublicNode historical lookup failed. The first offline checker normalized a byte-sensitive source and assumed only final balances. Correcting those checker assumptions preserved the original deployed file and intermediate observations. No financial code changed.

### Independent handoff

Use the [reproduction guide](RC4-BASELINE-COMPARISON.md) on a different machine or network. Compare each five-trial series separately, verify the [receipt and source checks](VERIFICATION.md), and retain failures. The first cohort and later repeat used identical app bytes. Do not attribute latency variation to new code or promise a universal cold-start time. The [older campaign](RC3-ACCEPTANCE.md) had material failures. Internal timing goals do not determine sponsor acceptance.

No mainnet spending, signing run, security assessment, production merge, new hosting, mirror publication or submission occurred. Prior advisory and integration limitations remain. Independent review is pending.
