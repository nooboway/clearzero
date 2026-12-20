import {createWalletClient,createPublicClient,http,isAddress} from 'viem'
import {bscTestnet} from 'viem/chains'
import {privateKeyToAccount} from 'viem/accounts'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const addresses=process.argv.slice(2)
assert(addresses.length===3&&addresses.every(a=>isAddress(a))&&new Set(addresses).size===3)
const config={chain:bscTestnet,transport:http('https://bsc-testnet-rpc.publicnode.com',{timeout:15000})}
const account=privateKeyToAccount(process.env.CLEARZERO_TEST_SIGNER)
const c=createPublicClient(config),wallet=createWalletClient({...config,account})
assert.equal(account.address,JSON.parse(fs.readFileSync('evidence/budget.json')).addresses[0])
assert.equal(await c.getChainId(),97)
for(const [i,to] of addresses.entries()){
 assert.equal(await c.getBalance({address:to}),0n)
 const value=i?190000000000000n:1050000000000000n
 const hash=await wallet.sendTransaction({to,value,gasPrice:100000000n,gas:21000n})
 fs.appendFileSync('evidence/fhe-delivery/gas.ndjson',JSON.stringify({to,wei:String(value),hash})+'\n')
 assert.equal((await c.waitForTransactionReceipt({hash,confirmations:2,timeout:90000})).status,'success')
}
