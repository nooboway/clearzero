# Protocol architecture

ClearZero combines a single-asset vault, obligation registry and settlement engine. Its immutable ERC-7984 wrapper is the asset identity of every round and edge. A sender signs an encrypted proposal, a creditor independently approves its immutable index, and the opening participant freezes a complete approved set. The pair of round ID and edge index is unique. One edge cannot be moved to another round. Economically identical invoices can still be submitted again under new IDs.

Open → Frozen → Pending → Short → Pending → Settled. An expired unfinished round can be cancelled by anyone after 24 hours. Terminal IDs cannot be reopened. An approved edge is discharged exactly when its round is settled.

Aggregation advances a cursor across immutable edges. Each member is netted once after the cursor finishes. A participant may lock up to the minimum of requested and free funds. Reservations remove funds from the free ledger. The owner requests a single feasibility bit from encrypted comparisons across all members. Pending disallows further reservations. Each recheck computes and stores its own ciphertext handle. The contract checks KMS signatures against the stored handle and the submitted Boolean. No off-chain operator chooses the result. Only successful finish updates all free balances and discharge in one EVM transaction. Funding and proof collection are staged. Coprocessor execution and user decryption remain asynchronous.

Only the fixed official token is trusted for external movements. Its encrypted transfer return value determines ledger movements, even if zero. Local FixtureToken intentionally omits operator checks and refuses deployment outside chain 31337. SumBench is a local measurement tool.
