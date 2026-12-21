# ClearZero — Keep the books private.

## User journeys

[Try the candidate](https://clearzero-ledger-edeaab3.vercel.app/) with no wallet. Change the first invoice to 90, reset, choose Add 8 and recheck, then simulate settlement. The reference model reduces 270 gross obligations to 20 required, holds at 12, adds 8 and finishes with 0/10/10. The 92.59% compares synthetic liquidity with gross prefunding. No fee, revenue or guaranteed savings inference follows.

[Hosted interaction log](evidence/unvibe/host.txt) covers the demo, keyboard skip link and 63 unique BscScan references at 1440, 390 and 320. No FHE resource requests occurred before live intent. The 768 check was a layout review. [Local boundary checks](evidence/unvibe/bounds.txt) covered zero and invalid inputs, multiple payers, unavailable RPC, keyboard navigation, missing wallet and confirmed cancellation. [Retry tests](evidence/unvibe/local.txt) deliberately blocked resource delivery.

Recorded values are disclosed examples. Private balances came from historical authorized reconciliation. Fresh public RPC reads returned Settled for both rounds at blocks 149724858 and 149724884. No financial settlement or participant decryption was repeated.

| Chrome width | First contentful paint | Demo ready |
|---|---:|---:|
| 1440 | 2.956 s | 11.096 s |
| 390 | 1.512 s | 12.554 s |
| 320 | 1.904 s | 9.961 s |

One [cold preparation](evidence/unvibe/host/cold.json) needed 148.806 s. Parameter delivery took 56.039 s in parallel with SDK import and initialization. Initialization including WASM loading took 136.742 s. The [restart](evidence/unvibe/host/warm.json) used the verified cache, made zero S3 requests and completed in 7.079 s. These are single network observations. The 60-second cold objective failed. The visitor could switch to evidence and return during preparation. No deadlines changed.

### Reproduce

Use the dependency steps in RELEASE-MANIFEST.md. Run npm run build, node scripts/product-check.mjs, node scripts/product-boundaries.mjs, node scripts/unvibe.mjs review and node scripts/unvibe-zoom.mjs. For hosted verification run node scripts/unvibe-live.mjs .local/review-results .local/new-review-profile with fresh paths. Use the product-check script with the hosted URL and a separate screenshot directory to repeat the hosted walkthrough. No private key required.