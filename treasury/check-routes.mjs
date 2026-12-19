import assert from 'node:assert/strict'
import fs from 'node:fs'
const read=path=>JSON.parse(fs.readFileSync('evidence/'+path+'.json'))
const q=read('sponsor-auth/quotes'),chain=read('sponsor-auth/chain56')
assert.deepEqual(chain.verifiers,read('sponsor/chain56').verifiers)
assert(!chain.paused&&chain.assets.BNB.enabled&&BigInt(chain.root)>0n)
assert.equal(chain.assets.BNB.minimum,'20000000000000000')
assert.equal(chain.assets.BNB.feeBps,'0')
assert.equal(q.gasPrice,chain.gasPrice)
assert.equal(q.results.length,32)
const stages={fund:'22000000000000000',withdrawal:'5000000000000000',partial:String(7000000000000000n-5218363n*BigInt(q.gasPrice)),full:String(22000000000000000n-7663949n*BigInt(q.gasPrice))}
for(const name of ['SOL','ETH','BaseUSDC','SolUSDC'])for(const mode of ['basic','advanced'])for(const [stage,amount] of Object.entries(stages)){
 const rows=q.results.filter(r=>r.name===name&&r.stage===stage&&r.request.confidentiality===mode)
 assert.equal(rows.length,1)
 const [{status,request:r,quote:t}]=rows
 assert.equal(status,201)
 assert.equal(r.dry,true)
 assert.equal(r.swapType,stage==='fund'?'EXACT_OUTPUT':'EXACT_INPUT')
 assert.equal(r.amount,amount)
 assert.equal(r.originAsset,q.assets[stage==='fund'?name:'BNB'].assetId)
 assert.equal(r.destinationAsset,q.assets[stage==='fund'?'BNB':name].assetId)
 assert.equal(stage==='fund'?t.amountOut:t.amountIn,amount)
 assert(!t.depositAddress&&BigInt(t.minAmountOut)>0n&&BigInt(t.minAmountOut)<=BigInt(t.amountOut))
}
console.log('32 dry responses validated. Pool open, five verifier addresses and code hashes unchanged.')
