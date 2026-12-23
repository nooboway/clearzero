# ClearZero — Keep the books private.

## System boundary

The supported path uses the [official pair](deployments/phase2.json) on chain 97. [Guard checks](frontend/guard.mjs) bind the selected application mode to its vault and token. The vault holds confidential tokens. Settlement changes internal balances without sending a public token payment for each invoice.

~~~mermaid
flowchart LR
  E[Verified example] --> R[Published receipts and read-only RPC]
  S[Future simulation] --> M[Local arithmetic only]
  L[Explicit live action] --> B[Browser SDK]
  B --> P[Official S3 or verified pair cache]
  B --> K[Sepolia KMSGeneration reads]
  B --> Z[Zama relayer]
  B --> W[Wallet]
  W --> G[GuardedClearing on BSC testnet]
  G --> T[cUSDCMock]
  G --> H[FHE host and ACL]
  H --> C[Zama coprocessors]
  C --> D[Gateway and KMS]
  Z <--> D
~~~

Arrows describe dependencies and logical data flow. The wallet signs chain calls. PublicNode supplies RPC reads. The SDK checks encryption materials against KMSGeneration on Sepolia, chain 11155111. This read does not move settlement to Ethereum. The BSC FHE host records operations and access grants. Coprocessors evaluate ciphertext operations asynchronously. The KMS participates in authorized decryption. The relayer transports proofs and decryption requests.

## Protocol sequence

~~~mermaid
sequenceDiagram
  participant A as Payer wallet
  participant B as Creditor wallet
  participant V as GuardedClearing
  participant Z as Zama services
  A->>V: Open round with member list
  A->>Z: Encrypted input and proof request
  Z-->>A: Verified input handles and proof
  A->>V: Propose invoice commitment and input
  B->>V: Approve invoice index
  A->>V: Freeze approved set
  Note over A,V: Aggregate batches and net each member
  A->>V: Deposit and reserve confidential funds
  A->>V: Check all positions
  V->>Z: Make feasibility bit publicly decryptable
  Z-->>A: Signed result via relayer
  A->>V: Relay finish with result and signatures
  alt insufficient
    V-->>A: Short, reservations retained
    A->>V: Add funds and reserve again
    A->>V: Check again and relay fresh signed result
  else sufficient
    V-->>B: Settled, internal credits available
  end
  B->>Z: Request own position with signed permit
  Z-->>B: Authorized reconciliation
~~~

The diagram uses the owner as payer for illustration. All creditors approve their own incoming edges. The owner freezes and starts checks. Aggregation, per-member netting and delivery of the signed result can be relayed. A failed result never discharges obligations. A successful retry uses the same release logic. After the one-day deadline, an unsettled round can be cancelled to release held funds. [Source](contracts/GuardedClearing.sol) defines the exact stage guards.

## Browser lifecycle

[workspace.js](frontend/workspace.js) (bundled as `/app.js`) defers SDK loading to live intent. The public homepage runs a wallet-free demonstration from [home.js](frontend/home.js) and the independent reference model; no FHE material is downloaded there. Single-thread WASM initialization overlaps [parameter retrieval](frontend/parameters.mjs). The release supplies the reviewed manifest. The browser verifies both digests, constructs the SDK client and performs active key checks before saving one atomic cache entry. Wallet access remains separate from preparation. [Delivery constraints](ARTIFACT-DELIVERY-COMPATIBILITY.md) and [worker study](BROWSER-LIFECYCLE-OPTIMIZATION.md) explain why RC4 retains the existing payload.

## Other paths

The [historical Tidepool wrapper](deployments/phase3.json) uses another token and vault with an unsupported dependency pairing. [Sepolia Privacy Pools](PHASE-IV.md) and [official NEAR quote research](SPONSORS.md) do not create a continuous route to the supported vault. The [AnomaPay proposal](ANOMAPAY-INTEGRATION.md) is conditional. None of these modules is required to inspect or settle the official example.
