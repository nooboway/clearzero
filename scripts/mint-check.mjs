import { createPublicClient, http, parseAbi } from 'viem';
const c = createPublicClient({ transport: http('https://bsc-testnet-rpc.publicnode.com') });
const address = '0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc',
  account = '0xF492901B114b035677E55D2C1142dEd6ce7D151b';
for (const [sig, args] of [
  ['mint(address,uint256)', [account, 100000000n]],
  ['mint(uint256)', [100000000n]],
  ['faucet()', []],
]) {
  try {
    console.log(
      sig,
      (
        await c.simulateContract({
          address,
          account,
          abi: parseAbi(['function ' + sig]),
          functionName: sig.split('(')[0],
          args,
        })
      ).result,
    );
  } catch (e) {
    console.log(sig, e.shortMessage);
  }
}
