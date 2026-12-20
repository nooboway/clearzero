// Read-only. Never upload bytes or write to the pinned manifest.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
const root=process.argv[2]
assert(root,'Pass an unpacked Anoma SDK package directory')
const pkg=JSON.parse(fs.readFileSync(join(root,'package.json')))
assert.equal(pkg.name,'@anomaorg/anoma-app-sdk')
assert.equal(pkg.version,'2.0.1')
const types=fs.readFileSync(join(root,'dist/index.d.ts'),'utf8')
const symbols=Object.fromEntries(['SupportedChainConfig','ParametersDraftResolver','addReceiver','TransferBuilder','TransferBackendClient','IndexerClient','allSupportedChains','createUserKeyringFromPasskey'].map(s=>[s,new RegExp('\\b'+s+'\\b').test(types)]))
const sdk={name:pkg.name,version:pkg.version,license:pkg.license,paths:Object.keys(pkg.exports),typesSha256:createHash('sha256').update(types).digest('hex'),symbols}
const m=JSON.parse(fs.readFileSync('evidence/fhe-delivery/manifest.json'))
const response=await fetch(m.relayerUrl+'/v2/keyurl',{redirect:'error',signal:AbortSignal.timeout(20000)})
assert(response.ok)
const {response:d}=await response.json()
const checks={capacities:Object.keys(d.crs)}
for(const [key,entry] of [['crs',d.crs[2048]],['publicKey',d.fheKeyInfo[0].fhePublicKey]]){
 const {url,id,byteLength}=m[key]
 assert.equal(BigInt(id),BigInt(entry.dataId))
 assert.deepEqual(entry.urls,[url])
 const res=await fetch(url,{headers:{Range:'bytes=0-0',Origin:'https://clearzero-rc3-lab-964acfe.vercel.app'},redirect:'error',signal:AbortSignal.timeout(20000)})
 assert.equal(res.status,206)
 assert.equal(res.headers.get('content-range'),'bytes 0-0/'+byteLength)
 assert.equal((await res.arrayBuffer()).byteLength,1)
 checks[key]={id,url,byteLength,cors:res.headers.get('access-control-allow-origin'),encoding:res.headers.get('content-encoding')}
}
console.log(JSON.stringify({time:new Date(),sdk,checks},null,2))
