# ClearZero | BSC testnet

## Optimization branch · preview only

[RC2 application](https://clearzero-rc2-0ebe026.vercel.app) · [Decision](ENGINEERING-SPRINT-STATUS.md) · [New signed round](RELEASE-CANDIDATE-ACCEPTANCE.md) · [31 receipts](evidence/engineering-optimization/rc2/receipts.json)

The preview opens the previously verified historical example. The new three-party round is separate. Use its ID from the acceptance report to inspect it. Only BSC testnet cUSDCMock is supported for this demonstration. The guarded limit is 2–5 participants and 20 obligations. No production financial readiness, professional audit or three-sponsor settlement is claimed. Browser delivery remains network-sensitive.

## Frozen production baseline · verified browser delivery

[Baseline FHE acceptance decision](FHE-REMEDIATION-STATUS.md) · [Signed three-party settlement](FHE-BROWSER-ACCEPTANCE.md) · [Public receipts](evidence/fhe-delivery/receipts.json) · [Measured performance](FHE-PERFORMANCE.md)

On the [live application](https://clearzero-bsc-4e80713f.vercel.app), choose official cUSDCMock and use **Prepare encryption**. The first load can take over a minute. A verified pair is reused after refresh when browser storage is available. To inspect the latest receipt, paste the following round ID in **Selected round** and choose **Read round**.

`0x32722aa5d78bf41438d102075dd00cac554786de0ad27c11f782f40409748e3b`

The earlier remediation report below describes the prior deployment. Its FHE timeout was followed by a successful fresh browser round. Use [current setup and verification](FHE-RESEARCH-REPRODUCTION.md) for this release.

[Remediation gate](REMEDIATION-STATUS.md) · [Wallet demo](https://clearzero-bsc-4e80713f.vercel.app) · [Guarded deployment](deployments/phase2.json) · [Sponsor matrix](SPONSORS.md)

Use disposable accounts and synthetic test values only. GuardedClearing supports 2–5 participants and up to 20 obligations. The default workflow uses official cUSDCMock. The separate [Tidepool deployment](deployments/phase3.json) uses an unsupported historical wrapper dependency pairing. No production assurance or completed three-provider settlement.

## Verify the supported application

Use a fresh Git clone with Node 24.15, npm 11, installed Chrome stable and internet access for package, compiler, RPC and provider reads. Playwright Core is locked in the root package. No private credentials are required.

```powershell
npm ci
npm ci --prefix treasury --ignore-scripts
npm run compile
npm test
npm run test:reference
npm run build:ts
npm run build
npm run test:browser
npm run test:treasury
node treasury/browser-test.mjs read connect
node scripts/verify-guarded.mjs
git diff --exit-code -- evidence deployments
```

The last browser check creates a disposable local profile and signs a Sepolia login. Use only the shown arguments. No transactions are needed. The two mobile and desktop tests use local static files and live reads. To compare a matching release build to production run `node scripts/accept-browser.mjs https://clearzero-bsc-4e80713f.vercel.app` at the implementation commit in the hosted release.json. From the documentation branch use `node scripts/verify-release.mjs` for an independent full-file comparison against the recorded manifest. Use `node scripts/hosted-login.mjs` to exercise sign-in and encryption without sending transactions. Only publish the release manifest and its listed files. Preserve the generated hashes and use a clean checkout.

Historical evidence regeneration is separate. In a disposable copy only, `node treasury/test.mjs --record` refreshes the two Sepolia reconciliation records. Phase I launchers are retired. The independent assessments and recorded transactions remain historical, including demonstrations of duplicate reuse.

## Records

- [Guarded clearing](PHASE-II.md) and [Tidepool](PHASE-III.md)
- [Sepolia treasury](PHASE-IV.md) and [browser evidence](PHASE-IV-B.md)
- [Historical Phase I report](REPORT.md), [hardening](HARDENING.md) and [capacity limits](remediation/CAPACITY.md)
