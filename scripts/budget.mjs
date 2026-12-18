import fs from 'node:fs';
import { createPublicClient, http, formatEther } from 'viem';
import assert from 'node:assert/strict';
const load = (p) => JSON.parse(fs.readFileSync(p));
const { list } = load('evidence/round-05-multi-participant.json');
const results = await Promise.all(
  load('preflight.json').rows.map(async ({ url }) => {
    const c = createPublicClient({ transport: http(url) });
    return Promise.all(list.map(async (address) => formatEther(await c.getBalance({ address }))));
  }),
);
assert.deepEqual(...results);
const records = load('evidence/receipts.json');
for (const file of fs.readdirSync('evidence').filter((x) => x.startsWith('0x'))) {
  const r = load('evidence/' + file)[0].receipt;
  if (r.from.toLowerCase() === list[0].toLowerCase()) records[r.transactionHash] ??= r;
}
let cost = 0n,
  gas = 0;
for (const r of Object.values(records)) {
  cost += BigInt(r.gasUsed) * BigInt(r.effectiveGasPrice);
  gas += Number(r.gasUsed);
}
const out = {
  addresses: list,
  balances: results[0],
  cost: formatEther(cost),
  gas,
  transactions: Object.keys(records).length,
};
console.log(out);
fs.writeFileSync('evidence/budget.json', JSON.stringify(out, null, 2));
