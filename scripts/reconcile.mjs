import {createPublicClient,http,formatEther,parseEventLogs} from 'viem'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {price} from './hcu.mjs'
const dir='evidence/hardening/'
const load=file=>JSON.parse(fs.readFileSync(file))
const list=name=>fs.existsSync(dir+name+'.ndjson')?fs.readFileSync(dir+name+'.ndjson','utf8').trim().split('\n').filter(Boolean).map(s=>JSON.parse(s)):[]
const save=(name,v)=>fs.writeFileSync(dir+name+'.json',JSON.stringify(v,(_,x)=>typeof x==='bigint'?String(x):x,2))
const clients=load('preflight.json').rows.map(({url})=>createPublicClient({transport:http(url,{retryCount:2,timeout:10000})}))
const {abi}=load('artifacts/contracts/ClearZero.sol/ClearZero.json')
for(const c of clients)assert.equal(await c.getChainId(),97)
const out=fs.existsSync(dir+'checked.json')&&!process.argv.includes('refresh')?load(dir+'checked.json'):{}
const prior=[...new Set([...Object.keys(load('evidence/receipts.json')),...fs.readdirSync('evidence').filter(s=>s.startsWith('0x')).map(s=>s.split('.')[0])])]
const hashes=()=>[...new Set([...prior,...['funding','broadcast','browser'].flatMap(n=>list(n).map(x=>x.hash))])]
async function verify(hash){
 const pair=await Promise.all(clients.map(async c=>{
 
 const tx=await c.getTransaction({hash})
 let r
 try{r=await c.getTransactionReceipt({hash})}catch(error){
 if(!/not be found/.test(error.shortMessage??''))throw error
 try{const batch=await c.getBlockReceipts({blockNumber:tx.blockNumber});r=batch.find(r=>r.transactionHash===hash)}catch{}
 }
 if(!r)return {txOnly:true,blockHash:tx.blockHash,from:tx.from,to:tx.to,value:tx.value,nonce:tx.nonce}
 
 const {blockNumber,blockHash,gasUsed,effectiveGasPrice,status,from,to}=r
 const {value,nonce}=tx
 const {globalHCU,maxHCUDepth}=price(r)
 const events=parseEventLogs({abi,logs:r.logs,eventName:'Status'}).map(e=>e.args)
 return {blockNumber,blockHash,gasUsed,effectiveGasPrice,status,from,to,value,nonce,events,globalHCU,maxHCUDepth}
 }))
 
 const primary=pair.find(x=>!x.txOnly)
 assert.ok(primary,'No receipt')
 for(const other of pair)if(other.txOnly){
 for(const k of ['blockHash','from','to','value','nonce'])assert.equal(other[k],primary[k])
 }else assert.deepEqual(primary,other)
 assert.equal(primary.status,'success')
 out[hash]={...primary,receiptProviders:pair.filter(x=>!x.txOnly).length,transactionProviders:2}
}
for(let n=0;n<(process.argv.includes('watch')?90:1);n++){
 const missing=hashes().filter(h=>!out[h])
 for(let i=0;i<missing.length;i+=2){
 await Promise.all(missing.slice(i,i+2).map(h=>verify(h).catch(e=>console.log(h,e.shortMessage??e.message.slice(0,80)))))
 save('checked',out)
 }
 console.log('Checked',Object.keys(out).length,hashes().length)
 if(!process.argv.includes('watch')||list('completed').length===3&&list('browser').length>=41&&hashes().every(h=>out[h]))break
 await new Promise(r=>setTimeout(r,7000))
}
assert.ok(hashes().every(h=>out[h]))
if(process.argv.includes('partial'))process.exit(0)
const participants=[...load(dir+'capacity.json').all,...list('funding').map(x=>x.to)]
let total=0n,fees=0n
const ledger=[]
for(const address of participants){
 const is=x=>x?.toLowerCase()===address.toLowerCase()
 const sent=Object.values(out).filter(r=>is(r.from))
 const received=Object.values(out).filter(r=>is(r.to))
 const amount=rs=>rs.reduce((s,r)=>s+BigInt(r.value),0n)
 const fee=sent.reduce((s,r)=>s+BigInt(r.gasUsed)*BigInt(r.effectiveGasPrice),0n)
 const pair=await Promise.all(clients.map(async c=>Promise.all([c.getBalance({address}),c.getTransactionCount({address})])))
 assert.deepEqual(pair[0],pair[1])
 const [balance,nonce]=pair[0]
 assert.equal(nonce,sent.length)
 assert.equal(amount(received)-amount(sent)-fee,balance)
 fees+=fee;total+=balance
 ledger.push({address,nonce,inbound:formatEther(amount(received)),outbound:formatEther(amount(sent)),gasCost:formatEther(fee),balance:formatEther(balance)})
}
assert.equal(total+fees,10n**17n)
save('ledger',{fees:formatEther(fees),remaining:formatEther(total),ledger})
