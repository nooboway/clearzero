# ClearZero — Settle the difference, not the debt.

ClearZero is confidential multilateral clearing infrastructure. Businesses that owe one another in a network approve encrypted obligations, net them with Zama fully homomorphic encryption on BNB Smart Chain testnet, and fund only their residual position instead of every gross invoice.

**Prototype disclosure.** ClearZero is an unaudited testnet research prototype on BNB Smart Chain testnet 97. Use synthetic test assets and disposable wallets only. It is not approved for real funds, is not deployed on mainnet, and does not claim to be an anonymity system. The commercial networks in the demonstration are fictional simulations and are far larger than the live contract's limits (2–5 members, 20 obligations per round). In live clearing, invoice amounts, net positions and vault balances are encrypted; participants, obligation direction, approvals, timing, funding and the feasibility result are public.

[v1.0.0 archive](https://github.com/nooboway/clearzero/releases/tag/v1.0.0) � [Public research demo](https://clearzero-network-rc.vercel.app/) � [Release verification and recovery](docs/release-eb8486c.md) � [Original hackathon console](https://clearzero-bsc-4e80713f.vercel.app/)

## Try the guided demo

Choose **Watch a 45-second demo** on the homepage or open `/app?guide=1`. The walkthrough follows one distributor through five steps. It uses a separate copy of the fictional network and never asks for a wallet. Open `/app` to explore on your own. The live testnet workspace is at `/live`.

## The product in one workflow

A business in a clearing network does not settle every invoice in isolation. It checks which obligations are eligible for the clearing window, offsets what it owes against what it is owed, funds its net payable into the clearing treasury, settles, and reconciles what was discharged and what remains outstanding.

In the ten-company simulated network: Corvus Distribution owes five suppliers **$200,000.00** and is owed **$145,000.00** by three customers, so its net position is to pay **$55,000.00**. Across the whole network, 39 invoices totalling **$825,000.00** become **$432,000.00** of required liquidity — **47.64%** less for that network. Open `/app` to select any company, change the scenario, edit an invoice, resolve a funding shortfall, settle and reconcile.

## Routes

| Route | Purpose |
|---|---|
| `/` | Product homepage: the commercial network built from the shared simulation dataset, the liquidity problem, the six-step workflow, confidentiality, recorded testnet evidence, integrations and verification path. |
| `/app` | **Interactive clearing demonstration (simulation).** Network-first workspace for a fictional commercial ecosystem: company perspectives, obligations ledger, eligibility, net positions, treasury funding, settlement, reconciliation, counterparties, confidentiality lens and evidence. No wallet, no blockchain, no FHE code, no external requests. Scenarios: regional network (10 companies, 39 obligations), complex network (27, 167), treasury shortfall (12, 52), partial eligibility (10, 47), custom (reshape or generate from a seed), stress (100, 1,022). |
| `/live` | **Live testnet clearing.** The BSC testnet 97 workspace: read a round (no wallet), prepare encryption on request, sign the 17 default-mode wallet operations, read historical evidence. `?asset=tidepool` selects the historical Tidepool mode. |
| `/protocol` | Financial mechanism: netting formulas, workflow and guards, settlement invariants, privacy model, contract limits. |
| `/evidence` | Claim-organized evidence: verified contract, two signed rounds with all 63 receipts, shortfall recovery transactions, test baseline, legacy archive. |
| `/docs` | Using the demonstration and live workspace, reproducing locally, contract interface. |
| `/about` | Scope, integration status, limitations, operational sustainability, credits. |
| `/treasury.html`, `/funding.html` | Separate research tools: Privacy Pools v2 shielded treasury on Sepolia; NEAR 1Click dry-quote funding preview. |

Legacy anchors: `/#case` → `/evidence`, `/#live` → `/live`, `/live?asset=tidepool` keeps the historical Tidepool workspace.

## Verified scenario (recorded testnet execution, not simulation)

A owed B 100, B owed C 90 and C owed A 80 (synthetic fixture, cUSDCMock). Gross prefunding would be **270**; after multilateral netting A pays **20** and B and C each receive **10**. A first reserved 12: feasibility returned false, settlement was withheld and all invoices remained outstanding. A reserved 8 more in the same round, a fresh signed result passed, and settlement completed with authorised final balances 0 / 10 / 10. Two browser-signed rounds (32 staging + 31 RC2 receipts) executed on chain 97 against the verified [GuardedClearing](deployments/phase2.json) deployment. The **92.59%** figure is 1 − 20/270 for this disclosed fixture — not TVL, revenue, a fee reduction or a guaranteed saving.

## Reproduce

Use Node 24.15+, npm 11, Git and Chrome. From a fresh checkout:

```sh
npm ci
npm ci --prefix treasury --ignore-scripts
npm run compile
npm run verify:suite        # 11 stages, sequential: compile, contract tests, reference tests, build, integrity, product checks, app lifecycle, browser, degradation
```

Individual commands:

```sh
npm test                                           # contract tests — run alone, not concurrently with browser suites (FHEVM mock timing)
npm run test:reference                             # 25 reference checks + 13 simulation model checks (independent oracle)
npm run sim:datasets                               # regenerate deterministic simulation datasets + evidence summary/hashes
npm run build                                      # emits public-demo/ with release.json (file hashes, bundle imports, commit)
node scripts/product-check.mjs
node scripts/product-boundaries.mjs
node scripts/redesign-check.mjs
node scripts/product-app-check.mjs                 # full demonstration lifecycle in a real browser across all scenarios
node scripts/accept-browser.mjs                    # or with a hosted URL for manifest hash matching
node scripts/degradation-check.mjs
node scripts/health-check.mjs <url>                # zero-cost read-only availability, manifest-hash and dependency probe
```

`scripts/verify-suite.mjs` runs stages strictly one at a time. The FHEVM Hardhat mock dates decryption permits at wall-clock − 3 s and checks them against the latest mock block, so concurrent CPU-heavy browser runs can produce spurious `CleartextErrorStartTimestampInFuture` failures; the contract suite passes consistently when run alone.

**Performance structure:** `/` and `/app` load no wallet, viem, ABI or FHE code (`home.js` ~26 KB, `app.js` ~103 KB including the model and default dataset; larger scenarios are lazy chunks). `/live` loads viem + ABI and the FHE SDK only on demand (`/evidence` loads its verifier only when the visitor asks for a fresh chain check). `/app` makes zero external requests.

## Product-sprint records

- [PRODUCT-MODEL.md](PRODUCT-MODEL.md) — financial product model, data model, eligibility rule, calculations, lifecycle, datasets with calculated results, IA, simulation/live boundaries.
- [PRODUCT-RESEARCH.md](PRODUCT-RESEARCH.md) — first-time walkthrough of the previous release, comparable financial products with sources, and the Unvibe audit record.
- [PRODUCT-SCALABILITY.md](PRODUCT-SCALABILITY.md) — verified live limits (2–5 members, 20 obligations), measured costs, partitioning experiment, architectural directions, recommended two-tier batched direction and effort.
- [PRODUCT-ACCEPTANCE.md](PRODUCT-ACCEPTANCE.md) — test and clean-room results, financial correctness, first-time comprehension findings, live-functionality preservation, performance/accessibility, hosted acceptance.
- [PRODUCT-RELEASE-DECISION.md](PRODUCT-RELEASE-DECISION.md) — release identity, open issues and the five separate decisions.
- [VISUAL-REVIEW.md](VISUAL-REVIEW.md) - final visual direction sprint: visual research, three rendered directions, selected clearing-atlas direction, before/after sheets, recordings, privacy corrections and acceptance answers. Evidence in `evidence/visual-sprint/`.
- `evidence/product-sprint/` — datasets (+ hashes), test logs, screenshots (app states and widths 320–1920), Lighthouse JSON, scalability comparison, hosted acceptance.
- Earlier phases: [FINAL-SPRINT-ACCEPTANCE.md](FINAL-SPRINT-ACCEPTANCE.md), [FINAL-SPRINT-PERFORMANCE.md](FINAL-SPRINT-PERFORMANCE.md), [FINAL-SPRINT-CLAIM-EVIDENCE-MATRIX.md](FINAL-SPRINT-CLAIM-EVIDENCE-MATRIX.md), [FINAL-SPRINT-OPERATIONS.md](FINAL-SPRINT-OPERATIONS.md), [FINAL-SPRINT-RELEASE-DECISION.md](FINAL-SPRINT-RELEASE-DECISION.md); redesign records [REDESIGN-ACCEPTANCE.md](REDESIGN-ACCEPTANCE.md), [REDESIGN-BASELINE.md](REDESIGN-BASELINE.md), [REDESIGN-POSITIONING.md](REDESIGN-POSITIONING.md), [REDESIGN-CREATIVE-DIRECTIONS.md](REDESIGN-CREATIVE-DIRECTIONS.md), [REDESIGN-REFERENCE-ASSESSMENT.md](REDESIGN-REFERENCE-ASSESSMENT.md), [REDESIGN-RELEASE-CANDIDATE.md](REDESIGN-RELEASE-CANDIDATE.md).

## Layout

- `contracts/` — GuardedClearing plus historical Phase I contracts and fixtures. Unchanged.
- `test/`, `reference/` — Hardhat integration tests; independent BigInt oracle, delivery/replay checks and the simulation model oracle/tests (`reference/sim-oracle.mjs`, `reference/sim-model.test.mjs`).
- `frontend/` — Public site: `index.html`, `app.html` (demonstration), `live.html` (live workspace), `protocol.html`, `evidence.html`, `docs.html`, `about.html`, `site.css`, `app.css`, `home.js`, `evidence.js`, `workspace.js`, `chain.js`, `guard.mjs`, `parameters.mjs`, `crypto.js`, `trial.js`, `treasury.html`, `funding.html` and local fonts. `frontend/sim/` holds the pure simulation model (`model.mjs`), network layout/renderer (`network.mjs`), controller (`app.js`) and deterministic datasets (`data/`).
- `scripts/` — Testnet clients, replay, build (`scripts/build.mjs` → `public-demo/`), dataset generation, scalability experiment, acceptance checks and the health probe.
- `evidence/`, `deployments/` — Recorded testnet runs, receipts and deployment records; `evidence/product-sprint/` holds this sprint's evidence.
- `treasury/` — Privacy Pools, NEAR quote and chain-56 research tooling (unchanged).

Use only synthetic amounts and disposable BSC testnet accounts. No security audit.

## Historical references

[Original Hardhat template](docs/history/hardhat-template.md) · [December 20 engineering review](docs/history/engineering-2026-12-20.md) · [Testnet asset snapshot](docs/history/testnet-assets.txt)
