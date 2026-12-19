import {load,c,w,wallet,token,read} from './chain.mjs'
import {erc20Abi} from 'viem'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const dir='evidence/phase4b/',b=wallet(process.env.CZ_B),to=load(dir+'browser-gas.json').to
assert.equal(to,fs.readFileSync('.local/browser4/address.txt','utf8'))
assert.equal(to,'0xD6aA8236a374Cea69C089a7fC6F019DEa5Ec6063')
const released=load(dir+'exited.json')
assert.equal(released.user,b.account.address)
assert.equal(released.usdc,'1000000')
for(const name of ['browser-tbnb','browser-usdc']){
 const file=dir+name+'.json'
 if(!fs.existsSync(file)){
 let hash
 if(name==='browser-tbnb'){
 assert.equal(await c.getBalance({address:to}),0n)
 hash=await w.sendTransaction({to,value:400000000000000n,gasPrice:100000000n})
 }else{
 assert.equal(await read(token,erc20Abi,'balanceOf',[to]),0n)
 hash=await b.writeContract({address:token,abi:erc20Abi,functionName:'transfer',args:[to,100000n],gasPrice:100000000n})
 }
 fs.writeFileSync(file,JSON.stringify({hash,to}),{flag:'wx'})
 }
 assert.equal((await c.waitForTransactionReceipt({hash:load(file).hash})).status,'success')
}
assert.equal(await read(token,erc20Abi,'balanceOf',[to]),100000n)
