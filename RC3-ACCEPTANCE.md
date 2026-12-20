# ClearZero — Keep the books private.

## Release decision · 20 December 2026

**HOLD. Send for independent verification only.** [Isolated candidate](https://clearzero-rc3-lab-964acfe.vercel.app) · [implementation b2378ef](https://github.com/nooboway/clearzero/commit/b2378ef1b16a97f8f26fdc1d2ea6afaaebe80837) · [results](RC3-BENCHMARK-RESULTS.md) · [comparison and reproduction](RC3-BASELINE-COMPARISON.md) · [design](RC3-IMPLEMENTATION.md).

| Requirement | Decision | Observation |
|---|---|---|
| Cold reliability 5/5 | FAIL | 3/5 ready. Manifest body timeout and DNS failure |
| Cold ≤60 seconds | FAIL | 0/5 within target. Successful minimum 157.565 s, median 241.051 s, maximum 281.629 s |
| Warm ≤15 seconds | PARTIAL | All five verified repeat loads passed with 7.219 s median. The first five failed before navigation. Overall 5/10 |
| Encryption plus input proof ≤30 seconds | PASS | 18.069 and 16.294 s with real official relayer responses |
| Official verification | PASS | Full-pair integrity checks and official SDK verification retained. Three successful fresh profiles saved verified pairs. Five successful restarts reused cached bytes with zero S3 requests |
| Default browser | PARTIAL | Chrome worked without transport overrides. Fresh readiness remains unreliable |
| Explorer and live separation | PASS | No preparation requests before explicit intent in all RC3 timing sessions that reached the controls. The evidence panel opens with no wallet action. Network access is still needed to load the page |
| Existing regression suite | PASS | Clean install, build, 16 contract tests, 25 reference and policy tests including three new tests, strict TypeScript, treasury and 8/8 local plus 8/8 hosted route checks |
| Production promotion | BLOCKED | Reliability and latency acceptance failed. No new financial execution |

### What was verified

[Proof 1](evidence/rc3-implementation/proof-1.json) and [proof 2](evidence/rc3-implementation/proof-2.json) used the hosted preparation-only control after verified cache reuse. The probe observed the browser's runtime-ready and inputs-ready marks, POST 202 and completed retrieval. Including the separate trial preparation click, user waits were 20.266 s and 16.932 s. The browser used synthetic inputs. No sign-and-run control was activated, no contract was redeployed and no transaction was broadcast. The historical settlement is still a separate RC2 result.

The Vercel lab project was created separately. Vercel labeled its initial deployment Production despite the preview target. Its identifier is 3qxDCaEoV8bgXaJSPUjpzrrhiKsE and the generated deployment URL is [here](https://clearzero-rc3-lab-964acfe-lh93noma6-nooboway.vercel.app). The existing production project and domain were not changed. No public mirror or new sponsor integration was introduced.

### Independent regression reproduction

Use a fresh detached checkout at b2378ef. Run npm ci --prefer-offline, npm ci --prefix treasury --ignore-scripts --prefer-offline, npm run compile, npm test, npm run test:reference, npm run build:ts, npm run build, npm run test:browser and npm run test:treasury. Then run node scripts/accept-browser.mjs https://clearzero-rc3-lab-964acfe.vercel.app --pages-only. Use the later evidence commit for comparison scripts and reports. Prior dependency advisories remain. The clean installs reported 13 high in core and 22 total in treasury. This is functional validation only.

[Regression exits](evidence/rc3-implementation/regression.txt) · [contracts](evidence/rc3-implementation/test.txt) · [reference](evidence/rc3-implementation/testreference.txt) · [local pages](evidence/rc3-implementation/testbrowser.txt) · [hosted pages](evidence/rc3-implementation/pages.txt) · [treasury](evidence/rc3-implementation/testtreasury.txt). The separate build reproduced the exact release manifest including all 37 payload records. The only changed application payloads relative to RC2 were index.html and app.js. Both [hosted hashes](evidence/rc3-implementation/changed-hosted.txt) matched.

The follow-up priority is to repeat from an independent network before drawing a broader conclusion about the delivery path. Keep RC3 isolated. Do not use the two earlier successful releases or this experiment to promise readiness within one minute.
