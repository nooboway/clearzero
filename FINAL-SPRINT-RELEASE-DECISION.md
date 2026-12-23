# Final sprint — release decision

Recorded 2026-12-23 after local, hosted and clean-room acceptance. This is the decision package; it does not promote anything to production.

## 1. Executive summary

ClearZero's release candidate is now a fast, accessible, evidence-linked product website with a clearing workspace that keeps every verified contract, guard and wallet operation intact. The sprint fixed the two measurable weaknesses in the previous candidate — eagerly loaded viem graphs on `/app` and `/evidence` — by moving the chain client and ABI into an on-demand, tree-shaken chunk (`frontend/chain.js`); initial JS fell from ~376 KB to ~27 KB on `/app` and from ~368 KB to ~38 KB on `/evidence`, raising 3-run median mobile Lighthouse performance to **95 / 99 / 92** (local: 95 / 98 / 98). The hero figure now explains the gross-vs-net liquidity problem on its own. Hosted acceptance passed against an isolated preview: 18/18 browser checks, all 53 manifest hashes matched, hosted health 23/23 core + 4/4 optional.

Three things are deliberately **not** claimed: the redesigned workspace's funded wallet write path was not re-executed with real test funds; the scheduled monitoring workflow is not active because the publishing GitHub token lacks `workflow` scope (an owner authentication step); and production promotion has not been performed. Existing production and all contracts are untouched.

## 2. Release identity

| Item | Value |
|---|---|
| Branch | `redesign/product-experience` |
| Remote branch | https://github.com/nooboway/clearzero/tree/redesign/product-experience |
| Functional base | `9bdcdb3f0983db5107af4ab2f34a1c89fea00db3` (`release/zama-presentation`) |
| Redesign commits | `74e7f346` product site + workspace · `e0879f1e` RC documentation record · `d22ff287` performance/comprehension/monitoring hardening · `2a6b09c8` health workflow template relocation · `611123ad` workflow activation note · **`299bc723` reproducible-artifact line-ending normalisation** |
| **Hosted preview commit (deployed and hash-verified)** | `299bc723aa3d5d2efe2f48f62e8f34c464f17082` |
| Hosted preview URL (stable alias) | **https://clearzero-final-rc.vercel.app** |
| Preview deployment | project `nooboway/clearzero-final-rc` (new, isolated), deployment `clearzero-final-4qnm57bkn-nooboway.vercel.app`, Vercel-reported environment Production *within this new project only* (first deployment of a new project is labelled Production by Vercel; no existing domain or project was touched) |
| Existing production | `https://clearzero-bsc-4e80713f.vercel.app` — untouched, still serving “ClearZero · Clearing console”; frozen baseline implementation `46acad0` / docs `0ebe026` per `RELEASE-MANIFEST.md` |
| Rollback baseline | For the preview: delete/ignore project `clearzero-final-rc` (existing production unaffected). For a future promotion: the existing `clearzero-bsc-4e80713f` production deployment is the pinned rollback target (Vercel instant rollback); no contracts or data are involved. |
| Hosted-record / clean-room-tested commit | `056daaf6b13e455fc8766027c90754ed22104ef3` — adds final-sprint documents, hosted acceptance records and `evidence/final-sprint/` records only (no frontend/build change after `299bc723`) |
| Final record commit (HEAD) | The commit that adds this clean-room record; it changes only `FINAL-SPRINT-ACCEPTANCE.md` and `FINAL-SPRINT-RELEASE-DECISION.md` (§9). Obtain its SHA with `git rev-parse HEAD`. |

## 3. What materially improved

- **Performance:** on-demand `chain.js` chunk (viem tree-shaken to ~352 KB only on round read / wallet connect / action / trial / preparation); client-free initial workspace with a one-click, wallet-free round read; evidence page independent of RPC; bounded public-RPC timeout/retry; deterministic CSS/HTML line endings in build artifacts so local and clean-clone builds produce identical hashes. Measured before → after (mobile Lighthouse median): home 98→95 (single-run prior RC vs 3-run median; 93–99 range), evidence 83→**99 hosted** / 98 local, app 76→**92 hosted** / 98 local. Accessibility/best-practices/SEO 100 everywhere; hosted LCP 1.4–1.6 s, CLS 0.
- **Product comprehension:** hero figure now states gross obligations (`A owes 100`, `B owes 90`, `C owes 80`), “3 payments · 270 prefunded” vs “2 net flows · 20 required”, a plain-language problem/result caption that changes with the toggle, and a 270 / 20 / −92.59% strip.
- **Assurance tooling:** `scripts/verify-suite.mjs` (strictly sequential 10-stage runner), `scripts/degradation-check.mjs` (all external hosts blocked), expanded `scripts/health-check.mjs` (23 core checks with page-identity markers, 404, compatibility route, manifest hashes, FHE manifest metadata; 4 optional probes reported separately), stronger evidence of fresh vs archived chain reads.
- **Evidence integrity:** baseline JSON with contract/deployment/evidence/model hashes; claim-to-evidence matrix; wallet-operation traceability matrix; 3 independent contract-suite runs; FHEVM mock timing cause identified.

