# Release candidate — branch, deployment, rollback and promotion recommendation

## 1. Candidate identity

| Item | Value |
|---|---|
| Branch | `redesign/product-experience` (local worktree `C:\Users\dev\clearzero-redesign`) |
| Base commit | `9bdcdb3f0983db5107af4ab2f34a1c89fea00db3` (`release/zama-presentation`, 2026-12-21) |
| Implementation commit | **See §2 — recorded after commit** |
| Final documentation commit (HEAD) | **See §2** |
| Pushed to origin? | **No.** The branch exists locally only; nothing on GitHub, Vercel or any chain was modified. |
| Production baseline | `clearzero-bsc-4e80713f.vercel.app` at implementation `46acad0` / docs `0ebe026` — frozen and untouched. |
| New runtime dependencies | None (existing `esbuild`, `viem`, `playwright-core` only); `package.json` and lockfiles unchanged. |
| New paid infrastructure | None. |

## 2. Commit record

Recorded after the commits were created (a commit cannot contain its own SHA; the final documentation commit is the commit that adds this paragraph):

- Implementation commit (all site, workspace, tooling, evidence and documentation changes): `74e7f3463709bd9c5a583ef9c4439efe9a8b786f`
- Final documentation commit (HEAD): the commit containing this record; obtain it with `git rev-parse HEAD`. It changes only this section of this file.
- Branch: `redesign/product-experience`, based on `9bdcdb3f0983db5107af4ab2f34a1c89fea00db3`.

## 3. What changed and why

**New public experience** (all static, emitted into `public-demo/`):
- `frontend/index.html` — rebuilt as the product homepage (ten narrative sections, hero mechanism figure, enhanced wallet-free demo, evidence band, confidentiality comparison, resilience timeline, integration table, verification path, closing).
- `frontend/protocol.html`, `frontend/evidence.html`, `frontend/docs.html`, `frontend/about.html` — new mechanism, evidence, documentation and scope/limitations pages.
- `frontend/app.html` — new workspace shell with eight financial areas and a sticky wallet/action panel; phase terminology removed from public UI.
- `frontend/site.css` — new editorial institutional design system (replaces `theme.css`).
- `frontend/home.js` (7 KB) — demo using `reference/model.mjs`, hero gross/net toggle, confidentiality toggle, legacy anchor redirects. Replaces `product.js`.
- `frontend/evidence.js` — recorded-round cards (63 receipts), shortfall verification, live read-only round check, legacy archive.
- `frontend/workspace.js` — all 17 original wallet operations, guarded deployment binding, deadline/commitment gates, lazy FHE preparation, transaction state feedback. Replaces `app.js` (unchanged `guard.mjs`, `parameters.mjs`, `crypto.js`, `trial.js` still do the security- and cryptography-critical work).
- `frontend/treasury.html`, `frontend/funding.html` — only the stylesheet link and back-link header changed; logic bundles unchanged.

**Build, tooling and configuration:**
- `scripts/build.mjs` — emits multi-page site, separate bundles, CSS, pinned WASM modules, `release.json`; cleans `public-demo/` before each build; keeps pinned-module, size, credential and legacy-address guards.
- `vercel.json` — `cleanUrls`, no trailing slash, `no-store` for `fhe-manifest.json`, basic security headers.
- `scripts/product-check.mjs`, `scripts/product-boundaries.mjs`, `scripts/accept-browser.mjs` — updated to the new routes with all original assertions retained.
- `scripts/redesign-check.mjs` — new 9-group acceptance check (semantics, links, contrast, six widths, reduced motion, demo math vs model, evidence, workspace, redirects).
- `scripts/check-release.mjs`, `scripts/containment.mjs` — the containment assertion that named `frontend/app.js` now names `frontend/workspace.js`; no weakening.
- `scripts/health-check.mjs` + `ops/health-check.workflow.yml` (owner-activation workflow template; the publishing token lacks the GitHub `workflow` scope, so the scheduled workflow is not active until the owner copies it to `.github/workflows/health-check.yml` — see `FINAL-SPRINT-OPERATIONS.md`) — zero-cost read-only availability/integrity probe (pages, manifest hashes, FHE manifest, optional dependency probes; optional webhook on failure) every 6 hours.
- `README.md` — rewritten for the redesigned product, routes, reproduction and redesign documents. `ARCHITECTURE.md` — one line corrected from `frontend/app.js` to `frontend/workspace.js` (bundled as `/app.js`).
- Removed superseded source files: `frontend/app.js`, `frontend/product.js`, `frontend/theme.css`.

**Documentation and evidence:**
- `REDESIGN-REFERENCE-ASSESSMENT.md`, `REDESIGN-BASELINE.md` (discovery, baseline assessment, discrepancies, feature-preservation matrix), `REDESIGN-POSITIONING.md` (positioning, messaging, IA), `REDESIGN-CREATIVE-DIRECTIONS.md` (three directions, selection, design-system spec), `REDESIGN-ACCEPTANCE.md` (a11y, performance, regression, 20 criteria, independent perspectives, before/after), this document.
- `evidence/redesign/` — baseline captures, after captures (6 pages × desktop/mobile + close-ups), test outputs, Lighthouse summary, Playwright performance data, health-check outputs.

**Unchanged:** `contracts/`, `deployments/`, `test/`, `reference/`, `evidence/*.json`, `phase3/`, `treasury/` logic, all historical acceptance documents other than the README/ARCHITECTURE notes above.

## 4. Deployment instructions (preview only — do not promote to production without approval)

The existing production project must not be overwritten. Deploy the candidate as a new, isolated Vercel static project (or a preview deployment under a new project name) from the redesign branch.

