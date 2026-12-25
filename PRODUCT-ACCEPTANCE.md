# Commercial clearing sprint — product acceptance

Status legend: **VERIFIED** (executed this sprint with recorded evidence), **PARTIAL**, **NOT RUN**, **BLOCKED**.

## 1. Release under test

| Item | Value |
|---|---|
| Branch | `product/commercial-network` (worktree `C:\Users\dev\clearzero-product`), based on `70d8f11e54c202e00f2602593187e77bd5703fb0` (`redesign/product-experience`) |
| Functional base | `9bdcdb3` (`release/zama-presentation`) — contracts, deployments, test/reference code and historical evidence unchanged |
| Hosted preview commit / URL | See `PRODUCT-RELEASE-DECISION.md` (recorded after deployment) |
| Previous hosted RC (left untouched) | `https://clearzero-final-rc.vercel.app` at `299bc72` |
| Existing production (untouched) | `https://clearzero-bsc-4e80713f.vercel.app` |

## 2. Financial correctness

### 2.1 Model and independent oracle

`reference/sim-oracle.mjs` is a separately written, naive implementation of eligibility and position arithmetic. `reference/sim-model.test.mjs` (13 tests) checks:

- **Every deterministic dataset** (A, B, C, D, stress, custom): gross, net liquidity, included/excluded counts, outstanding total, and every company's payable, receivable, net, net payable and net receivable equal the oracle; payables equal receivables; net positions sum to zero; net payables equal net receivables.
- **250 seeded generated networks** (4–12 companies, 8–57 obligations) match the oracle and satisfy the invariants.
- **Scenario A hand-check:** Corvus Distribution payable $200,000.00, receivable $145,000.00, net payable $55,000.00; gross $825,000.00; net $432,000.00; reduction $393,000.00 = 47.64%; invariants hold.
- **Scenario C shortfall:** two payers short by $25,000 and $8,000 ($33,000 total). `settleWindow` throws `SHORTFALL` and does not mutate the dataset. Adding exactly the shortfalls makes it ready; settlement conserves total simulated treasury funds, writes a settlement record with a positions snapshot, marks only included obligations settled in that window, rejects a second settlement, and reconciliation balances (`settledHere + outstanding + settledEarlier = all`).
- **Scenario D partial eligibility:** excluded reasons include pending, disputed, ring-fenced and not-yet-due. After settling the eligible set, excluded items stay outstanding; opening the next window (+7 days) makes approved previously-future items eligible while pending/disputed/ring-fenced stay excluded and nothing settled in window 1 re-enters.
- **Editing:** add/update/remove recalculates positions and totals; duplicate ids, self-obligations, zero/negative/over-precision amounts, bad dates and settled-item edits are rejected; settled items cannot be removed.
- **Determinism and reset:** regenerating seeds 271 and 1001 reproduces the fixture datasets byte-for-value; identical seeds produce identical networks; reset is a deep clone of the pristine dataset.
- **Money precision:** string parsing to integer cents (`0.01` → 1; `0.1 + 0.2 = 0.3` exactly; `1.234`, negatives, overflow rejected); formatting `$1,234,567.89`, `−$55,000.00`, `$125k`, `$1.23m`; zero-gross displays “—” rather than a number.
- **Edge cases:** disconnected components, repeated obligations between the same pair, a fully offset participant, zero-net participants, duplicate obligation ids, zero obligations (gross 0, reduction “—”, settlement with 0 obligations), multiple windows.

### 2.2 Lifecycle verified through the browser (`scripts/product-app-check.mjs`)

