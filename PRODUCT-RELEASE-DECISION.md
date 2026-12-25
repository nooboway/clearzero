# Commercial clearing sprint — release decision

Recorded 2026-12-24. This package covers the published branch, the isolated hosted preview and the acceptance record. It does **not** promote anything to production.

## 1. Executive summary

The previous release candidate was technically credible but failed its first product test: opening `/app` showed a contract console — round identifiers, contract addresses, a wallet button, an FHE preparation panel and 17 protocol verbs — with no company, no obligations, no network and no financial position. The homepage explained netting with a three-company circle, not the many-to-many obligations real businesses have.

This sprint rebuilt the product around a deterministic financial model of a fictional commercial ecosystem and made that model the centre of the interface:

- **`/app` is now a network-first clearing demonstration.** It opens on Corvus Distribution inside a 10-company, 39-obligation network that the visitor can select, edit, offset, fund, settle, reconcile and carry into the next window — with no wallet, no blockchain terminology and no external requests. The fictional network has genuine many-to-many relationships (Corvus is one of ten participants; its counterparties owe and are owed by one another; 39 invoices aggregate into 37 directed relationships).
- **Six deterministic datasets** scale the same model from 10 companies / 39 obligations to 100 companies / 1,022 obligations, including a treasury-shortfall scenario ($33,000 shortfall across two payers), a partial-eligibility scenario (pending, disputed, not-yet-due, ring-fenced) and a custom network that visitors can regenerate and reshape.
- **Every number derives from the underlying obligations** through one shared model (`frontend/sim/model.mjs`) with integer-cent arithmetic, checked invariants and an independent oracle. Nothing is hardcoded for presentation; the homepage, network, ledger, statement, treasury, settlement and reconciliation all read the same dataset.
- **The live testnet workspace is preserved and moved to `/live`**, with the same 17 default-mode (+2 Tidepool) wallet operations, guards, lazy FHE preparation and read-only round reading. It shares no data or code path with the simulation; the two modes are separated by route, bundle and a persistent mode bar.
- **The homepage narrative was rebuilt** in the same editorial warm-paper identity around the commercial situation ($200,000 owed, $145,000 due, $55,000 net; $825,000 gross → $432,000 net) and links directly into the populated demonstration, while keeping the recorded testnet execution (270 → 20, 92.59%, 12 + 8) clearly separate as evidence.

Local acceptance and hosted-preview acceptance both pass; the independent first-time review and the scalability assessment are included below. Production promotion is not performed and remains conditional on the owner.

## 2. Release identity

| Item | Value |
|---|---|
| Branch | `product/commercial-network` |
| Remote branch | https://github.com/nooboway/clearzero/tree/product/commercial-network |
| Base | `70d8f11e54c202e00f2602593187e77bd5703fb0` (`redesign/product-experience`; functional contracts base `9bdcdb3`) |
| Initial preview commit (independent review + hosted Lighthouse build) | `954966ddcfc08aa56a4a4eff5bf622a6a13edac8` — deployed first, reviewed independently, superseded by the review-fix commit in the same isolated project |
| Review-fix commit | `d868508272545d2190f25364d6d2aa316862baec` |
| Typography update (owner request, Brace Markets typefaces) | `77b658be8b7fe17880ec9211e43087db01f9b70c` — Geist / Inter Tight / Archivo self-hosted; build line-ending fix in `e02fbf5` |
| **Implementation commit (final, deployed and hash-verified)** | **`e02fbf5f7ca40616b786f6efd5735ba9cccbb3bb`** |
| Hosted preview URL | **https://clearzero-network-rc.vercel.app** |
| Vercel project / deployment | new isolated project `nooboway/clearzero-network-rc`; final deployment `clearzero-network-9cwrf4kiz-nooboway.vercel.app` (earlier `72s16jb4a` for `d868508`, `dpl_tyJtXjWTnKio7RVCgBY9GRLn9tz5` for `954966d`); Vercel labels the first deployment of a new project "production" within that project only |
| Previous hosted preview (untouched) | `https://clearzero-final-rc.vercel.app` — still serves `299bc72` |
| Existing production (untouched) | `https://clearzero-bsc-4e80713f.vercel.app` — HTTP 200, original page |
| Rollback | Preview is isolated; deleting it or rolling back its alias leaves previous preview and production unaffected. Future promotion rolls back via Vercel instant rollback to the frozen production deployment; no contracts or data involved. |
| Final record commit (HEAD) | The documentation-only commit that appends hosted performance, the independent review and this record (see §9); it changes no application code |

