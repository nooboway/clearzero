import {chromium} from 'playwright-core'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const profile=fs.mkdtempSync('.local/fhe-benchmark-')
const base='https://clearzero-bsc-4e80713f.vercel.app/?wasm=external'
for(const pass of ['cold','reload-no-http-cache','restart']){
 const ctx=await chromium.launchPersistentContext(profile,{channel:'chrome',headless:true})
 try{
 const p=await ctx.newPage(),cdp=await ctx.newCDPSession(p)
 await cdp.send('Network.enable')
 if(pass==='reload-no-http-cache')await cdp.send('Network.clearBrowserCache')
 const start=Date.now()
 await p.goto(base,{waitUntil:'domcontentloaded',timeout:60000})
 const begin=Date.now()
 await p.click('#prime')
 await p.waitForFunction(()=>!document.querySelector('#prime').disabled&&document.querySelector('#prime').textContent.includes('Refresh'),null,{timeout:360000})
 const stats=await p.locator('#parameters').evaluate(el=>JSON.parse(el.dataset.metrics||'null'))
 const row={base,pass,start,render:begin-start,prepare:Date.now()-begin,stats,resources:await p.evaluate(()=>performance.getEntriesByType('resource').filter(x=>/tfhe|kms_lib|crypto-/.test(x.name)).map(x=>[new URL(x.name).pathname,Math.round(x.duration),x.transferSize]))}
 console.log(JSON.stringify(row))
 fs.appendFileSync('evidence/fhe-delivery/restart.ndjson',JSON.stringify(row)+'\n')
 assert.equal(stats?.source,pass==='cold'?'official':'cache')
 }finally{await ctx.close()}
}
