import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createPublicClient,http,erc20Abi,parseEventLogs} from 'viem'
const dir='evidence/phase3/',load=name=>JSON.parse(fs.readFileSync(dir+name+'.json'))
const {id,z,a,t,token}=load('short'),s=load('source'),d=load('delivery')
assert.equal(d.id,id)
assert.equal(s.hash,d.source)
const {abi}=JSON.parse(fs.readFileSync('artifacts/contracts/GuardedClearing.sol/GuardedClearing.json'))
const bsc=createPublicClient({transport:http('https://data-seed-prebsc-1-s1.bnbchain.org:8545')}),base=createPublicClient({transport:http('https://base-sepolia-rpc.publicnode.com')})
assert.equal(await bsc.getChainId(),97)
assert.equal(await base.getChainId(),84532)
async function transfer(client,hash,from,to,value){
 const r=await client.getTransactionReceipt({hash})
 assert.equal(r.status,'success')
 const e=parseEventLogs({abi:erc20Abi,logs:r.logs,eventName:'Transfer'}).find(l=>l.address.toLowerCase()===token.toLowerCase()&&(!from||l.args.from===from)&&(!to||l.args.to.toLowerCase()===to.toLowerCase())&&l.args.value===BigInt(value))
 assert(e)
 return {hash,block:String(r.blockNumber),from:e.args.from,to:e.args.to,amount:String(e.args.value)}
}
const source=await transfer(base,s.hash,a,null,s.value)
const delivery=await transfer(bsc,d.hash,null,a,1000000n)
const rows=load('receipts')
const wrap=await transfer(bsc,rows.find(x=>x.label==='wrap').hash,a,t,1000000n)
assert(BigInt(wrap.block)>BigInt(delivery.block))
const order=['wrap','setOperator','deposit','reserve','check','finish'].map(label=>rows.findLast(x=>x.label===label))
assert(order.every((r,i)=>r && (!i || BigInt(r.block)>BigInt(order[i-1].block))))
assert(order.slice(2).every(r=>r.to.toLowerCase()===z))
assert.equal(order[0].to.toLowerCase(),t)
assert.equal(order[1].to.toLowerCase(),t)
const stages=rows.flatMap(x=>x.events.map(e=>e.stage))
assert.deepEqual(stages.slice(-3),[4,3,5])
const read=(functionName,args)=>bsc.readContract({abi,address:z,functionName,args})
assert.equal((await read('rounds',[id]))[1],5)
assert.equal(await read('discharged',[id,0n]),true)
assert.equal(await bsc.readContract({address:token,abi:erc20Abi,functionName:'balanceOf',args:[t]}),1000000n)
fs.writeFileSync(dir+'verified.json',JSON.stringify({id,source,delivery,wrap,stages,discharged:true},null,2))

