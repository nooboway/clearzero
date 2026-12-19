throw Error('Deprecated Phase I operation. Use GuardedClearing.')
import { addresses, amounts } from './parties.mjs';
import { z } from './vault.mjs';
import { f } from './sdk.mjs';
import fs from 'node:fs';
for (const [i, userAddress] of addresses.entries()) {
  const file = '.local/' + userAddress + '.json';
  if (fs.existsSync(file)) continue;
  console.time(userAddress);
  const values = amounts.map((row) => ({ type: 'euint32', value: (row[i] ?? 0) * 1000000 }));
  const res = await f.encryptValues({ contractAddress: z, userAddress, values });
  fs.writeFileSync(file, JSON.stringify(res));
  console.timeEnd(userAddress);
}
