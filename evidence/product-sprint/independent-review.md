# Independent first-time reviewer report

Reviewer: general-purpose agent with no implementation context, given only the hosted preview URL
(`https://clearzero-network-rc.vercel.app/`, build of commit `954966d`) and the task of understanding and using it.
It did not read repository files or documentation. Report returned 2026-12-24; reproduced below before the fixes it prompted.

---

**1. First impression**
A B2B clearing/netting network for companies that owe one another, especially distributor-led healthcare supply chains. The hero says “Settle the difference, not the debt”: Corvus Distribution owes suppliers **$200,000.00**, is owed **$145,000.00**, and has a **$55,000.00** net payable under multilateral clearing. It is clearly labelled “fictional companies, simulated settlement” and “Live mode: BNB Smart Chain testnet prototype, unaudited.” Buyers are clearly finance/treasury teams; the tone is sober and audit-report-like.

**2. Homepage**
It explains gross versus net liquidity, Corvus’s position, public versus private data, the six-step workflow, live testnet evidence, limitations and reproducibility. The “Obligations / After clearing” toggle works; the “After clearing” view shows the clearing treasury with “$432k in, $432k out.” Internal links I checked returned 200. Nothing was dead. However, it is very long and mixes a sales narrative, interactive demo, privacy primer, engineering status, integration research and commands. A first-time visitor must scroll a lot before the demo CTA.

**3. Application (/app)**
Initially: **Corvus Distribution**, in a fictional 10-company regional healthcare network, with **7 counterparties** and **10 of 10 eligible obligations**. It owes **$200,000.00** across **6 outgoing obligations** to five suppliers and is owed **$145,000.00** across **4 incoming obligations** from three customers. Net position: **“Pays $55,000.00.”** Simulated treasury: **$95,000.00 available**. Network: **$825,000.00 gross, 39 obligations → $432,000.00 net liquidity, 47.64% reduction** (**$393,000.00 less**). This was immediately clear from the graph, right-hand card and three network statistics.

**4. Default clearing lifecycle**
- Eligibility: **39 included, $825,000.00**; **0 excluded**.
- Calculate: **$825,000.00 → $432,000.00**, **47.64% less**; accounting checks passed. Net payers: St. Brendan **$207,000**, Alder & Vale **$141,000**, Corvus **$55,000**, Medicore **$29,000**.
- Fund: **$432,000.00 required from 4 net payers**, **$547,000.00 held**, “Fully funded.”
- Settle: settlement date **2 Jan 2027**; “Simulated settlement will discharge 39 included obligations and move $432,000.00… No blockchain transaction occurs.” After clicking: **39 obligations / $825,000.00 discharged**, record **“SET-W-2026-12” (simulated)**.
- Reconcile loaded automatically: **$825,000.00 settled, $0.00 outstanding**; Corvus paid **$55,000.00**, received **$0.00**, treasury **$95,000 → $40,000**.

Nothing blocked me. A small oddity: step 4 was already marked “Done” immediately after calculation, before I visited it.

**5. Treasury shortfall scenario**
The scenario has **34 included / $1,724,500.00**, **18 excluded / $1,091,500.00**, **$888,500.00 net liquidity**, **48.48% reduction**. It opens on **Kilnsey Packaging**. Total shortfall: **$33,000.00 across 2 net payers**: **Hollin Pharmacies, $8,000 short** ($199,000 required / $191,000 available) and **Kilnsey Packaging, $25,000 short** ($228,000 / $203,000).

Trying to settle first showed **“Funding complete — Shortfall of $33,000.00 remains. Settlement stays blocked until it is funded”**; the settle button was disabled and a panel said **“Settlement is blocked… ClearZero holds the round instead of partially settling it.”** “Open treasury” returned me to the funding table. Both shortfalls had prefilled inputs (**“8000.00”**, **“25000.00”**) and one-click **“Add simulated funding”** buttons. After the first, shortfall was **$25,000 across 1 payer**; after the second, **“Fully funded”**. Settlement then discharged **34 obligations / $1,724,500.00**, leaving **18 outstanding / $1,091,500.00**. Hollin and Kilnsey both ended at **$0.00**. The resolution was clear once found.

**6. Simulation or real?**
The demo is explicitly a simulation: banner **“no wallet, no blockchain, no real money”**, settlement text **“No blockchain transaction occurs”**, records marked **“(simulated)”**.

