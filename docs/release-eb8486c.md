# ClearZero v1.0.0 research release · 2026-12-28

[Public product](https://clearzero-network-rc.vercel.app/) · [Manifest](https://clearzero-network-rc.vercel.app/release.json) · [Source](https://github.com/nooboway/clearzero/commit/eb8486ca76700d081ee9cabd6730ccc3d349f9f3)

Unaudited BSC testnet 97 research prototype. Unsuitable for real assets. Owner accepted the experience and visual design. Owner confirmed personal non-commercial use. [v1.0.0](https://github.com/nooboway/clearzero/releases/tag/v1.0.0) is deployed to the isolated product project. Frontend development is frozen except for security, operations and demonstrated material defects. Keep the [original submission console](https://clearzero-bsc-4e80713f.vercel.app/) and its aliases untouched.

## Production verification

Vercel created production deployment dpl_9baY9vRwnUKxpWPGwQ6qQXhtY9ss. Both product aliases resolve to this deployment. Its 72 inputs matched the staged inventory. All 70 public payloads and the manifest matched after promotion. Guide, live workspace, rejecting wallet and [production health checks](https://github.com/nooboway/clearzero/actions/runs/52349391031) passed. The hackathon target remained unchanged.

## Candidate verification

The accepted mobile fix at 9fb361842e0ae3eecbb5fa45128fd4e94679faf4 is retained. f25530bfde57b504399237f0422c607dbcbc0d66 added the isolated fictional guide and homepage entry. eb8486ca76700d081ee9cabd6730ccc3d349f9f3 removed unused presentation code and archived three root files. The 42 controlled Chrome comparisons at 390 and 1440 pixels were identical between these last two builds. The earlier mobile candidate intentionally lacks the new guide.

Use Node 24 with Chrome. Check out the exact source, install both lockfiles with npm ci and npm ci --prefix treasury, then run npm run verify:suite, node scripts/guide-check.mjs and node scripts/atlas-privacy.mjs. Run in a disposable checkout because test screenshots are regenerated. All 11 stages passed including 16 local contract tests and 38 reference tests. Both vaults and their assets matched the recorded runtime hashes on chain 97 at block 151085316. The existing funded archive retained SHA-256 1a47296226064e323f5760b5f3373514b379fb2ac2f4b28a784a3940fecd5571. No funded actions were repeated.

Vercel preview dpl_6mHfiHDDx2ssU3QP5qXgdgApMBqY matched 72 static input files. All 70 served payloads and the manifest matched the clean build. Manifest SHA-256 ddca035a40aa731a34e559904fd137c3ed7ec532601e77e31aff0e1710073ddd. Candidate.zip SHA-256 baab90da2c8ddf0026116c33abd39762b4ced7a049765d66b79b63580f807445. [Actions](https://github.com/nooboway/clearzero/actions/runs/52266040635) verified both pins, 35 core and three optional checks.

Hosted tests covered pause, exit, replay, reduced motion, amount masking, focus return, workspace preservation, reconciliation, rejected wallet requests, recovery and evidence. The guide allowed only same-origin GET requests at 320, 390 and 1440 pixels. Simulated touch at 320, 390 and 430 pixels and Chrome at 200% zoom confirmed dialog dismissal. Physical devices and spoken screen readers remain unverified. No full WCAG claim. Live participants, directions, approvals, timing, funding and feasibility remain public. RPC and FHE availability can change.

The archival introduced no missing local document targets. Older links to frontend/app.js in ARTIFACT-DELIVERY-COMPATIBILITY.md and RC3-IMPLEMENTATION.md and frontend/theme.css in DESIGN-SYSTEM.md were already stale. Preserve original reports.

## Recovery

On digest mismatch, broken critical reads or a confirmed material regression, stop promotion. Recheck ownership and READY state in clearzero-network-rc before acting. Record current alias assignments. Before promotion the production target and manually assigned public alias differed. Restore both mappings when returning to that state.

1. For an authorized preview reversal use vercel alias set clearzero-network-a6ft2iid0-nooboway.vercel.app clearzero-network-rc.vercel.app in the isolated project. Confirm dpl_82LomE8uNnK3wGKdaKWKzbyr2Vkj. All 72 archived inputs matched the authenticated inventory.
2. For an authorized production reversal after promotion, select the previous production deployment dpl_6D416pbnLiWpvkLsAqQTURdmRuAq in Vercel and use Instant Rollback if available. Verify clearzero-network-rc-nooboway.vercel.app separately. All 69 recovery files including vercel.json matched the authenticated inventory. If unavailable, stage the recovery archive on a separate preview and verify it before reassignment. Restore the public alias separately as in step 1 when returning to the prior accepted candidate.
3. Keep CLEARZERO_URL at https://clearzero-network-rc.vercel.app. For the prior accepted alias set CLEARZERO_EXPECTED_COMMIT to 9fb361842e0ae3eecbb5fa45128fd4e94679faf4 and CLEARZERO_MANIFEST_SHA256 to e1f3c0a64f2e5457b330a47ecb504911a40597e69de9e1348ed86b89ff8d4a8b. For the new guide use the source and manifest above. Verify every served hash, dispatch health-check.yml on main, inspect the pinned checks and smoke-test /app?guide=1 where available, /live and /evidence. Monitor subsequent scheduled runs. No live rollback was exercised. Site recovery cannot reverse transactions.