## 4. Acceptance matrix (summary)

| Category | Result | Supporting evidence | Limitation |
|---|---|---|---|
| Contract suite | **PASS** — 16/16, three independent runs plus suite runs | `evidence/final-sprint/tests/contract-run-{1,2,3}.txt`, `local-suite/contract-tests.txt` | Must run sequentially (FHEVM mock 3 s permit margin) |
| Reference checks | **PASS** — 25/25 | `local-suite/reference-tests.txt` | — |
| Build & release integrity | **PASS** — 52 artifacts, 53 manifest entries, no credential/legacy patterns | `local-suite/release-integrity.txt` | `artifacts/` requires `npm run compile` on fresh machines |
| Local browser suites | **PASS** — product-check ×3, boundaries ×3, redesign 9 groups, accept-browser 18, degradation ×2 | `local-suite/*.txt`, `suite-summary.json` | — |
| Hosted preview acceptance | **PASS** — 18 PASS / 0 FAIL, 53/53 hashes matched, hosted product-check ×3, headers/redirects/404/deep-links, hosted health 23/23 + 4/4 | `hosted-accept-browser.txt`, `hosted-product-check.txt`, `hosted-health.txt`, `hosted-extra.txt`, `lighthouse/hosted-summary.json` | TBT slightly above 200 ms target on `/` and `/app` hosted medians |
| Clean-room acceptance | **PASS** — fresh clone of `056daaf`, fresh installs, 10/10 stages, health 23/23 + 4/4, contract/lockfile baseline unchanged, docs links resolve | `evidence/final-sprint/clean-room-final/` (§9) | Hosted preview was accepted on `299bc72`; later commits are docs/records only |
| Financial calculations | **PASS** — demo matches reference model on 10 input sets, shortfall/ready/settled path, bounds/validation; 92.59% recomputed; fixture and receipt counts verified | `redesign-check.txt`, `test-reference.txt` | Synthetic fixture only; not savings/TVL/guarantee |
| Contracts / deployments / evidence | **UNCHANGED** — git-identical to `9bdcdb3`; baseline hashes confirmed in clean room | `00-baseline.json` | Prototype unaudited; testnet only |
| Read-only chain reads (fresh) | **PASS** — `/app` Read round (official and Tidepool) returned settled rounds with approvals/version/deadline; `/evidence` fresh read labeled with UTC time; hosted health RPC probe | `hosted-accept-browser.txt`, `redesign-check.txt` | Public RPC dependency |
| Wallet write path | **PARTIAL** — all 17 (+2 Tidepool) operations traced, guards unchanged, UI entry points tested; **no funded transaction executed** | §5 matrix in `FINAL-SPRINT-ACCEPTANCE.md` | Requires owner authorization for a funded testnet round before claiming full re-verification |
| Visual acceptance | **PASS** — screenshots at 320/360/390/768/1024/1440/1920 for six pages; no overflow at any width; visual review of key views incl. hero feedback fix | `evidence/final-sprint/screenshots/` | Subjective design acceptance remains human judgement |
| Accessibility | **PASS (automated)** — Lighthouse 100, contrast pass, keyboard/skip/focus, reduced motion, labels, status announcements | `redesign-check.txt`, Lighthouse JSON | Manual screen-reader and zoom testing NOT RUN (no screen reader in environment) |
| Integration honesty | **PASS** — Privacy Pools Sepolia-only/separate (live pool read succeeded); NEAR dry quotes only; Tidepool experimental; AnomaPay blocked | `FINAL-SPRINT-CLAIM-EVIDENCE-MATRIX.md` | NEAR/Privacy Pools tracks remain not completed |
| Monitoring | **PARTIAL/BLOCKED** — probe verified locally and against hosted preview, failure exit code verified; scheduled GitHub workflow not activated (missing `workflow` scope); owner notification NOT VERIFIED | `hosted-health.txt`, `health-check-failure-simulation.txt`, §6 of `FINAL-SPRINT-OPERATIONS.md` | Owner action required |
| Documentation consistency | **PASS** — README, FINAL-SPRINT-*, REDESIGN-* and historical records cross-checked in clean room | §9 | — |

