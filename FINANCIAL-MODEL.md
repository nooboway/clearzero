# ClearZero — Keep the books private.

## Multilateral netting

For each directed, approved obligation from i to j, let xᵢⱼ be its amount. Sum independent invoices even when their amounts match. Define outgoing Oᵢ as the row sum and incoming Iᵢ as the column sum. The contract computes matched Mᵢ = min(Oᵢ, Iᵢ), payable Pᵢ = Oᵢ − Mᵢ and receivable Rᵢ = Iᵢ − Mᵢ. At most one residual is positive per member.

Each edge contributes once to both totals, so ΣO = ΣI and ΣP = ΣR. Gross prefunding G = ΣO. Required net liquidity L = ΣP. For G > 0 the comparison is 100 × (G − L) / G. With a zero gross amount the percentage is undefined. A zero-valued encrypted edge is possible and still counts as an edge.

| Member | Incoming | Outgoing | Pay | Receive | Final free |
|---|---:|---:|---:|---:|---:|
| A | 80 | 100 | 20 | 0 | 0 |
| B | 100 | 90 | 0 | 10 | 10 |
| C | 90 | 80 | 0 | 10 | 10 |
| Total cUSDCMock | 270 | 270 | 20 | 20 | 20 |

The [RC2 run](RELEASE-CANDIDATE-ACCEPTANCE.md) used 100, 90 and 80 on A→B, B→C and C→A. The 92.59% reduction compares required prefunding with paying all three gross amounts upfront. It excludes gas, timing and other financing costs. A one-directional network without offsets can require all gross liquidity. A balanced cycle can require zero.

## Accounting invariants

- Deposit increases free balance by the confidential token's actual transfer result. Withdrawal selects zero when free liquidity is insufficient and subtracts the actual amount moved. Held funds cannot be withdrawn.
- Reservation moves min(requested, free) from the participant's free balance into this round's held balance H. Across concurrent rounds, sum free plus all held amounts. Moving funds between these buckets preserves the sum.
- Feasibility requires Hᵢ ≥ Pᵢ for every member. A first reservation of 12 failed against 20. The negative result left funds held. Adding 8 and checking again changed the outcome without resubmitting invoices.
- Settlement adds Hᵢ − Pᵢ + Rᵢ to free and clears Hᵢ. The total is conserved because residuals balance. Cancellation after timeout returns Hᵢ without payment. Separate token exit is required to return wallet liquidity.

These equations assume representable values and the expected asset behavior. Each six-decimal invoice is an unsigned 32-bit raw value (maximum 4,294.967295 tokens). Twenty maximum invoices total 85,899,345,900 raw units, within 64-bit round arithmetic. Vault balances also use 64 bits. A round bound alone does not prove unlimited cumulative custody safety. Contract limits of 2–5 distinct members and 20 edges are input limits, not throughput guarantees. See [source](contracts/GuardedClearing.sol) and [regression evidence](VERIFICATION.md).
