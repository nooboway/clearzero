import {createPublicClient,http,erc20Abi} from 'viem'
import {bsc,bscTestnet} from 'viem/chains'
import {DEPLOYMENTS,ViemRPCInteractor,EvmEntrypointChainAdapter} from '@0xbow/privacy-pools-v2-sdk'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const load=p=>JSON.parse(fs.readFileSync(p))
const prod=createPublicClient({chain:bsc,transport:http('https://bsc-rpc.publicnode.com')})
const test=createPublicClient({chain:bscTestnet,transport:http('https://bsc-testnet-rpc.publicnode.com')})
assert.equal(await prod.getChainId(),56)
assert.equal(await test.getChainId(),97)
const d=load('deployments/phase3.json')
const entry='0xca1e072236D231130059eeA6Bfceb7F4e9a1F0C3'
const adapter=new EvmEntrypointChainAdapter({contractAddress:entry,rpcInteractor:new ViemRPCInteractor({publicClient:prod})})
const pool=await adapter.getPoolVaultAddressRaw()
assert.equal(pool.toLowerCase(),'0x0eb42804bf897662af851370eaeadcdbec1b97ed')
const native=await adapter.getAssetConfigRaw('0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee')
const gasPrice=await prod.getGasPrice()
const history=load('evidence/phase4/receipts.json')
const used=history.filter((_,i)=>i!==3).reduce((a,r)=>a+BigInt(r.gasUsed),0n)
const accounts=[...new Set(load('evidence/phase3/receipts.json').map(r=>r.from))]
const funds=await Promise.all(accounts.map(async address=>({address,tbnbWei:await test.getBalance({address}),usdc:await test.readContract({address:d.underlying,abi:erc20Abi,functionName:'balanceOf',args:[address]})})))
const chains=async url=>(await (await fetch(url)).json()).pools.map(p=>Number(p.chainId))
const dev=await chains('https://api-dev.0xbow.io/global/public/entrypoints')
const sdk=Object.keys(DEPLOYMENTS)
const snapshot={sdk,dev,funds,block97:await test.getBlockNumber(),block56:await prod.getBlockNumber(),pool,entry,native,gasPrice,gasProxySepolia:used,estimatedWei:used*gasPrice}
const data=JSON.stringify(snapshot,(_,v)=>typeof v==='bigint'?String(v):v,2)
console.log(data)
fs.writeFileSync('evidence/phase4b/networks.json',data)
