import { writeFileSync, existsSync } from 'node:fs';
import { network } from 'hardhat';
import assert from 'node:assert/strict';
import { createPublicClient, http } from 'viem';
import { bscTestnet } from 'viem/chains';
const { viem, fhevm } = await network.create();
const c = await viem.getPublicClient();
assert.equal(await c.getChainId(), 97);
const acl = '0x9Adac873Ae2f737AF011f0778305Cff0B220ac36';
assert.ok(await c.getCode({ address: acl }));
assert.ok(fhevm.network.publicChains.some((x) => x.group === 'testnet' && JSON.stringify(x.host).includes(acl)));
const [wallet] = await viem.getWalletClients();
const userAddress = wallet.account.address;
assert.ok((await c.getBalance({ address: userAddress })) > 0n, 'Fund test signer first');
const other = createPublicClient({
  chain: bscTestnet,
  transport: http('https://data-seed-prebsc-1-s1.bnbchain.org:8545'),
});
assert.equal(await other.getChainId(), 97);
async function verify(hash: `0x${string}`) {
  console.log(hash);
  const a = await c.waitForTransactionReceipt({ hash, confirmations: 3 });
  const b = await other.waitForTransactionReceipt({ hash, timeout: 120000 });
  assert.equal(a.status, 'success');
  assert.equal(b.status, a.status);
  assert.equal(b.blockHash, a.blockHash);
  assert.equal(b.gasUsed, a.gasUsed);
  console.log(String(a.blockNumber), String(a.gasUsed));
  return a;
}
assert.ok(!existsSync('evidence/counter.json'), 'Counter already recorded');
console.time('deploy');
const { deploymentTransaction } = await viem.sendDeploymentTransaction('FHECounter');
const { contractAddress } = await verify(deploymentTransaction.hash);
assert.ok(contractAddress);
console.timeEnd('deploy');
console.log(contractAddress);

writeFileSync(
  'evidence/counter.json',
  JSON.stringify({ contractAddress, userAddress, hash: deploymentTransaction.hash }),
);
