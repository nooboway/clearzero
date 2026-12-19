import {createPublicClient,http,parseEventLogs} from 'viem'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const dir='evidence/phase3/'
const c=createPublicClient({transport:http('https://data-seed-prebsc-1-s1.bnbchain.org:8545')})
assert.equal(await c.getChainId(),97)
const {abi}=JSON.parse(fs.readFileSync('artifacts/contracts/GuardedClearing.sol/GuardedClearing.json'))
const {z,t,id}=JSON.parse(fs.readFileSync(dir+'short.json'))
const rows=fs.readFileSync(dir+'transactions.ndjson','utf8').trim().split('\n').map(JSON.parse)
const results=[]
for(const {hash,label} of rows){
 const r=await c.getTransactionReceipt({hash})
 assert.equal(r.status,'success')
 if(r.contractAddress)assert.equal(r.contractAddress.toLowerCase(),label==='wrapper'?t:z)
 const events=parseEventLogs({abi,eventName:'Status',logs:r.logs.filter(l=>l.address.toLowerCase()===z)}).map(l=>l.args)
 for(const e of events)assert.equal(e.id,id)
 results.push({hash,label,events,block:String(r.blockNumber),blockHash:r.blockHash,from:r.from,to:r.to,gasUsed:String(r.gasUsed),gasPrice:String(r.effectiveGasPrice)})
}
assert(results.some(r=>r.label==='finish'&&r.events.some(e=>e.stage===4)))
fs.writeFileSync(dir+'receipts.json',JSON.stringify(results,null,2))
console.log(results.length,'successful BSC receipts')
