import {requireGuarded} from '../frontend/guard.mjs'
import {createPublicClient,createWalletClient,http,erc20Abi,keccak256,parseEventLogs,isAddress} from 'viem'
import {baseSepolia} from 'viem/chains'
import {load,c,a,w,token,read,vault} from './chain.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const dir='evidence/phase3/', file='.local/route.json'
const {id,z,deadline}=load(dir+'short.json')
requireGuarded('tidepool',z,await read(z,vault.abi,'asset'))
const cfg={chain:baseSepolia,transport:http('https://sepolia.base.org')}
const src=createPublicClient(cfg)
assert.equal(await src.getChainId(),84532)
async function live(){
 const r=await read(z,vault.abi,'rounds',[id])
 assert.equal(r[1],4)
 assert.equal(r[7],1)
 assert(deadline>Date.now()/1000+900)
}
async function api(path,body){
 const r=await fetch('https://www.usetidepool.tech/v0/'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})
 if(!r.ok)throw Error('Tidepool '+path.split('?')[0]+' HTTP '+r.status)
 return r.json()
}
const balance=client=>client.readContract({address:token,abi:erc20Abi,functionName:'balanceOf',args:[a]})
const mode=process.argv[2]
const sealPath=dir+'funding-seal.json'
if(mode==='quote'){
 await live()
 assert(!fs.existsSync(dir+'source.json') && !fs.existsSync(dir+'source.lock'))
 const tokens=await api('tokens'),tee=await api('confidential')
 assert(tee.enabled&&tee.outlayerContract==='outlayer.testnet'&&tee.modes.includes('basic'))
 function asset(chain){
 const t=tokens.find(x=>x.blockchain===chain&&x.contractAddress?.toLowerCase()===token.toLowerCase()&&x.decimals===6&&x.symbol==='USDC')
 assert.equal(t.assetId,'nep141:'+chain+'-'+token.toLowerCase()+'.tp-omft.testnet')
 return t.assetId
 }
 const body={dry:false,swapType:'EXACT_OUTPUT',slippageTolerance:100,originAsset:asset('base'),destinationAsset:asset('bsc'),amount:'1000000',refundTo:a,recipient:a,depositType:'ORIGIN_CHAIN',refundType:'ORIGIN_CHAIN',recipientType:'DESTINATION_CHAIN',deadline:new Date(Date.now()+1800000).toISOString(),confidentiality:'basic'}
 const data=await api('quote',body)
 const {commitment,outlayerTxHash,enclaveProject,enclaveWasmSha256}=data.confidential
 assert.equal(enclaveWasmSha256,tee.enclaveWasmSha256)
 assert.equal(data.quote.amountOut,body.amount)
 assert(isAddress(data.quote.depositAddress))
 if(fs.existsSync(sealPath))fs.copyFileSync(sealPath,dir+load(sealPath).outlayerTxHash+'.json')
 fs.writeFileSync(file,JSON.stringify(data))
 fs.writeFileSync(sealPath,JSON.stringify({id,body,commitment,outlayerTxHash,enclaveProject,enclaveWasmSha256,amountIn:data.quote.amountIn},null,2))
 console.log('input',data.quote.amountIn,'output',data.quote.amountOut,'source balance',await balance(src),'gas',await src.getBalance({address:a}))
}
if(mode==='fund'){
 await live()
 const {quote:q,confidential}=load(file),seal=load(sealPath)
 assert.equal(confidential.commitment,seal.commitment)
 assert.equal(seal.id,id)
 assert.equal(q.amountIn,seal.amountIn); assert.equal(confidential.outlayerTxHash,seal.outlayerTxHash); assert.equal(seal.body.confidentiality,'basic')
 assert.equal(seal.body.recipient,a)
 assert.equal(q.amountOut,'1000000')
 assert(Date.parse(q.deadline)>Date.now()+120000)
 const value=BigInt(q.amountIn)
 assert(value>0n&&value<=5000000n&&value<=await balance(src))
 assert.equal(keccak256(await src.getCode({address:token})),keccak256(await c.getCode({address:token})))
 assert.equal(await balance(c),0n)
 const {execFileSync}=await import('node:child_process')
 execFileSync(process.execPath,['scripts/verify-seal.mjs',sealPath])
 const signer=createWalletClient({...cfg,account:w.account})
 const {request,result}=await src.simulateContract({account:w.account,address:token,abi:erc20Abi,functionName:'transfer',args:[q.depositAddress,value]})
 assert(result)
 fs.writeFileSync(dir+'source.lock',id,{flag:'wx'})
 const blockBefore=String(await c.getBlockNumber())
 const hash=await signer.writeContract(request)
 fs.writeFileSync(dir+'source.json',JSON.stringify({id,hash,value:String(value),blockBefore}),{flag:'wx'})
}
if(['fund','status'].includes(mode)){
 const {quote:q,confidential}=load(file),s=load(dir+'source.json')
 assert.equal(s.id,id)
 const receipt=await src.waitForTransactionReceipt({hash:s.hash,confirmations:3})
 assert.equal(receipt.status,'success')
 function transfer(r,from,to,value){
 assert(parseEventLogs({abi:erc20Abi,eventName:'Transfer',logs:r.logs}).some(l=>l.address.toLowerCase()===token.toLowerCase()&&(!from||l.args.from===from)&&l.args.to.toLowerCase()===to.toLowerCase()&&l.args.value===BigInt(value)))
 }
 transfer(receipt,a,q.depositAddress,s.value)
 if(mode==='fund')await api('deposit/submit',{txHash:s.hash,depositAddress:q.depositAddress})
 const status=()=>api('status?'+new URLSearchParams({depositAddress:q.depositAddress,viewKey:confidential.viewKey}))
 let r=await status()
 for(let i=0;i<30 && !['SUCCESS','REFUNDED','FAILED'].includes(r.status);i++){console.log(r.status);await new Promise(resolve=>setTimeout(resolve,8000));r=await status()}
 console.log(r.status)
 assert.equal(r.status,'SUCCESS')
 const d=r.swapDetails
 assert(d.originChainTxHashes.some(x=>x.hash===s.hash))
 const destinationHashes=d.destinationChainTxHashes.map(x=>x.hash)
 const candidates=destinationHashes.filter(h=>/^0x[0-9a-f]{64}$/i.test(h))
 const receipts=await Promise.all(candidates.map(hash=>c.getTransactionReceipt({hash}).catch(e=>{if(e.name==='TransactionReceiptNotFoundError')return null;throw e})))
 const matches=receipts.filter(r=>r&&parseEventLogs({abi:erc20Abi,eventName:'Transfer',logs:r.logs}).some(l=>l.address.toLowerCase()===token.toLowerCase()&&l.args.to===a&&l.args.value===1000000n))
 assert.equal(matches.length,1)
 const hash=matches[0].transactionHash
 const dest=await c.waitForTransactionReceipt({hash,confirmations:5})
 assert.equal(dest.status,'success')
 assert(dest.blockNumber>BigInt(s.blockBefore))
 transfer(dest,null,a,1000000n)
 assert.equal(await balance(c),1000000n)
 fs.writeFileSync(dir+'delivery.json',JSON.stringify({id,hash,destinationHashes,status:r.status,block:String(dest.blockNumber),source:s.hash,token,recipient:a,value:'1000000'}),{flag:'wx'})
}
