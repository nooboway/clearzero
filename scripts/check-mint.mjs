import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createPublicClient,http,parseAbi,decodeFunctionData} from 'viem'
const path='evidence/hardening/'
const rows=fs.readFileSync(path+'browser.ndjson','utf8').trim().split('\n').map(x=>JSON.parse(x)).filter(x=>x.attempt==='renewed')
const c=createPublicClient({transport:http('https://bsc-testnet-rpc.publicnode.com')})
assert.equal(await c.getChainId(),97)
const abi=parseAbi(['function mint(address,uint256)'])
const result=[]
for(const i of [0,15]){
const tx=await c.getTransaction({hash:rows[i].hash})
const {args}=decodeFunctionData({abi,data:tx.input})
assert.equal(tx.to.toLowerCase(),'0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc')
assert.equal(args[0].toLowerCase(),tx.from.toLowerCase())
assert.equal(args[1],i?8000000n:12000000n)
result.push({hash:tx.hash,recipient:args[0],units:Number(args[1])/1e6,block:String(tx.blockNumber),nonce:tx.nonce})
}
console.log(result)
fs.writeFileSync(path+'mint.json',JSON.stringify(result,null,2))
