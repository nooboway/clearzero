import {createPublicClient,http,parseAbi,parseEventLogs} from 'viem'
import {bscTestnet} from 'viem/chains'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const read=p=>JSON.parse(fs.readFileSync(p))
const url='https://data-seed-prebsc-1-s1.bnbchain.org:8545'
const c=createPublicClient({chain:bscTestnet,transport:http(url,{batch:{batchSize:4},timeout:20000,retryCount:1})})
assert.equal(await c.getChainId(),97)
const {address,token}=read('deployments/phase2.json')
const abi=parseAbi(['function asset() view returns(address)','event Status(bytes32 indexed id, uint8 stage, uint32 version)'])
const asset=await c.readContract({address,abi,functionName:'asset'})
assert.equal(asset.toLowerCase(),token.toLowerCase())
const rounds=[]
for(const dir of ['fhe-delivery','engineering-optimization/rc2']){
 const {id,records,stages,gasTotalWei}=read('evidence/'+dir+'/receipts.json')
 const verified=[]
 for(let i=0;i<records.length;i+=4){
 const batch=await Promise.all(records.slice(i,i+4).map(async r=>{
  const a=await c.getTransactionReceipt({hash:r.hash})
  assert.equal(a.transactionHash,r.hash)
  assert.equal(a.status,'success')
  assert.equal(String(a.blockNumber),r.block)
  assert.equal(a.blockHash,r.blockHash)
  assert.equal(a.to.toLowerCase(),r.to.toLowerCase())
  assert.equal(a.from.toLowerCase(),r.from.toLowerCase())
  const feeWei=String(a.gasUsed*a.effectiveGasPrice)
  assert.equal(feeWei,r.fee)
  const transitions=parseEventLogs({abi,logs:a.logs.filter(l=>l.address.toLowerCase()===address)}).map(e=>{
   assert.equal(e.args.id,id)
   return [e.args.stage,e.args.version]
  })
  return {hash:r.hash,block:r.block,feeWei,transitions}
 }))
 verified.push(...batch)
 }
 const changes=verified.flatMap(r=>r.transitions)
 assert.deepEqual(changes.map(x=>x[0]),stages)
 assert.deepEqual(changes.slice(-4),[[3,1],[4,1],[3,2],[5,2]])
 assert.equal(String(verified.reduce((n,r)=>n+BigInt(r.feeWei),0n)),gasTotalWei)
 rounds.push({id,gasTotalWei,verified})
}
console.log(JSON.stringify({url,chain:97,time:new Date(),address,asset,rounds},null,2))
