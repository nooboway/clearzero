[Sponsor matrix and mainnet funding preflight](SPONSORS.md)

[Phase IV-B · Browser execution, BSC redemption and network limits](PHASE-IV-B.md)

[Phase IV · Shielded Treasury](PHASE-IV.md)

[Phase III funding status and evidence](PHASE-III.md)

[Phase II acceptance and Phase III testnet evidence](PHASE-II.md)

[Historical Phase I acceptance decision](HARDENING.md)

# ClearZero | BSC testnet

[Wallet demo](https://clearzero-bsc-4e80713f.vercel.app) · [Acceptance report](REPORT.md) · [Deployment](deployments/bsc-testnet.json) · [Evidence](evidence/manifest.json)

ClearZero settles approved encrypted obligations using reserved cUSDCMock. Use only synthetic amounts and disposable BSC testnet accounts. No security audit.

## Verify locally

Use Node 24.15, npm 11 and PowerShell 7. Install the lockfile and run the tests.

```powershell
npm ci
npm run compile
npm test -- --no-compile
node --test reference/model.test.mjs
./node_modules/.bin/tsc.cmd --noEmit
node scripts/check.mjs
node scripts/independent.mjs refresh
node scripts/report.mjs
node scripts/build.mjs
```

Use a working copy for refresh because it updates the saved evidence. The RPCs require internet access. Refresh reads all 76 hashes in events.ndjson. Use node scripts/receipt.mjs HASH for individual transactions, including the counter and token setup. The evidence folder also includes original receipts and public key-free decryption observations. Third parties can confirm state, proof acceptance, ACL handles and receipts. Private plaintext checks require authorized participants. See [execution](docs/testnet-execution.md) for replay.

## Layout

- contracts contains ClearZero, the template FHECounter and two local fixtures.
- test contains Hardhat integration and reduction tests. reference contains the independent BigInt oracle.
- scripts contains testnet clients, signers, replay, reporting and verification.
- frontend contains the wallet console. scripts/build.mjs emits static files in public-demo.
- evidence and deployments contain the recorded run. docs covers design, trust and limitations.
- TEMPLATE.md, tasks and ignition retain upstream examples. Use the BSC scripts here for this deployment.
