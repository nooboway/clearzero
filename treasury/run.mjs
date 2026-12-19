import {DEPLOYMENTS,PoolSessionBuilder,CryptoService,buildSecretDerivationPayload,relayerInfoFromDetails,ViemRPCInteractor,EvmEntrypointChainAdapter,DEFAULT_CIRCUIT_MANIFEST} from './sdk.generated.mjs'
import {createPublicClient,createWalletClient,http,toHex} from 'viem'
import {sepolia} from 'viem/chains'
import {privateKeyToAccount} from 'viem/accounts'
import {createHash} from 'node:crypto'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const rpcUrl='https://ethereum-sepolia-rpc.publicnode.com',aspUrl='https://api-dev.0xbow.io',url='https://relayer-v2-staging-149184580131.us-east1.run.app'
const cfg={chain:sepolia,transport:http(rpcUrl)},client=createPublicClient(cfg)
const dir='evidence/phase4/',mode=process.argv[2]
const save=(file,obj)=>fs.writeFileSync(dir+file+'.json',JSON.stringify(obj,(_,v)=>typeof v==='bigint'?String(v):v,2))
assert.equal(await client.getChainId(),11155111)
const deployment=DEPLOYMENTS[11155111]
const [feed,details]=await Promise.all([aspUrl+'/global/public/entrypoints',url+'/v1/details'].map(async u=>(await fetch(u)).json()))
const info=details.chains.find(x=>x.id===11155111)
assert.equal(info.contracts.entrypoint,deployment.entrypointAddress)
assert.equal(info.contracts.poolVault,deployment.poolAddress)
assert(feed.pools.some(x=>Number(x.chainId)===11155111&&x.entrypoint===deployment.entrypointAddress.toLowerCase()&&x.poolVault===deployment.poolAddress.toLowerCase()))
const adapter=new EvmEntrypointChainAdapter({contractAddress:deployment.entrypointAddress,rpcInteractor:new ViemRPCInteractor({publicClient:client})})
assert.equal((await adapter.getPoolVaultAddressRaw()).toLowerCase(),deployment.poolAddress.toLowerCase())
const assets=await Promise.all(info.assets.map(async x=>({...x,config:await adapter.getAssetConfigRaw(x.address)})))
assert(assets.every(x=>x.config.enabled))
if(mode==='inspect'){save('registry',{deployment,assets,relay:info.contracts.relay,chains:feed.pools.map(p=>p.chainId),block:await client.getBlockNumber()});process.exit(0)}
const operator=privateKeyToAccount(process.env.CLEARZERO_TEST_SIGNER)
assert.equal(operator.address,JSON.parse(fs.readFileSync('evidence/counter.json')).userAddress)
const recipient=privateKeyToAccount(process.env.CZ_B)
assert.equal(recipient.address,JSON.parse(fs.readFileSync('evidence/phase3/short.json')).to)
const account=['recipient','withdraw','syncRecipient','auditRecipient'].includes(mode)?recipient:operator,ownerAddress=account.address
if(mode==='recipient'&&await client.getBalance({address:ownerAddress})===0n){
 const hash=await createWalletClient({...cfg,account:operator}).sendTransaction({to:ownerAddress,value:500000000000000n})
 save('recipient-gas',{hash})
 assert.equal((await client.waitForTransactionReceipt({hash})).status,'success')
}
const walletClient=createWalletClient({...cfg,account})
const payload=buildSecretDerivationPayload(ownerAddress)
const signature=await account.signTypedData(payload)
const keys=new CryptoService().deriveKeysFromSignature({signature,signerAddress:ownerAddress,addressHash:payload.message.addressHash,revocableKeyIndex:'0x0'})
const session=await PoolSessionBuilder.fromConfig({chainId:11155111,rpcUrl,ownerAddress,protocolKeys:{...keys,revocableKeyIndex:'0x0'},aspUrl,relayers:[relayerInfoFromDetails({url,name:'0xbow'},info)],walletInteractor:{type:'viem',walletClient},circuitArtifactsDir:'.local/v9',deploymentBlock:toHex(10932483)}).withRpcInteractor(new ViemRPCInteractor({publicClient:archiveClient(),chunkSize:2000000n,minFromBlock:10932483n})).create()
const registered=await session.isKeystoreRegistered()
console.log('registered',registered)
if(['register','recipient'].includes(mode)&&!registered){
 const receipts=await session.registerKeystore()
 save(mode==='recipient'?'recipient-registration':'registration',receipts.map(r=>r.txHash))
 assert(await session.isKeystoreRegistered())
}

