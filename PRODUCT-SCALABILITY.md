# Protocol scalability feasibility assessment

Scope: analysis and simulation only. No contract was modified, upgraded or redeployed in this sprint. The demonstration's 10–100 company networks are a financial model, **not** a claim that the deployed protocol supports them.

## 1. Verified current limits (from `contracts/GuardedClearing.sol`, unchanged from base `9bdcdb3`)

| Limit | Value | Where it is enforced |
|---|---|---|
| Members per round | **2–5 distinct non-zero addresses, must include the caller** | `open`: `list.length>=2 && list.length<=5`, duplicate check via `positions[id][a].member`, caller included (lines 65–75) |
| Obligations per round | **20** | `propose`: `r.edges<20` (line 85); edge counter is `uint16` |
| Invoice amount | `uint32` internal raw units (`externalEuint32` widened to `euint64`) — at six decimals max 4,294.967295 tokens | `propose`: `externalEuint32 h` (line 83), `FHE.asEuint64(FHE.fromExternal(h,proof))` (line 96) |
| Round totals / balances | `uint64` | `euint64` positions, `free`, `moved`, `held` |
| Round lifetime | 1 day (`block.timestamp + 1 days`); reserve/check/finish rejected after deadline; cancel only after | `open` line 73, `reserve`/`check`/`finish`/`cancel` |
| Stages | None → Open → Frozen → Pending → Short → Settled → Cancelled | enum line 16 |
| Approval | Every proposed obligation needs its creditor’s `approve`; freeze requires `edges>0 && edges==approved` | lines 100–109 |
| Aggregation | `aggregate(id,count)` processes `count` edges per call, repeatable until processed == edges | lines 110–119 |
| Netting | `net(id,address)` once per member after all edges processed; `matched=min(in,out)`, `pay=out−matched`, `receive=in−matched` | lines 120–130 |
| Feasibility | `check(id)` owner-only, all members netted: `ok = AND over members of (held_i ≥ pay_i)`; single `ebool` made publicly decryptable | lines 138–147 |
| Settlement | `finish(id,ok,proof)` verifies KMS signature on the public bit; `false` → Short (funds stay held); `true` → release loop over all members, then Settled | lines 148–155, 161–170 |
| Finalisation | `release` loops all members, credits `held − pay + receive` (or held on cancel) | lines 161–170 |
| Dependencies | Zama FHEVM coprocessor for every encrypted op; KMS/gateway for the public feasibility decryption and user permits; relayer | on-chain FHE host + off-chain services |

**The 5-member and 20-obligation caps are explicit `require` statements and product choices, not hard limits of FHE or the EVM.** The per-round work is nevertheless shaped by the design:

- **Encrypted state per round is O(members + edges).** Every `propose` stores an `euint64` edge and grants ACL access; `aggregate` performs two `FHE.add` per edge (2 × 20 = 40 adds at the cap, split across calls by `count`); `net` performs 1 min + 2 subs per member; `check` performs 1 comparison + 1 AND per member and one `makePubliclyDecryptable`; `release` performs up to 3 FHE ops per member. FHE operations are recorded as HCU by the host and evaluated asynchronously by coprocessors, which is why a complete round takes ~15–21 transactions.
- **Recorded cost on BSC testnet** (`evidence/benchmarks.json`, `evidence/hcu.json`): 3-party circular round 14 tx / 4,548,524 gas / 4,590,576 HCU / 20.5 s proof retrieval; residual 15 tx / 4,953,999 gas / 5,133,480 HCU; shortfall 15 tx / 4,497,292 gas / 3,675,416 HCU; recovery (top-up → check → finish) 3 tx / 1,589,164 gas / 2,532,160 HCU; **five-party ten-edge round 21 tx / 7,483,369 gas / 8,193,864 HCU**. Cost therefore grows roughly linearly with obligations and members across many transactions rather than in one unbounded loop. A populated round also needs ~30–40 receipts end-to-end (propose/approve per edge, aggregate/net per member, deposit/reserve per payer, check, finish).
- **One public feasibility bit per round** links the entire settlement decision to a single decryption and signature check; splitting work across many encrypted checks requires combining them before that bit can be published.
- **No global participant registry or reusable identity.** State is `mapping(bytes32 => Round/members/positions/obligations)`; each round is independent. Cross-round netting of outstanding positions is not implemented; cancellation/expiry returns held funds but obligations are not carried into a new round automatically.

## 2. What realistic commercial networks would require

| Scenario | Companies | Obligations | Rounds/tx implied by today's design | Verdict against the deployed contract |
|---|---:|---:|---|---|
| Pilot network | 10 | 50 | 2–5 rounds of ≤20 edges; cannot clear the network as one multilateral set | **Not supported as one round.** Would have to be split, changing the liquidity result (see §3). |
| Regional network | 25 | 200 | ≥10 rounds; members exceed the 5 cap | **Not supported.** |
| National network | 100 | 1,000 | ≥50 rounds; 100 members; ≈2,000+ transactions end-to-end | **Not supported.** |
| Recurring network (weekly windows, same participants, new invoices) | 100+ | 1,000+/window | Same as above every window plus onboarding/approval flow | **Not supported.** Readiness, monitoring and exception handling are also absent at this scale. |

