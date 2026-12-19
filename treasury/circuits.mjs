import {artifacts} from './artifacts.mjs'
import {createHash} from 'node:crypto'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {DEFAULT_CIRCUIT_MANIFEST} from '@0xbow/privacy-pools-v2-sdk'
const digest=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex')
const pins=JSON.parse(fs.readFileSync('treasury/v9-candidates.json'))
const results={}
for(const [name,set] of Object.entries(pins)){
 await artifacts(name)
 const files={wasm:name+'_js/'+name+'.wasm',provingKey:'groth16_pkey.zkey',verificationKey:'groth16_vkey.json'}
 results[name]={}
 for(const [key,file] of Object.entries(files)){
 const v9=digest('.local/v9/'+name+'/'+file)
 assert.equal(v9,set[key+'Sha256'])
 results[name][key]={v9,defaultSDK:DEFAULT_CIRCUIT_MANIFEST[name][key+'Sha256']}
 }
}
const out={sdk:JSON.parse(fs.readFileSync('treasury/node_modules/@0xbow/privacy-pools-v2-sdk/package.json')).version,sha256:results}
assert.equal(out.sdk,'1.1.0')
fs.writeFileSync('evidence/phase4b/circuits.json',JSON.stringify(out,null,2))
console.log('Verified 12 pinned artifacts')