**Clean clone:** `954966d`, `d868508`, `77b658b` and the final code commit `e02fbf5` were each cloned into fresh directories, installed from lockfiles, compiled and built (`public-demo/` with `release.json` commit **`e02fbf5`** and **63 artifacts**, identical to the hosted manifest). GitHub was intermittently resetting connections during the earlier sprint (one direct clone attempt failed, a shallow retry completed with the same SHA); later clean clones were taken from the local repository after `git ls-remote` confirmed the remote branch ref matched. A build reproducibility issue found during the typography redeploy — font licence text hashes depended on checkout line endings — was fixed in `e02fbf5` by normalising `.txt` font files to LF like HTML/CSS.

## 3. Demonstration datasets (calculated, not chosen)

Source: `evidence/product-sprint/datasets/summary.json`; generated by `scripts/sim-datasets.mjs`. Amounts USD. “Eligible gross” is the sum of obligations included in the clearing window; “Total outstanding” includes excluded obligations.

| Dataset | Companies | Obligations | Total outstanding | Eligible | Excluded | Eligible gross | Net liquidity | Reduction | Treasury shortfall | Default company |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| A — Regional healthcare network (`/app` default, homepage) | 10 | 39 | $825,000.00 | 39 | 0 | $825,000.00 | $432,000.00 | 47.64% | $0.00 | Corvus Distribution: payable $200,000.00, receivable $145,000.00, net pays $55,000.00 |
| B — Complex regional network | 27 | 167 | $10,748,500.00 | 102 | 65 | $6,643,500.00 | $3,382,000.00 | 49.09% | $0.00 | org-001 |
| C — Treasury shortfall | 12 | 52 | $2,816,000.00 | 34 | 18 | $1,724,500.00 | $888,500.00 | 48.48% | **$33,000.00** (two payers: $25,000 + $8,000) | org-006 |
| D — Partial eligibility | 10 | 47 | $2,914,500.00 | 29 | 18 | $1,745,500.00 | $831,000.00 | 52.39% | $0.00 | org-010 |
| Custom network (initial; editable and regenerable) | 6 | 16 | $945,500.00 | 13 | 3 | $814,000.00 | $323,000.00 | 60.32% | $0.00 | org-001 |
| Stress network | 100 | 1,022 | $63,164,500.00 | 691 | 331 | $42,650,000.00 | $17,333,500.00 | 59.36% | $0.00 | org-001 |

Scenario D excludes four pending, two disputed, three not-yet-due and two ring-fenced obligations deliberately (plus generated exclusions). Stress is “about 100 companies and 1,000+ obligations”; the extra 22 come from a coverage pass guaranteeing every company has at least one payable and one receivable. **The stress and other large networks are simulation scale, not live contract capacity** (live limits: 2–5 members, 20 obligations per round).

## 4. Financial correctness

- 13 model tests pass against a separately written oracle (`reference/sim-oracle.mjs`), covering every dataset, 250 randomised networks, zero-obligation networks, disconnected components, repeated counterparties, excluded/eligible transitions, shortfall blocking, funding recovery, settlement conservation, double-settlement rejection, settled-item locking, next-window re-eligibility, deterministic regeneration, amount parsing/formatting precision and duplicate/self-obligation rejection. `npm run test:reference` now runs **38 tests (25 existing + 13 new), 0 failing**.
- Lifecycle verified end to end in a real browser for every scenario (`scripts/product-app-check.mjs`): Scenario A 39 obligations settled for $825,000 gross, outstanding $0.00; Scenario C blocked until both shortfalls are funded, then settled; Scenario D leaves 18 excluded/outstanding obligations and makes future-dated approved ones eligible in the next window; Scenario B (27/167) settles; Stress computes $42.65M → $17.33M (59.36%) and renders in ~220 ms; Custom generates 8 companies from seed 123.
- Every mutation recomputes from the dataset; no cached or hardcoded totals; reset restores the pristine deterministic clone.

