> Historical Phase I record. ClearZero and CapacityTrial are deprecated and unsafe for new use. The ten-member runs belong to CapacityTrial only. GuardedClearing supports at most five. See [current gate](REMEDIATION-STATUS.md).

# Phase I hardening and acceptance

**Conditional acceptance for synthetic testnet demonstrations only.** Baseline 2ad00f9f36f3c6257b1fa5ddd9a1ef827d4f77f5 remains unchanged locally. The public phase-one-baseline snapshot omits inherited CI workflows. No sponsor integrations were added.

## Browser execution and evidence strength

The [live console](https://clearzero-bsc-4e80713f.vercel.app) used two disposable browser-local signing keys under one operator. It exercised real signatures and authorized SDK decryption. An injected extension and independent institution operators remain untested. The renewed run used 23 transactions including encrypted creation, approval, freeze, funding checks and settlement. The browser paused on a permission lookup and resumed. Other incomplete attempts remain in the accounting. Disposable wallet balances can become inaccessible on reload.

Round 0x01933abb4615575d3bf26a1d9abe4966cf41324096ab0f962d0706734385920d moved through Open, Frozen, Pending, [Short](https://testnet.bscscan.com/tx/0xfb9984a8ea2559c20d6d610ab5141a24372708646d6df8897765d3a807fb9d36), Pending and [Settled](https://testnet.bscscan.com/tx/0x5b01463bea0ed5b4a4559f90705cd1d2f0d8acc7f4b5b9ea598bd68f2730faad). The owner first minted 12 USDCMock at nonce zero and later 8 at nonce 12. The recorded signers, mint calls, versions 1 and 2, proof acceptance and discharge are independently checkable on chain 97.

Browser observations from the preserved transaction log, expressed in synthetic cUSDCMock, are not publicly decryptable proofs. B verified a 20 obligation. A showed 0 free, 12 reserved, 20 payable and zero wrapper balance. The browser checked zero underlying balance before the first failed funding test. No discharge followed. After depositing eight more, feasibility and discharge were true. A reconciled 0 free, 20 payable, 0 receivable. B reconciled 20 free, 0 payable, 20 receivable. The browser run concerns only this asset and these accounts.

## Security decision

Ten local Hardhat tests and three reference tests passed. The live outsider request was denied. [Review and findings](docs/security-review.md) cover stale and foreign proofs, permissionless valid relay, duplicate approvals, duplicate proposals, competing reservations, pending withdrawals and arithmetic bounds. Slither reported 25 findings. This was developer review with separate static analysis, without an external auditor. **Do not use for real value.** Two independently approved proposals can reuse one input. GuardedClearing is a tested local candidate only. The deployed contract has not been replaced.

## Reproduction

Use Node 24, npm ci, npm run compile, npm test and node --test reference/model.test.mjs. Run node scripts/acceptance.mjs for saved evidence. For live reads use a copy and run node scripts/check-mint.mjs and node scripts/reconcile.mjs refresh before acceptance. Archive availability may change. All sprint records are in evidence/hardening. For a new browser trial use Run a live shortfall test, Prepare test wallets, supply disposable test gas as displayed and Sign and run test. Keep the tab open until both balances appear. Never reuse these wallets for real assets.

The original vault limits membership to five. The [separate capacity trial](https://testnet.bscscan.com/address/0xf7c0801871910e132f504ed8673253e9a3b71320) raises membership to ten and has an exact Sourcify match. Both allow 20 edges. The benchmark graphs were balanced, so larger residual networks remain unproven. The chain reported 20,000,000 HCU per transaction and 5,000,000 depth. Estimates use executor logs and plugin pricing. These successful runs give lower bounds on demonstrated capacity. Proof times include network delays and retries. Resumed elapsed times exclude prior attempts.

| Members | Edges | Transactions | Gas | Peak HCU | Peak depth | Proof ms |
|---:|---:|---:|---:|---:|---:|---:|
| 5 | 20 | 50 | 15,821,971 | 6,480,320 | 648,032 | 3,578 |
| 10 | 10 | 35 | 13,389,929 | 4,860,640 | 486,032 | 99,345 |
| 10 | 20 | 55 | 19,031,524 | 6,480,640 | 486,032 | 70,107 |

[Final capacity receipt](https://testnet.bscscan.com/tx/0x2d9ed2aa5b143cf64ca77ee7587824473ec852cbcbbb70300be68ac08018e223)

## Reconciled expenditure

275 transactions include the original incoming transfer. For 167 both providers served receipts. For 108 one supplied a receipt and both supplied matching transaction details. All 16 test addresses reconciled by nonce, transfer value and gas. The 0.1 tBNB funding equals 0.00929266748 in fees plus 0.09070733252 remaining, including 0.0825074754 on the deployer. Remaining balances include disposable wallets whose keys are unavailable after tab closure. The first browser session stopped before minting and left 0.0018 tBNB at its addresses. See [per-wallet ledger](evidence/hardening/ledger.json) and [receipt checks](evidence/hardening/checked.json). No additional funding was requested.
