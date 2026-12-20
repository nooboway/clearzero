# Minimal SDK and verification controls

**PASS for SDK integrity, restart and genuine input proofs. FAIL for fast fresh retrieval.** [Diagnostic source](../../scripts/rc3-minimal.js) uses @fhevm/sdk 0.14.9's viem client, BSC testnet 97 and Sepolia 11155111 KMSGeneration. It uses only a public synthetic input and a non-signing test address. There are no transfers, application dashboards, wallets or sponsor modules. Encryption and proof material stay in the SDK workflow. No proof bytes, signed requests, secret keys or account data are written to traces.

The pinned [SDK](https://github.com/zama-ai/sdk) implementation in _esm/core/key/fetchFheEncryptionKeyBytesWithSource.js fetches the two objects concurrently as whole responses. ensureFheEncryptionKeyDownload.js performs verification for supplied or fetched bytes. core/coprocessor/encrypt.js awaits createZkProof before fetchVerifiedInputProof. The pinned TFHE wrapper calls build_with_proof_packed, combining local encryption and proving. A distinct time for each of these two internal operations was **not** recoverable. No cryptographic functions were replaced.

## Native and supplied bytes

Both native retrieval runs reached official storage but timed out at the 120 s diagnostic cutoff. For computation isolation only, the local control used existing operator files after checking live IDs, lengths and both manifest digests. A public pair passed to the browser was again hashed, authenticated by the official client and compared against metadata. It was never served over a public route. Times below start inside the minimal entry, after module import and local fixture injection. The additional first-load import was recorded in browser.importMs.

| Control | Ready | Verification window | Synthetic encryption and proof | Relayer network window |
|---|---:|---:|---:|---:|
| [Fresh local public bytes](rpc-public-1-a-proof.json) | 12.028 s | 11.725 s | 31.143 s | 11.753 s |
| [Cache prime](cache-public-prime-a.json) | 12.670 s | 12.388 s | — | — |
| [Browser restart](cache-public-restart-a-proof.json) | 12.180 s | 11.862 s | 28.253 s | 8.038 s |

Both proof requests produced one encrypted handle and a 230-byte official proof. One of two met 30 s. Subtracting the observed relayer span leaves 19.39 and 20.22 s including local work, client validation and any unobserved gaps. These are not pure CPU timings. Main-thread long tasks reached 15.54 and 17.94 s in the proof controls. This is a separate responsiveness concern after preparation.

The restart used the same persistent directory in a new Chrome process. The application-managed public pair was a Cache Storage hit, with no S3 fetch and fresh SDK verification. Nine HTTP requests independently showed browser cache flags. The first digest pass after restart took about 0.3 ms for the key and 17 ms for the CRS. The diagnostic uses a separate cache namespace and the same identity and validation helpers. It does not substitute for a new end-to-end RC2 restart test. Only the complete public pair is put in Cache Storage. Invalid bytes, disabled storage and changed identities are covered by [fixture checks](storage.txt) and the reference suite. No actual network key rotation was induced.

## RPC experiment

For the same pair and fresh profiles, the ordered public / dRPC / dRPC / public verification windows were 11.725, 9.952, 10.816 and 12.552 s. Medians 12.138 and 10.384 s. Endpoints were ethereum-sepolia-rpc.publicnode.com and sepolia.drpc.org. Both retained Sepolia, 12 s viem request timeout and one retry. No failed RPC request observed in these four trials. CDP includes preflights. Header times ranged from 223 to 1,194 ms on PublicNode and 253 to 1,572 ms on dRPC. Available new connection intervals included 226 ms and 235–707 ms respectively. Null timings are unknown. No retry count is inferred from repeated POSTs to one URL because RPC methods and bodies were deliberately not captured. The SDK window includes validation, orchestration and scheduling. Neither endpoint approaches the 5 s target here. Two observations each cannot justify switching providers.

The supplied-byte path proves that a minimal integration can complete official verification and real proof issuance. Fresh native retrieval fails without ClearZero's UI, so replacing the dashboard or migrating SDKs has no demonstrated cold-start benefit.
