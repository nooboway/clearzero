// Generates the deterministic demonstration datasets. Same script + model => identical files and hashes.
// Outputs: frontend/sim/data/*.json (shipped, lazy-loaded beyond the default scenario) and
//          evidence/product-sprint/datasets/ (summary + copies for independent reproduction).
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { computePositions, treasuryReadiness, generateNetwork, addDays, formatMoney, formatBps } from '../frontend/sim/model.mjs';

fs.mkdirSync('frontend/sim/data', { recursive: true });
fs.mkdirSync('evidence/product-sprint/datasets', { recursive: true });

const CUTOFF = '2026-12-31';
const window = { id: 'W-' + CUTOFF, label: 'December clearing window', cutoffDate: CUTOFF, settlementDate: '2027-01-02', status: 'open' };

// ------------------------------------------------------------------ Scenario A — hand-authored 10-company network
const orgsA = [
  ['halcyon', 'Halcyon Therapeutics', 'Halcyon', 'Manufacturer'],
  ['meridian', 'Meridian BioLabs', 'Meridian', 'Manufacturer'],
  ['corvus', 'Corvus Distribution', 'Corvus', 'Distributor'],
  ['alder', 'Alder & Vale Pharmacies', 'Alder & Vale', 'Pharmacy group'],
  ['brendan', 'St. Brendan Health Network', 'St. Brendan', 'Hospital network'],
  ['medicore', 'Medicore Supply', 'Medicore', 'Distributor'],
  ['pinewood', 'Pinewood Freight', 'Pinewood', 'Logistics'],
  ['cartonwell', 'Cartonwell Packaging', 'Cartonwell', 'Packaging'],
  ['lumen', 'Lumen Path Labs', 'Lumen', 'Laboratory'],
  ['vantage', 'Vantage Clinical Equipment', 'Vantage', 'Equipment supplier'],
].map(([id, name, short, sector]) => ({ id, name, short, sector }));

const rowsA = [
  // Corvus Distribution payables — $200,000.00 across five suppliers (Halcyon twice)
  ['INV-1001', 'corvus', 'halcyon', 92000, '2026-11-06', '2026-12-18', 'Q4 cardiovascular shipment'],
  ['INV-1002', 'corvus', 'halcyon', 18000, '2026-12-01', '2026-12-27', 'Repeat order — statins'],
  ['INV-1003', 'corvus', 'meridian', 36000, '2026-11-18', '2026-12-22', 'Cold-chain biologics'],
  ['INV-1004', 'corvus', 'cartonwell', 14000, '2026-11-25', '2026-12-20', 'Distribution packaging'],
  ['INV-1005', 'corvus', 'pinewood', 22000, '2026-12-02', '2026-12-24', 'Freight services'],
  ['INV-1006', 'corvus', 'medicore', 18000, '2026-12-05', '2026-12-28', 'Medical supplies'],
  // Corvus Distribution receivables — $145,000.00 from three customers (Alder twice)
  ['INV-1007', 'alder', 'corvus', 38000, '2026-11-12', '2026-12-19', 'Pharmacy replenishment'],
  ['INV-1008', 'alder', 'corvus', 22000, '2026-12-08', '2026-12-29', 'Seasonal stock order'],
  ['INV-1009', 'brendan', 'corvus', 54000, '2026-11-15', '2026-12-21', 'Hospital supply order'],
  ['INV-1010', 'medicore', 'corvus', 31000, '2026-11-20', '2026-12-23', 'Overflow stock allocation'],
  // The rest of the interconnected network
  ['INV-1011', 'meridian', 'halcyon', 28000, '2026-11-05', '2026-12-16', 'Contract fill-finish lot'],
  ['INV-1012', 'halcyon', 'meridian', 15000, '2026-12-02', '2026-12-26', 'Cold-chain storage services'],
  ['INV-1013', 'halcyon', 'cartonwell', 19000, '2026-11-08', '2026-12-17', 'Primary packaging lot'],
  ['INV-1014', 'halcyon', 'pinewood', 16000, '2026-11-30', '2026-12-23', 'Freight services'],
  ['INV-1015', 'halcyon', 'vantage', 24000, '2026-12-04', '2026-12-30', 'Cleanroom equipment lease'],
  ['INV-1016', 'halcyon', 'lumen', 12000, '2026-11-10', '2026-12-14', 'Release testing'],
  ['INV-1017', 'meridian', 'cartonwell', 11000, '2026-11-12', '2026-12-19', 'Secondary packaging lot'],
  ['INV-1018', 'meridian', 'pinewood', 9000, '2026-11-24', '2026-12-22', 'Freight services'],
  ['INV-1019', 'meridian', 'vantage', 18000, '2026-12-01', '2026-12-27', 'Analyser maintenance'],
  ['INV-1020', 'meridian', 'lumen', 7000, '2026-11-14', '2026-12-15', 'Stability study'],
  ['INV-1021', 'alder', 'halcyon', 30000, '2026-11-11', '2026-12-18', 'Direct generic order'],
  ['INV-1022', 'alder', 'meridian', 26000, '2026-11-17', '2026-12-20', 'Specialty product supply'],
  ['INV-1023', 'brendan', 'halcyon', 44000, '2026-11-09', '2026-12-17', 'Hospital formulary order'],
  ['INV-1024', 'brendan', 'meridian', 38000, '2026-11-16', '2026-12-21', 'Sterile product supply'],
  ['INV-1025', 'brendan', 'medicore', 32000, '2026-11-28', '2026-12-25', 'Ward stock replenishment'],
  ['INV-1026', 'brendan', 'vantage', 21000, '2026-12-03', '2026-12-29', 'Imaging equipment service'],
  ['INV-1027', 'brendan', 'lumen', 18000, '2026-11-07', '2026-12-13', 'Clinical laboratory services'],
  ['INV-1028', 'alder', 'medicore', 14000, '2026-11-26', '2026-12-24', 'Dispensing supplies'],
  ['INV-1029', 'alder', 'pinewood', 6000, '2026-11-22', '2026-12-20', 'Delivery services'],
  ['INV-1030', 'alder', 'lumen', 5000, '2026-11-06', '2026-12-12', 'Pharmacy lab testing'],
  ['INV-1031', 'medicore', 'halcyon', 25000, '2026-11-04', '2026-12-16', 'Wholesale stock order'],
  ['INV-1032', 'medicore', 'meridian', 19000, '2026-11-10', '2026-12-19', 'Specialty stock order'],
  ['INV-1033', 'medicore', 'cartonwell', 8000, '2026-11-27', '2026-12-23', 'Shipping cartons'],
  ['INV-1034', 'medicore', 'pinewood', 10000, '2026-11-29', '2026-12-26', 'Freight services'],
  ['INV-1035', 'vantage', 'cartonwell', 7000, '2026-11-21', '2026-12-22', 'Equipment packaging'],
  ['INV-1036', 'vantage', 'pinewood', 5000, '2026-11-25', '2026-12-25', 'Equipment transport'],
  ['INV-1037', 'lumen', 'pinewood', 4000, '2026-11-13', '2026-12-18', 'Sample courier'],
  ['INV-1038', 'lumen', 'cartonwell', 3000, '2026-11-19', '2026-12-20', 'Specimen packaging'],
  ['INV-1039', 'cartonwell', 'pinewood', 6000, '2026-12-02', '2026-12-28', 'Outbound freight'],
];
const obligationsA = rowsA.map(([id, debtor, creditor, dollars, issueDate, dueDate, description], i) => ({
  id, debtor, creditor, amount: dollars * 100, currency: 'USD', issueDate, dueDate,
  reference: 'PO-' + (30000 + i + 1), description, approval: 'approved', excluded: false, settled: false,
}));

