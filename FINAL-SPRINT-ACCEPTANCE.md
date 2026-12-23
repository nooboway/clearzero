# Final sprint — acceptance report

Status legend: **VERIFIED** (executed in this sprint with recorded evidence), **PARTIAL** (the stated part was executed; the rest was not), **NOT RUN**, **BLOCKED**.

## 1. Release under test

| Item | Value |
|---|---|
| Branch | `redesign/product-experience` |
| Base | `9bdcdb3f0983db5107af4ab2f34a1c89fea00db3` (`release/zama-presentation`) |
| Prior RC commits | `74e7f3463709bd9c5a583ef9c4439efe9a8b786f`, `e0879f1e460620283833df2d747b5fa74350f2f9` |
| Final sprint implementation commit / final HEAD | See `FINAL-SPRINT-RELEASE-DECISION.md` §2 |
| Baseline record | `evidence/final-sprint/00-baseline.json` (contract/deployment/evidence/model hashes, wallet-operation inventory, routes) |
| Base contracts/deployments/evidence/model changed? | **No.** `contracts/`, `deployments/`, `test/`, `reference/` and historical evidence are identical to `9bdcdb3`; `package-lock.json` and lockfiles unchanged. Only new files were added under `evidence/`. |

## 2. Performance and engineering hardening — summary

Details and raw data: `FINAL-SPRINT-PERFORMANCE.md`, `evidence/final-sprint/lighthouse/`.

| Change | Why | Measured effect (mobile Lighthouse, local 3-run median) |
|---|---|---|
| `frontend/chain.js` on-demand chunk (viem + ABI), loaded only on round read / wallet connect / action / trial / encryption preparation | Initial `/app` and `/evidence` JS was dominated by viem loaded for optional actions | `/app` 76 → **98** (initial JS 376 KB → ~27 KB; LCP 4.1 s → 2.3 s); `/evidence` 83 → **98** (initial JS 368 KB → ~38 KB; LCP 3.7 s → 2.3 s) |
| `/app` initial view is client-free (“Round not read…”, one-click Read round, still wallet-free) | Let the shell render without blockchain client; avoid the appearance of stale data | `accept-browser.mjs`, `redesign-check.mjs`, `degradation-check.mjs` updated and passing |
| `/evidence` “Check current chain status” imports the verifier on click and labels the result “fresh read, HH:MM:SS UTC” | Keep recorded evidence distinct from fresh verification and free of RPC waits | `redesign-check.mjs` (live read), `product-boundaries.mjs` (unavailable path), `degradation-check.mjs` |
| One split esbuild build for home/evidence/app | Deduplicate shared chunks; keep tree-shaken viem (~352 KB on demand, not ~900 KB from a namespace import) | Bundle graph in `release.json`; pinned-module and budget guards still pass |
| Bounded BSC RPC timeout/retries (8 s, 1 retry) | A flaky public RPC left the UI waiting on stacked retries and made the acceptance wait flaky | Worst case ~16 s → explicit “Cannot verify round…” / “Live check unavailable…” |
| Hero figure comprehension (gross labels, per-state totals, plain-language caption, 270 / 20 / −92.59% strip) | First-time visitor could not infer the liquidity problem from the figure alone; gross state previously showed net labels | Visual review at 320/360/390/768/1024/1440/1920; `redesign-check` toggle test; no performance regression |
| `scripts/verify-suite.mjs` sequential runner + documented FHEVM mock timing cause | Contract tests and browser suites must not run concurrently | Three independent contract runs: 16 passing each |

Targets vs measured (local preview, uncompressed): homepage ≥95 → **95** median (93–98); evidence ≥90 → **98**; app ≥85 → **98**; accessibility 100; best practices 100; SEO 100; LCP 2.0–2.3 s; CLS ≤0.019; TBT median 220 ms homepage (target ≤200 ms, marginally over on the preview server; 0 ms evidence/app). No Lighthouse configuration was changed and no content hidden.

