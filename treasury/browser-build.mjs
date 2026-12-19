import {build} from 'esbuild'
const proof=await build({entryPoints:['treasury/browser.ts'],bundle:true,platform:'browser',format:'esm',outdir:'public-demo',entryNames:'proof-[hash]',metafile:true,minify:true,inject:['treasury/poly.ts'],external:['node:*','crypto','path','fs/promises'],define:{'process.env.NODE_ENV':'"production"'}})


export const entry=Object.keys(proof.metafile.outputs).find(path=>path.endsWith('.js'))
await build({entryPoints:['treasury/loader.js'],bundle:true,format:'esm',outfile:'public-demo/shield.js',minify:true,define:{PROOF_URL:JSON.stringify(entry.slice('public-demo'.length))}})
