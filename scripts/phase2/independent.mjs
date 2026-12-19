import { createPublicClient, http, parseEventLogs } from 'viem';
import { bscTestnet } from 'viem/chains';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const load = (p) => JSON.parse(fs.readFileSync(p));
const replaced='0x08b56a9a2307d353b0a5d8ad42a0a75dd6bcb7fa48079f2df09dd3738baaba2d';
const clients = load('preflight.json').rows.map(({ url }) =>
  createPublicClient({ chain: bscTestnet, transport: http(url, { retryCount: 3 }) }),
);
const { address } = load('evidence/phase2/vault.json');
const { abi } = load('artifacts/contracts/GuardedClearing.sol/GuardedClearing.json');
const file = 'evidence/phase2/receipts.json';
const out = !process.argv.includes('refresh') && fs.existsSync(file) ? load(file) : {};
const save = (file, data) =>
  fs.writeFileSync(
    file,
    JSON.stringify(data, (_, x) => (typeof x === 'bigint' ? String(x) : x), 2),
  );
for (const c of clients) assert.equal(await c.getChainId(), 97);
for (let i = 0; i < (process.argv.includes('watch') ? 90 : 1); i++) {
  const events = fs
    .readFileSync('evidence/phase2/events.ndjson', 'utf8')
    .trim()
    .split('\n')
    .map((x) => JSON.parse(x)).filter(x=>x.hash!==replaced);
  for (const { hash, label, scenario } of events) {
    if (out[hash]) continue;
    try {
      const results = await Promise.all(
        clients.map(async (c) => {
          const r = await c.getTransactionReceipt({ hash }).catch(e=>{if(e.name==='TransactionReceiptNotFoundError' && c===clients[1])return null;throw e});if(!r)return null;
          const { blockNumber, blockHash, gasUsed, effectiveGasPrice, from, to, status } = r;
          const logs = parseEventLogs({ abi, logs: r.logs, eventName: 'Status' }).map((x) => x.args);
          return { blockNumber, blockHash, gasUsed, effectiveGasPrice, from, to, status, logs };
        }),
      );
      if(results[1]) assert.deepEqual(results[0], results[1]);
      assert.equal(results[0].status, 'success');
      const r = results[0];
      if (label !== 'gas' && label !== 'setOperator' && label !== 'deploy') assert.equal(r.to.toLowerCase(), address);
      out[hash] = { label, scenario, ...r, providers: results[1]?2:1 };
      save(file, out);
    } catch (e) {
      console.log(hash, e.shortMessage ?? e.message.slice(0, 150));
    }
  }
  console.log('checked', Object.keys(out).length, events.length);
  if (fs.existsSync('evidence/phase2/round-05-multi-participant.json') && events.length === Object.keys(out).length) break;
  if (process.argv.includes('watch')) await new Promise((r) => setTimeout(r, 6000));
}
assert.equal(Object.keys(out).length, fs.readFileSync('evidence/phase2/events.ndjson', 'utf8').trim().split('\n').length - Number(fs.readFileSync('evidence/phase2/events.ndjson','utf8').includes(replaced)));
const states = {};
for (const file of fs.readdirSync('evidence/phase2').filter((x) => x.startsWith('round-'))) {
  const { id, list, block, ok, hash, balances } = load('evidence/phase2/' + file);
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
          assert.deepEqual(position.slice(0, 6), load('evidence/phase2/' + file).positions[i].slice(0, 6));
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
  save('evidence/phase2/states.json', states);
}




