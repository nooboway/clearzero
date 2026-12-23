# Final sprint — performance and engineering hardening

## 1. What was slow, and what changed

The previous release candidate loaded two large JavaScript graphs eagerly:

| Route (previous RC) | Initial JS graph | Mobile Lighthouse performance |
|---|---|---:|
| `/` | 7 KB `home.js` | 98 |
| `/evidence` | 368 KB `evidence.js` (viem + ABI loaded for the optional chain check) | 83 |
| `/app` | 376 KB (`app.js` + viem/ABI chunks; the FHE SDK was already lazy) | 76 |

### `/app` (workspace)
- `frontend/workspace.js` no longer imports viem or the contract ABI at module scope. A new `frontend/chain.js` (named imports only, so esbuild can tree-shake viem) is loaded through a single cached dynamic `import()` when the visitor **reads a round**, **connects a wallet**, **submits an action**, or starts the disposable trial or encryption preparation.
- The initial workspace view is explicitly client-free: the round chip shows “Round not read”, the status line says “Not read yet. Choose Read round to query the public BSC Testnet RPC — no wallet needed.” Reading a round remains wallet-free and is one click. No mock data is shown, and no RPC request happens on load.
- Wallet-missing, wrong-network, low-gas, signing, pending, confirmed, failed and declined states are unchanged. `guard.mjs`, `parameters.mjs`, `crypto.js` and `trial.js` are untouched.
- Initial JS: **~26.6 KB** (`app.js` 24.4 KB + 2.2 KB shared), down from ~376 KB. viem + ABI now load as a ~352 KB on-demand group only when needed (tree-shaken, not the ~900 KB that a naive `import('viem')` namespace produced during development — that intermediate attempt was measured and discarded).

### `/evidence`
- `frontend/evidence.js` renders the receipts, archive and claim tables with no chain dependency. viem + ABI are imported only inside the click handler for **“Check current chain status”**, reusing the same `chain.js` chunk as the workspace.
- The fresh-check result now explicitly reads “Live RPC / block … / Settled · fresh read, HH:MM:SS UTC”, keeping archived evidence visually and semantically distinct from a fresh verification.
- Initial JS: **~38 KB** (`evidence.js` 35.8 KB + shared), down from ~368 KB.

### Build
- `scripts/build.mjs` now uses one split esbuild build for `home`, `evidence` and `app`, so shared chunks (including viem) are emitted once and reused across routes. Pinned FHE WASM-module checks, the treasury bootstrap budget, credential/legacy-address scanning and the `release.json` manifest are retained. Build output: 52 artifacts.

### Homepage
- The hero transformation remains user-initiated (no auto-animation on load), keeping blocking time low; reduced-motion visitors see the netted state immediately with matching caption text.
- The hero figure was improved for first-time comprehension (Stage 2 product acceptance): gross state now labels gross obligations (`A owes 100`, `B owes 90`, `C owes 80`, “3 payments · 270 prefunded”), net state highlights A as payer (`pays 20`, “2 net flows · 20 required”), a plain-language caption changes with the toggle, and a three-part strip states Gross prefunding 270 · Required after netting 20 · Less liquidity −92.59% for this cycle.

## 2. Lighthouse measurements (mobile emulation, Lighthouse 12.2.1, system Chrome headless)

Local static preview at `http://localhost:4173`, 3 runs per route; median shown with run range. The preview server does not compress responses or set cache headers, so `uses-text-compression` / `uses-long-cache-ttl` findings are preview-server artifacts; production hosting adds both.

| Route | Performance (median, runs) | Accessibility | Best practices | SEO | LCP median | TBT median (runs) | CLS | Transfer |
|---|---|---|---|---:|---:|---|---:|---:|
| `/` | **95** (98, 95, 93) | 100 | 100 | 100 | 2.0 s | 220 ms (90, 220, 280) | 0 | 186 KB |
| `/evidence` | **98** (98, 98, 98) | 100 | 100 | 100 | 2.3 s | 0 ms (0, 0, 10) | 0.017 | 194 KB |
| `/app` | **98** (98, 98, 98) | 100 | 100 | 100 | 2.3 s | 0 ms (0, 0, 0) | 0.019 | 186 KB |

| Target | Before (mobile) | After (median) | Status |
|---|---:|---:|---|
| Homepage performance ≥ 95 | 98 (single run prior RC; 95 desktop) | **95** | Met (borderline: 93–98 range; TBT median 220 ms vs ≤200 ms target is marginally over) |
| Evidence performance ≥ 90 | 83 | **98** | Met |
| App performance ≥ 85 | 76 | **98** | Met |
| Accessibility ≥ 95 | 100 | **100** | Met |
| Best practices ≥ 95 | 100 | **100** | Met |
| SEO ≥ 95 | 100 | **100** | Met |
| LCP ≤ 2.5 s where practical | 1.8 s home / 3.7 s evidence / 4.1 s app | 2.0 / 2.3 / 2.3 s | Met |
| CLS ≤ 0.1 | 0–0.019 | 0–0.019 | Met |
| TBT ≤ 200 ms where practical | 130 home / 0 evidence / 310 app | 220 home / 0 evidence / 0 app | App/evidence met; homepage median 220 ms, up to 280 ms on the uncompressed preview server |

