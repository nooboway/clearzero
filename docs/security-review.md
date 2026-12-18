# Security review of the Phase I deployment

Scope is contracts/ClearZero.sol at 2ad00f9. Evidence is under evidence/hardening. This is a developer review supported by an independent static analysis engine. No dedicated audit skill was installed and no independent human signed off. No live attacks against third-party systems were performed.

## Financial argument and bounds

For each participant define outgoing O, incoming I, payable P = O - min(O,I) and receivable R = I - min(O,I). Each processed edge contributes its amount once to both sides. Therefore sum(P) equals sum(R). Twenty edges of at most 4,294,967,295 base units each give at most 85,899,345,900 per direction, below 2^64. Netting can begin only after all edges were processed. The processed cursor and ready bit prevent counting a position twice.

Let L be the sum of all free balances and every live reservation across rounds. Deposits increase L by the encrypted amount actually returned by the wrapper. Withdrawals decrease L by actual returned value and can request at most free balance, otherwise the contract selects zero. A reservation moves min(free, request) between buckets. A failed feasibility decision keeps held funds locked. Cancellation returns held funds once. Successful release adds held - P + R back to each free balance. Every held subtraction is backed by the signed conjunction, and the net change to L is zero. Pending forbids changes to the checked reservation. Settlement and expiry are mutually exclusive at the deadline.

These arguments require a correct, non-reentrant asset, total wrapper supply bounded by uint64, faithful transfer returns, correctly enforced FHE ACLs and authentic proofs. They do not prove arbitrary token safety. The local fixture omits operator checks. Direct gifts to the vault can leave surplus assets without an internal claim. Mock tests cannot establish production cryptography or service availability.

## Findings

1. **High business risk, open on the deployment.** Two proposals can reuse an encrypted input. Each requires its own approval. The local regression records 12 plus 12 payable after both approvals. Replaying one approval, processing again, reopening a settled ID or submitting a second finish fails. Reviewing invoice identity at approval is essential. GuardedClearing.sol is an isolated mitigation candidate. It binds an input handle to one use per sender and a nonzero invoice commitment to one active or settled round per debtor-creditor pair. Cancellation permits fresh encryption for the same invoice. Parties must independently validate a canonical salted invoice commitment. New commitments for one economic obligation remain possible. No existing round is migrated.
2. **Availability and consent.** The owner can withhold freeze or check. A participant can fill proposal slots or leave an edge unapproved. Any member can initiate a new round and public IDs can collide. Use unpredictable IDs and explicit off-chain agreement. After 24 hours anyone may submit cancellation. There is no automatic refund transaction.
3. **Custody and trust.** Operator expiry interrupted a real browser run. Authorize immediately before each deposit and inspect the actual moved amount. The asset and FHE hosts are trusted external dependencies. Review callback behavior and guard custody and state transitions before changing assets or deploying for value.
4. **Privacy.** Membership, edge endpoints, timing and feasibility are public. Repeated feasibility checks reveal information. ACL revocation cannot erase previous decryptions. The published amounts are deliberate synthetic disclosures.
5. **Proof policy.** Only the owner requests a check. Anyone can relay a valid current signed result. The active handle and claimed boolean are verified together. The version is telemetry. A stale result, cross-round result, mismatched boolean or empty proof failed locally. A valid third-party relay succeeded.

## Static analysis

Slither 0.11.6 inspected the original build before benchmark and guard variants. The saved 25 findings include five reentrancy-no-eth and two reentrancy-events warnings requiring the dependency assumptions above, eleven timestamp warnings around deadline logic, six ignored returns for ACL side effects and one strict equality in discharged. Exact equality to Settled is required because Cancelled is a distinct terminal state. No blanket suppression or clean audit claim is warranted.

For a comparable scan, compile the public phase-one-baseline branch and run the following with Slither installed. Compare by source and detector because generated artifacts and dependency versions affect counts.

```
slither . --hardhat-ignore-compile --filter-paths "node_modules|FixtureToken|SumBench|FHECounter"
```