| Scenario | Verified interaction | Result |
|---|---|---|
| A — Regional network | Load without wallet (no external requests, no chain/FHE chunks); Corvus figures $200,000 / $145,000 / Pays $55,000; 10 nodes, 37 aggregated edges; select another company by dropdown and by clicking a node; company-focus dimming; obligations → after-clearing view shows clearing treasury and flows; relationship inspector from an edge; ledger filters (6 payables), search, **add** ($5,000 → payables $205,000, pays $60,000), invalid input rejected inline, **edit** to $7,500.50 with cents preserved, **remove** restores totals; counterparties (7); visibility lens masks amounts (public) / others (company); reset restores $825,000; eligibility (39 included) → calculate ($825,000 → $432,000, 47.64%) → treasury fully funded → settlement enabled → settle → reconciliation (settled $825,000, 39 obligations, outstanding $0.00) → settled obligation locked in dialog → next window cut-off 7 Jan 2027, nothing eligible remains for this dataset. | PASS |
| B — Complex network | 27 companies render; calculate; resolve any short rows; settle; reconciliation shows settled total. | PASS |
| C — Shortfall | $33,000 shortfall across two payers; settlement disabled and “Settlement is blocked” shown before funding; invalid funding amount rejected inline with `aria-invalid`; funding first payer leaves one; funding second → “Fully funded”; settle succeeds; reconciliation populated. | PASS |
| D — Partial eligibility | Four exclusion reasons visible; settle succeeds with outstanding obligations remaining; next window includes previously future-dated items. | PASS |
| Custom | Generate 8 companies / 24 obligations / seed 123 from the form; company selector offers 8; custom network renders. | PASS |
| Stress | 100 companies / 1,022 obligations render and compute in ~220 ms (median of runs ~200–280 ms); 15-row paginated ledger reports 1,022 obligations; clearing statement $42,650,000 gross → $17,333,500 net (59.36%). | PASS |
| Responsive | No page overflow at 320/390/768/1024/1920; network canvas scrolls inside its card on phones; tables scroll inside their region. | PASS |
| Boundary | `/live` has no simulation content and keeps the live vault addresses; `/app` has no wallet, action or FHE controls. | PASS |

Screenshots: `evidence/product-sprint/screenshots/app/` (from the interaction run) and `evidence/product-sprint/screenshots/states/` + `widths/` (required visual set).

### 2.3 Remaining limitations

The simulation is a financial model, not legal or contractual eligibility; the eligibility rule is an explicit policy example. It assumes obligations are eligible under a clearing arrangement, one currency (USD), and a single clearing treasury per window. It does not model tax, interest, FX, fees, disputes workflow, approvals routing or credit risk. Live capacity remains 2–5 members / 20 obligations (see `PRODUCT-SCALABILITY.md`).

## 3. First-time comprehension acceptance

Structured walkthrough of the new build at `/` and `/app` from a clean session (no wallet, desktop and 390 px). This is a **structured self-review plus an independent reviewer pass** (see §3.1); it is not formal user research with a statistically meaningful sample.

| Question | How the interface answers it | Result |
|---|---|---|
| What is ClearZero? | Homepage: “Settle the difference, not the debt.” + one paragraph naming confidential clearing and the network; `/app` lede says ClearZero works out how eligible obligations offset; persistent “Demonstration mode — simulated commercial network, no wallet, no blockchain, no real money”. | Clear on first screen |
| Who uses it? | Businesses in a network: ten named fictional companies (manufacturers, distributor, pharmacies, hospital network, logistics, packaging, lab, equipment); “Viewing as” company selector. | Clear |
| What problem does it solve? | 39 invoices totalling $825,000 would need full prefunding; offsetting leaves $432,000; Corvus $200,000 owed vs $145,000 due → pays $55,000. Shown in copy, figure and a statement table. | Clear |
| What company am I viewing? | Heading is the company name; company selector shows role (net payer/receiver); position panel repeats the name and sector. | Immediate |
| What does my company owe? | Position panel “Payables $200,000.00 · 6 outgoing obligations”; obligations ledger filter “Payables 6”. | Immediate |
| What is owed to my company? | “Receivables $145,000.00 · 4 incoming obligations”; “Receivables 4”. | Immediate |
| What does clearing change? | Toggle “Obligations / After clearing” re-draws the network with the clearing treasury; caption states Corvus pays $55,000 and the network needs $432,000 instead of $825,000; clearing statement shows gross vs net bars and per-company positions; step rail moves from “Review network” to “Check eligibility → Calculate positions”. | Clear after one interaction |
| What happens if funding is insufficient? | Scenario C: Treasury view labels shortfall rows, shows exact amounts and editable simulated funding; Settlement view disables the button and says “Settlement is blocked … shortfall $33,000”; the top rail step 4/5 shows “Needs funding”. | Clear |
| What happens after settlement? | Settlement view shows readiness checks, then a settlement record; Reconciliation shows settled vs outstanding totals, every obligation’s outcome, treasury movements and “Open the next clearing window”. | Clear |
| Is this real financial execution? | Mode bar is always visible on `/app` (“Demonstration mode … no wallet, no blockchain, no real money”); every scenario is labelled simulated; Evidence view contrasts “This demonstration” with “Recorded testnet execution”; `/live` has its own dark bar “Live testnet clearing … this is not the simulation”. | Unmistakable |
| Why does confidentiality matter? | Homepage and Confidentiality view explain the distributor example and list who sees what; the visibility lens masks amounts live in the UI with an explicit note that screen masking is educational, not cryptography. | Clear |

