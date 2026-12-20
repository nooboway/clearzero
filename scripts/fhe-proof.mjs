import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const browser=await chromium.launch({channel:'chrome',headless:true})
const base=process.argv[2]
try{
const page=await browser.newPage()
let metrics
page.on('request',req=>{
 const url=new URL(req.url())
 if(url.host.endsWith('amazonaws.com'))metrics.storage++
 if(url.pathname==='/v2/input-proof')metrics.relayerAt=Date.now()-metrics.start
})
for(const pass of ['cold','warm']){
 metrics={pass,base,start:Date.now(),storage:0}
 await page.goto(base,{waitUntil:'domcontentloaded',timeout:70000})
 metrics.render=Date.now()-metrics.start
 await page.click('#trial summary')
 await page.click('#prime')
 await page.waitForFunction(()=>!document.querySelector('#prime').disabled&&document.querySelector('#prime').textContent.includes('Refresh'),null,{timeout:360000})
 metrics.prepared=Date.now()-metrics.start
 metrics.details=await page.locator('#parameters').evaluate(el=>JSON.parse(el.dataset.metrics))
 assert.equal(metrics.details.source,pass==='cold'?'official':'cache')
 await page.click('#prepare')
 await page.waitForFunction(()=>/Inputs ready|Initialization:/.test(document.querySelector('#trace').textContent),null,{timeout:120000})
 assert((await page.innerText('#trace')).includes('Inputs ready'))
 metrics.proofReady=Date.now()-metrics.start
 assert(metrics.relayerAt>metrics.prepared)
 console.log(JSON.stringify(metrics))
 fs.appendFileSync('evidence/fhe-delivery/production-proof.ndjson',JSON.stringify(metrics)+'\n')
}
}finally{await browser.close()}
