> Historical Phase I record. ClearZero and CapacityTrial are deprecated and unsafe for new use. The ten-member runs belong to CapacityTrial only. GuardedClearing supports at most five. See [current gate](../REMEDIATION-STATUS.md).

# Testnet execution

The recorded network is chain 97. The BNB seed RPC and PublicNode agreed on all receipts, including the original funding receipt at block 149235363. See evidence/network.json for the precise endpoints and code hashes. The first five addresses are proxy hosts. Code equality alone does not identify implementations.

For a fresh run use a separate extracted archive with no .local directory. Preserve the included evidence before starting. The local account must control the new Windows DPAPI files. Never send private keys to another person. The commands below spend test gas. Stop on an error and inspect existing transaction hashes before resuming. Do not rerun wrap against a funded account blindly.

```powershell
Rename-Item evidence archived-evidence
New-Item -ItemType Directory evidence
npm ci
npm run compile
npm test -- --no-compile
node scripts/check.mjs
./scripts/address.ps1
# Fund that public address with testnet gas, then proceed
./scripts/run-counter.ps1
node scripts/live.mjs input
./scripts/live.ps1
node scripts/source.mjs
./scripts/wrap.ps1
./scripts/vault.ps1
node scripts/verify.mjs
./scripts/custody.ps1
./scripts/participants.ps1 inputs
./scripts/participants.ps1 rounds
./scripts/participants.ps1 audit
node scripts/independent.mjs refresh
node scripts/price.mjs
node scripts/build.mjs
```

The script wraps 100 units, enables the vault for a day, deposits 100 and withdraws 10. Four additional test signers each receive 0.001 tBNB. Encrypted inputs stay under .local. The two counter stages now use separate deployment and SDK scripts. The original template helper cannot encrypt on public networks. Sourcify requires the Hardhat project/ source prefix. The first unsuccessful submission is preserved in source.json. source-final.json and vault-source.json contain exact matches.

Record counter, mint, approval and wrap hashes with node scripts/receipt.mjs HASH. The budget, report and frontend are tied to the December run. Update the deployment metadata, signer and contract addresses before publishing a different run. The static deployment used vercel deploy --prod from public-demo. No upstream GitHub integration is configured.

The independent verifier compares receipt status, gas, logs and block hashes, then queries state. The BNB seed endpoint lacked historical trie data. PublicNode supplied historical state for all checkpoints. Both supplied final state. A third party can reproduce these observations while archive access remains available. Each local participant signed an individual decryption permit. Reconciliation files are disclosed synthetic observations and cannot prove a secret value to a third party by themselves.
