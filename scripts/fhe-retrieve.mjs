import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {createPublicClient,http,toHex} from 'viem'
import {bscTestnet,sepolia} from '@fhevm/sdk/chains'
fs.mkdirSync('.local/fhe8',{recursive:true})
const dir='.local/fhe8/', out='evidence/fhe-delivery/'
const relayerUrl=bscTestnet.fhevm.relayerUrl, start=Date.now()
const m={schemaVersion:1,sdkVersion:'0.14.9',hostChainId:bscTestnet.id,verificationChainId:sepolia.id,relayerUrl,kms:sepolia.fhevm.contracts.kmsGeneration.address}
const c=createPublicClient({transport:http('https://bsc-testnet-rpc.publicnode.com',{timeout:12000,retryCount:1})})
async function balances(){
 assert.equal(await c.getChainId(),97)
 const blockNumber=await c.getBlockNumber()
 const addresses=JSON.parse(fs.readFileSync('evidence/budget.json')).addresses
 const wei=await Promise.all(addresses.map(async address=>String(await c.getBalance({address,blockNumber}))))
 fs.writeFileSync(out+'balances.json',JSON.stringify({block:String(blockNumber),addresses,wei},null,2))
}
const b=balances().catch(e=>console.error(e.name))
const r=await fetch(relayerUrl+'/v2/keyurl',{signal:AbortSignal.timeout(20000)})
assert(r.ok)
const {response:x}=await r.json()
m.discoveryMs=Date.now()-start
async function get(name,entry){
 const url=entry.urls[0],id=toHex(BigInt(entry.dataId),{size:32})
 assert(/^https:\/\/zama-mpc-testnet-public-[a-z0-9]+\.s3\.eu-west-1\.amazonaws\.com\/[\w/-]+$/.test(url))
 const t=Date.now()
 const head=await fetch(url,{method:'HEAD',signal:AbortSignal.timeout(20000)})
 const size=Number(head.headers.get('content-length'))
 console.log(name,head.status,size)
 assert(head.ok&&size>0&&size<16000000)
 const chunk=131072, parts=[],jobs=Array.from({length:Math.ceil(size/chunk)},(_,i)=>i)
 async function worker(){
 while(jobs.length){
 const i=jobs.shift(),a=i*chunk,z=Math.min(size-1,a+chunk-1)
 const path=dir+id+'-'+i
 if(process.argv.includes('--resume')&&fs.existsSync(path)&&fs.statSync(path).size===z-a+1){parts[i]=fs.readFileSync(path);continue}
 const res=await fetch(url,{headers:{Range:'bytes='+a+'-'+z},signal:AbortSignal.timeout(90000)})
 assert.equal(res.status,206)
 assert.equal(res.headers.get('content-range'),'bytes '+a+'-'+z+'/'+size)
 parts[i]=Buffer.from(await res.arrayBuffer())
 assert.equal(parts[i].length,z-a+1)
 fs.writeFileSync(path,parts[i])
 }
 }
 await Promise.all(Array.from({length:6},worker))
 const data=Buffer.concat(parts)
 fs.writeFileSync(dir+name,data)
 m[name]={url,id,...name==='crs'?{capacity:2048}:{},byteLength:size,sha256:createHash('sha256').update(data).digest('hex'),elapsedMs:Date.now()-t}
 console.log(m[name])
}
await Promise.all([get('publicKey',x.fheKeyInfo[0].fhePublicKey),get('crs',x.crs[2048]),b])
m.retrievedAt=new Date().toISOString()
fs.writeFileSync(dir+'candidate.json',JSON.stringify(m,null,2))
