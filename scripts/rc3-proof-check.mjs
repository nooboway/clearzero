import {trial} from './rc3-run.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const dir='evidence/rc3-implementation/'
const read=f=>JSON.parse(fs.readFileSync(dir+f))
const verified=fs.readdirSync(dir).filter(f=>/^rc3-(cold|seed)-.*json$/.test(f)).find(f=>read(f).ok&&read(f).details.saved)
assert(verified,'Verified profile required')
const profile='.local/compare-rc3-'+verified.split('-').at(-1).split('.')[0]
assert(fs.existsSync(profile))
const commit=read('release.json').commit
for(let i=1;i<=2;i++){
 await trial('proof-'+i,'https://clearzero-rc3-lab-964acfe.vercel.app/',async(page,t)=>{
 await page.click('#startLive')
 await page.waitForFunction(()=>!document.querySelector('#prime').disabled&&document.querySelector('#prime').textContent.includes('Refresh'),null,{timeout:450000})
 t.details=JSON.parse(await page.getAttribute('#parameters','data-metrics'))
 assert(t.details)
 await page.click('#trial summary')
 await page.evaluate(()=>{
 const el=document.querySelector('#trace')
 new MutationObserver(()=>{
 if(el.textContent.includes('Runtime ready, verifying key and encrypting'))window.startProof??=performance.now()
 if(el.textContent.includes('Inputs ready.'))window.endProof??=performance.now()
 }).observe(el,{childList:true,subtree:true,characterData:true})
 })
 const start=Date.now()
 // Prepare only. Never invoke the funding or transaction controls.
 await page.click('#prepare')
 await page.waitForFunction(()=>window.endProof||document.querySelector('#trace').textContent.includes('Initialization:'),null,{timeout:120000})
 t.userWait=Date.now()-start
 t.encryptAndProve=await page.evaluate(()=>Math.round(window.endProof-window.startProof))
 assert(t.encryptAndProve>0)
 assert(t.net.some(r=>r.method==='POST'&&r.resource.endsWith('/input-proof')))
 },{dir,commit,profile,pass:'proof-only',navigation:100000})
}