Remaining friction observed in self-review: at 390 px the network figure requires horizontal scrolling inside its card (it is usable, and the same facts are in the panel/tables); a first-time visitor may need one click to discover the step rail buttons are navigable; the homepage is long (~7 sections) and the “What am I looking at?” panel must be opened deliberately. The position panel’s “Eligible obligations 10 of 10 for this company” line is terse in scenario A (all 10 are eligible) but explains exclusions in scenarios B/D.

### 3.1 Independent reviewer pass

A general-purpose agent with **no implementation context** was given only the hosted preview URL (build of `954966d`) and asked to understand and use the product without reading any documentation. Full report: `evidence/product-sprint/independent-review.md`.

What it independently established:
- From the first screen: a B2B clearing/netting network for businesses that owe one another; identified the finance/treasury audience and the simulation/testnet labels.
- On `/app` without help: Corvus Distribution, 7 counterparties, $200,000.00 owed, $145,000.00 due, pays $55,000.00, treasury $95,000; network $825,000.00 gross → $432,000.00 net (47.64%, $393,000.00 less).
- Completed the default lifecycle itself: 39 included → calculated → 4 net payers, $432,000 required, $547,000 held, fully funded → settled 39 obligations / $825,000, record `SET-…` → reconciled $0 outstanding, Corvus paid $55,000, treasury $95,000 → $40,000.
- Found and resolved the shortfall scenario: $33,000 across Kilnsey Packaging ($25,000 short of $228,000, with $203,000 available) and Hollin Pharmacies ($8,000 short of $199,000, with $191,000 available); confirmed settlement was blocked and the button disabled before funding; after both fundings settled 34 obligations / $1,724,500 and reconciled 18 outstanding / $1,091,500.
- Distinguished simulation from live without prompting; on `/live` read the recorded official round (Settled, 3/3 approvals, version 2, block 150381525, vault `0xf6de…58CD`), saw the missing-wallet message, and understood the 2–5 member / 20 obligation limit.
- Explained the confidentiality split correctly from the Confidentiality view and `/protocol`.

Issues the reviewer found — all fixed after `954966d`, each covered by a new automated assertion in `scripts/product-app-check.mjs` (details in `independent-review.md`):
1. The confidentiality table mislabelled its live-protocol column and said amounts were “Visible in this simulation” under “Live protocol (implemented)” → columns are now `Live · public observer`, `Live · another participant`, `Live · your company`, `This simulation · educator view`, with corrected live values and a note.
2. The public-observer lens still showed the 47.64% reduction and $393,000, and arrow thickness still encoded relative amounts → aggregate percentage/reduction hidden outside the educator lens, bar chart replaced by a note, all arrows one width in the public lens.
3. Step labels read as visited pages (“Done”; “Start here” persisted after settlement) → condition labels “Complete / Needs funding / Start here / Pending”; all six read “Complete” after settlement.
4. “Obligations” meant both the network mode and the ledger → the network toggle is now “Gross obligations”; the ledger stays “Obligations ledger”.
5. Default and shortfall settlement ids differed (`SET-W-2026-12` vs `SET-W-2026-12-31`) → all datasets use window id `W-2026-12-31`.
6. “Share of gross” bars had no numbers → percentage shown beside each bar (educator lens only; masked otherwise).
7. Shortfall funding controls were buried in rows → a “Shortfall to resolve” callout names each short payer and amount above the table.

