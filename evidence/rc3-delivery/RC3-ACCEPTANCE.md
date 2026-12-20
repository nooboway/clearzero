# Independent acceptance handoff · 20 December 2026

**HOLD. No RC3 preview or financial round.** This branch contains diagnostic tools and evidence only. The [decision](RC3-IMPLEMENTATION-DECISION.md) stopped implementation before the RC3 acceptance sequence. The default-browser requirement has not passed. The matched diagnosis is not five successful trials of a selected candidate.

| Decision | Status | Basis |
|---|---|---|
| Root cause established | PARTIAL | [Transfer and verification delays](ROOT-CAUSE-ANALYSIS.md) isolated. Responsible network component unresolved |
| Public artifact delivery reliability | FAIL | Fresh remote retrieval missed the target across methods |
| Runtime delivery reliability | FAIL | Matched large remote files timed out. Local control fast |
| Default-browser compatibility | PARTIAL | Default Chrome can run the SDK and verify proofs. Hosted cold delivery not reliable. Firefox unavailable |
| Cold preparation | FAIL | Neither hosted release reached ready in the comparison. No credible sub-60 s result |
| Warm preparation | FAIL | Minimal client restart took 12.180 s after import despite a verified cache hit. RC3 five-run acceptance BLOCKED |
| Official verification | PASS | Supplied official bytes passed real KMS verification, restart and two 230-byte relayer proof checks |
| Regression acceptance | PARTIAL | Existing clean local checks PASS. Full hosted candidate integrity and acceptance BLOCKED |
| Genuine financial execution | BLOCKED | No new transaction authorized by the conditional performance gate. Existing RC2 execution preserved |
| Production promotion | BLOCKED | Do not merge, publish an application release or promote a deployment |

## Reproduced regression scope

A clean clone at 964acfe on the dedicated branch used the unchanged implementation f8d6eb4. [Command results](regression.txt). Installed pinned root and treasury packages with npm ci --prefer-offline and npm ci --prefix treasury --ignore-scripts --prefer-offline. Registry advisory summaries reported 13 high in core and 22 total in treasury. No dependency overrides or advisory assessment. Ran npm run compile, npm test, npm run test:reference, npm run build:ts, npm run build, npm run test:browser and npm run test:treasury.

- [Compile](compile.txt), [16 contract tests](test.txt), [22 reference and policy tests](testreference.txt), [strict TypeScript](buildts.txt), [build](build.txt), [8 local desktop/mobile checks](testbrowser.txt) and [read-only treasury suite](testtreasury.txt) all exited zero. No tracked build changes.
- All 37 rebuilt payload records matched evidence/engineering-optimization/rc2/release.json under files. Static control experiments checked the two release identities and every complete selected response. The two large remote responses per hosted static trial were incomplete. Do not treat the prior RC2 38-file verification as a fresh hosted pass.
- [Previous financial evidence](../../RELEASE-CANDIDATE-ACCEPTANCE.md) remains attributed to RC2 alone. Discovery, RPC reads, official synthetic proof requests and local tests were non-financial. No mainnet spending, public artifact redistribution, deployment or contract changes.
- Previous live [production](https://clearzero-bsc-4e80713f.vercel.app) and [RC2 preview](https://clearzero-rc2-0ebe026.vercel.app) remain unchanged. Existing RC2 deployment identifier clearzero-rc2-0ebe026-n1jp44cyw-nooboway.vercel.app. RC3 deployment identifier is inapplicable.

No RC3 constrained-bandwidth, fresh browser financial or submission claims follow from this report. An independent reviewer can reproduce the [diagnostic sequence](CONTROLLED-BENCHMARKS.md) without signing or paying for transactions.
