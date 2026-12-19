import {requireGuarded} from '../frontend/guard.mjs'
import {load,c,w,wallet,token,wrapper,vault,read} from './chain.mjs'
import {erc20Abi,parseEventLogs} from 'viem'
import {f,decrypt} from '../scripts/sdk.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const b=wallet(process.env.CZ_B),u=b.account.address,d=load('deployments/phase3.json'),z=d.vault.address,t=d.wrapper.address
requireGuarded('tidepool',z,t)
const dir='evidence/phase4b/',amount=1000000
assert.equal(await read(t,wrapper.abi,'underlying'),token)
assert.equal((await read(z,vault.abi,'asset')).toLowerCase(),t)
const bal=x=>read(token,erc20Abi,'balanceOf',[x])
async function privateValue(address,abi,key){
 const h=await read(address,abi,key,[u])
 return BigInt(h)?(await decrypt(b.account,address,[h]))[0]:'0'
}
async function snap(name){
 const v={user:u,block:await c.getBlockNumber(),gas:await c.getBalance({address:u}),usdc:await bal(u),collateral:await bal(t),free:await privateValue(z,vault.abi,'free'),wrapped:await privateValue(t,wrapper.abi,'confidentialBalanceOf')}
 console.log(name,v)
 const path=dir+name+'.json'
 if(!fs.existsSync(path))fs.writeFileSync(path,JSON.stringify(v,(_,x)=>typeof x==='bigint'?String(x):x,2))
 return load(path)
}
async function transact(address,abi,functionName,args){
 const path=dir+functionName+'.json'
 if(!fs.existsSync(path)){
 console.log('Preparing',functionName)
 const input=await args()
 console.log('Simulating',functionName)
 const {request}=await c.simulateContract({address,abi,functionName,args:input,account:b.account})
 console.log('Sending',functionName)
 const hash=await b.writeContract({...request,gasPrice:100000000n})
 fs.writeFileSync(path,JSON.stringify({hash}),{flag:'wx'})
 }
 const receipt=await c.waitForTransactionReceipt({hash:load(path).hash,confirmations:2})
 assert.equal(receipt.status,'success')
 console.log(functionName,receipt.transactionHash)
 return receipt
}
async function enc(contractAddress){
 const r=await f.encryptValues({contractAddress,userAddress:u,values:[{type:'euint64',value:amount}]})
 return [r.encryptedValues[0],r.inputProof]
}
const before=fs.existsSync(dir+'initial.json')?load(dir+'initial.json'):await snap('initial')
assert.equal(before.free,String(amount))
assert.equal(before.wrapped,'0')
if(process.argv.includes('exit')){
 if(!fs.existsSync(dir+'withdraw.json')){
  assert.equal(await c.getTransactionCount({address:u,blockTag:'pending'}),31)
  assert.equal(await c.getBalance({address:u}),BigInt(before.gas))
 }
 await transact(z,vault.abi,'withdraw',async()=>{
  const [input,free]=await Promise.all([enc(z),privateValue(z,vault.abi,'free')])
  assert.equal(free,String(amount))
  return input
 })
 const mid=fs.existsSync(dir+'withdrawn.json')?load(dir+'withdrawn.json'):await snap('withdrawn')
 assert.equal(mid.free,'0')
 assert.equal(mid.wrapped,String(amount))
 const r=await transact(t,wrapper.abi,'unwrap',async()=>[u,u,...await enc(t)])
 const [{args}]=parseEventLogs({abi:wrapper.abi,logs:r.logs,eventName:'UnwrapRequested'})
 assert.equal(args.receiver,u)
 await transact(t,wrapper.abi,'finalizeUnwrap',async()=>{
 const {checkSignaturesArgs:q}=await f.decryptPublicValuesWithSignatures({encryptedValues:[args.amount]})
 assert.equal(BigInt(q.abiEncodedCleartexts),BigInt(amount))
 return [args.unwrapRequestId,BigInt(amount),q.decryptionProof]
 })
 const end=await snap('exited')
 assert.equal(end.wrapped,'0')
 assert.equal(BigInt(end.usdc)-BigInt(before.usdc),BigInt(amount))
 assert.equal(BigInt(before.collateral)-BigInt(end.collateral),BigInt(amount))
}
