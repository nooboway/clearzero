import {requireGuarded} from './guard.mjs'
import {generatePrivateKey,privateKeyToAccount} from 'viem/accounts'
import {createWalletClient,http,parseAbi,formatEther,keccak256,toHex,zeroHash} from 'viem'
import {bscTestnet} from 'viem/chains'
export async function prepare({sdk,c,z,t,abi}){
 requireGuarded('official',z,t)
 requireGuarded('official',z,await c.readContract({address:z,abi,functionName:'asset'}))
 const button=document.querySelector('#run'),box=document.querySelector('#trace')
 const log=(...args)=>{box.textContent+=new Date().toISOString().slice(11,19)+' '+args.join(' ')+'\n'}
 const requireOk=(ok,why)=>{if(!ok)throw Error(why)}
 const [a,b]=[0,1].map(()=>privateKeyToAccount(generatePrivateKey()))
 const id=keccak256(toHex('ClearZero browser '+a.address))
 const u='0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc'
 const token=parseAbi(['function mint(address,uint256)','function approve(address,uint256) returns(bool)','function wrap(address,uint256)','function setOperator(address,uint48)','function balanceOf(address) view returns(uint256)','function confidentialBalanceOf(address) view returns(bytes32)'])
 const read=(functionName,args,address=z)=>c.readContract({address,abi:address===z?abi:token,functionName,args})
 box.textContent=''
 log('A',a.address);log('B',b.address);log('Round',id)
 log('Preparing encrypted inputs on chain 97…')
 const steps=[];new PerformanceObserver(entries=>{for(const e of entries.getEntries()){const url=new URL(e.name);if(url.origin!==location.origin)log('Network',url.hostname,url.pathname.split('/').slice(0,3).join('/'),Math.round(e.duration)+'ms')}}).observe({entryTypes:['resource']})
 const step=(label,fn)=>steps.push({label,fn})
 const write=(who,address,method,args)=>{
 let hash
 step(method,async()=>{
 if(!hash){
 requireOk(await c.getChainId()===97,'Wrong chain')
 const w=createWalletClient({account:who,chain:bscTestnet,transport:http('https://bsc-testnet-rpc.publicnode.com')})
 const {request}=await c.simulateContract({account:who,address,abi:address===z?abi:token,functionName:method,args:typeof args==='function'?args():args})
 hash=await w.writeContract(request)
 log(who===a?'A':'B',method,hash)
 }
 const r=await c.waitForTransactionReceipt({hash,confirmations:2,pollingInterval:800,timeout:90000})
 requireOk(r.status==='success','Reverted. Stop and inspect receipt.')
 })
 }
 let f,inputs,deadline,proof
 async function reveal(who,address,encryptedValues){
 const transportKeyPair=await f.generateTransportKeyPair()
 const signedPermit=await f.signLegacyDecryptionPermit({contractAddresses:[address],startTimestamp:Number((await c.getBlock()).timestamp)-180,durationSeconds:86400,signerAddress:who.address,signer:{signTypedData:data=>who.signTypedData(data)},transportKeyPair})
 return (await f.decryptValues({contractAddress:address,encryptedValues,transportKeyPair,signedPermit})).map(v=>Number(v.value??v)/1e6)
 }
 const enc=i=>[inputs.encryptedValues[i],inputs.inputProof]
 const check=(label,who,amounts,handles,address=z)=>step(label,async()=>{
 const actual=await reveal(who,address,await handles())
 log(label,actual.join(', '));requireOk(actual.join()===amounts.join(),'Unexpected reconciliation')
 })
 const pos=who=>read('positions',[id,who.address])
 const free=who=>read('free',[who.address])
 function fund(n,i){
 const amount=BigInt(n)*1000000n
 write(a,u,'mint',[a.address,amount])
 write(a,u,'approve',[t,amount])
 write(a,t,'wrap',[a.address,amount])
 step('renew authorization',async()=>{deadline=Number((await c.getBlock()).timestamp)+3600});write(a,t,'setOperator',()=>[z,deadline])
 write(a,z,'deposit',()=>enc(i))
 check('Actual deposit and free',a,[n,n],async()=>[await read('moved',[a.address]),await free(a)])
 }
 function settle(expected){
 write(a,z,'check',[id])
 step('public proof',async()=>{
 const r=await read('rounds',[id])
 requireOk(r[1]===3,'Not pending')
 const result=await f.decryptPublicValuesWithSignatures({encryptedValues:[r[8]]})
 proof=result.checkSignaturesArgs.decryptionProof
 const ok=BigInt(result.checkSignaturesArgs.abiEncodedCleartexts)===1n
 log('Feasible',ok);requireOk(ok===expected,'Unexpected feasibility')
 })
 write(b,z,'finish',()=>[id,expected,proof])
 step('discharge',async()=>{
 const done=await read('discharged',[id,0n])
 log('Discharged',done);requireOk(done===expected,'Invalid discharge')
 })
 }
 step('funding check',async()=>{
 const gas=await Promise.all([a,b].map(x=>c.getBalance({address:x.address})))
 log('Gas tBNB',...gas.map(value=>formatEther(value)))
 requireOk(gas[0]>=600000000000000n&&gas[1]>=150000000000000n,'Fund A with 0.0006 and B with 0.00015 tBNB minimum')
 requireOk(await read('balanceOf',[a.address],u)===0n&&await free(a)===zeroHash&&await read('confidentialBalanceOf',[a.address],t)===zeroHash,'Expected a fresh treasury')
 deadline=Number((await c.getBlock()).timestamp)+3600
 })
 fund(12,0)
 write(a,z,'open',[id,[a.address,b.address]])
 write(a,z,'propose',()=>[id,b.address,keccak256(toHex(id+'-invoice-1')),...enc(2)])
 check('B verified obligation',b,[20],async()=>[(await read('obligations',[id,0n]))[2]])
 write(b,z,'approve',[id,0n])
 write(a,z,'freeze',[id])
 write(a,z,'aggregate',[id,1n])
 for(const x of [a,b])write(x,z,'net',[id,x.address])
 write(a,z,'reserve',()=>[id,...enc(0)])
 check('A free, reserved, payable',a,[0,12,20],async()=>[await free(a),(await pos(a))[6],(await pos(a))[4]])
 check('A outside wrapper balance',a,[0],async()=>[await read('confidentialBalanceOf',[a.address],t)],t)
 step('underlying balance',async()=>requireOk(await read('balanceOf',[a.address],u)===0n,'Underlying remaining'))
 settle(false)
 fund(8,1)
 write(a,z,'reserve',()=>[id,...enc(1)])
 settle(true)
 for(const x of [a,b])check((x===a?'A':'B')+' free, payable, receivable',x,x===a?[0,20,0]:[20,0,20],async()=>[await free(x),...(await pos(x)).slice(4,6)])
 let cursor=0
 async function init(){
 try{
 requireOk(await c.getChainId()===97,'Wrong chain')
 log('Chain verified, loading SDK');f=await sdk();log('Runtime ready, verifying key and encrypting')
 inputs=await f.encryptValues({contractAddress:z,userAddress:a.address,values:[12,8,20].map((n,i)=>({type:i===2?'euint32':'euint64',value:n*1000000}))})
 log('Inputs ready. Fund A with 0.0006 and B with 0.00015 tBNB minimum.')
 button.disabled=false
 }catch(e){log('Initialization:',(e.shortMessage||e.message).slice(0,220));button.textContent='Retry preparation';button.disabled=false}
 }
 button.onclick=async()=>{
 button.disabled=true
 if(!inputs){button.textContent='Sign and run test';return init()}
 try{
 while(cursor<steps.length){log('Starting',steps[cursor].label);await steps[cursor].fn();cursor++}
 log('Reconciled · round complete')
 }catch(e){log('Paused at',steps[cursor].label,(e.shortMessage||e.message).slice(0,240));button.textContent='Resume signed test';button.disabled=false}
 }
 await init()
}
