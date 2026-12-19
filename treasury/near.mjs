export const api='https://1click.chaindefuser.com/v0'
export const bnb='nep141:bnb.omdep.near',eth='nep141:base.omft.near',usdc='nep141:base-0x833589fcd6edb6e08f4c7c32d4f71b54bda02913.omft.near'
export const target='22000000000000000'
export async function dry(originAsset,confidentiality='basic',key=''){
 if(![eth,usdc].includes(originAsset)||!['basic','advanced'].includes(confidentiality))throw Error('Unsupported route')
 // No actionable destination or real user data in this price inquiry.
 const placeholder='0x1111111111111111111111111111111111111111'
 const request={dry:true,refundTo:placeholder,recipient:placeholder,swapType:'EXACT_OUTPUT',originAsset,depositType:'ORIGIN_CHAIN',destinationAsset:bnb,amount:target,recipientType:'DESTINATION_CHAIN',refundType:'ORIGIN_CHAIN',confidentiality,slippageTolerance:100,deadline:new Date(Date.now()+1800000).toISOString()}
 const headers={'Content-Type':'application/json'}
 if(key)headers['X-API-Key']=key
 const r=await fetch(api+'/quote',{method:'POST',headers,body:JSON.stringify(request),signal:AbortSignal.timeout(40000),redirect:'error',credentials:'omit'})
 const data=await r.json()
 const receipt={request,status:r.status,date:r.headers.get('date')}
 if(!r.ok)return {...receipt,error:key?'Authenticated quote refused':data.message}
 const {quote:q,quoteRequest:echo}=data
 if(!q||q.amountOut!==target||!/^\d+$/.test(q.amountIn)||BigInt(q.amountIn)<=0n||q.depositAddress||!echo||!['originAsset','destinationAsset','confidentiality','dry','swapType','amount'].every(k=>echo[k]===request[k]))throw Error('Unconfirmed route or confidentiality')
 const {amountIn,minAmountIn,amountOut,amountInUsd,amountOutUsd,withdrawFee,refundFee,timeEstimate}=q
 return {...receipt,quote:{amountIn,minAmountIn,amountOut,amountInUsd,amountOutUsd,withdrawFee,refundFee,timeEstimate}}
}
