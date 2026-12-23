# Baseline discovery, current-frontend assessment and feature-preservation matrix

## 1. Repository and branch resolution (2026-12-23)

| Item | Finding |
|---|---|
| Public repository | `https://github.com/nooboway/clearzero` |
| Canonical evidence clone | `C:\Users\dev\evidence\clearzero` (left on `main`, unmodified) |
| Redesign worktree / branch | `C:\Users\dev\clearzero-redesign` · `redesign/product-experience` created from `origin/release/zama-presentation` |
| Default branch `main` | `b11a7ad` — “Validate authenticated confidential routes and estimate BNB treasury recovery” (2026-12-19 19:47 UTC). Contains the sponsor integrations: Sepolia shielded treasury, Privacy Pools v2 browser-signed flows, NEAR 1Click dry quotes, BNB preflight. |
| Latest functional tip | `origin/release/zama-presentation` at `9bdcdb3f0983db5107af4ab2f34a1c89fea00db3` (2026-12-21 10:03 UTC) — a linear descendant of `main` through `bc65a88` and the FHE delivery remediation, RC2–RC4, product experience and Unvibe milestones. Verified: `git merge-base --is-ancestor main origin/release/zama-presentation` → true. |
| Other branches (all ancestors of the tip) | `phase-one-baseline` 7c50cee; `remediation/antigravity` 360279f; `fix/verified-fhe-delivery` 0ebe026; `fix/dependency-and-performance` 964acfe; `fix/rc3-delivery-reliability` 8f9e546; `fix/rc3-delivery-implementation` ee9f5f4; `fix/rc4-infrastructure-and-integrations` 4cefc5d; `release/final-product-experience` 9b08566; `design/final-unvibe` 3422078. |
| Frozen production baseline (from release records) | Implementation `46acad0` / docs `0ebe026`, site `clearzero-bsc-4e80713f.vercel.app`. Not touched, redeployed or reassigned by this work. |
| **Base selected for the redesign** | `9bdcdb3` (`release/zama-presentation`). Choosing `main` would have dropped the FHE delivery remediation and every subsequent fix; choosing `design/final-unvibe` would have dropped the later presentation commit. |
| Deployment configuration | Static build: `npm run build` → `scripts/build.mjs` emits all files into `public-demo/` with `release.json` (file SHA-256 map, bundle imports, commit). Hosted previously as a Vercel static project. No `vercel.json` existed in the tree; the release candidate adds one (`cleanUrls`, `trailingSlash:false`, basic security headers, `no-store` for `fhe-manifest.json`). |

### Documentation reviewed

`README.md`, `ARCHITECTURE.md`, `FINANCIAL-MODEL.md`, `PRIVACY-MODEL.md`, `RELEASE-MANIFEST.md`, `UNVIBE-AUDIT.md`, `FINAL-DESIGN-ACCEPTANCE.md`, `VERIFICATION.md`, `SPONSORS.md`, `PHASE-II.md`–`PHASE-IV-B.md`, `REMEDIATION-STATUS.md`, `FHE-DELIVERY-ARCHITECTURE.md`, `docs/*.md`, `deployments/*.json`, the receipt and round files under `evidence/`, and the playbook checkpoints `hackathon-playbook/projects/clearzero/2026-12-23.md` and `2026-12-23-2.md`.

Playbook lessons applied: do not claim NEAR or Privacy Pools track completion that the evidence does not support; label Zama/BSC testnet scope precisely; keep local review artifacts durable; document rollback, provider limits and a zero-cost dependency probe (see `scripts/health-check.mjs` and the workflow template `ops/health-check.workflow.yml`, activation steps in `FINAL-SPRINT-OPERATIONS.md`); do not start funded transactions without authorization.

## 2. Current frontend assessment (baseline `9bdcdb3`)

The baseline frontend was a single public page with three hash views and two auxiliary pages, built from `frontend/` by esbuild:

