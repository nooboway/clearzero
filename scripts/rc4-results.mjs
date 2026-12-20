import fs from 'node:fs'
import assert from 'node:assert/strict'
import {join} from 'node:path'
const dir=process.env.RC4_OUTPUT||'evidence/rc4'
const read=name=>fs.readFileSync(join(dir,name),'utf8')
const stat=values=>{
 const v=values.filter(Number.isFinite).sort((a,b)=>a-b)
 if(!v.length)return null
 return [v[0],(v[Math.floor(v.length/2)]+v[Math.floor((v.length-1)/2)])/2,v.at(-1)]
}
const summary={},trials=[]
for(const key of ['base','rc2','rc3','rc4'])for(const pass of ['cold','warm','proof']){
 const number=pass==='proof'?2:5,limit={cold:60000,warm:15000,proof:30000}[pass]
 const group=[]
 for(let i=1;i<=number;i++){
  const name=[key,pass,i].join('-')
  const t=JSON.parse(read(name+'.json'))
  assert.equal(t.name,name)
  assert.equal(t.transport,'default')
  const d=t.details
  const ranges=t.net.filter(x=>x.method==='GET'&&x.resource.includes('.amazonaws.com/'))
  const failures=t.net.filter(x=>x.failed||x.status>=400).map(x=>x.failed||x.status)
  const completed=ranges.filter(x=>x.status===206&&Number.isFinite(x.elapsed))
  const span=completed.length?Math.round(Math.max(...completed.map(x=>1000*x.start+x.elapsed))-Math.min(...ranges.map(x=>1000*x.start))):null
  const requests=t.net.filter(x=>x.resource.endsWith('/input-proof'))
  const proof=pass==='proof'
  const duration=proof?t.encryptAndProve:t.ready
  if(t.ok){
   assert(duration>0&&d.verifiedMs>=d.verificationStartMs)
   assert.equal(d.source,pass==='cold'?'official':'cache')
   if(pass!=='cold')assert.equal(ranges.length,0)
   if(proof){
    assert(requests.some(x=>x.method==='POST'&&x.status===202))
    assert(requests.some(x=>x.method==='GET'&&x.status===200))
   }else assert.equal(t.preIntentRequests,0)
  }
  const row={name,ok:t.ok,error:t.error,failures,sessionMs:Date.parse(t.end)-Date.parse(t.start),
   domMs:t.domMs,visibleMs:proof?t.userWait:t.ready,operationMs:duration,within:t.ok&&duration<=limit,
   source:d?.source,s3:ranges.length,rangeSpanMs:span,retries:ranges.length-new Set(ranges.map(x=>x.resource+'|'+x.range)).size,
   wasmResourcesMs:t.net.filter(x=>x.resource.includes('.wasm.base64-')).map(x=>x.elapsed),
   importMs:d?.importMs,initMs:d?.initMs,parametersMs:d?.parametersMs,
   verificationMs:d?d.verifiedMs-d.verificationStartMs:null,verifiedMs:d?.verifiedMs,
   longTasks:t.browser?.long?.length,heapAfter:t.after?.JSHeapUsedSize,proofHTTP:requests.map(x=>[x.method,x.status])}
  trials.push(row)
  group.push(row)
 }
 const ok=group.filter(x=>x.ok)
 const metrics=Object.fromEntries(['operationMs','visibleMs','rangeSpanMs','importMs','initMs','parametersMs','verificationMs','verifiedMs','sessionMs'].map(k=>[k,stat(ok.map(x=>x[k]))]))
 const result=summary[key+'-'+pass]={attempts:number,verified:ok.length,met:group.filter(x=>x.within).length,retries:group.reduce((n,x)=>n+x.retries,0),...metrics}
 console.log(key,pass,result.verified,result.met,result.retries,JSON.stringify(result.operationMs),JSON.stringify(result.visibleMs))
}
const rows=read('worker.ndjson').trim().split(/\r?\n/).map(JSON.parse)
for(const mode of ['page','worker']){
 const all=rows.filter(x=>x.mode===mode)
 assert.equal(all.length,5)
 const ok=all.filter(x=>x.chain===97&&!x.error)
 const report={attempted:all.length,initialized:ok.length,total:stat(ok.map(x=>x.total)),gap:stat(ok.map(x=>x.gap)),longMs:stat(ok.map(x=>x.tasks.reduce((a,b)=>a+b,0))),heap:stat(ok.map(x=>x.heap))}
 summary[mode]=report
 console.log(mode,report)
}
const result=JSON.stringify({units:'milliseconds and bytes, [min, median, max] for successes',summary,trials},null,2)+'\n'
const dest=join(dir,'results.json')
if(fs.existsSync(dest))assert.equal(read('results.json').replaceAll('\r\n','\n'),result)
else fs.writeFileSync(dest,result,{flag:'wx'})
