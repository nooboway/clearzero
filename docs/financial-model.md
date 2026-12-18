# Financial model

The settlement unit is one millionth of cUSDCMock. Each encrypted edge uses uint32, at most 4,294.967295 units. Twenty maximum edges sum to 85,899,345,900 base units, within uint64. Zero edges by value are permitted. Encrypted additions widen each amount before aggregation.

For each member, let M be min(incoming, outgoing). Payable equals outgoing minus M. Receivable equals incoming minus M. Summing the signed differences cancels every edge exactly once. The net debit sum therefore equals the credit sum. Each reservation must cover its own payable. No intraround borrowing is permitted.

The successful commit adds held minus payable plus receivable to free, then clears held. A failed proof reverts. A verified false bit retains the reservations and withholds discharge. Cancellation returns held. Free plus held is conserved across internal actions. The uint64 balance bound relies on the trusted token enforcing its own uint64 supply and reporting genuine transfer amounts. Direct token gifts to the vault create uncredited surplus. The contract has no rescue facility.

Fixture C concerns legally available round funds. A had 70 free, reserved 12 and retained 58 outside the round. D locked another 8. The public synthetic examples measure liquidity relative to separately prefunding each gross obligation. They do not measure capital savings against every possible payment ordering.
