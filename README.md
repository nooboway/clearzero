# ClearZero | BSC testnet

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
