import { computeReceiptHCU } from '../node_modules/@fhevm/hardhat-plugin-v3/_esm/internal/hcu/hcu.js';
import fs from 'node:fs';
const abi = JSON.parse(fs.readFileSync('node_modules/@fhevm/host-contracts-cleartext/abi/CleartextFHEVMExecutor.json'));
export const price = (r) =>
  computeReceiptHCU({ address: '0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08', abi: abi.abi ?? abi }, r);