const scenarioA = {
  id: 'network-a', name: 'Regional healthcare network', shortName: 'Regional network',
  description: 'Ten businesses across pharmaceutical manufacturing, distribution, pharmacy and hospital care. Corvus Distribution buys from five suppliers and sells to three customers.',
  fictional: true, currency: 'USD', window: { ...window }, organizations: orgsA, obligations: obligationsA, treasury: {}, settlements: [], defaultCompany: 'corvus',
};
{
  const p = computePositions(scenarioA);
  const buffers = { corvus: 40000, halcyon: 30000, meridian: 25000, brendan: 35000, alder: 20000, medicore: 20000, pinewood: 8000, cartonwell: 8000, lumen: 8000, vantage: 8000 };
  for (const r of p.rows) scenarioA.treasury[r.id] = r.netPayable > 0 ? r.netPayable + buffers[r.id] * 100 : buffers[r.id] * 100;
}

// ------------------------------------------------------------------ generated scenarios
const scenarioB = generateNetwork({ seed: 271, orgCount: 27, obligationCount: 160, id: 'network-b', name: 'Complex regional network', cutoffDate: CUTOFF });
scenarioB.shortName = 'Complex network';
scenarioB.description = 'Twenty-seven companies and 160 obligations across nine commercial sectors, including repeated counterparties, future-dated items and pending or disputed invoices.';
scenarioB.defaultCompany = 'org-001';

const scenarioC = generateNetwork({ seed: 311, orgCount: 12, obligationCount: 48, id: 'network-c', name: 'Treasury shortfall', cutoffDate: CUTOFF });
scenarioC.shortName = 'Funding shortfall';
scenarioC.description = 'Netting cuts the liquidity needed, but two net payers hold less simulated treasury balance than their calculated requirement. Settlement is blocked until the shortfall is funded.';
{
  const p = computePositions(scenarioC);
  const payers = p.rows.filter((r) => r.netPayable > 0).sort((a, b) => b.netPayable - a.netPayable);
  if (payers.length < 2) throw Error('shortfall scenario needs at least two net payers');
  const shortfalls = [25000 * 100, 8000 * 100];
  scenarioC.treasury[payers[0].id] = Math.max(0, payers[0].netPayable - shortfalls[0]);
  scenarioC.treasury[payers[1].id] = Math.max(0, payers[1].netPayable - shortfalls[1]);
  scenarioC.defaultCompany = payers[0].id;
}

