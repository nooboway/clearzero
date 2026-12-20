import fs from 'node:fs'
const root='evidence/engineering-optimization/rc2/'
const rows=[]
for(const file of fs.readdirSync(root).filter(f=>/^(control|baseline|normal(?:retry)?|limited).*-(cold|warm[2-5]?)\.json$/.test(f)).sort()){
 const m=JSON.parse(fs.readFileSync(root+file)),n=m.net
 const group=re=>n.filter(x=>re.test(x.path))
 const sum=a=>a.reduce((s,r)=>s+(r.bytes??0),0)
 const span=a=>a.length&&a.every(r=>r.ms!==undefined)?Math.max(...a.map(r=>r.at+r.ms))-Math.min(...a.map(r=>r.at)):null
 const s3=group(/amazonaws/),wasm=group(/wasm.base64/),proof=group(/input-proof/)
 const requests=s3.filter(r=>r.range)
 rows.push({file,dom:m.dom,fcp:m.paint?.find(x=>x[0]==='first-contentful-paint')?.[1],success:Boolean(m.engine),ready:m.engine?m.ready:null,...m.engine,jsBytes:sum(group(/\.js$/).filter(r=>!r.path.includes('wasm.base64'))),wasmBytes:sum(wasm),wasmSpan:span(wasm),wasmCalls:m.wasm,manifest:span(group(/fhe-manifest/)),s3:s3.length,ranges:requests.length,key:span(s3.filter(r=>r.path.includes('public_key')||r.range==='bytes=0-33017')),crs:span(s3.filter(r=>r.range&&r.range!=='bytes=0-33017')),rpc:group(/sepolia/).map(x=>x.ms),kms:m.engine?m.engine.verifiedMs-m.engine.verificationStartMs:null,preRequest:m.beforeRelayer,relayer:span(proof),proof:m.proof,error:m.error})
}
function stats(a){
 a=a.filter(Number.isFinite).sort((a,b)=>a-b)
 const k=a.length
 return k?{n:k,min:a[0],median:(a[Math.floor(k/2)]+a[Math.floor((k-1)/2)])/2,max:a.at(-1)}:null
}
const summary={}
for(const pass of ['cold','warm']){
 const a=rows.filter(r=>r.file.startsWith('normal')&&r.file.includes('-'+pass))
 summary[pass]={attempts:a.length,ready:stats(a.filter(r=>r.source===(pass==='cold'?'official':'cache')).map(r=>r.ready)),proof:stats(a.map(r=>r.proof))}
}
summary.transportControlWarm=stats(rows.filter(x=>x.file.startsWith('control-')&&x.source==='cache'&&x.s3===0).map(x=>x.ready))
console.log(JSON.stringify({unit:'ms except bytes and counts',summary,rows},null,2))
