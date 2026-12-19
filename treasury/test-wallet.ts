import {createWalletClient,http} from 'viem'
import {bscTestnet,sepolia} from 'viem/chains'
import {generatePrivateKey,privateKeyToAccount} from 'viem/accounts'
if(location.origin!=='https://clearzero.test')throw Error('isolated tests only')
const key=localStorage.getItem('disposable')||generatePrivateKey()
localStorage.setItem('disposable',key)
const account=privateKeyToAccount(key as Hex)
const bsc=location.pathname==='/index.html'
const client=createWalletClient({account,chain:bsc?bscTestnet:sepolia,transport:http(bsc?'https://bsc-testnet-rpc.publicnode.com':'https://ethereum-sepolia-rpc.publicnode.com')})
const methods=[]
import type {Hex,Address} from 'viem'
const provider={request:async({method,params}:{method:string,params:unknown[]})=>{
 methods.push(method)
 if(method==='eth_requestAccounts'||method==='eth_accounts')return [account.address]
 if(method==='wallet_switchEthereumChain'&&bsc&&(params[0] as {chainId:string}).chainId==='0x61')return null
 if(method==='eth_chainId')return bsc?'0x61':'0xaa36a7'
 if(method==='eth_signTypedData_v4')return account.signTypedData(JSON.parse(String(params[1])))
 if(method==='eth_sendTransaction'){
 const {to,data,value}=params[0] as {to:Address,data:Hex,value?:Hex}
 const allowed=bsc?['0x38d81431b9f76d9699af7517040d5221d9dea252','0x1f636cbc430f5aae9f223fdc57575494d628da5e','0x291a1dcb5f9cf3fd9748504d92e863c76ca12abd']:['0x6d264acb9c3a7a3105c29470afe2f5f1ec203c73','0xeb3e3961008952348445513e418ad6f43c23ca9a','0x09b94d3127019298757a6ceeb7911922085f7c01']
 if(!allowed.includes(to.toLowerCase())||BigInt(value||0)>100000000000000n||await client.getChainId()!==(bsc?97:11155111))throw Error('out of scope')
 const hash=await client.sendTransaction({to,data,...(bsc?{gasPrice:100000000n}:{}),value:BigInt(value||0)})
 console.log('signed',hash)
 return hash
 }
 if(method.startsWith('eth_get')||method==='eth_call'||method==='eth_estimateGas')return client.request({method,params} as Parameters<typeof client.request>[0])
 throw Error(method)
}}
Object.assign(window,{ethereum:provider})
