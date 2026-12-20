# ClearZero — Keep the books private.

## Controlled comparison protocol

The [release map](VERIFICATION.md) distinguishes evidence commits from deployed commits. All measurements use ordinary headless Chrome through Playwright on one shared Windows workstation. No traffic shaping, HTTP version flag, artifact proxy or signing wallet. The same ISP was available throughout. Background machine load, DNS, edge hits and bandwidth were not controlled. Regression commands and small read-only queries overlapped some early runs. No independent machine or second network was available.

[The harness](scripts/rc4-compare.mjs) checks each hosted release manifest before trials. The first block rotates baseline, RC2 and RC3 five times, one fresh persistent Chrome profile per cold trial. It closes Chrome and reopens verified profiles in a second block. Warm trials require the cache source and zero official storage GETs. Verified profiles may cycle if a cold trial failed. A seed run, if required, is outside the score. Failure records remain in the denominator.

[Rebuild checks](evidence/rc4/consistency.txt) compared the entire set of 37 application payloads with RC3. No distinct application change passed the upstream gates. The RC4 repeat block explicitly measures the same hosted bytes in fresh profiles, after the first campaign. It is a test of repeatability and time effects. Do not pool these cohorts or attribute a timing difference to a release optimization. The isolated worker test has no deployment and cannot stand in for full preparation.

### Reproduce in a new full checkout

Complete the setup in [verification](VERIFICATION.md). Use a fresh output path and checkout without prior .local/rc4-* Chrome profiles. The example uses PowerShell. All scripts default to the preserved evidence directory if RC4_OUTPUT is omitted. Use a separate destination for new trials.

~~~powershell
$env:RC4_OUTPUT = '.local/my-rc4-run'
node scripts/rc4-compare.mjs
node scripts/rc4-proof.mjs
node scripts/rc4-worker.mjs .local/my-rc4-run/worker.ndjson
node scripts/rc4-compare.mjs --replicate
node scripts/rc4-proof.mjs --replicate
node scripts/rc4-results.mjs
~~~

The [proof probe](scripts/rc4-proof.mjs) invokes only preparation with synthetic browser inputs. It checks the relayer job and never activates funding or signed execution. Keep profiles private. The harness records timing metadata and sanitized resource paths without request bodies, query strings, keys or headers containing credentials. Use a new checkout and output path for another campaign. To check the published summary alone, run node scripts/rc4-results.mjs with RC4_OUTPUT unset.

### Timing definitions

- Visible preparation starts on trusted intent and ends when the control unlocks. On the baseline and RC2 that is Prepare encryption. RC3 and RC4 use Start live clearing after checking the historical explorer. No reading time, navigation or preloading credit is applied.
- App verified time starts inside preparation and ends after SDK verification. Visible timing also includes final persistence and UI work. Session wall time includes launch, navigation and shutdown. For failed navigation use session duration, never an invented time to readiness.
- Parameter time includes manifest, storage, retrieval and digest checks. Range span runs from first S3 GET through last completed 206. Retries count repeated object/range pairs. Verification time runs from client construction completion until the SDK returns. Import and WASM initialization overlap the parameter path. Do not sum parallel times.
- Proof time spans encryption and proving through the input-ready message, including relayer work. Separate local encryption and proof durations are unavailable. Proof click-to-ready includes preliminary checks. Keep both measures.
- [Prior RC3 comparison](RC3-BENCHMARK-RESULTS.md) observed cold success rates of 2/5, 2/5 and 3/5. RC3 had a successful median of 241.051 seconds and missed 60 seconds in all attempts. Earlier DNS failures remain in that campaign. A different sample cannot erase them.

[Fresh outcome table](RC4-BENCHMARK-RESULTS.md) · [Raw evidence](evidence/rc4/) · [Worker design](BROWSER-LIFECYCLE-OPTIMIZATION.md)
