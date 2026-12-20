# RC2 acceptance · 20 December 2026

[Implementation f8d6eb4](https://github.com/nooboway/clearzero/commit/f8d6eb4c457985bc82d71ff661790198758acafc) · [isolated preview](https://clearzero-rc2-0ebe026.vercel.app) · [deployment](https://clearzero-rc2-0ebe026-n1jp44cyw-nooboway.vercel.app) · [RC2 evidence](evidence/engineering-optimization/rc2/)

**PASS for the demonstrated financial workflow. Hold promotion.** Baseline 0ebe026 and the previous public production project are unchanged. Vercel labeled the first deployment in each new, separate test project Production even with a preview target. Neither project replaced the existing application. No contract was redeployed. No mainnet funds were used.

## Browser-signed chain 97 execution

The historical example remains the default. To inspect the new result select official cUSDCMock, paste the following ID in Selected round and choose Read round.

    0x9ec5d20cfdc7c8d2622de53e433db06900b141266229a1a33085d18458e03ecb

[Vault](https://testnet.bscscan.com/address/0xf6de803c23e7ffc563dca42bf389cf573a6758cd) · [asset](https://testnet.bscscan.com/address/0xbd875fbc6048461f703691793049da082cef9e78). Automated Chrome used HTTP/1.1 for the successful isolated run. Three ephemeral browser accounts signed through a restricted EIP-1193 test adapter. This is no claim of manual extension acceptance. [Round log](evidence/engineering-optimization/rc2/round.ndjson) includes earlier unfunded preparation failures. Filter by the ID above. The execution used the preview origin and real Zama public storage, SDK, verification RPC and relayer. Temporary keys stayed in the wallet page. The treasury control using local SDK delivery was a separate experiment.

| Member | Encrypted invoice fixture | Incoming | Net payable | Net receivable | Authorized closing balance |
|---|---:|---:|---:|---:|---:|
| A | 100 to B | 80 | 20 | 0 | 0 |
| B | 90 to C | 100 | 0 | 10 | 10 |
| C | 80 to A | 90 | 0 | 10 | 10 |

1. Three distinct inputs passed counterparty approval. Freeze, aggregate and three net calculations followed.
2. A wrapped and [deposited 12](https://testnet.bscscan.com/tx/0x725fd0769d345dc3ed0deaba41d1eb4e8c810b00d21d09a4ef4728a7738cb2ec) then reserved the full amount. [Negative result](https://testnet.bscscan.com/tx/0x1432cf4eb6522fad2d63a0321254e6d77d9e4888818a96da44e85872f8af4830) at block 149595358 left three undischarged obligations, [version 1](evidence/engineering-optimization/rc2/0x9ec5d20cfdc7c8d2622de53e433db06900b141266229a1a33085d18458e03ecb-4.png).
3. A wrapped, [deposited another 8](https://testnet.bscscan.com/tx/0x8b8cb7a942b44712906363191ee735624ac9f42e236b55e8b7aa7dc60976a013) and reserved it. Revalidation and [settlement](https://testnet.bscscan.com/tx/0xbe4d3a59d2aea17a08c9db9cd66df0d07342231463ea5b2f030b084f8dc4bcb2) at 149595744 discharged all three at [version 2](evidence/engineering-optimization/rc2/0x9ec5d20cfdc7c8d2622de53e433db06900b141266229a1a33085d18458e03ecb-5.png).
4. Each browser account authorized reconciliation and a balance read. The fixture closed at 0 + 10 + 10 = 20 cUSDCMock, matching 12 + 8 funded. Required settlement liquidity fell 92.59% relative to gross prefunding of 270. The 8 deficit is arithmetic on the disclosed test inputs. The public Boolean alone does not reveal it. Private positions are supported by authorized browser records, not public plaintext reads.

## Receipt replay and test gas

[31 unique receipts](evidence/engineering-optimization/rc2/receipts.json) include three [gas transfers](evidence/engineering-optimization/rc2/gas.ndjson), six direct browser token calls and 22 hosted workflow calls. The historical 32-transaction run required an extra gas top-up. This time B received that budget upfront. Run node scripts/fhe-reconcile.mjs from the compiled repository for read-only replay via BNB seed RPC, separate from the execution endpoint. It checks senders, amounts, fees, distinct handles, stage sequence 1/2/3/4/3/5, false then true, three final discharges and wallet accounting. Gas values below are tBNB.

| Account | Received | Fees | Remaining |
|---|---:|---:|---:|
| A | 0.0010500000 | 0.0005600838 | 0.0004899162 |
| B | 0.0002900000 | 0.0002208249 | 0.0000691751 |
| C | 0.0001900000 | 0.0000919568 | 0.0000980432 |
| Total | 0.0015300000 | 0.0008728655 | 0.0006571345 |

The launcher paid 0.0000063000 in fees. Combined fees were 0.0008791655. Launcher outflow was 0.0015363000. Disposable wallet balances are inaccessible after teardown. Do not fund these addresses. No mainnet spend, real invoices or reusable permits are included.

## Engineering reproduction

Windows, Node 24.15.0, npm 11.12.1 and installed Chrome. Start with a clean checkout and run npm ci --prefer-offline, npm ci --prefix treasury --ignore-scripts --prefer-offline, hardhat clean via the local binary, then npm run compile, npm test, npm run test:reference, npm run build:ts, npm run build, npm run test:browser and npm run test:treasury. The build requires the treasury dependencies. Read-only network tests need reachable RPCs. Ordinary builds only regenerate application artifacts. The new delivery test brings 21 combined reference and policy tests to 22. All 16 contract tests passed. Both treasury receipt and verifier checks passed.

Compare public-demo/release.json under files with [the deployed manifest](evidence/engineering-optimization/rc2/release.json). Rebuilding at a later evidence commit changes commit metadata. Run node scripts/fhe-hashes.mjs https://clearzero-rc2-0ebe026.vercel.app evidence/engineering-optimization/rc2/release.json. [36 first-pass matches](evidence/engineering-optimization/rc2/hosted.txt) plus [two later matches](evidence/engineering-optimization/rc2/check-again.txt) cover all 38 files. The same two also passed [independent range assembly](evidence/engineering-optimization/rc2/ranges.txt) using node scripts/rc-range-check.mjs.

Keep this evidence immutable. Browser probes write files. Use disposable copies with separate output destinations. The signing harness requires explicit test spending authority, local protected signer configuration and PowerShell 7. Do not rerun it as a build step. Presentation evidence and formal sponsor adjudication remain outside this acceptance.
