import fs from 'node:fs'
import {createPublicClient,http,erc20Abi,parseEventLogs,decodeFunctionData} from 'viem'
import {bscTestnet,sepolia} from 'viem/chains'
import {DEPLOYMENTS,ENTRYPOINT_DEPOSIT_ABI} from '@0xbow/privacy-pools-v2-sdk'
import assert from 'node:assert/strict'
const dir='evidence/phase4b/',load=n=>JSON.parse(fs.readFileSync(dir+n+'.json'))
const d=JSON.parse(fs.readFileSync('deployments/phase3.json')),sdk=DEPLOYMENTS[11155111]
const records=[]
for(const [chain,url] of [[sepolia,'https://ethereum-sepolia-rpc.publicnode.com'],[bscTestnet,'https://bsc-testnet-rpc.publicnode.com']]){
 const c=createPublicClient({chain,transport:http(url)})
 assert.equal(await c.getChainId(),chain.id)
 const eth=chain===sepolia,user=eth?load('browser-gas').to:load('initial').user
 const browser=load('browser-gas').to
 const files=eth?['browser-gas']:['browser-tbnb','browser-usdc']
 for(const op of files){
 if(!fs.existsSync(dir+op+'.json'))continue
 const {hash}=load(op)
 const [tx,r]=await Promise.all([c.getTransaction({hash}),c.getTransactionReceipt({hash})])
 assert.equal(r.status,'success')
 let amount=tx.value
 if(op==='browser-usdc'){
  assert.equal(r.to.toLowerCase(),d.underlying.toLowerCase())
  const [event]=parseEventLogs({abi:erc20Abi,eventName:'Transfer',logs:r.logs})
  assert.equal(event.args.to.toLowerCase(),browser.toLowerCase())
  assert.equal(event.args.from.toLowerCase(),user.toLowerCase())
  amount=event.args.value
  assert.equal(amount,100000n)
 }else{
  assert.equal(tx.to.toLowerCase(),browser.toLowerCase())
  assert.equal(amount,eth?300000000000000n:400000000000000n)
 }
 records.push({chain:chain.id,op,hash,from:r.from,to:r.to,block:r.blockNumber,blockHash:r.blockHash,gasWei:r.gasUsed*r.effectiveGasPrice,status:r.status,amount})
 }
 if(!eth&&fs.existsSync(dir+'browser97.json')){
 const targets={allowWrap:d.underlying,wrap:d.wrapper.address,operator:d.wrapper.address,deposit:d.vault.address}
 for(const {op,hash} of load('browser97')){
 const r=await c.getTransactionReceipt({hash})
 assert.equal(r.status,'success')
 assert.equal(r.from.toLowerCase(),browser.toLowerCase())
 assert.equal(r.to.toLowerCase(),targets[op].toLowerCase())
 if(op==='wrap'){
  const [event]=parseEventLogs({abi:erc20Abi,eventName:'Transfer',logs:r.logs.filter(l=>l.address.toLowerCase()===d.underlying.toLowerCase())})
  assert.equal(event.args.from.toLowerCase(),browser.toLowerCase())
  assert.equal(event.args.to.toLowerCase(),d.wrapper.address)
  assert.equal(event.args.value,100000n)
 }
 records.push({chain:97,op,hash,from:r.from,to:r.to,block:r.blockNumber,blockHash:r.blockHash,status:r.status,gasWei:r.gasUsed*r.effectiveGasPrice})
 }
 }
 const targets=eth?{registration:sdk.keystoreAddress,deposit:sdk.entrypointAddress,transfer:sdk.poolAddress,withdraw:sdk.poolAddress}:{withdraw:d.vault.address,unwrap:d.wrapper.address,finalizeUnwrap:d.wrapper.address}
 const txs=eth?load('browser'):Object.keys(targets).filter(n=>fs.existsSync(dir+n+'.json')).map(op=>({op,...load(op)}))
 for(const {op,hash} of txs){
 const r=await c.getTransactionReceipt({hash})
 assert.equal(r.status,'success')
 assert.equal(r.from.toLowerCase(),user.toLowerCase())
 assert.equal(r.to.toLowerCase(),targets[op].toLowerCase())
 const gasWei=r.gasUsed*r.effectiveGasPrice
 const row={chain:chain.id,op,hash,from:r.from,to:r.to,block:r.blockNumber,blockHash:r.blockHash,gasWei,status:r.status}
 if(op==='deposit'){
 const t=await c.getTransaction({hash})
 assert.equal(decodeFunctionData({abi:ENTRYPOINT_DEPOSIT_ABI,data:t.input}).functionName,'deposit')
 assert.equal(t.value,100000000000000n)
 row.depositWei=t.value
 }
 if(eth&&op==='withdraw'){
 const [before,after]=await Promise.all([r.blockNumber-1n,r.blockNumber].map(blockNumber=>c.getBalance({address:user,blockNumber})))
 row.receivedWei=after-before+gasWei
 assert.equal(row.receivedWei,20000000000000n)
 }
 if(op==='finalizeUnwrap'){
 const logs=parseEventLogs({abi:erc20Abi,eventName:'Transfer',logs:r.logs.filter(l=>l.address.toLowerCase()===d.underlying.toLowerCase())})
 assert.equal(logs.length,1)
 const {from,to,value}=logs[0].args
 assert.equal(from.toLowerCase(),d.wrapper.address)
 assert.equal(to.toLowerCase(),user.toLowerCase())
 assert.equal(value,1000000n)
 row.underlying=d.underlying
 row.released=value
 }
 records.push(row)
 }
}
assert.equal(new Set(records.map(r=>r.hash)).size,records.length)
fs.writeFileSync(dir+'receipts.json',JSON.stringify(records,(_,x)=>typeof x==='bigint'?String(x):x,2))
console.log('Checked receipts',records.length)
