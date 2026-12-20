import {generatePrivateKey,privateKeyToAccount} from 'viem/accounts'
import {createPublicClient,createWalletClient,http,parseAbi,decodeFunctionData} from 'viem'
import {bscTestnet} from 'viem/chains'
import {guarded} from '../frontend/guard.mjs'
import {abi} from '../artifacts/contracts/GuardedClearing.sol/GuardedClearing.json'
if(location.origin!=='https://wallet.test')throw Error('Isolated Chrome only')
const keys=Array.from({length:3},()=>privateKeyToAccount(generatePrivateKey()))
const cfg={chain:bscTestnet,transport:http('https://bsc-testnet-rpc.publicnode.com')}
const client=createPublicClient(cfg)
const {asset,vault}=guarded.official
const token='0xf468c93b4f9c5fc72698d0674b7c5c61ced124dc'
const publicAbi=parseAbi(['function mint(address,uint256)','function approve(address,uint256) returns(bool)','function wrap(address,uint256)'])
const wallet=i=>createWalletClient({...cfg,account:keys[i]})
const check=condition=>{if(!condition)throw Error('Unexpected test wallet request')}
window.parties=keys.map(k=>k.address)
window.fund=async({op,n})=>{
 check([8,12].includes(n)&&['mint','approve','wrap'].includes(op)&&await client.getChainId()===97)
 const {request}=await client.simulateContract({account:keys[0],abi:publicAbi,address:op==='wrap'?asset:token,functionName:op,args:[op==='approve'?asset:keys[0].address,BigInt(n)*1000000n]})
 return wallet(0).writeContract({...request,gasPrice:100000000n})
}
window.request=async({i,method,params,expected})=>{
 const account=keys[i]
 if(method==='eth_requestAccounts'||method==='eth_accounts')return [account.address]
 if(method==='eth_chainId')return '0x61'
 if(method==='eth_signTypedData_v4'){
 const payload=JSON.parse(params[1])
 check(['approve','reconcile','balance'].includes(expected)&&params[0].toLowerCase()===account.address.toLowerCase())
 return account.signTypedData(payload)
 }
 if(method==='eth_sendTransaction'){
 const {to,data,from,value}=params[0]
 check(await client.getChainId()===97&&from.toLowerCase()===account.address.toLowerCase()&&BigInt(value||0)===0n)
 const operator=expected==='operator'
 check(to.toLowerCase()===(operator?asset:vault))
 const decoded=decodeFunctionData({abi:operator?parseAbi(['function setOperator(address,uint48)']):abi,data})
 check(decoded.functionName===(operator?'setOperator':expected))
 if(operator)check(decoded.args[0].toLowerCase()===vault)
 const gas=await client.estimateGas({account,to,data})
 check(gas<5000000n)
 return wallet(i).sendTransaction({to,data,gas:gas*12n/10n,gasPrice:100000000n})
 }
 throw Error('Unsupported wallet action')
}
