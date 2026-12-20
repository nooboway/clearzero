import {trial,app} from './rc3-run.mjs'
import {createServer} from 'node:http'
import {build} from 'esbuild'
import fs from 'node:fs'
import {basename} from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const m=JSON.parse(fs.readFileSync('evidence/fhe-delivery/manifest.json'))
const live=JSON.parse(fs.readFileSync('evidence/rc3-delivery/discovery.json'))
const release=JSON.parse(fs.readFileSync('evidence/engineering-optimization/rc2/release.json'))
const sum=x=>createHash('sha256').update(x).digest('hex')
const pair=Buffer.concat(['publicKey','crs'].map(k=>{
 const bytes=fs.readFileSync('.local/fhe8/'+k)
 assert.equal(m[k].id,live[k].id)
 assert.equal(sum(bytes),m[k].sha256)
 return bytes
}))
const {outputFiles}=await build({entryPoints:['scripts/rc3-minimal.js'],bundle:true,format:'esm',platform:'browser',splitting:true,external:['node:url'],outdir:'unused',write:false,minify:true})
const contents=new Map(outputFiles.map(o=>['/'+basename(o.path),o.contents]))
const server=createServer((req,res)=>{
 const path=new URL(req.url,'http://127.0.0.1').pathname
 const filename=path==='/'?'index.html':path.slice(1)
 let body=contents.get(path)
 if(path==='/lab')body='<meta charset=utf-8><title>SDK control</title>'
 else if(!body&&Object.hasOwn(release.files,filename)){
 body=fs.readFileSync('public-demo/'+filename)
 assert.equal(sum(body),release.files[filename])
 }
 if(!body){res.writeHead(404).end();return}
 res.writeHead(200,{'Content-Type':path.endsWith('.js')?'text/javascript':path.endsWith('.wasm')?'application/wasm':path.endsWith('.json')?'application/json':'text/html','Cache-Control':path.endsWith('.js')||path.endsWith('.wasm')?'public,max-age=3600':'no-store'})
 res.end(body)
})
await new Promise(resolve=>server.listen(19763,'127.0.0.1',resolve))
const base='http://127.0.0.1:19763'
try{
 for(const name of process.argv.slice(2)){
 const [mode,kind,w,round]=name.split('-')
 const h1=name.includes('-h1')
 const external=name.includes('-external')
 const rpc=kind==='drpc'?'https://sepolia.drpc.org':'https://ethereum-sepolia-rpc.publicnode.com'
 const opts={h1}
 if(mode==='cache'){
 opts.profile='.local/rc3-'+kind+'-'+round
 opts.pass=w
 if(w==='prime')assert(!fs.existsSync(opts.profile))
 }
 const origin=mode==='app'?base+(external?'/?wasm=external':'/'):base+'/lab'
 await trial(name,origin,async(page,t)=>{
 if(mode==='app')return app(page,t)
 const local=mode==='rpc'||(mode==='cache'&&w==='prime')
 const config={external,strategy:mode==='runtime'?'runtime':mode==='rpc'||mode==='cache'?'native':kind,workers:Number(w)||1,fault:name.includes('-fault'),rpc,proof:name.includes('-proof')}
 t.config=config
 const clock=Date.now()
 try{
 await page.evaluate(async({m,config,local})=>{
 const t=performance.now()
 const lib=await import('/rc3-minimal.js')
 diagnostic.importMs=performance.now()-t
 await Promise.race([lib.run(m,{...config,local}),new Promise((_,reject)=>setTimeout(()=>reject(Error('120s diagnostic stop')),120000))])
 },{m,config,local:local?pair.toString('base64'):null})
 }finally{t.ready=Date.now()-clock}
 },opts)
 }
}finally{server.closeAllConnections();server.close()}
