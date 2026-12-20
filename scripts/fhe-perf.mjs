import {chromium} from 'playwright-core'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const base=process.argv[2], dir='evidence/fhe-delivery/'
const browser=await chromium.launch({channel:'chrome',headless:true})
const modes=process.argv.slice(3)
try{
for(const mode of modes){
 const page=await browser.newPage({viewport:{width:mode==='mobile'?390:1366,height:850}})
 const dev=await page.context().newCDPSession(page)
 if(['limited','latency'].includes(mode)){
 await dev.send('Network.enable')
 await dev.send('Network.emulateNetworkConditions',{offline:false,latency:mode==='latency'?350:25,downloadThroughput:mode==='limited'?500000:-1,uploadThroughput:500000})
 }
 let ranges=0,interrupt=mode==='interrupt',blocked=false
 if(interrupt||mode==='reuse')await page.route('https://*.amazonaws.com/**',r=>interrupt||blocked?r.abort():r.continue())
 page.on('request',r=>{if(new URL(r.url()).host.endsWith('amazonaws.com'))ranges++})
 const url=base+(mode==='external'?'/?wasm=external':'/')
 for(const pass of ['cold','warm']){
 ranges=0
 const row={mode,pass,base,at:new Date().toISOString()}
 try{
 const t=Date.now()
 await page.goto(url,{waitUntil:'domcontentloaded',timeout:90000})
 row.navigationMs=Date.now()-t
 await page.waitForFunction(()=>document.querySelector('#selected')?.textContent.includes('official'),null,{timeout:15000})
 const begin=Date.now()
 await page.click('#prime')
 await page.waitForFunction(()=>!document.querySelector('#prime').disabled&&document.querySelector('#prime').textContent.includes('Refresh'),null,{timeout:360000})
 row.wallMs=Date.now()-begin
 row.status=await page.innerText('#parameters')
 row.storageRequests=ranges
 row.metrics=await page.locator('#parameters').evaluate(el=>JSON.parse(el.dataset.metrics||'null'))
 row.resources=await page.evaluate(()=>performance.getEntriesByType('resource').filter(x=>/tfhe|kms_lib|crypto-/.test(x.name)).map(x=>[new URL(x.name).pathname,Math.round(x.duration),x.transferSize]))
 row.overflow=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)
 if(interrupt){assert(!row.metrics);interrupt=false}
 else{
 assert(row.metrics?.saved&&!row.overflow)
 if(pass==='warm'&&mode!=='interrupt')assert(row.metrics.source==='cache'&&ranges===0)
 }
 if(mode==='reuse')blocked=true
 await page.screenshot({path:dir+mode+'-'+pass+'.png'})
 }catch(e){row.failure=e.name;process.exitCode=1}
 console.log(JSON.stringify(row))
 fs.appendFileSync(dir+'performance.ndjson',JSON.stringify(row)+'\n')
 }
 await page.close()
}
}finally{await browser.close()}
