# ClearZero — Visual review package

**Sprint:** final visual direction, product clarity and network experience · December 2026
**Base:** `product/commercial-network` (redesign RC `e02fbf5`, typography `77b658b` / `a416172`)
**Hosted preview:** https://clearzero-network-rc.vercel.app
**Evidence:** `evidence/visual-sprint/` (research, directions, before/after sheets, width captures, recordings, Lighthouse, suite logs)

Production was not touched. No contracts changed. No funded transaction was made. No new runtime dependency was added.

---

## 1. What changed, in one screen

| | Previous release candidate | Clearing atlas |
|---|---|---|
| Homepage above the fold | 10-company network inside a card, five KPI cells beneath it, copy explaining Corvus and the protocol | Full night-field hero: headline, three figures ($6,643,500 → $3,382,000 → 49.09%), primary action, and the 27-company network as the visual anchor. No protocol vocabulary above the fold. |
| Homepage length | Nine sections including a technology matrix and a verification checklist | Five narrative sections: proposition, commercial interconnectedness, transformation, confidentiality, verified execution — plus closing invitation. Technical detail lives on `/protocol`, `/evidence`, `/docs`, `/about`. |
| Network | Ring-seeded force layout, uniform pale field, 2-letter dots, arrows inside a bordered white card | Deterministic weighted layout: clusters form from obligation weight, node area follows gross volume, curved directed edges with amount weighting and collision-free amount pills, a reserved clearing bay in the centre, label placement that avoids nodes and the bay. Dark stage version is the signature. |
| Net state | Hub replaced the graph, positions jumped | Same node positions; gross edges fade to a ghost (still outstanding); the treasury appears in the reserved bay; 17 payer flows and 10 receiver flows draw in and an explicit "gross obligations remain outstanding until settlement" caption explains it. |
| Workspace | Three stacked control rows, 6 step cards + 4 tool buttons, 10-node network in a small light card, inspector card the same size | One slim context bar (Viewing as first), one restrained stepper, company name as the page headline, dark network stage taking the main column, warm-paper position inspector beside it. |
| Privacy wording | "…without every other company seeing which suppliers it uses…" | Corrected on the homepage and in the workspace confidentiality view: who owes whom is public; amounts and positions are encrypted and permit-gated. |
| Mobile network | Desktop graph forced into a horizontally scrolling box (`min-width: 720px`) | A separate tall composition (640 × 840 viewBox): the whole 10-company network fits the stage, labels sized for touch reading, inspector and relationship table below. |

---

## 2. Visual research (what was actually inspected)

Full board: `evidence/visual-sprint/research/reference-board.md` · screenshots in `research/` · raw log `research/research-log.txt`.

Loaded and inspected in Chrome: **Gephi, Sigma.js, Observable, D3 force, Kumu, Reuters Graphics (index), Information is Beautiful, Stripe, Linear, Graphistry, Cytoscape.js**.
Blocked / unreachable and **not** treated as inspected: **Financial Times** (403 bot check), **Bloomberg Graphics** (403), **The New York Times** visual team (not reachable).

Key lessons applied: a dark, calm field lets a dense graph be the hero (Gephi); size and distance must encode financial weight (D3 force model); the transformation is the story, not the topology alone; one plain promise in large type before any technical word (Stripe); an inspector beside a network beats cards below it (Kumu); quiet chrome lets figures dominate (Linear). WebGL / Graphology (Sigma.js) was evaluated and rejected for 10–100 nodes: a deterministic in-house SVG layout has zero dependency cost, full text accessibility and 100-company renders in ~145 ms.

## 3. Three rendered directions

Each was built with the real 27-company dataset and model at 1440 × 950 and 390 × 844 (`evidence/visual-sprint/directions/`): **A — Financial Atlas** (warm-paper editorial), **B — Clearing Intelligence** (night-field network with contextual inspector), **C — Financial Transformation** (headline plus before/after toggle and proportional bars). Comparison table and verdict: `directions/evaluation.md`.

**Selected: B as the base, with A's editorial paper sections for the explanatory middle and C's transformation toggle and bars for section 3.** B gave the network the strongest stage and made the figures peers of the headline; C made the clearing result an interaction; A kept the paper register for the commercial-network and privacy explanations. The workspace follows B directly.

## 4. The network as signature

