# Creative directions, selection and design system

## 1. Three directions

Each direction was developed as a coherent desktop + mobile concept with its own palette, type roles, layout logic and diagram language. Direction A was then implemented in the browser and iterated against real rendered captures (desktop 1440 and mobile 390). Directions B and C are recorded here as complete specifications evaluated against the same criteria; they were not implemented, because the selection was made before implementation to avoid mixing styles.

### Direction A — Editorial institutional finance (selected)

- **Idea:** a clearing statement from a serious independent institution, not a software dashboard. The page reads like a well-set financial publication: claims in a serif voice, evidence in tabular figures, diagrams drawn like settlement statements.
- **Desktop concept:** warm ivory page `#f6f3ea`; 74 px header with a compact wordmark (a circle crossed by a horizontal “netting line” and the serif name); asymmetric hero: left editorial headline in three lines with an italic forest-green word, right a bordered statement figure showing the obligation network with a Gross / After netting switch and a `270 → 20 −92.59%` footer strip. Sections separated by single hairlines. The evidence section is a deep forest-night band with a 2×2 metric wall in large serif figures. Tables are financial statements: top rules, tabular numerals, totals double-ruled, captions beneath.
- **Mobile concept:** single column; the hero figure follows the copy; the statement stack is full width; the metric wall becomes one column at ≤430 px; tables scroll inside their own region with a minimum readable width; nav is a single horizontally scrollable row beneath the brand; sticky header remains 2 rows.
- **Diagram language:** participants as outlined circular nodes labelled A/B/C; obligations as curved directed edges with ink pills; net flows as straight forest-green arrows; money in play is the only dark element.
- **Motion:** one meaningful transition — the hero’s gross obligations fade into net settlement flows when the visitor switches; the demo diagram updates instantly; `prefers-reduced-motion` removes transitions and shows the netted state immediately.

### Direction B — Modern financial infrastructure

- **Idea:** precise product-company minimalism in the Modern Treasury / Stripe lineage. Trust through order and restraint.
- **Palette:** white `#ffffff`, neutral `#f5f6f7`, graphite `#111827`, navy `#0b2545`, single action blue `#1f4e8c`, semantic green/amber/red.
- **Type:** one neutral grotesque (system or Inter-class) for everything; 64/40/24/16/14 scale; no serif. Numerals in the same sans, tabular.
- **Layout:** 12-column grid, 1200 px container; centred hero with product preview window; icon-free numbered feature grid in three columns; card-based application with left rail and command bar.
- **Mobile:** centred hero, preview scrolls horizontally inside a frame, feature grid stacks, application uses bottom tabs.
- **Assessment:** very credible, most familiar to enterprise buyers, lowest risk; but close to the category default and less memorable. The card-grid app pattern would also make ClearZero’s statement-style financial data feel like generic admin UI.

### Direction C — Mathematical minimalism

- **Idea:** clearing as a theorem. Nearly monochromatic, diagram-first, austere.
- **Palette:** ink `#101010` on off-white `#f7f7f5`; one signal red `#b3261e` used only for shortfalls; no green.
- **Type:** one geometric sans + monospace for all figures; oversized equation-like headlines; letterspaced caps for labels.
- **Layout:** hero is a full-width, slowly morphing obligation graph with the headline set as an equation (“gross − matched = net”); sections are numbered proofs; the demo is a spreadsheet-like matrix; the app is a monochrome terminal-style ledger.
- **Mobile:** diagram-first with pinch-free simplified graph, vertical proof blocks, matrix converted to a list.
- **Assessment:** most distinctive and strong for engineers; weaker for treasury professionals who expect the visual cues of financial statements; monochrome increases the risk of ambiguous status colours; the terminal aesthetic drifts toward engineering-console territory that ClearZero is trying to leave.

## 2. Evaluation and selection

Scores 1–5 (5 best). Weighted toward what this project needs: clarity, institutional credibility and distinctiveness.