Remaining friction the reviewer reported and that was **not** changed: the homepage is long; three navigation layers (clearing steps, ledger/context row, network toggle) compete; `/live` stays thin after reading a round (no public member list or obligation view). These are recorded in §9 as known limitations rather than silently dropped. This was one independent reviewer on the pre-fix build, not a usability study with a representative sample; the fixes were verified by automated checks on the subsequent build, not by a second independent session.

## 4. Visual and accessibility acceptance

- **Screenshots inspected:** seven widths (320, 360, 390, 768, 1024, 1440, 1920) for home, app, live, evidence, protocol, docs and about (`evidence/product-sprint/screenshots/widths/`); app states: entry, company focus, after-clearing, relationship inspector, eligibility, positions, treasury ready, settlement ready, reconciliation, obligations ledger, settled obligation dialog, counterparties, confidentiality, public-observer lens, treasury shortfall, settlement blocked, complex network, stress network, app mobile 390/320; homepage desktop/mobile + after-clearing; live mode. No clipped figures, overlapping controls, dead buttons or unintended page-level horizontal scrolling found; `scripts/product-shots.mjs` reports `overflow: none`.
- **Typography (owner request, after the independent review):** the owner asked ClearZero to use the typefaces at bracemarkets.com. A browser inspection of Brace Markets showed **Geist** (display), **Inter Tight** (section headings) and **Archivo** (body/controls); the same three open-source variable families are now self-hosted from the official Google Fonts distributions with OFL licence texts, replacing Newsreader/Public Sans in the same roles. Headings are now 600-weight sans with normal-style coloured emphasis; the warm-paper palette, layout and spacing are unchanged. This is an explicit brief override of Unvibe rule 6's caution about Archivo. `PRODUCT-RESEARCH.md` §4 and all page credits were updated; typography captures are in `evidence/product-sprint/screenshots/typography/`.
- **Unvibe:** audit and fixes in `PRODUCT-RESEARCH.md` §4; greps return 0 gradients, 0 eyebrow labels, 0 thick side borders, 0 `transition: all`; one warm-ground departure recorded as brief-authorized.
- **Automated (Lighthouse local, 3-run medians):** accessibility / best-practices / SEO **100 / 100 / 100** on `/`, `/app`, `/live`, `/evidence`. Lighthouse found two issues during the sprint and both were fixed before the record run: homepage footer `h4` heading order, and an SVG node label-in-name mismatch (uppercase monogram text now `aria-hidden`, label still “Select {company}”). It also caught a malformed list injection in an evidence table cell from a link-cleanup script; fixed.
- **Project checks:** `redesign-check.mjs` — single `h1` per page, unique ids, landmarks, skip link first Tab stop and visible on focus, contrast script pass (0 failures on 7 pages), 180 internal links/fragments resolve, reduced-motion layout, no overflow at six widths.
- **Keyboard:** skip link, company/scenario selects, step rail, network nodes (`role=button`, `tabindex=0`, Enter/Space), ledger, dialogs (native `<dialog>`, Escape closes, focus returns to trigger), inline validation.
- **Not run / limitations:** manual screen-reader walkthrough (NVDA/JAWS/VoiceOver) **NOT RUN** — no screen reader in this environment; colour-vision simulation **NOT RUN**; 200% browser zoom only approximated through 320 px widths.

## 5. Live functionality preservation

