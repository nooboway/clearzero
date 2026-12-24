// Evidence for the scalability feasibility assessment: shows that partitioning one obligation set into
// independent clearing groups can change the liquidity requirement, and reports each dataset's scale.
import fs from 'node:fs';
import { computePositions } from '../frontend/sim/model.mjs';

fs.mkdirSync('evidence/product-sprint/scalability', { recursive: true });
const files = ['scenario-a', 'scenario-b', 'scenario-c', 'scenario-d', 'custom', 'stress'];
const out = { note: 'All values are simulated USD cents converted to dollars for display. A partition splits companies into groups; obligations crossing groups are dropped (not eligible in either group), as would happen if groups cleared independently.', datasets: [] };

function partitionLiquidity(ds, groupOf) {
  const groups = new Map();
  for (const o of ds.organizations) { const g = groupOf(o, ds); if (!groups.has(g)) groups.set(g, new Set()); groups.get(g).add(o.id); }
  let totalNet = 0; let crossingCount = 0; let crossingGross = 0;
  const seen = new Set();
  for (const [name, ids] of groups) {
    const sub = { ...ds, organizations: ds.organizations.filter((o) => ids.has(o.id)), obligations: ds.obligations.filter((o) => ids.has(o.debtor) && ids.has(o.creditor)) };
    for (const o of ds.obligations) {
      if (seen.has(o.id)) continue;
      if (ids.has(o.debtor) !== ids.has(o.creditor)) { crossingCount++; crossingGross += o.amount; seen.add(o.id); }
    }
    const p = computePositions(sub);
    totalNet += p.netLiquidity;
  }
  // Crossing invoices cannot be offset inside either group; if they must be prefunded gross outside group
  // clearing, total liquidity = within-group net requirements + gross of crossing obligations.
  return { groups: groups.size, netLiquidity: totalNet, crossingObligationsExcluded: crossingCount, crossingGross, liquidityIfCrossingPrefundedGross: totalNet + crossingGross };
}

for (const f of files) {
  const ds = JSON.parse(fs.readFileSync('frontend/sim/data/' + f + '.json', 'utf8'));
  const p = computePositions(ds);
  const idx = new Map(ds.organizations.map((o, i) => [o.id, i]));
  const halves = partitionLiquidity(ds, (o) => idx.get(o.id) < ds.organizations.length / 2 ? 'A' : 'B');
  const thirds = partitionLiquidity(ds, (o) => 'G' + Math.floor((idx.get(o.id) * 3) / ds.organizations.length));
  out.datasets.push({
    file: f, name: ds.name, organizations: ds.organizations.length, obligations: ds.obligations.length,
    eligible: p.counts.included, gross: p.gross / 100, globalNetLiquidity: p.netLiquidity / 100,
    reductionPct: p.reductionBps === null ? null : p.reductionBps / 100,
    splitTwoGroups: { groups: halves.groups, withinGroupNetLiquidity: halves.netLiquidity / 100, crossingObligations: halves.crossingObligationsExcluded, crossingGross: halves.crossingGross / 100, liquidityIfCrossingPrefundedGross: halves.liquidityIfCrossingPrefundedGross / 100, extraLiquidityVsGlobal: (halves.liquidityIfCrossingPrefundedGross - p.netLiquidity) / 100 },
    splitThreeGroups: { groups: thirds.groups, withinGroupNetLiquidity: thirds.netLiquidity / 100, crossingObligations: thirds.crossingObligationsExcluded, crossingGross: thirds.crossingGross / 100, liquidityIfCrossingPrefundedGross: thirds.liquidityIfCrossingPrefundedGross / 100, extraLiquidityVsGlobal: (thirds.liquidityIfCrossingPrefundedGross - p.netLiquidity) / 100 },
  });
  const r = out.datasets[out.datasets.length - 1];
  console.log(`${f.padEnd(11)} ${String(r.organizations).padStart(3)} orgs ${String(r.obligations).padStart(4)} obls | global net $${r.globalNetLiquidity.toLocaleString('en-US')} | 2 groups: within-net $${r.splitTwoGroups.withinGroupNetLiquidity.toLocaleString('en-US')} + crossing gross $${r.splitTwoGroups.crossingGross.toLocaleString('en-US')} = $${r.splitTwoGroups.liquidityIfCrossingPrefundedGross.toLocaleString('en-US')} (extra $${r.splitTwoGroups.extraLiquidityVsGlobal.toLocaleString('en-US')}) | 3 groups extra $${r.splitThreeGroups.extraLiquidityVsGlobal.toLocaleString('en-US')}`);
}
out.benchmarks = JSON.parse(fs.readFileSync('evidence/benchmarks.json', 'utf8')).map((r) => ({ scenario: r.scenario, transactions: r.transactions, gas: r.gas, hcu: r.hcu, ms: r.ms, ok: r.ok }));
out.contractLimits = { source: 'contracts/GuardedClearing.sol', membersMin: 2, membersMax: 5, maxObligationsPerRound: 20, invoiceType: 'uint32 (six-decimal raw units, max 4,294.967295 tokens)', balanceType: 'uint64', deadlineSeconds: 86400 };
fs.writeFileSync('evidence/product-sprint/scalability/partition-comparison.json', JSON.stringify(out, null, 2));
