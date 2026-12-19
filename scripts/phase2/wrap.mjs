import { createWalletClient, createPublicClient, http, parseAbi } from 'viem';
import { bscTestnet } from 'viem/chains';
import { privateKeyToAccount } from 'viem/accounts';
import assert from 'node:assert/strict';
const account = privateKeyToAccount(process.env.CLEARZERO_TEST_SIGNER);
const config = { chain: bscTestnet, transport: http('https://bsc-testnet-rpc.publicnode.com') };
const c = createPublicClient(config),
  w = createWalletClient({ ...config, account });
assert.equal(await c.getChainId(), 97);
const a = account.address,
  u = '0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc',
  t = '0xbD875FBC6048461f703691793049Da082CeF9e78';
const abi = parseAbi([
  'function mint(address,uint256)',
  'function approve(address,uint256) returns(bool)',
  'function wrap(address,uint256)',
  'function balanceOf(address) view returns(uint256)',
  'function confidentialBalanceOf(address) view returns(bytes32)',
]);
async function send(address, functionName, args) {
  const { request } = await c.simulateContract({ address, account, abi, functionName, args });
  const hash = await w.writeContract(request);
  console.log(functionName, hash);
  const r = await c.waitForTransactionReceipt({ hash, confirmations: 3 });
  assert.equal(r.status, 'success');
}
const bal = () => c.readContract({ address: u, abi, functionName: 'balanceOf', args: [a] });
const n = 100000000n;
if ((await bal()) === 0n) await send(u, 'mint', [a, n]);
assert.equal(await bal(), n);
await send(u, 'approve', [t, n]);
await send(t, 'wrap', [a, n]);
assert.equal(await bal(), 0n);
console.log(
  'wrapped handle',
  await c.readContract({ address: t, abi, functionName: 'confidentialBalanceOf', args: [a] }),
);

