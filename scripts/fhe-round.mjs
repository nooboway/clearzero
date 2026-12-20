import fs from 'node:fs'
import {build} from 'esbuild'
import {chromium} from 'playwright-core'
import {execFileSync} from 'node:child_process'
import {createPublicClient,http,keccak256,toHex} from 'viem'
import {bscTestnet} from 'viem/chains'
import assert from 'node:assert/strict'
import {guarded} from '../frontend/guard.mjs'
const base='https://clearzero-rc2-0ebe026.vercel.app'
const z=guarded.official.vault,dir='evidence/engineering-optimization/rc2/'
const abi=JSON.parse(fs.readFileSync('artifacts/contracts/GuardedClearing.sol/GuardedClearing.json')).abi
const c=createPublicClient({chain:bscTestnet,transport:http('https://bsc-testnet-rpc.publicnode.com',{timeout:15000})})
assert.equal(await c.getChainId(),97)
const log=data=>{
 const row={time:new Date().toISOString(),...data}
 fs.appendFileSync(dir+'round.ndjson',JSON.stringify(row)+'\n')
 console.log(JSON.stringify(row))
}
const browser=await chromium.launch({args:process.argv.includes('--http1')?['--disable-http2']:[],channel:'chrome',headless:true})
try{
 const host=await browser.newPage()
 await host.route('https://wallet.test/',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><title>Ephemeral BSC test signers</title>'}))
 await host.goto('https://wallet.test/')
 await host.addScriptTag({content:(await build({entryPoints:['scripts/fhe-wallet.js'],platform:'browser',bundle:true,write:false})).outputFiles[0].text})
 const parties=await host.evaluate(()=>window.parties)
 const id=keccak256(toHex('ClearZero browser acceptance '+parties[0]))
 const read=(functionName,args)=>c.readContract({address:z,abi,functionName,args})
 const round=()=>read('rounds',[id])
 const page=await browser.newPage({viewport:{width:1440,height:960}})
 let i=0,expected='',sent,approval,approved=false,ranges=0
 const amounts=[100,90,80]
 const invoices=parties.map((p,k)=>keccak256(toHex(id+'-test-invoice-'+k)))
 await page.exposeFunction('testWallet',async({method,params})=>{
 assert.equal(new URL(page.url()).origin,base)
 if(method==='eth_sendTransaction'){
 assert(!sent)
 if(expected==='approve')assert(approved)
 }
 const result=await host.evaluate(args=>window.request(args),{i,method,params,expected})
 if(method==='eth_sendTransaction'){sent=result;log({id,submitted:result,expected,i})}
 return result
 })
 await page.addInitScript(()=>{window.ethereum={request:args=>window.testWallet(args)}})
 page.on('dialog',async d=>{
 const text=d.message()
 approved=expected==='approve'&&text.includes(id)&&text.includes(invoices[approval])&&text.includes('Authorized amount '+amounts[approval]+' cUSDCMock')&&text.toLowerCase().includes(parties[approval].toLowerCase())&&text.toLowerCase().includes(parties[i].toLowerCase())
 if(approved)await d.accept()
 else await d.dismiss()
 })
 page.on('request',r=>{if(new URL(r.url()).host.endsWith('amazonaws.com'))ranges++})
 page.on('pageerror',e=>console.log('Page error',e.name))
 async function prime(warm){
 const t=Date.now()
 ranges=0
 if(warm)await page.reload({waitUntil:'domcontentloaded',timeout:90000})
 else await page.goto(base,{waitUntil:'domcontentloaded',timeout:140000})
 await page.waitForFunction(()=>document.querySelector('#selected').textContent.includes('official'))
 await page.click('#connect')
 await page.waitForFunction(()=>document.querySelector('#connect').textContent.includes('…'))
 const start=Date.now()
 for(let attempt=1;attempt<=3;attempt++){
 await page.click('#prime')
 await page.waitForFunction(()=>!document.querySelector('#prime').disabled&&document.querySelector('#prime').textContent.includes('Refresh'),null,{timeout:500000})
 const stats=await page.locator('#parameters').evaluate(el=>JSON.parse(el.dataset.metrics||'null'))
 log({id,parties,base,http1:process.argv.includes('--http1'),warm,navigationAndConnectMs:start-t,prepareMs:Date.now()-start,stats,ranges,status:await page.innerText('#parameters')})
 if(!stats && !warm && attempt<3){
 await page.waitForTimeout(10000)
 continue
 }
 assert(stats?.saved&&stats.source===(warm?'cache':'official')&&(warm?ranges===0:ranges>0))
 break
 }
 await page.fill('#roundId',id)
 }
 async function receipt(hash,op,signer){
 const r=await c.waitForTransactionReceipt({hash,confirmations:2,timeout:90000})
 assert.equal(r.status,'success')
 assert.equal(r.from.toLowerCase(),parties[signer].toLowerCase())
 log({id,op,signer,hash,to:r.to,block:String(r.blockNumber),gas:String(r.gasUsed),fee:String(r.gasUsed*r.effectiveGasPrice)})
 }
 async function action(who,op,params='',amount,match){
 i=who;expected=op;sent=null;approved=false
 for(let retry=0;retry<3;retry++){
 await page.selectOption('#action',op)
 if(await page.isVisible('#extra'))await page.fill('#extra',id+' '+params)
 if(amount!==undefined)await page.fill('#amount',String(amount))
 await page.click('#submit')
 await page.waitForFunction(()=>!document.querySelector('#submit').disabled,null,{timeout:390000})
 const text=await page.innerText('#out')
 if(sent){
 await receipt(sent,op,i)
 assert(text.startsWith('Receipt success'),op+' receipt display failed')
 if(amount!==undefined)log({id,op,proof:await page.locator('#parameters').evaluate(el=>JSON.parse(el.dataset.proof))})
 return
 }
 if(match&&text===match){log({id,op,i,verifiedSynthetic:text});return}
 console.log(op,'did not complete',text.slice(0,115))
 if(/transaction|nonce|rejected|declined/i.test(text))break
 await page.waitForTimeout(5000)
 }
 throw Error('Stopped at '+op)
 }
 async function fund(n){
 for(const op of ['mint','approve','wrap']){
 const hash=await host.evaluate(args=>window.fund(args),{op,n})
 await receipt(hash,'token.'+op,0)
 }
 await action(0,'operator')
 await action(0,'deposit','',n)
 await action(0,'balance','',undefined,n+' cUSDCMock')
 }
 async function finish(stage){
 await action(0,'check')
 assert.equal((await round())[1],3)
 await action(1,'finish')
 const r=await round()
 log({id,stage:r[1],version:r[7],discharged:await Promise.all(parties.map((_,k)=>read('discharged',[id,BigInt(k)])))})
 assert.equal(r[1],stage)
 await page.screenshot({path:dir+id+'-'+stage+'.png'})
 }
 await prime(false)
 if(!process.argv.includes('--execute'))throw Error('Use --execute only with test gas authorization')
 execFileSync('pwsh',['-NoProfile','-File','scripts/fhe-gas.ps1',...parties],{stdio:'ignore',timeout:290000})
 await action(0,'open',parties.join(' '))
 for(let k=0;k<3;k++){
 if(k===1){i=1;await prime(true)}
 await action(k,'propose',parties[(k+1)%3]+' '+invoices[k],amounts[k])
 approval=k
 await action((k+1)%3,'approve',k+' '+invoices[k])
 }
 await action(0,'freeze')
 await action(0,'aggregate','3')
 for(let k=0;k<3;k++)await action(k,'net',parties[k])
 await fund(12)
 await action(0,'reserve','',12)
 await action(0,'balance','',undefined,'0 cUSDCMock')
 await finish(4)
 await fund(8)
 await action(0,'reserve','',8)
 await finish(5)
 for(let k=0;k<3;k++){
 await action(k,'reconcile','',undefined,['80 · 100 · 20 · 0','100 · 90 · 0 · 10','90 · 80 · 0 · 10'][k]+' cUSDCMock')
 await action(k,'balance','',undefined,(k?10:0)+' cUSDCMock')
 }
 log({id,reconciled:true})
}finally{await browser.close()}
