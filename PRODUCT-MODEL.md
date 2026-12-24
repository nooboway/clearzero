# ClearZero commercial clearing product model

## 1. What ClearZero is

ClearZero is confidential multilateral clearing infrastructure. It reduces the liquidity a network of businesses needs in order to settle eligible interconnected obligations, while keeping amounts confidential within the privacy boundaries demonstrated by the live protocol.

It is not a wallet, payment gateway, lender, invoice-financing product, debt-forgiveness scheme, token dashboard or FHE demonstration. The product is the financial workflow: **establish obligations → check eligibility → calculate net positions → fund the allocation → settle → reconcile**. The blockchain and cryptography are how the live mode executes that workflow privately.

Two operating modes, clearly separated:

| | Demonstration (`/app`) | Live testnet clearing (`/live`) |
|---|---|---|
| Data | Fictional deterministic datasets | On-chain state on BSC testnet 97 |
| Money | Simulated integer-cent USD balances | Synthetic cUSDCMock test assets |
| Wallet | Never required; none loaded | Required to sign; reading is wallet-free |
| Cryptography | None; screen-level visibility lens is educational | Zama FHE, ACL, signed decryption permits |
| Scale | 10–100 companies, 39–1,000+ obligations | Contract limits: 2–5 members, ≤20 obligations per round |
| Code loaded | `model.mjs`, `network.mjs`, `app.js` — no viem/ABI/FHE | `workspace.js` + on-demand `chain.js` and FHE SDK chunk |
| Boundary | Zero external requests; cannot sign or transact | Separate bundle and page; never shows synthetic data |

The live workspace was moved from `/app` to `/live`. `/#live` now resolves to `/live`, `/#case` to `/evidence`, and historical Tidepool mode to `/live?asset=tidepool`. All 17 default-mode wallet operations and both Tidepool-only operations are unchanged.

## 2. Users and perspectives

- **Corporate participant** — selects its company in “Viewing as”, sees what it owes and is owed, its net position, its window requirement, its simulated treasury balance and, after settlement, its own movements. Its obligations and counterparties are one step away.
- **Clearing coordinator** — uses the network view, eligibility view and clearing statement to see participants, included/excluded obligations, liquidity requirement, treasury readiness and settlement progress across the network (educator lens).
- **Auditor / reviewer** — uses Reconciliation, the obligations ledger and Evidence to trace an individual invoice from inclusion to settlement, and the live `/evidence` page for recorded on-chain execution.

These are product perspectives, not contract roles. The live contract has its own roles (any named member may `open`; the round owner alone may `freeze` and `check`; any address may relay `aggregate`, `net`, `finish`, `cancel`). The simulation does not change contract authorisation.

## 3. Financial data model (simulation)

All amounts are **integer USD cents** validated as safe integers; sums stay far below `Number.MAX_SAFE_INTEGER` (worst case 1,022 obligations × 4×10¹¹ cents), so arithmetic is exact. User-entered amounts are parsed from strings (`parseAmountToMinor`), never through floating point.

| Entity | Fields |
|---|---|
| Dataset | `id`, `name`, `description`, `fictional: true`, `currency: "USD"`, `window`, `organizations[]`, `obligations[]`, `treasury{orgId: cents}`, `settlements[]`, `defaultCompany` |
| Organization | `id`, `name`, `short`, `sector` |
| Obligation | `id`, `debtor`, `creditor`, `amount` (cents), `currency`, `issueDate`, `dueDate`, `reference`, `description`, `approval` (`approved` \| `pending` \| `disputed`), `excluded` (ring-fenced), `settled`, `settledWindow` |
| Clearing window | `id`, `label`, `cutoffDate`, `settlementDate`, `status` (`open` \| `settled`) |
| Position (derived) | `payable`, `receivable`, `net = receivable − payable`, `netPayable = max(0, −net)`, `netReceivable = max(0, net)`, obligation counts, counterparties |
| Settlement record | `id`, `windowId`, `label`, `cutoffDate`, `settlementDate`, `gross`, `netLiquidity`, `reduction`, `reductionBps`, `obligationIds[]`, `positions[]` snapshot (with counts), `movements[{id, paid, received, net, before, after}]`, `totals` |

### Eligibility rule (simulation policy)

`eligibilityOf(obligation, window)` returns the first matching reason:

1. `settled` → excluded (or “settled earlier” if from another window)
2. `approval === 'disputed'` → excluded — Disputed
3. `approval === 'pending'` → excluded — Pending approval
4. `excluded === true` → excluded — Ring-fenced
5. `dueDate > window.cutoffDate` → excluded — Not yet due
6. otherwise → **eligible**

The rule is an explicit simulation policy so its effect can be seen and tested. It does not assert that any invoice may legally be offset. Excluded obligations remain outstanding and are re-tested when the next window opens; settled obligations never re-enter.

### Calculations

