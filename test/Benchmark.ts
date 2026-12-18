import assert from 'node:assert/strict';
import { it } from 'node:test';
import { network } from 'hardhat';
it('compares encrypted reduction depth and permit validity', async () => {
  const { fhevm, viem } = await network.create();
  const [alice] = await viem.getWalletClients();
  const bench = await viem.deployContract('SumBench');
  const c = await viem.getPublicClient();
  for (const tree of [false, true]) {
    const hash = await bench.write.measure([tree]);
    const { globalHCU, maxHCUDepth } = await fhevm.computeTransactionHCU(hash);
    const r = await c.getTransactionReceipt({ hash });
    console.log({ tree, globalHCU, maxHCUDepth, gas: String(r.gasUsed) });
    const args = {
      contractAddress: bench.address,
      userAddress: alice.account.address,
      euint64: await bench.read.total(),
    };
    const now = Number((await c.getBlock()).timestamp);
    const decrypt = (startTimestamp: number) =>
      fhevm.helpers.decryptUint64({ ...args, options: { validity: { startTimestamp, durationDays: 1 } } });
    assert.equal(await decrypt(now - 60), 36n);
    await assert.rejects(decrypt(now + 60), (e: Error) => {
      console.log(e.message.slice(0, 175));
      return /revert|timestamp|validity|future/i.test(e.message);
    });
  }
});
