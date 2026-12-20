import {trial} from './rc3-run.mjs'
import {createServer} from 'node:http'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const files=['crypto-WMTUWYZS.js','tfhe_bg.wasm.base64-7LPN346F.js','tfhe_bg.v1.6.2.wasm']
const read=file=>JSON.parse(fs.readFileSync(file))
const a=read('evidence/fhe-delivery/production.json'),b=read('evidence/engineering-optimization/rc2/release.json')
for(const f of files)assert.equal(a.files[f],b.files[f])
const roots={base:'https://clearzero-bsc-4e80713f.vercel.app',rc2:'https://clearzero-rc2-0ebe026.vercel.app',local:'http://127.0.0.1:19764'}
const server=createServer((req,res)=>{
 const file=req.url.slice(1)
 if(!files.includes(file)&&file!=='release.json'){res.writeHead(404).end();return}
 res.setHeader('Content-Type',file.endsWith('json')?'application/json':file.endsWith('js')?'text/javascript':'application/wasm')
 res.end(fs.readFileSync('public-demo/'+file))
})
await new Promise(resolve=>server.listen(19764,'127.0.0.1',resolve))
try{
 for(const entry of process.argv.slice(2)){
 const [site,transport]=entry.split('-')
 await trial('static-'+entry,roots[site]+'/release.json',async(page,t)=>{
 t.results=[]
 const live=await page.evaluate(()=>JSON.parse(document.body.innerText))
 assert.equal(live.commit,site==='base'?a.commit:b.commit)
 for(const file of files){
 const item=await page.evaluate(async file=>{
 const begin=performance.now()
 try{
 const response=await fetch('/'+file,{signal:AbortSignal.timeout(60000)})
 const data=await response.arrayBuffer()
 const elapsed=performance.now()-begin
 const digest=await crypto.subtle.digest('SHA-256',data)
 return {file,size:data.byteLength,elapsed,sha256:Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')}
 }catch(e){return {file,error:e.name,elapsed:performance.now()-begin}}
 },file)
 t.results.push(item)
 if(!item.error)assert.equal(item.sha256,a.files[file])
 }
 assert(t.results.every(x=>!x.error),'incomplete static trial')
 },{h1:transport==='h1'})
 }
}finally{server.closeAllConnections();server.close()}
