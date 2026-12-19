import {createPublicClient,createWalletClient,http,erc20Abi,keccak256} from 'viem'
import {bscTestnet} from 'viem/chains'
import {privateKeyToAccount} from 'viem/accounts'
import fs from 'node:fs'
import assert from 'node:assert/strict'
export const load=p=>JSON.parse(fs.readFileSync(p))
const cfg={chain:bscTestnet,transport:http('https://bsc-testnet-rpc.publicnode.com')}
export const c=createPublicClient(cfg),wallet=key=>createWalletClient({...cfg,account:privateKeyToAccount(key)}),w=wallet(process.env.CLEARZERO_TEST_SIGNER),a=w.account.address
assert.equal(await c.getChainId(),97)
assert.equal(a,load('evidence/counter.json').userAddress)
export const token='0x38d81431B9f76d9699AF7517040D5221D9dEA252',wrapper=load('.local/wrapper.json'),vault=load('artifacts/contracts/GuardedClearing.sol/GuardedClearing.json')
export const read=(address,abi,functionName,args=[])=>c.readContract({address,abi,functionName,args})
const dir='evidence/phase3/'
export async function wait(label,hash){
 fs.appendFileSync(dir+'transactions.ndjson',JSON.stringify({label,hash})+'\n')
 const r=await c.waitForTransactionReceipt({hash,confirmations:2})
 assert.equal(r.status,'success')
 console.log(label,hash)
 return r
}
if(process.argv.includes('deploy'))throw Error('Unsupported dependency pairing. Deployment disabled.')
