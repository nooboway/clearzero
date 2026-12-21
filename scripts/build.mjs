import fs from 'node:fs';
import { build } from 'esbuild';
await import('./containment.mjs')
const generated=new Set(["rounds.json","index.html","treasury.html","funding.html","shield.js","funding.js"])
const dir = 'public-demo/';
fs.mkdirSync(dir, { recursive: true });
for(const f of fs.readdirSync('frontend/fonts')){generated.add(f);fs.copyFileSync('frontend/fonts/'+f,dir+f)}
generated.add('ledger.css')
fs.copyFileSync('frontend/theme.css',dir+'ledger.css')
generated.add('404.html')
fs.writeFileSync(dir+'404.html','<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/ledger.css"><title>Page unavailable | ClearZero</title><body class="aux"><main><h1>Page unavailable</h1><a href="/">Return to ClearZero</a></main></body></html>')
generated.add('fhe-manifest.json')
fs.copyFileSync('evidence/fhe-delivery/manifest.json',dir+'fhe-manifest.json')
fs.copyFileSync('evidence/benchmarks.json',dir+'rounds.json');
fs.copyFileSync('frontend/index.html', dir + 'index.html');
for (const family of ['tfhe', 'tkms']) {
  const root = 'node_modules/@fhevm/sdk/_esm/wasm/' + family + '/';
  for (const v of fs.readdirSync(root)) {
    const name = family === 'tfhe' ? 'tfhe_bg' : 'kms_lib_bg';
    if (fs.existsSync(root + v + '/' + name + '.wasm'))
      generated.add(name+"."+v+".wasm"),fs.copyFileSync(root + v + '/' + name + '.wasm', dir + name + '.' + v + '.wasm');
  }
}
const app=await build({metafile:true,
  entryPoints: ['frontend/app.js'],
  outdir: dir,
  splitting: true,
  bundle: true,
  platform: 'browser',
  external: ['node:url'],
  format: 'esm',
  minify: true,
  define: { 'process.env.NODE_ENV': '"production"' },
});
const pinned=Object.entries(app.metafile.outputs).filter(([name,out])=>
 name.includes('.wasm.base64-')&&Object.keys(out.inputs).some(key=>/v(1\.6\.2|0\.14\.3)\//.test(key))
).map(([name])=>'/'+name.split('/').pop())
if(pinned.length!==2)throw Error('Review pinned SDK modules '+JSON.stringify(pinned))
fs.writeFileSync(dir+'index.html',fs.readFileSync(dir+'index.html','utf8').replace('/*theme*/',()=>fs.readFileSync('frontend/theme.css','utf8')).replace('<style>', '<meta name="fhe-modules" content="'+pinned.join(',')+'"><style>'))
if(fs.existsSync('treasury/node_modules/@0xbow/privacy-pools-v2-sdk')){generated.add((await import('../treasury/browser-build.mjs')).entry.split('/').pop());fs.copyFileSync('frontend/treasury.html','public-demo/treasury.html')}else throw Error('Install treasury dependencies with npm ci --prefix treasury')
await build({entryPoints:['treasury/funding.mjs'],bundle:true,platform:'browser',format:'esm',outfile:'public-demo/funding.js',minify:true})
fs.copyFileSync('frontend/funding.html','public-demo/funding.html')
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
const files={}
for(const path of Object.keys(app.metafile.outputs))generated.add(path.split("/").pop())
for(const name of generated){
 if(/\.(html|json)$/.test(name)){
  const text=fs.readFileSync(dir+name,'utf8').replaceAll('\r\n','\n')
  fs.writeFileSync(dir+name,text)
 }
 const buffer=fs.readFileSync(dir+name)
 if(name==='shield.js'&&buffer.length>50000)throw Error('Treasury bootstrap budget exceeded')
 if(!name.endsWith('.wasm')&&/0x4e80713f6d0d3e48ccb87d67624be7844e1aef0c|0xf7c0801871910e132f504ed8673253e9a3b71320|eyJ[\w-]{12,}\.[\w-]{12,}\.[\w-]{12,}|BEGIN (?:RSA )?PRIVATE KEY/i.test(buffer.toString()))throw Error('Review artifact '+name)
 files[name]=createHash('sha256').update(buffer).digest('hex')
}
fs.writeFileSync(dir+'release.json',JSON.stringify({imports:Object.fromEntries(Object.entries(app.metafile.outputs).map(([file,m])=>[file,m.imports])),commit:execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),files},null,2))
