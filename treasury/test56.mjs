import {chromium} from '../.local/browser4/node_modules/playwright-core/index.mjs'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage()
 await page.route('https://clearzero.test/*',r=>['/funding.html','/funding.js'].includes(new URL(r.request().url()).pathname)?r.fulfill({path:'public-demo'+new URL(r.request().url()).pathname}):r.abort())
 page.on('pageerror',e=>console.log(e.message.slice(0,90)))
 await page.goto(process.argv[2]||'https://clearzero.test/funding.html')
 for(const mode of ['basic','advanced'])for(const value of ['SOL','ETH','SolUSDC','BaseUSDC']){
  await page.selectOption('#mode',mode)
  await page.selectOption('#asset',value)
  await page.click('#quote')
  await page.waitForFunction(()=>document.getElementById('status').textContent.includes('Full exit'))
  assert.match(await page.innerText('#estimate'),/including input buffer/)
 }
 assert.match(await page.innerText('#estimate'),/USDC/)
 for(const [button,out] of [['pool','state'],['quote','status']]){
 await page.click('#'+button)
 await page.waitForFunction(id=>document.getElementById(id).textContent!=='Checking…',out,{timeout:90000})
 const result=await page.innerText('#'+out)
 console.log(result)
 if(button==='pool')assert.match(result,/five verifier/)
 }
}finally{await browser.close()}
