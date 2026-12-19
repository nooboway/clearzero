throw Error('Deprecated Phase I operation. Use GuardedClearing.')
import { c, account, a, z, t, tx, read, token } from './vault.mjs';
import { f, decrypt } from './sdk.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const file = '.local/amounts.json';
if (!fs.existsSync(file)) {
  const input = await f.encryptValues({
    contractAddress: z,
    userAddress: a,
    values: [100, 10, 20, 12, 8, 5].map((n) => ({ type: 'euint64', value: n * 1000000 })),
  });
  fs.writeFileSync(file, JSON.stringify(input));
}
const { encryptedValues: v, inputProof: p } = JSON.parse(fs.readFileSync(file));
const done = (name) => fs.readFileSync('evidence/events.ndjson', 'utf8').includes('"label":"' + name + '"');
if (!done('deposit')) await tx('deposit', [v[0], p]);
const depositHandles = await Promise.all(['moved', 'free'].map((n) => read(n, [a])));
if (!fs.existsSync('.local/deposit.json')) fs.writeFileSync('.local/deposit.json', JSON.stringify(depositHandles));
if (!done('withdraw')) await tx('withdraw', [v[1], p]);
const handles = [
  ...JSON.parse(fs.readFileSync('.local/deposit.json')),
  await read('moved', [a]),
  await read('free', [a]),
];
const values = await decrypt(account, z, handles);
console.log(values);
assert.deepEqual(values, ['100000000', '100000000', '10000000', '90000000']);
const [wallet] = await decrypt(account, t, [
  await c.readContract({ address: t, abi: token, functionName: 'confidentialBalanceOf', args: [a] }),
]);
console.log('wallet', wallet);
assert.equal(wallet, '10000000');
fs.writeFileSync('evidence/custody.json', JSON.stringify({ handles, values, wallet }));
