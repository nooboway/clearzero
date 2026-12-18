import { price } from './hcu.mjs';
import { createPublicClient, http } from 'viem';
import fs from 'node:fs';
const c = createPublicClient({ transport: http('https://bsc-testnet-rpc.publicnode.com') });
const file = 'evidence/hcu.json';
const out = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {};
for (let i = 0; i < 45; i++) {
  const records = JSON.parse(fs.readFileSync('evidence/receipts.json'));
  for (const [hash, r] of Object.entries(records)) {
    if (out[hash]) continue;
    const raw = await c.getTransactionReceipt({ hash });
    const { globalHCU, maxHCUDepth } = price(raw);
    out[hash] = {
      globalHCU,
      maxHCUDepth,
      events: raw.logs.filter((l) => l.address.toLowerCase() === '0x24f6bbcd97e2fe90e43cb9c32b89a9828d8ece08').length,
    };
    fs.writeFileSync(file, JSON.stringify(out, null, 2));
  }
  if (Object.values(records).some((x) => x.scenario === '05-multi-participant' && x.label === 'finish')) break;
  await new Promise((r) => setTimeout(r, 5000));
}
