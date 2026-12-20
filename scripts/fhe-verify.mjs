import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {createPublicClient,http} from 'viem'
import {bscTestnet} from 'viem/chains'
import {generatePrivateKey,privateKeyToAccount} from 'viem/accounts'
const dir='.local/fhe8/',out='evidence/fhe-delivery/'
const json=p=>JSON.parse(fs.readFileSync(p))
if(!fs.existsSync(dir+'candidate.json'))await import('./fhe-retrieve.mjs')
const m=json(dir+'candidate.json')
if(!process.argv.includes('--record')){
 const published=json(out+'manifest.json')
 for(const key of ['publicKey','crs'])for(const property of ['url','id','sha256','byteLength'])assert.equal(published[key][property],m[key][property])
}
const evidence={at:new Date().toISOString(),sdk:json('node_modules/@fhevm/sdk/package.json').version,integrity:json('package-lock.json').packages['node_modules/@fhevm/sdk'].integrity}
assert.equal(evidence.sdk,m.sdkVersion)
assert.equal(evidence.sdk,'0.14.9')
assert.equal(evidence.integrity,json('node_modules/.package-lock.json').packages['node_modules/@fhevm/sdk'].integrity)
function data(key){
 const bytes=new Uint8Array(fs.readFileSync(dir+key))
 assert.equal(bytes.length,m[key].byteLength)
 assert.equal(createHash('sha256').update(bytes).digest('hex'),m[key].sha256)
 return {id:m[key].id,bytes}
}
const fheEncryptionKey={publicKeyBytes:data('publicKey'),crsBytes:{...data('crs'),capacity:2048},metadata:{chainId:97,relayerUrl:m.relayerUrl}}
const watchdog=setTimeout(()=>{console.error('SDK timeout');process.exit(1)},120000).unref()
const initial=Date.now(),raw=global.fetch
let start,request
global.fetch=async(input,init)=>{
 const u=new URL(input.url??input)
 if(u.host.includes('amazonaws.com'))throw Error('Unexpected SDK artifact download')
 if(u.origin===m.relayerUrl){
 console.log(u.pathname)
 if(start&&!request)request=Date.now()
 }
 return raw(input,init)
}
const {createFhevmClient,initFhevmRuntime,setFhevmRuntimeConfig}=await import('@fhevm/sdk/viem')
const {bscTestnet:chain,sepolia}=await import('@fhevm/sdk/chains')
assert.equal(chain.id,97)
assert.equal(sepolia.fhevm.contracts.kmsGeneration.address,m.kms)
assert.equal(chain.fhevm.gateway.id,sepolia.fhevm.gateway.id)
const imported=Date.now()
evidence.importMs=imported-initial
setFhevmRuntimeConfig({singleThread:true})
await initFhevmRuntime()
const runtime=Date.now()
evidence.runtimeMs=runtime-imported
const client=createFhevmClient({chain,publicClient:createPublicClient({chain:bscTestnet,transport:http('https://bsc-testnet-rpc.publicnode.com')}),options:{keyVerification:{chain:sepolia,client:createPublicClient({transport:http('https://ethereum-sepolia-rpc.publicnode.com')})},fheEncryptionKey}})
await client.fetchFheEncryptionKeyBytes()
m.verifiedAt=new Date().toISOString()
evidence.verificationMs=Date.now()-runtime
console.log('verified',evidence.verificationMs)
const userAddress=privateKeyToAccount(generatePrivateKey()).address
start=Date.now()
const result=await client.encryptValues({contractAddress:json('deployments/phase2.json').address,userAddress,values:[{type:'euint32',value:17000000},{type:'euint64',value:20000000}]})
assert(request)
assert.equal(result.encryptedValues.length,2)
assert(result.inputProof.length>2)
Object.assign(evidence,{beforeFirstRelayerRequestMs:request-start,relayerAndValidationMs:Date.now()-request,handles:result.encryptedValues.length,proofBytes:(result.inputProof.length-2)/2})
console.log(evidence)
if(process.argv.includes('--record')){
 const {parseManifest}=await import('../frontend/parameters.mjs')
 parseManifest(m)
 fs.writeFileSync(dir+'manifest.json',JSON.stringify(m,null,2))
 fs.renameSync(dir+'manifest.json',out+'manifest.json')
 fs.writeFileSync(out+'node.json',JSON.stringify(evidence,null,2))
}
clearTimeout(watchdog)
