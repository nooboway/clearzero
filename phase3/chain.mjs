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
async function deploy(name,artifact,args){
 const file=dir+name+'.json'
 if(fs.existsSync(file))return load(file).address
 const r=await wait(name,await w.deployContract({abi:artifact.abi,bytecode:artifact.bytecode,args,gasPrice:100000000n}))
 fs.writeFileSync(file,JSON.stringify({address:r.contractAddress,hash:r.transactionHash,block:String(r.blockNumber),chain:97,args},null,2))
 return r.contractAddress
}
if(process.argv.includes('deploy')){
 const hash=keccak256(await c.getCode({address:token}))
 assert.equal(hash,'0xd2722868c4732ee49432038c5633af8c51c7aaa76ea89db64b95e79a3ff7f9bc')
 assert.equal(await read(token,erc20Abi,'decimals'),6)
 const t=await deploy('wrapper',wrapper,[])
 assert.equal(await read(t,wrapper.abi,'underlying'),token)
 assert.equal(await read(t,wrapper.abi,'rate'),1n)
 assert.equal(await read(t,wrapper.abi,'decimals'),6)
 const z=await deploy('vault',vault,[t])
 assert.equal((await read(z,vault.abi,'asset')).toLowerCase(),t.toLowerCase())
 console.log(t,z)
}