## 3. Local verification suite (sequential, `scripts/verify-suite.mjs`)

Recorded in `evidence/final-sprint/local-suite/` (`suite-summary.json` + one log per step). Results are summarised in §7.

## 4. Clean-room acceptance (fresh clone of the exact candidate commit)

Performed in `C:\Users\dev\clearzero-final-clean` (disposable) from the **published remote**, not the development worktree:

```sh
git clone --branch redesign/product-experience --single-branch https://github.com/nooboway/clearzero.git C:\Users\dev\clearzero-final-clean
git checkout 056daaf6b13e455fc8766027c90754ed22104ef3
npm ci
npm ci --prefix treasury --ignore-scripts
node scripts/verify-suite.mjs --out=evidence/final-sprint/clean-room-final
node scripts/health-check.mjs http://localhost:4174 --out=evidence/final-sprint/clean-room-final/health-local.json
node evidence/final-sprint/00-baseline.mjs
```

Environment: Node v24.15.0, npm 11.12.1, win32 x64. Clean clone HEAD verified as `056daaf6b13e455fc8766027c90754ed22104ef3` before install. `npm ci` exit 0, treasury install exit 0. No files were copied from the development worktree into the clean clone; logs were copied back to `evidence/final-sprint/clean-room-final/` for the record. The clean-room preview server served the clean clone's own fresh `public-demo/` build. Git-level comparison against base `9bdcdb3` in the clean clone: `contracts/`, `deployments/`, `test/`, `reference/` diff empty; historical evidence diff empty (only new files under `evidence/final-sprint/` and `evidence/redesign/`); `package-lock.json` and `treasury/package-lock.json` unchanged (only two npm scripts were added to `package.json`). Documentation link check: all 13 local README links resolve and all 11 FINAL-SPRINT/REDESIGN documents are present. Exact log: `evidence/final-sprint/clean-room-final/` (`suite-summary.json`, ten stage logs, `health-local.txt`, `baseline-recompute.txt`, `clean-room-meta.json`, install logs).

## 5. Wallet and financial execution regression — traceability matrix (Stage 5)

**Scope.** All 17 default-mode operations plus the 2 Tidepool-only operations from base `app.js` were traced through the redesigned workspace (`frontend/workspace.js`, `frontend/chain.js`, unchanged `guard.mjs`, `parameters.mjs`, `crypto.js`, `trial.js`). **Read-only and non-spending behaviour was exercised in browsers; no transaction was broadcast in this sprint** — funded write verification is `PARTIAL` for every write operation. No wallet funds were spent.

