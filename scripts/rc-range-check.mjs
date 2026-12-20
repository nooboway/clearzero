import fs from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const dir='evidence/engineering-optimization/rc2/'
const release=JSON.parse(fs.readFileSync(dir+'release.json'))
const results=fs.readFileSync(dir+'hosted.txt','utf8')
for(const [file,hash] of Object.entries(release.files)){
 if(results.includes('matched '+file+' '))continue
 const size=fs.statSync('public-demo/'+file).size
 const data=Buffer.alloc(size)
 const step=65536
 let offset=0
 async function part(){
 while(offset<size){
 const start=offset,end=Math.min(offset+step,size)-1
 offset+=step
 for(let i=0;i<4;i++){
 try{
 const r=await fetch('https://clearzero-rc2-0ebe026.vercel.app/'+file,{headers:{Range:'bytes='+start+'-'+end},signal:AbortSignal.timeout(75000),redirect:'error'})
 assert.equal(r.status,206)
 assert.equal(r.headers.get('content-range'),'bytes '+start+'-'+end+'/'+size)
 const b=Buffer.from(await r.arrayBuffer())
 assert.equal(b.length,end-start+1)
 b.copy(data,start)
 break
 }catch(e){if(i===3)throw e}
 }
 }
 }
 await Promise.all(Array.from({length:5},part))
 assert.equal(createHash('sha256').update(data).digest('hex'),hash)
 console.log('matched',file,size,hash)
}