For each company *i*: `payables_i = Σ eligible outgoing`, `receivables_i = Σ eligible incoming`, `net_i = receivables_i − payables_i`, `netPayable_i = max(0, −net_i)`, `netReceivable_i = max(0, net_i)`.

For the network: `gross = Σ included amounts`, `netLiquidity = Σ netPayable_i`, `reduction = gross − netLiquidity`, `reductionBps = round((gross − netLiquidity) × 10000 / gross)` (null when gross = 0), displayed as `(bps/100).toFixed(2)%`.

### Invariants checked on every calculation (throw on violation)

- total eligible payables = total eligible receivables = gross
- Σ net_i = 0
- Σ netPayable_i = Σ netReceivable_i = netLiquidity
- every obligation counted once; unique ids; no self-obligations; debtor and creditor exist; positive integer amounts
- settled obligations cannot be edited or removed; a window cannot be settled twice; `settleWindow` rejects a shortfall (`code: 'SHORTFALL'`) without mutating the dataset.

### Treasury and settlement architecture (mirrors the live vault, no invented bilateral flows)

Each company has a simulated treasury balance. A net payer’s requirement is its `netPayable`; a shortfall is `max(0, netPayable − available)`. Settlement is allowed only when every net payer is funded and the positions have been calculated. Settlement marks included obligations settled, debits each payer’s net payable, credits each receiver’s net receivable (total simulated treasury funds are conserved), appends an immutable settlement record with a positions snapshot, and locks those obligations. The “After clearing” network shows net payers funding a central **clearing treasury** and the treasury crediting net receivers — the same structure as the live vault. **No direct company-to-company payments are modelled.**

“Add simulated funding” increases a company’s simulated balance only and is labelled as simulated. ClearZero does not lend or finance participants.

### Lifecycle state machine (`frontend/sim/app.js`)

`Review network` (initial; any company/scenario) → `Check eligibility` → **Calculate net positions** sets `calculated = true` and shows the clearing statement → `Fund treasury` (shortfall rows expose simulated funding; readiness re-derived from the dataset) → `Settle` (button enabled only when calculated, funded and unsettled) → `Reconciliation` (record, movements, obligation outcomes) → **Open next clearing window** (cut-off +7 days, new window id, `calculated = false`, outstanding obligations re-tested, settled ones stay settled) → **Reset demonstration** restores the pristine clone. Editing/adding/removing an obligation invalidates `calculated` and all figures recompute from the dataset. State is in memory only; nothing is written to browser storage, and reset is deterministic.

### Privacy lens (educational, not cryptography)

`Educator — all data` shows the whole simulated dataset; `Selected company` shows only that company’s amounts and masks other companies; `Public observer` hides all amounts and keeps direction, counts and status. The UI states on every relevant view that this masking is educational and that real privacy comes from the live FHE implementation. The omniscient network view is explicitly labelled an educational view of a fictional dataset.

## 4. Deterministic datasets (`frontend/sim/data/`, generated by `scripts/sim-datasets.mjs`)

A coherent fictional healthcare-supply ecosystem (manufacturers, distributors, pharmacy groups, hospital networks, logistics, packaging, laboratories, equipment and business services). Names are invented. Scenario A is hand-authored with exact relationships; B–D, custom-start and stress come from `generateNetwork({seed, orgCount, obligationCount})` with a seeded PRNG (mulberry32), so the same inputs always produce byte-identical datasets; `reference/sim-model.test.mjs` verifies this.

| Dataset | File | Companies | Obligations | Total outstanding | Eligible | Excluded | Eligible gross | Net liquidity | Reduction | Treasury shortfall | Default company |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| A Regional healthcare network | `scenario-a.json` | 10 | 39 | $825,000.00 | 39 | 0 | $825,000.00 | $432,000.00 | 47.64% | $0.00 | Corvus Distribution (pays $200,000.00, receives $145,000.00, net pays $55,000.00) |
| B Complex regional network | `scenario-b.json` | 27 | 167 | $10,748,500.00 | 102 | 65 | $6,643,500.00 | $3,382,000.00 | 49.09% | $0.00 | org-001 |
| C Treasury shortfall | `scenario-c.json` | 12 | 52 | $2,816,000.00 | 34 | 18 | $1,724,500.00 | $888,500.00 | 48.48% | $33,000.00 (two payers: $25,000 + $8,000) | org-006 |
| D Partial eligibility | `scenario-d.json` | 10 | 47 | $2,914,500.00 | 29 | 18 | $1,745,500.00 | $831,000.00 | 52.39% | $0.00 | org-010 |
| Custom network (initial) | `custom.json` | 6 | 16 | $945,500.00 | 13 | 3 | $814,000.00 | $323,000.00 | 60.32% | $0.00 | org-001 |
| Stress network | `stress.json` | 100 | 1,022 | $63,164,500.00 | 691 | 331 | $42,650,000.00 | $17,333,500.00 | 59.36% | $0.00 | org-001 |