- **Source diff vs `70d8f11`:** `frontend/workspace.js`, `frontend/chain.js`, `frontend/guard.mjs`, `frontend/parameters.mjs`, `frontend/crypto.js`, `frontend/trial.js`, `contracts/`, `test/`, `reference/` (existing files), `deployments/`, `treasury/` and historical evidence are unchanged. Only the live page was moved from `frontend/app.html` to `frontend/live.html` (title/bar/script name) and links to `/live`.
- **Operation inventory (unchanged, 17 default-mode + 2 Tidepool-only):** `open`, `propose`, `inspect`, `approve`, `freeze`, `aggregate`, `net`, `balance`, `operator`, `deposit`, `withdraw`, `reserve`, `check`, `finish`, `reconcile`, `cancel`, `routes`; Tidepool mode adds `allowWrap`, `wrap`. Verified by `redesign-check.mjs` (all option values present; area buttons select ops; `allowWrap` present in Tidepool mode; `/live?asset=tidepool` binds the historical vault `0x291a…2abd` and asset `0x1f63…a5e`; missing-wallet and invalid-round states). Full live reads: `/live` Read round returned `Block … / cUSDCMock / Settled / 3/3 approvals / version 2 / deadline Mon, 21 Dec 2026` in local and hosted acceptance; Tidepool mode returned `ctUSDC / Settled / 1/1 approvals`.
- **Guards:** `requireGuarded` binding, deadline gate, invoice review, simulate-before-sign, receipt confirmation and transaction lifecycle are unchanged; `frontend/chain.js` is the only place chain URLs and viem imports live (RPC timeout 8 s / 1 retry added in the previous sprint).
- **Funded write path:** **NOT RUN** this sprint — no wallet funds spent. Carried forward from the final sprint: implemented and structurally verified, with historical 63-receipt evidence; a funded testnet trial/round remains the only way to freshly re-verify the write path after the page move.
- **Integration boundaries unchanged:** Zama FHEVM 0.14.9 (core, verified testnet); Privacy Pools (Sepolia-only separate shielded treasury, live pool read “Sepolia ETH enabled” in accept-browser); NEAR Intents (dry-quote research, no swap); Tidepool (historical/experimental); AnomaPay (blocked). No sponsor integration was added or upgraded.

## 6. Regression and release-integrity results

| Check | Result |
|---|---|
| `npm run compile` | Pass (6 contracts, solc 0.8.27) |
| `npm test` (alone) | **16 passing**, 0 failing |
| `npm run test:reference` | **38 passing** (25 existing + 13 new simulation model tests), 0 failing |
| `npm run build` | 62 artifacts into `public-demo/` |
| `node scripts/check-release.mjs` | 62 artifacts checked; manifest hashes match; no credential patterns or legacy addresses |
| `product-check.mjs` | PASS 1440 / 390 / 320 (homepage network hero, 63 receipts, live lazy preparation and forced failure/retry, simulation client-free) |
| `product-boundaries.mjs` | PASS 320 / 390 / 1440 (homepage + simulation zero remote calls, invalid obligation input rejected, all scenarios switch with external hosts blocked, evidence clear degradation, live preparation cancel/reload, missing wallet) |
| `redesign-check.mjs` | 9 groups pass (7 pages, 180 links, six widths, contrast, reduced motion, homepage/workspace figures vs model, evidence, live workspace 17 ops + Tidepool, 404 + redirects) |
| `product-app-check.mjs` | PASS (all lifecycle/scenario/lens/ledger/responsive/boundary checks) |
| `accept-browser.mjs` | **20 PASS / 0 FAIL** — 10 routes × 2 widths, including live round reads (official + Tidepool), Privacy Pools pool read, NEAR quote comparison |
| `degradation-check.mjs` | PASS 1440 / 390 — homepage, protocol, full simulation shortfall lifecycle, evidence, live workspace, funding preview, shielded treasury with all external hosts blocked |
| Local sequential suite (`verify:suite`) | **11/11 stages passed**, `failedStep: null` — logs in `evidence/product-sprint/local-suite/` |

The two earlier phases' regression suites (contract, reference, final-sprint browser checks) are folded into the commands above; the new simulation tests are additional, not replacements.

## 7. Performance (Lighthouse 12.2.1, mobile emulation, 3 runs, local static preview without compression)

| Route | Performance median (runs) | Accessibility | Best practices | SEO | LCP | TBT | CLS | Transfer |
|---|---|---:|---:|---:|---:|---:|---:|---:|
| `/` (commercial homepage) | **95** (95, 95, 95) | 100 | 100 | 100 | 2.6 s | 0 ms | 0 | 258 KB |
| `/app` (simulation workspace) | **94** (94, 94, 94) | 100 | 100 | 100 | 2.6 s | 0–60 ms | 0.001 | 301 KB |
| `/live` (live testnet workspace) | **96** (96, 96, 96) | 100 | 100 | 100 | 2.4 s | 0 ms | 0.015 | 211 KB |
| `/evidence` | **98** (98, 98, 97) | 100 | 100 | 100 | 2.1 s | 20 ms | 0.018 | 194 KB |

