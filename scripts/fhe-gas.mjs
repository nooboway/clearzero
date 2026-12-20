import {createWalletClient,createPublicClient,http,isAddress} from 'viem'
import {bscTestnet} from 'viem/chains'
import {privateKeyToAccount} from 'viem/accounts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const extra=process.argv[2]==='--relay-gas'
const addresses=process.argv.slice(extra?3:2)
assert(addresses.length===3&&addresses.every(a=>isAddress(a))&&new Set(addresses).size===3)
const config={chain:bscTestnet,transport:http('https://bsc-testnet-rpc.publicnode.com',{timeout:15000})}
const account=privateKeyToAccount(process.env.CLEARZERO_TEST_SIGNER)
const c=createPublicClient(config),wallet=createWalletClient({...config,account})
assert.equal(account.address,JSON.parse(fs.readFileSync('evidence/budget.json')).addresses[0])
assert.equal(await c.getChainId(),97)
for(const [i,to] of addresses.entries()){
 if(extra&&i!==1)continue
 if(extra){
 const prior=fs.readFileSync('evidence/engineering-optimization/rc2/gas.ndjson','utf8').trim().split('\n').map(JSON.parse).filter(r=>r.to===to)
 assert.equal(prior.length,1)
 assert.equal(prior[0].wei,'190000000000000')
 assert((await c.getBalance({address:to}))<120000000000000n)
 }else assert.equal(await c.getBalance({address:to}),0n)
 const value=extra?100000000000000n:[1050000000000000n,290000000000000n,190000000000000n][i]
 const hash=await wallet.sendTransaction({to,value,gasPrice:100000000n,gas:21000n})
 fs.appendFileSync('evidence/engineering-optimization/rc2/gas.ndjson',JSON.stringify({to,wei:String(value),hash})+'\n')
 assert.equal((await c.waitForTransactionReceipt({hash,confirmations:2,timeout:90000})).status,'success')
}
