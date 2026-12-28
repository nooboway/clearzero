# ClearZero · engineering decision · 20 December 2026

**Hold promotion.** Keep fix/dependency-and-performance separate. [Isolated RC2](https://clearzero-rc2-0ebe026.vercel.app) demonstrates genuine three-party settlement on BSC testnet. Default-browser delivery remains unreliable. No changes to existing contracts, the frozen branch or the live production project.

| Decision | Result | Basis |
|---|---|---|
| Tidepool dependency compatibility | BLOCKED | [Tagged OZ peer versus chain 97](../../DEPENDENCY-COMPATIBILITY.md). Retain experimental isolation |
| Cold performance | FAIL | Five standard attempts failed. A separate HTTP/1.1 financial session needed 227.070 s. Another recovered in 333.299 s |
| Warm performance | PARTIAL | [Five verified reloads](../../PERFORMANCE-OPTIMIZATION.md), zero storage requests and 7.359 s median. The five-second objective failed |
| Treasury responsiveness | PARTIAL | [Public reads work](../../TREASURY-PERFORMANCE.md). Hosted transport control reached registration in 246.7 s. Note discovery and proving unverified in this run |
| Judge experience | PARTIAL | [Wallet-free example](../../PRODUCT-ACCEPTANCE.md) passes desktop and mobile inspection. Hosted route checks remain intermittent |
| Financial execution | PASS | [31 replayed receipts](../../RELEASE-CANDIDATE-ACCEPTANCE.md), negative version 1, settled version 2, authorized 0 / 10 / 10. Seven proof operations under 30 s |
| Regression acceptance | PARTIAL | 16 contract and 22 reference/policy tests, strict project check, treasury checks and isolated final local 8/8 passed. Hosted serial suite 7/8 |
| Engineering reproducibility | PASS for core | Clean locked installs, successful compilation and build, 38/38 verified files. Experimental dependency and network reliability remain outside this pass |
| Zama submission readiness | PARTIAL | Genuine testnet evidence and demo. Verify presentation materials and judge environment before final submission |

## Release map

- Frozen branch fix/verified-fhe-delivery at 0ebe0261c512908037cc5a0a166c13a536b6c26d. Preserve its evidence and production release 46acad0.
- First [preview](https://clearzero-rc-0ebe026.vercel.app) at fd628a0. Initial traces, unfunded attempts and results live directly under [engineering-optimization](../../evidence/engineering-optimization/).
- [Second preview](https://clearzero-rc2-0ebe026.vercel.app) at f8d6eb4c457985bc82d71ff661790198758acafc. [RC2 directory](../../evidence/engineering-optimization/rc2/) contains the release, execution, browser and timing records. Subsequent changes are documentation, evidence and test harness controls. Treasury files are named by start time and record the transport or local control in their first entry where applicable.
- Test setup retained npm advisory warnings for core and treasury. No dependency overrides, exploitability assessment, production financial assurance or professional audit. [Track requirements](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon) and organizer judgment govern eligibility. Confirm the pitch video and X thread or article separately. No official NEAR funded execution, BNB Privacy Pools transaction or combined three-protocol settlement is claimed.

For judging, open the historical example without a wallet. Use the new round ID to inspect live settled state. Disclose preparation latency and the HTTP/1.1 control. Before promotion, repeat on a representative default browser connection, eliminate intermittent route failures and demonstrate reliable cold and warm preparation. The experimental wrapper is not a prerequisite for a scoped cUSDCMock demonstration.
