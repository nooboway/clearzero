import {createPublicClient,http} from 'viem'
import {privateKeyToAccount,generatePrivateKey} from 'viem/accounts'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {decrypt} from './sdk.mjs'
const id='0x01933abb4615575d3bf26a1d9abe4966cf41324096ab0f962d0706734385920d'
const address='0x4e80713f6d0d3e48ccb87d67624be7844e1aef0c'
const {abi}=JSON.parse(fs.readFileSync('artifacts/contracts/ClearZero.sol/ClearZero.json'))
const outsider=privateKeyToAccount(generatePrivateKey())
const results=await Promise.all(JSON.parse(fs.readFileSync('preflight.json')).rows.map(async({url})=>{
 const c=createPublicClient({transport:http(url)})
 assert.equal(await c.getChainId(),97)
 const read=(functionName,args)=>c.readContract({address,abi,functionName,args})
 const edge=await read('obligations',[id,0n])
 const discharged=await read('discharged',[id,0n])
 assert.equal(discharged,true)
 return {edge,discharged}
}))
assert.deepEqual(results[0],results[1])
const {edge,discharged}=results[0]
assert.ok(!edge.includes(outsider.address))
let denial
try{await decrypt(outsider,address,[edge[2]])}
catch(e){
 const msg=e.message.split('\n')[0].slice(0,200)
 console.log(e.name,msg)
 assert.match(msg,/not allowed|not authorized|not granted|not permitted|not have permission|denied|unauthorized/i)
 denial=msg
}
assert.ok(denial)
fs.writeFileSync('evidence/hardening/acl.json',JSON.stringify({id,address,edge,discharged,outsider:outsider.address,denial},null,2))
