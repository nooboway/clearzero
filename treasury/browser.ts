import {PoolSessionBuilder,CryptoService,DEPLOYMENTS,relayerInfoFromDetails,ViemRPCInteractor,EvmEntrypointChainAdapter} from '@0xbow/privacy-pools-v2-sdk'
import {buildSecretDerivationPayload} from './payload'
import {createPublicClient,createWalletClient,http,custom,toHex,parseEther,formatEther,isAddress} from 'viem'
import {sepolia} from 'viem/chains'
import manifest from './v9-candidates.json'
const rpcUrl='https://ethereum-sepolia-rpc.publicnode.com',aspUrl='https://api-dev.0xbow.io',url='https://relayer-v2-staging-149184580131.us-east1.run.app'
const client=createPublicClient({chain:sepolia,transport:http(rpcUrl)})
const deployment=DEPLOYMENTS[11155111]
const tokenId='0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee'
const el=(id:string)=>document.getElementById(id) as HTMLInputElement
let session,ownerAddress
const output=(s:string)=>el('shield-result').textContent=s
async function run(op:string){
 if(await client.getChainId()!==11155111)throw Error('RPC network mismatch')
 const adapter=new EvmEntrypointChainAdapter({contractAddress:deployment.entrypointAddress,rpcInteractor:new ViemRPCInteractor({publicClient:client})})
 if(op==='read'){
 const cfg=await adapter.getAssetConfigRaw(tokenId)
 if(!cfg.enabled)throw Error('ETH disabled')
 return output('Sepolia ETH enabled · minimum '+BigInt(cfg.minAmount)+' wei · screening fee '+BigInt(cfg.vettingFeeBPS)+' bps')
 }
 const provider=(window as any).ethereum
 if(!provider || BigInt(await provider.request({method:'eth_chainId'}))!==11155111n)throw Error('Connect a test wallet on Ethereum Sepolia (11155111).')
 const [address]=await provider.request({method:'eth_requestAccounts'})
 if(op==='connect'){
 session=undefined
 const walletClient=createWalletClient({account:address,chain:sepolia,transport:custom(provider)})
 const info=(await (await fetch(url+'/v1/details')).json()).chains.find(x=>x.id===11155111)
 if(info.contracts.entrypoint!==deployment.entrypointAddress||info.contracts.poolVault!==deployment.poolAddress)throw Error('Relayer deployment mismatch')
 const payload=buildSecretDerivationPayload(address)
 const signature=await walletClient.signTypedData(payload)
 const keys=new CryptoService().deriveKeysFromSignature({signature,signerAddress:address,addressHash:payload.message.addressHash,revocableKeyIndex:'0x0'})
 session=await PoolSessionBuilder.fromConfig({chainId:11155111,rpcUrl,httpClientConfig:{timeout:300000,retryAttempts:1},ownerAddress:address,protocolKeys:{...keys,revocableKeyIndex:'0x0'},aspUrl,relayers:[relayerInfoFromDetails({url,name:'0xbow'},info)],walletInteractor:{type:'viem',walletClient},circuitGatewayUrls:['https://gateway.pinata.cloud/ipfs'],circuitManifest:JSON.parse(JSON.stringify(manifest,(k,v)=>k.endsWith("Sha256")?"0x"+v:v)),deploymentBlock:toHex(10932483)}).withRpcInteractor(new ViemRPCInteractor({publicClient:archiveClient(),chunkSize:2000000n,minFromBlock:10932483n})).create()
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
 await session.discoverNotes({fromBlock:toHex(BigInt(el('shield-block').value))})
 const notes=(await session.exportAccount()).notes
 const active=notes.filter(n=>n.status==='ACTIVE'&&n.tokenId.toLowerCase()===tokenId)
 if(op==='sync')return output(active.length+' active ETH notes · '+formatEther(active.reduce((sum,n)=>sum+BigInt(n.value),0n))+' ETH · '+notes.filter(n=>n.status==='PENDING').length+' pending')
 const recipient=op==='withdraw'?address:el('shield-to').value.trim()
 if(!isAddress(recipient)||!active.length)throw Error('An active ETH note and a recipient are required.')
 const args={tokenId,amount:toHex(amount),inputCommitments:[active[0].commitment]}
 if(!confirm(op+' '+formatEther(amount)+' Sepolia test ETH to '+recipient+' using the first active note? Your wallet pays gas and its address is public.'))return output('Cancelled')
 if(op==='transfer'){
 const p=await session.prepareTransfer({...args,recipientDiscoveryData:{evmAddress:recipient}})
 return output((await session.executeTransfer(p.executeOptions)).txReceipt.txHash)
 }
 if(op==='withdraw'){
 return output((await session.withdraw({...args,processorAddress:address,recipientAddress:recipient})).txHash)
 }
}
const buttons=document.querySelectorAll<HTMLButtonElement>('[data-shield]')
for(const button of buttons)button.onclick=async()=>{
 buttons.forEach(x=>x.disabled=true)
 output('Checking Sepolia…')
 try{await run(button.dataset.shield!)}catch(e){output(e.constructor===Error?e.message:'Operation stopped · check wallet, note status and network.')}
 finally{buttons.forEach(x=>x.disabled=false)}
}
output('Ready · check the pool or sign in with a Sepolia wallet.')


function archiveClient(){
 const recent=createPublicClient({chain:sepolia,transport:http(rpcUrl,{timeout:90000})})
 const archive=createPublicClient({chain:sepolia,transport:http('https://eth-sepolia.api.onfinality.io/public',{timeout:90000,retryCount:4,retryDelay:3000})})
 return new Proxy(recent,{get(target,key){
  if(key==='getLogs')return args=>BigInt(args.fromBlock??0)<12000000n?archive.getLogs(args):recent.getLogs(args)
  return target[key]
 }})
}
