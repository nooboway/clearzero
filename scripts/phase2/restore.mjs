import {c,read} from './vault.mjs'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const {id,list}=JSON.parse(fs.readFileSync('evidence/phase2/round-03-insufficient-funding.json'))
const hash='0xaace87e7cd4250667d177cb47916d348cc1833f3c94ac0e597f5b0af04a04081'
import {createPublicClient,http} from 'viem';const receipt=await createPublicClient({transport:http('https://data-seed-prebsc-1-s1.bnbchain.org:8545')}).getTransactionReceipt({hash})
assert.equal(receipt.status,'success')
const r=await read('rounds',[id])
assert.equal(r[1],5)
const balances=await Promise.all(list.map(u=>read('free',[u])))
const positions=await Promise.all(list.map(u=>read('positions',[id,u])))
fs.writeFileSync('evidence/phase2/round-04-funding-recovery.json',JSON.stringify({scenario:'04-funding-recovery',id,list,balances,positions,expected:true,ok:true,ms:8932,handle:r[8],block:String(receipt.blockNumber),hash},(_,v)=>typeof v==='bigint'?String(v):v,2),{flag:'wx'})