- These local medians were re-measured after the owner-requested typography change (self-hosted Geist / Inter Tight / Archivo variable fonts, 109 KB instead of 85 KB: the homepage transfer rose from 233 KB to 258 KB and `/app` from 277 KB to 301 KB). Homepage performance moved from 98 to 95 with LCP 2.6 s (3-run median, runs 95/95/95); `/app` moved from 92 to 94 with LCP 2.6 s and TBT 0–60 ms; accessibility, best-practices and SEO remain 100 on all four routes and the scripted contrast pass still reports 0 failures. The 2.6 s LCP on `/` and `/app` is 0.1 s above the 2.5 s “where practical” target on the uncompressed preview server — recorded honestly, not hidden. Before the font change the homepage was 98 and `/app` 92 (runs 94/92/82).
- `/app` and `/` load **no** viem, ABI or FHE code; `/app` makes zero external requests; the FHE SDK and viem remain lazy on `/live`. Homepage `home.js` is ~26 KB (model + renderer + Scenario A); larger datasets are dynamic chunks.
- Raw JSON: `evidence/product-sprint/lighthouse/local-*.json`, summary `local-summary.json`. Hosted numbers are in §10.

## 8. Discrepancies found and resolved

| Discrepancy | Resolution |
|---|---|
| Previous README/docs described `/app` as the live workspace; `?asset=tidepool` on `/app`. | `/app` is now the demonstration; the live workspace is `/live`; Tidepool mode is `/live?asset=tidepool`; `/#live` → `/live`; README, docs page, health probe, footer and all tests updated. |
| Previous homepage demo used a three-party amount editor; the new commercial model replaces it. | Homepage now derives its figures from Scenario A and the shared model; the old three-party fixture remains in the verified-evidence band and `/evidence`. Product-check rewritten for the new homepage; no behavioural requirement dropped (wallet-free, no FHE, no external requests, receipts). |
| Footer links to `/#demo` became dead when the homepage changed. | Replaced with `/app` and `/live` links across protocol/evidence/docs/about/live; link check passes (180 links). |
| An automated link-cleanup injected `</li><li>` into a table cell that previously held the `/#demo` link. | Corrected the evidence table markup; Lighthouse accessibility back to 100. |
| New homepage footer reused `h4`, reintroducing heading-order failure. | Changed to `h3.foot-h` as on other pages. |
| SVG node accessible name (“Select Corvus Distribution”) did not contain the uppercase visible monogram. | Monogram text marked `aria-hidden`; accessible name remains the company name. |
| Lighthouse local `/live` returned 404 in one run. | Preview helper server lacked `/live`; added mapping. Not a site defect. |

## 9. Known limitations

- Simulation: single currency, one clearing treasury per window, simplified eligibility policy, no fees/interest/tax/FX, no dispute workflow, no persistence across reloads.
- Live protocol limits: 2–5 members, 20 obligations per round — the 10–100 company simulation is not live capacity (`PRODUCT-SCALABILITY.md`).
- Funded wallet write path not freshly executed this sprint; manual screen-reader and colour-vision checks not run.
- `/app` LCP 2.6 s on local mobile throttling (target ≤2.5 s); wide-network exploration on mobile relies on scroll-within-card plus the counterparties/obligations tables.
- Independent-reviewer friction left unchanged: the homepage is long before the primary application action; three navigation layers (clearing steps, ledger/context row, network mode toggle) compete for attention; `/live` stays thin after reading a round (no public member list or obligation view). Recorded as P2, not silent omissions.

## 10. Hosted preview acceptance

