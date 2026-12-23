// On-demand chain client. Imported dynamically by the workspace (read round, wallet, actions) and the
// evidence page (optional fresh chain check). Static named imports here let esbuild tree-shake viem,
// while keeping every viem byte out of the initial page bundles.
import {
  createWalletClient,
  createPublicClient,
  http,
  custom,
  parseAbi,
  parseUnits,
  formatUnits,
  isAddress,
  zeroHash,
} from 'viem';
import { bscTestnet } from 'viem/chains';
import { abi } from '../artifacts/contracts/GuardedClearing.sol/GuardedClearing.json';

export {
  createWalletClient,
  createPublicClient,
  http,
  custom,
  parseAbi,
  parseUnits,
  formatUnits,
  isAddress,
  zeroHash,
  bscTestnet,
  abi,
};

// Bounded timeout/retry so an unavailable public RPC surfaces a clear recoverable error in ~16 s at worst
// instead of leaving the UI waiting on stacked retries.
export const c = createPublicClient({ chain: bscTestnet, transport: http('https://bsc-testnet-rpc.publicnode.com', { timeout: 8000, retryCount: 1, retryDelay: 300 }) });
export const sepoliaClient = () => createPublicClient({ transport: http('https://ethereum-sepolia-rpc.publicnode.com', { timeout: 12000, retryCount: 1 }) });
