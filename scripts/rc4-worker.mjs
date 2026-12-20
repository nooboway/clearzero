// Loopback runtime-only A/B. Serve only pinned, hash-checked JS chunks.
import fs from 'node:fs'
import http from 'node:http'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'
const {files}=JSON.parse(fs.readFileSync('evidence/rc3-implementation/release.json'))
const modules=new Map()
for(const [name,hash] of Object.entries(files)){
 if(!name.endsWith('.js'))continue
 const data=fs.readFileSync('public-demo/'+name)
 assert.equal(createHash('sha256').update(data).digest('hex'),hash,name)
 modules.set('/'+name,data)
}
const entry=[...modules.keys()].find(k=>k.startsWith('/crypto-'))
assert(entry)
const code=`async function run(){
 const start=performance.now()
 const sdk=await import('${entry}')
 const imported=performance.now()
 sdk.setFhevmRuntimeConfig({singleThread:true})
 await sdk.initFhevmRuntime()
 return {importMs:imported-start,initMs:performance.now()-imported,chain:sdk.chain.id}
}`
const server=http.createServer((req,res)=>{
 if(req.url==='/')return res.end('<!doctype html><title>Runtime control</title>')
 res.setHeader('Content-Type','text/javascript')
 if(req.url==='/worker.js')return res.end(code+';run().then(x=>postMessage(x)).catch(e=>postMessage({error:e.message}))')
 if(req.url==='/control.js')return res.end(code+';window.run=run')
 if(!modules.has(req.url))res.statusCode=404
 res.end(modules.get(req.url))
})
const results=[]
const path=process.argv[2]||'evidence/rc4/worker.ndjson'
const fd=fs.openSync(path,'wx')
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
try{
 for(let i=0;i<5;i++)for(const mode of i%2?['worker','page']:['page','worker']){
 const browser=await chromium.launch({channel:'chrome',headless:true})
 const row={i,mode,entry,chrome:browser.version(),time:new Date()}
 try{
 const page=await browser.newPage()
 await page.goto('http://127.0.0.1:'+server.address().port)
 await page.addScriptTag({url:'/control.js'})
 Object.assign(row,await page.evaluate(async mode=>{
 const tasks=[]
 const obs=new PerformanceObserver(l=>tasks.push(...l.getEntries().map(x=>x.duration)))
 obs.observe({type:'longtask'})
 let last=performance.now(),gap=0,worker
 const tick=()=>{const now=performance.now();gap=Math.max(gap,now-last);last=now}
 const interval=setInterval(tick,16)
 const before=performance.memory.usedJSHeapSize,start=performance.now()
 const result=await Promise.race([mode==='page'?window.run():new Promise(resolve=>{
 worker=new Worker('/worker.js',{type:'module'})
 worker.onmessage=e=>resolve(e.data)
 worker.onerror=e=>resolve({error:e.message})
 }),new Promise(resolve=>setTimeout(()=>resolve({error:'timeout'}),30000))])
 const total=performance.now()-start
 tick()
 await new Promise(resolve=>setTimeout(resolve,100))
 clearInterval(interval)
 obs.disconnect()
 const heap=performance.memory.usedJSHeapSize
 worker?.terminate()
 return {total,tasks,gap,before,heap,...result}
 },mode))
 }catch(e){row.error=e.message.split('\n')[0]}
 finally{await browser.close()}
 results.push(row)
 fs.writeSync(fd,JSON.stringify(row)+'\n')
 console.log(mode,row.total,row.error)
 }
}finally{fs.closeSync(fd);server.close()}
assert(results.every(r=>!r.error&&r.chain===97))
