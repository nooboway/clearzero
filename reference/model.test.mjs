import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clear, max } from './model.mjs';
const cycle = (a, b, c) => [
  ['ab', 0, 1, a],
  ['bc', 1, 2, b],
  ['ca', 2, 0, c],
];
test('A-D', () => {
  const r = cycle(100n, 90n, 80n);
  assert.deepEqual(clear([0n, 0n, 0n], cycle(100n, 100n, 100n)).balances, [0n, 0n, 0n]);
  assert.deepEqual(clear([20n, 0n, 0n], r).delta, [-20n, 10n, 10n]);
  assert.deepEqual(clear([12n, 0n, 0n], r), { ok: false, delta: [-20n, 10n, 10n], balances: [12n, 0n, 0n] });
  assert.deepEqual(clear([12n + 8n, 0n, 0n], r).balances, [0n, 10n, 10n]);
});
test('bounds and duplicates', () => {
  const edge = ['x', 0, 1, max];
  assert.deepEqual(clear([max, 0n], [edge]).balances, [0n, max]);
  assert.throws(() => clear([max, 1n], []));
  assert.throws(() => clear([max, 0n], [edge, ['y', 1, 0, 1n]]));
  assert.throws(() =>
    clear(
      [1n, 1n],
      [
        ['a', 0, 1, 1n],
        ['a', 0, 1, 1n],
      ],
    ),
  );
});
test('1000 seeded graphs', () => {
  let seed = 97;
  const rand = (n) => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) % n;
  for (let t = 0; t < 1000; t++) {
    const n = [3, 5, 10][t % 3];
    const funds = Array.from({ length: n }, () => BigInt(rand(500)));
    const edges = Array.from({ length: 1 + rand(n * (n - 1)) }, (_, i) => {
      const d = rand(n);
      return [String(i), d, (d + 1 + rand(n - 1)) % n, BigInt(rand(100) + 1)];
    });
    const result = clear(funds, edges);
    const sum = (a) => a.reduce((x, y) => x + y, 0n);
    assert.equal(sum(result.delta), 0n);
    assert.equal(sum(result.balances), sum(funds));
    assert.equal(
      result.ok,
      result.delta.every((v, i) => v >= -funds[i]),
    );
    if (!result.ok) assert.deepEqual(result.balances, funds);
  }
});
