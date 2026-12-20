import fs from 'node:fs'
import assert from 'node:assert/strict'
import {trial} from './rc3-run.mjs'
const dir=(process.env.RC4_OUTPUT || 'evidence/rc4')+'/'
const load=p=>JSON.parse(fs.readFileSync(p))
const sites={
 base:['https://clearzero-bsc-4e80713f.vercel.app','evidence/fhe-delivery/production.json'],
 rc2:['https://clearzero-rc2-0ebe026.vercel.app','evidence/engineering-optimization/rc2/release.json'],
 rc3:['https://clearzero-rc3-lab-964acfe.vercel.app','evidence/rc3-implementation/release.json']
}
fs.mkdirSync(dir,{recursive:true})
const replicate=process.argv.includes('--replicate')
if(replicate){ sites.rc4=sites.rc3;delete sites.base;delete sites.rc2;delete sites.rc3 }
const order=replicate?Array.from({length:5},()=>['rc4']):[['base','rc2','rc3'],['rc3','base','rc2'],['rc2','rc3','base'],['base','rc3','rc2'],['rc2','base','rc3']]
const profile=(key,i)=>'.local/rc4-'+key+'-'+i
async function run(key,pass,i,source=i){
 const [origin,manifest]=sites[key],commit=load(manifest).commit
 const name=key+'-'+(pass==='warm'&&process.argv.includes('--repeat-warm')?'repeat':pass)+'-'+i,path=dir+name+'.json'
 if(fs.existsSync(path))return load(path)
 const fresh=pass!=='warm'
 const folder=profile(key,pass==='seed'?'seed':source)
 assert.equal(fs.existsSync(folder),!fresh,'Choose a fresh profile for '+name)
 await trial(name,origin+'/',async(page,t)=>{
 t.pass=pass;t.sourceTrial=source
 const requests=()=>t.net.filter(r=>/amazonaws|fhe-manifest|crypto-|wasm.base64/.test(r.resource)).length
 if((key==='rc3'||key==='rc4')){
 await page.click('a[href="#case"]')
 await page.click('#case summary')
 assert.match(await page.innerText('#case'),/92.59%/)
 assert.equal(await page.locator('#case a').count(),6)
 }
 t.preIntentRequests=requests()
 assert.equal(t.preIntentRequests,0,'unexpected preparation before intent')
 await page.evaluate(()=>{
 const button=document.querySelector('#prime')
 window.clicks=[]
 document.addEventListener('click',e=>{
 if(e.target.matches('#startLive,#prime'))clicks.push({intent:performance.now()})
 },true)
 new MutationObserver(()=>{
 if(!button.disabled&&clicks.length)clicks.at(-1).end=performance.now()
 }).observe(button,{attributes:true,attributeFilter:['disabled']})
 })
 t.attempts=[]
 for(let a=0;a<(pass==='seed'?3:1);a++){
 const at=Date.now()
 const trigger=(key==='rc3'||key==='rc4')&&!a?'#startLive':'#prime'
 await page.click(trigger,{timeout:10000})
 await page.waitForFunction(()=>window.clicks.at(-1)?.end,null,{timeout:450000})
 const mark=await page.evaluate(()=>window.clicks.at(-1))
 const info=JSON.parse(await page.getAttribute('#parameters','data-metrics'))
 const status=await page.innerText('#parameters')
 const elapsed=Math.round(mark.end-mark.intent)
 t.attempts.push({trigger,status,elapsed,wall:Date.now()-at,mark})
 t.ready=elapsed
 t.details=info
 if(info)break
 }
 if(!t.details)throw Error(t.attempts.at(-1).status)
 assert.equal(t.details.source,fresh?'official':'cache')
 if(!fresh)assert(!t.net.some(r=>r.resource.includes('amazonaws')))
 },{dir,profile:folder,pass,commit,navigation:100000})
 return load(path)
}
for(const [key,[origin,manifest]] of Object.entries(sites)){
 try { const r=await fetch(origin+'/release.json',{redirect:'error',signal:AbortSignal.timeout(90000)})
 assert(r.ok)
 const release=await r.json()
 assert.equal(release.commit,load(manifest).commit)
 assert.deepEqual(release.files,load(manifest).files)
 console.log('verified release',key,release.commit) } catch(e){console.error(key,e.message,e.cause?.code);throw e}
}
const successes=Object.fromEntries(Object.keys(sites).map(k=>[k,[]]))
for(const [i,row] of order.entries())for(const key of row){
 const t=await run(key,'cold',i+1)
 if(t.ok&&t.details.saved)successes[key].push(i+1)
}
for(const key of Object.keys(sites).reverse()){
 if(!successes[key].length){
 const t=await run(key,'seed','seed')
 if(t.ok&&t.details.saved)successes[key].push('seed')
 }
}
for(const [i,row] of order.entries())for(const key of row){
 const ids=successes[key]
 if(ids.length)await run(key,'warm',i+1,ids[i%ids.length])
 else console.log('No verified cache',key)
}
