import {DEFAULT_CIRCUIT_MANIFEST} from '@0xbow/privacy-pools-v2-sdk'
import solc from '../.local/solc5/node_modules/solc/index.js'
import {createPublicClient,http,keccak256} from 'viem'
import {bsc} from 'viem/chains'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
const info=JSON.parse(fs.readFileSync('evidence/sponsor/chain56.json'))
const root='.local/pprepo',revision=execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim()
assert.equal(revision,'61fac03acd1fc306164ddc234f7fac4147d04493')
const c=createPublicClient({chain:bsc,transport:http(info.config.rpcUrl)})
assert.equal(await c.getChainId(),56)
const settings={optimizer:{enabled:true,runs:10000},viaIR:true,evmVersion:'prague',outputSelection:{'*':{'*':['evm.deployedBytecode.object']}}}
const strip=hex=>hex.slice(0,-4-2*parseInt(hex.slice(-4),16))
const result={revision,compiler:solc.version(),circuits:{}}
for(const [name,rec] of Object.entries(info.verifiers)){
 const dir=root+'/packages/circuits/build/'+name+'/'
 const source=fs.readFileSync(dir+'groth16_verifier.sol','utf8')
 const input={language:'Solidity',settings,sources:{'verifier.sol':{content:source}}}
 const compiled=JSON.parse(solc.compile(JSON.stringify(input))).contracts['verifier.sol'].Groth16Verifier.evm.deployedBytecode.object
 const code=await c.getCode({address:rec.address})
 assert.equal(keccak256(code),rec.runtime)
 const matches=strip(code.slice(2))===strip(compiled)
 const hashes={}
 for(const path of [name+'_js/'+name+'.wasm','groth16_vkey.json','groth16_pkey.zkey','groth16_verifier.sol'])hashes[path]=createHash('sha256').update(/json$|sol$/.test(path)?fs.readFileSync(dir+path,'utf8').replaceAll('\r',''):fs.readFileSync(dir+path)).digest('hex')
 const m=DEFAULT_CIRCUIT_MANIFEST[name]
 assert.equal(m.wasmSha256,hashes[name+'_js/'+name+'.wasm'])
 assert.equal(m.provingKeySha256,hashes['groth16_pkey.zkey'])
 assert.equal(m.verificationKeySha256,hashes['groth16_vkey.json'])
 result.circuits[name]={address:rec.address,matches,hashes}
 console.log(name,matches,compiled.length,code.length)
}
fs.writeFileSync('evidence/sponsor/build.json',JSON.stringify(result,null,2))
assert(Object.values(result.circuits).every(v=>v.matches))
