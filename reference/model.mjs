// Synthetic fixtures only. No production imports.
export const max = (1n << 64n) - 1n;
export function clear(funds, edges) {
  const delta = funds.map(() => 0n);
  const valid = (x) => typeof x === 'bigint' && x >= 0n && x <= max;
  const sum = (a) => a.reduce((x, y) => x + y, 0n);
  if (!funds.every(valid) || sum(funds) > max) throw RangeError('vault');
  const ids = new Set();
  let gross = 0n;
  for (const [id, d, c, x] of edges) {
    if (
      !id ||
      ids.has(id) ||
      d === c ||
      ![d, c].every((i) => Number.isInteger(i) && i >= 0 && i < funds.length) ||
      !valid(x) ||
      !x
    )
      throw RangeError('edge');
    ids.add(id);
    gross += x;
    if (gross > max) throw RangeError('gross');
    delta[d] -= x;
    delta[c] += x;
  }
  const next = funds.map((x, i) => x + delta[i]);
  const ok = next.every(valid);
  return { delta, ok, balances: ok ? next : [...funds] };
}