## 5. Financial integrity

- `contracts/`, `deployments/`, `test/`, `reference/`, historical `evidence/` and `package-lock.json` are identical to base `9bdcdb3`; `evidence/final-sprint/00-baseline.json` records their hashes.
- GuardedClearing `0xf6DE803c23E7fFc563dcA42Bf389CF573a6758CD`, cUSDCMock `0xbD875FBC6048461f703691793049Da082CeF9e78` (chain 97, deployment block 149,265,751), and historical Tidepool wrapper/vault addresses are unchanged and freshly readable on-chain.
- Fixture arithmetic re-derived: gross 270, net 20, reduction 100 × (270 − 20) / 270 = 92.59%; 12 + 8 = 20 reserved; final balances 0 / 10 / 10. Receipt count: 32 + 31 = 63. The site states denominator, units, synthetic-fixture scope and exclusions beside the figure and does not present it as savings, debt forgiveness, lower fees, TVL or a universal guarantee.
- No historical evidence file was modified; new evidence was only added under `evidence/final-sprint/`.

## 6. Operational sustainability

- Static, zero-cost, no database, no backend, no scheduled Vercel jobs, no analytics, no paid dependency. Expected ongoing cost: **$0** on current free tiers.
- Dependency inventory, free-tier/inactivity risks, failure behaviour, recovery and fallback: `FINAL-SPRINT-OPERATIONS.md` §1.
- Graceful degradation verified with every external host blocked: homepage/protocol/docs/about fully usable with zero external requests; evidence readable; live checks fail clearly without substituting simulated results.
- Health probe verified on hosted preview (23/23 core, 4/4 optional) and failure exit code verified. **Scheduled monitoring and owner notification remain pending the owner's GitHub `workflow`-scope refresh and workflow activation.** Manual monitoring is available immediately via `node scripts/health-check.mjs https://clearzero-final-rc.vercel.app`.
- Recovery/rollback runbook: `FINAL-SPRINT-OPERATIONS.md` §4. Frozen production deployment is the rollback baseline; no contract or data migration is involved.

## 7. Release decisions

| Decision | Classification | Rationale / conditions |
|---|---|---|
| **A. Product website readiness** | **GO** | Public site is coherent, distinctive, accessible (100), fast (95 hosted homepage / 99 evidence), evidence-linked and honest about limits; hero comprehension gap fixed; hosted preview verified. |
| **B. Hosted preview readiness** | **GO** | Exact deployed commit `299bc723` passed hosted acceptance: 53/53 manifest hashes, 18/18 browser checks, 3× product-check, headers/redirects/404/deep-links, health 23/23 + 4/4, Lighthouse. |
| **C. Financial execution readiness** | **CONDITIONAL GO** | Contracts, historical 63-receipt evidence, arithmetic, guards, read paths and preparation/decryption plumbing are verified/unmodified. The redesigned workspace write path is implemented and structurally verified but **not freshly executed with a funded wallet**. Acceptable for presentation and read-only exploration; a funded testnet round (or explicit owner acceptance of existing evidence) is required before describing the workspace write path as fully re-verified. Not production-ready financial infrastructure: unaudited, testnet, synthetic assets. |
| **D. Operational sustainability** | **CONDITIONAL GO** | Product and probe are sustainable at zero expected cost with verified graceful degradation and a rollback runbook. Conditions: activate the scheduled workflow after `gh auth refresh -s workflow`; configure `CLEARZERO_URL` for the promoted URL and optionally `HEALTH_WEBHOOK_URL`; run it once and confirm failure notification delivery. Until then scheduled monitoring is not operational. |
| **E. Production promotion** | **CONDITIONAL GO — not executed** | No blocker in the website or hosted preview. Promotion is intentionally withheld pending owner decisions/actions: (1) funded write-path verification or explicit acceptance of its absence; (2) workflow activation + notification test; (3) explicit owner approval for the URL strategy below. Per the sprint boundary no production promotion was performed. |

## 8. URL strategy recommendation (owner decision, not executed)

