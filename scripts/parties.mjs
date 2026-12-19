throw Error('Deprecated Phase I operation. Use GuardedClearing.')
import { createWalletClient, http } from 'viem';
import { bscTestnet } from 'viem/chains';
import { privateKeyToAccount } from 'viem/accounts';
import { w } from './vault.mjs';
export const wallets = [
  w,
  ...Array.from('BCDE', (id) =>
    createWalletClient({
      account: privateKeyToAccount(process.env['CZ_' + id]),
      chain: bscTestnet,
      transport: http('https://bsc-testnet-rpc.publicnode.com'),
    }),
  ),
];
export const addresses = wallets.map((x) => x.account.address);
export const amounts = [
  [100, 100, 100],
  [100, 90, 80],
  [100, 90, 80],
  [100, 95, 90, 85, 80],
];
