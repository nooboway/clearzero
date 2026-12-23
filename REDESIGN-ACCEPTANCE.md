# Accessibility, performance, regression and functional acceptance

All measurements below were taken on 2026-12-23 in the redesign worktree against the final static build in `public-demo/`. Raw outputs are in `evidence/redesign/` (`test-contract.txt`, `test-reference.txt`, `product-check.txt`, `product-boundaries.txt`, `redesign-check.txt`, `accept-browser.txt`, `check-release.txt`, `lighthouse-summary.json`, `performance-playwright.json`, `health-check-local.txt`, `health-check-failure-simulation.txt`).

## 1. Test and regression results

| Command | Purpose | Result |
|---|---|---|
| `npm run compile` | Hardhat compile (6 contracts, solc 0.8.27, cancun) | Pass |
| `npm test` | Contract integration tests | **16 passing**, 0 failing |
| `npm run test:reference` | Independent BigInt oracle, guarded bounds, FHE delivery retry tests | **25 passing**, 0 failing |
| `npm run build` | Static build into `public-demo/` (50 artifacts) | Pass |
| `node scripts/check-release.mjs` | Manifest/hash match, no credential patterns, no legacy Phase I addresses in active artifacts | Pass — 51 artifacts checked |
| `node scripts/product-check.mjs` | Homepage demo, presets, hero, confidentiality toggle, evidence receipts, lazy preparation, forced preparation failure/retry at 1440 / 390 / 320 px | **PASS ×3** |
| `node scripts/product-boundaries.mjs` | Invoice bounds, zero/multiple payers, blocked-RPC degradation, keyboard routes, explicit preparation, cancel-and-reload, missing wallet at 320 / 390 / 1440 px | **PASS ×3** |
| `node scripts/redesign-check.mjs` | Semantics, single h1, duplicate IDs, skip link, contrast, 153 internal links and fragments, 6 widths without overflow, reduced motion, demo math vs reference model, evidence, workspace operations/states, legacy redirects, 404 | **9 check groups passed** |
| `node scripts/accept-browser.mjs` | 9 routes × 2 widths with live local page reads (round status from chain 97, Privacy Pools pool read, NEAR quote comparison) | **18 PASS**, 0 FAIL |
| `node scripts/health-check.mjs http://localhost:4173` | Zero-cost operational probe (pages, manifest hashes, FHE manifest, chain 97 RPC) | Pass, exit 0; failure simulation exits 1 |
| Baseline before changes | Same suites on unmodified `9bdcdb3` | 16 contract, 25 reference passing; product-check PASS 1440/390/320; product-boundaries PASS 320/390/1440 |

**Regression notes**

- No contract, deployment, reference-model or test file was modified. All 16 contract tests and 25 reference tests are unchanged from baseline.
- The three browser scripts were updated for the separated IA. Every original assertion is retained; assertions that used to find everything on `/` now find the demo on `/`, receipts on `/evidence`, and the workspace on `/app`.
- **Execution note:** running `npm test` concurrently with the browser suites on this machine produced three `CleartextErrorStartTimestampInFuture` failures in FHEVM mock user-decryption calls (13 passing, 3 failing). Re-running `npm test` alone passed 16/16, and the baseline passed the same way. This is a timing sensitivity in the mock test harness under CPU contention, not a contract change; run the contract suite sequentially.
- A Lighthouse run on `/evidence` caught one contrast defect (the dark history card’s large serif figure inherited ink text on the night background). Fixed (`history .big` is now white); re-audit returned Accessibility 100. The project’s own contrast loop did not cover `div.big`, which is why the external audit was useful.

## 2. Accessibility assessment

| Check | Result |
|---|---|
| Semantic landmarks (`header`, `nav[aria-label]`, `main#main`, footer), `lang="en"` | Present on all 6 pages |
| Exactly one `h1` per page; heading order | Verified by `redesign-check.mjs`; Lighthouse `heading-order` passes after footer headings were changed to `h3` |
| Skip link is the first Tab stop, becomes visible on focus, moves focus to `#main` | Verified on all pages |
| Visible focus ring (`:focus-visible`, 3 px `#1b4fd6`, 3 px offset) | Present on links, buttons, inputs, selects, summaries |
| Labels and accessible names | Demo inputs have aria-labels; workspace selects/inputs are label-wrapped with aria-labels; icon-only controls include text or `aria-hidden` glyphs |
| Status announcements | `role="status"` / `aria-live="polite"` on demo summary, round readout, transaction output, wallet state, engine status; `role="alert"` on demo validation |
| Controlled values and errors | `aria-invalid` per field, error message text, recovery guidance in transaction output |
| Tables | Header cells with `scope`, captions, totals in `tfoot`; wide tables become horizontally scrollable regions on small screens and labelled blocks (technology, claim tables) under 980 px |
| Diagrams | Every SVG has `role="img"`, `aria-label` or `<title>`/`<desc>`; numbers are repeated in text/tables |
| Colour contrast | Scripted contrast pass over text-bearing elements on all six pages: 0 failures at 4.5:1 (3:1 large). Lighthouse Accessibility 100 on home, app, evidence |
| Reduced motion | `prefers-reduced-motion` disables transitions/animations; hero shows netted state without motion; verified in `redesign-check.mjs` |
| Touch/keyboard | Segment switches and area actions are real buttons; minimum 44 px targets on primary controls; workspace area buttons 48 px |
| **Not verified** | No manual screen-reader session (NVDA/JAWS/VoiceOver) was run; SVG `<text>` colours are not covered by the DOM contrast loop; colour-vision simulation was not performed. Marked unverified, not passed. |

