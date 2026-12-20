// Negative storage fixture only. No financial action or KMS acceptance claim.
import {loadPair,parseManifest,cacheKey,validate} from '../frontend/parameters.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const m=parseManifest(JSON.parse(fs.readFileSync('evidence/fhe-delivery/manifest.json')))
const bytes=Buffer.concat(['publicKey','crs'].map(k=>fs.readFileSync('.local/fhe8/'+k)))
await validate(m,bytes)
let calls=0
const read=async(url,init)=>{
 const [start,end]=init.headers.Range.slice(6).split('-').map(Number)
 const offset=url===m.crs.url?m.publicKey.byteLength:0
 calls++
 return new Response(bytes.subarray(offset+start,offset+end+1),{status:206})
}
for(const [label,store] of [
 ['unavailable',{match:async()=>{throw Error('storage disabled')}}],
 ['truncated',{match:async()=>new Response(bytes.subarray(0,64))}],
 ['missing',null]
]){
 calls=0
 const result=await loadPair(m,store,()=>{},new AbortController().signal,read)
 assert.equal(calls,36)
 assert.deepEqual(Buffer.from(result.bytes),bytes)
 console.log(label,calls,'fixture ranges reassembled and hashed. No live network or SDK verification in this test')
}
assert.notEqual(cacheKey(m),cacheKey({...m,crs:{...m.crs,id:'0x'+'f'.repeat(64)}}))
console.log('Synthetic ID change separates cache entries')
