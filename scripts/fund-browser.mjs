import fs from 'node:fs'
import {createPublicClient,createWalletClient,http,isAddress,parseEther} from 'viem'
import {bscTestnet} from 'viem/chains'
import {privateKeyToAccount} from 'viem/accounts'
import assert from 'node:assert/strict'
const config={chain:bscTestnet,transport:http('https://bsc-testnet-rpc.publicnode.com')}
const account=privateKeyToAccount(process.env.CLEARZERO_TEST_SIGNER)
const c=createPublicClient(config),w=createWalletClient({...config,account})
assert.equal(account.address,JSON.parse(fs.readFileSync('evidence/budget.json')).addresses[0])
assert.equal(await c.getChainId(),97)
const recipients=process.argv.slice(2)
assert.ok(recipients.length===2&&recipients.every(a=>isAddress(a))&&new Set(recipients).size===2)
for(const [i,to] of recipients.entries()){
 const value=parseEther(i?'0.00022':'0.00075')
 if(await c.getBalance({address:to})!==0n)throw Error('Already funded')
 const hash=await w.sendTransaction({to,value,gas:21000n,gasPrice:100000000n})
 fs.appendFileSync('evidence/hardening/funding.ndjson',JSON.stringify({to,value:String(value),hash})+'\n')
 assert.equal((await c.waitForTransactionReceipt({hash,confirmations:2,pollingInterval:500})).status,'success')
 console.log(to,hash)
}


