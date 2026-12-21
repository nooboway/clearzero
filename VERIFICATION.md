# ClearZero — Keep the books private.

## Final product candidate

[Hosted candidate](https://clearzero-product-2b696a1.vercel.app/) · [Final reproduction and release manifest](RELEASE-MANIFEST.md) · [User journeys](USER-JOURNEY-ACCEPTANCE.md). The RC4 payload assertions below apply only to a detached 4cefc5d checkout.

## RC4 release map

For RC4-specific checks, use the tip of **fix/rc4-infrastructure-and-integrations** for the reports and raw data. Record the full evidence revision with git rev-parse HEAD. Verify that the remote branch points at the same commit. The application code is frozen at the RC3 release. No RC4 deployment is necessary to serve identical files.

| Purpose | Implementation | Evidence |
|---|---|---|
| Original signing staging | [10b9e1b](https://github.com/nooboway/clearzero/commit/10b9e1b446d0d056f25986d160c61a67da07cd7b) | [32 receipts](evidence/fhe-delivery/receipts.json), [authorized log](evidence/fhe-delivery/round.ndjson) |
| [Live production](https://clearzero-bsc-4e80713f.vercel.app) | [46acad0](https://github.com/nooboway/clearzero/commit/46acad05edcb7867e3dfc624ae08823ec0d980d4) | Frozen [0ebe026](https://github.com/nooboway/clearzero/commit/0ebe0261c512908037cc5a0a166c13a536b6c26d), [production proof only](evidence/fhe-delivery/production-proof.ndjson) |
| [RC2 preview](https://clearzero-rc2-0ebe026.vercel.app) | [f8d6eb4](https://github.com/nooboway/clearzero/commit/f8d6eb4c457985bc82d71ff661790198758acafc) | [964acfe](https://github.com/nooboway/clearzero/commit/964acfeab2769fd05d3110124ac16cfc1d5578d8), [31 receipts](evidence/engineering-optimization/rc2/receipts.json), [authorized log](evidence/engineering-optimization/rc2/round.ndjson) |
| [RC3 lab and retained RC4 payload](https://clearzero-rc3-lab-964acfe.vercel.app) | [b2378ef](https://github.com/nooboway/clearzero/commit/b2378ef1b16a97f8f26fdc1d2ea6afaaebe80837) | [ee9f5f4](https://github.com/nooboway/clearzero/commit/ee9f5f41766104ed507fdb43f4a4cc0ad9f65218), [RC4 tools 807df9a](https://github.com/nooboway/clearzero/commit/807df9ac3ad9c1a809b5895af69f22959b3ec1bc) |

The independent diagnostic branch research/rc3-independent-diagnostics at 50305380c0fc7df6d36966e5da9f6289df63874c was read from the separate local checkout. Its browser and retrieval work is independent of [8f9e546](https://github.com/nooboway/clearzero/commit/8f9e546ec3853df2b140a163009e96b8f4c3a478). It was neither copied into this release nor changed.

### Contract identity

BSC testnet 97. [Deployment manifest](deployments/phase2.json) records exact creation and runtime matches for [GuardedClearing 0xf6de803c23e7ffc563dca42bf389cf573a6758cd](https://repo.sourcify.dev/97/0xf6DE803c23E7fFc563dcA42Bf389CF573a6758CD). Its immutable asset is [cUSDCMock 0xbD875FBC6048461f703691793049Da082CeF9e78](https://testnet.bscscan.com/address/0xbD875FBC6048461f703691793049Da082CeF9e78#code). Preserve exact Solidity line endings. The separate historical [Tidepool addresses](deployments/phase3.json) are excluded from this reconciliation.

### Inspect without signing

Open Explore verified settlement in the lab. Expand the receipt details. For live read-only inspection, select the official asset, paste either round ID in Selected round and choose Read round.

- Staging example, [settlement](https://testnet.bscscan.com/tx/0xcdb1846b081d63aca0663c496aabfc7e08ace4786fb9e7b9cf428982b77a19d8) — `0x32722aa5d78bf41438d102075dd00cac554786de0ad27c11f782f40409748e3b`
- RC2 example, [settlement](https://testnet.bscscan.com/tx/0xbe4d3a59d2aea17a08c9db9cd66df0d07342231463ea5b2f030b084f8dc4bcb2) — `0x9ec5d20cfdc7c8d2622de53e433db06900b141266229a1a33085d18458e03ecb`

[Fresh chain replay](evidence/rc4/replay.json) checked the token pointer, successful receipt status, blocks, hashes, sender, destination and fees for all 63 transactions including gas funding. Status events follow Open → Frozen → Pending → Short → Pending → Settled, with checks at versions 1 and 2. Total fees were 881,289,900,000,000 and 879,165,500,000,000 wei respectively. The [offline check](evidence/rc4/consistency.txt) separately recomputes account arithmetic and checks disclosed synthetic balances. Logs are authorized historical observations, not fresh decryption. RC2's signed run used an automated wallet adapter and HTTP/1.1 control. See [conditions](RELEASE-CANDIDATE-ACCEPTANCE.md). RC4 performed no transaction.

### Run from a fresh checkout

Use full Git history, Node 24, npm and ordinary Chrome. No wallet, partner JWT or signer is required.

~~~sh
npm ci
npm ci --prefix treasury --ignore-scripts
npm run compile
npm test
npm run test:reference
npm run build:ts
npm run build
node scripts/rc4-release.mjs
node scripts/rc4-replay.mjs
npm run test:browser
node scripts/accept-browser.mjs https://clearzero-rc3-lab-964acfe.vercel.app --pages-only
node scripts/rc4-explorer.mjs
# PublicNode may return no historical Sepolia receipt. Keep that failure and run the two read-only alternatives below.
npm run test:treasury
# node treasury/test.mjs --drpc-read-only
# node treasury/test56.mjs
~~~

The [local checks](evidence/rc4/testbrowser.txt) use built assets and real read-only RPC. The [hosted checks](evidence/rc4/hosted.txt) use the existing lab. For a missing historical Sepolia receipt, keep the default failure and separately run these read-only controls.

~~~sh
node treasury/test.mjs --drpc-read-only
node treasury/test56.mjs
~~~

PublicNode returned no receipt for the first historical registration twice. [dRPC](evidence/rc4/drpc.txt) validated all eight Sepolia receipts. The separate [chain 56 check](evidence/rc4/56.txt) reads configuration and evaluates saved quotes only. No quote is current spending advice. The optional test flag changes only the Sepolia treasury test transport. Omit it to return to the default. An initial BSC replay also received a null historical receipt through PublicNode. The final replay uses the public BNB Chain seed RPC. Neither change affects live Zama verification.

See [regressions and decision](RC4-ACCEPTANCE.md), [browser results](RC4-BENCHMARK-RESULTS.md) and [reproduction](RC4-BASELINE-COMPARISON.md). The contract tests are local simulations. Existing dependency advisories, variable cold readiness, optional integration gates and independent security review remain open.