- **Layout:** deterministic weighted spring/repulsion with golden-angle seeding, a reserved rectangular clearing bay, overlap relaxation, then a uniform fit to the canvas. Same dataset + size → same coordinates. Cached per dataset/size.
- **Meaningful marks:** node radius ∝ √(gross volume); spring rest length and strength ∝ √(obligation weight), so commercial clusters emerge. Edge width ∝ √(amount) in the educator lens.
- **State A — ecosystem:** 27 companies and 167 obligations in the homepage hero (gross view); all edges drawn, selected/hovered ones promoted.
- **State B — company focus:** homepage section 2 lets any node or the "View another company" list change the selection; the note shows pays / is owed / net position / counterparties and links straight into `/app?scenario=network-b&company=…`. In the workspace, focus mode dims non-neighbours and keeps the wider network visible.
- **State C — relationship focus:** clicking an edge opens the relationship card with invoices, amounts, eligibility and status; the graph dims everything else.
- **State D — clearing transformation:** homepage section 3 and the workspace "Net settlement positions" toggle. Gross edges become ghosts; the clearing treasury appears; flows draw in once (0.7 s, no loop). Netting is described as offsetting what must be funded — obligations are discharged only at settlement.
- **State E — settlement and reconciliation:** the workspace continues to drive the same renderer from live simulation state (eligible → settled, shortfall → funded); the net state reflects settled rows and the reconciliation view explains outcomes.
- **Animation:** only the net flows (stroke draw) and the hub fade-in, plus a width transition on the homepage bars; everything static-equivalent under `prefers-reduced-motion: reduce`.
- **Privacy masking:** in the public-observer lens every edge is the same width, nodes are the same size, no pills, no payer/receiver tint, no amount tooltips. In the selected-company lens only the selected company's edges/nodes carry weight, size or amounts; other companies' positions and edge weights are neutralised. This was a real privacy correction, not just copy.

## 5. Homepage (five sections)

1. **Proposition + ecosystem** — *Settle the difference, not the debt.*; three figures; *Explore the clearing network* → `/app`; *Live testnet clearing* → `/live`; 27-company hero with gross ↔ net toggle and caption.
2. **Interconnectedness** — *Every company is both a debtor and a creditor.* 27-company selectable network on paper, side note with figures from the same dataset, integrated totals strip (27 / 167 / $6,643,500 of $10,748,500).
3. **Transformation** — *From $6,643,500 owed to $3,382,000 needed.* Dark stage, toggle, proportional bars, explicit "does not cancel debt" note, 17 / 10 / 102 counters.
4. **Confidentiality** — *The amounts are private. Who is in the network is not.* Concrete distributor situation, two precise lists (public on-chain vs encrypted/authorised), inference limits stated.
5. **Verified execution** — simulation vs testnet separated; 270 → 20 cUSDCMock (92.59% for that fixture), 12 + 8 = 20 reserved, 2 rounds · 63 receipts, 2–5 member / 20 obligation limit; CTAs to `/evidence` and `/live`. Closing invitation.

Captions, the selectable company note and all network renders are computed at runtime from `scenario-b.json` via `computePositions`. The headline figures are static text in the markup and were recalculated from the dataset before being written; `redesign-check.mjs` recomputes the same numbers with the model and asserts every rendered figure, so a dataset change cannot silently drift from the page.

## 6. Workspace (one environment)

- **Navigation hierarchy:** site header → *Open the workspace* (only primary action). Context bar: **Viewing as** (company, bordered ink) first, Scenario second, Visibility lens third, window/Reset quiet at the right. Stepper: six numbered steps with state words visually hidden except "Start here" and "Needs funding" (still read by screen readers; the test asserts them). Ledger and context tools sit as quiet links in the same rail. Network-view toggle lives with the stage headline.
- **Financial hierarchy:** company name is the page `h2` headline; position inspector shows payables, receivables, net position (gold for pay / mint for receive), facts, one next-action button. The network is the largest element. Aggregate band and relationships table follow.
- **One workspace:** every clearing step uses the same shell, the same company state and the same dataset; the network view re-renders in the same place after calculation and settlement; "Open next window" returns to the network.
- **Mobile:** context bar stacks with company first; stepper wraps to two lines; stage takes full width with the tall network; inspector follows; tables scroll in their own region; buttons become full width.

## 7. Confidentiality audit