## 5. Comprehension acceptance

Structured self-review: `PRODUCT-ACCEPTANCE.md` §3 answers all eleven required questions from the rendered interface; every one is answered on the first screen or after one interaction.

**Independent reviewer pass (no implementation context, hosted preview only):** the reviewer correctly identified the product, company position, network totals and completed the full lifecycle and shortfall scenario unaided, and found seven concrete defects (confidentiality table columns, public-lens leak, progress labels, naming ambiguity, window-id inconsistency, unlabelled share bars, buried shortfall controls) — all fixed and covered by new assertions; full report in §9.2 and `evidence/product-sprint/independent-review.md`.

Honest remaining friction from the self-review: mobile network exploration requires scrolling the canvas inside its card (the same facts are in the panel and tables); the homepage is long and the “What am I looking at?” panel is collapsed by default; understanding the step rail as navigation is immediate for some visitors and takes one click for others.

## 6. Live functionality preservation

- `frontend/workspace.js`, `chain.js`, `guard.mjs`, `parameters.mjs`, `crypto.js`, `trial.js`, `contracts/`, `test/`, `reference/` (existing files), `deployments/`, `treasury/` and historical evidence are unchanged from the base. The live page moved to `frontend/live.html`; `/#live` → `/live`; Tidepool mode is `/live?asset=tidepool`.
- All **17 default-mode operations + 2 Tidepool-only operations** remain present; `redesign-check.mjs` verifies the option inventory, area-button wiring, Tidepool mode binding, invalid-round handling, missing-wallet and selected-round states. Hosted acceptance read the official round (`Settled / 3/3 approvals / version 2`) and the Tidepool round (`ctUSDC / 1/1 approvals`) from chain 97 without a wallet.
- Funded wallet write path: **NOT RUN** (no funds spent; unchanged from the previous sprint — implemented/structurally verified, historical 63-receipt evidence remains the executed record).
- Integration boundaries unchanged (Zama core verified testnet; Privacy Pools Sepolia-only separate, live pool read succeeded on the previous preview during final sprint; NEAR dry-quote research; Tidepool historical; AnomaPay blocked).

## 7. Scalability assessment

Full report: `PRODUCT-SCALABILITY.md`. Verified live limits: **2–5 members, 20 obligations per round**, uint32 invoice amounts, uint64 positions, one-day deadline; these are explicit contract `require`s, not FHE hard limits. Recorded costs: five-party ten-edge round 21 tx / 7.48M gas / 8.19M HCU; smaller rounds 14–15 tx / ~4.5–4.95M gas. The simulation’s 100-company network is **not** live capacity. Naive partitioning into independent groups raises liquidity (Scenario A two groups: +$230,000; Stress two groups: +$23.6M) when cross-group invoices are prefunded gross. Recommended future direction: batched, resumable clearing rounds with a single final public feasibility bit, inside a two-tier hierarchy that clears cross-cluster residuals — preceded by measured FHE/gas benchmarking and an audit; 100+/1,000+ needs an off-chain/threshold-FHE or proof-based research track. No contract was changed or redeployed.

## 8. Performance and accessibility

Lighthouse 12.2.1, mobile emulation, 3-run median. Local = static preview without compression; hosted = the preview URL above.

| Route | Local perf (runs) | Hosted perf (runs) | A11y / BP / SEO | Local LCP / TBT / CLS | Hosted LCP / TBT / CLS |
|---|---|---|---:|---|---|
| `/` | **98** (98, 98, 98) | **91** (83, 91, 99) | 100 / 100 / 100 | 2.3 s / 0 ms / 0 | 1.7 s / 310 ms / 0 |
| `/app` | **92** (94, 92, 82) | **93** (87, 97, 93) | 100 / 100 / 100 | 2.6 s / 110 ms / 0.053 | 1.6 s / 220 ms / 0.07 |
| `/live` | **96** (96, 96, 96) | **89** (89, 99, 88) | 100 / 100 / 100 | 2.4 s / 0 ms / 0.015 | 1.5 s / 390 ms / 0 |
| `/evidence` | **98** (98, 98, 97) | **94** (95, 91, 94) | 100 / 100 / 100 | 2.1 s / 20 ms / 0.018 | 1.8 s / 270 ms / 0 |

