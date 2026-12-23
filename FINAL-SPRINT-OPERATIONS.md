# Final sprint — operational sustainability, dependencies, monitoring and recovery

Recorded 2026-12-23. This document applies the hackathon playbook's Post-Submission Operational Sustainability gate to the redesigned ClearZero release candidate. Implemented controls are separated from verified outcomes throughout.

## 1. Dependency inventory

No credential values, tokens or keys are recorded here. "None" means visitors need no account or secret.

| Dependency | Purpose | Critical? | Auth | Free-tier / inactivity constraints | Failure behaviour on the site | Recovery / fallback | Owner intervention |
|---|---|---|---|---|---|---|---|
| **Vercel** (static hosting; account `nooboway`, plan `hobby`, existing project `clearzero-bsc-4e80713f`; preview project created in Stage 4) | Serves the static `public-demo/` build | Critical for hosted access | Visitor: none. Deploy: owner's Vercel CLI login/token (local credential store; not in repo) | Hobby plan. No serverless functions, no database, no Vercel cron — there is nothing to pause for inactivity. Free-tier limits are set by Vercel and were **not** re-read from current pricing terms in this sprint; verify before commercial use (Hobby is intended for non-commercial personal projects) | Site unreachable | Vercel instant rollback to previous deployment; redeploy the pinned commit from a clean checkout; the same static files work on any static host | Account access for deployment/promotion |
| **GitHub** repository `nooboway/clearzero` | Source, evidence, releases | Critical for source durability; not needed to serve the site | Owner `nooboway` via local `gh`/Git credential (scopes observed: `repo`, `read:org`, `gist`; workflow-file push permission checked in Stage 4) | Public repository history is durable; no paid features used | None for the running site | Clone from local worktree / evidence clone; push when authenticated | Only if account access is lost |
| **GitHub Actions** — template at `ops/health-check.workflow.yml` (activation pending, see below) | Scheduled zero-cost probe every 6 h and on demand | Optional (monitoring) | Uses built-in `GITHUB_TOKEN`; optional `HEALTH_WEBHOOK_URL` secret; optional `CLEARZERO_URL` variable | Standard GitHub-hosted runner. Free for public repositories; private-repo minute allowances are set by GitHub and were not verified here | Monitoring has not been activated in Actions yet, so no scheduled probe runs; no effect on site availability | Run `node scripts/health-check.mjs <url>` manually from any machine or after activating the workflow | Refresh GitHub auth with `workflow` scope and copy the template to `.github/workflows/health-check.yml`; configure `CLEARZERO_URL` / optional webhook |
| **PublicNode BSC testnet RPC** (`bsc-testnet-rpc.publicnode.com`) | Round reads on `/app`, live chain check on `/evidence`, health probe | Optional for discovery; critical for live chain reads | None | Free public endpoint; no SLA, can rate-limit or be unavailable | Read shows “Cannot verify round…” / “Live check unavailable…”; recorded evidence and homepage stay usable | Change the single URL in `frontend/chain.js` (workspace + evidence) and rebuild; health probe accepts `CLEARZERO_RPC` override. Other public BSC testnet RPCs can be substituted | Only if the endpoint is permanently retired |
| **PublicNode Sepolia RPC** (`ethereum-sepolia-rpc.publicnode.com`) | KMS key verification during FHE preparation; Privacy Pools page reads | Optional (preparation only) | None | Free public endpoint, no SLA | Preparation fails with retry text; other areas remain usable | Retry; change the URL in `frontend/chain.js` (`sepoliaClient`) and rebuild; `CLEARZERO_SEPOLIA_RPC` for the probe | Only if permanently retired |
| **Zama testnet services** — relayer, KMS, FHE host/coprocessors, S3-hosted public key/CRS | Encrypted input encryption/proofs, FHE computation, authorized decryption, public feasibility proof | Critical for live clearing; optional for discovery/evidence | None (public testnet endpoints and public parameter files) | Testnet service; availability, throughput and cold-download latency vary. No paid tier or credential is used by the site | Preparation reports failure and offers Retry; no simulated result is substituted | Retry when the service is available; manifest and pinned SDK determine compatibility; cold-cache retry resumes public downloads | None available at testnet; if Zama changes endpoints, update `evidence/fhe-delivery/manifest.json` only after verifying bytes and KMS digests per `FHE-RESEARCH-REPRODUCTION.md` |
| **Privacy Pools v2 infrastructure** (Sepolia indexer/relayer/screening; third-party proof WASM/keys bundled behind `proof-[hash].js`) | `/treasury.html` shielded-treasury research | Optional, separate testnet research | None | Public testnet endpoints, no SLA; proof downloads can take minutes | Page stays readable; “Check live pool” shows “Pool unavailable. Check the Sepolia RPC connection and retry”; actions fail with existing messages | Retry later; page logic unchanged from base | None |
| **Tidepool discovery API** (`www.usetidepool.tech/v0/…`) | Read-only catalog in historical Tidepool workspace mode | Optional, experimental | None | Community testnet endpoint; no SLA | “Tidepool discovery unavailable” message; nothing is sent or signed | Retry; historical evidence remains in repository | None |
| **NEAR / 1Click quotes** | `/funding.html` dry-quote comparison | Optional research | Hosted page: none (uses recorded snapshot `evidence/sponsor-auth/quotes.json`). Refreshing live quotes requires a partner JWT kept locally, never in the repo/site | Live partner quotes require a JWT/API key that can expire or throttle; the hosted page does not use it | Hosted page continues to show the labelled historical snapshot and states execution is locked | Refresh quotes locally with the owner-held credential following `SPONSORS.md`; never commit the key | Only for refreshed live quotes |
| **Wallet providers** (injected EVM wallet) | Signing transactions on `/app` | Optional for reading | User's own wallet | n/a | Missing wallet shows “Open this workspace in a browser with an EVM wallet”; wrong network offers switch/add chain 97 | Use any EVM wallet with BSC testnet configured | None |
| **BscScan / Sourcify links** | Human verification of receipts and source | Optional | None | Public explorers; URLs may change but immutable tx hashes remain in repo | Links are plain anchors; site unaffected | Reconstruct explorer URLs from hashes in `evidence/` | None |
| **Local fonts** | Typography | Bundled in build | None | None | n/a | n/a | None (no external font CDN) |
| **No database, no backend, no scheduled writes, no analytics, no paid monitoring** | — | — | — | — | — | — | — |