| # | Operation | Original implementation (base `app.js`) | Redesigned entry point | Chain | Preconditions & contract guards | User-visible guards in the redesigned UI | Prepared call | Expected result | Verification evidence | Remaining gap |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | `open` | action select, Owner group; `args=[id, rest]` | Clearing rounds → “Open a round” | BSC testnet 97 only (`onboard`, chainId 97 re-checked before signing) | New 32-byte id; 2–5 distinct non-zero members including caller; callable by any named member (contract sets owner) | 32-byte hex check; `roundId` must match selected round; simulate before sign; missing wallet / wrong network / low gas messages; receipt awaited; success only on `status==='success'` | `open(bytes32,address[])` on GuardedClearing | Stage Open, owner = caller, 24 h deadline | Contract tests (vault/round lifecycle); area-button → select test; code diff vs base | Not executed with a funded wallet |
| 2 | `propose` | Participant; encrypted euint32 + commitment | Obligations → “Propose an obligation” | 97 | Stage Open; <20 edges; members; caller≠creditor; unique encrypted input handle; unique (debtor,creditor,commitment) outside cancelled rounds | creditor address regex, 0x-64 commitment, uint32 max amount; encryption via verified SDK + input proof; deadline gate re-checked after simulate | `propose(bytes32,address,bytes32,externalEuint32,bytes)` | Encrypted obligation stored; creditor granted ACL access | Contract tests (duplicates, equal invoices, boundaries); `workspace.js` code diff | Not executed with a funded wallet |
| 3 | `inspect` | Participant decrypt with signed permit | Obligations → “Inspect an obligation” | 97 | Stage Open implied; obligation exists; creditor authorised to decrypt | wallet signature for one-day permit; values returned only to session status area; no logging/storage | EIP-712 legacy decryption permit + `decryptValues` via SDK (no tx) | Debtor → creditor, invoice commitment, decrypted amount | `workspace.js` guard code identical to base; `guard.mjs` untouched; SDK path untouched | Funded/real encrypted obligation decryption not re-run |
| 4 | `approve` | Participant; commitment must match | Obligations → “Approve an obligation” | 97 | Stage Open; caller is creditor; not yet approved | `inspect` first then `reviewInvoice` (commitment, creditor, unapproved) + confirm dialog with debtor/creditor/amount/commitment; local cancel sends nothing; commitment re-checked on-chain read before call | `approve(bytes32,uint256)` | Obligation approved; approved count increments | Contract tests; area-button test; code diff | Not executed with a funded wallet |
| 5 | `freeze` | Owner group | Clearing rounds → “Freeze approved obligations” | 97 | Owner only; Stage Open; edges>0 and approved==edges | deadline gate; simulate; wallet signature | `freeze(bytes32)` | Stage Frozen | Contract tests; code diff; area-button test | Not executed with a funded wallet |
| 6 | `aggregate` | Relay group | Clearing rounds → “Aggregate encrypted obligations” | 97 | Stage Frozen; count>0; processed+count≤edges | 32-byte id; batched count; deadline gate; receipt awaited | `aggregate(bytes32,uint256)` | Encrypted totals accumulate per member | Contract tests (20-edge dense graph); code diff | Not executed with a funded wallet |
| 7 | `net` | Relay group | Clearing rounds → “Compute a member’s net position” | 97 | Stage Frozen; all processed; member not yet netted | 32-byte id + member address; deadline gate | `net(bytes32,address)` | Encrypted pay/receive residuals set | Contract tests; code diff | Not executed with a funded wallet |
| 8 | `balance` | Participant decrypt | Treasury → “Decrypt my available balance” | 97 | Initialised free handle exists | missing handle → “No initialized record for this wallet.”; permit signature; read-only | Permit + `decryptValues([free(account)])` | Available vault balance shown | code diff; permit flow shared with inspect/reconcile | Not re-run against a funded vault position |
| 9 | `operator` | Participant; token setOperator | Treasury → “Authorize the vault” | 97 | Token wrapper; operator grants vault allowance for confidential transfers | expiry = current block timestamp + 1 hour; simulate; receipt awaited | `setOperator(vault,uint48)` on settlement token | Vault approved as operator for 1 h | code diff; unchanged from base | Not executed with a funded wallet |
| 10 | `deposit` | Participant; encrypted euint64 | Treasury → “Deposit into the vault” | 97 | Token allowance/operator set; actual transferred amount credited | positive amount ≤6 decimals; zero rejected; encryption + proof; simulate; receipt awaited; status shows tx hash pending then confirmed/failed | `deposit(externalEuint64,bytes)` | Free balance increases by actual transfer result | Contract tests (vault, approvals); code diff | Not executed with a funded wallet |
| 11 | `withdraw` | Participant; encrypted euint64 | Treasury → “Withdraw free balance” | 97 | Only free balance is movable; contract selects min(free, request) | amount validation; encryption; simulate; receipt; notes that held funds are excluded | `withdraw(externalEuint64,bytes)` | Free funds transferred to wallet | Contract tests; code diff | Not executed with a funded wallet |
| 12 | `reserve` | Participant | Treasury → “Reserve for the selected round” | 97 | Stage Frozen or Short; member netted; before deadline; contract locks min(free, requested) | amount validation; encryption; deadline gate before and after simulate | `reserve(bytes32,externalEuint64,bytes)` | Held balance increases; free decreases | Contract tests; README/evidence record the 12→+8 sequence | Not executed with a funded wallet |
| 13 | `check` | Owner group | Settlement → “Check funding feasibility” | 97 | Owner only; stage Frozen or Short; all members netted; before deadline | 32-byte id; simulate; deadline gate | `check(bytes32)` | Feasibility bit computed and publicly decryptable; stage Pending | Contract tests (pending reserves, forged/stale proofs); code diff | Not executed with a funded wallet |
| 14 | `finish` | Relay group | Settlement → “Submit signed result” | 97 | Stage Pending; before deadline; valid KMS signature on the public bit | round must be Pending; SDK `decryptPublicValuesWithSignatures`; `ok = cleartext===1`; proof submitted; deadline gate | `finish(bytes32,bool,bytes)` | `ok=false` → Short (funds held); `ok=true` → settled, obligations discharged | Contract tests (signed recovery, third-party relay once, forged proofs); evidence of historical runs | Not executed with a funded wallet |
| 15 | `reconcile` | Participant decrypt of 4 handles | Reconciliation → “Reconcile my position” | 97 | Member position initialised | zero handles → no initialized record; signed permit; only own incoming/outgoing/pay/receive shown | Permit + `decryptValues(positions[id,account][2..5])` | Own four values displayed | code diff; unchanged field order | Not re-run against a live funded position |
| 16 | `cancel` | Relay group | Settlement → “Cancel an expired round” | 97 | Deadline passed; stage Open..Short | `deadlineGate` refuses before expiry; expired round hint; releases held funds to free | `cancel(bytes32)` | Stage Cancelled; held returned to free | Contract tests (cancellation/timeout); `guard.mjs` untouched | Not executed on an expired funded round |
| 17 | `routes` | Preview group | Funding routes → “Query the Tidepool catalog” (visible in Tidepool mode; also selectable under Preview) | 97 for participation read; Tidepool API | Short round (stage 4) and caller must be a member | read-only; no wallet signature; no payment initiated | No transaction; `rounds`, `positions` reads + Tidepool discovery `confidential`/`tokens` | “Asset listed in Tidepool sandbox. Discovery only. No payment initiated.” or “No matching route…” | `workspace.js` code identical logic; `accept-browser.mjs` Tidepool mode; `degradation-check` covers failure messages for other optional APIs | Live Tidepool catalog not re-queried in every test run |
| 18 | `allowWrap` (Tidepool only) | Participant (only in `?asset=tidepool`) | Treasury → “Approve test USDC” (visible only in Tidepool mode) | 97 | Tidepool wrapper configured; underlying constant checked; balance sufficient | exact amount; checks `underlying()` and balance; simulate; receipt | `approve(wrapper, amount)` on underlying test USDC | Public allowance for wrapper | `redesign-check.mjs` tidepool mode assertions; code diff | Not executed with a funded wallet |
| 19 | `wrap` (Tidepool only) | Participant (only in `?asset=tidepool`) | Treasury → “Wrap test USDC” (visible only in Tidepool mode) | 97 | Underlying approved; token checks | same wrapper/underlying/balance checks; simulate; receipt | `wrap(account, amount)` on Tidepool wrapper | ctUSDC balance for deposit | `redesign-check.mjs` tidepool mode assertions; code diff | Historical experimental asset; not executed |

