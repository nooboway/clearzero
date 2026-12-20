# ClearZero — Keep the books private.

## What the BSC testnet accepts

**BLOCKED for smaller parameters.** [Live discovery snapshot](evidence/rc4/discovery.json) from the [testnet relayer](https://relayer.testnet.zama.org/v2/keyurl) contains one public key and one CRS entry, at 2,048 bits. Each advertises one URL. The decimal data IDs converted to 32-byte hex and both URLs match the [verified manifest](evidence/fhe-delivery/manifest.json). One-byte GETs returned totals of 33,018 and 4,571,368 bytes. The CRS accounts for 99.28% of 4,604,386 bytes.

The [Zama KMS guide](https://github.com/zama-ai/kms/blob/main/docs/guides/entry_points.md) describes distributed setup parameterized by the maximum plaintext bits. This is a capacity for proving encrypted inputs together. It is neither the key strength nor a minimum invoice size. The network supplies a shared parameter set. I found no public rationale for choosing exactly 2,048 over another maximum. A configurable generation procedure does not make a smaller set available on chain 97.

[GuardedClearing](contracts/GuardedClearing.sol) accepts 32-bit invoices and 64-bit vault movements. The [browser probe](frontend/trial.js) packs two 64-bit values and a 32-bit value, 160 nominal bits. The per-call payload varies. Netting twenty edges does not require proving twenty invoices together. Reducing input width would change financial bounds without reducing this network download.

### Checks tied to the lockfile

After npm ci, inspect these paths under node_modules/@fhevm/sdk from [0.14.9](https://www.npmjs.com/package/@fhevm/sdk/v/0.14.9).

- core/modules/relayer/module/fetchFheEncryptionKeySource.ts selects crs[2048] and its first URL.
- core/key/fetchFheEncryptionKeyBytesWithSource.ts rejects other capacities. core/coprocessor/ZkProofBuilder-p.ts fixes TFHE_CRS_BITS_CAPACITY at 2048.
- core/key/ensureFheEncryptionKeyDownload.ts and verifyFheEncryptionKeyBytes-p.ts perform the SDK trust checks. [Browser validation](frontend/parameters.mjs) binds capacity, chain, URL, lengths, IDs and hashes before SDK use.

No smaller registered, authenticated alternative or supported alternate compressed encoding surfaced in discovery, installed sources or the [upstream project](https://github.com/zama-ai/sdk). The observed binary ranges have no Content-Encoding. This does not rule out future upstream formats. No bytes were reserialized or republished.

Reopen only with an upstream deployment, verifier support, matching SDK and authenticated discovery. Test real input proofs and host acceptance before changing the pin. A transport-only change preserving identical bytes would not change Solidity. For a new CRS, host and verifier compatibility must be confirmed separately. No contract migration was attempted.