Verified against `protocol.html` §privacy and the contract-facing documentation before rewriting:
- **Encrypted / permit-gated in live:** invoice amounts, each participant's totals and net position, vault balances.
- **Public on-chain:** participating addresses, round membership, who owes whom (direction and counterparties), approvals, timing, stage changes, funding transfers, one feasibility bit.
- **Corrected claims:** the homepage no longer says competitors cannot see which suppliers a distributor uses; the workspace "Why a distributor cares" paragraph now says the network graph is not hidden and only the amounts stay encrypted. Inference limits (small groups, repeated shortfalls, known invoices, funding flows) are stated on both.
- **Visibility lens vs cryptography:** labelled as an educational screen mask, not evidence of cryptographic privacy, on the homepage, in the workspace and in the confidentiality table.
- **Visual encodings:** masked in public and company lenses as described in §4. Tests: public lens yields zero `.net-pill` elements and uniform edges; the company lens keeps only the selected company's amounts.

## 8. Live experience continuity

- Live notice bar and the simulation/live separation are unchanged, and all 17 operations and guards are untouched.
- Added one accurate bridge under the live lede: the same financial sequence carries over; a live round holds 2–5 members and up to 20 obligations; amounts and positions are encrypted and decrypted only with a signed permit; none of the simulated networks appears on the page.
- No synthetic figure is shown in live mode. Live screenshots are in `after/10-live-workspace-1440.png`.

## 9. Before-and-after evidence (directly comparable)

Sheets in `evidence/visual-sprint/compare/` (before = commit `e02fbf5`, after = this sprint; same 1440 × 950 or 390 × 844 viewport):

1. `01-homepage-above-fold.png`
2. `02-homepage-commercial-network.png`
3. `03-application-first-screen.png`
4. `04-entire-network.png`
5. `05-company-focus.png`
6. `06-relationship-inspection.png`
7. `07-clearing-transformation.png`
8. `08-treasury-shortfall.png`
9. `09-settlement.png`
10. `10-reconciliation.png`
11. `11-live-workspace.png`
12. `12-mobile-home.png` and `13-mobile-app.png`

Raw sets: `before/` (14 captures) and `after/` (31 captures + full pages). Width gates in `after/`: homepage and app at **1920, 1440, 1024, 768, 390, 320** (`15-home-*`, `16-app-*`), inspected for overflow, label collisions and composition; the only overflow found during the sprint (390 px homepage, caused by SVG `overflow: visible` in a grid track) was fixed and covered by the responsive test.

**Recordings** (`evidence/visual-sprint/recordings/`, WebM): `network-interaction.webm` (selecting companies on the homepage network, view list, workspace focus), `gross-to-net.webm` (hero and transformation toggles).

## 10. Unvibe execution evidence

Loaded and executed in audit + build mode; record extended in `PRODUCT-RESEARCH.md` §4.

- **Quality definition:** "Reads like a clearing desk's working atlas: a dense network of commercial obligations the visitor can read at a glance and turn into a settled position, with the figures doing the talking."
- **Fonts:** Geist / Inter Tight / Archivo — an explicit owner override of rule 6 (same families as bracemarkets.com), self-hosted variable woff2 with OFL texts.
- **Palette:** existing ClearZero tokens; night field `#0b1f18`, mint `#cfe6dc`, gold `#e9d7a8`; all text pairs pass the scripted contrast pass (0 failures on 7 pages). Gold-on-night and mint-on-night are far above AA; meaning is never carried by colour alone (labels, captions and figures repeat it).
- **Greppable checks on new source (`home.css`, `network.css`, `app-workspace.css`, `index.html`):** no gradients, no `background-clip: text`, no uppercase eyebrows, no middot pills, no `transition: all`, no infinite animations, no shadows on resting elements, no icon cards; `prefers-reduced-motion` blocks present in `network.css` and `home.css`.
- **One live thing:** the network itself — select companies on the homepage, toggle gross ↔ net in two places and in the workspace; works from the keyboard (nodes are focusable buttons, Enter/Space selects) and has text alternatives.
- **What was removed:** the technology matrix, 5-item verification checklist, KPI "strip" cards, decorative gold stat cells, the 6-box step card grid and the three competing navigation rows on the workspace first screen.

## 11. Independent design review

To be completed from the reviewer's response on the hosted preview — see §13 for the record and fixes.

## 12. Acceptance results

