> Historical Phase I record. ClearZero and CapacityTrial are deprecated and unsafe for new use. The ten-member runs belong to CapacityTrial only. GuardedClearing supports at most five. See [current gate](REMEDIATION-STATUS.md).

# ClearZero Phase I acceptance report

**PARTIAL overall · December 18, 2026 · BSC testnet 97**

[Production demo](https://clearzero-bsc-4e80713f.vercel.app) · [Network manifest](deployments/bsc-testnet.json) · [Evidence index](evidence/manifest.json)

The deployed contract settled four distinct rounds. Five recorded outcomes include two successive states of one round. The 90-unit vault remained backed after a 100-unit deposit and 10-unit withdrawal. Final internal balances were 30, 25, 25, 5 and 5 cUSDCMock. No lending was involved.

## Deployment and provenance

Branch clearzero/phase-one began at c7aeb8f6805907d832e2f071ad0e191d532f8287. The deployed Solidity source is recorded in df6624be4fff55f2dfd209bd1a369201f0d39dd6. Solidity 0.8.27, Cancun, default unoptimized build. Hardhat 3.25.0, FHEVM Solidity and SDK 0.14.9, plugin 0.14.1 and viem 2.55.19. See README for layout, [attribution](docs/attribution.md) and [prior art](docs/prior-art.md).

- [FHECounter](https://repo.sourcify.dev/97/0x9beE26bc653F512652e73aB15651A6D2A29B7206) at 0x9beE26bc653F512652e73aB15651A6D2A29B7206. [Deployment](https://testnet.bscscan.com/tx/0x0e573b472ea5032fc1efd1516cdf0ec88ae1fe44b811b4c6d2e9e15963a37801) consumed 920,739 gas. [Increment](https://testnet.bscscan.com/tx/0x9f1fb48dee61a37c7d698bb6a0ab9456afd301c0737f8c79da6d383f0af5b19b) consumed 350,946 gas. Authorized result 7. Deployment 7.779 s, input 47.003 s, execution with simulation and confirmation 5.327 s, successful decryption 29.624 s and repeat 16.399 s. Failed permit attempts are discussed in limitations.
- [ClearZero](https://repo.sourcify.dev/97/0x4E80713f6D0D3E48CCb87D67624Be7844E1AEf0C) at 0x4E80713f6D0D3E48CCb87D67624Be7844E1AEf0C. [Deployment](https://testnet.bscscan.com/tx/0x6b62043ed8fc0ddeec9683a47763de87346673ec93a1ffe8b8a1d1a9e9e58bb6) consumed 3,800,872 gas. Both contracts matched creation and runtime bytecode exactly.
- [Deposit](https://testnet.bscscan.com/tx/0xe78607abe92e3f0de9eb48e2769b1a611952fff80abeea2cf779120ece16d097) and [withdrawal](https://testnet.bscscan.com/tx/0xd544e5bf4a96b8d4f0c1f360a555e4e5443b9111132b3385d7cc7f67425fd546) returned the requested encrypted amounts. See evidence/custody.json. Settlement moves internal claims. The wrapper moves tokens at custody boundaries.

## Measured outcomes

| Scenario and final receipt | Observed | Transactions | Gas | Estimated HCU | Proof ms |
|---|---|---:|---:|---:|---:|
| [01-circular](https://testnet.bscscan.com/tx/0x7cf69225d166fd07610f279bc714cd41786a371384011f2f4f7c578632042d94) | 300 discharged, zero net | 14 | 4548524 | 4590576 | 20451 |
| [02-residual](https://testnet.bscscan.com/tx/0x57ac23c205dfda5118c352af60145ffa1af25bfa0cf4514c3728aac46ed78692) | 270 discharged, 20 paid | 15 | 4953999 | 5133480 | 3517 |
| [03-insufficient-funding](https://testnet.bscscan.com/tx/0x8da4d32ba9b9e99b27909ff148ea046201f015676fd4e284199e005e8186d674) | 12 reserved, discharge withheld | 15 | 4497292 | 3675416 | 3140 |
| [04-funding-recovery](https://testnet.bscscan.com/tx/0x3f0a07e8bcd2b9a750719252b1730a13d677691b892cb75bca50fa029030a16a) | 8 added, 20 paid | 3 | 1589164 | 2532160 | 2974 |
| [05-multi-participant](https://testnet.bscscan.com/tx/0x426797412b0aa970f4afa62e225380a36c11809c46522c452d18fb55ebd63147) | 450 discharged, 20 paid | 21 | 7483369 | 8193864 | 5369 |

The 68 scenario transactions plus eight deployment, custody and gas distribution transactions are indexed by hash in evidence/receipts.json. Five further counter and token setup transactions have raw RPC records named after their hashes. Incoming funding is separate. The 81 outgoing transactions used 30,215,812 gas costing 0.0030215812 tBNB. The deployer retained 0.0934705314 tBNB. Four test accounts retained the remainder. No further funding is needed for this run.

## Acceptance matrix

| Requirement | Status | Basis |
|---|---|---|
| Funding, network, host and token preflight | VERIFIED | Both RPCs and evidence/network.json |
| Ten isolated repetitions | VERIFIED | run-1 through run-10, 30 passes |
| Original failure diagnosis | PARTIAL | Timing sensitivity reproduced, original cause unknown |
| Live FHE and source verification | VERIFIED | Counter result and exact Sourcify responses |
| Asset-backed deposit and withdrawal | VERIFIED | Signed decryption of transfer returns, internal balances and wallet |
| Mutual approval, immutable snapshot, encrypted aggregation and netting | VERIFIED | [Architecture](docs/architecture.md), receipts and position checks |
| Funding proof, release, discharge and recovery | VERIFIED | Historical stages 5, 5, 4, 5, 5 and matching proof handles |
| Concurrent isolation, cancellation and bounds | VERIFIED | Local integration tests only |
| A–E execution and reconciliation | VERIFIED | 72 distinct authorized handle checks, [round records](evidence/manifest.json) |
| Independent institutional control | PARTIAL | Separate keys within one OS trust boundary |
| Privacy and value conservation | VERIFIED | Within [documented assumptions](docs/privacy-model.md) and [financial model](docs/financial-model.md) |
| Benchmarks and capacity | PARTIAL | Live 3 and 5, local 20-edge boundary, no live 10-party test |
| Randomized reference testing | VERIFIED | 1,000 seeded oracle graphs and 12 encrypted local comparisons |
| Dual receipt and historical checks | PARTIAL | All receipts matched. Only PublicNode served historical reads |
| Web demo and Vercel | PARTIAL | Five tabs verified. Injected wallet signing untested. Static CLI deployment succeeded after automatic upstream Git linking failed |
| Competitor parity | BLOCKED | [Comparison](docs/competitive-benchmarks.md) lacks verified competing artifacts |
| Hackathon video and social submission | NOT IMPLEMENTED | Outside this implementation run |

Seven Hardhat tests and three reference tests passed. TypeScript checking passed. See [testnet replay](docs/testnet-execution.md), [limitations](docs/limitations.md), evidence/extended.txt and evidence/reference.txt. The protocol is unaudited. Independent viewers can verify signed feasibility and settlement state. Private amounts in this report are disclosed synthetic observations.
