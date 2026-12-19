import fs from 'node:fs'
import assert from 'node:assert/strict'
const root='https://www.usetidepool.tech/v0/'
export async function api(path,body){
 const r=await fetch(root+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
 if(!r.ok){const error=await r.json().catch(()=>({}));throw Error(path.split('?')[0]+' '+r.status+' '+String(error.message??error.error).slice(0,100))}
 return r.json()
}
const user=process.argv[2];assert.match(user,/^0x[0-9a-fA-F]{40}$/);fs.mkdirSync('.local',{recursive:true})
const [tee,tokens]=await Promise.all([api('confidential'),api('tokens')])
assert(tee.enabled && tee.modes.includes('basic') && tee.outlayerContract==='outlayer.testnet')
const token=chain=>tokens.find(t=>t.blockchain===chain&&t.symbol==='USDC'&&t.decimals===6)
const origin=token('bsc'),destination=token('base')
assert.equal(origin.contractAddress.toLowerCase(),'0x38d81431b9f76d9699af7517040d5221d9dea252')
const req={dry:false,swapType:'EXACT_INPUT',slippageTolerance:100,originAsset:origin.assetId,destinationAsset:destination.assetId,amount:'1000000',refundTo:user,recipient:user,depositType:'ORIGIN_CHAIN',refundType:'ORIGIN_CHAIN',recipientType:'DESTINATION_CHAIN',deadline:new Date(Date.now()+1800000).toISOString(),confidentiality:'basic'}

const data=await api('quote',req)
fs.writeFileSync('.local/tidequote.json',JSON.stringify(data))
console.log(Object.keys(data),Object.keys(data.confidential??{}),Object.keys(data.quote??{}))
assert(data.confidential?.outlayerTxHash && data.confidential.enclaveWasmSha256===tee.enclaveWasmSha256)
const {commitment,outlayerTxHash,enclaveProject,enclaveWasmSha256}=data.confidential
fs.writeFileSync('.local/seal.json',JSON.stringify({origin,destination,commitment,outlayerTxHash,enclaveProject,enclaveWasmSha256,deadline:req.deadline},null,2))