**Preview:** `https://clearzero-network-rc.vercel.app` — isolated Vercel project `clearzero-network-rc`, final deployment from clean clone of commit **`e02fbf5f7ca40616b786f6efd5735ba9cccbb3bb`** (`clearzero-network-9cwrf4kiz-nooboway.vercel.app`, 63 artifacts). Earlier deployments in the same project replaced `d868508` (review fixes) and `954966d` (initial preview + independent review). After the typography update (`77b658b`, build normalisation `e02fbf5`) hosted acceptance was re-run: **20 PASS / 0 FAIL, 64/64 manifest hashes matched, hosted health core 27/27 · optional 4/4**, and the hosted pages load **Geist / Inter Tight / Archivo** only (`evidence/product-sprint/hosted-typography.txt`). Previous preview `clearzero-final-rc.vercel.app` (`299bc72`) and existing production `clearzero-bsc-4e80713f.vercel.app` were verified untouched.

| Hosted check (final commit `e02fbf5`) | Result | Evidence |
|---|---|---|
| `accept-browser.mjs https://clearzero-network-rc.vercel.app` | **exit 0 · 20 PASS / 0 FAIL · 64/64 manifest entries hash-matched** (release.json + 63 artifacts) | `evidence/product-sprint/hosted-accept-browser.txt` |
| Hosted `product-check.mjs` | PASS 1440 / 390 / 320 (network hero and after-clearing toggle, 63 receipts, live lazy preparation, simulation client-free) | `evidence/product-sprint/hosted-product-check.txt` |
| Hosted redirects, headers, content | ALL PASS — security headers, `no-store` FHE manifest, `/#case` → `/evidence`, `/#live` → `/live`, deep link `/evidence#shortfall`, branded 404, `/app` 10-node network with Corvus $200,000 / $145,000 / pays $55,000 and no wallet controls, homepage toggle, `/live?asset=tidepool` historical vault, previous preview/production unchanged, no page errors | `evidence/product-sprint/hosted-extra.txt` |
| Hosted `health-check.mjs` (final commit) | exit 0 · **core 27/27 passed · optional 4/4 passed** (all pages incl. `/live`, compatibility `/live?asset=tidepool`, 404, manifest, 14 file hashes, FHE manifest metadata) | `evidence/product-sprint/hosted-health.txt`, `health-hosted.json` |
| Hosted typography (final commit) | `/`, `/app`, `/live`, `/protocol` load **Geist** (h1 600), **Inter Tight** (section h2) and **Archivo** (body); only the three self-hosted woff2 files are requested | `evidence/product-sprint/hosted-typography.txt` |
| Live reads on hosted preview | Official round read from chain 97 (Settled, 3/3 approvals, version 2, block 150381525), Tidepool round (ctUSDC, 1/1 approvals), Privacy Pools pool "Sepolia ETH enabled", NEAR quote comparison | `hosted-accept-browser.txt` |
| Clean clone of final commit | `d868508` cloned, fresh installs, compile + build → 61 artifacts, `release.json` commit `d868508`, identical to hosted manifest | this section, deploy log |