The simulation proves the *financial model* scales cleanly to 100 companies / 1,022 obligations in the browser (positions, shortfall, settlement and reconciliation computed in ~200–280 ms; deterministic datasets), but it removes the on-chain, cryptographic and multi-party authorisation costs that set the live limits.

## 3. Why naive partitioning is not a safe answer

A tempting workaround is to split a large network into independent groups of ≤5 members and clear each group separately. That is a different financial product. Using the simulation datasets (`scripts/sim-scalability.mjs`, `evidence/product-sprint/scalability/partition-comparison.json`), splitting companies into two or three groups and leaving cross-group invoices outside group clearing produces **higher** total liquidity than clearing the whole network together whenever crossing invoices must be prefunded gross:

| Dataset | Global net liquidity | Two groups: within-group net + crossing gross | Extra liquidity vs global | Three groups extra |
|---|---:|---:|---:|---:|
| A — 10 companies, 39 obligations | $432,000 | $321,000 + $341,000 = $662,000 | **+$230,000 (+53%)** | +$280,000 |
| B — 27 companies, 167 obligations | $3,382,000 | $2,080,500 + $5,709,500 = $7,790,000 | **+$4,408,000 (+130%)** | +$5,266,500 |
| D — 10 companies, 47 obligations | $831,000 | $679,000 + $1,634,500 = $2,313,500 | +$1,482,500 | +$1,711,500 |
| Stress — 100 companies, 1,022 obligations | $17,333,500 | $10,747,000 + $30,174,000 = $40,921,000 | **+$23,587,500 (+136%)** | +$30,910,000 |

The extra cost comes from **dropping offsetting capacity across group boundaries**. A hierarchy can recover it only if residual positions between groups are themselves cleared (a two-tier netting structure). Any scalability design must therefore preserve a path for cross-group obligations to offset, or it weakens the product's core promise.

## 4. Architectural directions evaluated

| Direction | Financial correctness | Privacy preservation | Compute / gas | Operational complexity | Trust assumptions | Settlement atomicity | Reconciliation / recovery | Fit with existing infrastructure |
|---|---|---|---|---|---|---|---|---|
| **1. Raise the caps** (e.g. 25 members / 200 obligations) with existing single-round design | Same arithmetic; aggregates more offsets in one round | Same FHE/ACL model, but much more public metadata (participants, approvals, timing) | Aggregation already batchable; `net`/`check`/`release` loops grow with members in one tx; FHE HCU grows linearly; needs benchmarking | Low contract change; audit needed | Unchanged | Preserved (one finish → one release) | Preserved; more receipts per round | High — same contract shape, redeploy required |
| **2. Time-slicing** (many small weekly windows; already the model) | Only obligations due inside a window offset; liquidity depends on calendar slicing | Unchanged | Unchanged per round | Low | Unchanged | Unchanged | Outstanding items roll forward only if re-proposed (not automatic today) | High; used as the next-window behaviour in the simulation |
| **3. Hierarchical / two-tier clearing** (clusters within the cap, then inter-cluster residual round(s)) | Can approach global netting if residuals are cleared at the next tier; naive independent groups lose offsets (see §3) | Cluster-level metadata reveals commercial clusters; residuals reveal net cluster exposures | Many rounds of existing size; upper-tier round carries cluster net positions (≤20 entities) | High: cluster formation, residual representation, multi-stage settlement, two-tier reconciliation | Unchanged cryptography; more coordination | Not atomic across tiers unless staged with explicit hold/finality states | Complex: an obligation can settle only after both tiers complete; cancellation/recovery across tiers | Medium — reuses GuardedClearing for each tier if residual positions can be expressed as obligations |
| **4. Incremental aggregation & batched feasibility** (aggregate/net in batches across tx; accumulate feasibility bits into a final AND; split release per member) | Identical arithmetic and feasibility condition | Same; more public stage updates | Spreads existing FHE ops over transactions; new storage per batch/flag | Medium–high: partial-state machine, idempotent steps, resumability | Unchanged | **Weakened** unless release is made idempotent per member: a member can be released after the final signed feasibility; failure mid-release must be recoverable | More complex event history; must track per-member release flags | Medium–high; contract redesign, audit |
| **5. Off-chain / threshold FHE or MPC with on-chain commitments and proofs** | Same arithmetic; correctness depends on the off-chain protocol and proofs | Stronger if encrypted inputs never leave the consortium; different trust set | Much lower on-chain gas; heavy off-chain compute and proof verification | High: new protocol, key management, dispute resolution | Changes trust from Zama host/coprocessors on-chain to a threshold committee plus verifier | Can be atomic with a signed settlement certificate | Reconciliation needs committed input/output records | Low — new infrastructure; research stage |
| **6. Commitment-based clearing with selective disclosure / ZK solvency proofs** | Same netting; feasibility proven in zero knowledge | Different privacy profile (hiding amounts with commitments rather than FHE evaluation) | ZK proving cost per member/statement; might not need per-edge FHE | High: circuits for netting/feasibility, trusted setup or transparent proofs | New cryptographic assumptions; must be audited | Atomic if the proof verifies the full clearing | Proofs can carry reconciliation statements | Low — different stack |
| **7. Move execution to a dedicated L2/appchain or permissioned consortium chain** | Same | Same or weaker public verifiability | Lower fees, higher throughput; FHE infrastructure availability uncertain | High: new chain, bridge, validator set | New trust assumptions | Depends on chain | Similar | Low |

