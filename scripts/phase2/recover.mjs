import {c,w,a,z,abi,wait} from './vault.mjs'
import fs from 'node:fs'
import {encodeFunctionData} from 'viem'
import assert from 'node:assert/strict'
const {encryptedValues:v,inputProof:p}=JSON.parse(fs.readFileSync('.local/phase2/amounts.json'))
const data=encodeFunctionData({abi,functionName:'deposit',args:[v[0],p]})
assert.equal(await c.getTransactionCount({address:a}),132)
await wait('deposit-replacement',await w.sendTransaction({to:z,data,nonce:132,gasPrice:200000000n}))
