import {chromium} from 'playwright-core'
import fs from 'node:fs'
const [base,label,n='1']=process.argv.slice(2)
const dir='evidence/engineering-optimization/rc2/'
if(!/^[a-z0-9-]+$/.test(label))throw Error()
for(let i=1;i<=Number(n);i++){
const browser=await chromium.launch({args:process.argv.includes('--http1')?['--disable-http2']:[],channel:'chrome'})
try{
const page=await browser.newPage()
const c=await page.context().newCDPSession(page)
await c.send('Network.enable')
if(label.includes('limited'))await c.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:625000,uploadThroughput:125000})
await page.addInitScript(()=>{
 window.wasmTimes=[]
 for(const key of ['compile','instantiate','compileStreaming','instantiateStreaming']){
 const fn=WebAssembly[key]
 WebAssembly[key]=async(...a)=>{const start=performance.now();try{return await fn(...a)}finally{window.wasmTimes.push([key,start,performance.now()-start])}}
 }
})
for(const pass of ['cold','warm',...(process.argv.includes('--repeat')?['warm2','warm3','warm4','warm5']:[])]){
 const start=Date.now(),net=[],ids=new Map()
 const req=e=>{const u=new URL(e.request.url);if(!u.protocol.startsWith('http'))return
 const r={path:u.host+u.pathname.replace(/(input-proof\/)[a-f0-9-]{36}/gi,'$1[redacted]'),range:e.request.headers.Range,at:Date.now()-start};net.push(r);ids.set(e.requestId,r)}
 const end=e=>{const r=ids.get(e.requestId);if(r)Object.assign(r,{ms:Date.now()-start-r.at,bytes:e.encodedDataLength})}
 const resp=e=>{const r=ids.get(e.requestId);if(r)Object.assign(r,{encoding:e.response.headers['content-encoding'],status:e.response.status})}
 const events={'Network.requestWillBeSent':req,'Network.loadingFinished':end,'Network.responseReceived':resp}
 for(const [k,f] of Object.entries(events))c.on(k,f)
 const m={base,i,pass,net,http1:process.argv.includes('--http1')}
 try{
 await page.goto(base,{waitUntil:'domcontentloaded',timeout:140000})
 m.dom=Date.now()-start
 await page.click('#trial summary')
 m.click=Date.now()-start
 for(let attempt=0;attempt<(pass==='cold'&&process.argv.includes('--recover')?5:1);attempt++){
 if(attempt)await page.waitForTimeout(5000)
 await page.click('#prime')
 await page.waitForFunction(()=>!document.querySelector('#prime').disabled&&document.querySelector('#prime').textContent.includes('Refresh'),null,{timeout:500000})
 if(await page.getAttribute('#parameters','data-metrics'))break
 ;(m.interruptions??=[]).push([Date.now()-start,await page.innerText('#parameters')])
 }
 m.ready=Date.now()-start-m.click
 m.engine=JSON.parse(await page.getAttribute('#parameters','data-metrics'))
 if(!m.engine)throw Error(await page.innerText('#parameters'))
 if(i===1&&(pass==='cold'||pass==='warm')){
 const t=Date.now()
 await page.click('#prepare')
 await page.waitForFunction(()=>/Inputs ready|Initialization:/.test(document.querySelector('#trace').textContent),null,{timeout:120000})
 if(!(await page.innerText('#trace')).includes('Inputs ready'))throw Error('proof failed')
 m.proof=Date.now()-t
 m.beforeRelayer=net.find(r=>r.path.endsWith('/input-proof'))?.at-(t-start)
 }
 }catch(e){m.error=e.message.slice(0,130)}
 finally{
 for(const [k,f] of Object.entries(events))c.off(k,f)
 m.wasm=await page.evaluate(()=>window.wasmTimes).catch(()=>[])
 m.paint=await page.evaluate(()=>performance.getEntriesByType('paint').map(e=>[e.name,e.startTime])).catch(()=>[])
 fs.writeFileSync(dir+label+'-'+i+'-'+pass+'.json',JSON.stringify(m,null,2),{flag:'wx'})
 console.log(i,pass,m.ready,m.engine,m.proof,m.error)
 }
 if(pass==='warm'&&!m.engine)break
}
}finally{await browser.close()}
}
