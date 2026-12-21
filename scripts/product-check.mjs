import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const url=process.argv[2]||'https://clearzero.test'
const dir=process.argv[3]||'.local/design'
fs.mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
for(const width of [1440,390,320]){
const page=await browser.newPage({viewport:{width,height:width>800?990:844}})
const errors=[],fhe=[]
page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
page.on('request',r=>{if(/fhe-manifest|crypto-|wasm|amazonaws|relayer.testnet|ethereum-sepolia/.test(r.url()))fhe.push(new URL(r.url()).pathname)})
if(!process.argv[2])await page.route('**/*',r=>{
 const u=new URL(r.request().url())
 return u.origin===url?r.fulfill({path:'public-demo/'+(u.pathname==='/'?'index.html':u.pathname.slice(1))}):r.abort()
})
const snap=async name=>{
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'overflow '+name)
 if(width!==320)await page.screenshot({path:dir+'/'+name+'-'+width+'.png',fullPage:true})
}
const start=Date.now()
await page.goto(url,{waitUntil:'domcontentloaded',timeout:60000})
await page.waitForFunction(()=>document.querySelector('#netValue').textContent==='20')
console.log(width,'demo ms',Date.now()-start,await page.evaluate(()=>performance.getEntriesByType('paint').map(x=>[x.name,x.startTime])))
await snap('demo')
await page.keyboard.press('Tab')
assert.equal(await page.evaluate(()=>document.activeElement.className),'skip')
await page.keyboard.press('Enter')
assert.equal(await page.evaluate(()=>document.activeElement.id),'main')
await page.click('#netView')
await page.fill('#inputs input:first-of-type >> nth=0','90')
assert.equal(await page.innerText('#netValue'),'10')
await page.click('#reset')
assert.equal(await page.innerText('#grossValue'),'270')
assert.equal(await page.innerText('#phase'),'Short by 8')
await page.click('#advance')
assert.equal(await page.innerText('#phase'),'Ready')
await page.click('#advance')
assert.equal(await page.innerText('#phase'),'Settled')
assert.deepEqual(await page.locator('#positions td:last-child').allTextContents(),['0','10','10'])
await snap('settled')
await page.click('header a[href="#case"]')
await page.waitForSelector('#records:visible')
const hrefs=await page.locator('#records details a').evaluateAll(a=>a.map(x=>x.href))
assert.equal(new Set(hrefs).size,63)
for(const href of hrefs)assert.match(href,/^https:\/\/testnet.bscscan.com\/tx\/0x[a-f0-9]{64}$/)
await snap('evidence')
await page.locator('#records summary').first().click()
assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
assert.equal(fhe.length,0)
if(!process.argv[2]){
 await page.route('**/fhe-manifest.json',r=>r.abort())
 await page.route('**/crypto-*.js',r=>r.abort())
 await page.click('#startLive')
 await page.waitForFunction(()=>document.querySelector('#prime').textContent.includes('Retry'))
 assert(fhe.length)
 await snap('live-error')
 const count=fhe.length
 await page.click('#prime')
 await page.waitForFunction(()=>!document.querySelector('#prime').disabled)
 assert(fhe.length>count)
}
assert.deepEqual(errors,[])
console.log('PASS',width,'keyboard, demo, recovery, receipts, wallet-free isolation, layout',process.argv[2]?'hosted':'and forced preparation failure/retry')
await page.close()
}
}finally{await browser.close()}