**Hosted Lighthouse** (3 valid runs per route, medians; invalid runs discarded and retried because the sprint machine's network to Vercel was intermittently stalling — one run hit `NO_FCP`; therefore hosted medians carry real network noise):

| Route | Hosted performance (runs) | A11y / BP / SEO | Hosted LCP | Hosted TBT | Hosted CLS | Transfer |
|---|---|---|---:|---:|---:|---:|
| `/` | **91** (83, 91, 99) | 100 / 100 / 100 | 1.7 s | 310 ms | 0 | 125 KB |
| `/app` | **93** (87, 97, 93) | 100 / 100 / 100 | 1.6 s | 220 ms | 0.07 | 138 KB |
| `/live` | **89** (89, 99, 88) | 100 / 100 / 100 | 1.5 s | 390 ms | 0 | 121 KB |
| `/evidence` | **94** (95, 91, 94) | 100 / 100 / 100 | 1.8 s | 270 ms | 0 | 118 KB |

The hosted Lighthouse runs were taken on the `954966d` deployment, immediately before the reviewer-driven masking/label fixes (which changed `app.js`, `network.mjs`, `app.css` and a button label; no loading structure changed). The network instability described above prevented a clean hosted re-measurement after the final redeploy; local Lighthouse was re-measured on the final code (§7). Raw JSON: `evidence/product-sprint/lighthouse/hosted-*.json`, `hosted-summary.json`.

**Independent reviewer:** report and resolution table in `evidence/product-sprint/independent-review.md` and §3.1 above. Residual friction not changed: homepage length, three navigation layers, `/live` thin after reading a round.


## Visual direction sprint — acceptance addendum

Full package: [VISUAL-REVIEW.md](VISUAL-REVIEW.md). Evidence: `evidence/visual-sprint/`.

- **Local suite on final code:** `node scripts/verify-suite.mjs` → **11/11 stages passed** (`evidence/visual-sprint/local-suite-final/suite-summary.json`), build **67 artifacts**.
- **Tests updated for the new homepage** (all still derived from the same independent model): `product-check`, `accept-browser`, `redesign-check`, `product-boundaries`, `degradation-check` now exercise the 27-company homepage hero, the selectable network section, the transformation toggle and the corrected privacy copy. `redesign-check` recomputes 27 companies / 167 obligations / 102 eligible / $6,643,500 → $3,382,000 / 49.09% / Tarnwell $347,500 / $948,500 / $601,000 from `scenario-b.json`. One desktop-only assertion was deliberately replaced: the mobile network no longer scrolls horizontally inside its card; the test asserts the tall composition fits the stage, covers all 10 nodes and has height greater than width.
- **New network/privacy assertions:** public lens renders zero `.net-pill` elements, uniform edge widths and no payer/receiver tint; company lens shows only the selected company's amounts; the homepage net state draws 27 flows (17 payers + 10 receivers); the transformation caption says obligations remain outstanding and are discharged at settlement.
- **Review-driven assertions added:** public lens picker exposes no payer/receiver status and the lede says "public observer"; inspector shows "Withheld in this lens" and never "Pays Confidential"/"Confidential required"; rail reads `Complete, Complete, Complete, Ready to fund, Pending, Pending` before settlement; homepage mobile network SVGs are three `640 × 840` compositions each no wider than their parent at 390. (Second-round fixes: lens-aware calculate status, alphabetical non-educator position list, withheld relationships table, scaled phone pills, full-width phone context fields, wrapping segmented controls — verified by the same suite and by re-captured 320/390 screenshots.)
- **Independent design review:** first pass on `3893d33` (three high-impact defects: cropped mobile homepage graphs, broken mobile `/evidence` claims table, public-observer status leak) — all fixed and covered by the assertions above. Second pass on `abae924`: `/evidence` resolved; the remaining partial items (phone label/amount legibility, public-lens calculate banner and ranking, two flow-pill collisions, truncated phone scenario select, 320 px segmented controls) were fixed in the final build. Records: `evidence/visual-sprint/independent-review-2.md` and `VISUAL-REVIEW.md` §11, §13.
- **Local Lighthouse (12.2.1, uncompressed preview, 3-run median for / and /app):** `/` 91 (91/91/91, LCP 3.02 s, TBT 0, CLS 0.044, 311 KB); `/app` 92 (92/92/78, LCP 2.63 s, TBT 114 ms, CLS 0.003, 327 KB); `/live` 94; `/evidence` 97; accessibility/best-practices/SEO 100 on all four. The homepage LCP is above the "where practical" 2.5 s target on this local server and is recorded as such. JSON in `evidence/visual-sprint/lighthouse/`.
- **Hosted acceptance (final commit `3929f1f`; the same checks also passed on `abae924` and `3893d33`):** hosted `release.json` commit matched; `accept-browser` exit 0, **20 PASS / 0 FAIL**, manifest hash-matched; `product-check` hosted exit 0 at 1440 / 390 / 320; `health-check` exit 0, **core 27/27 · optional 4/4**. Logs in `evidence/visual-sprint/hosted-*` and `health-hosted.json`; screenshots in `hosted-product-check/`.
- **Visual gates:** homepage and app captured at 1920, 1440, 1024, 768, 390, 320 (`evidence/visual-sprint/after/`) and inspected; one overflow defect found at 390 (SVG overflow in a grid track) was fixed. 13 before/after sheets in `compare/`; two WebM recordings in `recordings/`.
