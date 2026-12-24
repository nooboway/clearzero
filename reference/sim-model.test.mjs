import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { oraclePositions } from './sim-oracle.mjs';
import {
  computePositions, treasuryReadiness, addFunding, settleWindow, openNextWindow, reconcile,
  addObligation, updateObligation, removeObligation, generateNetwork, validateObligation,
  parseAmountToMinor, formatMoney, formatCompact, formatBps, reductionBps, addDays, eligibilityOf, clone,
} from '../frontend/sim/model.mjs';

const load = (f) => JSON.parse(fs.readFileSync('frontend/sim/data/' + f + '.json', 'utf8'));
const A = load('scenario-a');
const B = load('scenario-b');
const C = load('scenario-c');
const D = load('scenario-d');
const STRESS = load('stress');
const CUSTOM = load('custom');
const hash = (v) => createHash('sha256').update(JSON.stringify(v)).digest('hex');

test('Scenario A: Corvus Distribution pays $200,000, receives $145,000, net payable $55,000', () => {
  const p = computePositions(A);
  const corvus = p.rows.find((r) => r.id === 'corvus');
  assert.equal(corvus.payable, 200_000_00);
  assert.equal(corvus.receivable, 145_000_00);
  assert.equal(corvus.net, -55_000_00);
  assert.equal(corvus.netPayable, 55_000_00);
  assert.equal(corvus.counterparties.length, 7); // five suppliers + three customers, with Medicore on both sides
  assert.equal(p.gross, 825_000_00);
  assert.equal(p.netLiquidity, 432_000_00);
  assert.equal(p.reduction, 393_000_00);
  assert.equal(formatBps(p.reductionBps), '47.64%');
  assert.equal(p.invariants.ok, true);
  assert.equal(treasuryReadiness(A, p).ready, true);
});

test('all deterministic datasets satisfy accounting invariants and match the independent oracle', () => {
  for (const [name, ds] of [['A', A], ['B', B], ['C', C], ['D', D], ['stress', STRESS], ['custom', CUSTOM]]) {
    const p = computePositions(ds);
    const o = oraclePositions(ds);
    assert.equal(p.gross, o.gross, name + ' gross');
    assert.equal(p.netLiquidity, o.netLiquidity, name + ' net');
    assert.equal(p.counts.included, o.included, name + ' included');
    assert.equal(p.counts.excluded, o.excluded, name + ' excluded');
    assert.equal(p.outstandingGross, o.outstanding, name + ' outstanding');
    assert.equal(o.sumNet, 0, name + ' net sums to zero');
    assert.equal(o.gross - o.netLiquidity, p.reduction, name + ' reduction');
    for (const row of p.rows) {
      const ref = o.rows[row.id];
      assert.equal(row.payable, ref.payable, name + ' payable ' + row.id);
      assert.equal(row.receivable, ref.receivable, name + ' receivable ' + row.id);
      assert.equal(row.net, ref.net, name + ' net ' + row.id);
      assert.equal(row.netPayable, ref.netPayable, name + ' netPayable ' + row.id);
      assert.equal(row.netReceivable, ref.netReceivable, name + ' netReceivable ' + row.id);
    }
    assert.equal(p.gross, p.eligibleGrossReceivable, name + ' payables = receivables');
    assert.equal(p.netLiquidity, p.netReceivableTotal, name + ' net pay = net receive');
  }
});

test('randomised networks match the independent oracle (250 seeded graphs)', () => {
  for (let seed = 1; seed <= 250; seed++) {
    const ds = generateNetwork({ seed, orgCount: 4 + (seed % 9), obligationCount: 8 + ((seed * 7) % 50) });
    const p = computePositions(ds);
    const o = oraclePositions(ds);
    assert.equal(p.gross, o.gross);
    assert.equal(p.netLiquidity, o.netLiquidity);
    assert.equal(p.counts.included, o.included);
    assert.equal(o.sumNet, 0);
    assert.equal(p.invariants.ok, true);
  }
});

