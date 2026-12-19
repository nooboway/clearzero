import {api,eth,usdc,bnb,target} from './near.mjs'
import {partnerKey} from './partner.mjs'
import fs from 'node:fs'
import {http,createPublicClient,parseAbi} from 'viem'
import {base,bsc} from 'viem/chains'
import assert from 'node:assert/strict'
const key=partnerKey()
const tokens=await fetch(api+'/tokens')
const catalog=await tokens.json()
const ids={SOL:'nep141:sol.omft.near',ETH:eth,BaseUSDC:usdc,SolUSDC:'nep141:sol-5ce3bf3a31af18be40ba30f721101b4341690186.omft.near',BNB:bnb}
const assets=Object.fromEntries(Object.entries(ids).map(([name,id])=>{
 const t=catalog.find(x=>x.assetId===id)
 assert(t)
 return [name,t]
}))
const chain=createPublicClient({chain:bsc,transport:http('https://bsc-rpc.publicnode.com')})
const origin=createPublicClient({chain:base,transport:http('https://mainnet.base.org')})
assert.equal(await chain.getChainId(),56)
assert.equal(await origin.getChainId(),8453)
const gasPrice=await chain.getGasPrice(),basePrice=await origin.getGasPrice()
const baseFees=[]
for(const [units,size] of [[21000n,140n],[75000n,220n]]){
 const l1=await origin.readContract({address:'0x420000000000000000000000000000000000000F',abi:parseAbi(['function getL1FeeUpperBound(uint256) view returns(uint256)']),functionName:'getL1FeeUpperBound',args:[size]})
 baseFees.push({l1,units,size,wei:l1+units*basePrice})
}
const partial=7000000000000000n-(5176363n+42000n)*gasPrice
const full=BigInt(target)-(5176363n+42000n+2n*1222793n)*gasPrice
const dir='evidence/sponsor-auth/'
fs.mkdirSync(dir,{recursive:true})
const output={catalogDate:tokens.headers.get('date'),assets,gasPrice,basePrice,baseFees,partial,full,results:[]}
const solAddress='So11111111111111111111111111111111111111112',evm='0x1111111111111111111111111111111111111111'
async function run(name,stage,confidentiality){
 const forward=stage==='fund'
 const foreign=assets[name].blockchain==='sol'?solAddress:evm
 const amount=forward?target:String(stage==='withdrawal'?5000000000000000n:stage==='partial'?partial:full)
 const request={dry:true,refundTo:forward?foreign:evm,recipient:forward?evm:foreign,swapType:forward?'EXACT_OUTPUT':'EXACT_INPUT',originAsset:forward?ids[name]:bnb,destinationAsset:forward?bnb:ids[name],amount,recipientType:'DESTINATION_CHAIN',refundType:'ORIGIN_CHAIN',depositType:'ORIGIN_CHAIN',confidentiality,slippageTolerance:100,deadline:new Date(Date.now()+1800000).toISOString()}
 const response=await fetch(api+'/quote',{method:'POST',redirect:'error',headers:{'Content-Type':'application/json','X-API-Key':key},body:JSON.stringify(request),signal:AbortSignal.timeout(45000)})
 const data=await response.json()
 const row={name,stage,request,date:response.headers.get('date'),status:response.status}
 if(response.ok){
 const {quote:q,quoteRequest:e}=data
 assert(q&&!q.depositAddress&&e&&Object.keys(request).every(k=>k==='deadline'||request[k]===e[k]),'Quote terms mismatch')
 assert.equal(q[forward?'amountOut':'amountIn'],amount)
 assert(BigInt(q.amountIn)>0n&&BigInt(q.amountOut)>0n)
 row.quote=Object.fromEntries(Object.entries(q).filter(([k,v])=>/^(amount(In|Out)(Usd|Formatted)?|minAmount(In|Out)|withdrawFee|refundFee|timeEstimate)$/.test(k)&&/^\d+(\.\d+)?$/.test(String(v))))
 }else row.error='Request declined'
 console.log(name,stage,confidentiality,row.status,row.error||row.quote.amountIn+' '+row.quote.amountOut)
 output.results.push(row)
 const json=JSON.stringify(output,(_,v)=>typeof v==='bigint'?String(v):v,2)
 assert(!json.includes(key))
 fs.writeFileSync(dir+'quotes.json',json)
}
for(const mode of ['basic','advanced'])for(const stage of ['fund','partial','full','withdrawal'])for(const name of ['SOL','ETH','BaseUSDC','SolUSDC']){
 try{await run(name,stage,mode)}catch(err){console.log('Incomplete',name,stage,err.name)}
}
