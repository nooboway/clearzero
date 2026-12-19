import fs from 'node:fs'
import {http,createPublicClient,parseAbi,formatEther} from 'viem'
import {base} from 'viem/chains'
import {bnb,eth,usdc,target} from './near.mjs'
import assert from 'node:assert/strict'
const load=n=>JSON.parse(fs.readFileSync('evidence/'+n+'.json'))
const quotes=load('sponsor/quotes'),chain=load('sponsor/chain56')
const client=createPublicClient({chain:base,transport:http('https://mainnet.base.org')})
assert.equal(await client.getChainId(),8453)
const blockNumber=await client.getBlockNumber()
const price=id=>quotes.selected.find(t=>t.assetId===id).price
const fiat=Number(formatEther(BigInt(target)))*price(bnb)
const gasPrice=await client.getGasPrice()
const gasUnits=load('phase4/receipts').filter(r=>r.hash!==load('phase4/recipient-gas').hash).reduce((n,r)=>n+BigInt(r.gasUsed),21000n)
const destinationGasWei=gasUnits*BigInt(chain.gasPrice)
assert(BigInt(target)>=BigInt(chain.assets.BNB.minimum)+destinationGasWei)
const routes=[]
for(const [id,units,size] of [[eth,21000n,140n],[usdc,75000n,220n]]){
 const l1Bound=await client.readContract({address:'0x420000000000000000000000000000000000000F',abi:parseAbi(['function getL1FeeUpperBound(uint256) view returns(uint256)']),functionName:'getL1FeeUpperBound',args:[size],blockNumber})
 const sourceGasWei=gasPrice*units+l1Bound
 routes.push({id,units,size,l1Bound,sourceGasWei,spotEquivalent:fiat/price(id),spotPlusSourceGasUSD:fiat+Number(formatEther(sourceGasWei))*price(eth)})
}
const plan={quoteAvailable:quotes.quotes.some(q=>q.quote),catalogDate:quotes.catalogDate,targetWei:target,referenceUSD:fiat,gasUnits,destinationGasWei,remainingReserveWei:BigInt(target)-BigInt(chain.assets.BNB.minimum)-destinationGasWei,baseBlock:blockNumber,gasPrice,routes}
const json=JSON.stringify(plan,(_,x)=>typeof x==='bigint'?String(x):x,2)
fs.writeFileSync('evidence/sponsor/budget.json',json)
console.log(json)
