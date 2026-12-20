# Shielded treasury · release candidate 2

**PARTIAL for public responsiveness. PARTIAL for hosted sign-in.** The historical ~255 s observation combines stages, so it is not a comparable time-to-shell measurement. [Public treasury](https://clearzero-rc2-0ebe026.vercel.app/treasury.html) uses a small separate bootstrap, two bounded Sepolia RPC calls on explicit request, and dynamic SDK import only after selecting a private operation. Public reads do not request accounts, circuits or signatures.

| Phase | Hosted RC1 | Hosted RC2 | RC2 local SDK control |
|---|---:|---:|---:|
| Shell since harness start | 4.805 s | 3.052 s | 24.580 s |
| Live pool read, request to result | 8.523 s | 2.404 s | 4.302 s |
| SDK transfer | 150 s timeout | 300 s timeout | 0.163 s |
| Account request reached | No | No | 29.644 s cumulative |
| Ephemeral typed signature | — | — | 0.015 s |
| Registration lookup | — | — | 1.500 s |
| Account registration state | Unknown | Unknown | Unregistered at 32.816 s |
| Authorized note discovery | BLOCKED | BLOCKED | BLOCKED |
| Circuit retrieval and proof readiness | BLOCKED | BLOCKED | BLOCKED |

[RC1 and control](evidence/engineering-optimization/) · [RC2 timings](evidence/engineering-optimization/rc2/). Files named treasury-*.json contain monotonic event offsets in milliseconds. Control logs identify themselves in the first row. Run node scripts/rc-treasury.mjs in a disposable checkout. The optional --local-sdk control serves only the matching built proof JS from disk. It retains live Sepolia and relayer reads. It accepts only account queries, chain ID and the exact derivation payload from a disposable signer. There are no funded accounts, registration transactions, real notes or circuit requests in this probe. Automatic signing excludes human latency.

The control indicates the hosted download is a substantial constraint here. Sign-in alone does not prove circuit readiness. Retain the protocol manifest, screening, registration and circuit verification. Phase feedback now distinguishes the wallet, session, registration and discovery with elapsed time. Time limits cover the network check, SDK load, relayer details and sign-in wait. A timeout does not cancel a wallet prompt or an already-started SDK task. Reload before retrying after a timeout. Never automatically resubmit a pending write.

[Prior Sepolia operations and BNB configuration checks](evidence/engineering-optimization/rc2/testtreasury.txt) passed. The BNB route remains prepared and unexecuted. These operations cannot supply the official chain 97 clearing asset.

## Fully hosted transport control

A separate [HTTP/1.1 run](evidence/engineering-optimization/rc2/treasury-1797778525015.json) loaded the genuine hosted SDK and reached the Sepolia registration result. Shell 2.127 s, pool lookup 5.797 s, SDK request at 8.134 s and response complete at 233.385 s (225.251 s transfer). Account access at 241.184 s, typed derivation signature at 242.774–242.787 s and registration check at 243.010–246.683 s. Total to finish 246.699 s including the separate public read. The download consumed about 91% of the observed duration. This control changes browser transport and timing relative to other traffic. It cannot isolate HTTP version as the cause.

Reproduce using node scripts/rc-treasury.mjs --http1 without the local SDK flag. No circuit fetch occurred on this unregistered-account path. Treat a “Register before depositing” result as an account status only. Keep the public shell light and prioritize splitting the proof dependency graph further before claiming fast private operations.
