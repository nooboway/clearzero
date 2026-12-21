import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const browser=await chromium.launch({channel:'chrome'})
const origin='https://clearzero.test',release=JSON.parse(fs.readFileSync('public-demo/release.json'))
try{
for(const width of [320,390,1440]){
 const page=await browser.newPage({viewport:{width,height:844}})
 const errors=[],remote=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.route('**/*',route=>{
  const u=new URL(route.request().url()),file=u.pathname.slice(1)||'index.html'
  if(u.origin!==origin||!Object.hasOwn(release.files,file)){remote.push(u.host);return route.abort()}
  if(file==='fhe-manifest.json')return new Promise(resolve=>setTimeout(()=>resolve(route.abort().catch(()=>{})),6000))
  return route.fulfill({path:'public-demo/'+file})
 })
 await page.goto(origin)
 const fields=page.locator('#inputs input')
 await fields.first().fill('4295')
 assert(await page.isVisible('#invalid'))
 assert(!await page.isVisible('#advance'))
 for(const [values,net] of [[[0,0,0],'0'],[[4294,4294,4294],'0'],[[100,40,65],'60'],[[20,90,15],'75']]){
  for(const [i,x] of values.entries())await fields.nth(i).fill(String(x))
  assert.equal(await page.innerText('#netValue'),net)
 }
 assert.deepEqual(remote,[])
 await page.focus('header a[href="#case"]')
 await page.keyboard.press('Enter')
 await page.waitForSelector('#records:visible')
 await page.locator('.record button').first().click()
 await page.getByText(/Live check unavailable/).waitFor()
 assert.equal(await page.locator('#records details a').count(),63)
 await page.focus('#startLive')
 await page.keyboard.press('Enter')
 await page.waitForSelector('#stop:visible')
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 page.once('dialog',d=>d.accept())
 await Promise.all([page.waitForEvent('domcontentloaded'),page.click('#stop')])
 await page.waitForSelector('#prime:visible')
 assert.equal(await page.isVisible('#stop'),false)
 assert.equal(await page.innerText('#prime'),'Prepare encryption')
 await page.click('#connect')
 await page.getByText(/Open this demo in a browser with an EVM wallet/).waitFor()
 assert.deepEqual(errors,[])
 console.log('PASS',width,'invoice bounds, zero and multiple payers, RPC failure, keyboard route, live layout, cancel and reload, missing wallet')
 await page.close()
}
}finally{await browser.close()}
