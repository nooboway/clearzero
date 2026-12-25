# Product research, first-time comprehension findings and Unvibe audit

## 1. Quality definition for this product

**“Reads like a clearing desk's working ledger: a living network of commercial obligations that anyone can read at a glance and turn into a settled position in six clear steps, without a wallet or a manual.”**

Every trade-off below was settled against that line: the network canvas is the anchor, every figure comes from one dataset, and nothing technical appears before it has a financial job.

## 2. First-time walkthrough of the previous release candidate (`clearzero-final-rc.vercel.app`)

Reviewed in a real browser (Chrome, desktop and 390 px mobile) without consulting the technical docs first. Observations:

| Stage | What the user saw | What was missing / confusing |
|---|---|---|
| 1. Homepage | “Settle the difference, not the debt.”, a three-company circular diagram, a “Regional” claim, old three-party demo lower down | The hero still told a three-company story. Real businesses have many counterparties who also owe one another. The “After clearing” figure was a toggle most visitors never pressed. |
| 2. Entering the application (`/app`) | “Clearing workspace”, a round-status chip, a 32-byte round identifier, a “Read round” button, two contract addresses, “Prepare encrypted operations”, a wallet connect button | Nothing said **what ClearZero does**, which business the user was looking at, what that business owed or was owed, or what to do first. The first screen was dominated by contract addresses, a hex round id and wallet/FHE controls. |
| 3. “Understanding the current financial situation” | Stage / approvals / deadline / version readouts for a round | No company, no counterparties, no amounts, no obligations, no net position. “Settled” on a recorded round looked like a status label rather than a financial outcome. |
| 4. “Identifying the next meaningful action” | Eight stacked sections (Overview, Clearing rounds, Obligations, Treasury, Settlement, Reconciliation, Funding routes, Evidence), each a list of operation buttons; a sticky “Financial operation” select with 17 protocol verbs | The actions were protocol verbs — `open`, `propose`, `freeze`, `aggregate`, `net`, `reserve`, `check`, `finish`, `reconcile` — grouped by contract role (Owner / Participant / Relay). A visitor could not tell which step came first, what it would change, or why it mattered. |
| 5. Exploring obligations | Only after choosing “propose”/“inspect”/“approve” in the select and pasting a round ID | There was no ledger of obligations to look at. “Obligations” were rows in a contract mapping, not invoices with debtor, creditor, amount, due date and status. |
| 6. Understanding clearing | Stage names, help text, and a “Net liquidity” description in the docs | No clearing calculation was visible before signing. No gross-to-net comparison, no participant positions, no explanation of how a company’s payables and receivables offset. |
| 7. Understanding funding | A “Reserve” operation with a free-text help line | No distinction between required liquidity, available funds and shortfall unless the operator already knew the contract. |
| 8. Understanding settlement | `check` and `finish` buttons | Settlement readiness was not presented; nothing connected funding to a settled financial result. |
| 9. Understanding reconciliation | A “Reconcile” operation that prints decrypted numbers to a status box | No view of what was settled, what was outstanding, or what happened to an individual invoice. |
| 10. Simulation vs live | None — the console was live-only | A first-time visitor met wallet and FHE controls before any product understanding, and there was no populated fictional network to learn on. |

**What already worked and was kept:** the editorial warm-paper typography, forest-green restraint, the verified-evidence band with 270 → 20 and the 12 → +8 recovery, the 63 explorer-linked receipts, the honest integration table, the fast homepage, and the live wallet console’s guards and transaction states.

**Root cause:** the previous application presented the *contract interface* instead of the *financial workflow*. The fix is architectural: a populated, company-centred, network-first demonstration at `/app` backed by a real financial model, with the live console preserved at `/live`.

## 3. Comparable financial products and what was learned

Research method and honesty: directly rendered/observed pages are marked **observed**. Where a vendor site could not be fetched or only exposes marketing navigation in this environment, the point is marked **assumption from domain convention**, not a claim about their interface.

