import {build} from 'esbuild'
await build({entryPoints:['treasury/browser.ts'],bundle:true,platform:'browser',format:'esm',outfile:'public-demo/shield.js',minify:true,inject:['treasury/poly.ts'],external:['node:*','crypto','path','fs/promises'],define:{'process.env.NODE_ENV':'"production"'}})

