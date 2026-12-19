# Phase IV · Shielded Treasury

[Browser module](https://clearzero-bsc-4e80713f.vercel.app/treasury.html) · [Sepolia deposit](https://sepolia.etherscan.io/tx/0xbf2d42e3f4f3ca8269f45b593dcf3dda60f35e1d31c0daf6ee780eda9fda62d3) · [Evidence](evidence/phase4)

## Execution boundaries

This module uses Ethereum Sepolia (11155111) test ETH only. Two dedicated test wallets registered keystore keys. The sender deposited 0.001 test ETH. After screening, the authorized SDK discovered an ACTIVE note. Public receipts verify transactions. Note status and decrypted holdings are signer observations. No keys, note secrets, view keys, raw signatures or proof inputs belong in the evidence directory.

The [HackQuest track](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon) requires an SDK core operation and a private flow on BNB mainnet or testnet. Sepolia alone does not qualify. The [official BNB deployment](https://docs.privacypools.com/deployments/bnb) is production chain 56. Neither the checked SDK deployment table nor the [development ASP feed](https://api-dev.0xbow.io/global/public/entrypoints) identified chain 97. An independent testnet deployment needs matching verifiers, keystore, ASP indexing and relay support. Sponsor acceptance of a self-deployment is unconfirmed. No mainnet calls that write state were made.

## Reproduce

Use Node 24 from the repository root. Install the separate treasury lockfile before building the static site.

~~~sh
npm ci
npm ci --prefix treasury --ignore-scripts
npm run compile
npm test
node scripts/build.mjs
node treasury/test.mjs
~~~

The public integration test queries Sepolia, decodes the deposit using the official SDK, checks its target, amount and pool event, and verifies registration receipts. Use a disposable checkout when refreshing evidence. The browser uses @0xbow/privacy-pools-v2-sdk 1.1.0. For the exact SDK source used in the operator run, clone [the sponsor repository](https://github.com/0xbow-io/privacy-pools-v2-monorepo) with Git LFS smudging disabled, then build the pinned source. In PowerShell use the following commands.

~~~powershell
$env:GIT_LFS_SKIP_SMUDGE='1'
git clone https://github.com/0xbow-io/privacy-pools-v2-monorepo .local/pprepo
git -C .local/pprepo checkout 61fac03acd1fc306164ddc234f7fac4147d04493
node treasury/build.mjs
node treasury/run.mjs inspect
~~~

The SDK snapshot is version 1.0.2. The current manifest produced PoolVault_InvalidDepositProof during preflight. The deployment accepted the earlier circuit set from official package 1.0.0. The module uses its pinned artifact hashes for Sepolia V9. The staging relayer publishes the live processor address via /v1/details. Historical keystore scans need an archive provider. The default public RPC returned pruned history for those logs.

## Browser workflow

Open the treasury page with an injected test wallet on Sepolia. Check the live pool, sign the deterministic key derivation prompt and register once. Use a fresh account with unrotated keys. Deposit test ETH, then sync from a block before the deposit. Wait for an ACTIVE note. Use a second registered recipient for private transfer. Sync on the receiving account before withdrawing. This test interface uses the first active ETH note and requires change and relay fees to fit. The public browser check returned enabled, minimum 1 wei and zero screening fee. Signing and proof execution were tested through the operator SDK, not a browser extension. The Windows scripts require the original local test accounts and are not a portable wallet backup.

## Liquidity and privacy

[Sepolia V9](https://docs.privacypools.com/deployments/sepolia) reports ETH, USDC and USDT. See [the verified registry snapshot](evidence/phase4/registry.json) for exact token addresses, minimums and fees. Native ETH uses the 0xeeee… placeholder. Ethereum Sepolia ETH can supply future gas through the standard Base Sepolia bridge used in Phase III. It cannot be deposited into the Tidepool wrapper. A settlement route would require verified delivery of the precise BSC testnet underlying, followed by wrap, vault deposit and a new funding check. No automatic cross-network credit is implemented.

External accounts, registration, deposit and exit values are observable. ASP screening, RPC requests, relay metadata, timing and disclosed test records can correlate activity. This test publishes deliberately linked evidence. Production institutions would need segregated signers, recovery controls, independent review and private audit records.
