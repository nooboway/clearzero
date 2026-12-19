import fs from 'node:fs'
import assert from 'node:assert/strict'
const seal=JSON.parse(fs.readFileSync(process.argv[2]??'evidence/phase3/seal.json'))
const response=await fetch('https://rpc.testnet.near.org',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'tx',params:[seal.outlayerTxHash,'tidepool-sandbox.testnet']})})
const {result:r}=await response.json()
assert.equal(r.transaction.hash,seal.outlayerTxHash)
assert.equal(r.transaction.signer_id,'tidepool-sandbox.testnet')
assert.equal(r.transaction.receiver_id,'outlayer.testnet')
assert.equal(r.transaction.actions[0].FunctionCall.method_name,'request_execution')
assert.match(seal.commitment,/^[a-f0-9]{64}$/)
assert(Buffer.from(r.status.SuccessValue,'base64').toString().includes(seal.commitment))
console.log('NEAR testnet request_execution succeeded with matching commitment',seal.outlayerTxHash)

