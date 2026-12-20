# Hosted browser acceptance

The signing run used [public staging](https://clearzero-fhe-preview-10b9e1b.vercel.app) at 10b9e1b, separate from production. [Browser event log](evidence/fhe-delivery/round.ndjson) · [32 public receipts and accounting](evidence/fhe-delivery/receipts.json) · [Test gas transfers](evidence/fhe-delivery/gas.ndjson).

Round `0x32722aa5d78bf41438d102075dd00cac554786de0ad27c11f782f40409748e3b` used [GuardedClearing on chain 97](https://testnet.bscscan.com/address/0xf6de803c23e7ffc563dca42bf389cf573a6758cd) and official cUSDCMock at `0xbD875FBC6048461f703691793049Da082CeF9e78`.

## What was signed

Playwright drove an empty Chrome profile. Three ephemeral viem accounts lived in a separate isolated browser page. A test EIP-1193 adapter routed signature and transaction requests to that page. It checked chain, signer, target, operation, value and gas bounds. This was automated browser signing, not a manual extension test. The gas launcher alone used an existing local test signer. Six public faucet, approval and wrap calls used the browser wallet harness directly. The hosted form performed the remaining 22 calls, including vault authorization, deposits, reservations, invoices, approvals, feasibility and settlement. The signers were never serialized. No real customer invoice or reusable decryption permit was published.

1. The first signer opened a fresh round. [A to B](https://testnet.bscscan.com/tx/0xe0a0d0b339fe06c412a8644cdad41e13c135d8c075f3befe9af00e576a5927d5) used cold browser encryption. A page reload then reused the public cache for [B to C](https://testnet.bscscan.com/tx/0xcf7a875dda895d5b039e914ea5535296ff5239449912ac814543891d0003c32a) and [C to A](https://testnet.bscscan.com/tx/0x7c74ea54e6e55444ede2225673410f6b113e2fae2ced4bf9e8a61637774e11c6). Each creditor signed a decryption permit. The driver checked the confirmation prompt against the expected parties, disclosed amount, round and synthetic commitment before accepting it. All three input handles were distinct.
2. After freeze, aggregation and three net calls, A wrapped and [deposited 12](https://testnet.bscscan.com/tx/0x7d4b301c8fe3da69aba8df7a2fbc70ad63f4293840eb7c1c1f537bdf33d85c13) and reserved 12. Its authorized free balance fell from 12 to zero. The [negative feasibility submission](https://testnet.bscscan.com/tx/0xfe33993c9ba406336b844f353586a9ad9bb57ff3da2efdacb70fbf88f02f521a) left every obligation outstanding at version 1. [Shortfall screenshot](evidence/fhe-delivery/0x32722aa5d78bf41438d102075dd00cac554786de0ad27c11f782f40409748e3b-4.png).
3. A wrapped and [deposited 8 more](https://testnet.bscscan.com/tx/0x45cc0d7b821869fe2320a12a77b2d6ec7a7454a3df63111a90ba14063bcfd058) and reserved 8. The [positive proof and settlement](https://testnet.bscscan.com/tx/0xcdb1846b081d63aca0663c496aabfc7e08ace4786fb9e7b9cf428982b77a19d8) discharged all three at version 2, block 149534167. [Settlement screenshot](evidence/fhe-delivery/0x32722aa5d78bf41438d102075dd00cac554786de0ad27c11f782f40409748e3b-5.png).

| Participant | Incoming | Outgoing | Pay | Receive | Total deposited | Final free |
|---|---:|---:|---:|---:|---:|---:|
| A | 80 | 100 | 20 | 0 | 20 | 0 |
| B | 100 | 90 | 0 | 10 | 0 | 10 |
| C | 90 | 80 | 0 | 10 | 0 | 10 |

Gross 270, net payable 20, residual credits 20. Browser-authorized decryptions produced the table for this synthetic exercise. An independent RPC replay through BNB Chain's data seed checked receipt success, callers, fees, round IDs, methods, distinct handles, public wraps, signed outcomes, stages and discharge. Public data alone cannot independently reveal encrypted positions. This is developer verification, not an audit.

Gas transfers totaled 0.00153 tBNB including a 0.0001 relay top-up to B. All transaction fees totaled 0.0008812899 tBNB, including 0.0000084 for four gas transfers. A, B and C retained 0.0004899026, 0.0000691679 and 0.0000980396 tBNB. The disposable wallets' remaining test gas and test vault balances are inaccessible after browser shutdown. Do not send funds to them.

## Replay

Read-only replay uses `node scripts/fhe-reconcile.mjs`. Run `node scripts/fhe-proof.mjs https://clearzero-bsc-4e80713f.vercel.app/` in a disposable checkout for two fresh proofs without funding. The script appends timing evidence. A new paid-in-test-gas run requires explicit authorization, PowerShell 7, the existing Windows test signer configuration, a fresh evidence destination or separate checkout, and `node scripts/fhe-round.mjs --execute`. It creates new participants, appends new receipts and now budgets the relay amount up front. Never use a mainnet signer. The staging site is the default. The --production switch selects the hosted production UI, which still connects only to chain 97 for this workflow.

The [deployer balance recheck](evidence/fhe-delivery/remaining.json) shows 0.0758807066 tBNB remaining, down exactly 0.0015384 from the starting balance. This equals 0.00153 transferred and 0.0000084 paid by the deployer for gas. The other four pre-existing test wallets did not change.