| Criterion | A Editorial institutional | B Modern infrastructure | C Mathematical minimalism |
|---|---|---|---|
| Product clarity | 5 | 5 | 4 |
| Visual distinctiveness | 5 | 3 | 5 |
| Institutional credibility | 5 | 5 | 3 |
| Accessibility (contrast, legibility, motion) | 5 | 5 | 4 |
| Implementation feasibility | 4 | 5 | 3 |
| Responsiveness | 5 | 5 | 4 |
| Brand longevity | 5 | 4 | 4 |
| Memorability | 5 | 3 | 4 |
| **Fit with ClearZero’s evidence (statements, receipts, exact figures)** | **5** | 4 | 4 |

**Selected: Direction A — Editorial institutional finance.** It makes numbers the hero, turns financial statements into the core UI metaphor, is clearly distinct from crypto/SaaS templates, stays fully accessible with one accent and local fonts, and is feasible with the existing zero-dependency static build. It also evolves the strongest parts of the previous ClearZero identity (Newsreader/Public Sans, warm paper, deep green) rather than discarding them, giving continuity with the existing hosted demo.

## 3. Selected design-system specification

### 3.1 Colour tokens (all text pairings used in the UI measured ≥ 4.5:1, or ≥ 3:1 for large text)

| Token | Value | Use |
|---|---|---|
| `--paper` | `#f6f3ea` | page background (warm ivory) |
| `--surface` | `#fffdf7` | sheets, cards, figure backgrounds |
| `--ink` | `#15251f` | primary text, dark pills, active segment |
| `--ink-soft` | `#2b3c35` | body copy in prose/cards |
| `--muted` | `#4a5a53` | secondary text |
| `--faint` | `#5d6b65` | captions, metadata (never below 12 px) |
| `--rule` | `#d8d3c4` | hairlines, table rules |
| `--rule-strong` | `#a3afa7` | input borders, secondary diagram edges |
| `--forest` | `#0d4a38` | primary action, links, flow lines, positive values |
| `--forest-deep` | `#083528` | primary hover |
| `--night` | `#10241d` | evidence band, footer, history card, code blocks |
| `--mint` | `#cfe6dc` | accents and small caps on dark surfaces |
| `--mint-soft` | `#e8f1ec` | selected/tinted section background, callouts |
| `--mint-line` | `#b4d3c5` | borders on tinted surfaces |
| `--gold` / `--gold-soft` | `#7d5d17` / `#f4ecd6` | shortfall, pending, research-only status |
| `--danger` / `--danger-soft` | `#8c2828` / `#f6e4df` | payable amounts, validation errors, failed states |
| `--focus` | `#1b4fd6` | 3 px focus-visible outline (offset 3 px) |

Status is never encoded by colour alone: shortfall/hold uses a distinct glyph (`!`), a gold border and text labels; confirmed uses a check and the word “Settled”/“Confirmed”.

### 3.2 Typography

- **Display serif:** Newsreader 400 (local woff2, 58 KB), `font-display: swap`, preloaded on the homepage. Used for h1, h2, h3, `.big`, `.num`, pull quotes, statement numerals, wordmark. Tracking −0.032 to −0.04 em; `text-wrap: balance`.
- **Text sans:** Public Sans 100–900 variable (local woff2, 27 KB). Body 17 px/1.6; small 13 px; eyebrow 12 px/650/0.16 em uppercase; table headers 11.5 px/0.08 em.
- **Prose measure:** 66–68 ch; hero lede ≤ 58 ch; labels 13 px.
- **Numerals:** `font-variant-numeric: tabular-nums lining-nums` on body; large figures use the serif with tabular lining figures; units are always set in small sans beside the figure (e.g. `20 cUSDCMock`).
- **Fluid scale:** h1 `clamp(2.65rem, 5.6vw, 5.4rem)`; hero h1 `clamp(2.9rem, 5.5vw, 5.3rem)`; h2 `clamp(2rem, 3.5vw, 3.35rem)`; h3 `clamp(1.35rem, 1.9vw, 1.75rem)`.

### 3.3 Spacing, grid and shape

