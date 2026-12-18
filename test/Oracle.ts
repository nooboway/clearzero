import assert from 'node:assert/strict';
import { it } from 'node:test';
import { network } from 'hardhat';
import { toHex } from 'viem';
import { clear } from '../reference/model.mjs';
it('compares encrypted local positions with 12 seeded oracle graphs', async () => {
  const { viem, fhevm } = await network.create();
  const token = await viem.deployContract('FixtureToken');
  const z = await viem.deployContract('ClearZero', [token.address]);
  const wallets = await viem.getWalletClients();
  let seed = 97;
  const rand = (n: number) => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) % n;
  for (let k = 0; k < 12; k++) {
    const n = k % 2 ? 3 : 5,
      id = toHex(200 + k, { size: 32 });
    const list = wallets.slice(0, n).map((x) => x.account.address);
    await z.write.open([id, list]);
    const edges = Array.from({ length: n + rand(6) }, (_, i) => {
      const d = i % n;
      return [String(i), d, (d + 1 + rand(n - 1)) % n, BigInt(1 + rand(10000))] as const;
    });
    const oracle = clear(
      list.map(() => 0n),
      edges,
    );
    for (const [index, d, c, value] of edges) {
      const encrypted = await fhevm.helpers.encryptUint32({ userAddress: list[d], contractAddress: z.address, value });
      await z.write.propose([id, list[c], encrypted.externalEuint32, encrypted.inputProof], { account: list[d] });
      await z.write.approve([id, BigInt(index)], { account: list[c] });
    }
    await z.write.freeze([id]);
    await z.write.aggregate([id, BigInt(edges.length)]);
    for (const [i, userAddress] of list.entries()) {
      await z.write.net([id, userAddress]);
      const pos = await z.read.positions([id, userAddress]);
      const dec = (euint64: typeof id) =>
        fhevm.helpers.decryptUint64({ contractAddress: z.address, userAddress, euint64 });
      assert.equal((await dec(pos[5])) - (await dec(pos[4])), oracle.delta[i]);
    }
  }
});
