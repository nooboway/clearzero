import {build} from 'esbuild'
import {resolve} from 'node:path'
import {execFileSync} from 'node:child_process'
const repo=resolve('.local/pprepo')
if(execFileSync('git',['-C',repo,'rev-parse','HEAD'],{encoding:'utf8'}).trim()!=='61fac03acd1fc306164ddc234f7fac4147d04493')throw Error('SDK revision mismatch')
const alias=Object.fromEntries(['evm','core'].map(n=>['@privacy-pools-v2/'+n+'-sdk',resolve(repo,'packages',n+'-sdk/src/index.ts')]))
const opts={alias,bundle:true,format:'esm',nodePaths:[resolve('treasury/node_modules')]}
await build({...opts,stdin:{contents:"export * from '@privacy-pools-v2/evm-sdk';export {buildSecretDerivationPayload} from './.local/pprepo/apps/sample-web/src/secretDerivationPayload.ts'",resolveDir:process.cwd()},platform:'node',packages:'external',outfile:'treasury/sdk.generated.mjs'})
