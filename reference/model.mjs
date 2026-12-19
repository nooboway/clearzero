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
      ids.has(JSON.stringify([d,c,id])) ||
      d === c ||
      ![d, c].every((i) => Number.isInteger(i) && i >= 0 && i < funds.length) ||
      !valid(x) ||
      typeof id !== "string"
    )
      throw RangeError('edge');
    ids.add(JSON.stringify([d,c,id]));
    gross += x;
    if (gross > max) throw RangeError('gross');
    delta[d] -= x;
    delta[c] += x;
  }
  const next = funds.map((x, i) => x + delta[i]);
  const ok = next.every(valid);
  return { delta, ok, balances: ok ? next : [...funds] };
}

// Deployed round domain. Totals include reserved balances.
export function guarded(totals, edges, held) {
  if (totals.length<2 || totals.length>5 || edges.length<1 || edges.length>20 ||
      edges.some(([, , ,v])=>v>0xffffffffn) || held.length!==totals.length ||
      held.some((x,i)=>typeof x!=='bigint'||x<0n||x>totals[i])) throw RangeError('guarded bounds')
  const {delta}=clear(totals,edges)
  const ok=delta.every((v,i)=>v+held[i]>=0n)
  const gross=edges.reduce((s,e)=>s+e[3],0n)
  const net=delta.reduce((s,v)=>v>0n?s+v:s,0n)
  return {ok,gross,net,delta,balances:totals.map((v,i)=>ok?v+delta[i]:v)}
}