## 2. Graceful degradation (verified)

`scripts/degradation-check.mjs` runs the build in a browser with **all external hosts blocked** at the request layer, at 1440 px and 390 px. Result (`evidence/final-sprint/degradation-check.txt`, PASS at both widths):

| Surface | Behaviour with every external dependency unreachable |
|---|---|
| `/` homepage | Fully usable: hero figure toggle, clearing demonstration (`270 → 20`, shortfall → Ready), presets, all copy. **Zero external requests** are made on this page. |
| `/protocol`, `/docs`, `/about` | Fully readable; zero external requests. |
| `/evidence` | Claim table, recorded rounds, all 63 receipt links and legacy archive render immediately. Only the explicit “Check current chain status” action fails, showing “Live check unavailable. Recorded evidence remains accessible.” — recorded evidence is never replaced by a simulated verification. |
| `/app` workspace | Shell renders in its client-free initial state (“Not read yet…”). “Read round” shows “Cannot verify round. Check the ID and chain 97 RPC, then retry.” and the stage chip shows “Round not found” with em-dashes — no fabricated reading. Connect without a wallet shows the missing-wallet guidance. |
| `/funding.html` | Local dry-quote comparison works (“Full exit…”); the chain-56 check shows “Unable to verify. Check network access and inputs. No funds moved.” |
| `/treasury.html` | Recorded evidence readable; “Check live pool” shows “Pool unavailable. Check the Sepolia RPC connection and retry Check live pool.” |

Additional degradation verified by other suites: FHE manifest blocked → preparation reports failure and Retry (`product-check.mjs`); malformed round ID → clear error without loading the chain client (`redesign-check.mjs`); RPC timeout/retry bounded to ~16 s worst case in `frontend/chain.js`.

## 3. Health monitoring

`scripts/health-check.mjs` (zero-cost, read-only, no keys, no transactions, ~30 small requests per run):