Hosted Lighthouse was measured on the `954966d` deployment (the reviewer-fix commit `d868508` changed masking/labels only; network instability from the sprint machine prevented a clean hosted re-measurement — one run returned `NO_FCP` and was discarded). Local medians were re-measured on the final code for `/` and `/app`; `/live` and `/evidence` were unchanged by the fixes. Hosted TBT is noisy for the same network reason (90–550 ms across runs).

Raw JSON: `evidence/product-sprint/lighthouse/`. `/` and `/app` load no wallet, viem, ABI or FHE code and make zero external requests; `/app` mobile LCP (2.6 s local) is marginally above the 2.5 s “where practical” target — reported, not hidden. Accessibility: Lighthouse 100 on all four routes; `redesign-check.mjs` contrast pass 0 failures on seven pages; keyboard, skip link, focus and reduced-motion verified. **Not run:** manual screen-reader walkthrough, colour-vision simulation. Unvibe audit fixes: `PRODUCT-RESEARCH.md` §4 (0 gradients, 0 eyebrow labels, 0 thick side borders, 0 `transition: all`; two Lighthouse-detected a11y defects fixed before the record run).

## 9. Hosted acceptance, hosted performance and independent reviewer record

### 9.1 Hosted preview on the final commit `d868508`

| Check | Result | Evidence |
|---|---|---|
| `accept-browser.mjs https://clearzero-network-rc.vercel.app` | **exit 0 · 20 PASS / 0 FAIL · 64/64 manifest entries hash-matched** (final commit `e02fbf5`, 63 artifacts) | `evidence/product-sprint/hosted-accept-browser.txt` |
| Hosted `product-check.mjs` | PASS 1440 / 390 / 320 | `evidence/product-sprint/hosted-product-check.txt` |
| Hosted redirects, headers, content, boundaries | ALL PASS — `/#case` → `/evidence`, `/#live` → `/live`, deep link, branded 404, headers, `no-store` FHE manifest, hosted `/app` figures ($200,000 / $145,000 / pays $55,000, 10 nodes, no wallet controls), homepage toggle, `/live?asset=tidepool` vault, previous preview (`299bc72`) and production unchanged, no page errors | `evidence/product-sprint/hosted-extra.txt` |
| Hosted `health-check.mjs` (final commit) | exit 0 · **core 27/27 · optional 4/4** | `evidence/product-sprint/hosted-health.txt`, `health-hosted.json` |
| Hosted typography check (final commit) | `/`, `/app`, `/live`, `/protocol`: loaded **Geist** (h1 600), **Inter Tight** (section h2), **Archivo** (body); only `/geist.woff2`, `/inter-tight.woff2`, `/archivo.woff2` requested | `evidence/product-sprint/hosted-typography.txt` |
| Hosted Lighthouse (on `954966d` deployment; 3 valid runs per route) | `/` 91, `/app` 93, `/live` 89, `/evidence` 94 performance; accessibility/best-practices/SEO **100** on all four; LCP 1.5–1.8 s; CLS 0–0.07; TBT noisy (90–550 ms) | `evidence/product-sprint/lighthouse/hosted-summary.json` |
| Live reads observed on hosted preview | Official round Settled / 3/3 approvals / v2 (block 150381525); Tidepool ctUSDC Settled / 1/1 approvals; Privacy Pools pool “Sepolia ETH enabled”; NEAR quote comparison | `hosted-accept-browser.txt` |

Sprint-machine network to Vercel/GitHub/public RPC was intermittently failing during the hosted run (Vercel deploy `fetch failed` on two attempts, one Lighthouse `NO_FCP`, one health attempt failing all core fetches then passing 27/27 on retry). Failures were retried and results are reported as observed; they are not site defects — the independent reviewer browsed the hosted preview successfully throughout.

### 9.2 Independent reviewer record

A general-purpose agent with no implementation context received only `https://clearzero-network-rc.vercel.app/` (build `954966d`) and the task of understanding and using it without docs. Full verbatim report and resolution table: `evidence/product-sprint/independent-review.md`.

