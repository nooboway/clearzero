import {DEFAULT_CIRCUIT_MANIFEST,PoolSessionBuilder} from '@0xbow/privacy-pools-v2-sdk'
import {toHex} from 'viem'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const load=n=>JSON.parse(fs.readFileSync('evidence/sponsor/'+n+'.json'))
const chain=load('chain56'),build=load('build')
assert.equal(chain.config.chainId,56)
assert(!chain.paused&&BigInt(chain.root)>0n)
assert.equal(chain.config.deployment.aspRegistryAddress.toLowerCase(),'0x259c0bea1d783c202509bd3b2688d23b8aef58b0')
const circuitManifest={}
for(const name of ['deposit','transact_1x1','transact_1x2','transact_1x3','ragequit']){
 const compiled=build.circuits[name],m=DEFAULT_CIRCUIT_MANIFEST[name]
 assert(compiled.matches&&compiled.address===chain.verifiers[name].address)
 assert.equal(m.wasmSha256,compiled.hashes[name+'_js/'+name+'.wasm'])
 assert.equal(m.provingKeySha256,compiled.hashes['groth16_pkey.zkey'])
 assert.equal(m.verificationKeySha256,compiled.hashes['groth16_vkey.json'])
 circuitManifest[name]=Object.fromEntries(Object.entries(m).map(([k,v])=>[k,k.endsWith('Sha256')?'0x'+v:v]))
}
export const config={...chain.config,deploymentBlock:toHex(119401440),circuitManifest,circuitGatewayUrls:['https://gateway.pinata.cloud/ipfs'],httpClientConfig:{timeout:300000,retryAttempts:1}}
export const builder=({ownerAddress,protocolKeys,walletInteractor})=>PoolSessionBuilder.fromConfig({...config,ownerAddress,protocolKeys,walletInteractor})
fs.writeFileSync('evidence/sponsor/sdk56.json',JSON.stringify(config,null,2))