## 3. Performance assessment (measured)

### Lighthouse 12.2.1 — system Chrome headless, local static preview (`localhost:4173`, no compression, no cache headers)

| Page | Form | Performance | Accessibility | Best practices | SEO | LCP | TBT | CLS |
|---|---|---:|---:|---:|---:|---|---|---|
| `/` | Mobile (default throttling) | **98** | **100** | **100** | **100** | 1.8 s | 130 ms | 0 |
| `/` | Desktop preset | **94** | **100** | **100** | **100** | 1.9 s | 220 ms | 0 |
| `/evidence` | Mobile | **83** | **100** | **100** | **100** | 3.7 s | 0 ms | 0.017 |
| `/app` | Mobile | **76** | **100** | **100** | **100** | 4.1 s | 310 ms | 0.003 |
| `/app` | Desktop preset | **81** | **100** | **100** | **100** | 4.2 s | 130 ms | 0.019 |

Conditions and remaining findings:
- The preview server used for the audit did not compress responses or set cache lifetimes. Lighthouse therefore lists `uses-text-compression` (≈76 KiB) and `uses-long-cache-ttl`; Vercel static hosting compresses and caches these assets. These two findings are preview-server artifacts, not site defects.
- Homepage remaining opportunity: 23 KiB unused CSS (one shared stylesheet for six pages) and sub-second FCP (1.5 s throttled mobile). No third-party requests, no render-blocking JS.
- The first measured homepage run scored Performance 75 with TBT 1,110 ms because the hero auto-switched at 1.3 s and triggered a long style/layout task under throttling. Removing the automatic switch (the transformation is now user-initiated; reduced-motion visitors see the netted state immediately) raised Performance to 98 and reduced TBT to 130 ms.
- `/app` scores lowest: it eagerly loads viem plus the artifact ABI (≈376 KB JS) so it can read chain 97 immediately, and the Lighthouse run had to wait for the public RPC before the round status settled. It remains usable and accessibility-perfect, but further code-splitting (deferring viem until after first paint) is the clear next optimisation. Not done in this pass to avoid destabilising the verified wallet flows.
- `/evidence` loads 368 KB JS (viem) only for the optional read-only chain-status check. A future improvement is to load that client on button click.

### Playwright measurement (local server, unthrottled desktop Chrome)

| Page | Viewport | FCP | LCP | CLS | Requests | Transfer | JS / CSS / fonts |
|---|---|---|---:|---:|---:|---:|---|
| `/` | 1440 | 1,092 ms* | 1,092 ms* | 0 | 5 | 186 KB | 7 / 53 / 84 KB |
| `/` | 390 | 892 ms* | 892 ms* | 0 | 5 | 186 KB | 7 / 53 / 84 KB |
| `/app` | 1440 | 416 ms | 416 ms | 0.023 | 12 | 536 KB | 376 / 53 / 84 KB |
| `/evidence` | 1440 | 364 ms | 364 ms | 0.003 | 5 | 517 KB | 360 / 53 / 84 KB |
| `/protocol`, `/docs`, `/about` | 1440 | 288–416 ms | 288–416 ms | < 0.05 | 4 | 151–156 KB | 0 / 53 / 84 KB |

\*First run included the hero auto-transition; the later build (no auto-transition) was re-measured by Lighthouse, not by this script. Numbers are full-precision in `performance-playwright.json`.

**Performance summary:** the public homepage is lightweight (no external requests, no third-party scripts, 7 KB JS, two local fonts) and scores 94–98 performance with 100 in the other three categories. The workspace and evidence pages carry viem and are heavier; their remaining headroom is documented above rather than claimed as resolved.

## 4. Functional acceptance against the 20 mandatory criteria

