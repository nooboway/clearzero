// Diagnostic entry. No wallet, dashboard or write actions.
import {createPublicClient,http} from 'viem'
import {createFhevmClient,chain,sepolia,initFhevmRuntime,setFhevmRuntimeConfig} from '../frontend/crypto.js'
import {validate,cacheKey,parseManifest} from '../frontend/parameters.mjs'
const now=()=>performance.now()
const digest=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(x=>x.toString(16).padStart(2,'0')).join('')
export async function run(m,config){
 parseManifest(m)
 const {strategy,workers,external,local,rpc,fault}=config
 const d=window.diagnostic
 const start=now()
 const mark=label=>d.events.push([label,now()-start])
 const key=cacheKey(m)
 const cache=await caches.open('rc3-public')
 const hit=await cache.match(key)
 d.pair=hit?'cache':strategy
 const retrieve=async()=>{
 if(hit)return new Uint8Array(await hit.arrayBuffer())
 if(local)return Uint8Array.fromBase64(local)
 if(strategy==='native'||strategy==='runtime')return
 const ctrl=new AbortController()
 const get=async a=>{
 const whole=strategy==='whole'
 const step=whole?a.byteLength:strategy*1024
 let pos=0
 const bytes=new Uint8Array(a.byteLength)
 const worker=async()=>{
 while(pos<a.byteLength){
 const lo=pos,hi=Math.min(lo+step,a.byteLength)-1
 pos+=step
 for(let attempt=0;attempt<2;attempt++){
 const clock=now()
 try{
 const resp=await fetch(a.url,{credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',headers:whole?{}:{Range:'bytes='+lo+'-'+hi},signal:AbortSignal.any([ctrl.signal,AbortSignal.timeout(50000)])})
 if(resp.status!==(whole?200:206))throw Error('unexpected status '+resp.status)
 if(fault&&!attempt&&a===m.crs&&lo===0){await resp.body.cancel();throw Error('controlled interruption')}
 const piece=new Uint8Array(await resp.arrayBuffer())
 if(piece.length!==hi-lo+1)throw Error('truncated')
 bytes.set(piece,lo)
 break
 }catch(e){
 d.events.push(['interruption',now()-start,lo,attempt,now()-clock,e.name])
 if(attempt||ctrl.signal.aborted)throw e
 }
 }
 }
 }
 await Promise.all(Array.from({length:workers},worker))
 mark(a===m.crs?'crs':'key')
 return bytes
 }
 try{
 const [pk,crs]=await Promise.all([get(m.publicKey),get(m.crs)])
 return new Blob([pk,crs]).bytes()
 }finally{ctrl.abort()}
 }
 const engine=async()=>{
 setFhevmRuntimeConfig({singleThread:true,...external?{locateFile:n=>new URL('/'+n,location.origin)}:{}})
 await initFhevmRuntime()
 mark('runtime')
 }
 const [bytes]=await Promise.all([retrieve(),engine()])
 if(strategy==='runtime'){return}
 const supplied=bytes?await validate(m,bytes):undefined
 mark('client')
 const client=createFhevmClient({chain,publicClient:createPublicClient({chain,transport:http('https://bsc-testnet-rpc.publicnode.com')}),options:{keyVerification:{chain:sepolia,client:createPublicClient({chain:sepolia,transport:http(rpc,{timeout:12000,retryCount:1})})},fheEncryptionKey:supplied}})
 const result=await client.fetchFheEncryptionKeyBytes()
 mark('verified')
 for(const [a,b] of [[m.publicKey,result.publicKeyBytes],[m.crs,result.crsBytes]]){
 if(a.id!==b.id||a.byteLength!==b.bytes.length||a.sha256!==await digest(b.bytes))throw Error('identity or integrity mismatch')
 }
 if(!hit)await cache.put(key,new Response(bytes??new Blob([result.publicKeyBytes.bytes,result.crsBytes.bytes])))
 mark('ready')
 if(config.proof){
 const p=await client.encryptValues({contractAddress:'0xf6de803c23e7ffc563dca42bf389cf573a6758cd',userAddress:'0x0000000000000000000000000000000000000001',values:[{type:'euint32',value:17000000}],options:{signal:AbortSignal.timeout(90000),onProgress:()=>mark('progress')}})
 if(p.inputProof.length<=2||p.encryptedValues.length!==1)throw Error('missing proof')
 d.proofBytes=(p.inputProof.length-2)/2
 mark('proof')
 }
}