- **Core checks (exit code 1 on any failure, 23 checks):** eight public routes (`/`, `/app`, `/evidence`, `/protocol`, `/docs`, `/about`, `/treasury.html`, `/funding.html`) must return HTTP 200 with the expected page-identity marker (not merely 200); compatibility route `/app?asset=tidepool` carries Tidepool-mode markup; an unknown path returns HTTP 404 with the branded page; `/release.json` parses; SHA-256 of 11 served files (`index.html`, `home.js`, `site.css`, `app.html`, `app.js`, `evidence.js`, `fhe-manifest.json`, `protocol.html`, `evidence.html`, `docs.html`, `about.html`) matches the manifest; `/fhe-manifest.json` has the expected SDK/host/verification chain IDs and 64-hex digests.
- **Optional dependency probes (reported separately, 4 checks; non-fatal by default, `--strict-optional` makes them fatal):** BSC testnet RPC returns chain id `0x61`; Sepolia RPC returns `0xaa36a7`; Zama relayer responds without a 5xx; Tidepool discovery API responds. RPC URLs are overridable with `CLEARZERO_RPC` / `CLEARZERO_SEPOLIA_RPC`.
- **Outputs:** human-readable PASS/FAIL, `--json`, `--out=<file>`, `--no-optional`. On failure, if `HEALTH_WEBHOOK_URL` is set the script POSTs a JSON `{text}` summary; otherwise it exits non-zero and relies on the CI failure notification.
- **Workflow (activation pending):** the workflow is stored as `ops/health-check.workflow.yml`, configured to run every 6 hours (`17 */6 * * *`) and via `workflow_dispatch`, using `vars.CLEARZERO_URL` (default: frozen production URL) and optional `secrets.HEALTH_WEBHOOK_URL`. It is deliberately **not** in `.github/workflows/`: GitHub rejected the first push of the branch with *“refusing to allow an OAuth App to create or update workflow `.github/workflows/health-check.yml` without `workflow` scope”*. The token available here has scopes `repo`, `read:org`, `gist` only, and refreshing the scope requires an interactive owner login. **Owner action:** run `gh auth refresh -h github.com -s workflow`, copy the template to `.github/workflows/health-check.yml`, commit and push; then run the workflow manually. Until that is done, scheduled monitoring is not active and no CI notification has been demonstrated.
- **Local run:** `evidence/final-sprint/health-local.json` — core 23/23, optional 4/4.
- **Failure simulation:** pointing it at an unreachable host returned exit code 1 with 8 failed checks (`evidence/final-sprint/health-check-failure-simulation.txt` from the earlier local exercise; re-run in the clean-room section of `FINAL-SPRINT-ACCEPTANCE.md`).
- **Hosted run and workflow run:** recorded in §6 and `FINAL-SPRINT-RELEASE-DECISION.md`. No claim of operational owner notification is made unless the evidence there says it was delivered.

## 4. Recovery and rollback runbook

All procedures are non-destructive and never require touching deployed contracts.

1. **Hosted site outage / bad deployment (preview or future production).**
   - Confirm scope with `node scripts/health-check.mjs <url>` and the Vercel dashboard/status.
   - Roll back the alias: Vercel dashboard → Deployments → previous known-good deployment → *Promote to Production* / *Instant Rollback*, or CLI `vercel rollback <deployment-url> --yes` from the linked project.
   - Known-good baseline for the existing production project: `clearzero-bsc-4e80713f` at implementation `46acad0` / docs `0ebe026` (see `RELEASE-MANIFEST.md` and `FINAL-SPRINT-RELEASE-DECISION.md` for deployment URLs/IDs).
   - Re-run the health check and `accept-browser.mjs <url>`; rollback changes no chain state.
2. **Failed build.**
   - Reproduce locally from the pinned commit in a fresh clone: `npm ci`, `npm ci --prefix treasury --ignore-scripts`, `npm run compile`, `npm run build`. Note `artifacts/` is git-ignored, so compile is mandatory on any fresh machine or CI.
   - Fix forward on a new commit; never force-push or rewrite release commits.
3. **Contract / deployment / evidence integrity doubt.**
   - Run `node evidence/final-sprint/00-baseline.mjs` and compare contract, deployment, evidence and model hashes with `evidence/final-sprint/00-baseline.json`. The base commit `9bdcdb3` and the redesign branch must contain identical `contracts/`, `deployments/`, `test/`, `reference/` and historical evidence.
4. **BSC or Sepolia RPC provider outage or retirement.**
   - Replace the URL in `frontend/chain.js` (the only place chain URLs are defined for workspace and evidence; `sepoliaClient` for Sepolia), rebuild, run `redesign-check.mjs` and `accept-browser.mjs`, deploy.
   - For the health probe only: set `CLEARZERO_RPC` / `CLEARZERO_SEPOLIA_RPC` or pass a URL; update the workflow variable if the probe should follow.
5. **Zama testnet service degradation.**
   - No configuration change is needed. The UI shows preparation failure plus Retry; cached verified key/CRS remains valid for five minutes per page session and is re-verified on refresh. Do not edit the pinned manifest without following `FHE-RESEARCH-REPRODUCTION.md` (digest and KMS verification).
6. **Privacy Pools / Tidepool / NEAR endpoints unavailable.**
   - These are optional research pages. Leave the site up; the pages show their existing explicit error messages. NEAR dry quotes on the hosted page come from the recorded snapshot, so no action is needed. Live quote refresh requires the owner-held local JWT.
7. **Expired integration credentials.**
   - Only the local NEAR partner JWT (not in the repo or hosted site) can expire. Rotate it locally and never commit it; the hosted pages do not depend on it.