- Container `min(1200px, 100% − 2 × clamp(20px, 4vw, 48px))`; narrow prose 840 px; service pages 880 px.
- Section rhythm `clamp(64px, 8vw, 120px)`; grid gaps 20–72 px; 4/8/12/16/24/32/48/64 scale.
- Radius 2 px on buttons, inputs, sheets and cards; pills only for numeric flow labels inside diagrams and status tags. No large radii, no glassmorphism, no drop shadows on content (only the hero figure’s single elevation).
- Headings follow the document outline: one h1 per page, h2 per section, h3 for sub-blocks; footer column titles are h3 styled as small caps.

### 3.4 Components

- **Buttons:** `.btn` 48 px min-height, 650 weight, 2 px radius, solid forest primary, ghost outline secondary, light/outline-light variants on dark bands; 40 px small variant in dense chrome; every interactive target ≥ 44 px except compact inline controls, which remain ≥ 36–40 px with padding.
- **Segment switch:** bordered inline group with `aria-pressed`; active segment ink background / paper text. Used for Gross/Net views and the confidentiality comparison.
- **Tags:** rectangular 2 px radius, 12 px/600, variants ok (mint), warn (gold), risk (red), night (mint on transparent). One per row except status/context pairs.
- **Statements (`.sheet` + `.ledger`):** bordered sheet with header bar, compare panel, scrollable ledger with right-aligned tabular figures, top rule for headers, bottom rule + bold for totals, caption beneath. Tables live in `.table-scroll` with a 460 px minimum table width on small screens.
- **Financial diagrams:** SVG nodes (38–42 px radius) with serif letters, curved directed edges with `marker-end`, ink value pills, forest net flows. Reduced-motion alternative always present. Each SVG has `role="img"` and a descriptive `aria-label`/`<title>`/`<desc>`.
- **Forms (workspace & demo):** visible labels above inputs; 44 px controls; `aria-invalid` + `role="alert"` message; help text tied via `aria-describedby`; focus ring on all controls; no floating labels.
- **Feedback states:** status text in `role="status"` with `aria-live="polite"`; transaction states as `data-state` = signing (gold) / pending (mint) / ok (mint, forest text) / err (red); status never disappears without a replacement; copy states what to do next.
- **Workspace shell:** ≥ 1100 px: 198 px section rail, fluid content column, 350 px sticky wallet/action card. 981–1100 px: rail becomes a horizontal chip bar above content + action card. ≤ 980 px: single column, action card follows content and is scrolled into view when an area action is chosen; the rail is a wrapping chip bar.

### 3.5 Responsive behaviour

Breakpoints: 1100, 980, 760, 430 px. Verified widths: 360, 390, 768, 1024, 1440, 1920 px with zero horizontal overflow on all six pages. Hero becomes single-column at ≤ 980 px; steps 4→2→1 columns; comparisons stack; technology and claim tables become labelled blocks (each cell gets `data-label`); metric wall 2×2→1 column at ≤ 430 px; footer 4→2→1 columns. Mobile header: brand + Launch app on row one, scrollable primary nav on row two, sticky.

### 3.6 Motion

- Only meaningful transitions: the hero gross→net transformation (opacity + flow draw, 0.55–1.3 s) and the demo bar widths; plus 0.15–0.18 s control hover/press feedback and smooth in-page scroll.
- No parallax, no scroll-triggered reveals, no looping animation, no animation library.
- `prefers-reduced-motion: reduce` removes all transitions/animations, disables smooth scroll, and shows the hero in its netted state immediately.
- The hero starts on gross obligations and does not auto-animate on load; this removed a 1.1 s blocking task measured by Lighthouse (homepage TBT fell from 1,110 ms to 130 ms).

### 3.7 Writing visual rules

Always: write units (`cUSDCMock`), use ×/→ consistently, label synthetic fixtures, pair every claim with a scope, use “public” / “encrypted” explicitly in confidentiality views, spell out “not a guarantee of savings” where the 92.59% figure appears. Never: use “revolutionary”, “seamless”, “trustless”, “bank-grade”, “audited”, “mainnet”, “production-ready”, partner logos, testimonial quotes, or currency values that imply real assets.
