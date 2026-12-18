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
export { f };
export async function decrypt(account, contractAddress, encryptedValues) {
  const transportKeyPair = await f.generateTransportKeyPair();
  const signedPermit = await f.signLegacyDecryptionPermit({
    contractAddresses: [contractAddress],
    startTimestamp: Number((await publicClient.getBlock()).timestamp) - 180,
    durationSeconds: 86400,
    signerAddress: account.address,
    signer: { signTypedData: (data) => account.signTypedData(data) },
    transportKeyPair,
  });
  const values = await f.decryptValues({ encryptedValues, contractAddress, transportKeyPair, signedPermit });
  return values.map((v) => String(v.value ?? v));
}
