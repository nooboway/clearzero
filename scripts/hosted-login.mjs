import {chromium} from 'playwright-core'
import {generatePrivateKey,privateKeyToAccount} from 'viem/accounts'
import {hashTypedData} from 'viem'
import {buildSecretDerivationPayload} from '../treasury/payload.ts'
import assert from 'node:assert/strict'
const local=process.argv.includes('--local')
const base=local?'https://clearzero.test':'https://clearzero-bsc-4e80713f.vercel.app'
const browser=await chromium.launch({channel:'chrome',headless:true})
console.log(new Date().toISOString(),base)
try{
 const page=await browser.newPage()
 if(local)await page.route(base+'/**',route=>{
 const path=new URL(route.request().url()).pathname
 if(!/^\/[\w.-]*$/.test(path))return route.abort()
 return route.fulfill({path:'public-demo'+(path==='/'?'/index.html':path)})
 })
 const errors=[]
 const pending=new Set()
 page.on('request',req=>{pending.add(req);const u=new URL(req.url());if(u.origin!==base)console.log('request',u.host,Date.now()-started)})
 for(const event of ['requestfinished','requestfailed'])page.on(event,req=>pending.delete(req))
 const started=Date.now()
 page.on('requestfinished',r=>{const url=new URL(r.url());console.log('loaded',url.protocol==='blob:'?'blob':url.origin===base?url.pathname:url.host,Date.now()-started)})
 page.on('requestfailed',r=>console.log('connection error',new URL(r.url()).host,r.failure()?.errorText))
 page.on('pageerror',()=>errors.push('page error'))
 page.on('response',r=>{if(r.status()>=400)errors.push([new URL(r.url()).host,r.status()])})
 const signer=privateKeyToAccount(generatePrivateKey())
 let signed=false
 await page.exposeFunction('loginOnly',async({method,params})=>{
 if(method==='eth_chainId')return '0xaa36a7'
 if(method==='eth_requestAccounts'||method==='eth_accounts')return [signer.address]
 assert.equal(method,'eth_signTypedData_v4')
 const expected=buildSecretDerivationPayload(signer.address)
 assert.equal(hashTypedData(JSON.parse(params[1])),hashTypedData(expected))
 assert.equal(signed,false)
 signed=true
 return signer.signTypedData(expected)
 })
 await page.addInitScript(()=>{if(location.pathname==='/treasury.html')window.ethereum={request:window.loginOnly}})
 if(!process.argv.includes('--encrypt-only')){
 await page.goto(base+'/treasury.html',{timeout:60000})
 await page.click('[data-shield=connect]')
 await page.waitForFunction(()=>!document.querySelector('[data-shield=connect]').disabled,null,{timeout:600000})
 const result=await page.innerText('#shield-result')
 console.log('Sepolia sign-in',signed,result)
 if(!signed||!/Register before|Registered/.test(result))process.exitCode=1
 }
 if(!process.argv.includes('--login-only')){
 await page.goto(base,{timeout:60000})
 await page.click('#trial summary')
 await page.click('#prepare')
 await page.waitForFunction(()=>/Inputs ready|Initialization:/.test(document.querySelector('#trace').textContent),null,{timeout:600000}).catch(error=>{
 console.log('Pending hosts at timeout',Array.from(pending,r=>new URL(r.url()).host))
 throw error
 })
 const ready=(await page.innerText('#trace')).includes('Inputs ready')
 console.log('Zama runtime, key verification and synthetic encryption ready',ready,errors)
 assert(ready)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
