throw Error('Deprecated Phase I operation. Use GuardedClearing.')
import {c,w,t,z,abi} from './vault.mjs'
import {createWalletClient,http,keccak256,toHex} from 'viem'
import {bscTestnet} from 'viem/chains'
import {privateKeyToAccount} from 'viem/accounts'
import {f} from './sdk.mjs'
import {price} from './hcu.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const accounts=[w,...Array.from('BCDEFGHIJ',k=>createWalletClient({account:privateKeyToAccount(process.env['CZ_'+k]),chain:bscTestnet,transport:http('https://bsc-testnet-rpc.publicnode.com')}))]
const all=accounts.map(w=>w.account.address)
const dir='evidence/hardening/'
const save=(path,x)=>fs.writeFileSync(path,JSON.stringify(x,(_,v)=>typeof v==='bigint'?String(v):v,2))
const load=p=>JSON.parse(fs.readFileSync(p))
const record=(name,x)=>fs.appendFileSync(dir+name+'.ndjson',JSON.stringify(x,(_,v)=>typeof v==='bigint'?String(v):v)+'\n')
const source=load('artifacts/contracts/CapacityTrial.sol/CapacityTrial.json')
let scenario='setup'
async function wait(method,hash){
 console.log(scenario,method,hash)
 record('broadcast',{scenario,method,hash})
 const r=await c.waitForTransactionReceipt({hash,confirmations:2,pollingInterval:600})
 const {globalHCU,maxHCUDepth}=price(r)
 record('capacity',{scenario,method,hash,globalHCU,maxHCUDepth,block:r.blockNumber,gas:r.gasUsed,status:r.status})
 assert.equal(r.status,'success')
 return r
}
const file=dir+'capacity.json'
if(!fs.existsSync(file)){
 const r=await wait('deploy',await w.deployContract({abi:source.abi,bytecode:source.bytecode,args:[t]}))
 save(file,{address:r.contractAddress,hash:r.transactionHash,all})
}
const trial=load(file).address
assert.deepEqual(all,load(file).all)
for(const to of all.slice(5))if(await c.getBalance({address:to})===0n)await wait('gas',await w.sendTransaction({to,value:650000000000000n}))
for(const [n,d] of [[10,1],[5,4],[10,2]]){
 scenario=n+'x'+d
 const address=n===5?z:trial
 const id=keccak256(toHex('capacity-'+trial+scenario))
 const list=all.slice(0,n)
 const read=(functionName,args=[id])=>c.readContract({address,abi,functionName,args})
 const state=()=>read('rounds')
 const send=async(functionName,args=[id],i=0)=>{
 const signer=accounts[i]
 const {request}=await c.simulateContract({account:signer.account,address,abi,functionName,args})
 return wait(functionName,await signer.writeContract(request))
 }
 const start=Date.now()
 if((await state())[1]===5)continue
 const inputs=[]
 for(const [i,userAddress] of list.entries()){
 const path='.local/'+scenario+'-'+userAddress+'.json'
 if(!fs.existsSync(path)){
 const data=await f.encryptValues({contractAddress:address,userAddress,values:Array.from({length:d},(_,j)=>({type:'euint32',value:(j+1)*1000000}))})
 save(path,data)
 }
 inputs.push(load(path))
 console.log('encrypted',scenario,i)
 }
 if((await state())[1]===0)await send('open',[id,list])
 if((await state())[1]===1){
 for(let k=(await state())[3];k<n*d;k++){
 const i=k%n,j=Math.floor(k/n)
 await send('propose',[id,list[(i+j+1)%n],inputs[i].encryptedValues[j],inputs[i].inputProof],i)
 }
 for(let k=0;k<n*d;k++){
 if(!(await read('obligations',[id,BigInt(k)]))[3])await send('approve',[id,BigInt(k)],(k%n+Math.floor(k/n)+1)%n)
 }
 await send('freeze')
 }
 if((await state())[1]===2){
 const count=n*d-(await state())[5]
 if(count)await send('aggregate',[id,BigInt(count)])
 for(const u of list)if(!(await read('positions',[id,u]))[1])await send('net',[id,u])
 await send('check')
 }
 const r=await state()
 const before=Date.now()
 const {checkSignaturesArgs:p}=await f.decryptPublicValuesWithSignatures({encryptedValues:[r[8]]})
 const proofMs=Date.now()-before
 assert.equal(BigInt(p.abiEncodedCleartexts),1n)
 await send('finish',[id,true,p.decryptionProof])
 assert.equal((await state())[1],5)
 record('completed',{scenario,address,id,n,edges:n*d,proofMs,totalMs:Date.now()-start})
}