Status values: **Verified** (automated or directly checked in this session), **Partially verified** (the part checked is named; a material part remains unverified), **Unverified**.

| # | Criterion | Status | Evidence / caveat |
|---|---|---|---|
| 1 | First-time visitor can identify ClearZero’s purpose within five seconds | Partially verified | Hero category (“Confidential multilateral clearing”), headline, lede and figure are visible in the first viewport at 360–1920 px; no timed human usability test was run. |
| 2 | Visitor can explain the financial problem and solution after browsing the homepage | Verified (content) | Problem statement with worked 270 vs 20 comparison, four-step mechanism, resilience timeline, confidentiality comparison; assessed editorially. |
| 3 | Visitor can explore clearing mechanism without connecting a wallet | Verified | Homepage demo, presets, toggles, evidence, protocol, docs, about load with zero FHE requests; `product-check.mjs`, `redesign-check.mjs`. |
| 4 | Demonstration produces mathematically correct results | Verified | Compared with `reference/model.mjs` for 10 input sets, plus shortfall/ready/settled path and validation; reference suite 25/25. |
| 5 | Verified evidence distinguishable from illustrative scenarios | Verified (content review) | “Verified on testnet” band vs “Illustrative fixture” / “Local calculation” / “Synthetic round” tags; evidence page separates recorded execution, reproducible checks and legacy archive. |
| 6 | Testnet limitations accurately disclosed | Verified | Hero disclosure, footer disclosure on every page, about limitations, protocol scope, integration statuses. |
| 7 | Application retains all previously verified supported workflows | Partially verified | Code paths and UI for all 17 operations preserved and reviewed; read paths, Tidepool mode, treasury and funding pages exercised in browser tests. **No funded on-chain write was re-executed** (authorization required); wallet-signing paths are verified by code review and the existing contract tests only. |
| 8 | Existing confidentiality boundaries remain intact | Verified (review) | No change to contracts, ACL logic, decryption permits or FHE code; workspace displays only public round fields; decrypted values appear only in the session status area; no new storage, logging or analytics. |
| 9 | No previously passing tests regress without documented justification and resolution | Verified | 16 contract + 25 reference pass; browser suites green. Test-script selector/path updates and the mock-timing note are documented above. |
| 10 | All primary navigation paths function | Verified | 153 internal links + fragments resolve; 404 page; legacy `#case`/`#live` redirects. |
| 11 | All actionable controls perform advertised functions | Partially verified | Demo, presets, toggles, area action buttons, mobile nav, wallet states and read actions verified in browser. On-chain write controls and the disposable trial were not executed with funds; wallet interactions verified only up to the missing-wallet/explicit-prep state. |
| 12 | Mobile and desktop experiences polished | Verified | Screenshots at 1440 and 390 for six pages; no horizontal overflow at 360, 390, 768, 1024, 1440, 1920; Lighthouse mobile runs 100 accessibility. |
| 13 | No unexplained placeholders, dead links or unfinished sections | Verified | Placeholder scan, link/fragment crawl, 404 page; archive tab count and content checked. |
| 14 | Judge can independently verify strongest claims within five minutes | Partially verified | `/evidence` + `/` verification steps give a five-step path and direct links to contract source, key transactions, all receipts and commands; not formally timed with an external judge. |
| 15 | Visual identity distinctive and consistent | Verified (design review) | One editorial design system across six pages and two research pages; captured screenshots; no gradients/glass/3D/stock imagery. |
| 16 | Product no longer feels like a collection of engineering demonstration phases | Verified | Public site and workspace use financial area names; phase wording appears only in the labelled legacy archive and historical documents. |
| 17 | Existing public submission links remain usable | Verified | `/#case` → `/evidence`, `/#live` → `/app`, `?asset=tidepool` on `/app`, `/treasury.html`, `/funding.html`; old hosted URLs and branches are untouched. |
| 18 | Operational sustainability maintained or improved | Partially verified | Static, zero-cost, no database; added `scripts/health-check.mjs` and a scheduled zero-cost GitHub workflow. The workflow has not run on GitHub (branch not pushed) and owner notification delivery via webhook/CI email is untested in this session. |
| 19 | No unnecessary financial expenditure introduced | Verified | No paid services, no new runtime dependencies, no funded transactions, existing hosting model unchanged. |
| 20 | All material limitations documented | Verified | `/about#limitations`, `/protocol`, README disclosure, this document, and the RC document. |

## 5. Independent acceptance perspectives (critical self-assessment)