Opening **/live** changes mode visibly: top banner reads **“BNB Smart Chain testnet 97. Signed transactions move synthetic test assets only. This is not the simulation.”** It is a read-only chain console. Clicking **“Read round”** returned a recorded round: **“Settled,” “3 / 3 obligations,” deadline “2026-12-21 07:02 UTC,” version “v2,” block 150381525**, cUSDCMock, vault **0xf6de…58CD**. Connecting a wallet gave **“Wallet unavailable · open this page in a browser with an EVM wallet.”** So: real testnet visibility, synthetic assets, no real-money execution. It relates to the demo through the same stages and public/encrypted split, but supports only **2–5 members, 20 obligations**. Clearly not the simulation.

**7. Confidentiality**
Private in live: invoice amounts, net positions and vault balances (encrypted with Zama FHE); own totals are decryptable only by that participant with a signed, time-limited permit. Public: members, obligation direction, approvals, timing, funding transfers, stage and the feasibility bit. It repeatedly says it is **not an anonymity system**.

The visibility lens helps conceptually. “Public observer” replaced amounts with **“Confidential”** while keeping counts, direction and status; “Selected company” should expose only one’s own book. But the public lens still showed **“Liquidity reduction 47.64%”** and arrows whose thickness still encodes relative totals, so the masking is incomplete.

**8. Comprehension friction / what I would change**
- **Multiple navigation layers:** clearing steps, “Ledger and context,” and an “Obligations / After clearing” toggle all compete; “Obligations” means two different things. A single clearer progress/navigation surface would help.
- **Progress labels:** “Done” means system state, not user action (step 4 done before funding is viewed; Reconcile done immediately after settlement), while step 1 still says “Start here” after settlement. Label these as conditions, not visited steps.
- **/live is thin after reading:** it shows stage, approvals and deadline, but no member list or obligations; most sections remain generic action descriptions. Show the round’s actual public graph/obligations.
- **Confidentiality table is confusing:** see below.
- **Small polish:** “Share of gross” bars have no numbers; the shortfall funding controls are buried inside table rows.

**9. Factual inconsistencies**
- The /app confidentiality table’s column **“Live protocol (implemented)”** says invoice amounts, own totals, another company’s position and funding flows are **“Visible in this simulation.”** That contradicts the same page’s “What the live deployment actually does” and /protocol, which say amounts, positions and vault balances are encrypted on-chain.
- Default settlement record is **“SET-W-2026-12”**; shortfall settlement is **“SET-W-2026-12-31”**, though both are December 2026 windows.
- The public-observer summary hides payables, receivables and net liquidity but leaves the **47.64%** reduction visible, contradicting “amounts are hidden.”

---

## Issues raised and resolution (commit after `954966d`)

| Reviewer finding | Resolution | Verified by |
|---|---|---|
| Confidentiality table mislabelled “Live protocol (implemented)” column with simulation values | Table columns are now explicitly `Live · public observer`, `Live · another participant`, `Live · your company`, `This simulation · educator view`; live rows corrected (invoice references not public, amounts encrypted, etc.) with a note that the last column is the demonstration only | `product-app-check.mjs` asserts the four headings, absence of “Visible in this simulation”, and the note |
| Public-observer lens leaked the 47.64% reduction, $393,000, and edge thickness encoded relative amounts | Aggregate percentage and reduction hidden outside the educator lens; gross/net bars replace by an explanatory note; all obligation arrows share one stroke width in the public lens; net-flow widths likewise uniform | `product-app-check.mjs`: public summary must not contain 47.64% / $825,000 / $393,000; all edge widths equal; bar chart hidden outside educator lens |
| Progress labels read as visited pages (“Done”, “Start here” after settlement) | Labels describe the condition derived from the data: Complete / Needs funding / Start here / Pending; after settlement every step reads “Complete” | `product-app-check.mjs` asserts all six step labels are “Complete” after settlement |
| “Obligations” meant both the network mode and the ledger | Network toggle renamed “Gross obligations” (homepage and workspace); the ledger keeps “Obligations ledger” | Visual check; tests use data attributes |
| Settlement record ids differ for the same December window | All datasets use window id `W-2026-12-31`; records are `SET-W-2026-12-31` consistently | `product-app-check.mjs` asserts `SET-W-2026-12-31`; datasets regenerated |
| “Share of gross” bars had no numbers | Numeric percentage shown beside each bar in the educator lens; masked outside it | Visual check; tests pass |
| Shortfall controls buried in table rows | A “Shortfall to resolve” callout naming each short payer and amount appears above the funding table | `product-app-check.mjs` asserts the callout names both payers and amounts |
| `/live` thin after reading a round; multiple navigation layers; long homepage | Not changed in this sprint; recorded as remaining friction (live console is intentionally preserved as-is) | `PRODUCT-ACCEPTANCE.md` §9 |
