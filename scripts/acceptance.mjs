import assert from 'node:assert/strict'
import fs from 'node:fs'
import {formatEther,parseEther} from 'viem'
const dir='evidence/hardening/'
const read=name=>fs.readFileSync(dir+name,'utf8').trim()
const rows=name=>read(name+'.ndjson').split('\n').map(s=>JSON.parse(s))
const checked=JSON.parse(read('checked.json'))
const values=Object.values(checked)
const get=({hash})=>{
 const r=checked[hash]
 assert.equal(r?.status,'success',hash)
 return r
}
const browser=rows('browser').filter(t=>t.attempt==='renewed')
const id='0x01933abb4615575d3bf26a1d9abe4966cf41324096ab0f962d0706734385920d'
const signers={A:'0x2e04f9623cb46a5a85730649b23e4f1b86773b61',B:'0x7f08fb8dcbb783af4f98b844c2697e50acecf82a'}
const vault='0x4e80713f6d0d3e48ccb87d67624be7844e1aef0c'
assert.equal(browser.length,23)
for(const tx of browser)assert.equal(get(tx).from.toLowerCase(),signers[tx.signer])
const stages=(txs,id,address)=>txs.map(get).flatMap(r=>r.events.map(e=>{
 assert.equal(e.id,id)
 assert.equal(r.to.toLowerCase(),address.toLowerCase())
 return [e.stage,e.version]
}))
const timeline=stages(browser,id,vault)
assert.deepEqual(timeline,[[1,0],[2,0],[3,1],[4,1],[3,2],[5,2]])
const capacity=rows('completed').map(({scenario,id,address,n,edges,proofMs})=>{
 const txs=rows('broadcast').filter(t=>t.scenario===scenario)
 assert.deepEqual(stages(txs,id,address),[[1,0],[2,0],[3,0],[5,0]])
 assert.equal(txs.length,2*edges+n+5)
 const rs=txs.map(get)
 const peak=field=>Math.max(...rs.map(r=>Number(r[field])))
 return {scenario,n,edges,density:edges/(n*(n-1)),transactions:rs.length,proofMs,
 gas:rs.reduce((a,r)=>a+Number(r.gasUsed),0),peakHCU:peak('globalHCU'),peakDepth:peak('maxHCUDepth')}
})
console.log({timeline,capacity,transactions:values.length,dualReceipts:values.filter(r=>r.receiptProviders===2).length})
if(process.argv.includes('partial'))process.exit(0)
assert.equal(capacity.length,3)
const {ledger,fees,remaining}=JSON.parse(read('ledger.json'))
assert.equal(ledger.length,16)
let gas=0n,total=0n
for(const row of ledger){
 const sent=values.filter(r=>r.from.toLowerCase()===row.address.toLowerCase())
 const received=values.filter(r=>r.to?.toLowerCase()===row.address.toLowerCase())
 const sum=arr=>arr.reduce((a,r)=>a+BigInt(r.value),0n)
 assert.deepEqual(sent.map(r=>r.nonce).sort((a,b)=>a-b),Array.from({length:row.nonce},(_,i)=>i))
 const fee=sent.reduce((a,r)=>a+BigInt(r.gasUsed)*BigInt(r.effectiveGasPrice),0n)
 assert.equal(formatEther(fee),row.gasCost)
 assert.equal(formatEther(sum(received)),row.inbound)
 assert.equal(formatEther(sum(sent)),row.outbound)
 assert.equal(sum(received)-sum(sent)-fee,parseEther(row.balance))
 gas+=fee
 total+=parseEther(row.balance)
}
assert.equal(formatEther(gas),fees)
assert.equal(formatEther(total),remaining)
assert.equal(total+gas,parseEther('0.1'))
console.log({fees,remaining})