## 5. Recommendation

**Near term (no contract change):** keep the deployed `GuardedClearing` as the verified live implementation for bounded 2–5 member / 20-obligation rounds; present the simulation honestly as a commercial-model exploratory tool (done in this sprint). Do not raise internal expectations that it is live capacity.

**Recommended future direction (if commercial scale is pursued): Direction 4 inside Direction 3 — batched, resumable clearing rounds organised in a two-tier hierarchy.**

1. **Batched round engine (first build):** keep the arithmetic and the single final public feasibility bit, but make `aggregate`, `net`, feasibility accumulation (`AND` of per-batch/per-member encrypted flags), and `release` resumable across transactions with idempotent per-member completion and explicit `Finalising`/failure states. This is the minimal change that lifts the practical per-round size toward 25–30 members / 100–200 obligations while preserving atomicity of the *financial outcome* (settlement only after a valid signed feasibility proof) and one-bit privacy.
2. **Two-tier netting (second build):** clear commercial clusters within the bounded round engine; carry cross-cluster residual positions into a second-tier clearing round of cluster netting accounts, so cross-group offsetting is not lost. This needs an explicit residual obligation type and staged reconciliation.
3. **Research track:** threshold/off-chain FHE or proof-carrying feasibility for 100+ members / 1,000+ obligations, or a consortium deployment, if institutional demand justifies a fundamentally different trust model.

**Before committing to either build:** commission a focused FHE/gas benchmark on BSC testnet (members ∈ {5, 10, 25}, edges ∈ {20, 100, 200}, batched calls) to replace the linear estimates with measured HCU and gas; include an independent security audit in any redeploy.

## 6. Unresolved research questions

- Measured (not extrapolated) gas and HCU for `net`, `check` and `release` at 10–25 members, and for feasibility AND-trees; the largest recorded round is five members / ten edges.
- Per-transaction and per-block limits when many FHE operations are scheduled in one call; Zama gateway/KMS throughput for public decrypt proofs and per-participant permits across larger groups.
- Whether splitting feasibility accumulation leaks anything beyond the final bit when intermediate handles become public or remain ACL-bound.
- Idempotent per-member release: exact failure and recovery semantics if a batch of releases reverts mid-way; whether held balances can safely remain after partial settlement.
- Two-tier liquidity guarantees: the conditions under which clustered clearing with residual clearing equals global multilateral netting.
- Privacy of hierarchy metadata: cluster membership and residual exposures add public structure; quantify what it reveals about participants' commercial relationships.
- Legal/contractual eligibility at scale: the simulation's eligibility rule is a policy example, not a legal netting agreement.

## 7. Estimated engineering effort (rough, needs validation)

| Workstream | Estimate |
|---|---|
| Benchmarking FHE/gas on BSC testnet for larger member/edge counts and preparing a parameter study | 1–2 person-weeks |
| Batched, resumable aggregation/netting + feasibility accumulation + split idempotent release (contract + relayer + workspace + tests) | 5–8 person-weeks |
| Two-tier clearing with residual positions and staged reconciliation | 6–10 person-weeks |
| Independent security audit and remediation (required for any redeploy) | 4–8 calendar weeks external, not estimated in person-weeks here |
| Off-chain / threshold FHE or ZK feasibility research | 8–12+ person-weeks research, uncertain outcome |

## 8. Evidence index

- `contracts/GuardedClearing.sol` — limits and guards quoted above (hash unchanged from base; see `evidence/final-sprint/00-baseline.json`).
- `evidence/benchmarks.json`, `evidence/hcu.json` — recorded transactions, gas, HCU and proof-retrieval time for the five historical scenarios.
- `evidence/product-sprint/scalability/partition-comparison.json` — partitioning experiment behind §3.
- `evidence/product-sprint/datasets/summary.json` — dataset scales and calculated liquidity.
- `frontend/sim/model.mjs`, `scripts/sim-scalability.mjs` — reproducible calculations.
- `verification` of the deployed limits: `deployments/phase2.json` (chain 97, block 149,265,751), Sourcify exact match.
