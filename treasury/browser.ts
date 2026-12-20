import {PoolSessionBuilder,CryptoService,DEPLOYMENTS,relayerInfoFromDetails,ViemRPCInteractor,EvmEntrypointChainAdapter} from '@0xbow/privacy-pools-v2-sdk'
import {buildSecretDerivationPayload} from './payload.js'
import {createPublicClient,createWalletClient,http,custom,toHex,parseEther,formatEther,isAddress} from 'viem'
import type {Address} from 'viem'
import {sepolia} from 'viem/chains'
import manifest from './v9-candidates.json' with {type:'json'}
const rpcUrl='https://ethereum-sepolia-rpc.publicnode.com',aspUrl='https://api-dev.0xbow.io',url='https://relayer-v2-staging-149184580131.us-east1.run.app'
const client=createPublicClient({chain:sepolia,transport:http(rpcUrl)})
const deployment=DEPLOYMENTS[11155111]
const tokenId='0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee'
const el=(id:string)=>document.getElementById(id) as HTMLInputElement
let session: Awaited<ReturnType<ReturnType<typeof PoolSessionBuilder.fromConfig>['create']>> | undefined,ownerAddress: string | undefined
const output=(s:string)=>el('shield-result').textContent=s
export async function run(op:string){
 if(await client.getChainId()!==11155111)throw Error('RPC network mismatch')
 const adapter=new EvmEntrypointChainAdapter({contractAddress:deployment.entrypointAddress,rpcInteractor:new ViemRPCInteractor({publicClient:client})})
 if(op==='read'){
 const cfg=await adapter.getAssetConfigRaw(tokenId)
 if(!cfg.enabled)throw Error('ETH disabled')
 return output('Sepolia ETH enabled · minimum '+BigInt(cfg.minAmount)+' wei · screening fee '+BigInt(cfg.vettingFeeBPS)+' bps')
 }
 const provider=(window as Window & {ethereum?: import("viem").EIP1193Provider}).ethereum
 if(!provider || BigInt(await provider.request({method:'eth_chainId'}))!==11155111n)throw Error('Connect a test wallet on Ethereum Sepolia (11155111).')
 output('Confirm the Sepolia account in your wallet.')
 const [address]=await provider.request({method:'eth_requestAccounts'}) as Address[]
 if(op==='connect'){
 session=undefined
 const walletClient=createWalletClient({account:address,chain:sepolia,transport:custom(provider)})
 const details=await (await fetch(url+'/v1/details',{signal:AbortSignal.timeout(20000)})).json() as {chains:(Parameters<typeof relayerInfoFromDetails>[1] & {id:number})[]}
 const info=details.chains.find(x=>x.id===11155111)
 if(!info||info.contracts.entrypoint!==deployment.entrypointAddress||info.contracts.poolVault!==deployment.poolAddress)throw Error('Relayer deployment mismatch')
 const payload=buildSecretDerivationPayload(address)
 output("Approve the treasury sign-in message in your wallet.")
 const signature=await walletClient.signTypedData(payload)
 const keys=new CryptoService().deriveKeysFromSignature({signature,signerAddress:address,addressHash:payload.message.addressHash,revocableKeyIndex:'0x0'})
 output("Preparing the private session and verifying proof assets. The first download can take several minutes.")
 session=await PoolSessionBuilder.fromConfig({chainId:11155111,rpcUrl,httpClientConfig:{timeout:300000,retryAttempts:1},ownerAddress:address,protocolKeys:{...keys,revocableKeyIndex:'0x0'},aspUrl,relayers:[relayerInfoFromDetails({url,name:'0xbow'},info)],walletInteractor:{type:'viem',walletClient},circuitGatewayUrls:['https://gateway.pinata.cloud/ipfs'],circuitManifest:JSON.parse(JSON.stringify(manifest,(k,v)=>k.endsWith("Sha256")?"0x"+v:v)),deploymentBlock:toHex(10932483)}).withCircuitCacheStore({
 async get(key:string){try{
 const hit=await (await caches.open('cz-v9')).match('/circuits/'+encodeURIComponent(key))
 return hit?new Uint8Array(await hit.arrayBuffer()):null
 }catch{return null}},
 async set(key:string,value:Uint8Array){try{
 await (await caches.open('cz-v9')).put('/circuits/'+encodeURIComponent(key),new Response(new Uint8Array(value)))
 }catch{/* Private browsing can disable storage. */}}
}).withRpcInteractor(new ViemRPCInteractor({publicClient:archiveClient(),chunkSize:2000000n,minFromBlock:10932483n})).create()
 output("Checking account registration on Sepolia…")
 ownerAddress=address
 return output(await session.isKeystoreRegistered()?'Registered · ready to sync':'Register before depositing.')
 }
 if(!session||address!==ownerAddress)throw Error('Start a new session with your Sepolia wallet.')
 if(op==='register'){
 if(await session.isKeystoreRegistered())return output('Already registered.')
 return output((await session.registerKeystore()).map(x=>x.txHash).join(' '))
 }
 if(!await session.isKeystoreRegistered())throw Error('Register first.')
 const amount=parseEther(el('shield-value').value)
 if(amount<=0n||amount>parseEther('0.01'))throw Error('Enter up to 0.01 test ETH.')
 if(op==='deposit')return output((await session.deposit({tokenId,value:toHex(amount)})).txHash)
 output("Discovering authorized notes from the selected block…")
 await session.discoverNotes({fromBlock:toHex(BigInt(el('shield-block').value))})
 const notes=(await session.exportAccount()).notes
 const active=notes.filter(n=>n.status==='ACTIVE'&&n.tokenId.toLowerCase()===tokenId)
 if(op==='sync')return output(active.length+' active ETH notes · '+formatEther(active.reduce((sum,n)=>sum+BigInt(n.value),0n))+' ETH · '+notes.filter(n=>n.status==='PENDING').length+' pending')
 const recipient=op==='withdraw'?address:el('shield-to').value.trim()
 if(!isAddress(recipient)||!active.length)throw Error('An active ETH note and a recipient are required.')
 const args={tokenId:tokenId as Address,amount:toHex(amount),inputCommitments:[active[0].commitment]}
 if(!confirm(op+' '+formatEther(amount)+' Sepolia test ETH to '+recipient+' using the first active note? Your wallet pays gas and its address is public.'))return output('Cancelled')
 if(op==='transfer'){
 const p=await session.prepareTransfer({...args,recipientDiscoveryData:{evmAddress:recipient}})
 return output((await session.executeTransfer(p.executeOptions)).txReceipt.txHash)
 }
 if(op==='withdraw'){
 return output((await session.withdraw({...args,processorAddress:address,recipientAddress:recipient})).txHash)
 }
}
function archiveClient(){
 const recent=createPublicClient({chain:sepolia,transport:http(rpcUrl,{timeout:90000})})
 const archive=createPublicClient({chain:sepolia,transport:http('https://eth-sepolia.api.onfinality.io/public',{timeout:90000,retryCount:4,retryDelay:3000})})
 return new Proxy(recent,{get(target,key){
  if(key==='getLogs')return (args:Parameters<typeof recent.getLogs>[0])=>BigInt(args?.fromBlock??0)<12000000n?archive.getLogs(args):recent.getLogs(args)
  return Reflect.get(target,key)
 }})
}
