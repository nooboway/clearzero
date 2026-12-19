import {createWalletClient,createPublicClient,http,getAddress} from 'viem'
import {sepolia} from 'viem/chains'
import {privateKeyToAccount} from 'viem/accounts'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const cfg={chain:sepolia,transport:http('https://ethereum-sepolia-rpc.publicnode.com')}
const client=createPublicClient(cfg)
assert.equal(await client.getChainId(),11155111)
const to=getAddress(fs.readFileSync('.local/browser4/address.txt','utf8'))
assert.equal(to,'0xD6aA8236a374Cea69C089a7fC6F019DEa5Ec6063')
const path='evidence/phase4b/browser-gas.json'
assert(!fs.existsSync(path))
assert.equal(await client.getBalance({address:to}),0n)
const wallet=createWalletClient({...cfg,account:privateKeyToAccount(process.env.CLEARZERO_TEST_SIGNER)})
const hash=await wallet.sendTransaction({to,value:300000000000000n})
fs.writeFileSync(path,JSON.stringify({to,hash}))
assert.equal((await client.waitForTransactionReceipt({hash})).status,'success')