- **Correctly understood without help:** what ClearZero is and who uses it; Corvus Distribution's position ($200,000.00 owed, $145,000.00 due, pays $55,000.00, treasury $95,000.00); the network totals ($825,000.00 → $432,000.00, 47.64%); completed eligibility → calculate → fund → settle → reconcile with the correct figures (39 obligations, 4 payers, fully funded, record created, $0 outstanding, Corvus treasury $95,000 → $40,000); found and resolved the $33,000 shortfall (Kilnsey Packaging $25,000, Hollin Pharmacies $8,000), confirmed settlement was blocked before funding and that 18 obligations remained outstanding after settlement; distinguished simulation from live and read the official round on `/live` without a wallet; explained the confidentiality split correctly.
- **Seven concrete issues found and fixed after `954966d`** (each with a new assertion in `product-app-check.mjs`): mislabelled confidentiality columns; public-lens leak of the reduction percentage/$393,000 and edge thickness encoding amounts; progress labels reading as visited pages; “Obligations” naming ambiguity; inconsistent settlement-record ids for the same window; unlabelled share-of-gross bars; buried shortfall funding controls.
- **Friction left unchanged and recorded as P2:** long homepage before the main action; three competing navigation layers; `/live` thin after reading a round (no public member/obligation view).
- **Caveat:** one independent reviewer on the pre-fix build, not a representative usability study; fixes are verified by automated checks and the final hosted build, not by a second independent session.

### 9.3 Clean-room / local record on the final code

The final sequential suite (`node scripts/verify-suite.mjs`) passed **11/11 stages** on the final code including the typography change (`failedStep: null`; logs in `evidence/product-sprint/local-suite/`): compile 2 s, contract tests 21 s (16 passing), reference tests 6 s (**38 passing**), build 3 s (63 artifacts), release integrity, product-check 15 s, product-boundaries 18 s, redesign-check 28 s (contrast 0 failures on 7 pages), product-app-check 38 s, accept-browser 10 s (20/20), degradation-check 11 s. A fresh clone of `e02fbf5` installed from lockfiles, compiled and built the same 63 artifacts that the hosted manifest reports. After the owner-requested typography change (Brace Markets typefaces: Geist display, Inter Tight section headings, Archivo body — self-hosted variable woff2 + OFL licences, replacing Newsreader/Public Sans), local Lighthouse medians are `/` 95 (runs 95/95/95, LCP 2.6 s, TBT 0), `/app` 94 (94/94/94, LCP 2.6 s, TBT 0–60 ms), `/live` 96, `/evidence` 98 — accessibility/best-practices/SEO 100 on all four; the earlier hosted Lighthouse medians (§8) remain the only hosted Lighthouse record.

## 10. Remaining issues by severity

| Severity | Issue | Status / plan |
|---|---|---|
| **P0 — blocker** | None found in the local or hosted acceptance of this candidate. | — |
| **P1 — before production promotion** | Funded wallet write path not freshly executed after the `/app` → `/live` route move (code unchanged; page shell moved). | Owner authorization for a disposable BSC-testnet trial/round, or explicit acceptance of existing evidence. |
| **P1** | Production promotion requires owner approval and URL strategy decision (existing alias points to frozen production; new preview is a separate project). | Owner decision; recommendation below. |
| **P1 — carried from final sprint** | Scheduled monitoring workflow not activated (GitHub token lacks `workflow` scope; template at `ops/health-check.workflow.yml`); owner notification undelivered. | Owner action from `FINAL-SPRINT-OPERATIONS.md` §6 / `FINAL-SPRINT-RELEASE-DECISION.md` §7. |
| **P2** | `/app` mobile Lighthouse LCP 2.6 s local (target ≤2.5 s); single run at 81 perf among 94/93. | Acceptable; documented. Further trimming would require splitting app.css/model or deferring below-fold rendering. |
| **P2** | Manual screen-reader and colour-vision acceptance not performed. | Recommend a short pass before institutional launch. |
| **P2** | Mobile network canvas scrolls horizontally inside its card; wide networks rely on company focus plus the counterparties/obligations tables. | By design; prose explains the alternatives. |
| **P3** | Privacy Pools / NEAR / Tidepool public endpoints intermittent (two optional probes failed transiently on the first hosted health run; core 27/27 passed on retry). | Optional probes reported separately; core availability unaffected. |
| **P3** | Simulation assumptions (single currency, one clearing treasury, policy eligibility, no persistence, no fees/FX/tax). | Explicit in `PRODUCT-MODEL.md` §2–3 and `/about`. |

