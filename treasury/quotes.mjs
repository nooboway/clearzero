import {dry,api,eth,usdc,bnb} from './near.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const file='.local/near-partner.jwt'
const key=process.env.NEAR_INTENTS_API_KEY|| (fs.existsSync(file)?fs.readFileSync(file,'utf8').trim():'')
const r=await fetch(api+'/tokens')
assert(r.ok)
const tokens=await r.json()
const selected=tokens.filter(t=>t.blockchain==='bsc'||[eth,usdc].includes(t.assetId))
for(const id of [eth,usdc,bnb])assert.equal(selected.filter(t=>t.assetId===id).length,1)
const out={catalogDate:r.headers.get('date'),selected,fdusd:tokens.filter(t=>t.blockchain==='bsc'&&/fdusd|c5f0f7b66764f6ec8c8dff7ba683102295e16409/i.test(JSON.stringify(t))),authenticated:!!key,quotes:[]}
for(const mode of ['basic','advanced'])for(const id of [eth,usdc]){
 const q=await dry(id,mode,key)
 out.quotes.push(q)
 console.log(mode,id,q.status)
}
fs.writeFileSync('evidence/sponsor/quotes.json',JSON.stringify(out,null,2))
