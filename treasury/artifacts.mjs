import fs from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const manifest=JSON.parse(fs.readFileSync('treasury/v9-candidates.json'))
export async function artifacts(name){
 const dir='.local/v9/'+name+'/'
 fs.mkdirSync(dir+name+'_js',{recursive:true})
 await Promise.all(Object.entries({wasm:name+'_js/'+name+'.wasm',verificationKey:'groth16_vkey.json',provingKey:'groth16_pkey.zkey'}).map(async ([key,file])=>{
 const path=dir+file,hash=manifest[name][key+'Sha256']
 const digest=data=>createHash('sha256').update(data).digest('hex')
 if(fs.existsSync(path)&&digest(fs.readFileSync(path))===hash)return
 const r=await fetch('https://gateway.pinata.cloud/ipfs/'+manifest[name][key],{signal:AbortSignal.timeout(240000)})
 assert(r.ok,name+' '+key+' HTTP '+r.status)
 const data=Buffer.from(await r.arrayBuffer())
 assert.equal(digest(data),hash)
 fs.writeFileSync(path,data)
 }))
}
