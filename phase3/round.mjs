import {requireGuarded} from '../frontend/guard.mjs'
import {load,c,w,wallet,a,token,wrapper,vault,read,wait} from './chain.mjs'
import {erc20Abi,keccak256,toHex} from 'viem'
import {f,decrypt} from '../scripts/sdk.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const b=wallet(process.env.CZ_B),to=b.account.address
const dir='evidence/phase3/',z=load(dir+'vault.json').address,t=load(dir+'wrapper.json').address
requireGuarded('tidepool',z,t)
const id=keccak256(toHex(z+'-funding-1')),amount=1000000
const get=(fn,args=[id])=>read(z,vault.abi,fn,args)
async function send(fn,args,signer=w,address=z,abi=vault.abi){
 const {request}=await c.simulateContract({account:signer.account,address,abi,functionName:fn,args})
 return wait(fn,await signer.writeContract({...request,gasPrice:100000000n}))
}
const state=()=>get('rounds'),stage=async()=>(await state())[1],pos=u=>get('positions',[id,u])
assert.equal((await get('asset',[])).toLowerCase(),t)
assert.equal(await read(t,wrapper.abi,'underlying'),token)
const encode=async type=>{
 const r=await f.encryptValues({contractAddress:z,userAddress:a,values:[{type,value:amount}]})
 return [r.encryptedValues[0],r.inputProof]
}
if(await stage()===0)await send('open',[id,[a,to]])
if(await stage()===1){
 if(!(await state())[3])await send('propose',[id,to,keccak256(toHex('invoice-'+id)),...await encode('euint32')])
 const ob=await get('obligations',[id,0n])
 assert.deepEqual(await decrypt(b.account,z,[ob[2]]),[String(amount)])
 if(!ob[3])await send('approve',[id,0n],b)
 await send('freeze',[id])
}
if(await stage()===2){
 if(!(await state())[5])await send('aggregate',[id,1n])
 for(const u of [a,to])if(!(await pos(u))[1])await send('net',[id,u])
 if(!(await state())[7])await send('reserve',[id,...await encode('euint64')])
 const values=await decrypt(w.account,z,[await get('free',[a]),(await pos(a))[6],(await pos(a))[4]])
 assert.deepEqual(values,['0','0',String(amount)])
 await send('check',[id])
}
async function finish(expected){
 const r=await state()
 const {checkSignaturesArgs:q}=await f.decryptPublicValuesWithSignatures({encryptedValues:[r[8]]})
 assert.equal(BigInt(q.abiEncodedCleartexts),BigInt(expected))
 await send('finish',[id,expected,q.decryptionProof])
 assert.equal(await get('discharged',[id,0n]),expected)
}
if(await stage()===3 && (await state())[7]===1)await finish(false)
if(await stage()===4 && !fs.existsSync(dir+'short.json')){
 const r=await state()
 const values=await decrypt(w.account,z,[await get('free',[a]),(await pos(a))[6],(await pos(a))[4]])
 assert.deepEqual(values,['0','0',String(amount)])
 fs.writeFileSync(dir+'short.json',JSON.stringify({id,a,to,z,t,token,deadline:Number(r[2]),values,stage:r[1],block:String(await c.getBlockNumber())},null,2))
}
if(process.argv.includes('settle')){
 const d=load(dir+'delivery.json')
 assert.equal(d.id,id)
 assert.equal(d.recipient,a)
 assert.equal(d.token,token)
 assert.equal(d.source,load(dir+'source.json').hash)
 const {parseEventLogs}=await import('viem')
 const receipt=await c.getTransactionReceipt({hash:d.hash})
 assert.equal(receipt.status,'success')
 assert(parseEventLogs({abi:erc20Abi,eventName:'Transfer',logs:receipt.logs}).some(e=>e.address.toLowerCase()===token.toLowerCase()&&e.args.to===a&&e.args.value===BigInt(amount)))
 const balance=u=>read(token,erc20Abi,'balanceOf',[u])
 const wrapped=async u=>BigInt((await decrypt(w.account,t,[await read(t,wrapper.abi,'confidentialBalanceOf',[u])]))[0])
 const free=async()=>BigInt((await decrypt(w.account,z,[await get('free',[a])]))[0])
 if(await stage()===4){
  assert(Number((await state())[2])>Date.now()/1000+300)
  if(await balance(a)===BigInt(amount)){
   assert.equal(await balance(t),0n)
   await send('approve',[t,BigInt(amount)],w,token,erc20Abi)
   await send('wrap',[a,BigInt(amount)],w,t,wrapper.abi)
  }
  assert.equal(await balance(t),BigInt(amount))
  assert.equal(await balance(a),0n)
  if((await state())[7]===1){
   if(await free()===0n){
    assert.equal(await wrapped(a),BigInt(amount))
    await send('setOperator',[z,Number((await c.getBlock()).timestamp)+3600],w,t,wrapper.abi)
    await send('deposit',await encode('euint64'))
   }
   assert.equal(await free(),BigInt(amount))
   await send('reserve',[id,...await encode('euint64')])
  }
  assert.deepEqual(await decrypt(w.account,z,[(await pos(a))[6]]),[String(amount)])
  await send('check',[id])
 }
 if(await stage()===3 && (await state())[7]===2)await finish(true)
 assert.equal(await stage(),5)
 const closing=[String(await free()),...(await decrypt(b.account,z,[await get('free',[to])]))]
 assert.deepEqual(closing,['0',String(amount)])
 fs.writeFileSync(dir+'settled.json',JSON.stringify({id,closing,delivery:d.hash}))
}
