import assert from 'node:assert/strict';
import { it } from 'node:test';
import { network } from 'hardhat';
import { toHex } from 'viem';
it('vault, approvals, isolated rounds, signed recovery and discharge', async () => {
  const { viem, fhevm } = await network.create();
  const token = await viem.deployContract('FixtureToken');
  const z = await viem.deployContract('ClearZero', [token.address]);
  const h = fhevm.helpers;
  const accounts = (await viem.getWalletClients()).slice(0, 5).map((w) => w.account.address);
  const [a, b, c] = accounts;
  const input = async (value: number) => {
    const v = await h.encryptUint64({ value, userAddress: a, contractAddress: z.address });
    return [v.externalEuint64, v.inputProof] as const;
  };
  const balance = async (userAddress: typeof a) =>
    h.decryptUint64({ userAddress, contractAddress: z.address, euint64: await z.read.free([userAddress]) });
  await z.write.deposit(await input(101));
  assert.equal(await balance(a), 0n);
  await z.write.deposit(await input(30));
  assert.equal(await balance(a), 30n);
  await assert.rejects(async () =>
    h.decryptUint64({ userAddress: b, contractAddress: z.address, euint64: await z.read.free([a]) }),
  );
  const make = async (k: number, amounts: number[]) => {
    const id = toHex(k, { size: 32 }),
      list = accounts.slice(0, amounts.length);
    await z.write.open([id, list]);
    for (const [i, value] of amounts.entries()) {
      const account = list[i],
        to = list[(i + 1) % list.length];
      const v = await h.encryptUint32({ value, userAddress: account, contractAddress: z.address });
      await z.write.propose([id, to, v.externalEuint32, v.inputProof], { account });
      await assert.rejects(z.write.freeze([id]));
      await assert.rejects(z.write.approve([id, BigInt(i)], { account }));
      await z.write.approve([id, BigInt(i)], { account: to });
    }
    await z.write.freeze([id]);
    await assert.rejects(z.write.freeze([id]));
    await z.write.aggregate([id, BigInt(list.length)]);
    for (const u of list) await z.write.net([id, u]);
    return id;
  };
  const finish = async (id: typeof a, ok: boolean) => {
    await z.write.check([id]);
    const r = await z.read.rounds([id]);
    const v = await h.decryptPublicBoolWithSignatures({ ebool: r[8] });
    assert.equal(v.clearValue, ok);
    await assert.rejects(z.write.finish([id, !ok, v.checkSignaturesArgs.decryptionProof]));
    await z.write.finish([id, ok, v.checkSignaturesArgs.decryptionProof]);
    assert.equal(await z.read.discharged([id, 0n]), ok);
    await assert.rejects(z.write.finish([id, ok, v.checkSignaturesArgs.decryptionProof]));
  };
  const id = await make(1, [100, 90, 80]);
  await z.write.reserve([id, ...(await input(12))]);
  const other = await make(2, [100, 100, 100, 100, 100]);
  await z.write.reserve([other, ...(await input(30))]);
  assert.equal(await balance(a), 0n);
  await finish(id, false);
  await finish(other, true);
  assert.equal(await balance(a), 18n);
  await z.write.reserve([id, ...(await input(8))]);
  await finish(id, true);
  for (const u of [a, b, c]) assert.equal(await balance(u), 10n);
  await z.write.withdraw(await input(11));
  assert.equal(await balance(a), 10n);
  await z.write.withdraw(await input(10));
  assert.equal(await balance(a), 0n);
});
it('20-edge dense graph, uint32 upper bound, edge cap and cancellation', async () => {
  const { viem, fhevm } = await network.create();
  const token = await viem.deployContract('FixtureToken');
  const z = await viem.deployContract('ClearZero', [token.address]);
  const list = (await viem.getWalletClients()).slice(0, 5).map((w) => w.account.address);
  const id = toHex(51, { size: 32 });
  await z.write.open([id, list]);
  let index = 0n;
  for (const account of list)
    for (const to of list)
      if (account !== to) {
        const v = await fhevm.helpers.encryptUint32({
          value: 4294967295,
          userAddress: account,
          contractAddress: z.address,
        });
        const args = [id, to, v.externalEuint32, v.inputProof] as const;
        await z.write.propose(args, { account });
        await z.write.approve([id, index++], { account: to });
        if (index === 20n) await assert.rejects(z.write.propose(args, { account }));
      }
  await z.write.freeze([id]);
  for (let i = 0; i < 4; i++) await z.write.aggregate([id, 5n]);
  for (const u of list) await z.write.net([id, u]);
  const p = await z.read.positions([id, list[0]]);
  for (const [i, value] of [
    [2, 17179869180n],
    [4, 0n],
  ] as const)
    assert.equal(
      await fhevm.helpers.decryptUint64({ euint64: p[i], userAddress: list[0], contractAddress: z.address }),
      value,
    );
  const test = await viem.getTestClient();
  await test.increaseTime({ seconds: 86401 });
  await test.mine({ blocks: 1 });
  await z.write.cancel([id]);
  assert.equal(await z.read.discharged([id, 0n]), false);
  await assert.rejects(z.write.check([id]));
});