## 11. Separate release decisions

| Decision | Classification | Rationale |
|---|---|---|
| **Product comprehension** | **GO** | A first-time visitor meets a populated commercial network and a company’s financial position on entry; the eleven comprehension questions are answered by the interface; the independent reviewer pass is recorded in §9 with its residual friction. |
| **Financial simulation correctness** | **GO** | Independent oracle, invariants, deterministic datasets, full-lifecycle browser verification across all scenarios and a closed shortfall → funding → settlement → reconciliation loop. Limits (policy eligibility, single currency, simulation-only) are documented. |
| **Live functionality preservation** | **GO (with existing caveat)** | Live workspace unchanged in code, moved to `/live`; all operations, guards, Tidepool mode, read paths and lazy FHE preparation verified; funded write path remains **PARTIAL** as before. |
| **Hosted preview readiness** | **GO** | Commit `954966d` hosted at `clearzero-network-rc.vercel.app`: 62/62 manifest hashes matched, 20/20 browser route checks, 3× hosted product-check, hosted health core 27/27 on retry, redirects/headers/404/deep links/Tidepool verified, previous preview and production untouched. |
| **Production promotion readiness** | **CONDITIONAL GO — not executed** | The product website and workspace are ready to replace the current presentation once the owner (a) decides the URL strategy (recommended: promote to the existing `clearzero-bsc-4e80713f.vercel.app` alias so existing links show the new product, keeping the frozen deployment reachable as rollback/historical baseline), (b) accepts or re-executes the funded write-path check, and (c) activates monitoring. No production alias was changed in this sprint. |

## 12. Final recommendation

**Share and present `https://clearzero-network-rc.vercel.app`.** It opens directly into the new product experience, needs no wallet, and keeps the live testnet workspace one click away at `/live`. On owner approval, promote this candidate to the existing production alias and retain the frozen production deployment as the rollback and historical reference. ClearZero remains an unaudited testnet prototype on synthetic assets; the simulation does not change the live contract's limits or readiness.


## Visual direction sprint — release identity (December 2026)

This supersedes the "final" identity in the tables above for the design layer only. Contracts, deployments, live operations and historical evidence are unchanged.

| Item | Value |
|---|---|
| Branch | `product/commercial-network` |
| Final code commit (deployed, hash-verified) | **`abae92415619a1bbe3211a9a86f7c1773c781b24`** |
| Vercel project / deployment | isolated project `nooboway/clearzero-network-rc`; deployment `clearzero-network-cq5h9jabx-nooboway.vercel.app`, aliased `https://clearzero-network-rc.vercel.app`; 67 artifacts, hosted `release.json` commit matched |
| Hosted `accept-browser.mjs` | exit 0 · **20 PASS / 0 FAIL** · manifest hashes matched |
| Hosted `product-check.mjs` | exit 0 at 1440, 390, 320 (hosted) |
| Hosted `health-check.mjs` | exit 0 · **core 27/27 · optional 4/4** |
| Local `verify-suite.mjs` | **11/11** stages passed; logs `evidence/visual-sprint/local-suite-final/` |
| Local Lighthouse (median) | `/` 91 (LCP 3.02 s), `/app` 92 (LCP 2.63 s), `/live` 94, `/evidence` 97; a11y/BP/SEO 100 |
| Docs/evidence commit | the commit after `abae924` — documents, visual review record and evidence only; changes no deployed artifact (hosted acceptance re-run on `abae924`) |
| Previous preview / production | `clearzero-final-rc.vercel.app` and `clearzero-bsc-4e80713f.vercel.app` untouched |
| Production promotion | **NOT executed** — still requires owner approval; funded-write decision and monitoring workflow activation are unchanged open items |
| Clean clone | `abae924` cloned fresh, `npm ci` + `treasury` install, compile and build produced the same 67 artifacts served by the hosted manifest |
