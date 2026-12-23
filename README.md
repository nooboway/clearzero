# ClearZero — Settle the difference, not the debt.

ClearZero is confidential multilateral clearing infrastructure. Institutions that owe one another in a network approve encrypted obligations, net them with Zama fully homomorphic encryption on BNB Smart Chain testnet, and fund only their residual position instead of every gross invoice.

**Prototype disclosure.** ClearZero is an unaudited testnet research prototype on BNB Smart Chain testnet 97. Use synthetic test assets and disposable wallets only. It is not approved for real funds, is not deployed on mainnet, and does not claim to be an anonymity system. Invoice amounts, net positions and vault balances are encrypted; participants, obligation direction, approvals, timing, funding and the feasibility result are public.

## Product routes

| Route | Purpose |
|---|---|
| `/` | Product homepage: the liquidity problem, wallet-free interactive clearing demonstration, verified evidence band, mechanism, confidentiality comparison, treasury resilience, integrations, verification path. |
| `/app` | Clearing workspace: active round, clearing rounds, obligations, treasury, settlement, reconciliation, funding routes, evidence and the wallet/transaction panel. Reading and exploring need no wallet. |
| `/protocol` | Financial mechanism: netting formulas, workflow and guards, settlement invariants, privacy model, contract limits. |
| `/evidence` | Claim-organized evidence: verified contract, two signed rounds with all 63 receipts, shortfall recovery transactions, test baseline, legacy archive. |
| `/docs` | Documentation: using the workspace, reproducing locally, contract interface, architecture. |
| `/about` | Scope, integration status, limitations, operational sustainability and credits. |
| `/treasury.html` | Separate Privacy Pools v2 shielded-treasury research on Ethereum Sepolia (test ETH only). |
| `/funding.html` | Separate NEAR 1Click dry-quote treasury-funding preview (read-only). |

Legacy anchors are preserved: `/#case` opens `/evidence`, `/#live` opens `/app`, and `/?asset=tidepool` selects the historical Tidepool workspace on `/app`. The root route is no longer the operational console.

## Verified scenario

A owed B 100, B owed C 90 and C owed A 80 (synthetic fixture, cUSDCMock). Gross prefunding would be **270**; after multilateral netting A pays **20** and B and C each receive **10**. A first reserved 12: feasibility returned false, settlement was withheld and all invoices remained outstanding. A reserved 8 more in the same round, a fresh signed result passed, and settlement completed with authorized final balances 0 / 10 / 10.

The **92.59%** figure is 1 − 20/270 for this disclosed fixture. It is not TVL, revenue, a fee reduction or a guaranteed saving. Two browser-signed rounds (32 staging + 31 RC2 receipts) executed on chain 97 against the verified [GuardedClearing](deployments/phase2.json) deployment.

## Reproduce

Use Node 24.15+, npm 11, Git and Chrome. From a fresh checkout:

```sh
npm ci
npm ci --prefix treasury --ignore-scripts
npm run compile
npm test
npm run test:reference
npm run build
node scripts/product-check.mjs
node scripts/product-boundaries.mjs
node scripts/redesign-check.mjs
```

The build emits the static site into `public-demo/` with a `release.json` manifest of every file hash. `scripts/accept-browser.mjs` runs the wider browser sweep (including the treasury and funding research pages) against a local route harness or a hosted URL. Optional read-only treasury/sponsor checks are described in [REDESIGN-RELEASE-CANDIDATE.md](REDESIGN-RELEASE-CANDIDATE.md).

## Redesign release candidate

The product experience, brand identity and frontend reconstruction are documented in:

- [REDESIGN-REFERENCE-ASSESSMENT.md](REDESIGN-REFERENCE-ASSESSMENT.md) — reference sites inspected in a real browser and the transferable principles.
- [REDESIGN-BASELINE.md](REDESIGN-BASELINE.md) — repository discovery, branch/commit resolution, current-frontend assessment and feature-preservation matrix.
- [REDESIGN-POSITIONING.md](REDESIGN-POSITIONING.md) — positioning and messaging alternatives, selection rationale and information architecture.
- [REDESIGN-CREATIVE-DIRECTIONS.md](REDESIGN-CREATIVE-DIRECTIONS.md) — three creative directions, evaluation and the selected design-system specification.
- [REDESIGN-ACCEPTANCE.md](REDESIGN-ACCEPTANCE.md) — accessibility and performance measurements, regression results, functional acceptance and before/after comparison.
- [REDESIGN-RELEASE-CANDIDATE.md](REDESIGN-RELEASE-CANDIDATE.md) — branch and commit, deployment and rollback instructions, operational checks and residual risks.

Screenshots are in `evidence/redesign/`. Historical release documents from earlier milestones remain unchanged for traceability.

## Layout

- `contracts/` — GuardedClearing plus historical Phase I contracts and fixtures. Unchanged by the redesign.
- `test/`, `reference/` — Hardhat integration tests and the independent BigInt oracle/reference tests.
- `frontend/` — Source for the public site and workspace: `index.html`, `app.html`, `protocol.html`, `evidence.html`, `docs.html`, `about.html`, `site.css`, `home.js`, `workspace.js`, `evidence.js`, plus unchanged `guard.mjs`, `parameters.mjs`, `crypto.js`, `trial.js`, `treasury.html`, `funding.html` and local fonts.
- `scripts/` — Testnet clients, replay, reporting and the browser acceptance checks. `scripts/build.mjs` emits `public-demo/`.
- `evidence/`, `deployments/` — Recorded testnet runs, receipts and deployment records; `evidence/redesign/` holds the redesign captures and measurements.
- `treasury/` — Privacy Pools, NEAR quote and chain-56 research tooling (unchanged).

Use only synthetic amounts and disposable BSC testnet accounts. No security audit.