Additional retained non-counted flow: **disposable two-party trial** (`#trial` in Evidence area, `trial.js` unchanged) generates two ephemeral wallets, funds A with 12, withholds, funds +8, settles and reconciles. Verified only for UI presence/lazy preparation failure path; not executed with test funds.

### Funded testnet regression decision

**Decision: a fresh funded browser-signed round is *not required* to accept the product website or hosted preview, but it *is* required before promoting the workspace as a fully re-verified write path.** Reasoning:

- Contracts, deployment addresses, ABI, guards, encryption/decryption flows and the FHE preparation pipeline are unchanged from the previously executed rounds; the redesigned workspace preserves every call and guard (diff + tests above). Read-only, wallet-absence, preparation, degradation and UI-state behaviours were freshly verified.
- The only new risk is the UI refactor (on-demand chain chunk, initial client-free state, area-button wiring). The first three write steps (connect → simulate → sign) cannot be exercised without a wallet; a funded round is the only way to prove the whole chain end-to-end in the new UI.
- **Authorization request (if the owner wants full write verification):** network BNB Smart Chain testnet 97; existing contracts `0xf6DE803c23E7fFc563dcA42Bf389CF573a6758CD` (GuardedClearing) and `0xbD875FBC6048461f703691793049Da082CeF9e78` (cUSDCMock); assets: ~0.0008 tBNB for two disposable wallets (0.0006 + 0.00015 minimum per `trial.js`, plus margin) and synthetic cUSDCMock minted by the test token's public mint used in the existing trial; expected transactions: about 30–40 (mint/approve/wrap/operator/deposit/open/propose/approve/freeze/aggregate/net/reserve/check/finish ×2 cycles); state changes: one new round opening and settling on chain 97, no mainnet, no production contract; recoverability: test assets only; no real funds. **No new assurance if denied:** the write path remains classified “implemented and structurally verified, not freshly exercised through funded browser execution”.
- If funding is unavailable, the existing historical execution evidence (63 receipts, 2 signed rounds) remains the authority for the contract behaviour; the site labels the redesigned write path accordingly in this document and the release decision.