- **Local suite:** `node scripts/verify-suite.mjs` → **11/11 stages passed** on the final code (`evidence/visual-sprint/local-suite-final/suite-summary.json`): compile, contract tests (16), reference/model tests (38), build (67 artifacts), release integrity, product-check, product-boundaries, redesign-check (9 checks incl. contrast 0 failures, links 175, widths 360–1920), product-app-check (all scenarios incl. 100-company stress), accept-browser, degradation-check.
- **Financial correctness:** homepage and workspace figures are recomputed from the datasets in `redesign-check.mjs` (27 orgs / 167 obligations / 102 eligible / $6,643,500 → $3,382,000 / 49.09% / Tarnwell $347,500 / $948,500 / $601,000; and the 10-company scenario $825,000 → $432,000 / 47.64% / Corvus $200,000 / $145,000 / $55,000). The independent reference model tests are untouched and pass. One test was deliberately replaced: the old assertion that the mobile network scrolls horizontally inside its card now asserts the taller composition fits the stage (the brief forbids a shrunken desktop graph in a scroll box).
- **Performance (local preview, uncompressed, Lighthouse 12.2.1, 3-run medians where noted):**

| Route | Performance (runs) | A11y | Best practices | SEO | LCP | TBT | CLS | Transfer | Runs |
|---|---|---|---|---|---|---|---|---|---|
| `/` | **91** (91/91/91) | 100 | 100 | 100 | 3.02 s | 0 ms | 0.044 | 311 KB | 3 |
| `/app` | **92** (92/92/78) | 100 | 100 | 100 | 2.63 s | 114 ms | 0.003 | 327 KB | 3 |
| `/live` | **94** | 100 | 100 | 100 | 2.55 s | 0 ms | 0.001 | 236 KB | 1 |
| `/evidence` | **97** | 100 | 100 | 100 | 2.26 s | 0 ms | 0 | 219 KB | 1 |

  Recorded honestly: the homepage LCP (3.02 s) is above the 2.5 s "where practical" target on this local server because the hero network is rendered from a 51 KB dataset after script load; accessibility, best practices and SEO stay at 100. The previous local medians were home 95 / app 94. Files: `lighthouse/`.
- **Scalability:** stress scenario (100 companies, 1,022 obligations) renders and computes within the app-check time budget (~145 ms reported in the product-app log); 100-company SVG uses uniform small nodes, no letters, labels only for the selected company.
- **Accessibility:** skip link, single h1, landmarks, visible focus, `aria-pressed` on toggles, `aria-live` captions, keyboard-operable network nodes, reduced-motion parity; scripted contrast 0 failures.
- **Release identity:** code commit and hosted deployment recorded in `PRODUCT-RELEASE-DECISION.md` after deployment; docs/evidence commit follows.

## 13. Independent design review record

To be completed.

## 14. Final acceptance questions

1. **Does the homepage communicate the commercial problem within seconds?** Yes — headline, one sentence and three figures in the first screen; the network shows the many-to-many debt.
2. **Is the network visually distinctive?** The night clearing atlas with weighted clusters, amount pills and a reserved treasury bay is not a template pattern; before/after sheet 01 shows the distance from the previous card-in-hero.
3. **Does it communicate many-to-many interconnectedness?** 27 companies, 167 directed obligations, 17 net payers and 10 net receivers, all derived from the dataset; arrows run in every direction between commercial clusters.
4. **Does the transformation explain the product without extensive text?** Toggle a single control: gross edges fade to ghosts, the treasury appears, flows draw in, bars show 49.09% less liquidity, with a one-sentence caption.
5. **Is the application immediately understandable?** On entry: who you are viewing, their name as headline, the network, payables, receivables, net position and one "Check eligibility" action.
6. **Is the selected company's financial position obvious?** Yes — large aligned figures in the inspector and the selected node highlighted in the stage; selecting on the homepage updates the side note.
7. **Have competing navigation layers been resolved?** Yes — one header, one context bar, one stepper with quiet tool links beside it, stage-local view toggle.
8. **Does the mobile experience feel intentional?** The network is a tall composition that fits the stage, company selection comes first, inspector and tables stack below; no horizontal scrolling of the graph.
9. **Are confidentiality claims accurate?** Yes — corrected and aligned with the documented contract privacy model: who owes whom is public; amounts, positions and balances are encrypted and permit-gated; lens masking is labelled educational.
10. **Is live execution clearly distinguished from simulation?** Yes — dark demonstration bar on `/app`, separate `/live` page with its own notice and bridge text, no synthetic figures in live.
11. **Is the new design demonstrably stronger than the previous release candidate?** The 13 comparison sheets are the evidence; the most visible gains are the hero (network scale 10 → 27, integrated figures), the workspace first screen and the mobile network.
12. **Would this interface remain compelling without any reference to blockchain or FHE?** Yes — the first three sections mention neither. The proposition, the network and the transformation are a financial product argument on their own; the technology only appears as the confidentiality mechanism (section 4) and the verified testnet record (section 5).