All values are calculated by `computePositions` at generation time; none is hand-picked. Scenario D’s 18 exclusions include pending (4), disputed (2), not yet due (3) and ring-fenced (2) deliberate items plus generated exclusions. Stress has slightly more than 1,000 obligations because a second pass guarantees every company has at least one payable and one receivable. `evidence/product-sprint/datasets/` holds copies and `summary.json` with SHA-256 per dataset.

**Simulation is not live capacity.** The simulation represents networks far larger than the deployed contract supports (2–5 members, 20 obligations per round). See `PRODUCT-SCALABILITY.md`.

## 5. Application information architecture

`/app` is a network-first workspace, not a sidebar dashboard. The network canvas is the primary view; the selected company’s position sits beside it; a two-row navigation exposes the six real clearing steps and four ledger/context views.

| View | Answers | Primary content |
|---|---|---|
| Review network (default) | Who am I, who do my counterparties owe, how does the wider network connect? | Interactive network (whole/focus, obligations/after clearing, all/eligible/excluded filter, relationship inspector), position panel (payables, receivables, net position, requirement, treasury), network clearing summary, largest relationships |
| Check eligibility | Which invoices can be offset in this window, and why are others left out? | Included/excluded counts and amounts, reason breakdown, excluded table with plain reasons, Calculate CTA |
| Calculate positions | What does clearing change for every company? | Clearing statement: gross, net liquidity, reduction, own effect; gross-vs-net bars; participant positions table; accounting checks |
| Fund treasury | Can every net payer cover its position? | Required, held, shortfall per payer; editable simulated funding for short rows; settlement blocked until resolved |
| Settle | Is the round ready, and what does settlement do? | Readiness checks, disabled/enabled settle button with reasons, settlement record with movements and balances |
| Reconcile | What happened to every obligation and balance? | Settled/outstanding totals, final positions and treasury movements, own-company view, paginated obligation outcomes, next window |
| Obligations | What is every invoice and can I change it? | Filters All/Payables/Receivables/Eligible/Excluded/Settled, search, sort, pagination, add/edit/remove dialog with inline validation; custom network generator |
| Counterparties | Who do I buy from and sell to? | Relationship, counts, owed/owed-to, net bilateral, eligibility; relationship inspector and focus |
| Confidentiality | Who can see what, and why does it matter? | Information × observer table, distributor example, implemented live privacy facts, lens selector |
| Evidence | What is simulated and what was executed? | Simulation disclaimer and boundaries vs recorded testnet execution, links |

Global toolbar: scenario selector, company perspective (“Viewing as”), visibility lens, window/cut-off, reset. Mode bar: “Demonstration mode — simulated commercial network, no wallet, no blockchain, no real money” with link to `/live`. The header’s primary button reads “Launch app”.

## 6. Boundaries enforced in code and tests

- `frontend/sim/app.js` and `home.js` import only `model.mjs`, `network.mjs` and JSON datasets. `release.json` shows `app.js` dynamic imports only for scenario JSON — no `chain.js`, `crypto-*`, `tfhe` or `kms` chunks.
- `scripts/product-boundaries.mjs`: with all external hosts blocked, homepage and simulation make **zero** remote requests across every scenario; `/app` contains no `#connect`, `#action` or `#prime` controls.
- `scripts/product-app-check.mjs`: `/live` contains no simulation content; `/app` contains no wallet/FHE controls.
- `scripts/degradation-check.mjs`: the full shortfall → fund → settle path runs with all external infrastructure unreachable.
- No simulation data is written to `localStorage`, `sessionStorage` or cookies.

## 7. Source map

| File | Role |
|---|---|
| `frontend/sim/model.mjs` | Pure financial model: eligibility, positions, treasury readiness, funding, settlement, next window, reconciliation, obligation editing, deterministic generator, money parsing/formatting |
| `frontend/sim/network.mjs` | Deterministic force layout (same nodes → same coordinates) and SVG renderers for obligations and after-clearing treasury views |
| `frontend/sim/app.js` | Browser controller for `/app` (state, views, dialogs, events) |
| `frontend/app.html`, `frontend/app.css` | Demonstration shell and product styles |
| `frontend/sim/data/*.json` | Deterministic datasets (A inline in the entry bundle; B–D, custom, stress lazy-loaded chunks) |
| `scripts/sim-datasets.mjs` | Dataset generator + evidence summary/hashes |
| `scripts/sim-scalability.mjs` | Partitioning experiment for the scalability report |
| `reference/sim-oracle.mjs`, `reference/sim-model.test.mjs` | Independent arithmetic oracle and 13 model/lifecycle tests |
| `scripts/product-app-check.mjs` | End-to-end browser lifecycle tests for all scenarios, lens, ledger editing, responsiveness and live/simulation boundary |
| `frontend/workspace.js`, `frontend/live.html` | Unchanged live testnet workspace (now at `/live`) |