8. **Monitoring failure.**
   - Open the Actions run log; run `workflow_dispatch`; run the script locally with `--out`; verify `CLEARZERO_URL` matches the intended deployment; verify the optional webhook secret exists (value cannot be read back). Core failure means the site or manifest is actually wrong — follow §4.1.
9. **Credential rotation.**
   - GitHub: `gh auth refresh` / revoke old tokens in GitHub settings. Vercel: `vercel logout` then `vercel login`, and revoke old tokens in the Vercel dashboard. Webhook: replace the repository secret. No credential is stored in the repository or in build artifacts (`check-release.mjs` scans for private keys, JWTs, GitHub tokens, password/bearer patterns and legacy addresses on every build).
10. **Broken evidence / explorer link.**
    - Transaction hashes and receipts are immutable files under `evidence/`. Rebuild explorer URLs from the hashes (`https://testnet.bscscan.com/tx/<hash>`). Never edit historical receipts to match a new narrative; add an erratum note in a new file if a description was wrong.
11. **Repository restoration.**
    - Clone `https://github.com/nooboway/clearzero`, fetch all branches (`release/zama-presentation`, `redesign/product-experience`), check out the release commit recorded in `FINAL-SPRINT-RELEASE-DECISION.md`, and rebuild using §4.2. The evidence manifests (`release.json` hashes, `evidence/final-sprint/`) and the baseline JSON confirm restoration.
12. **Owner notification test.**
    - Set `HEALTH_WEBHOOK_URL` to a private endpoint, run the script with an unreachable URL, and confirm delivery. Until that is done and recorded, notification delivery is **not verified**.

## 5. Expected ongoing infrastructure cost

**$0 expected** while the project stays on free tiers: static Vercel hosting (no functions/database/cron), public GitHub repository, public GitHub-hosted Actions minutes for a public repository, public testnet RPC and Zama testnet endpoints, no domain purchase, no analytics, no paid monitoring. Residual caveats: free-tier terms are set by the providers and can change; Vercel Hobby is for non-commercial use; public RPC/Zama testnet endpoints have no SLA and may disappear; GitHub Actions on a private repository would consume metered minutes.

## 6. Recorded hosted and workflow outcomes

**Hosted preview:** `https://clearzero-final-rc.vercel.app` — isolated Vercel project `clearzero-final-rc` (account `nooboway`), deployment serving commit `299bc723aa3d5d2efe2f48f62e8f34c464f17082`. The existing production project `clearzero-bsc-4e80713f` and its alias were not modified (checked during hosted acceptance: still HTTP 200 with its original “ClearZero · Clearing console” title).

**Hosted health probe** (`evidence/final-sprint/hosted-health.txt`, `health-hosted.json`): **core 23/23 passed, optional 4/4 passed, exit 0** — eight pages returned 200 with their expected identity markers; `/app?asset=tidepool` compatibility markup present; unknown route returned HTTP 404 with the branded page; `/release.json` reported commit `299bc72`; SHA-256 of 11 served files matched the manifest; FHE manifest metadata valid; BSC RPC chain id `0x61`, Sepolia RPC `0xaa36a7`, Zama relayer HTTP 404 (reachable), Tidepool discovery HTTP 200 enabled.

**Hosted acceptance:** `evidence/final-sprint/hosted-accept-browser.txt` — 18/18 route×width checks passed, 0 failures, and all 53 manifest entries (`release.json` + 52 artifacts) matched SHA-256 between the accepted local build and the hosted preview. `evidence/final-sprint/hosted-extra.txt` — security headers present (`X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`), `/fhe-manifest.json` served with `no-store`, legacy `/#case` → `/evidence` and `/#live` → `/app`, deep link `/evidence#shortfall`, branded 404, Tidepool mode, no uncaught page errors. `evidence/final-sprint/hosted-product-check.txt` — PASS at 1440, 390, 320. Hosted Lighthouse medians: `/` 95, `/evidence` 99, `/app` 92, accessibility/best-practices/SEO 100 (see `FINAL-SPRINT-PERFORMANCE.md` §3).

**Scheduled workflow:** **not activated (BLOCKED on owner authentication).** GitHub rejected the branch push while `.github/workflows/health-check.yml` was present because the available OAuth token lacks the `workflow` scope; the file is kept as `ops/health-check.workflow.yml`. Consequently the Actions workflow has **not** run on GitHub, `CLEARZERO_URL` / `HEALTH_WEBHOOK_URL` have not been configured, and **no owner notification has been demonstrated**. The probe itself is verified locally and against the hosted preview; activation steps are in the template header and in `FINAL-SPRINT-RELEASE-DECISION.md` §7.
