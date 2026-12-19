# Sponsor acceptance matrix

[Mainnet preview](https://clearzero-bsc-4e80713f.vercel.app/funding.html) · [Previous sprint](PHASE-IV-B.md) · [Hackathon](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon)

| Component | Independently checkable | Open acceptance requirement |
| --- | --- | --- |
| Zama, chain 97 | [Clearing and test USDC delivery](PHASE-III.md), [browser funding and redemption](PHASE-IV-B.md) | Independent assessment remains separate. |
| NEAR Confidential Intents | [32 authenticated dry results](evidence/sponsor-auth/quotes.json) across four origins and two confidentiality modes. | No binding quote, private-shard swap or verified payout. Earlier community Tidepool execution is separate. |
| Privacy Pools v2 | [Browser-signed Sepolia operations](evidence/phase4b) and [chain 56 live reads](evidence/sponsor/chain56.json). [Five upstream verifier builds](evidence/sponsor/build.json) matched live runtime excluding Solidity metadata. | No mainnet deposit, transfer or withdrawal. Sepolia alone does not establish BNB eligibility. |
| Combined workflow | Browser links a dry request, chain and verifier checks, and a direct native payout receipt check. | No asset continuity from NEAR to the mainnet pool has been demonstrated. No connection to chain 97 liquidity. No sponsor acceptance claimed. |

## Authenticated update · 19 December 2026, 19:41–19:42 UTC

[1Click](https://docs.near-intents.org/api-reference/oneclick/request-a-swap-quote) returned HTTP 201 for each of 32 requests. All were dry with basic or advanced confidentiality and 100 bps slippage tolerance. The provider checked echoed terms and returned amounts. The historical 401 is resolved. No order, deposit address, signature or mainnet transfer was created in this update. **Never send funds to request placeholders, token contracts or pool contracts.** A live address requires an approved new order with real refund and payout addresses.

Basic-mode snapshot in source units, excluding source gas. Reverse columns are alternatives.

| Origin | Input for 0.022 BNB | Return on 0.005 BNB | Partial plus reserve | Full plus reserve |
| --- | ---: | ---: | ---: | ---: |
| SOL on Solana | 0.168567153 | 0.037521637 | 0.050622967 | 0.162764580 |
| ETH on Base | 0.006519409748119061 | 0.001457896108830815 | 0.001963782153152248 | 0.006300418335615403 |
| USDC on Base | 10.084003 | 2.253511 | 3.037484 | 9.748576 |
| USDC on Solana | 10.086570 | 2.245931 | 3.029905 | 9.745912 |

Base USDC had the lowest quoted USD input. Its minimum was 9.983162 USDC and buffered input 10.084003. The difference is not a fee. Budget the buffered input and gas. Forward withdrawal fee of 0.000022076517215610 BNB and reverse withdrawal fee of 0.0024 USDC were included in outputs. A refund fee applies only on refund. No additional platform rate is added to returned amounts. Estimated full round-trip difference is 0.335427 USDC before source gas, possible refunds and execution changes. The full reverse quote showed minimum output 9.651090 USDC. All amounts need refreshing before authorization.

Base estimates at the observation were 0.000000126673119773 ETH for native ETH and 0.000000451079287317 ETH for USDC, including size-based L1 fee estimates. Solana base fee assumption is 0.000005 SOL per signature before priority or token-account creation. On chain 56, 5,176,363 proxy gas units at 0.05 gwei imply 0.00025881815 BNB. Partial recovery leaves 0.015 BNB shielded and models 0.00673908185 BNB swapped after two more 21,000-gas transfers. Full recovery swaps 0.02161680255 BNB after two further withdrawals estimated at 1,222,793 gas units each. Real withdrawals depend on screening and gas simulation. None has been executed.

Use node treasury/routes.mjs with a locally configured partner key to refresh the authenticated snapshot, then node treasury/chain56.mjs --refresh-auth and node treasury/check-routes.mjs. Use a fresh checkout. The browser shows saved data without credentials. Node treasury/test56.mjs checks both modes and all origins after building. The prior budget and API errors below are retained only for history.

## Historical unauthenticated preflight at a2fe821

Do not fund the example addresses or send tokens. All quote fields use a placeholder for dry validation. A new unfunded session account signed only an empty intent during diagnosis. That login succeeded, but a user access token did not authorize quotes. It is distinct from [partner authentication](https://docs.near-intents.org/integration/distribution-channels/1click-api/authentication). No partner credential was available. The official [confidential swap flow](https://docs.near-intents.org/integration/distribution-channels/1click-api/quickstart/confidential-swaps) keeps the origin deposit and destination payout public. There was no fallback to a public swap.

The candidate single route is Base mainnet ETH (8453) to native BNB (56). ETH avoids a separate source gas token. Base USDC is an alternative. The catalog listed native BNB, not a matching FDUSD asset. The BNB pool accepts FDUSD at 0xc5f0f7b66764f6ec8c8dff7ba683102295e16409 with an on-chain minimum of 10 FDUSD and zero vetting fee. That route would also require native gas, ERC-20 approval and direct submission under the [published deployment](https://docs.privacypools.com/deployments/bnb).

[Budget snapshot](evidence/sponsor/budget.json) uses the 1Click catalog prices at collection and a representative [Base gas calculation](https://docs.base.org/base-chain/network-information/network-fees). These figures are illustrative. They are not executable quotes or spending caps.

| Item | Amount |
| --- | --- |
| Exact BNB target | 0.022 BNB, about USD 10.0529 at catalog prices |
| Pool minimum and proposed deposit | 0.02 BNB, zero vetting bps |
| Native reserve included in target | 0.002 BNB. After a single payout to A, send B 0.001 BNB for gas and keep 0.001 BNB in A. |
| Destination gas proxy | 5,176,363 gas at 0.05 gwei, 0.00025881815 BNB. Includes seven observed Sepolia operations and a 21,000 gas second-wallet transfer. |
| Base ETH spot equivalent | 0.006433856 ETH before swap costs |
| Base ETH gas example | 0.000000127926649404 ETH, using 21,000 gas and a 140-byte transaction |
| Base USDC spot equivalent | 10.055716 USDC before swap costs |
| Base USDC gas example | 0.000000452828249375 ETH, using 75,000 gas and a 220-byte transaction |
| Source fees | The examples include an L1 fee upper bound for the stated sizes. Re-estimate with the actual deposit transaction. |
| Swap costs | [Generic authenticated schedule](https://docs.near-intents.org/resources/fees) normally charges 20 bps on these non-stable pairs without app fees. Partner terms, liquidity, spread and confidential execution costs remain unverified. |

The [exact-output API](https://docs.near-intents.org/api-reference/oneclick/request-a-swap-quote) includes an input buffer (100 bps requested). Use the returned amountIn plus actual source gas to determine funding. Review minAmountIn, net output, fees, refund terms and expiration separately. Do not add an included withdrawal fee or the BNB gas reserve twice. Principal held in the pool and unspent gas remain assets. No exact minimum origin balance or all-in cost can be certified from a 401.

## Chain 56 execution gates

The upstream deployment page's verifier addresses differed from live PoolVault getters. At block observation 140278814 the pool was unpaused, a root was published and both assets were enabled. The [SDK configuration](evidence/sponsor/sdk56.json) uses the production ASP, explicit proxies, Keystore start block and pinned SDK 1.1.0 circuits. It does not reuse the testnet V9 key override. The build compares runtimes for deposit, ragequit and transact 1x1 through 1x3, verifies WASM and proving key hashes and normalizes line endings on text files. This checks compatibility of that subset. It does not prove mainnet execution, screen a wallet or replace a security review.

Before requesting spend approval obtain a successful confidential dry quote, confirm A and B ownership, archive RPC access, the currently deployed verifier set, signed-off gas limits and refund destination. Requote if the terms expire. After explicit approval only, obtain a live deposit address for the approved terms and reconcile the source hash, official status, BNB payout hash and recipient balance. The browser only verifies finalized direct transfers. Internal payouts require independent trace review. Do not credit a matching balance alone.

For an approved exercise register both keys, deposit 0.02 BNB from A, wait for ASP inclusion and an active note, privately send 0.01 to B and withdraw 0.005 to B after eligibility. Direct submissions expose the processor and gas payer. A withdrawal pays the submitting wallet. Verify the gross exit with the block balance delta plus gas. The expected remaining notes would total 0.015 BNB if there are no pool fees. Root publication does not guarantee screening or timing. Stop on pending or rejected screening. No bypass or automatic emergency exit is implemented.

## Reproduce without funds

Use a fresh checkout because refresh scripts replace snapshots. Use Node 24, Chrome and the pinned upstream checkout described in [Phase IV](PHASE-IV.md). The folder .local/pprepo must be at 61fac03acd1fc306164ddc234f7fac4147d04493. Keep the Partner Dashboard JWT in NEAR_INTENTS_API_KEY or an ignored .local/near-partner.jwt file. The hosted app never accepts credentials. Without a key, reproduce the public diagnostic. A key enables a new attempt and does not guarantee route availability.

~~~sh
npm ci
npm ci --prefix treasury --ignore-scripts
npm install --prefix .local/solc5 --ignore-scripts solc@0.8.32
npm install --prefix .local/browser4 --ignore-scripts playwright-core@1.66.1
npm run compile
npm test
node treasury/quotes.mjs
node treasury/chain56.mjs
node treasury/verify56.mjs
node treasury/config56.mjs
node treasury/budget56.mjs
node scripts/build.mjs
node treasury/test56.mjs
~~~

Keep credentials, session tokens and signing material out of evidence. All new network actions in the published preflight are reads or dry requests. No mainnet transaction or binding order was submitted.
