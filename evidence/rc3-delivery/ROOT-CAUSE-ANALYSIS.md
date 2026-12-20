# Root-cause gate · ClearZero

**PARTIAL.** The measured failure is incomplete remote delivery, particularly large response bodies, followed by bounded retries. The evidence isolates the failing operations. It cannot locate the network hop or assign global responsibility. Neither deployed application reached readiness in the matched cold runs. [Application trials](CONTROLLED-BENCHMARKS.md) · [storage](ARTIFACT-DELIVERY-COMPARISON.md) · [static controls](TRANSPORT-AND-HOSTING-ASSESSMENT.md) · [runtime](RUNTIME-PERFORMANCE-COMPARISON.md) · [SDK](SDK-CONTROL-RESULTS.md).

| Candidate | Evidence supporting | Evidence against or limit | Conclusion |
|---|---|---|---|
| S3 delivery | Both deployed versions report storage failures. Minimal client also stalls fetching the CRS | The small key transfers. No other region tested | CONFIRMED on this path |
| Range request overhead | Each range introduces connection or scheduling cost. Duplicate attempts consume budget | Whole and native fetches also failed. Small ranges preserved the most progress | CONTRIBUTING |
| Retry and timeout behavior | Repeated failures near 50 and 100 s. Reissues and aborts visible in CDP | Longer waiting alone cannot meet 60 s | CONTRIBUTING |
| Browser transport | Small static JS completed faster in the two H1 controls | Large files failed on both. S3 already negotiated HTTP/1.1. Order and network varied | INCONCLUSIVE |
| Vercel delivery | Large identical resources failed on two Vercel projects despite HTTP 200 and edge hits | Local transfers finish quickly. S3 is also affected | CONFIRMED on this path |
| Local connection | Cross-origin symptoms and an explicit network change during navigation | No independent route, packet-level observation or second host | INCONCLUSIVE |
| Runtime transfer size | Larger compressed runtime resources missed 60 s while smaller JS arrived | Local runtime is fast. No permission to change upstream binaries assumed | CONTRIBUTING |
| WASM computation | Compilation is required | Local paired runtime starts took fractions of a second | NOT SUPPORTED as the cold bottleneck |
| SDK initialization | Hosted startup waits for runtime and public data | Local SDK initialization is fast without remote transfers | NOT SUPPORTED as primary computation cost |
| Verification RPC | Even supplied bytes take roughly 10–13 s to pass SDK verification | Includes SDK work. Does not explain failures before verification | CONTRIBUTING to warm latency |
| ClearZero-specific overhead | Dashboard and chain reads add work. Failed navigation can prevent a start | A standalone SDK also failed on fresh delivery. No successful matched pair to quantify delta | NOT SUPPORTED as the sole cause |

The evidence for shared transfer problems is stronger than evidence for a release-specific regression. The first HTTP/1.1 success in RC2 was not replicated under these conditions. Local proving can create long tasks after startup and should be investigated separately if delivery is resolved. No wallet actions are needed for these findings.
