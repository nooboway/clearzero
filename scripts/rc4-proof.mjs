import {trial} from './rc3-run.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const dir=(process.env.RC4_OUTPUT || 'evidence/rc4')+'/'
const read=f=>JSON.parse(fs.readFileSync(dir+f))
for(const key of process.argv.includes('--replicate')?['rc4']:['base','rc2','rc3']){
const verified=fs.readdirSync(dir).filter(f=>f.startsWith(key+'-')&&/^\w+-(cold|seed)-.*json$/.test(f)).find(f=>read(f).ok&&read(f).details.saved)
if(!verified){console.error('No verified profile',key);process.exitCode=1;continue}
const profile='.local/rc4-'+key+'-'+verified.split('-').at(-1).split('.')[0]
assert(fs.existsSync(profile))
const {app:commit,origin}=read(verified)
for(let i=1;i<=2;i++){
 if(fs.existsSync(dir+key+'-proof-'+i+'.json'))continue
await trial(key+'-proof-'+i,origin,async(page,t)=>{
 await page.click((key==='rc3'||key==='rc4')?'#startLive':'#prime')
 await page.waitForFunction(()=>!document.querySelector('#prime').disabled&&document.querySelector('#prime').textContent.includes('Refresh'),null,{timeout:450000})
 t.details=JSON.parse(await page.getAttribute('#parameters','data-metrics'))
 assert.equal(t.details?.source,'cache')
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
 assert(t.net.some(r=>r.method==='POST'&&r.resource.endsWith('/input-proof')&&r.status>=200&&r.status<300))
 },{dir,commit,profile,pass:'proof-only',navigation:100000})
}
}