## 6. Product, visual and accessibility acceptance

- **Public routes** `/`, `/protocol`, `/evidence`, `/docs`, `/about`: proposition, problem, confidentiality, demonstrated results, evidence path and limits are stated; captured at 1440 and 390 full-page and at 320/360/390/768/1024/1440/1920 viewports (`evidence/final-sprint/screenshots/`). Visual review found no clipped figures, overlapping elements, dead controls or unintended horizontal scrolling; wide tables scroll inside their region or become labelled blocks; the 320 px layout stacks cleanly.
- **Hero feedback from the owner** was addressed: the figure now states gross obligations per node, shows “3 payments · 270 prefunded” vs “2 net flows · 20 required”, carries a plain-language problem/result caption that changes with the toggle, and a 270 / 20 / −92.59% strip. Verified visually at 320–1920 and by `redesign-check.mjs`.
- **Workspace:** every area explains what the user is doing, why, and what to do next; the initial round state is an explicit empty state (“Not read yet…”) rather than an error; transaction lifecycle is signing → submitted/pending → confirmed in block N / failed / declined / recoverable error; success is never shown before a receipt; the action panel explains states and relay usage. Read-only round data was freshly fetched on `/app` (Settled, 3/3 approvals, block 150210537). Wallet-connected, wrong-network, low-gas and funded signing states are implemented but **not executed with a wallet** in this sprint (the missing-wallet state is verified).
- **Accessibility:** automated checks pass — one h1 per page, landmarks, skip link first Tab stop and visible on focus, no duplicate IDs, labelled controls, `aria-live` status, reduced-motion alternative, contrast pass on text elements and Lighthouse accessibility **100** on the three audited routes. **Not verified:** manual screen-reader walkthrough (NVDA/JAWS/VoiceOver), colour-vision simulation, 200%/400% browser zoom inspection beyond responsive width checks. Automated scores are not treated as screen-reader acceptance.
- **Integration honesty:** unchanged and restated on `/` and `/about#status`; Privacy Pools is Sepolia-only and separate; NEAR remains dry-quote research with no swap; Tidepool historical/experimental; AnomaPay blocked. Live Privacy Pools pool read succeeded during hosted acceptance (`accept-browser.mjs`).
- **Console/network inspection:** no uncaught page errors in any suite; homepage makes zero external requests; optional RPC/Zama/Privacy Pools/Tidepool calls happen only on explicit actions.

