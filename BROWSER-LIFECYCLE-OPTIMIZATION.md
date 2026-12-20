# ClearZero — Keep the books private.

## Worker compatibility and limits

**PARTIAL.** The [upstream SDK](https://github.com/zama-ai/sdk) describes worker offloading. Inspect node_modules/@fhevm/sdk/core/modules/encrypt/types.ts for the pinned build's WASM and thread pool choices. Here a dedicated browser module worker runs the same single-thread SDK initialization as the page. This is distinct from enabling a multithreaded TFHE pool. No production transport flags, SDK edits, cross-origin isolation requirement or alternative WASM files were introduced.

The [experiment](scripts/rc4-worker.mjs) serves only hash-checked released JS chunks and control code on loopback. Five paired fresh Chrome launches per arm alternate order. Measurement starts before module import or worker creation and ends on resolved initFhevmRuntime and the expected chain ID. A 16 ms interval and PerformanceObserver track page scheduling. The worker stays alive until the page heap sample. [Raw observations](evidence/rc4/worker.ndjson).

| Metric | Page | Dedicated worker |
|---|---:|---:|
| Successful runtime initializations | 5/5 | 5/5 |
| Median initialization including import | 352 ms | 368 ms |
| Median largest page timer gap | 75 ms | 21 ms |
| Sessions with observed long tasks | 4/5 | 0/5 |
| Median reported page JS heap after init | 18.49 MB | 1.87 MB |

The page remained more responsive in this small sample. The worker took about 16 ms longer at the median. The page heap counter omits the separate worker heap and cannot establish lower process memory, peak WASM use or total savings. The loopback exercise excludes public parameters, wallet authorization, RPC verification and proof creation. There is no complete worker readiness or proof score. A worker-owned runtime cannot simply return a live SDK client to the window. A full proposal needs a message interface, lifecycle management, cancellation, wallet handoff and a new verified end-to-end comparison. Avoid that complexity for a marginal local delay while remote module delivery dominates. Removing the standalone experiment has no application effect.

## Retained application behavior

The existing [implementation](RC3-IMPLEMENTATION.md) uses six concurrent fetch slots, distinct from the experimental worker. Keep 128 KiB ranges, four bounded attempts, 250/500/1000 ms backoff, same-manifest resumption and a common 225 s pair budget. The individual range cap is 50 s. Four full attempts plus backoff can consume 201.75 s for a single job if scheduled early. Jobs share slots and time, so later jobs may get fewer attempts. No timeout was extended. Manifest, SDK import, WASM initialization and KMS verification retain separate bounds. Pair deadline is not a total application SLA.

Wait for explicit live intent. Concurrent requests share preparation. Validate bytes and KMS before committing the complete public pair. Keep Cache Storage because the verified restarts avoided S3. No persistent partials, mirrored artifacts or alternate wallet signing path. Rollback is the same b2378ef payload. No frontend changes were deployed.

## Boundaries for the UX sprint

| Experience | Entry and permitted state | Cross-over rule |
|---|---|---|
| Simulation, future | Local scenario inputs and deterministic arithmetic. No signing, RPC or SDK dependency. | Never generate a receipt, label synthetic changes clearly and require new live review. |
| Verified settlements, present | Historical figures and links from the staging round. The page may also request read-only status. | A failed RPC cannot prevent inspection. No live preparation, permit or connected wallet required. |
| Live clearing, present | Explicit Start live clearing or an explicit preparation action. Progress, errors and retry are visible. | Request wallet authorization separately. Bind the selected chain, vault, member and invoice before signing. |

[Offline explorer check](evidence/rc4/explorer.txt) tested 390 and 1440 px widths with no injected wallet and all remote calls blocked. It compared the round ID, figures, both contract links, three transaction links and reconciliation reference against repository evidence and found no FHE requests. The [test](scripts/rc4-explorer.mjs) can guard this boundary during redesign. No interactive simulation was built.
