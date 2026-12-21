# ClearZero — Keep the books private.

A treasury team can owe money to a supplier that owes money to another member of the same group. Paying every invoice in full ties up cash. Sharing every invoice with a central operator exposes the books.

ClearZero lets members of a settlement network approve obligations and compute what each party still owes using Zama fully homomorphic encryption on BNB Smart Chain testnet. The contract checks that every payer has reserved enough before releasing any credits. Participants can reconcile their own positions. Observers can see the outcome and the transaction graph.

[Try the simulator](https://clearzero-zama-edeaab3.vercel.app/) · [Inspect recorded rounds](https://clearzero-zama-edeaab3.vercel.app/#case) · [Frozen live app](https://clearzero-bsc-4e80713f.vercel.app) · [Verified contract](https://repo.sourcify.dev/97/0xf6DE803c23E7fFc563dcA42Bf389CF573a6758CD) · [Design acceptance](FINAL-DESIGN-ACCEPTANCE.md) · [Design system](DESIGN-SYSTEM.md) · [Accessibility](ACCESSIBILITY-REPORT.md)

## Three invoices, one funding gap

A owes B 100, B owes C 90 and C owes A 80. Gross prefunding would require **270 cUSDCMock**. After netting, A needs **20 cUSDCMock** and B and C each receive 10.

A first reserved 12. The contract withheld settlement and left every invoice outstanding. A supplied another 8 in the same round. A new feasibility proof passed, and the vault settled all three obligations. [Receipts](evidence/engineering-optimization/rc2/receipts.json) and [authorized synthetic reconciliation](evidence/engineering-optimization/rc2/round.ndjson) document the run.

The **92.59% reduction** compares 20 with gross prefunding of 270 for this synthetic fixture. It says nothing about guaranteed savings, revenue, profitability or reduced transaction fees.

## How it works

1. The browser verifies the public encryption materials, encrypts inputs and obtains input proofs. Wallets authorize actions.
2. GuardedClearing tracks approved invoices, encrypted net positions and reserves. Zama coprocessors evaluate encrypted operations.
3. The contract verifies a signed public feasibility result. Successful settlement updates confidential vault balances. External withdrawal is separate.

[Architecture](ARCHITECTURE.md) · [Financial model](FINANCIAL-MODEL.md) · [Privacy boundaries](PRIVACY-MODEL.md)

## Reproduce

Use Node 24, npm, Git and Chrome. From a fresh checkout run the following non-spending checks.

~~~sh
npm ci
npm ci --prefix treasury --ignore-scripts
npm run compile
npm test
npm run test:reference
npm run build
node scripts/product-check.mjs
node scripts/product-boundaries.mjs
~~~

[Candidate checks](USER-EXPERIENCE-ACCEPTANCE.md) cover the Unvibe baseline. The [preview manifest](https://clearzero-zama-edeaab3.vercel.app/release.json) identifies the presentation correction. The full signed runs used staging and preview. The production browser check covered proof preparation only.

## Limits

Use synthetic test assets only. The guarded contract accepts 2–5 members and up to 20 obligations. Cold encryption preparation can exceed a minute. Public metadata can reveal business relationships. Historical Tidepool, NEAR and Privacy Pools work is separate. AnomaPay execution is blocked. ClearZero is a testnet prototype without a production security sign-off.
