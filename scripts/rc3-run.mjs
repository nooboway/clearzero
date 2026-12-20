import fs from 'node:fs'
import os from 'node:os'
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
import {execFileSync} from 'node:child_process'
const dir='evidence/rc3-delivery/'
const roots={base:'https://clearzero-bsc-4e80713f.vercel.app',rc2:'https://clearzero-rc2-0ebe026.vercel.app'}
const manifest=JSON.parse(fs.readFileSync('evidence/fhe-delivery/manifest.json'))
const commits={base:'46acad05edcb7867e3dfc624ae08823ec0d980d4',rc2:'f8d6eb4c457985bc82d71ff661790198758acafc'}
export async function trial(name,origin,work,opts={}){
 const file=(opts.dir??dir)+name+'.json'
 assert(!fs.existsSync(file),name)
 const t={name,origin,app:opts.commit??commits[Object.keys(roots).find(k=>origin.startsWith(roots[k]))]??'local RC2 diagnostic',os:[os.type(),os.release(),os.arch()],cpu:os.cpus()[0].model,cores:os.cpus().length,available:os.freemem(),sdk:'0.14.9',revision:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),start:new Date().toISOString(),profile:opts.profile?'persistent '+opts.pass:'empty',transport:opts.h1?'http1-control':'default',network:'unshaped shared workstation',net:[]}
 const config={channel:'chrome',headless:true,args:opts.h1?['--disable-http2']:[]}
 const b=opts.profile?await chromium.launchPersistentContext(opts.profile,config):await chromium.launch(config)
 try{
 t.version=opts.profile?b.browser()?.version():b.version()
 const page=await b.newPage()
 t.chrome=await page.evaluate(()=>navigator.userAgent)
 const c=await page.context().newCDPSession(page)
 await c.send('Network.enable')
 await c.send('Performance.enable')
 const ids=new Map()
 c.on('Network.requestWillBeSent',e=>{
 const u=new URL(e.request.url)
 if(!u.protocol.startsWith('http'))return
 const r={resource:u.host+u.pathname.replace(/(input-proof).*/,'$1').replace(/0x[a-f0-9]{40,}/ig,'[id]'),method:e.request.method,range:e.request.headers.Range??e.request.headers.range,start:e.timestamp}
 ids.set(e.requestId,r);t.net.push(r)
 })
 c.on('Network.requestServedFromCache',e=>{const r=ids.get(e.requestId);if(r)r.browserCache=true})
 c.on('Network.responseReceived',e=>{
 const r=ids.get(e.requestId),a=e.response,q=a.timing
 if(!r)return
 Object.assign(r,{status:a.status,protocol:a.protocol,encoded:a.headers['content-encoding'],disk:a.fromDiskCache,worker:a.fromServiceWorker,cache:a.headers['x-vercel-cache'],head:e.timestamp,ttfb:q?.receiveHeadersStart>0?q.receiveHeadersStart:null,connect:q?.connectStart>=0?q.connectEnd-q.connectStart:null})
 })
 c.on('Network.loadingFinished',e=>{
 const r=ids.get(e.requestId);if(!r)return
 r.elapsed=Math.round(1000*(e.timestamp-r.start))
 r.bodyMs=r.head?Math.round(1000*(e.timestamp-r.head)):null
 r.bytes=e.encodedDataLength
 r.Mbps=r.bytes>0&&r.elapsed>0?r.bytes*.008/r.elapsed:null
 })
 c.on('Network.loadingFailed',e=>{const r=ids.get(e.requestId);if(r)r.failed=e.errorText})
 await page.addInitScript(()=>{
 window.diagnostic={wasm:[],hash:[],long:[],events:[]}
 new PerformanceObserver(l=>diagnostic.long.push(...l.getEntries().map(x=>[x.startTime,x.duration]))).observe({type:'longtask',buffered:true})
 for(const [obj,keys] of [[WebAssembly,['compile','instantiate','compileStreaming','instantiateStreaming']],[crypto.subtle,['digest']]]){
 for(const k of keys){
 const fn=obj[k].bind(obj)
 obj[k]=async(...a)=>{const start=performance.now();try{return await fn(...a)}finally{
 const row=[k,start,performance.now()-start]
 if(k!=='digest')diagnostic.wasm.push(row)
 else if(a[1]?.byteLength>32000)diagnostic.hash.push([...row,a[1].byteLength])
 }}
 }
 }
 })
 const metrics=async()=>Object.fromEntries((await c.send('Performance.getMetrics')).metrics.filter(r=>['TaskDuration','ScriptDuration','JSHeapUsedSize'].includes(r.name)).map(r=>[r.name,r.value]))
 const clock=Date.now()
 try{
 await page.goto(origin,{waitUntil:'domcontentloaded',timeout:opts.navigation??65000})
 t.domMs=Date.now()-clock
 t.before=await metrics()
 await work(page,t)
 t.ok=true
 }catch(e){t.ok=false;t.error=e.message.split('\n')[0].replace(/https?:\/\/\S+/g,'[url]').slice(0,160)}
 t.after=await metrics().catch(()=>null)
 t.browser=await page.evaluate(()=>({...window.diagnostic,paint:performance.getEntriesByType('paint').map(e=>[e.name,e.startTime])})).catch(()=>null)
 }finally{
 await b.close()
 t.end=new Date().toISOString()
 fs.writeFileSync(file,JSON.stringify(t,null,2),{flag:'wx'})
 console.log(name,t.ok,t.error,t.ready,t.net.length)
 }
}
export async function app(page,t){
 const start=Date.now()
 try{
 await page.click('#prime',{timeout:8000})
 await page.waitForFunction(()=>!document.querySelector('#prime').disabled&&document.querySelector('#prime').textContent.includes('Refresh'),null,{timeout:120000})
 t.details=JSON.parse(await page.getAttribute('#parameters','data-metrics'))
 if(!t.details)throw Error(await page.innerText('#parameters'))
 }finally{t.ready=Date.now()-start}
}
if(process.argv[1].endsWith('rc3-run.mjs')){
 for(const name of process.argv.slice(2)){
 const [site,transport,kind]=name.split('-')
 await trial(name,roots[site]+(kind==='external'?'/?wasm=external':'/'),app,{h1:transport==='h1'})
 }
}
