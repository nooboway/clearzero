import {test} from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {parseManifest,cacheKey,validate,loadPair,shared,bounded,prepare} from '../frontend/parameters.mjs'
const manifest=JSON.parse(fs.readFileSync('evidence/fhe-delivery/manifest.json'))
const fixture=structuredClone(manifest)
const parts=[Uint8Array.of(1,2),Uint8Array.of(3,4)]
for(const [i,name] of ['publicKey','crs'].entries())Object.assign(fixture[name],{byteLength:2,sha256:createHash('sha256').update(parts[i]).digest('hex')})
const bytes=Uint8Array.of(1,2,3,4)
const notify=()=>{},signal=new AbortController().signal
test('release manifest rejects wrong networks, origins, schema, key IDs, digests and capacity',()=>{
 parseManifest(manifest)
 for(const patch of [{schemaVersion:2},{hostChainId:56},{verificationChainId:97},{relayerUrl:'https://example.org'},{sdkVersion:'0.11.1'},{verifiedAt:null},{kms:'0x00'}])assert.throws(()=>parseManifest({...manifest,...patch}))
 for(const patch of [{capacity:1024},{url:'http://example.org'},{id:manifest.publicKey.id},{sha256:'invalid'},{byteLength:0}])assert.throws(()=>parseManifest({...manifest,crs:{...manifest.crs,...patch}}))
})
test('truncation and same-size bit errors are rejected',async()=>{
 await validate(fixture,bytes)
 await assert.rejects(validate(fixture,bytes.slice(0,3)))
 await assert.rejects(validate(fixture,new Uint8Array(4)))
})
test('reuses a complete pair offline and replaces corrupted data from real-format ranges',async()=>{
 const hit={match:async()=>new Response(bytes)}
 const result=await loadPair(fixture,hit,notify,signal,()=>assert.fail())
 assert.equal(result.source,'cache')
 const replaced=await loadPair(fixture,{match:async()=>new Response(new Uint8Array(4))},notify,signal,async url=>new Response(parts[Number(url.includes('CRS'))],{status:206}))
 assert.equal(replaced.source,'official')
 assert.notEqual(cacheKey(fixture),cacheKey(manifest))
})
test('interrupted download never commits partial bytes',async()=>{
 let calls=0
 await assert.rejects(loadPair(fixture,null,notify,signal,async()=>{calls++;throw Error('interrupted')}))
 assert(calls>=2)
})
test('rotated KMS failure blocks use even with matching local checksum',async()=>{
 const engine=async()=>({chain:{id:97,fhevm:{relayerUrl:fixture.relayerUrl}},sepolia:{id:11155111,fhevm:{contracts:{kmsGeneration:{address:fixture.kms}}}}})
 const options={engine,notify,manifest:async()=>fixture,store:async()=>({match:async()=>new Response(bytes)}),makeClient:()=>({fetchFheEncryptionKeyBytes:async()=>{throw Error('stale')}})}
 await assert.rejects(prepare(options),/verification failed/)
})
test('runtime deduplicates concurrent calls and retries failures with a bound',async()=>{
 let calls=0
 const engine=shared(async()=>{if(++calls===1)throw Error('transient');return calls})
 await assert.rejects(engine())
 assert.deepEqual(await Promise.all([engine(),engine(),engine()]),[2,2,2])
 await assert.rejects(bounded(new Promise(()=>{}),5,'network'),/timed out/)
})

test('same-tab retry resumes only matching ranges and clears them on a bad digest',async()=>{
 const resume={},calls=[]
 const fetchPart=async url=>{
 const index=Number(url.includes('CRS'))
 calls.push(index)
 if(index)throw Error('interrupted')
 return new Response(parts[index],{status:206})
 }
 await assert.rejects(loadPair(fixture,null,notify,signal,fetchPart,resume))
 assert.equal(resume.parts.size,1)
 await assert.rejects(loadPair(fixture,null,notify,signal,async url=>{
 assert(url.includes('CRS'))
 return new Response(Uint8Array.of(5,6),{status:206})
 },resume),/checksum/)
 assert.equal(resume.parts.size,0)
 await assert.rejects(loadPair(fixture,null,notify,signal,fetchPart,resume))
 const changed={...fixture,schemaVersion:2}
 let count=0
 const result=await loadPair(changed,null,notify,signal,async url=>{
 count++
 return new Response(parts[Number(url.includes('CRS'))],{status:206})
 },resume)
 assert.equal(count,2)
 assert.deepEqual(result.bytes,bytes)
 assert.equal(resume.parts.size,0)
})
