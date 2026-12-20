# ClearZero — Keep the books private.

## Who learns what

| Observer | Information available |
|---|---|
| Public chain reader | Addresses, membership, invoice direction, commitments, handles, approvals, timing, transaction costs, stage changes and the public feasibility result |
| Submitting browser | Plaintext before encryption, prepared input material and local results. Browser compromise is outside the guarantee. |
| Authorized participant | Their own permitted incoming and outgoing totals, residuals and vault values through the SDK. Counterparties must still agree on commercial terms. |
| Contract and FHE infrastructure | Permissioned ciphertext operations, access-control grants and a deliberately public feasibility bit. Correctness depends on the host, coprocessors, gateway, KMS and verifier configuration. |
| RPC, relayer and hosting providers | Request timing, IP or other transport metadata and requested public objects or chain reads. Public parameter delivery does not require sending invoice plaintext. |

[Contract grants](contracts/GuardedClearing.sol) preserve the contract's access and grant participant access to selected handles. The [browser trial](frontend/trial.js) uses a signed permit and transport key for authorized results. Approval records agreement with an indexed edge. It does not independently attest that the encrypted amount matches an off-chain invoice. Use unpredictable invoice commitments and verify references with the counterparty.

Public proof verification checks the released feasibility bit for the pending handle. It does not publish every balance. Repeated shortfalls, small groups, known invoices and public funding can still reveal bounds or exact values. Onboarding, token approvals, wrapping, unwrapping and cross-chain transfers may connect identities, exact token amounts and timestamps. Confidential amounts do not provide anonymity.

The browser caches the public key and CRS together. Each restarted preparation checks their integrity and network status again. Do not put wallet keys, permits, service credentials or private reconciliation data in the public evidence set. Published plaintext amounts are intentionally disclosed synthetic fixtures. The public receipts establish execution. They do not independently reveal private balances.

Historical providers have separate trust assumptions. Community Tidepool delivery does not establish official NEAR execution. Privacy Pools screening and proving are separate from Zama. Any future AnomaPay flow would require review of intent and witness exposure to its transaction service, prover and indexer. No claim of protection from all operators or of production security is made.