test('scenario C: treasury shortfall blocks settlement until funding is added, then settles and reconciles', () => {
  const p = computePositions(C);
  const tr = treasuryReadiness(C, p);
  assert.equal(tr.ready, false);
  assert.equal(tr.totalShortfall, 33_000_00);
  assert.equal(tr.payers.filter((r) => r.shortfall > 0).length, 2);
  const before = clone(C);
  assert.throws(() => settleWindow(C), (e) => e.code === 'SHORTFALL');
  assert.deepEqual(C, before, 'failed settlement must not mutate the dataset');
  let funded = C;
  for (const payer of tr.payers.filter((r) => r.shortfall > 0)) funded = addFunding(funded, payer.id, payer.shortfall);
  assert.equal(treasuryReadiness(funded).ready, true);
  const { dataset: settled, record } = settleWindow(funded);
  assert.equal(settled.window.status, 'settled');
  assert.equal(record.obligationCount, p.counts.included);
  assert.equal(record.netLiquidity, p.netLiquidity);
  assert.equal(record.totals.paid, record.totals.received);
  for (const ob of settled.obligations) {
    if (record.obligationIds.includes(ob.id)) { assert.equal(ob.settled, true); assert.equal(ob.settledWindow, C.window.id); }
    else assert.equal(ob.settled, false);
  }
  // treasury updates are conservative
  const sumBefore = Object.values(funded.treasury).reduce((a, b) => a + b, 0);
  const sumAfter = Object.values(settled.treasury).reduce((a, b) => a + b, 0);
  assert.equal(sumBefore, sumAfter, 'settlement conserves total simulated treasury funds');
  for (const m of record.movements) {
    assert.equal(m.after, m.before - m.paid + m.received);
    assert.ok(m.after >= 0);
  }
  // repeated settlement is rejected
  assert.throws(() => settleWindow(settled), /already settled/);
  // reconciliation
  const rec = reconcile(settled);
  assert.equal(rec.record.id, record.id);
  assert.equal(rec.settledHere.length, record.obligationCount);
  assert.equal(rec.totals.settledHereAmount, record.gross);
  assert.equal(rec.outstanding.length, C.obligations.length - record.obligationCount);
  const outstandingAmount = rec.outstanding.reduce((a, o) => a + o.amount, 0);
  assert.equal(rec.totals.outstandingAmount, outstandingAmount);
  assert.equal(rec.totals.allAmount, rec.totals.settledHereAmount + rec.totals.outstandingAmount);
});

test('scenario A settles without shortfall; treasury totals are conserved; reconciled obligations all settled', () => {
  const p = computePositions(A);
  const { dataset: settled, record } = settleWindow(A);
  assert.equal(record.obligationCount, 39);
  assert.equal(record.gross, p.gross);
  const sumBefore = Object.values(A.treasury).reduce((a, b) => a + b, 0);
  const sumAfter = Object.values(settled.treasury).reduce((a, b) => a + b, 0);
  assert.equal(sumBefore, sumAfter);
  const rec = reconcile(settled);
  assert.equal(rec.settledHere.length, 39);
  assert.equal(rec.outstanding.length, 0);
  assert.equal(rec.totals.settledHereAmount, p.gross);
  // original dataset is untouched (immutability of a simulation run)
  assert.equal(A.window.status, 'open');
  assert.equal(A.obligations.every((o) => o.settled === false), true);
});

test('scenario D: excluded obligations remain outstanding and re-enter eligibility in the next window', () => {
  const p = computePositions(D);
  assert.ok(p.counts.excluded >= 10);
  const reasons = new Set(p.excluded.map((o) => o.reason));
  for (const r of ['pending', 'disputed', 'excluded', 'not_due']) assert.ok(reasons.has(r), 'missing exclusion reason ' + r);
  const { dataset: settled } = settleWindow(D);
  const notSettled = settled.obligations.filter((o) => !o.settled);
  assert.equal(notSettled.length, p.counts.excluded);
  const next = openNextWindow(settled);
  assert.equal(next.window.cutoffDate, addDays(D.window.cutoffDate, 7));
  assert.notEqual(next.window.id, D.window.id);
  const p2 = computePositions(next);
  // previously future-dated, approved, non-excluded obligations are now eligible
  const formerlyNotDue = p.excluded.filter((o) => o.reason === 'not_due');
  assert.ok(formerlyNotDue.length >= 3);
  for (const o of formerlyNotDue) {
    if (settled.obligations.find((x) => x.id === o.id).dueDate <= next.window.cutoffDate) {
      assert.ok(p2.included.some((x) => x.id === o.id), 'future-dated obligation should become eligible: ' + o.id);
    }
  }
  // nothing settled in window 1 is eligible in window 2
  for (const o of p2.included) assert.equal(o.settled, false);
  // pending/disputed/ring-fenced stay excluded
  assert.ok(p2.excluded.some((o) => o.reason === 'pending'));
  assert.ok(p2.excluded.some((o) => o.reason === 'disputed'));
  assert.ok(p2.excluded.some((o) => o.reason === 'excluded'));
});

