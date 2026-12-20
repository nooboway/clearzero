import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const load=p=>JSON.parse(fs.readFileSync(p))
const {files}=load('evidence/rc3-implementation/release.json')
const {records,id}=load('evidence/fhe-delivery/receipts.json')
const chain=load('deployments/phase2.json')
const origin='https://clearzero.test'
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 for(const width of [390,1440]){
  const page=await browser.newPage({viewport:{width,height:850}})
  const forbidden=[],blocked=new Set()
  await page.route('**/*',route=>{
   const url=new URL(route.request().url())
   const file=url.pathname==='/'?'index.html':url.pathname.slice(1)
   if(/amazonaws|relayer.testnet|ethereum-sepolia|fhe-manifest|crypto-|wasm|trial-|proof-/.test(url.href))forbidden.push(url.host+'/'+file)
   if(url.origin!==origin||!Object.hasOwn(files,file)){
    blocked.add(url.host)
    return route.abort()
   }
   return route.fulfill({path:'public-demo/'+file})
  })
  await page.goto(origin)
  assert.equal(await page.evaluate(()=>typeof window.ethereum),'undefined')
  await page.click('a[href="#case"]')
  await page.click('#case summary')
  const title=await page.innerText('#case')
  assert(title.includes(id)&&title.includes('92.59%'))
  assert.deepEqual(await page.locator('#case dd').allTextContents(),['270','20','12','8'])
  const links=await page.locator('#case a').evaluateAll(a=>a.map(x=>x.href))
  assert.equal(links.length,6)
  for(const addr of [chain.address,chain.token])assert(links.some(l=>l.toLowerCase()==='https://testnet.bscscan.com/address/'+addr.toLowerCase()))
  const tx=links.filter(l=>l.startsWith('https://testnet.bscscan.com/tx/'))
  assert.equal(tx.length,3)
  for(const l of tx)assert(records.some(r=>l.endsWith(r.hash)))
  assert(links.some(l=>l.endsWith('/0ebe0261c512908037cc5a0a166c13a536b6c26d/FHE-BROWSER-ACCEPTANCE.md')))
  await page.waitForLoadState('networkidle')
  assert.deepEqual(forbidden,[])
  console.log('PASS',width,'no wallet, historical figures and links checked, zero FHE requests, external hosts blocked',Array.from(blocked))
  await page.close()
 }
}finally{await browser.close()}