## 7. Recorded results

### 7.1 Local sequential verification (`node scripts/verify-suite.mjs --out=evidence/final-sprint/local-suite`)

| Stage | Exit | Time | Result |
|---|---:|---:|---|
| compile | 0 | 1.1 s | 6 contracts compiled (solc 0.8.27, cancun) |
| contract-tests | 0 | 19.5 s | 16 passing, 0 failing |
| reference-tests | 0 | 6.2 s | 25 passing, 0 failing |
| build | 0 | 2.3 s | 52 artifacts emitted |
| release-integrity | 0 | 0.3 s | 53 artifacts checked; hashes match; no credential patterns or legacy addresses |
| product-check | 0 | 20.4 s | PASS 1440 / 390 / 320 |
| product-boundaries | 0 | 16.0 s | PASS 320 / 390 / 1440 |
| redesign-check | 0 | 30.7 s | 9 check groups passed (6 pages, 153 links, six widths, contrast, reduced motion, demo math, evidence, workspace, redirects) |
| accept-browser | 0 | 12.0 s | 18 route×width checks passed (live round reads, Privacy Pools pool, NEAR quote comparison) |
| degradation-check | 0 | 7.8 s | PASS 1440 / 390 with every external host blocked |

`suite-summary.json`: 10 steps, `failedStep: null`. Contract suite also passed three independent standalone runs (`evidence/final-sprint/tests/contract-run-{1,2,3}.txt`: 16 passing each).

### 7.2 Hosted preview acceptance (`https://clearzero-final-rc.vercel.app`, commit `299bc723aa3d5d2efe2f48f62e8f34c464f17082`)

| Check | Result | Evidence |
|---|---|---|
| `accept-browser.mjs <preview>` | **exit 0** · 18 PASS, 0 FAIL · **53/53 manifest entries hash-matched** (release.json + 52 artifacts) | `evidence/final-sprint/hosted-accept-browser.txt` |
| Hosted `product-check.mjs` | PASS 1440 / 390 / 320 (hosted mode: demo, presets, hero, confidentiality, 63 receipts, archive, wallet-free isolation, lazy preparation) | `evidence/final-sprint/hosted-product-check.txt` |
| Hosted `health-check.mjs` | exit 0 · core 23/23 · optional 4/4 | `evidence/final-sprint/hosted-health.txt`, `health-hosted.json` |
| Headers, legacy anchors, deep link, Tidepool mode, 404 | PASS (see `FINAL-SPRINT-OPERATIONS.md` §6) | `evidence/final-sprint/hosted-extra.txt` |
| Hosted Lighthouse medians (3 runs) | `/` 95 · `/evidence` 99 · `/app` 92 · a11y/BP/SEO 100 on all three | `evidence/final-sprint/lighthouse/hosted-summary.json` |
| Existing production alias | HTTP 200, original title, untouched | `hosted-extra.txt` |
| Live reads observed on hosted preview | Round settled at block 150218751 (cUSDCMock, 3/3 approvals, v2); Tidepool vault round settled (1/1 approvals); Privacy Pools pool “Sepolia ETH enabled” | `hosted-accept-browser.txt` |

### 7.3 Clean-room acceptance (fresh clone of `056daaf6b13e455fc8766027c90754ed22104ef3`)