test('generator is deterministic and datasets are reproducible from their seeds', () => {
  const core = (d) => hash({ organizations: d.organizations, obligations: d.obligations, treasury: d.treasury, window: d.window, generator: d.generator });
  assert.equal(core(generateNetwork({ seed: 271, orgCount: 27, obligationCount: 160, id: 'network-b', name: 'Complex regional network', cutoffDate: '2026-12-31' })), core(B));
  assert.equal(core(generateNetwork({ seed: 1001, orgCount: 100, obligationCount: 1000, id: 'stress', name: 'Stress network', cutoffDate: '2026-12-31' })), core(STRESS));
  const c1 = generateNetwork({ seed: 42, orgCount: 8, obligationCount: 20 });
  const c2 = generateNetwork({ seed: 42, orgCount: 8, obligationCount: 20 });
  assert.equal(hash(c1), hash(c2));
  assert.equal(computePositions(c1).invariants.ok, true);
  // every generated organisation has at least one payable and one receivable
  for (const o of c1.organizations) {
    assert.ok(c1.obligations.some((x) => x.debtor === o.id));
    assert.ok(c1.obligations.some((x) => x.creditor === o.id));
  }
});

test('amount parsing, formatting and integer precision', () => {
  assert.equal(parseAmountToMinor('1,234.56'), 123456);
  assert.equal(parseAmountToMinor('0.01'), 1);
  assert.equal(parseAmountToMinor('200000'), 20_000_000);
  assert.equal(parseAmountToMinor('0.1'), 10);
  assert.equal(parseAmountToMinor('1.234'), null);
  assert.equal(parseAmountToMinor('-5'), null);
  assert.equal(parseAmountToMinor('abc'), null);
  assert.equal(parseAmountToMinor(''), null);
  assert.equal(parseAmountToMinor('999999999999'), null);
  // classic floating point traps remain exact
  assert.equal(parseAmountToMinor('0.1') + parseAmountToMinor('0.2'), parseAmountToMinor('0.3'));
  assert.equal(formatMoney(123456789), '$1,234,567.89');
  assert.equal(formatMoney(-5500000), '−$55,000.00');
  assert.equal(formatMoney(0), '$0.00');
  assert.equal(formatCompact(12_500_000), '$125k');
  assert.equal(formatCompact(123_456_789), '$1.23m');
  assert.equal(formatBps(null), '—');
  assert.equal(reductionBps(0, 0), null);
  assert.equal(formatBps(reductionBps(27000, 2000)), '92.59%');
});

test('zero-obligation / zero-gross case is handled explicitly', () => {
  const ds = clone(A);
  ds.id = 'empty';
  ds.obligations = [];
  const p = computePositions(ds);
  assert.equal(p.gross, 0);
  assert.equal(p.netLiquidity, 0);
  assert.equal(p.reductionBps, null);
  assert.equal(formatBps(p.reductionBps), '—');
  assert.equal(p.invariants.ok, true);
  assert.equal(treasuryReadiness(ds, p).ready, true);
  const { record } = settleWindow(ds);
  assert.equal(record.obligationCount, 0);
  assert.equal(record.netLiquidity, 0);
});

test('obligation editing: validation, duplicate prevention, eligibility changes, settled rows locked', () => {
  const base = clone(A);
  const valid = { id: 'INV-9001', debtor: 'corvus', creditor: 'lumen', amount: 500000, currency: 'USD', issueDate: '2026-12-01', dueDate: '2026-12-20', description: 'Extra lab testing', approval: 'approved' };
  assert.deepEqual(validateObligation(valid, new Set(base.organizations.map((o) => o.id))), []);
  const added = addObligation(base, valid);
  assert.equal(added.obligations.length, 40);
  const p0 = computePositions(base), p1 = computePositions(added);
  assert.equal(p1.rows.find((r) => r.id === 'corvus').payable, p0.rows.find((r) => r.id === 'corvus').payable + 500000);
  assert.equal(p1.rows.find((r) => r.id === 'lumen').receivable, p0.rows.find((r) => r.id === 'lumen').receivable + 500000);
  assert.throws(() => addObligation(added, valid), /already exists/);
  assert.throws(() => addObligation(base, { ...valid, id: 'X', creditor: 'corvus' }), /different companies|Reference id/);
  assert.throws(() => addObligation(base, { ...valid, id: 'INV-9002', amount: 0 }), /Amount/);
  assert.throws(() => addObligation(base, { ...valid, id: 'INV-9003', dueDate: '2026-01-01', issueDate: '2026-02-01' }), /before/);
  // marking disputed / excluded / future removes the obligation from eligibility and totals
  const disputed = updateObligation(added, 'INV-1001', { approval: 'disputed' });
  const pd = computePositions(disputed);
  assert.equal(pd.rows.find((r) => r.id === 'corvus').payable, p1.rows.find((r) => r.id === 'corvus').payable - 9_200_000);
  assert.equal(pd.excluded.find((o) => o.id === 'INV-1001').reason, 'disputed');
  const excluded = updateObligation(added, 'INV-9001', { excluded: true });
  assert.equal(computePositions(excluded).included.some((o) => o.id === 'INV-9001'), false);
  // remove
  const removed = removeObligation(added, 'INV-9001');
  assert.equal(removed.obligations.length, 39);
  assert.deepEqual(computePositions(removed).gross, p0.gross);
  // settled obligations are immutable in the simulation
  const { dataset: settled } = settleWindow(base);
  assert.throws(() => updateObligation(settled, 'INV-1001', { amount: 1 }), /Settled/);
  assert.throws(() => removeObligation(settled, 'INV-1001'), /Settled/);
});

