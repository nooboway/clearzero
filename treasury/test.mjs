import {createPublicClient,http,decodeFunctionData} from 'viem'
import {sepolia} from 'viem/chains'
import {DEPLOYMENTS,ENTRYPOINT_DEPOSIT_ABI,ViemRPCInteractor,EvmEntrypointChainAdapter} from '@0xbow/privacy-pools-v2-sdk'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const client=createPublicClient({chain:sepolia,transport:http(process.argv.includes('--drpc-read-only')?'https://sepolia.drpc.org':'https://ethereum-sepolia-rpc.publicnode.com')})
assert.equal(await client.getChainId(),11155111)
const dir='evidence/phase4/',load=name=>JSON.parse(fs.readFileSync(dir+name+'.json'))
const deployment=DEPLOYMENTS[11155111],deposit=load('deposit')
assert.equal(DEPLOYMENTS[97],undefined)
const entry=new EvmEntrypointChainAdapter({contractAddress:deployment.entrypointAddress,rpcInteractor:new ViemRPCInteractor({publicClient:client})})
assert.equal((await entry.getPoolVaultAddressRaw()).toLowerCase(),deployment.poolAddress.toLowerCase())
const asset=await entry.getAssetConfigRaw(deposit.tokenId)
console.log("SDK ETH",asset.enabled,String(asset.minAmount),String(asset.vettingFeeBPS))
assert(asset.enabled&&BigInt(asset.minAmount)<=BigInt(deposit.wei))
const receipts=[]
for(const hash of [...load('registration'),deposit.hash,load('recipient-gas').hash,...['transfer','withdraw'].filter(name=>fs.existsSync(dir+name+'.json')).map(name=>load(name).hash),...(fs.existsSync(dir+'recipient-registration.json')?load('recipient-registration'):[])]){
 const receipt=await client.getTransactionReceipt({hash})
 assert.equal(receipt.status,'success')
 if(['transfer','withdraw'].some(name=>fs.existsSync(dir+name+'.json')&&load(name).hash===hash)){
  assert.equal(receipt.to.toLowerCase(),deployment.poolAddress.toLowerCase())
  assert(receipt.logs.some(l=>l.address.toLowerCase()===deployment.poolAddress.toLowerCase()))
  if(fs.existsSync(dir+'withdraw.json')&&load('withdraw').hash===hash){
   const address=receipt.from
   const balances=await Promise.all([receipt.blockNumber-1n,receipt.blockNumber].map(blockNumber=>client.getBalance({address,blockNumber})))
   const gas=receipt.gasUsed*receipt.effectiveGasPrice,received=balances[1]-balances[0]+gas
   assert.equal(received,200000000000000n)
   if(process.argv.includes('--record'))fs.writeFileSync(dir+'withdraw-reconciliation.json',JSON.stringify({address,before:String(balances[0]),after:String(balances[1]),gasWei:String(gas),grossWei:String(received),netWei:String(received-gas)},null,2))
  }
 }
 if(hash===deposit.hash){
 const tx=await client.getTransaction({hash})
 assert.equal(tx.to.toLowerCase(),deployment.entrypointAddress.toLowerCase())
 assert.equal(tx.value,BigInt(deposit.wei))
 assert.equal(decodeFunctionData({abi:ENTRYPOINT_DEPOSIT_ABI,data:tx.input}).functionName,'deposit')
 assert(receipt.logs.some(l=>l.address.toLowerCase()===deployment.poolAddress.toLowerCase()))
 }
 receipts.push({hash,block:String(receipt.blockNumber),to:receipt.to,status:receipt.status,gasUsed:String(receipt.gasUsed)})
}
if(process.argv.includes('--record'))fs.writeFileSync(dir+'receipts.json',JSON.stringify(receipts,null,2))
console.log('Verified',receipts.length,'receipts and deposit calldata')