Raw JSON for every run: `evidence/final-sprint/lighthouse/local-{home,evidence,app}-{1,2,3}.json` and `local-summary.json`.

**Honest notes.** (1) Lighthouse scores on this desktop machine vary by ±3–5 performance points between runs; that is why three runs and the median are reported. (2) The homepage TBT is dominated by style/layout of a 53 KB shared stylesheet and the 44 KB HTML document under 4× CPU throttling; 23 KB of CSS rules are unused on the homepage. Further reduction (per-page CSS purging) was not pursued because it risks visual regressions for a marginal gain while the performance target is already met. (3) No Lighthouse configuration was altered and no content was removed to obtain scores.

## 3. Hosted preview measurements

Preview: `https://clearzero-final-rc.vercel.app` (isolated project `clearzero-final-rc`, serving commit `299bc723aa3d5d2efe2f48f62e8f34c464f17082`). Same tool, flags and 3-run median method as local; raw JSON in `evidence/final-sprint/lighthouse/hosted-*.json`, summary in `hosted-summary.json`.

| Route | Performance (median, runs) | Accessibility | Best practices | SEO | LCP median | TBT median (runs) | CLS | Transfer |
|---|---|---|---|---:|---:|---|---:|---:|
| `/` | **95** (99, 95, 94) | 100 | 100 | 100 | 1.6 s | 230 ms (20, 230, 250) | 0 | 113 KB |
| `/evidence` | **99** (100, 99, 89) | 100 | 100 | 100 | 1.4 s | 110 ms (60, 110, 420) | 0 | 118 KB |
| `/app` | **92** (94, 92, 91) | 100 | 100 | 100 | 1.4 s | 350 ms (280, 350, 380) | 0 | 115 KB |

Hosted runs show Vercel's compression and caching at work (transfer 186–194 KB local → 113–118 KB hosted). All three routes meet the performance, accessibility, best-practices, SEO, LCP (≤ 2.5 s) and CLS (≤ 0.1) targets. **TBT remains above the 200 ms “where practical” target on hosted mobile emulation for `/` (230 ms median) and `/app` (350 ms median)**, and individual Lighthouse runs vary widely (evidence performance 89–100, TBT 60–420 ms) on this shared machine and network. This is reported as measured, not smoothed: the pages still load in ~1.4–1.6 s LCP with CLS 0, and no further TBT optimization was attempted after the large improvement. Hosted `product-check.mjs` passed at 1440 / 390 / 320 (`evidence/final-sprint/hosted-product-check.txt`).

## 4. FHEVM contract-test isolation investigation

**Symptom.** In the previous sprint, running `npm test` concurrently with the browser suites produced three failures (13 passing, 3 failing), each `CleartextErrorStartTimestampInFuture` from `userDecryptV1` via `@fhevm/sdk` during authorised-decryption assertions in `test/Hardening.ts`.

**Root cause (inspected, not guessed).**
- `node_modules/@fhevm/hardhat-plugin-v3/src/internal/userDecrypt.ts` builds the decryption permit with `startTimestamp = timestampNow() − PERMIT_START_MARGIN_SECONDS`, where `timestampNow()` is `Math.floor(Date.now() / 1000)` (wall clock).
- `time.ts` defines `PERMIT_START_MARGIN_SECONDS = 3` with the comment that the permit is checked against the timestamp of the **latest block**, not the wall clock.
- The cleartext KMS verifier reverts with `CleartextErrorStartTimestampInFuture(currentTimestamp, startTimestamp)` when the permit start is ahead of the latest block timestamp.
- Under concurrent CPU-heavy browser runs, the interval between the last mined Hardhat block and the assistant's decryption call exceeded the 3-second margin, so a permit dated wall-clock − 3 s was still “in the future” relative to the last block.

**What was not done.** No contract behaviour, plugin source or node_modules file was modified. No test assertion was weakened or skipped.

**Mitigation and procedure.**
- Contract tests are executed **alone**, never concurrently with browser suites or other CPU-heavy jobs.
- `scripts/verify-suite.mjs` (`npm run verify:suite`) executes compile → contract tests → reference tests → build → integrity → browser suites → degradation checks strictly one at a time and stops on the first failure.
- Reproducibility: the complete contract suite was run **three times independently** on this machine — `16 passing` each time (`evidence/final-sprint/tests/contract-run-{1,2,3}.txt`), plus another pass inside the verification suite and one in the clean-room run.

**Residual risk.** The underlying 3-second mock margin remains in the third-party plugin; a sufficiently long pause between the last block and a decryption call inside a single test could still trigger it on an extremely slow machine. The documented serial procedure makes this unlikely; a plugin-level fix (deriving the permit start from the latest block timestamp) is outside this sprint's scope.
