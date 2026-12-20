# ClearZero — Keep the books private.

## RC3 benchmark results

All times are milliseconds. Each successful time measures actual browser intent through readiness. Cold profiles are empty. Warm profiles restart Chrome on a previously verified pair. No launch flags change transport. Warm repeat is a separate complete block after the DNS outage. Combined rows include both blocks. Failures are included in all denominators. Timing statistics use only completed and verified trials. A dash means unavailable, never zero.

| Series | Verified | Within target | Min | Median | Max | S3 retries | Outcomes |
|---|---:|---:|---:|---:|---:|---:|---|
| base-cold | 2/5 | 0/5 | 179584 | 202624.5 | 225665 | 29 | public storage 2, verified 2, application JS 1 |
| base-warm | 0/5 | 0/5 | — | — | — | 0 | DNS 5 |
| base-repeat | 5/5 | 5/5 | 6572 | 9169 | 9688 | 0 | verified 5 |
| base-warmCombined | 5/10 | 5/10 | 6572 | 9169 | 9688 | 0 | DNS 5, verified 5 |
| rc2-cold | 2/5 | 0/5 | 175645 | 201248 | 226851 | 14 | verified 2, public storage 2, network changed 1 |
| rc2-warm | 0/5 | 0/5 | — | — | — | 0 | DNS 5 |
| rc2-repeat | 5/5 | 5/5 | 5198 | 9621 | 13213 | 0 | verified 5 |
| rc2-warmCombined | 5/10 | 5/10 | 5198 | 9621 | 13213 | 0 | DNS 5, verified 5 |
| rc3-cold | 3/5 | 0/5 | 157565 | 241051 | 281629 | 14 | verified 3, manifest deadline 1, DNS 1 |
| rc3-warm | 0/5 | 0/5 | — | — | — | 0 | DNS 5 |
| rc3-repeat | 5/5 | 5/5 | 4680 | 7219 | 10431 | 0 | verified 5 |
| rc3-warmCombined | 5/10 | 5/10 | 4680 | 7219 | 10431 | 0 | DNS 5, verified 5 |

## Individual observations

Intent-to-stop measures user-visible wait from the actual click until verified readiness or a preparation error. No earlier download lead was credited. The verified column is the app’s elapsed time through SDK verification, before final cache persistence. Import and initialization overlap the public-pair path. Do not add overlapping times. The pair column includes the manifest, storage access, retrieval and checksums. The KMS column includes the SDK verification window. Failed runs have request traces even if the application emitted no final metrics. Navigation is measured separately. A missing intent time means no preparation end mark was observed.

