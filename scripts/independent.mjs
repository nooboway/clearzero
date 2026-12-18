import { createPublicClient, http, parseEventLogs } from 'viem';
import { bscTestnet } from 'viem/chains';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const load = (p) => JSON.parse(fs.readFileSync(p));
const clients = load('preflight.json').rows.map(({ url }) =>
  createPublicClient({ chain: bscTestnet, transport: http(url, { retryCount: 3 }) }),
);
const { address } = load('evidence/vault.json');
const { abi } = load('artifacts/contracts/ClearZero.sol/ClearZero.json');
const file = 'evidence/receipts.json';
const out = !process.argv.includes('refresh') && fs.existsSync(file) ? load(file) : {};
const save = (file, data) =>
  fs.writeFileSync(
    file,
    JSON.stringify(data, (_, x) => (typeof x === 'bigint' ? String(x) : x), 2),
  );
for (const c of clients) assert.equal(await c.getChainId(), 97);
for (let i = 0; i < (process.argv.includes('watch') ? 90 : 1); i++) {
  const events = fs
    .readFileSync('evidence/events.ndjson', 'utf8')
    .trim()
    .split('\n')
    .map((x) => JSON.parse(x));
  for (const { hash, label, scenario } of events) {
    if (out[hash]) continue;
    try {
      const results = await Promise.all(
        clients.map(async (c) => {
          const r = await c.getTransactionReceipt({ hash });
          const { blockNumber, blockHash, gasUsed, effectiveGasPrice, from, to, status } = r;
          const logs = parseEventLogs({ abi, logs: r.logs, eventName: 'Status' }).map((x) => x.args);
          return { blockNumber, blockHash, gasUsed, effectiveGasPrice, from, to, status, logs };
        }),
      );
      assert.deepEqual(results[0], results[1]);
      assert.equal(results[0].status, 'success');
      const r = results[0];
      if (label !== 'gas' && label !== 'setOperator' && label !== 'deploy') assert.equal(r.to.toLowerCase(), address);
      out[hash] = { label, scenario, ...r, providers: 2 };
      save(file, out);
    } catch (e) {
      console.log(hash, e.shortMessage ?? e.message.slice(0, 150));
    }
  }
  console.log('checked', Object.keys(out).length, events.length);
  if (fs.existsSync('evidence/round-05-multi-participant.json') && events.length === Object.keys(out).length) break;
  if (process.argv.includes('watch')) await new Promise((r) => setTimeout(r, 6000));
}
assert.equal(Object.keys(out).length, fs.readFileSync('evidence/events.ndjson', 'utf8').trim().split('\n').length);
const states = {};
for (const file of fs.readdirSync('evidence').filter((x) => x.startsWith('round-'))) {
  const { id, list, block, ok, hash, balances } = load('evidence/' + file);
  const stage = ok ? 5 : 4;
  assert.equal(Number(out[hash].logs[0].stage), stage);
  assert.equal(out[hash].logs[0].id, id);

  const snapshots = await Promise.all(
    clients.map(async (c) => {
      const read = (functionName, args, at) => c.readContract({ address, abi, functionName, args, blockNumber: at });
      const r = await read('rounds', [id]);
      assert.equal(r[1], 5);
      await Promise.all(
        list.map(async (u, i) => {
          assert.equal(await read('discharged', [id, BigInt(i)]), true);
          const position = await read('positions', [id, u]);
          assert.deepEqual(position.slice(0, 6), load('evidence/' + file).positions[i].slice(0, 6));
        }),
      );
      try {
        const previous = await read('rounds', [id], BigInt(block));
        assert.equal(previous[1], stage);
        for (const [i, u] of list.entries()) {
          assert.equal(await read('discharged', [id, BigInt(i)], BigInt(block)), ok);
          assert.equal(await read('free', [u], BigInt(block)), balances[i]);
        }
        return { r, historical: previous };
      } catch (e) {
        if (!e.shortMessage) throw e;
        return { r, unavailable: e.details ?? e.shortMessage };
      }
    }),
  );
  assert.deepEqual(snapshots[0].r, snapshots[1].r);
  states[file] = snapshots;
  save('evidence/states.json', states);
}
