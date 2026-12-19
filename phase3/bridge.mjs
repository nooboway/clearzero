import {createPublicClient,createWalletClient,http,parseAbi,parseEther,parseEventLogs} from 'viem'
import {getL2TransactionHashes} from 'viem/op-stack'
import {baseSepolia,sepolia} from 'viem/chains'
import {privateKeyToAccount} from 'viem/accounts'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const cfg={chain:sepolia,transport:http('https://ethereum-sepolia-rpc.publicnode.com')}
const l1=createPublicClient(cfg),l2=createPublicClient({chain:baseSepolia,transport:http('https://sepolia.base.org')})
const bridge=baseSepolia.contracts.l1StandardBridge[11155111].address,target=baseSepolia.contracts.l2StandardBridge.address
const abi=parseAbi(['function otherBridge() view returns(address)','function bridgeETH(uint32,bytes) payable','event ETHBridgeFinalized(address indexed from,address indexed to,uint256 amount,bytes extraData)'])
const {a}=JSON.parse(fs.readFileSync('evidence/phase3/short.json')),value=parseEther('0.005'),path='evidence/phase3/bridge.json'
assert.equal(await l1.getChainId(),11155111)
assert.equal(await l2.getChainId(),84532)
for(const [c,address,other] of [[l1,bridge,target],[l2,target,bridge]])assert.equal((await c.readContract({address,abi,functionName:'otherBridge'})).toLowerCase(),other.toLowerCase())
if(!fs.existsSync(path)){
 const account=privateKeyToAccount(process.env.CLEARZERO_TEST_SIGNER)
 assert.equal(account.address,a)
 const before=await l2.getBalance({address:a})
 assert.equal(before,0n)
 const {request}=await l1.simulateContract({address:bridge,abi,functionName:'bridgeETH',args:[200000,'0x'],account,value})
 fs.writeFileSync('.local/bridge.lock',a,{flag:'wx'})
 const hash=await createWalletClient({...cfg,account}).writeContract(request)
 fs.writeFileSync(path,JSON.stringify({a,bridge,target,hash,before:String(before),wei:String(value)}))
}
const data=JSON.parse(fs.readFileSync(path))
const r=await l1.waitForTransactionReceipt({hash:data.hash,confirmations:2,timeout:300000})
assert.equal(r.status,'success')
const [hash]=getL2TransactionHashes(r)
console.log(data.hash,hash)
const dest=await l2.waitForTransactionReceipt({hash,timeout:900000,confirmations:2,pollingInterval:6000})
assert.equal(dest.status,'success')
assert(parseEventLogs({abi,logs:dest.logs,eventName:'ETHBridgeFinalized'}).some(l=>l.address===target&&l.args.from===a&&l.args.to===a&&l.args.amount===value))
const after=await l2.getBalance({address:a,blockNumber:dest.blockNumber})
assert.equal(after,value)
fs.writeFileSync(path,JSON.stringify({...data,l1Block:String(r.blockNumber),l2Hash:hash,l2Block:String(dest.blockNumber),after:String(after)},null,2))
console.log('verified',after)
