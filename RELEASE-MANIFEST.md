# ClearZero — Keep the books private.

## Final product candidate

- Branch release/final-product-experience, implementation [2b696a18e6e2e88beab0762eda5ed28f51658b99](https://github.com/nooboway/clearzero/commit/2b696a18e6e2e88beab0762eda5ed28f51658b99). Evidence is the subsequent branch commit. Record its full SHA with git rev-parse HEAD before review.
- [Public candidate](https://clearzero-product-2b696a1.vercel.app/) · [Hosted release](https://clearzero-product-2b696a1.vercel.app/release.json) · [Saved hashes](evidence/final-product/release.json) · [Preview headers](evidence/final-product/preview-headers.json).
- Isolated Vercel project clearzero-product-2b696a1, deployment dpl_3VErV93FZZwp9BGWFCwQ1ansyHJm. Vercel assigned its first deployment the production label within that new project despite the preview target. The existing [production service](https://clearzero-bsc-4e80713f.vercel.app) remains at 46acad0. [Hosted checks](evidence/final-product/hashes.txt) matched the original production file map and all four changed candidate payloads. No existing domain was reassigned.
- Baseline [4cefc5d](https://github.com/nooboway/clearzero/commit/4cefc5d3973658e58ed6098d3517e93b78d2469a), independent technical review 874d953 on research/rc3-independent-acceptance. That review applies to the baseline. Independent hosted review of this release remains pending.
- [Chain 97 deployment](deployments/phase2.json) unchanged. No changes to contracts, deployments, parameter fetching and verification, trial source or sponsor providers. Of 37 built assets, four names or hashes differ from RC3. They are index.html, app.js, a shared chunk and the dependent trial bundle. No network-generated key or CRS was copied to Vercel.

### Reproduction

Use Git history, Node 24, npm and Chrome. From the evidence checkout run the following without credentials or wallets. For a byte comparison use release.json's files map, since the build also embeds the current checkout commit as metadata.

~~~sh
npm ci
npm ci --prefix treasury --ignore-scripts
npm run compile
npm test
npm run test:reference
npm run build:ts
npm run build
npm run test:browser
node scripts/product-check.mjs
node scripts/product-boundaries.mjs
node scripts/product-check.mjs https://clearzero-product-2b696a1.vercel.app .local/review-pages
node scripts/accept-browser.mjs https://clearzero-product-2b696a1.vercel.app --pages-only
node scripts/rc4-replay.mjs
~~~

The default treasury test can stop when PublicNode returns no historical Sepolia registration receipt. Preserve that failure. The next two read-only commands check the same eight receipts through dRPC and run the otherwise skipped chain 56 configuration checks.

~~~sh
npm run test:treasury
node treasury/test.mjs --drpc-read-only
node treasury/test56.mjs
~~~

Optional public testnet preparation and proof only. Start with unused directories. Do not export Chrome profiles. The second command uses the first command's profile and invokes Prepare test wallets only. No funded workflow is authorized.

~~~sh
node scripts/product-live.mjs .local/verification-results .local/verification-profile
node scripts/product-proof.mjs .local/verification-results .local/verification-profile
~~~

[RC4 verification history](VERIFICATION.md) · [Independent review tasks](FINAL-PRODUCT-ACCEPTANCE.md). Rollback requires no production action. Keep the candidate isolated and use the frozen baseline for comparison.
