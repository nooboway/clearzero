# Reproducing official artifact verification

Baseline 360279f on remediation/antigravity. Work branch fix/verified-fhe-delivery. Baseline traces [hosted](remediation/hosted-wallet.txt) and [isolated](remediation/local-encryption.txt) recorded a ten-minute preparation timeout. In the latter run the only pending request was Zama public storage. The earlier frontend used SDK discovery and whole-object download at startup of encryption. We used those traces instead of repeating an unbounded download. The new [browser trace](evidence/fhe-delivery/local-chrome.txt) reached official input proof generation with actual encrypted inputs.

## Run without a funded account

Use Node 24.15, npm 11.12 and installed Chrome with internet access. From a clean Git checkout run the commands below. No deployer or participant credentials are needed.

```sh
npm ci
npm ci --prefix treasury --ignore-scripts
npm run compile
npm test
npm run test:reference
npm run build:ts
npm run build
npm run test:browser
npm run test:treasury
node treasury/check-routes.mjs
node scripts/verify-guarded.mjs
node scripts/verify-seal.mjs
npm run fhe:artifacts:verify
node scripts/hosted-login.mjs --local --encrypt-only
node scripts/fhe-reconcile.mjs
node scripts/fhe-evidence.mjs
node scripts/fhe-hashes.mjs https://clearzero-bsc-4e80713f.vercel.app evidence/fhe-delivery/production.json
```

To measure fresh public discovery without changing the published snapshot, run `node scripts/fhe-retrieve.mjs` followed by `npm run fhe:artifacts:verify`. The optional --balances flag on retrieval also queries the five existing public test accounts. [Baseline balances](evidence/fhe-delivery/balances.json) are in wei at block 149459972. The deployer held 0.0774191066 tBNB. The [live deployment check](evidence/fhe-delivery/live-pairs.json) reconfirmed the official and experimental asset pairs.

## Package and artifacts

The [published SDK](https://registry.npmjs.org/@fhevm/sdk/-/sdk-0.14.9.tgz) and npm lock resolve to 0.14.9. Registry dist.integrity and installed lock integrity matched [the reproduction record](evidence/fhe-delivery/node.json). The follow-up exact package declaration removes the caret without changing resolved bytes.

Inspected the installed core/types/fheEncryptionKey.ts, core/key/ensureFheEncryptionKeyDownload.ts, core/key/verifyFheEncryptionKeyBytes-p.ts, core/modules/relayer/module/fetchFheEncryptionKeySource.ts, core/clients/decorators/base.ts and viem/clients/createFhevmClient.ts. Supplied bytes enter the official client path and undergo the active KMS checks. The fetch instrumentation in the Node experiment rejects unexpected S3 refetch and measures time until the first official proof request. The SDK creates the local proof before requesting and checking the relayer response.

The [official discovery endpoint](https://relayer.testnet.zama.org/v2/keyurl) supplied decimal IDs converted to canonical 32-byte hex. The [verified manifest](evidence/fhe-delivery/manifest.json) records both current IDs, exact source URLs, retrieval time and hashes. Neither historical ID was used to select a key.

| Measurement | This run |
|---|---:|
| Discovery | 1.224 s |
| Compact key, 33,018 bytes | 3.273 s |
| CRS 2048, 4,571,368 bytes | 81.283 s |
| Node import / runtime | 0.280 / 0.152 s |
| Caller-supplied client verification | 6.964 s |
| Fresh uint32 + uint64 before first relayer request | 9.307 s |
| Relayer round trip and SDK validation | 7.262 s |
| Returned handles / proof length | 2 / 262 bytes |

Downloads overlapped. The pre-request interval includes setup and local proof generation, not an isolated cryptographic microbenchmark. The [repeat verification](evidence/fhe-delivery/recheck.txt) took 3.291 seconds with the same checks and fresh proof. Timing depends on the connection and machine. Browser invoice transactions use one handle each and a 230-byte proof.
