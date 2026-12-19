export const guarded = Object.freeze({
 official:Object.freeze({vault:'0xf6de803c23e7ffc563dca42bf389cf573a6758cd',asset:'0xbd875fbc6048461f703691793049da082cef9e78'}),
 tidepool:Object.freeze({vault:'0x291a1dcb5f9cf3fd9748504d92e863c76ca12abd',asset:'0x1f636cbc430f5aae9f223fdc57575494d628da5e'})
})
export function requireGuarded(mode,vault,asset){
 const config=guarded[mode]
 if(!config||vault.toLowerCase()!==config.vault||asset.toLowerCase()!==config.asset)throw Error('Unrecognized guarded clearing deployment or settlement asset.')
}
export async function onboard(provider){
 const chain=async()=>BigInt(await provider.request({method:'eth_chainId'}))
 const change=()=>provider.request({method:'wallet_switchEthereumChain',params:[{chainId:'0x61'}]})
 if(await chain()!==97n){
  try{await change()}catch(error){
   if((error?.data?.originalError?.code??error?.code)!==4902)throw error
   await provider.request({method:'wallet_addEthereumChain',params:[{chainId:'0x61',chainName:'BNB Smart Chain Testnet',nativeCurrency:{name:'Test BNB',symbol:'tBNB',decimals:18},rpcUrls:['https://bsc-testnet-rpc.publicnode.com'],blockExplorerUrls:['https://testnet.bscscan.com']}]})
   if(await chain()!==97n)await change()
  }
 }
 if(await chain()!==97n)throw Error('Wrong network. Switch to BSC testnet 97 and retry.')
}
export function deadlineGate(op,round,time){
 if(op==='cancel'&&time<round[2])throw Error('Cancellation becomes available at expiry.')
 if(['propose','approve','freeze','aggregate','net','reserve','check','finish','routes'].includes(op)&&time>=round[2])
  throw Error('Round missing or expired. Check the round ID and cancel expired, unsettled rounds.')
}
export function reviewInvoice(edge,invoice,expected,account,amount,unit){
 if(!/^0x[0-9a-f]{64}$/i.test(expected)||invoice.toLowerCase()!==expected.toLowerCase())throw Error('Agreed commitment mismatch. Do not approve.')
 if(edge[1].toLowerCase()!==account.toLowerCase()||edge[3])throw Error('Only the intended creditor can approve an unapproved obligation.')
 return ['Debtor '+edge[0],'Creditor '+edge[1],'Authorized amount '+amount+' '+unit,'Agreed commitment '+invoice].join('\n')
}
