import fs from 'node:fs'
import assert from 'node:assert/strict'
import {toHex} from 'viem'
import {parseManifest} from '../frontend/parameters.mjs'
const m=parseManifest(JSON.parse(fs.readFileSync('evidence/fhe-delivery/manifest.json')))
const get=async(url,method='GET')=>{
 const r=await fetch(url,{method,signal:AbortSignal.timeout(30000),redirect:'error'})
 assert(r.ok)
 return r
}
const x=(await (await get(m.relayerUrl+'/v2/keyurl')).json()).response
const info={time:new Date().toISOString()}
for(const [name,a] of Object.entries({publicKey:x.fheKeyInfo[0].fhePublicKey,crs:x.crs[2048]})){
 const id=toHex(BigInt(a.dataId),{size:32})
 assert.equal(id,m[name].id,'Review rotated identity before proceeding')
 assert.equal(a.urls[0],m[name].url)
 const size=Number((await get(a.urls[0],'HEAD')).headers.get('content-length'))
 assert.equal(size,m[name].byteLength)
 info[name]={id,size,expectedSHA256:m[name].sha256}
}
fs.writeFileSync('evidence/rc3-delivery/discovery.json',JSON.stringify(info,null,2),{flag:'wx'})
console.log('Active pair matches pinned IDs and sizes')
