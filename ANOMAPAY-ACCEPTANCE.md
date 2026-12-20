# ClearZero — Keep the books private.

## Secondary track gate

| Check | Decision | Basis |
|---|---|---|
| Technical feasibility | PARTIAL | [Package inspection](ANOMAPAY-FEASIBILITY.md) supports building receiver lists. No verified service configuration for the selected asset. |
| Execution | BLOCKED | No authenticated test service, funded compatible test asset or verified chain 97 route. Zero transactions, zero receipts, no balance change claimed. |
| Eligibility | BLOCKED | No demonstrated AnomaPay use in ClearZero. |

The [HackQuest brief](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon) allows broader adoption and education entries. Its provisional criteria include actual use or adoption support, usefulness, ease and quality. The genuine execution gate here is ClearZero's engineering requirement. It is not an assertion that every sponsor entry needs a chain 97 transaction.

**Smallest next step** — Ask Heliax for an enabled test deployment and SDK-compatible service client instructions, backend/indexer/Envio access, forwarder and adapter addresses, supported token registry, test funds and gas requirements. Confirm whether chain 97 is supported. If only Sepolia is offered, keep the demonstration separate. Configure access privately. Reopen [the design](ANOMAPAY-INTEGRATION.md) only after checking token identity and end-to-end zero-mainnet cost.
