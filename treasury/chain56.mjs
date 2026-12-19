import {createPublicClient,http,parseAbi,keccak256,encodeAbiParameters,erc20Abi} from 'viem'
import {bsc,base} from 'viem/chains'
import {ViemRPCInteractor,EvmEntrypointChainAdapter,DEFAULT_CIRCUIT_MANIFEST} from '@0xbow/privacy-pools-v2-sdk'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
const c=createPublicClient({chain:bsc,transport:http('https://bsc-rpc.publicnode.com',{batch:true})})
const origin=createPublicClient({chain:base,transport:http('https://mainnet.base.org')})
assert.equal(await c.getChainId(),56)
assert.equal(await origin.getChainId(),8453)
const entrypointAddress='0xca1e072236D231130059eeA6Bfceb7F4e9a1F0C3'
const adapter=new EvmEntrypointChainAdapter({contractAddress:entrypointAddress,rpcInteractor:new ViemRPCInteractor({publicClient:c})})
const poolAddress=await adapter.getPoolVaultAddressRaw()
assert.equal(poolAddress.toLowerCase(),'0x0eb42804bf897662af851370eaeadcdbec1b97ed')
const abi=parseAbi(['function depositVerifier() view returns(address)','function ragequitVerifier() view returns(address)','function aspRegistry() view returns(address)','function keystore() view returns(address)','function paused() view returns(bool)','function latestASPRoot() view returns(uint256)','function latestIPFSCID() view returns(bytes)','function verifiers(bytes32) view returns(address,bytes4)'])
const read=(functionName,args=[],address=poolAddress)=>c.readContract({abi,address,functionName,args})
const [keystoreAddress,aspRegistryAddress,paused,deposit,ragequit]=await Promise.all(['keystore','aspRegistry','paused','depositVerifier','ragequitVerifier'].map(n=>read(n)))
const fd='0xc5f0f7b66764f6ec8c8dff7ba683102295e16409'
const assets={}
for(const [symbol,address] of Object.entries({BNB:'0xeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee',FDUSD:fd})){
 const a=await adapter.getAssetConfigRaw(address)
 assets[symbol]={address,enabled:a.enabled,minimum:BigInt(a.minAmount),feeBps:BigInt(a.vettingFeeBPS),decimals:symbol==='BNB'?18:await c.readContract({address,abi:erc20Abi,functionName:'decimals'})}
}
const config={chainId:56,aspUrl:'https://api-v2.0xbow.io',rpcUrl:'https://bsc-rpc.publicnode.com',deployment:{entrypointAddress,poolAddress,keystoreAddress,aspRegistryAddress,relaySwapsAddress:'0xd0395c08dd8ea7671a7a65bdca8e473e8e8260a8'}}
const info={config,block:await c.getBlockNumber(),gasPrice:await c.getGasPrice(),baseGasPrice:await origin.getGasPrice(),paused,assets,root:await read('latestASPRoot',[],aspRegistryAddress),cid:await read('latestIPFSCID',[],aspRegistryAddress),verifiers:{}}
const save=()=>fs.writeFileSync(process.argv.includes('--refresh-auth')?'evidence/sponsor-auth/chain56.json':'evidence/sponsor/chain56.json',JSON.stringify(info,(_,v)=>typeof v==='bigint'?String(v):v,2))
save()
const list={deposit,ragequit}
for(const m of [1,2,3]){
 const key=keccak256(encodeAbiParameters([{type:'uint256'},{type:'uint256'}],[1n,BigInt(m)]))
 list['transact_1x'+m]=(await read('verifiers',[key]))[0]
}
for(const [name,address] of Object.entries(list)){
 const code=await c.getCode({address})
 const file='.local/pprepo/packages/circuits/build/'+name+'/groth16_vkey.json'
 const manifest=DEFAULT_CIRCUIT_MANIFEST[name]
 const digest=createHash('sha256').update(fs.readFileSync(file,'utf8').replaceAll('\r','')).digest('hex')
 info.verifiers[name]={address,runtime:keccak256(code),digest,sdkKeyMatches:digest===manifest.verificationKeySha256}
 save()
}