- `index.html` (10.8 KB) — one page containing `#demo`, `#case` and `#live`. Inline 7.7 KB CSS (`theme.css`), local Newsreader/Public Sans fonts. `product.js` (9 KB) implemented the wallet-free three-party demo and the recorded-receipt cards; `app.js` (23 KB) implemented the live console, archive, Tidepool mode, FHE preparation, all wallet operations and the disposable trial.
- `treasury.html` + `shield.js` (Privacy Pools on Sepolia) and `funding.html` + `funding.js` (NEAR dry quotes) reused the same stylesheet through `/ledger.css`.
- **Strengths to preserve:** accurate wallet-free netting demo backed by `reference/model.mjs`; strong shortfall story; genuine receipts; honest disclaimers; local fonts; good colour contrast; lazy FHE loading; guarded deployment binding; strict transaction wording (“Receipt 1”).
- **Product communication weaknesses:**
  1. The root route was the operational console. A first-time visitor met a headline, a demo and a wallet panel, not a product story.
  2. No explanation of the financial problem, mechanism, confidentiality model, treasury resilience, technology roles or verification path as narrative sections.
  3. The live workspace exposed development phases (“Phase II / official cUSDCMock”, “Phase III / Base Sepolia”, “Phase IV-B”, “Phase I”), internal role names and a raw operation `<select>` instead of financial intentions.
  4. Evidence was a single card inside the console view with dense unlabelled hashes; there was no claim→check→link structure.
  5. Navigation mixed a demo anchor, a records anchor and a live anchor; there were no `/protocol`, `/evidence`, `/docs` or `/about` pages.
  6. The homepage bundle graph included `viem`/wallet modules and the lazy FHE SDK chunk graph (baseline `app.js` + shared chunks ≈ 376 KB JS on the root route), although the demo itself needs none of it.
  7. Some copy overstated the contract roles (the operation group “Owner” included `open`, which any named member may call) and the check description was terse.
- **Auxiliary pages:** functional and separate; their provider limitations were accurate. Kept, restyled through the shared stylesheet, and re-linked from the workspace and footer.

### Baseline test and capture record

Run before any source change on the fresh worktree (`npm ci`, `npm ci --prefix treasury --ignore-scripts` installed successfully):

| Check | Result |
|---|---|
| `npm run compile` | Compiled 6 Solidity files (solc 0.8.27, cancun) |
| `npm test` | **16 passing** |
| `npm run test:reference` | **25 passing**, 0 failing |
| `npm run build` | 50 artifacts |
| `node scripts/product-check.mjs` | PASS 1440, 390, 320 |
| `node scripts/product-boundaries.mjs` | PASS 320, 390, 1440 |
| Baseline captures | `evidence/redesign/baseline/home-1440.png`, `home-390.png`, `case-1440.png`, `case-390.png`, `live-1440.png`, `live-390.png` |

## 3. Discrepancies found and resolved

| Discrepancy | Resolution |
|---|---|
| The playbook calls `9bdcdb3` the latest tip while `main` is `b11a7ad`; the default branch is not the latest functional implementation. | Inspected the commit graph; based the redesign on `9bdcdb3`, which contains `main` plus the FHE delivery remediation and all later fixes. |
| Baseline README and docs linked a mix of hosted URLs and branches. | RC README describes the current routes and the redesign branch; links to historical documents stay on `release/zama-presentation`; production URLs are untouched. |
| The workspace copy said the round “owner” opens a round, and implied the owner runs every aggregation step; the contract allows any member to call `open` and any address to relay `aggregate`, `net`, `finish`, `cancel`, while `check` is owner-only. | Corrected the user-facing copy in `app.html`, `workspace.js` help text and `/protocol` against `contracts/GuardedClearing.sol`. Contract code unchanged. |
| Design documentation quotes 92.59% and 63 receipts; are they consistent? | Re-verified from `evidence/fhe-delivery/receipts.json` (32 records), `evidence/engineering-optimization/rc2/receipts.json` (31 records) and the fixture 100/90/80: gross 270, net 20, reduction 92.59%. |
| Baseline tests assumed `/` was simultaneously the demo, the receipt list and the live console. | Updated `product-check.mjs`, `product-boundaries.mjs` and `accept-browser.mjs` to the separated routes while retaining every original assertion; added `redesign-check.mjs` (see `REDESIGN-ACCEPTANCE.md`). |
| No `vercel.json` in the repository. | Added for the RC so `/app`, `/protocol`, `/evidence`, `/docs`, `/about` resolve without extension. |

