# Product positioning, messaging and information architecture

## 1. Positioning alternatives evaluated

| Candidate | Clarity | Accuracy | Distinctiveness | Memorability | Assessment |
|---|---|---|---|---|---|
| **Settle the difference, not the debt.** | High — names the mechanism (netting) and the outcome (settle only the residual) | High — describes multilateral netting without overclaiming savings | High — specific to clearing, not generic fintech | High — short, rhythmic, repeatable | **Selected as the primary headline.** |
| Move less money. Settle more. | High | Medium — “settle more” could imply more volume rather than more obligations discharged per unit of liquidity | Medium — strong but slightly slogan-like | High | **Selected as the closing statement**, where the homepage has already explained the mechanism. |
| Less liquidity. More settlement. | High | High | Medium — close to the first option but more abstract | Medium | Rejected as primary; used in supporting copy. |
| Financial obligations, efficiently cleared. | Medium — describes the category, not the benefit | High | Low — could describe any clearing house | Low | Rejected (too generic). |
| Confidential by design. Efficient by calculation. | Medium | High | Medium | Medium | Rejected as primary: leads with privacy and method. Confidentiality is a required property, not the reason a treasury team adopts netting. Retained as a supporting idea in the confidentiality section. |
| Keep the books private. (baseline) | Medium | High | High | High | Previous lead. Demoted because it sells privacy alone; the financial value proposition is liquidity efficiency with confidentiality as a defining property. |

**Category line:** Confidential multilateral clearing.  
**Primary headline:** Settle the difference, not the debt.  
**Supporting explanation:** ClearZero is clearing infrastructure that nets interconnected obligations between institutions, so each participant funds only its net position — while the invoice amounts stay encrypted.  
**Closing line:** Move less money. Settle more.

## 2. Messaging rules applied

- Lead with the financial mechanism and value; introduce encryption as how confidentiality is preserved, after the value is clear.
- No “revolutionising finance”, “unlocking the future”, “next-generation Web3 infrastructure”, “seamless”, “trustless”, “bank-grade” or similar.
- Every number carries its scope: **270 → 20 cUSDCMock** is a synthetic three-party fixture; **92.59%** is arithmetic for that fixture, excludes fees and gas, and is not a guarantee, TVL or revenue.
- Verified testnet execution, research-only work and blocked work are named separately. No partner logos, customer quotes, certifications, audits or adoption claims exist, so none are shown.
- Terminology: clearing round, obligation, invoice commitment, creditor approval, freeze, aggregate, net position, required liquidity, reserved, available, shortfall, settlement, reconciliation, feasibility. Development phases remain only in historical documents and the legacy archive label.
- Each section answers one visitor question in order.

## 3. Homepage narrative map

| # | Section | Visitor question | What it does |
|---|---|---|---|
| 1 | Hero + proof strip | What is this and why should I care? | Category, headline, one-sentence explanation, primary action (workspace), secondary action (demo), testnet disclosure; switchable gross→net obligation figure with `270 → 20`. |
| 2 | The liquidity problem | Why is the current way wasteful? | Concrete three-party cycle; before/after statement with gross prefunding vs net requirement; net position table. |
| 3 | Interactive demonstration | Can I see it work without a wallet? | Editable three-party cycle backed by the reference model; presets; gross/net network view; funding check; participant positions; explicit “local simulation” and public/encrypted split. |
| 4 | Verified evidence (dark band) | Has this actually run? | 270 → 20, 92.59%, 12 + 8 = 20 reserved, 2 rounds · 63 receipts; caveat that this is a synthetic testnet fixture; links to receipts and workspace. |
| 5 | How ClearZero works | How does it work, step by step? | Four stages (establish obligations, compute net positions, fund required liquidity, settle and reconcile) plus a strip showing where each stage runs (browser, chain, Zama services, wallet). |
| 6 | Confidentiality | What is private and what is not? | Toggle between public ledger view and authorized participant view of the same synthetic round; mechanisms (encrypted types, ACL, signed permits); explicit list of public metadata and inference limits. |
| 7 | Treasury & settlement resilience | What happens if a participant is short? | Six-step timeline of the recorded 12 → withheld → +8 → settled sequence; required/available/shortfall/additional/outcome distinction; cancellation rule. |
| 8 | Technology & integrations | Which technologies are real here and how complete? | One row each for Zama FHEVM, BNB Smart Chain, Privacy Pools, NEAR Intents, Tidepool: problem, use, verified status, remaining limits. No logo wall. |
| 9 | Verification | How do I check this myself? | Five-step path (contract source, read a round, inspect receipts, run tests, read limits) and a claim→what you can check→open table. |
| 10 | Closing + footer | Where do I go next? | “Move less money. Settle more.” with four pathways (app, protocol, evidence, docs/about) and a restrained footer with prototype disclosure. |

## 4. Revised information architecture

| Route | Output file | Mode | Purpose |
|---|---|---|---|
| `/` | `index.html` | Public marketing + demo | Product narrative, wallet-free demonstration. |
| `/app` | `app.html` | Operational workspace | Reading needs no wallet; writing needs a BSC Testnet wallet. Areas: Overview, Clearing rounds, Obligations, Treasury, Settlement, Reconciliation, Funding routes, Evidence + sticky wallet/action panel. `?asset=tidepool` selects the historical Tidepool asset. |
| `/protocol` | `protocol.html` | Static document | Netting arithmetic and formulas, workflow/guard table, settlement invariants, privacy model, contract & limits. |
| `/evidence` | `evidence.html` | Static + read-only chain check | Claim table, shortfall transactions, 63 receipts, deployment record, balances, test baseline, separate-integration evidence, legacy archive. |
| `/docs` | `docs.html` | Static document | Start here paths, workspace area guide and wallet states, reproduction commands, contract interface, architecture, repository links. |
| `/about` | `about.html` | Static document | Scope (is / is not), integration status table, limitations, operational sustainability, credits. |
| `/treasury.html` | copied | Existing research tool | Privacy Pools v2 shielded treasury on Sepolia (unchanged logic). |
| `/funding.html` | copied | Existing research tool | NEAR 1Click dry-quote preview (unchanged logic). |

**Compatibility:** `/#case` → `/evidence`, `/#live` → `/app` (module script + `hashchange` listener; verified by `redesign-check.mjs`), `/?asset=tidepool` → the workspace opens in Tidepool mode via its own query string handling, `/treasury.html` and `/funding.html` keep their paths. No existing hosted URL or branch is modified; redirects apply in the new build.

**Separation rule:** no wallet requirement or FHE download on `/`, `/protocol`, `/evidence`, `/docs`, `/about`; `/app` downloads nothing until the visitor chooses *Prepare encryption* or submits an encrypted action.

## 5. Workspace vocabulary mapping

| Baseline wording | Redesigned |
|---|---|
| Phase II / official cUSDCMock | Active clearing round / Official cUSDCMock (settlement asset) |
| Phase III / Tidepool ctUSDC | Historical Tidepool mode (`?asset=tidepool`), labelled experimental |
| Phase IV-B / BSC redemption | Funding routes area (links to research pages, notes no continuous route) |
| Phase I / deprecated | Legacy demonstration rounds · deprecated, read-only (on `/evidence`) |
| “Choose an action by role” select | Eight financial areas, each explaining what the user is doing, why, and the next step; actions open the shared wallet panel |
| “Receipt 1 / 0” raw status | Submitted → pending confirmation → Confirmed in block N / Failed on chain / Declined in wallet / Recoverable error |
| “Wallet connected / chain 97” | Disconnected (read-only) · Checking · Connected + address + chain 97 (or low test gas warning) · Wrong network · Unavailable |
