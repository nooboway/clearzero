import {createPublicClient,http,decodeFunctionData,parseEventLogs,parseAbi} from 'viem'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {guarded} from '../frontend/guard.mjs'
const d='evidence/engineering-optimization/rc2/'
const lines=name=>fs.readFileSync(d+name+'.ndjson','utf8').trim().split(/\r?\n/).map(JSON.parse)
const attempts=lines('round'),id=process.argv[2]??attempts.at(-1).id
const rows=attempts.filter(r=>r.id===id), parties=rows[0].parties
const gas=lines('gas').filter(x=>parties.includes(x.to))
const abi=JSON.parse(fs.readFileSync('artifacts/contracts/GuardedClearing.sol/GuardedClearing.json')).abi
const tokenAbi=parseAbi(['function mint(address,uint256)','function approve(address,uint256)','function wrap(address,uint256)','function setOperator(address,uint48)'])
const vault=guarded.official.vault
const provider=process.env.CLEARZERO_VERIFY_RPC??'https://data-seed-prebsc-1-s1.bnbchain.org:8545'
const c=createPublicClient({transport:http(provider,{timeout:12000,retryCount:1})})
assert.equal(await c.getChainId(),97)
const txs=[...gas,...rows.filter(x=>x.hash)]
const records=[],queue=[...txs],stages=[],handles=[]
async function worker(){
 while(queue.length){
 const row=queue.shift(),hash=row.hash
 const [r,tx]=await Promise.all([c.getTransactionReceipt({hash}),c.getTransaction({hash})])
 assert.equal(r.status,'success')
 assert.equal(r.to.toLowerCase(),row.to.toLowerCase())
 const fee=r.gasUsed*r.effectiveGasPrice
 const record={hash,block:r.blockNumber,blockHash:r.blockHash,from:r.from,to:r.to,fee,op:row.op??'gas',value:tx.value}
 if(row.wei){
 assert.equal(tx.value,BigInt(row.wei))
 assert.equal(tx.from.toLowerCase(),JSON.parse(fs.readFileSync('evidence/budget.json')).addresses[0].toLowerCase())
 }else{
 assert.equal(r.from.toLowerCase(),parties[row.signer].toLowerCase())
 assert.equal(String(fee),row.fee)
 assert.equal(tx.value,0n)
 const clearing=tx.to.toLowerCase()===vault
 const {functionName:fn,args}=decodeFunctionData({abi:clearing?abi:tokenAbi,data:tx.input})
 assert.equal(fn,row.op==='operator'?'setOperator':row.op.replace('token.',''))
 if(clearing&&fn!=='deposit')assert.equal(args[0],id)
 if(fn==='propose'){record.handle=args[3];record.proofBytes=(args[4].length-2)/2}
 if(fn==='finish')record.feasible=args[1]
 if(fn==='mint'||fn==='wrap')record.publicAmount=args[1]
 record.events=parseEventLogs({abi,logs:r.logs,eventName:'Status'}).filter(e=>e.address.toLowerCase()===vault).map(e=>{assert.equal(e.args.id,id);return e.args.stage})
 }
 records[txs.indexOf(row)]=record
 }
}
await Promise.all(Array.from({length:3},worker))
for(const row of records){stages.push(...row.events??[]);if(row.handle)handles.push(row.handle)}
assert.deepEqual(stages,[1,2,3,4,3,5])
assert.equal(new Set(handles).size,3)
assert.deepEqual(records.filter(x=>x.op==='finish').map(x=>x.feasible),[false,true])
for(const op of ['token.mint','token.wrap'])assert.deepEqual(records.filter(x=>x.op===op).map(x=>x.publicAmount),[12000000n,8000000n])
const read=(functionName,args)=>c.readContract({address:vault,abi,functionName,args})
const state=await read('rounds',[id])
assert.equal(state[1],5)
for(let j=0;j<3;j++)assert.equal(await read('discharged',[id,BigInt(j)]),true)
const accounting=[]
for(const address of parties){
 const funds=gas.filter(x=>x.to===address).reduce((a,r)=>a+BigInt(r.wei),0n)
 const fees=records.filter(r=>r.from.toLowerCase()===address.toLowerCase()).reduce((a,b)=>a+b.fee,0n)
 const remaining=await c.getBalance({address})
 assert.equal(remaining,funds-fees)
 accounting.push({address,funds,fees,remaining})
}
const result={provider:new URL(provider).hostname,id,stages,gasTotalWei:records.reduce((a,r)=>a+r.fee,0n),accounting,records}
console.log(JSON.stringify(result,(_,v)=>typeof v==='bigint'?String(v):v,2))
