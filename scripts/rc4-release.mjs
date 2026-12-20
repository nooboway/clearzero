// Offline consistency checks only. No signature verification or fresh chain reads.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {requireGuarded} from '../frontend/guard.mjs'
const read=p=>fs.readFileSync(p,'utf8')
const json=p=>JSON.parse(read(p))
const digest=b=>createHash('sha256').update(b).digest('hex')
const manifest=json('evidence/rc3-implementation/release.json')
assert.deepEqual(json('public-demo/release.json').files,manifest.files)
for(const [name,hash] of Object.entries(manifest.files)){
 assert.equal(digest(fs.readFileSync('public-demo/'+name)),hash,name)
}
console.log('Matched RC3 payloads',Object.keys(manifest.files).length)
const d=json('deployments/phase2.json')
assert.equal(d.chainId,97)
requireGuarded('official',d.address,d.token)
assert.equal(digest(read('contracts/GuardedClearing.sol')),d.sourceSha256)
execFileSync('git',['diff','--exit-code','ee9f5f4','--','contracts','deployments','frontend','evidence',':(exclude)evidence/rc4'])
console.log('Deployment, guarded source, historical files and frontend unchanged')
const ids=new Set()
for(const [dir,count] of [['fhe-delivery',32],['engineering-optimization/rc2',31]]){
 const root='evidence/'+dir+'/'
 const {records,gasTotalWei,accounting,stages,id}=json(root+'receipts.json')
 assert.equal(records.length,count)
 assert.deepEqual(stages,[1,2,3,4,3,5])
 assert.deepEqual(records.filter(x=>x.op==='finish').map(x=>[x.to,x.feasible,x.events]),[[d.address,false,[4]],[d.address,true,[5]]])
 for(const r of records){
  assert(!ids.has(r.hash))
  ids.add(r.hash)
 }
 const sum=(rows,key)=>rows.reduce((n,r)=>n+BigInt(r[key]),0n)
 assert.equal(sum(records,'fee'),BigInt(gasTotalWei))
 assert.equal(accounting.length,3)
 for(const a of accounting){
  const who=a.address.toLowerCase()
  assert.equal(sum(records.filter(x=>x.to===who&&x.op==='gas'),'value'),BigInt(a.funds))
  assert.equal(sum(records.filter(x=>x.from===who),'fee'),BigInt(a.fees))
  assert.equal(BigInt(a.funds)-BigInt(a.fees),BigInt(a.remaining))
 }
 const rows=read(root+'round.ndjson').trim().split(/\r?\n/).map(JSON.parse).filter(x=>x.id===id)
 const values=op=>rows.filter(x=>x.op===op).sort((a,b)=>a.i-b.i).map(x=>x.verifiedSynthetic)
 assert.deepEqual(values('reconcile'),['80 · 100 · 20 · 0','100 · 90 · 0 · 10','90 · 80 · 0 · 10'].map(s=>s+' cUSDCMock'))
 assert.deepEqual(values('balance'),[12,0,8,0,10,10].map(n=>n+' cUSDCMock'))
 assert(rows.some(x=>x.reconciled))
 console.log(dir,count,'receipts, fee total in wei',gasTotalWei,'and authorized synthetic balances matched')
}