1. Push `redesign/product-experience` to a branch on `origin` when ready to share (requires authorization; not done here).
2. Create a new Vercel project (e.g. `clearzero-redesign-preview`) imported from that branch. Do not attach any existing custom domain and do not reassign the production project.
3. Project settings:
   - Framework preset: Other. Node 24.
   - **Build command:** `npm ci && npm ci --prefix treasury --ignore-scripts && npm run compile && npm run build`
   - **Output directory:** `public-demo`
   - Install command: leave default `npm ci` (the build command runs the treasury install and compile).
   - No environment variables or secrets are required for the site itself. (The hosted app deliberately holds no NEAR partner key.)
4. `vercel.json` provides clean URLs (`/app`, `/protocol`, `/evidence`, `/docs`, `/about`), no trailing slash, `Cache-Control: no-store` on `/fhe-manifest.json`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`. No CSP is set: the FHE relayer, S3 public parameters, Sepolia KMS reads and wallet injection would need an explicit allow-list first; treat that as follow-up work.
5. Verify the hosted preview (read-only, no wallet, no funds):

```sh
node scripts/accept-browser.mjs https://<preview-host>          # pages, live reads, and SHA-256 hash match for every file in release.json
node scripts/product-check.mjs https://<preview-host> .local/hosted   # homepage demo, evidence, workspace loading
node scripts/health-check.mjs https://<preview-host>            # pages, manifest hashes, FHE manifest, chain 97 RPC
```

6. Optional funded write verification (only with explicit owner authorization and disposable funded testnet wallets): `node scripts/fhe-round.mjs` / the workspace’s existing trial, or a manual sign-in with a spare wallet. This was **not** performed for the RC.

**Rollback procedure**
- Preview: no rollback needed for production — the frozen production project was never touched. To remove the preview, undeploy/delete the isolated Vercel project (or use Vercel’s instant rollback to a previous preview deployment). Static site only; no database migrations or state to restore.
- If a future production promotion is approved: Vercel instant rollback re-aliases the previously promoted deployment (baseline `46acad0`, project `clearzero-bsc-4e80713f`); keep the previous production deployment pinned and do not delete it. Because all content is static, a Git revert of the promotion commit plus redeploy from the frozen baseline commit is an equivalent fallback.
- Evidence rollback: `public-demo/release.json` records the commit and hashes; rebuild from the baseline commit with `npm run build` to reproduce the prior artifacts.

## 5. Operational checks, provider limits and residual risks

| Area | State in the RC | Residual risk |
|---|---|---|
| Hosting | Static files, no database, no server runtime, no background jobs. Free-tier static hosting. | Host outage makes the demo unreachable; Git evidence survives. |
| Health probing | `scripts/health-check.mjs` (verified locally: exit 0 passing, exit 1 failure path) and scheduled workflow every 6 hours. | Workflow has not run on GitHub yet; if the repo is private, Actions minutes are metered. `CLEARZERO_URL` repository variable and `HEALTH_WEBHOOK_URL` secret must be configured for the promoted URL. Owner notification relies on GitHub failure notifications and the optional webhook; neither delivery path was exercised in CI. |
| External dependencies | Zama relayer, KMS/Sepolia reads, S3-hosted public parameters (FHE preparation); PublicNode BSC testnet RPC (round reads, chain check); Privacy Pools indexer/relayer and 1Click/OutLayer endpoints on the research pages. | Public endpoints can throttle or change. The browser shows explicit retry/unavailable states; chain reads on `/app` and `/evidence` degrade to a clear “Cannot verify round” / “Live check unavailable” message. No uptime guarantee. |
| Credentials | None stored in the repository or hosted app. NEAR partner JWT remains a local-only research tool outside the hosted app. | Local research credentials can expire; they are not part of the RC. |
| FHE cold start | First preparation downloads and verifies key + CRS; warm runs are faster; cold start can exceed one minute on slow links. | User-perceived slowness; progress and elapsed time are shown, failure is retryable, other areas remain usable. |
| Artifact preservation | Git branch + `release.json` hashes + evidence files + screenshots in `evidence/redesign/`. | Local reference captures and work folders remain single-copy outside the repo; third-party screenshots were intentionally not committed. |
| Contract / funds | No contract changes, no funded transactions in this work. | The prototype remains unaudited and testnet-only; no production readiness is claimed. |
| Accessibility | Automated and Lighthouse checks pass; manual screen-reader testing not performed. | Screen-reader UX and colour-vision behaviour are unverified. |
| Performance on `/app` | 76–81 Lighthouse performance (mobile/desktop local), 100 accessibility. | ≈376 KB JS (viem) loads eagerly; LCP ≈4.1 s under mobile throttling on the preview server. Future work: lazy-load chain client after first paint. |

## 6. Promotion recommendation

**Conditional GO for preview review. NO-GO for production/mainnet promotion in this session.**

Rationale: the candidate builds reproducibly, preserves the verified contracts and financial logic, passes all automated suites, and materially improves product understanding and presentation. It has not yet been verified as a hosted preview, the funded wallet-write path was intentionally not re-executed, the health workflow has not run on GitHub, and the existing frozen production deployment carries the submission and historical evidence. Promotion should follow only after: (1) the branch is pushed and a preview deployment is verified with `accept-browser.mjs <url>` including the manifest hash match; (2) an authorised funded testnet round or trial confirms the rebuilt workspace’s write path; (3) the owner decides whether a promoted URL should replace or sit beside `clearzero-bsc-4e80713f` and updates submission links accordingly; (4) the health workflow’s `CLEARZERO_URL`/webhook are configured and a controlled failure is observed by the owner.
