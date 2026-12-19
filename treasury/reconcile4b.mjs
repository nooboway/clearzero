import fs from 'node:fs'
import {createPublicClient,http,erc20Abi} from 'viem'
import {bscTestnet,sepolia} from 'viem/chains'
import assert from 'node:assert/strict'
const dir='evidence/phase4b/',load=n=>JSON.parse(fs.readFileSync(dir+n+'.json'))
const receipts=load('receipts'),d=JSON.parse(fs.readFileSync('deployments/phase3.json'))
const browser=load('browser-gas').to,operator=load('networks').funds[0].address,recipient=load('exited').user
const snapshot={}
for(const chain of [bscTestnet,sepolia]){
 const b=chain.id===97
 const c=createPublicClient({chain,transport:http(b?'https://bsc-testnet-rpc.publicnode.com':'https://ethereum-sepolia-rpc.publicnode.com')})
 assert.equal(await c.getChainId(),chain.id)
 const tx=receipts.filter(r=>r.chain===chain.id)
 const blockNumber=BigInt(tx.map(r=>Number(r.block)).sort((a,b)=>a-b).at(-1))
 const gas=address=>tx.filter(r=>r.from===address.toLowerCase()).reduce((n,r)=>n+BigInt(r.gasWei),0n)
 const balances=await Promise.all([operator,recipient,browser].map(async address=>({address,gasWei:gas(address),nativeWei:await c.getBalance({address,blockNumber})})))
 const row=snapshot[chain.id]={blockNumber,balances}
 if(b){
 const [a,u,x,collateral]=await Promise.all([operator,recipient,browser,d.wrapper.address].map(address=>c.readContract({address:d.underlying,abi:erc20Abi,functionName:'balanceOf',args:[address],blockNumber})))
 assert.deepEqual([a,u,x,collateral],[0n,900000n,0n,100000n])
 row.usdcBaseUnits={operator:a,recipient:u,browser:x,wrapper:collateral}
 const prior=load('networks').funds
 assert.equal(balances[0].nativeWei+gas(operator)+400000000000000n,BigInt(prior[0].tbnbWei))
 assert.equal(balances[1].nativeWei+gas(recipient),BigInt(prior[1].tbnbWei))
 assert.equal(balances[2].nativeWei+gas(browser),400000000000000n)
 }else{
 assert.equal(balances[2].nativeWei+gas(browser),300000000000000n-100000000000000n+20000000000000n)
 }
}
fs.writeFileSync(dir+'reconciliation.json',JSON.stringify(snapshot,(_,v)=>typeof v==='bigint'?String(v):v,2))
console.log('Balanced at recorded blocks')
