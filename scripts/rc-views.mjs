import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome'})
try{
for(const width of [1440,390]){
 const p=await browser.newPage({viewport:{width,height:920}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.name))
 await p.goto('https://clearzero-rc2-0ebe026.vercel.app',{waitUntil:'domcontentloaded',timeout:120000})
 await p.waitForFunction(()=>document.querySelector('#fundingStatus').textContent.includes('3/3'),null,{timeout:60000})
 await p.click('#case summary')
 const text=await p.innerText('#case')
 assert(text.includes('92.59%')&&text.includes('gross prefunding'))
 assert.equal(await p.locator('#case a').count(),6)
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 assert.deepEqual(errors,[])
 await p.evaluate(()=>scrollTo(0,0))
 await p.screenshot({path:'evidence/engineering-optimization/rc2/judge-'+width+'.png',fullPage:true})
 console.log(width,await p.innerText('#fundingStatus'))
 await p.close()
}
}finally{await browser.close()}