test('reset restores the original deterministic state and multiple windows progress predictably', () => {
  const fresh = clone(D);
  let state = settleWindow(D).dataset;
  state = openNextWindow(state);
  assert.equal(state.window.status, 'open');
  assert.ok(state.settlements.length === 1);
  // second window can be calculated and settled once funded; first-window settled obligations stay settled
  const p2 = computePositions(state);
  assert.ok(p2.gross > 0);
  assert.ok(p2.included.every((o) => o.settledWindow !== D.window.id));
  const tr = treasuryReadiness(state, p2);
  let funded = state;
  for (const r of tr.payers.filter((x) => x.shortfall > 0)) funded = addFunding(funded, r.id, r.shortfall);
  const second = settleWindow(funded);
  assert.equal(second.dataset.settlements.length, 2);
  assert.equal(second.dataset.window.id, addDays(D.window.cutoffDate, 7).replace(/^/, 'W-'));
  assert.equal(hash(D), hash(clone(D)), 'source dataset unchanged');
  assert.equal(hash(fresh), hash(D));
});

test('disconnected components, repeated obligations and zero-net participants', () => {
  const ds = {
    id: 'parts', name: 'Parts', currency: 'USD', window: { id: 'W-1', cutoffDate: '2026-12-31', settlementDate: '2027-01-02', status: 'open' },
    organizations: ['a', 'b', 'c', 'd', 'e', 'f'].map((id) => ({ id, name: id.toUpperCase(), sector: 'Test' })),
    treasury: { a: 1000000, b: 0, c: 0, d: 1000000, e: 0, f: 500000 },
    settlements: [],
    obligations: [
      { id: 'T1', debtor: 'a', creditor: 'b', amount: 10000, currency: 'USD', issueDate: '2026-12-01', dueDate: '2026-12-10', description: 'one', approval: 'approved' },
      { id: 'T2', debtor: 'b', creditor: 'c', amount: 10000, currency: 'USD', issueDate: '2026-12-01', dueDate: '2026-12-10', description: 'two', approval: 'approved' },
      { id: 'T3', debtor: 'c', creditor: 'a', amount: 10000, currency: 'USD', issueDate: '2026-12-01', dueDate: '2026-12-10', description: 'three', approval: 'approved' },
      { id: 'T4', debtor: 'a', creditor: 'b', amount: 2500, currency: 'USD', issueDate: '2026-12-02', dueDate: '2026-12-11', description: 'repeat pair', approval: 'approved' },
      { id: 'T5', debtor: 'd', creditor: 'e', amount: 7000, currency: 'USD', issueDate: '2026-12-02', dueDate: '2026-12-11', description: 'disconnected component', approval: 'approved' },
      { id: 'T6', debtor: 'f', creditor: 'f', amount: 100, currency: 'USD', issueDate: '2026-12-02', dueDate: '2026-12-11', description: 'invalid self', approval: 'approved' },
    ],
  };
  assert.throws(() => computePositions(ds), /Self obligation|invariants/);
  ds.obligations.pop();
  const p = computePositions(ds);
  const row = (id) => p.rows.find((r) => r.id === id);
  assert.equal(row('b').net, 2500); // receives the repeated obligation
  assert.equal(row('c').net, 0); // fully offset
  assert.equal(row('d').netPayable, 7000);
  assert.equal(row('e').net, 7000);
  assert.equal(p.invariants.ok, true);
  assert.equal(p.gross, 10000 * 3 + 2500 + 7000);
});

test('duplicate obligation ids are rejected by the model', () => {
  const ds = clone(A);
  ds.obligations.push({ ...ds.obligations[0] });
  assert.throws(() => computePositions(ds), /Duplicate obligation id/);
});
