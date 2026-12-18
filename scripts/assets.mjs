import { readFileSync } from 'node:fs';
import { createPublicClient, http, parseAbi, encodeDeployData } from 'viem';
import { bscTestnet } from 'viem/chains';
const account = '0xF492901B114b035677E55D2C1142dEd6ce7D151b';
const { addresses, rows } = JSON.parse(readFileSync('preflight.json'));
const { abi, bytecode } = JSON.parse(readFileSync('artifacts/contracts/FHECounter.sol/FHECounter.json'));
for (const { url } of rows) {
  const c = createPublicClient({ chain: bscTestnet, transport: http(url) });
  console.log(url, account, String(await c.getBalance({ address: account })));
  for (const address of addresses.slice(6)) {
    for (const [functionName, type] of [
      ['symbol', 'string'],
      ['decimals', 'uint8'],
      ...(address === addresses[6] ? [['underlying', 'address']] : []),
    ]) {
      console.log(
        address,
        functionName,
        await c.readContract({
          address,
          abi: parseAbi(['function ' + functionName + '() view returns (' + type + ')']),
          functionName,
        }),
      );
    }
  }
  console.log(
    'deployment gas',
    String(await c.estimateGas({ account, data: encodeDeployData({ abi, bytecode }) }).catch((e) => e.shortMessage)),
  );
}
