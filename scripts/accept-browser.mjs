import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {guarded} from '../frontend/guard.mjs'
import {createHash} from 'node:crypto'
const base=process.argv[2]||'https://clearzero.test'
const browser=await chromium.launch({channel:'chrome',headless:true})
const release=JSON.parse(fs.readFileSync('public-demo/release.json'))
console.log(new Date().toISOString(),base,release.commit)
try{
for(const width of [1440,390]){
 await Promise.allSettled(['/','/?asset=tidepool','/treasury.html','/funding.html'].map(async path=>{
 const page=await browser.newPage({viewport:{width,height:850}})
 const errors=[],assets=[]
 if(!process.argv[2])await page.route(base+'/**',route=>{
 const file=new URL(route.request().url()).pathname
 return route.fulfill({path:'public-demo'+(file==='/'?'/index.html':file)})
 })
 page.on('pageerror',error=>errors.push(error.message.slice(0,110)))
 page.on('requestfailed',r=>errors.push(new URL(r.url()).pathname+' '+r.failure().errorText))
 page.on('response',r=>{
 const u=new URL(r.url())
 if(r.status()>=400)errors.push(u.pathname+' '+r.status())
 if(u.origin===base)assets.push(u.pathname)
 })
 const start=Date.now()
 try{
 await page.goto(base+path+(path==='/'?'#live':''),{waitUntil:'domcontentloaded',timeout:30000})
 const render=Date.now()-start
 if(path.includes('treasury')){
 assert(!assets.some(x=>x.includes('proof-')))
 await page.click('[data-shield=read]')
 await page.waitForFunction(()=>document.querySelector('output').textContent.includes('enabled'),null,{timeout:30000})
 console.log(await page.innerText('output'))
 }else if(path.includes('funding')){
 await page.click('#quote')
 await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Full exit'))
 }else{
 const conf=guarded[path==='/'?'official':'tidepool']
 const addresses=(await page.innerText('#addresses')).toLowerCase()
 assert(addresses.includes(conf.vault)&&addresses.includes(conf.asset))
 await page.waitForFunction(()=>document.querySelector('#fundingStatus').textContent.startsWith('Block'),null,{timeout:30000})
 console.log(await page.innerText('#fundingStatus'))
 assert(!(await page.isVisible('#metrics')))
 }
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow')
 assert.deepEqual(errors,[])
 console.log('PASS',width,path,render,Date.now()-start,assets.join(' '))
 }catch(e){console.log('FAIL',width,path,e.message.slice(0,160),errors,await page.locator('#fundingStatus,output').first().textContent({timeout:500}).catch(()=>''));process.exitCode=1}
 finally{await page.close()}
 })).then(results=>results.forEach(r=>{if(r.status==='rejected')throw r.reason}))
}
if(process.argv[2]&&!process.argv.includes('--pages-only')){
 const ctx=await browser.newContext()
 for(const file of ['release.json',...Object.keys(release.files)]){
 const res=await ctx.request.get(base+'/'+file,{timeout:360000})
 assert.equal(res.status(),200,file)
 assert.equal(createHash('sha256').update(await res.body()).digest('hex'),createHash('sha256').update(fs.readFileSync('public-demo/'+file)).digest('hex'),file)
 console.log('matched',file)
 }
}
}finally{await browser.close()}
