import fs from 'node:fs'
import assert from 'node:assert/strict'
import {trial} from './rc3-run.mjs'
const origin='https://clearzero-product-2b696a1.vercel.app/'
const dir=process.argv[2]+'/',profile=process.argv[3]
assert(process.argv[2]&&profile&&!fs.existsSync(profile))
fs.mkdirSync(dir,{recursive:true})
const rel=JSON.parse(fs.readFileSync('public-demo/release.json'))
const commit='2b696a18e6e2e88beab0762eda5ed28f51658b99'
const live=await (await fetch(origin+'release.json')).json()
assert.equal(live.commit,commit)
assert.deepEqual(live.files,rel.files)
for(const pass of ['cold','warm']){
 await trial(pass,origin,async(page,t)=>{
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.waitForSelector('#advance')
 assert(!t.net.some(x=>/fhe-manifest|crypto-|amazonaws|wasm.base64/.test(x.resource)))
 const start=Date.now()
 await page.click('#startLive')
 await page.waitForSelector('#live:visible')
 await page.waitForFunction(()=>document.querySelector('#prime').disabled)
 if(pass==='cold'){
 await page.screenshot({path:dir+'preparing.png'})
 await page.click('header a[href="#case"]')
 await page.waitForSelector('#records:visible')
 await page.goBack()
 await page.waitForSelector('#live:visible')
 }
 await page.waitForFunction(()=>!document.querySelector('#prime').disabled,null,{timeout:450000})
 t.clickToReady=Date.now()-start
 t.message=await page.innerText('#parameters')
 t.details=JSON.parse(await page.getAttribute('#parameters','data-metrics'))
 assert.equal(t.details?.source,pass==='cold'?'official':'cache')
 if(pass==='warm')assert(!t.net.some(x=>x.resource.includes('amazonaws')))
 await page.screenshot({path:dir+pass+'-verified.png',fullPage:true})
 await page.click('header a[href="#case"]')
 t.reads=[]
 for(const card of await page.locator('.record').all()){
 await card.locator('button').click()
 await card.locator('button:enabled').waitFor({timeout:60000})
 t.reads.push(await card.locator('[role=status]').innerText())
 }
 assert.deepEqual(errors,[])
 },{dir,profile,pass,commit,navigation:90000})
 const t=JSON.parse(fs.readFileSync(dir+pass+'.json'))
 console.log(pass,t.clickToReady,t.message,t.reads)
 if(!t.ok){process.exitCode=1;break}
}
