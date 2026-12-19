import {createPublicClient,http,erc20Abi,keccak256,parseEventLogs} from 'viem'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const dir='evidence/phase3/',load=p=>JSON.parse(fs.readFileSync(p))
const token='0x38d81431B9f76d9699AF7517040D5221D9dEA252', user=load('evidence/counter.json').userAddress
const t=load(dir+'wrapper.json').address,z=load(dir+'vault.json').address
const catalog=await (await fetch('https://www.usetidepool.tech/v0/tokens')).json()
const report=[]
for(const [id,chain,url] of [[97,'bsc','https://data-seed-prebsc-1-s1.bnbchain.org:8545'],[84532,'base','https://sepolia.base.org']]){
 const client=createPublicClient({transport:http(url)})
 assert.equal(await client.getChainId(),id)
 const asset=catalog.find(x=>x.blockchain===chain&&x.contractAddress===token)
 assert.equal(asset.decimals,6)
 const read=(functionName,args=[],address=token,abi=erc20Abi)=>client.readContract({address,abi,functionName,args})
 const codeHash=keccak256(await client.getCode({address:token}))
 assert.equal(codeHash,'0xd2722868c4732ee49432038c5633af8c51c7aaa76ea89db64b95e79a3ff7f9bc')
 assert.equal(await read('decimals'),6)
 for(const [functionName,args] of [['transfer',[user,0n]],['approve',[t,1n]],['transferFrom',[user,t,0n]]])assert.equal((await client.simulateContract({account:user,address:token,abi:erc20Abi,functionName,args})).result,true)
 const r={id,asset,codeHash,user,block:String(await client.getBlockNumber()),name:await read('name'),balance:String(await read('balanceOf',[user])),native:String(await client.getBalance({address:user})),zeroCalls:true}
 if(id===97){
 const abi=load('.local/wrapper.json').abi,v=load('artifacts/contracts/GuardedClearing.sol/GuardedClearing.json').abi
 assert.equal(await read('underlying',[],t,abi),token)
 assert.equal(await read('rate',[],t,abi),1n)
 assert.equal((await read('asset',[],z,v)).toLowerCase(),t)
 await client.simulateContract({address:t,abi,account:user,functionName:'wrap',args:[user,0n]})
 r.zeroWrapCall=true
 }
 report.push(r)
}
fs.writeFileSync(dir+'assets.json',JSON.stringify(report,null,2))
console.log(report.map(x=>[x.id,x.balance,x.native]))
