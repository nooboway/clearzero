import fs from 'node:fs'
const dir='evidence/rc3-implementation/'
function stats(values){
 const a=values.filter(Number.isFinite).sort((a,b)=>a-b)
 if(!a.length)return null
 const k=Math.floor(a.length/2)
 return {min:a[0],median:(a[k]+a[Math.floor((a.length-1)/2)])/2,max:a.at(-1)}
}
const rows=fs.readdirSync(dir).filter(f=>/^(base|rc2|rc3)-(cold|warm|repeat|seed)-.*\.json$/.test(f)).map(file=>{
 const t=JSON.parse(fs.readFileSync(dir+file)),d=t.details
 const [candidate,pass]=file.split('-')
 const ranges=t.net.filter(x=>x.method==='GET'&&x.resource.includes('.amazonaws.com/'))
 const identities=new Set(ranges.map(r=>r.resource+'|'+r.range))
 const complete=ranges.filter(r=>r.status===206&&r.elapsed!=null)
 const origin=Math.min(...ranges.map(r=>r.start))
 const last=Math.max(...complete.map(r=>r.start+r.elapsed/1000))
 const failed=t.error||''
 const ok=t.ok&&d?.source===(['warm','repeat'].includes(pass)?'cache':'official')&&(!['warm','repeat'].includes(pass)||!ranges.length)
 let category=ok?'verified':!t.domMs?'navigation':/storage|range/.test(failed)?'public storage':/verification|KMS/.test(failed)?'verification':/WASM|import|module|engine initialization/.test(failed)?'runtime':/timed out|timeout/i.test(failed)?'deadline':'other'
 if(!ok&&failed.includes('signal timed out'))category=ranges.length?'pair deadline':'manifest deadline'
 if(!ok&&failed.includes('ERR_NAME_NOT_RESOLVED'))category='DNS'
 if(!ok&&t.net.some(r=>r.resource.endsWith('/app.js')&&r.failed))category='application JS'
 if(!ok&&failed.includes('ERR_NETWORK_CHANGED'))category='network changed'
 const target=pass==='cold'?60000:['warm','repeat'].includes(pass)?15000:null
 const intent=t.attempts?.[0]?.mark?.intent
 const end=t.attempts?.at(-1)?.mark?.end
 return {file,candidate,pass,start:t.start,ok:!!ok,category,within:!!(ok&&target&&t.ready<=target),dom:t.domMs??null,
 firstPaint:t.browser?.paint?.find(x=>x[0]==='first-contentful-paint')?.[1]??null,
 source:d?.source??null,cacheSaved:d?.saved??null,preIntent:t.preIntentRequests??null,requests:ranges.length,retries:ranges.length-identities.size,
 completed:complete.length,observedSpan:Number.isFinite(last-origin)?Math.round(1000*(last-origin)):null,
 bytesReceived:complete.reduce((s,r)=>s+(r.bytes??0),0),
 import:d?.importMs??null,runtime:d?.initMs??null,parameters:d?.parametersMs??null,
 kms:d?d.verifiedMs-d.verificationStartMs:null,engineVerified:d?.verifiedMs??null,
 visibleUntilStop:Number.isFinite(end-intent)?Math.round(end-intent):null,successfulReady:ok?t.ready:null,
 wallMs:Date.parse(t.end)-Date.parse(t.start),error:t.error}
}).sort((a,b)=>a.start.localeCompare(b.start))
const result={}
for(const key of ['base','rc2','rc3'])for(const pass of ['cold','warm','repeat','warmCombined']){
 const a=rows.filter(r=>r.candidate===key&&(pass==='warmCombined'?['warm','repeat'].includes(r.pass):r.pass===pass))
 const histogram={}
 for(const x of a)histogram[x.category]=(histogram[x.category]||0)+1
 result[key+'-'+pass]={attempted:a.length,success:a.filter(x=>x.ok).length,met:a.filter(x=>x.within).length,retries:a.reduce((n,x)=>n+x.retries,0),histogram,readyMs:stats(a.map(x=>x.successfulReady)),visibleStopMs:stats(a.map(x=>x.visibleUntilStop))}
}
fs.writeFileSync(dir+'results.json',JSON.stringify({units:'ms and encoded bytes',result,rows},null,2))
console.table(result)

const table=['# ClearZero — Keep the books private.','','## RC3 benchmark results','','All times are milliseconds. Each successful time measures actual browser intent through readiness. Cold profiles are empty. Warm profiles restart Chrome on a previously verified pair. No launch flags change transport. Warm repeat is a separate complete block after the DNS outage. Combined rows include both blocks. Failures are included in all denominators. Timing statistics use only completed and verified trials. A dash means unavailable, never zero.','','| Series | Verified | Within target | Min | Median | Max | S3 retries | Outcomes |','|---|---:|---:|---:|---:|---:|---:|---|']
for(const [name,x] of Object.entries(result)){
 const v=x.readyMs
 table.push('| '+[name,x.success+'/'+x.attempted,x.met+'/'+x.attempted,v?.min??'—',v?.median??'—',v?.max??'—',x.retries,Object.entries(x.histogram).map(([k,v])=>k+' '+v).join(', ')].join(' | ')+' |')
}
table.push('','## Individual observations','','Intent-to-stop measures user-visible wait from the actual click until verified readiness or a preparation error. No earlier download lead was credited. The verified column is the app’s elapsed time through SDK verification, before final cache persistence. Import and initialization overlap the public-pair path. Do not add overlapping times. The pair column includes the manifest, storage access, retrieval and checksums. The KMS column includes the SDK verification window. Failed runs have request traces even if the application emitted no final metrics. Navigation is measured separately. A missing intent time means no preparation end mark was observed.','','| Trial | Outcome | DOM | Intent to stop | Verified | Import | Init | Pair | KMS | S3 requests / retries | Source |','|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---|')
for(const r of rows)table.push('| '+['['+r.file.replace('.json','')+'](evidence/rc3-implementation/'+r.file+')',r.category,r.dom,r.visibleUntilStop,r.engineVerified,r.import,r.runtime,r.parameters,r.kms,r.requests+' / '+r.retries,r.source].map(v=>v??'—').join(' | ')+' |')
table.push('','See [raw summary](evidence/rc3-implementation/results.json), [comparison and reproduction](RC3-BASELINE-COMPARISON.md) and [proof and release checks](RC3-ACCEPTANCE.md). Each S3 retry counts a repeated object and byte range in one trial. A navigation failure has zero storage requests because the app did not load. The DNS block contributes no valid warm latency samples.','')
fs.writeFileSync('RC3-BENCHMARK-RESULTS.md',table.join('\n'))
