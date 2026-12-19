import {chromium} from 'playwright-core'
import {build} from 'esbuild'
import fs from 'node:fs'
const ctx=await chromium.launchPersistentContext('.local/browser4/profile',{channel:'chrome',headless:true,args:['--disable-http2']})
try{
const page=await ctx.newPage()
await page.route('https://clearzero.test/**',route=>{
 const path=new URL(route.request().url()).pathname
 return /^\/[\w.-]+\.(html|js|wasm)$/.test(path)?route.fulfill({path:'public-demo'+path}):route.abort()
})
const pins=JSON.parse(fs.readFileSync('treasury/v9-candidates.json'))
for(const [name,entry] of Object.entries(pins)){
 for(const [kind,file] of Object.entries({wasm:name+'_js/'+name+'.wasm',verificationKey:'groth16_vkey.json',provingKey:'groth16_pkey.zkey'})){
  const path='.local/v9/'+name+'/'+file
  if(fs.existsSync(path))await page.route('https://gateway.pinata.cloud/ipfs/'+entry[kind],r=>r.fulfill({path,headers:{'Access-Control-Allow-Origin':'https://clearzero.test'}}))
 }
}
const js=await build({entryPoints:['treasury/test-wallet.ts'],bundle:true,write:false,platform:'browser'})
await page.addInitScript({content:js.outputFiles[0].text})
page.on('console',msg=>{if(msg.text().startsWith("diagnosis"))console.log(msg.text());if(/^signed 0x[0-9a-f]{64}$/.test(msg.text()))console.log(msg.text())})
page.on('pageerror',e=>console.log('page error',e.message.slice(0,100)))
page.on('requestfailed',r=>console.log('failed',new URL(r.url()).host,r.failure().errorText))
page.on('dialog',d=>d.accept())
const bsc=process.argv[2]==='bsc'
await page.goto('https://clearzero.test/'+(bsc?'index.html?asset=tidepool':'treasury.html'))
const address=await page.evaluate(async()=> (await window.ethereum.request({method:'eth_accounts'}))[0])
console.log('browser',address)
const file='.local/browser4/address.txt'
if(fs.existsSync(file)&&fs.readFileSync(file,'utf8')!==address)throw Error('Wallet changed')
fs.writeFileSync(file,address)
if(bsc){
 for(const op of process.argv.slice(3)){
 await page.selectOption('#action',op)
 if(await page.isVisible('#amount'))await page.fill('#amount','0.1')
 await page.click('#submit')
 await page.waitForFunction(()=>!document.querySelector('#submit').disabled,null,{timeout:900000})
 const result=await page.innerText('#out')
 console.log(op,result.slice(0,130))
 if(!result.startsWith('Receipt success'))break
 }
}else{
await page.fill('#shield-value','0.0001')
for(const op of process.argv.slice(2)){
 if(op==='transfer'||op==='withdraw'){await page.fill('#shield-value',op==='transfer'?'0.00004':'0.00002');await page.fill('#shield-to','0xf492901b114b035677e55d2c1142ded6ce7d151b')}
 await page.click('[data-shield="'+op+'"]')
 await page.waitForFunction(()=>!document.querySelector('[data-shield]').disabled,null,{timeout:600000})
 const status=await page.innerText('#shield-result')
 console.log(op,status.slice(0,140))
 if(op==='connect'&&!/Register before|Registered/.test(status))throw Error('Wallet session failed')
 if(/stop|fail|error|invalid|interrupted/i.test(status))throw Error('Operation failed')
}
}}finally{await ctx.close()}
