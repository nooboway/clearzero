import fs from 'node:fs'
const path='evidence/rc3-delivery/'
const inputs=fs.readdirSync(path).filter(x=>x.endsWith('.json')&&!['comparison.json','history.json','discovery.json'].includes(x)).map(x=>JSON.parse(fs.readFileSync(path+x))).filter(x=>x.net)
const round=n=>Number.isFinite(n)?+n.toFixed(2):null
const delta=(a,b)=>a==null||b==null?null:round(a-b)
function traffic(a){
 const completed=a.filter(x=>x.elapsed!=null)
 const seen=new Set()
 let retries=0
 for(const x of a){
 const id=x.resource+'-'+x.range
 if(seen.has(id))retries++
 seen.add(id)
 }
 const span=completed.length?round(1000*(Math.max(...completed.map(r=>r.start+r.elapsed/1000))-Math.min(...a.map(r=>r.start)))):null
 const bytes=completed.reduce((s,x)=>s+x.bytes,0)
 return {requests:a.length,completed:completed.length,bytes,span,observedMbps:span&&bytes?round(.008*bytes/span):null,duplicates:retries,failed:a.filter(x=>x.failed).length,unfinished:a.length-completed.length,protocols:[...new Set(a.map(x=>x.protocol).filter(Boolean))],ttfb:a.map(x=>round(x.ttfb)),connect:a.map(x=>round(x.connect))}
}
const rows=inputs.sort((a,b)=>a.start.localeCompare(b.start)).map(t=>{
 const group=re=>traffic(t.net.filter(x=>re.test(x.resource)))
 const mark=name=>t.browser?.events?.find(x=>x[0]===name)?.[1]
 const get=(re)=>t.net.filter(x=>re.test(x.resource))
 const proof=get(/input-proof/).filter(x=>x.method!=='OPTIONS')
 const first=proof[0],last=proof.at(-1)
 const win=first&&last?.elapsed?round(1000*(last.start-first.start)+last.elapsed):null
 const totalProof=delta(mark('proof'),mark('ready'))
 const a={name:t.name,start:t.start,ok:t.ok,error:t.error,dom:t.domMs,paint:t.browser?.paint?.find(x=>x[0]==='first-contentful-paint')?.[1],elapsed:t.ready,ready:t.ok?(round(mark('ready'))??t.ready):null,source:t.details?.source??t.browser?.pair,importMs:round(t.details?.importMs??t.browser?.importMs),runtimeMs:round(t.details?.initMs??mark('runtime')),verificationMs:delta(t.details?.verifiedMs??mark('verified'),t.details?.verificationStartMs??mark('client')),proofMs:totalProof,relayerWindow:win,localPlusValidation:delta(totalProof,win),hash:t.browser?.hash,wasm:t.browser?.wasm,taskSeconds:delta(t.after?.TaskDuration,t.before?.TaskDuration),heapEnd:t.after?.JSHeapUsedSize,maxLongTask:Math.max(0,...(t.browser?.long||[]).map(x=>x[1])),all:traffic(t.net)}
 for(const [k,re] of Object.entries({key:/PublicKey\//,crs:/CRS\//,s3:/amazonaws/,rpc:/sepolia/,manifest:/fhe-manifest/,app:/app\.js/,sdk:/crypto-|rc3-minimal/,modules:/tfhe-|kms_lib-/,binary:/wasm\.base64|\.wasm$/,relay:/input-proof/}))a[k]=group(re)
 return a
})
fs.writeFileSync(path+'comparison.json',JSON.stringify(rows,null,2))
for(const x of rows)console.log(x.name,x.ok,x.ready,x.elapsed,x.s3.requests,x.s3.completed,x.verificationMs,x.proofMs)
