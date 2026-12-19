# Phase III · integrated testnet settlement

The [live workspace](https://clearzero-bsc-4e80713f.vercel.app/?asset=tidepool) reads the separate Tidepool round on chain 97. Phase II at edd8c11 remains the default. The mint-based Phase II trial is hidden and disabled in Tidepool mode. Only the operator scripts initiate cross-chain transfers.

## Observed evidence

[Manifest](deployments/phase3.json) · [19 BSC receipts](evidence/phase3/receipts.json) · [Token probes](evidence/phase3/assets.json) · [Short round](evidence/phase3/short.json) · [Quote](evidence/phase3/funding-seal.json)

Both networks exposed six-decimal Tidepool Testnet USDC at 0x38d81431B9f76d9699AF7517040D5221D9dEA252 with identical runtime hashes. RPC simulations of zero transfer, zero transferFrom, approval and BSC zero wrapping succeeded. Positive transfer and collateralization subsequently succeeded. Unwrap remains untested. The wrapper pins BSC testnet, asset code hash, six decimals and a unit rate. Its wrap method requires an exact increase in collateral. No locally minted substitute was used.

Sourcify verified exact creation and runtime matches for the [wrapper](https://repo.sourcify.dev/97/0x1f636cbc430f5aae9f223fdc57575494d628da5e) and [vault](https://repo.sourcify.dev/97/0x291a1dcb5f9cf3fd9748504d92e863c76ca12abd). The separate build uses OpenZeppelin Confidential Contracts 0.5.3 with FHE Solidity 0.14.9 for the deployed Zama network. OpenZeppelin declares 0.11.1. This combination compiled and deployed but falls outside that peer declaration. Independent review remains required.

Two test signers submitted and approved an encrypted invoice. Authorized decryption showed zero free, zero reserved and 1,000,000 payable in base units. The signed feasibility proof returned false and [finish](https://testnet.bscscan.com/tx/0x308bece05d5e1c0f43bb55877375aaf3799c713dcdad17f64d9834c9f2ab3f96) left the invoice undischarged. The deadline is 2026-12-20 04:04:24 UTC. After that the contract requires cancellation and a fresh round.

The exact-output quote for this round requested 1.012633 Base Sepolia test USDC for 1 BSC test USDC. The [NEAR transaction](https://testnet.nearblocks.io/txns/3GTZdZr8GyquA3GesJ88jnHEhdT3V1JQRjtbzcVgy43x) succeeded with a matching commitment. That verifies quote sealing only. The [standard bridge](evidence/phase3/bridge.json) finalized 0.005 test ETH on Base Sepolia from Ethereum Sepolia. The independent gas bridge supplied gas only. The sender already held 100 Tidepool USDC on Base Sepolia.

[Source transfer](https://sepolia.basescan.org/tx/0x12e51c3c8a6565352d7c5c3be99885077b3c13063d53fd8679612a2b874a8e27) → [BSC payout](https://testnet.bscscan.com/tx/0xd12e78011c64c3ebf6f37eb5d8f1631762618c0c6dea14fec093d5a3fcc02ec2) → [wrap](https://testnet.bscscan.com/tx/0x0e0de438232fe8cfaa8cbf8cab6df4a427e77c36462037c867627b0cbc84aef3) → [deposit](https://testnet.bscscan.com/tx/0x4e59acbbc33d31a761ef576adc97b96239bf52b537fc7a62d3737f37e395927d) → [reserve](https://testnet.bscscan.com/tx/0xe3bd836a8ccc87ee8edcbd9de3dc9cbbd0be78b84f0c24586d77e0b946b83fa2) → [recheck](https://testnet.bscscan.com/tx/0x06220e03cf42713d3c459e7b032f8806ee99022d00216aff5f25ea62d6ee3f00) → [settlement](https://testnet.bscscan.com/tx/0x3a34a2fa0995a851d94af2cc28395ba3f65cb2a997661d054655a5d130f19e0c).

Tidepool reported SUCCESS and linked the source to multiple destination hashes. The first was a NEAR hash. The corrected verifier selected the unique BSC Transfer matching the contract, recipient and amount. No second payment was sent. Independent RPC reads verified both legs and the original round's transition from Short through Pending to Settled. The cross-chain association relies on Tidepool reporting. Public logs verify the transfers individually. Authorized participant decryptions returned 0 and 1 ctUSDC respectively. The wrapper held 1 test USDC. See [verification](evidence/phase3/verified.json) and [closing balances](evidence/phase3/settled.json). The earlier quote and separate seal.json are historical.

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

Run node phase3/check.mjs after receipts verification. Use a disposable checkout for new snapshots. The signer scripts executed this fixture and must not be replayed as verification commands. Raw views and keys stay local.

## Trust boundaries

[Tidepool](https://www.usetidepool.tech/openapi.json) operates a community sandbox. It controls quote routing, treasury transfers and status reporting. Its confidentiality extension uses OutLayer on NEAR testnet. The RPC verifier checks the transaction signer, receiver, method and returned commitment. It does not independently attest hardware, guarantee treasury solvency or prove payout. External transfers and this deliberately disclosed test fixture are public.

[Official NEAR confidential swaps](https://docs.near-intents.org/integration/distribution-channels/1click-api/quickstart/confidential-swaps) use private-shard infrastructure. Similar request fields do not establish equivalence. The [hackathon](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon) lists NEAR Confidential Intents. Sponsor acceptance of this sandbox remains unconfirmed. 


## Privacy Pools v2 feasibility

The [Sepolia deployment](https://docs.privacypools.com/deployments/sepolia) is the development target. The documented [BNB deployment](https://docs.privacypools.com/deployments/bnb) uses production chain 56. No compatible BSC testnet pool for this asset was established. Start with read-only discovery of Sepolia Entrypoint.assets, minimums, fees, ASP and relayer availability. Require a verified asset route before connecting any pool to the chain 97 vault. No pool transactions were attempted.

## Source reconciliation

Base Sepolia started with 100 test USDC. The 1.012633 transfer and [0.010026 return](https://sepolia.basescan.org/tx/0x4a0da75c8c0a33e7d212a5151a1f74ac6f85a0d0fd776abd272447a2476630c5) left 98.997393. Net spend was 1.002607. Remaining bridge gas was 0.004999690411999346 test ETH.
