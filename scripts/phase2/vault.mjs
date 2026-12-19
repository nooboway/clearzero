import { createPublicClient, createWalletClient, http, parseAbi } from 'viem';
import { bscTestnet } from 'viem/chains';
import { privateKeyToAccount } from 'viem/accounts';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const config = { chain: bscTestnet, transport: http('https://bsc-testnet-rpc.publicnode.com') };
export const c = createPublicClient(config),
  account = privateKeyToAccount(process.env.CLEARZERO_TEST_SIGNER),
  a = account.address,
  w = createWalletClient({ ...config, account });
assert.equal(await c.getChainId(), 97);
assert.equal(a, JSON.parse(fs.readFileSync('evidence/counter.json')).userAddress);
export const t = '0xbD875FBC6048461f703691793049Da082CeF9e78';
export const { abi, bytecode } = JSON.parse(fs.readFileSync('artifacts/contracts/GuardedClearing.sol/GuardedClearing.json'));
export const token = parseAbi([
  'function setOperator(address,uint48)',
  'function confidentialBalanceOf(address) view returns(bytes32)',
]);
export async function wait(label, hash) {
  console.log(label, hash);
  fs.appendFileSync(
    'evidence/phase2/events.ndjson',
    JSON.stringify({ label, hash, scenario: process.env.SCENARIO, time: new Date() }) + '\n',
  );
  const r = await c.waitForTransactionReceipt({ hash, confirmations: 2, pollingInterval: 500 });
  assert.equal(r.status, 'success');
  console.log('gas', r.gasUsed);
  return r;
}
export async function send(address, abi, functionName, args, signer = w) {
  const { request } = await c.simulateContract({ account: signer.account, address, abi, functionName, args });
  return wait(functionName, await signer.writeContract({...request,gasPrice:100000000n}));
}
if (!fs.existsSync('evidence/phase2/vault.json')) {
  assert.ok(process.argv.includes('operator'), 'Run vault.ps1 first');
  const r = await wait('deploy', await w.deployContract({ abi, bytecode, args: [t] }));
  fs.writeFileSync(
    'evidence/phase2/vault.json',
    JSON.stringify({ address: r.contractAddress, hash: r.transactionHash, block: String(r.blockNumber) }),
  );
}
export const z = JSON.parse(fs.readFileSync('evidence/phase2/vault.json')).address;
export const read = (functionName, args) => c.readContract({ address: z, abi, functionName, args });
export const tx = (name, args, signer) => send(z, abi, name, args, signer);
if (process.argv.includes('operator'))
  await send(t, token, 'setOperator', [z, Number((await c.getBlock()).timestamp) + 86400]);