if(mode==='deposit'){
 assert(registered)
 const {artifacts}=await import('./artifacts.mjs')
 await artifacts('deposit')
 assert(!fs.existsSync(dir+'deposit.json'))
 const value=1000000000000000n
 assert(await client.getBalance({address:ownerAddress})>value+1000000000000000n)
 const tokenId='0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee'
 fs.writeFileSync('.local/deposit-v9.lock',ownerAddress,{flag:'wx'})
 const receipt=await session.deposit({tokenId,value:toHex(value)})
 save('deposit',{hash:receipt.txHash,wei:String(value),tokenId})
}

if(['sync','syncRecipient','transfer','withdraw','auditSender','auditRecipient'].includes(mode)){
 const {hash,tokenId}=JSON.parse(fs.readFileSync(dir+'deposit.json'))
 const r=await client.getTransactionReceipt({hash})
 assert.equal(r.status,'success')
 assert.equal(r.to.toLowerCase(),deployment.entrypointAddress.toLowerCase())
 const fromBlock=toHex(r.blockNumber-1n)
 await session.discoverNotes({fromBlock})
 const notes=(await session.exportAccount()).notes
 console.log('statuses',notes.map(n=>n.status))

 if(['auditSender','auditRecipient'].includes(mode)){
  assert(fs.existsSync(dir+'withdraw.json'))
  const balance=notes.filter(n=>n.status==='ACTIVE'&&n.tokenId.toLowerCase()===tokenId).reduce((sum,n)=>sum+BigInt(n.value),0n)
  assert.equal(balance,mode==='auditSender'?500000000000000n:300000000000000n)
  save(mode,{block:await client.getBlockNumber(),activeWei:balance,source:'Authorized SDK note discovery, linked test wallets only'})
  process.exit(0)
 }
 save(account===recipient?'recipient-discovery':'discovery',{fromBlock,block:await client.getBlockNumber(),statuses:notes.map(n=>n.status)})
 if(['transfer','withdraw'].includes(mode)){
  assert(registered)
  const active=notes.filter(n=>n.status==='ACTIVE'&&n.tokenId.toLowerCase()===tokenId)
  assert.equal(active.length,1,'Need exactly one approved test note')
  assert(!fs.existsSync(dir+mode+'.json'))
  const {artifacts}=await import('./artifacts.mjs')
  for(const n of ['transact_1x1','transact_1x2','transact_1x3'])await artifacts(n)
  const args={tokenId,inputCommitments:[active[0].commitment],amount:toHex(mode==='transfer'?500000000000000n:200000000000000n)}
  if(mode==='transfer'){
   const p=await session.prepareTransfer({...args,recipientDiscoveryData:{evmAddress:recipient.address}})
   const result=await session.executeTransfer(p.executeOptions)
   save('transfer',{hash:result.txReceipt.txHash})
  }else{
   const result=await session.withdraw({...args,processorAddress:ownerAddress,recipientAddress:ownerAddress})
   save('withdraw',{hash:result.txHash,ownerAddress})
   const receipt=await client.waitForTransactionReceipt({hash:result.txHash,confirmations:2})
   assert.equal(receipt.status,"success")
   const [before,after]=await Promise.all([receipt.blockNumber-1n,receipt.blockNumber].map(blockNumber=>client.getBalance({address:ownerAddress,blockNumber})))
   const gas=receipt.gasUsed*receipt.effectiveGasPrice
   save('withdraw',{hash:result.txHash,ownerAddress,before,after,gas,received:after-before+gas})
   assert.equal(after-before+gas,BigInt(args.amount))
  }
 }
}
process.exit(0)


function archiveClient(){
 const recent=createPublicClient({chain:sepolia,transport:http(rpcUrl,{timeout:90000})})
 const archive=createPublicClient({chain:sepolia,transport:http('https://eth-sepolia.api.onfinality.io/public',{timeout:90000,retryCount:4,retryDelay:3000})})
 return new Proxy(recent,{get(target,key){
  if(key==='getLogs')return args=>BigInt(args.fromBlock??0)<12000000n?archive.getLogs(args):recent.getLogs(args)
  return target[key]
 }})
}
