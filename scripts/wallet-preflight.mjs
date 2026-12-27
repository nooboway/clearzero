import {chromium} from 'playwright-core'
import {decodeFunctionData,keccak256} from 'viem'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const [A,B]=JSON.parse(fs.readFileSync('evidence/phase2/round-02-residual.json')).list
const {abi}=JSON.parse(fs.readFileSync('artifacts/contracts/GuardedClearing.sol/GuardedClearing.json'))
const b=await chromium.launch({channel:'chrome'})
try{
const p=await b.newPage({reducedMotion:'reduce'})
const methods=[]
const base = process.argv[2] || 'https://clearzero.test'

await p.route('**/*',r=>{
 const req=r.request(),u=new URL(req.url())
 if(req.method()==='GET' && u.origin===base){
  if(process.argv[2])return r.continue()
  return r.fulfill({path:'public-demo'+(u.pathname==='/live'?'/live.html':u.pathname)})
 }
 if(u.hostname==='bsc-testnet-rpc.publicnode.com'&&req.method()==='POST'){
  const list=[req.postDataJSON()].flat().map(v=>v.method)
  methods.push(...list)
  if(list.every(v=>['eth_getBalance','eth_call','eth_chainId','eth_getBlockByNumber','eth_blockNumber'].includes(v)))return r.continue()
 }
 return r.abort()
})
await p.addInitScript(a=>{
 window.attempts=[]
 window.ethereum={on(){},async request({method,params}){
 if(method==='eth_chainId')return '0x61'
 if(['eth_requestAccounts','eth_accounts'].includes(method))return [a]
 if(method==='eth_sendTransaction'){attempts.push(params[0]);await new Promise(r=>setTimeout(r,450))}
 if(window.simulateTimeout)throw Error('Disconnected')
 throw Object.assign(Error('User rejected the request.'),{code:4001})
 }}
},A)
await p.goto(base+'/live')
await p.click('#connect');await p.waitForSelector('#connect:enabled')
const id=keccak256('0x1234012a980092ab72')
await p.fill('#roundId',id);await p.click('[data-op=open]')
await p.fill('#extra',id+' '+A+' '+B)
await p.click('#submit')
await p.waitForFunction(()=>attempts.length>0||document.querySelector('#out').dataset.state==='err')
console.log(await p.innerText('#out'),methods)
assert.ok(await p.isDisabled('#submit'))
await p.waitForSelector('#submit:enabled')
const txs=await p.evaluate(()=>attempts)
assert.equal(txs.length,1)
const tx=txs[0],dec=decodeFunctionData({abi,data:tx.data})
assert.equal(tx.to.toLowerCase(),'0xf6de803c23e7ffc563dca42bf389cf573a6758cd')
assert.equal(dec.functionName,'open');assert.equal(dec.args[0],id)
assert.deepEqual(dec.args[1].map(x=>x.toLowerCase()),[A,B].map(x=>x.toLowerCase()))
console.log('Verified calldata',tx.to,dec.functionName,dec.args,await p.innerText('#out'))
assert.ok(methods.includes('eth_call'))
assert.match(await p.innerText('#out'),/declined/)
await p.evaluate(()=>window.simulateTimeout=true)
await p.click('#submit')
await p.waitForSelector('#submit:enabled')
assert.match(await p.innerText('#out'),/Submission unknown/)
console.log('PASS rejecting mock and unknown submission, no signing or broadcast')
}finally{await b.close()}