## 4. Feature-preservation matrix

| Capability | Baseline source | Preserved in redesign | Verification |
|---|---|---|---|
| Independent BigInt netting model (`clear`, `guarded`) | `reference/model.mjs`, tests | Unchanged; homepage demo imports it directly | 25 reference tests; demo compared against model for 10 input sets in `redesign-check.mjs` |
| Wallet-free three-party demo, gross/net diagram, editing, validation 0–4,294 | `product.js` | `home.js` + `#demo` on `/` with same element IDs; presets added | `product-check.mjs`, `product-boundaries.mjs`, `redesign-check.mjs` |
| Funding check: 12 reserved → short 8 → add → ready → settled 0/10/10 | `product.js` | Same logic and labels on `/` | Same tests |
| Recorded rounds: 32 staging + 31 RC2 receipts (63 explorer links), round IDs, live chain status check | `product.js` `evidence()` | `evidence.js` on `/evidence`; key shortfall receipts shown directly | `#records details a` count = 63; live check returns “Live RPC / block … / Settled” |
| Legacy five-round archive (read-only) | `app.js` at `#case` | `evidence.js` archive on `/evidence`, labelled deprecated | `redesign-check.mjs` opens archive and selects “Five parties” |
| FHE lazy preparation: manifest digest verification, key/CRS cache, retry/resume, cancel and reload | `app.js`, `parameters.mjs`, `crypto.js` | `workspace.js`; nothing downloaded on `/` or on `/app` load | `product-check.mjs` forced-failure/retry; `product-boundaries.mjs` lazy preparation, cancel/reload |
| 17 wallet operations (open, propose, inspect, approve, freeze, aggregate, net, balance, operator, deposit, withdraw, reserve, check, finish, reconcile, cancel, routes) | `app.js` #action select | Same operation names, roles, help, guards and calls in `/app` action panel, selected from financial areas | Operation list asserted; area buttons select ops; unit/contract tests; funded writes NOT re-executed |
| Guarded deployment allowlist, wrong-network switch, chain-97 recheck | `guard.mjs`, `app.js` | Unchanged module; `workspace.js` uses it before every write | `product-boundaries.mjs`; code diff |
| Deadline gate and invoice-commitment review | `guard.mjs` | Unchanged | `product-boundaries.mjs`; code diff |
| Disposable two-party trial | `trial.js`, `app.js` | Same `trial.js`, panel in `/app` Evidence area | Code diff; not re-executed (would write to testnet) |
| Historical Tidepool workspace (`?asset=tidepool`) | `app.js`, `index.html` | `/app?asset=tidepool`; Tidepool actions appear; default round from `short.json` | `redesign-check.mjs`, `accept-browser.mjs`, `product-check.mjs` |
| Privacy Pools shielded treasury page | `treasury.html`, `shield.js`, `treasury/*` | Unchanged logic; `/treasury.html`, linked from Funding routes and footer | `accept-browser.mjs` reads live pool status at 1440 and 390 |
| NEAR dry-quote funding preview | `funding.html`, `funding.js` | Unchanged logic; `/funding.html` | `accept-browser.mjs` quote comparison at 1440 and 390 |
| Confidentiality boundaries (own-decryption only, no new client-side exposure) | `app.js`, `PRIVACY-MODEL.md` | Workspace renders only public round fields; decrypted values go to the status output only | Code review; no new storage/logging |
| Contracts, addresses, deployments, evidence, tests | repository | Untouched | `git diff 9bdcdb3 -- contracts deployments evidence/*.json test reference` shows only new files under `evidence/redesign/` |
| Historical acceptance documents | root markdown | Untouched (README and ARCHITECTURE extended/corrected; new REDESIGN-* files added) | `git status` |
| External capabilities | Zama relayer/S3/KMS, PublicNode RPC, Tidepool API, Privacy Pools endpoints | Same endpoints, no new paid services or dependencies | `package.json` dependencies unchanged; `package-lock.json` unchanged |