| Stage / check | Exit | Result |
|---|---:|---|
| `npm ci` / `npm ci --prefix treasury --ignore-scripts` | 0 / 0 | Installed from lockfiles on fresh clone |
| compile | 0 | 6 contracts compiled |
| contract-tests | 0 | **16 passing**, 0 failing |
| reference-tests | 0 | **25 passing**, 0 failing |
| build | 0 | 52 artifacts emitted; `release.json` commit = `056daaf` |
| release-integrity | 0 | 53 artifacts; hashes match; no credential/legacy patterns |
| product-check | 0 | PASS (1440 / 390 / 320) |
| product-boundaries | 0 | PASS (320 / 390 / 1440) |
| redesign-check | 0 | 9 check groups passed |
| accept-browser (local harness, real live reads) | 0 | 18 PASS / 0 FAIL |
| degradation-check | 0 | PASS (1440 / 390; all external hosts blocked) |
| `health-check.mjs` against clean-clone build | 0 | core 23/23 · optional 4/4 |
| Baseline recomputation | 0 | contracts unchanged from `9bdcdb3`: true · lockfiles unchanged: true · only two npm scripts added to `package.json` |
| Hosted preview acceptance | — | Performed against the exact deployed code commit `299bc723` before the documentation-only commits `056daaf` (see §7.2); hosted artifacts were not rebuilt after that point |

All 10 verification stages passed sequentially; `suite-summary.json` reports `failedStep: null`. Environment and logs: `evidence/final-sprint/clean-room-final/clean-room-meta.json` and the ten stage logs. The clean clone was created from `https://github.com/nooboway/clearzero.git` branch `redesign/product-experience`; nothing was copied from the development worktree.

### 7.4 Commit relationship

- `299bc723aa3d5d2efe2f48f62e8f34c464f17082` — code deployed and hash-verified at the hosted preview.
- `056daaf6b13e455fc8766027c90754ed22104ef3` — adds the final-sprint documents, hosted acceptance records and screenshots-related records only; **clean-room tested commit**; its build output is identical to `299bc723` apart from the `commit` field in `release.json` (line-ending normalisation was already in `299bc723`).
- The final record commit (HEAD after this file was written) adds only this clean-room record and the updated release decision; see `git log -1` / `FINAL-SPRINT-RELEASE-DECISION.md` §2.

## 8. Remaining issues by severity

| Severity | Issue | Status / plan |
|---|---|---|
| **P0 — release blocker** | None found in the local or hosted acceptance of the website/preview. | — |
| **P1 — required before production promotion** | Funded wallet write path not freshly executed through the redesigned UI (dynamic chain chunk + area wiring). | Requires owner authorization for a testnet round (see §5); until then the write path is `PARTIAL`. |
| **P1** | Owner notification for monitoring failures (webhook/CI email) not demonstrated; GitHub Actions workflow execution depends on repository/workflow permissions. | See `FINAL-SPRINT-RELEASE-DECISION.md` §5–6 for observed state and owner action. |
| **P1** | Production alias strategy and promotion approval. | Owner decision; recommendation in `FINAL-SPRINT-RELEASE-DECISION.md`. |
| **P2** | Homepage TBT median 220 ms (target ≤200 ms) on the uncompressed preview server; 23 KB unused CSS on the homepage. | Acceptable; document only. Per-page CSS splitting deferred to avoid visual risk. |
| **P2** | Manual screen-reader and zoom acceptance not performed. | Workspace environment has no screen reader; recommend a short manual pass (VoiceOver/NVDA) before production. |
| **P2** | viem is loaded separately for `/evidence` and `/app` only on demand; on a slow connection first round read/wallet connect waits for ~352 KB (worst ~16 s RPC failure path). | Loading state is explicit (“Loading the read-only chain client…”); acceptable. |
| **P3** | Contract tests need serial execution because of the third-party FHEVM mock's 3-second permit margin. | Enforced by `verify:suite` and documented; upstream plugin fix out of scope. |
| **P3** | Privacy Pools, NEAR and Tidepool endpoints are free community/testnet services without SLA; a NEAR live quote refresh needs the owner-held JWT. | Documented; fail clearly. |
| **P3** | Vercel Hobby terms and GitHub Actions limits were not re-read from current provider documentation in this sprint. | Verify before commercial/institutional use. |
