# Phase III · waiting for source funding

The [live workspace](https://clearzero-bsc-4e80713f.vercel.app/?asset=tidepool) reads the separate Tidepool round on chain 97. Phase II at edd8c11 remains the default. The mint-based Phase II trial is hidden and disabled in Tidepool mode. Only the operator scripts initiate cross-chain transfers.

## Observed evidence

[Manifest](deployments/phase3.json) · [12 BSC receipts](evidence/phase3/receipts.json) · [Token probes](evidence/phase3/assets.json) · [Short round](evidence/phase3/short.json) · [Quote](evidence/phase3/funding-seal.json)

Both networks exposed six-decimal Tidepool Testnet USDC at 0x38d81431B9f76d9699AF7517040D5221D9dEA252 with identical runtime hashes. RPC simulations of zero transfer, zero transferFrom, approval and BSC zero wrapping succeeded. Positive transfers, collateralization and unwrap remain untested. The wrapper pins BSC testnet, asset code hash, six decimals and a unit rate. Its wrap method requires an exact increase in collateral. No locally minted substitute was used.

Sourcify verified exact creation and runtime matches for the [wrapper](https://repo.sourcify.dev/97/0x1f636cbc430f5aae9f223fdc57575494d628da5e) and [vault](https://repo.sourcify.dev/97/0x291a1dcb5f9cf3fd9748504d92e863c76ca12abd). The separate build uses OpenZeppelin Confidential Contracts 0.5.3 with FHE Solidity 0.14.9 for the deployed Zama network. OpenZeppelin declares 0.11.1. This combination compiled and deployed but falls outside that peer declaration. Independent review remains required.

Two test signers submitted and approved an encrypted invoice. Authorized decryption showed zero free, zero reserved and 1,000,000 payable in base units. The signed feasibility proof returned false and [finish](https://testnet.bscscan.com/tx/0x308bece05d5e1c0f43bb55877375aaf3799c713dcdad17f64d9834c9f2ab3f96) left the invoice undischarged. The deadline is 2026-12-20 04:04:24 UTC. After that the contract requires cancellation and a fresh round.

The exact-output quote for this round requested 1.012633 Base Sepolia test USDC for 1 BSC test USDC. The [NEAR transaction](https://testnet.nearblocks.io/txns/7HqmWFGqYh71j66y7XPqQTfZgakHaktBne6wiUUsZZXj) succeeded with a matching commitment. That verifies quote sealing only. Source payment, destination delivery, wrapping, deposit, recheck and settlement are pending. The older seal.json belongs to a separate experiment.

## Test funding

Send only Base Sepolia (84532) test ETH for gas, approximately 0.0001, to 0xF492901B114b035677E55D2C1142dEd6ce7D151b. Use the [website faucet](https://app.usetidepool.tech/faucet), Tokens, Base Sepolia, and the same recipient. If the site requires a connected wallet, claim to your own test wallet and forward 5 test USDC of the exact contract above. Do not fund BSC directly or send to a quote deposit address. The quote expires independently and must be refreshed.

## Reproduction

Run from the repository root with Node 24. The isolated build keeps Phase II dependencies intact.

~~~sh
npm ci
npm run compile
npm ci --prefix phase3 --legacy-peer-deps --ignore-scripts
node phase3/build.mjs
node phase3/assets.mjs
node phase3/receipts.mjs
node scripts/verify-seal.mjs evidence/phase3/funding-seal.json
node scripts/build.mjs
~~~

Use a disposable checkout for fresh evidence snapshots. Private signer material and raw quote responses stay local. On the original operator machine, phase3/fund.ps1 quote requests a fresh seal. Review the amount and verify the commitment before explicitly authorizing phase3/fund.ps1 fund. A persistent lock prevents duplicate sends. Check chain history before any retry. Use phase3/fund.ps1 status to reconcile both Transfer logs and destination balance. Only after verified delivery use phase3/round.ps1 settle to wrap, authorize, deposit, reserve, check again and reconcile the two balances. These pending paths have not run against funded accounts.

## Trust boundaries

[Tidepool](https://www.usetidepool.tech/openapi.json) operates a community sandbox. It controls quote routing, treasury transfers and status reporting. Its confidentiality extension uses OutLayer on NEAR testnet. The RPC verifier checks the transaction signer, receiver, method and returned commitment. It does not independently attest hardware, guarantee treasury solvency or prove payout. External transfers and this deliberately disclosed test fixture are public.

[Official NEAR confidential swaps](https://docs.near-intents.org/integration/distribution-channels/1click-api/quickstart/confidential-swaps) use private-shard infrastructure. Similar request fields do not establish equivalence. The [hackathon](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon) lists NEAR Confidential Intents. Sponsor acceptance of this sandbox remains unconfirmed. Privacy Pools research is deferred until Phase III settlement.
