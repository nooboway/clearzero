# ClearZero — Keep the books private.

## Feasibility review

**PARTIAL for design. Execution is blocked.** The [AnomaPay app](https://anomapay.app/) and [SDK overview](https://docs.anoma.net/sdk-overview) describe shielded resources. The [official sample](https://docs.anoma.net/build-simple-app) lists Ethereum Sepolia alongside BSC, Ethereum and Base. BSC in that list does not establish a BSC testnet deployment. The sample asks developers to contact Heliax for backend, indexer and Envio access. No authenticated test configuration, chain 97 adapter, faucet allocation or token mapping was available here. No mainnet operation was attempted.

The [protocol introduction](https://docs.anoma.net/anoma-pay-introduction) lists BNB Smart Chain as live. The [BNB public beta announcement](https://anoma.net/blog/the-anomapay-public-beta-is-live-on-bnb-chain) names ETH, USDC, USDT and XAN. Treat that as mainnet support, outside the zero-spending scope. Neither ERC-20 support nor a USDC listing establishes a registry entry for the official confidential cUSDCMock contract, the mock underlying or Tidepool test USDC on chain 97. No chain 97 faucet or fee sponsorship was verified.

### Verify the SDK before following an example

The [npm release](https://www.npmjs.com/package/@anomaorg/anoma-app-sdk/v/2.0.1) observed was 2.0.1, Apache-2.0, Node 22 or later. The [upstream source](https://github.com/anoma/anoma-app-sdk) describes Rust WASM bindings. [Static checks](evidence/rc4/inventory.json) found TransferBuilder, ParametersDraftResolver, addReceiver and passkey support in the root declarations. The documented allSupportedChains, TransferBackendClient and IndexerClient names were absent there. The published exports expose root, primitives and package metadata. Do not assume the guide's API subpath works. SupportedChainConfig requires network-specific values including adapter, forwarder, verifying key, fees and enabled/testnet flags. A boolean is insufficient evidence of service availability.

Reproduce in a new temporary directory, then run the final line from this repository with an absolute path to the extracted package. This also repeats read-only Zama discovery.

~~~sh
npm pack --ignore-scripts @anomaorg/anoma-app-sdk@2.0.1
tar -xf anomaorg-anoma-app-sdk-2.0.1.tgz
node scripts/rc4-discovery.mjs /path/to/package
~~~

[Key management](https://docs.anoma.net/key-management) recommends WebAuthn PRF in browsers. Wallet-derived material is another option. A passkey does not approve spending ERC-20 tokens. [Transfers](https://docs.anoma.net/transfers) describe a wallet-authorized Permit2 mint, shielded transfers with multiple receivers and public withdrawal. The [indexer](https://docs.anoma.net/api-clients) assists resource discovery. The [transaction and proving services](https://docs.anoma.net/anoma-pay-architecture) receive intent or proving inputs. Do not promise confidentiality from those operators. Confirm witness visibility, retention, screening, indexing and service availability before any use of institutional data.

### Patterns reviewed

[VeilPay](https://www.hackquest.io/projects/VeilPay) describes client-side multi-recipient planning and key onboarding. [Sealed Invoice](https://www.hackquest.io/projects/Sealed-Invoice) frames the workflow around invoices and controlled audit visibility. These are project descriptions, not independently validated settlement receipts. The official sample is the reference for resource selection and status checks. No competitor code or upstream assets were copied.
