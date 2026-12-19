import { wallets, amounts } from './parties.mjs';
import { z } from './vault.mjs';
import { decrypt } from '../sdk.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const expected = [
  [90, 0, 0],
  [70, 10, 10],
  [58, 10, 10],
  [50, 20, 20],
  [30, 25, 25, 5, 5],
];
const rounds = fs
  .readdirSync('evidence/phase2')
  .filter((x) => x.startsWith('round-'))
  .sort()
  .map((x) => JSON.parse(fs.readFileSync('evidence/phase2/' + x)));
for (const [i, w] of wallets.entries()) {
  const handles = new Map();
  function add(h, v) {
    if (handles.has(h)) assert.equal(handles.get(h), v);
    handles.set(h, v);
  }
  for (const [j, r] of rounds.entries()) {
    if (i >= r.list.length) continue;
    assert.equal(r.list[i], w.account.address);
    const row = amounts[[0, 1, 2, 2, 3][j]],
      out = row[i],
      inc = row[(i + row.length - 1) % row.length];
    add(r.balances[i], expected[j][i]);
    const p = r.positions[i];
    add(p[2], inc);
    add(p[3], out);
    add(p[4], Math.max(0, out - inc));
    add(p[5], Math.max(0, inc - out));
    if (i === 0 && j === 2) add(p[6], 12);
  }
  const file = 'evidence/phase2/reconcile-' + i + '.json';
  const records = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {};
  const todo = [...handles.keys()].filter((h) => !records[h]);
  while (todo.length) {
    const chunk = todo.splice(0, 8);
    const start = Date.now();
    const values = await decrypt(w.account, z, chunk);
    for (const [k, h] of chunk.entries())
      records[h] = { actual: values[k], expected: String(handles.get(h) * 1000000), batchMs: Date.now() - start };
    fs.writeFileSync(file, JSON.stringify(records, null, 2));
  }
  for (const [h, v] of handles) assert.equal(records[h].actual, String(v * 1000000));
  console.log(i, handles.size, 'matched');
}


