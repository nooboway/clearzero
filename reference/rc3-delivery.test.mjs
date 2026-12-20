import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {loadPair} from '../frontend/parameters.mjs'

const m=JSON.parse(readFileSync('evidence/fhe-delivery/manifest.json'))
const data=new Map()
for(const [name,size] of [['publicKey',77],['crs',9*131072+7]]){
 const bytes=Uint8Array.from({length:size},(_,i)=>i%251)
 data.set(m[name].url,bytes)
 Object.assign(m[name],{byteLength:size,sha256:createHash('sha256').update(bytes).digest('hex')})
}
const run=(fetch,signal=new AbortController().signal)=>loadPair(m,null,()=>{},signal,fetch,{})
test('six shared slots, exact tail and fourth attempt retain assembled ranges',async()=>{
 let active=0,peak=0,tries=0,requests=0
 const result=await run(async(url,{headers})=>{
  requests++
  peak=Math.max(peak,++active)
  await new Promise(resolve=>setTimeout(resolve,5))
  active--
  const [a,b]=headers.Range.slice(6).split('-').map(Number)
  assert(b-a<131072)
  if(url===m.publicKey.url&&++tries<4)throw Error('test interruption')
  return new Response(data.get(url).slice(a,b+1),{status:206})
 })
 assert.equal(peak,6)
 assert.equal(tries,4)
 assert.equal(requests,14)
 assert.deepEqual(result.supplied.crsBytes.bytes,data.get(m.crs.url))
})
test('four failures exhaust a range and cancel remaining work',async()=>{
 let key=0
 await assert.rejects(run(async url=>{if(url===m.publicKey.url)key++;throw Error('offline')}),/four attempts/)
 assert.equal(key,4)
})
test('enclosing deadline cancels backoff before a retry starts',async()=>{
 const abort=new AbortController()
 let requests=0
 await assert.rejects(run(async()=>{
  if(++requests===1)setTimeout(()=>abort.abort(),15)
  throw Error('offline')
 },abort.signal),{name:'AbortError'})
 assert.equal(requests,6)
})