- **First-time visitor.** The hero now answers *what* and *why* before asking for anything, and the gross→net switch makes the value concrete. Remaining friction: the page is long at mobile widths (≈20,700 px full-page capture) because ten narrative sections are kept; a visitor in a hurry must use the two hero actions or the closing links. The “After netting” figure is not auto-animated on load (a deliberate performance choice); a visitor who never touches the toggle sees only the gross state, though the footer strip still states 270 → 20.
- **Hackathon judge.** `/evidence` and the homepage verification table make the strongest claims checkable quickly: contract, 63 receipts, four shortfall transactions, test counts, and explicit integration boundaries. The weakest point remains the multi-sponsor story: NEAR and Privacy Pools are clearly marked not completed, which is accurate but means only the Zama/BSC track has substantive evidence.
- **Treasury professional.** The financial framing, statement-style tables, shortfall timeline and “settlement waits for the money” narrative speak their language. They would still ask about audit, mainnet, legal settlement finality, FX/multi-currency, intraday liquidity and limits beyond 5 members / 20 obligations — all honestly out of scope and stated as such.
- **Financial infrastructure engineer.** `/protocol` carries the formulas, stage guards and limits; `/docs` lists the contract interface and reproduction commands. The privacy model is explicit about trust assumptions (FHE host, coprocessors, KMS, relayer, RPC). The workspace keeps the original, guarded client logic. They would still need to read `GuardedClearing.sol` for edge cases; the site does not replace it.
- **Mobile user.** No overflow at 360 px; tables scroll horizontally inside their region; the mobile nav is a single scrollable row; hero figure stacks and stays legible; section headings and numeric hierarchy remain clear. Weak spots: the demo positions table requires horizontal scrolling at 390 px to see the last column; the mobile homepage is long; the workspace action panel sits below the content and relies on smooth scrolling (instant under reduced motion).
- **Authorized clearing participant.** The workspace explains each area, preserves every operation, and shows explicit transaction states without claiming success before confirmation. **Critical limitation of this acceptance:** no wallet was connected and no funded testnet transaction was executed in this session (explicitly out of scope without authorization), so the end-to-end write path in the rebuilt UI is verified by code preservation and unit/browser isolation tests, not by a fresh signed run. The existing hosted demo remains the reference for executed writes until the RC preview receives its own funded verification.

## 6. Before-and-after comparison

Baseline captures: `evidence/redesign/baseline/` (root view demo, evidence view, live console at 1440 and 390). After captures: `evidence/redesign/screenshots/` (six pages at desktop 1440 and mobile 390, plus hero and workspace close-ups).

| Dimension | Before (`9bdcdb3`) | After (this RC) |
|---|---|---|
| Public routes | `/` (console with 3 hash views), `/treasury.html`, `/funding.html` | `/`, `/app`, `/protocol`, `/evidence`, `/docs`, `/about` (+ the two research pages); legacy anchors redirect |
| Root first screen | H1 “Keep the books private.”, demo and live-console navigation | Category + “Settle the difference, not the debt.” + lead explanation + mechanism figure with `270 → 20` + two CTAs + testnet disclosure |
| Financial narrative | Demo, receipts and console interleaved | Ten-section story: problem → demo → evidence → mechanism → confidentiality → resilience → technology → verification → closing |
| Root JavaScript | `app.js` graph with viem/wallet modules and FHE dynamic import graph (≈376 KB JS available on the root route) | 7 KB `home.js`, no viem, no FHE requests; demo runs the reference model |
| FHE downloads before intent | Home loaded wallet modules; live view could start preparation from nav | Zero FHE requests on `/` and on `/app` load; explicit *Prepare encryption* |
| Evidence | Receipt card inside console case view; dense unlabelled hashes | Dedicated `/evidence`: claim table, shortfall transaction timeline, round cards with all 63 receipts, deployment record, balances, test baseline, integration evidence, legacy archive |
| Workspace terminology | Phase II / III / IV-B / I labels; role-grouped raw select | Eight financial areas + sticky wallet/action panel; every operation preserved; phase labels only in the legacy archive |
| Wallet/transaction feedback | “Receipt 1/0”, disconnect messages | Disconnected / checking / connected / low-gas / wrong-network / unavailable; Awaiting signature → Submitted pending → Confirmed / Failed / Declined / recoverable error |
| Confidentiality explanation | Paragraph in the live view | Interactive public-ledger vs authorized-participant comparison, mechanism cards and explicit public-metadata limits |
| Integrity of financial tooling | Verified contract, 63 receipts, 16+25 tests | Unchanged contracts, receipts, model and tests; same verification commands plus `redesign-check.mjs` and `health-check.mjs` |
| Lighthouse (mobile homepage) | Not measured on baseline in this session | 98 / 100 / 100 / 100 (Perf/A11y/BP/SEO) |
