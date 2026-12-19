// Antigravity b11a7ad. Historical oracle defect reproduction only.
// Independent stress test of the project's BigInt reference oracle using a
// different PRNG and seed space from reference/model.test.mjs. Does not modify
// the implementation. Run from the assessment/tests directory.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {clear, max} from './model.mjs';

// xorshift32, distinct from the LCG used by the project's own test.
function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5; s >>>= 0;
    return s;
  };
}

test('independent 2000-graph oracle stress: conservation, bounds and failure rollback', () => {
  const rng = makeRng(0x51f15e);
  let settled = 0;
  let rejected = 0;
  for (let t = 0; t < 2000; t++) {
    const n = 2 + (rng() % 9); // 2..10
    const funds = Array.from({length: n}, () => BigInt(rng() % 10_000));
    const edgeCount = 1 + (rng() % 20); // contract cap: 20 edges
    const edges = [];
    for (let i = 0; i < edgeCount; i++) {
      const d = rng() % n;
      const c = (d + 1 + (rng() % (n - 1))) % n;
      const amount = BigInt(1 + (rng() % 500)); // small enough to exercise both settlement and shortfall
      edges.push([`e${i}`, d, c, amount]);
    }
    const before = funds.slice();
    const result = clear(funds, edges);
    const sum = (a) => a.reduce((x, y) => x + y, 0n);
    assert.equal(sum(result.delta), 0n);
    assert.equal(sum(result.balances), sum(before));
    assert.deepEqual(funds, before, 'oracle must not mutate caller funds');
    const grossBound = BigInt(edgeCount) * 0xffffffffn;
    for (const v of result.delta) assert.ok(v >= -grossBound && v <= grossBound);
    if (result.ok) {
      settled++;
      // Independent recomputation: balances = funds + incoming - outgoing.
      const expect = before.slice();
      for (const [, d, c, x] of edges) { expect[d] -= x; expect[c] += x; }
      assert.deepEqual(result.balances, expect);
      assert.ok(result.balances.every((x) => x >= 0n && x <= max));
      // At full funding, every pay/receive pair netted equals the multiset of deltas.
      const deltas = result.balances.map((x, i) => x - before[i]);
      assert.deepEqual(deltas, result.delta);
    } else {
      rejected++;
      assert.deepEqual(result.balances, before);
    }
  }
  assert.ok(settled > 200 && rejected > 200, `expected a mix, got ${settled} settled / ${rejected} failed`);
});

test('HISTORICAL DEFECT: zero-value obligation is rejected by oracle while contract documentation permits it', () => {
  assert.throws(() => clear([10n, 0n], [['zero', 0, 1, 0n]]), /edge/);
  // Guard/documentation boundary: the contract accepts encrypted zero because it
  // never sees plaintext; the oracle's `!x` check rejects the same input.
  assert.equal(clear([10n, 0n], [['one', 0, 1, 1n]]).ok, true);
  // overflow guard: two uint64-max edges are rejected at the oracle boundary.
  assert.throws(() => clear([max, 0n], [['a', 0, 1, max], ['b', 1, 0, 1n]]), /gross/);
});