| Source | Access | What was learned / how it applies |
|---|---|---|
| **C2FO** — `c2fo.com/working-capital-solutions/` | **Observed** (fetched page text): product navigation split into Receivables (Early Pay, Instant Pay, FinanceIQ, “Find your customer”) and Payables (Dynamic Supplier Finance, Dynamic Discounting, Supply Chain Finance, Deferred Payments, Working Capital Navigator) | Working-capital software organises around two sides of the same business relationship — what you owe and what is owed to you — and adds tools per side. ClearZero’s obligations ledger and counterparty view adopt that symmetry. C2FO is financing-focused (early payment, discounting); ClearZero is clearing, not financing — this distinction is stated in the Treasury view. |
| **Modern Treasury** — `moderntreasury.com` (observed in the earlier reference study) | **Observed**: “Build products that move money”; accounts, payments, payouts, reconciliation and a ledger in one API | A ledger and reconciliation are first-class product objects, not afterthoughts. Reconciliation in ClearZero is an explicit final step showing the fate of every obligation. |
| **Stripe** — platform infrastructure positioning | **Observed** earlier: category first, concrete capabilities | Name the category plainly on the homepage and lead with the financial outcome. |
| **Partior** — `partior.com` | **Observed** earlier: “Global Liquidity, Redefined”, 24/7 atomic settlement, FX PvP; institutional trust via bank names | Settlement-finality language matters to treasury readers. ClearZero says what settlement actually does (funds move through the clearing treasury, obligations are discharged) and does not claim bank adoption. |
| **Kyriba, TIS, FIS Treasury, SAP Treasury and Risk Management, GTreasury, Coupa Treasury, HighRadius, Taulia** | `kyriba.com` could not be fetched from this environment; the others were not directly rendered in this sprint. **Assumptions from established treasury/AR conventions** are labelled below. | **Conventions assumed, not observed:** a legal-entity/company context selector at the top of the workbench; positions and liquidity first, records second; netting cycles / netting centre with a payment proposal and settlement instructions for intercompany and multilateral netting (in-house banking); exception-driven queues (shortfalls, disputed or unapproved items); drill-down from an aggregate figure to underlying documents; reconciliation of settlement output against source records. These are the conventions ClearZero adopted because they match how treasury and AP/AR teams think — not because any vendor’s screen was copied. |
| **In-house/intercompany netting and multilateral clearing practice** | **Domain convention** | Netting runs in cycles/windows with cut-offs; participants have gross payable/receivable positions and a net position; a netting centre collects net payables and distributes net receivables; exclusions (disputed, not yet due, not eligible) remain outstanding. ClearZero maps exactly onto this model. |
| **DeFi dashboards / treasury dashboards (general)** | **Observed pattern in the market**, deliberately not followed | Sidebar + four KPI cards + chart + table tells nothing about *how* value moves. The Unvibe addendum and the owner both rejected that shape. |

### Weaknesses in comparable products that ClearZero avoids

- **Finance-first framing when the job is settlement.** Taulia/C2FO-style products sell early payment and discounting; a clearing product that borrows that framing would misstate what it does.
- **Record-centred screens before a financial picture.** AP/AR suites often open on queue tables. ClearZero opens on the company’s position inside its network, then exposes the ledger.
- **Opaque cycles and excel-shaped workbenches.** Netting tools often hide the calculation until a proposal is generated. ClearZero shows the calculation in place, step by step, with the arithmetic visible and checks stated.
- **Exceptions as a footnote.** Funding shortfalls and ineligible items are the moments where clearing fails operationally. ClearZero makes the shortfall the blocking event in the lifecycle and makes exclusion reasons explicit.
- **No learning environment.** Enterprise consoles assume trained operators. The demonstration exists so a treasury professional or a first-time visitor can learn the model without touching test funds.

## 4. Unvibe skill — audit and what changed

The `unvibe` skill was loaded before design decisions. Its order of authority is *brief > house rules > design principles > finish defaults*. The brief explicitly requires preserving the editorial warm-paper, forest-green, serif-led institutional identity, so **rule 7’s warm-ground caution is overridden by the brief for the paper background**; every contrast ratio was still measured against WCAG AA. All other rules were applied to the new product UI, and the homepage/secondary pages were cleaned where they conflicted.

### Audit format (`where — rule — what changed`)

| Where | Rule / principle | Finding → change |
|---|---|---|
| `site.css` (hero, page-hero, closing, evidence-band) | 8 — no gradients | `radial-gradient` overlays and decorative rings on the old homepage, page heroes and closing were removed; the closing panel is flat mint. Grep now returns **0** matches for `gradient` in `site.css` and `app.css`. |
| `index.html` (old), `protocol/evidence/docs/about/live.html` | 2 — no eyebrow text | Small uppercase, letter-spaced labels above every heading were deleted (**28 occurrences → 0**); headings stand on their own. |
| Old homepage “how it works” | 10 — no decorative numbering | `01 / 02 / 03 / 04` markers on feature cards removed; the product workflow now uses **1–6 only because it is a real ordered clearing sequence** with state per step. |
| `site.css` `.pullquote`, `.callout`, live `#next` / `#parameters` | 4 — no thick vertical borders on random things | Quote is typographic only (large serif, no left bar); callout blocks use full thin borders and tinted fill instead of side stripes. |
| Old homepage steps / section rules | 5 — unnecessary lines | Decorative rule under step numbers removed; lines remain only where they do a job (tables, ledgers, input borders, step rail state). |
| Old homepage + new `/app` | 11 — restrained primary colour | Forest green marks the primary action, active step, selected node and positive values; body text, most headings and borders are ink/neutral. |
| `app.css` / new `/app` | "dashboard-first" tell | No sidebar, no KPI-card wall, no chart-for-decoration. The network is the primary workspace; financial figures sit in one position panel and one statement band derived from the dataset. |
| `app.css` | motion 9 / 10 | Hover/focus transitions 150 ms; the only movement is view changes and the optional network mode switch; `prefers-reduced-motion` kills transitions. No infinite animation, no parallax. |
| Focus rings | affordance / finish | Automated focus outline on programmatically focused headings removed (`.app-view h2:focus`); real controls keep a 3 px `#1b4fd6` focus-visible ring. `.net-node` uses a visible circle ring on `:focus-visible` instead of the default outline. |
| Copy | template tells | Removed “premium/world-class/seamless/unlock” style wording; the old “Launch app → Launch app” ambiguity is resolved with “Launch app” in the header and “Explore the clearing network” as the hero action. The live page says “Live testnet clearing” in a persistent bar and “not the simulation”. |

