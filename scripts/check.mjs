import { createPublicClient, http, keccak256 } from 'viem';
import { bscTestnet } from 'viem/chains';
const addresses = [
  '0x9Adac873Ae2f737AF011f0778305Cff0B220ac36',
  '0x24f6bBCd97E2FE90E43cb9C32B89A9828d8Ece08',
  '0xDd378841F0125656b97818d9d371e1027Df4c424',
  '0x1F7CAD0c05fDED5F988683AdfDB4F242b310cdcB',
  '0xC320dd3d4e15D8E4c20dff42fE09Aa936A88b3ED',
  '0x84c5B9669b1BA109D31096c64AFEF1473Ac4Db43',
  '0xbD875FBC6048461f703691793049Da082CeF9e78',
  '0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc',
];
const urls = ['https://data-seed-prebsc-1-s1.bnbchain.org:8545', 'https://bsc-testnet-rpc.publicnode.com'];
const rows = await Promise.all(
  urls.map(async (url) => {
    const c = createPublicClient({ chain: bscTestnet, transport: http(url) });
    const id = await c.getChainId();
    if (id !== 97) throw Error('chain');
    const code = await Promise.all(
      addresses.map(async (address) => {
        const data = await c.getCode({ address });
        if (!data || data === '0x') throw Error(address);
        return keccak256(data);
      }),
    );
    return { url, id, block: String(await c.getBlockNumber()), gasPrice: String(await c.getGasPrice()), code };
  }),
);
console.log(JSON.stringify({ addresses, rows }, null, 2));
if (JSON.stringify(rows[0].code) !== JSON.stringify(rows[1].code)) throw Error('code mismatch');
