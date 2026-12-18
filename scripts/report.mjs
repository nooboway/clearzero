import fs from 'node:fs'
import assert from 'node:assert/strict'
const load=p=>JSON.parse(fs.readFileSync(p))
const put=(p,v)=>fs.writeFileSync(p,JSON.stringify(v,null,2))
const c=load('evidence/counter.json'),v=load('evidence/vault.json'),n=load('evidence/network.json')
const sourceCommit='df6624be4fff55f2dfd209bd1a369201f0d39dd6'
const data={chainId:97,network:'BSC Testnet',sourceCommit,compiler:'0.8.27',evm:'cancun',profile:'default',optimizer:false,template:'6243e615c4d7a82b1ef55c7b6d08bec065902778',dependencies:Object.fromEntries(['hardhat','@fhevm/solidity','@fhevm/sdk','@fhevm/hardhat-plugin-v3','viem','esbuild'].map(k=>[k,load('package-lock.json').packages['node_modules/'+k].version])),assets:{wrapper:n.addresses[6],underlying:n.addresses[7]},contracts:{}}
for(const [name,address,hash,args] of [['FHECounter',c.contractAddress,c.hash,[]],['ClearZero',v.address,v.hash,[n.addresses[6]]]]){
 const [a,b]=load('evidence/'+hash+'.json')
 assert.equal(a.receipt.blockHash,b.receipt.blockHash)
 data.contracts[name]={address,hash,args,block:a.receipt.blockNumber,gasUsed:a.receipt.gasUsed,verification:'https://repo.sourcify.dev/97/'+address}
}
put('deployments/bsc-testnet.json',data)
const states=load('evidence/states.json')
const rows=load('evidence/benchmarks.json')
for(const [i,row] of rows.entries()){
 const name='round-'+row.scenario+'.json',r=load('evidence/'+name)
 const byParty=r.list.map((_,j)=>{
 const rec=load('evidence/reconcile-'+j+'.json')
 return [r.balances[j],...r.positions[j].slice(2,6)].map(h=>{assert.equal(rec[h].actual,rec[h].expected);return Number(rec[h].actual)/1e6})
 })
 const st=states[name][1].historical
 assert.equal(st[1],r.ok?5:4)
 assert.equal(st[8],r.handle)
 const held=i===2?Number(load('evidence/reconcile-0.json')[r.positions[0][6]].actual)/1e6:0
 assert.equal(byParty.reduce((t,p)=>t+p[0],held),90)
 assert.equal(byParty.reduce((t,p)=>t+p[3]-p[4],0),0)
 Object.assign(r,{units:'cUSDCMock',columns:['free','incoming','outgoing','payable','receivable'],observed:byParty,totalReserved:held,verification:'Two RPC receipts and final positions. PublicNode historical state. Authorized test signer reconciliation.',transactions:row.hashes,gas:row.gas,discrepancies:[]})
 put('evidence/'+name,r);console.log(name,byParty.map(x=>x[0]),held)
}
put('evidence/manifest.json',{sourceCommit,chainId:97,providers:n.rows.map(r=>r.url),counter:c,custody:'custody.json',records:Object.keys(states),hashes:'events.ndjson',receipts:'receipts.json',verification:'states.json',gas:'budget.json',performance:'benchmarks.json',synthetic:true,limitations:['BNB endpoint pruned history','Participant keys share one local trust boundary','HCU estimated from operator logs']})
