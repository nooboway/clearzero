import { setFhevmRuntimeConfig, createFhevmClient, initFhevmRuntime } from '@fhevm/sdk/viem';
import { sepolia, bscTestnet as chain } from '@fhevm/sdk/chains';
import { createPublicClient, http } from 'viem';
import { bscTestnet } from 'viem/chains';
const publicClient = createPublicClient({
  chain: bscTestnet,
  transport: http('https://bsc-testnet-rpc.publicnode.com'),
});
setFhevmRuntimeConfig({ singleThread: true });
await initFhevmRuntime();
const f = createFhevmClient({
  chain,
  publicClient,
  options: {
    keyVerification: {
      chain: sepolia,
      client: createPublicClient({ transport: http('https://ethereum-sepolia-rpc.publicnode.com') }),
    },
  },
});

import { readFileSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const { contractAddress, userAddress } = JSON.parse(readFileSync('evidence/counter.json'));
assert.equal(await publicClient.getChainId(), 97);
if (process.argv.includes('input')) {
  console.time('encrypt');
  const result = await f.encryptValue({ contractAddress, userAddress, value: { type: 'euint32', value: 7 } });
  console.timeEnd('encrypt');

  writeFileSync('.local/input.json', JSON.stringify(result));
}
import { createWalletClient, zeroHash } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
if (process.argv.includes('run')) {
  const account = privateKeyToAccount(process.env.CLEARZERO_TEST_SIGNER);
  assert.equal(account.address, userAddress);
  const signer = createWalletClient({
    account,
    chain: bscTestnet,
    transport: http('https://bsc-testnet-rpc.publicnode.com'),
  });
  const { abi } = JSON.parse(readFileSync('artifacts/contracts/FHECounter.sol/FHECounter.json'));
  const read = () => publicClient.readContract({ address: contractAddress, abi, functionName: 'getCount' });
  if ((await read()) === zeroHash) {
    const { encryptedValue, inputProof } = JSON.parse(readFileSync('.local/input.json'));
    console.time('execute');
    const { request } = await publicClient.simulateContract({
      account,
      address: contractAddress,
      abi,
      functionName: 'increment',
      args: [encryptedValue, inputProof],
    });
    const hash = await signer.writeContract(request);
    console.log(hash);
    const receipt = await publicClient.waitForTransactionReceipt({ hash, confirmations: 3 });
    console.timeEnd('execute');
    assert.equal(receipt.status, 'success');
  }
  const handle = await read();
  console.time('decrypt');
  const transportKeyPair = await f.generateTransportKeyPair();
  const signedPermit = await f.signLegacyDecryptionPermit({
    contractAddresses: [contractAddress],
    startTimestamp: Number((await publicClient.getBlock()).timestamp) - 180,
    durationSeconds: 86400,
    signerAddress: userAddress,
    signer: { signTypedData: (data) => account.signTypedData(data) },
    transportKeyPair,
  });
  const [v] = await f.decryptValues({ encryptedValues: [handle], contractAddress, transportKeyPair, signedPermit });
  console.timeEnd('decrypt');
  console.log('result', Number(v.value ?? v));
  assert.equal(Number(v.value ?? v), 7);
}
