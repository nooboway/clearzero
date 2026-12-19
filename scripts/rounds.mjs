throw Error('Deprecated Phase I operation. Use GuardedClearing.')
import { wallets, addresses, amounts } from './parties.mjs';
import { a, z, w, c, wait, tx, read } from './vault.mjs';
import { f } from './sdk.mjs';
import { keccak256, toHex } from 'viem';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const load = (file) => JSON.parse(fs.readFileSync(file));
const { encryptedValues: v, inputProof: p } = load('.local/amounts.json');
assert.ok(fs.existsSync('evidence/custody.json'));
for (const to of addresses.slice(1)) {
  if ((await c.getBalance({ address: to })) === 0n)
    await wait('gas', await w.sendTransaction({ to, value: 1000000000000000n }));
}
for (const [k, row] of amounts.entries()) {
  const id = keccak256(toHex('ClearZero-v1-' + k));
  const list = addresses.slice(0, row.length);
  const state = () => read('rounds', [id]);
  const status = async () => (await state())[1];
  let scenario = ['01-circular', '02-residual', '03-insufficient-funding', '05-multi-participant'][k];
  process.env.SCENARIO = scenario;
  if ((await status()) === 5) continue;
  if ((await status()) === 0) await tx('open', [id, list]);
  if ((await status()) === 1) {
    for (let i = Number((await state())[3]); i < list.length; i++) {
      const { encryptedValues, inputProof } = load('.local/' + list[i] + '.json');
      await tx('propose', [id, list[(i + 1) % list.length], encryptedValues[k], inputProof], wallets[i]);
    }
    await Promise.all(
      list.map(async (_, i) => {
        if (!(await read('obligations', [id, BigInt(i)]))[3])
          await tx('approve', [id, BigInt(i)], wallets[(i + 1) % list.length]);
      }),
    );
    await tx('freeze', [id]);
  }
  if ((await status()) === 2) {
    if (!(await state())[5]) await tx('aggregate', [id, BigInt(list.length)]);
    for (const u of list) if (!(await read('positions', [id, u]))[1]) await tx('net', [id, u]);
    if (k && !(await state())[7]) await tx('reserve', [id, v[k === 2 ? 3 : 2], p]);
    await tx('check', [id]);
  }
  async function finish(expected) {
    const r = await state();
    assert.equal(r[1], 3);
    const start = Date.now();
    const result = await f.decryptPublicValuesWithSignatures({ encryptedValues: [r[8]] });
    const ms = Date.now() - start;
    const ok = BigInt(result.checkSignaturesArgs.abiEncodedCleartexts) === 1n;
    console.log(scenario, 'feasible', ok, ms);
    assert.equal(ok, expected);
    const receipt = await tx('finish', [id, ok, result.checkSignaturesArgs.decryptionProof]);
    assert.equal(await status(), ok ? 5 : 4);
    const balances = await Promise.all(list.map((u) => read('free', [u])));
    const positions = await Promise.all(list.map((u) => read('positions', [id, u])));
    fs.writeFileSync(
      'evidence/round-' + scenario + '.json',
      JSON.stringify(
        {
          scenario,
          id,
          list,
          balances,
          positions,
          expected,
          ok,
          ms,
          handle: r[8],
          block: String(receipt.blockNumber),
          hash: receipt.transactionHash,
        },
        null,
        2,
      ),
    );
  }
  if (k === 2) {
    if ((await status()) === 3 && (await state())[7] === 1) await finish(false);
    scenario = '04-funding-recovery';
    process.env.SCENARIO = scenario;
    if ((await status()) === 4) {
      if ((await state())[7] === 1) await tx('reserve', [id, v[4], p]);
      await tx('check', [id]);
    }
  }
  await finish(true);
}