### Finishing checks that passed

- **Squint test:** at 1440 px the eye lands on the network and the company name/position; at 390 px it lands on “Clearing workspace” and Corvus’s three figures.
- **Contrast:** scripted pass over all text-bearing elements on the seven public pages reports **0 failures** at 4.5:1 (3:1 large); Lighthouse accessibility 100 on audited routes. The fixed palette lives in `site.css` custom properties.
- **Fonts (updated at the owner’s request):** the owner asked for the typefaces used by [Brace Markets](https://bracemarkets.com/). In a real browser Brace Markets loads **Geist** (display headings), **Inter Tight** (section headings) and **Archivo** (body, navigation, controls). ClearZero now uses the same three families in the same roles, self-hosted from the official Google Fonts distributions (woff2, variable 100–900, `font-display: swap`, preloaded Geist + Archivo, OFL licence texts bundled). This replaces the earlier Newsreader/Public Sans pairing and, as an explicit brief override, takes precedence over Unvibe rule 6’s caution about Archivo; the warm-paper palette and layout system are unchanged. The scripted contrast pass still reports 0 failures and Lighthouse accessibility remains 100.
- **Tap targets:** primary buttons, selects, step buttons and dialogs are ≥ 40–44 px; mobile inputs are 42–44 px.
- **Reduced motion / overflow:** no horizontal page scroll at 320, 360, 390, 768, 1024, 1440 or 1920 px on the seven pages; the network canvas scrolls horizontally inside its own card on phones.
- **Empty, error and edge states:** empty ledger filter result with “Clear filters”; no-counterparty state; invalid amount/date/self-obligation messages next to the field in the dialog; invalid simulated funding inline; blocked settlement explained with the exact shortfall; zero-obligation network handled (reduction shown as “—”); settled obligations locked; duplicate ids rejected.
- **Copy:** no exclamation marks, no “Submit”/“Click here”, one capitalisation style per element type.

### What remains outside the rules’ reach

- Screen-reader manual testing and colour-vision simulation were not performed (automated checks only).
- The established warm paper background is a deliberate, brief-authorized departure from rule 7’s preference for cool grounds.
- The network graph is inherently visual; keyboard and screen-reader users get the same facts through the company selector, position panel, counterparties table and obligations ledger (all tested).

Screenshots used for the audit: `evidence/product-sprint/screenshots/app/` and `evidence/product-sprint/screenshots/widths/`.


## 5. Visual direction sprint (December 2026)

A second design pass followed the typography update. The full record is [VISUAL-REVIEW.md](VISUAL-REVIEW.md); evidence is in `evidence/visual-sprint/`.

- **Quality definition:** "Reads like a clearing desk's working atlas: a dense network of commercial obligations the visitor can read at a glance and turn into a settled position, with the figures doing the talking."
- **Research:** reference board in `evidence/visual-sprint/research/reference-board.md` (screenshots + raw log). Gephi, Sigma.js, Observable/D3, Kumu, Reuters Graphics index, Information is Beautiful, Stripe, Linear, Graphistry and Cytoscape.js were loaded and inspected in Chrome. Financial Times and Bloomberg Graphics returned bot-verification 403 pages and the NYT visual team was unreachable; those were **not** treated as inspected.
- **Three rendered directions** (A Financial Atlas, B Clearing Intelligence, C Financial Transformation) were built from the real 27-company dataset and captured at desktop and mobile; evaluation in `evidence/visual-sprint/directions/evaluation.md`. Selected: **B**, with A's paper sections and C's transformation toggle and proportional bars.
- **Network renderer rebuilt** (`frontend/sim/network.mjs`): deterministic weighted force layout with a reserved clearing bay, volume-sized nodes, amount-weighted directed curved edges, collision-free amount pills and labels, ghost gross obligations in the net state, funding flows to and from the clearing treasury. Any colour amount, width, node size or payer/receiver tint that would leak another party's figures is neutralised in the public-observer and selected-company lenses; tests assert zero amount pills in the public lens.
- **Homepage:** five sections (proposition + 27-company ecosystem, interconnectedness, transformation, confidentiality, verified execution). Captions, company notes and every network render are computed at runtime from `scenario-b.json`; the headline figures are static markup recalculated from the dataset and asserted against the model by `redesign-check.mjs`. Privacy wording corrected: who owes whom is public; amounts and positions are encrypted and permit-gated.
- **Workspace:** one context bar (Viewing as first), one restrained stepper, company as page headline, dark network stage with the position inspector beside it; mobile renders a tall fitted composition (no horizontal graph scrolling).
- **Unvibe execution:** new CSS/HTML scanned for gradients, uppercase eyebrows, middot pills, `transition: all`, infinite animations, shadows on rest; none present; `prefers-reduced-motion` blocks in `network.css` and `home.css`; scripted contrast pass 0 failures on 7 pages.
