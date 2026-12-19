import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createPublicClient,http,parseEventLogs} from 'viem'
const {abi}=JSON.parse(fs.readFileSync('artifacts/contracts/GuardedClearing.sol/GuardedClearing.json'))
const address=JSON.parse(fs.readFileSync('evidence/phase2/vault.json')).address
const id='0x8e61a20ada492f27588f5446d4040ceab6fb5fd460324ac67904b9b5c9862843'
const c=createPublicClient({transport:http('https://data-seed-prebsc-1-s1.bnbchain.org:8545')})
assert.equal(await c.getChainId(),97)
const hashes=['0xf5825ac8f132692f5169aa500c786b9c6aaeecdd3f3ac0c33953d580ff9a83ce','0xf4dffd9a8b6737cbe8c8147caabb9902090c4ffdb7bbfa3c522c1d11f0a0d76a','0x16987b69ba74c45bc06f8e87c37a2f6061ba0bc5e8c494343b0a63ae30a50adc','0xcc71b303888b4de4caf395ed3b10a92f4d8a66bed25e602117a4002bd363e48d','0x9bb8ddf45ed98dc6e0a47aed98e2110343c78224dea0a363a69b192f42df4024','0xd1fc896de31035d5582ea23c3482d29731838fb78be35e7773d4b28dfbbb3e73']
const receipts=await Promise.all(hashes.map(async hash=>{
 const r=await c.getTransactionReceipt({hash})
 assert.equal(r.status,'success');assert.equal(r.to.toLowerCase(),address)
 const events=parseEventLogs({abi,logs:r.logs,eventName:'Status'}).map(e=>e.args)
 for(const e of events)assert.equal(e.id,id)
 return {hash,block:String(r.blockNumber),from:r.from,events}
}))
assert.equal(receipts[3].events[0].stage,4)
assert.equal(receipts[5].events[0].stage,5)
fs.writeFileSync('evidence/phase2/browser.json',JSON.stringify({address,id,receipts,observedInBrowser:{initial:12,debt:20,additional:8,freePayableReceivable:[[0,20,0],[20,0,20]]}},null,2))