| Option | Preserves existing submission links | Risk / trade-off |
|---|---|---|
| **A. Promote the redesign to the existing alias `clearzero-bsc-4e80713f.vercel.app`** | Yes — the URL most existing links/submission drafts point to would show the new product | Overwrites the frozen production baseline at that alias (rollback remains via Vercel instant rollback; the frozen deployment stays retrievable). The alias name still contains an old commit hash, which is cosmetic. |
| **B. Keep the frozen production untouched and publish the redesign at a separate stable URL (`clearzero-final-rc.vercel.app`)** | No — anyone following old links still sees the old console | Zero risk to existing evidence/links; requires updating submission/draft links to the new URL for the new experience to be seen. |
| **C. Two-step: retain frozen production now; on approval promote the redesign to the existing alias and keep the frozen deployment available by its immutable deployment URL for historical reference** | Yes, after promotion | Recommended. Preserves every existing link while making the accepted product the one visitors see; the frozen baseline stays reachable as an immutable deployment for evidence and rollback. Requires the owner's explicit promotion approval and an archived pointer to the frozen deployment URL. |

**Recommendation: Option C.** Until approval, the preview URL `https://clearzero-final-rc.vercel.app` is the address to share for showing the redesign; the existing production URL remains the frozen baseline.

## 9. Clean-room record and final commits

- Commit chain: `299bc723` (code deployed and hash-verified at the hosted preview) → `056daaf6b13e455fc8766027c90754ed22104ef3` (final-sprint documents, hosted acceptance records and evidence; **clean-room tested commit**) → final record commit (the commit containing this paragraph; documentation only). Only documentation and `evidence/final-sprint/` files changed after `299bc723`, so the hosted preview's manifest remains valid for the deployed code commit.
- **Clean-room run (fresh clone from `https://github.com/nooboway/clearzero.git`, branch `redesign/product-experience`, checked out `056daaf`; Node v24.15.0, npm 11.12.1, win32 x64):**

| Step | Result |
|---|---|
| `npm ci`, `npm ci --prefix treasury --ignore-scripts` | exit 0, exit 0 |
| `node scripts/verify-suite.mjs --out=evidence/final-sprint/clean-room-final` | **10/10 stages passed**, `failedStep: null` (compile; 16 contract tests; 25 reference checks; build 52 artifacts; release integrity 53 artifacts; product-check ×3; product-boundaries ×3; redesign 9 groups; accept-browser 18; degradation ×2) |
| `node scripts/health-check.mjs http://localhost:4174` (clean-clone build served locally) | exit 0 · core 23/23 · optional 4/4 |
| Baseline recomputation vs `evidence/final-sprint/00-baseline.json` | contracts unchanged from `9bdcdb3`: **true** · lockfiles unchanged: **true** |
| git compare `9bdcdb3..HEAD` for `contracts/ deployments/ test/ reference/` and historical `evidence/` | empty diffs |
| Docs consistency | all 13 README local links resolve; 11 FINAL-SPRINT/REDESIGN documents present |
| Logs | `evidence/final-sprint/clean-room-final/` (`suite-summary.json`, ten stage logs, `health-local.txt`, `baseline-recompute.txt`, `clean-room-meta.json`) |

No check was left unclassified: the only items not executed in the clean room were the hosted-preview run (already executed against the identical deployed code commit `299bc723`, hashes unchanged) and the funded wallet write path (NOT RUN; see §7 decision C).

## 10. Owner actions (only what genuinely needs the owner)

1. **GitHub `workflow` scope / monitoring activation:** `gh auth refresh -h github.com -s workflow`; copy `ops/health-check.workflow.yml` to `.github/workflows/health-check.yml`; commit and push; set repository variable `CLEARZERO_URL=https://<promoted-url>` (or leave default for the frozen production URL) and optional secret `HEALTH_WEBHOOK_URL`; run the workflow manually once and confirm the run result (and failure notification, if a webhook is configured).
2. **Funded regression authorization (optional but recommended before promotion):** authorize the disposable BSC-testnet trial/round described in `FINAL-SPRINT-ACCEPTANCE.md` §5 (~0.0008 tBNB for two ephemeral wallets, synthetic cUSDCMock, existing contracts, no real funds), or explicitly accept that the write path rests on unchanged code, structural verification and historical receipts.
3. **Production promotion decision:** approve Option C (or A/B) and, if promoting, provide the explicit production approval; no production alias was reassigned in this sprint.
4. **Optional manual accessibility pass:** a short screen-reader walkthrough (VoiceOver/NVDA) before institutional launch; not automatable in this environment.
5. **No action needed** for Vercel authentication (already available), evidence, contracts, or the preview.

## 11. Final recommendation

**ClearZero is ready for production presentation as a public product website and read-only product experience, subject to the three owner actions above.** The website, evidence experience and hosted preview are accepted. The redesigned workspace is accepted for presentation and read-only use, with the funded write path marked partially verified. Production promotion of the workspace as production-ready financial infrastructure is **not** recommended until the funded regression is performed (or explicitly waived) and the project completes an independent security audit; ClearZero remains a testnet prototype on synthetic assets.
