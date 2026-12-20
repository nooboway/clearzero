import {chromium} from 'playwright-core'
import {generatePrivateKey,privateKeyToAccount} from 'viem/accounts'
import {buildSecretDerivationPayload} from '../treasury/payload.ts'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const dir='evidence/engineering-optimization/rc2/',base='https://clearzero-rc2-0ebe026.vercel.app'
const browser=await chromium.launch({args:process.argv.includes('--http1')?['--disable-http2']:[],channel:'chrome'})
const t=Date.now(),times=[]
const mark=(phase)=>{times.push([Date.now()-t,phase]);console.log(times.at(-1))}
try{
 if(process.argv.includes('--http1'))mark('HTTP/1.1 transport control')
 const page=await browser.newPage()
 if(process.argv.includes('--local-sdk')){
 mark('Local SDK transfer control, real RPC and circuit gateway')
 await page.route(base+'/proof-*.js',r=>{
 const file=new URL(r.request().url()).pathname
 assert.match(file,/^\/proof-[A-Z0-9]{8}\.js$/)
 return r.fulfill({path:'public-demo'+file,contentType:'text/javascript'})
 })
 }
 const owner=privateKeyToAccount(generatePrivateKey())
 const payload=buildSecretDerivationPayload(owner.address)
 await page.exposeFunction('recordPhase',mark)
 await page.exposeFunction('readOnlyWallet',async({method,params})=>{
 assert.equal(page.url(),base+'/treasury.html')
 if(method==='eth_chainId')return '0xaa36a7'
 if(['eth_accounts','eth_requestAccounts'].includes(method)){mark('Account');return [owner.address]}
 if(method==='eth_signTypedData_v4'){
 const data=JSON.parse(params[1])
 assert.deepEqual(data,payload)
 mark('Sign derivation')
 const result=await owner.signTypedData(payload)
 mark('Signed')
 return result
 }
 throw Error('Read-only wallet')
 })
 await page.addInitScript(()=>window.ethereum={request:window.readOnlyWallet})
 page.on('request',r=>{if(/proof-|ipfs/.test(r.url()))mark('Request '+new URL(r.url()).pathname)})
 page.on('requestfinished',r=>{if(/proof-|ipfs/.test(r.url()))mark('Received '+new URL(r.url()).pathname)})
 await page.goto(base+'/treasury.html',{timeout:90000})
 mark('Shell')
 await page.evaluate(()=>{const out=document.querySelector('output');new MutationObserver(()=>window.recordPhase(out.textContent)).observe(out,{subtree:true,childList:true})})
 await page.click('[data-shield=read]')
 await page.waitForFunction(()=>!document.querySelector('[data-shield=read]').disabled)
 await page.screenshot({path:dir+'treasury.png'})
 await page.click('[data-shield=connect]')
 await page.waitForFunction(()=>!document.querySelector('[data-shield=connect]').disabled,null,{timeout:760000})
 mark('Finished')
}finally{
 fs.writeFileSync(dir+'treasury-'+t+'.json',JSON.stringify(times,null,2))
 await browser.close()
}
