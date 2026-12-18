export const max: bigint;
export function clear(
  funds: readonly bigint[],
  edges: readonly (readonly [string, number, number, bigint])[],
): { delta: bigint[]; ok: boolean; balances: bigint[] };
