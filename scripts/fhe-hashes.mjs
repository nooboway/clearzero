import {createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const base=process.argv[2]+'/'
const manifest=Buffer.from(readFileSync(process.argv[3]??'evidence/fhe-delivery/release.json','utf8').replaceAll('\r\n','\n'))
const release=JSON.parse(manifest)
const hash=data=>createHash('sha256').update(data).digest('hex')
const queue=Object.entries({'release.json':hash(manifest),...release.files})
console.log(new Date().toISOString(),base,release.commit)
async function verify(){
 while(queue.length){
 const [file,want]=queue.shift()
 let ok=false
 for(let retry=0;retry<2&&!ok;retry++){
 try{
 const response=await fetch(base+file,{signal:AbortSignal.timeout(360000),redirect:'error'})
 assert.equal(response.status,200)
 const bytes=await response.arrayBuffer()
 assert.equal(hash(new Uint8Array(bytes)),want)
 console.log('matched',file,bytes.byteLength)
 ok=true
 }catch(e){console.log('check failed',file,e.name,e.cause?.code??'')}
 }
 if(!ok)process.exitCode=1
 }
}
await Promise.all(Array.from({length:4},verify))
