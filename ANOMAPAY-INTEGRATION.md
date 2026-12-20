# ClearZero — Keep the books private.

## Design only · no executable adapter

| Option | Financial consequence | Decision |
|---|---|---|
| Fund a short round | Needs an accepted public withdrawal asset on chain 97, wrapping and a new reservation before deadline | Blocked by asset and network |
| Distribute a participant's residual credit | After settlement that participant can fund its own payouts from available proceeds | Preferred if gates clear |
| Pay net creditors again from a central account | Duplicates existing vault credits and assumes access to all private positions | Reject |

An authorized participant would reconcile a settled credit locally and elect to withdraw available funds. Verify the exact amount moved, unwrap, then verify the underlying contract, chain, decimals and received balance. Require the same registered asset in AnomaPay. Obtain explicit approval of amount, recipients and fees before minting. Never infer interoperability from a ticker. The historical Tidepool token and official test wrapper are separate.

The objective is onward payment to that participant's suppliers. Never pay the original net creditors twice. For a batch, require verified available resources to cover outputs and fees in each asset. Track change, use a unique payout reference and reconcile indexed outputs, consumed inputs, change and final receipt before allowing another attempt. An ambiguous remote result requires a status check before resubmission. A failure leaves ClearZero settlement final.

Wrapping, unwrapping, approvals, mint and exit can expose wallet addresses, amounts and timing. Shielded receivers can reduce public linkage inside the pool. Do not export the full netting graph to the prover. Keep discovery and spending material separate. Ethereum Sepolia alone could support a standalone synthetic exercise after access is established. It cannot discharge or fund a chain 97 obligation.
