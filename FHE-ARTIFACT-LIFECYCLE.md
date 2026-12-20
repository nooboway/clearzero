# FHE artifact lifecycle

## Build and rotation

Use a clean checkout and the locked dependencies. Run `npm run fhe:artifacts:verify` to compare local or newly discovered candidate bytes to published checksums and verify them with the live SDK. This issues a real non-financial input proof with a disposable identity. On a fresh checkout the verifier fetches the public material first. A cached candidate is still checked against the active KMS. To force discovery run `node scripts/fhe-retrieve.mjs` before verification.

For a rotation, run `npm run fhe:artifacts:prepare` in a review branch. It discovers /v2/keyurl, obtains binary ranges, checks response lengths and offsets, generates SHA-256 digests and canonical hexadecimal IDs, checks KMS and requests a new relayer proof before replacing the manifest. The source and candidate bytes stay in ignored local storage. Use `node scripts/fhe-retrieve.mjs --resume` only for interrupted operator retrieval, followed by verification. The --record option on scripts/fhe-verify.mjs deliberately replaces the current manifest and reproduction result. Archive previous evidence before any future rotation. Review chain, origin, capacity, IDs, SDK compatibility, checksums and timestamps. A change of supported network or hostname requires explicit code review. Rebuild, test a separate preview and then promote. Retain the previous deployment.

## Browser policy

Cache Storage uses one atomic Response containing the concatenated public pair. Its URL key includes schema, SDK, host, verification network, relayer, both IDs, both digests and capacity. The SDK cache alone cannot guarantee persistence across page loads. IndexedDB can transact multiple records but is unnecessary for one versioned binary item. No wallet keys, permits, plaintext, encrypted invoice submissions or user decryption data enter this application cache. Chrome's isolated test signers live only in memory during the round.

An interrupted download or failed verification never writes a partial or unverified pair. A missing entry, storage denial or checksum failure triggers official retrieval. Storage quota failure leaves the verified session usable. A new identity selects a separate entry. Old entries may remain until site data is cleared or evicted, but cannot satisfy a different version. Storage eviction affects performance. A usable cache still needs the current application manifest, KMS connectivity and relayer access. Blocking public storage alone was tested.

If the SDK rejects the pair, the UI stops. Refresh and verify rereads the manifest and creates another client. If the publisher still serves stale material, stop and update the release. A rollback cannot make retired material valid again. Never disable verification, reuse a failed client or submit an old proof to recover.
