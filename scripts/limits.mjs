import {createPublicClient,http} from 'viem'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const abi=JSON.parse(fs.readFileSync('node_modules/@fhevm/host-contracts-cleartext/abi/CleartextHCULimit.json'))
const address='0x7bDfa66E82659de3e47C6bc69E97B82f7142441E'
const results=[]
for(const {url} of JSON.parse(fs.readFileSync('preflight.json')).rows){
 const c=createPublicClient({transport:http(url)})
 assert.equal(await c.getChainId(),97)
 const row={}
 for(const functionName of ['getFHEVMExecutorAddress','getMaxHCUPerTx','getMaxHCUDepthPerTx','getGlobalHCUCapPerBlock','getVersion']){
 try{row[functionName]=String(await c.readContract({address,abi,functionName}))}catch(e){console.log(e.shortMessage)}
 }
 console.log(row)
 results.push({url,block:String(await c.getBlockNumber()),row})
}
assert.deepEqual(results[0].row,results[1].row)
fs.writeFileSync('evidence/hardening/limits.json',JSON.stringify({address,results},null,2))
