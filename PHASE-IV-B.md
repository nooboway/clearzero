# Phase IV-B — BNB treasury acceptance

Baseline [313e425](https://github.com/nooboway/clearzero/commit/313e425). Earlier receipts and balances are historical snapshots. [Evidence](evidence/phase4b) separates chain IDs and external transfers. No mainnet transaction was requested from any wallet.

## Chain 97 decision

The [official BNB deployment](https://docs.privacypools.com/deployments/bnb) is chain 56. [Production ASP and relayer, staging relayer and NEAR catalog](evidence/phase4b/providers.json) and [development ASP and contract reads](evidence/phase4b/networks.json) returned no supported chain 97 pool. This is a point-in-time check of the documented providers, not an assertion about every private deployment.

The inspected [upstream source](https://github.com/0xbow-io/privacy-pools-v2-monorepo/tree/61fac03acd1fc306164ddc234f7fac4147d04493) splits MIT SDKs, GPL-3.0-or-later circuits and relayer, and BUSL-1.1 core contracts. The [contract license](https://github.com/0xbow-io/privacy-pools-v2-monorepo/blob/61fac03acd1fc306164ddc234f7fac4147d04493/packages/contracts/LICENSE) permits nonproduction use. Its additional production grant covers authorized deployments. Confirm public deployment scope and [sponsor acceptance](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon) separately with 0xbow.

The Foundry pipeline under packages/contracts/script uses Deploy.s.sol and VerifyDeployment.s.sol. ChainConfigRegistry, ChainAssetRegistry and ChainDeploymentRegistry lack 97. Adding chain parameters would require governance, role wiring, AccessRouter, Keystore, ASPRegistry, PoolVault, Entrypoint, relay and matching deposit, ragequit and 25 transact verifiers. The SDK accepts config.deployment overrides. Its default address table alone does not determine support. The published mock-asp package is a development test double. No production screening implementation or authorized chain 97 attestation publisher was available. A contract-only deployment would strand screened notes without an indexed set, snapshots and current roots. No such deployment was broadcast. Gas sufficiency for that stack remains unestablished.

To unblock, obtain a real chain 97 ASP endpoint, supported entrypoint and approved root publisher, matching verifier release and governance parameters. Confirm an asset listing and screening coverage for [Tidepool test USDC](https://testnet.bscscan.com/token/0x38d81431B9f76d9699AF7517040D5221D9dEA252), six decimals. ERC-20 transfer compatibility alone is insufficient. Existing [wrapper and clearing addresses](deployments/phase3.json) remain unchanged. Neither chain 56 BNB nor Sepolia ETH directly supplies this token. No treasury-backed shortfall, revalidation or settlement has been established on 97.

## Mainnet alternative — authorization required

The chain 56 Entrypoint at 0xca1e072236D231130059eeA6Bfceb7F4e9a1F0C3 returned PoolVault 0x0Eb42804BF897662aF851370eaeAdcDBEC1b97ed. Native BNB minimum was 20000000000000000 wei (0.02 BNB) with zero vetting fee. Proposed standalone exercise with two new wallets would deposit 0.02, privately transfer 0.01 and directly exit 0.005 BNB to the second signer after screening. Use the production ASP and chain 56 verifier set with an archive RPC. Do not reuse Sepolia keys or V9 artifacts.

At the observed 0.05 gwei, seven comparable Sepolia operations consumed 5,155,363 gas, a proxy for 0.00025776815 BNB in fees. For a capped test budget allocate 0.021 BNB to A and 0.001 BNB to B, excluding external funding fees. Total 0.022 BNB includes 0.002 BNB gas headroom. This budget is a proposal. Actual fees require fresh simulations and gas prices before authorization. Screening and direct exits reveal public wallet activity. This route demonstrates a standalone treasury only. No automatic conversion to test assets is possible.

## Phase III-B

[Official NEAR Confidential Swaps](https://docs.near-intents.org/integration/distribution-channels/1click-api/quickstart/confidential-swaps) require private-shard settlement. The official 1Click token response contained no Tidepool test USDC address. [Phase III](PHASE-III.md) used the community Tidepool sandbox and NEAR testnet OutLayer quote sealing. The public delivery and clearing receipts remain valid. No official private-shard quote, execution, settlement evidence or sponsor confirmation has been obtained. Phase III-B remains open.

## Browser execution on Sepolia

A separate disposable test wallet generated and signed inside Chrome against the built site in an isolated Playwright origin. This was automated wallet approval, not manual extension approval. The browser generated proofs, submitted through the official SDK and queried real network services. No existing operator key was imported. Explorer receipts prove inclusion, not the signing environment. The earlier operator results remain unchanged.

- [Deposit](https://sepolia.etherscan.io/tx/0x85920e73c0bb6730bdfbba9a755c496914cd0e50ae3395b6bb7922e98c512366) of 0.0001 ETH after two registrations. The note first appeared pending, then active.
- [Private transfer](https://sepolia.etherscan.io/tx/0xa829cd834279e3f0a55c0f6890f64c1cadb55d3366c05df73e9ad9d6d21adc3a) of 0.00004 ETH to the original registered A wallet. This changes A's current holdings after the Phase IV snapshot.
- [Withdrawal](https://sepolia.etherscan.io/tx/0x38621bc04ff0aaba5d9c83652f76ea34548dfae00154cd957f5aef6884b91405) of 0.00002 ETH verified by balance change plus gas. A fresh authorized scan of the disposable wallet showed 0.00004 ETH active and none pending. Private values are disclosed test observations. The public chain cannot independently show hidden balances.

### Reproduction

Use Node 24, Chrome and a fresh checkout. From the root run the following in order. Network probes write snapshots, so use a disposable checkout.

~~~sh
npm ci
npm ci --prefix treasury --ignore-scripts
npm ci --prefix phase3 --ignore-scripts
npm run compile
npm test
node treasury/circuits.mjs
node scripts/build.mjs
node treasury/check4b.mjs
node treasury/networks.mjs
node treasury/providers.mjs
npm install --prefix .local/browser4 --ignore-scripts playwright-core@1.66.1
node treasury/browser-test.mjs read connect
~~~

Fund the displayed disposable test address on Sepolia with 0.0003 test ETH for this scenario. Run node treasury/browser-test.mjs with arguments connect register deposit once, then connect sync until screened. For independent testing replace the transfer destination in the harness with your own registered test recipient. Run connect transfer, wait for change to become active, then connect withdraw and connect sync. Transactions spend test assets. Never repeat a pending operation. This harness stores an isolated disposable test key in the ignored browser profile. Never use production credentials. The funding helpers pin historical addresses and are not portable.

SDK 1.1.0 is pinned by treasury/package-lock.json. The V9 manifest from 1.0.0 pins four circuit sets in treasury/v9-candidates.json. The browser normalizes SHA-256 values to prefixed hex for SDK validation. The SDK verifies downloaded content. The default proving keys differed from this deployment. [Checksums](evidence/phase4b/circuits.json) compare all twelve files. The deposit used the network gateway. A gateway timeout on the larger proof led to a local file cache for browser transfer and withdrawal. Only the pinned IPFS assets are supplied from cache. No chain, ASP, signer response or attestation is simulated. The hosted application uses an extended timeout and still depends on the gateway. Upstream VerifierArtifacts.sol references 27 generated verifier contracts. These Sepolia results do not validate keys for chain 56 or 97.

## BSC redemption and browser funding

This sequence used redeemed Phase III proceeds exclusively. It did not originate in a Privacy Pool. The original round was already settled and was not reopened.

1. Authorized decryption showed 1,000,000 free base units. The [vault withdrawal](https://testnet.bscscan.com/tx/0x83cfeb8041fe1a53237e1773f388e5f509d3706806b410d840c4deb077c32558) moved all of them into B's confidential wallet. The [unwrap request](https://testnet.bscscan.com/tx/0x364bc4d1e99a23d59f35800b87e6fe45ab3c9e8704c8210d63427352b4179cf2) burned the wrapped amount. Zama's signed public decryption supported [finalization](https://testnet.bscscan.com/tx/0xbf710d2e307367228294066d93d55175ccb64d1cd400d01bcd9a1948032949e8). The ERC-20 log and before/after balances show 1 test USDC delivered to B and zero remaining collateral at that point.
2. A funded the disposable browser wallet with 0.0004 tBNB. B sent it 0.1 redeemed USDC. Chrome signed exact approval, [wrapping](https://testnet.bscscan.com/tx/0xcd273d5956bfb7756637273ac23d2b5fe53881df999f4717a6887f49b8c0fbe0), one-hour operator authorization and [confidential deposit](https://testnet.bscscan.com/tx/0xb33514d8fe727ad6133c0faf636b9407261f4afa1b05a5c3e51da4f35c6c7d37). A browser-signed permit returned 0.1 ctUSDC free. The disposable profile controls that test balance.
3. At block 149404382 B held 0.9 public test USDC and the wrapper held 0.1 as collateral. The 0.1 confidential balance is a claim on that collateral. Total chain 97 gas across these steps was 0.0003013498 tBNB. [Block balances and gas](evidence/phase4b/reconciliation.json) include all three signers. The browser public address links its activity across networks.
4. For a fresh funded test wallet in the Tidepool workspace choose Approve test USDC, Wrap, Operator, Deposit and Balance in sequence. The automated equivalent is node treasury/browser-test.mjs bsc allowWrap wrap operator deposit balance with 0.1 test USDC and gas. Do not run on mainnet. The helper scripts preserve the original signer, nonce and receipt guards.

Run node treasury/check4b.mjs then node treasury/reconcile4b.mjs to recheck [15 public receipts](evidence/phase4b/receipts.json) and historical balances via RPC. Historical state may require archive access. [Signer observations](evidence/phase4b/browser-observations.txt) are separate from inclusion evidence. All [11 existing regression tests](evidence/phase4b/regression.txt) passed. This is not an independent security assessment.