| Trial | Outcome | DOM | Intent to stop | Verified | Import | Init | Pair | KMS | S3 requests / retries | Source |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|
| [base-cold-1](evidence/rc3-implementation/base-cold-1.json) | public storage | 29340 | 97209 | — | — | — | — | — | 35 / 2 | — |
| [rc2-cold-1](evidence/rc3-implementation/rc2-cold-1.json) | verified | 23001 | 226851 | 226830 | 44861 | 166335 | 165235 | 15628 | 38 / 2 | official |
| [rc3-cold-1](evidence/rc3-implementation/rc3-cold-1.json) | verified | 16617 | 241051 | 241036 | 14775 | 218187 | 199845 | 8068 | 43 / 7 | official |
| [rc3-cold-2](evidence/rc3-implementation/rc3-cold-2.json) | verified | 15170 | 281629 | 281609 | 114490 | 155742 | 198448 | 11372 | 42 / 6 | official |
| [base-cold-2](evidence/rc3-implementation/base-cold-2.json) | verified | 10370 | 225665 | 225644 | 8194 | 212461 | 144859 | 4982 | 44 / 8 | official |
| [rc2-cold-2](evidence/rc3-implementation/rc2-cold-2.json) | public storage | 12164 | 213354 | — | — | — | — | — | 44 / 8 | — |
| [rc2-cold-3](evidence/rc3-implementation/rc2-cold-3.json) | verified | 14929 | 175645 | 175625 | 66859 | 101047 | 165713 | 7713 | 38 / 2 | official |
| [rc3-cold-3](evidence/rc3-implementation/rc3-cold-3.json) | manifest deadline | 18612 | 45006 | — | — | — | — | — | 0 / 0 | — |
| [base-cold-3](evidence/rc3-implementation/base-cold-3.json) | public storage | 18694 | 145720 | — | — | — | — | — | 48 / 12 | — |
| [base-cold-4](evidence/rc3-implementation/base-cold-4.json) | verified | 14742 | 179584 | 179565 | 5664 | 158839 | 124096 | 15057 | 43 / 7 | official |
| [rc3-cold-4](evidence/rc3-implementation/rc3-cold-4.json) | verified | 14224 | 157565 | 157550 | 27356 | 125668 | 111312 | 4521 | 37 / 1 | official |
| [rc2-cold-4](evidence/rc3-implementation/rc2-cold-4.json) | public storage | 13994 | 116437 | — | — | — | — | — | 33 / 2 | — |
| [rc2-cold-5](evidence/rc3-implementation/rc2-cold-5.json) | network changed | — | — | — | — | — | — | — | 0 / 0 | — |
| [base-cold-5](evidence/rc3-implementation/base-cold-5.json) | application JS | 34163 | — | — | — | — | — | — | 0 / 0 | — |
| [rc3-cold-5](evidence/rc3-implementation/rc3-cold-5.json) | DNS | — | — | — | — | — | — | — | 0 / 0 | — |
| [base-warm-1](evidence/rc3-implementation/base-warm-1.json) | DNS | — | — | — | — | — | — | — | 0 / 0 | — |
| [rc2-warm-1](evidence/rc3-implementation/rc2-warm-1.json) | DNS | — | — | — | — | — | — | — | 0 / 0 | — |
| [rc3-warm-1](evidence/rc3-implementation/rc3-warm-1.json) | DNS | — | — | — | — | — | — | — | 0 / 0 | — |
| [rc3-warm-2](evidence/rc3-implementation/rc3-warm-2.json) | DNS | — | — | — | — | — | — | — | 0 / 0 | — |
| [base-warm-2](evidence/rc3-implementation/base-warm-2.json) | DNS | — | — | — | — | — | — | — | 0 / 0 | — |
| [rc2-warm-2](evidence/rc3-implementation/rc2-warm-2.json) | DNS | — | — | — | — | — | — | — | 0 / 0 | — |
| [rc2-warm-3](evidence/rc3-implementation/rc2-warm-3.json) | DNS | — | — | — | — | — | — | — | 0 / 0 | — |
| [rc3-warm-3](evidence/rc3-implementation/rc3-warm-3.json) | DNS | — | — | — | — | — | — | — | 0 / 0 | — |
| [base-warm-3](evidence/rc3-implementation/base-warm-3.json) | DNS | — | — | — | — | — | — | — | 0 / 0 | — |
| [base-warm-4](evidence/rc3-implementation/base-warm-4.json) | DNS | — | — | — | — | — | — | — | 0 / 0 | — |
| [rc3-warm-4](evidence/rc3-implementation/rc3-warm-4.json) | DNS | — | — | — | — | — | — | — | 0 / 0 | — |
| [rc2-warm-4](evidence/rc3-implementation/rc2-warm-4.json) | DNS | — | — | — | — | — | — | — | 0 / 0 | — |
| [rc2-warm-5](evidence/rc3-implementation/rc2-warm-5.json) | DNS | — | — | — | — | — | — | — | 0 / 0 | — |
| [base-warm-5](evidence/rc3-implementation/base-warm-5.json) | DNS | — | — | — | — | — | — | — | 0 / 0 | — |
| [rc3-warm-5](evidence/rc3-implementation/rc3-warm-5.json) | DNS | — | — | — | — | — | — | — | 0 / 0 | — |
| [base-repeat-1](evidence/rc3-implementation/base-repeat-1.json) | verified | 7393 | 9688 | 9687 | 27 | 181 | 1275 | 8409 | 0 / 0 | cache |
| [rc2-repeat-1](evidence/rc3-implementation/rc2-repeat-1.json) | verified | 5391 | 6686 | 6685 | 36 | 156 | 660 | 6021 | 0 / 0 | cache |
| [rc3-repeat-1](evidence/rc3-implementation/rc3-repeat-1.json) | verified | 3656 | 10431 | 10430 | 38 | 143 | 654 | 9773 | 0 / 0 | cache |
| [rc3-repeat-2](evidence/rc3-implementation/rc3-repeat-2.json) | verified | 4368 | 7252 | 7251 | 40 | 183 | 1038 | 6210 | 0 / 0 | cache |
| [base-repeat-2](evidence/rc3-implementation/base-repeat-2.json) | verified | 5111 | 9235 | 9234 | 21 | 179 | 536 | 8695 | 0 / 0 | cache |
| [rc2-repeat-2](evidence/rc3-implementation/rc2-repeat-2.json) | verified | 1984 | 9621 | 9620 | 30 | 158 | 1148 | 8469 | 0 / 0 | cache |
| [rc2-repeat-3](evidence/rc3-implementation/rc2-repeat-3.json) | verified | 3692 | 11240 | 11239 | 28 | 122 | 1793 | 9442 | 0 / 0 | cache |
| [rc3-repeat-3](evidence/rc3-implementation/rc3-repeat-3.json) | verified | 2962 | 6329 | 6328 | 32 | 147 | 1993 | 4331 | 0 / 0 | cache |
| [base-repeat-3](evidence/rc3-implementation/base-repeat-3.json) | verified | 2054 | 9169 | 9168 | 12 | 180 | 2917 | 6247 | 0 / 0 | cache |
| [base-repeat-4](evidence/rc3-implementation/base-repeat-4.json) | verified | 2095 | 8986 | 8985 | 11 | 141 | 1466 | 7516 | 0 / 0 | cache |
| [rc3-repeat-4](evidence/rc3-implementation/rc3-repeat-4.json) | verified | 4161 | 4680 | 4680 | 19 | 137 | 534 | 4143 | 0 / 0 | cache |
| [rc2-repeat-4](evidence/rc3-implementation/rc2-repeat-4.json) | verified | 2414 | 5198 | 5197 | 27 | 135 | 1168 | 4026 | 0 / 0 | cache |
| [rc2-repeat-5](evidence/rc3-implementation/rc2-repeat-5.json) | verified | 1312 | 13213 | 13212 | 20 | 154 | 1341 | 11868 | 0 / 0 | cache |
| [base-repeat-5](evidence/rc3-implementation/base-repeat-5.json) | verified | 2778 | 6572 | 6571 | 12 | 148 | 451 | 6117 | 0 / 0 | cache |
| [rc3-repeat-5](evidence/rc3-implementation/rc3-repeat-5.json) | verified | 2708 | 7219 | 7218 | 20 | 130 | 332 | 6883 | 0 / 0 | cache |

See [raw summary](evidence/rc3-implementation/results.json), [comparison and reproduction](RC3-BASELINE-COMPARISON.md) and [proof and release checks](RC3-ACCEPTANCE.md). Each S3 retry counts a repeated object and byte range in one trial. A navigation failure has zero storage requests because the app did not load. The DNS block contributes no valid warm latency samples.