const scenarioD = generateNetwork({ seed: 523, orgCount: 10, obligationCount: 44, id: 'network-d', name: 'Partial eligibility', cutoffDate: CUTOFF });
scenarioD.shortName = 'Partial eligibility';
scenarioD.description = 'Some obligations cannot enter this clearing window: pending approval, disputed, not yet due or ring-fenced. Excluded obligations stay outstanding and become eligible in a later window if resolved.';
{
  const obs = scenarioD.obligations;
  for (let i = 0; i < obs.length; i++) {
    if (i < 4) obs[i].approval = 'pending';
    else if (i < 6) obs[i].approval = 'disputed';
    else if (i < 9) { obs[i].approval = 'approved'; obs[i].dueDate = addDays(CUTOFF, 12 + i); obs[i].issueDate = addDays(CUTOFF, -5); }
    else if (i < 11) { obs[i].approval = 'approved'; obs[i].excluded = true; }
    else obs[i].approval = 'approved';
    obs[i].excluded = i >= 9 && i < 11 ? true : !!obs[i].excluded && i >= 11 ? false : obs[i].excluded;
  }
  // recompute treasury for the eligible set so funding is not the blocker in this scenario
  const p = computePositions(scenarioD);
  for (const r of p.rows) scenarioD.treasury[r.id] = r.netPayable > 0 ? r.netPayable + 20000 * 100 + (r.payable % 500000) : 30000 * 100;
  const firstPayer = p.rows.filter((r) => r.netPayable > 0).sort((a, b) => b.netPayable - a.netPayable)[0];
  scenarioD.defaultCompany = firstPayer ? firstPayer.id : scenarioD.organizations[0].id;
}

const stress = generateNetwork({ seed: 1001, orgCount: 100, obligationCount: 1000, id: 'stress', name: 'Stress network', cutoffDate: CUTOFF });
stress.shortName = 'Stress 100 × 1,000';
stress.description = 'One hundred companies and 1,000 obligations. A visualisation and client-side computation stress test only — not a claim about live contract capacity.';
stress.defaultCompany = 'org-001';

const scenarioCustom = generateNetwork({ seed: 7, orgCount: 6, obligationCount: 14, id: 'custom', name: 'Custom network', cutoffDate: CUTOFF });
scenarioCustom.shortName = 'Custom network';
scenarioCustom.description = 'A small synthetic network you can reshape: add, edit or remove obligations, or generate a new network from a seed.';
scenarioCustom.defaultCompany = scenarioCustom.organizations[0].id;

const datasets = { 'scenario-a': scenarioA, 'scenario-b': scenarioB, 'scenario-c': scenarioC, 'scenario-d': scenarioD, stress, custom: scenarioCustom };
const summary = { generatedAt: '2026-12-24', currency: 'USD', note: 'All datasets are fictional simulations. Amounts in integer US cents. Generated deterministically from scripts/sim-datasets.mjs; stress and custom are also reproducible from model.generateNetwork(seed).', datasets: [] };

for (const [file, ds] of Object.entries(datasets)) {
  const json = JSON.stringify(ds);
  fs.writeFileSync('frontend/sim/data/' + file + '.json', json + '\n');
  fs.writeFileSync('evidence/product-sprint/datasets/' + file + '.json', json + '\n');
  const p = computePositions(ds);
  const t = treasuryReadiness(ds, p);
  const amount = ds.obligations.reduce((a, o) => a + o.amount, 0);
  summary.datasets.push({
    file, id: ds.id, name: ds.name, organizations: ds.organizations.length, obligations: ds.obligations.length,
    grossOutstanding: amount, eligibleCount: p.counts.included, excludedCount: p.counts.excluded,
    grossEligible: p.gross, netLiquidity: p.netLiquidity, reduction: p.reduction, reductionBps: p.reductionBps,
    totalOutstandingAfter: p.outstandingGross, treasuryShortfall: t.totalShortfall, ready: t.ready,
    defaultCompany: ds.defaultCompany, sha256: createHash('sha256').update(json + '\n').digest('hex'),
    invariants: p.invariants.ok,
  });
  const dflt = p.rows.find((r) => r.id === ds.defaultCompany);
  console.log(`${file.padEnd(11)} ${String(ds.organizations.length).padStart(3)} orgs ${String(ds.obligations.length).padStart(4)} obls | elig ${String(p.counts.included).padStart(4)} excl ${String(p.counts.excluded).padStart(3)} | gross ${formatMoney(p.gross).padStart(14)} → net ${formatMoney(p.netLiquidity).padStart(13)} (${formatBps(p.reductionBps)}) | shortfall ${formatMoney(t.totalShortfall)} | default ${dflt ? dflt.short + ' pay ' + formatMoney(dflt.payable) + ' rec ' + formatMoney(dflt.receivable) + ' net ' + formatMoney(dflt.net) : '—'}`);
}
fs.writeFileSync('evidence/product-sprint/datasets/summary.json', JSON.stringify(summary, null, 2));
